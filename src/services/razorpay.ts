import { supabase } from './supabase';

export interface RazorpayCheckoutResult {
  success: boolean;
  message: string;
}

declare global {
  interface Window {
    Razorpay?: new (options: Record<string, unknown>) => { open: () => void };
  }
}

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
  planCode: 'pro_monthly' | 'pro_yearly' | 'lifetime',
  userEmail: string,
  userName: string
): Promise<RazorpayCheckoutResult> {
  const loaded = await loadRazorpayScript();
  if (!loaded || !window.Razorpay) {
    return { success: false, message: 'Could not load Razorpay checkout SDK.' };
  }

  const tokenRes = supabase ? await supabase.auth.getSession() : null;
  const accessToken = tokenRes?.data?.session?.access_token;

  const orderResp = await fetch('/api/razorpay/create-order', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      ...(accessToken ? { Authorization: `Bearer ${accessToken}` } : {}),
    },
    body: JSON.stringify({ planCode }),
  });

  if (!orderResp.ok) {
    const err = await orderResp.json().catch(() => ({}));
    return { success: false, message: err.error || 'Unable to create payment order.' };
  }

  const orderData = await orderResp.json();

  return new Promise((resolve) => {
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
        const verifyResp = await fetch('/api/razorpay/verify-payment', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            ...(accessToken ? { Authorization: `Bearer ${accessToken}` } : {}),
          },
          body: JSON.stringify({ ...response, planCode }),
        });
        if (!verifyResp.ok) {
          resolve({ success: false, message: 'Payment verification failed. Contact support.' });
          return;
        }
        resolve({ success: true, message: 'Welcome to Becoming Me Pro!' });
      },
      modal: {
        ondismiss: () => resolve({ success: false, message: 'Checkout cancelled.' }),
      },
    });
    rzp.open();
  });
}
