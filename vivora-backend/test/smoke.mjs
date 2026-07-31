const BASE = process.env.BASE || "http://localhost:8787";
let pass = 0, fail = 0;
const ok = (c, m) => { if (c) { pass++; console.log("  ✓ " + m); } else { fail++; console.log("  ✗ " + m); } };
const j = async (r) => ({ status: r.status, body: await r.json().catch(() => ({})) });
const post = (p, b, h = {}) => fetch(BASE + p, { method: "POST", headers: { "content-type": "application/json", ...h }, body: JSON.stringify(b) });
const del = (p, h = {}) => fetch(BASE + p, { method: "DELETE", headers: h });

async function main() {
  console.log("Vivora API smoke test →", BASE);
  ok((await fetch(BASE + "/api/health")).ok, "health responds");

  const em = "martin+" + Date.now() + "@test.dev";
  const reg = await j(await post("/api/auth/register", { name: "Martin", email: em, password: "hunter2pass" }));
  ok(reg.status === 201 && reg.body.token, "register user A (email+password)");
  const bad = await j(await post("/api/auth/register", { name: "X", email: "nope", password: "short" }));
  ok(bad.status === 400, "rejects invalid email / short password");

  // login rotates token and works
  const login = await j(await post("/api/auth/login", { email: em, password: "hunter2pass" }));
  ok(login.status === 200 && login.body.token, "login returns a token");
  const wrong = await j(await post("/api/auth/login", { email: em, password: "wrongwrong" }));
  ok(wrong.status === 401, "wrong password rejected");
  const tokenA = login.body.token;

  const reg2 = await j(await post("/api/auth/register", { name: "Alex", email: "alex+" + Date.now() + "@test.dev", password: "alexpass123" }));
  const tokenB = reg2.body.token;
  const AH = { authorization: "Bearer " + tokenA }, BH = { authorization: "Bearer " + tokenB };

  const plan = await j(await post("/api/plans", { activity: "Bowling then pizza", city: "Manchester", cat: "active", price: 12, when: "Tonight, 7pm" }, AH));
  ok(plan.status === 201 && plan.body.plan?.code, "A creates plan (code " + plan.body.plan?.code + ")");
  const code = plan.body.plan.code, planId = plan.body.plan.id;

  const join = await j(await post("/api/plans/" + code + "/join", {}, BH));
  ok(join.body.plan?.going === 2 && join.body.plan.joiners.some((x) => x.name === "Alex"), "B joins by code → host sees Alex");

  const noAuth = await j(await post("/api/plans", { activity: "x", city: "London", cat: "food", price: 5, when: "now" }));
  ok(noAuth.status === 401, "creating a plan without auth is rejected");

  const s = await j(await fetch(BASE + "/api/search?city=London&budget=20&people=2&cats=food,culture"));
  ok(s.status === 200 && s.body.results?.length > 0 && s.body.results.every((r) => r.price <= 10), "search returns budget-filtered results (" + s.body.mode + ")");

  // account deletion removes the user AND their hosted plan
  const gone = await j(await del("/api/account", AH));
  ok(gone.body.deleted === true, "A deletes their account");
  const planGone = await j(await fetch(BASE + "/api/plans/" + code));
  ok(planGone.status === 404, "A's hosted plan is gone after account deletion");
  const meGone = await j(await fetch(BASE + "/api/me", { headers: AH }));
  ok(meGone.status === 401, "A's token no longer works");

  console.log(`\nRESULT: ${pass} passed, ${fail} failed`);
  process.exit(fail ? 1 : 0);
}
main().catch((e) => { console.error(e); process.exit(1); });
