import crypto from 'node:crypto';
import type { VercelRequest, VercelResponse } from './_types';
import { createClient } from '@supabase/supabase-js';
import Razorpay from 'razorpay';

export default async function handler(req: VercelRequest, res: VercelResponse) {
  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'Method not allowed' });
  }

  const supabaseUrl = process.env.VITE_SUPABASE_URL || process.env.SUPABASE_URL;
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
  const rzpKeyId = process.env.RAZORPAY_KEY_ID;
  const rzpKeySecret = process.env.RAZORPAY_KEY_SECRET;

  if (!rzpKeyId || !rzpKeySecret) {
    return res.status(503).json({
      error: 'Payments are not configured yet on the server.',
      code: 'PAYMENTS_NOT_CONFIGURED',
    });
  }

  if (!supabaseUrl || !serviceKey) {
    return res.status(500).json({ error: 'Supabase server environment variables are not configured.' });
  }

  const authHeader = req.headers.authorization || '';
  const token = authHeader.replace(/^Bearer\s+/i, '').trim();
  if (!token) {
    return res.status(401).json({ error: 'Authentication required.' });
  }

  const admin = createClient(supabaseUrl, serviceKey);
  const { data: userData, error: userErr } = await admin.auth.getUser(token);
  if (userErr || !userData.user) {
    return res.status(401).json({ error: 'Invalid session token.' });
  }

  const user = userData.user;
  const razorpay_order_id = String(req.body?.razorpay_order_id || '').trim();
  const razorpay_payment_id = String(req.body?.razorpay_payment_id || '').trim();
  const razorpay_signature = String(req.body?.razorpay_signature || '').trim();

  if (!razorpay_order_id || !razorpay_payment_id || !razorpay_signature) {
    return res.status(400).json({ error: 'Missing payment verification fields.' });
  }

  // Constant-time HMAC-SHA256 verification using strictly server-side secret
  const expectedHex = crypto
    .createHmac('sha256', rzpKeySecret)
    .update(`${razorpay_order_id}|${razorpay_payment_id}`)
    .digest('hex');

  const expectedBuf = Buffer.from(expectedHex, 'utf8');
  const receivedBuf = Buffer.from(razorpay_signature, 'utf8');
  if (expectedBuf.length !== receivedBuf.length || !crypto.timingSafeEqual(expectedBuf, receivedBuf)) {
    return res.status(400).json({ error: 'Invalid payment signature.' });
  }

  const { data: order, error: orderFetchErr } = await admin
    .from('orders')
    .select('*')
    .eq('razorpay_order_id', razorpay_order_id)
    .eq('user_id', user.id)
    .single();

  if (orderFetchErr || !order) {
    return res.status(404).json({ error: 'Order not found for this account.' });
  }

  // Idempotency guard: prevent duplicate processing on replay
  if (order.status === 'paid') {
    return res.status(200).json({ verified: true, alreadyProcessed: true });
  }

  if (order.status !== 'created') {
    return res.status(409).json({ error: 'Order is not eligible for payment verification.' });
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
      return res.status(400).json({ error: 'Payment does not match the order ID.' });
    }
    if (Number(rzpPayment.amount) !== Number(order.amount_paise)) {
      return res.status(400).json({ error: 'Payment amount mismatch.' });
    }
    if (rzpPayment.status === 'failed') {
      await admin.from('orders').update({ status: 'failed' }).eq('id', order.id).eq('user_id', user.id);
      return res.status(402).json({ error: 'Payment failed.', status: 'failed' });
    }
    if (rzpPayment.status !== 'captured' && rzpPayment.status !== 'authorized') {
      return res.status(202).json({
        verified: false,
        status: 'pending',
        message: 'Payment is still being processed by your bank. Please refresh access in a moment.',
      });
    }
    paymentMethod = rzpPayment.method || null;
  } catch (err) {
    console.error('[razorpay/verify-payment] Razorpay fetch error:', err instanceof Error ? err.message : 'unknown');
    return res.status(502).json({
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
      return res.status(200).json({ verified: true, alreadyProcessed: true });
    }
    return res.status(500).json({ error: 'Failed to record payment.' });
  }

  const { error: orderUpdateErr } = await admin
    .from('orders')
    .update({ status: 'paid' })
    .eq('id', order.id)
    .eq('user_id', user.id);

  if (orderUpdateErr) {
    return res.status(500).json({ error: 'Failed to finalize order status.' });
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
    console.error('[razorpay/verify-payment] profile update error:', profileErr.message);
    return res.status(500).json({
      error: 'Payment verified, but profile unlock failed. Please click Refresh access or contact support.',
    });
  }

  return res.status(200).json({
    verified: true,
    status: 'paid',
    amountPaid: amountPaidInr,
    couponUsed,
    paymentId: razorpay_payment_id,
  });
}
