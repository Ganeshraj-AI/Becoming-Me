import React, { useMemo } from 'react';
import { motion } from 'framer-motion';
import { getTimeOfDayGreeting } from '../../utils/gamification';

interface PageHeroBannerProps {
  eyebrow: string;
  title: string;
  scriptLine?: string;
  imageSrc: string;
  accentColor?: string;
  children?: React.ReactNode;
  actions?: React.ReactNode;
}

export const PageHeroBanner: React.FC<PageHeroBannerProps> = ({
  eyebrow,
  title,
  scriptLine,
  imageSrc,
  accentColor = '#C94F32',
  children,
  actions,
}) => {
  const timePhase = useMemo(() => getTimeOfDayGreeting(), []);

  return (
    <section className="relative overflow-hidden rounded-[26px] border border-[#292A24]/12 bg-[#FBF5EA] shadow-[0_8px_28px_rgba(72,54,34,0.06)] px-6 py-7 sm:px-8 sm:py-8">
      {/* Right-aligned bespoke editorial artwork — seamless feather mask, zero vertical seam */}
      <div className="absolute inset-0 pointer-events-none select-none overflow-hidden" aria-hidden="true">
        <img
          src={imageSrc}
          alt=""
          style={{
            WebkitMaskImage: 'linear-gradient(to right, transparent 0%, transparent 22%, black 60%)',
            maskImage: 'linear-gradient(to right, transparent 0%, transparent 22%, black 60%)',
          }}
          className="absolute inset-0 h-full w-full object-cover object-center opacity-90 mix-blend-multiply"
        />
        {/* Smooth living time-of-day wash */}
        {timePhase.phase === 'sunrise' && (
          <div className="absolute inset-0 bg-gradient-to-tr from-transparent via-[#F9DEC0]/18 to-[#E8B84C]/18" />
        )}
        {timePhase.phase === 'sunset' && (
          <div className="absolute inset-0 bg-gradient-to-tr from-transparent via-[#EFA88B]/18 to-[#C94F32]/16" />
        )}
        {timePhase.phase === 'night' && (
          <div className="absolute inset-0 bg-gradient-to-tr from-transparent via-[#668B9D]/18 to-[#2B2433]/22" />
        )}
      </div>

      {/* Content */}
      <motion.div
        initial={{ opacity: 0, y: 10 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.35, ease: 'easeOut' }}
        className="relative z-10 flex flex-col md:flex-row md:items-end justify-between gap-5"
      >
        <div className="max-w-xl">
          <div className="flex items-center gap-2.5 mb-1.5">
            <span
              className="text-[11px] font-semibold uppercase tracking-[0.15em]"
              style={{ color: accentColor }}
            >
              {eyebrow}
            </span>
            <span className="w-10 h-[1px] opacity-60 hidden sm:inline-block" style={{ backgroundColor: accentColor }} />
          </div>

          <h1 className="font-editorial text-4xl sm:text-5xl lg:text-[54px] font-bold text-[#292A24] leading-[0.98] tracking-[-0.02em]">
            {title}
            <span style={{ color: accentColor }}>.</span>
          </h1>

          {scriptLine && (
            <div className="mt-2 flex items-center gap-3">
              <span className="font-script text-[26px] sm:text-[30px] text-[#292A24]/90 leading-none">
                {scriptLine}
              </span>
              <svg width="64" height="8" viewBox="0 0 64 8" style={{ color: accentColor }} className="opacity-70 -mb-1 hidden sm:block">
                <path d="M1 6 Q 30 1, 63 5" fill="none" stroke="currentColor" strokeWidth="1.2" strokeLinecap="round" />
              </svg>
            </div>
          )}

          {children && <div className="mt-4 flex flex-wrap items-center gap-2">{children}</div>}
        </div>

        {actions && <div className="flex flex-wrap items-center gap-2.5 shrink-0">{actions}</div>}
      </motion.div>
    </section>
  );
};
