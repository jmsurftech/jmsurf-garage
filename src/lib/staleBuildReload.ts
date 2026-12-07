/**
 * Open tabs move to a new release by themselves, within about 30 seconds of the deploy.
 *
 * While the tab is in view it asks every 20 s for /build.json (a few bytes, never cached; written by the vite
 * plugin in vite.config.ts) and compares the id with its own build. /build.json and not the entry script:
 * Cloudflare keeps /assets/* for a year, so an old script file keeps answering. When a newer build is live a
 * small bar shows "A new version is ready - Update now", and the tab reloads by itself at the first quiet
 * moment: straight away when it is out of sight, on the next page change, or after 8 s without a touch. Never
 * mid-sale (the till reports a cart or a payment in progress with setTillBusy), and an open pop-up or a
 * half-typed field also waits.
 *
 * With the offline service worker the reload waits for the new worker to take over first, so the tab opens the
 * new files and not the old saved copy - but at most 30 s: on a slow line the switch can take minutes, so then
 * the old worker and its saved pages are dropped and the release loads straight from the network (the new
 * worker installs again in the background). One automatic reload per release per device, so nothing can loop.
 * Same behaviour as JMSURF POS (12-07).
 */
declare const __APP_BUILD_ID__: string | undefined;

const BUILD_ID = typeof __APP_BUILD_ID__ === "string" ? __APP_BUILD_ID__ : "dev";
const CHECK_MS = 20_000;
const IDLE_MS = 8_000;
const FORCE_MS = 30_000;
const TRIES_KEY = "garage-new-build-tries";
const BAR_ID = "app-update-bar";

let tillBusy = false;
let newBuild = false;
let liveId = "";
let lastTouch = Date.now();
let idleTimer: number | null = null;
let reloading = false;
let workerSwitched = false;
let waitingForWorker = false;
let forced = false;

/** The till says a sale is in progress (cart, payment, checkout): no automatic reload until it is done. */
export function setTillBusy(busy: boolean) {
  tillBusy = busy;
  if (!busy && newBuild) reloadWhenQuiet();
}

/** A text field with something typed in it has focus. */
export function typing(): boolean {
  const el = document.activeElement as HTMLInputElement | HTMLTextAreaElement | null;
  if (!el) return false;
  if (el.isContentEditable) return true;
  return (el.tagName === "INPUT" || el.tagName === "TEXTAREA") && !!el.value && !/^(checkbox|radio|button|submit|reset|range|color|hidden)$/i.test(el.type || "");
}

/** Nothing would be lost by reloading now. */
export function quiet(): boolean {
  if (tillBusy) return false;
  if (document.querySelector('[role="dialog"], [role="alertdialog"], [aria-modal="true"]')) return false;
  return !typing();
}

/** One automatic reload per release on this device: false when this release was already tried. */
export function takeReloadTry(id: string, now = Date.now()): boolean {
  if (!id) return true;
  try {
    const saved: unknown = JSON.parse(localStorage.getItem(TRIES_KEY) || "{}");
    const map = saved && typeof saved === "object" && !Array.isArray(saved) ? (saved as Record<string, number>) : {};
    if (map[id]) return false;
    localStorage.setItem(TRIES_KEY, JSON.stringify({ [id]: now }));
  } catch { /* storage blocked: reload once in this tab (the reloading flag) */ }
  return true;
}

/** Asks /build.json whether a newer release is live. */
export async function checkForNewBuild(): Promise<boolean> {
  if (newBuild) return true;
  if (BUILD_ID === "dev" || navigator.onLine === false) return false;
  try {
    const res = await fetch(`/build.json?t=${Date.now()}`, { cache: "no-store" });
    if (!res.ok) return false;
    const { id } = (await res.json()) as { id?: string };
    if (id && id !== BUILD_ID) { newBuild = true; liveId = id; showUpdateBar(); reloadWhenQuiet(); }
  } catch { /* no answer: try again later */ }
  return newBuild;
}

/**
 * True once the offline worker of the new release has taken over (or there is no worker), so a reload opens
 * the new files. Waits at most FORCE_MS; after that the reload drops the old worker and loads from the network.
 */
function newWorkerReady(): boolean {
  const sw = typeof navigator !== "undefined" ? navigator.serviceWorker : undefined;
  if (!sw?.controller || workerSwitched) return true;
  if (!waitingForWorker) {
    waitingForWorker = true;
    sw.addEventListener("controllerchange", () => { workerSwitched = true; if (newBuild) reloadWhenQuiet(); }, { once: true });
    sw.getRegistration().then((reg) => reg?.update()).catch(() => undefined);
    window.setTimeout(() => { if (!workerSwitched) { forced = true; workerSwitched = true; if (newBuild) reloadWhenQuiet(); } }, FORCE_MS);
  }
  return false;
}

/** Old worker and saved pages out, then reload: the page and its files come from the network. */
async function hardReload() {
  try {
    const regs = (await navigator.serviceWorker?.getRegistrations?.()) || [];
    await Promise.all(regs.map((r) => r.unregister()));
  } catch { /* nothing to drop */ }
  try { await caches.delete("pages-cache"); } catch { /* no cache storage */ }
  window.location.reload();
}

/** Tells registerSW not to show its own "new version" card: this tab is already being moved over. */
function markReloading() {
  (window as unknown as { __appBuildReload?: boolean }).__appBuildReload = true;
}

/** "Update now": the person asked, so no waiting for a quiet moment or for the worker. */
export async function updateNow() {
  reloading = true;
  markReloading();
  await hardReload();
}

/** A small bar at the top: "A new version is ready - Update now". Plain DOM, so it shows on every screen. */
function showUpdateBar() {
  if (typeof document === "undefined" || document.getElementById(BAR_ID)) return;
  markReloading();
  document.getElementById("jd-update")?.remove();
  const bar = document.createElement("div");
  bar.id = BAR_ID;
  bar.setAttribute("role", "status");
  bar.style.cssText = "position:fixed;top:calc(8px + env(safe-area-inset-top));left:50%;transform:translateX(-50%);z-index:2147483000;display:flex;align-items:center;gap:10px;padding:8px 8px 8px 14px;border-radius:999px;background:#0f172a;color:#fff;font:600 13px/1.2 system-ui,sans-serif;box-shadow:0 10px 30px -10px rgba(0,0,0,.5);max-width:calc(100vw - 24px);white-space:nowrap";
  const text = document.createElement("span");
  text.textContent = "A new version is ready";
  const btn = document.createElement("button");
  btn.type = "button";
  btn.textContent = "Update now";
  btn.style.cssText = "border:0;border-radius:999px;padding:7px 14px;background:#22c55e;color:#04210f;font:700 13px/1 system-ui,sans-serif;cursor:pointer";
  btn.addEventListener("click", () => { btn.textContent = "Updating…"; void updateNow(); });
  bar.append(text, btn);
  document.body.appendChild(bar);
}

async function reloadNow() {
  if (reloading) return;
  // Not before the new files are on this device (see newWorkerReady): no reload into the old copy.
  if (!newWorkerReady()) return;
  if (!quiet()) { reloadWhenQuiet(); return; }
  if (!takeReloadTry(liveId)) return;
  reloading = true;
  markReloading();
  if (forced) { await hardReload(); return; }
  window.location.reload();
}

function reloadWhenQuiet() {
  if (idleTimer) window.clearTimeout(idleTimer);
  if (document.hidden && !tillBusy) { void reloadNow(); return; }
  const wait = Math.max(1_000, IDLE_MS - (Date.now() - lastTouch));
  idleTimer = window.setTimeout(() => {
    idleTimer = null;
    if (Date.now() - lastTouch >= IDLE_MS - 50 && quiet()) void reloadNow();
    else reloadWhenQuiet();
  }, wait);
}

/** Call on an in-app page change: once a newer build is live the next page opens on it. */
export function reloadIfNewBuild() {
  if (newBuild && !tillBusy) void reloadNow();
}

export function installStaleBuildReload() {
  if (typeof window === "undefined" || BUILD_ID === "dev") return;
  const w = window as unknown as { __appBuildWatch?: boolean };
  if (w.__appBuildWatch) return;
  w.__appBuildWatch = true;
  for (const e of ["pointerdown", "keydown", "touchstart", "wheel"]) {
    window.addEventListener(e, () => { lastTouch = Date.now(); }, { passive: true, capture: true });
  }
  document.addEventListener("visibilitychange", () => {
    if (newBuild) reloadWhenQuiet();
    else if (!document.hidden) void checkForNewBuild();
  });
  window.addEventListener("online", () => void checkForNewBuild());
  // Only while the tab is in view: a hidden tab checks when it is looked at again.
  window.setInterval(() => { if (!document.hidden) void checkForNewBuild(); }, CHECK_MS);
  // First look soon after opening (a tab restored from an old copy finds out at once).
  window.setTimeout(() => { if (!document.hidden) void checkForNewBuild(); }, 3_000);
}

/** Tests only. */
export function __resetForTests() {
  tillBusy = false; newBuild = false; reloading = false; liveId = ""; lastTouch = Date.now();
  workerSwitched = false; waitingForWorker = false; forced = false;
  if (idleTimer) window.clearTimeout(idleTimer);
  idleTimer = null;
}
