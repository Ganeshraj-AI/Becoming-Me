import React, { useMemo, useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { ArrowRight, Check, Lock, ShieldCheck, Tag, X } from 'lucide-react';
import {
  BASE_PRICE_INR,
  COUPONS,
  ORIGINAL_PRICE_INR,
  calculateDiscount,
  formatINR,
  type CouponDefinition,
} from '../config/checkout';
import {
  isRazorpayDemoMode,
  openRazorpayCheckout,
} from '../utils/razorpay';

interface PricingStampProps {
  onPurchase: () => void;
  embedded?: boolean;
  defaultName?: string;
  defaultEmail?: string;
  userId?: string | null;
}

const INCLUDED = [
  'Home Dashboard with Daily Focus, Timeline & Progress',
  'Color-coded Calendar & Time Blocking in 5 calm tones',
  'Wooden Bookshelf Library with reading progress & goals',
  'Infinite dotted Vision Board canvas with PNG export',
  'Ruled-paper Journal with full-month Mood Calendar',
  'Pastel Keep-style Notes for recipes, ideas & to-dos',
  'Private Wellness suite & Weekly Review keepsakes',
  'Every 2027 update included forever — zero renewals',
];

type CheckoutStep = 'form' | 'demo-success' | 'live-success';

export const PricingStamp: React.FC<PricingStampProps> = ({
  onPurchase,
  embedded = false,
  defaultName = '',
  defaultEmail = '',
  userId = null,
}) => {
  // Coupon state
  const [couponInput, setCouponInput] = useState('');
  const [appliedCoupon, setAppliedCoupon] = useState<CouponDefinition | null>(null);
  const [couponError, setCouponError] = useState<string | null>(null);

  // Checkout modal state
  const [modalOpen, setModalOpen] = useState(false);
  const [step, setStep] = useState<CheckoutStep>('form');
  const [fullName, setFullName] = useState(defaultName);
  const [email, setEmail] = useState(defaultEmail);
  const [phone, setPhone] = useState('');
  const [formError, setFormError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [paymentId, setPaymentId] = useState<string | null>(null);

  const { discount, finalAmount } = useMemo(
    () => calculateDiscount(BASE_PRICE_INR, appliedCoupon),
    [appliedCoupon]
  );

  const handleApplyCoupon = (e: React.FormEvent) => {
    e.preventDefault();
    const normalized = couponInput.trim().toUpperCase();
    if (!normalized) {
      setCouponError('Please enter a coupon code.');
      return;
    }
    const found = COUPONS[normalized];
    if (!found) {
      setCouponError('Invalid or expired coupon code.');
      return;
    }
    setAppliedCoupon(found);
    setCouponError(null);
    setCouponInput('');
  };

  const handleRemoveCoupon = () => {
    setAppliedCoupon(null);
    setCouponError(null);
  };

  const openCheckoutModal = () => {
    setFormError(null);
    setStep('form');
    setSubmitting(false);
    setPaymentId(null);
    setModalOpen(true);
  };

  const handleCheckoutSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmedName = fullName.trim();
    const trimmedEmail = email.trim();
    const trimmedPhone = phone.trim();

    if (trimmedName.length < 2) {
      setFormError('Please enter your full name.');
      return;
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmedEmail)) {
      setFormError('Please enter a valid email address.');
      return;
    }
    setFormError(null);
    setSubmitting(true);

    // Demo / placeholder fallback when live Razorpay key is not configured
    if (isRazorpayDemoMode()) {
      window.setTimeout(() => {
        setSubmitting(false);
        setStep('demo-success');
      }, 320);
      return;
    }

    await openRazorpayCheckout({
      userId,
      finalAmount,
      couponCode: appliedCoupon?.code ?? null,
      customer: {
        name: trimmedName,
        email: trimmedEmail,
        contact: trimmedPhone || undefined,
      },
      onSuccess: (response) => {
        setSubmitting(false);
        setPaymentId(response.razorpay_payment_id);
        setStep('live-success');
      },
      onError: (message) => {
        setSubmitting(false);
        setFormError(message);
      },
      onDismiss: () => {
        setSubmitting(false);
      },
    });
  };

  return (
    <section
      id={embedded ? undefined : 'pricing'}
      className={
        embedded
          ? 'relative py-2 px-0'
          : 'relative py-24 sm:py-32 px-5 sm:px-8 bg-[#F4ECE0] torn-edge-top torn-edge-bottom'
      }
    >
      <div className="max-w-3xl mx-auto">
        <motion.div
          initial={{ opacity: 0, y: 24, rotate: -0.6 }}
          whileInView={{ opacity: 1, y: 0, rotate: 0 }}
          viewport={{ once: true, amount: 0.2 }}
          transition={{ duration: 0.55, ease: [0.22, 1, 0.36, 1] }}
          className="relative stamp-perforated rounded-[24px] p-7 sm:p-12"
        >
          {/* Terracotta Wax Seal Badge */}
          <div className="absolute -top-6 right-5 sm:right-10 rotate-[8deg] rounded-full bg-[#C84B31] text-[#FFFDF9] border-2 border-[#1B2238] px-4 py-1.5 shadow-[2px_3px_0px_#1B2238]">
            <span className="text-[10.5px] font-bold uppercase tracking-[0.16em] whitespace-nowrap">
              50% OFF • EARLY BIRD
            </span>
          </div>

          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-5 pb-7 border-b border-dashed border-[#1B2238]/20">
            <div>
              <p className="font-script text-2xl text-[#C84B31] mb-1">One simple ticket</p>
              <h2 className="font-fraunces text-[32px] sm:text-[42px] font-bold tracking-[-0.025em] leading-[1.06] text-[#1B2238]">
                Own your calm <span className="font-instrument italic font-normal text-[#C84B31]">for 2027.</span>
              </h2>
            </div>

            <div className="sm:text-right shrink-0">
              <div className="flex items-baseline sm:justify-end gap-2.5">
                <span className="font-inter text-base text-[#1B2238]/45 line-through tabular-nums">
                  {formatINR(ORIGINAL_PRICE_INR)}
                </span>
                <AnimatePresence mode="wait">
                  <motion.span
                    key={finalAmount}
                    initial={{ opacity: 0, y: -8, scale: 0.94 }}
                    animate={{ opacity: 1, y: 0, scale: 1 }}
                    exit={{ opacity: 0, y: 8, scale: 0.94 }}
                    transition={{ type: 'spring', stiffness: 320, damping: 22 }}
                    className="font-fraunces text-5xl font-black text-[#1B2238] leading-none tabular-nums"
                  >
                    {formatINR(finalAmount)}
                  </motion.span>
                </AnimatePresence>
              </div>
              <p className="text-[11.5px] font-medium text-[#1B2238]/60 mt-1.5">
                One-time payment · Lifetime 2027 access
              </p>
            </div>
          </div>

          <ul className="grid grid-cols-1 sm:grid-cols-2 gap-x-6 gap-y-3.5 my-8">
            {INCLUDED.map((item) => (
              <li key={item} className="flex items-start gap-2.5 text-[13.5px] text-[#1B2238]/82 leading-snug">
                <span className="mt-0.5 inline-flex shrink-0 items-center justify-center w-4 h-4 rounded-full bg-[#4A5D4E] text-[#FFFDF9]">
                  <Check className="w-2.5 h-2.5" strokeWidth={3} />
                </span>
                <span>{item}</span>
              </li>
            ))}
          </ul>

          {/* Tactile Coupon Code Row */}
          <div className="max-w-md mx-auto mb-6">
            {!appliedCoupon ? (
              <form onSubmit={handleApplyCoupon} className="flex items-center gap-2">
                <div className="relative flex-1">
                  <Tag className="w-3.5 h-3.5 text-[#1B2238]/40 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    type="text"
                    value={couponInput}
                    onChange={(e) => {
                      setCouponInput(e.target.value.toUpperCase());
                      if (couponError) setCouponError(null);
                    }}
                    placeholder="Have a coupon code?"
                    aria-label="Coupon code"
                    className="w-full h-11 pl-9 pr-3.5 rounded-full bg-[#FBF7F0] border border-[#1B2238]/22 text-xs font-medium tracking-wide text-[#1B2238] placeholder:text-[#1B2238]/45 focus:outline-none focus:border-[#C84B31] focus:ring-2 focus:ring-[#C84B31]/15 transition"
                  />
                </div>
                <button
                  type="submit"
                  className="h-11 px-5 rounded-full bg-[#FFFDF9] border border-[#1B2238]/30 hover:bg-[#F3ECE0] hover:border-[#1B2238]/60 text-xs font-semibold text-[#1B2238] transition active:scale-[0.98] cursor-pointer shrink-0"
                >
                  Apply
                </button>
              </form>
            ) : (
              <motion.div
                initial={{ opacity: 0, scale: 0.96 }}
                animate={{ opacity: 1, scale: 1 }}
                transition={{ duration: 0.22 }}
                className="flex items-center justify-between gap-2 rounded-full bg-[#4A5D4E]/12 border border-[#4A5D4E]/35 px-4 py-2.5 text-xs font-medium text-[#37473B]"
              >
                <span className="inline-flex items-center gap-1.5">
                  <Check className="w-3.5 h-3.5 text-[#4A5D4E]" strokeWidth={2.5} />
                  <span>
                    Coupon <strong>{appliedCoupon.code}</strong> applied — You save {formatINR(discount)}
                  </span>
                </span>
                <button
                  type="button"
                  onClick={handleRemoveCoupon}
                  aria-label="Remove coupon"
                  className="inline-flex items-center justify-center w-5 h-5 rounded-full hover:bg-[#4A5D4E]/15 text-[#37473B] transition cursor-pointer shrink-0"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              </motion.div>
            )}

            <AnimatePresence>
              {couponError && (
                <motion.p
                  initial={{ opacity: 0, y: -4 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -4 }}
                  className="text-[11.5px] font-medium text-[#C84B31] text-center mt-2"
                >
                  {couponError}
                </motion.p>
              )}
            </AnimatePresence>
          </div>

          <div className="flex flex-col items-center gap-3.5 pt-1">
            <button
              type="button"
              onClick={openCheckoutModal}
              className="hard-shadow w-full sm:w-auto min-w-[280px] inline-flex items-center justify-center gap-2.5 rounded-full bg-[#F6C84C] hover:bg-[#f2be32] border-2 border-[#1B2238] text-[#1B2238] font-fraunces font-bold text-lg px-9 py-4 cursor-pointer tabular-nums"
            >
              Pay {formatINR(finalAmount)} &amp; Get Access
              <ArrowRight className="w-5 h-5" />
            </button>
            <p className="inline-flex items-center gap-1.5 text-xs font-medium text-[#1B2238]/62">
              <ShieldCheck className="w-3.5 h-3.5 text-[#4A5D4E]" />
              7-day calm guarantee — full refund if it doesn&apos;t feel right.
            </p>
          </div>
        </motion.div>
      </div>

      {/* Crushed-Paper Checkout & Demo Confirmation Modal */}
      <AnimatePresence>
        {modalOpen && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#1B2238]/45 backdrop-blur-sm"
            onClick={() => !submitting && setModalOpen(false)}
          >
            <motion.div
              initial={{ opacity: 0, scale: 0.94, y: 12 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.94, y: 10 }}
              transition={{ type: 'spring', stiffness: 320, damping: 24 }}
              onClick={(e) => e.stopPropagation()}
              className="relative w-full max-w-md rounded-[26px] bg-[#FFFDF9] border-2 border-[#1B2238] shadow-[6px_8px_0px_#1B2238] p-6 sm:p-7 text-[#1B2238]"
            >
              <button
                type="button"
                aria-label="Close checkout modal"
                onClick={() => setModalOpen(false)}
                className="absolute top-4 right-4 w-8 h-8 rounded-full border border-[#1B2238]/15 bg-[#FBF7F0] hover:bg-[#EFE7DA] inline-flex items-center justify-center text-[#1B2238]/70 cursor-pointer transition"
              >
                <X className="w-4 h-4" />
              </button>

              {step === 'form' && (
                <div>
                  <p className="font-script text-xl text-[#C84B31] leading-none mb-1">
                    Almost yours
                  </p>
                  <h3 className="font-fraunces text-2xl font-bold text-[#1B2238]">
                    Complete your 2027 access
                  </h3>

                  {/* Compact order summary */}
                  <div className="mt-4 rounded-2xl bg-[#FBF7F0] border border-[#1B2238]/12 p-4 space-y-1.5 text-xs">
                    <div className="flex justify-between text-[#1B2238]/75">
                      <span>Base price (Launch offer)</span>
                      <span className="tabular-nums font-medium">{formatINR(BASE_PRICE_INR)}</span>
                    </div>
                    {appliedCoupon && (
                      <div className="flex justify-between text-[#4A5D4E] font-medium">
                        <span>Coupon ({appliedCoupon.code})</span>
                        <span className="tabular-nums">−{formatINR(discount)}</span>
                      </div>
                    )}
                    <div className="pt-2 border-t border-dashed border-[#1B2238]/15 flex justify-between text-sm font-bold text-[#1B2238]">
                      <span>Total due</span>
                      <span className="tabular-nums">{formatINR(finalAmount)}</span>
                    </div>
                  </div>

                  <form onSubmit={handleCheckoutSubmit} className="mt-5 space-y-3.5">
                    <div>
                      <label className="block text-[11px] font-semibold uppercase tracking-wider text-[#1B2238]/65 mb-1">
                        Full Name *
                      </label>
                      <input
                        type="text"
                        required
                        value={fullName}
                        onChange={(e) => setFullName(e.target.value)}
                        placeholder="e.g., Ananya Sharma"
                        className="w-full h-11 px-3.5 rounded-xl bg-[#FBF7F0] border border-[#1B2238]/20 text-sm text-[#1B2238] placeholder:text-[#1B2238]/40 focus:outline-none focus:border-[#C84B31] focus:ring-2 focus:ring-[#C84B31]/15"
                      />
                    </div>

                    <div>
                      <label className="block text-[11px] font-semibold uppercase tracking-wider text-[#1B2238]/65 mb-1">
                        Email Address *
                      </label>
                      <input
                        type="email"
                        required
                        value={email}
                        onChange={(e) => setEmail(e.target.value)}
                        placeholder="you@example.com"
                        className="w-full h-11 px-3.5 rounded-xl bg-[#FBF7F0] border border-[#1B2238]/20 text-sm text-[#1B2238] placeholder:text-[#1B2238]/40 focus:outline-none focus:border-[#C84B31] focus:ring-2 focus:ring-[#C84B31]/15"
                      />
                    </div>

                    <div>
                      <label className="block text-[11px] font-semibold uppercase tracking-wider text-[#1B2238]/65 mb-1">
                        Phone <span className="normal-case font-normal opacity-70">(optional)</span>
                      </label>
                      <input
                        type="tel"
                        value={phone}
                        onChange={(e) => setPhone(e.target.value)}
                        placeholder="+91 98765 43210"
                        className="w-full h-11 px-3.5 rounded-xl bg-[#FBF7F0] border border-[#1B2238]/20 text-sm text-[#1B2238] placeholder:text-[#1B2238]/40 focus:outline-none focus:border-[#C84B31] focus:ring-2 focus:ring-[#C84B31]/15"
                      />
                    </div>

                    {formError && (
                      <p className="text-xs font-medium text-[#C84B31]">{formError}</p>
                    )}

                    <button
                      type="submit"
                      disabled={submitting}
                      className="hard-shadow w-full mt-2 inline-flex items-center justify-center gap-2 rounded-full bg-[#F6C84C] hover:bg-[#f2be32] border-2 border-[#1B2238] text-[#1B2238] font-fraunces font-bold text-base py-3.5 cursor-pointer disabled:opacity-60 tabular-nums"
                    >
                      <Lock className="w-4 h-4" />
                      {submitting
                        ? 'Preparing checkout...'
                        : `Pay ${formatINR(finalAmount)} with Razorpay`}
                    </button>

                    <p className="text-[11px] text-center text-[#1B2238]/55">
                      Secured by Razorpay · UPI, Cards, Netbanking &amp; Wallets
                    </p>
                  </form>
                </div>
              )}

              {step === 'demo-success' && (
                <div className="space-y-4">
                  <div className="inline-flex items-center gap-1.5 rounded-full bg-[#C84B31]/10 border border-[#C84B31]/25 px-3 py-1 text-[11px] font-semibold text-[#C84B31]">
                    Demo / Placeholder Mode
                  </div>
                  <h3 className="font-fraunces text-2xl font-bold text-[#1B2238] leading-tight">
                    Order summary confirmed
                  </h3>
                  <p className="text-xs leading-relaxed text-[#1B2238]/70">
                    Your Razorpay key is currently set to the placeholder value. Add your live{' '}
                    <code className="px-1 py-0.5 rounded bg-[#F3ECE0] text-[#1B2238]">
                      VITE_RAZORPAY_KEY_ID
                    </code>{' '}
                    in <code className="px-1 py-0.5 rounded bg-[#F3ECE0] text-[#1B2238]">.env</code>{' '}
                    to activate the real Razorpay popup.
                  </p>

                  <div className="rounded-2xl bg-[#FBF7F0] border border-dashed border-[#1B2238]/22 p-4 space-y-2 text-xs">
                    <div className="flex justify-between">
                      <span className="text-[#1B2238]/60">Customer</span>
                      <span className="font-semibold text-[#1B2238]">{fullName.trim()}</span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-[#1B2238]/60">Email</span>
                      <span className="font-medium text-[#1B2238] truncate max-w-[200px]">
                        {email.trim()}
                      </span>
                    </div>
                    {phone.trim() && (
                      <div className="flex justify-between">
                        <span className="text-[#1B2238]/60">Phone</span>
                        <span className="font-medium text-[#1B2238]">{phone.trim()}</span>
                      </div>
                    )}
                    <div className="pt-2 border-t border-dashed border-[#1B2238]/15 flex justify-between">
                      <span className="text-[#1B2238]/60">Base price</span>
                      <span className="tabular-nums font-medium">{formatINR(BASE_PRICE_INR)}</span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-[#1B2238]/60">
                        Discount{appliedCoupon ? ` (${appliedCoupon.code})` : ''}
                      </span>
                      <span className="tabular-nums font-medium text-[#4A5D4E]">
                        {discount > 0 ? `−${formatINR(discount)}` : formatINR(0)}
                      </span>
                    </div>
                    <div className="pt-2 border-t border-[#1B2238]/15 flex justify-between text-sm font-bold">
                      <span>Final amount</span>
                      <span className="tabular-nums">{formatINR(finalAmount)}</span>
                    </div>
                  </div>

                  <div className="flex items-center gap-2.5 pt-1">
                    <button
                      type="button"
                      onClick={() => setModalOpen(false)}
                      className="flex-1 py-3 rounded-full border border-[#1B2238]/25 bg-[#FFFDF9] hover:bg-[#F3ECE0] text-xs font-semibold text-[#1B2238] cursor-pointer"
                    >
                      Close
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setModalOpen(false);
                        onPurchase();
                      }}
                      className="hard-shadow flex-1 py-3 rounded-full bg-[#F6C84C] border-2 border-[#1B2238] text-xs font-bold text-[#1B2238] cursor-pointer"
                    >
                      Continue to Sign In →
                    </button>
                  </div>
                </div>
              )}

              {step === 'live-success' && (
                <div className="text-center space-y-4 py-2">
                  <span className="inline-flex items-center justify-center w-12 h-12 rounded-full bg-[#4A5D4E] text-[#FFFDF9] mx-auto">
                    <Check className="w-6 h-6" strokeWidth={2.5} />
                  </span>
                  <h3 className="font-fraunces text-2xl font-bold text-[#1B2238]">
                    Welcome to becoming me.
                  </h3>
                  <p className="text-xs text-[#1B2238]/70 leading-relaxed">
                    Payment of <strong>{formatINR(finalAmount)}</strong> received.
                    {paymentId && (
                      <>
                        {' '}Reference ID: <code className="bg-[#F3ECE0] px-1.5 py-0.5 rounded">{paymentId}</code>
                      </>
                    )}
                  </p>
                  <button
                    type="button"
                    onClick={() => {
                      setModalOpen(false);
                      onPurchase();
                    }}
                    className="hard-shadow w-full py-3.5 rounded-full bg-[#F6C84C] border-2 border-[#1B2238] text-sm font-bold text-[#1B2238] cursor-pointer"
                  >
                    Open Your Planner →
                  </button>
                </div>
              )}
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </section>
  );
};
