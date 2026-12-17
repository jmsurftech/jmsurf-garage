import { startSendMoneyPrompt } from "./sendmoney.js";
import { PUBLIC_ORIGIN, APP_ORIGIN, SHOP_ORIGIN } from "./hosts.js";
import { shopCyclePrice, planPrice } from "./planPricing.js";
import { isPlatformAdmin } from "./platform.js";
import { credential } from "./integrations-core.js";

/**
 * JMSURF Garage modules on the bill: every switched-on module (active, on trial
 * or payment due) is added to each renewal at its monthly price. A plan that
 * includes every module (All-in-One) or lists a module has nothing extra.
 */
export async function billableModules(tenantId, plan, token) {
  if (plan?.all_modules) return [];
  const rows = await db(`tenant_modules?tenant_id=eq.${encodeURIComponent(tenantId)}&or=(status.in.(active,past_due),and(status.eq.trial,trial_ends_at.gt.${new Date().toISOString()}))&select=module_key,price_monthly,status`, { token }).catch(() => []);
  const included = new Set(plan?.included_modules || []);
  return (Array.isArray(rows) ? rows : []).filter((m) => !included.has(m.module_key));
}
const modulesMonthly = (mods) => mods.reduce((a, m) => a + Math.max(0, Number(m.price_monthly) || 0), 0);

// Owner rule: a year costs 10 months (2 months free), for the package AND every module line
// (extra branches and pro-rata rows included). Other cycles pay their number of months.
export const ANNUAL_PAID_MONTHS = 10;
const CYCLE_LABEL = { monthly: "1 month", quarterly: "3 months", semi_annually: "6 months", annually: "1 year (10 months paid)" };
const MODULE_LABEL = { extra_branch: "Extra branch", prorata: "Pro-rata charge", sms: "SMS" };
export function chargeMonths(cycle) { return cycle === "annually" ? ANNUAL_PAID_MONTHS : cycleMonths(cycle); }
/** The package part of one cycle: a year is 10 x the (agreed) monthly price. */
export function planCharge(plan, cycle, businessType, subscription) {
  return cycle === "annually"
    ? shopCyclePrice(plan, "monthly", businessType, subscription) * ANNUAL_PAID_MONTHS
    : shopCyclePrice(plan, cycle, businessType, subscription);
}
/**
 * What a renewal charges, one line per item (package, each module, extra branches, pro-rata,
 * SMS): the amount asked is their sum, and the subscription invoice lists the same lines.
 */
export function subscriptionLines({ plan, cycle, businessType, subscription, mods = [] }) {
  const months = chargeMonths(cycle);
  const r2 = (n) => Math.round(Number(n) * 100) / 100;
  const base = r2(planCharge(plan, cycle, businessType, subscription));
  const lines = [{ kind: "plan", key: str(plan?.id), name: `${str(plan?.name) || "Package"} package (${CYCLE_LABEL[cycle] || "1 month"})`, quantity: 1, rate: base, amount: base }];
  for (const m of mods) {
    const monthly = Math.max(0, Number(m.price_monthly) || 0);
    if (!monthly) continue;
    const key = str(m.module_key);
    const name = MODULE_LABEL[key] || str(m.name) || key.replace(/[_-]+/g, " ").replace(/^\w/, (c) => c.toUpperCase());
    lines.push({ kind: "module", key, name: `${name} (${CYCLE_LABEL[cycle] || "1 month"})`, quantity: months, rate: monthly, amount: r2(monthly * months) });
  }
  return lines;
}
export const linesTotal = (lines) => Math.round(lines.reduce((a, l) => a + Number(l.amount || 0), 0));

// ---------------------------------------------------------------------------
// Payments handled directly by the app container.
//
// These routes replace the Edge Functions for money movement, because the
// self-hosted Edge Runtime is not refreshed by a normal Coolify deploy.
// Everything here ships with the app image, so a git push is enough.
//
//   Customer payments (POS)  -> JMSURF PAY (sendmoney.js). The prompt shows
//                               JMSURF TECHNOLOGIES; the money goes straight to
//                               the shop's own Till, Paybill or bank.
//   Subscription payments    -> Safaricom Daraja, using the platform keys.
//                               Money lands on the JMSURF Paybill.
// ---------------------------------------------------------------------------

const SUPABASE_URL = (
  process.env.SUPABASE_URL ||
  process.env.VITE_SUPABASE_URL ||
  ""
).replace(/\/+$/, "");
const SUPABASE_ANON_KEY =
  process.env.SUPABASE_ANON_KEY || process.env.VITE_SUPABASE_PUBLISHABLE_KEY || "";
const SERVICE_KEY =
  process.env.SUPABASE_SERVICE_ROLE_KEY ||
  process.env.SERVICE_ROLE_KEY ||
  process.env.SUPABASE_SERVICE_KEY ||
  process.env.SUPABASE_SECRET_KEY ||
  process.env.JMSURF_SUPABASE_SERVICE_KEY ||
  "";

// The bare domain redirects to www at Cloudflare, and payment providers do not
// follow redirects, so callbacks must point straight at the www address.

const CALLBACK_TOKEN = process.env.PAYMENT_CALLBACK_TOKEN || "";

const str = (v) => (v === null || v === undefined ? "" : String(v).trim());
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const pick = (...values) => {
  for (const v of values) {
    const s = str(v);
    if (s) return s;
  }
  return "";
};
const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

// --------------------------------------------------------------- REST helpers

function restHeaders(token, extra = {}) {
  return {
    apikey: SERVICE_KEY || SUPABASE_ANON_KEY,
    Authorization: token || `Bearer ${SERVICE_KEY || SUPABASE_ANON_KEY}`,
    "Content-Type": "application/json",
    ...extra,
  };
}

/** Service-role REST call. Falls back to the caller's token when no key is set. */
async function db(pathAndQuery, { method = "GET", body, token, prefer } = {}) {
  if (!SUPABASE_URL) throw new Error("The server is missing its backend address");
  const useServiceRole = Boolean(SERVICE_KEY);
  const auth = useServiceRole ? `Bearer ${SERVICE_KEY}` : token || "";
  const headers = restHeaders(auth, prefer ? { Prefer: prefer } : {});
  const options = { method, headers, body: body === undefined ? undefined : JSON.stringify(body) };
  let response;
  try {
    response = await fetch(`${SUPABASE_URL}/rest/v1/${pathAndQuery}`, { ...options, signal: AbortSignal.timeout(8000) });
  } catch (error) {
    if (method !== "GET") throw error;
    await wait(100);
    response = await fetch(`${SUPABASE_URL}/rest/v1/${pathAndQuery}`, { ...options, signal: AbortSignal.timeout(8000) });
  }
  const text = await response.text();
  let parsed = null;
  try {
    parsed = text ? JSON.parse(text) : null;
  } catch {
    parsed = null;
  }
  return { ok: response.ok, status: response.status, data: parsed, raw: text };
}

async function dbRow(pathAndQuery, options) {
  const result = await db(pathAndQuery, options);
  if (!result.ok || !Array.isArray(result.data)) return null;
  return result.data[0] || null;
}

async function dbRequired(pathAndQuery, options) {
  const result = await db(pathAndQuery, options);
  if (!result.ok) {
    throw new Error(`Payment database error (${result.status}): ${str(result.data?.message || result.data?.code || result.raw).slice(0, 200)}`);
  }
  return result.data;
}

// ------------------------------------------------------------ authentication

async function authenticate(req) {
  const authHeader = req.headers["authorization"] || "";
  if (!authHeader.startsWith("Bearer ")) return { error: "Sign in first", status: 401 };
  if (!SUPABASE_URL || !SUPABASE_ANON_KEY) {
    return { error: "The server is missing its backend address", status: 500 };
  }
  const authOptions = { headers: { Authorization: authHeader, apikey: SUPABASE_ANON_KEY } };
  let response;
  try {
    response = await fetch(`${SUPABASE_URL}/auth/v1/user`, { ...authOptions, signal: AbortSignal.timeout(8000) });
  } catch {
    await wait(100);
    response = await fetch(`${SUPABASE_URL}/auth/v1/user`, { ...authOptions, signal: AbortSignal.timeout(8000) });
  }
  if (!response.ok) return { error: "Sign in first", status: 401 };
  const user = await response.json();
  if (!user?.id) return { error: "Sign in first", status: 401 };
  return { user, token: authHeader };
}

async function isSuperAdmin(_token, userId) {
  // The platform owner, and only from the super admin address (platform.js).
  return isPlatformAdmin(userId);
}

// ------------------------------------------------------------- saved settings

let settingsCache = { value: null, at: 0 };

async function paymentSettings() {
  if (settingsCache.value && Date.now() - settingsCache.at < 30_000) return settingsCache.value;
  const row = await dbRow("platform_settings?key=eq.payment&select=value&limit=1");
  const value = row?.value || {};
  settingsCache = { value, at: Date.now() };
  return value;
}

function invalidateSettingsCache() {
  settingsCache = { value: null, at: 0 };
}

// JMSURF Technologies Paybill — subscription and renewal money lands here.
// Keys come from the saved settings or the container environment only.
const DARAJA_DEFAULT_SHORTCODE = "4022819";
/** The platform's own JMSURF PAY settlement channel (package fees), separate from every company. */
const PLATFORM_EXTERNAL_ID = "jmsurf-garage-platform";

/** Daraja rejects references with spaces or symbols; max 12 characters. */
function safeAccountReference(...candidates) {
  for (const candidate of candidates) {
    const cleaned = str(candidate).replace(/[^A-Za-z0-9]/g, "").toUpperCase();
    if (cleaned) return cleaned.slice(0, 12);
  }
  return "JMSURFGARAGE";
}

/** Platform Daraja keys used for subscription and renewal payments only. */
async function darajaCredentials() {
  const settings = await paymentSettings();
  const daraja = { ...(settings?.mpesa || {}), ...(settings?.daraja || {}) };

  const till = pick(daraja.till_number, daraja.buy_goods_number);
  const paybill = pick(daraja.paybill_number, daraja.shortcode);
  const shortcode = pick(daraja.shortcode, daraja.paybill_number, till, credential("MPESA_SHORTCODE"), DARAJA_DEFAULT_SHORTCODE);

  // A paybill needs CustomerPayBillOnline; only a till uses CustomerBuyGoodsOnline.
  // Getting this wrong makes Safaricom accept the request but never deliver the PIN prompt.
  let transactionType = pick(daraja.transaction_type);
  if (!transactionType) {
    const looksLikeTill = Boolean(till) && !paybill;
    transactionType = looksLikeTill ? "CustomerBuyGoodsOnline" : "CustomerPayBillOnline";
  }

  return {
    consumerKey: pick(daraja.consumer_key, credential("MPESA_CONSUMER_KEY")),
    consumerSecret: pick(daraja.consumer_secret, credential("MPESA_CONSUMER_SECRET")),
    passkey: pick(daraja.passkey, credential("MPESA_PASSKEY")),
    shortcode,
    accountReference: pick(daraja.account_reference),
    environment: pick(daraja.environment, credential("MPESA_ENVIRONMENT"), "live"),
    transactionType,
  };
}

// ------------------------------------------------------------------- helpers

function normalizePhone(raw) {
  let digits = str(raw).replace(/\D/g, "");
  if (digits.startsWith("0")) digits = "254" + digits.slice(1);
  if (digits.startsWith("7") || digits.startsWith("1")) digits = "254" + digits;
  return digits;
}

function validPhone(phone) {
  return /^254(7|1)\d{8}$/.test(phone);
}

function callbackUrl(pathname, params = {}) {
  const search = new URLSearchParams(params);
  if (CALLBACK_TOKEN) search.set("token", CALLBACK_TOKEN);
  const query = search.toString();
  return `${PUBLIC_ORIGIN}${pathname}${query ? `?${query}` : ""}`;
}

/** Resolves the shop the caller is acting for and checks they belong to it. */
async function resolveTenant(ctx, { tenantId, tenantSlug }) {
  const id = str(tenantId);
  const slug = str(tenantSlug).toLowerCase();
  if (!id && !slug) return { error: "Shop details are missing. Open the page from your shop address." };

  const query = id
    ? `tenants?id=eq.${encodeURIComponent(id)}&select=id,slug,business_name,business_type&limit=1`
    : `tenants?slug=eq.${encodeURIComponent(slug)}&select=id,slug,business_name,business_type&limit=1`;
  const [tenant, profile] = await Promise.all([
    dbRow(query, { token: ctx.token }),
    dbRow(
      `profiles?user_id=eq.${encodeURIComponent(ctx.user.id)}&select=tenant_id&limit=1`,
      { token: ctx.token },
    ),
  ]);
  if (!tenant) return { error: "That shop could not be found." };
  // The public demo never sends real payment prompts (anyone can open it).
  if (tenant.slug === "demo") return { error: "Payments are switched off in the demo. Create your own free company to take real payments." };
  if (profile?.tenant_id !== tenant.id) {
    const superAdmin = await isSuperAdmin(ctx.token, ctx.user.id);
    if (!superAdmin) return { error: "You are not allowed to take payments for this shop." };
  }
  return { tenant };
}

// ---------------------------------------------------------------- API: routes

/** Sends the customer an M-Pesa prompt for a sale through JMSURF PAY. Money goes straight to the shop. */
async function handlePosStkPush(req, res, body) {
  const ctx = await authenticate(req);
  if (ctx.error) return sendJson(res, ctx.status, { error: ctx.error });
  const rejectBeforePrompt = (status, error) => sendJson(res, status, { success: false, error, prompt_sent: false });

  const phone = normalizePhone(body.phone);
  if (!validPhone(phone)) {
    return rejectBeforePrompt(400, "That phone number is not valid. Use 07XXXXXXXX.");
  }

  const resolved = await resolveTenant(ctx, { tenantId: body.tenant_id, tenantSlug: body.tenant_slug });
  if (resolved.error) return rejectBeforePrompt(403, resolved.error);
  const tenant = resolved.tenant;
  const saleId = str(body.pos_transaction_id);
  if (!UUID.test(saleId)) return rejectBeforePrompt(400, "Invalid sale identifier.");

  const sale = await dbRow(
    `transactions?id=eq.${encodeURIComponent(saleId)}&select=id,tenant_id,total,status,payment_method&limit=1`,
    { token: ctx.token },
  );
  if (!sale || sale.tenant_id !== tenant.id || sale.payment_method !== "mpesa" || sale.status !== "pending") {
    return rejectBeforePrompt(409, "This sale is not eligible for an M-Pesa prompt.");
  }
  // Every shop collects through JMSURF PAY: the money goes straight to the shop's own
  // Till, Paybill or bank. A shop that has not linked one yet is told where to do it.
  let started;
  try {
    started = await startSendMoneyPrompt(req, { tenant_id: tenant.id, pos_transaction_id: saleId, phone });
  } catch (error) {
    // The request may have reached M-Pesa; never mark the sale failed here.
    return sendJson(res, 200, {
      success: false,
      prompt_sent: null,
      error: str(error?.message) || "JMSURF did not confirm the prompt. Check this sale before charging again.",
    });
  }
  if (started?.error) return rejectBeforePrompt(started.status || 409, started.error);
  return sendJson(res, 200, { success: true, checkout_request_id: started.checkout_request_id, provider: "jmsurf", resumed: !!started.resumed });
}

// ------------------------------------------------- Subscriptions via Daraja

function cycleMonths(cycle) {
  if (cycle === "quarterly") return 3;
  if (cycle === "semi_annually") return 6;
  if (cycle === "annually") return 12;
  return 1;
}

function priceFor(plan, cycle, businessType) {
  return planPrice(plan, cycle, businessType);
}

function periodEnd(cycle, from) {
  const base = from && new Date(from) > new Date() ? new Date(from) : new Date();
  base.setMonth(base.getMonth() + cycleMonths(cycle));
  return base.toISOString();
}

async function darajaToken(creds) {
  const baseUrl =
    creds.environment === "sandbox" ? "https://sandbox.safaricom.co.ke" : "https://api.safaricom.co.ke";
  const basic = Buffer.from(`${creds.consumerKey}:${creds.consumerSecret}`).toString("base64");
  const response = await fetch(`${baseUrl}/oauth/v1/generate?grant_type=client_credentials`, {
    headers: { Authorization: `Basic ${basic}` },
  });
  const payload = await response.json().catch(() => ({}));
  return { baseUrl, accessToken: payload?.access_token || "", status: response.status };
}

function darajaTimestamp() {
  const now = new Date();
  const pad = (n) => String(n).padStart(2, "0");
  return (
    now.getFullYear() +
    pad(now.getMonth() + 1) +
    pad(now.getDate()) +
    pad(now.getHours()) +
    pad(now.getMinutes()) +
    pad(now.getSeconds())
  );
}

/**
 * Asks Safaricom for the outcome of an STK request. Returns null when M-Pesa
 * cannot be reached; resultCode is "" while the prompt is still open.
 */
async function darajaQuery(creds, checkoutId) {
  const { baseUrl, accessToken } = await darajaToken(creds);
  if (!accessToken) return null;
  const timestamp = darajaTimestamp();
  const password = Buffer.from(`${creds.shortcode}${creds.passkey}${timestamp}`).toString("base64");
  try {
    const queryResponse = await fetch(`${baseUrl}/mpesa/stkpushquery/v1/query`, {
      method: "POST",
      headers: { Authorization: `Bearer ${accessToken}`, "Content-Type": "application/json" },
      body: JSON.stringify({
        BusinessShortCode: creds.shortcode,
        Password: password,
        Timestamp: timestamp,
        CheckoutRequestID: checkoutId,
      }),
      signal: AbortSignal.timeout(12000),
    });
    const queryBody = await queryResponse.json().catch(() => ({}));
    return { resultCode: str(queryBody?.ResultCode), resultDesc: str(queryBody?.ResultDesc) || null };
  } catch {
    return null;
  }
}

// ------------------------------------------ Platform billing (package fees)
//
// The platform owner picks ONE gateway in /admin (subscription_billing.provider)
// to collect package, domain and upgrade fees: JMSURF PAY (default),
// Paystack or Daraja. Each payment is confirmed with the provider itself
// before a package is activated.

async function billingSettings() {
  const row = await dbRow("platform_settings?key=eq.subscription_billing&select=value&limit=1");
  return row?.value || {};
}

async function saveBillingSettings(value) {
  const existing = await dbRow("platform_settings?key=eq.subscription_billing&select=id&limit=1");
  if (existing?.id) {
    await dbRequired(`platform_settings?key=eq.subscription_billing`, { method: "PATCH", body: { value, updated_at: new Date().toISOString() } });
  } else {
    await dbRequired("platform_settings", { method: "POST", body: { key: "subscription_billing", value } });
  }
}

/** Currency rates against the US dollar (open exchange data, cached 6 h). */
let fxCache = { at: 0, rates: null, date: null };
export async function usdRates() {
  if (fxCache.rates && Date.now() - fxCache.at < 6 * 3600e3) return fxCache;
  try {
    const r = await fetch("https://open.er-api.com/v6/latest/USD", { signal: AbortSignal.timeout(10000) });
    const j = await r.json();
    if (j?.result === "success" && j.rates?.KES) fxCache = { at: Date.now(), rates: j.rates, date: j.time_last_update_utc || null };
  } catch { /* keep the last rates */ }
  if (!fxCache.rates) {
    const billing = await billingSettings().catch(() => ({}));
    fxCache = { at: Date.now() - 5 * 3600e3, rates: { USD: 1, KES: Number(billing?.usd_rate) || 129 }, date: null };
  }
  return fxCache;
}
/** Companies outside Kenya pay their package in US dollars by card (Paystack). */
async function tenantCountry(tenantId) {
  const row = await dbRow(`business_settings?tenant_id=eq.${encodeURIComponent(tenantId)}&select=country,currency&limit=1`);
  return { country: str(row?.country || "KE").toUpperCase(), currency: str(row?.currency || "KES").toUpperCase() };
}

/** Normalised collection gateway: jmsurf (default) | paystack | daraja. */
function billingProvider(billing) {
  const p = str(billing?.provider).toLowerCase();
  if (p === "paystack" || p === "daraja") return p;
  return "jmsurf";
}
async function platformPaystackSecret() {
  const settings = await paymentSettings();
  return pick(settings?.paystack?.secret_key, process.env.PAYSTACK_SECRET_KEY);
}

/** Sends the prompt / checkout for a package payment through the chosen gateway. */
async function startPlatformCollection(provider, billing, { tenant, phone, amount, plan, cycle, subscription, email, usd, lines = null }) {
  const ref = `SUB-${tenant.slug || "shop"}-${Date.now().toString(36)}`.slice(0, 40);
  const base = {
    tenant_id: tenant.id,
    subscription_id: subscription?.id || null,
    amount,
    status: "pending",
    phone,
    metadata: { plan_id: plan.id, plan_name: plan.name, cycle, type: "subscription", provider, ...(lines ? { lines } : {}), ...(usd ?{ currency: "USD", usd_amount: usd.amount, usd_rate: usd.rate } : {}) },
  };

  if (provider === "jmsurf") {
    const tenantCode = str(billing?.jmsurf?.tenant_code);
    if (!tenantCode) return { error: "JMSURF collection is not linked yet. Save the settlement account in Admin, Settings, Payment Gateways." };
    const { sendMoneyApi } = await import("./sendmoney.js");
    const result = await sendMoneyApi("/api/payments/stkpush", {
      method: "POST",
      body: { phoneNumber: phone, amount, accountReference: ref.slice(0, 12), transactionDesc: `${plan.name} package`, tenantCode },
    });
    const checkout = str(result?.checkoutRequestId);
    if (!checkout) return { error: "M-Pesa did not accept the payment request." };
    await db("subscription_payments", { method: "POST", body: { ...base, gateway: "jmsurf", reference: checkout } });
    return { ok: true, checkout_request_id: checkout, amount, plan: plan.name };
  }


  if (provider === "paystack") {
    const secret = await platformPaystackSecret();
    if (!/^sk_(live|test)_/.test(secret)) return { error: "Paystack is not set up yet. Add the secret key in Admin, Settings, Payment Gateways." };
    const response = await fetch("https://api.paystack.co/transaction/initialize", {
      method: "POST",
      headers: { Authorization: `Bearer ${secret}`, "Content-Type": "application/json" },
      body: JSON.stringify({
        email: /^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(str(email)) ? email : "billing@jmsurf.co.ke",
        amount: Math.round((usd ? usd.amount : amount) * 100), currency: usd ? "USD" : "KES", reference: ref,
        callback_url: `${SHOP_ORIGIN || APP_ORIGIN}/billing`,
        metadata: { tenant_id: tenant.id, plan_id: plan.id, cycle },
      }),
      signal: AbortSignal.timeout(15000),
    });
    const result = await response.json().catch(() => ({}));
    const url = str(result?.data?.authorization_url);
    if (!response.ok || !url) return { error: str(result?.message) || "Paystack could not start the payment." };
    await db("subscription_payments", { method: "POST", body: { ...base, gateway: "paystack", reference: ref } });
    return { ok: true, checkout_request_id: ref, authorization_url: url, amount, plan: plan.name };
  }

  return { error: "Unknown payment gateway." };
}

/** Asks the gateway that took a package payment what happened to it. */
async function platformCollectionStatus(payment, billing) {
  const gateway = str(payment.gateway);
  if (gateway === "jmsurf") {
    const { sendMoneyApi } = await import("./sendmoney.js");
    const result = await sendMoneyApi(`/api/payments/status/${encodeURIComponent(payment.reference)}`);
    const s = str(result?.status).toLowerCase();
    if (s === "completed" && str(result?.mpesaReceiptNumber || result?.mpesaReceipt || result?.receipt)) return { status: "completed" };
    if (s === "failed" && (String(result?.resultCode) === "1032" || /cancel/i.test(str(result?.resultDesc)))) return { status: "cancelled", message: str(result?.resultDesc) };
    if (s === "failed" || s === "canceled" || s === "cancelled") return { status: s === "failed" ? "failed" : "cancelled", message: str(result?.resultDesc) };
    return { status: "pending" };
  }
  if (gateway === "paystack") {
    const secret = await platformPaystackSecret();
    const response = await fetch(`https://api.paystack.co/transaction/verify/${encodeURIComponent(payment.reference)}`, {
      headers: { Authorization: `Bearer ${secret}` }, signal: AbortSignal.timeout(10000),
    });
    const payload = await response.json().catch(() => ({}));
    const data = payload?.data || {};
    const charged = payment?.metadata?.currency === "USD" ? Number(payment.metadata.usd_amount) : Number(payment.amount);
    if (data.status === "success" && Number(data.amount) === Math.round(charged * 100) && (!payment?.metadata?.currency || str(data.currency).toUpperCase() === payment.metadata.currency)) return { status: "completed" };
    if (["failed", "abandoned", "reversed"].includes(str(data.status))) return { status: "failed", message: str(data.gateway_response) };
    return { status: "pending" };
  }
  return null;
}

/**
 * Links the platform's own settlement account (owner only) with JMSURF PAY
 * and stores the result in subscription_billing.
 */
async function handlePlatformBillingRegister(req, res, body) {
  const ctx = await authenticate(req);
  if (ctx.error) return sendJson(res, ctx.status, { error: ctx.error });
  if (!(await isSuperAdmin(ctx.token, ctx.user.id))) return sendJson(res, 403, { error: "Only the platform owner can do this." });

  const provider = str(body.provider) || "jmsurf";
  const type = str(body.destination_type);
  const businessNumber = str(body.business_number);
  const accountNumber = str(body.account_number);
  const accountName = str(body.account_name);
  if (!["till", "paybill", "bank"].includes(type)) return sendJson(res, 400, { error: "Choose Till, Paybill or Bank." });
  if (type === "till" && !/^\d{5,7}$/.test(accountNumber)) return sendJson(res, 400, { error: "Enter a valid 5–7 digit Till." });
  if (type !== "till" && !/^\d{5,7}$/.test(businessNumber)) return sendJson(res, 400, { error: "Enter a valid 5–7 digit Paybill." });
  if (type !== "till" && !accountNumber) return sendJson(res, 400, { error: "Enter the account number." });

  const billing = await billingSettings();
  if (provider === "jmsurf") {
    const { sendMoneyApi } = await import("./sendmoney.js");
    const provisioned = await sendMoneyApi("/api/saas/provision-tenant", {
      method: "POST",
      body: {
        name: "JMSURF Technologies", description: "JMSURF Garage subscription fees", source: "jmsurf-garage", externalId: PLATFORM_EXTERNAL_ID,
        accountType: type === "till" ? "till" : "paybill", accountNumber, accountName: accountName || "JMSURF Technologies",
        ...(type === "till" ? {} : { businessNumber }),
      },
    });
    if (!/^tnnt_[A-Za-z0-9_-]+$/.test(str(provisioned?.tenantCode))) return sendJson(res, 502, { error: "JMSURF PAY did not confirm the settlement account." });
    await saveBillingSettings({
      ...billing, provider: "jmsurf",
      jmsurf: { tenant_code: provisioned.tenantCode, destination_type: type, business_number: businessNumber, account_number: accountNumber, account_name: accountName },
    });
    return sendJson(res, 200, { success: true });
  }
  return sendJson(res, 400, { error: "Unknown gateway." });
}

/** What the platform collects with (owner only; no secrets). */
async function handlePlatformBillingInfo(req, res) {
  const ctx = await authenticate(req);
  if (ctx.error) return sendJson(res, ctx.status, { error: ctx.error });
  if (!(await isSuperAdmin(ctx.token, ctx.user.id))) return sendJson(res, 403, { error: "Only the platform owner can view this." });
  const billing = await billingSettings();
  const strip = (x) => (x ? { destination_type: x.destination_type, business_number: x.business_number, account_number: x.account_number, account_name: x.account_name, linked: true } : null);
  return sendJson(res, 200, { provider: billingProvider(billing), jmsurf: strip(billing.jmsurf) });
}

/** Starts or checks a package payment through the gateway chosen in /admin. */
async function handleSubscription(req, res, body) {
  const ctx = await authenticate(req);
  if (ctx.error) return sendJson(res, ctx.status, { error: ctx.error });

  const resolved = await resolveTenant(ctx, { tenantId: body.tenant_id, tenantSlug: body.tenant_slug });
  if (resolved.error) return sendJson(res, 400, { error: resolved.error });
  const tenant = resolved.tenant;

  const creds = await darajaCredentials();
  const action = str(body.action) || "start";

  if (action === "start") {
    const where = await tenantCountry(tenant.id);
    const foreign = where.country !== "KE";
    const phone = normalizePhone(body.phone);
    if (!foreign && !validPhone(phone)) {
      return sendJson(res, 400, { error: "That phone number is not valid. Use 07XXXXXXXX." });
    }
    const billing = await billingSettings();
    const provider = foreign ? "paystack" : billingProvider(billing);
    if (provider === "daraja" && (!creds.consumerKey || !creds.consumerSecret || !creds.passkey || !creds.shortcode)) {
      return sendJson(res, 400, {
        error: "Package payments are not set up yet. Add the M-Pesa keys in Admin, Settings, Payment Gateways.",
      });
    }

    const plan = await dbRow(
      `plans?id=eq.${encodeURIComponent(str(body.plan_id))}&is_active=eq.true&select=*&limit=1`,
      { token: ctx.token },
    );
    if (!plan) return sendJson(res, 400, { error: "That package is not available." });

    const cycle = str(body.cycle) || "monthly";
    const subscription = await dbRow(
      `subscriptions?tenant_id=eq.${encodeURIComponent(tenant.id)}` +
        `&select=id,plan_id,price,current_period_end&order=created_at.desc&limit=1`,
      { token: ctx.token },
    );
    const mods = await billableModules(tenant.id, plan, ctx.token);
    const lines = subscriptionLines({ plan, cycle, businessType: tenant.business_type, subscription, mods });
    const amount = Math.max(1, linesTotal(lines));

    if (provider !== "daraja") {
      let usd = null;
      if (foreign) {
        const fx = await usdRates();
        const rate = Number(fx.rates.KES) || 129;
        usd = { amount: Math.max(1, Math.ceil((amount / rate) * 100) / 100), rate };
      }
      const started = await startPlatformCollection(provider, billing, {
        tenant, phone, amount, plan, cycle, subscription, email: ctx.user?.email, usd, lines,
      });
      return sendJson(res, started.error ? 400 : 200, started);
    }

    const { baseUrl, accessToken, status } = await darajaToken(creds);
    if (!accessToken) {
      return sendJson(res, 400, {
        error:
          status === 400 || status === 401
            ? "M-Pesa rejected the platform keys. Re-enter them in Admin, Settings, Payment Gateways."
            : "Could not reach M-Pesa just now. Please try again.",
      });
    }

    const timestamp = darajaTimestamp();
    const password = Buffer.from(`${creds.shortcode}${creds.passkey}${timestamp}`).toString("base64");

    const stkResponse = await fetch(`${baseUrl}/mpesa/stkpush/v1/processrequest`, {
      method: "POST",
      headers: { Authorization: `Bearer ${accessToken}`, "Content-Type": "application/json" },
      body: JSON.stringify({
        BusinessShortCode: creds.shortcode,
        Password: password,
        Timestamp: timestamp,
        TransactionType: creds.transactionType,
        Amount: amount,
        PartyA: phone,
        PartyB: creds.shortcode,
        PhoneNumber: phone,
        CallBackURL: callbackUrl("/api/payments/subscription/callback"),
        AccountReference: safeAccountReference(creds.accountReference, tenant.slug, "SUBSCRIPTION"),
        TransactionDesc: `${plan.name} package`,
      }),
    });
    const stk = await stkResponse.json().catch(() => ({}));
    const checkoutId = str(stk?.CheckoutRequestID);

    if (!stkResponse.ok || str(stk?.ResponseCode) !== "0" || !checkoutId) {
      return sendJson(res, 400, {
        error: stk?.errorMessage || stk?.ResponseDescription || "M-Pesa did not accept the payment request.",
      });
    }

    await db("subscription_payments", {
      method: "POST",
      body: {
        tenant_id: tenant.id,
        subscription_id: subscription?.id || null,
        amount,
        gateway: "mpesa",
        status: "pending",
        phone,
        reference: checkoutId,
        metadata: { plan_id: plan.id, plan_name: plan.name, cycle, type: "subscription", lines },
      },
      token: ctx.token,
    });

    return sendJson(res, 200, { ok: true, checkout_request_id: checkoutId, amount, plan: plan.name });
  }

  if (action === "status") {
    const checkoutId = str(body.checkout_request_id);
    if (!checkoutId) return sendJson(res, 400, { error: "The payment reference is missing." });

    const payment = await dbRow(
      `subscription_payments?reference=eq.${encodeURIComponent(checkoutId)}` +
        `&tenant_id=eq.${encodeURIComponent(tenant.id)}&select=*&order=created_at.desc&limit=1`,
      { token: ctx.token },
    );
    if (!payment) return sendJson(res, 400, { error: "That payment could not be found." });
    if (payment.status === "completed") return sendJson(res, 200, { status: "completed" });
    if (["failed", "cancelled"].includes(str(payment.status))) {
      return sendJson(res, 200, {
        status: payment.status,
        message: payment?.metadata?.result_desc || "The M-Pesa payment was not completed.",
      });
    }

    if (["jmsurf", "paystack"].includes(str(payment.gateway))) {
      const outcome = await platformCollectionStatus(payment, await billingSettings()).catch(() => ({ status: "pending" }));
      if (outcome?.status === "completed") {
        const activated = await activateSubscription(ctx, tenant, payment);
        if (activated.error) return sendJson(res, 400, { error: activated.error });
        return sendJson(res, 200, { status: "completed", plan: activated.planName });
      }
      if (outcome && ["failed", "cancelled"].includes(outcome.status)) {
        await db(`subscription_payments?id=eq.${encodeURIComponent(payment.id)}&status=eq.pending`, {
          method: "PATCH", body: { status: outcome.status, metadata: { ...(payment.metadata || {}), result_desc: outcome.message || null } },
        });
        return sendJson(res, 200, {
          status: outcome.status,
          message: outcome.status === "cancelled" ? "You cancelled the M-Pesa prompt on your phone." : outcome.message || "The payment was not completed.",
        });
      }
      return sendJson(res, 200, { status: "pending" });
    }

    const query = await darajaQuery(creds, checkoutId);
    if (!query) return sendJson(res, 200, { status: "pending" });
    const { resultCode, resultDesc } = query;

    // While the PIN prompt is still on the phone Safaricom answers with no
    // ResultCode at all (just a "being processed" errorCode). Any ResultCode
    // that comes back is final: 0 paid, 1032 cancelled, anything else failed.
    let status = "pending";
    if (resultCode === "0") status = "completed";
    else if (resultCode === "1032") status = "cancelled";
    else if (resultCode) status = "failed";

    const friendly = {
      "1": "There was not enough money in the M-Pesa account.",
      "1037": "The M-Pesa prompt was not answered in time. Please try again.",
      "1001": "An earlier M-Pesa prompt is still open on that phone. Close it or wait about a minute, then try again. No money was taken.",
      "4999": "An earlier M-Pesa prompt is still open on that phone. Close it or wait about a minute, then try again. No money was taken.",
      "2001": "The M-Pesa PIN entered was wrong. Please try again.",
    };

    if (status === "pending") {
      // Safaricom leaves abandoned prompts pending forever, so close them out ourselves.
      const startedAt = Date.parse(payment.created_at || "");
      if (Number.isFinite(startedAt) && Date.now() - startedAt > 150000) {
        await db(`subscription_payments?id=eq.${encodeURIComponent(payment.id)}`, {
          method: "PATCH",
          body: {
            status: "failed",
            metadata: { ...(payment.metadata || {}), result_code: resultCode || "timeout", result_desc: resultDesc },
          },
          token: ctx.token,
        });
        return sendJson(res, 200, {
          status: "failed",
          message: "The M-Pesa prompt expired. Please try again.",
        });
      }
      return sendJson(res, 200, { status: "pending" });
    }

    if (status !== "completed") {
      await db(`subscription_payments?id=eq.${encodeURIComponent(payment.id)}`, {
        method: "PATCH",
        body: {
          status,
          metadata: { ...(payment.metadata || {}), result_code: resultCode, result_desc: resultDesc },
        },
        token: ctx.token,
      });
      return sendJson(res, 200, {
        status,
        message:
          status === "cancelled"
            ? "You cancelled the M-Pesa prompt on your phone."
            : friendly[resultCode] || resultDesc || "The M-Pesa payment was not completed.",
      });
    }

    const activated = await activateSubscription(ctx, tenant, payment);
    if (activated.error) return sendJson(res, 400, { error: activated.error });
    return sendJson(res, 200, { status: "completed", plan: activated.planName });
  }

  return sendJson(res, 400, { error: "Unknown request." });
}

/** Turns a completed package payment into an active subscription. */
async function activateSubscription(ctx, tenant, payment) {
  const meta = payment.metadata || {};
  const cycle = str(meta.cycle) || "monthly";
  const plan = await dbRow(`plans?id=eq.${encodeURIComponent(str(meta.plan_id))}&select=*&limit=1`, {
    token: ctx.token,
  });
  if (!plan) return { error: "That package no longer exists." };

  // Security 12-17: claim the payment first (one conditional update). Two checks arriving together
  // (status poll + callback + hub) must never extend the package twice for one payment.
  const claim = await db(`subscription_payments?id=eq.${encodeURIComponent(payment.id)}&status=neq.completed`, {
    method: "PATCH",
    body: { status: "completed" },
    prefer: "return=representation",
    token: ctx.token,
  });
  if (!claim.ok) return { error: "Could not record the payment. Please try again." };
  if (!Array.isArray(claim.data) || !claim.data.length) return { planName: plan.name, already: true };

  const subscription = await dbRow(
    `subscriptions?tenant_id=eq.${encodeURIComponent(tenant.id)}` +
      `&select=id,plan_id,price,max_users,max_locations,current_period_end&order=created_at.desc&limit=1`,
    { token: ctx.token },
  );

  const samePlan = subscription?.plan_id === plan.id;
  const existingMonthly = Number(subscription?.price);
  const existingUsers = Number(subscription?.max_users);
  const existingLocations = Number(subscription?.max_locations);

  const fields = {
    plan_id: plan.id,
    plan_name: plan.name,
    billing_cycle: cycle,
    max_users: samePlan && Number.isFinite(existingUsers) ? existingUsers : plan.max_users,
    max_locations:
      samePlan && Number.isFinite(existingLocations) ? existingLocations : plan.max_locations,
    price:
      samePlan && Number.isFinite(existingMonthly) && existingMonthly >= 0
        ? existingMonthly
        : Number(plan.price_monthly),
    status: "active",
    trial_ends_at: null,
    current_period_start: new Date().toISOString(),
    current_period_end: periodEnd(cycle, subscription?.current_period_end),
  };

  if (subscription?.id) {
    await db(`subscriptions?id=eq.${encodeURIComponent(subscription.id)}`, {
      method: "PATCH",
      body: fields,
      token: ctx.token,
    });
  } else {
    await db("subscriptions", { method: "POST", body: { tenant_id: tenant.id, ...fields }, token: ctx.token });
  }
  // The modules paid for with this renewal run until the same date.
  const paidModules = await billableModules(tenant.id, plan, ctx.token);
  for (const m of paidModules) {
    await db(`tenant_modules?tenant_id=eq.${encodeURIComponent(tenant.id)}&module_key=eq.${encodeURIComponent(m.module_key)}`, {
      method: "PATCH", body: { status: "active", current_period_end: fields.current_period_end, updated_at: new Date().toISOString() }, token: ctx.token,
    }).catch((e) => console.error("[billing] module renew failed", m.module_key, e?.message));
  }

  // The paid subscription invoice (one line per item), signed with KRA by the platform's own company.
  await issueSubscriptionInvoice(tenant, payment, plan, cycle, paidModules).catch((e) => console.error("[billing] subscription invoice", payment.id, e?.message));

  return { planName: plan.name };
}

/**
 * Subscription invoice: when PLATFORM_BILLING_TENANT_ID names JMSURF TECHNOLOGIES' own company in
 * this database, every paid renewal becomes a paid invoice there, listing the package, each module,
 * extra branches, pro-rata charges and SMS as separate lines (prices include 16% VAT), and is signed
 * with KRA eTIMS through that company's connection. Once per payment (metadata.invoice_id).
 */
async function issueSubscriptionInvoice(tenant, payment, plan, cycle, mods) {
  const issuer = str(process.env.PLATFORM_BILLING_TENANT_ID);
  if (!UUID.test(issuer) || payment?.metadata?.invoice_id) return null;
  const meta = payment.metadata || {};
  const sub = await dbRow(`subscriptions?tenant_id=eq.${encodeURIComponent(tenant.id)}&select=plan_id,price&order=created_at.desc&limit=1`);
  let lines = Array.isArray(meta.lines) && meta.lines.length ? meta.lines
    : subscriptionLines({ plan, cycle, businessType: tenant.business_type, subscription: sub, mods });
  // The invoice must equal what was paid: any difference (rounding, older payments) goes on the package line.
  const paid = Number(payment.amount) || linesTotal(lines);
  const diff = Math.round((paid - lines.reduce((a, l) => a + Number(l.amount || 0), 0)) * 100) / 100;
  if (diff) lines = lines.map((l, i) => (i === 0 ? { ...l, rate: l.rate + diff, amount: l.amount + diff } : l));
  const bs = await dbRow(`business_settings?tenant_id=eq.${encodeURIComponent(tenant.id)}&select=business_name,business_email,business_phone,tax_pin&limit=1`);
  const name = str(bs?.business_name || tenant.business_name) || tenant.slug;
  let cust = await dbRow(`customers?tenant_id=eq.${issuer}&name=eq.${encodeURIComponent(name)}&select=id&limit=1`);
  if (!cust) {
    const made = await dbRequired("customers", { method: "POST", prefer: "return=representation", body: { tenant_id: issuer, name, phone: str(bs?.business_phone), email: str(bs?.business_email) || null, ...(str(bs?.tax_pin) ? { kra_pin: str(bs.tax_pin).toUpperCase() } : {}) } });
    cust = made?.[0];
  }
  const today = new Date().toISOString().slice(0, 10);
  const number = (await dbRequired("rpc/next_doc_number", { method: "POST", body: { p_kind: "invoice", p_tenant: issuer } }).catch(() => null)) || `SUB-${Date.now().toString(36).toUpperCase()}`;
  const total = Math.round(lines.reduce((a, l) => a + Number(l.amount), 0) * 100) / 100;
  const subtotal = Math.round((total / 1.16) * 100) / 100;
  const items = lines.map((l) => ({ name: l.name, description: l.kind === "plan" ? `JMSURF Garage${tenant.business_name ? ` · ${tenant.business_name}` : ""}` : "", quantity: Number(l.quantity) || 1, rate: Number(l.rate), price: Number(l.rate), amount: Number(l.amount), tax_rate: 16 }));
  const [inv] = await dbRequired("invoices", { method: "POST", prefer: "return=representation", body: {
    tenant_id: issuer, invoice_number: number, customer_id: cust?.id || null, customer_name: name, customer_email: str(bs?.business_email) || null,
    items, subtotal, tax: Math.round((total - subtotal) * 100) / 100, discount: 0, total, prices_include_tax: true, status: "sent", source: "subscription",
    issue_date: today, due_date: today, notes: `JMSURF Garage subscription, ${str(plan.name)} (${cycle.replace("_", " ")}). Paid: ${str(payment.reference)}`,
  } });
  if (!inv?.id) return null;
  const payNo = await dbRequired("rpc/next_doc_number", { method: "POST", body: { p_kind: "payment", p_tenant: issuer } }).catch(() => null);
  const [pr] = await dbRequired("payments_received", { method: "POST", prefer: "return=representation", body: {
    tenant_id: issuer, payment_number: payNo || `PAY-${Date.now().toString(36).toUpperCase()}`, customer_id: cust?.id || null, customer_name: name, payment_date: today,
    amount: total, method: payment.gateway === "paystack" ? "card" : "mpesa", reference: str(payment.reference).slice(0, 80), notes: `Subscription ${number}`, received_by_name: "JMSURF Garage billing",
  } });
  if (pr?.id) await db("payment_allocations", { method: "POST", body: { tenant_id: issuer, payment_id: pr.id, invoice_id: inv.id, amount: total } });
  await db(`subscription_payments?id=eq.${encodeURIComponent(payment.id)}`, { method: "PATCH", body: { metadata: { ...meta, lines, invoice_id: inv.id, invoice_number: number } } });
  const { signDocument } = await import("./etims.js");
  await signDocument(issuer, "invoice", inv.id).catch(() => null); // not connected / KRA slow: the eTIMS job retries
  return inv.id;
}

/** Safaricom calls this when a package payment finishes. */
async function handleSubscriptionCallback(req, res, body, query) {
  if (CALLBACK_TOKEN && query.get("token") !== CALLBACK_TOKEN) {
    return sendJson(res, 401, { ok: false });
  }
  try {
    const callback = body?.Body?.stkCallback || {};
    const checkoutId = str(callback.CheckoutRequestID);
    if (!checkoutId) return sendJson(res, 200, { ResultCode: 0, ResultDesc: "Accepted" });

    const payment = await dbRow(
      `subscription_payments?reference=eq.${encodeURIComponent(checkoutId)}&select=*&order=created_at.desc&limit=1`,
    );
    if (!payment || payment.status === "completed") {
      return sendJson(res, 200, { ResultCode: 0, ResultDesc: "Accepted" });
    }

    // Anyone can reach this address, so the callback body is only a hint:
    // the outcome is always taken from Safaricom itself.
    const confirmed = await darajaQuery(await darajaCredentials(), checkoutId);
    const resultCode = str(confirmed?.resultCode);
    if (!resultCode) {
      // Not final yet (or M-Pesa unreachable); the status check will finish it.
      return sendJson(res, 200, { ResultCode: 0, ResultDesc: "Accepted" });
    }

    if (resultCode !== "0") {
      await db(`subscription_payments?id=eq.${encodeURIComponent(payment.id)}`, {
        method: "PATCH",
        body: {
          status: resultCode === "1032" ? "cancelled" : "failed",
          metadata: {
            ...(payment.metadata || {}),
            result_code: resultCode,
            result_desc: confirmed?.resultDesc || null,
          },
        },
      });
      return sendJson(res, 200, { ResultCode: 0, ResultDesc: "Accepted" });
    }

    const tenant = await dbRow(
      `tenants?id=eq.${encodeURIComponent(payment.tenant_id)}&select=id,slug,business_name&limit=1`,
    );
    if (tenant) await activateSubscription({ token: "" }, tenant, payment);
  } catch (error) {
    console.error("[payments] subscription callback failed", error);
  }
  return sendJson(res, 200, { ResultCode: 0, ResultDesc: "Accepted" });
}

/** Lets the admin portal confirm the payment settings the server can see. */
async function handleDiagnostics(req, res) {
  const ctx = await authenticate(req);
  if (ctx.error) return sendJson(res, ctx.status, { error: ctx.error });
  if (!(await isSuperAdmin(ctx.token, ctx.user.id))) {
    return sendJson(res, 403, { error: "Only the platform owner can view this." });
  }
  invalidateSettingsCache();
  const daraja = await darajaCredentials();

  return sendJson(res, 200, {
    ok: true,
    service_key_present: Boolean(SERVICE_KEY),
    public_origin: PUBLIC_ORIGIN,
    jmsurf_pay: { api_key_present: Boolean(process.env.JMSURFPAY_API_KEY || process.env.SENDMONEY_API_KEY || process.env.SEND_MONEY_API_KEY) },
    subscriptions_mpesa: {
      keys_present: Boolean(daraja.consumerKey && daraja.consumerSecret && daraja.passkey),
      shortcode: daraja.shortcode || null,
      environment: daraja.environment,
    },
  });
}

const BUILTIN_BANKS = [
  { name: "Equity Bank", paybill: "247247" },
  { name: "KCB Bank", paybill: "522522" },
  { name: "Co-operative Bank", paybill: "400200" },
  { name: "Absa Bank", paybill: "303030" },
  { name: "NCBA Bank", paybill: "880100" },
  { name: "Stanbic Bank", paybill: "600100" },
  { name: "DTB Bank", paybill: "516600" },
  { name: "Family Bank", paybill: "222111" },
  { name: "I&M Bank", paybill: "542542" },
  { name: "Standard Chartered", paybill: "329329" },
  { name: "Gulf African Bank", paybill: "985050" },
  { name: "Sidian Bank", paybill: "111999" },
  { name: "Rafiki Micro Finance", paybill: "802200" },
  { name: "Citi Bank", paybill: "100229" },
];

/** Bank paybill list for the settlement destination picker. */
async function handleBanks(req, res) {
  const ctx = await authenticate(req);
  if (ctx.error) return sendJson(res, ctx.status, { error: ctx.error, banks: BUILTIN_BANKS });
  const banks = BUILTIN_BANKS.map((b) => ({ id: b.paybill, ...b })).sort((a, b) => a.name.localeCompare(b.name));
  return sendJson(res, 200, { banks, source: "builtin" });
}
// ------------------------------------------------------------------- routing

let sendJson = (res, status, body) => {
  const payload = JSON.stringify(body);
  res.writeHead(status, {
    "Content-Type": "application/json; charset=utf-8",
    "Cache-Control": "no-store",
    "X-Content-Type-Options": "nosniff",
  });
  res.end(payload);
};

export function configurePayments({ sendJson: sender }) {
  if (sender) sendJson = sender;
}

const PUBLIC_ROUTES = new Set([
  "/api/payments/subscription/callback",
]);

export function isPaymentsRoute(pathname) {
  return pathname.startsWith("/api/payments/");
}

export async function handlePaymentsRequest(req, res, pathname, search, body) {
  const query = new URLSearchParams(search || "");

  try {
    switch (pathname) {
      case "/api/payments/stk-push":
        return await handlePosStkPush(req, res, body);
      case "/api/payments/subscription":
        return await handleSubscription(req, res, body);
      case "/api/payments/fx": {
        const fx = await usdRates();
        return sendJson(res, 200, { base: "USD", rates: fx.rates, date: fx.date });
      }
      case "/api/payments/subscription/callback":
        return await handleSubscriptionCallback(req, res, body, query);
      case "/api/payments/platform/register":
        return await handlePlatformBillingRegister(req, res, body);
      case "/api/payments/platform/billing":
        return await handlePlatformBillingInfo(req, res);
      case "/api/payments/banks":
        return await handleBanks(req, res);
      case "/api/payments/diagnostics":
        return await handleDiagnostics(req, res);
      default:
        return sendJson(res, 404, { error: "Unknown payment route" });
    }
  } catch (error) {
    console.error("[payments] route failed", pathname, error);
    return sendJson(res, 500, { error: "The payment service hit a problem. Please try again." });
  }
}

export { PUBLIC_ROUTES };

// Used by hub.js for package payments through the extra gateways.
export { activateSubscription, priceFor, cycleMonths };
