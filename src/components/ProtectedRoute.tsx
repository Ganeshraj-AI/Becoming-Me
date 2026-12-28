import React, { useState } from 'react';
import { motion } from 'framer-motion';
import { LogOut, RefreshCw } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { AuthPage } from '../pages/AuthPage';
import { PricingStamp } from './PricingStamp';

interface ProtectedRouteProps {
  children: React.ReactNode;
  onGoToPricing?: () => void;
}

export const ProtectedRoute: React.FC<ProtectedRouteProps> = ({
  children,
  onGoToPricing,
}) => {
  const { user, profile, hasAccess, loading, refreshProfile, signOut } = useAuth();
  const [refreshing, setRefreshing] = useState(false);

  const handleRefresh = async () => {
    setRefreshing(true);
    try {
      await refreshProfile();
    } finally {
      setRefreshing(false);
    }
  };

  if (loading) {
    return (
      <div className="lp-shell min-h-screen bg-[#FBF7F0] flex flex-col items-center justify-center gap-3 text-[#1B2238]">
        <span className="font-fraunces text-4xl font-black tracking-tight">
          becoming me<span className="text-[#C84B31]">.</span>
        </span>
        <p className="font-instrument italic text-lg text-[#1B2238]/60">
          Preparing your calm space...
        </p>
      </div>
    );
  }

  if (!user) {
    return <AuthPage onBackToPricing={onGoToPricing} />;
  }

  if (!hasAccess) {
    const displayName =
      profile?.full_name?.trim() ||
      (user.user_metadata?.full_name as string | undefined)?.trim() ||
      (user.user_metadata?.first_name as string | undefined)?.trim() ||
      user.email?.split('@')[0] ||
      'friend';

    return (
      <div className="lp-shell min-h-screen bg-[#FBF7F0] py-12 sm:py-16 px-4 sm:px-6">
        <div className="max-w-3xl mx-auto">
          {/* Warm crushed-paper postcard header */}
          <motion.div
            initial={{ opacity: 0, y: 14 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.4 }}
            className="relative rounded-[26px] bg-[#FFFDF9] border-2 border-[#1B2238] shadow-[5px_6px_0px_#1B2238] p-7 sm:p-9 mb-8 text-center"
          >
            <div className="tape" />
            <p className="font-script text-2xl text-[#C84B31] mb-1">Pass required</p>
            <h1 className="font-fraunces text-[32px] sm:text-[42px] font-bold tracking-[-0.025em] leading-[1.08] text-[#1B2238]">
              Almost there, <span className="font-instrument italic font-normal text-[#C84B31]">{displayName}.</span>
            </h1>
            <p className="font-inter text-sm sm:text-[15px] text-[#1B2238]/72 leading-relaxed max-w-xl mx-auto mt-3">
              Your account is ready, but it doesn&apos;t have an active 2027 planner pass yet. Unlock lifetime access to Home, Habits, Calendar, Library, Vision Board, Journal &amp; Notes.
            </p>

            <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
              <button
                type="button"
                onClick={handleRefresh}
                disabled={refreshing}
                className="inline-flex items-center gap-1.5 rounded-full bg-[#F4ECE0] border border-[#1B2238]/25 hover:bg-[#EAE0CE] px-4 py-2 text-xs font-semibold text-[#1B2238] transition cursor-pointer disabled:opacity-60"
              >
                <RefreshCw className={`w-3.5 h-3.5 ${refreshing ? 'animate-spin' : ''}`} />
                {refreshing ? 'Checking access...' : 'Already paid? Refresh access'}
              </button>
              <button
                type="button"
                onClick={() => void signOut()}
                className="inline-flex items-center gap-1.5 rounded-full bg-[#FFFDF9] border border-[#1B2238]/18 hover:border-[#C84B31]/40 px-4 py-2 text-xs font-medium text-[#1B2238]/70 hover:text-[#C84B31] transition cursor-pointer"
              >
                <LogOut className="w-3.5 h-3.5" />
                Sign out
              </button>
            </div>
          </motion.div>
        </div>

        {/* Embedded ₹499 Pricing + Coupon + Razorpay Buy Now */}
        <PricingStamp
          embedded
          defaultName={displayName === 'friend' ? '' : displayName}
          defaultEmail={user.email ?? ''}
          userId={user.id}
          onPurchase={() => {
            void refreshProfile();
          }}
        />
      </div>
    );
  }

  return <>{children}</>;
};
