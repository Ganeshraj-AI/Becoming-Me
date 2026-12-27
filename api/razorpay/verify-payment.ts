import crypto from 'node:crypto';
import type { VercelRequest, VercelResponse } from './_types';
import { createClient } from '@supabase/supabase-js';

export default async function handler(req: VercelRequest, res: VercelResponse) {
  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'Method not allowed' });
  }

  const supabaseUrl = process.env.VITE_SUPABASE_URL;
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
  const rzpKeySecret = process.env.RAZORPAY_KEY_SECRET;

  if (!supabaseUrl || !serviceKey || !rzpKeySecret) {
    return res.status(500).json({ error: 'Payment server environment variables are not configured.' });
  }

  const authHeader = req.headers.authorization || '';
  const token = authHeader.replace(/^Bearer\s+/i, '');
  if (!token) return res.status(401).json({ error: 'Authentication required.' });

  const admin = createClient(supabaseUrl, serviceKey);
  const { data: userData, error: userErr } = await admin.auth.getUser(token);
  if (userErr || !userData.user) {
    return res.status(401).json({ error: 'Invalid session token.' });
  }

  const razorpay_order_id = String(req.body?.razorpay_order_id || '');
  const razorpay_payment_id = String(req.body?.razorpay_payment_id || '');
  const razorpay_signature = String(req.body?.razorpay_signature || '');
  if (!razorpay_order_id || !razorpay_payment_id || !razorpay_signature) {
    return res.status(400).json({ error: 'Missing payment verification fields.' });
  }

  // True constant-time HMAC-SHA256 verification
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
    .eq('user_id', userData.user.id)
    .single();

  if (orderFetchErr || !order) {
    return res.status(404).json({ error: 'Order not found.' });
  }

  // Idempotency guard: prevent duplicate payment/entitlement processing on replay
  if (order.status === 'paid') {
    return res.status(200).json({ verified: true, alreadyProcessed: true });
  }

  // Failed/refunded orders must never grant entitlements
  if (order.status !== 'created') {
    return res.status(409).json({ error: 'Order is not eligible for payment verification.' });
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
    // Unique constraint violation on razorpay_payment_id means already recorded
    if (paymentErr.code === '23505') {
      return res.status(200).json({ verified: true, alreadyProcessed: true });
    }
    return res.status(500).json({ error: 'Failed to record payment.' });
  }

  const { error: orderUpdateErr } = await admin
    .from('orders')
    .update({ status: 'paid' })
    .eq('id', order.id)
    .eq('user_id', userData.user.id);

  if (orderUpdateErr) {
    return res.status(500).json({ error: 'Failed to finalize order status.' });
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
    return res.status(500).json({ error: 'Payment recorded, but entitlement activation failed. Contact support.' });
  }

  await admin
    .from('profiles')
    .update({ plan_name: `Becoming Me ${verifiedPlan.replace('_', ' ')}` })
    .eq('id', userData.user.id);

  return res.status(200).json({ verified: true });
}
