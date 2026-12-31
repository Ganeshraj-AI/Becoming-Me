import { supabase } from './supabase';

export interface RazorpayCheckoutResult {
  success: boolean;
  message: string;
}

declare global {
  interface Window {
    Razorpay?: new (options: Record<string, unknown>) => {
      open: () => void;
      on?: (event: string, cb: (resp: { error?: { description?: string } }) => void) => void;
    };
  }
}

let checkoutInFlight = false;

function loadRazorpayScript(): Promise<boolean> {
  return new Promise((resolve) => {
    if (window.Razorpay) return resolve(true);
    const script = document.createElement('script');
    script.src = 'https://checkout.razorpay.com/v1/checkout.js';
    script.async = true;
    script.onload = () => resolve(true);
    script.onerror = () => resolve(false);
    document.body.appendChild(script);
  });
}

export async function startRazorpayCheckout(
  planCode: 'pro_monthly' | 'pro_yearly' | 'lifetime' | 'lifetime_2027',
  userEmail: string,
  userName: string,
  onVerified?: () => Promise<unknown> | void
): Promise<RazorpayCheckoutResult> {
  if (checkoutInFlight) {
    return { success: false, message: 'Checkout is already open.' };
  }
  checkoutInFlight = true;

  try {
    const tokenRes = supabase ? await supabase.auth.getSession() : null;
    const accessToken = tokenRes?.data?.session?.access_token;
    if (!accessToken) {
      return { success: false, message: 'Your session expired. Please sign in again.' };
    }

    const loaded = await loadRazorpayScript();
    if (!loaded || !window.Razorpay) {
      return { success: false, message: 'Could not load Razorpay checkout SDK.' };
    }

    const orderResp = await fetch('/api/razorpay/create-order', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${accessToken}`,
      },
      body: JSON.stringify({ planCode }),
    });

    if (!orderResp.ok) {
      const err = await orderResp.json().catch(() => ({}));
      return { success: false, message: err.error || 'Unable to create payment order.' };
    }

    const orderData = await orderResp.json();

    return await new Promise<RazorpayCheckoutResult>((resolve) => {
      let settled = false;
      const done = (result: RazorpayCheckoutResult) => {
        if (settled) return;
        settled = true;
        resolve(result);
      };

      const rzp = new window.Razorpay!({
        key: orderData.keyId,
        amount: orderData.amountPaise,
        currency: orderData.currency || 'INR',
        name: 'becoming me.',
        description: `Becoming Me ${planCode.replace('_', ' ')}`,
        order_id: orderData.razorpayOrderId,
        prefill: { name: userName, email: userEmail },
        theme: { color: '#C94F32' },
        handler: async (response: {
          razorpay_order_id: string;
          razorpay_payment_id: string;
          razorpay_signature: string;
        }) => {
          try {
            const verifyResp = await fetch('/api/razorpay/verify-payment', {
              method: 'POST',
              headers: {
                'Content-Type': 'application/json',
                Authorization: `Bearer ${accessToken}`,
              },
              body: JSON.stringify({ ...response, planCode }),
            });
            const verifyData = await verifyResp.json().catch(() => ({}));
            if (!verifyResp.ok || !verifyData.verified) {
              done({
                success: false,
                message: verifyData.error || verifyData.message || 'Payment verification failed. Contact support.',
              });
              return;
            }
            if (onVerified) await onVerified();
            done({ success: true, message: 'Welcome to Becoming Me!' });
          } catch {
            done({ success: false, message: 'Network error while verifying payment. Please refresh access.' });
          }
        },
        modal: {
          ondismiss: () => done({ success: false, message: 'Checkout cancelled.' }),
        },
      });

      rzp.on?.('payment.failed', (resp) => {
        done({
          success: false,
          message: resp?.error?.description || 'Payment failed. Please try again.',
        });
      });

      rzp.open();
    });
  } finally {
    checkoutInFlight = false;
  }
}
