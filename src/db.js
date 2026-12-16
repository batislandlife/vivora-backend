const path = require("path");
const Database = require("better-sqlite3");
const { uid, token } = require("./util");
const mkcode = require("./util").code;

const DB_PATH = process.env.DB_PATH || path.join(__dirname, "..", "vivora.db");
const db = new Database(DB_PATH);
db.pragma("journal_mode = WAL");

db.exec(`
CREATE TABLE IF NOT EXISTS users (
  id            TEXT PRIMARY KEY,
  email         TEXT UNIQUE,
  name          TEXT NOT NULL,
  password_hash TEXT,
  token         TEXT UNIQUE,
  created_at    INTEGER NOT NULL
);
CREATE TABLE IF NOT EXISTS plans (
  id         TEXT PRIMARY KEY,
  code       TEXT UNIQUE NOT NULL,
  host_id    TEXT NOT NULL,
  host_name  TEXT NOT NULL,
  activity   TEXT NOT NULL,
  city       TEXT NOT NULL,
  cat        TEXT NOT NULL,
  price      INTEGER NOT NULL,
  when_text  TEXT NOT NULL,
  note       TEXT,
  created_at INTEGER NOT NULL,
  expires_at INTEGER,
  hidden     INTEGER NOT NULL DEFAULT 0
);
CREATE TABLE IF NOT EXISTS joiners (
  plan_id   TEXT NOT NULL,
  user_id   TEXT NOT NULL,
  name      TEXT NOT NULL,
  joined_at INTEGER NOT NULL,
  PRIMARY KEY (plan_id, user_id)
);
CREATE TABLE IF NOT EXISTS reports (
  id          TEXT PRIMARY KEY,
  plan_id     TEXT NOT NULL,
  reporter_id TEXT,
  reason      TEXT,
  created_at  INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_plans_host ON plans(host_id);
CREATE INDEX IF NOT EXISTS idx_joiners_user ON joiners(user_id);
`);

// lightweight migration for DBs created before accounts existed
const cols = db.prepare("PRAGMA table_info(users)").all().map((c) => c.name);
if (!cols.includes("email")) db.exec("ALTER TABLE users ADD COLUMN email TEXT");
if (!cols.includes("password_hash")) db.exec("ALTER TABLE users ADD COLUMN password_hash TEXT");

const now = () => Date.now();

/* ---------- accounts ---------- */
function createAccount({ email, name, passwordHash }) {
  const u = { id: uid("u_"), email, name, password_hash: passwordHash, token: token(), created_at: now() };
  db.prepare("INSERT INTO users (id,email,name,password_hash,token,created_at) VALUES (@id,@email,@name,@password_hash,@token,@created_at)").run(u);
  return u;
}
function getUserByEmail(email) {
  if (!email) return null;
  return db.prepare("SELECT * FROM users WHERE email = ?").get(String(email).toLowerCase()) || null;
}
function getUserByToken(t) {
  if (!t) return null;
  return db.prepare("SELECT * FROM users WHERE token = ?").get(t) || null;
}
function rotateToken(userId) {
  const t = token();
  db.prepare("UPDATE users SET token = ? WHERE id = ?").run(t, userId);
  return t;
}
function deleteUser(userId) {
  // remove the user's hosted plans (and their joiners), their joins, and reports
  const hosted = db.prepare("SELECT id FROM plans WHERE host_id = ?").all(userId).map((r) => r.id);
  const delJ = db.prepare("DELETE FROM joiners WHERE plan_id = ?");
  const delP = db.prepare("DELETE FROM plans WHERE id = ?");
  const tx = db.transaction(() => {
    for (const pid of hosted) { delJ.run(pid); delP.run(pid); }
    db.prepare("DELETE FROM joiners WHERE user_id = ?").run(userId);
    db.prepare("DELETE FROM reports WHERE reporter_id = ?").run(userId);
    db.prepare("DELETE FROM users WHERE id = ?").run(userId);
  });
  tx();
}

/* ---------- plans ---------- */
function createPlan(host, p) {
  let c;
  for (let i = 0; i < 8; i++) {
    c = mkcode();
    if (!db.prepare("SELECT 1 FROM plans WHERE code = ?").get(c)) break;
  }
  const row = {
    id: uid("p_"), code: c, host_id: host.id, host_name: host.name,
    activity: p.activity, city: p.city, cat: p.cat, price: p.price,
    when_text: p.when, note: p.note || "", created_at: now(),
    expires_at: p.expires_at || null, hidden: 0,
  };
  db.prepare(`INSERT INTO plans
    (id,code,host_id,host_name,activity,city,cat,price,when_text,note,created_at,expires_at,hidden)
    VALUES (@id,@code,@host_id,@host_name,@activity,@city,@cat,@price,@when_text,@note,@created_at,@expires_at,@hidden)`)
    .run(row);
  return getPlanById(row.id);
}
function rawPlanById(id) { return db.prepare("SELECT * FROM plans WHERE id = ? AND hidden = 0").get(id) || null; }
function rawPlanByCode(c) { return db.prepare("SELECT * FROM plans WHERE code = ? AND hidden = 0").get(c) || null; }
function joinersFor(planId) { return db.prepare("SELECT user_id AS id, name FROM joiners WHERE plan_id = ? ORDER BY joined_at ASC").all(planId); }
function shape(row) {
  if (!row) return null;
  const joiners = joinersFor(row.id);
  return {
    id: row.id, code: row.code,
    host: { id: row.host_id, name: row.host_name },
    activity: row.activity, city: row.city, cat: row.cat, price: row.price,
    when: row.when_text, note: row.note || "",
    createdAt: row.created_at, expiresAt: row.expires_at,
    joiners, going: 1 + joiners.length,
  };
}
function getPlanById(id) { return shape(rawPlanById(id)); }
function getPlanByCode(c) { return shape(rawPlanByCode(c)); }
function listPlansForUser(userId) {
  const rows = db.prepare(`
    SELECT DISTINCT p.* FROM plans p
    LEFT JOIN joiners j ON j.plan_id = p.id
    WHERE p.hidden = 0 AND (p.host_id = ? OR j.user_id = ?)
    ORDER BY p.created_at DESC
  `).all(userId, userId);
  return rows.map(shape);
}
function addJoiner(planId, user) {
  db.prepare("INSERT OR IGNORE INTO joiners (plan_id,user_id,name,joined_at) VALUES (?,?,?,?)").run(planId, user.id, user.name, now());
}
function removeJoiner(planId, userId) { db.prepare("DELETE FROM joiners WHERE plan_id = ? AND user_id = ?").run(planId, userId); }
function deletePlan(planId) {
  db.prepare("DELETE FROM joiners WHERE plan_id = ?").run(planId);
  db.prepare("DELETE FROM plans WHERE id = ?").run(planId);
}

/* ---------- moderation / reports ---------- */
function addReport(planId, reporterId, reason) {
  db.prepare("INSERT INTO reports (id,plan_id,reporter_id,reason,created_at) VALUES (?,?,?,?,?)").run(uid("r_"), planId, reporterId || null, reason || "", now());
  return db.prepare("SELECT COUNT(*) AS c FROM reports WHERE plan_id = ?").get(planId).c;
}
function hidePlan(planId) { db.prepare("UPDATE plans SET hidden = 1 WHERE id = ?").run(planId); }

/* ---------- housekeeping ---------- */
function pruneExpired() {
  const t = now();
  const stale = db.prepare("SELECT id FROM plans WHERE expires_at IS NOT NULL AND expires_at < ?").all(t);
  const del = db.prepare("DELETE FROM plans WHERE id = ?");
  const delJ = db.prepare("DELETE FROM joiners WHERE plan_id = ?");
  const tx = db.transaction((rows) => { for (const r of rows) { delJ.run(r.id); del.run(r.id); } });
  tx(stale);
  return stale.length;
}

module.exports = {
  db, createAccount, getUserByEmail, getUserByToken, rotateToken, deleteUser,
  createPlan, getPlanById, getPlanByCode, listPlansForUser, addJoiner, removeJoiner,
  deletePlan, rawPlanById, rawPlanByCode, addReport, hidePlan, pruneExpired,
};
