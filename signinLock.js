// JMSURF sign-in standard (2026-12-10), server side.
// The database (migration *_signin_lockout.sql) holds the counts: GoTrue's
// password / authenticator hooks pause an ACCOUNT after 5 wrong tries in 15
// minutes, never a network address. This module:
//   * caps reset-link sends at 3 per account per hour (auth_reset_allowed),
//   * counts failures for identifiers that have no account (auth_signin_failed),
//     so the pause message looks the same for real and unknown accounts,
//   * sends the "account paused" and "password changed" emails queued by the
//     database (auth_signin_notices) through the system's own mailer.

export const LOCK_MESSAGE = "Too many wrong attempts. Try again in 15 minutes, or reset your password now.";

export function isLockMessage(text) {
  return /too many wrong attempts/i.test(String(text || ""));
}

export function createSigninLock({ supabaseUrl, serviceKey, product, resetUrl, send }) {
  const headers = () => ({ apikey: serviceKey, Authorization: `Bearer ${serviceKey}`, "Content-Type": "application/json" });

  async function rpc(name, args) {
    if (!serviceKey || !supabaseUrl) return null;
    const response = await fetch(`${supabaseUrl}/rest/v1/rpc/${name}`, {
      method: "POST",
      headers: headers(),
      body: JSON.stringify(args),
      signal: AbortSignal.timeout(8000),
    });
    if (!response.ok) throw new Error(`${name} ${response.status}`);
    return response.json().catch(() => null);
  }

  /** True when a reset link may be sent (max 3 per account per hour). Errors allow it. */
  async function resetAllowed(identifier) {
    try {
      const ok = await rpc("auth_reset_allowed", { _identifier: identifier });
      return ok !== false;
    } catch (error) {
      console.error("[signin] reset limit check failed:", error?.message);
      return true;
    }
  }

  /** A sign-in with this identifier failed: count it when there is no account; true when paused. */
  async function failed(identifier) {
    try {
      const status = await rpc("auth_signin_failed", { _identifier: identifier });
      return status?.locked === true;
    } catch {
      return false;
    }
  }

  /** True when the identifier (email / phone) is paused right now. */
  async function locked(identifier) {
    try {
      const status = await rpc("auth_signin_status", { _identifier: identifier });
      return status?.locked === true;
    } catch {
      return false;
    }
  }

  // product / resetUrl may be fixed text or async (userId) => text (shop name, the shop's own reset page).
  const resolve = async (value, userId, fallback) => {
    try { const v = typeof value === "function" ? await value(userId) : value; return v || fallback; } catch { return fallback; }
  };

  // Returns { subject, layout }: the send route draws it in the one JMSURF email layout.
  function message(kind, email, when, product, link) {
    const stamp = when.toLocaleString("en-GB", { timeZone: "Africa/Nairobi", day: "numeric", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit" });
    const rows = [["Account", email], ["When", `${stamp} EAT`]];
    const button = link ? { label: "Reset password", url: link } : undefined;
    if (kind === "locked") {
      return {
        subject: `Your ${product} account was paused`,
        layout: {
          heading: "Your sign-in was paused",
          paragraphs: ["Too many wrong passwords. Try again in 15 minutes, or reset your password."],
          rows, button,
          notice: { tone: "danger", text: "Not you? Reset your password now." },
        },
      };
    }
    return {
      subject: `Your ${product} password was changed`,
      layout: {
        heading: "Your password was changed",
        rows, button,
        notice: { tone: "danger", text: "Not you? Reset your password now." },
      },
    };
  }

  let running = false;
  async function sendPending() {
    if (running || !serviceKey || !supabaseUrl) return;
    running = true;
    try {
      const list = await fetch(
        `${supabaseUrl}/rest/v1/auth_signin_notices?sent_at=is.null&tries=lt.5&order=id.asc&limit=20&select=id,user_id,email,kind,created_at,tries`,
        { headers: headers(), signal: AbortSignal.timeout(8000) },
      );
      if (!list.ok) return;
      const rows = await list.json().catch(() => []);
      for (const row of Array.isArray(rows) ? rows : []) {
        // Claim the row first so a second server never sends it twice.
        const claim = await fetch(`${supabaseUrl}/rest/v1/auth_signin_notices?id=eq.${row.id}&sent_at=is.null`, {
          method: "PATCH",
          headers: { ...headers(), Prefer: "return=representation" },
          body: JSON.stringify({ sent_at: new Date().toISOString() }),
        });
        const claimed = claim.ok ? await claim.json().catch(() => []) : [];
        if (!Array.isArray(claimed) || !claimed.length) continue;
        // Old notices (server was down for hours) are not worth sending any more.
        const age = Date.now() - new Date(row.created_at).getTime();
        if (!row.email || age > 6 * 3600_000) continue;
        let error = null;
        try {
          const name = await resolve(product, row.user_id, "JMSURF");
          const link = await resolve(resetUrl, row.user_id, "");
          const mail = message(row.kind, row.email, new Date(row.created_at), name, link);
          const result = await send({ to: row.email, ...mail });
          if (!result?.ok) error = result?.error || "not sent";
        } catch (ex) {
          error = ex?.message || String(ex);
        }
        if (error) {
          console.error(`[signin] ${row.kind} email failed:`, error);
          await fetch(`${supabaseUrl}/rest/v1/auth_signin_notices?id=eq.${row.id}`, {
            method: "PATCH",
            headers: headers(),
            body: JSON.stringify({ sent_at: null, tries: (row.tries || 0) + 1, last_error: String(error).slice(0, 300) }),
          }).catch(() => {});
        }
      }
    } catch (error) {
      console.error("[signin] notices:", error?.message);
    } finally {
      running = false;
    }
  }

  function start() {
    if (!serviceKey || !supabaseUrl) return;
    setTimeout(() => void sendPending(), 15_000);
    setInterval(() => void sendPending(), 30_000).unref?.();
  }

  return { resetAllowed, failed, locked, start, sendPending };
}
