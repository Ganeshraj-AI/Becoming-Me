import { createClient } from '@supabase/supabase-js';
import { jsonResponse, type NetlifyEvent, type NetlifyResponse } from './_types';

const PLAN_PRICES_PAISE: Record<string, number> = {
  pro_monthly: 29900, // ₹299/month
  pro_yearly: 249900, // ₹2,499/year
  lifetime: 499900,   // ₹4,999 one-time
};

export async function handler(event: NetlifyEvent): Promise<NetlifyResponse> {
  if (event.httpMethod !== 'POST') {
    return jsonResponse(405, { error: 'Method not allowed' });
  }

  const supabaseUrl = process.env.VITE_SUPABASE_URL;
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
  const rzpKeyId = process.env.RAZORPAY_KEY_ID;
  const rzpKeySecret = process.env.RAZORPAY_KEY_SECRET;

  if (!supabaseUrl || !serviceKey || !rzpKeyId || !rzpKeySecret) {
    return jsonResponse(500, { error: 'Payment server environment variables are not configured.' });
  }

  const authHeader = event.headers.authorization || event.headers.Authorization || '';
  const token = authHeader.replace(/^Bearer\s+/i, '');
  if (!token) {
    return jsonResponse(401, { error: 'Authentication required.' });
  }

  const admin = createClient(supabaseUrl, serviceKey);
  const { data: userData, error: userErr } = await admin.auth.getUser(token);
  if (userErr || !userData.user) {
    return jsonResponse(401, { error: 'Invalid session token.' });
  }

  let body: Record<string, unknown> = {};
  try {
    body = event.body ? (JSON.parse(event.body) as Record<string, unknown>) : {};
  } catch {
    return jsonResponse(400, { error: 'Invalid JSON request body.' });
  }

  const planCode = String(body.planCode || 'pro_yearly');
  const amountPaise = PLAN_PRICES_PAISE[planCode];
  if (!amountPaise) {
    return jsonResponse(400, { error: 'Invalid plan selected.' });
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
    return jsonResponse(502, { error: 'Failed to initialize Razorpay order.' });
  }

  const order = (await rzpResp.json()) as { id: string };

  const { error: insertErr } = await admin.from('orders').insert({
    user_id: userData.user.id,
    razorpay_order_id: order.id,
    plan_code: planCode,
    amount_paise: amountPaise,
    currency: 'INR',
    status: 'created',
  });

  if (insertErr) {
    return jsonResponse(500, { error: 'Could not record payment order.' });
  }

  return jsonResponse(200, {
    keyId: rzpKeyId,
    razorpayOrderId: order.id,
    amountPaise,
    currency: 'INR',
  });
}
