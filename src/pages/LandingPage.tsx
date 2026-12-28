import React, { useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import {
  ArrowRight,
  BookOpen,
  CalendarHeart,
  Check,
  ChevronDown,
  Lock,
  Moon,
  Palette,
  Pin,
  ShieldCheck,
  Sparkles,
  Square,
  Star,
  StickyNote,
  Wallet,
  X,
} from 'lucide-react';
import { cn } from '../utils/cn';

type PreviewTab = 'home' | 'journal' | 'vision' | 'notes' | 'review';

const PREVIEW_TABS: { id: PreviewTab; label: string }[] = [
  { id: 'home', label: 'Home' },
  { id: 'journal', label: 'Journal' },
  { id: 'vision', label: 'Vision Board' },
  { id: 'notes', label: 'Notes' },
  { id: 'review', label: 'Review' },
];

const PRICING_FEATURES = [
  'Calendar, Tasks & Habit Rhythm',
  'Notebook Journal with Polaroid photos & Mood Calendar',
  'Excalidraw-style Vision Board with PNG export',
  'Keep-style Notes, Library Shelf & Finance tracker',
  'Private Wellness & Cycle Tracker (RLS user-isolated)',
  'Weekly & Monthly Review. with 4:5 shareable Story card',
  'Every future update included at no extra cost',
];

const FAQS = [
  {
    q: 'Is this a monthly subscription?',
    a: 'No — pay once, keep it forever, including every future update. No surprise renewals or expiring trials.',
  },
  {
    q: 'Where is my data stored? Is my journal and cycle data private?',
    a: 'Yes. Every account is strictly user-isolated in Supabase PostgreSQL with Row Level Security (RLS). Nobody else—including us—can read your journal entries, notes, photos, or cycle logs.',
  },
  {
    q: 'Can I use it on both phone and laptop?',
    a: 'Yes. becoming me. is a responsive web app that syncs your habits, calendar, journal, notes, and reviews seamlessly across desktop, tablet, and phone.',
  },
  {
    q: 'What happens if I miss a few days?',
    a: 'Zero guilt. There are no loud red alerts or punishing streak resets—just open the page and pick right back up where you left off.',
  },
  {
    q: 'Can I export my data, vision boards, and reviews?',
    a: 'Yes. Export high-res PNGs from your Vision Board, 4:5 keepsake Story cards from Weekly/Monthly Review, and CSV backups of your cycle history.',
  },
];

interface LandingPageProps {
  onSignIn: () => void;
}

export const LandingPage: React.FC<LandingPageProps> = ({ onSignIn }) => {
  const [previewTab, setPreviewTab] = useState<PreviewTab>('home');
  const [openFaq, setOpenFaq] = useState<number | null>(0);
  const [checkoutOpen, setCheckoutOpen] = useState(false);
  const [privacyOpen, setPrivacyOpen] = useState(false);
  const [waitlistEmail, setWaitlistEmail] = useState('');
  const [waitlistSent, setWaitlistSent] = useState(false);

  const scrollTo = (id: string) => {
    document.getElementById(id)?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  return (
    <div className="min-h-screen paper-texture text-[#292A24] selection:bg-[#C94F32]/15 selection:text-[#292A24]">
      {/* =====================================================================
          1. STICKY MINIMAL NAVIGATION BAR
      ====================================================================== */}
      <nav className="sticky top-0 z-40 border-b border-[#292A24]/10 bg-[#F8F0E2]/88 backdrop-blur-md">
        <div className="max-w-6xl mx-auto px-5 sm:px-8 h-16 flex items-center justify-between gap-4">
          <button
            type="button"
            onClick={() => window.scrollTo({ top: 0, behavior: 'smooth' })}
            className="font-editorial text-[26px] font-bold tracking-tight leading-none text-[#292A24]"
          >
            becoming me<span className="text-[#C94F32]">.</span>
          </button>

          <div className="hidden md:flex items-center gap-7 text-[13px] font-medium text-[#5E594D]">
            <button type="button" onClick={() => scrollTo('features')} className="hover:text-[#292A24] transition-colors">
              Features
            </button>
            <button type="button" onClick={() => scrollTo('preview')} className="hover:text-[#292A24] transition-colors">
              Preview
            </button>
            <button type="button" onClick={() => scrollTo('pricing')} className="hover:text-[#292A24] transition-colors">
              Pricing
            </button>
            <button type="button" onClick={() => scrollTo('faq')} className="hover:text-[#292A24] transition-colors">
              FAQ
            </button>
          </div>

          <div className="flex items-center gap-2.5">
            <button
              type="button"
              onClick={onSignIn}
              className="px-4 py-1.5 rounded-full border border-[#292A24]/18 bg-[#FFFEFB]/80 text-[13px] font-medium text-[#292A24] hover:bg-[#EFE0C9]/70 transition-colors"
            >
              Sign In
            </button>
            <button
              type="button"
              onClick={() => setCheckoutOpen(true)}
              className="px-4 py-1.5 rounded-full bg-[#C94F32] text-[#FBF5EA] text-[13px] font-medium hover:bg-[#AE4127] shadow-sm transition-colors"
            >
              Buy Now
            </button>
          </div>
        </div>
      </nav>

      {/* =====================================================================
          2. HERO SECTION (Whole Product on One Calm Screen)
      ====================================================================== */}
      <header id="preview" className="relative overflow-hidden pt-14 sm:pt-20 pb-20 sm:pb-24">
        {/* Decorative coastal Polaroid (left) */}
        <div
          aria-hidden="true"
          className="hidden xl:block pointer-events-none select-none absolute top-28 left-8 -rotate-6 w-44 rounded-[5px] bg-[#FFFEFB] p-2 pb-6 shadow-[0_14px_32px_rgba(41,42,36,0.12)] border border-[#292A24]/8"
        >
          <span className="absolute -top-2.5 left-1/2 -translate-x-1/2 w-12 h-4 bg-[#E9DEC8]/85 rounded-[2px] rotate-1" />
          <img
            src="/images/hero-coast.jpg"
            alt=""
            className="w-full h-36 object-cover rounded-[2px]"
          />
          <p className="font-script text-[16px] text-[#5E594D] text-center mt-1.5 leading-none">
            slow mornings
          </p>
        </div>

        {/* Decorative feathered lemon branch (right) */}
        <div
          aria-hidden="true"
          className="hidden xl:block pointer-events-none select-none absolute top-14 -right-6 w-64 opacity-90"
          style={{
            WebkitMaskImage: 'radial-gradient(ellipse 70% 70% at 55% 45%, black 42%, transparent 100%)',
            maskImage: 'radial-gradient(ellipse 70% 70% at 55% 45%, black 42%, transparent 100%)',
          }}
        >
          <img
            src="/images/hero-lemons.jpg"
            alt=""
            className="w-full h-auto object-contain mix-blend-multiply"
          />
        </div>

        <div className="max-w-5xl mx-auto px-5 sm:px-8 text-center relative z-10">
          <div className="inline-flex items-center gap-2.5 mb-5">
            <span className="w-6 h-[1px] bg-[#C94F32]/50" />
            <span className="text-[11px] font-semibold uppercase tracking-[0.2em] text-[#C94F32]">
              Your quiet, all-in-one life OS
            </span>
            <span className="w-6 h-[1px] bg-[#C94F32]/50" />
          </div>

          <h1 className="font-editorial text-[44px] sm:text-[62px] lg:text-[72px] font-bold text-[#292A24] leading-[1.03] tracking-tight max-w-4xl mx-auto">
            Your whole life on one calm screen<span className="text-[#C94F32]">.</span>
          </h1>

          <p className="font-script text-[25px] sm:text-[31px] text-[#4E4A40] leading-[1.2] max-w-2xl mx-auto mt-5">
            Habits, calendar, journal, vision board, notes, finance, and weekly reviews — all in one tactile space instead of ten noisy apps.
          </p>

          <div className="mt-8 flex flex-wrap items-center justify-center gap-3">
            <button
              type="button"
              onClick={() => scrollTo('pricing')}
              className="inline-flex items-center gap-2 px-7 py-3 rounded-full bg-[#C94F32] text-[#FBF5EA] text-sm font-medium hover:bg-[#AE4127] shadow-[0_8px_22px_rgba(201,79,50,0.28)] transition-all hover:-translate-y-0.5"
            >
              Get becoming me. <ArrowRight className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={onSignIn}
              className="px-7 py-3 rounded-full border border-[#292A24]/18 bg-[#FFFEFB] text-sm font-medium text-[#292A24] hover:bg-[#EFE0C9]/70 transition-all"
            >
              Sign In
            </button>
          </div>

          <p className="mt-4 text-[12px] text-[#7E786B]">
            Pay once, keep it forever · Strictly private · Syncs across devices
          </p>

          {/* Interactive Tablet / iPad Showcase Frame */}
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.6, ease: 'easeOut' }}
            className="mt-12 sm:mt-14 mx-auto max-w-[920px]"
          >
            {/* Outer warm leather-like folio frame */}
            <div className="rounded-[34px] p-2.5 sm:p-3.5 bg-gradient-to-b from-[#6F543E] to-[#4F3B2B] shadow-[0_28px_70px_rgba(41,42,36,0.22)] transition-transform duration-500 hover:-translate-y-1">
              {/* Sleek dark bezel */}
              <div className="rounded-[26px] bg-[#1F201D] p-2.5 sm:p-3.5 border border-white/10">
                {/* Screen content */}
                <div className="rounded-[18px] bg-[#F8F0E2] paper-texture overflow-hidden text-left min-h-[380px] sm:min-h-[430px] flex flex-col">
                  {/* Mock top bar */}
                  <div className="px-5 py-3 border-b border-[#292A24]/10 bg-[#FBF5EA]/90 flex items-center justify-between gap-2">
                    <span className="font-editorial text-lg font-bold text-[#292A24]">
                      becoming me<span className="text-[#C94F32]">.</span>
                    </span>
                    <div className="flex items-center gap-1.5 text-[10px] text-[#6E685C]">
                      <span className="w-2 h-2 rounded-full bg-[#54745A]" />
                      <span className="hidden sm:inline capitalize">{previewTab} Preview</span>
                    </div>
                  </div>

                  {/* Interactive Screen Body */}
                  <div className="p-4 sm:p-6 flex-1">
                    <AnimatePresence mode="wait">
                      {previewTab === 'home' && (
                        <motion.div
                          key="home"
                          initial={{ opacity: 0, y: 6 }}
                          animate={{ opacity: 1, y: 0 }}
                          exit={{ opacity: 0, y: -6 }}
                          transition={{ duration: 0.2 }}
                          className="grid grid-cols-1 md:grid-cols-12 gap-3.5"
                        >
                          {/* Top habits + energy check-in */}
                          <div className="md:col-span-8 rounded-2xl bg-[#FFFEFB] border border-[#292A24]/10 p-4 flex flex-wrap items-center justify-between gap-3">
                            <div>
                              <p className="text-[10px] font-semibold uppercase tracking-[0.12em] text-[#C94F32]">
                                Daily Rhythm
                              </p>
                              <p className="font-editorial text-xl font-bold mt-0.5">Make today count.</p>
                            </div>
                            <div className="flex items-center gap-1.5">
                              {['M', 'T', 'W', 'T', 'F', 'S', 'S'].map((d, i) => (
                                <span
                                  key={i}
                                  className={cn(
                                    'w-6 h-6 rounded-full text-[10px] font-semibold flex items-center justify-center',
                                    i < 5 ? 'bg-[#3C5541] text-[#FBF5EA]' : 'bg-[#EFE7D9] text-[#6E685C]'
                                  )}
                                >
                                  {i < 5 ? <Check className="w-3 h-3" /> : d}
                                </span>
                              ))}
                            </div>
                          </div>

                          <div className="md:col-span-4 rounded-2xl bg-[#F3E8D4]/80 border border-[#292A24]/10 p-4 flex flex-col justify-between">
                            <p className="text-[10px] font-semibold uppercase tracking-[0.12em] text-[#5E594D]">
                              Energy Check-In
                            </p>
                            <div className="flex items-center gap-1 mt-2">
                              {[1, 2, 3, 4, 5].map((n) => (
                                <Star
                                  key={n}
                                  className={cn(
                                    'w-4 h-4',
                                    n <= 4 ? 'text-[#C94F32] fill-[#D46B4C]' : 'text-[#292A24]/20'
                                  )}
                                />
                              ))}
                              <span className="font-script text-[16px] text-[#4E4A40] ml-1.5">steady & calm</span>
                            </div>
                          </div>

                          {/* Left: Top 3 Today + Library Shelf */}
                          <div className="md:col-span-6 space-y-3.5">
                            <div className="rounded-2xl bg-[#FFFEFB] border border-[#292A24]/10 p-4 space-y-2.5">
                              <p className="font-editorial text-lg font-bold">Top 3 Today</p>
                              {[
                                { label: 'Morning walk by the park', done: true },
                                { label: 'Draft thesis outline', done: false },
                                { label: 'Finish chapter 4 reading', done: false },
                              ].map((t) => (
                                <div key={t.label} className="flex items-center gap-2 text-xs">
                                  <span
                                    className={cn(
                                      'w-4 h-4 rounded-full border flex items-center justify-center shrink-0',
                                      t.done
                                        ? 'bg-[#54745A] border-[#54745A] text-white'
                                        : 'border-[#292A24]/25'
                                    )}
                                  >
                                    {t.done && <Check className="w-2.5 h-2.5" />}
                                  </span>
                                  <span className={cn(t.done && 'line-through text-[#8E8678]')}>
                                    {t.label}
                                  </span>
                                </div>
                              ))}
                            </div>

                            <div className="rounded-2xl bg-[#EFE5D3]/80 border border-[#292A24]/10 p-4">
                              <p className="font-editorial text-base font-bold mb-2.5">Library Shelf</p>
                              <div className="flex items-end gap-2 h-16 px-2 border-b-[5px] border-[#8B6B4A]/70">
                                <span className="w-5 h-14 rounded-t-sm bg-[#C94F32]" />
                                <span className="w-6 h-12 rounded-t-sm bg-[#54745A]" />
                                <span className="w-5 h-16 rounded-t-sm bg-[#E8B84C]" />
                                <span className="w-7 h-11 rounded-t-sm bg-[#668B9D]" />
                                <span className="w-5 h-13 rounded-t-sm bg-[#8B6B4A]" />
                              </div>
                            </div>
                          </div>

                          {/* Right: Schedule Arc + Sleep */}
                          <div className="md:col-span-6 space-y-3.5">
                            <div className="rounded-2xl bg-[#FFFEFB] border border-[#292A24]/10 p-4 space-y-2">
                              <p className="font-editorial text-lg font-bold">Your Day</p>
                              <div className="space-y-1.5 text-xs">
                                <div className="flex items-center justify-between py-1 border-b border-[#292A24]/8">
                                  <span className="text-[#668B9D] font-medium">08:30 AM</span>
                                  <span>Morning yoga & tea</span>
                                </div>
                                <div className="flex items-center justify-between py-1 border-b border-[#292A24]/8">
                                  <span className="text-[#C94F32] font-medium">11:00 AM</span>
                                  <span>Deep focus block</span>
                                </div>
                                <div className="flex items-center justify-between py-1">
                                  <span className="text-[#54745A] font-medium">06:00 PM</span>
                                  <span>Sunset walk</span>
                                </div>
                              </div>
                            </div>

                            <div className="rounded-2xl bg-gradient-to-b from-[#171D35] to-[#3B3354] text-[#F8F0E2] p-4 flex items-center justify-between">
                              <div>
                                <p className="text-[10px] uppercase tracking-[0.12em] text-white/60">Sleep Cycle</p>
                                <p className="font-editorial text-2xl font-bold mt-0.5">7h 30m</p>
                                <p className="text-[10.5px] text-white/65">Restorative window</p>
                              </div>
                              <Moon className="w-9 h-9 text-[#E9D39D] opacity-90" />
                            </div>
                          </div>
                        </motion.div>
                      )}

                      {previewTab === 'journal' && (
                        <motion.div
                          key="journal"
                          initial={{ opacity: 0, y: 6 }}
                          animate={{ opacity: 1, y: 0 }}
                          exit={{ opacity: 0, y: -6 }}
                          transition={{ duration: 0.2 }}
                          className="grid grid-cols-1 md:grid-cols-12 gap-4"
                        >
                          <div className="md:col-span-4 rounded-2xl bg-[#FFFEFB] border border-[#292A24]/10 p-4 space-y-3">
                            <p className="font-editorial text-lg font-bold">Mood Calendar.</p>
                            <div className="grid grid-cols-7 gap-1.5 text-center text-[10px]">
                              {Array.from({ length: 21 }, (_, i) => {
                                const colors = ['#E8B84C', '#54745A', '#668B9D', '#C94F32'];
                                const filled = i % 3 === 0 || i === 13 || i === 19;
                                return (
                                  <span
                                    key={i}
                                    style={{ backgroundColor: filled ? colors[i % colors.length] : 'transparent' }}
                                    className={cn(
                                      'h-6 rounded-full flex items-center justify-center',
                                      filled ? 'text-white font-semibold' : 'text-[#8E8678]'
                                    )}
                                  >
                                    {i + 1}
                                  </span>
                                );
                              })}
                            </div>
                            <p className="font-script text-[16px] text-[#5E594D] pt-1">
                              “What small moment brought peace today?”
                            </p>
                          </div>

                          <div
                            className="md:col-span-8 rounded-2xl bg-[#FFFEFB] border border-[#292A24]/10 p-5 relative"
                            style={{
                              backgroundImage: 'repeating-linear-gradient(transparent, transparent 27px, rgba(41,42,36,0.07) 28px)',
                            }}
                          >
                            <p className="text-[10px] font-semibold uppercase tracking-[0.12em] text-[#C94F32]">
                              Sunday · Calm
                            </p>
                            <h3 className="font-editorial text-2xl font-bold mt-1">
                              Beyond the frame<span className="text-[#C94F32]">.</span>
                            </h3>
                            <p className="text-xs leading-[28px] text-[#3B3932] mt-2 max-w-sm">
                              The morning light hitting the balcony always slows my breathing. Sat with warm coffee and wrote quietly before checking my phone.
                            </p>
                            <div className="hidden sm:block absolute bottom-4 right-5 rotate-3 w-28 bg-white p-1.5 pb-4 rounded-[4px] shadow-lg border border-[#292A24]/10">
                              <img
                                src="/images/hero-coast.jpg"
                                alt=""
                                className="w-full h-20 object-cover rounded-[2px]"
                              />
                              <p className="font-script text-[13px] text-center text-[#5E594D] mt-1">morning light</p>
                            </div>
                          </div>
                        </motion.div>
                      )}

                      {previewTab === 'vision' && (
                        <motion.div
                          key="vision"
                          initial={{ opacity: 0, y: 6 }}
                          animate={{ opacity: 1, y: 0 }}
                          exit={{ opacity: 0, y: -6 }}
                          transition={{ duration: 0.2 }}
                          className="relative rounded-2xl border border-[#292A24]/10 min-h-[300px] p-5 flex items-center justify-center overflow-hidden"
                          style={{
                            backgroundColor: '#F4EFE6',
                            backgroundImage: 'radial-gradient(rgba(41, 42, 36, 0.16) 1px, transparent 1px)',
                            backgroundSize: '20px 20px',
                          }}
                        >
                          <div className="rounded-2xl bg-[#FBF5EA] border border-[#292A24]/15 px-8 py-6 text-center shadow-md">
                            <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-[#5E594D]">
                              2027 Word:
                            </p>
                            <p className="font-editorial text-3xl sm:text-4xl font-bold mt-1">
                              INTENTION<span className="text-[#C94F32]">.</span>
                            </p>
                          </div>

                          <div className="hidden sm:block absolute top-6 left-8 -rotate-3 bg-[#F6E6A9] px-4 py-3 rounded-[4px] shadow-md w-44">
                            <p className="font-script text-[19px] text-[#292A24] leading-snug">
                              build with care & slow mornings
                            </p>
                          </div>

                          <div className="hidden sm:block absolute bottom-6 right-8 rotate-3 bg-[#FFFEFB] p-1.5 pb-4 rounded-[4px] shadow-lg w-36 border border-[#292A24]/10">
                            <img src="/images/hero-coast.jpg" alt="" className="w-full h-24 object-cover rounded-[2px]" />
                            <p className="font-script text-[14px] text-center text-[#4E4A40] mt-1">travel & rest</p>
                          </div>
                        </motion.div>
                      )}

                      {previewTab === 'notes' && (
                        <motion.div
                          key="notes"
                          initial={{ opacity: 0, y: 6 }}
                          animate={{ opacity: 1, y: 0 }}
                          exit={{ opacity: 0, y: -6 }}
                          transition={{ duration: 0.2 }}
                          className="space-y-3"
                        >
                          <div className="rounded-full bg-[#FFFEFB] border border-[#292A24]/12 px-4 py-2 text-xs text-[#8E8678]">
                            Take a note...
                          </div>
                          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                            <div className="rounded-2xl bg-[#C8D6C0] p-4 space-y-2 border border-[#54745A]/20">
                              <div className="flex items-center justify-between">
                                <p className="font-editorial font-bold text-base">Semester Goals</p>
                                <Pin className="w-3.5 h-3.5 text-[#54745A]" />
                              </div>
                              <p className="flex items-center gap-1.5 text-[11px]"><Check className="w-3 h-3" /> Design module</p>
                              <p className="flex items-center gap-1.5 text-[11px]"><Square className="w-3 h-3" /> Thesis outline</p>
                              <span className="inline-block rounded-full bg-black/8 px-2 py-0.5 text-[10px]">#college</span>
                            </div>
                            <div className="rounded-2xl bg-[#F0DEB6] p-4 space-y-2 border border-[#B88A2E]/20">
                              <div className="flex items-center justify-between">
                                <p className="font-editorial font-bold text-base">Dinner Ideas</p>
                                <Pin className="w-3.5 h-3.5 text-[#C94F32]" />
                              </div>
                              <p className="text-[11px]">• Pasta al limone</p>
                              <p className="text-[11px]">• Warm focaccia</p>
                              <span className="inline-block rounded-full bg-black/8 px-2 py-0.5 text-[10px]">#life</span>
                            </div>
                            <div className="rounded-2xl bg-[#E6B5A0] p-4 space-y-2 border border-[#C94F32]/20">
                              <p className="font-editorial font-bold text-base">Speech Thoughts</p>
                              <p className="text-[11px] italic">Focus on direction, not speed.</p>
                              <span className="inline-block rounded-full bg-black/8 px-2 py-0.5 text-[10px]">#ideas</span>
                            </div>
                          </div>
                        </motion.div>
                      )}

                      {previewTab === 'review' && (
                        <motion.div
                          key="review"
                          initial={{ opacity: 0, y: 6 }}
                          animate={{ opacity: 1, y: 0 }}
                          exit={{ opacity: 0, y: -6 }}
                          transition={{ duration: 0.2 }}
                          className="rounded-2xl border border-dashed border-[#292A24]/20 bg-[#FBF5EA] p-5 text-center space-y-3"
                        >
                          <p className="text-[10px] font-semibold uppercase tracking-[0.18em] text-[#C94F32]">
                            ✦ Weekly Review ✦
                          </p>
                          <p className="font-editorial text-3xl font-bold">
                            A Week Lived<span className="text-[#C94F32]">.</span>
                          </p>
                          <p className="font-script text-[22px] text-[#4E4A40]">Pause, notice, begin again.</p>
                          <div className="grid grid-cols-3 gap-2.5 max-w-md mx-auto pt-2">
                            <div className="rounded-xl bg-[#FFFEFB] border border-[#292A24]/10 p-3">
                              <p className="font-editorial text-xl font-bold">78%</p>
                              <p className="text-[10px] text-[#6E685C]">Habit Rhythm</p>
                            </div>
                            <div className="rounded-xl bg-[#FFFEFB] border border-[#292A24]/10 p-3">
                              <p className="font-editorial text-xl font-bold">12 / 14</p>
                              <p className="text-[10px] text-[#6E685C]">Tasks Done</p>
                            </div>
                            <div className="rounded-xl bg-[#FFFEFB] border border-[#292A24]/10 p-3">
                              <p className="font-editorial text-xl font-bold">142 pgs</p>
                              <p className="text-[10px] text-[#6E685C]">Reading</p>
                            </div>
                          </div>
                        </motion.div>
                      )}
                    </AnimatePresence>
                  </div>
                </div>
              </div>
            </div>

            {/* Interactive Preview Switcher Pills */}
            <div className="mt-6 flex flex-wrap items-center justify-center gap-2">
              {PREVIEW_TABS.map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setPreviewTab(tab.id)}
                  className={cn(
                    'px-4 py-1.5 rounded-full text-xs font-medium border transition-all',
                    previewTab === tab.id
                      ? 'bg-[#292A24] text-[#FBF5EA] border-[#292A24] shadow-sm'
                      : 'bg-[#FFFEFB]/90 text-[#5E594D] border-[#292A24]/14 hover:text-[#292A24]'
                  )}
                >
                  {tab.label}
                </button>
              ))}
            </div>
            <p className="font-script text-[20px] text-[#5E594D] mt-3">
              “Everything you need, in one peaceful place.”
            </p>
          </motion.div>
        </div>
      </header>

      {/* =====================================================================
          3. INTERACTIVE FEATURE STORYTELLING SECTIONS
      ====================================================================== */}
      <section id="features" className="max-w-6xl mx-auto px-5 sm:px-8 py-16 sm:py-24 space-y-20">
        <div className="text-center max-w-2xl mx-auto space-y-2">
          <p className="text-[11px] font-semibold uppercase tracking-[0.18em] text-[#C94F32]">
            Designed for living, not just productivity
          </p>
          <h2 className="font-editorial text-[34px] sm:text-[46px] font-bold leading-tight">
            Every chapter of your day, softly organized<span className="text-[#C94F32]">.</span>
          </h2>
        </div>

        {/* Feature A: Journal */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-10 items-center">
          <div className="space-y-4">
            <span className="inline-flex items-center gap-1.5 rounded-full bg-[#F3E8D4] px-3 py-1 text-[11px] font-semibold uppercase tracking-[0.12em] text-[#C94F32]">
              <BookOpen className="w-3.5 h-3.5" /> The Editorial Journal
            </span>
            <h3 className="font-editorial text-3xl sm:text-4xl font-bold leading-tight">
              A quiet paper notebook that actually remembers<span className="text-[#C94F32]">.</span>
            </h3>
            <p className="text-[15px] text-[#4E4A40] leading-relaxed">
              Write on ruled cream pages with one-click <strong>Morning Intention</strong>, <strong>Evening Wind-Down</strong>, and <strong>Gratitude</strong> templates. Pin Polaroid memories with washi tape, flip cleanly into Read Mode, and watch your Mood Calendar bloom over the month.
            </p>
          </div>
          <div className="rounded-[26px] bg-[#FFFEFB] border border-[#292A24]/12 p-7 shadow-[0_10px_30px_rgba(41,42,36,0.06)] space-y-4">
            <div className="flex items-center gap-2 text-[11px] text-[#6E685C]">
              <span className="px-2.5 py-0.5 rounded-full bg-[#EAF0EA] text-[#3F5944] font-medium">Calm</span>
              <span className="px-2.5 py-0.5 rounded-full bg-[#F3E8D4] text-[#5E594D]">Morning Intention</span>
            </div>
            <p className="font-editorial text-2xl font-bold">Slow Sunday mornings.</p>
            <p className="font-script text-[22px] text-[#4E4A40] leading-snug">
              Focus for today: protect two uninterrupted hours of quiet creating before the noise begins.
            </p>
          </div>
        </div>

        {/* Feature B: Vision Board */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-10 items-center">
          <div
            className="order-2 lg:order-1 rounded-[26px] border border-[#292A24]/12 p-8 shadow-[0_10px_30px_rgba(41,42,36,0.06)] flex items-center justify-center min-h-[240px]"
            style={{
              backgroundColor: '#F4EFE6',
              backgroundImage: 'radial-gradient(rgba(41, 42, 36, 0.16) 1px, transparent 1px)',
              backgroundSize: '20px 20px',
            }}
          >
            <div className="rounded-2xl bg-[#FBF5EA] border border-[#292A24]/14 px-8 py-6 text-center shadow-md -rotate-1">
              <p className="text-[10.5px] font-semibold uppercase tracking-[0.16em] text-[#5E594D]">2027 Word:</p>
              <p className="font-editorial text-3xl font-bold mt-1">
                CLARITY<span className="text-[#C94F32]">.</span>
              </p>
            </div>
          </div>
          <div className="order-1 lg:order-2 space-y-4">
            <span className="inline-flex items-center gap-1.5 rounded-full bg-[#EAF0EA] px-3 py-1 text-[11px] font-semibold uppercase tracking-[0.12em] text-[#3F5944]">
              <Palette className="w-3.5 h-3.5" /> Excalidraw-Style Vision Board
            </span>
            <h3 className="font-editorial text-3xl sm:text-4xl font-bold leading-tight">
              Sketch the season you're building toward<span className="text-[#C94F32]">.</span>
            </h3>
            <p className="text-[15px] text-[#4E4A40] leading-relaxed">
              An infinite dotted canvas where you can draw freehand, connect thoughts with straight, curved, or curly arrows, pin sticky notes and Polaroids (upload or paste image address), open full-screen, and export a crisp PNG anytime.
            </p>
          </div>
        </div>

        {/* Feature C: Notes & Tasks */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-10 items-center">
          <div className="space-y-4">
            <span className="inline-flex items-center gap-1.5 rounded-full bg-[#F5E6DC] px-3 py-1 text-[11px] font-semibold uppercase tracking-[0.12em] text-[#C94F32]">
              <StickyNote className="w-3.5 h-3.5" /> Keep-Fast Notes & Tasks
            </span>
            <h3 className="font-editorial text-3xl sm:text-4xl font-bold leading-tight">
              Catch the thought before it fades<span className="text-[#C94F32]">.</span>
            </h3>
            <p className="text-[15px] text-[#4E4A40] leading-relaxed">
              A quick-capture bar that expands effortlessly into earthy pastel cards—Sage, Sand, Blush, Dusty Blue, and Cream. Pin what matters, check off interactive lists with collapsible completed items, tag everything, and search instantly.
            </p>
          </div>
          <div className="grid grid-cols-2 gap-3.5">
            <div className="rounded-2xl bg-[#C8D6C0] p-5 border border-[#54745A]/20 space-y-2 shadow-sm">
              <p className="font-editorial font-bold text-lg">Reading List</p>
              <p className="text-xs">✓ The Creative Act</p>
              <p className="text-xs">☐ Slow Productivity</p>
            </div>
            <div className="rounded-2xl bg-[#F0DEB6] p-5 border border-[#B88A2E]/20 space-y-2 shadow-sm">
              <p className="font-editorial font-bold text-lg">Weekend Plan</p>
              <p className="text-xs">• Coastal coffee</p>
              <p className="text-xs">• Film photos</p>
            </div>
          </div>
        </div>

        {/* Feature D: Wellness & Private Cycle Care */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-10 items-center">
          <div className="order-2 lg:order-1 rounded-[26px] bg-gradient-to-br from-[#FCF6F3] via-[#F7EBEB] to-[#EEF2EB] border border-[#E7D3D5] p-7 shadow-[0_10px_30px_rgba(156,74,88,0.08)] space-y-3">
            <div className="flex items-center gap-2 text-[#9C4A58]">
              <CalendarHeart className="w-5 h-5" />
              <span className="font-editorial text-xl font-bold text-[#292A24]">Cycle Care</span>
            </div>
            <p className="text-xs text-[#6B5B58]">
              Optional · strictly private · grouped symptoms, pain level, irregular cycle mode, and CSV export.
            </p>
            <div className="flex items-center gap-2 pt-1 text-[11px] font-medium text-[#3F5944]">
              <Lock className="w-3.5 h-3.5" /> Protected with Supabase Row Level Security
            </div>
          </div>
          <div className="order-1 lg:order-2 space-y-4">
            <span className="inline-flex items-center gap-1.5 rounded-full bg-[#F7E7EA] px-3 py-1 text-[11px] font-semibold uppercase tracking-[0.12em] text-[#9C4A58]">
              <CalendarHeart className="w-3.5 h-3.5" /> Rhythm, Wellness & Cycle Care
            </span>
            <h3 className="font-editorial text-3xl sm:text-4xl font-bold leading-tight">
              Rest is part of the rhythm<span className="text-[#C94F32]">.</span>
            </h3>
            <p className="text-[15px] text-[#4E4A40] leading-relaxed">
              Pour animated glasses of water, breathe with a blooming lotus flower, drag the moon across a full 0h–12h starry sleep arc, track your book library, and optionally enable a private Cycle Tracker visible only to you.
            </p>
          </div>
        </div>

        {/* Feature E: Finance & Weekly/Monthly Reviews */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-10 items-center">
          <div className="space-y-4">
            <span className="inline-flex items-center gap-1.5 rounded-full bg-[#F2E6CE] px-3 py-1 text-[11px] font-semibold uppercase tracking-[0.12em] text-[#8D5B3E]">
              <Wallet className="w-3.5 h-3.5" /> Money & Story-Card Reviews
            </span>
            <h3 className="font-editorial text-3xl sm:text-4xl font-bold leading-tight">
              Reflect beautifully on every week & month<span className="text-[#C94F32]">.</span>
            </h3>
            <p className="text-[15px] text-[#4E4A40] leading-relaxed">
              Keep spending calm with monthly budgets and savings goals, then close every week or month inside <strong>Review.</strong>—exporting a Strava-style 4:5 keepsake PNG summarizing your rhythm, wins, reading, and sleep.
            </p>
          </div>
          <div className="rounded-[26px] border border-dashed border-[#292A24]/22 bg-[#FBF5EA] p-7 text-center space-y-2 shadow-[0_10px_30px_rgba(41,42,36,0.06)]">
            <Sparkles className="w-5 h-5 text-[#C94F32] mx-auto" />
            <p className="font-editorial text-3xl font-bold">
              A Week Lived<span className="text-[#C94F32]">.</span>
            </p>
            <p className="font-script text-[22px] text-[#4E4A40]">Pause, notice, begin again.</p>
            <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-[#5E594D] pt-2">
              4:5 High-Res PNG Keepsake Card
            </p>
          </div>
        </div>
      </section>

      {/* =====================================================================
          4. PRICING SECTION (One Simple, Honest Card)
      ====================================================================== */}
      <section id="pricing" className="max-w-4xl mx-auto px-5 sm:px-8 py-16 sm:py-24 text-center space-y-8">
        <div className="space-y-3">
          <p className="text-[11px] font-semibold uppercase tracking-[0.18em] text-[#C94F32]">
            Simple, honest pricing
          </p>
          <h2 className="font-editorial text-[34px] sm:text-[46px] font-bold leading-tight">
            Less than the planner you abandoned in February<span className="text-[#C94F32]">.</span>
          </h2>
        </div>

        <div className="relative overflow-hidden rounded-[30px] bg-[#FFFEFB] border border-[#292A24]/14 shadow-[0_18px_50px_rgba(41,42,36,0.08)] p-8 sm:p-11 max-w-xl mx-auto text-left">
          <img
            src="/images/hero-lemons.jpg"
            alt=""
            aria-hidden="true"
            className="pointer-events-none select-none w-32 h-32 object-contain opacity-30 mix-blend-multiply absolute -top-4 -right-4 rotate-12"
          />

          <span className="inline-block rounded-full bg-[#F8EAE4] border border-[#C94F32]/25 px-3.5 py-1 text-[10.5px] font-semibold uppercase tracking-[0.14em] text-[#C94F32]">
            Launch Offer · One-Time Payment
          </span>

          <div className="mt-5 flex items-baseline gap-3">
            <span className="font-editorial text-[54px] font-bold leading-none text-[#292A24]">
              ₹499
            </span>
            <span className="text-lg text-[#9C9486] line-through">₹999</span>
          </div>
          <p className="font-script text-[23px] text-[#4E4A40] mt-1">
            Pay once, yours forever.
          </p>

          <ul className="mt-7 space-y-3">
            {PRICING_FEATURES.map((item) => (
              <li key={item} className="flex items-start gap-2.5 text-[14px] text-[#3B3932]">
                <span className="w-5 h-5 rounded-full bg-[#EAF0EA] text-[#3F5944] flex items-center justify-center shrink-0 mt-0.5">
                  <Check className="w-3 h-3" strokeWidth={2.5} />
                </span>
                {item}
              </li>
            ))}
          </ul>

          <div className="mt-8 space-y-3 text-center">
            <button
              type="button"
              onClick={() => setCheckoutOpen(true)}
              className="w-full py-3.5 rounded-full bg-[#C94F32] text-[#FBF5EA] text-sm font-medium hover:bg-[#AE4127] shadow-[0_8px_22px_rgba(201,79,50,0.28)] transition-colors"
            >
              Buy Now — ₹499
            </button>
            <p className="text-xs text-[#6E685C]">
              Already purchased?{' '}
              <button
                type="button"
                onClick={onSignIn}
                className="font-semibold text-[#292A24] hover:text-[#C94F32] underline underline-offset-2"
              >
                Sign in
              </button>
            </p>
          </div>
        </div>
      </section>

      {/* =====================================================================
          5. FAIR QUESTIONS (Smooth Accordion FAQ)
      ====================================================================== */}
      <section id="faq" className="max-w-3xl mx-auto px-5 sm:px-8 py-14 sm:py-20 space-y-8">
        <div className="text-center space-y-2">
          <p className="text-[11px] font-semibold uppercase tracking-[0.18em] text-[#C94F32]">
            Fair questions
          </p>
          <h2 className="font-editorial text-[34px] sm:text-[42px] font-bold">
            Before you begin<span className="text-[#C94F32]">.</span>
          </h2>
        </div>

        <div className="space-y-3">
          {FAQS.map((item, idx) => {
            const isOpen = openFaq === idx;
            return (
              <div
                key={item.q}
                className="rounded-2xl bg-[#FFFEFB] border border-[#292A24]/12 overflow-hidden transition-shadow hover:shadow-sm"
              >
                <button
                  type="button"
                  onClick={() => setOpenFaq(isOpen ? null : idx)}
                  className="w-full px-6 py-4 flex items-center justify-between gap-4 text-left"
                >
                  <span className="font-editorial text-lg font-semibold text-[#292A24]">
                    {item.q}
                  </span>
                  <ChevronDown
                    className={cn(
                      'w-4 h-4 text-[#6E685C] shrink-0 transition-transform duration-200',
                      isOpen && 'rotate-180 text-[#C94F32]'
                    )}
                  />
                </button>
                <AnimatePresence initial={false}>
                  {isOpen && (
                    <motion.div
                      initial={{ height: 0, opacity: 0 }}
                      animate={{ height: 'auto', opacity: 1 }}
                      exit={{ height: 0, opacity: 0 }}
                      transition={{ duration: 0.2 }}
                      className="overflow-hidden"
                    >
                      <p className="px-6 pb-5 text-[14px] leading-relaxed text-[#5E594D]">
                        {item.a}
                      </p>
                    </motion.div>
                  )}
                </AnimatePresence>
              </div>
            );
          })}
        </div>
      </section>

      {/* =====================================================================
          6. CLEAN EDITORIAL FOOTER
      ====================================================================== */}
      <footer className="border-t border-[#292A24]/12 bg-[#F3E8D4]/55 mt-12">
        <div className="max-w-6xl mx-auto px-5 sm:px-8 py-10 flex flex-col sm:flex-row items-center justify-between gap-6">
          <div className="text-center sm:text-left">
            <p className="font-editorial text-2xl font-bold text-[#292A24]">
              becoming me<span className="text-[#C94F32]">.</span>
            </p>
            <p className="font-script text-[20px] text-[#5E594D]">
              Your life. Your pace. Your becoming.
            </p>
          </div>

          <div className="flex flex-wrap items-center justify-center gap-6 text-[13px] text-[#5E594D]">
            <button type="button" onClick={() => scrollTo('features')} className="hover:text-[#292A24]">Features</button>
            <button type="button" onClick={() => scrollTo('pricing')} className="hover:text-[#292A24]">Pricing</button>
            <button type="button" onClick={() => scrollTo('faq')} className="hover:text-[#292A24]">FAQ</button>
            <button type="button" onClick={() => setPrivacyOpen(true)} className="hover:text-[#292A24]">Privacy</button>
            <button type="button" onClick={onSignIn} className="font-medium text-[#292A24] hover:text-[#C94F32]">Sign In</button>
          </div>
        </div>
      </footer>

      {/* Checkout / Early Access Placeholder Modal (honest — no fake payment!) */}
      <AnimatePresence>
        {checkoutOpen && (
          <div
            className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#292A24]/45 backdrop-blur-[3px]"
            onClick={() => setCheckoutOpen(false)}
          >
            <motion.div
              initial={{ opacity: 0, y: 16, scale: 0.97 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: 10, scale: 0.97 }}
              onClick={(e) => e.stopPropagation()}
              className="w-full max-w-md rounded-[26px] paper-texture border border-[#292A24]/16 p-7 shadow-2xl space-y-5 relative"
            >
              <button
                type="button"
                onClick={() => setCheckoutOpen(false)}
                className="absolute top-5 right-5 p-1.5 rounded-full text-[#5E594D] hover:bg-black/6"
                aria-label="Close checkout modal"
              >
                <X className="w-4 h-4" />
              </button>

              <div className="space-y-1">
                <span className="text-[10.5px] font-semibold uppercase tracking-[0.14em] text-[#C94F32]">
                  Early Access Checkout
                </span>
                <h3 className="font-editorial text-3xl font-bold text-[#292A24]">
                  becoming me<span className="text-[#C94F32]">.</span> — ₹499
                </h3>
                <p className="text-xs text-[#5E594D]">
                  Online checkout is opening shortly. Leave your email for launch access at ₹499, or sign in if you already have an account.
                </p>
              </div>

              {waitlistSent ? (
                <div className="rounded-2xl bg-[#EAF0EA] border border-[#54745A]/25 p-4 text-center space-y-1">
                  <ShieldCheck className="w-6 h-6 text-[#3F5944] mx-auto" />
                  <p className="text-sm font-semibold text-[#292A24]">You're on the list.</p>
                  <p className="text-xs text-[#4E4A40]">We'll notify {waitlistEmail} as soon as checkout goes live.</p>
                </div>
              ) : (
                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    if (waitlistEmail.trim()) setWaitlistSent(true);
                  }}
                  className="space-y-3"
                >
                  <input
                    type="email"
                    required
                    value={waitlistEmail}
                    onChange={(e) => setWaitlistEmail(e.target.value)}
                    placeholder="you@example.com"
                    className="w-full px-4 py-2.5 text-sm editorial-input"
                  />
                  <button
                    type="submit"
                    className="w-full py-2.5 rounded-full bg-[#C94F32] text-[#FBF5EA] text-sm font-medium hover:bg-[#AE4127] shadow-sm"
                  >
                    Reserve ₹499 Launch Access
                  </button>
                </form>
              )}

              <p className="text-center text-xs text-[#6E685C] pt-1 border-t border-[#292A24]/10">
                Already have access?{' '}
                <button
                  type="button"
                  onClick={() => {
                    setCheckoutOpen(false);
                    onSignIn();
                  }}
                  className="font-semibold text-[#292A24] hover:text-[#C94F32] underline underline-offset-2"
                >
                  Sign in
                </button>
              </p>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* Privacy Info Modal */}
      <AnimatePresence>
        {privacyOpen && (
          <div
            className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#292A24]/45 backdrop-blur-[3px]"
            onClick={() => setPrivacyOpen(false)}
          >
            <motion.div
              initial={{ opacity: 0, y: 12, scale: 0.97 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: 8, scale: 0.97 }}
              onClick={(e) => e.stopPropagation()}
              className="w-full max-w-md rounded-[24px] paper-texture border border-[#292A24]/16 p-7 shadow-2xl space-y-3 relative"
            >
              <button
                type="button"
                onClick={() => setPrivacyOpen(false)}
                className="absolute top-5 right-5 p-1.5 rounded-full text-[#5E594D] hover:bg-black/6"
              >
                <X className="w-4 h-4" />
              </button>
              <h3 className="font-editorial text-2xl font-bold">Privacy First.</h3>
              <p className="text-sm text-[#4E4A40] leading-relaxed">
                All personal records—journal entries, notes, vision boards, finances, wellness logs, and optional cycle data—are strictly isolated per authenticated account via Supabase Row Level Security (RLS). We never sell, share, or train models on your personal life data.
              </p>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </div>
  );
};
