import React, { useMemo, useState } from 'react';
import { format, startOfWeek } from 'date-fns';
import { CheckCircle2, Sparkles, Star } from 'lucide-react';
import { useApp } from '../context/AppContext';
import { formatCurrency } from '../utils/format';
import { cn } from '../utils/cn';
import { PageHeroBanner } from '../components/ui/PageHeroBanner';

export const WeeklyReviewPage: React.FC = () => {
  const { state, stats, saveWeeklyReview } = useApp();
  const weekStartISO = format(startOfWeek(new Date(), { weekStartsOn: 1 }), 'yyyy-MM-dd');
  const existing = state.weeklyReviews.find((r) => r.weekStart === weekStartISO);

  const [bestMoment, setBestMoment] = useState(existing?.bestMoment || '');
  const [whatWentWell, setWhatWentWell] = useState(existing?.whatWentWell || '');
  const [whatCouldImprove, setWhatCouldImprove] = useState(existing?.whatCouldImprove || '');
  const [nextWeekFocus, setNextWeekFocus] = useState(existing?.nextWeekFocus || '');
  const [energyRating, setEnergyRating] = useState(existing?.energyRating || 4);

  const weekExpenseTotal = useMemo(
    () => state.transactions.filter((t) => t.type === 'expense').reduce((s, t) => s + t.amount, 0),
    [state.transactions]
  );

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    saveWeeklyReview({
      weekStart: weekStartISO,
      bestMoment,
      whatWentWell,
      whatCouldImprove,
      nextWeekFocus,
      energyRating,
    });
  };

  return (
    <div className="min-h-screen paper-texture p-5 sm:p-8 lg:p-10 space-y-6">
      <PageHeroBanner
        eyebrow={`Week of ${weekStartISO}`}
        title="Weekly Review"
        scriptLine="Pause, honor your week, begin anew."
        imageSrc="/images/hero-lemons.jpg"
        accentColor="#C94F32"
      />

      {/* Live Snapshot */}
      <div className="grid grid-cols-2 md:grid-cols-5 gap-4">
        <div className="editorial-panel p-4">
          <p className="text-xs text-[#7E786B]">Tasks Completed</p>
          <p className="font-editorial text-2xl font-bold mt-1">{stats.completedTasks} / {stats.totalTasks}</p>
        </div>
        <div className="editorial-panel p-4">
          <p className="text-xs text-[#7E786B]">Habit Rhythm</p>
          <p className="font-editorial text-2xl font-bold mt-1">{stats.habitWeeklyCompletionPct}%</p>
        </div>
        <div className="editorial-panel p-4">
          <p className="text-xs text-[#7E786B]">Reading</p>
          <p className="font-editorial text-2xl font-bold mt-1">{stats.readingProgressPct}%</p>
        </div>
        <div className="editorial-panel p-4">
          <p className="text-xs text-[#7E786B]">Total Expenses</p>
          <p className="font-editorial text-2xl font-bold mt-1">{formatCurrency(weekExpenseTotal, state.profile.currency)}</p>
        </div>
        <div className="editorial-panel-warm p-4">
          <p className="text-xs text-[#7E786B]">Goals Completed</p>
          <p className="font-editorial text-2xl font-bold mt-1">{stats.goalsCompleted} / {stats.goalsTotal}</p>
        </div>
      </div>

      {/* Reflection Form */}
      <form onSubmit={handleSave} className="editorial-panel p-6 sm:p-8 space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 className="font-editorial text-2xl font-semibold flex items-center gap-2">
            <Sparkles className="w-5 h-5 text-[#C94F32]" /> Pause & Reflect
          </h2>
          <div className="flex items-center gap-1.5">
            <span className="text-xs text-[#5E594D] mr-1">Week energy:</span>
            {[1, 2, 3, 4, 5].map((n) => (
              <button key={n} type="button" onClick={() => setEnergyRating(n)}>
                <Star className={cn('w-5 h-5', n <= energyRating ? 'text-[#E8B84C] fill-[#E8B84C]' : 'text-[#292A24]/20')} />
              </button>
            ))}
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
          <div>
            <label className="block text-xs font-semibold text-[#5E594D] mb-1.5">Best moment of the week</label>
            <textarea value={bestMoment} onChange={(e) => setBestMoment(e.target.value)} rows={3} placeholder="A quiet meal, a breakthrough, a sunset..." className="w-full px-3.5 py-2.5 text-sm editorial-input resize-none" />
          </div>
          <div>
            <label className="block text-xs font-semibold text-[#5E594D] mb-1.5">What went well?</label>
            <textarea value={whatWentWell} onChange={(e) => setWhatWentWell(e.target.value)} rows={3} placeholder="Small wins worth celebrating..." className="w-full px-3.5 py-2.5 text-sm editorial-input resize-none" />
          </div>
          <div>
            <label className="block text-xs font-semibold text-[#5E594D] mb-1.5">What could improve gently?</label>
            <textarea value={whatCouldImprove} onChange={(e) => setWhatCouldImprove(e.target.value)} rows={3} placeholder="Adjustments for a calmer week..." className="w-full px-3.5 py-2.5 text-sm editorial-input resize-none" />
          </div>
          <div>
            <label className="block text-xs font-semibold text-[#5E594D] mb-1.5">What should I focus on next week?</label>
            <textarea value={nextWeekFocus} onChange={(e) => setNextWeekFocus(e.target.value)} rows={3} placeholder="Your top intentions for the week ahead..." className="w-full px-3.5 py-2.5 text-sm editorial-input resize-none" />
          </div>
        </div>

        <div className="flex justify-end">
          <button type="submit" className="inline-flex items-center gap-2 px-6 py-2.5 rounded-full bg-[#292A24] text-[#F8F0E2] text-sm font-medium hover:bg-[#C94F32] transition-colors">
            <CheckCircle2 className="w-4 h-4" /> Save Weekly Review
          </button>
        </div>
      </form>

      {/* Past reviews */}
      {state.weeklyReviews.length > 0 && (
        <section className="space-y-3">
          <h3 className="font-editorial text-2xl font-semibold">Saved Reviews</h3>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {state.weeklyReviews.map((wr) => (
              <div key={wr.id} className="editorial-panel p-5 space-y-2 text-sm">
                <div className="flex items-center justify-between">
                  <span className="font-editorial text-lg font-semibold">Week of {wr.weekStart}</span>
                  <span className="text-xs text-[#7E786B]">Energy: {wr.energyRating}/5</span>
                </div>
                {wr.bestMoment && <p className="text-xs text-[#5E594D]"><strong>Best moment:</strong> {wr.bestMoment}</p>}
                {wr.whatWentWell && <p className="text-xs text-[#5E594D]"><strong>Went well:</strong> {wr.whatWentWell}</p>}
                {wr.nextWeekFocus && <p className="text-xs text-[#3C5541]"><strong>Next focus:</strong> {wr.nextWeekFocus}</p>}
              </div>
            ))}
          </div>
        </section>
      )}
    </div>
  );
};
