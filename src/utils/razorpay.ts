export const RAZORPAY_SCRIPT_SRC = 'https://checkout.razorpay.com/v1/checkout.js';
export const RAZORPAY_PLACEHOLDER_KEY = 'rzp_test_REPLACE_ME';

export interface RazorpaySuccessResponse {
  razorpay_payment_id: string;
  razorpay_order_id?: string;
  razorpay_signature?: string;
}

export interface RazorpayCheckoutOptions {
  key: string;
  amount: number; // in paise
  currency: 'INR';
  name: string;
  description: string;
  order_id?: string;
  prefill: {
    name: string;
    email: string;
    contact?: string;
  };
  notes?: Record<string, string>;
  theme: {
    color: string;
  };
  handler: (response: RazorpaySuccessResponse) => void;
  modal?: {
    ondismiss?: () => void;
  };
}

interface RazorpayInstance {
  open: () => void;
  on: (event: string, callback: (resp: unknown) => void) => void;
}

type RazorpayConstructor = new (options: RazorpayCheckoutOptions) => RazorpayInstance;

function getWindowRazorpay(): RazorpayConstructor | undefined {
  if (typeof window === 'undefined') return undefined;
  return (window as unknown as { Razorpay?: RazorpayConstructor }).Razorpay;
}

export function getRazorpayKeyId(): string {
  const envKey = import.meta.env.VITE_RAZORPAY_KEY_ID?.trim();
  return envKey || RAZORPAY_PLACEHOLDER_KEY;
}

export function isRazorpayDemoMode(): boolean {
  const key = getRazorpayKeyId();
  return !key || key === RAZORPAY_PLACEHOLDER_KEY || key === 'rzp_test_your_key_id_here';
}

let scriptPromise: Promise<boolean> | null = null;

export function loadRazorpayScript(): Promise<boolean> {
  if (typeof window === 'undefined') return Promise.resolve(false);
  if (getWindowRazorpay()) return Promise.resolve(true);

  if (scriptPromise) return scriptPromise;

  scriptPromise = new Promise<boolean>((resolve) => {
    const existing = document.querySelector<HTMLScriptElement>(
      `script[src="${RAZORPAY_SCRIPT_SRC}"]`
    );
    if (existing) {
      existing.addEventListener('load', () => resolve(true), { once: true });
      existing.addEventListener('error', () => resolve(false), { once: true });
      return;
    }

    const script = document.createElement('script');
    script.src = RAZORPAY_SCRIPT_SRC;
    script.async = true;
    script.onload = () => resolve(true);
    script.onerror = () => {
      scriptPromise = null;
      resolve(false);
    };
    document.body.appendChild(script);
  });

  return scriptPromise;
}

export interface VerifyPaymentPayload {
  user_id?: string | null;
  email: string;
  razorpay_payment_id: string;
  razorpay_order_id?: string;
  razorpay_signature?: string;
  amount_paid: number;
  coupon_used?: string | null;
}

/**
 * Post-payment verification hook.
 * NEVER flip `profiles.has_purchased` directly from the browser using the anon key.
 * Your backend / Supabase Edge Function should verify the HMAC-SHA256 signature using
 * RAZORPAY_KEY_SECRET and update `public.profiles` with the `service_role` key:
 *   has_purchased = true, purchase_status = 'paid', plan_type = 'lifetime_2027', purchased_at = now()
 */
export async function verifyPaymentWithBackend(
  payload: VerifyPaymentPayload
): Promise<{ ok: boolean; error?: string }> {
  // TODO: Point this to your deployed backend route or Supabase Edge Function URL.
  const endpoint = '/api/verify-payment';
  try {
    const res = await fetch(endpoint, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });
    if (!res.ok) {
      const body = await res.json().catch(() => null);
      return {
        ok: false,
        error: body?.error || 'Payment verification failed. Please contact support.',
      };
    }
    return { ok: true };
  } catch {
    return {
      ok: false,
      error: 'Could not reach the verification server. Please try refreshing access shortly.',
    };
  }
}

export interface StartCheckoutParams {
  userId?: string | null;
  finalAmount: number;
  couponCode?: string | null;
  customer: {
    name: string;
    email: string;
    contact?: string;
  };
  onSuccess: (response: RazorpaySuccessResponse) => void;
  onError: (message: string) => void;
  onDismiss?: () => void;
}

export async function openRazorpayCheckout({
  userId,
  finalAmount,
  couponCode,
  customer,
  onSuccess,
  onError,
  onDismiss,
}: StartCheckoutParams): Promise<void> {
  const loaded = await loadRazorpayScript();
  const RazorpayCtor = getWindowRazorpay();
  if (!loaded || !RazorpayCtor) {
    onError('Could not load Razorpay checkout. Please check your connection and try again.');
    return;
  }

  // TODO: Once your backend is live, create a Razorpay order first:
  // const orderRes = await fetch('/api/create-order', {
  //   method: 'POST',
  //   headers: { 'Content-Type': 'application/json' },
  //   body: JSON.stringify({ amount: finalAmount * 100, currency: 'INR', couponCode }),
  // });
  // const { order_id } = await orderRes.json();

  const description = couponCode
    ? `2027 Life Planner — Lifetime Access (Coupon: ${couponCode})`
    : '2027 Life Planner — Lifetime Access';

  const options: RazorpayCheckoutOptions = {
    key: getRazorpayKeyId(),
    amount: Math.round(finalAmount * 100), // paise (e.g., 49900 for ₹499)
    currency: 'INR',
    name: 'becoming me.',
    description,
    // order_id, // TODO: Uncomment when /api/create-order is wired
    prefill: {
      name: customer.name,
      email: customer.email,
      ...(customer.contact ? { contact: customer.contact } : {}),
    },
    notes: {
      product: 'becoming-me-2027-lifetime',
      ...(userId ? { user_id: userId } : {}),
      ...(couponCode ? { coupon_code: couponCode } : {}),
    },
    theme: {
      color: '#C84B31',
    },
    handler: async (response) => {
      // TODO: Once /api/verify-payment is live on your server/Supabase Edge Function,
      // it verifies the HMAC signature and updates `profiles.has_purchased = true` via service_role.
      const verify = await verifyPaymentWithBackend({
        user_id: userId ?? null,
        email: customer.email,
        razorpay_payment_id: response.razorpay_payment_id,
        razorpay_order_id: response.razorpay_order_id,
        razorpay_signature: response.razorpay_signature,
        amount_paid: finalAmount,
        coupon_used: couponCode ?? null,
      });

      if (!verify.ok) {
        onError(verify.error || 'Payment verification failed. Please contact support.');
        return;
      }

      onSuccess(response);
    },
    modal: {
      ondismiss: onDismiss,
    },
  };

  try {
    const instance = new RazorpayCtor(options);
    instance.on('payment.failed', () => {
      onError('Payment did not go through. Please try again or use another method.');
    });
    instance.open();
  } catch {
    onError('Unable to open Razorpay checkout popup. Please try again.');
  }
}
