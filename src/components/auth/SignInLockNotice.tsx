import { useState } from "react";
import { ShieldAlert } from "lucide-react";
import { requestPasswordReset } from "@/lib/platformEmail";
import { SIGNIN_LOCK_MESSAGE } from "@/lib/signinLock";

/**
 * Shown when an account is paused after too many wrong attempts: the standard
 * message with the reset button right there. With an email typed in, the button
 * sends the reset link at once; otherwise it opens the reset page.
 */
export default function SignInLockNotice({ email, resetHref = "/reset-password", className = "" }: { email?: string; resetHref?: string; className?: string }) {
  const [state, setState] = useState<"idle" | "sending" | "sent">("idle");
  const address = (email || "").trim();
  const canSend = /@/.test(address);

  const send = async () => {
    if (!canSend) { window.location.assign(resetHref); return; }
    setState("sending");
    try { await requestPasswordReset(address); } catch { /* same reply either way */ }
    setState("sent");
  };

  return (
    <div role="alert" className={`rounded-xl border border-destructive/30 bg-destructive/10 p-3 text-sm text-destructive ${className}`}>
      <p className="flex items-start gap-2"><ShieldAlert className="mt-0.5 h-4 w-4 shrink-0" />{SIGNIN_LOCK_MESSAGE}</p>
      {state === "sent" ? (
        <p className="mt-2 text-foreground">If that email is registered, a reset link is on its way. It works once and expires in 1 hour.</p>
      ) : (
        <button type="button" onClick={send} disabled={state === "sending"}
          className="mt-2 inline-flex h-9 items-center rounded-lg bg-destructive px-3 text-sm font-semibold text-destructive-foreground hover:bg-destructive/90 disabled:opacity-50">
          {state === "sending" ? "Sending…" : canSend ? "Email me a reset link" : "Reset your password"}
        </button>
      )}
    </div>
  );
}
