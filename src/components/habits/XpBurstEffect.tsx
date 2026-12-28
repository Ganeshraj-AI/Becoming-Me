import React from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { Sparkles } from 'lucide-react';

const BURST_PARTICLES = [
  { x: -24, y: -18, color: '#E8B84C', size: 6, delay: 0 },
  { x: 0, y: -26, color: '#54745A', size: 5, delay: 0.03 },
  { x: 24, y: -16, color: '#C94F32', size: 6, delay: 0.02 },
  { x: -20, y: 12, color: '#54745A', size: 5, delay: 0.04 },
  { x: 22, y: 10, color: '#E8B84C', size: 5, delay: 0.05 },
  { x: 10, y: -22, color: '#C94F32', size: 4.5, delay: 0.01 },
];

interface XpBurstEffectProps {
  /** Unique trigger key (increment or timestamp when habit is marked complete; null when inactive) */
  triggerKey: number | null;
  /** XP amount label, defaults to 15 (matching app gamification) */
  xpAmount?: number;
}

/**
 * Shared La Dolce Vita XP completion effect for Habit cards.
 * Uses GPU-accelerated transform & opacity only (60fps).
 */
export const XpBurstEffect: React.FC<XpBurstEffectProps> = ({ triggerKey, xpAmount = 15 }) => {
  return (
    <AnimatePresence>
      {triggerKey !== null && (
        <React.Fragment key={triggerKey}>
          {/* 1. Brief warm golden/sage shimmer sweep across card */}
          <motion.div
            aria-hidden="true"
            initial={{ x: '-120%', opacity: 0 }}
            animate={{ x: '130%', opacity: [0, 0.55, 0] }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.72, ease: 'easeOut' }}
            className="pointer-events-none absolute inset-0 z-20 -skew-x-12"
            style={{
              background:
                'linear-gradient(90deg, transparent 0%, rgba(232, 184, 76, 0.24) 42%, rgba(255, 254, 251, 0.45) 52%, rgba(84, 116, 90, 0.16) 65%, transparent 100%)',
            }}
          />

          {/* 2. Botanical / muted sparkle dot burst near check circle (top-left) */}
          <div
            aria-hidden="true"
            className="pointer-events-none absolute top-5 left-5 z-30"
          >
            {BURST_PARTICLES.map((p, idx) => (
              <motion.span
                key={idx}
                initial={{ x: 0, y: 0, scale: 0.3, opacity: 0.95 }}
                animate={{ x: p.x, y: p.y, scale: [0.3, 1.15, 0.4], opacity: [0.95, 0.9, 0] }}
                exit={{ opacity: 0 }}
                transition={{ duration: 0.65, delay: p.delay, ease: 'easeOut' }}
                style={{
                  width: p.size,
                  height: p.size,
                  backgroundColor: p.color,
                }}
                className="absolute rounded-full"
              />
            ))}
          </div>

          {/* 3. Delicate floating +XP script label drifting gently upward */}
          <motion.div
            aria-hidden="true"
            initial={{ y: 12, opacity: 0, scale: 0.9 }}
            animate={{ y: -24, opacity: [0, 1, 1, 0], scale: [0.9, 1.06, 1, 0.96] }}
            exit={{ opacity: 0 }}
            transition={{ duration: 1.1, ease: 'easeOut' }}
            className="pointer-events-none absolute bottom-10 right-6 z-40 inline-flex items-center gap-1 whitespace-nowrap"
          >
            <Sparkles className="w-3.5 h-3.5 text-[#D9A441]" />
            <span className="font-script text-[22px] font-bold text-[#C85A32] leading-none drop-shadow-[0_1px_1px_rgba(255,253,249,0.9)]">
              +{xpAmount} XP
            </span>
          </motion.div>
        </React.Fragment>
      )}
    </AnimatePresence>
  );
};
