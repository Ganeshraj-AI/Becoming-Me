import { format, subDays } from 'date-fns';
import type { AppState } from '../types';
import { toISODate } from './format';

export const XP_RULES = {
  task: 10,
  habit: 15,
  journal: 10,
  reading: 10,
  goal: 25,
  review: 50,
  water: 10,
  sleep: 10,
  meditation: 15,
} as const;

export const LEVEL_TITLES = [
  'Seedling',
  'Dreamer',
  'Explorer',
  'Artisan',
  'Curator',
  'Architect',
  'Luminary',
  'Maestro',
];

export function computeLevelInfo(totalXp: number) {
  const xpPerLevel = 200;
  const level = Math.max(1, Math.floor(totalXp / xpPerLevel) + 1);
  const currentLevelXp = totalXp % xpPerLevel;
  const xpProgressPct = Math.round((currentLevelXp / xpPerLevel) * 100);
  const title = LEVEL_TITLES[Math.min(LEVEL_TITLES.length - 1, level - 1)];
  return { level, title, currentLevelXp, xpPerLevel, xpProgressPct, nextLevelXp: xpPerLevel - currentLevelXp };
}

export interface DayActivity {
  date: string;
  count: number;
  tasks: number;
  habits: number;
  journals: number;
  reading: number;
  wellness: number;
}

export function buildActivityMap(state: AppState): Record<string, DayActivity> {
  const map: Record<string, DayActivity> = {};
  const ensure = (d: string) => {
    if (!map[d]) {
      map[d] = { date: d, count: 0, tasks: 0, habits: 0, journals: 0, reading: 0, wellness: 0 };
    }
    return map[d];
  };

  state.tasks.forEach((t) => {
    if (t.completed && t.completedAt) {
      const a = ensure(t.completedAt.slice(0, 10));
      a.tasks += 1;
      a.count += 1;
    }
  });

  state.habits.forEach((h) => {
    Object.entries(h.logs).forEach(([d, done]) => {
      if (done) {
        const a = ensure(d);
        a.habits += 1;
        a.count += 1;
      }
    });
  });

  state.journalEntries.forEach((j) => {
    const a = ensure(j.date.slice(0, 10));
    a.journals += 1;
    a.count += 1;
  });

  state.books.forEach((b) => {
    b.sessions.forEach((s) => {
      const a = ensure(s.date.slice(0, 10));
      a.reading += 1;
      a.count += 1;
    });
  });

  state.waterLogs.forEach((w) => {
    const a = ensure(w.date.slice(0, 10));
    a.wellness += 1;
    a.count += 1;
  });

  state.sleepLogs.forEach((s) => {
    const a = ensure(s.date.slice(0, 10));
    a.wellness += 1;
    a.count += 1;
  });

  state.meditationLogs.forEach((m) => {
    const a = ensure(m.date.slice(0, 10));
    a.wellness += 1;
    a.count += 1;
  });

  return map;
}

export function computeHeatmapStats(activityMap: Record<string, DayActivity>) {
  const days: DayActivity[] = [];
  const today = new Date();
  for (let i = 364; i >= 0; i--) {
    const iso = toISODate(subDays(today, i));
    days.push(
      activityMap[iso] || { date: iso, count: 0, tasks: 0, habits: 0, journals: 0, reading: 0, wellness: 0 }
    );
  }

  let totalActiveDays = 0;
  let longestStreak = 0;
  let running = 0;

  days.forEach((d) => {
    if (d.count > 0) {
      totalActiveDays++;
      running++;
      if (running > longestStreak) longestStreak = running;
    } else {
      running = 0;
    }
  });

  let currentStreak = 0;
  let cursor = new Date();
  if (!activityMap[toISODate(cursor)]?.count) {
    cursor = subDays(cursor, 1);
  }
  for (let i = 0; i < 365; i++) {
    const iso = toISODate(cursor);
    if (activityMap[iso]?.count) {
      currentStreak++;
      cursor = subDays(cursor, 1);
    } else {
      break;
    }
  }

  const todayCount = activityMap[format(today, 'yyyy-MM-dd')]?.count || 0;
  return { days, totalActiveDays, longestStreak, currentStreak, todayCount };
}

export interface AchievementDef {
  id: string;
  title: string;
  description: string;
  category: 'Tasks' | 'Habits' | 'Wellness' | 'Reading' | 'Mind' | 'Milestones';
  unlocked: boolean;
  progress: string;
}

export function computeAchievements(
  state: AppState,
  totalXp: number,
  streakStats: { currentStreak: number; longestStreak: number; totalActiveDays: number }
): AchievementDef[] {
  const completedTasks = state.tasks.filter((t) => t.completed).length;
  const totalHabitLogs = state.habits.reduce((s, h) => s + Object.values(h.logs).filter(Boolean).length, 0);
  const completedGoals = state.goals.filter((g) => g.completed).length;
  const booksDone = state.books.filter((b) => b.status === 'completed').length;
  const pagesRead = state.books.reduce((s, b) => s + b.currentPage, 0);
  const totalWaterMl = state.waterLogs.reduce((s, w) => s + w.amountMl, 0);
  const totalMedMin = state.meditationLogs.reduce((s, m) => s + m.durationMinutes, 0);
  const txCount = state.transactions.length;
  const notesCount = state.notes.length;
  const journalsCount = state.journalEntries.length;
  const reviewsCount = state.weeklyReviews.length;
  const sleepCount = state.sleepLogs.length;

  return [
    // Tasks (5)
    { id: 't1', title: 'First Step', description: 'Complete your first task', category: 'Tasks', unlocked: completedTasks >= 1, progress: `${completedTasks}/1` },
    { id: 't5', title: 'Finding Rhythm', description: 'Complete 5 tasks', category: 'Tasks', unlocked: completedTasks >= 5, progress: `${completedTasks}/5` },
    { id: 't15', title: 'Steady Hands', description: 'Complete 15 tasks', category: 'Tasks', unlocked: completedTasks >= 15, progress: `${completedTasks}/15` },
    { id: 't50', title: 'Master Finisher', description: 'Complete 50 tasks', category: 'Tasks', unlocked: completedTasks >= 50, progress: `${completedTasks}/50` },
    { id: 't100', title: 'Centurion', description: 'Complete 100 tasks', category: 'Tasks', unlocked: completedTasks >= 100, progress: `${completedTasks}/100` },
    // Habits & Streaks (6)
    { id: 'h1', title: 'Tiny Ritual', description: 'Log your first habit check-in', category: 'Habits', unlocked: totalHabitLogs >= 1, progress: `${totalHabitLogs}/1` },
    { id: 'h10', title: 'Habit Builder', description: 'Log 10 habit completions', category: 'Habits', unlocked: totalHabitLogs >= 10, progress: `${totalHabitLogs}/10` },
    { id: 'h50', title: 'Devoted Practice', description: 'Log 50 habit completions', category: 'Habits', unlocked: totalHabitLogs >= 50, progress: `${totalHabitLogs}/50` },
    { id: 's3', title: 'Three-Day Spark', description: 'Reach a 3-day streak', category: 'Habits', unlocked: streakStats.longestStreak >= 3, progress: `${streakStats.longestStreak}/3` },
    { id: 's7', title: 'Full Week Flow', description: 'Reach a 7-day streak', category: 'Habits', unlocked: streakStats.longestStreak >= 7, progress: `${streakStats.longestStreak}/7` },
    { id: 's30', title: 'Golden Month', description: 'Reach a 30-day streak', category: 'Habits', unlocked: streakStats.longestStreak >= 30, progress: `${streakStats.longestStreak}/30` },
    // Wellness (6)
    { id: 'w1', title: 'First Sip', description: 'Log your first glass of water', category: 'Wellness', unlocked: state.waterLogs.length >= 1, progress: `${state.waterLogs.length}/1` },
    { id: 'w10', title: 'Well Hydrated', description: 'Log 10,000 ml of water total', category: 'Wellness', unlocked: totalWaterMl >= 10000, progress: `${totalWaterMl}/10000` },
    { id: 'sl1', title: 'Moonlit Rest', description: 'Log your first night of sleep', category: 'Wellness', unlocked: sleepCount >= 1, progress: `${sleepCount}/1` },
    { id: 'sl7', title: 'Rested Week', description: 'Log 7 nights of sleep', category: 'Wellness', unlocked: sleepCount >= 7, progress: `${sleepCount}/7` },
    { id: 'm1', title: 'Deep Breath', description: 'Complete your first breathing session', category: 'Wellness', unlocked: state.meditationLogs.length >= 1, progress: `${state.meditationLogs.length}/1` },
    { id: 'm60', title: 'Still Water', description: 'Meditate for 60 total minutes', category: 'Wellness', unlocked: totalMedMin >= 60, progress: `${totalMedMin}/60` },
    // Reading (5)
    { id: 'r1', title: 'First Chapter', description: 'Add a book to your library', category: 'Reading', unlocked: state.books.length >= 1, progress: `${state.books.length}/1` },
    { id: 'rp50', title: 'Page Turner', description: 'Read 50 pages', category: 'Reading', unlocked: pagesRead >= 50, progress: `${pagesRead}/50` },
    { id: 'rp300', title: 'Bookworm', description: 'Read 300 pages', category: 'Reading', unlocked: pagesRead >= 300, progress: `${pagesRead}/300` },
    { id: 'rb1', title: 'Cover to Cover', description: 'Finish your first book', category: 'Reading', unlocked: booksDone >= 1, progress: `${booksDone}/1` },
    { id: 'rb5', title: 'Private Library', description: 'Finish 5 books', category: 'Reading', unlocked: booksDone >= 5, progress: `${booksDone}/5` },
    // Mind & Reflection (5)
    { id: 'j1', title: 'Dear Diary', description: 'Write your first journal entry', category: 'Mind', unlocked: journalsCount >= 1, progress: `${journalsCount}/1` },
    { id: 'j7', title: 'Reflective Soul', description: 'Write 7 journal entries', category: 'Mind', unlocked: journalsCount >= 7, progress: `${journalsCount}/7` },
    { id: 'n1', title: 'Note Keeper', description: 'Create your first note', category: 'Mind', unlocked: notesCount >= 1, progress: `${notesCount}/1` },
    { id: 'wr1', title: 'Sunday Reset', description: 'Complete your first weekly review', category: 'Mind', unlocked: reviewsCount >= 1, progress: `${reviewsCount}/1` },
    { id: 'f1', title: 'Money Mindful', description: 'Log your first transaction', category: 'Mind', unlocked: txCount >= 1, progress: `${txCount}/1` },
    // Milestones (5)
    { id: 'g1', title: 'North Star', description: 'Create your first goal', category: 'Milestones', unlocked: state.goals.length >= 1, progress: `${state.goals.length}/1` },
    { id: 'gc1', title: 'Goal Getter', description: 'Complete your first goal', category: 'Milestones', unlocked: completedGoals >= 1, progress: `${completedGoals}/1` },
    { id: 'x100', title: 'Momentum', description: 'Earn 100 total XP', category: 'Milestones', unlocked: totalXp >= 100, progress: `${totalXp}/100` },
    { id: 'x500', title: 'Becoming', description: 'Earn 500 total XP', category: 'Milestones', unlocked: totalXp >= 500, progress: `${totalXp}/500` },
    { id: 'x1000', title: 'Luminous', description: 'Earn 1,000 total XP', category: 'Milestones', unlocked: totalXp >= 1000, progress: `${totalXp}/1000` },
  ];
}

export function getTimeOfDayGreeting(): { greeting: string; phase: 'sunrise' | 'daytime' | 'sunset' | 'night'; label: string } {
  const h = new Date().getHours();
  if (h >= 5 && h < 11) return { greeting: 'Good morning', phase: 'sunrise', label: 'Sunrise' };
  if (h >= 11 && h < 17) return { greeting: 'Good afternoon', phase: 'daytime', label: 'Daytime' };
  if (h >= 17 && h < 21) return { greeting: 'Good evening', phase: 'sunset', label: 'Sunset' };
  return { greeting: 'Good night', phase: 'night', label: 'Night' };
}
