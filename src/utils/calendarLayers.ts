import { differenceInCalendarDays, format } from 'date-fns';
import type { CalendarEvent, EventCategory, RecurrenceType } from '../types';

export type LifeRhythmLayerId = 'focus' | 'wellness' | 'social' | 'finance';

export interface LifeRhythmLayer {
  id: LifeRhythmLayerId;
  label: string;
  color: string;
  tint: string;
  defaultCategory: EventCategory;
}

export const LIFE_RHYTHM_LAYERS: LifeRhythmLayer[] = [
  {
    id: 'focus',
    label: 'Focus / Deep Work',
    color: '#C94F32',
    tint: '#F8E8E2',
    defaultCategory: 'Work',
  },
  {
    id: 'wellness',
    label: 'Wellness & Rest',
    color: '#54745A',
    tint: '#E7EFE8',
    defaultCategory: 'Health',
  },
  {
    id: 'social',
    label: 'Social & Birthdays',
    color: '#C89332',
    tint: '#F7EEDB',
    defaultCategory: 'Social',
  },
  {
    id: 'finance',
    label: 'Bills & Finance',
    color: '#5C7B8E',
    tint: '#E7EEF2',
    defaultCategory: 'Personal',
  },
];

export const LAYER_BY_ID: Record<LifeRhythmLayerId, LifeRhythmLayer> = {
  focus: LIFE_RHYTHM_LAYERS[0],
  wellness: LIFE_RHYTHM_LAYERS[1],
  social: LIFE_RHYTHM_LAYERS[2],
  finance: LIFE_RHYTHM_LAYERS[3],
};

/** Deduplicated unique earthy color swatches for events */
export const UNIQUE_EVENT_COLORS: { hex: string; name: string }[] = [
  { hex: '#C94F32', name: 'Terracotta' },
  { hex: '#54745A', name: 'Sage' },
  { hex: '#C89332', name: 'Amber' },
  { hex: '#5C7B8E', name: 'Slate Blue' },
  { hex: '#7D687A', name: 'Muted Plum' },
];

export interface ImportedIcsRecord {
  id: string;
  fileName: string;
  importedAt: string; // YYYY-MM-DD
  eventCount: number;
  layerId: LifeRhythmLayerId;
  eventIds: string[];
}

/** Resolve an event's Life Rhythm layer using explicit mapping first, then category/color fallback. */
export function resolveEventLayer(
  ev: CalendarEvent,
  explicitLayerMap: Record<string, LifeRhythmLayerId>
): LifeRhythmLayerId {
  const mapped = explicitLayerMap[ev.id];
  if (mapped && LAYER_BY_ID[mapped]) return mapped;

  const hex = (ev.color || '').toLowerCase();
  if (hex === '#5c7b8e' || hex === '#668b9d' || hex === '#4a6e80') return 'finance';
  if (hex === '#54745a' || hex === '#5e6f5e') return 'wellness';
  if (hex === '#c89332' || hex === '#e8b84c') return 'social';

  switch (ev.category) {
    case 'Work':
    case 'Learning':
    case 'Routine':
      return 'focus';
    case 'Health':
      return 'wellness';
    case 'Social':
    case 'Travel':
    case 'Personal':
    default:
      return 'social';
  }
}

// -----------------------------------------------------------------------------
// Birthdays (separate from timed events, recurring annually)
// -----------------------------------------------------------------------------
export interface BirthdayEntry {
  id: string;
  name: string;
  month: number; // 1–12
  day: number;   // 1–31
  birthYear?: number;
}

export interface BirthdayDisplayInfo {
  nextDate: Date;
  daysUntil: number;
  isToday: boolean;
  turningAge: number | null;
  dateLabel: string;
  countdownLabel: string;
  summaryText: string;
}

function isLeapYear(year: number): boolean {
  return (year % 4 === 0 && year % 100 !== 0) || year % 400 === 0;
}

export function getMaxDayForMonth(month: number): number {
  if (month === 2) return 29;
  if (month === 4 || month === 6 || month === 9 || month === 11) return 30;
  return 31;
}

function getBirthdayDayInYear(entry: BirthdayEntry, year: number): number {
  if (entry.month === 2 && entry.day === 29 && !isLeapYear(year)) {
    return 28;
  }
  return Math.min(entry.day, new Date(year, entry.month, 0).getDate());
}

export function getBirthdayInfo(entry: BirthdayEntry, refDate: Date = new Date()): BirthdayDisplayInfo {
  const today = new Date(refDate.getFullYear(), refDate.getMonth(), refDate.getDate());
  const thisYear = today.getFullYear();

  const makeDate = (yr: number) => new Date(yr, entry.month - 1, getBirthdayDayInYear(entry, yr));
  let nextDate = makeDate(thisYear);
  if (nextDate < today) {
    nextDate = makeDate(thisYear + 1);
  }

  const daysUntil = differenceInCalendarDays(nextDate, today);
  const isToday = daysUntil === 0;
  const turningAge =
    typeof entry.birthYear === 'number' && entry.birthYear > 1900 && entry.birthYear <= nextDate.getFullYear()
      ? nextDate.getFullYear() - entry.birthYear
      : null;

  const dateLabel = format(nextDate, 'MMM d');
  const countdownLabel = isToday ? 'Today!' : `in ${daysUntil} ${daysUntil === 1 ? 'day' : 'days'}`;

  let summaryText: string;
  if (turningAge !== null) {
    summaryText = isToday
      ? `${entry.name} — Turning ${turningAge} · Today!`
      : `${entry.name} — Turning ${turningAge} (${countdownLabel})`;
  } else {
    summaryText = isToday
      ? `${entry.name} — Birthday Today!`
      : `${entry.name} — Birthday ${countdownLabel}`;
  }

  return { nextDate, daysUntil, isToday, turningAge, dateLabel, countdownLabel, summaryText };
}

export function birthdayOccursOnDate(entry: BirthdayEntry, date: Date): boolean {
  return (
    entry.month === date.getMonth() + 1 &&
    getBirthdayDayInYear(entry, date.getFullYear()) === date.getDate()
  );
}

// -----------------------------------------------------------------------------
// Standard .ics (RFC 5545) parser
// -----------------------------------------------------------------------------
export interface ParsedIcsEvent {
  title: string;
  description?: string;
  location?: string;
  date: string;       // YYYY-MM-DD
  startTime: string;  // HH:mm
  endTime: string;    // HH:mm
  allDay: boolean;
  recurrence: RecurrenceType;
}

function unescapeIcsText(val: string): string {
  return val
    .replace(/\\n/gi, '\n')
    .replace(/\\,/g, ',')
    .replace(/\\;/g, ';')
    .replace(/\\\\/g, '\\')
    .trim();
}

function parseIcsDateValue(raw: string): { date: string; time: string; isDateOnly: boolean } | null {
  const cleaned = raw.trim();
  const dateOnly = /^(\d{4})(\d{2})(\d{2})$/.exec(cleaned);
  if (dateOnly) {
    return {
      date: `${dateOnly[1]}-${dateOnly[2]}-${dateOnly[3]}`,
      time: '00:00',
      isDateOnly: true,
    };
  }
  const dt = /^(\d{4})(\d{2})(\d{2})T(\d{2})(\d{2})(\d{2})?(Z)?$/i.exec(cleaned);
  if (dt) {
    if (dt[7]) {
      const utc = new Date(
        Date.UTC(Number(dt[1]), Number(dt[2]) - 1, Number(dt[3]), Number(dt[4]), Number(dt[5]), Number(dt[6] || 0))
      );
      return {
        date: format(utc, 'yyyy-MM-dd'),
        time: format(utc, 'HH:mm'),
        isDateOnly: false,
      };
    }
    return {
      date: `${dt[1]}-${dt[2]}-${dt[3]}`,
      time: `${dt[4]}:${dt[5]}`,
      isDateOnly: false,
    };
  }
  return null;
}

function parseRRule(val: string): RecurrenceType {
  const upper = val.toUpperCase();
  if (upper.includes('FREQ=DAILY')) return 'daily';
  if (upper.includes('FREQ=WEEKLY')) return 'weekly';
  if (upper.includes('FREQ=MONTHLY')) return 'monthly';
  return 'none';
}

export function parseIcsFile(content: string): ParsedIcsEvent[] {
  // Unfold folded lines (RFC 5545 Section 3.1)
  const unfolded = content.replace(/\r?\n[ \t]/g, '');
  const lines = unfolded.split(/\r?\n/);

  const results: ParsedIcsEvent[] = [];
  let current: Partial<ParsedIcsEvent> | null = null;

  for (const line of lines) {
    const trimmed = line.trim();
    if (trimmed === 'BEGIN:VEVENT') {
      current = { recurrence: 'none', allDay: false };
      continue;
    }
    if (trimmed === 'END:VEVENT') {
      if (current && current.title && current.date) {
        results.push({
          title: current.title,
          description: current.description,
          location: current.location,
          date: current.date,
          startTime: current.allDay ? '00:00' : current.startTime || '09:00',
          endTime: current.allDay ? '23:59' : current.endTime || '10:00',
          allDay: Boolean(current.allDay),
          recurrence: current.recurrence || 'none',
        });
      }
      current = null;
      continue;
    }
    if (!current) continue;

    const colonIdx = line.indexOf(':');
    if (colonIdx === -1) continue;
    const rawKey = line.slice(0, colonIdx).toUpperCase();
    const keyName = rawKey.split(';')[0];
    const value = line.slice(colonIdx + 1);

    if (keyName === 'SUMMARY') {
      current.title = unescapeIcsText(value);
    } else if (keyName === 'DESCRIPTION') {
      current.description = unescapeIcsText(value) || undefined;
    } else if (keyName === 'LOCATION') {
      current.location = unescapeIcsText(value) || undefined;
    } else if (keyName === 'DTSTART') {
      const parsed = parseIcsDateValue(value);
      if (parsed) {
        current.date = parsed.date;
        current.startTime = parsed.time;
        if (parsed.isDateOnly || rawKey.includes('VALUE=DATE')) {
          current.allDay = true;
        }
      }
    } else if (keyName === 'DTEND') {
      const parsed = parseIcsDateValue(value);
      if (parsed) {
        current.endTime = parsed.time;
      }
    } else if (keyName === 'RRULE') {
      current.recurrence = parseRRule(value);
    }
  }

  return results;
}

// -----------------------------------------------------------------------------
// Lightweight local persistence helpers
// -----------------------------------------------------------------------------
const BIRTHDAYS_KEY = 'becoming_me_birthdays_v1';
const ACTIVE_LAYERS_KEY = 'becoming_me_calendar_layers_v1';
const LAYER_LABELS_KEY = 'becoming_me_calendar_layer_labels_v1';
const EVENT_LAYER_MAP_KEY = 'becoming_me_event_layers_v1';
const ICS_IMPORTS_KEY = 'becoming_me_ics_imports_v1';

export function loadBirthdays(): BirthdayEntry[] {
  try {
    const raw = localStorage.getItem(BIRTHDAYS_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function saveBirthdays(list: BirthdayEntry[]) {
  try {
    localStorage.setItem(BIRTHDAYS_KEY, JSON.stringify(list));
  } catch {
    // ignore storage quota errors
  }
}

export function loadActiveLayers(): Record<LifeRhythmLayerId, boolean> {
  const defaults: Record<LifeRhythmLayerId, boolean> = {
    focus: true,
    wellness: true,
    social: true,
    finance: true,
  };
  try {
    const raw = localStorage.getItem(ACTIVE_LAYERS_KEY);
    if (!raw) return defaults;
    return { ...defaults, ...JSON.parse(raw) };
  } catch {
    return defaults;
  }
}

export function saveActiveLayers(map: Record<LifeRhythmLayerId, boolean>) {
  try {
    localStorage.setItem(ACTIVE_LAYERS_KEY, JSON.stringify(map));
  } catch {
    // ignore
  }
}

export function loadEventLayerMap(): Record<string, LifeRhythmLayerId> {
  try {
    const raw = localStorage.getItem(EVENT_LAYER_MAP_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed === 'object' ? parsed : {};
  } catch {
    return {};
  }
}

export function saveEventLayerMap(map: Record<string, LifeRhythmLayerId>) {
  try {
    localStorage.setItem(EVENT_LAYER_MAP_KEY, JSON.stringify(map));
  } catch {
    // ignore
  }
}

export function loadLayerLabels(): Record<LifeRhythmLayerId, string> {
  const defaults: Record<LifeRhythmLayerId, string> = {
    focus: LAYER_BY_ID.focus.label,
    wellness: LAYER_BY_ID.wellness.label,
    social: LAYER_BY_ID.social.label,
    finance: LAYER_BY_ID.finance.label,
  };
  try {
    const raw = localStorage.getItem(LAYER_LABELS_KEY);
    if (!raw) return defaults;
    const parsed = JSON.parse(raw);
    return { ...defaults, ...parsed };
  } catch {
    return defaults;
  }
}

export function saveLayerLabels(labels: Record<LifeRhythmLayerId, string>) {
  try {
    localStorage.setItem(LAYER_LABELS_KEY, JSON.stringify(labels));
  } catch {
    // ignore
  }
}

export function loadIcsImports(): ImportedIcsRecord[] {
  try {
    const raw = localStorage.getItem(ICS_IMPORTS_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function saveIcsImports(records: ImportedIcsRecord[]) {
  try {
    localStorage.setItem(ICS_IMPORTS_KEY, JSON.stringify(records));
  } catch {
    // ignore
  }
}
