import { supabase } from "@/integrations/supabase/client";

/** JMSURF sign-in standard: the same words everywhere an account is paused. */
export const SIGNIN_LOCK_MESSAGE = "Too many wrong attempts. Try again in 15 minutes, or reset your password now.";

/** True when an error (or its message) is the account-paused reply. */
export function isSigninLock(err: unknown): boolean {
  const text = typeof err === "string" ? err : String((err as { message?: string })?.message ?? "");
  return /too many wrong attempts/i.test(text);
}

/** True for "wrong email / password" replies (not network trouble or an unverified email). */
export function isWrongCredentials(err: unknown): boolean {
  const e = err as { message?: string; code?: string } | null;
  const text = `${e?.message ?? ""} ${e?.code ?? ""}`;
  return /invalid login|invalid_credentials|invalid_grant|wrong (email|phone)/i.test(text);
}

/**
 * A sign-in with this email or phone just failed. Real accounts are counted by the
 * server; this counts an identifier that has no account, so the pause looks the same
 * either way. Resolves true when the account is paused now.
 */
export async function signinFailed(identifier: string): Promise<boolean> {
  const id = identifier.trim();
  if (!id) return false;
  try {
    const { data } = await (supabase as any).rpc("auth_signin_failed", { _identifier: id });
    return (data as { locked?: boolean } | null)?.locked === true;
  } catch {
    return false;
  }
}

/** After a password reset: sign this account out everywhere else. */
export async function signOutOtherDevices(): Promise<void> {
  try {
    await supabase.auth.signOut({ scope: "others" });
  } catch {
    /* the password is already changed; other devices drop off when their session ends */
  }
}
