// Design audit of every JMSURF Garage screen: website, workshop app (public demo garage), its customer pages, super admin.
//   node scripts/design-audit.mjs            live site
//   DIST=dist node scripts/design-audit.mjs  the same pages with this checkout's build served in place of the live files
// SHARD=1/3 runs one part of three, so parts can run side by side. ONLY=site,app,customer,admin  PATHS=/garage,/pos (exact)  OUT=folder  SHOTS=0  PW=path to playwright-core  WORKERS=3
// Safety: the app part signs in to the public demo; every write is answered here and never sent. The admin part uses
// made-up rows (design-audit-admin.mjs) and lets no data call out at all.
import fs from "node:fs";
import path from "node:path";
import { createRequire } from "node:module";
import { adminAnswer, adminSession } from "./design-audit-admin.mjs";
const { chromium } = createRequire(import.meta.url)(process.env.PW || "playwright-core");
const ONLY = (process.env.ONLY || "site,app,customer,admin").split(","), DIST = process.env.DIST ? path.resolve(process.env.DIST) : "";
const OUT = path.resolve(process.env.OUT || "audit-out"), PATHS = process.env.PATHS ? process.env.PATHS.split(",") : null, WORKERS = +(process.env.WORKERS || 3);
const SITE = "https://jmsurfgarage.co.ke", APP = "https://app.jmsurfgarage.co.ke", ADMIN = "https://admin.jmsurfgarage.co.ke";
fs.mkdirSync(OUT, { recursive: true });
const appSrc = fs.readFileSync(new URL("../src/App.tsx", import.meta.url), "utf8");
const areas = ["workshop", "specialist", "integrations"].map((a) => fs.readFileSync(new URL(`../src/garage/${a}/index.ts`, import.meta.url), "utf8")).join("\n");
const redirect = /Navigate|:|ToAppRoot|\*/;

const found = {};
const add = (rule, key, page, sample) => { const e = ((found[rule] ||= {})[key] ||= { n: 0, pages: new Set(), sample }); e.n++; e.pages.add(page); };

function probe(only) {
  const cv = (window.__cv ||= document.createElement("canvas").getContext("2d", { willReadFrequently: true })), cache = (window.__cc ||= {});
  const parse = (s) => cache[s] || (cache[s] = (() => { cv.clearRect(0, 0, 1, 1); cv.fillStyle = "#000"; cv.fillStyle = s; cv.fillRect(0, 0, 1, 1); const d = cv.getImageData(0, 0, 1, 1).data; return [d[0], d[1], d[2], d[3] / 255]; })());
  const lin = (v) => { v /= 255; return v <= .04045 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4; };
  const lum = (c) => .2126 * lin(c[0]) + .7152 * lin(c[1]) + .0722 * lin(c[2]);
  const over = (t, u) => [0, 1, 2].map((i) => t[i] * t[3] + u[i] * (1 - t[3])).concat(1);
  const ratio = (a, b) => { const x = lum(a), y = lum(b); return (Math.max(x, y) + .05) / (Math.min(x, y) + .05); };
  // every possible backdrop (a gradient gives one per stop); null when a picture is behind the text
  const backs = (el) => { const layers = []; for (let e = el; e; e = e.parentElement) { const s = getComputedStyle(e), r = e.getBoundingClientRect();
      if (e !== el && /(^|\s)(absolute|fixed)/.test(e.className?.toString?.() || "") && !r.width) continue;
      if (/url\(/.test(s.backgroundImage)) return null;
      const g = s.backgroundImage.match(/(?:rgba?|oklch|oklab|color|hsla?)\([^)]*\)/g); if (g) { const cs = g.map(parse); layers.push(cs); if (cs.every((c) => c[3] > .95)) break; }
      const c = parse(s.backgroundColor); if (c[3] > 0) { layers.push([c]); if (c[3] > .95) break; } }
    let base = [document.documentElement.classList.contains("dark") ? [10, 12, 16, 1] : [255, 255, 255, 1]];
    for (const l of layers.reverse()) base = l.flatMap((c) => base.map((b) => over(c, b))).slice(0, 12); return base; };
  const name = (el) => el.tagName.toLowerCase() + (el.id && !/^(radix|:r)/.test(el.id) ? "#" + el.id : "") + (el.className?.toString?.() || "").trim().split(/\s+/).filter((c) => c && !/^(hover|focus|active|group|peer|transition|duration|ease|data)/.test(c)).slice(0, 5).map((c) => "." + c).join("");
  const vis = (el) => { const r = el.getBoundingClientRect(); if (r.width < 2 || r.height < 2 || el.closest(".sr-only,[aria-hidden=true],[inert]")) return null;
    if (!el.checkVisibility({ opacityProperty: true, visibilityProperty: true, contentVisibilityAuto: true })) return null;
    for (let e = el.parentElement; e && e !== document.body; e = e.parentElement) { const s = getComputedStyle(e); if (s.overflow !== "visible") { const q = e.getBoundingClientRect(); if (r.right <= q.left + 1 || r.left >= q.right - 1 || r.bottom <= q.top + 1 || r.top >= q.bottom - 1) return null; } } return r; };
  const shown = (el) => { const r = el.getBoundingClientRect(), o = { left: r.left, right: r.right, top: r.top, bottom: r.bottom }; for (let e = el.parentElement; e && e !== document.body; e = e.parentElement) if (getComputedStyle(e).overflow !== "visible") { const q = e.getBoundingClientRect(); o.left = Math.max(o.left, q.left); o.right = Math.min(o.right, q.right); o.top = Math.max(o.top, q.top); o.bottom = Math.min(o.bottom, q.bottom); } return o; };
  const out = [], W = document.documentElement.clientWidth, coarse = matchMedia("(pointer:coarse)").matches;
  const label = (el) => (el.innerText || el.getAttribute("aria-label") || el.title || el.value || "").trim().replace(/\s+/g, " ").slice(0, 40);
  const seen = new Set(), tw = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
  while (tw.nextNode()) { const t = tw.currentNode.textContent.trim(), el = tw.currentNode.parentElement;
    if (t.length < 2 || !el || seen.has(el) || el.closest("svg,script,style,noscript,option,.zd-sheet,[class*='zd-']")) continue; seen.add(el);
    if (!vis(el)) continue; const s = getComputedStyle(el), px = parseFloat(s.fontSize);
    if (px < 11.9 && only !== "contrast") out.push(["small-text", name(el), `${px}px "${t.slice(0, 40)}"`]);
    if (s.webkitBackgroundClip === "text" || s.webkitTextFillColor === "rgba(0, 0, 0, 0)" || el.closest(":disabled,[aria-disabled=true],[data-disabled]")) continue;
    let op = 1; for (let e = el; e; e = e.parentElement) op *= +getComputedStyle(e).opacity; const fg = parse(s.color), bs = backs(el); if (!bs) continue;
    const need = px >= 24 || (px >= 18.6 && +s.fontWeight >= 700) ? 3 : 4.5, r = Math.min(...bs.map((b) => ratio(over([fg[0], fg[1], fg[2], fg[3] * op], b), b)));
    if (r < need - .05) out.push(["contrast", name(el), `${r.toFixed(2)} < ${need} (${px}px) "${t.slice(0, 36)}"`]); }
  if (only === "contrast") return out;
  if (document.documentElement.scrollWidth > W + 1) out.push(["overflow", "page", `${document.documentElement.scrollWidth} > ${W}`]);
  for (const el of document.querySelectorAll("body *")) { const r = el.getBoundingClientRect(); if (r.width && r.right > W + 2 && r.left < W && !el.closest("svg")) { let clip = false;
      for (let a = el.parentElement; a && a !== document.body; a = a.parentElement) if (getComputedStyle(a).overflowX !== "visible") { clip = true; break; } if (!clip && vis(el) && getComputedStyle(el).position !== "fixed") out.push(["overflow", name(el), `right ${Math.round(r.right)} > ${W}`]); } }
  const ctl = [...document.querySelectorAll("a[href],button,input:not([type=hidden]),select,textarea,summary,[role=button],[role=tab],[role=switch],[role=checkbox],[role=combobox]")].map((el) => [el, vis(el)]).filter((x) => x[1]);
  for (const [el, r] of ctl) { const s = getComputedStyle(el), txt = (el.innerText || "").trim();
    if (!txt && !el.labels?.length && !el.matches("input,select,textarea") && !el.getAttribute("aria-label") && !el.getAttribute("aria-labelledby") && !el.title && !el.querySelector("img[alt]:not([alt='']),.sr-only,svg[aria-label],svg title")) out.push(["no-name", name(el), el.outerHTML.replace(/\s+/g, " ").slice(0, 110)]);
    if (el.matches("input:not([type=checkbox]):not([type=radio]):not([type=submit]):not([type=button]),select,textarea") && !el.labels?.length && !el.getAttribute("aria-label") && !el.getAttribute("aria-labelledby") && !el.placeholder && !el.title) out.push(["no-name", name(el), "field without a label"]);
    if (coarse) { const inline = s.display === "inline" && el.tagName === "A" && (el.parentElement.innerText || "").trim().length > txt.length + 8;
      const lab = el.matches("input[type=checkbox],input[type=radio],[role=checkbox],[role=switch]") && (el.closest("label") || el.labels?.[0]); let q = lab ? lab.getBoundingClientRect() : r;
      if (!inline && (q.width < 43.5 || q.height < 43.5)) { const cx = r.left + r.width / 2, cy = r.top + r.height / 2; // an invisible ::before/::after hit area counts
        let big = false; for (const p of ["::before", "::after"]) { const b = getComputedStyle(el, p); if (b.content !== "none" && b.position === "absolute" && parseFloat(b.width) >= 43.5 && parseFloat(b.height) >= 43.5) big = true; }
        if (!big) out.push(["touch", name(el), `${Math.round(q.width)}x${Math.round(q.height)} "${label(el)}"`]); }
      if (el.matches("input:not([type=checkbox]):not([type=radio]):not([type=range]):not([type=file]):not([type=color]),select,textarea") && parseFloat(s.fontSize) < 16) out.push(["field-zoom", name(el), s.fontSize]); }
    if (txt && txt.length <= 20 && !txt.includes("\n") && el.matches("button,a,[role=tab]") && !el.closest("p,td")) { const rg = document.createRange(); let lines = 0;
      const w2 = document.createTreeWalker(el, NodeFilter.SHOW_TEXT); while (w2.nextNode()) if (w2.currentNode.textContent.trim() && vis(w2.currentNode.parentElement)) { rg.selectNodeContents(w2.currentNode); lines = Math.max(lines, new Set([...rg.getClientRects()].map((b) => Math.round(b.top / 4))).size); }
      if (lines > 1) out.push(["label-wraps", name(el), `"${txt}" on ${lines} lines`]); } }
  // two controls on top of each other, both in normal flow (floating bars and icons inside fields are by design)
  const flow = ctl.map(([el]) => [el, shown(el)]).filter(([el]) => { if (el.matches("input,select,textarea")) return true; for (let e = el; e && e !== document.body; e = e.parentElement) if (/fixed|sticky|absolute/.test(getComputedStyle(e).position)) return false; return true; });
  for (let i = 0; i < flow.length && i < 400; i++) for (let j = i + 1; j < flow.length && j < i + 40; j++) { const [a, p] = flow[i], [b, q] = flow[j]; if (a.contains(b) || b.contains(a)) continue;
    const ox = Math.min(p.right, q.right) - Math.max(p.left, q.left), oy = Math.min(p.bottom, q.bottom) - Math.max(p.top, q.top); if (ox > 5 && oy > 5) out.push(["overlap", name(a) + "  ×  " + name(b), `"${label(a)}" / "${label(b)}" ${Math.round(ox)}x${Math.round(oy)}`]); }
  for (const im of document.images) if (!im.hasAttribute("alt")) out.push(["img-alt", name(im), im.src.slice(-60)]);
  if (/\bundefined\b|\[object Object\]|\bNaN\b|Something went wrong|Invalid Date/.test(document.body.innerText)) out.push(["bad-text", "page", document.body.innerText.match(/.{0,40}(\bundefined\b|\[object Object\]|\bNaN\b|Something went wrong|Invalid Date).{0,40}/)[0]]);
  return out;
}

const mime = { ".js": "text/javascript", ".css": "text/css", ".html": "text/html; charset=utf-8", ".svg": "image/svg+xml", ".png": "image/png", ".jpg": "image/jpeg", ".webp": "image/webp", ".woff2": "font/woff2", ".json": "application/json", ".webmanifest": "application/manifest+json", ".ico": "image/x-icon" };
const READS = /\/pub\/(yard|book\/info|book\/slots|track|estimate|fleet|check|preorder|job)$/;
const WRITES = /^(create|save|set|delete|update|add|remove|cancel|approve|reject|post|send|record|switch|void|insert|upsert|import|close|open_|start|stop|mark|touch|clear|reset|sign|convert|adjust|transfer|receive|pay|issue|log_)/;
async function guard(ctx, area) {
  await ctx.route("**/*", async (r) => { const q = r.request(), u = new URL(q.url()), m = q.method(), ours = [SITE, APP, ADMIN].includes(u.origin), data = /^\/(rest|auth|functions|storage|realtime|graphql)\/v1|^\/api\//.test(u.pathname);
    const json = (b, s = 200, h = {}) => r.fulfill({ status: s, contentType: "application/json", headers: { "access-control-allow-origin": "*", ...h }, body: JSON.stringify(b) });
    if (area === "admin" && data) { const a = adminAnswer(u, q); return json(a.body, a.status, a.headers); }
    if (data && !/GET|HEAD|OPTIONS/.test(m)) { const rpc = u.pathname.match(/\/rpc\/(\w+)/)?.[1]; if (/^\/auth\/v1\/(token|verify|user)/.test(u.pathname) || (rpc && !WRITES.test(rpc))) return r.continue(); if (READS.test(u.pathname)) return r.continue(); return json([], 201); }
    if (!ours && area === "admin") return /fonts|gstatic|googleapis/.test(u.host) ? r.continue() : r.abort();
    if (DIST && ours && !data && m === "GET") { let f = path.join(DIST, decodeURIComponent(u.pathname)); const isFile = f.startsWith(DIST) && fs.existsSync(f) && fs.statSync(f).isFile();
      if (!isFile) { if (path.extname(f) && q.resourceType() !== "document") return r.continue(); const pre = path.join(f, "index.html"); f = u.origin === SITE && fs.existsSync(pre) ? pre : path.join(DIST, "index.html"); }
      let body = fs.readFileSync(f); const co = u.origin === APP && u.pathname.match(/^\/(demo)(\/|$)/)?.[1];
      if (f.endsWith("index.html") && co) body = Buffer.from(body.toString().replace("<head>", `<head><meta name="jmsurf-shop" content="${co}"><meta name="jmsurf-base" content="/${co}">`));
      return r.fulfill({ status: 200, contentType: mime[path.extname(f)] || "application/octet-stream", body }); }
    return r.continue(); }); }

const slug = (u) => (new URL(u).pathname + new URL(u).search).replace(/[^a-z0-9]+/gi, "-").replace(/^-|-$/g, "").replace(/[0-9a-f]{8}-[0-9a-f-]{27}/g, "id").slice(0, 70) || "home";
const settle = async (p) => { await p.waitForFunction(() => !document.querySelector(".jm-ld-section,.jm-skel,[aria-busy=true],main .animate-pulse,main [role=status] canvas,.h-screen > canvas,main .py-24 canvas") && !/^\s*(Loading…?)?\s*$/.test(document.body.innerText), null, { timeout: 9000 }).catch(() => {}); await p.waitForTimeout(700); };
const browser = await chromium.launch(process.env.CHROME ? { executablePath: process.env.CHROME } : {});
const UA = "Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Mobile/15E148 Safari/604.1";
const newCtx = async (area, phone, state) => { const c = await browser.newContext({ storageState: state, viewport: phone ? { width: 375, height: 812 } : { width: 1440, height: 900 }, isMobile: phone, hasTouch: phone, deviceScaleFactor: phone ? 2 : 1, userAgent: phone ? UA : undefined, reducedMotion: "reduce", serviceWorkers: "block" }); await guard(c, area);
  if (area === "admin") await c.addInitScript((s) => { try { localStorage.setItem("sb-garage-auth-token", JSON.stringify(s)); } catch {} }, adminSession()); return c; };

async function run(area, urls, state) {
  for (const phone of [true, false]) { const c = await newCtx(area, phone, state), queue = [...urls]; let n = 0;
    await Promise.all(Array.from({ length: WORKERS }, async () => { while (queue.length) { const url = queue.shift(), p = await c.newPage(), at = `${area} ${new URL(url).pathname}`; const v = phone ? "phone" : "desktop";
      p.on("pageerror", (e) => add("js-error", `${area}|${e.message.slice(0, 120)}`, at, (e.stack || "").split("\n")[1]?.trim().slice(0, 120)));
      p.on("dialog", (d) => { add("native-dialog", `${area}|${d.message().slice(0, 80)}`, at, d.type()); d.dismiss(); });
      try { await p.goto(url, { waitUntil: "load", timeout: 45000 }); await settle(p); n++;
        const to = new URL(p.url()).pathname; if (to !== new URL(url).pathname) add("moved", `${area}|${new URL(url).pathname} → ${to}`, at, "");
        for (const [w, h] of phone ? [[375, 812]] : [[1440, 900], [1280, 720], [1024, 700]]) { if (!phone) { await p.setViewportSize({ width: w, height: h }); await p.waitForTimeout(250); }
          const view = phone ? "phone" : String(w); for (const [rule, key, s] of await p.evaluate(probe, "")) add(rule, `${area}|${view}|${key}`, at, s);
          if (process.env.SHOTS !== "0" && w !== 1440) await p.screenshot({ path: `${OUT}/${area}-${view}-${slug(url)}.png`, fullPage: phone }).catch(() => {}); }
        if (area !== "site" && phone) { await p.evaluate(() => { document.documentElement.classList.add("dark"); }); await p.waitForTimeout(900);
          for (const [rule, key, s] of await p.evaluate(probe, "contrast")) add(rule, `${area}|dark|${key}`, at, s); if (process.env.SHOTS !== "0") await p.screenshot({ path: `${OUT}/${area}-dark-${slug(url)}.png` }).catch(() => {}); }
      } catch (e) { add("nav", `${area}|${v}|${e.message.split("\n")[0].slice(0, 90)}`, at, ""); } await p.close(); } }));
    console.log(area, phone ? "phone+dark" : "1440/1280/1024", n, "pages"); await c.close(); } }
const [SI, SN] = (process.env.SHARD || "1/1").split("/").map(Number);
const pick = (l) => [...new Set(l)].filter((u) => !PATHS || PATHS.includes(new URL(u).pathname)).filter((_, i) => i % SN === SI - 1);

if (ONLY.includes("site")) await run("site", pick(["/", "/features", "/pricing", "/solutions", "/for", "/guides", "/faq", "/status", "/terms", "/privacy", "/photo-credits", "/register", "/login", "/reset-password", "/unsubscribe", "/no-such-page", ...(process.env.SITE_EXTRA || "").split(",").filter(Boolean)].map((x) => SITE + x)));
let state;
if (ONLY.includes("app") || ONLY.includes("customer")) { const sf = path.join(OUT, "demo-state.json");
  if (fs.existsSync(sf) && Date.now() - fs.statSync(sf).mtimeMs < 36e5 * 12) state = JSON.parse(fs.readFileSync(sf)); else { const c = await browser.newContext({ serviceWorkers: "block" }), p = await c.newPage(); await p.goto(SITE + "/api/demo/start", { waitUntil: "load", timeout: 60000 }); await p.waitForURL(/dashboard/, { timeout: 45000 }); await p.waitForTimeout(3000); state = await c.storageState(); fs.writeFileSync(sf, JSON.stringify(state)); await c.close(); } }
if (ONLY.includes("app") || ONLY.includes("customer")) {
  const tok = JSON.parse(state.origins.flatMap((o) => o.localStorage).find((x) => /auth-token$/.test(x.name)).value), base = process.env.API || SITE, key = process.env.ANON;
  const one = async (t, q = "") => { const r = await fetch(`${base}/rest/v1/${t}?select=*&limit=1${q}`, { headers: { apikey: key, Authorization: `Bearer ${tok.access_token}` } }); return r.ok ? (await r.json())[0] : null; };
  const rec = async (app, kind) => (await one("app_records", `&app=eq.${app}&kind=eq.${kind}`))?.id;
  const det = []; for (const [t, f, q] of [["garage_jobs", (r) => `/garage/jobs/${r.id}`], ["garage_vehicles", (r) => `/garage/vehicles/${r.id}`], ["garage_inspections", (r) => `/garage/inspections/${r.id}`], ["products", (r) => [`/inventory/products/${r.id}`, `/inventory/products/${r.id}/edit`]], ["customers", (r) => [`/customers/${r.id}`, `/customers/${r.id}/edit`]], ["suppliers", (r) => `/purchases/suppliers/${r.id}`], ["invoices", (r) => [`/sales/invoices/${r.id}`, `/sales/invoices/${r.id}/edit`]], ["quotes", (r) => `/sales/quotes/${r.id}`], ["purchase_orders", (r) => `/purchases/orders/${r.id}`], ["bills", (r) => `/purchases/bills/${r.id}`], ["expenses", (r) => `/purchases/expenses/${r.id}`]]) { const r = await one(t, q); if (r) det.push(f(r)); }
  for (const [ap, k, f] of [["vehicle_yard", "car", "/garage/yard/cars/"], ["body_paint", "bp_job", "/garage/body-paint/jobs/"], ["imports", "shipment", "/garage/imports/shipments/"]]) { const id = await rec(ap, k); if (id) det.push(f + id); }
  if (ONLY.includes("app")) { const block = appSrc.slice(appSrc.indexOf('path: "dashboard"') - 10, appSrc.indexOf("...GARAGE_ROUTES"));
    const rows = [...block.matchAll(/\{ path: "([^"]+)", element: (.*)\}/g)].filter((m) => !m[1].includes(":") && !/<Navigate/.test(m[2])).map((m) => "/" + m[1]);
    const g = [...areas.matchAll(/\{ path: "(garage[^":]*)", page/g)].map((m) => "/" + m[1]);
    await run("app", pick([...g, ...rows, ...det.flat()].map((x) => APP + x)), state); }
  if (ONLY.includes("customer")) { const job = await one("garage_jobs", "&order=created_at.desc"), tk = job && (job.tracking_token); 
    await run("customer", pick(["/demo", "/demo/shop", "/demo/services", "/demo/about", "/demo/contact", "/demo/cart", "/demo/checkout", "/demo/account", "/demo/portal/login", "/demo/book", "/demo/events", "/demo/learn", "/demo/careers", "/book/demo", "/yard/demo", ...(tk ? [`/demo/t/${tk}`] : []), ...(process.env.CUSTOMER_EXTRA || "").split(",").filter(Boolean)].map((x) => APP + x))); } }
if (ONLY.includes("admin")) { const b = appSrc.slice(appSrc.indexOf('path="/admin"'), appSrc.indexOf("DEV_MODE && <Route path=\"/:slug/login\"")); await run("admin", pick(["", ...[...b.matchAll(/path="([a-z-]+)" element=\{(.*)\}/g)].filter((m) => !/Navigate/.test(m[2])).map((m) => "/" + m[1]), "/companies/11111111-1111-4111-8111-111111111111"].map((x) => ADMIN + "/admin" + x))); }

const rep = {}; for (const [r, m] of Object.entries(found)) rep[r] = Object.entries(m).map(([key, e]) => ({ key, pages: e.pages.size, n: e.n, on: [...e.pages].slice(0, 5), sample: e.sample })).sort((a, b) => b.pages - a.pages);
fs.writeFileSync(`${OUT}/report.json`, JSON.stringify(rep, null, 1)); for (const [r, l] of Object.entries(rep)) console.log(r.padEnd(14), l.length, "distinct"); await browser.close();
