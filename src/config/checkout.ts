export const ORIGINAL_PRICE_INR = 999;
export const BASE_PRICE_INR = 499;

export interface CouponDefinition {
  code: string;
  type: 'flat' | 'percent';
  value: number;
  label: string;
}

export const COUPONS: Record<string, CouponDefinition> = {
  EARLY100: {
    code: 'EARLY100',
    type: 'flat',
    value: 100,
    label: '₹100 flat off',
  },
  LA20: {
    code: 'LA20',
    type: 'percent',
    value: 20,
    label: '20% off',
  },
  FOUNDER: {
    code: 'FOUNDER',
    type: 'flat',
    value: 200,
    label: '₹200 flat off',
  },
};

const inrFormatter = new Intl.NumberFormat('en-IN', {
  style: 'currency',
  currency: 'INR',
  maximumFractionDigits: 0,
});

export function formatINR(amount: number): string {
  return inrFormatter.format(Math.max(0, Math.round(amount)));
}

export function calculateDiscount(
  baseAmount: number,
  coupon: CouponDefinition | null
): { discount: number; finalAmount: number } {
  if (!coupon) {
    return { discount: 0, finalAmount: baseAmount };
  }
  const rawDiscount =
    coupon.type === 'flat'
      ? coupon.value
      : Math.round((baseAmount * coupon.value) / 100);
  const discount = Math.min(baseAmount, Math.max(0, rawDiscount));
  return {
    discount,
    finalAmount: Math.max(0, baseAmount - discount),
  };
}
