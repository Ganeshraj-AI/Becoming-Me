import { addDays, format, isSameDay, parseISO, startOfWeek, subDays } from 'date-fns';
import type { CurrencyCode, Habit } from '../types';

export function toISODate(date: Date = new Date()): string {
  return format(date, 'yyyy-MM-dd');
}

export function getTodayISO(): string {
  return toISODate(new Date());
}

export function getTomorrowISO(): string {
  return toISODate(addDays(new Date(), 1));
}

export function formatCurrency(amount: number, currency: CurrencyCode = 'INR'): string {
  const localeMap: Record<CurrencyCode, string> = {
    INR: 'en-IN',
    USD: 'en-US',
    EUR: 'de-DE',
    GBP: 'en-GB',
  };
  try {
    return new Intl.NumberFormat(localeMap[currency], {
      style: 'currency',
      currency,
      maximumFractionDigits: currency === 'INR' ? 0 : 2,
    }).format(amount);
  } catch {
    return `${currency} ${amount.toLocaleString()}`;
  }
}

export function formatTime12h(time24: string): string {
  if (!time24) return '';
  const [hStr, mStr] = time24.split(':');
  const h = Number(hStr);
  const m = Number(mStr || 0);
  if (Number.isNaN(h)) return time24;
  const period = h >= 12 ? 'PM' : 'AM';
  const hour12 = h % 12 === 0 ? 12 : h % 12;
  return `${hour12}:${String(m).padStart(2, '0')} ${period}`;
}

export function getWeekDates(referenceDate: Date = new Date(), weekStartsOn: 0 | 1 = 1): Date[] {
  const start = startOfWeek(referenceDate, { weekStartsOn });
  return Array.from({ length: 7 }, (_, i) => addDays(start, i));
}

export function computeHabitStreak(habit: Habit): number {
  let streak = 0;
  let cursor = new Date();
  const todayISO = toISODate(cursor);
  // Gracefully allow checking yesterday if today isn't logged yet
  if (!habit.logs[todayISO]) {
    cursor = subDays(cursor, 1);
  }
  for (let i = 0; i < 365; i++) {
    const iso = toISODate(cursor);
    if (habit.logs[iso]) {
      streak++;
      cursor = subDays(cursor, 1);
    } else {
      break;
    }
  }
  return streak;
}

export function computeOverallStreak(habits: Habit[], taskCompletedDates: string[]): number {
  let streak = 0;
  let cursor = new Date();
  const activityDates = new Set<string>(taskCompletedDates);
  habits.forEach((h) => {
    Object.entries(h.logs).forEach(([d, done]) => {
      if (done) activityDates.add(d);
    });
  });

  if (!activityDates.has(toISODate(cursor))) {
    cursor = subDays(cursor, 1);
  }

  for (let i = 0; i < 365; i++) {
    if (activityDates.has(toISODate(cursor))) {
      streak++;
      cursor = subDays(cursor, 1);
    } else {
      break;
    }
  }
  return streak;
}

export function formatFriendlyDate(dateStr: string): string {
  try {
    const parsed = parseISO(dateStr);
    const now = new Date();
    if (isSameDay(parsed, now)) return 'Today';
    if (isSameDay(parsed, addDays(now, 1))) return 'Tomorrow';
    if (isSameDay(parsed, subDays(now, 1))) return 'Yesterday';
    return format(parsed, 'MMM d');
  } catch {
    return dateStr;
  }
}

export function uid(_prefix = 'id'): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }
  return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, (c) => {
    const r = (Math.random() * 16) | 0;
    const v = c === 'x' ? r : (r & 0x3) | 0x8;
    return v.toString(16);
  });
}
