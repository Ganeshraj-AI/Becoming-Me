import { addDays, format, nextDay, type Day } from 'date-fns';
import { formatTime12h, getTodayISO, uid } from './format';
import type { CurrencyCode, Habit, RouteId } from '../types';

export type ChatCaptureType =
  | 'expense'
  | 'income'
  | 'event'
  | 'task'
  | 'water'
  | 'sleep'
  | 'note'
  | 'habit'
  | 'reading';

export interface ParsedChatItem {
  id: string;
  type: ChatCaptureType;
  raw: string;
  title: string;
  date: string; // YYYY-MM-DD
  dateLabel: string;
  startTime?: string; // HH:mm
  endTime?: string; // HH:mm
  amount?: number;
  category?: string;
  waterMl?: number;
  waterGlasses?: number;
  sleepHours?: number;
  pages?: number;
  habitId?: string;
  route: RouteId;
}

const WEEKDAY_MAP: Record<string, Day> = {
  sunday: 0, sun: 0,
  monday: 1, mon: 1,
  tuesday: 2, tue: 2, tues: 2,
  wednesday: 3, wed: 3,
  thursday: 4, thu: 4, thur: 4, thurs: 4,
  friday: 5, fri: 5,
  saturday: 6, sat: 6,
};

export const CAPTURE_TYPE_META: Record<
  ChatCaptureType,
  { emoji: string; label: string; route: RouteId; routeLabel: string; badgeClass: string }
> = {
  expense: {
    emoji: '💸',
    label: 'Finance',
    route: 'finance',
    routeLabel: 'Open Finance',
    badgeClass: 'bg-[#D96B43]/14 border-[#D96B43]/30 text-[#A84826]',
  },
  income: {
    emoji: '💰',
    label: 'Income',
    route: 'finance',
    routeLabel: 'Open Finance',
    badgeClass: 'bg-[#607A56]/15 border-[#607A56]/30 text-[#3B5233]',
  },
  event: {
    emoji: '📅',
    label: 'Calendar',
    route: 'calendar',
    routeLabel: 'Open Calendar',
    badgeClass: 'bg-[#607A56]/15 border-[#607A56]/30 text-[#3B5233]',
  },
  task: {
    emoji: '✓',
    label: 'Task',
    route: 'tasks',
    routeLabel: 'Open Tasks',
    badgeClass: 'bg-[#E8B858]/20 border-[#E8B858]/40 text-[#7A5412]',
  },
  water: {
    emoji: '💧',
    label: 'Hydration',
    route: 'wellness',
    routeLabel: 'Open Wellness',
    badgeClass: 'bg-[#3DA9FC]/14 border-[#3DA9FC]/32 text-[#165D93]',
  },
  sleep: {
    emoji: '🌙',
    label: 'Sleep',
    route: 'wellness',
    routeLabel: 'Open Wellness',
    badgeClass: 'bg-[#6E608D]/14 border-[#6E608D]/28 text-[#423859]',
  },
  note: {
    emoji: '📝',
    label: 'Note',
    route: 'notes',
    routeLabel: 'Open Notes',
    badgeClass: 'bg-[#292A24]/8 border-[#292A24]/18 text-[#292A24]',
  },
  habit: {
    emoji: '🔥',
    label: 'Habit',
    route: 'habits',
    routeLabel: 'Open Habits',
    badgeClass: 'bg-[#D96B43]/12 border-[#D96B43]/25 text-[#9B4323]',
  },
  reading: {
    emoji: '📖',
    label: 'Library',
    route: 'library',
    routeLabel: 'Open Library',
    badgeClass: 'bg-[#E8B858]/22 border-[#E8B858]/42 text-[#745112]',
  },
};

export const EXAMPLE_CHIPS: { text: string; target: string }[] = [
  { text: 'coffee 20', target: 'Finance' },
  { text: 'uber ₹180', target: 'Finance' },
  { text: 'income 5000 freelance', target: 'Income' },
  { text: 'gym tomorrow at 7am', target: 'Calendar' },
  { text: 'finish slides by friday', target: 'Tasks' },
  { text: '2 glasses water', target: 'Hydration' },
  { text: '500ml water', target: 'Hydration' },
  { text: 'slept 7.5h', target: 'Sleep' },
  { text: 'note: idea for reel hook', target: 'Notes' },
  { text: 'done meditation', target: 'Habits' },
  { text: 'read 15 pages', target: 'Library' },
];

function cap(s: string): string {
  const t = s.trim();
  return t ? t.charAt(0).toUpperCase() + t.slice(1) : t;
}

function normalizeTime(hourRaw: number, minRaw: number, meridiem?: string): string {
  let h = hourRaw;
  if (meridiem) {
    const m = meridiem.toLowerCase();
    if (m === 'pm' && h < 12) h += 12;
    if (m === 'am' && h === 12) h = 0;
  } else if (h >= 1 && h <= 6) {
    h += 12;
  }
  h = Math.min(23, Math.max(0, h));
  const m = Math.min(59, Math.max(0, minRaw));
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
}

function addOneHour(time24: string): string {
  const [h, m] = time24.split(':').map(Number);
  return `${String((h + 1) % 24).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
}

function extractDate(segment: string): { date: string; dateLabel: string; matched?: string } {
  const today = new Date();
  const todayISO = getTodayISO();

  const relMatch = segment.match(/\b(today|tomorrow|tmrw|yesterday)\b/i);
  if (relMatch) {
    const word = relMatch[1].toLowerCase();
    if (word === 'tomorrow' || word === 'tmrw') {
      return {
        date: format(addDays(today, 1), 'yyyy-MM-dd'),
        dateLabel: 'Tomorrow',
        matched: relMatch[0],
      };
    }
    if (word === 'yesterday') {
      return {
        date: format(addDays(today, -1), 'yyyy-MM-dd'),
        dateLabel: 'Yesterday',
        matched: relMatch[0],
      };
    }
    return { date: todayISO, dateLabel: 'Today', matched: relMatch[0] };
  }

  const weekdayMatch = segment.match(
    /\b(?:by|on|next)?\s*(monday|mon|tuesday|tues|tue|wednesday|wed|thursday|thurs|thur|thu|friday|fri|saturday|sat|sunday|sun)\b/i
  );
  if (weekdayMatch) {
    const dayKey = weekdayMatch[1].toLowerCase();
    const targetDay = WEEKDAY_MAP[dayKey];
    if (targetDay !== undefined) {
      const targetDate = nextDay(today, targetDay);
      return {
        date: format(targetDate, 'yyyy-MM-dd'),
        dateLabel: format(targetDate, 'EEE, MMM d'),
        matched: weekdayMatch[0],
      };
    }
  }

  return { date: todayISO, dateLabel: 'Today' };
}

function inferExpenseCategory(title: string): string {
  const l = title.toLowerCase();
  if (/coffee|tea|chai|lunch|dinner|breakfast|food|cafe|pizza|burger|grocery|groceries|snack|juice/.test(l))
    return 'Food';
  if (/uber|ola|rapido|cab|auto|metro|bus|flight|train|fuel|petrol|travel|parking/.test(l))
    return 'Transport';
  if (/book|course|class|kindle|tuition|notebook/.test(l)) return 'Education';
  if (/gym|yoga|pharmacy|doctor|medicine|protein|health/.test(l)) return 'Health';
  if (/rent|electric|wifi|internet|bill|subscription|recharge/.test(l)) return 'Bills';
  if (/shirt|shoes|dress|bag|shop|amazon|myntra|clothes/.test(l)) return 'Shopping';
  return 'Other';
}

function inferEventCategory(title: string): string {
  const l = title.toLowerCase();
  if (/gym|run|yoga|walk|workout|pilates|swim/.test(l)) return 'Health';
  if (/meeting|call|sync|standup|work|review|presentation|slides/.test(l)) return 'Work';
  if (/lunch|dinner|coffee|friends|party|brunch|date|movie/.test(l)) return 'Social';
  if (/read|study|class|course|lecture/.test(l)) return 'Learning';
  return 'Personal';
}

function splitSegments(input: string): string[] {
  // Split on commas (NOT inside numbers like 5,000), semicolons, or standalone " and "
  return input
    .split(/(?<!\d),(?!\d)|;|\s+and\s+/i)
    .map((s) => s.trim())
    .filter(Boolean);
}

export function formatCurrencyCompact(amount: number, currency: CurrencyCode = 'INR'): string {
  const symbol: Record<CurrencyCode, string> = {
    INR: '₹',
    USD: '$',
    EUR: '€',
    GBP: '£',
  };
  return `${symbol[currency]}${amount.toLocaleString('en-IN')}`;
}

export function parseQuickCaptureChat(
  input: string,
  habits: Habit[] = [],
  glassSizeMl = 250
): ParsedChatItem[] {
  const raw = input.trim();
  if (!raw) return [];
  return splitSegments(raw).map((seg) => parseSegment(seg, habits, glassSizeMl));
}

function parseSegment(segment: string, habits: Habit[], glassSizeMl: number): ParsedChatItem {
  const lower = segment.toLowerCase();
  const { date, dateLabel, matched: dateToken } = extractDate(segment);

  // 1. Explicit NOTE prefix
  const noteMatch = segment.match(/^(note|idea|remember|thought|memo)\s*:\s*(.+)$/i);
  if (noteMatch) {
    return {
      id: uid('qc'),
      type: 'note',
      raw: segment,
      title: cap(noteMatch[2]),
      date,
      dateLabel,
      category: 'General',
      route: 'notes',
    };
  }

  // 2. WATER / HYDRATION ("2 glasses water", "500ml water", "1.5l water", "2g water")
  const mlMatch = lower.match(/\b(\d+(?:\.\d+)?)\s*(ml|l|liter|liters|litre|litres)\b/);
  if (mlMatch && /water|hydra|drink|drank/.test(lower)) {
    const num = parseFloat(mlMatch[1]);
    const isLiters = mlMatch[2].startsWith('l');
    const waterMl = Math.round(isLiters ? num * 1000 : num);
    const waterGlasses = Math.max(1, Math.round(waterMl / Math.max(50, glassSizeMl)));
    return {
      id: uid('qc'),
      type: 'water',
      raw: segment,
      title: `${waterMl} ml water`,
      date,
      dateLabel,
      waterMl,
      waterGlasses,
      route: 'wellness',
    };
  }
  const glassMatch = lower.match(/\b(\d+(?:\.\d+)?)\s*(glasses?|glass|cups?|g)\b/);
  if (glassMatch && (/water|hydra|drink|drank/.test(lower) || glassMatch[2].startsWith('glass'))) {
    const glasses = Math.max(1, Math.round(parseFloat(glassMatch[1])));
    const waterMl = glasses * glassSizeMl;
    return {
      id: uid('qc'),
      type: 'water',
      raw: segment,
      title: `${glasses} ${glasses === 1 ? 'glass' : 'glasses'} water`,
      date,
      dateLabel,
      waterMl,
      waterGlasses: glasses,
      route: 'wellness',
    };
  }

  // 3. SLEEP ("slept 7.5h", "sleep 8 hours", "7h sleep")
  const sleepMatch =
    lower.match(/\b(?:slept|sleep)\s+(\d+(?:\.\d+)?)\s*(?:h|hr|hrs|hour|hours)?\b/) ||
    lower.match(/\b(\d+(?:\.\d+)?)\s*(?:h|hr|hrs|hour|hours)\s+sleep\b/);
  if (sleepMatch) {
    const hours = Math.min(14, Math.max(0.5, parseFloat(sleepMatch[1])));
    return {
      id: uid('qc'),
      type: 'sleep',
      raw: segment,
      title: `Slept ${hours}h`,
      date,
      dateLabel,
      sleepHours: hours,
      route: 'wellness',
    };
  }

  // 4. READING ("read 15 pages", "15 pages read", "finish 20 pages")
  const readMatch =
    lower.match(/\b(?:read|reading|finished|finish)\s+(\d+)\s*(?:pages?|pgs?|p)\b/) ||
    lower.match(/\b(\d+)\s*(?:pages?|pgs?)\s+(?:read|finished|done)\b/);
  if (readMatch) {
    const pages = Math.max(1, parseInt(readMatch[1], 10));
    return {
      id: uid('qc'),
      type: 'reading',
      raw: segment,
      title: `Read ${pages} ${pages === 1 ? 'page' : 'pages'}`,
      date,
      dateLabel,
      pages,
      route: 'library',
    };
  }

  // 5. HABIT CHECK-OFF ("done meditation", "meditation checked", "journal done", "habit: ...")
  const habitPrefix =
    segment.match(/^(?:done|completed?|did|checked? off|habit:)\s+(.+)$/i) ||
    segment.match(/^(.+?)\s+(?:done|checked|completed)$/i);
  if (habitPrefix) {
    const phrase = habitPrefix[1].trim();
    const matched = habits.find(
      (h) =>
        !h.archived &&
        (h.title.toLowerCase().includes(phrase.toLowerCase()) ||
          phrase.toLowerCase().includes(h.title.toLowerCase()))
    );
    return {
      id: uid('qc'),
      type: 'habit',
      raw: segment,
      title: matched ? matched.title : cap(phrase),
      date,
      dateLabel,
      habitId: matched?.id,
      route: 'habits',
    };
  }

  // 6. INCOME ("income 5000 freelance", "earned 12000", "salary 50000")
  if (/\b(income|earned|salary|received|freelance payout|got paid)\b/i.test(lower)) {
    const numMatch = segment.match(/(?:₹|\$|€|£|rs\.?|inr)?\s*(\d+(?:,\d{2,3})*(?:\.\d{1,2})?)/i);
    if (numMatch) {
      const amount = parseFloat(numMatch[1].replace(/,/g, ''));
      const cleanTitle =
        segment
          .replace(numMatch[0], '')
          .replace(/\b(income|earned|received|from|rs\.?|inr)\b/gi, '')
          .replace(/\s{2,}/g, ' ')
          .trim() || 'Income';
      return {
        id: uid('qc'),
        type: 'income',
        raw: segment,
        title: cap(cleanTitle),
        date,
        dateLabel,
        amount: Number.isFinite(amount) ? amount : 0,
        category: 'Income',
        route: 'finance',
      };
    }
  }

  // 7. EXPENSE (currency symbol OR "rs" OR natural bare number like "coffee 20")
  const explicitCurrencyMatch =
    segment.match(/(?:₹|\$|€|£|rs\.?|inr)\s*(\d+(?:,\d{2,3})*(?:\.\d{1,2})?)/i) ||
    segment.match(/\b(\d+(?:,\d{2,3})*(?:\.\d{1,2})?)\s*(?:₹|\$|€|£|rs\.?|inr)\b/i);

  if (explicitCurrencyMatch) {
    const amount = parseFloat(explicitCurrencyMatch[1].replace(/,/g, ''));
    const cleanTitle =
      segment
        .replace(explicitCurrencyMatch[0], '')
        .replace(/\b(spent|paid|bought|for|on|rs\.?|inr)\b/gi, '')
        .replace(/\s{2,}/g, ' ')
        .trim() || 'Expense';
    return {
      id: uid('qc'),
      type: 'expense',
      raw: segment,
      title: cap(cleanTitle),
      date,
      dateLabel,
      amount: Number.isFinite(amount) ? amount : 0,
      category: inferExpenseCategory(cleanTitle),
      route: 'finance',
    };
  }

  // 8. CALENDAR EVENT (contains time keyword: "7am", "7:30 pm", "at 7")
  const timeMatch =
    segment.match(/\bat\s+(\d{1,2})(?::(\d{2}))?\s*(am|pm)?\b/i) ||
    segment.match(/\b(\d{1,2}):(\d{2})\s*(am|pm)?\b/i) ||
    segment.match(/\b(\d{1,2})\s*(am|pm)\b/i);

  if (timeMatch) {
    const hour = parseInt(timeMatch[1], 10);
    // Support 2-group match (`\b(\d{1,2})\s*(am|pm)\b`) vs 3-group match
    const hasMin = timeMatch.length >= 4 && /^\d{2}$/.test(timeMatch[2] || '');
    const min = hasMin ? parseInt(timeMatch[2], 10) : 0;
    const meridiem = hasMin ? timeMatch[3] : timeMatch[2];
    const startTime = normalizeTime(hour, min, meridiem);
    const endTime = addOneHour(startTime);
    const cleanTitle =
      segment
        .replace(timeMatch[0], '')
        .replace(dateToken || '', '')
        .replace(/\b(at|on|by)\b/gi, '')
        .replace(/\s{2,}/g, ' ')
        .trim() || 'Scheduled Event';
    return {
      id: uid('qc'),
      type: 'event',
      raw: segment,
      title: cap(cleanTitle),
      date,
      dateLabel,
      startTime,
      endTime,
      category: inferEventCategory(cleanTitle),
      route: 'calendar',
    };
  }

  // 9. Bare-number EXPENSE ("coffee 20", "chai 15", "lunch 250")
  const bareNumMatch = segment.match(/\b(\d+(?:,\d{2,3})*(?:\.\d{1,2})?)\b/);
  if (
    bareNumMatch &&
    !dateToken &&
    segment.split(/\s+/).length >= 2 &&
    !/\b(pages?|pgs?|chapter|step|task|part|episode|day|week|month|min|mins|sec|secs|hr|hrs|hours?)\b/i.test(lower)
  ) {
    const amount = parseFloat(bareNumMatch[1].replace(/,/g, ''));
    const cleanTitle = segment
      .replace(bareNumMatch[0], '')
      .replace(/\b(spent|paid|bought|for|on)\b/gi, '')
      .replace(/\s{2,}/g, ' ')
      .trim();
    if (cleanTitle && Number.isFinite(amount) && amount > 0) {
      return {
        id: uid('qc'),
        type: 'expense',
        raw: segment,
        title: cap(cleanTitle),
        date,
        dateLabel,
        amount,
        category: inferExpenseCategory(cleanTitle),
        route: 'finance',
      };
    }
  }

  // 10. Graceful fallback → TASK
  const cleanTitle =
    segment
      .replace(dateToken || '', '')
      .replace(/\b(by|on)\s*$/i, '')
      .replace(/\s{2,}/g, ' ')
      .trim() || segment;

  return {
    id: uid('qc'),
    type: 'task',
    raw: segment,
    title: cap(cleanTitle),
    date,
    dateLabel,
    category: 'Personal',
    route: 'tasks',
  };
}

export function describeParsedItem(item: ParsedChatItem, currency: CurrencyCode = 'INR'): string {
  switch (item.type) {
    case 'expense':
      return `"${item.title}" · ${formatCurrencyCompact(item.amount ?? 0, currency)}`;
    case 'income':
      return `"${item.title}" · +${formatCurrencyCompact(item.amount ?? 0, currency)}`;
    case 'event':
      return `"${item.title}" · ${item.dateLabel}${item.startTime ? `, ${formatTime12h(item.startTime)}` : ''}`;
    case 'task':
      return `"${item.title}" · ${item.dateLabel}`;
    case 'water':
      return `${item.waterGlasses ?? 1} ${(item.waterGlasses ?? 1) === 1 ? 'glass' : 'glasses'} (${item.waterMl ?? 250}ml)`;
    case 'sleep':
      return `${item.sleepHours ?? 7}h sleep`;
    case 'reading':
      return `${item.pages ?? 10} pages`;
    case 'habit':
      return item.habitId ? `Check off "${item.title}"` : `Add habit "${item.title}"`;
    case 'note':
      return `"${item.title}"`;
  }
}
