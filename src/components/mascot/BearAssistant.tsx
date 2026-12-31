import React, { useEffect, useMemo, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { X, ArrowRight, Droplets, BookOpen, CheckCircle2, Flame, Sparkles, Send } from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { getTodayISO } from '../../utils/format';
import { cn } from '../../utils/cn';

type TeddyPose = 'wave' | 'think' | 'jump' | 'read' | 'sleep' | 'coffee' | 'happy' | 'bye';

const TEDDY_SPRITES: Record<TeddyPose, string> = {
  wave: '/images/teddy/teddy-wave.png',
  think: '/images/teddy/teddy-think.png',
  jump: '/images/teddy/teddy-jump.png',
  read: '/images/teddy/teddy-read.png',
  sleep: '/images/teddy/teddy-sleep.png',
  coffee: '/images/teddy/teddy-coffee.png',
  happy: '/images/teddy/teddy-happy.png',
  bye: '/images/teddy/teddy-bye.png',
};

const QUICK_REACTIONS: { pose: TeddyPose; label: string; line: string }[] = [
  { pose: 'wave', label: 'Wave', line: 'Hey there! Always glad to see you!' },
  { pose: 'jump', label: 'Cheer', line: 'You can do hard things — gently!' },
  { pose: 'coffee', label: 'Break', line: 'Pause for a slow breath and a sip.' },
  { pose: 'read', label: 'Read', line: 'Ten quiet pages count more than you think.' },
];

export const BearAssistant: React.FC = () => {
  const { state, stats, activeRoute, setActiveRoute, addWaterLog, addTask } = useApp();
  const [arrived, setArrived] = useState(false);
  const [open, setOpen] = useState(false);
  const [minimized, setMinimized] = useState(false);
  const [pose, setPose] = useState<TeddyPose>('wave');
  const [bubbleText, setBubbleText] = useState<string | null>(null);
  const [reactionTick, setReactionTick] = useState(0);
  const [celebrateBurst, setCelebrateBurst] = useState(false);
  const [quickTask, setQuickTask] = useState('');
  const quickInputRef = useRef<HTMLInputElement>(null);

  const prevHabitsDoneRef = useRef<number>(stats.habitsCompletedToday);
  const prevTasksDoneRef = useRef<number>(stats.completedTasks);

  const todayISO = getTodayISO();
  const todayWater = useMemo(
    () => state.waterLogs.filter((w) => w.date === todayISO).reduce((s, w) => s + w.amountMl, 0),
    [state.waterLogs, todayISO]
  );

  const nextTask = useMemo(
    () => state.tasks.find((t) => !t.completed && t.dueDate <= todayISO) || state.tasks.find((t) => !t.completed),
    [state.tasks, todayISO]
  );

  const getContextualIdlePose = (): TeddyPose => {
    const h = new Date().getHours();
    if (h >= 22 || h < 5) return 'sleep';
    if (activeRoute === 'library') return 'read';
    if (activeRoute === 'journal' || activeRoute === 'weekly-review') return 'think';
    if (activeRoute === 'wellness') return 'coffee';
    if (stats.habitsCount > 0 && stats.habitsCompletedToday === stats.habitsCount) return 'happy';
    return 'wave';
  };

  // Global Ctrl+K / Cmd+K shortcut to summon Teddy's quick-add panel from any page
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setMinimized(false);
        setArrived(true);
        setOpen((prev) => {
          const next = !prev;
          if (next) {
            setPose('think');
            setBubbleText(null);
            window.setTimeout(() => quickInputRef.current?.focus(), 140);
          }
          return next;
        });
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  // Natural arrival greeting shortly after dashboard loads
  useEffect(() => {
    const tArrive = window.setTimeout(() => {
      setArrived(true);
      setPose('wave');
      setBubbleText(`Hey ${state.profile.firstName}! Good to see you!`);
    }, 650);
    const tHideBubble = window.setTimeout(() => {
      setBubbleText(null);
      setPose(getContextualIdlePose());
    }, 5200);
    return () => {
      window.clearTimeout(tArrive);
      window.clearTimeout(tHideBubble);
    };
  }, []);

  // Page-aware pose change
  useEffect(() => {
    if (!arrived || open) return;
    setPose(getContextualIdlePose());
  }, [activeRoute]);

  // Joyful celebration on habit completion (+ petal sparkle burst when all habits done!)
  useEffect(() => {
    if (stats.habitsCompletedToday > prevHabitsDoneRef.current) {
      const allDone = stats.habitsCount > 0 && stats.habitsCompletedToday === stats.habitsCount;
      setPose(allDone ? 'happy' : 'jump');
      setReactionTick((k) => k + 1);
      setCelebrateBurst(true);
      setBubbleText(allDone ? 'Every habit done! So proud of you!' : 'Yay! You did it!');
      const tBurst = window.setTimeout(() => setCelebrateBurst(false), 1400);
      const tHide = window.setTimeout(() => {
        setBubbleText(null);
        setPose(getContextualIdlePose());
      }, 4200);
      prevHabitsDoneRef.current = stats.habitsCompletedToday;
      return () => {
        window.clearTimeout(tBurst);
        window.clearTimeout(tHide);
      };
    }
    prevHabitsDoneRef.current = stats.habitsCompletedToday;
  }, [stats.habitsCompletedToday, stats.habitsCount]);

  // Warm cheer on task completion
  useEffect(() => {
    if (stats.completedTasks > prevTasksDoneRef.current) {
      setPose('jump');
      setReactionTick((k) => k + 1);
      setBubbleText('One little step at a time!');
      const t = window.setTimeout(() => {
        setBubbleText(null);
        setPose(getContextualIdlePose());
      }, 3600);
      prevTasksDoneRef.current = stats.completedTasks;
      return () => window.clearTimeout(t);
    }
    prevTasksDoneRef.current = stats.completedTasks;
  }, [stats.completedTasks]);

  const handleClosePanel = () => {
    setOpen(false);
    setPose('bye');
    setBubbleText('See you soon!');
    window.setTimeout(() => {
      setBubbleText(null);
      setPose(getContextualIdlePose());
    }, 2100);
  };

  const handleMinimize = () => {
    setOpen(false);
    setPose('bye');
    setBubbleText('See you soon!');
    window.setTimeout(() => {
      setBubbleText(null);
      setMinimized(true);
    }, 900);
  };

  const handleQuickTaskSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!quickTask.trim()) return;
    addTask({
      title: quickTask.trim(),
      dueDate: todayISO,
      priority: 'medium',
      category: 'Personal',
      tags: [],
      listName: 'Personal',
      completed: false,
      subtasks: [],
      recurrence: 'none',
    });
    setQuickTask('');
    setPose('happy');
    setReactionTick((k) => k + 1);
    setBubbleText('Saved to today — nice!');
    window.setTimeout(() => setBubbleText(null), 3200);
  };

  const getPoseMotion = () => {
    switch (pose) {
      case 'jump':
        return {
          animate: { y: [0, -22, 0, -10, 0], rotate: [0, -5, 5, -2, 0], scale: [1, 1.08, 1] },
          transition: { duration: 0.95, ease: 'easeInOut' as const },
        };
      case 'sleep':
        return {
          animate: { y: [0, 2, 0], scaleY: [1, 0.97, 1], scaleX: [1, 1.02, 1] },
          transition: { duration: 3.8, repeat: Infinity, ease: 'easeInOut' as const },
        };
      case 'happy':
        return {
          animate: { y: [0, -8, 0], rotate: [-3, 3, -3] },
          transition: { duration: 1.9, repeat: Infinity, ease: 'easeInOut' as const },
        };
      case 'think':
        return {
          animate: { rotate: [-2, 3, -2], y: [0, -4, 0] },
          transition: { duration: 3.4, repeat: Infinity, ease: 'easeInOut' as const },
        };
      default:
        return {
          animate: { y: [0, -6, 0], rotate: [-2, 2.5, -2] },
          transition: { duration: 3.2, repeat: Infinity, ease: 'easeInOut' as const },
        };
    }
  };

  if (minimized) {
    return (
      <button
        onClick={() => {
          setMinimized(false);
          setPose('wave');
          setBubbleText('Hey! Good to see you again!');
          window.setTimeout(() => {
            setBubbleText(null);
            setPose(getContextualIdlePose());
          }, 3600);
        }}
        className="fixed bottom-[calc(env(safe-area-inset-bottom)+4.75rem)] lg:bottom-4 right-4 z-40 px-3.5 py-2 rounded-full liquid-glass text-xs font-medium text-[#292A24] hover:border-[#C94F32] transition-colors inline-flex items-center gap-1.5"
      >
        <Sparkles className="w-3.5 h-3.5 text-[#C94F32]" /> Call Teddy
      </button>
    );
  }

  return (
    <div className="fixed bottom-[calc(env(safe-area-inset-bottom)+4.75rem)] right-3 sm:right-5 lg:bottom-5 z-40 flex flex-col items-end gap-2 pointer-events-none">
      {/* Interactive Cream Assistant Panel */}
      <AnimatePresence>
        {open && (
          <motion.div
            initial={{ opacity: 0, y: 16, scale: 0.94 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 12, scale: 0.94 }}
            transition={{ type: 'spring', stiffness: 360, damping: 28 }}
            className="pointer-events-auto w-[308px] max-w-[calc(100vw-2rem)] max-h-[calc(100dvh-11rem)] overflow-y-auto rounded-[24px] paper-texture border border-[#292A24]/14 shadow-[0_22px_52px_rgba(41,42,36,0.22)]"
          >
            <div className="p-4 pb-3 bg-[#EFE0C9]/70 border-b border-[#292A24]/10 flex items-center justify-between">
              <div>
                <h3 className="font-editorial text-xl font-bold text-[#292A24] leading-none">
                  Teddy Assistant
                </h3>
                <p className="text-[10.5px] text-[#5E594D] mt-0.5">
                  Press <kbd className="px-1 py-0.5 rounded bg-[#292A24]/8 text-[9.5px]">Ctrl+K</kbd> anytime
                </p>
              </div>
              <button
                onClick={handleClosePanel}
                className="p-1.5 rounded-full text-[#5E594D] hover:bg-[#292A24]/8"
                aria-label="Close panel"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Quick Add Task right inside Teddy */}
            <form onSubmit={handleQuickTaskSubmit} className="p-3 border-b border-[#292A24]/8 flex gap-2">
              <input
                ref={quickInputRef}
                type="text"
                value={quickTask}
                onChange={(e) => setQuickTask(e.target.value)}
                placeholder="Add a quick task for today..."
                className="flex-1 px-3 py-1.5 text-xs editorial-input rounded-full"
              />
              <button
                type="submit"
                className="w-8 h-8 rounded-full bg-[#C94F32] text-white flex items-center justify-center shrink-0 hover:bg-[#AE4127] transition-colors"
                aria-label="Save quick task"
              >
                <Send className="w-3.5 h-3.5" />
              </button>
            </form>

            {/* Next Focus Nudge + Live Habit Bar */}
            <div className="p-3.5 space-y-2.5 border-b border-[#292A24]/8 text-xs">
              {nextTask && (
                <div className="p-2.5 rounded-xl bg-[#F3E8D6]/65 border border-[#292A24]/8">
                  <p className="text-[10px] font-semibold uppercase tracking-wider text-[#C94F32]">Up next</p>
                  <p className="font-medium text-[#292A24] truncate mt-0.5">{nextTask.title}</p>
                </div>
              )}
              <div>
                <div className="flex justify-between mb-1">
                  <span className="text-[#5E594D]">Habits today</span>
                  <span className="font-semibold tabular-nums">
                    {stats.habitsCompletedToday} / {stats.habitsCount}
                  </span>
                </div>
                <div className="h-2 rounded-full bg-[#EAD7BC] overflow-hidden">
                  <div
                    className="h-full rounded-full bg-[#54745A] transition-all duration-500"
                    style={{
                      width: `${stats.habitsCount ? Math.round((stats.habitsCompletedToday / stats.habitsCount) * 100) : 0}%`,
                    }}
                  />
                </div>
              </div>
              {/* Mood / Pose Reaction Pills */}
              <div className="flex gap-1.5 pt-0.5">
                {QUICK_REACTIONS.map((r) => (
                  <button
                    key={r.pose}
                    onClick={() => {
                      setPose(r.pose);
                      setReactionTick((k) => k + 1);
                      setBubbleText(r.line);
                      window.setTimeout(() => setBubbleText(null), 3200);
                    }}
                    className={cn(
                      'flex-1 py-1 rounded-full text-[10.5px] font-medium border transition-colors',
                      pose === r.pose
                        ? 'bg-[#292A24] text-[#F8F0E2] border-[#292A24]'
                        : 'border-[#292A24]/14 text-[#5E594D] hover:bg-[#EAD7BC]/40'
                    )}
                  >
                    {r.label}
                  </button>
                ))}
              </div>
            </div>

            <div className="p-2.5 space-y-0.5">
              <button
                onClick={() => {
                  addWaterLog(250);
                  setPose('happy');
                  setReactionTick((k) => k + 1);
                  setBubbleText('Hydration logged! +250 ml');
                  window.setTimeout(() => setBubbleText(null), 3000);
                }}
                className="w-full flex items-center justify-between px-3 py-2 rounded-xl hover:bg-[#EAD7BC]/45 text-xs"
              >
                <span className="inline-flex items-center gap-2">
                  <Droplets className="w-3.5 h-3.5 text-[#4A86BC]" /> Pour 1 glass ({todayWater} ml)
                </span>
                <ArrowRight className="w-3 h-3 text-[#7E786B]" />
              </button>
              <button
                onClick={() => { setActiveRoute('tasks'); setOpen(false); }}
                className="w-full flex items-center justify-between px-3 py-2 rounded-xl hover:bg-[#EAD7BC]/45 text-xs"
              >
                <span className="inline-flex items-center gap-2">
                  <CheckCircle2 className="w-3.5 h-3.5 text-[#C94F32]" /> Tasks ({stats.completedTasks}/{stats.totalTasks})
                </span>
                <ArrowRight className="w-3 h-3 text-[#7E786B]" />
              </button>
              <button
                onClick={() => { setActiveRoute('activity-xp'); setOpen(false); }}
                className="w-full flex items-center justify-between px-3 py-2 rounded-xl hover:bg-[#EAD7BC]/45 text-xs"
              >
                <span className="inline-flex items-center gap-2">
                  <Flame className="w-3.5 h-3.5 text-[#C28D28]" /> View insights & trophies
                </span>
                <ArrowRight className="w-3 h-3 text-[#7E786B]" />
              </button>
              <button
                onClick={() => { setActiveRoute('journal'); setOpen(false); }}
                className="w-full flex items-center justify-between px-3 py-2 rounded-xl hover:bg-[#EAD7BC]/45 text-xs"
              >
                <span className="inline-flex items-center gap-2">
                  <BookOpen className="w-3.5 h-3.5 text-[#54745A]" /> Open journal
                </span>
                <ArrowRight className="w-3 h-3 text-[#7E786B]" />
              </button>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Living Grounded Teddy + Speech Bubble + Celebration Sparkles */}
      <AnimatePresence>
        {arrived && (
          <motion.div
            initial={{ opacity: 0, y: 60, scale: 0.72 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 40, scale: 0.7 }}
            transition={{ type: 'spring', stiffness: 260, damping: 18 }}
            className="relative flex items-end gap-2"
          >
            <AnimatePresence>
              {bubbleText && !open && (
                <motion.button
                  initial={{ opacity: 0, scale: 0.85, x: 10 }}
                  animate={{ opacity: 1, scale: 1, x: 0 }}
                  exit={{ opacity: 0, scale: 0.85, x: 6 }}
                  onClick={() => {
                    setBubbleText(null);
                    setOpen(true);
                    setPose('wave');
                  }}
                  className="pointer-events-auto mb-16 max-w-[215px] px-4 py-2.5 rounded-[18px] rounded-br-sm bg-[#FBF5EA]/96 backdrop-blur border border-[#292A24]/14 shadow-[0_10px_24px_rgba(72,54,34,0.14)] text-left text-[12px] font-medium text-[#292A24] leading-snug hover:border-[#C94F32]/40 transition-colors"
                >
                  {bubbleText}
                </motion.button>
              )}
            </AnimatePresence>

            <div className="relative flex flex-col items-center">
              {/* Celebration confetti petals */}
              <AnimatePresence>
                {celebrateBurst && (
                  <>
                    {[
                      { x: -34, y: -38, c: '#E8B84C', ch: '✦' },
                      { x: 28, y: -44, c: '#C94F32', ch: '♥' },
                      { x: -12, y: -52, c: '#54745A', ch: '•' },
                      { x: 14, y: -34, c: '#E8B84C', ch: '✦' },
                    ].map((pt, i) => (
                      <motion.span
                        key={`${reactionTick}-${i}`}
                        initial={{ opacity: 0, x: 0, y: 0, scale: 0.3 }}
                        animate={{ opacity: [0, 1, 0], x: pt.x, y: pt.y, scale: [0.5, 1.3, 0.7] }}
                        exit={{ opacity: 0 }}
                        transition={{ duration: 1.25, delay: i * 0.08 }}
                        style={{ color: pt.c }}
                        className="absolute top-6 left-1/2 text-base pointer-events-none select-none z-30"
                      >
                        {pt.ch}
                      </motion.span>
                    ))}
                  </>
                )}
              </AnimatePresence>

              <button
                onClick={handleMinimize}
                title="Say bye to Teddy"
                aria-label="Minimize Teddy"
                className="pointer-events-auto absolute -top-1 right-1 z-20 w-6 h-6 rounded-full bg-[#FBF5EA] border border-[#292A24]/18 text-[#5E594D] hover:text-[#292A24] flex items-center justify-center shadow-sm"
              >
                <X className="w-3 h-3" />
              </button>

              <motion.button
                key={`${pose}-${reactionTick}`}
                onClick={() => {
                  if (open) {
                    handleClosePanel();
                  } else {
                    setBubbleText(null);
                    setPose('happy');
                    setOpen(true);
                  }
                }}
                onDoubleClick={() => {
                  const pick = QUICK_REACTIONS[Math.floor(Math.random() * QUICK_REACTIONS.length)];
                  setPose(pick.pose);
                  setReactionTick((k) => k + 1);
                  setBubbleText(pick.line);
                  window.setTimeout(() => setBubbleText(null), 3200);
                }}
                {...getPoseMotion()}
                whileHover={{ scale: 1.07, rotate: 3 }}
                whileTap={{ scale: 0.93 }}
                title="Click for assistant · Ctrl+K · Double-click to play"
                aria-label="Open Teddy assistant"
                className="pointer-events-auto relative w-[112px] h-[118px] sm:w-[144px] sm:h-[148px] flex items-end justify-center focus:outline-none"
              >
                <AnimatePresence mode="wait">
                  <motion.img
                    key={pose}
                    src={TEDDY_SPRITES[pose]}
                    alt="Teddy assistant"
                    initial={{ opacity: 0, scale: 0.88 }}
                    animate={{ opacity: 1, scale: 1 }}
                    exit={{ opacity: 0, scale: 0.9 }}
                    transition={{ duration: 0.24, ease: 'easeOut' }}
                    className="w-full h-full object-contain select-none drop-shadow-[0_10px_14px_rgba(41,42,36,0.16)]"
                  />
                </AnimatePresence>
              </motion.button>

              <div className="w-20 sm:w-24 h-2.5 rounded-full bg-[#292A24]/14 blur-[5px] -mt-2 pointer-events-none" />
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
};
