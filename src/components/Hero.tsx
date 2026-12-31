import React, { useEffect, useRef, useState } from 'react';
import { motion, useScroll, useTransform } from 'framer-motion';
import { ArrowRight } from 'lucide-react';
import { BASE_PRICE_INR, formatINR } from '../config/checkout';

interface HeroProps {
  onStart: () => void;
}

const pad = (n: number) => String(Math.max(0, n)).padStart(2, '0');

const OFFER_DEADLINE_MS = new Date('2026-12-31T23:59:59+05:30').getTime();

function getTimeLeft() {
  const rawDiff = OFFER_DEADLINE_MS - Date.now();
  const expired = rawDiff <= 0;
  const diff = Math.max(0, rawDiff);
  const days = Math.floor(diff / 86_400_000);
  const hours = Math.floor((diff % 86_400_000) / 3_600_000);
  const mins = Math.floor((diff % 3_600_000) / 60_000);
  return { days, hours, mins, expired };
}

const CountdownClock: React.FC = () => {
  const [timeLeft, setTimeLeft] = useState(getTimeLeft);

  useEffect(() => {
    if (timeLeft.expired) return;
    const id = window.setInterval(() => {
      const next = getTimeLeft();
      setTimeLeft(next);
      if (next.expired) {
        window.clearInterval(id);
      }
    }, 1000);
    return () => window.clearInterval(id);
  }, [timeLeft.expired]);

  if (timeLeft.expired) {
    return (
      <div className="inline-flex items-center justify-center rounded-full bg-[#FFFDF9]/85 border border-[#1B2238]/12 px-5 py-2.5">
        <p className="font-inter text-[14px] sm:text-[15px] font-medium text-[#1B2238]">
          Lifetime 2027 access · <span className="font-bold">{formatINR(BASE_PRICE_INR)}</span> one-time
        </p>
      </div>
    );
  }

  const blocks = [
    { value: pad(timeLeft.days), unit: 'd' },
    { value: pad(timeLeft.hours), unit: 'h' },
    { value: pad(timeLeft.mins), unit: 'm' },
  ];

  return (
    <div className="inline-flex flex-col sm:flex-row items-center justify-center gap-4 sm:gap-5">
      <div className="inline-flex items-center gap-2 sm:gap-2.5">
        {blocks.map((b) => (
          <div
            key={b.unit}
            className="relative bg-[#1B2238] text-[#FFFDF9] rounded-2xl px-3.5 sm:px-4 py-2.5 sm:py-3 min-w-[66px] sm:min-w-[78px] shadow-[2px_4px_0px_rgba(27,34,56,0.2)] border border-white/10 overflow-hidden"
          >
            {/* Subtle horizontal split-flip seam */}
            <div className="absolute inset-x-0 top-1/2 h-px bg-white/10 pointer-events-none" />
            <div className="absolute inset-x-0 top-[calc(50%-1px)] h-px bg-black/35 pointer-events-none" />
            <div className="relative flex items-baseline justify-center gap-0.5 tabular-nums">
              <span className="font-fraunces text-[26px] sm:text-[32px] font-bold leading-none tracking-tight">
                {b.value}
              </span>
              <span className="font-inter text-xs sm:text-[13px] font-medium text-[#FFFDF9]/55 ml-0.5">
                {b.unit}
              </span>
            </div>
          </div>
        ))}
      </div>

      <div className="text-center sm:text-left leading-snug">
        <p className="font-inter text-[18px] sm:text-[20px] font-bold text-[#1B2238] leading-tight">
          left at {formatINR(BASE_PRICE_INR)}
        </p>
        <p className="font-inter text-[14px] sm:text-[15px] font-normal text-[#5A6478] mt-0.5">
          New Year offer until 31 December, then ₹999
        </p>
      </div>
    </div>
  );
};

export const Hero: React.FC<HeroProps> = ({ onStart }) => {
  const sectionRef = useRef<HTMLElement>(null);
  const [imgError, setImgError] = useState(false);

  const { scrollYProgress } = useScroll({
    target: sectionRef,
    offset: ['start start', 'end start'],
  });
  const previewY = useTransform(scrollYProgress, [0, 1], [0, -56]);
  const previewScale = useTransform(scrollYProgress, [0, 1], [1, 1.03]);

  return (
    <section
      ref={sectionRef}
      className="relative overflow-hidden -mt-14 pt-22 sm:pt-32 pb-0 bg-gradient-to-b from-[#C9E2F5] via-[#E5EFF6] to-[#FBF7F0]"
    >
      {/* 3 drifting hand-cut white SVG clouds */}
      <motion.svg
        aria-hidden="true"
        viewBox="0 0 220 90"
        className="pointer-events-none absolute top-16 -left-10 w-44 sm:w-64 opacity-85"
        animate={{ x: [0, 32, 0] }}
        transition={{ duration: 16, repeat: Infinity, ease: 'easeInOut' }}
      >
        <path
          d="M28 74 C12 74 4 62 12 49 C16 42 25 39 34 40 C38 22 57 12 77 18 C89 8 112 9 124 22 C136 17 154 21 161 34 C178 33 196 42 197 58 C198 69 187 74 172 74 Z"
          fill="#FFFDF9"
        />
      </motion.svg>

      <motion.svg
        aria-hidden="true"
        viewBox="0 0 260 100"
        className="pointer-events-none absolute top-24 -right-12 w-52 sm:w-72 opacity-80"
        animate={{ x: [0, -38, 0] }}
        transition={{ duration: 20, repeat: Infinity, ease: 'easeInOut' }}
      >
        <path
          d="M36 82 C16 82 6 68 16 52 C22 42 35 39 46 42 C53 20 79 10 104 20 C119 6 149 8 164 26 C181 20 202 27 209 42 C228 42 246 53 245 68 C244 79 230 82 214 82 Z"
          fill="#FFFDF9"
        />
      </motion.svg>

      <motion.svg
        aria-hidden="true"
        viewBox="0 0 180 72"
        className="pointer-events-none hidden sm:block absolute top-64 left-[14%] w-36 opacity-65"
        animate={{ x: [0, 22, 0] }}
        transition={{ duration: 14, repeat: Infinity, ease: 'easeInOut' }}
      >
        <path
          d="M22 58 C9 58 4 47 11 36 C16 29 25 27 33 29 C38 15 55 8 72 15 C84 7 104 9 114 21 C128 19 144 27 146 40 C148 51 138 58 124 58 Z"
          fill="#FFFDF9"
        />
      </motion.svg>

      <div className="relative z-10 max-w-5xl mx-auto px-5 sm:px-8 text-center">
        <motion.p
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.45, ease: 'easeOut' }}
          className="inline-flex items-center gap-2 rounded-full bg-[#FFFDF9]/80 border border-[#1B2238]/12 px-3.5 py-1 text-[10.5px] sm:text-[11px] font-semibold uppercase tracking-[0.15em] text-[#1B2238]/80 mb-4 sm:mb-6"
        >
          <span className="w-2 h-2 rounded-full bg-[#C84B31]" />
          2027 Digital Life Planner
        </motion.p>

        <h1 className="font-fraunces font-black tracking-[-0.03em] leading-[1.04] text-[38px] sm:text-[64px] lg:text-[78px]">
          <motion.span
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.55, delay: 0.08, ease: [0.22, 1, 0.36, 1] }}
            className="block text-[#1B2238]"
          >
            Finally, a planner
          </motion.span>
          <motion.span
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.55, delay: 0.2, ease: [0.22, 1, 0.36, 1] }}
            className="block text-[#C84B31]"
          >
            you won&apos;t give up on.
          </motion.span>
        </h1>

        <motion.p
          initial={{ opacity: 0, y: 16 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.5, delay: 0.32, ease: 'easeOut' }}
          className="font-inter text-[15px] sm:text-[18px] leading-relaxed text-[#1B2238]/75 max-w-2xl mx-auto mt-4 sm:mt-6"
        >
          Habits, calendar, journal, library, notes, and vision board in one calm space instead of ten. Miss a day and pick up right where you left off.
        </motion.p>

        <motion.div
          initial={{ opacity: 0, y: 14 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.5, delay: 0.42, ease: 'easeOut' }}
          className="mt-5 sm:mt-8"
        >
          <CountdownClock />
        </motion.div>

        <motion.div
          initial={{ opacity: 0, y: 16 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.5, delay: 0.5, ease: 'easeOut' }}
          className="mt-5 sm:mt-7 flex flex-col items-center gap-2.5 sm:gap-3"
        >
          <button
            type="button"
            onClick={onStart}
            className="hard-shadow w-full sm:w-auto inline-flex items-center justify-center gap-2.5 rounded-full bg-[#F6C84C] hover:bg-[#f2be32] border-2 border-[#1B2238] text-[#1B2238] font-fraunces font-bold text-[17px] sm:text-xl px-7 sm:px-10 py-3.5 sm:py-4 min-h-[52px] cursor-pointer"
          >
            Start Becoming You · {formatINR(BASE_PRICE_INR)}
            <ArrowRight className="w-5 h-5" />
          </button>
          <p className="text-[12.5px] font-medium text-[#1B2238]/65">
            Pay {formatINR(BASE_PRICE_INR)} once, keep it forever. Instant access. 7-day calm guarantee.
          </p>
        </motion.div>
      </div>

      {/* Bottom-edge peek of /ui/home.png in slightly tilted cream browser frame */}
      <div className="relative z-10 max-w-5xl mx-auto px-4 sm:px-8 mt-8 sm:mt-16">
        <motion.div
          style={{ y: previewY, scale: previewScale }}
          className="relative mx-auto rotate-1 rounded-t-[26px] bg-[#FFFDF9] border-2 border-b-0 border-[#1B2238]/18 shadow-[0_24px_60px_rgba(27,34,56,0.16)] p-2.5 sm:p-3.5 pb-0 overflow-hidden"
        >
          <div className="flex items-center justify-between px-3 pb-2.5 pt-1">
            <div className="flex items-center gap-1.5">
              <span className="w-2.5 h-2.5 rounded-full bg-[#C84B31]/70" />
              <span className="w-2.5 h-2.5 rounded-full bg-[#F6C84C]" />
              <span className="w-2.5 h-2.5 rounded-full bg-[#4A5D4E]/60" />
            </div>
            <div className="rounded-full bg-[#FBF7F0] border border-[#1B2238]/10 px-4 py-0.5 text-[10.5px] font-medium text-[#1B2238]/55">
              app.becomingme.life / home
            </div>
            <div className="w-10" />
          </div>

          <div className="relative rounded-t-2xl overflow-hidden border border-b-0 border-[#1B2238]/10 bg-[#FBF7F0] max-h-[260px] sm:max-h-[380px]">
            {!imgError ? (
              <img
                src="/ui/home.png"
                alt="becoming me. Home dashboard preview"
                onError={() => setImgError(true)}
                className="w-full h-auto block object-cover object-top"
              />
            ) : (
              <div className="h-[260px] sm:h-[340px] flex flex-col items-center justify-center bg-[#FBF7F0] text-[#1B2238]/60 gap-2">
                <span className="font-fraunces text-2xl font-bold">Make today count.</span>
                <span className="text-xs">Home room preview (`/ui/home.png`)</span>
              </div>
            )}
            <div className="pointer-events-none absolute inset-x-0 bottom-0 h-16 bg-gradient-to-t from-[#FBF7F0]/75 to-transparent" />
          </div>
        </motion.div>
      </div>
    </section>
  );
};
