// Made-up rows for the super admin screens in design-audit.mjs. Every database, sign-in and server call is answered
// from here, so nothing reaches the real platform.
const now = Date.now(), DAY = 86400000, iso = (t) => new Date(t).toISOString(), dte = (t) => iso(t).slice(0, 10);
const b64 = (o) => Buffer.from(JSON.stringify(o)).toString("base64url");
const TENANT = "11111111-1111-4111-8111-111111111111", USER = "22222222-2222-4222-8222-222222222222", LOC = "33333333-3333-4333-8333-333333333333";
const jwt = (aal) => `${b64({ alg: "HS256", typ: "JWT" })}.${b64({ sub: USER, role: "authenticated", aud: "authenticated", email: "otieno@kibokogarage.co.ke", aal, amr: [{ method: "password", timestamp: Math.floor(now / 1000) }, ...(aal === "aal2" ? [{ method: "totp", timestamp: Math.floor(now / 1000) }] : [])], exp: Math.floor(now / 1000) + 86400 * 3, iat: Math.floor(now / 1000), session_id: "s1" })}.c2ln`;
const authUser = { id: USER, aud: "authenticated", role: "authenticated", email: "otieno@kibokogarage.co.ke", email_confirmed_at: iso(now - 200 * DAY), phone: "", confirmed_at: iso(now - 200 * DAY), last_sign_in_at: iso(now - 3600000), app_metadata: { provider: "email", providers: ["email"] }, user_metadata: { display_name: "James Otieno" }, identities: [], factors: [], created_at: iso(now - 200 * DAY), updated_at: iso(now - DAY) };
const session = (aal) => ({ access_token: jwt(aal), token_type: "bearer", expires_in: 259200, expires_at: Math.floor(now / 1000) + 259200, refresh_token: "sample-refresh", user: authUser });

// ---------------------------------------------------------------- sample rows
const MODULES = ["garage_core", "workshop_pro", "inventory", "commerce", "accounting", "hrm", "crm", "whatsapp", "body_paint", "car_wash", "tyres", "insurance"];
const CUSTOMERS = ["Mary Wambui", "Kamau Njoroge", "Fatuma Ali", "Daniel Kiptoo", "Esther Achieng", "Kenya Fresh Logistics Ltd", "Peter Odhiambo", "Lucy Mutheu"];
const CARS = [["KDA 214M", "Toyota", "Fielder", 2014], ["KCZ 908T", "Nissan", "Note", 2015], ["KDF 331B", "Mazda", "Demio", 2016], ["KDG 772X", "Toyota", "Probox", 2017], ["KBY 120K", "Subaru", "Forester", 2012], ["KDK 055A", "Isuzu", "D-Max", 2020], ["KCU 640P", "Honda", "Fit", 2013], ["KDJ 418R", "Toyota", "Harrier", 2018]];
const customers = CUSTOMERS.map((name, i) => ({ id: `c${i + 1}`, tenant_id: TENANT, name, phone: `+2547${String(10000000 + i * 1234567).slice(0, 8)}`, email: `${name.split(" ")[0].toLowerCase()}@example.co.ke`, company: i === 5 ? name : null, kra_pin: i === 5 ? "P051234567X" : null, credit_limit: 0, balance: [0, 4500, 0, 12800, 0, 86000, 0, 2300][i], created_at: iso(now - (i + 3) * 20 * DAY), is_active: true, loyalty_points: 0, notes: null }));
const vehicles = CARS.map(([plate, make, model, year], i) => ({ id: `v${i + 1}`, tenant_id: TENANT, customer_id: `c${i + 1}`, plate, make, model, year, colour: ["Silver", "White", "Blue", "White", "Green", "Grey", "Red", "Black"][i], vin: null, mileage: 80000 + i * 23111, fuel: "petrol", created_at: iso(now - (i + 3) * 20 * DAY), customer: { id: `c${i + 1}`, name: CUSTOMERS[i], phone: customers[i].phone } }));
const STATUS = ["in_progress", "waiting_parts", "waiting_approval", "checked_in", "ready", "diagnosing", "quality_check", "collected"];
const COMPLAINT = ["Brake pads squeal, service due", "Engine check light on", "Front suspension knock", "Full service 100,000 km", "AC not cooling", "Clutch slipping", "Battery and alternator check", "Wheel alignment and balancing"];
const jobs = STATUS.map((status, i) => ({ id: `j${i + 1}`, tenant_id: TENANT, job_no: `JC-${1040 + i}`, status, job_type: ["service", "repair", "repair", "service", "repair", "repair", "diagnostic", "tyres"][i], complaint: COMPLAINT[i], vehicle_id: `v${i + 1}`, customer_id: `c${i + 1}`, bay: `Bay ${(i % 4) + 1}`, priority: i === 2 ? "high" : "normal", mileage_in: 80000 + i * 23111, promised_at: iso(now + (i - 2) * 3 * 3600000), created_at: iso(now - (8 - i) * 5 * 3600000), updated_at: iso(now - i * 3600000), total: [8400, 15600, 23800, 12500, 6900, 31200, 4800, 9600][i], paid: i === 7 ? 9600 : 0, estimate_status: i === 2 ? "sent" : "approved", mechanic_id: USER, assigned_to: USER, location_id: LOC,
  vehicle: vehicles[i], customer: { id: `c${i + 1}`, name: CUSTOMERS[i], phone: customers[i].phone }, plate: CARS[i][0], make: CARS[i][1], model: CARS[i][2] }));
const PARTS = [["Brake pads (front) Toyota", "BP-TY-01", 3200, 4500, 24], ["Oil filter 90915", "OF-90915", 450, 850, 60], ["Engine oil 5W-30 4L", "EO-5W30-4", 3100, 4200, 38], ["Spark plug NGK", "SP-NGK", 380, 650, 120], ["Air filter Nissan Note", "AF-NN", 700, 1200, 15], ["Battery N70 Chloride Exide", "BAT-N70", 11800, 14500, 6], ["Wiper blades 20\"", "WB-20", 600, 1100, 3], ["Clutch kit Isuzu D-Max", "CK-DMX", 18500, 24000, 2], ["Coolant 4L", "CL-4", 900, 1500, 40], ["Tyre 195/65 R15", "TY-19565", 6200, 7800, 18]];
const products = PARTS.map(([name, sku, cost, price, stock], i) => ({ id: `pr${i + 1}`, tenant_id: TENANT, name, sku, barcode: `61${String(10000000000 + i * 7777777).slice(0, 11)}`, cost_price: cost, price, wholesale_price: Math.round(price * 0.9), stock_quantity: stock, stock, min_stock: 5, reorder_level: 5, unit: "pcs", category: i < 5 ? "Service parts" : i === 9 ? "Tyres" : "Electrical", category_id: null, is_active: true, image_url: null, tax_rate: 16, tax_inclusive: true, track_stock: true, created_at: iso(now - 90 * DAY), updated_at: iso(now - DAY), location_id: LOC, has_variants: false, product_type: "goods", brand: null }));
const invoices = jobs.slice(0, 6).map((j, i) => ({ id: `inv${i + 1}`, tenant_id: TENANT, number: `INV-${2310 + i}`, invoice_number: `INV-${2310 + i}`, customer_id: j.customer_id, customer_name: j.customer.name, date: dte(now - i * DAY), due_date: dte(now + (14 - i) * DAY), total: j.total, amount_paid: i % 2 ? j.total : 0, balance: i % 2 ? 0 : j.total, status: i % 2 ? "paid" : "sent", etims_status: "pushed", created_at: iso(now - i * DAY), currency: "KES" }));
const tenant = { id: TENANT, slug: "kiboko", business_name: "Kiboko Motors Garage", name: "Kiboko Motors Garage", owner_user_id: USER, logo_url: null, favicon_url: null, status: "active", activation_fee_paid_at: iso(now - 100 * DAY), created_at: iso(now - 200 * DAY), business_type: "garage", country: "KE", phone: "+254 722 000 444", email: "info@kibokomotors.co.ke", industry: "garage" };
const settings = { id: "bs1", tenant_id: TENANT, business_name: "Kiboko Motors Garage", currency: "KES", tax_rate: 16, phone: "+254 722 000 444", email: "info@kibokomotors.co.ke", address: "Enterprise Road, Industrial Area, Nairobi", kra_pin: "P051111111K", modules_hidden: [], menu_hidden: [], receipt_footer: "Asante! Drive safe.", theme: null, logo_url: null, mpesa_type: "till", etims_enabled: true };
const location = { id: LOC, tenant_id: TENANT, name: "Industrial Area", is_default: true, is_active: true, address: "Enterprise Road", created_at: iso(now - 200 * DAY) };
const staff = [["James Otieno", "admin"], ["Wanjiru Kariuki", "manager"], ["Moses Kiprotich", "mechanic"], ["Hassan Omar", "mechanic"], ["Agnes Mumbi", "cashier"]].map(([display_name, role], i) => ({ id: `pf${i}`, user_id: i ? `u${i}` : USER, display_name, tenant_id: TENANT, role, email: `${display_name.split(" ")[0].toLowerCase()}@kibokomotors.co.ke`, phone: `+25472200${i}${i}${i}${i}`, is_active: true, created_at: iso(now - 150 * DAY) }));

const OTHERS = [tenant, ...[["Westlands Auto Care", "westlands-auto", "trialing"], ["Mombasa Road Tyres", "msa-road-tyres", "active"], ["Nakuru Body & Paint", "nakuru-body", "active"], ["Thika Fundi Hub", "thika-fundi", "trialing"], ["Kisumu Motor Spares", "kisumu-spares", "active"]].map(([business_name, slug, status], i) => ({ ...tenant, id: `t${i + 2}`, slug, business_name, name: business_name, owner_user_id: `o${i}`, status, created_at: iso(now - (i + 1) * 9 * DAY) }))];
const SUBS = OTHERS.map((t, i) => ({ id: `sub${i + 1}`, tenant_id: t.id, status: i === 1 || i === 4 ? "trialing" : "active", trial_ends_at: i === 1 || i === 4 ? iso(now + (i + 1) * DAY) : null, plan_name: ["Business", "Starter", "Pro", "Business", "Fundi", "Pro"][i], plan_id: "plan-business", billing_cycle: "monthly", price: [5000, 2000, 12000, 5000, 500, 12000][i], max_users: 10, max_locations: 3, current_period_end: iso(now + 20 * DAY), suspended_reason: null, created_at: iso(now - (i + 1) * 9 * DAY), tenants: t }));
const PAYS = OTHERS.slice(0, 5).map((t, i) => ({ id: `pay${i}`, tenant_id: t.id, amount: [5000, 12000, 5000, 12000, 2000][i], gateway: "mpesa", status: "completed", created_at: iso(now - i * 3 * DAY), metadata: {}, tenants: t }));
const TABLES = {
  profiles: [{ id: "pf0", user_id: USER, display_name: "James Otieno", store_location: LOC, tenant_id: TENANT, must_change_password: false, email: authUser.email }, ...staff.slice(1)],
  user_roles: [{ user_id: USER, role: "admin" }], subscriptions: SUBS,
  tenants: OTHERS, tenants_public: OTHERS, business_settings_safe: [settings], business_settings: [settings], locations: [location], user_locations: [{ user_id: USER, location_id: LOC, locations: location }],
  plans: [{ id: "plan-business", code: "business", name: "Business", features: ["*"], is_active: true }], tenant_feature_overrides: [], role_permissions: [], tenant_modules: MODULES.map((k) => ({ tenant_id: TENANT, module_key: k, status: "active" })),
  customers, garage_vehicles: vehicles, vehicles, garage_jobs: jobs, products, product_stocks: products.map((p) => ({ product_id: p.id, location_id: LOC, quantity: p.stock_quantity, stock: p.stock_quantity, reorder_level: 5 })),
  invoices, sales_invoices: invoices, garage_bookings: [], notifications: [{ id: "n1", tenant_id: TENANT, title: "Estimate approved by Kamau Njoroge", body: "JC-1041 · KSh 15,600", created_at: iso(now - 1800000), read_at: null, link: "/garage/jobs/j2" }],
  transactions: [], shifts: [], announcements: [], tickets: [],
  garage_job_lines: jobs.flatMap((j, i) => [{ id: `jl${i}a`, job_id: j.id, tenant_id: TENANT, kind: "labour", description: ["Brake service labour", "Engine diagnosis", "Suspension overhaul", "100,000 km service", "AC re-gas and check", "Clutch replacement", "Charging system test", "Alignment and balancing"][i], qty: 1, rate: [2500, 3500, 6000, 4500, 3500, 8000, 1500, 3000][i], tax_rate: 16, status: i % 3 ? "done" : "in_progress", approved: true, hours: 1.5, payer: "customer", priority: "must", created_at: j.created_at }, { id: `jl${i}b`, job_id: j.id, tenant_id: TENANT, kind: "part", description: PARTS[i][0], item_id: `pr${i + 1}`, qty: 1, rate: PARTS[i][3], tax_rate: 16, status: "pending", approved: i !== 2, payer: "customer", priority: "must", created_at: j.created_at }]),
  garage_bays: [1, 2, 3, 4].map((n) => ({ id: `bay${n}`, tenant_id: TENANT, name: `Bay ${n}`, is_active: true, sort: n })),
  garage_time_logs: [], garage_inspections: [], garage_tech_notes: [], garage_part_requests: [], garage_job_media: [], garage_estimates: [], garage_inspection_templates: [], garage_service_menus: [], garage_job_templates: [], notes: [], platform_settings: [], subscription_payments: PAYS, shop_notifications: [], hr_employees: staff.map((x, i) => ({ id: "e" + i, first_name: x.display_name.split(" ")[0], status: "active" })), support_tickets: [], approval_requests: [], payments_received: [], requisitions: [],
};
const flows = Array.from({ length: 6 }, (_, i) => { const d = new Date(now); d.setMonth(d.getMonth() - 5 + i); return { ym: d.toISOString().slice(0, 7), in: 380000 + i * 41000 + (i % 2) * 25000, out: 240000 + i * 18000 }; });
const dashHome = { payables: 184500, stock_value: 1286400, approvals: 2, web_orders: 0, owed: 412300, overdue: 96400, reminders_due: 7, low_stock_count: 3,
  overdue_list: invoices.filter((x) => x.balance).map((x, i) => ({ invoice_id: x.id, invoice_number: x.number, customer_name: x.customer_name, due_date: dte(now - (i + 2) * DAY), balance: x.balance, days_overdue: i + 2 })),
  bills_due: [{ id: "bill1", bill_number: "SUP-8812", due_date: dte(now + 3 * DAY), amount: 64000, amount_paid: 0 }], low_stock: products.filter((x) => x.stock_quantity < 7).map((x) => ({ id: x.id, name: x.name, stock: x.stock_quantity, unit: "pcs" })),
  funnel: { quotes: 31, orders: 22, invoices: 48, paid: 39 }, recent_invoices: invoices.map((x) => ({ id: x.id, invoice_number: x.number, customer_name: x.customer_name, total: x.total, status: x.status, created_at: x.created_at })),
  recent_sales: invoices.slice(0, 4).map((x) => ({ id: "s" + x.id, customer_name: x.customer_name, total: Math.round(x.total / 3), status: "completed", created_at: x.created_at })), flows, expenses: [{ name: "Parts purchases", value: 186000 }, { name: "Salaries", value: 142000 }, { name: "Rent", value: 60000 }, { name: "Electricity", value: 14500 }], prev_revenue: 512000, get_started: null };
const books = { year: new Date(now).getFullYear(), receivables: { total: 412300, current: 215900, d1_15: 96400, d16_30: 62000, d31_45: 38000, d45: 0, count: 14 }, payables: { total: 184500, current: 120500, d1_15: 64000, d16_30: 0, d31_45: 0, d45: 0, count: 5 }, cash_start: 320000,
  monthly: Array.from({ length: 12 }, (_, m) => ({ m: m + 1, cash_in: 300000 + m * 18000, cash_out: 210000 + m * 11000, income: 320000 + m * 19000, expense: 205000 + m * 10000 })), top_expenses: [{ name: "Parts purchases", amount: 1860000 }, { name: "Salaries", amount: 1420000 }, { name: "Rent", amount: 600000 }], banks: [{ name: "M-Pesa Till 5123456", sub_type: "mobile_money", balance: 386200 }, { name: "Equity Bank", sub_type: "bank", balance: 1245000 }] };
const ITEMS = ["Brake service", "Full service", "Engine oil 5W-30 4L", "Brake pads (front) Toyota", "Wheel alignment", "Battery N70", "AC re-gas", "Tyre 195/65 R15"];
const salesLines = Array.from({ length: 60 }, (_, i) => ({ sale_date: dte(now - (i % 30) * DAY), sale_hour: 8 + (i % 9), source: i % 3 ? "invoice" : "pos", ref_id: "r" + i, customer_id: "c" + ((i % 8) + 1), customer_name: CUSTOMERS[i % 8], rep_id: null, rep_name: null, item_id: "pr" + ((i % 10) + 1), item_name: ITEMS[i % 8], category: i % 2 ? "Labour" : "Parts", subcategory: null, brand: null, qty: 1 + (i % 3), revenue: 2500 + ((i * 1777) % 14000), cost: 1200 + ((i * 911) % 7000), payment_method: ["mpesa", "cash", "card", "credit"][i % 4] }));
const RPC = {
  my_terms_status: { needed: false }, touch_presence: null, dash_home: dashHome, dash_books_overview: books, sales_lines: salesLines, transactions_summary: { total: 486200, count: 142, avg: 3424, profit: 168400, revenue: 486200, orders: 142, gross_profit: 168400 }, transactions_page: [], my_linked_companies: [],
  is_platform_admin: false, my_company_role: null, my_modules: MODULES.map((module_key) => ({ module_key, status: "active", trial_ends_at: null, current_period_end: iso(now + 20 * DAY), price_monthly: 0 })), switch_company: null, my_companies: [{ tenant_id: TENANT, slug: "kiboko", business_name: "Kiboko Motors Garage", role: "admin" }],
};

const misses = new Map(), seen = new Map();
function rest(u, req, admin) {
  const p = u.pathname.replace(/^\/rest\/v1\//, ""); seen.set(p, (seen.get(p) || 0) + 1);
  if (p.startsWith("rpc/")) {
    const fn = p.slice(4);
    if (fn === "is_platform_admin") return admin ? true : false;
    if (fn in RPC) return RPC[fn];
    misses.set("rpc:" + fn, (misses.get("rpc:" + fn) || 0) + 1);
    return null;
  }
  const rows = TABLES[p];
  if (!rows) { misses.set(p + " ? " + (u.searchParams.get("select") || "").slice(0, 120), 1); return []; }
  let out = rows;
  if (admin && p === "user_roles") out = [{ user_id: USER, role: "super_admin" }];
  // simple eq filters (id=eq.x, status=eq.y)
  // PostgREST filters on columns the sample rows have: eq, neq, in, is
  for (const [k, v] of u.searchParams) {
    if (["select", "order", "limit", "offset", "or", "and", "on_conflict", "columns"].includes(k)) continue;
    if (!out.length || !(k in out[0])) continue;
    const [op, ...rest] = v.split("."); const val = rest.join(".");
    if (op === "eq") out = out.filter((r) => String(r[k]) === val);
    else if (op === "neq") out = out.filter((r) => String(r[k]) !== val);
    else if (op === "in") { const set = new Set(val.replace(/^\(|\)$/g, "").split(",").map((x) => x.replace(/^"|"$/g, ""))); out = out.filter((r) => set.has(String(r[k]))); }
    else if (op === "is" && val === "null") out = out.filter((r) => r[k] == null);
    else if (op === "ilike" || op === "like") { const want = val.replace(/[*%]/g, "").toLowerCase(); out = out.filter((r) => String(r[k] ?? "").toLowerCase().includes(want)); }
  }
  const lim = Number(u.searchParams.get("limit")); if (lim > 0) out = out.slice(0, lim);
  return out;
}

export const adminSession = () => session("aal2");
export function adminAnswer(u, req) {
  const h = {}; const p = u.pathname;
  if (p.startsWith("/rest/v1/")) {
    if (!/GET|HEAD/.test(req.method()) && !p.includes("/rpc/")) return { status: 201, body: [], headers: h };
    let body = rest(u, req, true); const n = Array.isArray(body) ? body.length : 1;
    if ((req.headers().accept || "").includes("vnd.pgrst.object") && Array.isArray(body)) { if (!body.length) return { status: 406, body: { code: "PGRST116", message: "no rows" }, headers: h }; body = body[0]; }
    return { status: 200, body, headers: { "content-range": `0-${Math.max(0, n - 1)}/${n}` } };
  }
  if (p.endsWith("/user")) return { status: 200, body: authUser, headers: h };
  if (p.endsWith("/token")) return { status: 200, body: session("aal2"), headers: h };
  if (p.startsWith("/auth/")) return { status: 200, body: {}, headers: h };
  misses.set("api:" + p, 1); return { status: 200, body: { ok: true, items: [], data: [] }, headers: h };
}
export { misses };
