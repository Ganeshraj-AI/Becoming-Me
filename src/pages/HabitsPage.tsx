import React, { useMemo, useState } from 'react';
import { motion } from 'framer-motion';
import { format, subDays } from 'date-fns';
import { BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer, Cell, CartesianGrid } from 'recharts';
import { Plus, Check, Flame, Archive, Trash2, Edit3, Flower2, Sprout, ArrowRight } from 'lucide-react';
import { useApp } from '../context/AppContext';
import { computeHabitStreak, getTodayISO, getWeekDates, toISODate } from '../utils/format';
import { Modal } from '../components/ui/Modal';
import { ConfirmDialog } from '../components/ui/ConfirmDialog';
import type { Habit } from '../types';
import { cn } from '../utils/cn';
import { PageHeroBanner } from '../components/ui/PageHeroBanner';
import { getHabitArtwork } from '../utils/habitArtwork';
import { XpBurstEffect } from '../components/habits/XpBurstEffect';

const HABIT_COLORS = ['#54745A', '#C94F32', '#668B9D', '#E8B84C', '#8E5A6A', '#7E72B0'];

const CARD_THEMES = [
  {
    bg: '#F3ECE0',
    pillBg: '#E4DFCE',
    archBg: '#E2E4D4',
    barFill: '#3C5541',
    barTrack: '#E0D9C8',
    badgeBg: '#3C5541',
    art: '/images/hero-lemons.jpg',
    lineColor: '#C94F32',
  },
  {
    bg: '#F9E8C4',
    pillBg: '#EED6A1',
    archBg: '#F1D69B',
    barFill: '#D49A30',
    barTrack: '#EBD4A4',
    badgeBg: '#C48A25',
    art: '/images/events-poppy.jpg',
    lineColor: '#C94F32',
  },
  {
    bg: '#DCE6EE',
    pillBg: '#C6D7E5',
    archBg: '#C4D7E6',
    barFill: '#4A6E80',
    barTrack: '#C5D5E2',
    badgeBg: '#3C5C6E',
    art: '/images/moment-arch.jpg',
    lineColor: '#4A6E80',
  },
];

export const HabitsPage: React.FC = () => {
  const { state, stats, addHabit, updateHabit, deleteHabit, toggleHabitLog, setActiveRoute, notify } = useApp();
  const [view, setView] = useState<'week' | 'month'>('week');
  const [showArchived, setShowArchived] = useState(false);
  const [confirmDeleteHabit, setConfirmDeleteHabit] = useState<Habit | null>(null);
  const [burstMap, setBurstMap] = useState<Record<string, number>>({});

  const handleToggleWithXp = (habit: Habit) => {
    const wasDone = Boolean(habit.logs[todayISO]);
    toggleHabitLog(habit.id, todayISO);
    if (!wasDone) {
      const key = Date.now();
      setBurstMap((prev) => ({ ...prev, [habit.id]: key }));
      window.setTimeout(() => {
        setBurstMap((prev) => {
          if (prev[habit.id] !== key) return prev;
          const next = { ...prev };
          delete next[habit.id];
          return next;
        });
      }, 1200);
    }
  };

  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<Habit | null>(null);
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [category, setCategory] = useState('Wellness');
  const [color, setColor] = useState('#54745A');
  const [scheduleType, setScheduleType] = useState<Habit['scheduleType']>('daily');

  const todayISO = getTodayISO();
  const weekDates = useMemo(
    () => getWeekDates(new Date(), state.profile.weekStart === 'sunday' ? 0 : 1),
    [state.profile.weekStart]
  );
  const monthDates = useMemo(() => Array.from({ length: 28 }, (_, i) => subDays(new Date(), 27 - i)), []);

  const visibleHabits = useMemo(
    () => state.habits.filter((h) => (showArchived ? h.archived : !h.archived)),
    [state.habits, showArchived]
  );

  const activeHabits = useMemo(() => state.habits.filter((h) => !h.archived), [state.habits]);
  const doneTodayCount = activeHabits.filter((h) => h.logs[todayISO]).length;

  const chartData = useMemo(() => {
    return weekDates.map((d) => {
      const iso = toISODate(d);
      const count = activeHabits.filter((h) => h.logs[iso]).length;
      return {
        day: format(d, 'EEE'),
        completed: count,
        pct: activeHabits.length ? Math.round((count / activeHabits.length) * 100) : 0,
      };
    });
  }, [activeHabits, weekDates]);

  const openCreate = () => {
    setEditing(null);
    setTitle('');
    setDescription('');
    setCategory('Wellness');
    setColor('#54745A');
    setScheduleType('daily');
    setModalOpen(true);
  };

  const openEdit = (h: Habit) => {
    setEditing(h);
    setTitle(h.title);
    setDescription(h.description || '');
    setCategory(h.category);
    setColor(h.color);
    setScheduleType(h.scheduleType);
    setModalOpen(true);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) return;
    const targetDays = scheduleType === 'weekdays' ? [1, 2, 3, 4, 5] : [0, 1, 2, 3, 4, 5, 6];
    if (editing) {
      updateHabit(editing.id, { title: title.trim(), description, category, color, scheduleType, targetDays });
      notify('Habit updated');
    } else {
      addHabit({ title: title.trim(), description, category, color, scheduleType, targetDays });
    }
    setModalOpen(false);
  };

  return (
    <div className="min-h-screen paper-texture p-5 sm:p-8 lg:p-10 space-y-6">
      {/* Illustrated Editorial Hero */}
      <PageHeroBanner
        eyebrow="Consistency Without Pressure"
        title="Habits"
        scriptLine="Who you’re becoming, one ordinary day at a time."
        imageSrc="/images/hero-lemons.jpg"
        accentColor="#54745A"
        actions={
          <div className="flex flex-wrap items-center gap-2.5">
            <div className="inline-flex rounded-full bg-[#FBF5EA]/90 border border-[#292A24]/14 p-1 shadow-sm">
              {(['week', 'month'] as const).map((v) => (
                <button
                  key={v}
                  onClick={() => setView(v)}
                  className={cn(
                    'px-3.5 py-1.5 rounded-full text-xs font-medium transition-colors',
                    view === v ? 'bg-[#292A24] text-[#F8F0E2]' : 'text-[#5E594D]'
                  )}
                >
                  {v === 'week' ? 'Weekly' : '28 Days'}
                </button>
              ))}
            </div>
            <button
              onClick={openCreate}
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-full bg-[#C94F32] text-[#FBF5EA] text-sm font-medium hover:bg-[#AE4127] shadow-sm transition-colors"
            >
              <Plus className="w-4 h-4" /> New Habit
            </button>
          </div>
        }
      >
        <span className="inline-flex items-center gap-1.5 text-[11px] font-semibold px-3 py-1 rounded-full bg-[#E9D39D]/80 text-[#292A24]">
          <Flame className="w-3.5 h-3.5 text-[#C94F32]" />
          {doneTodayCount} / {activeHabits.length} completed today
        </span>
      </PageHeroBanner>

      {/* =====================================================================
          EDITORIAL ILLUSTRATED HABIT CARDS (Matching Reference Image 1)
      ====================================================================== */}
      <section className="space-y-4">
        <div className="flex items-center justify-between px-1">
          <p className="text-xs font-medium text-[#5E594D]">
            Tap any card to mark today's ritual complete
          </p>
          <button
            onClick={() => setShowArchived((a) => !a)}
            className="text-xs font-medium text-[#5E594D] hover:text-[#292A24] underline underline-offset-2"
          >
            {showArchived ? 'View active habits' : 'View archived'}
          </button>
        </div>

        {visibleHabits.length === 0 ? (
          <div className="editorial-panel py-16 text-center space-y-2">
            <Sprout className="w-8 h-8 text-[#54745A]/65 mx-auto" />
            <p className="font-editorial text-2xl text-[#292A24]">
              {showArchived ? 'No archived habits.' : 'Plant your first gentle ritual.'}
            </p>
            <p className="text-xs text-[#7E786B]">Small steps compound quietly over time.</p>
            {!showArchived && (
              <button
                onClick={openCreate}
                className="mt-3 inline-flex items-center gap-1.5 px-5 py-2 rounded-full bg-[#3C5541] text-[#FBF5EA] text-xs font-medium"
              >
                <Plus className="w-3.5 h-3.5" /> Create your first habit
              </button>
            )}
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
            {visibleHabits.map((habit, idx) => {
              const doneToday = Boolean(habit.logs[todayISO]);
              const weekChecks = weekDates.filter((d) => Boolean(habit.logs[toISODate(d)])).length;
              const weekPct = Math.min(100, Math.round((weekChecks / 7) * 100));
              const streak = computeHabitStreak(habit);
              const theme = getHabitArtwork(habit.title, habit.category, idx, true);
              const burstKey = burstMap[habit.id] ?? null;

              return (
                <motion.div
                  key={habit.id}
                  animate={burstKey ? { scale: [1, 1.022, 1] } : { scale: 1 }}
                  whileHover={{ y: -2 }}
                  transition={{ type: 'spring', stiffness: 360, damping: 24 }}
                  style={{ backgroundColor: theme.bg }}
                  onClick={() => handleToggleWithXp(habit)}
                  className="relative overflow-hidden rounded-[20px] border border-[#292A24]/12 p-4 flex flex-col justify-between gap-3 cursor-pointer shadow-[0_4px_14px_rgba(72,54,34,0.05)] hover:shadow-[0_10px_24px_rgba(72,54,34,0.1)] group"
                >
                  <XpBurstEffect triggerKey={burstKey} xpAmount={15} />
                  {/* Quick actions floating cleanly in top-right corner (always visible on touch) */}
                  <div
                    className="absolute top-2.5 right-2.5 z-10 opacity-100 sm:opacity-0 sm:group-hover:opacity-100 focus-within:opacity-100 flex items-center gap-0.5 rounded-full bg-[#FBF5EA]/95 border border-[#292A24]/12 px-1 py-0.5 shadow-sm transition-opacity"
                    onClick={(e) => e.stopPropagation()}
                  >
                    <button onClick={() => openEdit(habit)} className="p-1 rounded-full hover:bg-black/8" aria-label="Edit habit">
                      <Edit3 className="w-3 h-3" />
                    </button>
                    <button onClick={() => updateHabit(habit.id, { archived: !habit.archived })} className="p-1 rounded-full hover:bg-black/8" aria-label="Archive habit">
                      <Archive className="w-3 h-3" />
                    </button>
                    <button onClick={() => setConfirmDeleteHabit(habit)} className="p-1 rounded-full hover:bg-[#D94B37]/15 text-[#D94B37]" aria-label="Delete habit">
                      <Trash2 className="w-3 h-3" />
                    </button>
                  </div>

                  {/* Top row: status pill + flame streak */}
                  <div className="flex items-center justify-between gap-2 min-w-0">
                    <span
                      style={{ backgroundColor: theme.pillBg }}
                      className="inline-flex items-center gap-1.5 pr-2.5 pl-1 py-0.5 rounded-full text-[10.5px] font-medium text-[#292A24] whitespace-nowrap shrink-0"
                    >
                      <span
                        style={{ backgroundColor: doneToday ? theme.badgeBg : 'rgba(255,255,255,0.75)' }}
                        className={cn(
                          'w-4 h-4 rounded-full flex items-center justify-center border border-[#292A24]/12 transition-colors shrink-0',
                          doneToday ? 'text-white' : 'text-transparent'
                        )}
                      >
                        <Check className="w-2.5 h-2.5 stroke-[2.8]" />
                      </span>
                      {doneToday ? 'Completed today' : 'Tap to complete'}
                    </span>

                    <span className="inline-flex items-center gap-0.5 text-[10.5px] font-medium text-[#292A24] tabular-nums whitespace-nowrap shrink-0 group-hover:opacity-0 transition-opacity">
                      <Flame className="w-3 h-3 text-[#C94F32] fill-[#E8B84C]/65 shrink-0" />
                      {streak} {streak === 1 ? 'day' : 'days'}
                    </span>
                  </div>

                  {/* Middle row: Serif title + fraction + italic cue + Compact Arched Illustration */}
                  <div className="flex items-center justify-between gap-2.5 min-w-0">
                    <div className="min-w-0 flex-1 space-y-0.5">
                      <h3 className="font-editorial text-[20px] font-bold leading-tight text-[#292A24] truncate">
                        {habit.title}
                      </h3>
                      <p className="font-editorial text-[21px] font-bold text-[#292A24] leading-tight tabular-nums">
                        {weekChecks} <span className="text-[13px] font-normal text-[#5E594D]">/ 7 days</span>
                      </p>
                      <p className="font-script text-[16px] text-[#5E594D] leading-snug truncate">
                        {habit.description || (doneToday ? 'Great going!' : 'Ready?')}
                      </p>
                      <svg width="46" height="5" viewBox="0 0 58 6" style={{ color: theme.lineColor }} className="opacity-70">
                        <path d="M1 4.5 Q26 1, 57 4" fill="none" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" />
                      </svg>
                    </div>

                    <div
                      style={{ backgroundColor: theme.archBg }}
                      className="w-[84px] h-[84px] shrink-0 rounded-t-[42px] rounded-b-[14px] overflow-hidden"
                    >
                      <img
                        src={theme.art}
                        alt={theme.alt}
                        loading="lazy"
                        className="w-full h-full object-cover scale-[1.5] mix-blend-multiply contrast-[1.05]"
                      />
                    </div>
                  </div>

                  {/* Bottom progress bar */}
                  <div className="flex items-center gap-2.5 pt-0.5">
                    <div style={{ backgroundColor: theme.barTrack }} className="flex-1 h-2 rounded-full overflow-hidden">
                      <motion.div
                        initial={{ width: 0 }}
                        animate={{ width: `${weekPct}%` }}
                        transition={{ duration: 0.65, ease: 'easeOut' }}
                        style={{ backgroundColor: theme.barFill }}
                        className="h-full rounded-full"
                      />
                    </div>
                    <span className="text-[11.5px] font-semibold text-[#292A24] tabular-nums w-8 text-right shrink-0">
                      {weekPct}%
                    </span>
                  </div>
                </motion.div>
              );
            })}
          </div>
        )}

        {/* Editorial Weekly Summary Ribbon */}
        <div className="flex flex-wrap items-center justify-between gap-4 px-6 py-4 rounded-[20px] bg-[#FBF5EA]/90 border border-[#292A24]/12 shadow-sm">
          <div className="flex items-center gap-4 flex-1 min-w-[220px]">
            <div className="flex-1 max-w-[280px]">
              <p className="text-[10px] font-semibold uppercase tracking-[0.14em] text-[#5E594D] mb-1.5">
                Your Weekly Consistency
              </p>
              <div className="h-2.5 rounded-full bg-[#E3D7C3] overflow-hidden">
                <motion.div
                  initial={{ width: 0 }}
                  animate={{ width: `${stats.habitWeeklyCompletionPct}%` }}
                  transition={{ duration: 0.7 }}
                  className="h-full rounded-full bg-[#3C5541]"
                />
              </div>
            </div>
            <span className="font-editorial text-[28px] font-bold text-[#292A24] tabular-nums">
              {stats.habitWeeklyCompletionPct}%
            </span>
          </div>

          <span className="hidden lg:block h-8 w-[1px] bg-[#292A24]/14" />

          <div className="flex items-center gap-4 flex-wrap">
            <span className="inline-flex items-center gap-2 font-script text-[20px] text-[#292A24]">
              <Flower2 className="w-5 h-5 text-[#E8B84C]" />
              Every small step counts.
            </span>
            <button
              onClick={() => setActiveRoute('activity-xp')}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-[#3C5541] text-[#FBF5EA] text-xs font-medium hover:bg-[#2E4332] transition-colors"
            >
              View Insights <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      </section>

      {/* =====================================================================
          REFINED CHECK-IN MATRIX + CONSISTENCY CHART
      ====================================================================== */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        <div className="lg:col-span-7 editorial-panel p-6 space-y-4">
          <div className="flex items-center justify-between">
            <h3 className="font-editorial text-2xl font-semibold">
              {view === 'week' ? 'Weekly Check-In' : '28-Day Rhythm'}
            </h3>
            <span className="text-[11px] text-[#7E786B]">Click any day to toggle</span>
          </div>

          {visibleHabits.length === 0 ? (
            <p className="text-xs text-[#7E786B] py-6">No habits to track yet.</p>
          ) : (
            <div className="divide-y divide-[#292A24]/8">
              {visibleHabits.map((habit, idx) => {
                const theme = getHabitArtwork(habit.title, habit.category, idx, true);
                const total = Object.values(habit.logs).filter(Boolean).length;
                return (
                  <div key={habit.id} className="py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                    <div className="min-w-[140px]">
                      <p className="text-sm font-semibold text-[#292A24] truncate">{habit.title}</p>
                      <p className="text-[11px] text-[#7E786B]">{total} total check-ins</p>
                    </div>

                    {view === 'week' ? (
                      <div className="flex items-center gap-2">
                        {weekDates.map((d) => {
                          const iso = toISODate(d);
                          const done = Boolean(habit.logs[iso]);
                          const isToday = iso === todayISO;
                          return (
                            <button
                              key={iso}
                              onClick={() => toggleHabitLog(habit.id, iso)}
                              title={format(d, 'MMM d')}
                              className="flex flex-col items-center gap-1 group"
                            >
                              <span
                                className={cn(
                                  'w-8 h-8 rounded-full flex items-center justify-center border transition-all group-hover:scale-110',
                                  done
                                    ? 'text-white border-transparent shadow-sm'
                                    : isToday
                                    ? 'border-[#C94F32] bg-[#C94F32]/8 text-transparent'
                                    : 'border-[#292A24]/20 bg-[#FBF5EA] text-transparent'
                                )}
                                style={done ? { backgroundColor: theme.barFill } : undefined}
                              >
                                <Check className="w-3.5 h-3.5 stroke-[2.6]" />
                              </span>
                              <span className={cn('text-[10px]', isToday ? 'font-bold text-[#292A24]' : 'text-[#7E786B]')}>
                                {format(d, 'EEEEE')}
                              </span>
                            </button>
                          );
                        })}
                      </div>
                    ) : (
                      <div className="flex flex-wrap gap-1 max-w-sm justify-end">
                        {monthDates.map((d) => {
                          const iso = toISODate(d);
                          const done = Boolean(habit.logs[iso]);
                          return (
                            <button
                              key={iso}
                              onClick={() => toggleHabitLog(habit.id, iso)}
                              title={iso}
                              className="w-5 h-5 rounded-[5px] border border-[#292A24]/10 transition-transform hover:scale-125"
                              style={{ backgroundColor: done ? theme.barFill : '#EFE6D8' }}
                            />
                          );
                        })}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </div>

        <div className="lg:col-span-5 editorial-panel p-6 flex flex-col justify-between">
          <div>
            <div className="flex items-start justify-between gap-2 mb-1">
              <h3 className="font-editorial text-2xl font-semibold">Weekly Consistency</h3>
              <span className="text-xs font-semibold px-2.5 py-1 rounded-full bg-[#3C5541]/12 text-[#3C5541] tabular-nums">
                {stats.habitWeeklyCompletionPct}% avg
              </span>
            </div>
            <p className="text-xs text-[#7E786B] mb-5">Daily habits completed this week.</p>
          </div>
          <div className="h-56 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={chartData}>
                <CartesianGrid vertical={false} stroke="rgba(41,42,36,0.08)" strokeDasharray="3 3" />
                <XAxis dataKey="day" axisLine={false} tickLine={false} tick={{ fill: '#5E594D', fontSize: 12 }} />
                <YAxis allowDecimals={false} axisLine={false} tickLine={false} tick={{ fill: '#7E786B', fontSize: 11 }} />
                <Tooltip
                  cursor={{ fill: 'rgba(234,215,188,0.28)' }}
                  contentStyle={{ background: '#FBF5EA', border: '1px solid rgba(41,42,36,0.16)', borderRadius: 12, fontSize: 12 }}
                />
                <Bar dataKey="completed" radius={[10, 10, 4, 4]} maxBarSize={38}>
                  {chartData.map((entry, idx) => (
                    <Cell key={idx} fill={entry.pct >= 60 ? '#3C5541' : '#D49A30'} />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>

      {/* Create / Edit Habit Modal */}
      <Modal open={modalOpen} onClose={() => setModalOpen(false)} title={editing ? 'Edit Habit' : 'New Habit'}>
        <form onSubmit={handleSubmit} className="space-y-4">
          <input type="text" value={title} onChange={(e) => setTitle(e.target.value)} placeholder="Habit name" className="w-full px-3.5 py-2.5 text-sm editorial-input" required />
          <input type="text" value={description} onChange={(e) => setDescription(e.target.value)} placeholder="Gentle cue (e.g. Almost at your daily goal!)" className="w-full px-3.5 py-2 text-sm editorial-input" />
          <div className="grid grid-cols-2 gap-3">
            <input type="text" value={category} onChange={(e) => setCategory(e.target.value)} placeholder="Category" className="w-full px-3 py-2 text-sm editorial-input" />
            <select value={scheduleType} onChange={(e) => setScheduleType(e.target.value as Habit['scheduleType'])} className="w-full px-3 py-2 text-sm editorial-input">
              <option value="daily">Daily</option>
              <option value="weekdays">Weekdays</option>
              <option value="custom">Custom</option>
            </select>
          </div>
          <div className="flex gap-2">
            {HABIT_COLORS.map((c) => (
              <button
                key={c}
                type="button"
                onClick={() => setColor(c)}
                className={cn('w-7 h-7 rounded-full border-2', color === c ? 'border-[#292A24] scale-110' : 'border-transparent')}
                style={{ backgroundColor: c }}
              />
            ))}
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <button type="button" onClick={() => setModalOpen(false)} className="px-4 py-2 text-sm rounded-full border border-[#292A24]/18">Cancel</button>
            <button type="submit" className="px-5 py-2 text-sm font-medium rounded-full bg-[#C94F32] text-white">
              {editing ? 'Save habit' : 'Create habit'}
            </button>
          </div>
        </form>
      </Modal>

      <ConfirmDialog
        open={Boolean(confirmDeleteHabit)}
        title="Delete habit?"
        message={confirmDeleteHabit ? `Permanently delete "${confirmDeleteHabit.title}" and its check-in history?` : ''}
        onConfirm={() => {
          if (confirmDeleteHabit) deleteHabit(confirmDeleteHabit.id);
        }}
        onCancel={() => setConfirmDeleteHabit(null)}
      />
    </div>
  );
};
