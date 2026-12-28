export type PlanType = 'none' | 'lifetime_2027' | 'subscription';

export type PurchaseStatus = 'unpaid' | 'paid' | 'refunded';

export interface UserProfile {
  id: string;
  email: string;
  full_name: string | null;
  has_purchased: boolean;
  plan_type: PlanType;
  purchase_status: PurchaseStatus;
  amount_paid: number;
  coupon_used: string | null;
  razorpay_payment_id: string | null;
  razorpay_order_id: string | null;
  purchased_at: string | null;
  created_at?: string;
  updated_at?: string;
}
