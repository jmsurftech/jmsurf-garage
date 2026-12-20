// The one JMSURF email layout (owner-approved 2026-12-19): system and company brands, no double wrap,
// and the edge functions use the very same file.
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { renderEmail, finishEmail, companyBrand, SYSTEM_BRAND, EMAIL_MARK } from "../emailLayout.js";

test("system email: logo, red word, support line, footer", () => {
  const { html, text } = renderEmail({ heading: "Reset your password", button: { label: "Choose a new password", url: "https://jmsurfgarage.co.ke/r" } });
  assert.ok(html.includes(EMAIL_MARK));
  assert.ok(html.includes(`<img src="${SYSTEM_BRAND.logo}"`));
  assert.ok(SYSTEM_BRAND.logo.endsWith(".png"));
  assert.ok(html.includes(`<span style="color:#e11d2e">${SYSTEM_BRAND.word}</span>`));
  assert.ok(html.includes("Questions? Call"));
  assert.ok(!/background-image:[^"]*"[^>]*>[^<&]*[A-Za-z]/.test(html.replace(/&nbsp;/g, "")), "no text on a gradient");
  assert.ok(text.includes("Choose a new password: https://jmsurfgarage.co.ke/r"));
  assert.ok(text.trim().endsWith(`${SYSTEM_BRAND.url}\nJMSURF TECHNOLOGIES LTD \u00b7 Devan Plaza, 5th Floor, Crossway Road, Westlands, Nairobi 00100, Kenya`));
});

test("company email: its own name, no JMSURF support line, PNG/JPG logo only", () => {
  const svg = companyBrand({ name: "Acme Traders", url: "https://acme.example.test", logo: "https://x.test/logo.svg" });
  assert.equal(svg.logo, null);
  const b = companyBrand({ name: "Acme Traders", url: "https://acme.example.test", logo: "https://x.test/logo.png" });
  const { html } = renderEmail({ heading: "Receipt" }, b);
  assert.ok(html.includes("Acme Traders"));
  assert.ok(!html.includes("Questions? Call"));
  assert.ok(html.includes('src="https://x.test/logo.png"'));
});

test("finishEmail draws layout messages and wraps older HTML once", () => {
  const a = finishEmail({ to: "x", subject: "Hello", layout: { paragraphs: ["Hi"] } });
  assert.ok(a.html.includes(EMAIL_MARK) && !("layout" in a));
  assert.equal(finishEmail(a).html, a.html);
  const b = finishEmail({ to: "x", subject: "Old", html: "<html><body><p>Old body</p></body></html>", text: "Old body" });
  assert.ok(b.html.includes(EMAIL_MARK) && b.html.includes("<p>Old body</p>"));
  assert.equal((b.html.match(/<body/g) || []).length, 1);
});

test("edge functions share the same layout file", () => {
  const app = readFileSync(new URL("../emailLayout.js", import.meta.url), "utf8");
  const edge = readFileSync(new URL("../supabase/functions/_shared/email-layout.js", import.meta.url), "utf8");
  assert.equal(edge, app);
});

test("footer names the sender: JMSURF TECHNOLOGIES LTD and its address under the URL line", () => {
  const { html, text } = renderEmail({ heading: "Payment received" });
  const line = "JMSURF TECHNOLOGIES LTD · Devan Plaza, 5th Floor, Crossway Road, Westlands, Nairobi 00100, Kenya";
  assert.ok(html.includes(`color:#9ca3af;font-size:11px;line-height:16px;text-align:center">${line.replace(/\u00b7/g, "&middot;")}</p>`));
  assert.ok(html.indexOf(line.replace(/\u00b7/g, "&middot;")) > html.indexOf(SYSTEM_BRAND.url.replace(/^https?:\/\//, "") + "</a>"), "under the URL line");
  assert.ok(text.endsWith(`${SYSTEM_BRAND.url}\n${line}`));
  assert.ok(!html.includes("Unsubscribe"), "transactional mail has no unsubscribe line");
  assert.ok(html.includes('<meta name="color-scheme" content="light dark">'));
  assert.equal((html.match(/background-image/g) || []).length, 1);
});

test("company mail to its customers says Sent via, never JMSURF's address", () => {
  const brand = companyBrand({ name: "Company name", url: "https://company.jmsurfgarage.co.ke" });
  const { html, text } = renderEmail({ heading: "Invoice" }, brand);
  const via = `Sent via ${SYSTEM_BRAND.name} by JMSURF TECHNOLOGIES LTD`;
  assert.ok(html.includes(via) && text.includes(via));
  assert.ok(!html.includes("Devan Plaza"));
});

test("promotional mail adds the consent line with Unsubscribe", () => {
  const url = `${SYSTEM_BRAND.url}/unsubscribe?token=t1`;
  const { html, text } = renderEmail({ heading: "News", unsubscribe: url });
  assert.ok(html.includes(`You are receiving this because you agreed to hear from us. <a href="${url}"`));
  assert.ok(text.includes(`Unsubscribe: ${url}`));
});
