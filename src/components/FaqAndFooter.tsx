import React, { useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { ChevronDown } from 'lucide-react';

interface FaqAndFooterProps {
  onClaimAccess: () => void;
}

const FAQS = [
  {
    q: 'Is becoming me. really lifetime access?',
    a: 'Yes. You pay once for 2027 Early Bird access and keep the planner—plus every future update and refinement—with zero recurring monthly fees.',
  },
  {
    q: 'Are my journal entries and personal notes private?',
    a: 'Completely. Your workspace is isolated to your own account with strict Row Level Security so nobody else can ever read your journal, notes, photos, or cycle logs.',
  },
  {
    q: 'Can I customize the rooms, goals, and colors?',
    a: 'Yes. Switch between calm paper themes, personalize your daily water and reading goals, color-code calendar blocks in five soft tones, and arrange your Vision Board freely.',
  },
  {
    q: 'Does it work on tablet and mobile too?',
    a: 'Yes. Every room adapts smoothly across desktop, iPad/tablet, and phone so you can check your morning focus at your desk or jot a quick note on a walk.',
  },
  {
    q: 'What if I miss a few days or take a week off?',
    a: 'Zero streak guilt. There are no harsh red alerts or punishing resets—just open the page and pick right back up wherever you left off.',
  },
];

export const FaqAndFooter: React.FC<FaqAndFooterProps> = ({ onClaimAccess }) => {
  const [openIdx, setOpenIdx] = useState<number | null>(0);

  const scrollTo = (id: string) => {
    document.getElementById(id)?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  return (
    <>
      {/* FAQ Section */}
      <section id="faq" className="py-20 sm:py-28 px-5 sm:px-8 bg-[#FBF7F0]">
        <div className="max-w-3xl mx-auto">
          <motion.div
            initial={{ opacity: 0, y: 18 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true, amount: 0.2 }}
            transition={{ duration: 0.5 }}
            className="text-center mb-12"
          >
            <p className="font-script text-2xl text-[#C84B31] mb-2">Quiet answers</p>
            <h2 className="font-fraunces text-[32px] sm:text-[44px] font-bold tracking-[-0.025em] text-[#1B2238] leading-tight">
              Frequently asked questions
            </h2>
          </motion.div>

          <div className="space-y-3">
            {FAQS.map((faq, idx) => {
              const isOpen = openIdx === idx;
              return (
                <div
                  key={faq.q}
                  className="rounded-2xl bg-[#FFFDF9] border border-[#1B2238]/14 shadow-[0_6px_18px_rgba(27,34,56,0.04)] overflow-hidden"
                >
                  <button
                    type="button"
                    onClick={() => setOpenIdx(isOpen ? null : idx)}
                    className="w-full px-6 py-5 flex items-center justify-between gap-4 text-left cursor-pointer"
                  >
                    <span className="font-fraunces text-[17px] sm:text-lg font-semibold text-[#1B2238]">
                      {faq.q}
                    </span>
                    <motion.span
                      animate={{ rotate: isOpen ? 180 : 0 }}
                      transition={{ duration: 0.22 }}
                      className="shrink-0 text-[#C84B31]"
                    >
                      <ChevronDown className="w-5 h-5" />
                    </motion.span>
                  </button>
                  <AnimatePresence initial={false}>
                    {isOpen && (
                      <motion.div
                        key="content"
                        initial={{ opacity: 0, height: 0 }}
                        animate={{ opacity: 1, height: 'auto' }}
                        exit={{ opacity: 0, height: 0 }}
                        transition={{ duration: 0.24, ease: [0.22, 1, 0.36, 1] }}
                        className="overflow-hidden"
                      >
                        <p className="px-6 pb-5 text-[14.5px] leading-relaxed text-[#1B2238]/72 border-t border-[#1B2238]/8 pt-3">
                          {faq.a}
                        </p>
                      </motion.div>
                    )}
                  </AnimatePresence>
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* Vintage Italian Postcard Footer */}
      <footer className="relative bg-[#F2E9DA] border-t border-[#1B2238]/12 pt-16 pb-12 px-5 sm:px-8 overflow-hidden">
        <div className="max-w-6xl mx-auto">
          <div className="grid grid-cols-1 md:grid-cols-12 gap-8 pb-12 border-b border-dashed border-[#1B2238]/20 items-center">
            <div className="md:col-span-7 flex items-center gap-5">
              {/* Minimalist lemon line-art SVG */}
              <svg
                aria-hidden="true"
                viewBox="0 0 88 88"
                className="w-16 h-16 shrink-0 text-[#1B2238]"
                fill="none"
              >
                <path
                  d="M44 24 C50 14, 65 13, 69 20 C62 28, 52 29, 44 24 Z"
                  stroke="currentColor"
                  strokeWidth="1.8"
                  strokeLinejoin="round"
                />
                <path
                  d="M44 24 C40 16, 30 14, 24 20"
                  stroke="currentColor"
                  strokeWidth="1.8"
                  strokeLinecap="round"
                />
                <ellipse
                  cx="42"
                  cy="52"
                  rx="24"
                  ry="18"
                  transform="rotate(-24 42 52)"
                  stroke="currentColor"
                  strokeWidth="1.9"
                />
                <path
                  d="M27 50 C31 42, 41 38, 50 40"
                  stroke="#C84B31"
                  strokeWidth="1.6"
                  strokeLinecap="round"
                />
              </svg>
              <div>
                <p className="font-script text-2xl text-[#C84B31] leading-none mb-1">
                  Saluti from 2027
                </p>
                <p className="font-inter text-sm text-[#1B2238]/72 max-w-md">
                  Made for quiet ambition &amp; slow mornings.
                </p>
              </div>
            </div>

            <div className="md:col-span-5 flex flex-wrap md:justify-end items-center gap-5 text-[13px] font-medium text-[#1B2238]/72">
              <button type="button" onClick={() => scrollTo('philosophy')} className="hover:text-[#C84B31] transition-colors cursor-pointer">
                Features
              </button>
              <button type="button" onClick={() => scrollTo('preview')} className="hover:text-[#C84B31] transition-colors cursor-pointer">
                Preview
              </button>
              <button type="button" onClick={() => scrollTo('pricing')} className="hover:text-[#C84B31] transition-colors cursor-pointer">
                Pricing
              </button>
              <button type="button" onClick={() => scrollTo('faq')} className="hover:text-[#C84B31] transition-colors cursor-pointer">
                FAQ
              </button>
              <button
                type="button"
                onClick={onClaimAccess}
                className="rounded-full bg-[#1B2238] text-[#FFFDF9] px-4 py-1.5 text-xs font-semibold hover:bg-[#2a3454] transition-colors cursor-pointer"
              >
                Sign In
              </button>
            </div>
          </div>

          <div className="pt-8 flex flex-col sm:flex-row items-center justify-between gap-4">
            <span className="font-fraunces font-black text-[42px] sm:text-[68px] lg:text-[84px] leading-none tracking-[-0.03em] text-[#1B2238]/14 select-none">
              becoming me<span className="text-[#C84B31]/30">.</span>
            </span>
            <p className="text-xs text-[#1B2238]/55">
              © 2027 becoming me. · La Dolce Vita Digital Planner
            </p>
          </div>
        </div>
      </footer>
    </>
  );
};
