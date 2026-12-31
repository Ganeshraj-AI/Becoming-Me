import React, { useEffect, useMemo, useRef, useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { format, parseISO } from 'date-fns';
import {
  Search,
  Bell,
  Sparkles,
  Check,
  ArrowRight,
  Plus,
  Sprout,
  Sun,
  Trophy,
  Star,
  ChevronLeft,
  ChevronRight,
  ChevronUp,
  ChevronDown,
  Trash2,
  Edit3,
  Clock,
  MapPin,
  X,
  Flame,
  Flower2,
  Droplets,
  Moon,
  Sunrise,
  Sunset,
  SlidersHorizontal,
  RotateCcw,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import { DAILY_REFLECTIONS } from '../data/seed';
import { getTimeOfDayGreeting } from '../utils/gamification';
import { XpBurstEffect } from '../components/habits/XpBurstEffect';
import { getHabitArtwork } from '../utils/habitArtwork';
import { formatTime12h, getTodayISO, getWeekDates, toISODate } from '../utils/format';
import { parseQuickCapture, type ParsedCapture, type QuickCaptureType } from '../utils/quickCapture';
import { Modal } from '../components/ui/Modal';
import { ConfirmDialog } from '../components/ui/ConfirmDialog';
import { useTodayISO } from '../hooks/useTodayISO';
import { CycleCareCard } from '../components/wellness/CycleCareCard';
import { HomeWidgetShell } from '../components/home/HomeWidgetShell';
import { QuickCaptureChat } from '../components/home/QuickCaptureChat';
import {
  BreatheMiniWidget,
  ConsistencyHeatmapWidget,
  MiniLibraryWidget,
  WaterMiniWidget,
} from '../components/home/ExtraHomeWidgets';
import {
  DEFAULT_HOME_LAYOUT,
  HOME_WIDGET_REGISTRY,
  loadHomeLayout,
  saveHomeLayout,
  type HomeWidgetConfig,
  type HomeWidgetId,
} from '../utils/homeWidgets';
import type { CalendarEvent, Task } from '../types';
import { cn } from '../utils/cn';

const DAY_LABELS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];

export const HomePage: React.FC = () => {
  const {
    state,
    stats,
    setActiveRoute,
    globalSearch,
    setGlobalSearch,
    toggleTask,
    addTask,
    updateTask,
    deleteTask,
    reorderFocusTasks,
    addEvent,
    updateEvent,
    deleteEvent,
    toggleHabitLog,
    addTransaction,
    addNote,
    addHabit,
    addWaterLog,
    markNotificationRead,
    markAllNotificationsRead,
    updateProfile,
    notify,
  } = useApp();

  const todayISO = useTodayISO();
  const todayFormatted = useMemo(() => format(parseISO(todayISO), 'EEEE, MMM d').toUpperCase(), [todayISO]);
  const autoTimePhase = useMemo(() => getTimeOfDayGreeting(), []);
  const [skyOverride, setSkyOverride] = useState<'sunrise' | 'daytime' | 'sunset' | 'night' | null>(null);
  const activePhase = skyOverride ?? autoTimePhase.phase;
  const isDarkSky = activePhase === 'sunset' || activePhase === 'night';
  const greetingText =
    activePhase === 'sunrise'
      ? 'Good morning'
      : activePhase === 'daytime'
      ? 'Good afternoon'
      : activePhase === 'sunset'
      ? 'Good evening'
      : 'Good night';
  const todayWaterMl = useMemo(
    () => state.waterLogs.filter((w) => w.date === todayISO).reduce((s, w) => s + w.amountMl, 0),
    [state.waterLogs, todayISO]
  );
  const todaySleep = state.sleepLogs.find((s) => s.date === todayISO);

  // Notifications popover
  const [notifOpen, setNotifOpen] = useState(false);
  const unreadCount = state.notifications.filter((n) => !n.read).length;

  // Apple-style Customizable Home Widget Layout
  const [homeLayout, setHomeLayout] = useState<HomeWidgetConfig[]>(() =>
    loadHomeLayout(state.profile.email)
  );
  useEffect(() => {
    setHomeLayout(loadHomeLayout(state.profile.email));
  }, [state.profile.email]);
  const [confirmDeleteTask, setConfirmDeleteTask] = useState<Task | null>(null);
  const [confirmDeleteEvent, setConfirmDeleteEvent] = useState<CalendarEvent | null>(null);
  const [isEditingLayout, setIsEditingLayout] = useState(false);
  const [addWidgetOpen, setAddWidgetOpen] = useState(false);
  const [dragWidgetId, setDragWidgetId] = useState<HomeWidgetId | null>(null);
  const [dragOverWidgetId, setDragOverWidgetId] = useState<HomeWidgetId | null>(null);

  const commitLayout = (next: HomeWidgetConfig[]) => {
    const normalized = next.map((w, idx) => ({ ...w, order: idx }));
    setHomeLayout(normalized);
    saveHomeLayout(normalized, state.profile.email);
  };

  const handleResizeWidget = (id: HomeWidgetId, colSpan: 1 | 2 | 3) => {
    commitLayout(homeLayout.map((w) => (w.id === id ? { ...w, colSpan } : w)));
  };

  const handleToggleWidgetVisible = (id: HomeWidgetId, visible: boolean) => {
    commitLayout(homeLayout.map((w) => (w.id === id ? { ...w, visible } : w)));
  };

  const handleReorderWidgets = (sourceId: HomeWidgetId, targetId: HomeWidgetId) => {
    if (sourceId === targetId) return;
    const ordered = [...homeLayout].sort((a, b) => a.order - b.order);
    const fromIdx = ordered.findIndex((w) => w.id === sourceId);
    const toIdx = ordered.findIndex((w) => w.id === targetId);
    if (fromIdx === -1 || toIdx === -1) return;
    const [moved] = ordered.splice(fromIdx, 1);
    ordered.splice(toIdx, 0, moved);
    commitLayout(ordered);
  };

  const visibleWidgets = useMemo(
    () =>
      homeLayout
        .filter((w) => w.visible && (w.id !== 'cycle_care' || state.cycleSettings.enabled))
        .sort((a, b) => a.order - b.order),
    [homeLayout, state.cycleSettings.enabled]
  );

  const hiddenWidgets = useMemo(
    () =>
      HOME_WIDGET_REGISTRY.filter((meta) => {
        const cfg = homeLayout.find((w) => w.id === meta.id);
        if (meta.id === 'cycle_care' && !state.cycleSettings.enabled) return false;
        return cfg ? !cfg.visible : false;
      }),
    [homeLayout, state.cycleSettings.enabled]
  );

  const widgetShellProps = (cfg: HomeWidgetConfig) => {
    const idx = visibleWidgets.findIndex((w) => w.id === cfg.id);
    const prevCfg = idx > 0 ? visibleWidgets[idx - 1] : null;
    const nextCfg = idx >= 0 && idx < visibleWidgets.length - 1 ? visibleWidgets[idx + 1] : null;
    return {
      config: cfg,
      isEditing: isEditingLayout,
      isDragging: dragWidgetId === cfg.id,
      isDragOver: dragOverWidgetId === cfg.id && dragWidgetId !== cfg.id,
      onDragStart: () => setDragWidgetId(cfg.id),
      onDragOver: (e: React.DragEvent) => {
        e.preventDefault();
        if (dragOverWidgetId !== cfg.id) setDragOverWidgetId(cfg.id);
      },
      onDrop: () => {
        if (dragWidgetId) handleReorderWidgets(dragWidgetId, cfg.id);
        setDragWidgetId(null);
        setDragOverWidgetId(null);
      },
      onDragEnd: () => {
        setDragWidgetId(null);
        setDragOverWidgetId(null);
      },
      onResize: (span: 1 | 2 | 3) => handleResizeWidget(cfg.id, span),
      onHide: () => handleToggleWidgetVisible(cfg.id, false),
      canMoveUp: Boolean(prevCfg),
      canMoveDown: Boolean(nextCfg),
      onMoveUp: () => prevCfg && handleReorderWidgets(cfg.id, prevCfg.id),
      onMoveDown: () => nextCfg && handleReorderWidgets(cfg.id, nextCfg.id),
    };
  };

  // Quick capture state
  const [captureInput, setCaptureInput] = useState('');
  const [chatOpen, setChatOpen] = useState(false);
  const [pendingCaptures, setPendingCaptures] = useState<ParsedCapture[] | null>(null);

  // Add/Edit Focus Task modal
  const [taskModalOpen, setTaskModalOpen] = useState(false);
  const [editingTask, setEditingTask] = useState<Task | null>(null);
  const [taskTitle, setTaskTitle] = useState('');
  const [taskPriority, setTaskPriority] = useState<'high' | 'medium' | 'low'>('high');

  // Event detail / add modal
  const [eventModalOpen, setEventModalOpen] = useState(false);
  const [activeEvent, setActiveEvent] = useState<CalendarEvent | null>(null);
  const [evTitle, setEvTitle] = useState('');
  const [evDate, setEvDate] = useState(todayISO);
  const [evStart, setEvStart] = useState('09:00');
  const [evEnd, setEvEnd] = useState('10:00');
  const [evLocation, setEvLocation] = useState('');

  // Reflection cycling
  const allReflections = useMemo(
    () => [...state.profile.customReflections, ...DAILY_REFLECTIONS],
    [state.profile.customReflections]
  );
  const dayOfYear = Math.floor(
    (Date.now() - new Date(new Date().getFullYear(), 0, 0).getTime()) / 86400000
  );
  const [reflectionOffset, setReflectionOffset] = useState(0);
  const currentReflection =
    allReflections[(dayOfYear + reflectionOffset) % allReflections.length] || DAILY_REFLECTIONS[0];
  const [customReflectionOpen, setCustomReflectionOpen] = useState(false);
  const [newReflection, setNewReflection] = useState('');

  // Search results quick jump
  const searchMatches = useMemo(() => {
    const q = globalSearch.trim().toLowerCase();
    if (!q) return null;
    const tasks = state.tasks.filter((t) => t.title.toLowerCase().includes(q)).slice(0, 3);
    const events = state.events.filter((e) => e.title.toLowerCase().includes(q)).slice(0, 3);
    const notes = state.notes.filter((n) => n.title.toLowerCase().includes(q)).slice(0, 2);
    const books = state.books.filter((b) => b.title.toLowerCase().includes(q)).slice(0, 2);
    return { tasks, events, notes, books, total: tasks.length + events.length + notes.length + books.length };
  }, [globalSearch, state.tasks, state.events, state.notes, state.books]);

  // Top 3 focus priorities
  const focusTasks = useMemo(() => {
    return state.tasks
      .filter((t) => t.isFocusPriority)
      .sort((a, b) => (a.focusOrder ?? 99) - (b.focusOrder ?? 99))
      .slice(0, 3);
  }, [state.tasks]);

  // Today's scheduled events sorted by time
  const todayEvents = useMemo(() => {
    return state.events
      .filter((e) => e.date === todayISO)
      .sort((a, b) => a.startTime.localeCompare(b.startTime));
  }, [state.events, todayISO]);

  // Upcoming events (after today)
  const upcomingEvents = useMemo(() => {
    return state.events
      .filter((e) => e.date > todayISO)
      .sort((a, b) => `${a.date}${a.startTime}`.localeCompare(`${b.date}${b.startTime}`))
      .slice(0, 3);
  }, [state.events, todayISO]);

  // Active habits & current week dates
  const activeHabits = useMemo(() => state.habits.filter((h) => !h.archived), [state.habits]);
  const weekDates = useMemo(() => getWeekDates(new Date(), 1), []);
  const primaryHabit = activeHabits[0];
  const [xpPopId, setXpPopId] = useState<string | null>(null);
  const [burstMap, setBurstMap] = useState<Record<string, number>>({});
  const habitsScrollRef = useRef<HTMLDivElement>(null);

  const scrollHabitsRow = (dir: -1 | 1) => {
    habitsScrollRef.current?.scrollBy({ left: dir * 320, behavior: 'smooth' });
  };

  const getHabitTint = (hex: string, done: boolean): string => {
    const map: Record<string, string> = {
      '#54745A': done ? '#DCE7DD' : '#EAF0EA',
      '#C94F32': done ? '#EED2C8' : '#F6E6E0',
      '#668B9D': done ? '#D4E4EC' : '#E7F0F4',
      '#E8B84C': done ? '#F5E4B8' : '#FAF0D6',
      '#8E5A6A': done ? '#EBD6DD' : '#F5E9ED',
      '#7E72B0': done ? '#DDD8EE' : '#ECE9F5',
    };
    return map[hex] || (done ? '#E8DCC8' : '#F5EDE0');
  };

  const handleHomeHabitToggle = (habitId: string) => {
    const h = activeHabits.find((x) => x.id === habitId);
    const wasDone = h ? Boolean(h.logs[todayISO]) : false;
    toggleHabitLog(habitId, todayISO);
    if (!wasDone) {
      const key = Date.now();
      setXpPopId(habitId);
      setBurstMap((prev) => ({ ...prev, [habitId]: key }));
      window.setTimeout(() => setXpPopId((curr) => (curr === habitId ? null : curr)), 1150);
      window.setTimeout(() => {
        setBurstMap((prev) => {
          if (prev[habitId] !== key) return prev;
          const next = { ...prev };
          delete next[habitId];
          return next;
        });
      }, 1200);
    }
  };

  // Progress ring math
  const ringRadius = 46;
  const ringCircumference = 2 * Math.PI * ringRadius;
  const ringOffset = ringCircumference - (stats.weeklyGoalPct / 100) * ringCircumference;

  // Move focus task up/down
  const moveFocus = (idx: number, dir: -1 | 1) => {
    const next = [...focusTasks];
    const target = idx + dir;
    if (target < 0 || target >= next.length) return;
    [next[idx], next[target]] = [next[target], next[idx]];
    reorderFocusTasks(next.map((t) => t.id));
  };

  // Save focus task modal
  const openAddFocusTask = () => {
    setEditingTask(null);
    setTaskTitle('');
    setTaskPriority('high');
    setTaskModalOpen(true);
  };

  const openEditTask = (t: Task) => {
    setEditingTask(t);
    setTaskTitle(t.title);
    setTaskPriority(t.priority);
    setTaskModalOpen(true);
  };

  const submitFocusTask = (e: React.FormEvent) => {
    e.preventDefault();
    if (!taskTitle.trim()) return;
    if (editingTask) {
      updateTask(editingTask.id, { title: taskTitle.trim(), priority: taskPriority });
      notify('Priority updated');
    } else {
      addTask({
        title: taskTitle.trim(),
        dueDate: todayISO,
        priority: taskPriority,
        category: 'Focus',
        tags: ['priority'],
        listName: 'Personal',
        completed: false,
        isFocusPriority: true,
        focusOrder: focusTasks.length,
        subtasks: [],
        recurrence: 'none',
      });
    }
    setTaskModalOpen(false);
  };

  // Event modal helpers
  const openEventDetail = (ev: CalendarEvent) => {
    setActiveEvent(ev);
    setEvTitle(ev.title);
    setEvDate(ev.date);
    setEvStart(ev.startTime);
    setEvEnd(ev.endTime);
    setEvLocation(ev.location || '');
    setEventModalOpen(true);
  };

  const openNewEvent = () => {
    setActiveEvent(null);
    setEvTitle('');
    setEvDate(todayISO);
    setEvStart('15:00');
    setEvEnd('16:00');
    setEvLocation('');
    setEventModalOpen(true);
  };

  const submitEvent = (e: React.FormEvent) => {
    e.preventDefault();
    if (!evTitle.trim()) return;
    if (activeEvent) {
      updateEvent(activeEvent.id, {
        title: evTitle.trim(),
        date: evDate,
        startTime: evStart,
        endTime: evEnd,
        location: evLocation.trim() || undefined,
      });
      notify('Event updated');
    } else {
      addEvent({
        title: evTitle.trim(),
        date: evDate,
        startTime: evStart,
        endTime: evEnd,
        category: 'Personal',
        color: '#C94F32',
        recurrence: 'none',
        location: evLocation.trim() || undefined,
      });
    }
    setEventModalOpen(false);
  };

  // Quick capture submit
  const handleQuickCaptureSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const parsed = parseQuickCapture(captureInput);
    if (!parsed.length) return;
    const allHighConfidence = parsed.every((p) => p.confidence === 'high');
    if (allHighConfidence) {
      commitCaptures(parsed);
    } else {
      setPendingCaptures(parsed);
    }
  };

  const commitCaptures = (items: ParsedCapture[]) => {
    items.forEach((item) => {
      if (item.type === 'expense') {
        addTransaction({
          title: item.title,
          type: 'expense',
          amount: item.amount ?? 0,
          category: item.category || 'Lifestyle',
          date: item.date,
          paymentMethod: 'UPI',
        });
      } else if (item.type === 'event') {
        addEvent({
          title: item.title,
          date: item.date,
          startTime: item.startTime || '09:00',
          endTime: item.endTime || '10:00',
          category: (item.category as CalendarEvent['category']) || 'Personal',
          color: '#C94F32',
          recurrence: 'none',
        });
      } else if (item.type === 'habit') {
        addHabit({
          title: item.title,
          category: item.category || 'Wellness',
          color: '#54745A',
          scheduleType: 'daily',
          targetDays: [0, 1, 2, 3, 4, 5, 6],
        });
      } else if (item.type === 'note') {
        addNote({
          title: item.title,
          content: item.raw,
          category: 'Quick Capture',
          tags: ['captured'],
          pinned: false,
          archived: false,
        });
      } else {
        addTask({
          title: item.title,
          dueDate: item.date,
          priority: 'medium',
          category: item.category || 'Personal',
          tags: [],
          listName: 'Personal',
          completed: false,
          isFocusPriority: focusTasks.length < 3,
          focusOrder: focusTasks.length,
          subtasks: [],
          recurrence: 'none',
        });
      }
    });
    setCaptureInput('');
    setPendingCaptures(null);
  };

  const updatePendingType = (idx: number, nextType: QuickCaptureType) => {
    setPendingCaptures((prev) =>
      prev ? prev.map((it, i) => (i === idx ? { ...it, type: nextType } : it)) : null
    );
  };

  const nowHHMM = format(new Date(), 'HH:mm');

  return (
    <div className="min-h-screen paper-texture flex flex-col">
      {/* =================================================================
          HERO SECTION — Matching Reference Amalfi Coast & Lemon Composition
      ================================================================== */}
      <section className="relative overflow-hidden mx-4 sm:mx-6 lg:mx-8 mt-3 mb-4 rounded-[28px] border border-[#292A24]/10 shadow-[0_10px_32px_rgba(72,54,34,0.08)] pt-4 pb-4 px-5 sm:px-8 lg:px-10">
        {/* Background coastal painting + hanging lemon branch blended cleanly beneath sky washes */}
        <div
          className="absolute inset-0 pointer-events-none select-none overflow-hidden"
          aria-hidden="true"
        >
          <img
            src="/images/hero-coast.jpg"
            alt=""
            className="absolute inset-0 h-full w-full object-cover object-right opacity-95"
          />
          {/* Hanging lemons foreground illustration beneath sky overlay so ZERO square box appears */}
          <div className="hidden sm:block absolute -top-2 left-[40%] lg:left-[41%] w-[180px] lg:w-[225px] pointer-events-none select-none">
            <img
              src="/images/hero-lemons.jpg"
              alt=""
              className="w-full h-auto mix-blend-multiply brightness-[1.06] contrast-[1.04]"
            />
          </div>
          {/* Interactive 4-phase living sky atmosphere over Amalfi artwork */}
          {activePhase === 'sunrise' && (
            <div className="absolute inset-0 bg-gradient-to-tr from-[#F8F0E2] via-[#F9DEC0]/45 to-[#E8B84C]/28 pointer-events-none transition-all duration-700" />
          )}
          {activePhase === 'daytime' && (
            <div className="absolute inset-0 bg-gradient-to-r from-[#F8F0E2] via-[#F8F0E2]/78 md:via-[#F8F0E2]/32 to-transparent pointer-events-none transition-all duration-700" />
          )}
          {activePhase === 'sunset' && (
            <div className="absolute inset-0 bg-gradient-to-tr from-[#4C3959]/88 via-[#B4645B]/55 to-[#F3B97E]/40 pointer-events-none transition-all duration-700" />
          )}
          {activePhase === 'night' && (
            <div className="absolute inset-0 bg-gradient-to-tr from-[#141A2C]/92 via-[#232645]/75 to-[#3C2F57]/60 pointer-events-none transition-all duration-700">
              <div className="absolute top-6 right-[32%] w-1 h-1 rounded-full bg-white/80 animate-pulse" />
              <div className="absolute top-12 right-[22%] w-1.5 h-1.5 rounded-full bg-[#F8E1A6]/90 animate-pulse" />
              <div className="absolute top-16 right-[42%] w-1 h-1 rounded-full bg-white/70" />
              <div className="absolute top-8 right-[14%] w-1 h-1 rounded-full bg-white/80" />
            </div>
          )}
          <div className={cn('absolute inset-x-0 bottom-0 h-14 bg-gradient-to-t to-transparent pointer-events-none', isDarkSky ? 'from-[#F8F0E2]/40' : 'from-[#F8F0E2]')} />
        </div>

        {/* Top controls bar (Search, Bell, Avatar) */}
        <div className="relative z-20 flex flex-wrap items-center justify-between gap-3 mb-6">
          <div className="flex items-center gap-3">
            <span className="text-[11px] font-medium tracking-[0.14em] text-[#5E594D]">
              {todayFormatted}
            </span>
            <span className="hidden sm:inline-block w-14 h-[1px] bg-[#C94F32]/65" />
          </div>

          <div className="flex items-center gap-2 sm:gap-3 w-full sm:w-auto">
            {/* Search Pill */}
            <div className="relative flex-1 sm:flex-initial">
              <Search className="w-4 h-4 text-[#5E594D] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                id="global-search-input"
                type="text"
                value={globalSearch}
                onChange={(e) => setGlobalSearch(e.target.value)}
                placeholder="Search anything..."
                className="w-full sm:w-52 lg:w-64 pl-10 pr-4 py-2 text-[13px] rounded-full bg-[#FBF5EA]/90 backdrop-blur border border-[#292A24]/15 text-[#292A24] placeholder:text-[#7E786B] focus:outline-none focus:border-[#C94F32]"
              />
              {globalSearch && (
                <button
                  onClick={() => setGlobalSearch('')}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-[#7E786B] hover:text-[#292A24]"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              )}

              {/* Live Global Search Popover */}
              <AnimatePresence>
                {searchMatches && (
                  <motion.div
                    initial={{ opacity: 0, y: 6 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: 4 }}
                    className="absolute right-0 mt-2 w-80 bg-[#FBF5EA] border border-[#292A24]/18 rounded-2xl shadow-xl p-3 z-50"
                  >
                    {searchMatches.total === 0 ? (
                      <p className="text-xs text-[#7E786B] py-2 text-center">No matches found.</p>
                    ) : (
                      <div className="space-y-2.5 text-xs">
                        {searchMatches.tasks.length > 0 && (
                          <div>
                            <p className="font-semibold uppercase tracking-wider text-[10px] text-[#7E786B] px-2 mb-1">
                              Tasks
                            </p>
                            {searchMatches.tasks.map((t) => (
                              <button
                                key={t.id}
                                onClick={() => {
                                  setGlobalSearch('');
                                  setActiveRoute('tasks');
                                }}
                                className="w-full text-left px-2 py-1.5 rounded-lg hover:bg-[#EAD7BC]/50 truncate"
                              >
                                {t.title}
                              </button>
                            ))}
                          </div>
                        )}
                        {searchMatches.events.length > 0 && (
                          <div>
                            <p className="font-semibold uppercase tracking-wider text-[10px] text-[#7E786B] px-2 mb-1">
                              Events
                            </p>
                            {searchMatches.events.map((ev) => (
                              <button
                                key={ev.id}
                                onClick={() => {
                                  setGlobalSearch('');
                                  openEventDetail(ev);
                                }}
                                className="w-full text-left px-2 py-1.5 rounded-lg hover:bg-[#EAD7BC]/50 truncate"
                              >
                                {ev.title}
                              </button>
                            ))}
                          </div>
                        )}
                        {searchMatches.notes.length > 0 && (
                          <div>
                            <p className="font-semibold uppercase tracking-wider text-[10px] text-[#7E786B] px-2 mb-1">
                              Notes
                            </p>
                            {searchMatches.notes.map((n) => (
                              <button
                                key={n.id}
                                onClick={() => {
                                  setGlobalSearch('');
                                  setActiveRoute('notes');
                                }}
                                className="w-full text-left px-2 py-1.5 rounded-lg hover:bg-[#EAD7BC]/50 truncate"
                              >
                                {n.title}
                              </button>
                            ))}
                          </div>
                        )}
                        {searchMatches.books.length > 0 && (
                          <div>
                            <p className="font-semibold uppercase tracking-wider text-[10px] text-[#7E786B] px-2 mb-1">
                              Library
                            </p>
                            {searchMatches.books.map((b) => (
                              <button
                                key={b.id}
                                onClick={() => {
                                  setGlobalSearch('');
                                  setActiveRoute('library');
                                }}
                                className="w-full text-left px-2 py-1.5 rounded-lg hover:bg-[#EAD7BC]/50 truncate"
                              >
                                {b.title}
                              </button>
                            ))}
                          </div>
                        )}
                      </div>
                    )}
                  </motion.div>
                )}
              </AnimatePresence>
            </div>

            {/* Notification Bell */}
            <div className="relative">
              <button
                onClick={() => setNotifOpen((o) => !o)}
                className="relative w-9 h-9 rounded-full bg-[#FBF5EA]/90 border border-[#292A24]/14 flex items-center justify-center text-[#292A24] hover:bg-[#EAD7BC]/70 transition-colors"
                aria-label="Notifications"
              >
                <Bell className="w-[18px] h-[18px]" />
                {unreadCount > 0 && (
                  <span className="absolute top-1.5 right-1.5 w-2 h-2 rounded-full bg-[#D94B37]" />
                )}
              </button>

              <AnimatePresence>
                {notifOpen && (
                  <motion.div
                    initial={{ opacity: 0, y: 6 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: 4 }}
                    className="absolute right-0 mt-2 w-72 bg-[#FBF5EA] border border-[#292A24]/18 rounded-2xl shadow-xl overflow-hidden z-50"
                  >
                    <div className="flex items-center justify-between px-4 py-2.5 border-b border-[#292A24]/10 bg-[#F3E8D6]/60">
                      <span className="text-xs font-semibold text-[#292A24]">Updates</span>
                      {unreadCount > 0 && (
                        <button
                          onClick={markAllNotificationsRead}
                          className="text-[11px] text-[#C94F32] hover:underline"
                        >
                          Mark all read
                        </button>
                      )}
                    </div>
                    <div className="max-h-64 overflow-y-auto divide-y divide-[#292A24]/8">
                      {state.notifications.map((n) => (
                        <button
                          key={n.id}
                          onClick={() => {
                            markNotificationRead(n.id);
                            if (n.route) setActiveRoute(n.route);
                            setNotifOpen(false);
                          }}
                          className={cn(
                            'w-full text-left px-4 py-3 hover:bg-[#EAD7BC]/35 transition-colors',
                            !n.read && 'bg-[#C94F32]/5'
                          )}
                        >
                          <div className="flex items-center justify-between gap-2">
                            <p className="text-xs font-medium text-[#292A24]">{n.title}</p>
                            <span className="text-[10px] text-[#7E786B] shrink-0">{n.time}</span>
                          </div>
                          <p className="text-[11px] text-[#5E594D] mt-0.5 leading-snug">{n.message}</p>
                        </button>
                      ))}
                    </div>
                  </motion.div>
                )}
              </AnimatePresence>
            </div>

            {/* Avatar */}
            <button
              onClick={() => setActiveRoute('settings')}
              className="w-9 h-9 rounded-full bg-[#EAD7BC] border border-[#292A24]/15 font-editorial font-bold text-sm text-[#292A24] flex items-center justify-center hover:border-[#C94F32] transition-colors"
              title="Profile & Settings"
            >
              {state.profile.initials}
            </button>
          </div>
        </div>

        {/* Dominant Editorial Heading */}
        <motion.div
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.4 }}
          className="relative z-10 max-w-md pt-1 pb-2"
        >
          <h1
            className={cn(
              'font-editorial text-[52px] sm:text-[64px] lg:text-[72px] font-bold leading-[0.96] tracking-[-0.02em] transition-colors duration-500',
              isDarkSky ? 'text-[#FBF5EA]' : 'text-[#292A24]'
            )}
          >
            Make today
            <br />
            count<span className="text-[#C94F32]">.</span>
          </h1>
          <div className="mt-3 flex flex-wrap items-center gap-3">
            <span
              className={cn(
                'font-script text-[32px] sm:text-[36px] leading-none transition-colors duration-500',
                isDarkSky ? 'text-[#F8EBD4]' : 'text-[#292A24]'
              )}
            >
              {greetingText}, {state.profile.firstName}!
            </span>
            <svg width="78" height="10" viewBox="0 0 78 10" className="text-[#C94F32]/75 -mb-2 hidden sm:block">
              <path d="M1 7 Q 36 2, 76 6" fill="none" stroke="currentColor" strokeWidth="1.2" strokeLinecap="round" />
            </svg>
          </div>
          {/* Live Liquid-Glass Wellness Micro-Pills + 4-Phase Sky Switcher */}
          <div className="mt-4 flex flex-wrap items-center gap-2">
            <button
              onClick={() => addWaterLog(250)}
              title="Tap to pour 1 glass (+250 ml)"
              className="liquid-glass text-[11px] font-medium px-3 py-1.5 rounded-full text-[#292A24] hover:border-[#668B9D] transition-colors inline-flex items-center gap-1.5"
            >
              <Droplets className="w-3 h-3 text-[#4A86BC]" />
              {todayWaterMl} ml <span className="text-[#4A86BC] font-semibold">+</span>
            </button>
            <button
              onClick={() => setActiveRoute('wellness')}
              className="liquid-glass text-[11px] font-medium px-3 py-1.5 rounded-full text-[#292A24] hover:border-[#C94F32] transition-colors inline-flex items-center gap-1.5"
            >
              <Moon className="w-3 h-3 text-[#C94F32]" />
              {todaySleep ? `${(todaySleep.durationMinutes / 60).toFixed(1)}h sleep` : 'Log sleep'}
            </button>
            <div className="liquid-glass inline-flex items-center gap-0.5 p-0.5 rounded-full">
              {([
                ['sunrise', Sunrise, 'Sunrise'],
                ['daytime', Sun, 'Daytime'],
                ['sunset', Sunset, 'Sunset'],
                ['night', Moon, 'Night'],
              ] as const).map(([key, Icon, label]) => (
                <button
                  key={key}
                  onClick={() => setSkyOverride(key)}
                  title={`${label} atmosphere`}
                  aria-label={`${label} atmosphere`}
                  className={cn(
                    'w-6 h-6 rounded-full flex items-center justify-center transition-all',
                    activePhase === key
                      ? 'bg-[#292A24] text-[#FBF5EA] shadow-sm'
                      : 'text-[#5E594D] hover:text-[#292A24]'
                  )}
                >
                  <Icon className="w-3.5 h-3.5" />
                </button>
              ))}
            </div>

            {/* Subtle Customize Home button */}
            <button
              type="button"
              onClick={() => {
                setIsEditingLayout((prev) => !prev);
                setAddWidgetOpen(false);
              }}
              className={cn(
                'inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-[11px] font-medium border backdrop-blur-md transition-colors',
                isEditingLayout
                  ? 'bg-[#C85A32] border-[#C85A32] text-[#FFFDF9]'
                  : 'bg-[#FBF5EA]/90 border-[#292A24]/15 text-[#292A24] hover:bg-[#EFE0C9]'
              )}
            >
              <SlidersHorizontal className="w-3 h-3" />
              {isEditingLayout ? 'Editing' : 'Customize'}
            </button>
          </div>
        </motion.div>
      </section>

      {/* =================================================================
          MAIN BENTO DASHBOARD GRID (Apple-Style Customizable Widgets)
      ================================================================== */}
      <main className="px-5 sm:px-8 lg:px-10 pb-8 flex-1 space-y-5 relative z-10">
        {/* Edit Mode Control Bar */}
        <AnimatePresence>
          {isEditingLayout && (
            <motion.div
              initial={{ opacity: 0, y: -8 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -8 }}
              className="sticky top-3 z-50 flex flex-wrap items-center justify-between gap-3 rounded-2xl bg-[#FFFDF9]/95 backdrop-blur-md border border-[#C85A32]/35 px-4 py-2.5 shadow-[0_10px_28px_rgba(41,42,36,0.12)]"
            >
              <div className="flex items-center gap-2 relative">
                <button
                  type="button"
                  onClick={() => setAddWidgetOpen((o) => !o)}
                  className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full bg-[#FAF6F0] border border-[#E6DDD0] text-xs font-medium text-[#292A24] hover:border-[#C85A32]/40 transition-colors"
                >
                  <Plus className="w-3.5 h-3.5 text-[#C85A32]" />
                  Add Widget {hiddenWidgets.length > 0 && `(${hiddenWidgets.length})`}
                </button>
                <span className="hidden sm:inline text-xs text-[#6E685C]">
                  Drag widgets to reorder · Toggle 1× / 2× / Full width
                </span>

                {addWidgetOpen && (
                  <div className="absolute left-0 top-full mt-2 w-64 rounded-2xl bg-[#FFFDF9] border border-[#E6DDD0] shadow-xl p-3 space-y-1.5 z-50">
                    <p className="px-2 pb-1 text-[10px] font-semibold uppercase tracking-[0.14em] text-[#7E786B]">
                      Hidden Widgets
                    </p>
                    {hiddenWidgets.length === 0 ? (
                      <p className="px-2 py-2 text-xs text-[#6E685C]">All widgets are visible on Home.</p>
                    ) : (
                      hiddenWidgets.map((meta) => (
                        <button
                          key={meta.id}
                          type="button"
                          onClick={() => {
                            handleToggleWidgetVisible(meta.id, true);
                            setAddWidgetOpen(false);
                          }}
                          className="w-full text-left px-2.5 py-2 rounded-xl hover:bg-[#FAF6F0] transition-colors flex items-center justify-between gap-2"
                        >
                          <div className="min-w-0">
                            <p className="text-xs font-semibold text-[#292A24] truncate">{meta.title}</p>
                            <p className="text-[10.5px] text-[#7E786B] truncate">{meta.description}</p>
                          </div>
                          <Plus className="w-3.5 h-3.5 text-[#C85A32] shrink-0" />
                        </button>
                      ))
                    )}
                  </div>
                )}
              </div>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => commitLayout(DEFAULT_HOME_LAYOUT)}
                  className="inline-flex items-center gap-1 px-3 py-1.5 rounded-full text-xs font-medium text-[#6E685C] hover:text-[#292A24]"
                >
                  <RotateCcw className="w-3 h-3" /> Reset to Default
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setIsEditingLayout(false);
                    setAddWidgetOpen(false);
                  }}
                  className="px-4 py-1.5 rounded-full bg-[#C85A32] text-[#FFFDF9] text-xs font-medium hover:bg-[#AE4825] shadow-xs"
                >
                  Done
                </button>
              </div>
            </motion.div>
          )}
        </AnimatePresence>

        {/* Responsive 3-Column Dense Grid — Ordered via CSS `order` */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5 grid-flow-dense">
        {/* ROW 1: Today's Focus | Your Day | Habit Tracker */}
        <div className="contents">
          {/* TODAY'S FOCUS */}
          {(() => {
            const cfg = visibleWidgets.find((w) => w.id === 'today_focus');
            if (!cfg) return null;
            return (
              <div style={{ order: cfg.order }} className="contents">
                <HomeWidgetShell {...widgetShellProps(cfg)}>
          <motion.div
            whileHover={{ y: -2 }}
            transition={{ type: 'spring', stiffness: 360, damping: 28 }}
            className="editorial-panel p-5 sm:p-6 relative overflow-hidden flex flex-col justify-between min-h-[250px]"
          >
            <div className="relative z-10">
              {/* Full-width header so '2 priorities' aligns cleanly at far right edge */}
              <div className="flex items-center justify-between gap-2 mb-1">
                <div className="flex items-center gap-2 min-w-0">
                  <Sparkles className="w-4 h-4 text-[#C94F32] fill-[#C94F32] shrink-0" />
                  <h2 className="font-editorial text-[24px] sm:text-[26px] font-semibold text-[#292A24] leading-tight truncate">
                    Today's Focus
                  </h2>
                </div>
                <span className="text-[11px] font-medium px-2.5 py-0.5 rounded-full bg-[#E9D39D] text-[#292A24] shrink-0 whitespace-nowrap">
                  {focusTasks.length} {focusTasks.length === 1 ? 'priority' : 'priorities'}
                </span>
              </div>
              <p className="text-[12.5px] text-[#5E594D] mb-4">
                Finish your most important tasks first.
              </p>

              {/* Priority tasks list */}
              <div className="space-y-3 max-w-[78%] sm:max-w-[68%]">
                {focusTasks.length === 0 ? (
                  <p className="text-sm text-[#7E786B] italic">No priorities selected yet.</p>
                ) : (
                  focusTasks.map((task, idx) => (
                    <div
                      key={task.id}
                      className="group flex items-center gap-2.5 text-[14.5px]"
                    >
                      <button
                        onClick={() => toggleTask(task.id)}
                        className={cn(
                          'w-[21px] h-[21px] rounded-full border-[1.5px] shrink-0 flex items-center justify-center transition-all',
                          task.completed
                            ? 'bg-[#3C5541] border-[#3C5541] text-[#FBF5EA]'
                            : 'border-[#292A24]/45 hover:border-[#C94F32]'
                        )}
                        aria-label={task.completed ? 'Mark incomplete' : 'Mark complete'}
                      >
                        {task.completed && <Check className="w-3.5 h-3.5 stroke-[2.5]" />}
                      </button>
                      <button
                        onClick={() => openEditTask(task)}
                        className={cn(
                          'text-left flex-1 truncate transition-colors',
                          task.completed
                            ? 'line-through text-[#7E786B]'
                            : 'text-[#292A24] hover:text-[#C94F32]'
                        )}
                      >
                        {task.title}
                      </button>
                      <div className="flex sm:hidden sm:group-hover:flex items-center gap-0.5 shrink-0">
                        <button
                          onClick={() => moveFocus(idx, -1)}
                          disabled={idx === 0}
                          className="p-0.5 text-[#7E786B] hover:text-[#292A24] disabled:opacity-30"
                          title="Move up"
                        >
                          <ChevronUp className="w-3.5 h-3.5" />
                        </button>
                        <button
                          onClick={() => moveFocus(idx, 1)}
                          disabled={idx === focusTasks.length - 1}
                          className="p-0.5 text-[#7E786B] hover:text-[#292A24] disabled:opacity-30"
                          title="Move down"
                        >
                          <ChevronDown className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                  ))
                )}
              </div>
            </div>

            {/* Bottom actions */}
            <div className="relative z-10 flex items-center gap-4 mt-5 pt-2">
              {focusTasks.length < 3 && (
                <button
                  onClick={openAddFocusTask}
                  className="inline-flex items-center gap-1 text-xs font-medium text-[#C94F32] hover:underline"
                >
                  <Plus className="w-3.5 h-3.5" /> Add priority
                </button>
              )}
              <button
                onClick={() => setActiveRoute('tasks')}
                className="inline-flex items-center gap-1 text-xs font-medium text-[#5E594D] hover:text-[#292A24] transition-colors"
              >
                View all tasks <ArrowRight className="w-3 h-3" />
              </button>
            </div>

            {/* Classical Greco-Roman Bust with Terracotta Swoop */}
            <div
              className="hidden sm:block absolute -right-2 -bottom-2 w-[160px] h-[168px] pointer-events-none select-none mix-blend-multiply"
              style={{
                maskImage: 'radial-gradient(ellipse 85% 85% at 60% 60%, black 50%, transparent 100%)',
                WebkitMaskImage: 'radial-gradient(ellipse 85% 85% at 60% 60%, black 50%, transparent 100%)',
              }}
              aria-hidden="true"
            >
              <img
                src="/images/focus-bust.jpg"
                alt=""
                className="w-full h-full object-contain brightness-[1.06] contrast-[1.08]"
              />
            </div>
          </motion.div>
                </HomeWidgetShell>
              </div>
            );
          })()}

          {/* YOUR DAY */}
          {(() => {
            const cfg = visibleWidgets.find((w) => w.id === 'your_day');
            if (!cfg) return null;
            return (
              <div style={{ order: cfg.order }} className="contents">
                <HomeWidgetShell {...widgetShellProps(cfg)}>
          <div className="editorial-panel p-5 sm:p-6 flex flex-col justify-between min-h-[250px]">
            <div>
              <div className="flex items-center justify-between gap-2 mb-4">
                <h2 className="font-editorial text-[23px] font-semibold text-[#292A24] leading-tight">
                  Your Day
                </h2>
                <button
                  onClick={() => setActiveRoute('calendar')}
                  className="text-[12px] font-medium text-[#5E594D] hover:text-[#C94F32] inline-flex items-center gap-1 transition-colors"
                >
                  View Calendar <ArrowRight className="w-3 h-3" />
                </button>
              </div>

              {todayEvents.length === 0 ? (
                <div className="py-8 text-center">
                  <p className="text-sm text-[#7E786B] mb-2">Your day is wide open.</p>
                  <button
                    onClick={openNewEvent}
                    className="text-xs font-medium text-[#C94F32] hover:underline"
                  >
                    + Add a time block
                  </button>
                </div>
              ) : (
                <div className="relative pl-5 space-y-4">
                  {/* Vertical timeline hairline */}
                  <div className="absolute left-[5px] top-2 bottom-2 w-[1px] bg-[#292A24]/15" />

                  {todayEvents.slice(0, 4).map((ev) => {
                    const isPast = ev.endTime < nowHHMM;
                    const isCurrent = ev.startTime <= nowHHMM && ev.endTime >= nowHHMM;
                    return (
                      <button
                        key={ev.id}
                        onClick={() => openEventDetail(ev)}
                        className="w-full text-left flex items-baseline gap-3.5 group relative"
                      >
                        <span
                          className={cn(
                            'w-[11px] h-[11px] rounded-full absolute -left-5 top-[5px] ring-2 ring-[#FBF5EA] transition-transform group-hover:scale-125',
                            isCurrent && 'ring-[#C94F32]/30 ring-4'
                          )}
                          style={{ backgroundColor: ev.color || '#C94F32' }}
                        />
                        <span className="text-[12px] text-[#7E786B] w-[62px] shrink-0 tabular-nums">
                          {formatTime12h(ev.startTime)}
                        </span>
                        <span
                          className={cn(
                            'text-[14.5px] truncate transition-colors group-hover:text-[#C94F32]',
                            ev.completed || isPast ? 'text-[#5E594D]' : 'text-[#292A24] font-medium'
                          )}
                        >
                          {ev.title}
                        </span>
                      </button>
                    );
                  })}
                </div>
              )}
            </div>

            <div className="mt-4 pt-2 flex justify-end">
              <button
                onClick={openNewEvent}
                className="text-xs font-medium text-[#5E594D] hover:text-[#C94F32] inline-flex items-center gap-1"
              >
                <Plus className="w-3.5 h-3.5" /> Add event
              </button>
            </div>
          </div>
                </HomeWidgetShell>
              </div>
            );
          })()}

          {/* HABIT TRACKER */}
          {(() => {
            const cfg = visibleWidgets.find((w) => w.id === 'habit_tracker');
            if (!cfg) return null;
            return (
              <div style={{ order: cfg.order }} className="contents">
                <HomeWidgetShell {...widgetShellProps(cfg)}>
          <div className="editorial-panel p-5 sm:p-6 flex flex-col justify-between min-h-[250px]">
            <div>
              <div className="flex items-center justify-between gap-2 mb-1">
                <h2 className="font-editorial text-[23px] font-semibold text-[#292A24] leading-tight">
                  Habit Tracker
                </h2>
                <span className="text-[13px] font-semibold text-[#292A24] tabular-nums">
                  {stats.habitsCompletedToday} / {stats.habitsCount}
                </span>
              </div>
              {primaryHabit && (
                <p className="text-[12px] text-[#7E786B] truncate mb-5">
                  Daily rhythm · {primaryHabit.title}
                </p>
              )}

              {/* Mon - Sun circular checkmarks */}
              <div className="grid grid-cols-7 gap-1.5 text-center mt-2">
                {weekDates.map((d, idx) => {
                  const iso = toISODate(d);
                  const checked = primaryHabit ? Boolean(primaryHabit.logs[iso]) : false;
                  const isToday = iso === todayISO;
                  return (
                    <div key={iso} className="flex flex-col items-center gap-2">
                      <button
                        onClick={() => primaryHabit && toggleHabitLog(primaryHabit.id, iso)}
                        className={cn(
                          'w-7 h-7 rounded-full flex items-center justify-center transition-all border',
                          checked
                            ? 'bg-[#3C5541] border-[#3C5541] text-[#FBF5EA]'
                            : isToday
                            ? 'border-[#C94F32] bg-[#C94F32]/8 text-transparent hover:bg-[#C94F32]/15'
                            : 'border-[#292A24]/30 text-transparent hover:border-[#3C5541]'
                        )}
                        title={`Toggle ${DAY_LABELS[idx]}`}
                      >
                        <Check className="w-3.5 h-3.5 stroke-[2.5]" />
                      </button>
                      <span
                        className={cn(
                          'text-[11px]',
                          isToday ? 'font-semibold text-[#292A24]' : 'text-[#7E786B]'
                        )}
                      >
                        {DAY_LABELS[idx]}
                      </span>
                    </div>
                  );
                })}
              </div>

              {/* Quick completion bar */}
              <div className="mt-5">
                <div className="flex items-center justify-between text-[11px] text-[#7E786B] mb-1">
                  <span>Weekly consistency</span>
                  <span className="font-medium text-[#292A24]">{stats.habitWeeklyCompletionPct}%</span>
                </div>
                <div className="h-1.5 rounded-full bg-[#EAD7BC]/80 overflow-hidden">
                  <motion.div
                    initial={{ width: 0 }}
                    animate={{ width: `${stats.habitWeeklyCompletionPct}%` }}
                    transition={{ duration: 0.6 }}
                    className="h-full rounded-full bg-[#54745A]"
                  />
                </div>
              </div>
            </div>

            <button
              onClick={() => setActiveRoute('habits')}
              className="mt-4 pt-3 border-t border-[#292A24]/10 flex items-center justify-between text-[13px] font-medium text-[#292A24] hover:text-[#3C5541] transition-colors"
            >
              <span className="inline-flex items-center gap-2">
                <Sprout className="w-4 h-4 text-[#54745A]" />
                {stats.habitWeeklyCompletionPct >= 60 ? "You're on a roll!" : 'Gentle progress counts.'}
              </span>
              <ArrowRight className="w-4 h-4" />
            </button>
          </div>
                </HomeWidgetShell>
              </div>
            );
          })()}
        </div>

        {/* ROW 1.5: WARM BOTANICAL ILLUSTRATED HABITS SECTION (Compact 4-Column) */}
        {(() => {
          const cfg = visibleWidgets.find((w) => w.id === 'habits_grid');
          if (!cfg) return null;
          return (
            <div style={{ order: cfg.order }} className="contents">
              <HomeWidgetShell {...widgetShellProps(cfg)}>
        <section className="relative overflow-hidden rounded-[26px] border border-[#292A24]/12 bg-[#FAF6F0] shadow-[0_8px_28px_rgba(72,54,34,0.05)] p-5 sm:p-6 space-y-5">
          {/* Header: Habits. + Clean Minimal Progress Pill + '+' */}
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div className="min-w-0">
              <h2 className="font-editorial text-[32px] sm:text-[36px] font-bold leading-none text-[#292A24]">
                Habits<span className="text-[#C85A32]">.</span>
              </h2>
              <p className="font-script text-[19px] text-[#5E594D] mt-0.5 leading-snug">
                Small steps, repeated quietly.
              </p>
            </div>

            <div className="flex items-center gap-2.5">
              {/* Clean Minimal Editorial Progress Pill */}
              <div className="inline-flex items-center gap-2.5 px-3.5 py-2 rounded-full bg-[#EFE5D3]/85 border border-[#292A24]/12 shadow-xs">
                <Flame className="w-3.5 h-3.5 text-[#C85A32] fill-[#D9A441]/55 shrink-0" />
                <div className="flex items-center gap-2">
                  <span className="text-[12px] font-semibold text-[#292A24] tabular-nums whitespace-nowrap">
                    {stats.habitsCompletedToday} / {stats.habitsCount} kept today
                  </span>
                  <div className="hidden sm:block w-14 h-1.5 rounded-full bg-[#DDD1BC] overflow-hidden">
                    <motion.div
                      initial={{ width: 0 }}
                      animate={{
                        width: `${stats.habitsCount > 0 ? Math.round((stats.habitsCompletedToday / stats.habitsCount) * 100) : 0}%`,
                      }}
                      transition={{ duration: 0.5, ease: 'easeOut' }}
                      className="h-full rounded-full bg-[#3C5541]"
                    />
                  </div>
                </div>
              </div>

              <button
                type="button"
                onClick={() => setActiveRoute('habits')}
                className="w-9 h-9 rounded-full border border-[#292A24]/14 bg-[#FFFDF9] text-[#292A24] flex items-center justify-center hover:border-[#C85A32]/50 hover:text-[#C85A32] transition-colors shadow-xs"
                title="Add or manage habits"
                aria-label="Add or manage habits"
              >
                <Plus className="w-4 h-4" />
              </button>
            </div>
          </div>

          {/* Compact 4-Column Illustrated Botanical Habit Cards */}
          {activeHabits.length === 0 ? (
            <div className="py-10 text-center rounded-2xl bg-[#FFFDF9] border border-dashed border-[#E6DDD0] space-y-2">
              <Sprout className="w-7 h-7 text-[#6E7F5B]/75 mx-auto" />
              <p className="font-editorial text-xl text-[#292A24]">No habits planted yet.</p>
              <p className="font-script text-[20px] text-[#6E685C]">
                Begin with one small daily ritual.
              </p>
              <button
                type="button"
                onClick={() => setActiveRoute('habits')}
                className="mt-2 inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-[#3C5541] text-[#FFFDF9] text-xs font-medium hover:bg-[#2E4332] transition-colors"
              >
                <Plus className="w-3.5 h-3.5" /> Add your first habit
              </button>
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5">
              {activeHabits.map((habit, idx) => {
                const doneToday = Boolean(habit.logs[todayISO]);
                const weekChecks = weekDates.filter((d) => Boolean(habit.logs[toISODate(d)])).length;
                const weekPct = Math.min(100, Math.round((weekChecks / 7) * 100));
                const streakCount = Object.values(habit.logs).filter(Boolean).length;
                const theme = getHabitArtwork(habit.title, habit.category, idx, true);
                const burstKey = burstMap[habit.id] ?? null;

                return (
                  <motion.button
                    key={habit.id}
                    type="button"
                    animate={burstKey ? { scale: [1, 1.022, 1] } : { scale: 1 }}
                    whileHover={{ y: -2 }}
                    whileTap={{ scale: 0.985 }}
                    transition={{ type: 'spring', stiffness: 360, damping: 24 }}
                    onClick={() => handleHomeHabitToggle(habit.id)}
                    style={{ backgroundColor: theme.bg }}
                    className="relative overflow-hidden rounded-2xl border border-[#292A24]/12 p-4 text-left flex flex-col justify-between gap-3 shadow-[0_3px_12px_rgba(72,54,34,0.05)] hover:shadow-[0_10px_24px_rgba(72,54,34,0.09)] transition-shadow"
                  >
                    <XpBurstEffect triggerKey={burstKey} xpAmount={10} />

                    {/* Top row: status pill + flame streak */}
                    <div className="relative z-10 flex items-center justify-between gap-2 w-full min-w-0">
                      <span
                        style={{ backgroundColor: theme.pillBg }}
                        className="inline-flex items-center gap-1.5 pr-2.5 pl-1 py-0.5 rounded-full text-[10.5px] font-medium text-[#292A24] whitespace-nowrap shrink-0"
                      >
                        <span
                          style={{ backgroundColor: doneToday ? theme.badgeBg : 'rgba(255,255,255,0.75)' }}
                          className={cn(
                            'w-4 h-4 rounded-full flex items-center justify-center border border-[#292A24]/12 shrink-0',
                            doneToday ? 'text-white' : 'text-transparent'
                          )}
                        >
                          <Check className="w-2.5 h-2.5 stroke-[2.8]" />
                        </span>
                        {doneToday ? 'Completed today' : 'Tap to complete'}
                      </span>

                      <span className="inline-flex items-center gap-0.5 text-[10.5px] font-medium text-[#292A24] tabular-nums whitespace-nowrap shrink-0">
                        <Flame className="w-3 h-3 text-[#C85A32] fill-[#D9A441]/60 shrink-0" />
                        {streakCount} {streakCount === 1 ? 'day' : 'days'}
                      </span>
                    </div>

                    {/* Middle row: Title + Fraction + Caveat note | Full-color Arched Illustration */}
                    <div className="relative z-10 flex items-center justify-between gap-2.5 w-full min-w-0">
                      <div className="min-w-0 flex-1 space-y-0.5">
                        <h3 className="font-editorial text-[20px] font-bold leading-tight text-[#292A24] truncate">
                          {habit.title}
                        </h3>
                        <p className="font-editorial text-[21px] font-bold text-[#292A24] leading-tight tabular-nums">
                          {weekChecks} <span className="text-[13px] font-normal text-[#5E594D]">/ 7 days</span>
                        </p>
                        <p className="font-script text-[16px] text-[#5E594D] leading-snug truncate">
                          {xpPopId === habit.id
                            ? '+10 XP earned!'
                            : doneToday
                            ? 'Great going!'
                            : 'Ready?'}
                        </p>
                      </div>

                      <div
                        style={{ backgroundColor: theme.archBg }}
                        className="w-[84px] h-[84px] shrink-0 rounded-t-[42px] rounded-b-[14px] overflow-hidden relative"
                      >
                        <img
                          src={theme.art}
                          alt={theme.alt}
                          loading="lazy"
                          className="w-full h-full object-cover scale-[1.5] mix-blend-multiply contrast-[1.06]"
                        />
                      </div>
                    </div>

                    {/* Bottom aligned progress bar + % */}
                    <div className="relative z-10 flex items-center gap-2.5 w-full pt-0.5">
                      <div
                        style={{ backgroundColor: theme.barTrack }}
                        className="flex-1 h-2 rounded-full overflow-hidden"
                      >
                        <motion.div
                          initial={{ width: 0 }}
                          animate={{ width: `${weekPct}%` }}
                          transition={{ duration: 0.5, ease: 'easeOut' }}
                          style={{ backgroundColor: theme.barFill }}
                          className="h-full rounded-full"
                        />
                      </div>
                      <span className="text-[11.5px] font-semibold text-[#292A24] tabular-nums w-8 text-right shrink-0">
                        {weekPct}%
                      </span>
                    </div>
                  </motion.button>
                );
              })}
            </div>
          )}

          {/* Bottom Summary Ribbon */}
          <div className="flex flex-wrap items-center justify-between gap-4 px-5 py-3 rounded-2xl bg-[#F3ECE0]/80 border border-[#292A24]/10">
            <div className="flex items-center gap-4 flex-1 min-w-[200px]">
              <div className="flex-1 max-w-[240px]">
                <p className="text-[10px] font-semibold uppercase tracking-[0.14em] text-[#5E594D] mb-1.5">
                  Your Weekly Consistency
                </p>
                <div className="h-2 rounded-full bg-[#E3D7C3] overflow-hidden">
                  <motion.div
                    initial={{ width: 0 }}
                    animate={{ width: `${stats.habitWeeklyCompletionPct}%` }}
                    transition={{ duration: 0.7 }}
                    className="h-full rounded-full bg-[#3C5541]"
                  />
                </div>
              </div>
              <span className="font-editorial text-[24px] font-bold text-[#292A24] tabular-nums">
                {stats.habitWeeklyCompletionPct}%
              </span>
            </div>

            <div className="flex items-center gap-4 flex-wrap">
              <span className="inline-flex items-center gap-2 font-script text-[20px] text-[#292A24]">
                <Flower2 className="w-4 h-4 text-[#D9A441]" />
                {xpPopId ? 'Great job! +10 XP' : 'Every small step counts.'}
              </span>
              <button
                type="button"
                onClick={() => setActiveRoute('habits')}
                className="inline-flex items-center gap-1.5 px-4 py-1.5 rounded-full bg-[#3C5541] text-[#FFFDF9] text-xs font-medium hover:bg-[#2E4332] transition-colors"
              >
                View all {activeHabits.length} habits <ArrowRight className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>
        </section>
              </HomeWidgetShell>
            </div>
          );
        })()}

        {/* ROW 2: Your Progress | Upcoming Events | A Moment for You */}
        <div className="contents">
          {/* YOUR PROGRESS */}
          {(() => {
            const cfg = visibleWidgets.find((w) => w.id === 'your_progress');
            if (!cfg) return null;
            return (
              <div style={{ order: cfg.order }} className="contents">
                <HomeWidgetShell {...widgetShellProps(cfg)}>
          <div className="editorial-panel p-5 sm:p-6 flex flex-col justify-between min-h-[210px]">
            <h2 className="font-editorial text-[22px] font-semibold text-[#292A24] leading-tight mb-4">
              Your Progress
            </h2>
            <div className="flex items-center justify-between gap-4">
              {/* Circular SVG Progress Ring */}
              <div className="relative w-[108px] h-[108px] shrink-0">
                <svg className="w-full h-full -rotate-90" viewBox="0 0 110 110">
                  <circle
                    cx="55"
                    cy="55"
                    r={ringRadius}
                    fill="none"
                    stroke="#E5D5BC"
                    strokeWidth="8"
                  />
                  <motion.circle
                    cx="55"
                    cy="55"
                    r={ringRadius}
                    fill="none"
                    stroke="#3C5541"
                    strokeWidth="8"
                    strokeLinecap="round"
                    strokeDasharray={ringCircumference}
                    initial={{ strokeDashoffset: ringCircumference }}
                    animate={{ strokeDashoffset: ringOffset }}
                    transition={{ duration: 0.9, ease: 'easeOut' }}
                  />
                </svg>
                <div className="absolute inset-0 flex flex-col items-center justify-center text-center">
                  <span className="font-editorial text-[24px] font-bold text-[#292A24] leading-none">
                    {stats.weeklyGoalPct}%
                  </span>
                  <span className="text-[10.5px] text-[#5E594D] mt-1">Weekly Goal</span>
                </div>
              </div>

              {/* Live breakdown stats */}
              <div className="flex-1 space-y-2 text-[12.5px] min-w-0">
                <button
                  onClick={() => setActiveRoute('tasks')}
                  className="w-full flex items-center justify-between gap-2 hover:text-[#C94F32] transition-colors"
                >
                  <span className="inline-flex items-center gap-2 text-[#5E594D]">
                    <span className="w-2 h-2 rounded-full bg-[#C94F32]" />
                    Tasks
                  </span>
                  <span className="font-semibold text-[#292A24] tabular-nums">
                    {stats.completedTasks} / {stats.totalTasks}
                  </span>
                </button>
                <button
                  onClick={() => setActiveRoute('habits')}
                  className="w-full flex items-center justify-between gap-2 hover:text-[#C94F32] transition-colors"
                >
                  <span className="inline-flex items-center gap-2 text-[#5E594D]">
                    <span className="w-2 h-2 rounded-full bg-[#E8B84C]" />
                    Habits
                  </span>
                  <span className="font-semibold text-[#292A24] tabular-nums">
                    {stats.habitsCompletedToday} / {stats.habitsCount}
                  </span>
                </button>
                <button
                  onClick={() => setActiveRoute('library')}
                  className="w-full flex items-center justify-between gap-2 hover:text-[#C94F32] transition-colors"
                >
                  <span className="inline-flex items-center gap-2 text-[#5E594D]">
                    <span className="w-2 h-2 rounded-full bg-[#54745A]" />
                    Reading
                  </span>
                  <span className="font-semibold text-[#292A24] tabular-nums">
                    {stats.readingProgressPct}%
                  </span>
                </button>
              </div>
            </div>
          </div>
                </HomeWidgetShell>
              </div>
            );
          })()}

          {/* UPCOMING EVENTS */}
          {(() => {
            const cfg = visibleWidgets.find((w) => w.id === 'upcoming_events');
            if (!cfg) return null;
            return (
              <div style={{ order: cfg.order }} className="contents">
                <HomeWidgetShell {...widgetShellProps(cfg)}>
          <div className="editorial-panel p-5 sm:p-6 relative overflow-hidden flex flex-col justify-between min-h-[210px]">
            <div className="relative z-10">
              {/* Full-width header so 'View All →' aligns cleanly at far right edge */}
              <div className="flex items-center justify-between gap-2 mb-4">
                <h2 className="font-editorial text-[22px] font-semibold text-[#292A24] leading-tight">
                  Upcoming Events
                </h2>
                <button
                  onClick={() => setActiveRoute('calendar')}
                  className="text-[12px] font-medium text-[#5E594D] hover:text-[#C94F32] inline-flex items-center gap-1 shrink-0 whitespace-nowrap"
                >
                  View All <ArrowRight className="w-3 h-3" />
                </button>
              </div>

              <div className="space-y-3.5 max-w-[76%]">
                {upcomingEvents.length === 0 ? (
                  <p className="text-sm text-[#7E786B]">No upcoming events scheduled.</p>
                ) : (
                  upcomingEvents.slice(0, 2).map((ev) => {
                    const parsed = parseISO(ev.date);
                    return (
                      <button
                        key={ev.id}
                        onClick={() => openEventDetail(ev)}
                        className="w-full flex items-center gap-3.5 text-left group"
                      >
                        <div className="w-12 h-12 rounded-xl bg-[#EAD7BC]/80 border border-[#292A24]/10 flex flex-col items-center justify-center shrink-0">
                          <span className="text-[9.5px] font-semibold tracking-wider text-[#5E594D] uppercase leading-none">
                            {format(parsed, 'MMM')}
                          </span>
                          <span className="font-editorial text-[19px] font-bold text-[#292A24] leading-none mt-0.5">
                            {format(parsed, 'd')}
                          </span>
                        </div>
                        <div className="min-w-0">
                          <p className="text-[15px] font-medium text-[#292A24] group-hover:text-[#C94F32] transition-colors truncate">
                            {ev.title}
                          </p>
                          <p className="text-[12px] text-[#7E786B] tabular-nums">
                            {formatTime12h(ev.startTime)} – {formatTime12h(ev.endTime)}
                          </p>
                        </div>
                      </button>
                    );
                  })
                )}
              </div>
            </div>

            {/* Terracotta poppy botanical illustration */}
            <div
              className="hidden sm:block absolute -right-2 -bottom-2 w-[138px] h-[138px] pointer-events-none select-none mix-blend-multiply"
              style={{
                maskImage: 'radial-gradient(ellipse 85% 85% at 60% 60%, black 50%, transparent 100%)',
                WebkitMaskImage: 'radial-gradient(ellipse 85% 85% at 60% 60%, black 50%, transparent 100%)',
              }}
              aria-hidden="true"
            >
              <img
                src="/images/events-poppy.jpg"
                alt=""
                className="w-full h-full object-contain brightness-[1.06] contrast-[1.08]"
              />
            </div>
          </div>
                </HomeWidgetShell>
              </div>
            );
          })()}

          {/* A MOMENT FOR YOU */}
          {(() => {
            const cfg = visibleWidgets.find((w) => w.id === 'moment_for_you');
            if (!cfg) return null;
            return (
              <div style={{ order: cfg.order }} className="contents">
                <HomeWidgetShell {...widgetShellProps(cfg)}>
          <div className="editorial-panel-warm p-5 sm:p-6 relative overflow-hidden flex items-center justify-between gap-4 min-h-[210px]">
            <div className="flex flex-col justify-between h-full flex-1 min-w-0 z-10">
              <div>
                <div className="flex items-center gap-2 mb-3">
                  <button
                    onClick={() => setReflectionOffset((o) => o + 1)}
                    title="Cycle reflection"
                    className="text-[#C94F32] hover:rotate-45 transition-transform"
                  >
                    <Sun className="w-5 h-5" />
                  </button>
                  <h2 className="font-editorial text-[21px] font-semibold text-[#292A24] leading-tight">
                    A Moment for You
                  </h2>
                </div>
                <p className="font-editorial text-[19px] leading-[1.3] text-[#292A24]/90 mb-4">
                  {currentReflection}
                </p>
              </div>
              <div className="flex items-center gap-3 flex-wrap">
                <button
                  onClick={() => setActiveRoute('journal')}
                  className="inline-flex items-center gap-2 px-4 py-2 rounded-full bg-[#292A24] text-[#F8F0E2] text-[12.5px] font-medium hover:bg-[#3F4037] transition-colors"
                >
                  Open Journal <ArrowRight className="w-3.5 h-3.5" />
                </button>
                <button
                  onClick={() => setCustomReflectionOpen(true)}
                  className="text-[11px] font-medium text-[#5E594D] hover:text-[#C94F32] underline underline-offset-2"
                >
                  Write your own
                </button>
              </div>
            </div>

            {/* Coastal Pine Arch Image */}
            <div className="hidden sm:block w-[124px] h-[142px] shrink-0 rounded-t-[64px] rounded-b-[14px] overflow-hidden border border-[#292A24]/10 shadow-sm">
              <img
                src="/images/moment-arch.jpg"
                alt="Peaceful Mediterranean coastal pine tree"
                className="w-full h-full object-cover"
              />
            </div>
          </div>
                </HomeWidgetShell>
              </div>
            );
          })()}
        </div>

        {/* Optional & Private Cycle Care Widget */}
        {(() => {
          const cfg = visibleWidgets.find((w) => w.id === 'cycle_care');
          if (!cfg || !state.cycleSettings.enabled) return null;
          return (
            <div style={{ order: cfg.order }} className="contents">
              <HomeWidgetShell {...widgetShellProps(cfg)}>
                <CycleCareCard variant="compact" />
              </HomeWidgetShell>
            </div>
          );
        })()}

        {/* Consistency Heatmap Widget */}
        {(() => {
          const cfg = visibleWidgets.find((w) => w.id === 'consistency_heatmap');
          if (!cfg) return null;
          return (
            <HomeWidgetShell key={cfg.id} {...widgetShellProps(cfg)}>
              <ConsistencyHeatmapWidget colSpan={cfg.colSpan} />
            </HomeWidgetShell>
          );
        })()}

        {/* Breathe Mini-Widget */}
        {(() => {
          const cfg = visibleWidgets.find((w) => w.id === 'breathe_widget');
          if (!cfg) return null;
          return (
            <HomeWidgetShell key={cfg.id} {...widgetShellProps(cfg)}>
              <BreatheMiniWidget isEditing={isEditingLayout} />
            </HomeWidgetShell>
          );
        })()}

        {/* Water & Hydration Mini-Widget */}
        {(() => {
          const cfg = visibleWidgets.find((w) => w.id === 'water_widget');
          if (!cfg) return null;
          return (
            <HomeWidgetShell key={cfg.id} {...widgetShellProps(cfg)}>
              <WaterMiniWidget />
            </HomeWidgetShell>
          );
        })()}

        {/* Mini Library Shelf Widget */}
        {(() => {
          const cfg = visibleWidgets.find((w) => w.id === 'mini_library');
          if (!cfg) return null;
          return (
            <HomeWidgetShell key={cfg.id} {...widgetShellProps(cfg)}>
              <MiniLibraryWidget />
            </HomeWidgetShell>
          );
        })()}
        </div>

        {/* ROW 3: Quick Capture + Streak & Level */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-center pt-1">
          <div className="lg:col-span-8 relative">
            <form
              onSubmit={(e) => {
                e.preventDefault();
                setChatOpen(true);
              }}
              onClick={() => setChatOpen(true)}
              className="flex items-center gap-3 px-4 py-2.5 rounded-full bg-[#FBF5EA] border border-[#292A24]/16 hover:border-[#C94F32]/50 focus-within:border-[#C94F32] focus-within:ring-4 focus-within:ring-[#C94F32]/10 transition-all cursor-text"
            >
              <Sparkles className="w-4 h-4 text-[#C94F32] fill-[#C94F32] shrink-0" />
              <input
                id="quick-capture-input"
                type="text"
                value={captureInput}
                onFocus={() => setChatOpen(true)}
                onChange={(e) => setCaptureInput(e.target.value)}
                placeholder='Quick capture... e.g. "Gym tomorrow at 7, coffee ₹150"'
                className="flex-1 bg-transparent text-[13.5px] text-[#292A24] placeholder:text-[#7E786B] focus:outline-none min-w-0 cursor-text"
              />
              <button
                type="submit"
                className="w-9 h-9 rounded-full bg-[#292A24] text-[#F8F0E2] flex items-center justify-center shrink-0 hover:bg-[#C94F32] transition-colors"
                aria-label="Open Quick Capture chat"
              >
                <ArrowRight className="w-4 h-4" />
              </button>
            </form>

            {/* Confirmation popover when natural-language parsing needs confirmation */}
            <AnimatePresence>
              {pendingCaptures && (
                <motion.div
                  initial={{ opacity: 0, y: 10 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: 8 }}
                  className="absolute bottom-full left-0 right-0 mb-3 bg-[#FBF5EA] border border-[#292A24]/18 rounded-2xl shadow-2xl p-4 z-40"
                >
                  <div className="flex items-center justify-between mb-2">
                    <p className="text-xs font-semibold text-[#292A24]">
                      Confirm quick capture
                    </p>
                    <button
                      onClick={() => setPendingCaptures(null)}
                      className="text-[#7E786B] hover:text-[#292A24]"
                    >
                      <X className="w-4 h-4" />
                    </button>
                  </div>
                  <div className="space-y-2.5">
                    {pendingCaptures.map((item, idx) => (
                      <div
                        key={idx}
                        className="flex flex-wrap items-center justify-between gap-2 p-2.5 rounded-xl bg-[#F3E8D6]/60 border border-[#292A24]/10"
                      >
                        <div className="min-w-0 flex-1">
                          <p className="text-sm font-medium text-[#292A24] truncate">{item.title}</p>
                          <p className="text-[11px] text-[#5E594D]">
                            {item.date}
                            {item.startTime ? ` · ${formatTime12h(item.startTime)}` : ''}
                            {item.amount !== undefined ? ` · ${item.amount}` : ''}
                          </p>
                        </div>
                        <select
                          value={item.type}
                          onChange={(e) => updatePendingType(idx, e.target.value as QuickCaptureType)}
                          className="text-xs px-2.5 py-1 rounded-full bg-[#FBF5EA] border border-[#292A24]/18 text-[#292A24]"
                        >
                          <option value="task">Task</option>
                          <option value="event">Event</option>
                          <option value="expense">Expense</option>
                          <option value="habit">Habit</option>
                          <option value="note">Note</option>
                        </select>
                      </div>
                    ))}
                  </div>
                  <div className="flex justify-end gap-2 mt-3">
                    <button
                      onClick={() => setPendingCaptures(null)}
                      className="px-3.5 py-1.5 text-xs rounded-full border border-[#292A24]/18 hover:bg-[#292A24]/5"
                    >
                      Cancel
                    </button>
                    <button
                      onClick={() => commitCaptures(pendingCaptures)}
                      className="px-4 py-1.5 text-xs font-medium rounded-full bg-[#C94F32] text-white hover:bg-[#AE4127]"
                    >
                      Save {pendingCaptures.length === 1 ? 'item' : `${pendingCaptures.length} items`}
                    </button>
                  </div>
                </motion.div>
              )}
            </AnimatePresence>
          </div>

          {/* Subtle Streak & Level Indicators */}
          <div className="lg:col-span-4 flex items-center justify-around lg:justify-end gap-6 px-2">
            <button
              onClick={() => setActiveRoute('habits')}
              className="flex items-center gap-2.5 group"
            >
              <span className="w-8 h-8 rounded-full bg-[#E9D39D]/70 flex items-center justify-center text-[#C28D28] group-hover:scale-105 transition-transform">
                <Trophy className="w-4 h-4 fill-[#E8B84C]" />
              </span>
              <div className="text-left leading-tight">
                <p className="text-[14px] font-semibold text-[#292A24]">
                  {stats.streakDays} day
                </p>
                <p className="text-[11.5px] text-[#7E786B]">streak</p>
              </div>
            </button>

            <span className="h-8 w-[1px] bg-[#292A24]/14" />

            <button
              onClick={() => setActiveRoute('activity-xp')}
              className="flex items-center gap-2.5 group"
            >
              <span className="w-8 h-8 rounded-full bg-[#E9D39D]/70 flex items-center justify-center text-[#C28D28] group-hover:scale-105 transition-transform">
                <Star className="w-4 h-4 fill-[#E8B84C]" />
              </span>
              <div className="text-left leading-tight">
                <p className="text-[14px] font-semibold text-[#292A24]">
                  Level {stats.level}
                </p>
                <p className="text-[11.5px] text-[#7E786B]">{stats.levelTitle}</p>
              </div>
            </button>
          </div>
        </div>
      </main>

      {/* =================================================================
          MODALS (Add/Edit Focus Task, Event Details, Custom Reflection)
      ================================================================== */}
      <Modal
        open={taskModalOpen}
        onClose={() => setTaskModalOpen(false)}
        title={editingTask ? 'Edit Priority' : 'Add Focus Priority'}
        subtitle="Keep today centered on up to three meaningful priorities."
      >
        <form onSubmit={submitFocusTask} className="space-y-4">
          <div>
            <label className="block text-xs font-medium text-[#5E594D] mb-1.5">Task title</label>
            <input
              type="text"
              value={taskTitle}
              onChange={(e) => setTaskTitle(e.target.value)}
              placeholder="e.g. Finish design research"
              className="w-full px-3.5 py-2.5 text-sm editorial-input"
              autoFocus
              required
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-[#5E594D] mb-1.5">Priority</label>
            <div className="flex gap-2">
              {(['high', 'medium', 'low'] as const).map((p) => (
                <button
                  key={p}
                  type="button"
                  onClick={() => setTaskPriority(p)}
                  className={cn(
                    'flex-1 py-2 text-xs font-medium rounded-full border capitalize transition-colors',
                    taskPriority === p
                      ? 'bg-[#292A24] text-[#F8F0E2] border-[#292A24]'
                      : 'border-[#292A24]/18 text-[#5E594D] hover:bg-[#EAD7BC]/40'
                  )}
                >
                  {p}
                </button>
              ))}
            </div>
          </div>
          <div className="flex items-center justify-between pt-3">
            {editingTask ? (
              <button
                type="button"
                onClick={() => setConfirmDeleteTask(editingTask)}
                className="inline-flex items-center gap-1.5 text-xs font-medium text-[#D94B37] hover:underline"
              >
                <Trash2 className="w-3.5 h-3.5" /> Delete
              </button>
            ) : (
              <span />
            )}
            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => setTaskModalOpen(false)}
                className="px-4 py-2 text-sm rounded-full border border-[#292A24]/18 hover:bg-[#292A24]/5"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="px-5 py-2 text-sm font-medium rounded-full bg-[#C94F32] text-white hover:bg-[#AE4127]"
              >
                {editingTask ? 'Save changes' : 'Add priority'}
              </button>
            </div>
          </div>
        </form>
      </Modal>

      <Modal
        open={eventModalOpen}
        onClose={() => setEventModalOpen(false)}
        title={activeEvent ? 'Event Details' : 'Schedule Event'}
      >
        <form onSubmit={submitEvent} className="space-y-4">
          <div>
            <label className="block text-xs font-medium text-[#5E594D] mb-1.5">Title</label>
            <input
              type="text"
              value={evTitle}
              onChange={(e) => setEvTitle(e.target.value)}
              placeholder="e.g. Afternoon Espresso Walk"
              className="w-full px-3.5 py-2.5 text-sm editorial-input"
              required
            />
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div>
              <label className="block text-xs font-medium text-[#5E594D] mb-1.5">Date</label>
              <input
                type="date"
                value={evDate}
                onChange={(e) => setEvDate(e.target.value)}
                className="w-full px-3 py-2 text-sm editorial-input"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-[#5E594D] mb-1.5">
                <Clock className="w-3 h-3 inline mr-1" /> Start
              </label>
              <input
                type="time"
                value={evStart}
                onChange={(e) => setEvStart(e.target.value)}
                className="w-full px-3 py-2 text-sm editorial-input"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-[#5E594D] mb-1.5">End</label>
              <input
                type="time"
                value={evEnd}
                onChange={(e) => setEvEnd(e.target.value)}
                className="w-full px-3 py-2 text-sm editorial-input"
              />
            </div>
          </div>
          <div>
            <label className="block text-xs font-medium text-[#5E594D] mb-1.5">
              <MapPin className="w-3 h-3 inline mr-1" /> Location (optional)
            </label>
            <input
              type="text"
              value={evLocation}
              onChange={(e) => setEvLocation(e.target.value)}
              placeholder="Trattoria Verde, Studio Desk..."
              className="w-full px-3.5 py-2 text-sm editorial-input"
            />
          </div>
          <div className="flex items-center justify-between pt-3">
            {activeEvent ? (
              <button
                type="button"
                onClick={() => setConfirmDeleteEvent(activeEvent)}
                className="inline-flex items-center gap-1.5 text-xs font-medium text-[#D94B37] hover:underline"
              >
                <Trash2 className="w-3.5 h-3.5" /> Delete event
              </button>
            ) : (
              <span />
            )}
            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => setEventModalOpen(false)}
                className="px-4 py-2 text-sm rounded-full border border-[#292A24]/18 hover:bg-[#292A24]/5"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="px-5 py-2 text-sm font-medium rounded-full bg-[#C94F32] text-white hover:bg-[#AE4127]"
              >
                {activeEvent ? 'Save' : 'Add event'}
              </button>
            </div>
          </div>
        </form>
      </Modal>

      <Modal
        open={customReflectionOpen}
        onClose={() => setCustomReflectionOpen(false)}
        title="Write a Personal Reflection"
        subtitle="Add a grounding note to your daily rotation."
      >
        <form
          onSubmit={(e) => {
            e.preventDefault();
            if (!newReflection.trim()) return;
            updateProfile({
              customReflections: [newReflection.trim(), ...state.profile.customReflections],
            });
            setNewReflection('');
            setReflectionOffset(0);
            setCustomReflectionOpen(false);
            notify('Reflection added to your rotation');
          }}
          className="space-y-4"
        >
          <textarea
            value={newReflection}
            onChange={(e) => setNewReflection(e.target.value)}
            rows={3}
            placeholder="e.g. Give yourself credit for how quietly consistent you have been."
            className="w-full px-3.5 py-2.5 text-sm editorial-input resize-none"
            required
          />
          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setCustomReflectionOpen(false)}
              className="px-4 py-2 text-sm rounded-full border border-[#292A24]/18"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="px-5 py-2 text-sm font-medium rounded-full bg-[#292A24] text-[#F8F0E2]"
            >
              Save reflection
            </button>
          </div>
        </form>
      </Modal>

      <ConfirmDialog
        open={Boolean(confirmDeleteTask)}
        title="Delete task?"
        message={confirmDeleteTask ? `Permanently delete "${confirmDeleteTask.title}"?` : ''}
        onConfirm={() => {
          if (confirmDeleteTask) {
            deleteTask(confirmDeleteTask.id);
            setTaskModalOpen(false);
          }
        }}
        onCancel={() => setConfirmDeleteTask(null)}
      />

      <ConfirmDialog
        open={Boolean(confirmDeleteEvent)}
        title="Delete event?"
        message={confirmDeleteEvent ? `Permanently delete "${confirmDeleteEvent.title}"?` : ''}
        onConfirm={() => {
          if (confirmDeleteEvent) {
            deleteEvent(confirmDeleteEvent.id);
            setEventModalOpen(false);
          }
        }}
        onCancel={() => setConfirmDeleteEvent(null)}
      />

      <QuickCaptureChat
        open={chatOpen}
        initialInput={captureInput}
        onInitialConsumed={() => setCaptureInput('')}
        onClose={() => setChatOpen(false)}
      />
    </div>
  );
};
