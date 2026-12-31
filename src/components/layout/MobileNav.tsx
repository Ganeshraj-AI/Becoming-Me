import React, { useEffect } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import {
  BookOpen,
  Calendar,
  Flame,
  Home,
  MoreHorizontal,
  Plus,
  X,
} from 'lucide-react';
import type { RouteId } from '../../types';
import { NAV_ITEMS } from './Sidebar';
import { cn } from '../../utils/cn';

interface MobileNavProps {
  open: boolean;
  setOpen: (v: boolean) => void;
  activeRoute: RouteId;
  onNavigate: (r: RouteId) => void;
  initials: string;
}

const PRIMARY_TABS: { id: RouteId; label: string; icon: React.ComponentType<{ className?: string }> }[] = [
  { id: 'home', label: 'Home', icon: Home },
  { id: 'habits', label: 'Habits', icon: Flame },
  { id: 'calendar', label: 'Calendar', icon: Calendar },
  { id: 'journal', label: 'Journal', icon: BookOpen },
];

const MORE_ROUTE_IDS = new Set<RouteId>([
  'library',
  'vision-board',
  'notes',
  'finance',
  'weekly-review',
  'tasks',
  'wellness',
  'activity-xp',
  'settings',
]);

const ROUTE_TITLES: Record<RouteId, string> = {
  home: 'Home',
  habits: 'Habits',
  calendar: 'Calendar',
  tasks: 'Tasks',
  journal: 'Journal',
  library: 'Library',
  'vision-board': 'Vision Board',
  notes: 'Notes',
  wellness: 'Wellness',
  finance: 'Finance',
  'weekly-review': 'Reviews',
  'activity-xp': 'Activity & XP',
  settings: 'Settings',
};

export const MobileNav: React.FC<MobileNavProps> = ({
  open,
  setOpen,
  activeRoute,
  onNavigate,
  initials,
}) => {
  const isMoreActive = MORE_ROUTE_IDS.has(activeRoute);
  const moreItems = NAV_ITEMS.filter((item) => MORE_ROUTE_IDS.has(item.id));
  const currentTitle = ROUTE_TITLES[activeRoute] || 'becoming me.';

  useEffect(() => {
    if (!open) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(false);
    };
    window.addEventListener('keydown', onKey);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener('keydown', onKey);
    };
  }, [open, setOpen]);

  return (
    <>
      {/* Compact sticky top app header (mobile/tablet < lg) */}
      <header className="lg:hidden sticky top-0 z-40 flex items-center justify-between px-4 h-14 bg-[#FFFDF9]/92 backdrop-blur-md border-b border-[#EAE2D5]">
        <button
          type="button"
          onClick={() => onNavigate('home')}
          className="font-fraunces text-[22px] font-bold text-[#1B2238] leading-none whitespace-nowrap tracking-tight active:scale-[0.97] transition-transform min-h-[44px] flex items-center"
        >
          {currentTitle}
          <span className="text-[#C84B31]">.</span>
        </button>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => onNavigate('tasks')}
            aria-label="Quick capture task"
            className="w-10 h-10 rounded-full bg-[#C84B31] text-[#FFFDF9] flex items-center justify-center shadow-sm active:scale-[0.94] transition-transform"
          >
            <Plus className="w-5 h-5" />
          </button>
          <button
            type="button"
            onClick={() => onNavigate('settings')}
            aria-label="Account and settings"
            className="w-10 h-10 rounded-full bg-[#F2E6D3] border border-[#1B2238]/15 font-fraunces font-semibold text-sm text-[#1B2238] flex items-center justify-center active:scale-[0.94] transition-transform"
          >
            {initials}
          </button>
        </div>
      </header>

      {/* Sticky floating Bottom Tab Bar (mobile/tablet < lg) */}
      <nav
        aria-label="Primary navigation"
        className="lg:hidden fixed inset-x-0 bottom-0 z-40 bg-[#FFFDF9]/92 backdrop-blur-md border-t border-[#EAE2D5] shadow-[0_-6px_24px_rgba(27,34,56,0.06)] pb-[env(safe-area-inset-bottom)]"
      >
        <div className="grid grid-cols-5 items-center h-16 px-1">
          {PRIMARY_TABS.map((tab) => {
            const Icon = tab.icon;
            const active = activeRoute === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => {
                  setOpen(false);
                  onNavigate(tab.id);
                }}
                className="relative flex flex-col items-center justify-center gap-1 min-h-[44px] h-full active:scale-[0.94] transition-transform"
              >
                <span
                  className={cn(
                    'flex items-center justify-center w-11 h-7 rounded-full transition-colors',
                    active ? 'bg-[#C84B31]/12 text-[#C84B31]' : 'text-[#1B2238]/60'
                  )}
                >
                  <Icon className="w-5 h-5" />
                </span>
                <span
                  className={cn(
                    'text-[10px] leading-none font-medium',
                    active ? 'text-[#C84B31] font-semibold' : 'text-[#1B2238]/60'
                  )}
                >
                  {tab.label}
                </span>
                {active && (
                  <span className="absolute top-1.5 w-1 h-1 rounded-full bg-[#C84B31]" />
                )}
              </button>
            );
          })}

          <button
            type="button"
            onClick={() => setOpen(true)}
            aria-label="More rooms"
            className="relative flex flex-col items-center justify-center gap-1 min-h-[44px] h-full active:scale-[0.94] transition-transform"
          >
            <span
              className={cn(
                'flex items-center justify-center w-11 h-7 rounded-full transition-colors',
                isMoreActive || open ? 'bg-[#C84B31]/12 text-[#C84B31]' : 'text-[#1B2238]/60'
              )}
            >
              <MoreHorizontal className="w-5 h-5" />
            </span>
            <span
              className={cn(
                'text-[10px] leading-none font-medium',
                isMoreActive || open ? 'text-[#C84B31] font-semibold' : 'text-[#1B2238]/60'
              )}
            >
              More
            </span>
            {isMoreActive && !open && (
              <span className="absolute top-1.5 w-1 h-1 rounded-full bg-[#C84B31]" />
            )}
          </button>
        </div>
      </nav>

      {/* Slide-up "More" Bottom Sheet */}
      <AnimatePresence>
        {open && (
          <div className="lg:hidden fixed inset-0 z-50 flex items-end">
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setOpen(false)}
              className="absolute inset-0 bg-[#1B2238]/40 backdrop-blur-[2px]"
            />
            <motion.div
              initial={{ y: '100%' }}
              animate={{ y: 0 }}
              exit={{ y: '100%' }}
              transition={{ type: 'spring', damping: 30, stiffness: 320 }}
              className="relative w-full rounded-t-3xl bg-[#FFFDF9] border-t border-[#EAE2D5] shadow-2xl px-5 pt-3 pb-[calc(env(safe-area-inset-bottom)+1.5rem)] max-h-[82dvh] overflow-y-auto touch-scroll"
            >
              {/* Drag handle bar */}
              <div className="w-10 h-1.5 rounded-full bg-[#1B2238]/15 mx-auto mb-4" />

              <div className="flex items-center justify-between mb-4">
                <div>
                  <h2 className="font-fraunces text-2xl font-bold text-[#1B2238] leading-none">
                    More rooms<span className="text-[#C84B31]">.</span>
                  </h2>
                  <p className="text-xs text-[#1B2238]/55 mt-1">
                    Every corner of your planner, one tap away.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setOpen(false)}
                  aria-label="Close more rooms sheet"
                  className="w-10 h-10 rounded-full bg-[#F4ECE0] text-[#1B2238] flex items-center justify-center active:scale-[0.94] transition-transform"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <div className="grid grid-cols-2 gap-2.5">
                {moreItems.map((item) => {
                  const Icon = item.icon;
                  const active = activeRoute === item.id;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => {
                        onNavigate(item.id);
                        setOpen(false);
                      }}
                      className={cn(
                        'flex items-center gap-3 px-4 py-3.5 min-h-[52px] rounded-2xl border text-left text-sm font-medium transition-all active:scale-[0.97]',
                        active
                          ? 'bg-[#C84B31] text-[#FFFDF9] border-[#C84B31] shadow-sm'
                          : 'bg-[#FBF7F0] text-[#1B2238] border-[#1B2238]/10 hover:border-[#1B2238]/25'
                      )}
                    >
                      <Icon className={cn('w-4 h-4 shrink-0', active ? 'text-[#FFFDF9]' : 'text-[#C84B31]')} />
                      <span className="truncate">{item.label}</span>
                    </button>
                  );
                })}
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </>
  );
};
