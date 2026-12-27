import React from 'react';

export type StickerId = 'botanical' | 'stars' | 'coffee' | 'tape' | 'pin' | 'heart';

export const STICKER_DEFS: { id: StickerId; label: string; defaultW: number; defaultH: number }[] = [
  { id: 'botanical', label: 'Botanical Sprig', defaultW: 110, defaultH: 130 },
  { id: 'stars', label: 'Sparkles', defaultW: 84, defaultH: 84 },
  { id: 'coffee', label: 'Espresso Cup', defaultW: 96, defaultH: 96 },
  { id: 'tape', label: 'Masking Tape', defaultW: 120, defaultH: 36 },
  { id: 'pin', label: 'Push Pin', defaultW: 48, defaultH: 64 },
  { id: 'heart', label: 'Doodle Heart', defaultW: 72, defaultH: 72 },
];

export const VisionStickerSvg: React.FC<{
  stickerId: string;
  color?: string;
  className?: string;
}> = ({ stickerId, color = '#54745A', className }) => {
  switch (stickerId) {
    case 'botanical':
      return (
        <svg viewBox="0 0 110 130" className={className} fill="none" stroke={color} strokeWidth="2.1" strokeLinecap="round" strokeLinejoin="round">
          <path d="M55 122 C54 88, 56 54, 58 14" />
          <path d="M55 96 C38 88, 28 74, 32 62 C44 66, 52 78, 55 96Z" fill={`${color}1F`} />
          <path d="M55 82 C72 74, 84 62, 82 48 C68 52, 60 66, 55 82Z" fill={`${color}1F`} />
          <path d="M56 62 C40 52, 32 38, 36 26 C48 32, 54 46, 56 62Z" fill={`${color}1F`} />
          <path d="M57 46 C72 38, 80 28, 78 16 C66 20, 60 32, 57 46Z" fill={`${color}1F`} />
          <circle cx="58" cy="12" r="4" fill="#E8B84C" stroke="#C89332" strokeWidth="1.4" />
        </svg>
      );
    case 'stars':
      return (
        <svg viewBox="0 0 84 84" className={className} fill="none" stroke={color} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
          <path d="M36 12 Q38 30 56 32 Q38 34 36 52 Q34 34 16 32 Q34 30 36 12Z" fill={`${color}22`} />
          <path d="M62 46 Q63 55 72 56 Q63 57 62 66 Q61 57 52 56 Q61 55 62 46Z" fill={`${color}1A`} />
          <circle cx="24" cy="60" r="2.5" fill={color} />
        </svg>
      );
    case 'coffee':
      return (
        <svg viewBox="0 0 96 96" className={className} fill="none" stroke="#5E594D" strokeWidth="2.1" strokeLinecap="round" strokeLinejoin="round">
          <path d="M36 24 C32 16, 40 14, 36 8" stroke="#9C9486" />
          <path d="M50 22 C46 14, 54 12, 50 6" stroke="#9C9486" />
          <path d="M22 36 H66 V58 C66 72, 56 78, 44 78 C32 78, 22 72, 22 58 Z" fill="#FBF5EA" />
          <path d="M66 42 C78 42, 78 60, 66 60" />
          <ellipse cx="44" cy="36" rx="22" ry="6" fill="#7D5A44" stroke="#5E594D" />
          <path d="M16 82 H72" strokeWidth="2.4" />
        </svg>
      );
    case 'tape':
      return (
        <svg viewBox="0 0 120 36" className={className}>
          <path d="M4 6 L116 4 L114 30 L2 32 Z" fill="#E3DAC4" fillOpacity="0.82" stroke="#C8BFA8" strokeWidth="1" />
          <line x1="22" y1="6" x2="18" y2="30" stroke="#FFFDF8" strokeOpacity="0.4" strokeWidth="2" />
        </svg>
      );
    case 'pin':
      return (
        <svg viewBox="0 0 48 64" className={className}>
          <line x1="24" y1="30" x2="24" y2="58" stroke="#7E786B" strokeWidth="3" strokeLinecap="round" />
          <circle cx="24" cy="20" r="13" fill={color} stroke="#292A24" strokeOpacity="0.2" strokeWidth="1.5" />
          <circle cx="20" cy="15" r="3.5" fill="#FFFDF8" fillOpacity="0.55" />
        </svg>
      );
    case 'heart':
    default:
      return (
        <svg viewBox="0 0 72 72" className={className} fill={`${color}22`} stroke={color} strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round">
          <path d="M36 58 C20 46, 12 36, 12 24 C12 15, 20 10, 28 14 C32 16, 35 20, 36 22 C37 20, 40 16, 44 14 C52 10, 60 15, 60 24 C60 36, 52 46, 36 58Z" />
        </svg>
      );
  }
};
