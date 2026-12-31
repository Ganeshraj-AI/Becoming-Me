import crypto from 'node:crypto';
import { createClient } from '@supabase/supabase-js';
import Razorpay from 'razorpay';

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

  const supabaseUrl = process.env.VITE_SUPABASE_URL || process.env.SUPABASE_URL;
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
  const rzpKeyId = process.env.RAZORPAY_KEY_ID;
  const rzpKeySecret = process.env.RAZORPAY_KEY_SECRET;

  if (!rzpKeyId || !rzpKeySecret) {
    return json(503, {
      error: 'Payments are not enabled yet. Razorpay credentials are not configured.',
      code: 'PAYMENTS_NOT_CONFIGURED',
    });
  }

  if (!supabaseUrl || !serviceKey) {
    return json(500, { error: 'Supabase server environment variables are not configured.' });
  }

  const authHeader = req.headers.get('authorization') || '';
  const token = authHeader.replace(/^Bearer\s+/i, '').trim();
  if (!token) {
    return json(401, { error: 'Authentication required.' });
  }

  const admin = createClient(supabaseUrl, serviceKey);
  const { data: userData, error: userErr } = await admin.auth.getUser(token);
  if (userErr || !userData.user) {
    return json(401, { error: 'Invalid session token.' });
  }

  const user = userData.user;
  let body: Record<string, unknown> = {};
  try {
    body = (await req.json()) as Record<string, unknown>;
  } catch {
    return json(400, { error: 'Invalid JSON request body.' });
  }

  const razorpay_order_id = String(body.razorpay_order_id || '').trim();
  const razorpay_payment_id = String(body.razorpay_payment_id || '').trim();
  const razorpay_signature = String(body.razorpay_signature || '').trim();

  if (!razorpay_order_id || !razorpay_payment_id || !razorpay_signature) {
    return json(400, { error: 'Missing payment verification fields.' });
  }

  // Constant-time HMAC-SHA256 verification using strictly server-side secret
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
    .eq('user_id', user.id)
    .single();

  if (orderFetchErr || !order) {
    return json(404, { error: 'Order not found for this account.' });
  }

  // Idempotency guard: prevent duplicate payment/entitlement processing
  if (order.status === 'paid') {
    return json(200, { verified: true, alreadyProcessed: true });
  }

  if (order.status !== 'created') {
    return json(409, { error: 'Order is not eligible for payment verification.' });
  }

  // Double-check authoritative payment status directly from Razorpay API
  let paymentMethod: string | null = null;
  try {
    const razorpay = new Razorpay({
      key_id: rzpKeyId,
      key_secret: rzpKeySecret,
    });
    const rzpPayment = await razorpay.payments.fetch(razorpay_payment_id);

    if (rzpPayment.order_id !== razorpay_order_id) {
      return json(400, { error: 'Payment does not match the order ID.' });
    }
    if (Number(rzpPayment.amount) !== Number(order.amount_paise)) {
      return json(400, { error: 'Payment amount mismatch.' });
    }
    if (rzpPayment.status === 'failed') {
      await admin.from('orders').update({ status: 'failed' }).eq('id', order.id).eq('user_id', user.id);
      return json(402, { error: 'Payment failed.', status: 'failed' });
    }
    if (rzpPayment.status !== 'captured' && rzpPayment.status !== 'authorized') {
      return json(202, {
        verified: false,
        status: 'pending',
        message: 'Payment is still being processed by your bank. Please refresh access in a moment.',
      });
    }
    paymentMethod = rzpPayment.method || null;
  } catch (err) {
    console.error('[netlify/verify-payment] Razorpay fetch error:', err instanceof Error ? err.message : 'unknown');
    return json(502, {
      verified: false,
      error: 'Could not verify payment status with Razorpay right now. Please try refreshing access in a moment.',
    });
  }

  const verifiedPlan = String(order.plan_code);
  const metadata = (order.metadata || {}) as Record<string, unknown>;
  const profilePlanType = String(
    metadata.plan_type || (verifiedPlan === 'lifetime' ? 'lifetime_2027' : 'subscription')
  );
  const couponUsed = typeof metadata.coupon_code === 'string' ? metadata.coupon_code : null;
  const amountPaidInr = Math.round(Number(order.amount_paise) / 100);

  const { error: paymentErr } = await admin.from('payments').insert({
    user_id: user.id,
    order_id: order.id,
    razorpay_payment_id,
    razorpay_signature,
    amount_paise: order.amount_paise,
    currency: order.currency,
    status: 'captured',
    method: paymentMethod,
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
    .eq('user_id', user.id);

  if (orderUpdateErr) {
    return json(500, { error: 'Failed to finalize order status.' });
  }

  const periodEnd =
    verifiedPlan === 'lifetime'
      ? null
      : new Date(Date.now() + (verifiedPlan === 'pro_monthly' ? 30 : 365) * 86400000).toISOString();

  await admin.from('entitlements').upsert(
    {
      user_id: user.id,
      plan_code: verifiedPlan,
      status: 'active',
      current_period_end: periodEnd,
    },
    { onConflict: 'user_id' }
  );

  // Unlock user access in public.profiles using service_role
  const { error: profileErr } = await admin
    .from('profiles')
    .update({
      has_purchased: true,
      purchase_status: 'paid',
      plan_type: profilePlanType,
      amount_paid: amountPaidInr,
      coupon_used: couponUsed,
      razorpay_payment_id,
      razorpay_order_id,
      purchased_at: new Date().toISOString(),
    })
    .eq('id', user.id);

  if (profileErr) {
    console.error('[netlify/verify-payment] profile update error:', profileErr.message);
    return json(500, {
      error: 'Payment verified, but profile unlock failed. Please click Refresh access or contact support.',
    });
  }

  return json(200, {
    verified: true,
    status: 'paid',
    amountPaid: amountPaidInr,
    couponUsed,
    paymentId: razorpay_payment_id,
  });
};

export const config = {
  path: ['/api/verify-payment', '/api/razorpay/verify-payment'],
};
