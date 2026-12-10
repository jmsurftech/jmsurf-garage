// JMSURF sign-in standard (2026-12-10) for the customer portals (shop.js, water.js):
// own passwords (scrypt) in customer_accounts, counts kept in the DATABASE
// (auth_signin_locks, see migration *_signin_lockout.sql), never per network.
//   * 5 wrong passwords or authenticator codes in 15 minutes -> that account
//     (or the typed phone/email when there is no account) pauses 15 minutes;
//     the count restarts after the pause; a right password clears it.
//   * Network addresses: flood protection only (100 failures / 15 min per address).
//   * Reset codes: max 5 tries per code, then a new code is needed.

export const LOCK_MESSAGE = "Too many wrong attempts. Try again in 15 minutes, or reset your password now.";

const SUPABASE_URL = (process.env.SUPABASE_URL || process.env.VITE_SUPABASE_URL || "").replace(/\/+$/, "");
const SERVICE_KEY = process.env.JMSURF_SUPABASE_SERVICE_KEY || process.env.SUPABASE_SERVICE_ROLE_KEY || "";
const headers = () => ({ apikey: SERVICE_KEY, Authorization: `Bearer ${SERVICE_KEY}`, "Content-Type": "application/json" });

// --- real client address ------------------------------------------------------------
// Cloudflare's CF-Connecting-IP only when the request reached us FROM a Cloudflare
// range; otherwise the right-most address our own proxy (Traefik) added. Never the
// left-most X-Forwarded-For (anyone can write that).
const CF_V4 = ["173.245.48.0/20", "103.21.244.0/22", "103.22.200.0/22", "103.31.4.0/22", "141.101.64.0/18", "108.162.192.0/18",
  "190.93.240.0/20", "188.114.96.0/20", "197.234.240.0/22", "198.41.128.0/17", "162.158.0.0/15", "104.16.0.0/13", "104.24.0.0/14",
  "172.64.0.0/13", "131.0.72.0/22"];
const CF_V6 = ["2400:cb00::/32", "2606:4700::/32", "2803:f800::/32", "2405:b500::/32", "2405:8100::/32", "2a06:98c0::/29", "2c0f:f248::/32"];
const v4num = (ip) => ip.split(".").reduce((n, p) => (n << 8) + (Number(p) & 255), 0) >>> 0;
function inV4(ip, cidr) {
  const [base, bits] = cidr.split("/");
  const mask = Number(bits) === 0 ? 0 : (~0 << (32 - Number(bits))) >>> 0;
  return (v4num(ip) & mask) === (v4num(base) & mask);
}
function v6hex(ip) {
  const [head, tail = ""] = ip.toLowerCase().split("::");
  const h = head ? head.split(":") : [];
  const t = tail ? tail.split(":") : [];
  const parts = ip.includes("::") ? [...h, ...Array(8 - h.length - t.length).fill("0"), ...t] : h;
  return parts.map((p) => p.padStart(4, "0")).join("");
}
function inV6(ip, cidr) {
  const [base, bits] = cidr.split("/");
  const n = Number(bits);
  const a = BigInt(`0x${v6hex(ip)}`), b = BigInt(`0x${v6hex(base)}`);
  const shift = BigInt(128 - n);
  return a >> shift === b >> shift;
}
export function isCloudflare(ip) {
  const s = String(ip || "").replace(/^::ffff:/, "");
  try {
    if (/^\d+\.\d+\.\d+\.\d+$/.test(s)) return CF_V4.some((c) => inV4(s, c));
    if (s.includes(":")) return CF_V6.some((c) => inV6(s, c));
  } catch { /* not an address */ }
  return false;
}
export function clientIp(req) {
  const h = req.headers || {};
  const xff = String(h["x-forwarded-for"] || "").split(",").map((s) => s.trim()).filter(Boolean);
  const peer = xff.length ? xff[xff.length - 1] : String(req.socket?.remoteAddress || "");
  const cf = String(h["cf-connecting-ip"] || "").trim();
  if (cf && isCloudflare(peer)) return cf;
  return peer.replace(/^::ffff:/, "") || "?";
}

// --- flood protection per address (failures only, 100 / 15 min, never longer) ------
const floods = new Map();
const FLOOD_MAX = 100, FLOOD_MS = 900_000;
export function floodCheck(req, kind, HttpError) {
  const key = `${kind}:${clientIp(req)}`;
  const now = Date.now();
  const arr = (floods.get(key) || []).filter((t) => now - t < FLOOD_MS);
  floods.set(key, arr);
  if (arr.length >= FLOOD_MAX) throw new HttpError(429, "Too many attempts from this connection. Wait a few minutes and try again.");
}
export function floodFail(req, kind) {
  const key = `${kind}:${clientIp(req)}`;
  const now = Date.now();
  const arr = (floods.get(key) || []).filter((t) => now - t < FLOOD_MS);
  arr.push(now);
  floods.set(key, arr);
  if (floods.size > 50000) for (const [k, v] of floods) if (!v.some((t) => now - t < FLOOD_MS)) floods.delete(k);
}

// --- per-account counts (database) ---------------------------------------------------
/** Key for the account, or for the typed login when no account has it. */
export const accountKey = (acc, tenantId, login) =>
  acc?.id ? `ca:${acc.id}` : `cx:${tenantId}:${String(login || "").trim().toLowerCase().slice(0, 120)}`;

async function call(path, init = {}) {
  const res = await fetch(`${SUPABASE_URL}/rest/v1/${path}`, { ...init, headers: { ...headers(), ...(init.headers || {}) }, signal: AbortSignal.timeout(8000) });
  if (!res.ok) throw new Error(`signin ${res.status}`);
  const text = await res.text();
  return text ? JSON.parse(text) : null;
}

/** True while this key is paused. Errors read as "not paused" (never lock everyone out). */
export async function isPaused(key) {
  try {
    const rows = await call(`auth_signin_locks?key=eq.${encodeURIComponent(key)}&select=locked_until`);
    const until = rows?.[0]?.locked_until;
    return !!until && new Date(until) > new Date();
  } catch { return false; }
}
/** One wrong try; true when this try started a pause. */
export async function failOnce(key) {
  try { return (await call("rpc/auth_signin_fail", { method: "POST", body: JSON.stringify({ _key: key }) })) === true; } catch { return false; }
}
/** Right password / new password: start again from 0. */
export async function clearKey(key) {
  try { await call(`auth_signin_locks?key=eq.${encodeURIComponent(key)}`, { method: "DELETE" }); } catch { /* best effort */ }
}

/** Reset codes: at most 3 sends per account per hour (database, survives restarts). Errors allow it. */
export async function resetAllowed(key) {
  try {
    const since = new Date(Date.now() - 3600_000).toISOString();
    const rows = await call(`auth_reset_sends?key=eq.${encodeURIComponent(key)}&created_at=gt.${encodeURIComponent(since)}&select=id`);
    if ((rows || []).length >= 3) return false;
    await call("auth_reset_sends", { method: "POST", body: JSON.stringify({ key }) });
    return true;
  } catch { return true; }
}
