const express = require("express");
const cors = require("cors");
const helmet = require("helmet");
const rateLimit = require("express-rate-limit");

const store = require("./db");
const { search } = require("./search");
const { validatePlan, validateRegister, validateLogin } = require("./moderation");
const { hashPassword, verifyPassword } = require("./util");
const { CITIES, CAT_IDS } = require("./data");

const app = express();
app.set("trust proxy", 1);
app.use(helmet());
app.use(express.json({ limit: "16kb" }));

const origins = (process.env.CORS_ORIGIN || "*").split(",").map((s) => s.trim());
app.use(cors({ origin: origins.includes("*") ? true : origins }));

const general = rateLimit({ windowMs: 60_000, max: 120, standardHeaders: true, legacyHeaders: false });
const write = rateLimit({ windowMs: 60_000, max: 20, standardHeaders: true, legacyHeaders: false });
const authLimit = rateLimit({ windowMs: 60_000, max: 10, standardHeaders: true, legacyHeaders: false });
app.use("/api", general);

function auth(required = true) {
  return (req, res, next) => {
    const h = req.headers.authorization || "";
    const t = h.startsWith("Bearer ") ? h.slice(7) : null;
    const user = store.getUserByToken(t);
    if (required && !user) return res.status(401).json({ error: "Sign in first." });
    req.user = user || null;
    next();
  };
}
const publicUser = (u) => ({ id: u.id, name: u.name, email: u.email });

/* ---------- health / meta ---------- */
app.get("/api/health", (req, res) => res.json({ ok: true, service: "vivora", time: Date.now() }));
app.get("/api/meta", (req, res) => res.json({ cities: CITIES, categories: CAT_IDS }));

/* ---------- auth ---------- */
app.post("/api/auth/register", authLimit, (req, res) => {
  const v = validateRegister(req.body || {});
  if (!v.ok) return res.status(400).json({ error: v.error });
  if (store.getUserByEmail(v.value.email)) return res.status(409).json({ error: "That email is already registered." });
  const u = store.createAccount({ email: v.value.email, name: v.value.name, passwordHash: hashPassword(v.value.password) });
  res.status(201).json({ token: u.token, user: publicUser(u) });
});

app.post("/api/auth/login", authLimit, (req, res) => {
  const v = validateLogin(req.body || {});
  if (!v.ok) return res.status(400).json({ error: v.error });
  const u = store.getUserByEmail(v.value.email);
  if (!u || !verifyPassword(v.value.password, u.password_hash)) {
    return res.status(401).json({ error: "Wrong email or password." });
  }
  const t = store.rotateToken(u.id);
  res.json({ token: t, user: publicUser(u) });
});

app.get("/api/me", auth(), (req, res) => res.json(publicUser(req.user)));
app.get("/api/me/plans", auth(), (req, res) => res.json({ plans: store.listPlansForUser(req.user.id) }));

// account deletion — required by the App Store and Google Play
app.delete("/api/account", write, auth(), (req, res) => {
  store.deleteUser(req.user.id);
  res.json({ deleted: true });
});

/* ---------- plans ---------- */
app.post("/api/plans", write, auth(), (req, res) => {
  const v = validatePlan(req.body || {});
  if (!v.ok) return res.status(400).json({ error: v.error });
  const ttlH = Number(process.env.PLAN_TTL_HOURS || 0);
  const expires_at = ttlH > 0 ? Date.now() + ttlH * 3600_000 : null;
  const plan = store.createPlan(req.user, { ...v.value, expires_at });
  res.status(201).json({ plan });
});

app.get("/api/plans/:code", (req, res) => {
  const plan = store.getPlanByCode(String(req.params.code).toUpperCase());
  if (!plan) return res.status(404).json({ error: "No plan for that code." });
  res.json({ plan });
});

app.post("/api/plans/:code/join", write, auth(), (req, res) => {
  const plan = store.getPlanByCode(String(req.params.code).toUpperCase());
  if (!plan) return res.status(404).json({ error: "No plan for that code." });
  if (plan.host.id !== req.user.id) store.addJoiner(plan.id, req.user);
  res.json({ plan: store.getPlanById(plan.id) });
});

app.post("/api/plans/:id/leave", write, auth(), (req, res) => {
  const plan = store.getPlanById(req.params.id);
  if (!plan) return res.status(404).json({ error: "Plan not found." });
  if (plan.host.id === req.user.id) { store.deletePlan(plan.id); return res.json({ pulled: true }); }
  store.removeJoiner(plan.id, req.user.id);
  res.json({ plan: store.getPlanById(plan.id) });
});

app.delete("/api/plans/:id", write, auth(), (req, res) => {
  const plan = store.getPlanById(req.params.id);
  if (!plan) return res.status(404).json({ error: "Plan not found." });
  if (plan.host.id !== req.user.id) return res.status(403).json({ error: "Only the host can pull this plan." });
  store.deletePlan(plan.id);
  res.json({ pulled: true });
});

app.post("/api/plans/:id/report", write, auth(false), (req, res) => {
  const plan = store.getPlanById(req.params.id);
  if (!plan) return res.status(404).json({ error: "Plan not found." });
  const count = store.addReport(plan.id, req.user?.id, String(req.body?.reason || "").slice(0, 200));
  const threshold = Number(process.env.REPORT_HIDE_THRESHOLD || 3);
  let hidden = false;
  if (count >= threshold) { store.hidePlan(plan.id); hidden = true; }
  res.json({ reported: true, count, hidden });
});

/* ---------- search ---------- */
app.get("/api/search", async (req, res) => {
  const city = CITIES.includes(req.query.city) ? req.query.city : CITIES[0];
  const budget = Math.max(0, Math.min(1000, Math.round(Number(req.query.budget) || 25)));
  const people = Math.max(1, Math.min(20, Math.round(Number(req.query.people) || 1)));
  const cats = String(req.query.cats || "").split(",").map((s) => s.trim().toLowerCase()).filter((c) => CAT_IDS.includes(c));
  try { res.json(await search({ city, cats, budget, people })); }
  catch (e) { res.status(500).json({ error: "Search failed.", detail: String(e.message || e) }); }
});

/* ---------- errors + housekeeping ---------- */
app.use((req, res) => res.status(404).json({ error: "Not found." }));
app.use((err, req, res, next) => { console.error(err); res.status(500).json({ error: "Server error." }); });
setInterval(() => { try { store.pruneExpired(); } catch (e) {} }, 15 * 60_000).unref?.();

const PORT = process.env.PORT || 8787;
if (require.main === module) app.listen(PORT, () => console.log(`Vivora API listening on :${PORT}`));
module.exports = app;
