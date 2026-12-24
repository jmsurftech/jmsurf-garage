import { useEffect, useRef, useState } from "react";
import { Loader } from "@/components/Loader";
import { createPortal } from "react-dom";
import { DialogBox } from "@/components/DialogBox";
import { Download, X, Loader2, Share, PlusSquare, ExternalLink, CheckCircle2 } from "lucide-react";

type Platform = "ios" | "android" | "desktop";

function detectPlatform(): Platform {
  const ua = window.navigator.userAgent;
  if (/iPad|iPhone|iPod/.test(ua) || (/Macintosh/.test(ua) && "ontouchend" in document)) return "ios";
  if (/Android/.test(ua)) return "android";
  return "desktop";
}

/** WhatsApp, Facebook, Instagram, TikTok… open links in their own browser, which cannot install apps. */
function inAppBrowser(): boolean {
  const ua = window.navigator.userAgent;
  return /FBAN|FBAV|FB_IAB|Instagram|Line\/|TikTok|Snapchat|WhatsApp|; wv\)/i.test(ua);
}

/** iPhone browsers other than Safari (Chrome, Firefox, Edge on iOS) can't add to the home screen from a page. */
function iosNotSafari(): boolean {
  return /CriOS|FxiOS|EdgiOS|OPiOS/i.test(window.navigator.userAgent);
}

const isStandalone = () =>
  window.matchMedia?.("(display-mode: standalone)").matches || (window.navigator as any).standalone === true;

/** Opens this page in Chrome on Android (from an in-app browser). */
function chromeIntentUrl(): string {
  const { host, pathname, search } = window.location;
  return `intent://${host}${pathname}${search}#Intent;scheme=https;package=com.android.chrome;end`;
}

/**
 * "Install app": puts the app on the phone home screen, desktop or taskbar.
 * Chrome, Edge, Samsung Internet and other Android browsers: one tap opens the browser's own install
 * box. If the browser is still getting the app ready, the box waits a few seconds and then offers
 * "Install now". iPhone/iPad: Apple only allows Share → Add to Home Screen, so that is shown with pictures.
 * Hidden once the app is already running installed.
 */
export default function InstallAppButton({ className }: { className?: string }) {
  const [prompt, setPrompt] = useState<any>(() => (window as any).__installPrompt || null);
  const [installed, setInstalled] = useState(isStandalone);
  const [open, setOpen] = useState(false);
  const [waited, setWaited] = useState(false);
  const [done, setDone] = useState(false);
  const timer = useRef<number | null>(null);

  useEffect(() => {
    const refresh = () => {
      setPrompt((window as any).__installPrompt || null);
      setInstalled(isStandalone());
    };
    const installedNow = () => { setDone(true); setInstalled(true); };
    window.addEventListener("jmsurf:install-available", refresh);
    window.addEventListener("appinstalled", installedNow);
    return () => {
      window.removeEventListener("jmsurf:install-available", refresh);
      window.removeEventListener("appinstalled", installedNow);
      if (timer.current) window.clearTimeout(timer.current);
    };
  }, []);

  const platform = detectPlatform();
  const wrapped = inAppBrowser();

  const runPrompt = async (p: any) => {
    try {
      await p.prompt();
      const choice = await p.userChoice;
      if (choice?.outcome === "accepted") { setDone(true); setInstalled(true); setOpen(false); }
    } catch {
      setWaited(true);
      setOpen(true);
    }
    (window as any).__installPrompt = null;
    setPrompt(null);
  };

  const install = () => {
    const p = prompt || (window as any).__installPrompt;
    if (p && !wrapped) { runPrompt(p); return; }
    setOpen(true);
    setWaited(false);
    // The browser offers installing once the app is ready (a few seconds after the first visit).
    if (!wrapped && platform !== "ios") {
      if (timer.current) window.clearTimeout(timer.current);
      timer.current = window.setTimeout(() => setWaited(true), 12000);
    } else {
      setWaited(true);
    }
  };

  if (installed && !done) return null;

  const ready = !!prompt && !wrapped;

  return (
    <>
      {!installed && (
        <button
          type="button"
          onClick={install}
          className={className || "flex items-center gap-2 rounded-lg border border-sidebar-border px-3 py-2 text-xs font-medium text-sidebar-foreground/80 hover:text-sidebar-primary-foreground"}
        >
          <Download className="h-4 w-4" />
          Install app
        </button>
      )}
      {/* On the page body: the side menu has a transform, which would trap a fixed box inside it. */}
      {open && createPortal(
        <div className="fixed inset-0 z-[100] flex items-end justify-center bg-black/50 p-4 sm:items-center" onClick={() => setOpen(false)}>
          <DialogBox onClose={() => setOpen(false)} label="Install the app" className="w-full max-w-sm rounded-2xl border border-border bg-card p-5 text-card-foreground shadow-2xl" onClick={(e) => e.stopPropagation()}>
            <div className="mb-3 flex items-start justify-between gap-3">
              <h3 className="font-display font-semibold">Install on this {platform === "desktop" ? "computer" : "phone"}</h3>
              <button onClick={() => setOpen(false)} className="text-muted-foreground hover:text-foreground" aria-label="Close"><X className="h-4 w-4" /></button>
            </div>

            {done ? (
              <p className="flex items-center gap-2 text-sm"><CheckCircle2 className="h-5 w-5 text-success" /> Installed. Open it from your {platform === "desktop" ? "desktop or Start menu" : "home screen"}.</p>
            ) : wrapped ? (
              <div className="space-y-3 text-sm">
                <p className="text-muted-foreground">This page is open inside another app (WhatsApp, Facebook…), which cannot install apps. Open it in {platform === "ios" ? "Safari" : "Chrome"} first.</p>
                {platform === "android" ? (
                  <a href={chromeIntentUrl()} className="flex h-11 w-full items-center justify-center gap-2 rounded-xl bg-primary font-semibold text-primary-foreground"><ExternalLink className="h-4 w-4" /> Open in Chrome</a>
                ) : (
                  <p className="text-muted-foreground">Tap the ⋯ menu, then “Open in browser”, then come back to Install app.</p>
                )}
              </div>
            ) : ready ? (
              <button type="button" onClick={() => runPrompt(prompt)} className="flex h-12 w-full items-center justify-center gap-2 rounded-xl bg-primary text-base font-semibold text-primary-foreground shadow">
                <Download className="h-5 w-5" /> Install now
              </button>
            ) : platform === "ios" ? (
              <div className="space-y-3 text-sm">
                {iosNotSafari() && <p className="rounded-lg bg-warning/15 px-3 py-2 text-xs">On iPhone only Safari can add apps to the home screen. Open this page in Safari.</p>}
                <ol className="space-y-2.5">
                  <li className="flex items-center gap-3"><span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-muted"><Share className="h-4 w-4 text-info" /></span> Tap the <b>Share</b> button at the bottom of Safari.</li>
                  <li className="flex items-center gap-3"><span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-muted"><PlusSquare className="h-4 w-4" /></span> Choose <b>Add to Home Screen</b>, then <b>Add</b>.</li>
                </ol>
                <p className="text-xs text-muted-foreground">Apple does not let websites install themselves, so these two taps are needed once.</p>
              </div>
            ) : !waited ? (
              <p className="flex items-center gap-2 text-sm text-muted-foreground"><Loader kind="sweep" size="sm" /> Getting the app ready to install…</p>
            ) : (
              <div className="space-y-2 text-sm">
                <p className="text-muted-foreground">Your browser did not offer the install box. Install it from the browser menu:</p>
                <ol className="list-decimal space-y-1.5 pl-5 text-muted-foreground">
                  {platform === "android" ? (
                    <><li>Tap the browser menu (⋮).</li><li>Tap <b>Install app</b> or <b>Add to Home screen</b>.</li></>
                  ) : (
                    <><li>Click the install icon at the right end of the address bar,</li><li>or the browser menu (⋮) → <b>Install JMSURF Garage</b> / <b>Apps → Install this site as an app</b>.</li></>
                  )}
                </ol>
                <p className="text-xs text-muted-foreground">Already installed? Open it from {platform === "desktop" ? "the Start menu, desktop or taskbar" : "the home screen"}: the browser only offers it once.</p>
              </div>
            )}
          </DialogBox>
        </div>,
        document.body,
      )}
    </>
  );
}
