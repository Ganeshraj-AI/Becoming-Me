import { addDays, format } from 'date-fns';
import { getTodayISO } from './format';

export type QuickCaptureType = 'task' | 'event' | 'expense' | 'note' | 'habit';

export interface ParsedCapture {
  type: QuickCaptureType;
  confidence: 'high' | 'medium' | 'low';
  title: string;
  date: string;
  startTime?: string;
  endTime?: string;
  amount?: number;
  category?: string;
  raw: string;
}

const EXPENSE_REGEX = /(?:₹|\$|€|£|rs\.?|inr)\s*(\d+(?:[.,]\d{1,2})?)/i;
const TRAILING_AMOUNT_REGEX = /\b(\d+(?:[.,]\d{1,2})?)\s*(?:₹|\$|€|£|rs\.?|inr)\b/i;
const TIME_REGEX = /\b(?:at\s+)?(\d{1,2})(?::(\d{2}))?\s*(am|pm)?\b/i;

function normalizeTime(hourRaw: number, minRaw: number, meridiem?: string): string {
  let hour = hourRaw;
  if (meridiem) {
    const m = meridiem.toLowerCase();
    if (m === 'pm' && hour < 12) hour += 12;
    if (m === 'am' && hour === 12) hour = 0;
  } else if (hour >= 1 && hour <= 6) {
    // Natural heuristic: "lunch at 1", "gym at 6"
    hour += 12;
  }
  hour = Math.min(23, Math.max(0, hour));
  const min = Math.min(59, Math.max(0, minRaw));
  return `${String(hour).padStart(2, '0')}:${String(min).padStart(2, '0')}`;
}

function addOneHour(time24: string): string {
  const [h, m] = time24.split(':').map(Number);
  const nextH = (h + 1) % 24;
  return `${String(nextH).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
}

export function parseQuickCapture(input: string): ParsedCapture[] {
  const raw = input.trim();
  if (!raw) return [];

  // Allow comma-separated multi-entry capture, e.g. "Gym tomorrow at 7, coffee $150"
  const segments = raw.includes(',')
    ? raw.split(',').map((s) => s.trim()).filter(Boolean)
    : [raw];

  return segments.map((seg) => parseSingleCapture(seg));
}

function parseSingleCapture(segment: string): ParsedCapture {
  const lower = segment.toLowerCase();
  let date = getTodayISO();

  if (/\btomorrow\b|\btmrw\b/.test(lower)) {
    date = format(addDays(new Date(), 1), 'yyyy-MM-dd');
  } else if (/\byesterday\b/.test(lower)) {
    date = format(addDays(new Date(), -1), 'yyyy-MM-dd');
  }

  // 1. Check Expense
  const expMatch = segment.match(EXPENSE_REGEX) || segment.match(TRAILING_AMOUNT_REGEX);
  if (expMatch) {
    const amount = parseFloat(expMatch[1].replace(',', ''));
    const cleanTitle = segment
      .replace(expMatch[0], '')
      .replace(/\b(spent|paid|bought|for|on)\b/gi, '')
      .trim() || 'Expense';
    return {
      type: 'expense',
      confidence: 'high',
      title: cleanTitle.charAt(0).toUpperCase() + cleanTitle.slice(1),
      date,
      amount: Number.isFinite(amount) ? amount : 0,
      category: inferExpenseCategory(cleanTitle),
      raw: segment,
    };
  }

  // 2. Check Habit
  if (/^(habit:|daily\b|every day\b)/i.test(segment)) {
    const title = segment.replace(/^(habit:|daily|every day)\s*/i, '').trim() || segment;
    return {
      type: 'habit',
      confidence: 'high',
      title: title.charAt(0).toUpperCase() + title.slice(1),
      date,
      category: 'Wellness',
      raw: segment,
    };
  }

  // 3. Check Note
  if (/^(note:|idea:|remember:|thought:)/i.test(segment)) {
    const title = segment.replace(/^(note:|idea:|remember:|thought:)\s*/i, '').trim() || segment;
    return {
      type: 'note',
      confidence: 'high',
      title: title.charAt(0).toUpperCase() + title.slice(1),
      date,
      category: 'General',
      raw: segment,
    };
  }

  // 4. Check Event (contains time keyword)
  const hasAtTime = /\bat\s+\d{1,2}(?::\d{2})?\s*(?:am|pm)?\b/i.test(segment) ||
    /\b\d{1,2}(?::\d{2})\s*(?:am|pm)?\b/i.test(segment) ||
    /\b\d{1,2}\s*(?:am|pm)\b/i.test(segment);

  if (hasAtTime) {
    const timeMatch = segment.match(/\bat\s+(\d{1,2})(?::(\d{2}))?\s*(am|pm)?\b/i) ||
      segment.match(TIME_REGEX);
    if (timeMatch) {
      const hour = parseInt(timeMatch[1], 10);
      const min = timeMatch[2] ? parseInt(timeMatch[2], 10) : 0;
      const startTime = normalizeTime(hour, min, timeMatch[3]);
      const endTime = addOneHour(startTime);
      const cleanTitle = segment
        .replace(timeMatch[0], '')
        .replace(/\b(tomorrow|tmrw|today|on|at)\b/gi, '')
        .replace(/\s{2,}/g, ' ')
        .trim() || 'Scheduled Event';
      return {
        type: 'event',
        confidence: 'high',
        title: cleanTitle.charAt(0).toUpperCase() + cleanTitle.slice(1),
        date,
        startTime,
        endTime,
        category: inferEventCategory(cleanTitle),
        raw: segment,
      };
    }
  }

  // 5. Fallback Task (medium/low confidence so UI asks user to confirm)
  const cleanTitle = segment
    .replace(/\b(tomorrow|tmrw|today)\b/gi, '')
    .replace(/\s{2,}/g, ' ')
    .trim() || segment;

  return {
    type: 'task',
    confidence: segment.split(' ').length >= 2 ? 'medium' : 'low',
    title: cleanTitle.charAt(0).toUpperCase() + cleanTitle.slice(1),
    date,
    category: 'Personal',
    raw: segment,
  };
}

function inferExpenseCategory(title: string): string {
  const l = title.toLowerCase();
  if (/coffee|lunch|dinner|breakfast|food|cafe|pizza|grocery|groceries|tea/.test(l)) return 'Food & Dining';
  if (/uber|ola|cab|metro|bus|flight|train|fuel|petrol|travel/.test(l)) return 'Transport';
  if (/book|course|class|kindle/.test(l)) return 'Learning';
  if (/gym|yoga|pharmacy|doctor|medicine/.test(l)) return 'Health';
  if (/rent|electric|wifi|internet|bill|subscription/.test(l)) return 'Bills & Home';
  return 'Lifestyle';
}

function inferEventCategory(title: string): string {
  const l = title.toLowerCase();
  if (/gym|run|yoga|walk|workout|pilates/.test(l)) return 'Health';
  if (/meeting|call|sync|standup|work|review/.test(l)) return 'Work';
  if (/lunch|dinner|coffee|friends|party|brunch/.test(l)) return 'Social';
  if (/read|study|class|course/.test(l)) return 'Learning';
  return 'Personal';
}
