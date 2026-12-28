import React from 'react';
import { motion } from 'framer-motion';

export const DOLCE_ACCENTS = [
  { hex: '#6E7F5B', wash: 'rgba(110, 127, 91, 0.14)', softBg: '#F4F6F1', name: 'olive' },
  { hex: '#C85A32', wash: 'rgba(200, 90, 50, 0.12)', softBg: '#FBF4F0', name: 'terracotta' },
  { hex: '#D9A441', wash: 'rgba(217, 164, 65, 0.14)', softBg: '#FCF8EE', name: 'lemon' },
  { hex: '#5D7A8C', wash: 'rgba(93, 122, 140, 0.13)', softBg: '#F2F6F8', name: 'coastal' },
] as const;

interface OliveBranchProgressProps {
  /** Array of booleans representing each active habit's completion state today */
  states: boolean[];
}

/**
 * Minimal ink-drawn olive branch SVG acting as today's live progress bar.
 * Incomplete = hollow bud; completed = blooming olive leaf / golden lemon blossom.
 */
export const OliveBranchProgress: React.FC<OliveBranchProgressProps> = ({ states }) => {
  const count = Math.max(1, states.length);
  const viewW = Math.max(140, Math.min(280, count * 28 + 36));
  const stemStart = 14;
  const stemEnd = viewW - 14;
  const span = stemEnd - stemStart;

  return (
    <svg
      viewBox={`0 0 ${viewW} 44`}
      className="h-10 w-auto max-w-[260px] overflow-visible select-none"
      aria-label={`${states.filter(Boolean).length} of ${states.length} habits kept today`}
    >
      {/* Gentle ink-drawn arched stem */}
      <path
        d={`M ${stemStart} 24 Q ${viewW / 2} 17, ${stemEnd} 23`}
        fill="none"
        stroke="#8B7E6A"
        strokeWidth="1.25"
        strokeLinecap="round"
        opacity="0.65"
      />

      {/* One botanical node per active habit */}
      {states.map((done, i) => {
        const t = count === 1 ? 0.5 : i / (count - 1);
        const cx = stemStart + t * span;
        // Parabolic curve matching stem
        const cy = 24 - 3.5 * (4 * t * (1 - t));
        const up = i % 2 === 0;
        const isBlossom = i % 3 === 1;
        const angle = up ? -36 : 36;
        const offsetY = up ? -6 : 6;

        return (
          <g key={i} transform={`translate(${cx}, ${cy})`}>
            {/* Tiny connector dot on stem */}
            <circle r={done ? 2.1 : 1.7} fill={done ? '#6E7F5B' : '#FAF6F0'} stroke="#8B7E6A" strokeWidth="1" />

            {done ? (
              <motion.g
                initial={{ scale: 0, opacity: 0 }}
                animate={{ scale: 1, opacity: 1 }}
                transition={{ type: 'spring', stiffness: 420, damping: 20 }}
                transform={`translate(0, ${offsetY}) rotate(${angle})`}
              >
                {isBlossom ? (
                  /* Golden lemon blossom / bud */
                  <>
                    <ellipse cx="0" cy="-3" rx="3.8" ry="5.5" fill="#D9A441" opacity="0.92" />
                    <circle cx="0" cy="-3" r="1.4" fill="#FFFDF9" opacity="0.7" />
                  </>
                ) : (
                  /* Filled olive leaf */
                  <>
                    <path
                      d="M 0 3 C -4.5 -1, -4 -7, 0 -10.5 C 4 -7, 4.5 -1, 0 3 Z"
                      fill="#6E7F5B"
                      opacity="0.92"
                    />
                    <path d="M 0 2 L 0 -8" stroke="#FAF6F0" strokeWidth="0.6" opacity="0.6" />
                  </>
                )}
              </motion.g>
            ) : (
              /* Hollow bud waiting to bloom */
              <circle
                cx="0"
                cy={offsetY * 0.9}
                r="2.8"
                fill="#FAF6F0"
                stroke="#B5A996"
                strokeWidth="1"
                strokeDasharray="1.8 1.4"
              />
            )}
          </g>
        );
      })}
    </svg>
  );
};

interface BotanicalCardMotifProps {
  variant: number;
  color: string;
  active: boolean;
}

/**
 * Delicate inline SVG motif for the bottom-right corner of each habit card.
 * Zero rectangular PNG seams. Muted ink when incomplete; warmly tinted when done.
 */
export const BotanicalCardMotif: React.FC<BotanicalCardMotifProps> = ({ variant, color, active }) => {
  const stroke = active ? color : '#B4A999';
  const fill = active ? color : 'transparent';
  const fillOpacity = active ? 0.24 : 0;

  switch (variant % 4) {
    case 0:
      /* Olive sprig */
      return (
        <svg viewBox="0 0 64 64" className="w-14 h-14 transition-all duration-500">
          <path d="M12 56 Q28 36, 52 12" fill="none" stroke={stroke} strokeWidth="1.4" strokeLinecap="round" />
          <path d="M24 44 C15 41, 13 33, 22 30 C27 33, 27 40, 24 44 Z" fill={fill} fillOpacity={fillOpacity} stroke={stroke} strokeWidth="1.2" />
          <path d="M31 35 C34 25, 42 23, 46 31 C42 36, 35 37, 31 35 Z" fill={fill} fillOpacity={fillOpacity} stroke={stroke} strokeWidth="1.2" />
          <path d="M40 26 C31 23, 30 15, 39 12 C44 16, 44 22, 40 26 Z" fill={fill} fillOpacity={fillOpacity} stroke={stroke} strokeWidth="1.2" />
          <circle cx="34" cy="40" r="3" fill={fill} fillOpacity={active ? 0.45 : 0} stroke={stroke} strokeWidth="1.1" />
        </svg>
      );
    case 1:
      /* Lemon bud */
      return (
        <svg viewBox="0 0 64 64" className="w-14 h-14 transition-all duration-500">
          <path d="M18 54 Q26 40, 38 22" fill="none" stroke={stroke} strokeWidth="1.35" strokeLinecap="round" />
          <ellipse cx="38" cy="36" rx="10" ry="13" transform="rotate(-18 38 36)" fill={fill} fillOpacity={fillOpacity} stroke={stroke} strokeWidth="1.25" />
          <path d="M28 24 C20 19, 17 12, 26 11 C31 14, 31 20, 28 24 Z" fill={fill} fillOpacity={active ? 0.18 : 0} stroke={stroke} strokeWidth="1.15" />
          <path d="M42 18 C49 12, 54 14, 52 22 C48 25, 43 23, 42 18 Z" fill={fill} fillOpacity={active ? 0.18 : 0} stroke={stroke} strokeWidth="1.15" />
        </svg>
      );
    case 2:
      /* Botanical leaf pair */
      return (
        <svg viewBox="0 0 64 64" className="w-14 h-14 transition-all duration-500">
          <path d="M32 56 Q31 34, 32 10" fill="none" stroke={stroke} strokeWidth="1.35" strokeLinecap="round" />
          <path d="M32 42 C18 40, 12 28, 22 22 C28 26, 31 34, 32 42 Z" fill={fill} fillOpacity={fillOpacity} stroke={stroke} strokeWidth="1.2" />
          <path d="M32 34 C46 32, 52 20, 42 14 C36 18, 33 26, 32 34 Z" fill={fill} fillOpacity={fillOpacity} stroke={stroke} strokeWidth="1.2" />
          <path d="M32 22 C27 14, 29 8, 32 6 C35 8, 37 14, 32 22 Z" fill={fill} fillOpacity={active ? 0.35 : 0} stroke={stroke} strokeWidth="1.1" />
        </svg>
      );
    default:
      /* Coastal chamomile / blossom */
      return (
        <svg viewBox="0 0 64 64" className="w-14 h-14 transition-all duration-500">
          <path d="M22 56 Q30 42, 34 30" fill="none" stroke={stroke} strokeWidth="1.3" strokeLinecap="round" />
          {[0, 60, 120, 180, 240, 300].map((deg) => (
            <ellipse
              key={deg}
              cx="36"
              cy="20"
              rx="4.5"
              ry="7.5"
              transform={`rotate(${deg} 36 28)`}
              fill={fill}
              fillOpacity={fillOpacity}
              stroke={stroke}
              strokeWidth="1.1"
            />
          ))}
          <circle cx="36" cy="28" r="4" fill={active ? '#D9A441' : 'transparent'} fillOpacity={active ? 0.75 : 0} stroke={stroke} strokeWidth="1.1" />
        </svg>
      );
  }
};
