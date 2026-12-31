import React, { useEffect, useMemo, useState } from 'react';
import { motion } from 'framer-motion';
import { differenceInCalendarDays, format, parseISO } from 'date-fns';
import {
  CalendarHeart,
  Download,
  Edit3,
  History,
  Plus,
  SlidersHorizontal,
  Sparkles,
  Trash2,
  X,
} from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { computeCycleSummary, getCyclePhaseInfo } from '../../utils/cycle';
import { getTodayISO } from '../../utils/format';
import { useTodayISO } from '../../hooks/useTodayISO';
import type { FlowIntensity, PeriodLog } from '../../types';
import { cn } from '../../utils/cn';

const FLOW_OPTIONS: { value: FlowIntensity; label: string; dot: string }[] = [
  { value: 'spotting', label: 'Spotting', dot: '#D9A7AF' },
  { value: 'light', label: 'Light', dot: '#C97B89' },
  { value: 'medium', label: 'Medium', dot: '#A94F60' },
  { value: 'heavy', label: 'Heavy', dot: '#7D2F3E' },
];

type PainLevel = 'None' | 'Mild' | 'Moderate' | 'Severe';
const PAIN_OPTIONS: PainLevel[] = ['None', 'Mild', 'Moderate', 'Severe'];

const SYMPTOM_GROUPS: { label: string; items: string[] }[] = [
  {
    label: 'Body',
    items: ['Cramps', 'Bloating', 'Headache', 'Backache', 'Tender', 'Breakouts', 'Cravings'],
  },
  {
    label: 'Mood',
    items: ['Calm', 'Happy', 'Irritable', 'Mood shifts', 'Sensitive', 'Anxious'],
  },
  {
    label: 'Energy',
    items: ['Energetic', 'Steady', 'Fatigue', 'Brain fog', 'Poor sleep'],
  },
];

const ALL_BUILTIN_SYMPTOMS = new Set(SYMPTOM_GROUPS.flatMap((g) => g.items));

interface CycleExtraPrefs {
  irregularMode: boolean;
  showPredictions: boolean;
  showPhaseInsights: boolean;
  customSymptoms: string[];
}

const DEFAULT_EXTRA_PREFS: CycleExtraPrefs = {
  irregularMode: false,
  showPredictions: true,
  showPhaseInsights: true,
  customSymptoms: [],
};

const EXTRA_PREFS_KEY = 'becoming_me_cycle_prefs_v1';

function loadExtraPrefs(): CycleExtraPrefs {
  try {
    const raw = localStorage.getItem(EXTRA_PREFS_KEY);
    if (!raw) return DEFAULT_EXTRA_PREFS;
    const parsed = JSON.parse(raw);
    return {
      irregularMode: Boolean(parsed.irregularMode),
      showPredictions: parsed.showPredictions !== false,
      showPhaseInsights: parsed.showPhaseInsights !== false,
      customSymptoms: Array.isArray(parsed.customSymptoms) ? parsed.customSymptoms : [],
    };
  } catch {
    return DEFAULT_EXTRA_PREFS;
  }
}

function saveExtraPrefs(prefs: CycleExtraPrefs) {
  try {
    localStorage.setItem(EXTRA_PREFS_KEY, JSON.stringify(prefs));
  } catch {
    // ignore storage errors
  }
}

function extractPainAndSymptoms(raw: string[]): { pain: PainLevel; clean: string[] } {
  let pain: PainLevel = 'None';
  const clean: string[] = [];
  for (const s of raw || []) {
    if (s.startsWith('Pain:')) {
      const val = s.replace('Pain:', '').trim() as PainLevel;
      if (PAIN_OPTIONS.includes(val)) pain = val;
    } else {
      clean.push(s);
    }
  }
  return { pain, clean };
}

function fmtShortDate(iso: string | null | undefined): string {
  if (!iso) return '—';
  try {
    return format(parseISO(iso), 'MMM d');
  } catch {
    return iso;
  }
}

function fmtFullDate(iso: string | null | undefined): string {
  if (!iso) return '—';
  try {
    return format(parseISO(iso), 'MMM d, yyyy');
  } catch {
    return iso;
  }
}

function csvEscape(value: string): string {
  return `"${String(value).replace(/"/g, '""')}"`;
}

interface CycleCareCardProps {
  /** Compact layout for Home dashboard; fuller layout for Wellness page */
  variant?: 'compact' | 'wellness';
}

export const CycleCareCard: React.FC<CycleCareCardProps> = ({ variant = 'compact' }) => {
  const { state, addPeriodLog, updatePeriodLog, deletePeriodLog, updateCycleSettings, notify } = useApp();
  const { cycleSettings, periodLogs } = state;
  const todayISO = useTodayISO();

  const [extraPrefs, setExtraPrefs] = useState<CycleExtraPrefs>(() => loadExtraPrefs());
  useEffect(() => {
    saveExtraPrefs(extraPrefs);
  }, [extraPrefs]);

  const summary = useMemo(
    () => computeCycleSummary(periodLogs, cycleSettings, todayISO),
    [periodLogs, cycleSettings, todayISO]
  );

  const [modalOpen, setModalOpen] = useState(false);
  const [modalTab, setModalTab] = useState<'log' | 'history' | 'preferences'>('log');
  const [editing, setEditing] = useState<PeriodLog | null>(null);

  // Log entry state
  const [startDate, setStartDate] = useState(todayISO);
  const [endDate, setEndDate] = useState('');
  const [flow, setFlow] = useState<FlowIntensity | ''>('medium');
  const [pain, setPain] = useState<PainLevel>('None');
  const [showPainRow, setShowPainRow] = useState(false);
  const [symptoms, setSymptoms] = useState<string[]>([]);
  const [addingCustom, setAddingCustom] = useState(false);
  const [customInput, setCustomInput] = useState('');
  const [notes, setNotes] = useState('');

  // Preferences state
  const [avgCycleInput, setAvgCycleInput] = useState(String(cycleSettings.averageCycleLength));
  const [avgPeriodInput, setAvgPeriodInput] = useState(String(cycleSettings.averagePeriodLength));
  const [manualNextInput, setManualNextInput] = useState(cycleSettings.manualNextPeriodDate || '');
  const [draftIrregular, setDraftIrregular] = useState(extraPrefs.irregularMode);
  const [draftShowPred, setDraftShowPred] = useState(extraPrefs.showPredictions);
  const [draftShowPhase, setDraftShowPhase] = useState(extraPrefs.showPhaseInsights);

  const hydratePrefsDraft = () => {
    setAvgCycleInput(String(cycleSettings.averageCycleLength));
    setAvgPeriodInput(String(cycleSettings.averagePeriodLength));
    setManualNextInput(cycleSettings.manualNextPeriodDate || '');
    setDraftIrregular(extraPrefs.irregularMode);
    setDraftShowPred(extraPrefs.showPredictions);
    setDraftShowPhase(extraPrefs.showPhaseInsights);
  };

  useEffect(() => {
    if (!modalOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setModalOpen(false);
        setEditing(null);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [modalOpen]);

  const openLogModal = (existing?: PeriodLog) => {
    setModalTab('log');
    setAddingCustom(false);
    setCustomInput('');
    if (existing) {
      const parsed = extractPainAndSymptoms(existing.symptoms || []);
      setEditing(existing);
      setStartDate(existing.startDate);
      setEndDate(existing.endDate || '');
      setFlow(existing.flowIntensity || '');
      setPain(parsed.pain);
      setShowPainRow(parsed.pain !== 'None');
      setSymptoms(parsed.clean);
      setNotes(existing.notes || '');
    } else {
      setEditing(null);
      setStartDate(todayISO);
      setEndDate('');
      setFlow('medium');
      setPain('None');
      setShowPainRow(false);
      setSymptoms([]);
      setNotes('');
    }
    hydratePrefsDraft();
    setModalOpen(true);
  };

  const openHistoryModal = () => {
    setModalTab('history');
    setEditing(null);
    hydratePrefsDraft();
    setModalOpen(true);
  };

  const openPreferencesModal = () => {
    setModalTab('preferences');
    setEditing(null);
    hydratePrefsDraft();
    setModalOpen(true);
  };

  const toggleSymptom = (sym: string) => {
    setSymptoms((prev) => (prev.includes(sym) ? prev.filter((s) => s !== sym) : [...prev, sym]));
  };

  const handleAddCustomSymptom = () => {
    const cleaned = customInput.trim();
    if (!cleaned) {
      setAddingCustom(false);
      return;
    }
    if (!symptoms.includes(cleaned)) setSymptoms((prev) => [...prev, cleaned]);
    if (!ALL_BUILTIN_SYMPTOMS.has(cleaned) && !extraPrefs.customSymptoms.includes(cleaned)) {
      setExtraPrefs((prev) => ({
        ...prev,
        customSymptoms: [...prev.customSymptoms, cleaned],
      }));
    }
    setCustomInput('');
    setAddingCustom(false);
  };

  const handleSaveLog = (e?: React.FormEvent) => {
    e?.preventDefault();
    if (!startDate) return;
    if (endDate && endDate < startDate) {
      notify('Invalid date range', 'End date cannot be before start date.', 'warning');
      return;
    }
    const mergedSymptoms =
      pain !== 'None' ? [...symptoms.filter((s) => !s.startsWith('Pain:')), `Pain: ${pain}`] : symptoms;
    const payload = {
      startDate,
      endDate: endDate || null,
      flowIntensity: flow ? (flow as FlowIntensity) : null,
      symptoms: mergedSymptoms,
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

  const handleSavePreferences = (e?: React.FormEvent) => {
    e?.preventDefault();
    const cycleLen = Math.min(60, Math.max(15, parseInt(avgCycleInput, 10) || 28));
    const periodLen = Math.min(14, Math.max(1, parseInt(avgPeriodInput, 10) || 5));
    updateCycleSettings({
      averageCycleLength: cycleLen,
      averagePeriodLength: periodLen,
      manualNextPeriodDate: manualNextInput || null,
    });
    setExtraPrefs((prev) => ({
      ...prev,
      irregularMode: draftIrregular,
      showPredictions: draftShowPred,
      showPhaseInsights: draftShowPhase,
    }));
    notify('Cycle preferences updated', 'Your tracker settings have been saved quietly.');
    setModalOpen(false);
  };

  // Sort history newest first for display, compute duration & gap to previous cycle
  const historyRows = useMemo(() => {
    const desc = [...periodLogs].sort((a, b) => b.startDate.localeCompare(a.startDate));
    return desc.map((log, idx) => {
      const start = parseISO(log.startDate);
      const duration = log.endDate
        ? Math.max(1, differenceInCalendarDays(parseISO(log.endDate), start) + 1)
        : null;
      const prevOlder = desc[idx + 1];
      const gapDays = prevOlder
        ? differenceInCalendarDays(start, parseISO(prevOlder.startDate))
        : null;
      const parsed = extractPainAndSymptoms(log.symptoms || []);
      return { log, duration, gapDays, pain: parsed.pain, cleanSymptoms: parsed.clean };
    });
  }, [periodLogs]);

  const handleExportCsv = () => {
    if (historyRows.length === 0) {
      notify('Nothing to export', 'Log at least one entry first.', 'info');
      return;
    }
    const header = ['Start Date', 'End Date', 'Duration (days)', 'Cycle Gap (days)', 'Flow', 'Pain Level', 'Symptoms', 'Notes'];
    const lines = historyRows.map(({ log, duration, gapDays, pain: rowPain, cleanSymptoms }) =>
      [
        csvEscape(log.startDate),
        csvEscape(log.endDate || ''),
        csvEscape(duration ? String(duration) : ''),
        csvEscape(gapDays ? String(gapDays) : ''),
        csvEscape(log.flowIntensity || ''),
        csvEscape(rowPain !== 'None' ? rowPain : ''),
        csvEscape(cleanSymptoms.join('; ')),
        csvEscape(log.notes || ''),
      ].join(',')
    );
    const blob = new Blob([[header.join(','), ...lines].join('\n')], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `becoming-me-cycle-history-${todayISO}.csv`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
    notify('CSV exported', 'Saved your private cycle history backup.');
  };

  // Only show if explicitly opted in
  if (!cycleSettings.enabled) return null;

  const phaseInfo = summary.phase ? getCyclePhaseInfo(summary.phase) : null;
  const radius = variant === 'compact' ? 30 : 38;
  const circumference = 2 * Math.PI * radius;
  const dashOffset = circumference - (circumference * summary.progressPct) / 100;
  const isFlexible = extraPrefs.irregularMode || summary.isIrregular;

  const extraCustom = Array.from(
    new Set([
      ...extraPrefs.customSymptoms,
      ...symptoms.filter((s) => !ALL_BUILTIN_SYMPTOMS.has(s)),
    ])
  );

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
                    : isFlexible
                    ? 'Flexible range'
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
              onClick={openPreferencesModal}
              className="shrink-0 rounded-full border border-[#DEC9CC] bg-white/80 px-3 py-1.5 text-[11px] font-medium text-[#6B5B58] hover:text-[#292A24]"
            >
              Preferences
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
                {extraPrefs.showPhaseInsights && phaseInfo && (
                  <span
                    className="inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[11px] font-medium"
                    style={{ background: phaseInfo.bg, color: phaseInfo.color }}
                  >
                    <Sparkles className="h-3 w-3" />
                    {phaseInfo.label === 'Ovulation' ? 'Ovulatory' : phaseInfo.label} phase
                  </span>
                )}
                {isFlexible && (
                  <span className="rounded-full bg-[#F5ECE1] px-2.5 py-0.5 text-[10px] font-medium text-[#8A6240]">
                    Variable cycle
                  </span>
                )}
              </div>

              {extraPrefs.showPhaseInsights && phaseInfo && (
                <p className="font-script text-[19px] leading-snug text-[#5C4E4C]">{phaseInfo.gentleNote}</p>
              )}

              <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-[#5E5250]">
                {extraPrefs.showPredictions ? (
                  <div>
                    <span className="text-[#8A7976]">{isFlexible ? 'Approx. window: ' : 'Next est.: '}</span>
                    <strong className="font-medium text-[#292A24]">
                      {fmtShortDate(summary.nextPeriodStart)}
                      {isFlexible && summary.nextPeriodStart ? ' (±3d)' : ''}
                    </strong>
                    {summary.daysUntilNextPeriod !== null && !isFlexible && (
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
                ) : (
                  <span className="text-[#8A7976]">Predictions hidden</span>
                )}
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
              onClick={openPreferencesModal}
              className="inline-flex items-center gap-1 text-[11px] font-medium text-[#6B5B58] transition hover:text-[#9C4A58]"
            >
              <SlidersHorizontal className="h-3.5 w-3.5" />
              Preferences
            </button>
          </div>
          <p className="text-[10px] italic text-[#8A7976]">
            Informational estimate only · not medical advice.
          </p>
        </div>
      </motion.div>

      {/* Custom Sticky-Header / Sticky-Footer Cycle Tracker Modal */}
      {modalOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#292A24]/45 backdrop-blur-[3px]"
          onClick={() => {
            setModalOpen(false);
            setEditing(null);
          }}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-lg max-h-[90vh] flex flex-col rounded-[24px] paper-texture border border-[#E7D3D5] shadow-[0_24px_60px_rgba(41,42,36,0.22)] overflow-hidden"
          >
            {/* Sticky Header + Tabs */}
            <div className="shrink-0 px-6 pt-5 pb-4 border-b border-[#EBDADF] bg-[#F7ECEB]/80 space-y-3.5">
              <div className="flex items-start justify-between gap-3">
                <div>
                  <h2 className="font-editorial text-2xl font-bold text-[#292A24] leading-tight">
                    {modalTab === 'log'
                      ? editing
                        ? 'Edit Period Entry'
                        : 'Log Period'
                      : modalTab === 'history'
                      ? 'Cycle History'
                      : 'Cycle Preferences'}
                    <span className="text-[#9C4A58]">.</span>
                  </h2>
                  <p className="text-xs text-[#6B5B58] mt-0.5">
                    Your cycle data is strictly private and visible only to you.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    setModalOpen(false);
                    setEditing(null);
                  }}
                  aria-label="Close modal"
                  className="p-1.5 rounded-full text-[#6B5B58] hover:bg-[#292A24]/8 hover:text-[#292A24]"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>

              <div className="flex gap-1 rounded-full bg-[#EFE2E0] p-1">
                {([
                  ['log', 'Log Entry'],
                  ['history', `History (${periodLogs.length})`],
                  ['preferences', 'Preferences'],
                ] as const).map(([key, label]) => (
                  <button
                    key={key}
                    type="button"
                    onClick={() => setModalTab(key)}
                    className={cn(
                      'flex-1 rounded-full px-3 py-1.5 text-xs font-medium transition',
                      modalTab === key
                        ? 'bg-white text-[#9C4A58] shadow-sm'
                        : 'text-[#6B5B58] hover:text-[#292A24]'
                    )}
                  >
                    {label}
                  </button>
                ))}
              </div>
            </div>

            {/* Scrollable Body */}
            <div className="flex-1 overflow-y-auto px-6 py-5 space-y-4">
              {modalTab === 'log' && (
                <form id="cycle-log-form" onSubmit={handleSaveLog} className="space-y-4">
                  {/* Dates */}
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

                  {/* Flow Intensity */}
                  <div>
                    <label className="block text-xs font-medium text-[#5E5250] mb-1.5">
                      Flow intensity (optional)
                    </label>
                    <div className="flex flex-wrap gap-2">
                      {FLOW_OPTIONS.map((opt) => (
                        <button
                          key={opt.value}
                          type="button"
                          onClick={() => setFlow(flow === opt.value ? '' : opt.value)}
                          className={cn(
                            'inline-flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-xs font-medium transition',
                            flow === opt.value
                              ? 'border-[#9C4A58] bg-[#9C4A58] text-white'
                              : 'border-[#E2CFD2] bg-white text-[#5E5250] hover:border-[#C97B89]'
                          )}
                        >
                          <span
                            className="w-2 h-2 rounded-full"
                            style={{ backgroundColor: flow === opt.value ? '#FFFFFF' : opt.dot }}
                          />
                          {opt.label}
                        </button>
                      ))}
                    </div>
                  </div>

                  {/* Optional compact Pain level */}
                  <div>
                    {!showPainRow && pain === 'None' ? (
                      <button
                        type="button"
                        onClick={() => setShowPainRow(true)}
                        className="inline-flex items-center gap-1 text-[11.5px] font-medium text-[#7B6967] hover:text-[#9C4A58] transition"
                      >
                        <Plus className="w-3 h-3" /> Add pain level (optional)
                      </button>
                    ) : (
                      <div className="space-y-1.5">
                        <label className="block text-xs font-medium text-[#5E5250]">
                          Pain level (optional)
                        </label>
                        <div className="flex flex-wrap gap-1.5">
                          {PAIN_OPTIONS.map((lvl) => (
                            <button
                              key={lvl}
                              type="button"
                              onClick={() => setPain(lvl)}
                              className={cn(
                                'rounded-full border px-3 py-1 text-[11.5px] font-medium transition',
                                pain === lvl
                                  ? 'border-[#9C4A58] bg-[#F2DFE2] text-[#9C4A58]'
                                  : 'border-[#E5DAD2] bg-[#FBF7F2] text-[#6B5B58] hover:border-[#C97B89]'
                              )}
                            >
                              {lvl}
                            </button>
                          ))}
                        </div>
                      </div>
                    )}
                  </div>

                  {/* Grouped Symptoms */}
                  <div className="space-y-3">
                    <div className="flex items-center justify-between">
                      <label className="text-xs font-medium text-[#5E5250]">Symptoms (optional)</label>
                      {symptoms.length > 0 && (
                        <span className="text-[10.5px] text-[#7B6967]">{symptoms.length} selected</span>
                      )}
                    </div>

                    {SYMPTOM_GROUPS.map((group) => (
                      <div key={group.label} className="space-y-1.5">
                        <p className="text-[10px] font-semibold uppercase tracking-[0.12em] text-[#8A7976]">
                          {group.label}
                        </p>
                        <div className="flex flex-wrap gap-1.5">
                          {group.items.map((sym) => {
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
                    ))}

                    {/* Custom symptoms + "+ Add" pill */}
                    <div className="flex flex-wrap items-center gap-1.5 pt-0.5">
                      {extraCustom.map((sym) => {
                        const active = symptoms.includes(sym);
                        return (
                          <button
                            key={sym}
                            type="button"
                            onClick={() => toggleSymptom(sym)}
                            className={cn(
                              'rounded-full border px-2.5 py-1 text-[11px] font-medium transition',
                              active
                                ? 'border-[#9C4A58] bg-[#F2DFE2] text-[#9C4A58]'
                                : 'border-[#E5DAD2] bg-[#FBF7F2] text-[#6B5B58]'
                            )}
                          >
                            {sym}
                          </button>
                        );
                      })}
                      {addingCustom ? (
                        <div className="inline-flex items-center gap-1">
                          <input
                            type="text"
                            autoFocus
                            value={customInput}
                            onChange={(e) => setCustomInput(e.target.value)}
                            onKeyDown={(e) => {
                              if (e.key === 'Enter') {
                                e.preventDefault();
                                handleAddCustomSymptom();
                              } else if (e.key === 'Escape') {
                                setAddingCustom(false);
                              }
                            }}
                            placeholder="Custom symptom..."
                            className="w-32 px-2.5 py-1 rounded-full bg-white border border-[#C97B89] text-[11px] focus:outline-none"
                          />
                          <button
                            type="button"
                            onClick={handleAddCustomSymptom}
                            className="rounded-full bg-[#9C4A58] text-white px-2.5 py-1 text-[10.5px] font-medium"
                          >
                            Add
                          </button>
                        </div>
                      ) : (
                        <button
                          type="button"
                          onClick={() => setAddingCustom(true)}
                          className="inline-flex items-center gap-1 rounded-full border border-dashed border-[#C9B3B7] px-2.5 py-1 text-[11px] font-medium text-[#7B6967] hover:border-[#9C4A58] hover:text-[#9C4A58] transition"
                        >
                          <Plus className="w-3 h-3" /> Add
                        </button>
                      )}
                    </div>
                  </div>

                  {/* Notes */}
                  <div>
                    <label className="block text-xs font-medium text-[#5E5250] mb-1">
                      Personal notes (optional)
                    </label>
                    <textarea
                      rows={2}
                      value={notes}
                      onChange={(e) => setNotes(e.target.value)}
                      placeholder="Anything you'd like to remember..."
                      className="w-full px-3 py-2 text-sm editorial-input resize-none"
                    />
                  </div>
                </form>
              )}

              {modalTab === 'history' && (
                <div className="space-y-3">
                  {historyRows.length === 0 ? (
                    <div className="py-10 text-center space-y-1">
                      <p className="font-script text-[26px] text-[#7B6967]">
                        No period entries logged yet.
                      </p>
                      <p className="text-xs text-[#8A7976]">
                        Your history will appear quietly here whenever you log an entry.
                      </p>
                    </div>
                  ) : (
                    historyRows.map(({ log, duration, gapDays, pain: rowPain, cleanSymptoms }) => {
                      const flowOpt = FLOW_OPTIONS.find((f) => f.value === log.flowIntensity);
                      return (
                        <div
                          key={log.id}
                          className="flex items-start justify-between gap-3 rounded-2xl border border-[#EBDADF] bg-[#FCF7F5] p-3.5"
                        >
                          <div className="min-w-0 space-y-1.5">
                            <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5">
                              <p className="text-sm font-semibold text-[#292A24]">
                                {log.endDate
                                  ? `${fmtShortDate(log.startDate)} – ${fmtFullDate(log.endDate)}`
                                  : `${fmtFullDate(log.startDate)} (ongoing)`}
                              </p>
                              {duration && (
                                <span className="text-[11px] font-medium text-[#7B6967]">
                                  · {duration} {duration === 1 ? 'day' : 'days'}
                                </span>
                              )}
                              {gapDays && gapDays > 0 && (
                                <span className="text-[10.5px] text-[#9C8B88]">
                                  · {gapDays}d cycle
                                </span>
                              )}
                            </div>

                            <div className="flex flex-wrap items-center gap-1.5 text-[11px]">
                              {flowOpt && (
                                <span className="inline-flex items-center gap-1 rounded-full bg-[#F2DFE2] px-2 py-0.5 text-[#9C4A58]">
                                  <span
                                    className="w-2 h-2 rounded-full"
                                    style={{ backgroundColor: flowOpt.dot }}
                                  />
                                  {flowOpt.label}
                                </span>
                              )}
                              {rowPain !== 'None' && (
                                <span className="rounded-full bg-[#F5ECE1] px-2 py-0.5 text-[#8A6240]">
                                  Pain: {rowPain}
                                </span>
                              )}
                              {cleanSymptoms.map((s) => (
                                <span
                                  key={s}
                                  className="rounded-full bg-[#EAF0EA] px-2 py-0.5 text-[#4F6B54]"
                                >
                                  {s}
                                </span>
                              ))}
                            </div>
                            {log.notes && (
                              <p className="text-xs italic text-[#6B5B58]">{log.notes}</p>
                            )}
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
                      );
                    })
                  )}
                </div>
              )}

              {modalTab === 'preferences' && (
                <form id="cycle-prefs-form" onSubmit={handleSavePreferences} className="space-y-4">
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
                      <p className="mt-1 text-[10px] text-[#8A7976]">
                        Used until 2+ logged cycles establish your average.
                      </p>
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

                  {/* Clean preference toggles */}
                  <div className="rounded-2xl border border-[#EBDADF] bg-[#FCF7F5] divide-y divide-[#EBDADF]/70">
                    {([
                      {
                        label: 'My cycles are irregular',
                        desc: 'Shows a gentler approximate window instead of a rigid date.',
                        value: draftIrregular,
                        toggle: () => setDraftIrregular((v) => !v),
                      },
                      {
                        label: 'Show cycle predictions on Calendar & Wellness',
                        desc: 'Turn off anytime to keep only confirmed logged dates.',
                        value: draftShowPred,
                        toggle: () => setDraftShowPred((v) => !v),
                      },
                      {
                        label: 'Cycle Phase Insights',
                        desc: 'Gently labels Menstrual, Follicular, Ovulatory & Luteal phases.',
                        value: draftShowPhase,
                        toggle: () => setDraftShowPhase((v) => !v),
                      },
                    ] as const).map((item) => (
                      <button
                        key={item.label}
                        type="button"
                        onClick={item.toggle}
                        className="w-full flex items-center justify-between gap-4 p-3.5 text-left hover:bg-white/40 transition-colors"
                      >
                        <div className="min-w-0">
                          <p className="text-xs font-semibold text-[#292A24]">{item.label}</p>
                          <p className="text-[11px] text-[#7B6967] mt-0.5">{item.desc}</p>
                        </div>
                        <span
                          className={cn(
                            'relative inline-flex h-5 w-9 shrink-0 rounded-full transition-colors',
                            item.value ? 'bg-[#9C4A58]' : 'bg-[#D9CAC7]'
                          )}
                        >
                          <span
                            className={cn(
                              'inline-block h-4 w-4 rounded-full bg-white shadow-sm transform transition-transform mt-0.5',
                              item.value ? 'translate-x-4.5' : 'translate-x-0.5'
                            )}
                          />
                        </span>
                      </button>
                    ))}
                  </div>
                </form>
              )}
            </div>

            {/* Sticky Bottom Action Bar */}
            <div className="shrink-0 px-6 py-3.5 border-t border-[#EBDADF] bg-[#F7ECEB]/75 flex items-center justify-between gap-3">
              {modalTab === 'history' ? (
                <>
                  <button
                    type="button"
                    onClick={handleExportCsv}
                    disabled={historyRows.length === 0}
                    className="inline-flex items-center gap-1.5 rounded-full border border-[#DEC9CC] bg-white px-3.5 py-2 text-xs font-medium text-[#5E5250] hover:text-[#292A24] disabled:opacity-40"
                  >
                    <Download className="w-3.5 h-3.5" /> Export CSV
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setModalOpen(false);
                      setEditing(null);
                    }}
                    className="rounded-full bg-[#9C4A58] px-5 py-2 text-xs font-medium text-white shadow-sm hover:bg-[#843D49]"
                  >
                    Done
                  </button>
                </>
              ) : (
                <>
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
                    form={modalTab === 'log' ? 'cycle-log-form' : 'cycle-prefs-form'}
                    className="rounded-full bg-[#9C4A58] px-5 py-2 text-xs font-medium text-white shadow-sm hover:bg-[#843D49]"
                  >
                    {modalTab === 'log'
                      ? editing
                        ? 'Update Entry'
                        : 'Save Entry'
                      : 'Save Preferences'}
                  </button>
                </>
              )}
            </div>
          </div>
        </div>
      )}
    </>
  );
};
