import React from 'react';
import { motion } from 'framer-motion';
import { Feather, Layers, SunMedium } from 'lucide-react';

const CARDS = [
  {
    id: 'streak',
    icon: SunMedium,
    badge: '01 · Gentle Rhythm',
    title: 'Zero Streak Guilt',
    body: 'Miss a day? Nothing breaks. Your rhythm simply waits for you.',
    tilt: -1.4,
    hoverTilt: 1.1,
    bg: '#FFFDF9',
    accent: '#C84B31',
    span: 'lg:col-span-5',
  },
  {
    id: 'paper',
    icon: Feather,
    badge: '02 · Tactile Craft',
    title: 'Designed Like Paper',
    body: 'Warm typography, quiet colors, and zero neon notifications.',
    tilt: 1.1,
    hoverTilt: -1.3,
    bg: '#F7EFE1',
    accent: '#4A5D4E',
    span: 'lg:col-span-7',
  },
  {
    id: 'one-tab',
    icon: Layers,
    badge: '03 · Uncluttered Mind',
    title: 'Your Whole Year in One Tab',
    body: 'No jumping between five bloated productivity apps.',
    tilt: -0.9,
    hoverTilt: 1.4,
    bg: '#EEF3F5',
    accent: '#5B788D',
    span: 'lg:col-span-12',
  },
];

export const PhilosophyBento: React.FC = () => {
  return (
    <section id="philosophy" className="py-20 sm:py-28 px-5 sm:px-8 bg-[#FBF7F0]">
      <div className="max-w-6xl mx-auto">
        <motion.div
          initial={{ opacity: 0, y: 18 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true, amount: 0.2 }}
          transition={{ duration: 0.5 }}
          className="max-w-2xl mb-12"
        >
          <p className="font-script text-2xl text-[#C84B31] mb-2">Our philosophy</p>
          <h2 className="font-fraunces text-[34px] sm:text-[46px] font-bold tracking-[-0.025em] leading-[1.08] text-[#1B2238]">
            Built for slow mornings, <span className="font-instrument italic font-normal text-[#C84B31]">not burnout.</span>
          </h2>
        </motion.div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
          {CARDS.map((card, idx) => {
            const Icon = card.icon;
            return (
              <motion.article
                key={card.id}
                initial={{ opacity: 0, y: 20, rotate: card.tilt }}
                whileInView={{ opacity: 1, y: 0, rotate: card.tilt }}
                whileHover={{ rotate: card.hoverTilt, y: -4 }}
                viewport={{ once: true, amount: 0.2 }}
                transition={{
                  type: 'spring',
                  stiffness: 240,
                  damping: 20,
                  delay: idx * 0.06,
                }}
                style={{ backgroundColor: card.bg }}
                className={`${card.span} relative rounded-[26px] border border-[#1B2238]/16 p-7 sm:p-9 shadow-[0_14px_34px_rgba(27,34,56,0.07)] flex flex-col justify-between overflow-hidden`}
              >
                {/* Decorative corner tape */}
                <span
                  aria-hidden="true"
                  className="absolute -top-2.5 right-8 w-16 h-5 bg-[#EFE4CC]/85 border-x border-dashed border-[#1B2238]/15 rotate-[5deg] pointer-events-none"
                />

                <div className={card.id === 'one-tab' ? 'lg:flex lg:items-center lg:justify-between lg:gap-10' : ''}>
                  <div>
                    <div className="inline-flex items-center gap-2 rounded-full bg-white/75 border border-[#1B2238]/10 px-3 py-1 text-[11px] font-semibold uppercase tracking-[0.12em] text-[#1B2238]/70 mb-5">
                      <Icon className="w-3.5 h-3.5" style={{ color: card.accent }} />
                      {card.badge}
                    </div>
                    <h3 className="font-fraunces text-2xl sm:text-[32px] font-bold tracking-[-0.02em] text-[#1B2238] leading-tight">
                      {card.title}
                    </h3>
                    <p className="text-[15.5px] sm:text-base text-[#1B2238]/72 leading-relaxed mt-3 max-w-xl">
                      {card.body}
                    </p>
                  </div>

                  {card.id === 'one-tab' && (
                    <div className="mt-6 lg:mt-0 flex flex-wrap gap-2 lg:max-w-sm lg:justify-end">
                      {['Home', 'Calendar', 'Habits', 'Journal', 'Library', 'Vision Board', 'Notes', 'Wellness'].map(
                        (room) => (
                          <span
                            key={room}
                            className="rounded-full bg-[#FFFDF9] border border-[#1B2238]/14 px-3.5 py-1.5 text-xs font-medium text-[#1B2238]/80 shadow-[1px_2px_0px_rgba(27,34,56,0.08)]"
                          >
                            {room}
                          </span>
                        )
                      )}
                    </div>
                  )}
                </div>
              </motion.article>
            );
          })}
        </div>
      </div>
    </section>
  );
};
