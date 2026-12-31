import React, { useEffect, useMemo, useRef, useState } from 'react';
import { toPng } from 'html-to-image';
import {
  addDays,
  addMonths,
  addWeeks,
  endOfMonth,
  endOfWeek,
  format,
  getISOWeek,
  isWithinInterval,
  parseISO,
  startOfMonth,
  startOfWeek,
} from 'date-fns';
import {
  BookOpen,
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  ChevronUp,
  Copy,
  Download,
  Moon,
  Share2,
  Sprout,
  Star,
  X,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import { cn } from '../utils/cn';

type ReviewScope = 'weekly' | 'monthly';

const ENERGY_LABELS: Record<number, string> = {
  1: 'heavy & resting',
  2: 'low & gentle',
  3: 'steady & calm',
  4: 'bright & focused',
  5: 'radiant & grounded',
};

export const WeeklyReviewPage: React.FC = () => {
  const { state, saveWeeklyReview, notify } = useApp();

  const [scope, setScope] = useState<ReviewScope>('weekly');
  const [anchorDate, setAnchorDate] = useState<Date>(() => new Date());
  const [showAllPast, setShowAllPast] = useState(false);
  const [shareOpen, setShareOpen] = useState(false);
  const [exporting, setExporting] = useState(false);
  const posterRef = useRef<HTMLDivElement>(null);

  const periodStart = useMemo(
    () =>
      scope === 'weekly'
        ? startOfWeek(anchorDate, { weekStartsOn: 1 })
        : startOfMonth(anchorDate),
    [anchorDate, scope]
  );

  const periodEnd = useMemo(
    () =>
      scope === 'weekly'
        ? endOfWeek(anchorDate, { weekStartsOn: 1 })
        : endOfMonth(anchorDate),
    [anchorDate, scope]
  );

  const MONTHLY_KEY_YEAR_OFFSET = 1000;
  const encodeReviewKey = (start: Date, reviewScope: 'weekly' | 'monthly'): string => {
    if (reviewScope === 'weekly') return format(start, 'yyyy-MM-dd');
    const shiftedYear = start.getFullYear() + MONTHLY_KEY_YEAR_OFFSET;
    return `${String(shiftedYear).padStart(4, '0')}-${format(start, 'MM')}-01`;
  };
  const decodeReviewKey = (key: string): { scope: 'weekly' | 'monthly'; date: Date } => {
    const year = parseInt(key.slice(0, 4), 10);
    if (Number.isFinite(year) && year >= 2900) {
      const month = Math.max(0, (parseInt(key.slice(5, 7), 10) || 1) - 1);
      return { scope: 'monthly', date: new Date(year - MONTHLY_KEY_YEAR_OFFSET, month, 1) };
    }
    return { scope: 'weekly', date: parseISO(key) };
  };

  const storageKey = encodeReviewKey(periodStart, scope);
  const periodLabel =
    scope === 'weekly'
      ? `Week of ${format(periodStart, 'MMM d, yyyy')}`
      : format(periodStart, 'MMMM yyyy');

  const existing = state.weeklyReviews.find((r) => r.weekStart === storageKey);

  const [bestMoment, setBestMoment] = useState(existing?.bestMoment || '');
  const [whatWentWell, setWhatWentWell] = useState(existing?.whatWentWell || '');
  const [whatCouldImprove, setWhatCouldImprove] = useState(existing?.whatCouldImprove || '');
  const [nextWeekFocus, setNextWeekFocus] = useState(existing?.nextWeekFocus || '');
  const [energyRating, setEnergyRating] = useState(existing?.energyRating || 4);

  // Sync form fields whenever period or saved record changes
  useEffect(() => {
    setBestMoment(existing?.bestMoment || '');
    setWhatWentWell(existing?.whatWentWell || '');
    setWhatCouldImprove(existing?.whatCouldImprove || '');
    setNextWeekFocus(existing?.nextWeekFocus || '');
    setEnergyRating(existing?.energyRating || 4);
  }, [storageKey, existing?.id, existing?.savedAt]);

  // --- 4 Live Performance Pillars ---
  const pillars = useMemo(() => {
    const startStr = format(periodStart, 'yyyy-MM-dd');
    const endStr = format(periodEnd, 'yyyy-MM-dd');
    const inPeriod = (dateStr?: string) => {
      if (!dateStr) return false;
      try {
        return isWithinInterval(parseISO(dateStr), { start: periodStart, end: periodEnd });
      } catch {
        return false;
      }
    };

    // 1. Tasks
    const periodTasks = state.tasks.filter((t) => {
      const refDate = t.dueDate || t.createdAt?.slice(0, 10);
      return inPeriod(refDate);
    });
    const scopedTasks = periodTasks.length > 0 ? periodTasks : state.tasks;
    const tasksDone = scopedTasks.filter((t) => t.completed).length;
    const tasksTotal = scopedTasks.length;
    const focusRate = tasksTotal > 0 ? Math.round((tasksDone / tasksTotal) * 100) : 0;
    const todayStr = format(new Date(), 'yyyy-MM-dd');
    const overdueCount = state.tasks.filter(
      (t) => !t.completed && t.dueDate && t.dueDate < todayStr
    ).length;

    // 2. Habit Rhythm
    const periodHabitLogs = state.habits.reduce((acc, h) => {
      const hit = Object.entries(h.logs || {}).filter(
        ([d, done]) => done && d >= startStr && d <= endStr
      ).length;
      return acc + hit;
    }, 0);
    const daysCount = Math.max(
      1,
      Math.round((periodEnd.getTime() - periodStart.getTime()) / 86400000) + 1
    );
    const possibleHabitLogs = state.habits.length * daysCount;
    const habitPct =
      possibleHabitLogs > 0 ? Math.min(100, Math.round((periodHabitLogs / possibleHabitLogs) * 100)) : 0;
    const keptHabits = state.habits.filter((h) =>
      Object.entries(h.logs || {}).some(([d, done]) => done && d >= startStr && d <= endStr)
    ).length;
    const bestStreak = state.habits.reduce((maxStreak, h) => {
      let streak = 0;
      let cursor = new Date();
      for (let i = 0; i < 60; i += 1) {
        const key = format(cursor, 'yyyy-MM-dd');
        if (h.logs?.[key]) {
          streak += 1;
          cursor = addDays(cursor, -1);
        } else if (i === 0) {
          cursor = addDays(cursor, -1);
        } else {
          break;
        }
      }
      return Math.max(maxStreak, streak);
    }, 0);

    // 3. Reading & Mind
    const pagesTotal = state.books.reduce((s, b) => s + (b.currentPage || 0), 0);
    const readingCount = state.books.filter((b) => b.status === 'reading').length;
    const finishedCount = state.books.filter((b) => b.status === 'completed').length;

    // 4. Wellness & Sleep
    const sleepInPeriod = state.sleepLogs.filter((s) => s.date >= startStr && s.date <= endStr);
    const sleepAvgHours =
      sleepInPeriod.length > 0
        ? (
            sleepInPeriod.reduce((s, l) => s + l.durationMinutes, 0) /
            sleepInPeriod.length /
            60
          ).toFixed(1)
        : '0.0';

    const waterInPeriod = state.waterLogs.filter((w) => w.date >= startStr && w.date <= endStr);
    const waterByDay = new Map<string, number>();
    waterInPeriod.forEach((w) =>
      waterByDay.set(w.date, (waterByDay.get(w.date) || 0) + w.amountMl)
    );
    const waterAvgLiters =
      waterByDay.size > 0
        ? (
            Array.from(waterByDay.values()).reduce((a, b) => a + b, 0) /
            waterByDay.size /
            1000
          ).toFixed(1)
        : '0.0';

    return {
      tasksDone,
      tasksTotal,
      focusRate,
      overdueCount,
      habitPct,
      keptHabits,
      totalHabits: state.habits.length,
      bestStreak,
      pagesTotal,
      readingCount,
      finishedCount,
      sleepAvgHours,
      waterAvgLiters,
    };
  }, [state.tasks, state.habits, state.books, state.sleepLogs, state.waterLogs, periodStart, periodEnd]);

  const handleNavigatePeriod = (dir: -1 | 1) => {
    setAnchorDate((prev) =>
      scope === 'weekly' ? addWeeks(prev, dir) : addMonths(prev, dir)
    );
  };

  const handleSave = (e?: React.FormEvent) => {
    e?.preventDefault();
    saveWeeklyReview({
      weekStart: storageKey,
      bestMoment,
      whatWentWell,
      whatCouldImprove,
      nextWeekFocus,
      energyRating,
    });
    notify('Review saved', `${periodLabel} has been saved quietly.`);
  };

  const handleCopySummaryText = async () => {
    const lines = [
      `becoming me. — ${periodLabel}`,
      `Energy: ${energyRating}/5 (${ENERGY_LABELS[energyRating]})`,
      '',
      `Tasks: ${pillars.tasksDone}/${pillars.tasksTotal} (${pillars.focusRate}%)`,
      `Habit Rhythm: ${pillars.habitPct}% (${pillars.keptHabits}/${pillars.totalHabits} kept)`,
      `Reading: ${pillars.pagesTotal} pgs`,
      `Wellness: ${pillars.sleepAvgHours}h sleep avg · ${pillars.waterAvgLiters}L water avg`,
      bestMoment ? `\nBest moment: ${bestMoment}` : '',
      whatWentWell ? `Went well: ${whatWentWell}` : '',
      nextWeekFocus ? `Next focus: ${nextWeekFocus}` : '',
    ]
      .filter(Boolean)
      .join('\n');

    try {
      await navigator.clipboard.writeText(lines);
      notify('Summary copied', 'Your review text is ready to paste.');
    } catch {
      notify('Could not copy', 'Please copy manually from your browser.', 'error');
    }
  };

  const handleDownloadPoster = async () => {
    const node = posterRef.current;
    if (!node) return;
    setExporting(true);
    const prevWidth = node.style.width;
    const prevHeight = node.style.height;
    const prevMaxWidth = node.style.maxWidth;
    try {
      // Lock export node to an exact 4:5 frame (540x675 @ 2x => 1080x1350 PNG)
      node.style.width = '540px';
      node.style.height = '675px';
      node.style.maxWidth = 'none';
      await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));
      const dataUrl = await toPng(node, {
        width: 540,
        height: 675,
        pixelRatio: 2,
        cacheBust: true,
        skipAutoScale: true,
        backgroundColor: '#F6EFE2',
      });
      const link = document.createElement('a');
      link.download = `becoming-me-${scope}-review-${storageKey}.png`;
      link.href = dataUrl;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      notify('Review exported!', 'Saved your 1080×1350 review card as a PNG.');
    } catch (err) {
      console.error('Review poster export failed:', err);
      notify('Export failed', 'Could not export the review image. Please try again.', 'error');
    } finally {
      node.style.width = prevWidth;
      node.style.height = prevHeight;
      node.style.maxWidth = prevMaxWidth;
      setExporting(false);
    }
  };

  const pastReviews = useMemo(
    () =>
      [...state.weeklyReviews].sort((a, b) => b.weekStart.localeCompare(a.weekStart)),
    [state.weeklyReviews]
  );

  const visiblePast = showAllPast ? pastReviews : pastReviews.slice(0, 2);

  return (
    <div className="min-h-screen paper-texture px-5 sm:px-8 lg:px-10 py-6 sm:py-8 space-y-6">
      {/* Top Hero Banner with Seamlessly Blended Lemon Branch Illustration */}
      <header className="relative overflow-hidden rounded-[22px] bg-[#FBF5EA] border border-[#292A24]/12 shadow-[0_4px_18px_rgba(41,42,36,0.06)] px-6 sm:px-8 py-6">
        <div
          aria-hidden="true"
          className="pointer-events-none select-none hidden md:flex items-center justify-center absolute inset-0 overflow-hidden"
        >
          <img
            src="/images/hero-lemons.jpg"
            alt=""
            style={{
              WebkitMaskImage:
                'radial-gradient(ellipse 68% 88% at 50% 50%, black 38%, transparent 100%)',
              maskImage:
                'radial-gradient(ellipse 68% 88% at 50% 50%, black 38%, transparent 100%)',
            }}
            className="h-[165%] w-auto max-w-none object-contain opacity-90 mix-blend-multiply"
          />
        </div>

        <div className="relative z-10 flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
          <div>
            <h1 className="font-editorial text-[36px] sm:text-[42px] font-bold text-[#292A24] leading-none">
              Review<span className="text-[#C94F32]">.</span>
            </h1>
            <p className="font-script text-[24px] text-[#4E4A40] leading-tight mt-0.5">
              Pause, notice, begin again.
            </p>
          </div>

          <div className="flex flex-col items-start lg:items-end gap-2.5">
            {/* Top row: Weekly/Monthly toggle + Period stepper */}
            <div className="flex flex-wrap items-center gap-2">
              <div className="inline-flex items-center p-0.5 rounded-full bg-[#EFE7D9]/90 border border-[#292A24]/12 shadow-xs">
                {(['weekly', 'monthly'] as const).map((mode) => (
                  <button
                    key={mode}
                    type="button"
                    onClick={() => setScope(mode)}
                    className={cn(
                      'px-3.5 py-1 rounded-full text-xs font-medium capitalize transition-colors',
                      scope === mode
                        ? 'bg-[#F8EAE4] text-[#C94F32] border border-[#C94F32]/30 shadow-xs'
                        : 'text-[#5E594D] hover:text-[#292A24]'
                    )}
                  >
                    {mode}
                  </button>
                ))}
              </div>

              <div className="inline-flex items-center gap-1 rounded-full bg-[#FFFEFB]/95 border border-[#292A24]/14 px-2 py-1 shadow-xs">
                <button
                  type="button"
                  onClick={() => handleNavigatePeriod(-1)}
                  aria-label="Previous period"
                  className="p-1 rounded-full text-[#5E594D] hover:bg-[#EFE0C9]/70 hover:text-[#292A24]"
                >
                  <ChevronLeft className="w-3.5 h-3.5" />
                </button>
                <span className="px-2 text-xs font-semibold text-[#292A24] whitespace-nowrap">
                  {periodLabel}
                </span>
                <button
                  type="button"
                  onClick={() => handleNavigatePeriod(1)}
                  aria-label="Next period"
                  className="p-1 rounded-full text-[#5E594D] hover:bg-[#EFE0C9]/70 hover:text-[#292A24]"
                >
                  <ChevronRight className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>

            {/* Bottom row: Share Card + Save Review */}
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setShareOpen(true)}
                className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full bg-[#FFFEFB]/95 border border-[#292A24]/14 text-xs font-medium text-[#292A24] hover:bg-[#EFE0C9]/65 shadow-xs transition-colors focus:outline-none"
              >
                <Share2 className="w-3.5 h-3.5" /> Share Card
              </button>
              <button
                type="button"
                onClick={() => handleSave()}
                className="inline-flex items-center gap-1.5 px-4 py-1.5 rounded-full bg-[#C94F32] text-[#FBF5EA] text-xs font-medium hover:bg-[#AE4127] shadow-sm transition-colors"
              >
                Save Review
              </button>
            </div>
          </div>
        </div>
      </header>

      {/* The 4 Performance Pillars */}
      <section className="space-y-3">
        <h2 className="font-editorial text-[22px] font-bold text-[#292A24]">
          The 4 {scope === 'weekly' ? 'Weekly' : 'Monthly'} Performance Pillars
        </h2>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {/* Tasks Completed */}
          <div className="rounded-[20px] bg-[#FBF5EA] border border-[#292A24]/11 p-5 shadow-[0_3px_14px_rgba(41,42,36,0.04)] flex items-start justify-between gap-3">
            <div className="space-y-1.5 min-w-0">
              <p className="text-xs font-medium text-[#5E594D]">Tasks Completed</p>
              <p className="font-editorial text-[30px] font-bold text-[#292A24] leading-none">
                {pillars.tasksDone} / {pillars.tasksTotal}
              </p>
              <p className="text-[11.5px] text-[#7E786B] truncate">
                {pillars.focusRate}% focus rate · {pillars.overdueCount} overdue
              </p>
            </div>
            <span className="w-10 h-10 rounded-full bg-[#F2DFD6] text-[#C94F32] flex items-center justify-center shrink-0">
              <CheckCircle2 className="w-5 h-5" strokeWidth={1.8} />
            </span>
          </div>

          {/* Habit Rhythm */}
          <div className="rounded-[20px] bg-[#FBF5EA] border border-[#292A24]/11 p-5 shadow-[0_3px_14px_rgba(41,42,36,0.04)] flex items-start justify-between gap-3">
            <div className="space-y-1.5 min-w-0">
              <p className="text-xs font-medium text-[#5E594D]">Habit Rhythm</p>
              <p className="font-editorial text-[30px] font-bold text-[#292A24] leading-none">
                {pillars.habitPct}%
              </p>
              <p className="text-[11.5px] text-[#7E786B] truncate">
                {pillars.keptHabits} of {pillars.totalHabits} habits kept · {pillars.bestStreak}-day streak
              </p>
            </div>
            <span className="w-10 h-10 rounded-full bg-[#DFE8DA] text-[#54745A] flex items-center justify-center shrink-0">
              <Sprout className="w-5 h-5" strokeWidth={1.8} />
            </span>
          </div>

          {/* Reading & Mind */}
          <div className="rounded-[20px] bg-[#FBF5EA] border border-[#292A24]/11 p-5 shadow-[0_3px_14px_rgba(41,42,36,0.04)] flex items-start justify-between gap-3">
            <div className="space-y-1.5 min-w-0">
              <p className="text-xs font-medium text-[#5E594D]">Reading & Mind</p>
              <p className="font-editorial text-[30px] font-bold text-[#292A24] leading-none">
                {pillars.pagesTotal} pgs
              </p>
              <p className="text-[11.5px] text-[#7E786B] truncate">
                {pillars.readingCount} in progress · {pillars.finishedCount} finished
              </p>
            </div>
            <span className="w-10 h-10 rounded-full bg-[#F2E6CE] text-[#B5822D] flex items-center justify-center shrink-0">
              <BookOpen className="w-5 h-5" strokeWidth={1.8} />
            </span>
          </div>

          {/* Wellness & Sleep */}
          <div className="rounded-[20px] bg-[#FBF5EA] border border-[#292A24]/11 p-5 shadow-[0_3px_14px_rgba(41,42,36,0.04)] flex items-start justify-between gap-3">
            <div className="space-y-1.5 min-w-0">
              <p className="text-xs font-medium text-[#5E594D]">Wellness & Sleep</p>
              <p className="font-editorial text-[30px] font-bold text-[#292A24] leading-none">
                {pillars.sleepAvgHours}h · {pillars.waterAvgLiters}L
              </p>
              <p className="text-[11.5px] text-[#7E786B] truncate">
                {pillars.sleepAvgHours}h sleep avg · {pillars.waterAvgLiters}L water
              </p>
            </div>
            <span className="w-10 h-10 rounded-full bg-[#DFE6EE] text-[#5C7D96] flex items-center justify-center shrink-0">
              <Moon className="w-5 h-5" strokeWidth={1.8} />
            </span>
          </div>
        </div>
      </section>

      {/* 2-Column Reflection & Past Reviews Grid */}
      <form onSubmit={handleSave} className="grid grid-cols-1 lg:grid-cols-2 gap-5 items-stretch">
        {/* Left Card: Pause & Reflect */}
        <section className="rounded-[22px] bg-[#FBF5EA] border border-[#292A24]/12 p-6 sm:p-7 shadow-[0_4px_16px_rgba(41,42,36,0.04)] flex flex-col gap-5">
          <h2 className="font-editorial text-[24px] font-bold text-[#292A24] leading-tight">
            Pause & Reflect
          </h2>

          <div className="space-y-2">
            <label className="block text-[13px] font-medium text-[#3B3932]">
              Best moment of the {scope === 'weekly' ? 'week' : 'month'}
            </label>
            <textarea
              value={bestMoment}
              onChange={(e) => setBestMoment(e.target.value)}
              rows={3}
              placeholder="A quiet sunset walk along the coastal trail, completely off the screen."
              className="w-full rounded-[14px] bg-[#FFFEFB] border border-[#292A24]/12 px-4 py-3 text-[13.5px] italic text-[#292A24] placeholder:text-[#968E7F] focus:outline-none focus:border-[#C94F32]/45 resize-y"
            />
          </div>

          <div className="space-y-2">
            <label className="block text-[13px] font-medium text-[#3B3932]">
              What could improve gently?
            </label>
            <textarea
              value={whatCouldImprove}
              onChange={(e) => setWhatCouldImprove(e.target.value)}
              rows={3}
              placeholder="Rushing into work before breakfast. Next week: 10 mins of quiet tea first."
              className="w-full rounded-[14px] bg-[#FFFEFB] border border-[#292A24]/12 px-4 py-3 text-[13.5px] italic text-[#292A24] placeholder:text-[#968E7F] focus:outline-none focus:border-[#C94F32]/45 resize-y"
            />
          </div>

          <div className="pt-1 mt-auto space-y-2">
            <p className="text-[13px] font-medium text-[#3B3932]">
              {scope === 'weekly' ? 'Week' : 'Month'} energy
            </p>
            <div className="flex flex-wrap items-center gap-2">
              <div className="flex items-center gap-1">
                {[1, 2, 3, 4, 5].map((n) => (
                  <button
                    key={n}
                    type="button"
                    onClick={() => setEnergyRating(n)}
                    aria-label={`Rate energy ${n} out of 5`}
                    className="transition-transform hover:scale-110"
                  >
                    <Star
                      className={cn(
                        'w-6 h-6 transition-colors',
                        n <= energyRating
                          ? 'text-[#C94F32] fill-[#D46B4C]'
                          : 'text-[#292A24]/20 fill-transparent'
                      )}
                    />
                  </button>
                ))}
              </div>
              <span className="text-[13px] italic text-[#5E594D] ml-1">
                {ENERGY_LABELS[energyRating]}
              </span>
            </div>
          </div>
        </section>

        {/* Right Card: Looking Ahead & Past Reviews */}
        <section className="rounded-[22px] bg-[#FBF5EA] border border-[#292A24]/12 p-6 sm:p-7 shadow-[0_4px_16px_rgba(41,42,36,0.04)] flex flex-col gap-5">
          <h2 className="font-editorial text-[24px] font-bold text-[#292A24] leading-tight">
            Looking Ahead & Past Reviews
          </h2>

          <div className="space-y-2">
            <label className="block text-[13px] font-medium text-[#3B3932]">
              What went well?
            </label>
            <textarea
              value={whatWentWell}
              onChange={(e) => setWhatWentWell(e.target.value)}
              rows={3}
              placeholder="Small wins, steady habits, moments you want to repeat."
              className="w-full rounded-[14px] bg-[#FFFEFB] border border-[#292A24]/12 px-4 py-3 text-[13.5px] italic text-[#292A24] placeholder:text-[#968E7F] focus:outline-none focus:border-[#C94F32]/45 resize-y"
            />
          </div>

          <div className="space-y-2">
            <label className="block text-[13px] font-medium text-[#3B3932]">
              What should I focus on next {scope === 'weekly' ? 'week' : 'month'}?
            </label>
            <textarea
              value={nextWeekFocus}
              onChange={(e) => setNextWeekFocus(e.target.value)}
              rows={3}
              placeholder="Consistency over speed. Rest when needed, but keep moving."
              className="w-full rounded-[14px] bg-[#FFFEFB] border border-[#292A24]/12 px-4 py-3 text-[13.5px] italic text-[#292A24] placeholder:text-[#968E7F] focus:outline-none focus:border-[#C94F32]/45 resize-y"
            />
          </div>

          {/* Embedded Past Weekly Reviews Strip */}
          <div className="mt-auto rounded-[16px] bg-[#F3E8D4]/75 border border-[#292A24]/10 p-4 space-y-2.5">
            <button
              type="button"
              onClick={() => setShowAllPast((s) => !s)}
              className="w-full flex items-center justify-between text-left"
            >
              <span className="text-[13px] font-semibold text-[#292A24]">
                Past Weekly Reviews
              </span>
              {showAllPast ? (
                <ChevronUp className="w-4 h-4 text-[#5E594D]" />
              ) : (
                <ChevronDown className="w-4 h-4 text-[#5E594D]" />
              )}
            </button>

            {pastReviews.length === 0 ? (
              <p className="font-script text-[18px] text-[#6E685C]">
                Your saved reviews will appear gently here.
              </p>
            ) : (
              <div className="space-y-2">
                <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5 text-[12px] text-[#4E4A40]">
                  {visiblePast.map((wr) => {
                    const decoded = decodeReviewKey(wr.weekStart);
                    const start = decoded.date;
                    const end = addDays(start, 6);
                    const label =
                      decoded.scope === 'monthly'
                        ? format(start, 'MMMM yyyy')
                        : `${format(start, 'MMM d')} – ${format(end, 'MMM d')}`;
                    return (
                      <button
                        key={wr.id}
                        type="button"
                        onClick={() => {
                          setScope(decoded.scope);
                          setAnchorDate(start);
                        }}
                        className={cn(
                          'inline-flex items-center gap-1.5 px-3 py-1 rounded-full border transition-colors outline-none focus:outline-none focus-visible:outline-none',
                          wr.weekStart === storageKey
                            ? 'bg-[#F8EAE4] border-[#C94F32]/30 font-semibold text-[#C94F32]'
                            : 'bg-[#FFFEFB]/75 border-[#292A24]/12 text-[#4E4A40] hover:border-[#C94F32]/30 hover:text-[#C94F32]'
                        )}
                      >
                        <Check className="w-3 h-3 text-[#54745A]" />
                        {label} ({wr.energyRating}★)
                      </button>
                    );
                  })}

                  {pastReviews.length > 2 && (
                    <button
                      type="button"
                      onClick={() => setShowAllPast((s) => !s)}
                      className="text-[12px] font-medium text-[#3B3932] hover:text-[#C94F32] transition-colors"
                    >
                      {showAllPast ? 'Show fewer' : 'View all past reviews →'}
                    </button>
                  )}
                </div>
              </div>
            )}
          </div>
        </section>
      </form>

      {/* Keepsake Share Card Export Modal */}
      {shareOpen && (
        <div
          className="fixed inset-0 z-50 bg-[#292A24]/50 backdrop-blur-[2px] flex items-center justify-center p-4 overflow-y-auto"
          onClick={() => setShareOpen(false)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-[540px] my-auto space-y-3"
          >
            {/* Modal action bar */}
            <div className="flex items-center justify-between gap-2 px-1">
              <span className="text-xs font-medium text-[#FBF5EA]">
                Review Keepsake Card
              </span>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={handleCopySummaryText}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-[#FBF5EA]/95 text-[#292A24] text-xs font-medium hover:bg-white shadow-sm"
                >
                  <Copy className="w-3.5 h-3.5" /> Copy Text
                </button>
                <button
                  type="button"
                  onClick={handleDownloadPoster}
                  disabled={exporting}
                  className="inline-flex items-center gap-1.5 px-4 py-1.5 rounded-full bg-[#C94F32] text-[#FBF5EA] text-xs font-medium hover:bg-[#AE4127] shadow-sm disabled:opacity-60"
                >
                  <Download className="w-3.5 h-3.5" />
                  {exporting ? 'Exporting...' : 'Download PNG'}
                </button>
                <button
                  type="button"
                  onClick={() => setShareOpen(false)}
                  aria-label="Close share modal"
                  className="p-1.5 rounded-full bg-[#FBF5EA]/90 text-[#292A24] hover:bg-white"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>

            {/* Capturable Keepsake Poster */}
            <div
              ref={posterRef}
              className="relative overflow-hidden rounded-[26px] bg-[#F6EFE2] p-5 shadow-2xl border border-[#292A24]/15 aspect-[4/5] flex flex-col"
            >
              {/* Soft inner dashed border frame */}
              <div className="relative rounded-[20px] border border-dashed border-[#292A24]/22 px-6 py-7 space-y-5 bg-[#F8F2E7]/85 flex-1 overflow-hidden">
                {/* Decorative corner botanical images */}
                <img
                  src="/images/hero-lemons.jpg"
                  alt=""
                  className="pointer-events-none select-none w-24 h-24 object-contain opacity-80 mix-blend-multiply absolute -top-2 -left-2 -rotate-12"
                />
                <img
                  src="/images/hero-lemons.jpg"
                  alt=""
                  className="pointer-events-none select-none w-24 h-24 object-contain opacity-85 mix-blend-multiply absolute -bottom-2 -right-2 rotate-12 scale-x-[-1]"
                />

                {/* Poster Header */}
                <div className="relative text-center space-y-1.5">
                  <p className="text-[11px] font-semibold uppercase tracking-[0.2em] text-[#C94F32]">
                    ✦ {scope === 'weekly' ? 'Weekly Review' : 'Monthly Review'} ✦
                  </p>
                  <span className="inline-block px-3.5 py-0.5 rounded-full bg-[#EBE1CF] text-[10.5px] font-semibold uppercase tracking-[0.08em] text-[#4E4A40]">
                    {scope === 'weekly'
                      ? `${format(periodStart, 'MMM d')} – ${format(periodEnd, 'MMM d, yyyy')}`
                      : format(periodStart, 'MMMM yyyy')}
                  </span>
                  <h2 className="font-editorial text-[42px] font-bold text-[#292A24] leading-[1.05] pt-1">
                    {scope === 'weekly' ? 'A Week Lived' : 'A Month Lived'}
                    <span className="text-[#C94F32]">.</span>
                  </h2>
                  <p className="font-script text-[25px] text-[#4A463D] leading-none">
                    Pause, notice, begin again.
                  </p>
                </div>

                {/* Milestones Panel */}
                <div className="relative rounded-[18px] bg-[#FFFEFB]/90 border border-[#292A24]/12 shadow-[0_4px_14px_rgba(41,42,36,0.05)] px-5 py-5 space-y-4">
                  {/* Verified Rhythm Stamp */}
                  <div className="absolute -top-3.5 -right-2 rotate-6 rounded-[10px] bg-[#F4ECD9] border border-[#54745A]/35 px-2.5 py-1 shadow-sm flex items-center gap-1">
                    <Sprout className="w-3.5 h-3.5 text-[#54745A]" />
                    <span className="text-[9.5px] font-semibold uppercase tracking-[0.06em] text-[#3C5541] leading-none">
                      Verified Rhythm
                    </span>
                  </div>

                  <p className="text-center text-[11px] font-semibold uppercase tracking-[0.16em] text-[#C94F32]">
                    {scope === 'weekly'
                      ? `Week ${getISOWeek(periodStart)} Milestones`
                      : `${format(periodStart, 'MMMM')} Milestones`}
                  </p>

                  {/* Ring + Big % + Streak */}
                  <div className="flex items-center justify-center gap-5">
                    <svg className="w-20 h-20 -rotate-90 shrink-0" viewBox="0 0 80 80">
                      <circle
                        cx="40"
                        cy="40"
                        r="31"
                        fill="none"
                        stroke="#E3ECE0"
                        strokeWidth="8"
                      />
                      <circle
                        cx="40"
                        cy="40"
                        r="31"
                        fill="none"
                        stroke="#7F9B76"
                        strokeWidth="8"
                        strokeLinecap="round"
                        strokeDasharray={2 * Math.PI * 31}
                        strokeDashoffset={2 * Math.PI * 31 * (1 - pillars.habitPct / 100)}
                      />
                    </svg>

                    <div className="text-left">
                      <p className="font-editorial text-[46px] font-bold text-[#292A24] leading-none">
                        {pillars.habitPct}%
                      </p>
                      <div className="flex items-center gap-0.5 mt-1">
                        {[1, 2, 3, 4, 5].map((n) => (
                          <Star
                            key={n}
                            className={cn(
                              'w-3.5 h-3.5',
                              n <= energyRating
                                ? 'text-[#C94F32] fill-[#D46B4C]'
                                : 'text-[#292A24]/18'
                            )}
                          />
                        ))}
                        <span className="text-[10.5px] font-medium text-[#5E594D] ml-1.5">
                          {pillars.bestStreak}-day streak
                        </span>
                      </div>
                    </div>
                  </div>

                  <p className="text-center text-[10px] font-semibold uppercase tracking-[0.12em] text-[#5E594D]">
                    {scope === 'weekly' ? 'Weekly' : 'Monthly'} Rhythm · {pillars.keptHabits} of{' '}
                    {pillars.totalHabits} habits kept
                  </p>

                  {/* 3 Stat Tiles */}
                  <div className="grid grid-cols-3 gap-2.5 pt-1">
                    <div className="rounded-[12px] bg-[#F7F1E6] border border-[#292A24]/10 py-2.5 px-2 text-center">
                      <p className="font-editorial text-[19px] font-bold text-[#292A24] leading-none">
                        {pillars.tasksDone} / {pillars.tasksTotal}
                      </p>
                      <p className="text-[9px] text-[#6E685C] mt-1 leading-tight">
                        Tasks · {pillars.focusRate}% focus
                      </p>
                    </div>
                    <div className="rounded-[12px] bg-[#F7F1E6] border border-[#292A24]/10 py-2.5 px-2 text-center">
                      <p className="font-editorial text-[19px] font-bold text-[#292A24] leading-none">
                        {pillars.pagesTotal} pgs
                      </p>
                      <p className="text-[9px] text-[#6E685C] mt-1 leading-tight">
                        Reading · {pillars.readingCount} active
                      </p>
                    </div>
                    <div className="rounded-[12px] bg-[#F7F1E6] border border-[#292A24]/10 py-2.5 px-2 text-center">
                      <p className="font-editorial text-[19px] font-bold text-[#292A24] leading-none">
                        {pillars.sleepAvgHours}h / {pillars.waterAvgLiters}L
                      </p>
                      <p className="text-[9px] text-[#6E685C] mt-1 leading-tight">
                        Rest · sleep & water
                      </p>
                    </div>
                  </div>
                </div>

                {/* Taped Reflection Strip */}
                <div className="relative rounded-[14px] bg-[#FFFEFB]/92 border border-[#292A24]/10 px-5 py-4 space-y-2.5 shadow-sm">
                  <span className="absolute -top-2 left-1/2 -translate-x-1/2 w-14 h-3.5 bg-[#E6DAC4]/85 rounded-[2px] -rotate-1" />
                  <div className="flex items-baseline gap-3 border-b border-[#292A24]/8 pb-2">
                    <span className="text-[9.5px] font-semibold uppercase tracking-[0.12em] text-[#5E594D] w-[88px] shrink-0">
                      Best Moment
                    </span>
                    <span className="font-script text-[18px] text-[#292A24] leading-snug">
                      {bestMoment.trim() || 'Quiet moments well-lived.'}
                    </span>
                  </div>
                  <div className="flex items-baseline gap-3 border-b border-[#292A24]/8 pb-2">
                    <span className="text-[9.5px] font-semibold uppercase tracking-[0.12em] text-[#5E594D] w-[88px] shrink-0">
                      One Small Win
                    </span>
                    <span className="font-script text-[18px] text-[#292A24] leading-snug">
                      {whatWentWell.trim() || 'Showed up gently every day.'}
                    </span>
                  </div>
                  <div className="flex items-center gap-3">
                    <span className="text-[9.5px] font-semibold uppercase tracking-[0.12em] text-[#5E594D] w-[88px] shrink-0">
                      {scope === 'weekly' ? 'Week Energy' : 'Month Energy'}
                    </span>
                    <div className="flex items-center gap-0.5">
                      {[1, 2, 3, 4, 5].map((n) => (
                        <Star
                          key={n}
                          className={cn(
                            'w-3.5 h-3.5',
                            n <= energyRating
                              ? 'text-[#C94F32] fill-[#D46B4C]'
                              : 'text-[#292A24]/18'
                          )}
                        />
                      ))}
                      <span className="font-script text-[17px] text-[#4E4A40] ml-2">
                        · {ENERGY_LABELS[energyRating]}
                      </span>
                    </div>
                  </div>
                </div>

                {/* Next focus pill */}
                <div className="text-center">
                  <span className="inline-block rounded-full bg-[#EFE5D3] px-4 py-1.5 font-script text-[18px] text-[#3B3932]">
                    Next {scope === 'weekly' ? 'week' : 'month'}:{' '}
                    {nextWeekFocus.trim() || 'Consistency over speed. Rest when needed.'}
                  </span>
                </div>

                {/* Footer Branding */}
                <div className="relative text-center space-y-1 pt-1">
                  <p className="font-editorial text-[24px] font-bold text-[#292A24] leading-none">
                    becoming me<span className="text-[#C94F32]">.</span>
                  </p>
                  <p className="font-script text-[17px] text-[#5E594D] leading-none">
                    Your life. Your pace. Your becoming.
                  </p>
                  <div className="pt-1">
                    <span className="inline-block rounded-full bg-[#FFFEFB] border border-[#292A24]/12 px-3 py-0.5 text-[10px] text-[#5E594D]">
                      made with <strong className="text-[#292A24]">becomingme.app</strong>
                    </span>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
