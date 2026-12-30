import React, { useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { BASE_PRICE_INR, formatINR } from '../config/checkout';
import { Menu, X } from 'lucide-react';
import { useAuth } from '../context/AuthContext';

interface NavbarProps {
  onClaimAccess: () => void;
  onSignIn?: () => void;
  onOpenPlanner?: () => void;
}

const NAV_LINKS = [
  { label: 'Features', id: 'philosophy' },
  { label: 'Preview', id: 'preview' },
  { label: 'Pricing', id: 'pricing' },
  { label: 'FAQ', id: 'faq' },
];

export const Navbar: React.FC<NavbarProps> = ({ onClaimAccess, onSignIn, onOpenPlanner }) => {
  const [mobileOpen, setMobileOpen] = useState(false);
  const { user, hasAccess } = useAuth();

  const scrollTo = (id: string) => {
    setMobileOpen(false);
    document.getElementById(id)?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  return (
    <header className="sticky top-4 z-50 px-4 sm:px-6 pointer-events-none">
      <motion.nav
        initial={{ opacity: 0, y: -14 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.45, ease: [0.22, 1, 0.36, 1] }}
        className="pointer-events-auto mx-auto max-w-4xl rounded-full bg-[#1B2238]/95 text-[#FFFDF9] backdrop-blur-md border border-white/10 shadow-[0_14px_34px_rgba(27,34,56,0.22)] px-4 sm:px-5 h-14 flex items-center justify-between gap-3"
      >
        <button
          type="button"
          onClick={() => window.scrollTo({ top: 0, behavior: 'smooth' })}
          className="font-fraunces text-xl sm:text-[22px] font-bold tracking-tight whitespace-nowrap text-[#FFFDF9] leading-none"
        >
          becoming me<span className="text-[#C84B31]">.</span>
        </button>

        <div className="hidden md:flex items-center gap-6 text-[13px] font-medium text-[#FFFDF9]/80">
          {NAV_LINKS.map((link) => (
            <button
              key={link.id}
              type="button"
              onClick={() => scrollTo(link.id)}
              className="hover:text-[#F6C84C] transition-colors cursor-pointer"
            >
              {link.label}
            </button>
          ))}
        </div>

        <div className="flex items-center gap-2">
          <span className="hidden sm:inline-flex items-center justify-center rounded-full border border-white/20 bg-white/8 px-2.5 py-1 text-[11px] font-semibold tracking-wider text-[#FFFDF9]/85">
            EN
          </span>
          {/* Mobile slim single-row pill CTA */}
          <button
            type="button"
            onClick={user && hasAccess ? (onOpenPlanner || onSignIn || onClaimAccess) : onClaimAccess}
            className="sm:hidden inline-flex items-center justify-center rounded-full bg-[#F6C84C] text-[#1B2238] text-xs font-bold px-3.5 py-1.5 min-h-[34px] active:scale-[0.95] transition-transform whitespace-nowrap cursor-pointer"
          >
            {user && hasAccess ? 'Open →' : formatINR(BASE_PRICE_INR)}
          </button>
          {user && hasAccess ? (
            <button
              type="button"
              onClick={onOpenPlanner || onSignIn || onClaimAccess}
              className="hidden sm:inline-flex items-center justify-center rounded-full bg-[#F6C84C] hover:bg-[#f2be32] text-[#1B2238] text-xs font-semibold px-4 py-2 transition-transform active:scale-[0.97] whitespace-nowrap cursor-pointer"
            >
              Open Planner →
            </button>
          ) : user && !hasAccess ? (
            <button
              type="button"
              onClick={onClaimAccess}
              className="hidden sm:inline-flex items-center justify-center rounded-full bg-[#F6C84C] hover:bg-[#f2be32] text-[#1B2238] text-xs font-semibold px-4 py-2 transition-transform active:scale-[0.97] whitespace-nowrap cursor-pointer"
            >
              Unlock for {formatINR(BASE_PRICE_INR)}
            </button>
          ) : (
            <>
              <button
                type="button"
                onClick={onSignIn || onClaimAccess}
                className="hidden sm:inline-flex items-center justify-center text-xs font-medium text-[#FFFDF9]/80 hover:text-[#F6C84C] px-2.5 py-2 transition-colors whitespace-nowrap cursor-pointer"
              >
                Sign in
              </button>
              <button
                type="button"
                onClick={onClaimAccess}
                className="hidden sm:inline-flex items-center justify-center rounded-full bg-[#F6C84C] hover:bg-[#f2be32] text-[#1B2238] text-xs font-semibold px-4 py-2 transition-transform active:scale-[0.97] whitespace-nowrap cursor-pointer"
              >
                Buy Now — {formatINR(BASE_PRICE_INR)}
              </button>
            </>
          )}
          <button
            type="button"
            aria-label={mobileOpen ? 'Close navigation menu' : 'Open navigation menu'}
            onClick={() => setMobileOpen((o) => !o)}
            className="hidden sm:inline-flex md:hidden items-center justify-center w-9 h-9 rounded-full bg-white/10 text-[#FFFDF9] hover:bg-white/20 transition-colors"
          >
            {mobileOpen ? <X className="w-4 h-4" /> : <Menu className="w-4 h-4" />}
          </button>
        </div>
      </motion.nav>

      <AnimatePresence>
        {mobileOpen && (
          <motion.div
            initial={{ opacity: 0, y: -8, scale: 0.98 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -8, scale: 0.98 }}
            transition={{ duration: 0.18 }}
            className="pointer-events-auto md:hidden mx-auto mt-2 max-w-sm rounded-3xl bg-[#1B2238] text-[#FFFDF9] border border-white/12 shadow-xl p-4 space-y-2"
          >
            {NAV_LINKS.map((link) => (
              <button
                key={link.id}
                type="button"
                onClick={() => scrollTo(link.id)}
                className="w-full text-left px-4 py-2.5 rounded-2xl text-sm font-medium text-[#FFFDF9]/85 hover:bg-white/10 transition-colors"
              >
                {link.label}
              </button>
            ))}
            <div className="pt-2 border-t border-white/10 flex items-center gap-2">
              {user && hasAccess ? (
                <button
                  type="button"
                  onClick={() => {
                    setMobileOpen(false);
                    (onOpenPlanner || onSignIn || onClaimAccess)();
                  }}
                  className="flex-1 rounded-full bg-[#F6C84C] text-[#1B2238] text-xs font-semibold py-2.5 px-4"
                >
                  Open Planner →
                </button>
              ) : user && !hasAccess ? (
                <button
                  type="button"
                  onClick={() => {
                    setMobileOpen(false);
                    onClaimAccess();
                  }}
                  className="flex-1 rounded-full bg-[#F6C84C] text-[#1B2238] text-xs font-semibold py-2.5 px-4"
                >
                  Unlock for {formatINR(BASE_PRICE_INR)}
                </button>
              ) : (
                <>
                  <button
                    type="button"
                    onClick={() => {
                      setMobileOpen(false);
                      (onSignIn || onClaimAccess)();
                    }}
                    className="rounded-full border border-white/20 bg-white/8 px-4 py-2.5 text-xs font-semibold text-[#FFFDF9]/90"
                  >
                    Sign in
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setMobileOpen(false);
                      onClaimAccess();
                    }}
                    className="flex-1 rounded-full bg-[#F6C84C] text-[#1B2238] text-xs font-semibold py-2.5 px-4"
                  >
                    Buy Now — {formatINR(BASE_PRICE_INR)}
                  </button>
                </>
              )}
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </header>
  );
};
