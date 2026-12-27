import React, { useMemo, useState } from 'react';
import { motion } from 'framer-motion';
import { format, parseISO } from 'date-fns';
import { Plus, Edit3, Trash2, CalendarHeart, SlidersHorizontal, History, Sparkles } from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { computeCycleSummary, getCyclePhaseInfo } from '../../utils/cycle';
import { getTodayISO } from '../../utils/format';
import { Modal } from '../ui/Modal';
import type { FlowIntensity, PeriodLog } from '../../types';
import { cn } from '../../utils/cn';

const FLOW_OPTIONS: { value: FlowIntensity; label: string }[] = [
  { value: 'spotting', label: 'Spotting' },
  { value: 'light', label: 'Light' },
  { value: 'medium', label: 'Medium' },
  { value: 'heavy', label: 'Heavy' },
];

const SYMPTOM_OPTIONS = [
  'Cramps',
  'Fatigue',
  'Headache',
  'Bloating',
  'Tender',
  'Mood shifts',
  'Calm',
  'Energetic',
];

function fmtShortDate(iso: string | null | undefined): string {
  if (!iso) return '—';
  try {
    return format(parseISO(iso), 'MMM d');
  } catch {
    return iso;
  }
}

interface CycleCareCardProps {
  /** Compact layout for Home dashboard; fuller layout for Wellness page */
  variant?: 'compact' | 'wellness';
}

export const CycleCareCard: React.FC<CycleCareCardProps> = ({ variant = 'compact' }) => {
  const { state, addPeriodLog, updatePeriodLog, deletePeriodLog, updateCycleSettings, notify } = useApp();
  const { cycleSettings, periodLogs } = state;
  const todayISO = getTodayISO();

  const summary = useMemo(
    () => computeCycleSummary(periodLogs, cycleSettings, todayISO),
    [periodLogs, cycleSettings, todayISO]
  );

  const [modalOpen, setModalOpen] = useState(false);
  const [modalTab, setModalTab] = useState<'log' | 'history' | 'adjust'>('log');
  const [editing, setEditing] = useState<PeriodLog | null>(null);

  const [startDate, setStartDate] = useState(todayISO);
  const [endDate, setEndDate] = useState('');
  const [flow, setFlow] = useState<FlowIntensity | ''>('medium');
  const [symptoms, setSymptoms] = useState<string[]>([]);
  const [notes, setNotes] = useState('');

  // Manual settings inside modal
  const [avgCycleInput, setAvgCycleInput] = useState(String(cycleSettings.averageCycleLength));
  const [avgPeriodInput, setAvgPeriodInput] = useState(String(cycleSettings.averagePeriodLength));
  const [manualNextInput, setManualNextInput] = useState(cycleSettings.manualNextPeriodDate || '');

  const openLogModal = (existing?: PeriodLog) => {
    setModalTab('log');
    if (existing) {
      setEditing(existing);
      setStartDate(existing.startDate);
      setEndDate(existing.endDate || '');
      setFlow(existing.flowIntensity || '');
      setSymptoms(existing.symptoms || []);
      setNotes(existing.notes || '');
    } else {
      setEditing(null);
      setStartDate(todayISO);
      setEndDate('');
      setFlow('medium');
      setSymptoms([]);
      setNotes('');
    }
    setAvgCycleInput(String(cycleSettings.averageCycleLength));
    setAvgPeriodInput(String(cycleSettings.averagePeriodLength));
    setManualNextInput(cycleSettings.manualNextPeriodDate || '');
    setModalOpen(true);
  };

  const openHistoryModal = () => {
    setModalTab('history');
    setEditing(null);
    setAvgCycleInput(String(cycleSettings.averageCycleLength));
    setAvgPeriodInput(String(cycleSettings.averagePeriodLength));
    setManualNextInput(cycleSettings.manualNextPeriodDate || '');
    setModalOpen(true);
  };

  const toggleSymptom = (sym: string) => {
    setSymptoms((prev) => (prev.includes(sym) ? prev.filter((s) => s !== sym) : [...prev, sym]));
  };

  const handleSaveLog = (e: React.FormEvent) => {
    e.preventDefault();
    if (!startDate) return;
    if (endDate && endDate < startDate) {
      notify('Invalid date range', 'End date cannot be before start date.', 'warning');
      return;
    }
    const payload = {
      startDate,
      endDate: endDate || null,
      flowIntensity: flow ? (flow as FlowIntensity) : null,
      symptoms,
      notes: notes.trim() || undefined,
    };
    if (editing) {
      updatePeriodLog(editing.id, payload);
    } else {
      addPeriodLog(payload);
    }
    setEditing(null);
    setModalOpen(false);
  };

  const handleSaveAdjustments = (e: React.FormEvent) => {
    e.preventDefault();
    const cycleLen = Math.min(60, Math.max(15, parseInt(avgCycleInput, 10) || 28));
    const periodLen = Math.min(14, Math.max(1, parseInt(avgPeriodInput, 10) || 5));
    updateCycleSettings({
      averageCycleLength: cycleLen,
      averagePeriodLength: periodLen,
      manualNextPeriodDate: manualNextInput || null,
    });
    notify('Cycle preferences updated', 'Estimates will reflect your updated baseline.');
    setModalOpen(false);
  };

  // Only show if explicitly opted in
  if (!cycleSettings.enabled) return null;

  const phaseInfo = summary.phase ? getCyclePhaseInfo(summary.phase) : null;
  const radius = variant === 'compact' ? 30 : 38;
  const circumference = 2 * Math.PI * radius;
  const dashOffset = circumference - (circumference * summary.progressPct) / 100;

  return (
    <>
      <motion.div
        initial={{ opacity: 0, y: 10 }}
        animate={{ opacity: 1, y: 0 }}
        className={cn(
          'editorial-panel relative overflow-hidden border border-[#E7D3D5]',
          variant === 'compact' ? 'p-5' : 'p-6 sm:p-7'
        )}
        style={{
          background:
            'linear-gradient(145deg, rgba(252,246,243,0.98) 0%, rgba(247,235,235,0.92) 60%, rgba(238,242,235,0.88) 100%)',
        }}
      >
        {/* Subtle decorative rose botanical glow */}
        <div
          className="pointer-events-none absolute -right-10 -top-10 h-32 w-32 rounded-full opacity-40 blur-2xl"
          style={{ background: phaseInfo?.accent || '#D8A3AC' }}
        />

        <div className="relative flex items-start justify-between gap-3">
          <div>
            <div className="flex items-center gap-2">
              <span className="inline-flex h-7 w-7 items-center justify-center rounded-full bg-[#F2DFE2] text-[#9C4A58]">
                <CalendarHeart className="h-3.5 w-3.5" />
              </span>
              <h3 className={cn('font-editorial font-semibold text-[#292A24]', variant === 'compact' ? 'text-xl' : 'text-2xl')}>
                Cycle Care
              </h3>
            </div>
            <p className="mt-1 text-xs text-[#6B5B58]">
              Private rhythm ·{' '}
              {summary.isConfirmedPeriodToday ? (
                <span className="font-medium text-[#9C4A58]">Confirmed logged day</span>
              ) : summary.hasData ? (
                <span>
                  {summary.isManualOverride
                    ? 'Adjusted estimate'
                    : summary.isUsingCalculatedCycleLength
                    ? `Based on ${summary.cycleCount + 1} logs`
                    : 'Initial estimate'}
                </span>
              ) : (
                <span>Ready when you are</span>
              )}
            </p>
          </div>

          <button
            type="button"
            onClick={() => openLogModal()}
            className="inline-flex shrink-0 items-center gap-1.5 rounded-full bg-[#9C4A58] px-3.5 py-1.5 text-xs font-medium text-white shadow-sm transition hover:bg-[#843D49]"
          >
            <Plus className="h-3.5 w-3.5" />
            Log Period
          </button>
        </div>

        {/* Main Body */}
        {!summary.hasData && !summary.nextPeriodStart ? (
          <div className="relative mt-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 rounded-2xl border border-dashed border-[#DFC6CA] bg-white/55 p-4">
            <div className="space-y-1">
              <p className="font-editorial text-base text-[#292A24]">Begin with one gentle entry.</p>
              <p className="text-xs text-[#6B5B58]">
                Log your most recent period start date to see cycle days, estimated phases, and upcoming dates.
              </p>
            </div>
            <button
              type="button"
              onClick={() => openHistoryModal()}
              className="shrink-0 rounded-full border border-[#DEC9CC] bg-white/80 px-3 py-1.5 text-[11px] font-medium text-[#6B5B58] hover:text-[#292A24]"
            >
              Adjust baseline
            </button>
          </div>
        ) : (
          <div className={cn('relative mt-4 flex items-center gap-4', variant === 'wellness' && 'sm:gap-6')}>
            {/* Subtle cycle progress ring */}
            <div className="relative flex shrink-0 items-center justify-center">
              <svg
                width={variant === 'compact' ? 76 : 94}
                height={variant === 'compact' ? 76 : 94}
                viewBox={variant === 'compact' ? '0 0 76 76' : '0 0 94 94'}
                className="-rotate-90"
              >
                <circle
                  cx={variant === 'compact' ? 38 : 47}
                  cy={variant === 'compact' ? 38 : 47}
                  r={radius}
                  fill="none"
                  stroke="#EBD8DB"
                  strokeWidth={variant === 'compact' ? 6 : 7}
                />
                <circle
                  cx={variant === 'compact' ? 38 : 47}
                  cy={variant === 'compact' ? 38 : 47}
                  r={radius}
                  fill="none"
                  stroke={phaseInfo?.accent || '#C97B89'}
                  strokeWidth={variant === 'compact' ? 6 : 7}
                  strokeLinecap="round"
                  strokeDasharray={circumference}
                  strokeDashoffset={dashOffset}
                  className="transition-all duration-700 ease-out"
                />
              </svg>
              <div className="absolute inset-0 flex flex-col items-center justify-center text-center">
                <span className="text-[9px] uppercase tracking-wider text-[#7B6967]">Day</span>
                <span className={cn('font-editorial font-semibold leading-none text-[#292A24]', variant === 'compact' ? 'text-xl' : 'text-2xl')}>
                  {summary.currentCycleDay ?? '—'}
                </span>
              </div>
            </div>

            {/* Key stats */}
            <div className="min-w-0 flex-1 space-y-2">
              <div className="flex flex-wrap items-center gap-2">
                {phaseInfo && (
                  <span
                    className="inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[11px] font-medium"
                    style={{ background: phaseInfo.bg, color: phaseInfo.color }}
                  >
                    <Sparkles className="h-3 w-3" />
                    {phaseInfo.label} phase
                  </span>
                )}
                {summary.isIrregular && (
                  <span className="rounded-full bg-[#F5ECE1] px-2.5 py-0.5 text-[10px] font-medium text-[#8A6240]">
                    Variable cycle
                  </span>
                )}
              </div>

              {phaseInfo && (
                <p className="font-script text-base leading-snug text-[#5C4E4C]">{phaseInfo.gentleNote}</p>
              )}

              <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-[#5E5250]">
                <div>
                  <span className="text-[#8A7976]">Next est.: </span>
                  <strong className="font-medium text-[#292A24]">
                    {fmtShortDate(summary.nextPeriodStart)}
                  </strong>
                  {summary.daysUntilNextPeriod !== null && (
                    <span className="ml-1 text-[#8A7976]">
                      (
                      {summary.daysUntilNextPeriod > 0
                        ? `in ${summary.daysUntilNextPeriod}d`
                        : summary.daysUntilNextPeriod === 0
                        ? 'today'
                        : `${Math.abs(summary.daysUntilNextPeriod)}d past est.`}
                      )
                    </span>
                  )}
                </div>
                {summary.averageCycleDays > 0 && (
                  <div className="text-[#8A7976]">
                    Avg cycle: <span className="font-medium text-[#292A24]">{summary.averageCycleDays}d</span>
                  </div>
                )}
              </div>
            </div>
          </div>
        )}

        {/* Footer links + subtle informational disclaimer */}
        <div className="relative mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-[#EBDADF]/80 pt-3">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={openHistoryModal}
              className="inline-flex items-center gap-1 text-[11px] font-medium text-[#6B5B58] transition hover:text-[#9C4A58]"
            >
              <History className="h-3.5 w-3.5" />
              History ({periodLogs.length})
            </button>
            <button
              type="button"
              onClick={() => {
                setModalTab('adjust');
                setAvgCycleInput(String(cycleSettings.averageCycleLength));
                setAvgPeriodInput(String(cycleSettings.averagePeriodLength));
                setManualNextInput(cycleSettings.manualNextPeriodDate || '');
                setModalOpen(true);
              }}
              className="inline-flex items-center gap-1 text-[11px] font-medium text-[#6B5B58] transition hover:text-[#9C4A58]"
            >
              <SlidersHorizontal className="h-3.5 w-3.5" />
              Adjust
            </button>
          </div>
          <p className="text-[10px] italic text-[#8A7976]">
            Informational estimate only · not medical advice.
          </p>
        </div>
      </motion.div>

      {/* Log / Edit / History / Adjust Modal */}
      <Modal
        open={modalOpen}
        onClose={() => {
          setModalOpen(false);
          setEditing(null);
        }}
        title={modalTab === 'log' ? (editing ? 'Edit Period Entry' : 'Log Period') : modalTab === 'history' ? 'Cycle History' : 'Cycle Preferences'}
        subtitle="Your cycle data is strictly private and visible only to you."
      >
        <div className="mb-4 flex gap-1 rounded-full bg-[#F4E9E6] p-1">
          {([
            ['log', 'Log Entry'],
            ['history', `History (${periodLogs.length})`],
            ['adjust', 'Adjust Dates'],
          ] as const).map(([key, label]) => (
            <button
              key={key}
              type="button"
              onClick={() => setModalTab(key)}
              className={cn(
                'flex-1 rounded-full px-3 py-1.5 text-xs font-medium transition',
                modalTab === key ? 'bg-white text-[#9C4A58] shadow-sm' : 'text-[#6B5B58] hover:text-[#292A24]'
              )}
            >
              {label}
            </button>
          ))}
        </div>

        {modalTab === 'log' && (
          <form onSubmit={handleSaveLog} className="space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-medium text-[#5E5250] mb-1">Start date *</label>
                <input
                  type="date"
                  required
                  value={startDate}
                  onChange={(e) => setStartDate(e.target.value)}
                  className="w-full px-3 py-2 text-sm editorial-input"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-[#5E5250] mb-1">End date (optional)</label>
                <input
                  type="date"
                  value={endDate}
                  min={startDate}
                  onChange={(e) => setEndDate(e.target.value)}
                  className="w-full px-3 py-2 text-sm editorial-input"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-medium text-[#5E5250] mb-1.5">Flow intensity (optional)</label>
              <div className="flex flex-wrap gap-2">
                {FLOW_OPTIONS.map((opt) => (
                  <button
                    key={opt.value}
                    type="button"
                    onClick={() => setFlow(flow === opt.value ? '' : opt.value)}
                    className={cn(
                      'rounded-full border px-3 py-1.5 text-xs font-medium transition',
                      flow === opt.value
                        ? 'border-[#9C4A58] bg-[#9C4A58] text-white'
                        : 'border-[#E2CFD2] bg-white text-[#5E5250] hover:border-[#C97B89]'
                    )}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>
            </div>

            <div>
              <label className="block text-xs font-medium text-[#5E5250] mb-1.5">Symptoms (optional)</label>
              <div className="flex flex-wrap gap-1.5">
                {SYMPTOM_OPTIONS.map((sym) => {
                  const active = symptoms.includes(sym);
                  return (
                    <button
                      key={sym}
                      type="button"
                      onClick={() => toggleSymptom(sym)}
                      className={cn(
                        'rounded-full border px-2.5 py-1 text-[11px] font-medium transition',
                        active
                          ? 'border-[#54745A] bg-[#EAF0EA] text-[#3F5944]'
                          : 'border-[#E5DAD2] bg-[#FBF7F2] text-[#6B5B58] hover:border-[#C7B7AC]'
                      )}
                    >
                      {sym}
                    </button>
                  );
                })}
              </div>
            </div>

            <div>
              <label className="block text-xs font-medium text-[#5E5250] mb-1">Personal notes (optional)</label>
              <textarea
                rows={2}
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder="Anything you'd like to remember..."
                className="w-full px-3 py-2 text-sm editorial-input resize-none"
              />
            </div>

            <div className="flex items-center justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => {
                  setEditing(null);
                  setModalOpen(false);
                }}
                className="rounded-full px-4 py-2 text-xs font-medium text-[#6B5B58] hover:text-[#292A24]"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="rounded-full bg-[#9C4A58] px-5 py-2 text-xs font-medium text-white shadow-sm hover:bg-[#843D49]"
              >
                {editing ? 'Update Entry' : 'Save Entry'}
              </button>
            </div>
          </form>
        )}

        {modalTab === 'history' && (
          <div className="space-y-3 max-h-[340px] overflow-y-auto pr-1">
            {periodLogs.length === 0 ? (
              <p className="py-8 text-center text-sm text-[#7B6967]">
                No period entries logged yet.
              </p>
            ) : (
              periodLogs.map((log) => (
                <div
                  key={log.id}
                  className="flex items-start justify-between gap-3 rounded-2xl border border-[#EBDADF] bg-[#FCF7F5] p-3.5"
                >
                  <div className="min-w-0 space-y-1">
                    <p className="text-sm font-medium text-[#292A24]">
                      {fmtShortDate(log.startDate)}
                      {log.endDate ? ` – ${fmtShortDate(log.endDate)}` : ' (ongoing / open)'}
                    </p>
                    <div className="flex flex-wrap items-center gap-1.5 text-[11px] text-[#6B5B58]">
                      {log.flowIntensity && (
                        <span className="rounded-full bg-[#F2DFE2] px-2 py-0.5 capitalize text-[#9C4A58]">
                          {log.flowIntensity}
                        </span>
                      )}
                      {log.symptoms.map((s) => (
                        <span key={s} className="rounded-full bg-[#EAF0EA] px-2 py-0.5 text-[#4F6B54]">
                          {s}
                        </span>
                      ))}
                    </div>
                    {log.notes && <p className="text-xs italic text-[#6B5B58]">{log.notes}</p>}
                  </div>
                  <div className="flex shrink-0 items-center gap-1">
                    <button
                      type="button"
                      onClick={() => openLogModal(log)}
                      className="rounded-full p-1.5 text-[#6B5B58] hover:bg-white hover:text-[#292A24]"
                      aria-label="Edit entry"
                    >
                      <Edit3 className="h-3.5 w-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => deletePeriodLog(log.id)}
                      className="rounded-full p-1.5 text-[#9C4A58] hover:bg-[#F7E7EA]"
                      aria-label="Delete entry"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>
              ))
            )}
          </div>
        )}

        {modalTab === 'adjust' && (
          <form onSubmit={handleSaveAdjustments} className="space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-medium text-[#5E5250] mb-1">
                  Typical cycle length (days)
                </label>
                <input
                  type="number"
                  min={15}
                  max={60}
                  value={avgCycleInput}
                  onChange={(e) => setAvgCycleInput(e.target.value)}
                  className="w-full px-3 py-2 text-sm editorial-input"
                />
                <p className="mt-1 text-[10px] text-[#8A7976]">Used until 2+ logged cycles establish your average.</p>
              </div>
              <div>
                <label className="block text-xs font-medium text-[#5E5250] mb-1">
                  Typical period length (days)
                </label>
                <input
                  type="number"
                  min={1}
                  max={14}
                  value={avgPeriodInput}
                  onChange={(e) => setAvgPeriodInput(e.target.value)}
                  className="w-full px-3 py-2 text-sm editorial-input"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-medium text-[#5E5250] mb-1">
                Manual next period date (optional override)
              </label>
              <div className="flex items-center gap-2">
                <input
                  type="date"
                  value={manualNextInput}
                  onChange={(e) => setManualNextInput(e.target.value)}
                  className="flex-1 px-3 py-2 text-sm editorial-input"
                />
                {manualNextInput && (
                  <button
                    type="button"
                    onClick={() => setManualNextInput('')}
                    className="rounded-full border border-[#DEC9CC] px-3 py-2 text-xs text-[#6B5B58] hover:text-[#292A24]"
                  >
                    Clear
                  </button>
                )}
              </div>
              <p className="mt-1 text-[10px] text-[#8A7976]">
                Overrides calculated estimate if you want to correct an expected date manually.
              </p>
            </div>

            <div className="flex items-center justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                className="rounded-full px-4 py-2 text-xs font-medium text-[#6B5B58] hover:text-[#292A24]"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="rounded-full bg-[#9C4A58] px-5 py-2 text-xs font-medium text-white shadow-sm hover:bg-[#843D49]"
              >
                Save Preferences
              </button>
            </div>
          </form>
        )}
      </Modal>
    </>
  );
};
