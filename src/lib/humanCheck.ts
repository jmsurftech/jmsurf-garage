// Cloudflare Turnstile human check (owner 12-18: bots were creating accounts). GoTrue refuses sign-up
// and password sign-in without a token; the server refuses reset links, confirmation resends and
// phone sign-in without one. The widget only runs on its registered hosts (jmsurfgarage.co.ke and
// subdomains, the hub's jmsurfsys.co.ke); a company's own domain signs in through the server.
import { supabase } from "@/integrations/supabase/client";

/** True where the Turnstile widget can run. */
export function humanCheckHost(host: string = typeof window === "undefined" ? "" : window.location.hostname): boolean {
  const h = host.toLowerCase();
  return h === "jmsurfgarage.co.ke" || h.endsWith(".jmsurfgarage.co.ke") || h.endsWith(".jmsurfsys.co.ke");
}

export const HUMAN_CHECK_MESSAGE = "The security check expired or failed. Please try again.";
export const HUMAN_CHECK_NEEDED = "Please complete the security check above the button, then try again.";

/** GoTrue's "captcha protection: request disallowed (...)" in plain words. */
export function friendlyCaptcha(message: string): string {
  return /captcha/i.test(message || "") ? HUMAN_CHECK_MESSAGE : message;
}

type SignInResult = { data: { user: any; session: any }; error: { message: string; code?: string; status?: number } | null };

/**
 * Password sign-in. Our own addresses: straight to GoTrue with the Turnstile token. A company's own
 * domain (no widget there): the server signs in for the page and hands the session over.
 */
export async function passwordSignIn(email: string, password: string, captchaToken: string): Promise<SignInResult> {
  if (humanCheckHost()) {
    const { data, error } = await supabase.auth.signInWithPassword({ email, password, options: { captchaToken } });
    return {
      data: { user: data?.user ?? null, session: data?.session ?? null },
      error: error ? { message: friendlyCaptcha(error.message), code: (error as any).code, status: error.status } : null,
    };
  }
  const none = { user: null, session: null };
  let response: Response;
  try {
    response = await fetch("/api/auth/sign-in", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ email, password }),
    });
  } catch {
    return { data: none, error: { message: "Could not reach the sign-in service. Check your internet and try again." } };
  }
  const body = (await response.json().catch(() => ({}))) as Record<string, string>;
  if (!response.ok || !body.access_token) {
    return { data: none, error: { message: body.msg || "Could not sign in", code: body.error_code, status: response.status } };
  }
  const { data, error } = await supabase.auth.setSession({ access_token: body.access_token, refresh_token: body.refresh_token });
  return { data: { user: data?.user ?? null, session: data?.session ?? null }, error: error ? { message: error.message } : null };
}
