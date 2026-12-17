// ---------------------------------------------------------------------------
// Outbound address guard (security 12-17).
//
// Addresses typed by a company (ERP to move in from, helpdesk mail server, webhook
// endpoints) must point at the public internet: never at this server, the database
// network, the cloud metadata address or any other private / reserved range.
// The name is resolved and EVERY address it resolves to is checked; redirects are
// refused so a public address cannot bounce the request inside.
// ---------------------------------------------------------------------------
import { lookup } from "node:dns/promises";
import net from "node:net";

function v4Private(ip) {
  const p = ip.split(".").map(Number);
  if (p.length !== 4 || p.some((n) => !Number.isInteger(n) || n < 0 || n > 255)) return true;
  const [a, b] = p;
  return a === 0 || a === 10 || a === 127 || a >= 224 ||
    (a === 100 && b >= 64 && b <= 127) ||   // carrier-grade NAT
    (a === 169 && b === 254) ||             // link-local / cloud metadata
    (a === 172 && b >= 16 && b <= 31) ||
    (a === 192 && b === 168) ||
    (a === 192 && b === 0) ||               // 192.0.0.0/24 + 192.0.2.0/24
    (a === 198 && (b === 18 || b === 19)) ||
    (a === 198 && b === 51) || (a === 203 && b === 0);
}

/** True for any address that is not plainly on the public internet. */
export function isPrivateAddress(ip) {
  const v = net.isIP(ip);
  if (v === 4) return v4Private(ip);
  if (v !== 6) return true;
  const s = ip.toLowerCase();
  const mapped = s.match(/^(?:0*:)*:?ffff:(\d+\.\d+\.\d+\.\d+)$/) || s.match(/^::(\d+\.\d+\.\d+\.\d+)$/);
  if (mapped) return v4Private(mapped[1]);
  if (s === "::" || s === "::1") return true;
  return /^(fc|fd|fe[89ab]|ff|2001:db8|64:ff9b|100:)/.test(s) || s.startsWith("::ffff:");
}

/** Throws (with `message`) unless the host name resolves only to public addresses. */
export async function assertPublicHost(hostname, message = "That address is not reachable from the internet") {
  const host = String(hostname || "").trim().replace(/^\[|\]$/g, "").toLowerCase();
  const bad = () => Object.assign(new Error(message), { status: 400, publicHost: false });
  if (!host || host === "localhost" || /\.(local|internal|lan|localhost|home|corp)$/.test(host)) throw bad();
  if (net.isIP(host)) { if (isPrivateAddress(host)) throw bad(); return; }
  if (!host.includes(".")) throw bad(); // docker service names (kong, db, ...) have no dot
  let addrs;
  try { addrs = await lookup(host, { all: true, verbatim: true }); } catch { throw bad(); }
  if (!addrs.length || addrs.some((a) => isPrivateAddress(a.address))) throw bad();
}

/** fetch() to an address a company typed: public hosts only, no redirects followed. */
export async function publicFetch(url, options = {}) {
  const u = new URL(url);
  if (!["https:", "http:"].includes(u.protocol)) throw Object.assign(new Error("Only web addresses can be used"), { status: 400 });
  await assertPublicHost(u.hostname);
  return fetch(u, { ...options, redirect: "error" });
}
