import React, { useEffect, useMemo, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { ArrowRight, Check, RotateCcw, Sparkles, X } from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { getTodayISO, uid } from '../../utils/format';
import { loadWaterSettings } from '../../utils/waterSettings';
import {
  CAPTURE_TYPE_META,
  describeParsedItem,
  formatCurrencyCompact,
  parseQuickCaptureChat,
  type ChatCaptureType,
  type ParsedChatItem,
} from '../../utils/quickCaptureParser';
import type { RouteId } from '../../types';
import { cn } from '../../utils/cn';

interface ExecutedAction {
  id: string;
  label: string;
  emoji: string;
  badgeClass: string;
  route: RouteId;
  routeLabel: string;
  undo: () => void;
}

interface ChatTurn {
  id: string;
  raw: string;
  actions: ExecutedAction[];
  undone?: boolean;
}

interface QuickCaptureChatProps {
  open: boolean;
  initialInput?: string;
  onClose: () => void;
  onInitialConsumed?: () => void;
}

const GUIDE_CARDS: { emoji: string; title: string; subtitle: string; sample: string; bg: string }[] = [
  {
    emoji: '☕',
    title: 'Spent on something?',
    subtitle: "try 'coffee 20'",
    sample: 'coffee 20',
    bg: 'bg-[#FDF6EE] hover:bg-[#F7EAE0]',
  },
  {
    emoji: '💧',
    title: 'Quick wellness?',
    subtitle: "try '2 glasses water, slept 7.5h'",
    sample: '2 glasses water, slept 7.5h',
    bg: 'bg-[#F0F7FD] hover:bg-[#E4F0FA]',
  },
  {
    emoji: '📅',
    title: 'Plan ahead?',
    subtitle: "try 'gym tomorrow at 7am'",
    sample: 'gym tomorrow at 7am',
    bg: 'bg-[#F2F6F1] hover:bg-[#E6EFE4]',
  },
  {
    emoji: '📖',
    title: 'Tiny win?',
    subtitle: "try 'read 15 pages, done meditation'",
    sample: 'read 15 pages, done meditation',
    bg: 'bg-[#FCF7E8] hover:bg-[#F6ECD2]',
  },
];

const ALL_TYPES: ChatCaptureType[] = [
  'expense',
  'income',
  'event',
  'task',
  'water',
  'sleep',
  'note',
  'habit',
  'reading',
];

const SeedlingDoodle: React.FC = () => (
  <svg viewBox="0 0 28 28" className="w-7 h-7 shrink-0 text-[#607A56]" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <path d="M14 23V12" />
    <path d="M14 14C14 9.5 10.5 6.5 5.5 6.5C5.5 11.5 8.5 14.5 14 14Z" fill="#607A56" fillOpacity="0.16" />
    <path d="M14 12.5C14 8.5 17 5.5 22 5.5C22 10 19 13 14 12.5Z" fill="#607A56" fillOpacity="0.22" />
    <path d="M10.5 23.5C12 22.8 16 22.8 17.5 23.5" opacity="0.55" />
    <circle cx="20" cy="18.5" r="0.9" fill="#E8B858" stroke="none" />
  </svg>
);

export const QuickCaptureChat: React.FC<QuickCaptureChatProps> = ({
  open,
  initialInput = '',
  onClose,
  onInitialConsumed,
}) => {
  const {
    state,
    setActiveRoute,
    addTask,
    deleteTask,
    addEvent,
    deleteEvent,
    addTransaction,
    deleteTransaction,
    addNote,
    deleteNote,
    addHabit,
    deleteHabit,
    toggleHabitLog,
    addWaterLog,
    deleteWaterLog,
    saveSleepLog,
    logReadingSession,
    updateBook,
    notify,
  } = useApp();

  const [input, setInput] = useState('');
  const [typeOverrides, setTypeOverrides] = useState<Record<number, ChatCaptureType>>({});
  const [removedIndices, setRemovedIndices] = useState<Set<number>>(new Set());
  const [lastTurn, setLastTurn] = useState<ChatTurn | null>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const currency = state.profile.currency;

  const glassSizeMl = useMemo(
    () => loadWaterSettings(state.profile.email).glassSizeMl,
    [state.profile.email, open]
  );

  useEffect(() => {
    if (!open) return;
    if (initialInput.trim()) {
      setInput(initialInput);
      onInitialConsumed?.();
    }
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const focusTimer = window.setTimeout(() => inputRef.current?.focus(), 140);
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => {
      window.clearTimeout(focusTimer);
      document.body.style.overflow = prevOverflow;
      window.removeEventListener('keydown', onKey);
    };
  }, [open, initialInput, onClose, onInitialConsumed]);

  const rawParsed = useMemo(
    () => parseQuickCaptureChat(input, state.habits, glassSizeMl),
    [input, state.habits, glassSizeMl]
  );

  const previewItems = useMemo(() => {
    return rawParsed
      .map((item, idx) => {
        if (removedIndices.has(idx)) return null;
        const override = typeOverrides[idx];
        if (!override || override === item.type) return { item, idx };
        const meta = CAPTURE_TYPE_META[override];
        return { item: { ...item, type: override, route: meta.route }, idx };
      })
      .filter((x): x is { item: ParsedChatItem; idx: number } => Boolean(x));
  }, [rawParsed, typeOverrides, removedIndices]);

  const handleInputChange = (val: string) => {
    setInput(val);
    setTypeOverrides({});
    setRemovedIndices(new Set());
  };

  const executeItem = (item: ParsedChatItem): ExecutedAction => {
    const today = getTodayISO();
    const meta = CAPTURE_TYPE_META[item.type];

    switch (item.type) {
      case 'expense': {
        const amt = item.amount ?? 0;
        const created = addTransaction({
          title: item.title,
          type: 'expense',
          amount: amt,
          category: item.category || 'Other',
          date: item.date,
          paymentMethod: 'UPI',
          recurring: false,
        });
        return {
          id: uid('act'),
          emoji: meta.emoji,
          badgeClass: meta.badgeClass,
          label: `Finance • ${item.title} • ${formatCurrencyCompact(amt, currency)}`,
          route: 'finance',
          routeLabel: meta.routeLabel,
          undo: () => deleteTransaction(created.id),
        };
      }
      case 'income': {
        const amt = item.amount ?? 0;
        const created = addTransaction({
          title: item.title,
          type: 'income',
          amount: amt,
          category: 'Income',
          date: item.date,
          paymentMethod: 'Bank',
          recurring: false,
        });
        return {
          id: uid('act'),
          emoji: meta.emoji,
          badgeClass: meta.badgeClass,
          label: `Income • ${item.title} • +${formatCurrencyCompact(amt, currency)}`,
          route: 'finance',
          routeLabel: meta.routeLabel,
          undo: () => deleteTransaction(created.id),
        };
      }
      case 'event': {
        const created = addEvent({
          title: item.title,
          date: item.date,
          startTime: item.startTime || '09:00',
          endTime: item.endTime || '10:00',
          category: (item.category as 'Personal' | 'Work' | 'Health' | 'Social' | 'Learning' | 'Routine' | 'Travel') || 'Personal',
          color: '#607A56',
          recurrence: 'none',
        });
        return {
          id: uid('act'),
          emoji: meta.emoji,
          badgeClass: meta.badgeClass,
          label: `Calendar • ${item.title} (${item.dateLabel})`,
          route: 'calendar',
          routeLabel: meta.routeLabel,
          undo: () => deleteEvent(created.id),
        };
      }
      case 'water': {
        const ml = item.waterMl ?? glassSizeMl;
        const glasses = item.waterGlasses ?? Math.max(1, Math.round(ml / Math.max(50, glassSizeMl)));
        const prevIds = new Set(state.waterLogs.map((w) => w.id));
        addWaterLog(ml);
        return {
          id: uid('act'),
          emoji: meta.emoji,
          badgeClass: meta.badgeClass,
          label: `Hydration • ${glasses} ${glasses === 1 ? 'glass' : 'glasses'} (${ml}ml)`,
          route: 'wellness',
          routeLabel: meta.routeLabel,
          undo: () => {
            const added = state.waterLogs.find((w) => w.date === today && w.amountMl === ml && !prevIds.has(w.id));
            if (added) deleteWaterLog(added.id);
            else notify('Undo water in Wellness', 'Open Wellness to remove the latest entry.', 'info');
          },
        };
      }
      case 'sleep': {
        const hours = item.sleepHours ?? 7;
        const prevSleep = state.sleepLogs.find((s) => s.date === item.date);
        saveSleepLog('23:00', '06:30', Math.round(hours * 60), 4, item.date);
        return {
          id: uid('act'),
          emoji: meta.emoji,
          badgeClass: meta.badgeClass,
          label: `Sleep • ${hours}h`,
          route: 'wellness',
          routeLabel: meta.routeLabel,
          undo: () => {
            if (prevSleep) {
              saveSleepLog(prevSleep.bedTime, prevSleep.wakeTime, prevSleep.durationMinutes, prevSleep.quality, prevSleep.date);
            } else {
              notify('Sleep updated', 'Adjust it anytime in Wellness.', 'info');
            }
          },
        };
      }
      case 'note': {
        const created = addNote({
          title: item.title,
          content: item.title,
          category: 'General',
          tags: [],
          pinned: false,
          archived: false,
          color: '#FBF5EA',
        });
        return {
          id: uid('act'),
          emoji: meta.emoji,
          badgeClass: meta.badgeClass,
          label: `Note • ${item.title}`,
          route: 'notes',
          routeLabel: meta.routeLabel,
          undo: () => deleteNote(created.id),
        };
      }
      case 'habit': {
        if (item.habitId) {
          const habit = state.habits.find((h) => h.id === item.habitId);
          const alreadyDone = Boolean(habit?.logs[today]);
          if (!alreadyDone) toggleHabitLog(item.habitId, today);
          return {
            id: uid('act'),
            emoji: meta.emoji,
            badgeClass: meta.badgeClass,
            label: alreadyDone ? `Habit • ${item.title} (already done)` : `Habit • ${item.title} checked`,
            route: 'habits',
            routeLabel: meta.routeLabel,
            undo: () => {
              if (!alreadyDone && item.habitId) toggleHabitLog(item.habitId, today);
            },
          };
        }
        const created = addHabit({
          title: item.title,
          category: 'Wellness',
          color: '#607A56',
          scheduleType: 'daily',
          targetDays: [0, 1, 2, 3, 4, 5, 6],
          archived: false,
        });
        return {
          id: uid('act'),
          emoji: meta.emoji,
          badgeClass: meta.badgeClass,
          label: `Habit • added "${item.title}"`,
          route: 'habits',
          routeLabel: meta.routeLabel,
          undo: () => deleteHabit(created.id),
        };
      }
      case 'reading': {
        const pages = item.pages ?? 10;
        const activeBook = state.books.find((b) => b.status === 'reading');
        if (!activeBook) {
          const created = addNote({
            title: `Reading log: ${pages} pages`,
            content: item.raw,
            category: 'Reading',
            tags: ['reading'],
            pinned: false,
            archived: false,
            color: '#FBF5EA',
          });
          return {
            id: uid('act'),
            emoji: meta.emoji,
            badgeClass: meta.badgeClass,
            label: `Library • saved ${pages} pages note`,
            route: 'library',
            routeLabel: meta.routeLabel,
            undo: () => deleteNote(created.id),
          };
        }
        const prevPage = activeBook.currentPage;
        const prevStatus = activeBook.status;
        logReadingSession(activeBook.id, pages);
        return {
          id: uid('act'),
          emoji: meta.emoji,
          badgeClass: meta.badgeClass,
          label: `Library • +${pages} pages in "${activeBook.title}"`,
          route: 'library',
          routeLabel: meta.routeLabel,
          undo: () => updateBook(activeBook.id, { currentPage: prevPage, status: prevStatus }),
        };
      }
      case 'task':
      default: {
        const created = addTask({
          title: item.title,
          dueDate: item.date,
          priority: 'medium',
          category: 'Personal',
          tags: [],
          listName: 'Personal',
          completed: false,
          isFocusPriority: item.date === today,
          subtasks: [],
          recurrence: 'none',
        });
        return {
          id: uid('act'),
          emoji: meta.emoji,
          badgeClass: meta.badgeClass,
          label: `Task • ${item.title} (${item.dateLabel})`,
          route: 'tasks',
          routeLabel: meta.routeLabel,
          undo: () => deleteTask(created.id),
        };
      }
    }
  };

  const handleSend = (e: React.FormEvent) => {
    e.preventDefault();
    if (!input.trim() || previewItems.length === 0) return;

    try {
      navigator.vibrate?.(10);
    } catch {
      // ignore unsupported environments
    }

    const actions = previewItems.map(({ item }) => executeItem(item));
    setLastTurn({ id: uid('turn'), raw: input.trim(), actions });
    handleInputChange('');
  };

  const handleUndo = () => {
    if (!lastTurn || lastTurn.undone) return;
    lastTurn.actions.forEach((a) => a.undo());
    setLastTurn((prev) => (prev ? { ...prev, undone: true } : null));
    notify('Undone', 'Rolled back your last Pocket Desk capture.', 'info');
  };

  const showGuide = !lastTurn && input.trim().length < 4;

  return (
    <AnimatePresence>
      {open && (
        <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center sm:p-6 pb-[calc(env(safe-area-inset-bottom)+4rem)] sm:pb-6">
          {/* Warm blurred backdrop */}
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={onClose}
            className="absolute inset-0 bg-[#292A24]/20 backdrop-blur-[4px]"
          />

          {/* Morphing Pocket Desk Card */}
          <motion.div
            layoutId="quick-capture-shell"
            transition={{ type: 'spring', stiffness: 320, damping: 28 }}
            role="dialog"
            aria-modal="true"
            aria-label="Pocket Desk Quick Capture"
            className="relative w-full max-w-[660px] bg-[#FDFBF7] border border-[#EAE4D8] rounded-t-[28px] sm:rounded-[28px] shadow-[0_24px_64px_rgba(41,42,36,0.18)] overflow-hidden flex flex-col max-h-[82dvh]"
          >
            {/* Header */}
            <div className="flex items-start justify-between gap-3 px-6 pt-6 pb-4">
              <div className="flex items-start gap-2.5 min-w-0">
                <SeedlingDoodle />
                <div className="min-w-0">
                  <h2 className="font-editorial text-[26px] sm:text-[30px] font-bold text-[#292A24] leading-none tracking-tight">
                    what&apos;s on your mind?
                  </h2>
                  <p className="font-script text-[20px] text-[#6E685C] leading-none mt-1">
                    jot anything — every word has value
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-2 shrink-0 pt-0.5">
                <span className="hidden sm:inline-flex items-center gap-1.5 text-[11px] text-[#7E786B]">
                  <kbd className="px-2 py-0.5 rounded-md bg-[#F3EFE6] border border-[#E2DACB] text-[10.5px] font-semibold text-[#5E594D] shadow-xs">
                    Esc
                  </kbd>
                  to close
                </span>
                <button
                  type="button"
                  onClick={onClose}
                  aria-label="Close Pocket Desk"
                  className="w-8 h-8 rounded-full hover:bg-[#292A24]/8 flex items-center justify-center text-[#5E594D] hover:text-[#292A24] transition-colors cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>

            {/* Scrollable Body: Celebration / Live Pills / Guide */}
            <div className="flex-1 overflow-y-auto touch-scroll px-6 pb-4 space-y-4">
              {/* Celebratory Confirmation State */}
              <AnimatePresence mode="wait">
                {lastTurn && (
                  <motion.div
                    key={lastTurn.id}
                    initial={{ opacity: 0, y: 8 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: -6 }}
                    className="space-y-2.5"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <p className="text-[13px] font-semibold text-[#292A24]">
                        {lastTurn.undone
                          ? 'Batch undone.'
                          : `All tucked away — ${lastTurn.actions.length} ${lastTurn.actions.length === 1 ? 'thing' : 'things'} updated!`}
                      </p>
                      {!lastTurn.undone && (
                        <button
                          type="button"
                          onClick={handleUndo}
                          className="inline-flex items-center gap-1 text-xs font-medium text-[#7E786B] hover:text-[#D96B43] transition-colors cursor-pointer"
                        >
                          <RotateCcw className="w-3.5 h-3.5" /> Undo
                        </button>
                      )}
                    </div>

                    <div className="flex flex-wrap gap-2">
                      {lastTurn.actions.map((act) => (
                        <button
                          key={act.id}
                          type="button"
                          onClick={() => {
                            setActiveRoute(act.route);
                            onClose();
                          }}
                          className={cn(
                            'inline-flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-xs font-medium transition-all cursor-pointer',
                            lastTurn.undone
                              ? 'border-[#292A24]/12 text-[#7E786B] line-through bg-[#F3EFE6]/60'
                              : act.badgeClass
                          )}
                        >
                          <span aria-hidden="true">{act.emoji}</span>
                          <span>{act.label}</span>
                          {!lastTurn.undone && (
                            <span className="inline-flex items-center gap-0.5 text-[10.5px] opacity-80 ml-0.5">
                              <Check className="w-3 h-3" /> {act.routeLabel} →
                            </span>
                          )}
                        </button>
                      ))}
                    </div>
                  </motion.div>
                )}
              </AnimatePresence>

              {/* Live Word-by-Word Preview Pills */}
              {previewItems.length > 0 && (
                <div className="space-y-2">
                  <p className="text-[13px] font-semibold text-[#292A24]">
                    I&apos;ll neatly tuck this away:
                  </p>
                  <div className="flex flex-wrap gap-2">
                    <AnimatePresence mode="popLayout">
                      {previewItems.map(({ item, idx }) => {
                        const meta = CAPTURE_TYPE_META[item.type];
                        return (
                          <motion.div
                            key={`${idx}-${item.type}`}
                            layout
                            initial={{ opacity: 0, scale: 0.9, y: 6 }}
                            animate={{ opacity: 1, scale: 1, y: 0 }}
                            exit={{ opacity: 0, scale: 0.9 }}
                            transition={{ duration: 0.16 }}
                            className={cn(
                              'inline-flex items-center gap-1.5 rounded-full border pl-3 pr-1.5 py-1.5 text-xs font-medium',
                              meta.badgeClass
                            )}
                          >
                            <span aria-hidden="true">{meta.emoji}</span>
                            <select
                              value={item.type}
                              onChange={(e) =>
                                setTypeOverrides((prev) => ({
                                  ...prev,
                                  [idx]: e.target.value as ChatCaptureType,
                                }))
                              }
                              aria-label="Change capture type"
                              className="bg-transparent font-semibold text-xs focus:outline-none cursor-pointer"
                            >
                              {ALL_TYPES.map((t) => (
                                <option key={t} value={t}>
                                  {CAPTURE_TYPE_META[t].label}
                                </option>
                              ))}
                            </select>
                            <span className="opacity-65">•</span>
                            <span className="truncate max-w-[190px]">
                              {describeParsedItem(item, currency)}
                            </span>
                            <button
                              type="button"
                              onClick={() =>
                                setRemovedIndices((prev) => {
                                  const next = new Set(prev);
                                  next.add(idx);
                                  return next;
                                })
                              }
                              aria-label="Dismiss item"
                              className="p-0.5 rounded-full hover:bg-black/10 transition-colors cursor-pointer"
                            >
                              <X className="w-3 h-3" />
                            </button>
                          </motion.div>
                        );
                      })}
                    </AnimatePresence>
                  </div>
                </div>
              )}

              {/* HOW TO WRITE — 4 Pastel Example Cards */}
              {showGuide && (
                <div className="rounded-2xl bg-[#F5F1E8]/80 border border-[#EAE4D8] p-4 space-y-2.5">
                  <div className="flex items-baseline justify-between gap-2 px-0.5">
                    <span className="text-[10.5px] font-semibold uppercase tracking-[0.14em] text-[#6E685C]">
                      How to write
                    </span>
                    <span className="font-script text-[17px] text-[#7E786B]">
                      tap a card to fill
                    </span>
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                    {GUIDE_CARDS.map((card) => (
                      <button
                        key={card.title}
                        type="button"
                        onClick={() => {
                          handleInputChange(card.sample);
                          inputRef.current?.focus();
                        }}
                        className={cn(
                          'flex items-start gap-2.5 rounded-xl border border-[#292A24]/8 px-3.5 py-2.5 text-left transition-colors cursor-pointer',
                          card.bg
                        )}
                      >
                        <span className="text-lg leading-none pt-0.5 shrink-0" aria-hidden="true">
                          {card.emoji}
                        </span>
                        <div className="min-w-0">
                          <p className="text-xs font-semibold text-[#292A24] leading-snug">
                            {card.title}
                          </p>
                          <p className="text-[11px] text-[#6E685C] leading-snug mt-0.5 truncate">
                            {card.subtitle}
                          </p>
                        </div>
                      </button>
                    ))}
                  </div>
                </div>
              )}
            </div>

            {/* Bottom Input Field */}
            <div className="px-6 pt-1 pb-5 space-y-2">
              <form
                onSubmit={handleSend}
                className="flex items-center gap-2 rounded-2xl bg-white border border-[#EAE4D8] px-3.5 py-2 shadow-[0_2px_10px_rgba(41,42,36,0.04)] focus-within:border-[#607A56]/60 focus-within:ring-4 focus-within:ring-[#607A56]/10 transition-all"
              >
                <Sparkles className="w-4 h-4 text-[#D96B43] shrink-0" />
                <input
                  ref={inputRef}
                  type="text"
                  value={input}
                  onChange={(e) => handleInputChange(e.target.value)}
                  placeholder="coffee 20, 2 glasses water, gym tomorrow 7am, read 15 pages"
                  className="flex-1 bg-transparent text-[16px] sm:text-[14px] text-[#292A24] placeholder:text-[#8E877A] focus:outline-none min-w-0"
                />
                <button
                  type="submit"
                  disabled={!input.trim() || previewItems.length === 0}
                  title="Save to your day"
                  aria-label="Save to your day"
                  className="w-9 h-9 rounded-xl bg-[#4E3B2E] text-[#FDFBF7] flex items-center justify-center shrink-0 hover:bg-[#D96B43] transition-colors disabled:opacity-35 disabled:cursor-not-allowed cursor-pointer"
                >
                  <ArrowRight className="w-4 h-4" />
                </button>
              </form>
              <p className="text-center font-sans text-[11px] italic text-[#7E786B]">
                All items instantly updated across your planner · Tap any pill to edit type
              </p>
            </div>
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
};
