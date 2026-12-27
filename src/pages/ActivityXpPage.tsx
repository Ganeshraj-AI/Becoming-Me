import React, { useMemo, useState } from 'react';
import { motion } from 'framer-motion';
import { format, parseISO } from 'date-fns';
import { Flame, Trophy, Star, Calendar, CheckCircle2, Lock, Sparkles } from 'lucide-react';
import { useApp } from '../context/AppContext';
import {
  buildActivityMap,
  computeAchievements,
  computeHeatmapStats,
  computeLevelInfo,
  XP_RULES,
  type DayActivity,
} from '../utils/gamification';
import { cn } from '../utils/cn';
import { PageHeroBanner } from '../components/ui/PageHeroBanner';

const HEAT_COLORS = {
  sage: ['#EDE3D2', '#CFE0CD', '#9BBF99', '#648C67', '#3C5541'],
  terracotta: ['#EDE3D2', '#F0C7BA', '#E1937C', '#C94F32', '#95331E'],
  blue: ['#EDE3D2', '#CBE0E9', '#94BBD0', '#668B9D', '#3E5E70'],
} as const;

export const ActivityXpPage: React.FC = () => {
  const { state } = useApp();
  const [accent, setAccent] = useState<keyof typeof HEAT_COLORS>('sage');
  const [selectedDay, setSelectedDay] = useState<DayActivity | null>(null);
  const [categoryFilter, setCategoryFilter] = useState<string>('All');

  const activityMap = useMemo(() => buildActivityMap(state), [state]);
  const heatmap = useMemo(() => computeHeatmapStats(activityMap), [activityMap]);

  // Real XP calculated from recorded xp_events or actual completed records
  const totalXp = useMemo(() => {
    const logged = state.xpEvents.reduce((s, x) => s + x.xpAmount, 0);
    const completedTasks = state.tasks.filter((t) => t.completed).length;
    const habitChecks = state.habits.reduce((s, h) => s + Object.values(h.logs).filter(Boolean).length, 0);
    const completedGoals = state.goals.filter((g) => g.completed).length;
    const derived =
      completedTasks * XP_RULES.task +
      habitChecks * XP_RULES.habit +
      state.journalEntries.length * XP_RULES.journal +
      completedGoals * XP_RULES.goal +
      state.weeklyReviews.length * XP_RULES.review +
      state.waterLogs.length * 5 +
      state.sleepLogs.length * XP_RULES.sleep +
      state.meditationLogs.length * XP_RULES.meditation;
    return Math.max(logged, derived);
  }, [state]);

  const levelInfo = useMemo(() => computeLevelInfo(totalXp), [totalXp]);
  const achievements = useMemo(
    () => computeAchievements(state, totalXp, heatmap),
    [state, totalXp, heatmap]
  );
  const unlockedCount = achievements.filter((a) => a.unlocked).length;

  const palette = HEAT_COLORS[accent];
  const getCellColor = (count: number) => {
    if (count === 0) return palette[0];
    if (count === 1) return palette[1];
    if (count <= 3) return palette[2];
    if (count <= 5) return palette[3];
    return palette[4];
  };

  // Group 365 days into 53 weekly columns
  const weeks = useMemo(() => {
    const cols: DayActivity[][] = [];
    for (let i = 0; i < heatmap.days.length; i += 7) {
      cols.push(heatmap.days.slice(i, i + 7));
    }
    return cols;
  }, [heatmap.days]);

  const dailyChallenges = useMemo(
    () => [
      { label: 'Complete 2 tasks today', done: state.tasks.filter((t) => t.completed && t.completedAt === format(new Date(), 'yyyy-MM-dd')).length >= 2, xp: 20 },
      { label: 'Check off 1 habit today', done: state.habits.some((h) => h.logs[format(new Date(), 'yyyy-MM-dd')]), xp: 15 },
      { label: 'Log a glass of water', done: state.waterLogs.some((w) => w.date === format(new Date(), 'yyyy-MM-dd')), xp: 10 },
      { label: 'Write a journal reflection', done: state.journalEntries.some((j) => j.date === format(new Date(), 'yyyy-MM-dd')), xp: 10 },
    ],
    [state]
  );

  const categories = ['All', 'Tasks', 'Habits', 'Wellness', 'Reading', 'Mind', 'Milestones'];
  const visibleTrophies = achievements.filter((a) => categoryFilter === 'All' || a.category === categoryFilter);

  return (
    <div className="min-h-screen paper-texture p-5 sm:p-8 lg:p-10 space-y-6">
      <PageHeroBanner
        eyebrow="Consistency & Milestones"
        title="Activity & XP"
        scriptLine="Every quiet effort leaves a mark."
        imageSrc="/images/moment-arch.jpg"
        accentColor="#54745A"
        actions={
          <div className="flex items-center gap-2">
            {(['sage', 'terracotta', 'blue'] as const).map((c) => (
              <button
                key={c}
                onClick={() => setAccent(c)}
                className={cn(
                  'px-3.5 py-1.5 rounded-full text-xs font-medium capitalize border transition-colors shadow-sm',
                  accent === c ? 'bg-[#292A24] text-[#F8F0E2] border-[#292A24]' : 'bg-[#FBF5EA] border-[#292A24]/15'
                )}
              >
                {c}
              </button>
            ))}
          </div>
        }
      >
        <span className="text-[11px] font-medium px-3 py-1 rounded-full bg-[#E9D39D]/80 text-[#292A24]">
          Level {levelInfo.level} · {levelInfo.title}
        </span>
        <span className="text-[11px] font-medium px-3 py-1 rounded-full bg-[#FBF5EA]/90 border border-[#292A24]/14">
          {heatmap.currentStreak} day streak
        </span>
      </PageHeroBanner>

      {/* Top KPI Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="editorial-panel p-5">
          <p className="text-xs text-[#7E786B] flex items-center gap-1.5">
            <Star className="w-3.5 h-3.5 text-[#E8B84C] fill-[#E8B84C]" /> Level {levelInfo.level} · {levelInfo.title}
          </p>
          <p className="font-editorial text-3xl font-bold mt-1">{totalXp} XP</p>
          <div className="h-2 rounded-full bg-[#EAD7BC] mt-3 overflow-hidden">
            <motion.div
              initial={{ width: 0 }}
              animate={{ width: `${levelInfo.xpProgressPct}%` }}
              transition={{ duration: 0.7 }}
              className="h-full rounded-full bg-[#C94F32]"
            />
          </div>
          <p className="text-[10.5px] text-[#7E786B] mt-1">{levelInfo.nextLevelXp} XP to next level</p>
        </div>

        <div className="editorial-panel p-5">
          <p className="text-xs text-[#7E786B] flex items-center gap-1.5">
            <Flame className="w-3.5 h-3.5 text-[#C94F32]" /> Current Streak
          </p>
          <p className="font-editorial text-3xl font-bold mt-1">{heatmap.currentStreak} days</p>
          <p className="text-[11px] text-[#5E594D] mt-2">Longest: {heatmap.longestStreak} days</p>
        </div>

        <div className="editorial-panel p-5">
          <p className="text-xs text-[#7E786B] flex items-center gap-1.5">
            <Calendar className="w-3.5 h-3.5 text-[#54745A]" /> Active Days
          </p>
          <p className="font-editorial text-3xl font-bold mt-1">{heatmap.totalActiveDays}</p>
          <p className="text-[11px] text-[#5E594D] mt-2">In the past 365 days</p>
        </div>

        <div className="editorial-panel-warm p-5">
          <p className="text-xs text-[#7E786B] flex items-center gap-1.5">
            <Trophy className="w-3.5 h-3.5 text-[#C28D28]" /> Trophies
          </p>
          <p className="font-editorial text-3xl font-bold mt-1">{unlockedCount} / {achievements.length}</p>
          <p className="text-[11px] text-[#5E594D] mt-2">Earned through real activity</p>
        </div>
      </div>

      {/* Life Balance Concentric Rings + 365-Day Consistency Heatmap */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-5">
        <section className="xl:col-span-4 editorial-panel p-6 flex flex-col justify-between">
          <h2 className="font-editorial text-2xl font-semibold mb-3">Life balance</h2>
          {(() => {
            const bodyPct = Math.min(100, Math.round(((state.waterLogs.length + state.sleepLogs.length + state.habits.reduce((s, h) => s + Object.values(h.logs).filter(Boolean).length, 0)) / 10) * 100));
            const mindPct = Math.min(100, Math.round(((state.journalEntries.length + state.meditationLogs.length + state.books.length) / 6) * 100));
            const lifePct = Math.min(100, Math.round(((state.tasks.filter((t) => t.completed).length + state.goals.filter((g) => g.completed).length + state.transactions.length) / 8) * 100));
            const avg = Math.round((bodyPct + mindPct + lifePct) / 3);
            const ring = (rad: number, pct: number, color: string) => {
              const c = 2 * Math.PI * rad;
              return (
                <>
                  <circle cx="80" cy="80" r={rad} fill="none" stroke="#EAE0D0" strokeWidth="9" />
                  <circle
                    cx="80"
                    cy="80"
                    r={rad}
                    fill="none"
                    stroke={color}
                    strokeWidth="9"
                    strokeLinecap="round"
                    strokeDasharray={c}
                    strokeDashoffset={c - (pct / 100) * c}
                  />
                </>
              );
            };
            return (
              <div className="flex items-center gap-5">
                <div className="relative w-40 h-40 shrink-0">
                  <svg className="w-full h-full -rotate-90" viewBox="0 0 160 160">
                    {ring(64, bodyPct, '#C97B56')}
                    {ring(50, mindPct, '#9C86C6')}
                    {ring(36, lifePct, '#D4A84D')}
                  </svg>
                  <span className="absolute inset-0 flex items-center justify-center font-editorial text-2xl font-bold text-[#292A24]">
                    {avg}%
                  </span>
                </div>
                <div className="space-y-3 text-sm flex-1">
                  <div className="flex items-center justify-between">
                    <span className="inline-flex items-center gap-2 text-[#5E594D]"><span className="w-2.5 h-2.5 rounded-full bg-[#C97B56]" /> Body</span>
                    <span className="font-semibold tabular-nums">{bodyPct}%</span>
                  </div>
                  <div className="flex items-center justify-between">
                    <span className="inline-flex items-center gap-2 text-[#5E594D]"><span className="w-2.5 h-2.5 rounded-full bg-[#9C86C6]" /> Mind</span>
                    <span className="font-semibold tabular-nums">{mindPct}%</span>
                  </div>
                  <div className="flex items-center justify-between">
                    <span className="inline-flex items-center gap-2 text-[#5E594D]"><span className="w-2.5 h-2.5 rounded-full bg-[#D4A84D]" /> Life</span>
                    <span className="font-semibold tabular-nums">{lifePct}%</span>
                  </div>
                </div>
              </div>
            );
          })()}
        </section>

        <section className="xl:col-span-8 editorial-panel p-6 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="font-editorial text-2xl font-semibold">365-Day Activity Heatmap</h2>
            <p className="text-xs text-[#7E786B]">Tracks real habits, completed tasks, journals, reading, and wellness logs.</p>
          </div>
          <div className="flex items-center gap-1.5 text-[10.5px] text-[#7E786B]">
            <span>Less</span>
            {palette.map((hex) => (
              <span key={hex} className="w-3 h-3 rounded-[3px]" style={{ backgroundColor: hex }} />
            ))}
            <span>More</span>
          </div>
        </div>

        <div className="overflow-x-auto pb-2">
          <div className="inline-flex gap-[3px] min-w-max">
            {weeks.map((week, wIdx) => (
              <div key={wIdx} className="flex flex-col gap-[3px]">
                {week.map((day) => (
                  <button
                    key={day.date}
                    onClick={() => setSelectedDay(day)}
                    title={`${day.date}: ${day.count} ${day.count === 1 ? 'activity' : 'activities'}`}
                    className={cn(
                      'w-[12px] h-[12px] rounded-[3px] transition-transform hover:scale-125 focus:outline-none',
                      selectedDay?.date === day.date && 'ring-2 ring-[#292A24]'
                    )}
                    style={{ backgroundColor: getCellColor(day.count) }}
                  />
                ))}
              </div>
            ))}
          </div>
        </div>

        {selectedDay && (
          <div className="p-4 rounded-2xl bg-[#EFE0C9]/55 border border-[#292A24]/10 flex flex-wrap items-center justify-between gap-3 text-xs">
            <span className="font-editorial text-lg font-semibold text-[#292A24]">
              {format(parseISO(selectedDay.date), 'EEEE, MMM d, yyyy')}
            </span>
            <div className="flex flex-wrap gap-3 text-[#5E594D]">
              <span>Tasks: <strong>{selectedDay.tasks}</strong></span>
              <span>Habits: <strong>{selectedDay.habits}</strong></span>
              <span>Journals: <strong>{selectedDay.journals}</strong></span>
              <span>Reading: <strong>{selectedDay.reading}</strong></span>
              <span>Wellness: <strong>{selectedDay.wellness}</strong></span>
            </div>
          </div>
        )}
        </section>
      </div>

      {/* Daily Challenges + XP History */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        <div className="lg:col-span-6 editorial-panel p-6 space-y-4">
          <h2 className="font-editorial text-2xl font-semibold flex items-center gap-2">
            <Sparkles className="w-5 h-5 text-[#C94F32]" /> Today's Gentle Challenges
          </h2>
          <div className="space-y-2.5">
            {dailyChallenges.map((c) => (
              <div
                key={c.label}
                className={cn(
                  'flex items-center justify-between p-3 rounded-2xl border',
                  c.done ? 'bg-[#54745A]/12 border-[#54745A]/30' : 'bg-[#FBF5EA] border-[#292A24]/10'
                )}
              >
                <span className="inline-flex items-center gap-2.5 text-sm">
                  <CheckCircle2 className={cn('w-4 h-4', c.done ? 'text-[#3C5541]' : 'text-[#292A24]/25')} />
                  <span className={cn(c.done && 'line-through text-[#5E594D]')}>{c.label}</span>
                </span>
                <span className="text-xs font-semibold text-[#C94F32]">+{c.xp} XP</span>
              </div>
            ))}
          </div>
        </div>

        <div className="lg:col-span-6 editorial-panel p-6 space-y-3">
          <h2 className="font-editorial text-2xl font-semibold">Recent XP Activity</h2>
          {state.xpEvents.length === 0 ? (
            <p className="text-xs text-[#7E786B] py-6">
              Your XP ledger will populate as you log sleep, breathing sessions, tasks, and habits.
            </p>
          ) : (
            <div className="space-y-2 max-h-56 overflow-y-auto pr-1">
              {state.xpEvents.slice(0, 12).map((ev) => (
                <div key={ev.id} className="flex items-center justify-between py-2 border-b border-[#292A24]/8 text-xs">
                  <div>
                    <p className="font-medium text-[#292A24]">{ev.label}</p>
                    <p className="text-[10.5px] text-[#7E786B]">{ev.occurredOn} · {ev.sourceType}</p>
                  </div>
                  <span className="font-semibold text-[#3C5541]">+{ev.xpAmount} XP</span>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* 32 Achievement Trophies */}
      <section className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 className="font-editorial text-3xl font-semibold">Achievement Trophies</h2>
          <div className="flex flex-wrap gap-1.5">
            {categories.map((cat) => (
              <button
                key={cat}
                onClick={() => setCategoryFilter(cat)}
                className={cn(
                  'px-3 py-1 rounded-full text-xs border transition-colors',
                  categoryFilter === cat ? 'bg-[#292A24] text-white border-[#292A24]' : 'bg-[#FBF5EA] border-[#292A24]/14'
                )}
              >
                {cat}
              </button>
            ))}
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {visibleTrophies.map((t) => (
            <div
              key={t.id}
              className={cn(
                'rounded-[22px] p-4 border transition-all',
                t.unlocked
                  ? 'bg-[#EFE0C9]/80 border-[#C94F32]/35 shadow-sm'
                  : 'bg-[#FBF5EA]/65 border-[#292A24]/10 opacity-75'
              )}
            >
              <div className="flex items-start justify-between gap-2 mb-2">
                <span
                  className={cn(
                    'w-9 h-9 rounded-xl flex items-center justify-center',
                    t.unlocked ? 'bg-[#C94F32] text-white' : 'bg-[#EAD7BC]/70 text-[#7E786B]'
                  )}
                >
                  {t.unlocked ? <Trophy className="w-4 h-4" /> : <Lock className="w-4 h-4" />}
                </span>
                <span className="text-[10.5px] font-medium text-[#5E594D] tabular-nums">{t.progress}</span>
              </div>
              <p className="font-editorial text-lg font-semibold leading-tight">{t.title}</p>
              <p className="text-[11.5px] text-[#5E594D] mt-0.5">{t.description}</p>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
};
