import React, { useEffect, useMemo, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { ArrowLeft, ArrowRight, Check, RotateCcw, Sparkles, X } from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { getTodayISO, uid } from '../../utils/format';
import { loadWaterSettings } from '../../utils/waterSettings';
import {
  CAPTURE_TYPE_META,
  EXAMPLE_CHIPS,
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
  const [history, setHistory] = useState<ChatTurn[]>([]);
  const inputRef = useRef<HTMLInputElement>(null);
  const scrollEndRef = useRef<HTMLDivElement>(null);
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
    const focusTimer = window.setTimeout(() => inputRef.current?.focus(), 120);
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

  useEffect(() => {
    scrollEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [history.length]);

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
        return {
          item: { ...item, type: override, route: meta.route },
          idx,
        };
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
          label: `Added ${formatCurrencyCompact(amt, currency)} "${item.title}" to Finance`,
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
          label: `Logged +${formatCurrencyCompact(amt, currency)} income ("${item.title}")`,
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
          color: '#5C7B8E',
          recurrence: 'none',
        });
        return {
          id: uid('act'),
          label: `Scheduled "${item.title}" (${item.dateLabel})`,
          route: 'calendar',
          routeLabel: meta.routeLabel,
          undo: () => deleteEvent(created.id),
        };
      }
      case 'water': {
        const ml = item.waterMl ?? glassSizeMl;
        const prevIds = new Set(state.waterLogs.map((w) => w.id));
        addWaterLog(ml);
        return {
          id: uid('act'),
          label: `Logged ${ml} ml water`,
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
        const mins = Math.round(hours * 60);
        const prevSleep = state.sleepLogs.find((s) => s.date === item.date);
        saveSleepLog('23:00', '06:30', mins, 4, item.date);
        return {
          id: uid('act'),
          label: `Logged ${hours}h sleep`,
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
          label: `Saved note "${item.title}"`,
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
            label: alreadyDone
              ? `"${item.title}" was already checked today`
              : `Checked off habit "${item.title}"`,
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
          color: '#54745A',
          scheduleType: 'daily',
          targetDays: [0, 1, 2, 3, 4, 5, 6],
          archived: false,
        });
        return {
          id: uid('act'),
          label: `Added habit "${item.title}"`,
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
            label: `No active book yet — saved ${pages} pages as a note`,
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
          label: `Logged +${pages} pages in "${activeBook.title}"`,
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
          label: `Added task "${item.title}" (${item.dateLabel})`,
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

    const actions = previewItems.map(({ item }) => executeItem(item));
    setHistory((prev) => [
      ...prev,
      {
        id: uid('turn'),
        raw: input.trim(),
        actions,
      },
    ]);
    handleInputChange('');
  };

  const handleUndoTurn = (turnId: string) => {
    const turn = history.find((t) => t.id === turnId);
    if (!turn || turn.undone) return;
    turn.actions.forEach((a) => a.undo());
    setHistory((prev) => prev.map((t) => (t.id === turnId ? { ...t, undone: true } : t)));
    notify('Undone', 'Reversed the last quick capture turn.', 'info');
  };

  return (
    <AnimatePresence>
      {open && (
        <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center sm:p-5">
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={onClose}
            className="absolute inset-0 bg-[#292A24]/45 backdrop-blur-[3px]"
          />

          <motion.div
            initial={{ opacity: 0, y: 40, scale: 0.98 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 40, scale: 0.98 }}
            transition={{ type: 'spring', stiffness: 360, damping: 32 }}
            role="dialog"
            aria-modal="true"
            aria-label="Quick Capture Command Chat"
            className="relative w-full max-w-2xl h-[92dvh] sm:h-[82dvh] paper-texture rounded-t-3xl sm:rounded-[28px] border-t border-x sm:border border-[#292A24]/16 shadow-[0_28px_70px_rgba(41,42,36,0.28)] flex flex-col overflow-hidden"
          >
            {/* Header */}
            <div className="shrink-0 flex items-center justify-between gap-3 px-4 sm:px-6 py-4 border-b border-[#292A24]/10 bg-[#F3E8D6]/80">
              <div className="flex items-center gap-3 min-w-0">
                <button
                  type="button"
                  onClick={onClose}
                  aria-label="Back to Home"
                  className="w-9 h-9 rounded-full bg-[#FBF5EA] border border-[#292A24]/14 flex items-center justify-center text-[#292A24] hover:border-[#C94F32] transition-colors shrink-0"
                >
                  <ArrowLeft className="w-4 h-4" />
                </button>
                <div className="min-w-0">
                  <h2 className="font-editorial text-2xl font-bold text-[#292A24] leading-none flex items-center gap-1.5">
                    <Sparkles className="w-4 h-4 text-[#C94F32] fill-[#C94F32]" />
                    Quick Capture<span className="text-[#C94F32]">.</span>
                  </h2>
                  <p className="font-script text-[18px] text-[#5E594D] leading-none mt-1 truncate">
                    Write naturally — every word finds its room.
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={onClose}
                aria-label="Close Quick Capture"
                className="w-9 h-9 rounded-full hover:bg-[#292A24]/8 flex items-center justify-center text-[#5E594D] hover:text-[#292A24] transition-colors shrink-0"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Chat / Onboarding Body */}
            <div className="flex-1 overflow-y-auto touch-scroll px-4 sm:px-6 py-5 space-y-4">
              {history.length === 0 ? (
                <div className="space-y-4">
                  <div className="rounded-2xl bg-[#FBF5EA]/90 border border-[#292A24]/12 p-4 sm:p-5 space-y-3">
                    <div className="flex items-center justify-between gap-2">
                      <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-[#C94F32]">
                        How to write
                      </p>
                      <span className="text-[11px] text-[#7E786B]">Tap any chip to try</span>
                    </div>
                    <div className="flex flex-wrap gap-2">
                      {EXAMPLE_CHIPS.map((chip) => (
                        <button
                          key={chip.text}
                          type="button"
                          onClick={() => {
                            handleInputChange(chip.text);
                            inputRef.current?.focus();
                          }}
                          className="inline-flex items-center gap-1.5 rounded-full bg-[#F3E8D6]/80 hover:bg-[#EAD7BC] border border-[#292A24]/12 px-3 py-1.5 text-xs text-[#292A24] transition-colors"
                        >
                          <span className="font-medium">{chip.text}</span>
                          <span className="text-[10px] text-[#7E786B]">→ {chip.target}</span>
                        </button>
                      ))}
                    </div>
                    <p className="text-[11.5px] text-[#5E594D] pt-1 border-t border-dashed border-[#292A24]/12">
                      Chain multiple items with commas or <strong>and</strong> — e.g.{' '}
                      <button
                        type="button"
                        onClick={() => {
                          handleInputChange('coffee 20, 2 glasses water, gym tomorrow at 7am');
                          inputRef.current?.focus();
                        }}
                        className="underline text-[#C94F32] font-medium"
                      >
                        coffee 20, 2 glasses water, gym tomorrow at 7am
                      </button>
                    </p>
                  </div>
                </div>
              ) : (
                history.map((turn) => (
                  <div key={turn.id} className="space-y-2.5">
                    {/* User message bubble */}
                    <div className="flex justify-end">
                      <div className="max-w-[85%] rounded-2xl rounded-tr-sm bg-[#292A24] text-[#F8F0E2] px-4 py-2.5 text-sm shadow-sm">
                        {turn.raw}
                      </div>
                    </div>

                    {/* Confirmation reply bubble */}
                    <div className="flex justify-start">
                      <div className="max-w-[92%] rounded-2xl rounded-tl-sm bg-[#FBF5EA] border border-[#292A24]/12 px-4 py-3 space-y-2 shadow-xs">
                        <div className="flex flex-wrap gap-2">
                          {turn.actions.map((act) => (
                            <button
                              key={act.id}
                              type="button"
                              onClick={() => {
                                setActiveRoute(act.route);
                                onClose();
                              }}
                              className={cn(
                                'inline-flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-xs font-medium text-left transition-colors',
                                turn.undone
                                  ? 'border-[#292A24]/12 text-[#7E786B] line-through bg-[#F3E8D6]/40'
                                  : 'border-[#54745A]/30 bg-[#E7EFE8]/75 text-[#2C4530] hover:bg-[#D9E7DB]'
                              )}
                            >
                              <Check className="w-3.5 h-3.5 shrink-0" />
                              <span>{act.label}</span>
                              {!turn.undone && (
                                <span className="text-[10.5px] opacity-75">→ {act.routeLabel}</span>
                              )}
                            </button>
                          ))}
                        </div>
                        {!turn.undone ? (
                          <button
                            type="button"
                            onClick={() => handleUndoTurn(turn.id)}
                            className="inline-flex items-center gap-1 text-[11px] font-medium text-[#7E786B] hover:text-[#C94F32] transition-colors"
                          >
                            <RotateCcw className="w-3 h-3" /> Undo
                          </button>
                        ) : (
                          <p className="text-[11px] text-[#7E786B] italic">Undone</p>
                        )}
                      </div>
                    </div>
                  </div>
                ))
              )}
              <div ref={scrollEndRef} />
            </div>

            {/* Live Word-by-Word Preview Chips + Sticky Input */}
            <div className="shrink-0 border-t border-[#292A24]/10 bg-[#F3E8D6]/85 px-4 sm:px-5 pt-3 pb-[calc(env(safe-area-inset-bottom)+1rem)] sm:pb-4 space-y-2.5">
              {previewItems.length > 0 && (
                <div className="flex flex-wrap gap-2 max-h-28 overflow-y-auto">
                  {previewItems.map(({ item, idx }) => {
                    const meta = CAPTURE_TYPE_META[item.type];
                    return (
                      <div
                        key={idx}
                        className={cn(
                          'inline-flex items-center gap-1.5 rounded-full border pl-2.5 pr-1.5 py-1 text-[11.5px] font-medium',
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
                          className="bg-transparent font-semibold text-[11px] focus:outline-none cursor-pointer"
                        >
                          {ALL_TYPES.map((t) => (
                            <option key={t} value={t}>
                              {CAPTURE_TYPE_META[t].label}
                            </option>
                          ))}
                        </select>
                        <span className="opacity-70">•</span>
                        <span className="truncate max-w-[160px]">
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
                          aria-label="Remove parsed item"
                          className="p-0.5 rounded-full hover:bg-black/10"
                        >
                          <X className="w-3 h-3" />
                        </button>
                      </div>
                    );
                  })}
                </div>
              )}

              <form
                onSubmit={handleSend}
                className="flex items-center gap-2.5 rounded-full bg-[#FBF5EA] border border-[#292A24]/18 px-4 py-2 focus-within:border-[#C94F32] focus-within:ring-4 focus-within:ring-[#C94F32]/10 transition-all"
              >
                <Sparkles className="w-4 h-4 text-[#C94F32] shrink-0" />
                <input
                  ref={inputRef}
                  type="text"
                  value={input}
                  onChange={(e) => handleInputChange(e.target.value)}
                  placeholder='Try "coffee 20, 2 glasses water, gym tomorrow 7am"'
                  className="flex-1 bg-transparent text-[16px] sm:text-[14px] text-[#292A24] placeholder:text-[#7E786B] focus:outline-none min-w-0"
                />
                <button
                  type="submit"
                  disabled={!input.trim() || previewItems.length === 0}
                  aria-label="Send quick capture"
                  className="w-10 h-10 rounded-full bg-[#292A24] text-[#F8F0E2] flex items-center justify-center shrink-0 hover:bg-[#C94F32] transition-colors disabled:opacity-40 disabled:cursor-not-allowed"
                >
                  <ArrowRight className="w-4 h-4" />
                </button>
              </form>
            </div>
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
};
