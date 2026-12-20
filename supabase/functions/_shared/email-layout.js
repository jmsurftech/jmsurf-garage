// The one JMSURF email layout (owner-approved 2026-12-19, same as JMSURF PAY). Every email Garage sends
// is drawn here: system emails carry the JMSURF Garage mark, company emails to their own customers carry
// the company's name (and logo when it is a PNG/JPG). Keep copy short: one lead line, then blocks.
//
// Hard rules: solid colours only behind text (Gmail dark mode flips solid backgrounds and text together
// but leaves background-images alone), no long paragraphs, no "copy this link" lines, no extra footers.

export const SYSTEM_BRAND = {
  name: "JMSURF Garage",
  word: "Garage", // shown in brand red
  url: "https://jmsurfgarage.co.ke",
  logo: "https://img.jmsurf.co.ke/email-logos/garage.png", // edge-cached (1-year immutable) so it shows at once
};

const BRAND = "#e11d2e";
const BRAND_DARK = "#b3121f";
const TONES = {
  info: { bg: "#f6f7f9", bar: "#9ca3af", fg: "#374151" },
  warn: { bg: "#fff8eb", bar: "#f59e0b", fg: "#7c2d12" },
  danger: { bg: "#fff1f2", bar: BRAND, fg: "#881337" },
  success: { bg: "#effaf5", bar: "#10b981", fg: "#065f46" },
};
const SUPPORT_EMAIL = "support@jmsurf.co.ke";
const OFFICE_PHONE = "+254 712 504 593";
const OFFICE_TEL = "+254712504593";
// Sender identity in every footer (Kenya Data Protection Act 2019 + Data Protection (General)
// Regulations 2021 direct-marketing rules; Consumer Protection Act trader identity). System mail names
// JMSURF TECHNOLOGIES LTD and its address; a company's mail to its own customers says "Sent via ...
// by JMSURF TECHNOLOGIES LTD" (the company's name is in the name line; never JMSURF's address as
// theirs). Promotional mail passes layout.unsubscribe and gets the consent + Unsubscribe line.
export const LEGAL_LINE = "JMSURF TECHNOLOGIES LTD \u00b7 Devan Plaza, 5th Floor, Crossway Road, Westlands, Nairobi 00100, Kenya";
export const SENT_VIA_LINE = `Sent via ${SYSTEM_BRAND.name} by JMSURF TECHNOLOGIES LTD`;
const SMALL = "color:#9ca3af;font-size:11px;line-height:16px;text-align:center";
const P = "margin:0 0 16px;color:#374151;font-size:15px;line-height:24px";
/** Marks HTML drawn by this layout, so the send routes never wrap it twice. */
export const EMAIL_MARK = "data-jm-mail";

export function esc(value) {
  return String(value ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
}

/** Plain text kept as short lines: escaped, newlines become <br>. */
export const lines = (text) => esc(text).replace(/\r?\n/g, "<br>");

const strip = (s) => String(s ?? "")
  .replace(/<br\s*\/?>/gi, "\n").replace(/<\/(p|div|tr|li|h[1-6])>/gi, "\n").replace(/<[^>]+>/g, "")
  .replace(/&nbsp;/g, " ").replace(/&amp;/g, "&").replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&quot;/g, '"').replace(/&#39;/g, "'")
  .replace(/[ \t]+\n/g, "\n").replace(/\n{3,}/g, "\n\n").trim();

/** A company's own brand for emails to its customers: name, its address, logo only when PNG/JPG. */
export function companyBrand({ name, url, logo } = {}) {
  const pic = String(logo || "").trim();
  return {
    name: String(name || "").trim().slice(0, 120) || SYSTEM_BRAND.name,
    word: null,
    url: String(url || "").replace(/\/+$/, "") || null,
    logo: /^https:\/\/[^\s"'<>]+\.(png|jpe?g)(\?[^\s"'<>]*)?$/i.test(pic) ? pic : null,
  };
}

/**
 * layout: { heading, preheader?, greeting?, paragraphs?: html[], highlight?: {label, value},
 *   rows?: [label, value][], table?: { head: string[], rows: string[][], right?: number[] },
 *   steps?: [title, html][], bullets?: { title?, items: html[] }, html?: string (raw block),
 *   button?: { label, url }, notice?: { tone?, text }, support?: boolean (default true), unsubscribe?: url }
 * Returns { html, text }.
 */
export function renderEmail(layout, brand = SYSTEM_BRAND) {
  const b = brand || SYSTEM_BRAND;
  const notice = layout.notice || null;
  const highlight = layout.highlight
    ? `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="margin:0 0 20px"><tr><td align="center" bgcolor="#fff1f2" style="background-color:#fff1f2;border-radius:12px;padding:20px 16px">
        <div style="color:#9f1239;font-size:12px;font-weight:600;text-transform:uppercase;letter-spacing:0.8px">${esc(layout.highlight.label)}</div>
        <div style="margin-top:4px;color:#111827;font-size:30px;line-height:38px;font-weight:800;word-break:break-all">${esc(layout.highlight.value)}</div>
      </td></tr></table>`
    : "";
  const rows = layout.rows?.length
    ? `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="margin:0 0 20px;border-collapse:collapse">
        ${layout.rows.map(([k, v]) => `<tr><td style="padding:11px 0;border-bottom:1px solid #eceef1;color:#6b7280;font-size:14px">${esc(k)}</td><td align="right" style="padding:11px 0;border-bottom:1px solid #eceef1;color:#111827;font-size:14px;font-weight:600;word-break:break-word">${esc(v)}</td></tr>`).join("")}
      </table>`
    : "";
  const tbl = layout.table;
  const right = new Set(tbl?.right || []);
  const table = tbl?.rows?.length
    ? `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="margin:0 0 20px;border-collapse:collapse">
        ${tbl.head?.length ? `<tr>${tbl.head.map((h, i) => `<td${right.has(i) ? ' align="right"' : ""} style="padding:0 6px 8px 0;border-bottom:1px solid #eceef1;color:#6b7280;font-size:12px;font-weight:600;text-transform:uppercase;letter-spacing:0.4px">${esc(h)}</td>`).join("")}</tr>` : ""}
        ${tbl.rows.map((r) => `<tr>${r.map((c, i) => `<td${right.has(i) ? ' align="right"' : ""} style="padding:10px 6px 10px 0;border-bottom:1px solid #eceef1;color:#111827;font-size:14px;word-break:break-word">${esc(c)}</td>`).join("")}</tr>`).join("")}
      </table>`
    : "";
  const steps = layout.steps?.length
    ? `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="margin:0 0 12px">
        ${layout.steps.map(([t, d], i) => `<tr><td valign="top" style="width:38px;padding:0 0 14px"><div style="width:26px;height:26px;line-height:26px;border-radius:50%;background-color:${BRAND};color:#ffffff;font-size:13px;font-weight:700;text-align:center">${i + 1}</div></td><td valign="top" style="padding:2px 0 14px"><div style="color:#111827;font-size:15px;font-weight:600">${esc(t)}</div>${d ? `<div style="margin-top:2px;color:#6b7280;font-size:14px;line-height:20px">${d}</div>` : ""}</td></tr>`).join("")}
      </table>`
    : "";
  const bullets = layout.bullets?.items?.length
    ? `${layout.bullets.title ? `<p style="margin:0 0 8px;color:#111827;font-size:15px;font-weight:600">${esc(layout.bullets.title)}</p>` : ""}
       <ul style="margin:0 0 20px;padding-left:20px;color:#374151;font-size:14px;line-height:22px">${layout.bullets.items.map((x) => `<li style="margin-bottom:4px">${x}</li>`).join("")}</ul>`
    : "";
  const raw = layout.html ? `<div style="margin:0 0 16px;color:#374151;font-size:15px;line-height:24px">${layout.html}</div>` : "";
  const button = layout.button?.url
    ? `<table role="presentation" cellpadding="0" cellspacing="0" style="margin:4px 0 20px"><tr><td bgcolor="${BRAND}" style="background-color:${BRAND};border-radius:8px">
        <a href="${esc(layout.button.url)}" target="_blank" style="display:inline-block;padding:13px 28px;color:#ffffff;font-size:15px;font-weight:600;text-decoration:none;border-radius:8px">${esc(layout.button.label)}</a>
      </td></tr></table>`
    : "";
  const t = TONES[notice?.tone] || TONES.info;
  const noticeHtml = notice
    ? `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="margin:0 0 8px"><tr><td bgcolor="${t.bg}" style="background-color:${t.bg};border-left:3px solid ${t.bar};border-radius:0 8px 8px 0;padding:12px 16px;color:${t.fg};font-size:14px;line-height:20px">${notice.text}</td></tr></table>`
    : "";
  const a = (href, label) => `<a href="${href}" style="color:${BRAND};text-decoration:none;font-weight:600">${label}</a>`;
  // The JMSURF support line is for JMSURF emails; a company writing to its own customers leaves it off.
  const withSupport = layout.support ?? Boolean(b.word);
  const support = !withSupport ? "" : `<p style="margin:24px 0 0;padding-top:18px;border-top:1px solid #eceef1;color:#6b7280;font-size:13px;line-height:21px">Questions? Call ${a(`tel:${OFFICE_TEL}`, OFFICE_PHONE)}, ${a(`https://wa.me/${OFFICE_TEL.slice(1)}`, "WhatsApp us")} or email ${a(`mailto:${SUPPORT_EMAIL}`, SUPPORT_EMAIL)}.</p>`;
  const nameHtml = b.word && b.name.endsWith(b.word)
    ? `${esc(b.name.slice(0, -b.word.length))}<span style="color:${BRAND}">${esc(b.word)}</span>`
    : esc(b.name);
  const host = b.url ? b.url.replace(/^https?:\/\//, "") : "";
  const legal = layout.legal || (b.word ? b.legal || LEGAL_LINE : SENT_VIA_LINE);
  const logo = b.logo
    ? `<td style="width:30px">${b.url ? `<a href="${esc(b.url)}">` : ""}<img src="${esc(b.logo)}" width="30" height="30" alt="${esc(b.name)}" style="display:block;width:30px;height:30px;border:0;border-radius:8px">${b.url ? "</a>" : ""}</td>`
    : "";
  const html = `<!doctype html><html ${EMAIL_MARK}="1"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="color-scheme" content="light dark"><meta name="supported-color-schemes" content="light dark"><title>${esc(layout.heading)}</title>
<style>@media screen and (max-width:600px){.jp-pad{padding-left:24px!important;padding-right:24px!important}.jp-h1{font-size:22px!important;line-height:29px!important}}</style></head>
<body style="margin:0;padding:0;background-color:#f5f5f7;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif">
<div style="display:none;max-height:0;overflow:hidden;opacity:0">${esc(layout.preheader || layout.heading)}</div>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" bgcolor="#f5f5f7" style="background-color:#f5f5f7"><tr><td align="center" style="padding:28px 12px">
  <table role="presentation" width="100%" cellpadding="0" cellspacing="0" bgcolor="#ffffff" style="max-width:560px;background-color:#ffffff;border-radius:14px;overflow:hidden">
    <tr><td style="height:4px;line-height:4px;font-size:0;background-color:${BRAND};background-image:linear-gradient(90deg,${BRAND} 0%,#f43f5e 50%,${BRAND_DARK} 100%)">&nbsp;</td></tr>
    <tr><td class="jp-pad" style="padding:28px 40px 32px">
      <table role="presentation" cellpadding="0" cellspacing="0" style="margin:0 0 26px"><tr>
        ${logo}
        <td style="${logo ? "padding-left:10px;" : ""}color:#111827;font-size:17px;font-weight:800;letter-spacing:-0.01em">${nameHtml}</td>
      </tr></table>
      <h1 class="jp-h1" style="margin:0 0 14px;color:#111827;font-size:24px;line-height:31px;font-weight:700">${esc(layout.heading)}</h1>
      ${layout.greeting ? `<p style="${P}">${esc(layout.greeting)}</p>` : ""}
      ${(layout.paragraphs || []).filter(Boolean).map((p) => `<p style="${P}">${p}</p>`).join("")}
      ${highlight}${rows}${table}${steps}${bullets}${raw}${button}${noticeHtml}${support}
    </td></tr>
  </table>
  <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:560px"><tr><td align="center" style="padding:18px 0 0;text-align:center">
    <p style="margin:0;color:#6b7280;font-size:13px;font-weight:700;text-align:center">${esc(b.name)}</p>
    ${host ? `<p style="margin:2px 0 0;font-size:12px;text-align:center"><a href="${esc(b.url)}" style="color:#9ca3af;text-decoration:none">${esc(host)}</a></p>` : ""}
    <p style="margin:6px 0 0;${SMALL}">${esc(legal).replace(/\u00b7/g, "&middot;")}</p>
    ${layout.unsubscribe ? `<p style="margin:4px 0 0;${SMALL}">You are receiving this because you agreed to hear from us. <a href="${esc(layout.unsubscribe)}" style="color:#9ca3af;text-decoration:underline">Unsubscribe</a></p>` : ""}
  </td></tr></table>
</td></tr></table></body></html>`;
  const text = [
    layout.heading,
    "",
    ...(layout.greeting ? [layout.greeting, ""] : []),
    ...(layout.paragraphs || []).filter(Boolean).map(strip),
    ...(layout.highlight ? ["", `${layout.highlight.label}: ${layout.highlight.value}`] : []),
    ...(layout.rows?.length ? ["", ...layout.rows.map(([k, v]) => `${k}: ${v}`)] : []),
    ...(tbl?.rows?.length ? ["", ...(tbl.head?.length ? [tbl.head.join(" | ")] : []), ...tbl.rows.map((r) => r.join(" | "))] : []),
    ...(layout.steps?.length ? ["", ...layout.steps.map(([s, d], i) => `${i + 1}. ${s}${d ? `: ${strip(d)}` : ""}`)] : []),
    ...(layout.bullets?.items?.length ? ["", ...(layout.bullets.title ? [layout.bullets.title] : []), ...layout.bullets.items.map((x) => `- ${strip(x)}`)] : []),
    ...(layout.html ? ["", strip(layout.html)] : []),
    ...(layout.button?.url ? ["", `${layout.button.label}: ${layout.button.url}`] : []),
    ...(notice ? ["", strip(notice.text)] : []),
    ...(!withSupport ? [] : ["", `Questions? Call or WhatsApp ${OFFICE_PHONE}, or email ${SUPPORT_EMAIL}`]),
    "",
    b.name,
    ...(b.url ? [b.url] : []),
    legal,
    ...(layout.unsubscribe ? ["", "You are receiving this because you agreed to hear from us.", `Unsubscribe: ${layout.unsubscribe}`] : []),
  ].join("\n");
  return { html, text };
}

/**
 * Last stop before a message leaves: `layout` messages are drawn here with the given brand; HTML
 * from anywhere else (an older template, a company's own campaign body) is placed inside the same
 * card under the subject, so nothing goes out in another layout.
 */
export function finishEmail(message, brand = SYSTEM_BRAND) {
  if (!message) return message;
  const { layout, ...rest } = message;
  if (layout) {
    const out = renderEmail({ heading: rest.subject, ...layout }, brand);
    return { ...rest, html: out.html, text: out.text };
  }
  const html = String(rest.html || "");
  if (html.includes(EMAIL_MARK)) return rest;
  let inner = html;
  const body = /<body[^>]*>([\s\S]*?)<\/body>/i.exec(inner);
  if (body) inner = body[1];
  inner = inner.replace(/<!doctype[^>]*>/gi, "").replace(/<\/?(html|head|body)[^>]*>/gi, "").replace(/<(title|style)[^>]*>[\s\S]*?<\/\1>/gi, "").trim();
  const plain = String(rest.text || "").trim();
  const out = renderEmail({
    heading: String(rest.subject || brand?.name || "").slice(0, 160),
    ...(inner ? { html: inner } : { paragraphs: [lines(plain)] }),
  }, brand);
  const b = brand || SYSTEM_BRAND;
  const tail = [...(b.word ? [`Questions? Call or WhatsApp ${OFFICE_PHONE}, or email ${SUPPORT_EMAIL}`, ""] : []), b.name, ...(b.url ? [b.url] : [])].join("\n");
  return { ...rest, html: out.html, text: plain ? `${plain}\n\n${tail}` : out.text };
}
