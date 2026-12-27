import type { VercelRequest, VercelResponse } from './_types';
import { createClient } from '@supabase/supabase-js';

const PLAN_PRICES_PAISE: Record<string, number> = {
  pro_monthly: 29900,   // ₹299/month
  pro_yearly: 249900,   // ₹2,499/year
  lifetime: 499900,     // ₹4,999 one-time
};

export default async function handler(req: VercelRequest, res: VercelResponse) {
  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'Method not allowed' });
  }

  const supabaseUrl = process.env.VITE_SUPABASE_URL;
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
  const rzpKeyId = process.env.RAZORPAY_KEY_ID;
  const rzpKeySecret = process.env.RAZORPAY_KEY_SECRET;

  if (!supabaseUrl || !serviceKey || !rzpKeyId || !rzpKeySecret) {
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

  const planCode = String(req.body?.planCode || 'pro_yearly');
  const amountPaise = PLAN_PRICES_PAISE[planCode];
  if (!amountPaise) {
    return res.status(400).json({ error: 'Invalid plan selected.' });
  }

  const basicAuth = Buffer.from(`${rzpKeyId}:${rzpKeySecret}`).toString('base64');
  const rzpResp = await fetch('https://api.razorpay.com/v1/orders', {
    method: 'POST',
    headers: {
      Authorization: `Basic ${basicAuth}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      amount: amountPaise,
      currency: 'INR',
      receipt: `becoming_me_${userData.user.id.slice(0, 8)}_${Date.now()}`,
      notes: { user_id: userData.user.id, plan_code: planCode },
    }),
  });

  if (!rzpResp.ok) {
    return res.status(502).json({ error: 'Failed to initialize Razorpay order.' });
  }

  const order = await rzpResp.json();

  const { error: insertErr } = await admin.from('orders').insert({
    user_id: userData.user.id,
    razorpay_order_id: order.id,
    plan_code: planCode,
    amount_paise: amountPaise,
    currency: 'INR',
    status: 'created',
  });

  if (insertErr) {
    return res.status(500).json({ error: 'Could not record payment order.' });
  }

  return res.status(200).json({
    keyId: rzpKeyId,
    razorpayOrderId: order.id,
    amountPaise,
    currency: 'INR',
  });
}
