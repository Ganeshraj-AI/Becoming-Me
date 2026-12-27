import React, { useState } from 'react';
import { Plus, Check, Target, Trash2, Calendar } from 'lucide-react';
import { useApp } from '../context/AppContext';
import { getTodayISO, uid } from '../utils/format';
import { Modal } from '../components/ui/Modal';
import type { Goal, GoalMilestone } from '../types';
import { cn } from '../utils/cn';
import { PageHeroBanner } from '../components/ui/PageHeroBanner';

const GOAL_COLORS = ['#C94F32', '#668B9D', '#54745A', '#E8B84C'];

export const GoalsPage: React.FC = () => {
  const { state, addGoal, updateGoal, deleteGoal, toggleGoalMilestone } = useApp();
  const [horizonFilter, setHorizonFilter] = useState<'all' | 'short_term' | 'long_term'>('all');

  const [modalOpen, setModalOpen] = useState(false);
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [horizon, setHorizon] = useState<Goal['horizon']>('short_term');
  const [category, setCategory] = useState('Personal');
  const [targetDate, setTargetDate] = useState(getTodayISO());
  const [color, setColor] = useState('#C94F32');
  const [milestonesText, setMilestonesText] = useState('');

  const filtered = state.goals.filter((g) => horizonFilter === 'all' || g.horizon === horizonFilter);

  const handleCreate = (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) return;
    const milestones: GoalMilestone[] = milestonesText
      .split('\n')
      .map((s) => s.trim())
      .filter(Boolean)
      .map((m) => ({ id: uid('ms'), title: m, completed: false }));
    addGoal({
      title: title.trim(),
      description: description.trim() || undefined,
      horizon,
      category,
      targetDate,
      color,
      milestones,
      completed: false,
    });
    setTitle('');
    setDescription('');
    setMilestonesText('');
    setModalOpen(false);
  };

  return (
    <div className="min-h-screen paper-texture p-5 sm:p-8 lg:p-10 space-y-6">
      <PageHeroBanner
        eyebrow="Goals"
        title="Where you're headed"
        scriptLine="Quiet direction, meaningful milestones."
        imageSrc="/images/sidebar-dome.jpg"
        accentColor="#668B9D"
        actions={
          <button
            onClick={() => setModalOpen(true)}
            className="inline-flex items-center gap-2 px-5 py-2.5 rounded-full bg-[#C94F32] text-[#FBF5EA] text-sm font-medium hover:bg-[#AE4127] shadow-sm"
          >
            <Plus className="w-4 h-4" /> New Goal
          </button>
        }
      >
        <span className="text-[11px] font-medium px-3 py-1 rounded-full bg-[#FBF5EA]/90 border border-[#292A24]/14">
          {state.goals.filter((g) => !g.completed).length} active · {state.goals.filter((g) => g.completed).length} achieved
        </span>
      </PageHeroBanner>

      <div className="flex gap-2">
        {([
          ['all', 'All Goals'],
          ['short_term', 'Short-term'],
          ['long_term', 'Long-term'],
        ] as const).map(([k, label]) => (
          <button
            key={k}
            onClick={() => setHorizonFilter(k)}
            className={cn(
              'px-4 py-1.5 rounded-full text-xs font-medium border',
              horizonFilter === k ? 'bg-[#292A24] text-[#F8F0E2] border-[#292A24]' : 'bg-[#FBF5EA] border-[#292A24]/14'
            )}
          >
            {label}
          </button>
        ))}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        {filtered.length === 0 && (
          <div className="lg:col-span-2 editorial-panel py-16 text-center space-y-2">
            <Target className="w-8 h-8 text-[#C94F32]/65 mx-auto" />
            <p className="font-editorial text-2xl text-[#292A24]">No goals yet.</p>
            <p className="text-xs text-[#7E786B]">Create your first goal to chart a calm direction forward.</p>
            <button
              onClick={() => setModalOpen(true)}
              className="mt-3 inline-flex items-center gap-1.5 px-5 py-2 rounded-full bg-[#C94F32] text-[#FBF5EA] text-xs font-medium hover:bg-[#AE4127]"
            >
              <Plus className="w-3.5 h-3.5" /> Create your first goal
            </button>
          </div>
        )}
        {filtered.map((goal) => {
          const doneMs = goal.milestones.filter((m) => m.completed).length;
          const pct = goal.completed
            ? 100
            : goal.milestones.length > 0
            ? Math.round((doneMs / goal.milestones.length) * 100)
            : 0;
          const linkedTasks = state.tasks.filter((t) => t.goalId === goal.id).length;

          const r = 22;
          const circ = 2 * Math.PI * r;
          return (
            <div key={goal.id} className="editorial-panel p-6 space-y-4">
              <div className="flex items-start justify-between gap-4">
                <div className="flex items-start gap-3.5 min-w-0">
                  <button
                    onClick={() => updateGoal(goal.id, { completed: !goal.completed })}
                    className="w-10 h-10 rounded-2xl shrink-0 flex items-center justify-center border border-[#292A24]/10 transition-transform hover:scale-105"
                    style={{ backgroundColor: `${goal.color}1C`, color: goal.color }}
                    title={goal.completed ? 'Mark active' : 'Mark achieved'}
                  >
                    {goal.completed ? <Check className="w-5 h-5 stroke-[2.6]" /> : <Target className="w-5 h-5" />}
                  </button>
                  <div className="min-w-0">
                    <div className="flex items-center gap-2 text-[11px] text-[#7E786B] mb-0.5 flex-wrap">
                      <span className="font-medium" style={{ color: goal.color }}>{goal.category}</span>
                      <span>·</span>
                      <span className="inline-flex items-center gap-1">
                        <Calendar className="w-3 h-3" /> {goal.targetDate || 'No date'}
                      </span>
                    </div>
                    <h3 className={cn('font-editorial text-2xl font-semibold leading-tight', goal.completed && 'line-through text-[#7E786B]')}>
                      {goal.title}
                    </h3>
                    {goal.description && (
                      <p className="font-cormorant italic text-lg text-[#5E594D] mt-0.5 leading-snug">
                        “{goal.description}”
                      </p>
                    )}
                  </div>
                </div>

                {/* Circular progress ring matching reference */}
                <div className="flex flex-col items-end gap-2 shrink-0">
                  <div className="relative w-14 h-14">
                    <svg className="w-full h-full -rotate-90" viewBox="0 0 56 56">
                      <circle cx="28" cy="28" r={r} fill="none" stroke="#EAE0D0" strokeWidth="4.5" />
                      <circle
                        cx="28"
                        cy="28"
                        r={r}
                        fill="none"
                        stroke={goal.color}
                        strokeWidth="4.5"
                        strokeLinecap="round"
                        strokeDasharray={circ}
                        strokeDashoffset={circ - (pct / 100) * circ}
                      />
                    </svg>
                    <span className="absolute inset-0 flex items-center justify-center text-[11px] font-bold text-[#292A24] tabular-nums">
                      {pct}%
                    </span>
                  </div>
                  <button onClick={() => deleteGoal(goal.id)} className="text-[#7E786B] hover:text-[#D94B37] p-1">
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>

              <div>
                <div className="flex items-center justify-between text-xs mb-1.5 text-[#5E594D]">
                  <span>
                    {goal.milestones.length > 0
                      ? `${doneMs} of ${goal.milestones.length} milestones`
                      : goal.horizon === 'short_term'
                      ? 'Short-term goal'
                      : 'Long-term goal'}
                  </span>
                  {linkedTasks > 0 && <span>{linkedTasks} linked tasks</span>}
                </div>
                <div className="h-2 rounded-full bg-[#EAD7BC] overflow-hidden">
                  <div className="h-full rounded-full transition-all duration-500" style={{ width: `${pct}%`, backgroundColor: goal.color }} />
                </div>
              </div>

              {goal.milestones.length > 0 && (
                <div className="space-y-2 pt-2 border-t border-[#292A24]/10">
                  {goal.milestones.map((m) => (
                    <button
                      key={m.id}
                      onClick={() => toggleGoalMilestone(goal.id, m.id)}
                      className="w-full text-left flex items-center gap-2.5 text-xs text-[#292A24] hover:text-[#C94F32]"
                    >
                      <span
                        className={cn(
                          'w-4 h-4 rounded-full border flex items-center justify-center shrink-0',
                          m.completed ? 'bg-[#54745A] border-[#54745A] text-white' : 'border-[#292A24]/30'
                        )}
                      >
                        {m.completed && <Check className="w-2.5 h-2.5" />}
                      </span>
                      <span className={cn(m.completed && 'line-through text-[#7E786B]')}>{m.title}</span>
                    </button>
                  ))}
                </div>
              )}
            </div>
          );
        })}
      </div>

      <Modal open={modalOpen} onClose={() => setModalOpen(false)} title="Create Personal Goal">
        <form onSubmit={handleCreate} className="space-y-4">
          <input type="text" value={title} onChange={(e) => setTitle(e.target.value)} placeholder="Goal title" className="w-full px-3.5 py-2.5 text-sm editorial-input" required />
          <textarea value={description} onChange={(e) => setDescription(e.target.value)} rows={2} placeholder="Why does this matter to you?" className="w-full px-3.5 py-2 text-sm editorial-input resize-none" />
          <div className="grid grid-cols-3 gap-3">
            <select value={horizon} onChange={(e) => setHorizon(e.target.value as Goal['horizon'])} className="px-3 py-2 text-xs editorial-input">
              <option value="short_term">Short-term</option>
              <option value="long_term">Long-term</option>
            </select>
            <input type="text" value={category} onChange={(e) => setCategory(e.target.value)} placeholder="Category" className="px-3 py-2 text-xs editorial-input" />
            <input type="date" value={targetDate} onChange={(e) => setTargetDate(e.target.value)} className="px-3 py-2 text-xs editorial-input" />
          </div>
          <textarea value={milestonesText} onChange={(e) => setMilestonesText(e.target.value)} rows={3} placeholder="Milestones (one per line)..." className="w-full px-3.5 py-2 text-xs editorial-input resize-none" />
          <div className="flex gap-2">
            {GOAL_COLORS.map((c) => (
              <button key={c} type="button" onClick={() => setColor(c)} className={cn('w-7 h-7 rounded-full border-2', color === c ? 'border-[#292A24]' : 'border-transparent')} style={{ backgroundColor: c }} />
            ))}
          </div>
          <div className="flex justify-end gap-2">
            <button type="button" onClick={() => setModalOpen(false)} className="px-4 py-2 text-sm rounded-full border border-[#292A24]/18">Cancel</button>
            <button type="submit" className="px-5 py-2 text-sm font-medium rounded-full bg-[#C94F32] text-white">Create goal</button>
          </div>
        </form>
      </Modal>
    </div>
  );
};
