const { CITIES, CAT_IDS } = require("./data");

// Lightweight UGC guardrails + auth validation. Starting point for the App
// Store / Play UGC requirements (validation + block-list + report route).
const BLOCKLIST = ["kill", "rape", "nazi", "terror", "childporn", "cp "];

function clean(str, max) {
  return String(str == null ? "" : str).replace(/\s+/g, " ").trim().slice(0, max);
}
function flagged(text) {
  const t = " " + text.toLowerCase() + " ";
  return BLOCKLIST.some((w) => t.includes(w));
}

function validatePlan(body) {
  const activity = clean(body.activity, 80);
  const city = clean(body.city, 40);
  const cat = clean(body.cat, 20).toLowerCase();
  const when = clean(body.when, 40) || "TBC";
  const note = clean(body.note, 140);
  const price = Math.max(0, Math.min(1000, Math.round(Number(body.price) || 0)));
  if (activity.length < 2) return { ok: false, error: "Activity is required." };
  if (!CITIES.includes(city)) return { ok: false, error: "Unknown city." };
  if (!CAT_IDS.includes(cat)) return { ok: false, error: "Unknown category." };
  if (flagged(activity + " " + note)) return { ok: false, error: "That content isn't allowed." };
  return { ok: true, value: { activity, city, cat, when, note, price } };
}

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
function validateRegister(body) {
  const name = clean(body.name, 30);
  const email = clean(body.email, 120).toLowerCase();
  const password = String(body.password || "");
  if (name.length < 1) return { ok: false, error: "Name is required." };
  if (flagged(name)) return { ok: false, error: "That name isn't allowed." };
  if (!EMAIL_RE.test(email)) return { ok: false, error: "Enter a valid email." };
  if (password.length < 8) return { ok: false, error: "Password must be at least 8 characters." };
  if (password.length > 200) return { ok: false, error: "Password is too long." };
  return { ok: true, value: { name, email, password } };
}
function validateLogin(body) {
  const email = clean(body.email, 120).toLowerCase();
  const password = String(body.password || "");
  if (!EMAIL_RE.test(email) || !password) return { ok: false, error: "Email and password are required." };
  return { ok: true, value: { email, password } };
}

module.exports = { validatePlan, validateRegister, validateLogin, flagged, clean };
