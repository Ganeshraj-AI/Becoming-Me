import React, { useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';

interface RoomScreen {
  id: string;
  label: string;
  src: string;
  caption: string;
  note: string;
  accent: string;
}

const ROOMS: RoomScreen[] = [
  {
    id: 'home',
    label: 'Home',
    src: '/ui/home.png',
    caption: 'Make today count. Morning focus, timeline, and progress in one view.',
    note: 'Morning light & calm focus',
    accent: '#C84B31',
  },
  {
    id: 'calendar',
    label: 'Calendar',
    src: '/ui/calendar.png',
    caption: 'Color-coded time blocking in five calm tones.',
    note: 'No neon alarms here',
    accent: '#5B788D',
  },
  {
    id: 'library',
    label: 'Library',
    src: '/ui/library.png',
    caption: 'Your wooden bookshelf with reading progress and yearly goals.',
    note: 'Every spine on the shelf',
    accent: '#4A5D4E',
  },
  {
    id: 'vision-board',
    label: 'Vision Board',
    src: '/ui/vision-board.png',
    caption: 'An infinite dotted canvas for your 2027 intentions.',
    note: 'Pin Polaroids & slow goals',
    accent: '#7A6378',
  },
  {
    id: 'journal',
    label: 'Journal',
    src: '/ui/journal.png',
    caption: 'Ruled paper reflections with a full-month mood calendar.',
    note: 'Think out loud, privately',
    accent: '#C84B31',
  },
  {
    id: 'notes',
    label: 'Notes',
    src: '/ui/notes.png',
    caption: 'Pastel cards for recipes, to-dos, and fleeting ideas.',
    note: 'Autosaved as you write',
    accent: '#F6C84C',
  },
];

export const UIShowcase: React.FC = () => {
  const [activeId, setActiveId] = useState<string>('home');
  const [failedImages, setFailedImages] = useState<Record<string, boolean>>({});

  const activeRoom = ROOMS.find((r) => r.id === activeId) ?? ROOMS[0];

  return (
    <section
      id="preview"
      className="relative py-24 sm:py-32 px-5 sm:px-8 bg-[#F4ECE0] torn-edge-top torn-edge-bottom"
    >
      <div className="max-w-6xl mx-auto">
        <motion.div
          initial={{ opacity: 0, y: 18 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true, amount: 0.2 }}
          transition={{ duration: 0.5 }}
          className="text-center max-w-2xl mx-auto mb-10"
        >
          <p className="font-script text-2xl text-[#C84B31] mb-2">Step inside</p>
          <h2 className="font-fraunces text-[34px] sm:text-[48px] font-bold tracking-[-0.025em] leading-[1.08] text-[#1B2238]">
            Six quiet rooms. <span className="font-instrument italic font-normal text-[#C84B31]">One calm home.</span>
          </h2>
          <p className="text-[15px] text-[#1B2238]/70 mt-3">
            Tap any room below to preview how your 2027 digital planner looks and feels.
          </p>
        </motion.div>

        {/* Interactive tab bar — snap-scrollable pill strip on mobile */}
        <div className="flex flex-nowrap md:flex-wrap items-center md:justify-center gap-2 mb-8 sm:mb-12 overflow-x-auto snap-x snap-mandatory pb-2 md:pb-0 -mx-5 px-5 md:mx-0 md:px-0 scrollbar-none touch-scroll">
          {ROOMS.map((room) => {
            const isActive = room.id === activeId;
            return (
              <button
                key={room.id}
                type="button"
                onClick={() => setActiveId(room.id)}
                className={`relative snap-start shrink-0 whitespace-nowrap rounded-full px-4 sm:px-5 py-2.5 sm:py-2 min-h-[44px] sm:min-h-0 text-xs sm:text-[13px] font-semibold transition-colors active:scale-[0.96] cursor-pointer ${
                  isActive ? 'text-[#FFFDF9]' : 'text-[#1B2238]/75 hover:text-[#1B2238] bg-[#FFFDF9]/85 border border-[#1B2238]/12'
                }`}
              >
                {isActive && (
                  <motion.span
                    layoutId="showcase-active-tab"
                    transition={{ type: 'spring', stiffness: 360, damping: 28 }}
                    className="absolute inset-0 rounded-full bg-[#1B2238] shadow-[2px_3px_0px_rgba(27,34,56,0.2)]"
                  />
                )}
                <span className="relative z-10">{room.label}</span>
              </button>
            );
          })}
        </div>

        {/* Crushed-paper Polaroid/browser frame */}
        <div className="relative max-w-5xl mx-auto">
          {/* Hand-drawn SVG curved arrow with pathLength animation */}
          <div className="hidden lg:flex items-start gap-1 absolute -top-12 -left-10 z-20 pointer-events-none">
            <span className="font-script text-[22px] text-[#1B2238]/75 -rotate-6 whitespace-nowrap">
              {activeRoom.note}
            </span>
            <svg width="64" height="52" viewBox="0 0 64 52" fill="none" className="mt-2">
              <motion.path
                key={activeRoom.id}
                d="M6 10 C 26 8, 42 18, 48 42"
                stroke="#1B2238"
                strokeWidth="2"
                strokeLinecap="round"
                initial={{ pathLength: 0, opacity: 0.4 }}
                animate={{ pathLength: 1, opacity: 0.75 }}
                transition={{ duration: 0.7, ease: 'easeOut' }}
              />
              <motion.path
                d="M40 36 L48 43 L54 33"
                stroke="#1B2238"
                strokeWidth="2"
                strokeLinecap="round"
                strokeLinejoin="round"
                initial={{ opacity: 0 }}
                animate={{ opacity: 0.75 }}
                transition={{ duration: 0.3, delay: 0.55 }}
              />
            </svg>
          </div>

          {/* Decorative corner lemon doodle */}
          <svg
            aria-hidden="true"
            viewBox="0 0 72 72"
            className="hidden sm:block absolute -bottom-8 -right-6 w-16 h-16 z-20 rotate-12 pointer-events-none drop-shadow-sm"
          >
            <path
              d="M36 16 C44 10, 56 12, 58 18 C52 24, 42 24, 36 16 Z"
              fill="#4A5D4E"
              stroke="#1B2238"
              strokeWidth="2"
            />
            <ellipse
              cx="34"
              cy="40"
              rx="20"
              ry="16"
              transform="rotate(-28 34 40)"
              fill="#F6C84C"
              stroke="#1B2238"
              strokeWidth="2.2"
            />
            <path d="M24 38 C27 32, 34 29, 41 30" stroke="#FFFDF9" strokeWidth="2.2" strokeLinecap="round" opacity="0.8" />
          </svg>

          <div
            className="relative rounded-[28px] bg-[#FFFDF9] border-2 border-[#1B2238]/18 p-3 sm:p-5 pb-6 shadow-[0_24px_56px_rgba(27,34,56,0.14)]"
            style={{ perspective: 1200 }}
          >
            {/* Masking tape strip */}
            <div className="tape" />

            {/* Subtle browser bar */}
            <div className="flex items-center justify-between px-2 sm:px-3 pb-3 pt-1">
              <div className="flex items-center gap-1.5">
                <span className="w-2.5 h-2.5 rounded-full bg-[#C84B31]/75" />
                <span className="w-2.5 h-2.5 rounded-full bg-[#F6C84C]" />
                <span className="w-2.5 h-2.5 rounded-full bg-[#4A5D4E]/70" />
              </div>
              <span className="rounded-full bg-[#FBF7F0] border border-[#1B2238]/10 px-4 py-0.5 text-[11px] font-medium text-[#1B2238]/60">
                becoming me. — {activeRoom.label}
              </span>
              <span
                className="w-2.5 h-2.5 rounded-full"
                style={{ backgroundColor: activeRoom.accent }}
              />
            </div>

            <AnimatePresence mode="wait">
              <motion.div
                key={activeRoom.id}
                initial={{ opacity: 0, rotateX: 4, scale: 0.985, y: 8 }}
                animate={{ opacity: 1, rotateX: 0, scale: 1, y: 0 }}
                exit={{ opacity: 0, rotateX: -3, scale: 0.985, y: -6 }}
                transition={{ duration: 0.28, ease: [0.22, 1, 0.36, 1] }}
                className="rounded-2xl overflow-hidden border border-[#1B2238]/10 bg-[#FBF7F0]"
              >
                {!failedImages[activeRoom.id] ? (
                  <img
                    src={activeRoom.src}
                    alt={`${activeRoom.label} room screenshot`}
                    onError={() =>
                      setFailedImages((prev) => ({ ...prev, [activeRoom.id]: true }))
                    }
                    className="w-full h-auto block object-cover"
                  />
                ) : (
                  <div className="aspect-[16/9] w-full flex flex-col items-center justify-center bg-gradient-to-br from-[#FBF7F0] to-[#EFE6D7] p-8 text-center">
                    <span
                      className="inline-block w-3 h-3 rounded-full mb-3"
                      style={{ backgroundColor: activeRoom.accent }}
                    />
                    <p className="font-fraunces text-3xl font-bold text-[#1B2238]">
                      {activeRoom.label}.
                    </p>
                    <p className="text-sm text-[#1B2238]/65 mt-2 max-w-md">
                      {activeRoom.caption}
                    </p>
                    <span className="mt-4 rounded-full bg-[#FFFDF9] border border-[#1B2238]/15 px-3 py-1 text-[11px] font-medium text-[#1B2238]/55">
                      Drop image at {activeRoom.src}
                    </span>
                  </div>
                )}
              </motion.div>
            </AnimatePresence>

            <div className="mt-4 px-2 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
              <p className="font-fraunces text-base sm:text-lg font-semibold text-[#1B2238]">
                {activeRoom.caption}
              </p>
              <span className="font-script text-xl text-[#1B2238]/60 shrink-0">
                Room 0{ROOMS.findIndex((r) => r.id === activeRoom.id) + 1} / 06
              </span>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
};
