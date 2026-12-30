import { supabase } from '../lib/supabase';

export const RAZORPAY_SCRIPT_SRC = 'https://checkout.razorpay.com/v1/checkout.js';

export interface RazorpaySuccessResponse {
  razorpay_payment_id: string;
  razorpay_order_id: string;
  razorpay_signature: string;
}

export interface RazorpayCheckoutOptions {
  key: string;
  amount: number; // paise, always returned by backend
  currency: 'INR';
  name: string;
  description: string;
  order_id: string;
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

export type CheckoutOutcome =
  | { status: 'paid'; paymentId: string; amountPaid?: number; alreadyProcessed?: boolean }
  | { status: 'pending'; message: string; paymentId?: string }
  | { status: 'cancelled'; message: string }
  | { status: 'already_purchased'; message: string }
  | { status: 'auth_required'; message: string }
  | { status: 'failed'; message: string };

export interface ServerOrderResponse {
  keyId: string;
  razorpayOrderId: string;
  amountPaise: number;
  baseAmountPaise: number;
  discountPaise: number;
  couponCode: string | null;
  currency: 'INR';
}

async function getAccessToken(): Promise<string | null> {
  if (!supabase) return null;
  const { data } = await supabase.auth.getSession();
  return data.session?.access_token ?? null;
}

export interface StartSecureCheckoutParams {
  planCode?: 'lifetime_2027' | 'lifetime' | 'pro_monthly' | 'pro_yearly';
  couponCode?: string | null;
  customer: {
    name: string;
    email: string;
    contact?: string;
  };
}

/**
 * Complete end-to-end secure Razorpay Checkout flow:
 * 1. Calls POST /api/razorpay/create-order (server calculates amount & validates coupon).
 * 2. Opens official Razorpay Checkout popup using server-issued order_id & keyId.
 * 3. Calls POST /api/razorpay/verify-payment (constant-time HMAC + Razorpay API check).
 *
 * RAZORPAY_KEY_SECRET never leaves the server.
 */
export async function startSecureRazorpayCheckout({
  planCode = 'lifetime_2027',
  couponCode,
  customer,
}: StartSecureCheckoutParams): Promise<CheckoutOutcome> {
  const accessToken = await getAccessToken();
  if (!accessToken) {
    return {
      status: 'auth_required',
      message: 'Please sign in or create an account first so your purchase links to your planner.',
    };
  }

  const loaded = await loadRazorpayScript();
  const RazorpayCtor = getWindowRazorpay();
  if (!loaded || !RazorpayCtor) {
    return {
      status: 'failed',
      message: 'Could not load Razorpay Checkout. Please check your connection and try again.',
    };
  }

  // Step 1: Create authoritative order on the server
  let orderResp: Response;
  try {
    orderResp = await fetch('/api/razorpay/create-order', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${accessToken}`,
      },
      body: JSON.stringify({
        planCode,
        ...(couponCode ? { couponCode } : {}),
      }),
    });
  } catch {
    return {
      status: 'failed',
      message: 'Unable to reach the payment server. Please check your internet connection.',
    };
  }

  const orderJson = await orderResp.json().catch(() => ({}));

  if (orderResp.status === 409 || orderJson?.code === 'ALREADY_PURCHASED') {
    return {
      status: 'already_purchased',
      message: orderJson?.error || 'Your account already has active lifetime access.',
    };
  }
  if (orderResp.status === 401) {
    return {
      status: 'auth_required',
      message: orderJson?.error || 'Your session expired. Please sign in again.',
    };
  }
  if (!orderResp.ok) {
    return {
      status: 'failed',
      message: orderJson?.error || 'Unable to initialize payment order. Please try again.',
    };
  }

  const orderData = orderJson as ServerOrderResponse;
  const description = orderData.couponCode
    ? `2027 Life Planner — Lifetime Access (Coupon: ${orderData.couponCode})`
    : '2027 Life Planner — Lifetime Access';

  // Step 2: Open Razorpay Checkout Popup
  return new Promise<CheckoutOutcome>((resolve) => {
    let settled = false;
    const finish = (outcome: CheckoutOutcome) => {
      if (settled) return;
      settled = true;
      resolve(outcome);
    };

    const options: RazorpayCheckoutOptions = {
      key: orderData.keyId,
      amount: orderData.amountPaise,
      currency: orderData.currency || 'INR',
      name: 'becoming me.',
      description,
      order_id: orderData.razorpayOrderId,
      prefill: {
        name: customer.name,
        email: customer.email,
        ...(customer.contact ? { contact: customer.contact } : {}),
      },
      notes: {
        product: 'becoming-me-2027-lifetime',
        ...(orderData.couponCode ? { coupon_code: orderData.couponCode } : {}),
      },
      theme: {
        color: '#C84B31',
      },
      handler: async (response) => {
        // Step 3: Server-side HMAC signature verification & DB unlock
        try {
          const verifyResp = await fetch('/api/razorpay/verify-payment', {
            method: 'POST',
            headers: {
              'Content-Type': 'application/json',
              Authorization: `Bearer ${accessToken}`,
            },
            body: JSON.stringify({
              razorpay_order_id: response.razorpay_order_id,
              razorpay_payment_id: response.razorpay_payment_id,
              razorpay_signature: response.razorpay_signature,
            }),
          });

          const verifyData = await verifyResp.json().catch(() => ({}));

          if (verifyResp.status === 202 || verifyData?.status === 'pending') {
            finish({
              status: 'pending',
              paymentId: response.razorpay_payment_id,
              message:
                verifyData?.message ||
                'Payment is still processing with your bank. Do not pay again — click Refresh access in a moment.',
            });
            return;
          }

          if (!verifyResp.ok) {
            finish({
              status: 'failed',
              message:
                verifyData?.error ||
                'Payment verification could not be completed. If money was deducted, click Refresh access shortly.',
            });
            return;
          }

          finish({
            status: 'paid',
            paymentId: response.razorpay_payment_id,
            amountPaid: verifyData?.amountPaid,
            alreadyProcessed: Boolean(verifyData?.alreadyProcessed),
          });
        } catch {
          finish({
            status: 'pending',
            paymentId: response.razorpay_payment_id,
            message:
              'We could not confirm the payment right away due to a network blip. Do not pay again — please click Refresh access in a moment.',
          });
        }
      },
      modal: {
        ondismiss: () => {
          finish({
            status: 'cancelled',
            message: 'Checkout was cancelled before payment completed.',
          });
        },
      },
    };

    try {
      const rzp = new RazorpayCtor(options);
      rzp.on('payment.failed', (evt: unknown) => {
        const desc =
          (evt as { error?: { description?: string } })?.error?.description ||
          'Payment failed. No amount was captured — please try again.';
        finish({ status: 'failed', message: desc });
      });
      rzp.open();
    } catch {
      finish({
        status: 'failed',
        message: 'Unable to open Razorpay Checkout popup. Please try again.',
      });
    }
  });
}
