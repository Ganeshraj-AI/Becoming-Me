import React, { useMemo } from 'react';
import { motion } from 'framer-motion';
import { getTimeOfDayGreeting } from '../../utils/gamification';
import { cn } from '../../utils/cn';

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
  const isDarkSky = timePhase.phase === 'sunset' || timePhase.phase === 'night';

  return (
    <section
      className={cn(
        'relative overflow-hidden rounded-[26px] border shadow-[0_8px_28px_rgba(72,54,34,0.06)] px-6 py-7 sm:px-8 sm:py-8 transition-colors duration-700',
        isDarkSky ? 'border-white/12 bg-[#1D2236]' : 'border-[#292A24]/12 bg-[#FBF5EA]'
      )}
    >
      {/* Right-aligned bespoke editorial artwork — seamless feather mask, zero vertical seam */}
      <div className="absolute inset-0 pointer-events-none select-none overflow-hidden" aria-hidden="true">
        <img
          src={imageSrc}
          alt=""
          style={{
            WebkitMaskImage: 'linear-gradient(to right, transparent 0%, transparent 22%, black 60%)',
            maskImage: 'linear-gradient(to right, transparent 0%, transparent 22%, black 60%)',
          }}
          className={cn(
            'absolute inset-0 h-full w-full object-cover object-center',
            isDarkSky ? 'opacity-65' : 'opacity-90 mix-blend-multiply'
          )}
        />

        {/* Consistent living time-of-day color wash matching HomePage (no toggle buttons shown) */}
        {timePhase.phase === 'sunrise' && (
          <div className="absolute inset-0 bg-gradient-to-tr from-[#F8F0E2] via-[#F9DEC0]/45 to-[#E8B84C]/28 transition-all duration-700" />
        )}
        {timePhase.phase === 'daytime' && (
          <div className="absolute inset-0 bg-gradient-to-r from-[#F8F0E2] via-[#F8F0E2]/78 md:via-[#F8F0E2]/32 to-transparent transition-all duration-700" />
        )}
        {timePhase.phase === 'sunset' && (
          <div className="absolute inset-0 bg-gradient-to-tr from-[#4C3959]/88 via-[#B4645B]/55 to-[#F3B97E]/40 transition-all duration-700" />
        )}
        {timePhase.phase === 'night' && (
          <div className="absolute inset-0 bg-gradient-to-tr from-[#141A2C]/92 via-[#232645]/75 to-[#3C2F57]/60 transition-all duration-700">
            <div className="absolute top-5 right-[32%] w-1 h-1 rounded-full bg-white/80 animate-pulse" />
            <div className="absolute top-10 right-[20%] w-1.5 h-1.5 rounded-full bg-[#F8E1A6]/90 animate-pulse" />
            <div className="absolute top-14 right-[44%] w-1 h-1 rounded-full bg-white/70" />
          </div>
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
              style={{ color: isDarkSky ? '#F3CFA0' : accentColor }}
            >
              {eyebrow}
            </span>
            <span
              className="w-10 h-[1px] opacity-60 hidden sm:inline-block"
              style={{ backgroundColor: isDarkSky ? '#F3CFA0' : accentColor }}
            />
          </div>

          <h1
            className={cn(
              'font-editorial text-4xl sm:text-5xl lg:text-[54px] font-bold leading-[0.98] tracking-[-0.02em]',
              isDarkSky ? 'text-[#FBF5EA]' : 'text-[#292A24]'
            )}
          >
            {title}
            <span style={{ color: isDarkSky ? '#EFA88B' : accentColor }}>.</span>
          </h1>

          {scriptLine && (
            <div className="mt-2 flex items-center gap-3">
              <span
                className={cn(
                  'font-script text-[26px] sm:text-[30px] leading-none',
                  isDarkSky ? 'text-[#F8EBD4]' : 'text-[#292A24]/90'
                )}
              >
                {scriptLine}
              </span>
              <svg
                width="64"
                height="8"
                viewBox="0 0 64 8"
                style={{ color: isDarkSky ? '#EFA88B' : accentColor }}
                className="opacity-70 -mb-1 hidden sm:block"
              >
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
