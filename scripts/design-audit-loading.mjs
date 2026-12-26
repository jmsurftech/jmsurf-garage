// What each workshop screen says while its data is still on the way (answers held back 3 s, public demo garage).
// Flags screens that already claim "No … yet" / "Nothing …" before the answer is in, and screens with no loader.
//   ANON=key STATE=demo-state.json [DIST=dist] node scripts/design-audit-loading.mjs
import fs from "node:fs"; import path from "node:path"; import { createRequire } from "node:module";
const { chromium } = createRequire(import.meta.url)(process.env.PW || "playwright-core");
const APP = "https://app.jmsurfgarage.co.ke", DIST = process.env.DIST ? path.resolve(process.env.DIST) : "", OUT = process.env.OUT || "audit-out"; fs.mkdirSync(OUT, { recursive: true });
const src = fs.readFileSync(new URL("../src/App.tsx", import.meta.url), "utf8"), areas = ["workshop", "specialist", "integrations"].map((a) => fs.readFileSync(new URL(`../src/garage/${a}/index.ts`, import.meta.url), "utf8")).join("\n");
const urls = [...[...areas.matchAll(/\{ path: "(garage[^":]*)", page/g)].map((m) => "/" + m[1]), ...[...src.slice(src.indexOf('path: "dashboard"') - 10, src.indexOf("...GARAGE_ROUTES")).matchAll(/\{ path: "([^"]+)", element: (.*)\}/g)].filter((m) => !m[1].includes(":") && !/<Navigate/.test(m[2]) && !/\/new$/.test(m[1])).map((m) => "/" + m[1])].filter((u) => !process.env.PATHS || process.env.PATHS.split(",").includes(u.slice(1)));
const mime = { ".js": "text/javascript", ".css": "text/css", ".html": "text/html", ".svg": "image/svg+xml", ".png": "image/png", ".woff2": "font/woff2", ".webp": "image/webp", ".jpg": "image/jpeg" };
const [SI, SN] = (process.env.SHARD || "1/1").split("/").map(Number); urls.splice(0, urls.length, ...urls.filter((_, i) => i % SN === SI - 1));
const b = await chromium.launch({ executablePath: process.env.CHROME }), res = [], queue = [...urls];
await Promise.all(Array.from({ length: 5 }, async () => { const c = await b.newContext({ storageState: process.env.STATE, viewport: { width: 1280, height: 720 }, serviceWorkers: "block" }); let hold = false;
  await c.route("**/*", async (r) => { const q = r.request(), u = new URL(q.url()), d = /\/(rest|functions)\/v1|^\/api\//.test(u.pathname);
    if (d && !/GET|HEAD|OPTIONS/.test(q.method()) && (!u.pathname.includes("/rpc/") || /rpc\/(create|save|set|delete|update|add|remove|cancel|approve|post|send|record|switch|touch)/.test(u.pathname))) return r.fulfill({ status: 201, contentType: "application/json", body: "[]" });
    if (d && hold) await new Promise((x) => setTimeout(x, 3000));
    if (DIST && !d && u.host.endsWith("jmsurfgarage.co.ke") && !u.pathname.startsWith("/auth/v1")) { let f = path.join(DIST, u.pathname); if (!fs.existsSync(f) || fs.statSync(f).isDirectory()) f = path.join(DIST, "index.html"); return r.fulfill({ contentType: mime[path.extname(f)] || "application/octet-stream", body: fs.readFileSync(f) }); }
    return r.continue().catch(() => {}); });
  const p = await c.newPage();
  while (queue.length) { const u = queue.shift(); hold = false; try { await p.goto(APP + (u === "/help" ? "/whats-new" : "/help"), { waitUntil: "load" }); await p.waitForSelector(".ws-shell main h1,.ws-shell main h2", { timeout: 9000 }).catch(() => {}); await p.waitForTimeout(500);
    hold = true; await p.evaluate((x) => { history.pushState({}, "", x); dispatchEvent(new PopStateEvent("popstate")); }, u); await p.waitForTimeout(1500);
    const s = () => p.evaluate(() => { const m = document.querySelector("main") || document.body, t = m.innerText.replace(/\s+/g, " "); return { busy: [...m.querySelectorAll(".jm-ld,.jm-ld-bar,.jm-skel,canvas,[class*=animate-pulse],[class*=skeleton],[class*=shimmer],[aria-busy=true]")].some((e) => e.getBoundingClientRect().width > 8), empty: t.match(/\b(No|Nothing)\b[^.·]{2,70}?\b(yet|here|found|right now|match|today|waiting|due|records?|recorded|open|sent|pending|for this|in this|to show)\b/)?.[0] || "", len: t.length, t: t.slice(0, 90) }; });
    const a = await s(); if (a.empty) await p.screenshot({ path: `${OUT}/loading${u.replace(/\W+/g, "-")}.png` });
    await p.waitForTimeout(a.empty || !a.busy ? 3600 : 0); const z = a.empty || !a.busy ? await s() : a; res.push({ u, ...a, laterEmpty: z.empty, laterLen: z.len }); } catch (e) { res.push({ u, err: e.message.slice(0, 80) }); } } }));
await b.close(); fs.writeFileSync(`${OUT}/loading${SI}.json`, JSON.stringify(res, null, 1));
const wrong = res.filter((r) => r.empty && !r.laterEmpty), early = res.filter((r) => r.empty && r.laterEmpty), none = res.filter((r) => !r.err && !r.busy && !r.empty && r.laterLen > r.len + 40);
console.log(res.length, "screens;", wrong.length, "said EMPTY although data followed;", early.length, "said empty before knowing (and it was);", none.length, "no loader, then content appeared;", res.filter((r) => r.err).length, "errors");
for (const [n, l] of [["WRONG", wrong], ["EARLY", early], ["NONE", none]]) for (const r of l) console.log(n, r.u, "|", r.empty || r.t);
