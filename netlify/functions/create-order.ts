import { createClient } from '@supabase/supabase-js';

const PLAN_PRICES_PAISE: Record<string, number> = {
  pro_monthly: 29900, // ₹299/month
  pro_yearly: 249900, // ₹2,499/year
  lifetime: 499900,   // ₹4,999 one-time
};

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
  const rzpKeyId = process.env.RAZORPAY_KEY_ID;
  const rzpKeySecret = process.env.RAZORPAY_KEY_SECRET;

  // Return friendly unavailable response when Razorpay credentials are not set yet.
  // Never simulate successful payments or grant access.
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

  const planCode = String(body.planCode || 'pro_yearly');
  const amountPaise = PLAN_PRICES_PAISE[planCode];
  if (!amountPaise) {
    return json(400, { error: 'Invalid plan selected.' });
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
    return json(502, { error: 'Failed to initialize Razorpay order.' });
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
    return json(500, { error: 'Could not record payment order.' });
  }

  return json(200, {
    keyId: rzpKeyId,
    razorpayOrderId: order.id,
    amountPaise,
    currency: 'INR',
  });
};

export const config = {
  path: ['/api/create-order', '/api/razorpay/create-order'],
};
