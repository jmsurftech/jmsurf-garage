import assert from 'node:assert/strict';
import { test } from 'node:test';

// The till's M-Pesa button always goes through JMSURF PAY: the prompt shows JMSURF TECHNOLOGIES and the
// money goes straight to the shop's own Till, Paybill or bank (its sendmoney_tenants link).
process.env.SUPABASE_URL = 'https://db.example.test';
process.env.SUPABASE_ANON_KEY = 'anon-test';
process.env.JMSURF_SUPABASE_SERVICE_KEY = 'service-test';
process.env.SENDMONEY_API_KEY = 'sendmoney-test';

const { configurePayments, handlePaymentsRequest } = await import('../payments.js');
const tenantId = '8324b60d-1f62-4b3d-9762-9c3c55a2f764';
const saleId = '4449b491-6527-4ac3-9d5e-969fb8acea3b';
const userId = '9fae386c-345b-442b-a166-3c62a95ac2da';
const reply = (body, status = 200) => new Response(status === 204 ? null : JSON.stringify(body), {
  status, headers: { 'Content-Type': 'application/json' },
});

async function route(pathname, body) {
  let answer;
  configurePayments({ sendJson: (_res, status, payload) => { answer = { status, payload }; } });
  await handlePaymentsRequest({ headers: { authorization: 'Bearer user-session' } }, {}, pathname, '', body);
  return answer;
}

function mock(calls, { linked = true } = {}) {
  globalThis.fetch = async (input, options = {}) => {
    const url = new URL(input);
    const body = options.body ? JSON.parse(options.body) : null;
    calls.push({ host: url.host, path: url.pathname, method: options.method || 'GET', body });
    if (url.pathname === '/auth/v1/user') return reply({ id: userId });
    if (url.pathname === '/rest/v1/tenants') return reply([{ id: tenantId, slug: 'test', business_name: 'Test Shop' }]);
    if (url.pathname === '/rest/v1/profiles') return reply([{ tenant_id: tenantId }]);
    if (url.pathname === '/rest/v1/user_roles') return reply([{ role: 'cashier' }]);
    if (url.pathname === '/rest/v1/business_settings') return reply([{ payment_provider: 'jmsurf' }]);
    if (url.pathname === '/rest/v1/sendmoney_tenants') return reply(linked ? [{ tenant_id: tenantId, tenant_code: 'tnnt_shop' }] : []);
    if (url.pathname === '/rest/v1/sendmoney_payments' && options.method === 'GET') return reply([]);
    if (url.pathname === '/rest/v1/sendmoney_payments' || (url.pathname === '/rest/v1/transactions' && options.method === 'PATCH')) return reply(null, 204);
    if (url.pathname === '/rest/v1/transactions') return reply([{ id: saleId, tenant_id: tenantId, total: 120, status: 'pending', payment_method: 'mpesa', location_id: null }]);
    if (url.pathname === '/api/payments/stkpush') return reply({ checkoutRequestId: 'ws_CO_shop' });
    throw new Error(`Unexpected request: ${url.href}`);
  };
}

for (const path of ['/api/payments/stk-push', '/api/payments/payhero/stk-push']) {
  test(`${path} prompts through JMSURF PAY with the shop's own channel`, async () => {
    const originalFetch = globalThis.fetch;
    const calls = [];
    try {
      mock(calls);
      const started = await route(path, { tenant_id: tenantId, pos_transaction_id: saleId, amount: 120, phone: '0712345678' });
      assert.equal(started.payload.success, true);
      assert.equal(started.payload.provider, 'jmsurf');
      assert.equal(started.payload.checkout_request_id, 'ws_CO_shop');
      const push = calls.find((c) => c.path === '/api/payments/stkpush');
      assert.equal(push.host, 'jmsurfpay.co.ke');
      assert.equal(push.body.tenantCode, 'tnnt_shop');
      assert.equal(push.body.amount, 120);
      assert.ok(calls.some((c) => c.path === '/rest/v1/transactions' && c.method === 'PATCH' && c.body.mpesa_ref === 'jmsurf:ws_CO_shop'));
      assert.ok(calls.every((c) => !/payhero/i.test(c.host + c.path)));
    } finally { globalThis.fetch = originalFetch; }
  });
}

test('A shop with no Till, Paybill or bank linked is told to link one and no prompt is sent', async () => {
  const originalFetch = globalThis.fetch;
  const calls = [];
  try {
    mock(calls, { linked: false });
    const result = await route('/api/payments/stk-push', { tenant_id: tenantId, pos_transaction_id: saleId, amount: 120, phone: '0712345678' });
    assert.equal(result.payload.success, false);
    assert.equal(result.payload.prompt_sent, false);
    assert.match(result.payload.error, /Till, Paybill or bank/);
    assert.ok(calls.every((c) => c.path !== '/api/payments/stkpush'));
  } finally { globalThis.fetch = originalFetch; }
});

test('PayHero routes are gone', async () => {
  for (const path of ['/api/payments/payhero/status', '/api/payments/payhero/callback', '/api/payments/payhero/register-channel', '/api/payments/subscription/payhero-callback']) {
    const result = await route(path, {});
    assert.equal(result.status, 404, path);
  }
});
