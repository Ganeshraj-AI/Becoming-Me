import crypto from 'node:crypto';
import { createClient } from '@supabase/supabase-js';

function json(status: number, data: unknown): Response {
  return new Response(JSON.stringify(data), {
    status,
    headers: {
      'Content-Type': 'application/json',
      'X-Content-Type-Options': 'nosniff',
    },
  });
}

export default async (req: Request): Promise<Response> => {
  if (req.method !== 'POST') {
    return json(405, { error: 'Method not allowed' });
  }

  const supabaseUrl = process.env.VITE_SUPABASE_URL;
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
  const rzpKeySecret = process.env.RAZORPAY_KEY_SECRET;

  // Return friendly unavailable response when Razorpay credentials are not set yet.
  // Never simulate verification or grant entitlements without verified payment.
  if (!rzpKeySecret) {
    return json(503, {
      error: 'Payments are not enabled yet. Razorpay credentials are not configured.',
      code: 'PAYMENTS_NOT_CONFIGURED',
    });
  }

  if (!supabaseUrl || !serviceKey) {
    return json(500, { error: 'Supabase server environment variables are not configured.' });
  }

  const authHeader = req.headers.get('authorization') || '';
  const token = authHeader.replace(/^Bearer\s+/i, '');
  if (!token) {
    return json(401, { error: 'Authentication required.' });
  }

  const admin = createClient(supabaseUrl, serviceKey);
  const { data: userData, error: userErr } = await admin.auth.getUser(token);
  if (userErr || !userData.user) {
    return json(401, { error: 'Invalid session token.' });
  }

  let body: Record<string, unknown> = {};
  try {
    body = (await req.json()) as Record<string, unknown>;
  } catch {
    return json(400, { error: 'Invalid JSON request body.' });
  }

  const razorpay_order_id = String(body.razorpay_order_id || '');
  const razorpay_payment_id = String(body.razorpay_payment_id || '');
  const razorpay_signature = String(body.razorpay_signature || '');
  if (!razorpay_order_id || !razorpay_payment_id || !razorpay_signature) {
    return json(400, { error: 'Missing payment verification fields.' });
  }

  // True constant-time HMAC-SHA256 verification
  const expectedHex = crypto
    .createHmac('sha256', rzpKeySecret)
    .update(`${razorpay_order_id}|${razorpay_payment_id}`)
    .digest('hex');

  const expectedBuf = Buffer.from(expectedHex, 'utf8');
  const receivedBuf = Buffer.from(razorpay_signature, 'utf8');
  if (expectedBuf.length !== receivedBuf.length || !crypto.timingSafeEqual(expectedBuf, receivedBuf)) {
    return json(400, { error: 'Invalid payment signature.' });
  }

  const { data: order, error: orderFetchErr } = await admin
    .from('orders')
    .select('*')
    .eq('razorpay_order_id', razorpay_order_id)
    .eq('user_id', userData.user.id)
    .single();

  if (orderFetchErr || !order) {
    return json(404, { error: 'Order not found.' });
  }

  // Idempotency guard: prevent duplicate payment/entitlement processing on replay
  if (order.status === 'paid') {
    return json(200, { verified: true, alreadyProcessed: true });
  }

  // Failed/refunded orders must never grant entitlements
  if (order.status !== 'created') {
    return json(409, { error: 'Order is not eligible for payment verification.' });
  }

  // SECURITY: strictly trust plan_code stored in DB order — never client body
  const verifiedPlan = String(order.plan_code);

  const { error: paymentErr } = await admin.from('payments').insert({
    user_id: userData.user.id,
    order_id: order.id,
    razorpay_payment_id,
    razorpay_signature,
    amount_paise: order.amount_paise,
    currency: order.currency,
    status: 'captured',
  });

  if (paymentErr) {
    if (paymentErr.code === '23505') {
      return json(200, { verified: true, alreadyProcessed: true });
    }
    return json(500, { error: 'Failed to record payment.' });
  }

  const { error: orderUpdateErr } = await admin
    .from('orders')
    .update({ status: 'paid' })
    .eq('id', order.id)
    .eq('user_id', userData.user.id);

  if (orderUpdateErr) {
    return json(500, { error: 'Failed to finalize order status.' });
  }

  const periodEnd =
    verifiedPlan === 'lifetime'
      ? null
      : new Date(Date.now() + (verifiedPlan === 'pro_monthly' ? 30 : 365) * 86400000).toISOString();

  const { error: entErr } = await admin.from('entitlements').upsert(
    {
      user_id: userData.user.id,
      plan_code: verifiedPlan,
      status: 'active',
      current_period_end: periodEnd,
    },
    { onConflict: 'user_id' }
  );

  if (entErr) {
    return json(500, { error: 'Payment recorded, but entitlement activation failed. Contact support.' });
  }

  await admin
    .from('profiles')
    .update({ plan_name: `Becoming Me ${verifiedPlan.replace('_', ' ')}` })
    .eq('id', userData.user.id);

  return json(200, { verified: true });
};

export const config = {
  path: ['/api/verify-payment', '/api/razorpay/verify-payment'],
};
