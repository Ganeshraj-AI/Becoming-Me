import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { endOfWeek, isWithinInterval, parseISO, startOfWeek } from 'date-fns';
import type {
  AppState,
  Book,
  Budget,
  CalendarEvent,
  CycleSettings,
  Goal,
  Habit,
  JournalEntry,
  MeditationLog,
  Note,
  PeriodLog,
  RouteId,
  SavingsGoal,
  SleepLog,
  Task,
  Transaction,
  UserProfile,
  VisionBoard,
  VisionItem,
  WaterLog,
  WeeklyReview,
  XpEvent,
} from '../types';
import { createEmptyState } from '../data/seed';
import { computeOverallStreak, getTodayISO, uid } from '../utils/format';
import { db, loadUserWorkspace } from '../services/database';
import { XP_RULES, computeLevelInfo } from '../utils/gamification';

export interface ToastMessage {
  id: string;
  title: string;
  description?: string;
  tone?: 'success' | 'info' | 'warning' | 'error';
}

export interface LiveStats {
  totalTasks: number;
  completedTasks: number;
  weeklyTasksTotal: number;
  weeklyTasksCompleted: number;
  habitsCount: number;
  habitsCompletedToday: number;
  habitWeeklyCompletionPct: number;
  readingProgressPct: number;
  pagesReadTotal: number;
  goalsTotal: number;
  goalsCompleted: number;
  weeklyGoalPct: number;
  streakDays: number;
  level: number;
  levelTitle: string;
  xpProgressPct: number;
}

interface AppContextValue {
  state: AppState;
  syncing: boolean;
  loadError: string | null;
  retryLoad: () => void;
  activeRoute: RouteId;
  setActiveRoute: (route: RouteId) => void;
  globalSearch: string;
  setGlobalSearch: (q: string) => void;
  selectedEventId: string | null;
  setSelectedEventId: (id: string | null) => void;
  stats: LiveStats;
  toasts: ToastMessage[];
  notify: (title: string, description?: string, tone?: ToastMessage['tone']) => void;
  dismissToast: (id: string) => void;

  // Profile & Preferences
  updateProfile: (patch: Partial<UserProfile>) => void;
  markNotificationRead: (id: string) => void;
  markAllNotificationsRead: () => void;
  importData: (newState: AppState) => void;

  // Tasks
  addTask: (task: Omit<Task, 'id' | 'createdAt'>) => Task;
  updateTask: (id: string, patch: Partial<Task>) => void;
  deleteTask: (id: string) => void;
  toggleTask: (id: string) => void;
  reorderFocusTasks: (orderedIds: string[]) => void;

  // Events
  addEvent: (event: Omit<CalendarEvent, 'id'>) => CalendarEvent;
  updateEvent: (id: string, patch: Partial<CalendarEvent>) => void;
  deleteEvent: (id: string) => void;

  // Habits
  addHabit: (habit: Omit<Habit, 'id' | 'createdAt' | 'logs'>) => Habit;
  updateHabit: (id: string, patch: Partial<Habit>) => void;
  deleteHabit: (id: string) => void;
  toggleHabitLog: (habitId: string, dateISO: string) => void;

  // Finance
  addTransaction: (tx: Omit<Transaction, 'id'>) => Transaction;
  updateTransaction: (id: string, patch: Partial<Transaction>) => void;
  deleteTransaction: (id: string) => void;
  upsertBudget: (category: string, limit: number) => void;
  addSavingsGoal: (sg: Omit<SavingsGoal, 'id'>) => void;
  updateSavingsGoal: (id: string, patch: Partial<SavingsGoal>) => void;
  deleteSavingsGoal: (id: string) => void;

  // Journal
  addJournalEntry: (entry: Omit<JournalEntry, 'id' | 'createdAt' | 'updatedAt'>) => JournalEntry;
  updateJournalEntry: (id: string, patch: Partial<JournalEntry>) => void;
  deleteJournalEntry: (id: string) => void;

  // Library
  addBook: (book: Omit<Book, 'id' | 'highlights' | 'sessions'>) => Book;
  updateBook: (id: string, patch: Partial<Book>) => void;
  deleteBook: (id: string) => void;
  logReadingSession: (bookId: string, pagesRead: number, minutes?: number) => void;
  addBookHighlight: (bookId: string, text: string, page?: number, note?: string) => void;

  // Vision Boards
  addVisionBoard: (title: string, category: string, description?: string) => VisionBoard;
  deleteVisionBoard: (id: string) => void;
  addVisionItem: (boardId: string, item: Omit<VisionItem, 'id'>) => void;
  updateVisionItem: (boardId: string, itemId: string, patch: Partial<VisionItem>) => void;
  deleteVisionItem: (boardId: string, itemId: string) => void;

  // Notes
  addNote: (note: Omit<Note, 'id' | 'createdAt' | 'updatedAt'>) => Note;
  updateNote: (id: string, patch: Partial<Note>) => void;
  deleteNote: (id: string) => void;

  // Goals
  addGoal: (goal: Omit<Goal, 'id' | 'createdAt'>) => Goal;
  updateGoal: (id: string, patch: Partial<Goal>) => void;
  deleteGoal: (id: string) => void;
  toggleGoalMilestone: (goalId: string, milestoneId: string) => void;

  // Weekly Reviews
  saveWeeklyReview: (review: Omit<WeeklyReview, 'id' | 'savedAt'>) => void;

  // Wellness & XP
  addWaterLog: (amountMl: number) => void;
  deleteWaterLog: (id: string) => void;
  saveSleepLog: (bedTime: string, wakeTime: string, durationMinutes: number, quality: number, dateISO?: string) => void;
  addMeditationLog: (durationMinutes: number, pattern: string, completedCycles: number) => void;
  awardXp: (sourceType: XpEvent['sourceType'], sourceId: string, label: string, customAmount?: number) => void;

  // Cycle Care (Optional & Private)
  updateCycleSettings: (patch: Partial<CycleSettings>) => void;
  addPeriodLog: (log: Omit<PeriodLog, 'id' | 'createdAt' | 'updatedAt'>) => PeriodLog;
  updatePeriodLog: (id: string, patch: Partial<PeriodLog>) => void;
  deletePeriodLog: (id: string) => void;
  deleteAllCycleData: () => void;
}

const AppContext = createContext<AppContextValue | null>(null);

const LEVEL_TITLES = [
  'Beginner',
  'Dreamer',
  'Explorer',
  'Artisan',
  'Curator',
  'Architect',
  'Maestro',
];

export const AppProvider: React.FC<{
  children: React.ReactNode;
  userId: string;
  userEmail?: string;
}> = ({ children, userId, userEmail }) => {
  // Always start completely empty — NEVER populate with demo or localStorage data
  const [state, setState] = useState<AppState>(() => createEmptyState(userEmail || ''));
  const [syncing, setSyncing] = useState<boolean>(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [reloadTick, setReloadTick] = useState(0);

  const [activeRoute, setActiveRoute] = useState<RouteId>('home');
  const [globalSearch, setGlobalSearch] = useState('');
  const [selectedEventId, setSelectedEventId] = useState<string | null>(null);
  const [toasts, setToasts] = useState<ToastMessage[]>([]);

  // Remove any legacy localStorage demo cache on mount
  useEffect(() => {
    try {
      localStorage.removeItem('soleil_planner_state_v1');
    } catch {
      // ignore
    }
  }, []);

  // Hydrate exclusively from Supabase PostgreSQL for the authenticated userId
  useEffect(() => {
    let cancelled = false;
    setState(createEmptyState(userEmail || ''));
    setSyncing(true);
    setLoadError(null);

    loadUserWorkspace(userId, userEmail)
      .then((cloudState) => {
        if (!cancelled) {
          setState(cloudState);
        }
      })
      .catch((err: unknown) => {
        if (!cancelled) {
          const msg = err instanceof Error ? err.message : 'Unable to load your data from Supabase.';
          setLoadError(msg);
        }
      })
      .finally(() => {
        if (!cancelled) setSyncing(false);
      });

    return () => {
      cancelled = true;
    };
  }, [userId, userEmail, reloadTick]);

  const retryLoad = useCallback(() => {
    setReloadTick((t) => t + 1);
  }, []);

  // Apply theme class to body
  useEffect(() => {
    document.body.classList.remove('theme-evening', 'theme-paper', 'theme-sage', 'theme-blush', 'theme-plum', 'theme-midnight');
    if (state.profile.theme && state.profile.theme !== 'cream') {
      document.body.classList.add(`theme-${state.profile.theme}`);
    }
  }, [state.profile.theme]);

  const dismissToast = useCallback((id: string) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  const notify = useCallback(
    (title: string, description?: string, tone: ToastMessage['tone'] = 'success') => {
      const id = uid('toast');
      setToasts((prev) => [...prev.slice(-3), { id, title, description, tone }]);
      window.setTimeout(() => {
        setToasts((prev) => prev.filter((t) => t.id !== id));
      }, 3600);
    },
    []
  );

  // Execute cloud mutation with visible error handling
  const runDb = useCallback(
    (fn: (uid: string) => Promise<void>, label: string, onSuccess?: () => void) => {
      fn(userId)
        .then(() => {
          if (onSuccess) onSuccess();
        })
        .catch((err: unknown) => {
          const msg = err instanceof Error ? err.message : 'Database request failed.';
          console.error(`Supabase error (${label}):`, err);
          notify(`Could not save ${label}`, msg, 'error');
        });
    },
    [userId, notify]
  );

  // Live derived stats strictly from actual database records
  const stats = useMemo<LiveStats>(() => {
    const today = getTodayISO();
    const weekStart = startOfWeek(new Date(), {
      weekStartsOn: state.profile.weekStart === 'sunday' ? 0 : 1,
    });
    const weekEnd = endOfWeek(new Date(), {
      weekStartsOn: state.profile.weekStart === 'sunday' ? 0 : 1,
    });

    const inThisWeek = (iso: string) => {
      try {
        return isWithinInterval(parseISO(iso), { start: weekStart, end: weekEnd });
      } catch {
        return false;
      }
    };

    const totalTasks = state.tasks.length;
    const completedTasks = state.tasks.filter((t) => t.completed).length;

    const weeklyTasks = state.tasks.filter((t) => inThisWeek(t.dueDate) || t.isFocusPriority);
    const weeklyTasksTotal = weeklyTasks.length;
    const weeklyTasksCompleted = weeklyTasks.filter((t) => t.completed).length;

    const activeHabits = state.habits.filter((h) => !h.archived);
    const habitsCount = activeHabits.length;
    const habitsCompletedToday = activeHabits.filter((h) => Boolean(h.logs[today])).length;

    const weekHabitChecks = activeHabits.reduce((sum, h) => {
      const count = Object.entries(h.logs).filter(([d, done]) => done && inThisWeek(d)).length;
      return sum + count;
    }, 0);
    const habitWeeklyCompletionPct =
      habitsCount > 0 ? Math.min(100, Math.round((weekHabitChecks / (habitsCount * 5)) * 100)) : 0;

    const activeBooks = state.books.filter((b) => b.status === 'reading');
    const readingProgressPct =
      activeBooks.length > 0
        ? Math.round(
            (activeBooks.reduce((s, b) => s + Math.min(b.currentPage, b.totalPages), 0) /
              Math.max(1, activeBooks.reduce((s, b) => s + b.totalPages, 0))) *
              100
          )
        : 0;
    const pagesReadTotal = state.books.reduce((s, b) => s + b.currentPage, 0);

    const goalsTotal = state.goals.length;
    const goalsCompleted = state.goals.filter((g) => g.completed).length;

    const hasAnyData = totalTasks + habitsCount + activeBooks.length + goalsTotal > 0;
    const taskRatio = weeklyTasksTotal > 0 ? (weeklyTasksCompleted / weeklyTasksTotal) * 100 : 0;
    const goalRatio = goalsTotal > 0 ? (goalsCompleted / goalsTotal) * 100 : 0;
    const weeklyGoalPct = hasAnyData
      ? Math.min(
          100,
          Math.round(taskRatio * 0.35 + habitWeeklyCompletionPct * 0.3 + readingProgressPct * 0.15 + goalRatio * 0.2)
        )
      : 0;

    const completedDates = state.tasks
      .filter((t) => t.completed && t.completedAt)
      .map((t) => t.completedAt!.slice(0, 10));
    const streakDays = computeOverallStreak(activeHabits, completedDates);

    const recordedXp = state.xpEvents.reduce((s, e) => s + e.xpAmount, 0);
    const derivedXp =
      completedTasks * XP_RULES.task +
      weekHabitChecks * XP_RULES.habit +
      goalsCompleted * XP_RULES.goal +
      state.journalEntries.length * XP_RULES.journal +
      state.weeklyReviews.length * XP_RULES.review +
      state.waterLogs.length * 5 +
      state.sleepLogs.length * XP_RULES.sleep +
      state.meditationLogs.length * XP_RULES.meditation;
    const totalXp = Math.max(recordedXp, derivedXp);
    const levelInfo = computeLevelInfo(totalXp);
    const level = levelInfo.level;
    const levelTitle = levelInfo.title;
    const xpProgressPct = levelInfo.xpProgressPct;

    return {
      totalTasks,
      completedTasks,
      weeklyTasksTotal,
      weeklyTasksCompleted,
      habitsCount,
      habitsCompletedToday,
      habitWeeklyCompletionPct,
      readingProgressPct,
      pagesReadTotal,
      goalsTotal,
      goalsCompleted,
      weeklyGoalPct,
      streakDays,
      level,
      levelTitle,
      xpProgressPct,
    };
  }, [state]);

  // --- Profile ---
  const updateProfile = useCallback(
    (patch: Partial<UserProfile>) => {
      const initials = patch.firstName
        ? patch.firstName.trim().charAt(0).toUpperCase() || 'B'
        : undefined;
      const merged = initials ? { ...patch, initials } : patch;
      setState((prev) => ({
        ...prev,
        profile: { ...prev.profile, ...merged },
      }));
      runDb((u) => db.saveProfile(u, merged), 'profile');
    },
    [runDb]
  );

  const markNotificationRead = useCallback((id: string) => {
    setState((prev) => ({
      ...prev,
      notifications: prev.notifications.map((n) => (n.id === id ? { ...n, read: true } : n)),
    }));
  }, []);

  const markAllNotificationsRead = useCallback(() => {
    setState((prev) => ({
      ...prev,
      notifications: prev.notifications.map((n) => ({ ...n, read: true })),
    }));
  }, []);

  const importData = useCallback(
    (newState: AppState) => {
      setState(newState);
      notify('Backup loaded in view', 'Save individual items to sync changes to Supabase.', 'info');
    },
    [notify]
  );

  // --- Tasks ---
  const addTask = useCallback(
    (task: Omit<Task, 'id' | 'createdAt'>): Task => {
      const created: Task = { ...task, id: uid(), createdAt: getTodayISO() };
      setState((prev) => ({ ...prev, tasks: [created, ...prev.tasks] }));
      runDb(
        (u) => db.insertTask(u, created),
        'task',
        () => notify('Task saved', created.title)
      );
      return created;
    },
    [notify, runDb]
  );

  const updateTask = useCallback(
    (id: string, patch: Partial<Task>) => {
      setState((prev) => ({
        ...prev,
        tasks: prev.tasks.map((t) => (t.id === id ? { ...t, ...patch } : t)),
      }));
      runDb((u) => db.updateTask(u, id, patch), 'task');
    },
    [runDb]
  );

  const deleteTask = useCallback(
    (id: string) => {
      setState((prev) => ({ ...prev, tasks: prev.tasks.filter((t) => t.id !== id) }));
      runDb(
        (u) => db.deleteTask(u, id),
        'task',
        () => notify('Task deleted', undefined, 'info')
      );
    },
    [notify, runDb]
  );

  const toggleTask = useCallback(
    (id: string) => {
      let nextCompleted = false;
      let nextCompletedAt: string | undefined;
      let taskTitle = 'Completed task';
      setState((prev) => ({
        ...prev,
        tasks: prev.tasks.map((t) => {
          if (t.id !== id) return t;
          nextCompleted = !t.completed;
          nextCompletedAt = nextCompleted ? getTodayISO() : undefined;
          taskTitle = t.title;
          return { ...t, completed: nextCompleted, completedAt: nextCompletedAt };
        }),
      }));
      runDb(
        (u) => db.updateTask(u, id, { completed: nextCompleted, completedAt: nextCompletedAt }),
        'task',
        () => {
          if (nextCompleted) {
            const today = getTodayISO();
            const eventKey = `task:${id}:${today}`;
            const ev: XpEvent = {
              id: uid(),
              eventKey,
              sourceType: 'task',
              sourceId: id,
              xpAmount: XP_RULES.task,
              label: `Completed: ${taskTitle}`,
              occurredOn: today,
            };
            setState((prev) =>
              prev.xpEvents.some((x) => x.eventKey === eventKey)
                ? prev
                : { ...prev, xpEvents: [ev, ...prev.xpEvents] }
            );
            runDb((u) => db.insertXpEvent(u, ev), 'XP reward');
          }
        }
      );
    },
    [runDb]
  );

  const reorderFocusTasks = useCallback(
    (orderedIds: string[]) => {
      setState((prev) => ({
        ...prev,
        tasks: prev.tasks.map((t) => {
          const idx = orderedIds.indexOf(t.id);
          return idx >= 0 ? { ...t, focusOrder: idx, isFocusPriority: true } : t;
        }),
      }));
      orderedIds.forEach((taskId, idx) => {
        runDb((u) => db.updateTask(u, taskId, { focusOrder: idx, isFocusPriority: true }), 'focus order');
      });
    },
    [runDb]
  );

  // --- Events ---
  const addEvent = useCallback(
    (event: Omit<CalendarEvent, 'id'>): CalendarEvent => {
      const created: CalendarEvent = { ...event, id: uid() };
      setState((prev) => ({ ...prev, events: [...prev.events, created] }));
      runDb(
        (u) => db.insertEvent(u, created),
        'event',
        () => notify('Event saved', `${created.title} on ${created.date}`)
      );
      return created;
    },
    [notify, runDb]
  );

  const updateEvent = useCallback(
    (id: string, patch: Partial<CalendarEvent>) => {
      setState((prev) => ({
        ...prev,
        events: prev.events.map((e) => (e.id === id ? { ...e, ...patch } : e)),
      }));
      runDb((u) => db.updateEvent(u, id, patch), 'event');
    },
    [runDb]
  );

  const deleteEvent = useCallback(
    (id: string) => {
      setState((prev) => ({ ...prev, events: prev.events.filter((e) => e.id !== id) }));
      runDb(
        (u) => db.deleteEvent(u, id),
        'event',
        () => notify('Event deleted', undefined, 'info')
      );
    },
    [notify, runDb]
  );

  // --- Habits ---
  const addHabit = useCallback(
    (habit: Omit<Habit, 'id' | 'createdAt' | 'logs'>): Habit => {
      const created: Habit = { ...habit, id: uid(), createdAt: getTodayISO(), logs: {} };
      setState((prev) => ({ ...prev, habits: [...prev.habits, created] }));
      runDb(
        (u) => db.insertHabit(u, created),
        'habit',
        () => notify('Habit created', created.title)
      );
      return created;
    },
    [notify, runDb]
  );

  const updateHabit = useCallback(
    (id: string, patch: Partial<Habit>) => {
      setState((prev) => ({
        ...prev,
        habits: prev.habits.map((h) => (h.id === id ? { ...h, ...patch } : h)),
      }));
      runDb((u) => db.updateHabit(u, id, patch), 'habit');
    },
    [runDb]
  );

  const deleteHabit = useCallback(
    (id: string) => {
      setState((prev) => ({ ...prev, habits: prev.habits.filter((h) => h.id !== id) }));
      runDb(
        (u) => db.deleteHabit(u, id),
        'habit',
        () => notify('Habit deleted', undefined, 'info')
      );
    },
    [notify, runDb]
  );

  const toggleHabitLog = useCallback(
    (habitId: string, dateISO: string) => {
      let nowDone = true;
      let habitTitle = 'Habit check-in';
      setState((prev) => ({
        ...prev,
        habits: prev.habits.map((h) => {
          if (h.id !== habitId) return h;
          habitTitle = h.title;
          const nextLogs = { ...h.logs };
          if (nextLogs[dateISO]) {
            delete nextLogs[dateISO];
            nowDone = false;
          } else {
            nextLogs[dateISO] = true;
            nowDone = true;
          }
          return { ...h, logs: nextLogs };
        }),
      }));
      runDb(
        (u) => db.setHabitLog(u, habitId, dateISO, nowDone),
        'habit log',
        () => {
          if (nowDone) {
            const eventKey = `habit:${habitId}:${dateISO}`;
            const ev: XpEvent = {
              id: uid(),
              eventKey,
              sourceType: 'habit',
              sourceId: habitId,
              xpAmount: XP_RULES.habit,
              label: `Habit: ${habitTitle}`,
              occurredOn: dateISO,
            };
            setState((prev) =>
              prev.xpEvents.some((x) => x.eventKey === eventKey)
                ? prev
                : { ...prev, xpEvents: [ev, ...prev.xpEvents] }
            );
            runDb((u) => db.insertXpEvent(u, ev), 'XP reward');
          }
        }
      );
    },
    [runDb]
  );

  // --- Finance ---
  const addTransaction = useCallback(
    (tx: Omit<Transaction, 'id'>): Transaction => {
      const created: Transaction = { ...tx, id: uid() };
      setState((prev) => ({ ...prev, transactions: [created, ...prev.transactions] }));
      runDb(
        (u) => db.insertTransaction(u, created),
        'transaction',
        () => notify(tx.type === 'income' ? 'Income logged' : 'Expense logged', created.title)
      );
      return created;
    },
    [notify, runDb]
  );

  const updateTransaction = useCallback(
    (id: string, patch: Partial<Transaction>) => {
      setState((prev) => ({
        ...prev,
        transactions: prev.transactions.map((t) => (t.id === id ? { ...t, ...patch } : t)),
      }));
      runDb((u) => db.updateTransaction(u, id, patch), 'transaction');
    },
    [runDb]
  );

  const deleteTransaction = useCallback(
    (id: string) => {
      setState((prev) => ({ ...prev, transactions: prev.transactions.filter((t) => t.id !== id) }));
      runDb(
        (u) => db.deleteTransaction(u, id),
        'transaction',
        () => notify('Transaction deleted', undefined, 'info')
      );
    },
    [notify, runDb]
  );

  const upsertBudget = useCallback(
    (category: string, limit: number) => {
      setState((prev) => {
        const exists = prev.budgets.find((b) => b.category === category);
        const budgets: Budget[] = exists
          ? prev.budgets.map((b) => (b.category === category ? { ...b, limit } : b))
          : [...prev.budgets, { id: uid(), category, limit }];
        return { ...prev, budgets };
      });
      runDb(
        (u) => db.upsertBudget(u, category, limit),
        'budget',
        () => notify('Budget saved', `${category} limit updated.`)
      );
    },
    [notify, runDb]
  );

  const addSavingsGoal = useCallback(
    (sg: Omit<SavingsGoal, 'id'>) => {
      const created: SavingsGoal = { ...sg, id: uid() };
      setState((prev) => ({ ...prev, savingsGoals: [...prev.savingsGoals, created] }));
      runDb(
        (u) => db.insertSavingsGoal(u, created),
        'savings goal',
        () => notify('Savings goal added', created.title)
      );
    },
    [notify, runDb]
  );

  const updateSavingsGoal = useCallback(
    (id: string, patch: Partial<SavingsGoal>) => {
      setState((prev) => ({
        ...prev,
        savingsGoals: prev.savingsGoals.map((s) => (s.id === id ? { ...s, ...patch } : s)),
      }));
      runDb((u) => db.updateSavingsGoal(u, id, patch), 'savings goal');
    },
    [runDb]
  );

  const deleteSavingsGoal = useCallback(
    (id: string) => {
      setState((prev) => ({ ...prev, savingsGoals: prev.savingsGoals.filter((s) => s.id !== id) }));
      runDb((u) => db.deleteSavingsGoal(u, id), 'savings goal');
    },
    [runDb]
  );

  // --- Journal ---
  const addJournalEntry = useCallback(
    (entry: Omit<JournalEntry, 'id' | 'createdAt' | 'updatedAt'>): JournalEntry => {
      const today = getTodayISO();
      const created: JournalEntry = { ...entry, id: uid(), createdAt: today, updatedAt: today };
      setState((prev) => ({ ...prev, journalEntries: [created, ...prev.journalEntries] }));
      runDb(
        (u) => db.upsertJournalEntry(u, created),
        'journal entry',
        () => {
          const eventKey = `journal:${created.date}:${today}`;
          const ev: XpEvent = {
            id: uid(),
            eventKey,
            sourceType: 'journal',
            sourceId: created.id,
            xpAmount: XP_RULES.journal,
            label: `Journal: ${created.title}`,
            occurredOn: today,
          };
          setState((prev) =>
            prev.xpEvents.some((x) => x.eventKey === eventKey)
              ? prev
              : { ...prev, xpEvents: [ev, ...prev.xpEvents] }
          );
          runDb((u) => db.insertXpEvent(u, ev), 'XP reward');
          notify('Journal entry saved', created.title);
        }
      );
      return created;
    },
    [notify, runDb]
  );

  const updateJournalEntry = useCallback(
    (id: string, patch: Partial<JournalEntry>) => {
      let updated: JournalEntry | null = null;
      setState((prev) => ({
        ...prev,
        journalEntries: prev.journalEntries.map((j) => {
          if (j.id !== id) return j;
          updated = { ...j, ...patch, updatedAt: getTodayISO() };
          return updated;
        }),
      }));
      if (updated) {
        const snapshot = updated;
        runDb((u) => db.upsertJournalEntry(u, snapshot), 'journal entry');
      }
    },
    [runDb]
  );

  const deleteJournalEntry = useCallback(
    (id: string) => {
      setState((prev) => ({ ...prev, journalEntries: prev.journalEntries.filter((j) => j.id !== id) }));
      runDb(
        (u) => db.deleteJournalEntry(u, id),
        'journal entry',
        () => notify('Entry deleted', undefined, 'info')
      );
    },
    [notify, runDb]
  );

  // --- Library ---
  const addBook = useCallback(
    (book: Omit<Book, 'id' | 'highlights' | 'sessions'>): Book => {
      const created: Book = { ...book, id: uid(), highlights: [], sessions: [] };
      setState((prev) => ({ ...prev, books: [created, ...prev.books] }));
      runDb(
        (u) => db.insertBook(u, created),
        'book',
        () => notify('Book added to library', created.title)
      );
      return created;
    },
    [notify, runDb]
  );

  const updateBook = useCallback(
    (id: string, patch: Partial<Book>) => {
      setState((prev) => ({
        ...prev,
        books: prev.books.map((b) => (b.id === id ? { ...b, ...patch } : b)),
      }));
      runDb((u) => db.updateBook(u, id, patch), 'book');
    },
    [runDb]
  );

  const deleteBook = useCallback(
    (id: string) => {
      setState((prev) => ({ ...prev, books: prev.books.filter((b) => b.id !== id) }));
      runDb(
        (u) => db.deleteBook(u, id),
        'book',
        () => notify('Book removed', undefined, 'info')
      );
    },
    [notify, runDb]
  );

  const logReadingSession = useCallback(
    (bookId: string, pagesRead: number, minutes?: number) => {
      const today = getTodayISO();
      let nextPage = 0;
      let nextStatus: Book['status'] = 'reading';
      let completedAt: string | undefined;

      setState((prev) => ({
        ...prev,
        books: prev.books.map((b) => {
          if (b.id !== bookId) return b;
          nextPage = Math.min(b.totalPages, b.currentPage + pagesRead);
          const completed = nextPage >= b.totalPages;
          nextStatus = completed ? 'completed' : 'reading';
          completedAt = completed ? today : b.completedAt;
          return {
            ...b,
            currentPage: nextPage,
            status: nextStatus,
            completedAt,
            sessions: [{ id: uid(), date: today, pagesRead, minutes }, ...b.sessions],
          };
        }),
      }));

      runDb(async (u) => {
        await db.insertReadingLog(u, bookId, today, pagesRead, minutes);
        await db.updateBook(u, bookId, { currentPage: nextPage, status: nextStatus, completedAt });
      }, 'reading session', () => {
        const eventKey = `reading:${bookId}:${today}`;
        const ev: XpEvent = {
          id: uid(),
          eventKey,
          sourceType: 'reading',
          sourceId: bookId,
          xpAmount: XP_RULES.reading,
          label: `Read ${pagesRead} pages`,
          occurredOn: today,
        };
        setState((prev) =>
          prev.xpEvents.some((x) => x.eventKey === eventKey)
            ? prev
            : { ...prev, xpEvents: [ev, ...prev.xpEvents] }
        );
        runDb((u) => db.insertXpEvent(u, ev), 'XP reward');
        notify('Reading session saved', `+${pagesRead} pages logged.`);
      });
    },
    [notify, runDb]
  );

  const addBookHighlight = useCallback(
    (bookId: string, text: string, page?: number, note?: string) => {
      let nextHighlights: Book['highlights'] = [];
      setState((prev) => ({
        ...prev,
        books: prev.books.map((b) => {
          if (b.id !== bookId) return b;
          nextHighlights = [{ id: uid(), text, page, note, createdAt: getTodayISO() }, ...b.highlights];
          return { ...b, highlights: nextHighlights };
        }),
      }));
      runDb(
        (u) => db.updateBook(u, bookId, { highlights: nextHighlights }),
        'highlight',
        () => notify('Highlight saved')
      );
    },
    [notify, runDb]
  );

  // --- Vision Boards ---
  const addVisionBoard = useCallback(
    (title: string, category: string, description?: string): VisionBoard => {
      const created: VisionBoard = {
        id: uid(),
        title,
        category,
        description,
        items: [],
        createdAt: getTodayISO(),
      };
      setState((prev) => ({ ...prev, visionBoards: [...prev.visionBoards, created] }));
      runDb(
        (u) => db.upsertVision(u, created),
        'vision board',
        () => notify('Vision board created', title)
      );
      return created;
    },
    [notify, runDb]
  );

  const deleteVisionBoard = useCallback(
    (id: string) => {
      setState((prev) => ({ ...prev, visionBoards: prev.visionBoards.filter((b) => b.id !== id) }));
      runDb((u) => db.deleteVision(u, id), 'vision board');
    },
    [runDb]
  );

  const addVisionItem = useCallback(
    (boardId: string, item: Omit<VisionItem, 'id'>) => {
      let updated: VisionBoard | null = null;
      setState((prev) => ({
        ...prev,
        visionBoards: prev.visionBoards.map((b) => {
          if (b.id !== boardId) return b;
          updated = { ...b, items: [...b.items, { ...item, id: uid() }] };
          return updated;
        }),
      }));
      if (updated) {
        const snapshot = updated;
        runDb((u) => db.upsertVision(u, snapshot), 'vision item');
      }
    },
    [runDb]
  );

  const updateVisionItem = useCallback(
    (boardId: string, itemId: string, patch: Partial<VisionItem>) => {
      let updated: VisionBoard | null = null;
      setState((prev) => ({
        ...prev,
        visionBoards: prev.visionBoards.map((b) => {
          if (b.id !== boardId) return b;
          updated = { ...b, items: b.items.map((it) => (it.id === itemId ? { ...it, ...patch } : it)) };
          return updated;
        }),
      }));
      if (updated) {
        const snapshot = updated;
        runDb((u) => db.upsertVision(u, snapshot), 'vision board');
      }
    },
    [runDb]
  );

  const deleteVisionItem = useCallback(
    (boardId: string, itemId: string) => {
      let updated: VisionBoard | null = null;
      setState((prev) => ({
        ...prev,
        visionBoards: prev.visionBoards.map((b) => {
          if (b.id !== boardId) return b;
          updated = { ...b, items: b.items.filter((it) => it.id !== itemId) };
          return updated;
        }),
      }));
      if (updated) {
        const snapshot = updated;
        runDb((u) => db.upsertVision(u, snapshot), 'vision item');
      }
    },
    [runDb]
  );

  // --- Notes ---
  const addNote = useCallback(
    (note: Omit<Note, 'id' | 'createdAt' | 'updatedAt'>): Note => {
      const today = getTodayISO();
      const created: Note = { ...note, id: uid(), createdAt: today, updatedAt: today };
      setState((prev) => ({ ...prev, notes: [created, ...prev.notes] }));
      runDb(
        (u) => db.upsertNote(u, created),
        'note',
        () => notify('Note created', created.title)
      );
      return created;
    },
    [notify, runDb]
  );

  const updateNote = useCallback(
    (id: string, patch: Partial<Note>) => {
      let updated: Note | null = null;
      setState((prev) => ({
        ...prev,
        notes: prev.notes.map((n) => {
          if (n.id !== id) return n;
          updated = { ...n, ...patch, updatedAt: getTodayISO() };
          return updated;
        }),
      }));
      if (updated) {
        const snapshot = updated;
        runDb((u) => db.upsertNote(u, snapshot), 'note');
      }
    },
    [runDb]
  );

  const deleteNote = useCallback(
    (id: string) => {
      setState((prev) => ({ ...prev, notes: prev.notes.filter((n) => n.id !== id) }));
      runDb(
        (u) => db.deleteNote(u, id),
        'note',
        () => notify('Note deleted', undefined, 'info')
      );
    },
    [notify, runDb]
  );

  // --- Goals ---
  const addGoal = useCallback(
    (goal: Omit<Goal, 'id' | 'createdAt'>): Goal => {
      const created: Goal = { ...goal, id: uid(), createdAt: getTodayISO() };
      setState((prev) => ({ ...prev, goals: [created, ...prev.goals] }));
      runDb(
        (u) => db.upsertGoal(u, created),
        'goal',
        () => notify('Goal saved', created.title)
      );
      return created;
    },
    [notify, runDb]
  );

  const updateGoal = useCallback(
    (id: string, patch: Partial<Goal>) => {
      let updated: Goal | null = null;
      setState((prev) => ({
        ...prev,
        goals: prev.goals.map((g) => {
          if (g.id !== id) return g;
          updated = { ...g, ...patch };
          return updated;
        }),
      }));
      if (updated) {
        const snapshot = updated;
        runDb((u) => db.upsertGoal(u, snapshot), 'goal');
      }
    },
    [runDb]
  );

  const deleteGoal = useCallback(
    (id: string) => {
      setState((prev) => ({ ...prev, goals: prev.goals.filter((g) => g.id !== id) }));
      runDb(
        (u) => db.deleteGoal(u, id),
        'goal',
        () => notify('Goal deleted', undefined, 'info')
      );
    },
    [notify, runDb]
  );

  const toggleGoalMilestone = useCallback(
    (goalId: string, milestoneId: string) => {
      let updated: Goal | null = null;
      setState((prev) => ({
        ...prev,
        goals: prev.goals.map((g) => {
          if (g.id !== goalId) return g;
          const milestones = g.milestones.map((m) =>
            m.id === milestoneId ? { ...m, completed: !m.completed } : m
          );
          const allDone = milestones.length > 0 && milestones.every((m) => m.completed);
          updated = {
            ...g,
            milestones,
            completed: allDone ? true : g.completed,
            completedAt: allDone ? getTodayISO() : g.completedAt,
          };
          return updated;
        }),
      }));
      if (updated) {
        const snapshot = updated;
        runDb((u) => db.upsertGoal(u, snapshot), 'goal milestone');
      }
    },
    [runDb]
  );

  // --- Weekly Reviews ---
  const saveWeeklyReview = useCallback(
    (review: Omit<WeeklyReview, 'id' | 'savedAt'>) => {
      const saved: WeeklyReview = { ...review, id: uid(), savedAt: getTodayISO() };
      setState((prev) => {
        const exists = prev.weeklyReviews.find((r) => r.weekStart === review.weekStart);
        const nextReviews = exists
          ? prev.weeklyReviews.map((r) =>
              r.weekStart === review.weekStart ? { ...r, ...review, savedAt: getTodayISO() } : r
            )
          : [saved, ...prev.weeklyReviews];
        return { ...prev, weeklyReviews: nextReviews };
      });
      runDb(
        (u) => db.upsertWeeklyReview(u, saved),
        'weekly review',
        () => {
          const eventKey = `review:${review.weekStart}:${saved.savedAt}`;
          const ev: XpEvent = {
            id: uid(),
            eventKey,
            sourceType: 'review',
            sourceId: review.weekStart,
            xpAmount: XP_RULES.review,
            label: `Weekly review (${review.weekStart})`,
            occurredOn: saved.savedAt,
          };
          setState((prev) =>
            prev.xpEvents.some((x) => x.eventKey === eventKey)
              ? prev
              : { ...prev, xpEvents: [ev, ...prev.xpEvents] }
          );
          runDb((u) => db.insertXpEvent(u, ev), 'XP reward');
          notify('Weekly review saved', 'Well done taking time to reflect.');
        }
      );
    },
    [notify, runDb]
  );

  // --- Deduplicated XP Engine ---
  const awardXp = useCallback(
    (sourceType: XpEvent['sourceType'], sourceId: string, label: string, customAmount?: number) => {
      const today = getTodayISO();
      const eventKey = `${sourceType}:${sourceId}:${today}`;
      const xpAmount = customAmount ?? XP_RULES[sourceType];
      const ev: XpEvent = {
        id: uid(),
        eventKey,
        sourceType,
        sourceId,
        xpAmount,
        label,
        occurredOn: today,
      };
      setState((prev) => {
        if (prev.xpEvents.some((x) => x.eventKey === eventKey)) return prev;
        return { ...prev, xpEvents: [ev, ...prev.xpEvents] };
      });
      runDb((u) => db.insertXpEvent(u, ev), 'XP reward');
    },
    [runDb]
  );

  // --- Wellness (Water, Sleep, Meditation) ---
  const addWaterLog = useCallback(
    (amountMl: number) => {
      const created: WaterLog = {
        id: uid(),
        date: getTodayISO(),
        amountMl: Math.max(50, Math.round(amountMl)),
        createdAt: new Date().toISOString(),
      };
      setState((prev) => ({ ...prev, waterLogs: [created, ...prev.waterLogs] }));
      runDb(
        (u) => db.insertWaterLog(u, created),
        'water intake',
        () => notify('Hydration logged', `+${created.amountMl} ml added`)
      );
    },
    [notify, runDb]
  );

  const deleteWaterLog = useCallback(
    (id: string) => {
      setState((prev) => ({ ...prev, waterLogs: prev.waterLogs.filter((w) => w.id !== id) }));
      runDb((u) => db.deleteWaterLog(u, id), 'water log');
    },
    [runDb]
  );

  const saveSleepLog = useCallback(
    (bedTime: string, wakeTime: string, durationMinutes: number, quality: number, dateISO?: string) => {
      const date = dateISO || getTodayISO();
      const created: SleepLog = {
        id: uid(),
        date,
        bedTime,
        wakeTime,
        durationMinutes,
        quality,
      };
      setState((prev) => {
        const exists = prev.sleepLogs.find((s) => s.date === date);
        const next = exists
          ? prev.sleepLogs.map((s) => (s.date === date ? { ...created, id: s.id } : s))
          : [created, ...prev.sleepLogs];
        return { ...prev, sleepLogs: next };
      });
      runDb(
        (u) => db.upsertSleepLog(u, created),
        'sleep log',
        () => {
          awardXp('sleep', date, 'Logged sleep');
          notify('Sleep logged', `${(durationMinutes / 60).toFixed(1)}h rest recorded (+10 XP)`);
        }
      );
    },
    [awardXp, notify, runDb]
  );

  const addMeditationLog = useCallback(
    (durationMinutes: number, pattern: string, completedCycles: number) => {
      const created: MeditationLog = {
        id: uid(),
        date: getTodayISO(),
        durationMinutes: Math.max(1, Math.round(durationMinutes)),
        pattern,
        completedCycles,
        createdAt: new Date().toISOString(),
      };
      setState((prev) => ({ ...prev, meditationLogs: [created, ...prev.meditationLogs] }));
      runDb(
        (u) => db.insertMeditationLog(u, created),
        'breathing session',
        () => {
          awardXp('meditation', created.id, `Completed ${created.durationMinutes}m breathing`);
          notify('Session complete', `${created.durationMinutes} min calm breathing (+15 XP)`);
        }
      );
    },
    [awardXp, notify, runDb]
  );

  // --- Cycle Care (Optional & Private) ---
  const updateCycleSettings = useCallback(
    (patch: Partial<CycleSettings>) => {
      let nextSettings: CycleSettings | null = null;
      setState((prev) => {
        nextSettings = { ...prev.cycleSettings, ...patch };
        return { ...prev, cycleSettings: nextSettings };
      });
      if (nextSettings) {
        const snapshot = nextSettings;
        runDb((u) => db.upsertCycleSettings(u, snapshot), 'cycle settings');
      }
    },
    [runDb]
  );

  const addPeriodLog = useCallback(
    (log: Omit<PeriodLog, 'id' | 'createdAt' | 'updatedAt'>): PeriodLog => {
      const today = getTodayISO();
      const created: PeriodLog = {
        ...log,
        id: uid(),
        createdAt: today,
        updatedAt: today,
      };
      setState((prev) => ({
        ...prev,
        periodLogs: [created, ...prev.periodLogs].sort((a, b) => b.startDate.localeCompare(a.startDate)),
      }));
      runDb(
        (u) => db.insertPeriodLog(u, created),
        'period log',
        () => notify('Period entry saved', `Recorded starting ${created.startDate}`)
      );
      return created;
    },
    [notify, runDb]
  );

  const updatePeriodLog = useCallback(
    (id: string, patch: Partial<PeriodLog>) => {
      const today = getTodayISO();
      setState((prev) => ({
        ...prev,
        periodLogs: prev.periodLogs
          .map((p) => (p.id === id ? { ...p, ...patch, updatedAt: today } : p))
          .sort((a, b) => b.startDate.localeCompare(a.startDate)),
      }));
      runDb(
        (u) => db.updatePeriodLog(u, id, patch),
        'period log',
        () => notify('Period entry updated')
      );
    },
    [notify, runDb]
  );

  const deletePeriodLog = useCallback(
    (id: string) => {
      setState((prev) => ({
        ...prev,
        periodLogs: prev.periodLogs.filter((p) => p.id !== id),
      }));
      runDb(
        (u) => db.deletePeriodLog(u, id),
        'period log',
        () => notify('Period entry removed', undefined, 'info')
      );
    },
    [notify, runDb]
  );

  const deleteAllCycleData = useCallback(() => {
    setState((prev) => ({
      ...prev,
      cycleSettings: {
        enabled: false,
        averageCycleLength: 28,
        averagePeriodLength: 5,
        manualNextPeriodDate: null,
      },
      periodLogs: [],
    }));
    runDb(
      (u) => db.deleteAllCycleData(u),
      'cycle data',
      () => notify('Cycle data deleted', 'Cycle Care has been turned off and all entries removed.', 'info')
    );
  }, [notify, runDb]);

  const value: AppContextValue = {
    state,
    syncing,
    loadError,
    retryLoad,
    activeRoute,
    setActiveRoute,
    globalSearch,
    setGlobalSearch,
    selectedEventId,
    setSelectedEventId,
    stats,
    toasts,
    notify,
    dismissToast,
    updateProfile,
    markNotificationRead,
    markAllNotificationsRead,
    importData,
    addTask,
    updateTask,
    deleteTask,
    toggleTask,
    reorderFocusTasks,
    addEvent,
    updateEvent,
    deleteEvent,
    addHabit,
    updateHabit,
    deleteHabit,
    toggleHabitLog,
    addTransaction,
    updateTransaction,
    deleteTransaction,
    upsertBudget,
    addSavingsGoal,
    updateSavingsGoal,
    deleteSavingsGoal,
    addJournalEntry,
    updateJournalEntry,
    deleteJournalEntry,
    addBook,
    updateBook,
    deleteBook,
    logReadingSession,
    addBookHighlight,
    addVisionBoard,
    deleteVisionBoard,
    addVisionItem,
    updateVisionItem,
    deleteVisionItem,
    addNote,
    updateNote,
    deleteNote,
    addGoal,
    updateGoal,
    deleteGoal,
    toggleGoalMilestone,
    saveWeeklyReview,
    addWaterLog,
    deleteWaterLog,
    saveSleepLog,
    addMeditationLog,
    awardXp,
    updateCycleSettings,
    addPeriodLog,
    updatePeriodLog,
    deletePeriodLog,
    deleteAllCycleData,
  };

  return <AppContext.Provider value={value}>{children}</AppContext.Provider>;
};

export function useApp(): AppContextValue {
  const ctx = useContext(AppContext);
  if (!ctx) throw new Error('useApp must be used inside AppProvider');
  return ctx;
}
