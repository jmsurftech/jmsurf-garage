// Cloudflare Turnstile human check (owner 12-18: bots were creating accounts). Same widget as JMSURF
// SMS: script loaded once, explicit render, follows light/dark, reset after every attempt. Renders
// nothing on hosts the widget is not registered for (a company's own domain): getToken() is "" there.
import { forwardRef, useEffect, useImperativeHandle, useRef, useState } from "react";
import { humanCheckHost } from "@/lib/humanCheck";

export const TURNSTILE_SITE_KEY: string = import.meta.env.VITE_TURNSTILE_SITE_KEY || "0x4AAAAAAG0z74zrMugP7Vjx";
const SCRIPT_URL = "https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit";

type TurnstileApi = {
  render: (el: HTMLElement, options: Record<string, unknown>) => string;
  reset: (id: string) => void;
  remove: (id: string) => void;
};
declare global {
  interface Window {
    turnstile?: TurnstileApi;
  }
}

let loading: Promise<TurnstileApi> | null = null;
/** Loads the Turnstile script once per page. */
function loadTurnstile(): Promise<TurnstileApi> {
  if (window.turnstile) return Promise.resolve(window.turnstile);
  if (!loading) {
    loading = new Promise<TurnstileApi>((resolve, reject) => {
      const script = document.createElement("script");
      script.src = SCRIPT_URL;
      script.async = true;
      script.defer = true;
      script.onload = () => (window.turnstile ? resolve(window.turnstile) : reject(new Error("Turnstile missing")));
      script.onerror = () => {
        loading = null;
        script.remove();
        reject(new Error("Could not load the security check. Check your internet, then reload the page."));
      };
      document.head.appendChild(script);
    });
  }
  return loading;
}

export type TurnstileHandle = {
  /** Current token, waiting up to 20 s for the check to finish. "" when none (or no widget on this host). */
  getToken: () => Promise<string>;
  /** Tokens work once: call after every attempt. */
  reset: () => void;
};

export const Turnstile = forwardRef<TurnstileHandle, { action?: string; className?: string }>(function Turnstile(
  { action, className },
  ref,
) {
  const enabled = humanCheckHost();
  const box = useRef<HTMLDivElement>(null);
  const widget = useRef<string | null>(null);
  const token = useRef("");
  const waiters = useRef<((value: string) => void)[]>([]);
  const [failed, setFailed] = useState("");
  const [dark, setDark] = useState(false);

  // follow the page's light/dark switch (Turnstile cannot change theme after render)
  useEffect(() => {
    const root = document.documentElement;
    const sync = () => setDark(root.classList.contains("dark"));
    sync();
    const observer = new MutationObserver(sync);
    observer.observe(root, { attributes: true, attributeFilter: ["class"] });
    return () => observer.disconnect();
  }, []);

  useEffect(() => {
    if (!enabled) return;
    let cancelled = false;
    const settle = (value: string) => {
      token.current = value;
      if (value) {
        const pending = waiters.current;
        waiters.current = [];
        pending.forEach((resolve) => resolve(value));
      }
    };
    loadTurnstile()
      .then((api) => {
        if (cancelled || !box.current) return;
        setFailed("");
        widget.current = api.render(box.current, {
          sitekey: TURNSTILE_SITE_KEY,
          theme: dark ? "dark" : "light",
          size: "flexible",
          action,
          "refresh-expired": "auto",
          callback: (value: string) => {
            setFailed("");
            settle(value);
          },
          "expired-callback": () => settle(""),
          "timeout-callback": () => settle(""),
          "error-callback": () => {
            settle("");
            setFailed("The security check could not finish. Check your connection, then try again.");
          },
        });
      })
      .catch((error: unknown) => {
        if (!cancelled) setFailed(error instanceof Error ? error.message : "Could not load the security check.");
      });
    return () => {
      cancelled = true;
      token.current = "";
      if (widget.current && window.turnstile) window.turnstile.remove(widget.current);
      widget.current = null;
    };
  }, [dark, action, enabled]);

  useImperativeHandle(
    ref,
    () => ({
      getToken: () =>
        !enabled
          ? Promise.resolve("")
          : token.current
            ? Promise.resolve(token.current)
            : new Promise<string>((resolve) => {
                waiters.current.push(resolve);
                window.setTimeout(() => {
                  waiters.current = waiters.current.filter((w) => w !== resolve);
                  resolve(token.current);
                }, 20_000);
              }),
      reset: () => {
        token.current = "";
        if (widget.current && window.turnstile) window.turnstile.reset(widget.current);
      },
    }),
    [enabled],
  );

  if (!enabled) return null;
  return (
    <div className={`auth-human ${className || ""}`}>
      <div ref={box} className="turnstile-box" />
      {failed && <p className="mt-1.5 text-xs text-destructive">{failed}</p>}
    </div>
  );
});

/** Token for the next attempt; throws a friendly message when the check has not finished. */
export async function humanToken(handle: TurnstileHandle | null): Promise<string> {
  if (!humanCheckHost()) return "";
  const token = (await handle?.getToken()) ?? "";
  if (!token) throw new Error("Please complete the security check above the button, then try again.");
  return token;
}
