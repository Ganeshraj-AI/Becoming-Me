import { addDays, differenceInCalendarDays, format, parseISO } from 'date-fns';
import type { CyclePhase, CycleSettings, PeriodLog } from '../types';

export interface CycleSummary {
  hasData: boolean;
  cycleCount: number;
  currentCycleDay: number | null;
  phase: CyclePhase | null;
  phaseNote: string | null;
  averageCycleDays: number;
  averagePeriodDays: number;
  isUsingCalculatedCycleLength: boolean;
  isIrregular: boolean;
  nextPeriodStart: string | null; // YYYY-MM-DD
  nextPeriodEnd: string | null; // YYYY-MM-DD
  daysUntilNextPeriod: number | null;
  isConfirmedPeriodToday: boolean;
  isManualOverride: boolean;
  progressPct: number;
  lastLog: PeriodLog | null;
  /** Dates confirmed by the user's actual period logs */
  loggedDatesSet: Set<string>;
  /** Estimated upcoming period dates (distinct from logged dates) */
  estimatedDatesSet: Set<string>;
}

const MIN_REALISTIC_CYCLE = 15;
const MAX_REALISTIC_CYCLE = 60;

function toISO(d: Date): string {
  return format(d, 'yyyy-MM-dd');
}

function safeParse(iso: string): Date | null {
  try {
    const parsed = parseISO(iso);
    return Number.isNaN(parsed.getTime()) ? null : parsed;
  } catch {
    return null;
  }
}

export function getCyclePhaseInfo(phase: CyclePhase): {
  label: string;
  color: string;
  bg: string;
  accent: string;
  gentleNote: string;
} {
  switch (phase) {
    case 'Menstrual':
      return {
        label: 'Menstrual',
        color: '#9C4A58',
        bg: '#F7E7EA',
        accent: '#C97B89',
        gentleNote: 'Rest gently & stay warm.',
      };
    case 'Follicular':
      return {
        label: 'Follicular',
        color: '#4F6B54',
        bg: '#EAF0EA',
        accent: '#6E9174',
        gentleNote: 'Fresh energy tends to rise.',
      };
    case 'Ovulation':
      return {
        label: 'Ovulation',
        color: '#8D5B3E',
        bg: '#F6EDE4',
        accent: '#C98A5C',
        gentleNote: 'Often a bright, social window.',
      };
    case 'Luteal':
      return {
        label: 'Luteal',
        color: '#6E5A6C',
        bg: '#F1EBF0',
        accent: '#9E859B',
        gentleNote: 'Slow down and protect your peace.',
      };
  }
}

/**
 * Pure cycle prediction engine derived strictly from user's actual logged data.
 * Never fabricates dates or cycle stats when no period logs exist.
 */
export function computeCycleSummary(
  logs: PeriodLog[],
  settings: CycleSettings,
  todayISO: string = toISO(new Date())
): CycleSummary {
  const today = safeParse(todayISO) ?? new Date();
  const loggedDatesSet = new Set<string>();
  const estimatedDatesSet = new Set<string>();

  const defaultCycleLen = Math.min(60, Math.max(15, settings.averageCycleLength || 28));
  const defaultPeriodLen = Math.min(14, Math.max(1, settings.averagePeriodLength || 5));

  // Sort chronologically ascending
  const sorted = [...logs]
    .filter((l) => Boolean(safeParse(l.startDate)))
    .sort((a, b) => a.startDate.localeCompare(b.startDate));

  // Populate confirmed logged date set
  for (const log of sorted) {
    const start = safeParse(log.startDate);
    if (!start) continue;
    const end = log.endDate ? safeParse(log.endDate) : null;
    const effectiveEnd =
      end && end >= start ? end : addDays(start, Math.max(0, Math.min(defaultPeriodLen, 14) - 1));
    // If endDate is null and start is in the future/today, mark just through today or start date
    const finalEnd = end && end >= start ? effectiveEnd : start <= today && differenceInCalendarDays(today, start) < defaultPeriodLen ? today : start;

    let cursor = start;
    let safety = 0;
    while (cursor <= finalEnd && safety < 21) {
      loggedDatesSet.add(toISO(cursor));
      cursor = addDays(cursor, 1);
      safety += 1;
    }
  }

  if (sorted.length === 0) {
    // No logged periods yet — do not fabricate predictions unless user supplied manual override
    let nextStart: string | null = null;
    let nextEnd: string | null = null;
    let daysUntil: number | null = null;
    let isManual = false;
    if (settings.manualNextPeriodDate && safeParse(settings.manualNextPeriodDate)) {
      const mStart = safeParse(settings.manualNextPeriodDate)!;
      nextStart = toISO(mStart);
      nextEnd = toISO(addDays(mStart, defaultPeriodLen - 1));
      daysUntil = differenceInCalendarDays(mStart, today);
      isManual = true;
      for (let i = 0; i < defaultPeriodLen; i += 1) {
        const iso = toISO(addDays(mStart, i));
        if (!loggedDatesSet.has(iso)) estimatedDatesSet.add(iso);
      }
    }
    return {
      hasData: false,
      cycleCount: 0,
      currentCycleDay: null,
      phase: null,
      phaseNote: null,
      averageCycleDays: defaultCycleLen,
      averagePeriodDays: defaultPeriodLen,
      isUsingCalculatedCycleLength: false,
      isIrregular: false,
      nextPeriodStart: nextStart,
      nextPeriodEnd: nextEnd,
      daysUntilNextPeriod: daysUntil,
      isConfirmedPeriodToday: false,
      isManualOverride: isManual,
      progressPct: 0,
      lastLog: null,
      loggedDatesSet,
      estimatedDatesSet,
    };
  }

  // Compute observed cycle lengths from consecutive start dates
  const observedCycles: number[] = [];
  for (let i = 1; i < sorted.length; i += 1) {
    const prev = safeParse(sorted[i - 1].startDate);
    const curr = safeParse(sorted[i].startDate);
    if (!prev || !curr) continue;
    const diff = differenceInCalendarDays(curr, prev);
    if (diff >= MIN_REALISTIC_CYCLE && diff <= MAX_REALISTIC_CYCLE) {
      observedCycles.push(diff);
    }
  }

  // Compute observed period durations from logs with explicit endDate
  const observedDurations: number[] = [];
  for (const log of sorted) {
    if (!log.endDate) continue;
    const s = safeParse(log.startDate);
    const e = safeParse(log.endDate);
    if (s && e && e >= s) {
      const len = differenceInCalendarDays(e, s) + 1;
      if (len >= 1 && len <= 14) observedDurations.push(len);
    }
  }

  const recentCycles = observedCycles.slice(-6);
  const isUsingCalculatedCycleLength = recentCycles.length >= 1;
  const averageCycleDays = isUsingCalculatedCycleLength
    ? Math.round(recentCycles.reduce((a, b) => a + b, 0) / recentCycles.length)
    : defaultCycleLen;

  const isIrregular =
    recentCycles.length >= 2 &&
    Math.max(...recentCycles) - Math.min(...recentCycles) >= 7;

  const averagePeriodDays =
    observedDurations.length >= 1
      ? Math.round(observedDurations.slice(-6).reduce((a, b) => a + b, 0) / Math.min(6, observedDurations.length))
      : defaultPeriodLen;

  const lastLog = sorted[sorted.length - 1];
  const lastStart = safeParse(lastLog.startDate)!;
  const isConfirmedPeriodToday = loggedDatesSet.has(todayISO);

  // Cycle day (1-indexed from most recent start date)
  const rawDiffFromLast = differenceInCalendarDays(today, lastStart);
  const currentCycleDay = rawDiffFromLast >= 0 ? rawDiffFromLast + 1 : null;

  // Next period start: respect manual override if set and in the future relative to last log
  let nextStartDate: Date | null = null;
  let isManualOverride = false;
  if (settings.manualNextPeriodDate) {
    const manual = safeParse(settings.manualNextPeriodDate);
    if (manual && manual > lastStart) {
      nextStartDate = manual;
      isManualOverride = true;
    }
  }
  if (!nextStartDate) {
    nextStartDate = addDays(lastStart, averageCycleDays);
  }

  // If nextStartDate is already past today and user hasn't logged a new period yet,
  // still report it honestly (daysUntilNextPeriod <= 0) rather than silently fabricating a new cycle!
  const daysUntilNextPeriod = differenceInCalendarDays(nextStartDate, today);
  const nextPeriodStart = toISO(nextStartDate);
  const nextPeriodEnd = toISO(addDays(nextStartDate, Math.max(0, averagePeriodDays - 1)));

  // Populate estimated upcoming period days (only distinct future/non-logged days)
  for (let i = 0; i < averagePeriodDays; i += 1) {
    const d = addDays(nextStartDate, i);
    const iso = toISO(d);
    if (!loggedDatesSet.has(iso)) {
      estimatedDatesSet.add(iso);
    }
  }

  // Estimated phase based on cycle day and averageCycleDays
  let phase: CyclePhase | null = null;
  if (currentCycleDay !== null) {
    const ovulationCenter = Math.max(averagePeriodDays + 3, averageCycleDays - 14);
    if (isConfirmedPeriodToday || currentCycleDay <= averagePeriodDays) {
      phase = 'Menstrual';
    } else if (currentCycleDay < ovulationCenter - 1) {
      phase = 'Follicular';
    } else if (currentCycleDay <= ovulationCenter + 1) {
      phase = 'Ovulation';
    } else {
      phase = 'Luteal';
    }
  }

  const phaseNote = phase ? getCyclePhaseInfo(phase).gentleNote : null;
  const progressPct =
    currentCycleDay !== null
      ? Math.min(100, Math.max(4, Math.round((currentCycleDay / Math.max(1, averageCycleDays)) * 100)))
      : 0;

  return {
    hasData: true,
    cycleCount: observedCycles.length,
    currentCycleDay,
    phase,
    phaseNote,
    averageCycleDays,
    averagePeriodDays,
    isUsingCalculatedCycleLength,
    isIrregular,
    nextPeriodStart,
    nextPeriodEnd,
    daysUntilNextPeriod,
    isConfirmedPeriodToday,
    isManualOverride,
    progressPct,
    lastLog,
    loggedDatesSet,
    estimatedDatesSet,
  };
}
