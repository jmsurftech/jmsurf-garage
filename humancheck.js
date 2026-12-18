// Cloudflare Turnstile human check (owner 12-18: bots were creating accounts). GoTrue checks the
// token itself for sign-up / password sign-in; this file checks it for the server's own entry
// points (reset links, confirmation resends, phone sign-in). The widget only works on hosts listed
// on the Turnstile widget (jmsurfgarage.co.ke + subdomains, jmsurfsys.co.ke for the hub), so a
// company's own domain is never asked for it.
import { ROOT_HOST } from "./hosts.js";

const SECRET = String(process.env.TURNSTILE_SECRET_KEY || "").trim();
export const HUMAN_CHECK_MESSAGE = "The security check expired or failed. Please try again.";
if (!SECRET) console.warn("[humancheck] TURNSTILE_SECRET_KEY not set: server-side human check is off");

/** Hosts the Turnstile widget is registered for. */
export function coveredHost(rawHost) {
  const h = String(rawHost || "").split(":")[0].trim().toLowerCase().replace(/\.$/, "");
  return h === ROOT_HOST || h.endsWith(`.${ROOT_HOST}`) || h.endsWith(".jmsurfsys.co.ke");
}

/** The token as sent by the browser (trimmed, capped). */
export function captchaToken(value) {
  return typeof value === "string" ? value.trim().slice(0, 4096) : "";
}

/**
 * True when Cloudflare says the token is good. A network error, a timeout or a Cloudflare
 * outage lets the request through (logged) so an outage never locks customers out.
 */
export async function verifyHuman(token, ip) {
  if (!SECRET) return true;
  if (!token) return false;
  try {
    const form = new URLSearchParams({ secret: SECRET, response: token });
    if (ip) form.set("remoteip", ip);
    const response = await fetch("https://challenges.cloudflare.com/turnstile/v0/siteverify", {
      method: "POST",
      body: form,
      signal: AbortSignal.timeout(8000),
    });
    if (response.status >= 500) {
      console.error("[humancheck] siteverify", response.status, "- allowed");
      return true;
    }
    const reply = await response.json().catch(() => null);
    if (!reply) {
      console.error("[humancheck] siteverify unreadable reply - allowed");
      return true;
    }
    return reply.success === true;
  } catch (error) {
    console.error("[humancheck] siteverify unreachable - allowed:", error?.message || error);
    return true;
  }
}
