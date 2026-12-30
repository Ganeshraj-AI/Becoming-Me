import { createClient } from '@supabase/supabase-js';
import Razorpay from 'razorpay';

const BASE_LIFETIME_2027_PAISE = 49900; // ₹499

const LEGACY_PLAN_PRICES_PAISE: Record<string, number> = {
  pro_monthly: 29900, // ₹299/month
  pro_yearly: 249900, // ₹2,499/year
};

interface CouponRule {
  type: 'flat' | 'percent';
  value: number;
}

const SERVER_COUPONS: Record<string, CouponRule> = {
  EARLY100: { type: 'flat', value: 10000 }, // ₹100 off
  LA20: { type: 'percent', value: 20 },      // 20% off
  FOUNDER: { type: 'flat', value: 20000 },   // ₹200 off
};

function computeAuthoritativeAmount(planCodeRaw: string, couponRaw?: string) {
  const planCode = planCodeRaw.trim();
  const isLifetime2027 = planCode === 'lifetime_2027' || planCode === 'lifetime';

  if (isLifetime2027) {
    const basePaise = BASE_LIFETIME_2027_PAISE;
    const normalizedCoupon = (couponRaw || '').trim().toUpperCase();
    let discountPaise = 0;
    let appliedCoupon: string | null = null;

    if (normalizedCoupon) {
      const rule = SERVER_COUPONS[normalizedCoupon];
      if (!rule) {
        return { error: 'Invalid or expired coupon code.' } as const;
      }
      discountPaise =
        rule.type === 'flat'
          ? rule.value
          : Math.round((basePaise * rule.value) / 100 / 100) * 100;
      discountPaise = Math.min(basePaise - 100, Math.max(0, discountPaise));
      appliedCoupon = normalizedCoupon;
    }

    return {
      dbPlanCode: 'lifetime',
      profilePlanType: 'lifetime_2027',
      basePaise,
      discountPaise,
      amountPaise: basePaise - discountPaise,
      appliedCoupon,
    } as const;
  }

  const legacyPrice = LEGACY_PLAN_PRICES_PAISE[planCode];
  if (!legacyPrice) {
    return { error: 'Invalid plan selected.' } as const;
  }

  return {
    dbPlanCode: planCode,
    profilePlanType: 'subscription',
    basePaise: legacyPrice,
    discountPaise: 0,
    amountPaise: legacyPrice,
    appliedCoupon: null,
  } as const;
}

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
    return json(401, { error: 'Please sign in before completing your purchase.' });
  }

  const admin = createClient(supabaseUrl, serviceKey);
  const { data: userData, error: userErr } = await admin.auth.getUser(token);
  if (userErr || !userData.user) {
    return json(401, { error: 'Invalid or expired session token. Please sign in again.' });
  }

  const user = userData.user;

  // Prevent duplicate payment if already purchased
  const { data: existingProfile } = await admin
    .from('profiles')
    .select('has_purchased, purchase_status')
    .eq('id', user.id)
    .maybeSingle();

  if (existingProfile?.has_purchased && existingProfile?.purchase_status === 'paid') {
    return json(409, {
      error: 'Your account already has active lifetime access.',
      code: 'ALREADY_PURCHASED',
    });
  }

  let body: Record<string, unknown> = {};
  try {
    body = (await req.json()) as Record<string, unknown>;
  } catch {
    return json(400, { error: 'Invalid JSON request body.' });
  }

  // SECURITY: Never trust amount from frontend. Always compute server-side.
  const planCode = String(body.planCode || 'lifetime_2027');
  const couponCode = typeof body.couponCode === 'string' ? body.couponCode : undefined;
  const pricing = computeAuthoritativeAmount(planCode, couponCode);

  if ('error' in pricing) {
    return json(400, { error: pricing.error });
  }

  try {
    const razorpay = new Razorpay({
      key_id: rzpKeyId,
      key_secret: rzpKeySecret,
    });

    const receipt = `bm_${user.id.slice(0, 8)}_${Date.now()}`.slice(0, 40);
    const order = await razorpay.orders.create({
      amount: pricing.amountPaise,
      currency: 'INR',
      receipt,
      notes: {
        user_id: user.id,
        email: user.email || '',
        plan_code: pricing.dbPlanCode,
        plan_type: pricing.profilePlanType,
        ...(pricing.appliedCoupon ? { coupon_code: pricing.appliedCoupon } : {}),
      },
    });

    const { error: insertErr } = await admin.from('orders').insert({
      user_id: user.id,
      razorpay_order_id: order.id,
      plan_code: pricing.dbPlanCode,
      amount_paise: pricing.amountPaise,
      currency: 'INR',
      status: 'created',
      metadata: {
        plan_type: pricing.profilePlanType,
        coupon_code: pricing.appliedCoupon,
        base_amount_paise: pricing.basePaise,
        discount_paise: pricing.discountPaise,
      },
    });

    if (insertErr) {
      return json(500, { error: 'Could not record payment order.' });
    }

    return json(200, {
      keyId: rzpKeyId,
      razorpayOrderId: order.id,
      amountPaise: pricing.amountPaise,
      baseAmountPaise: pricing.basePaise,
      discountPaise: pricing.discountPaise,
      couponCode: pricing.appliedCoupon,
      currency: 'INR',
    });
  } catch (err) {
    console.error('[netlify/create-order] failed:', err instanceof Error ? err.message : 'unknown');
    return json(502, { error: 'Failed to initialize Razorpay order. Please try again.' });
  }
};

export const config = {
  path: ['/api/create-order', '/api/razorpay/create-order'],
};
