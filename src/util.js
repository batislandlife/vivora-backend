const crypto = require("crypto");

// unambiguous alphabet (no O/0, I/1) for human-friendly invite codes
const CODE_ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";

function uid(prefix = "") {
  return prefix + crypto.randomUUID().replace(/-/g, "").slice(0, 20);
}

function token() {
  return crypto.randomBytes(24).toString("base64url");
}

function code(len = 4) {
  let s = "";
  for (let i = 0; i < len; i++) s += CODE_ALPHABET[crypto.randomInt(CODE_ALPHABET.length)];
  return s;
}

// scrypt password hashing (built-in, no native deps). Stored as "salt:hash" hex.
function hashPassword(pw) {
  const salt = crypto.randomBytes(16);
  const dk = crypto.scryptSync(String(pw), salt, 64);
  return salt.toString("hex") + ":" + dk.toString("hex");
}
function verifyPassword(pw, stored) {
  const [saltHex, hashHex] = String(stored || "").split(":");
  if (!saltHex || !hashHex) return false;
  const dk = crypto.scryptSync(String(pw), Buffer.from(saltHex, "hex"), 64);
  const a = Buffer.from(hashHex, "hex");
  return a.length === dk.length && crypto.timingSafeEqual(a, dk);
}

module.exports = { uid, token, code, hashPassword, verifyPassword };
