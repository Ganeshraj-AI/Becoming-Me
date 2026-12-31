import { supabase } from './supabase';
import type {
  AppState,
  Book,
  Budget,
  CalendarEvent,
  CycleSettings,
  Habit,
  JournalEntry,
  MeditationLog,
  Note,
  PeriodLog,
  SavingsGoal,
  SleepLog,
  Subtask,
  Task,
  Transaction,
  UserProfile,
  VisionBoard,
  WaterLog,
  WeeklyReview,
  XpEvent,
} from '../types';
import { createEmptyState } from '../data/seed';

function requireClient() {
  if (!supabase) {
    throw new Error('Supabase client is not configured. Add VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY.');
  }
  return supabase;
}

export async function loadUserWorkspace(userId: string, email?: string): Promise<AppState> {
  const sb = requireClient();

  const [
    profileRes,
    tasksRes,
    subtasksRes,
    eventsRes,
    habitsRes,
    habitLogsRes,
    txRes,
    budgetsRes,
    savingsRes,
    journalRes,
    booksRes,
    readingLogsRes,
    notesRes,
    visionsRes,
    reviewsRes,
    waterRes,
    sleepRes,
    meditationRes,
    xpRes,
    cycleSettingsRes,
    periodLogsRes,
  ] = await Promise.all([
    sb.from('profiles').select('*').eq('id', userId).maybeSingle(),
    sb.from('tasks').select('*').eq('user_id', userId).order('created_at', { ascending: false }),
    sb.from('task_subtasks').select('*').eq('user_id', userId).order('sort_order', { ascending: true }),
    sb.from('calendar_events').select('*').eq('user_id', userId).order('event_date', { ascending: true }),
    sb.from('habits').select('*').eq('user_id', userId).order('created_at', { ascending: true }),
    sb.from('habit_logs').select('*').eq('user_id', userId),
    sb.from('transactions').select('*').eq('user_id', userId).order('tx_date', { ascending: false }),
    sb.from('budgets').select('*').eq('user_id', userId),
    sb.from('savings_goals').select('*').eq('user_id', userId).order('created_at', { ascending: true }),
    sb.from('journal_entries').select('*').eq('user_id', userId).order('entry_date', { ascending: false }),
    sb.from('books').select('*').eq('user_id', userId).order('created_at', { ascending: false }),
    sb.from('reading_logs').select('*').eq('user_id', userId).order('session_date', { ascending: false }),
    sb.from('notes').select('*').eq('user_id', userId).order('updated_at', { ascending: false }),
    sb.from('visions').select('*').eq('user_id', userId).order('created_at', { ascending: true }),
    sb.from('weekly_reviews').select('*').eq('user_id', userId).order('week_start', { ascending: false }),
    sb.from('water_logs').select('*').eq('user_id', userId).order('created_at', { ascending: false }),
    sb.from('sleep_logs').select('*').eq('user_id', userId).order('log_date', { ascending: false }),
    sb.from('meditation_logs').select('*').eq('user_id', userId).order('created_at', { ascending: false }),
    sb.from('xp_events').select('*').eq('user_id', userId).order('created_at', { ascending: false }),
    sb.from('cycle_settings').select('*').eq('user_id', userId).maybeSingle(),
    sb.from('period_logs').select('*').eq('user_id', userId).order('start_date', { ascending: false }),
  ]);

function isMissingTableError(err: { code?: string; message?: string } | null | undefined): boolean {
  if (!err) return false;
  return (
    err.code === '42P01' ||
    err.code === 'PGRST205' ||
    Boolean(err.message && /does not exist|could not find the table/i.test(err.message))
  );
}

  // Never swallow real errors from any table (allow missing-table only on newer optional modules)
  const optionalTables = [
    ['water_logs', waterRes.error],
    ['sleep_logs', sleepRes.error],
    ['meditation_logs', meditationRes.error],
    ['xp_events', xpRes.error],
    ['cycle_settings', cycleSettingsRes.error],
    ['period_logs', periodLogsRes.error],
  ].filter(([, err]) => Boolean(err) && !isMissingTableError(err as { code?: string; message?: string }));

  const errors = [
    ['profiles', profileRes.error],
    ['tasks', tasksRes.error],
    ['task_subtasks', subtasksRes.error],
    ['calendar_events', eventsRes.error],
    ['habits', habitsRes.error],
    ['habit_logs', habitLogsRes.error],
    ['transactions', txRes.error],
    ['budgets', budgetsRes.error],
    ['savings_goals', savingsRes.error],
    ['journal_entries', journalRes.error],
    ['books', booksRes.error],
    ['reading_logs', readingLogsRes.error],
    ['notes', notesRes.error],
    ['visions', visionsRes.error],
    ['weekly_reviews', reviewsRes.error],
    ...optionalTables,
  ].filter(([, err]) => Boolean(err));

  if (errors.length > 0) {
    const details = errors.map(([tbl, err]) => `${tbl}: ${(err as { message?: string }).message}`).join('; ');
    throw new Error(`Failed to load workspace data (${details})`);
  }

  const defaults = createEmptyState(email || '');
  const p = profileRes.data;

  // If profile row doesn't exist yet (e.g. account created before trigger), create it cleanly
  let profile: UserProfile = defaults.profile;
  if (p) {
    profile = {
      firstName: p.first_name || defaults.profile.firstName,
      lastName: p.last_name || '',
      initials: p.initials || (p.first_name?.[0] || 'B').toUpperCase(),
      email: p.email || email || '',
      avatarUrl: p.avatar_url || undefined,
      timezone: p.timezone || defaults.profile.timezone,
      weekStart: p.week_start === 'sunday' ? 'sunday' : 'monday',
      dateFormat: p.date_format || 'MMM d, yyyy',
      currency: p.currency || 'INR',
      theme: p.theme || 'cream',
      dailyReadingGoalPages: p.daily_reading_goal_pages ?? 25,
      notifications: p.notifications || defaults.profile.notifications,
      customReflections: Array.isArray(p.custom_reflections) ? p.custom_reflections : [],
      onboardingCompleted: Boolean(p.onboarding_completed),
      planName: p.plan_name || 'Becoming Me Free',
    };
  } else {
    const { error: upsertErr } = await sb.from('profiles').upsert({
      id: userId,
      email: email || null,
      first_name: defaults.profile.firstName,
      initials: defaults.profile.initials,
    });
    if (upsertErr) {
      throw new Error(`Could not initialize user profile: ${upsertErr.message}`);
    }
  }

  const subtasksByTask: Record<string, Subtask[]> = {};
  (subtasksRes.data || []).forEach((st) => {
    const arr = subtasksByTask[st.task_id] || [];
    arr.push({ id: st.id, title: st.title, completed: Boolean(st.completed) });
    subtasksByTask[st.task_id] = arr;
  });

  const tasks: Task[] = (tasksRes.data || []).map((t) => ({
    id: t.id,
    title: t.title,
    description: t.description || undefined,
    dueDate: t.due_date,
    priority: t.priority,
    category: t.category,
    tags: t.tags || [],
    listName: t.list_name,
    completed: Boolean(t.completed),
    completedAt: t.completed_at ? String(t.completed_at).slice(0, 10) : undefined,
    isFocusPriority: Boolean(t.is_focus_priority),
    focusOrder: t.focus_order ?? undefined,
    subtasks: subtasksByTask[t.id] || [],
    recurrence: t.recurrence || 'none',
    calendarEventId: t.calendar_event_id || undefined,
    createdAt: String(t.created_at).slice(0, 10),
  }));

  const events: CalendarEvent[] = (eventsRes.data || []).map((e) => ({
    id: e.id,
    title: e.title,
    description: e.description || undefined,
    date: e.event_date,
    startTime: e.start_time ? String(e.start_time).slice(0, 5) : '09:00',
    endTime: e.end_time ? String(e.end_time).slice(0, 5) : '10:00',
    allDay: Boolean(e.all_day),
    category: e.category,
    color: e.color || '#C94F32',
    recurrence: e.recurrence || 'none',
    reminderMinutes: e.reminder_minutes ?? undefined,
    completed: Boolean(e.completed),
    location: e.location || undefined,
  }));

  const logsByHabit: Record<string, Record<string, boolean>> = {};
  (habitLogsRes.data || []).forEach((l) => {
    if (!logsByHabit[l.habit_id]) logsByHabit[l.habit_id] = {};
    if (l.completed) logsByHabit[l.habit_id][l.log_date] = true;
  });

  const habits: Habit[] = (habitsRes.data || []).map((h) => ({
    id: h.id,
    title: h.title,
    description: h.description || undefined,
    category: h.category,
    color: h.color,
    scheduleType: h.schedule_type,
    targetDays: h.target_days || [0, 1, 2, 3, 4, 5, 6],
    archived: Boolean(h.archived),
    createdAt: String(h.created_at).slice(0, 10),
    logs: logsByHabit[h.id] || {},
  }));

  const transactions: Transaction[] = (txRes.data || []).map((t) => ({
    id: t.id,
    title: t.title,
    type: t.type,
    amount: Number(t.amount),
    category: t.category,
    date: t.tx_date,
    paymentMethod: t.payment_method,
    notes: t.notes || undefined,
    recurring: Boolean(t.recurring),
  }));

  const budgets: Budget[] = (budgetsRes.data || []).map((b) => ({
    id: b.id,
    category: b.category,
    limit: Number(b.monthly_limit),
  }));

  const savingsGoals: SavingsGoal[] = (savingsRes.data || []).map((s) => ({
    id: s.id,
    title: s.title,
    targetAmount: Number(s.target_amount),
    currentAmount: Number(s.current_amount),
    targetDate: s.target_date || '',
    color: s.color,
  }));

  const journalEntries: JournalEntry[] = (journalRes.data || []).map((j) => ({
    id: j.id,
    date: j.entry_date,
    title: j.title,
    mood: j.mood,
    gratitude: Array.isArray(j.gratitude) ? j.gratitude : [],
    prompt: j.prompt || '',
    content: j.content || '',
    tags: j.tags || [],
    createdAt: String(j.created_at).slice(0, 10),
    updatedAt: String(j.updated_at).slice(0, 10),
  }));

  const sessionsByBook: Record<string, Book['sessions']> = {};
  (readingLogsRes.data || []).forEach((r) => {
    const arr = sessionsByBook[r.book_id] || [];
    arr.push({
      id: r.id,
      date: r.session_date,
      pagesRead: r.pages_read,
      minutes: r.minutes ?? undefined,
    });
    sessionsByBook[r.book_id] = arr;
  });

  const books: Book[] = (booksRes.data || []).map((b) => ({
    id: b.id,
    title: b.title,
    author: b.author,
    status: b.status,
    totalPages: b.total_pages,
    currentPage: b.current_page,
    rating: b.rating ?? undefined,
    coverColor: b.cover_color,
    coverImage: b.cover_image || undefined,
    genre: b.genre,
    notes: b.notes || undefined,
    highlights: Array.isArray(b.highlights) ? b.highlights : [],
    sessions: sessionsByBook[b.id] || [],
    startedAt: b.started_at || undefined,
    completedAt: b.completed_at || undefined,
  }));

  const notes: Note[] = (notesRes.data || []).map((n) => ({
    id: n.id,
    title: n.title,
    description: n.description || undefined,
    content: n.content || '',
    category: n.category,
    tags: n.tags || [],
    pinned: Boolean(n.pinned),
    archived: Boolean(n.archived),
    color: n.color,
    createdAt: String(n.created_at).slice(0, 10),
    updatedAt: String(n.updated_at).slice(0, 10),
  }));

  const visionBoards: VisionBoard[] = (visionsRes.data || []).map((v) => ({
    id: v.id,
    title: v.title,
    category: v.category,
    description: v.description || undefined,
    items: Array.isArray(v.items) ? v.items : [],
    createdAt: String(v.created_at).slice(0, 10),
  }));

  const weeklyReviews: WeeklyReview[] = (reviewsRes.data || []).map((w) => ({
    id: w.id,
    weekStart: w.week_start,
    bestMoment: w.best_moment || '',
    whatWentWell: w.what_went_well || '',
    whatCouldImprove: w.what_could_improve || '',
    nextWeekFocus: w.next_week_focus || '',
    energyRating: w.energy_rating ?? 4,
    savedAt: String(w.saved_at).slice(0, 10),
  }));

  const waterLogs: WaterLog[] = (waterRes.error ? [] : waterRes.data || []).map((w) => ({
    id: w.id,
    date: w.log_date,
    amountMl: w.amount_ml,
    createdAt: w.created_at,
  }));

  const sleepLogs: SleepLog[] = (sleepRes.error ? [] : sleepRes.data || []).map((s) => ({
    id: s.id,
    date: s.log_date,
    bedTime: String(s.bed_time).slice(0, 5),
    wakeTime: String(s.wake_time).slice(0, 5),
    durationMinutes: s.duration_minutes,
    quality: s.quality,
  }));

  const meditationLogs: MeditationLog[] = (meditationRes.error ? [] : meditationRes.data || []).map((m) => ({
    id: m.id,
    date: m.log_date,
    durationMinutes: m.duration_minutes,
    pattern: m.pattern,
    completedCycles: m.completed_cycles,
    createdAt: m.created_at,
  }));

  const xpEvents: XpEvent[] = (xpRes.error ? [] : xpRes.data || []).map((x) => ({
    id: x.id,
    eventKey: x.event_key,
    sourceType: x.source_type,
    sourceId: x.source_id,
    xpAmount: x.xp_amount,
    label: x.label,
    occurredOn: x.occurred_on,
  }));

  const cs = cycleSettingsRes.error ? null : cycleSettingsRes.data;
  const cycleSettings: CycleSettings = cs
    ? {
        enabled: Boolean(cs.enabled),
        averageCycleLength: cs.average_cycle_length ?? 28,
        averagePeriodLength: cs.average_period_length ?? 5,
        manualNextPeriodDate: cs.manual_next_period_date ?? null,
      }
    : defaults.cycleSettings;

  const periodLogs: PeriodLog[] = (periodLogsRes.error ? [] : periodLogsRes.data || []).map((p) => ({
    id: p.id,
    startDate: p.start_date,
    endDate: p.end_date ?? null,
    flowIntensity: p.flow_intensity ?? null,
    symptoms: Array.isArray(p.symptoms) ? p.symptoms : [],
    notes: p.notes ?? undefined,
    createdAt: String(p.created_at).slice(0, 10),
    updatedAt: String(p.updated_at).slice(0, 10),
  }));

  return {
    profile,
    tasks,
    events,
    habits,
    transactions,
    budgets,
    savingsGoals,
    journalEntries,
    books,
    visionBoards,
    notes,
    weeklyReviews,
    waterLogs,
    sleepLogs,
    meditationLogs,
    xpEvents,
    cycleSettings,
    periodLogs,
    notifications: [],
  };
}

// -----------------------------------------------------------------------------
// Complete CRUD Mutations (Always scoped by authenticated user_id + RLS)
// -----------------------------------------------------------------------------
export const db = {
  async saveProfile(userId: string, patch: Partial<UserProfile>) {
    const sb = requireClient();
    const mapped: Record<string, unknown> = {};
    if (patch.firstName !== undefined) mapped.first_name = patch.firstName;
    if (patch.lastName !== undefined) mapped.last_name = patch.lastName;
    if (patch.initials !== undefined) mapped.initials = patch.initials;
    if (patch.email !== undefined) mapped.email = patch.email;
    if (patch.avatarUrl !== undefined) mapped.avatar_url = patch.avatarUrl;
    if (patch.timezone !== undefined) mapped.timezone = patch.timezone;
    if (patch.weekStart !== undefined) mapped.week_start = patch.weekStart;
    if (patch.dateFormat !== undefined) mapped.date_format = patch.dateFormat;
    if (patch.currency !== undefined) mapped.currency = patch.currency;
    if (patch.theme !== undefined) mapped.theme = patch.theme;
    if (patch.dailyReadingGoalPages !== undefined) mapped.daily_reading_goal_pages = patch.dailyReadingGoalPages;
    if (patch.notifications !== undefined) mapped.notifications = patch.notifications;
    if (patch.customReflections !== undefined) mapped.custom_reflections = patch.customReflections;
    if (patch.onboardingCompleted !== undefined) mapped.onboarding_completed = patch.onboardingCompleted;
    const { error } = await sb.from('profiles').update(mapped).eq('id', userId);
    if (error) throw error;
  },

  async insertTask(userId: string, task: Task) {
    const sb = requireClient();
    const { error } = await sb.from('tasks').insert({
      id: task.id,
      user_id: userId,
      title: task.title,
      description: task.description ?? null,
      due_date: task.dueDate,
      priority: task.priority,
      category: task.category,
      tags: task.tags,
      list_name: task.listName,
      completed: task.completed,
      completed_at: task.completedAt ?? null,
      is_focus_priority: Boolean(task.isFocusPriority),
      focus_order: task.focusOrder ?? null,
      recurrence: task.recurrence,
      calendar_event_id: task.calendarEventId ?? null,
    });
    if (error) throw error;
    if (task.subtasks.length > 0) {
      const { error: stErr } = await sb.from('task_subtasks').insert(
        task.subtasks.map((s, idx) => ({
          id: s.id,
          user_id: userId,
          task_id: task.id,
          title: s.title,
          completed: s.completed,
          sort_order: idx,
        }))
      );
      if (stErr) throw stErr;
    }
  },

  async updateTask(userId: string, taskId: string, patch: Partial<Task>) {
    const sb = requireClient();
    const mapped: Record<string, unknown> = {};
    if (patch.title !== undefined) mapped.title = patch.title;
    if (patch.description !== undefined) mapped.description = patch.description;
    if (patch.dueDate !== undefined) mapped.due_date = patch.dueDate;
    if (patch.priority !== undefined) mapped.priority = patch.priority;
    if (patch.category !== undefined) mapped.category = patch.category;
    if (patch.tags !== undefined) mapped.tags = patch.tags;
    if (patch.listName !== undefined) mapped.list_name = patch.listName;
    if (patch.completed !== undefined) mapped.completed = patch.completed;
    if (patch.completedAt !== undefined) mapped.completed_at = patch.completedAt ?? null;
    if (patch.isFocusPriority !== undefined) mapped.is_focus_priority = patch.isFocusPriority;
    if (patch.focusOrder !== undefined) mapped.focus_order = patch.focusOrder;
    if (patch.recurrence !== undefined) mapped.recurrence = patch.recurrence;
    if (patch.calendarEventId !== undefined) mapped.calendar_event_id = patch.calendarEventId ?? null;
    if (Object.keys(mapped).length > 0) {
      const { error } = await sb.from('tasks').update(mapped).eq('id', taskId).eq('user_id', userId);
      if (error) throw error;
    }
    if (patch.subtasks) {
      const { error: delErr } = await sb.from('task_subtasks').delete().eq('task_id', taskId).eq('user_id', userId);
      if (delErr) throw delErr;
      if (patch.subtasks.length > 0) {
        const { error: insErr } = await sb.from('task_subtasks').insert(
          patch.subtasks.map((s, idx) => ({
            id: s.id,
            user_id: userId,
            task_id: taskId,
            title: s.title,
            completed: s.completed,
            sort_order: idx,
          }))
        );
        if (insErr) throw insErr;
      }
    }
  },

  async deleteTask(userId: string, taskId: string) {
    const sb = requireClient();
    const { error } = await sb.from('tasks').delete().eq('id', taskId).eq('user_id', userId);
    if (error) throw error;
  },

  async insertEvent(userId: string, ev: CalendarEvent) {
    const sb = requireClient();
    const { error } = await sb.from('calendar_events').insert({
      id: ev.id,
      user_id: userId,
      title: ev.title,
      description: ev.description ?? null,
      event_date: ev.date,
      start_time: ev.startTime,
      end_time: ev.endTime,
      all_day: Boolean(ev.allDay),
      category: ev.category,
      color: ev.color,
      recurrence: ev.recurrence,
      reminder_minutes: ev.reminderMinutes ?? null,
      completed: Boolean(ev.completed),
      location: ev.location ?? null,
    });
    if (error) throw error;
  },

  async updateEvent(userId: string, eventId: string, patch: Partial<CalendarEvent>) {
    const sb = requireClient();
    const mapped: Record<string, unknown> = {};
    if (patch.title !== undefined) mapped.title = patch.title;
    if (patch.description !== undefined) mapped.description = patch.description;
    if (patch.date !== undefined) mapped.event_date = patch.date;
    if (patch.startTime !== undefined) mapped.start_time = patch.startTime;
    if (patch.endTime !== undefined) mapped.end_time = patch.endTime;
    if (patch.allDay !== undefined) mapped.all_day = patch.allDay;
    if (patch.category !== undefined) mapped.category = patch.category;
    if (patch.color !== undefined) mapped.color = patch.color;
    if (patch.recurrence !== undefined) mapped.recurrence = patch.recurrence;
    if (patch.reminderMinutes !== undefined) mapped.reminder_minutes = patch.reminderMinutes;
    if (patch.completed !== undefined) mapped.completed = patch.completed;
    if (patch.location !== undefined) mapped.location = patch.location;
    const { error } = await sb.from('calendar_events').update(mapped).eq('id', eventId).eq('user_id', userId);
    if (error) throw error;
  },

  async deleteEvent(userId: string, eventId: string) {
    const sb = requireClient();
    const { error } = await sb.from('calendar_events').delete().eq('id', eventId).eq('user_id', userId);
    if (error) throw error;
  },

  async insertHabit(userId: string, habit: Habit) {
    const sb = requireClient();
    const { error } = await sb.from('habits').insert({
      id: habit.id,
      user_id: userId,
      title: habit.title,
      description: habit.description ?? null,
      category: habit.category,
      color: habit.color,
      schedule_type: habit.scheduleType,
      target_days: habit.targetDays,
      archived: Boolean(habit.archived),
    });
    if (error) throw error;
  },

  async updateHabit(userId: string, habitId: string, patch: Partial<Habit>) {
    const sb = requireClient();
    const mapped: Record<string, unknown> = {};
    if (patch.title !== undefined) mapped.title = patch.title;
    if (patch.description !== undefined) mapped.description = patch.description;
    if (patch.category !== undefined) mapped.category = patch.category;
    if (patch.color !== undefined) mapped.color = patch.color;
    if (patch.scheduleType !== undefined) mapped.schedule_type = patch.scheduleType;
    if (patch.targetDays !== undefined) mapped.target_days = patch.targetDays;
    if (patch.archived !== undefined) mapped.archived = patch.archived;
    const { error } = await sb.from('habits').update(mapped).eq('id', habitId).eq('user_id', userId);
    if (error) throw error;
  },

  async deleteHabit(userId: string, habitId: string) {
    const sb = requireClient();
    const { error } = await sb.from('habits').delete().eq('id', habitId).eq('user_id', userId);
    if (error) throw error;
  },

  async setHabitLog(userId: string, habitId: string, logDate: string, completed: boolean) {
    const sb = requireClient();
    if (completed) {
      const { error } = await sb
        .from('habit_logs')
        .upsert(
          { user_id: userId, habit_id: habitId, log_date: logDate, completed: true },
          { onConflict: 'habit_id,log_date' }
        );
      if (error) throw error;
    } else {
      const { error } = await sb
        .from('habit_logs')
        .delete()
        .eq('user_id', userId)
        .eq('habit_id', habitId)
        .eq('log_date', logDate);
      if (error) throw error;
    }
  },

  async insertTransaction(userId: string, tx: Transaction) {
    const sb = requireClient();
    const { error } = await sb.from('transactions').insert({
      id: tx.id,
      user_id: userId,
      title: tx.title,
      type: tx.type,
      amount: tx.amount,
      category: tx.category,
      tx_date: tx.date,
      payment_method: tx.paymentMethod,
      notes: tx.notes ?? null,
      recurring: Boolean(tx.recurring),
    });
    if (error) throw error;
  },

  async updateTransaction(userId: string, txId: string, patch: Partial<Transaction>) {
    const sb = requireClient();
    const mapped: Record<string, unknown> = {};
    if (patch.title !== undefined) mapped.title = patch.title;
    if (patch.type !== undefined) mapped.type = patch.type;
    if (patch.amount !== undefined) mapped.amount = patch.amount;
    if (patch.category !== undefined) mapped.category = patch.category;
    if (patch.date !== undefined) mapped.tx_date = patch.date;
    if (patch.paymentMethod !== undefined) mapped.payment_method = patch.paymentMethod;
    if (patch.notes !== undefined) mapped.notes = patch.notes;
    if (patch.recurring !== undefined) mapped.recurring = patch.recurring;
    const { error } = await sb.from('transactions').update(mapped).eq('id', txId).eq('user_id', userId);
    if (error) throw error;
  },

  async deleteTransaction(userId: string, txId: string) {
    const sb = requireClient();
    const { error } = await sb.from('transactions').delete().eq('id', txId).eq('user_id', userId);
    if (error) throw error;
  },

  async upsertBudget(userId: string, category: string, limit: number) {
    const sb = requireClient();
    const { error } = await sb
      .from('budgets')
      .upsert({ user_id: userId, category, monthly_limit: limit }, { onConflict: 'user_id,category' });
    if (error) throw error;
  },

  async deleteBudget(userId: string, budgetId: string) {
    const sb = requireClient();
    const { error } = await sb.from('budgets').delete().eq('id', budgetId).eq('user_id', userId);
    if (error) throw error;
  },

  async insertSavingsGoal(userId: string, sg: SavingsGoal) {
    const sb = requireClient();
    const { error } = await sb.from('savings_goals').insert({
      id: sg.id,
      user_id: userId,
      title: sg.title,
      target_amount: sg.targetAmount,
      current_amount: sg.currentAmount,
      target_date: sg.targetDate || null,
      color: sg.color,
    });
    if (error) throw error;
  },

  async updateSavingsGoal(userId: string, sgId: string, patch: Partial<SavingsGoal>) {
    const sb = requireClient();
    const mapped: Record<string, unknown> = {};
    if (patch.title !== undefined) mapped.title = patch.title;
    if (patch.targetAmount !== undefined) mapped.target_amount = patch.targetAmount;
    if (patch.currentAmount !== undefined) mapped.current_amount = patch.currentAmount;
    if (patch.targetDate !== undefined) mapped.target_date = patch.targetDate || null;
    if (patch.color !== undefined) mapped.color = patch.color;
    const { error } = await sb.from('savings_goals').update(mapped).eq('id', sgId).eq('user_id', userId);
    if (error) throw error;
  },

  async deleteSavingsGoal(userId: string, sgId: string) {
    const sb = requireClient();
    const { error } = await sb.from('savings_goals').delete().eq('id', sgId).eq('user_id', userId);
    if (error) throw error;
  },

  async upsertJournalEntry(userId: string, entry: JournalEntry) {
    const sb = requireClient();
    const { error } = await sb.from('journal_entries').upsert({
      id: entry.id,
      user_id: userId,
      entry_date: entry.date,
      title: entry.title,
      mood: entry.mood,
      gratitude: entry.gratitude,
      prompt: entry.prompt,
      content: entry.content,
      tags: entry.tags,
    });
    if (error) throw error;
  },

  async deleteJournalEntry(userId: string, id: string) {
    const sb = requireClient();
    const { error } = await sb.from('journal_entries').delete().eq('id', id).eq('user_id', userId);
    if (error) throw error;
  },

  async insertBook(userId: string, book: Book) {
    const sb = requireClient();
    const { error } = await sb.from('books').insert({
      id: book.id,
      user_id: userId,
      title: book.title,
      author: book.author,
      status: book.status,
      total_pages: book.totalPages,
      current_page: book.currentPage,
      rating: book.rating ?? null,
      cover_color: book.coverColor,
      cover_image: book.coverImage ?? null,
      genre: book.genre,
      notes: book.notes ?? null,
      highlights: book.highlights,
    });
    if (error) throw error;
  },

  async updateBook(userId: string, bookId: string, patch: Partial<Book>) {
    const sb = requireClient();
    const mapped: Record<string, unknown> = {};
    if (patch.title !== undefined) mapped.title = patch.title;
    if (patch.author !== undefined) mapped.author = patch.author;
    if (patch.status !== undefined) mapped.status = patch.status;
    if (patch.totalPages !== undefined) mapped.total_pages = patch.totalPages;
    if (patch.currentPage !== undefined) mapped.current_page = patch.currentPage;
    if (patch.rating !== undefined) mapped.rating = patch.rating;
    if (patch.coverColor !== undefined) mapped.cover_color = patch.coverColor;
    if (patch.coverImage !== undefined) mapped.cover_image = patch.coverImage ?? null;
    if (patch.genre !== undefined) mapped.genre = patch.genre;
    if (patch.startedAt !== undefined) mapped.started_at = patch.startedAt ?? null;
    if (patch.notes !== undefined) mapped.notes = patch.notes;
    if (patch.highlights !== undefined) mapped.highlights = patch.highlights;
    if (patch.completedAt !== undefined) mapped.completed_at = patch.completedAt;
    const { error } = await sb.from('books').update(mapped).eq('id', bookId).eq('user_id', userId);
    if (error) throw error;
  },

  async insertReadingLog(userId: string, bookId: string, sessionDate: string, pagesRead: number, minutes?: number) {
    const sb = requireClient();
    const { error } = await sb.from('reading_logs').insert({
      user_id: userId,
      book_id: bookId,
      session_date: sessionDate,
      pages_read: pagesRead,
      minutes: minutes ?? null,
    });
    if (error) throw error;
  },

  async deleteBook(userId: string, bookId: string) {
    const sb = requireClient();
    const { error } = await sb.from('books').delete().eq('id', bookId).eq('user_id', userId);
    if (error) throw error;
  },

  async upsertNote(userId: string, note: Note) {
    const sb = requireClient();
    const { error } = await sb.from('notes').upsert({
      id: note.id,
      user_id: userId,
      title: note.title,
      description: note.description ?? null,
      content: note.content,
      category: note.category,
      tags: note.tags,
      pinned: note.pinned,
      archived: note.archived,
      color: note.color || '#FBF5EA',
    });
    if (error) throw error;
  },

  async deleteNote(userId: string, id: string) {
    const sb = requireClient();
    const { error } = await sb.from('notes').delete().eq('id', id).eq('user_id', userId);
    if (error) throw error;
  },

  async upsertVision(userId: string, board: VisionBoard) {
    const sb = requireClient();
    const { error } = await sb.from('visions').upsert({
      id: board.id,
      user_id: userId,
      title: board.title,
      category: board.category,
      description: board.description ?? null,
      items: board.items,
    });
    if (error) throw error;
  },

  async deleteVision(userId: string, id: string) {
    const sb = requireClient();
    const { error } = await sb.from('visions').delete().eq('id', id).eq('user_id', userId);
    if (error) throw error;
  },

  async upsertWeeklyReview(userId: string, review: WeeklyReview) {
    const sb = requireClient();
    const { error } = await sb.from('weekly_reviews').upsert(
      {
        user_id: userId,
        week_start: review.weekStart,
        best_moment: review.bestMoment,
        what_went_well: review.whatWentWell,
        what_could_improve: review.whatCouldImprove,
        next_week_focus: review.nextWeekFocus,
        energy_rating: review.energyRating,
        saved_at: new Date().toISOString(),
      },
      { onConflict: 'user_id,week_start' }
    );
    if (error) throw error;
  },

  async insertWaterLog(userId: string, log: WaterLog) {
    const sb = requireClient();
    const { error } = await sb.from('water_logs').insert({
      id: log.id,
      user_id: userId,
      log_date: log.date,
      amount_ml: log.amountMl,
    });
    if (error) throw error;
  },

  async deleteWaterLog(userId: string, id: string) {
    const sb = requireClient();
    const { error } = await sb.from('water_logs').delete().eq('id', id).eq('user_id', userId);
    if (error) throw error;
  },

  async upsertSleepLog(userId: string, log: SleepLog) {
    const sb = requireClient();
    const { error } = await sb.from('sleep_logs').upsert(
      {
        id: log.id,
        user_id: userId,
        log_date: log.date,
        bed_time: log.bedTime,
        wake_time: log.wakeTime,
        duration_minutes: log.durationMinutes,
        quality: log.quality,
      },
      { onConflict: 'user_id,log_date' }
    );
    if (error) throw error;
  },

  async insertMeditationLog(userId: string, log: MeditationLog) {
    const sb = requireClient();
    const { error } = await sb.from('meditation_logs').insert({
      id: log.id,
      user_id: userId,
      log_date: log.date,
      duration_minutes: log.durationMinutes,
      pattern: log.pattern,
      completed_cycles: log.completedCycles,
    });
    if (error) throw error;
  },

  async insertXpEvent(userId: string, ev: XpEvent) {
    const sb = requireClient();
    // unique(user_id, event_key) prevents duplicate XP awards across refreshes/devices
    const { error } = await sb.from('xp_events').upsert(
      {
        id: ev.id,
        user_id: userId,
        event_key: ev.eventKey,
        source_type: ev.sourceType,
        source_id: ev.sourceId,
        xp_amount: ev.xpAmount,
        label: ev.label,
        occurred_on: ev.occurredOn,
      },
      { onConflict: 'user_id,event_key', ignoreDuplicates: true }
    );
    if (error) throw error;
  },

  async upsertCycleSettings(userId: string, settings: CycleSettings) {
    const sb = requireClient();
    const { error } = await sb.from('cycle_settings').upsert(
      {
        user_id: userId,
        enabled: settings.enabled,
        average_cycle_length: settings.averageCycleLength,
        average_period_length: settings.averagePeriodLength,
        manual_next_period_date: settings.manualNextPeriodDate || null,
        updated_at: new Date().toISOString(),
      },
      { onConflict: 'user_id' }
    );
    if (error) throw error;
  },

  async insertPeriodLog(userId: string, log: PeriodLog) {
    const sb = requireClient();
    const { error } = await sb.from('period_logs').insert({
      id: log.id,
      user_id: userId,
      start_date: log.startDate,
      end_date: log.endDate || null,
      flow_intensity: log.flowIntensity || null,
      symptoms: log.symptoms,
      notes: log.notes ?? null,
    });
    if (error) throw error;
  },

  async updatePeriodLog(userId: string, id: string, patch: Partial<PeriodLog>) {
    const sb = requireClient();
    const mapped: Record<string, unknown> = { updated_at: new Date().toISOString() };
    if (patch.startDate !== undefined) mapped.start_date = patch.startDate;
    if (patch.endDate !== undefined) mapped.end_date = patch.endDate || null;
    if (patch.flowIntensity !== undefined) mapped.flow_intensity = patch.flowIntensity || null;
    if (patch.symptoms !== undefined) mapped.symptoms = patch.symptoms;
    if (patch.notes !== undefined) mapped.notes = patch.notes ?? null;
    const { error } = await sb.from('period_logs').update(mapped).eq('id', id).eq('user_id', userId);
    if (error) throw error;
  },

  async deletePeriodLog(userId: string, id: string) {
    const sb = requireClient();
    const { error } = await sb.from('period_logs').delete().eq('id', id).eq('user_id', userId);
    if (error) throw error;
  },

  async deleteAllCycleData(userId: string) {
    const sb = requireClient();
    const { error: logsErr } = await sb.from('period_logs').delete().eq('user_id', userId);
    if (logsErr) throw logsErr;
    const { error: settingsErr } = await sb
      .from('cycle_settings')
      .upsert(
        {
          user_id: userId,
          enabled: false,
          average_cycle_length: 28,
          average_period_length: 5,
          manual_next_period_date: null,
          updated_at: new Date().toISOString(),
        },
        { onConflict: 'user_id' }
      );
    if (settingsErr) throw settingsErr;
  },

  async importWorkspace(userId: string, backup: AppState) {
    const sb = requireClient();

    if (backup.profile) {
      await db.saveProfile(userId, backup.profile);
    }

    if (backup.tasks?.length) {
      const { error } = await sb.from('tasks').upsert(
        backup.tasks.map((t) => ({
          id: t.id,
          user_id: userId,
          title: t.title,
          description: t.description ?? null,
          due_date: t.dueDate,
          priority: t.priority,
          category: t.category,
          tags: t.tags || [],
          list_name: t.listName,
          completed: Boolean(t.completed),
          completed_at: t.completedAt ?? null,
          is_focus_priority: Boolean(t.isFocusPriority),
          focus_order: t.focusOrder ?? null,
          recurrence: t.recurrence || 'none',
          calendar_event_id: t.calendarEventId ?? null,
        })),
        { onConflict: 'id' }
      );
      if (error) throw error;

      const allSubtasks = backup.tasks.flatMap((t) =>
        (t.subtasks || []).map((s, idx) => ({
          id: s.id,
          user_id: userId,
          task_id: t.id,
          title: s.title,
          completed: Boolean(s.completed),
          sort_order: idx,
        }))
      );
      if (allSubtasks.length) {
        const { error: stErr } = await sb.from('task_subtasks').upsert(allSubtasks, { onConflict: 'id' });
        if (stErr) throw stErr;
      }
    }

    if (backup.events?.length) {
      const { error } = await sb.from('calendar_events').upsert(
        backup.events.map((ev) => ({
          id: ev.id,
          user_id: userId,
          title: ev.title,
          description: ev.description ?? null,
          event_date: ev.date,
          start_time: ev.startTime,
          end_time: ev.endTime,
          all_day: Boolean(ev.allDay),
          category: ev.category,
          color: ev.color,
          recurrence: ev.recurrence || 'none',
          reminder_minutes: ev.reminderMinutes ?? null,
          completed: Boolean(ev.completed),
          location: ev.location ?? null,
        })),
        { onConflict: 'id' }
      );
      if (error) throw error;
    }

    if (backup.habits?.length) {
      const { error } = await sb.from('habits').upsert(
        backup.habits.map((h) => ({
          id: h.id,
          user_id: userId,
          title: h.title,
          description: h.description ?? null,
          category: h.category,
          color: h.color,
          schedule_type: h.scheduleType,
          target_days: h.targetDays || [0, 1, 2, 3, 4, 5, 6],
          archived: Boolean(h.archived),
        })),
        { onConflict: 'id' }
      );
      if (error) throw error;

      const allLogs = backup.habits.flatMap((h) =>
        Object.entries(h.logs || {})
          .filter(([, done]) => Boolean(done))
          .map(([logDate]) => ({
            user_id: userId,
            habit_id: h.id,
            log_date: logDate,
            completed: true,
          }))
      );
      if (allLogs.length) {
        const { error: logErr } = await sb
          .from('habit_logs')
          .upsert(allLogs, { onConflict: 'habit_id,log_date' });
        if (logErr) throw logErr;
      }
    }

    if (backup.transactions?.length) {
      const { error } = await sb.from('transactions').upsert(
        backup.transactions.map((tx) => ({
          id: tx.id,
          user_id: userId,
          title: tx.title,
          type: tx.type,
          amount: tx.amount,
          category: tx.category,
          tx_date: tx.date,
          payment_method: tx.paymentMethod,
          notes: tx.notes ?? null,
          recurring: Boolean(tx.recurring),
        })),
        { onConflict: 'id' }
      );
      if (error) throw error;
    }

    if (backup.budgets?.length) {
      const { error } = await sb.from('budgets').upsert(
        backup.budgets.map((b) => ({
          user_id: userId,
          category: b.category,
          monthly_limit: b.limit,
        })),
        { onConflict: 'user_id,category' }
      );
      if (error) throw error;
    }

    if (backup.savingsGoals?.length) {
      const { error } = await sb.from('savings_goals').upsert(
        backup.savingsGoals.map((sg) => ({
          id: sg.id,
          user_id: userId,
          title: sg.title,
          target_amount: sg.targetAmount,
          current_amount: sg.currentAmount,
          target_date: sg.targetDate || null,
          color: sg.color,
        })),
        { onConflict: 'id' }
      );
      if (error) throw error;
    }

    if (backup.journalEntries?.length) {
      const { error } = await sb.from('journal_entries').upsert(
        backup.journalEntries.map((j) => ({
          id: j.id,
          user_id: userId,
          entry_date: j.date,
          title: j.title,
          mood: j.mood,
          gratitude: j.gratitude || [],
          prompt: j.prompt || '',
          content: j.content || '',
          tags: j.tags || [],
        })),
        { onConflict: 'id' }
      );
      if (error) throw error;
    }

    if (backup.books?.length) {
      const { error } = await sb.from('books').upsert(
        backup.books.map((b) => ({
          id: b.id,
          user_id: userId,
          title: b.title,
          author: b.author,
          status: b.status,
          total_pages: b.totalPages,
          current_page: b.currentPage,
          rating: b.rating ?? null,
          cover_color: b.coverColor,
          cover_image: b.coverImage ?? null,
          genre: b.genre,
          notes: b.notes ?? null,
          highlights: b.highlights || [],
          started_at: b.startedAt ?? null,
          completed_at: b.completedAt ?? null,
        })),
        { onConflict: 'id' }
      );
      if (error) throw error;
    }

    if (backup.notes?.length) {
      const { error } = await sb.from('notes').upsert(
        backup.notes.map((n) => ({
          id: n.id,
          user_id: userId,
          title: n.title,
          description: n.description ?? null,
          content: n.content || '',
          category: n.category,
          tags: n.tags || [],
          pinned: Boolean(n.pinned),
          archived: Boolean(n.archived),
          color: n.color || '#FBF5EA',
        })),
        { onConflict: 'id' }
      );
      if (error) throw error;
    }

    if (backup.visionBoards?.length) {
      const { error } = await sb.from('visions').upsert(
        backup.visionBoards.map((v) => ({
          id: v.id,
          user_id: userId,
          title: v.title,
          category: v.category,
          description: v.description ?? null,
          items: v.items || [],
        })),
        { onConflict: 'id' }
      );
      if (error) throw error;
    }

    if (backup.weeklyReviews?.length) {
      const { error } = await sb.from('weekly_reviews').upsert(
        backup.weeklyReviews.map((w) => ({
          user_id: userId,
          week_start: w.weekStart,
          best_moment: w.bestMoment || '',
          what_went_well: w.whatWentWell || '',
          what_could_improve: w.whatCouldImprove || '',
          next_week_focus: w.nextWeekFocus || '',
          energy_rating: w.energyRating ?? 4,
          saved_at: w.savedAt || new Date().toISOString(),
        })),
        { onConflict: 'user_id,week_start' }
      );
      if (error) throw error;
    }

    if (backup.waterLogs?.length) {
      const { error } = await sb.from('water_logs').upsert(
        backup.waterLogs.map((w) => ({
          id: w.id,
          user_id: userId,
          log_date: w.date,
          amount_ml: w.amountMl,
        })),
        { onConflict: 'id' }
      );
      if (error && !isMissingTableError(error)) throw error;
    }

    if (backup.sleepLogs?.length) {
      const { error } = await sb.from('sleep_logs').upsert(
        backup.sleepLogs.map((s) => ({
          id: s.id,
          user_id: userId,
          log_date: s.date,
          bed_time: s.bedTime,
          wake_time: s.wakeTime,
          duration_minutes: s.durationMinutes,
          quality: s.quality,
        })),
        { onConflict: 'user_id,log_date' }
      );
      if (error && !isMissingTableError(error)) throw error;
    }

    if (backup.meditationLogs?.length) {
      const { error } = await sb.from('meditation_logs').upsert(
        backup.meditationLogs.map((m) => ({
          id: m.id,
          user_id: userId,
          log_date: m.date,
          duration_minutes: m.durationMinutes,
          pattern: m.pattern,
          completed_cycles: m.completedCycles,
        })),
        { onConflict: 'id' }
      );
      if (error && !isMissingTableError(error)) throw error;
    }

    if (backup.xpEvents?.length) {
      const { error } = await sb.from('xp_events').upsert(
        backup.xpEvents.map((x) => ({
          id: x.id,
          user_id: userId,
          event_key: x.eventKey,
          source_type: x.sourceType,
          source_id: x.sourceId,
          xp_amount: x.xpAmount,
          label: x.label,
          occurred_on: x.occurredOn,
        })),
        { onConflict: 'user_id,event_key', ignoreDuplicates: true }
      );
      if (error && !isMissingTableError(error)) throw error;
    }

    if (backup.cycleSettings) {
      await db.upsertCycleSettings(userId, backup.cycleSettings).catch((err) => {
        if (!isMissingTableError(err as { code?: string; message?: string })) throw err;
      });
    }

    if (backup.periodLogs?.length) {
      const { error } = await sb.from('period_logs').upsert(
        backup.periodLogs.map((p) => ({
          id: p.id,
          user_id: userId,
          start_date: p.startDate,
          end_date: p.endDate || null,
          flow_intensity: p.flowIntensity || null,
          symptoms: p.symptoms || [],
          notes: p.notes ?? null,
        })),
        { onConflict: 'id' }
      );
      if (error && !isMissingTableError(error)) throw error;
    }
  },

  /**
   * Deletes all user-owned planner records while preserving account profile,
   * auth session, and billing/purchase tables (orders, payments, entitlements).
   */
  async resetAllUserData(userId: string) {
    const sb = requireClient();

    // Delete child tables before parent tables to respect FK constraints
    const coreTables = [
      'task_subtasks',
      'tasks',
      'calendar_events',
      'habit_logs',
      'habits',
      'transactions',
      'budgets',
      'savings_goals',
      'journal_entries',
      'reading_logs',
      'books',
      'notes',
      'visions',
      'weekly_reviews',
    ];

    for (const tbl of coreTables) {
      const { error } = await sb.from(tbl).delete().eq('user_id', userId);
      if (error) {
        throw new Error(`Could not clear ${tbl}: ${error.message}`);
      }
    }

    const optionalTables = [
      'water_logs',
      'sleep_logs',
      'meditation_logs',
      'xp_events',
      'period_logs',
      'cycle_settings',
    ];

    for (const tbl of optionalTables) {
      const { error } = await sb.from(tbl).delete().eq('user_id', userId);
      if (error && !isMissingTableError(error)) {
        throw new Error(`Could not clear ${tbl}: ${error.message}`);
      }
    }
  },
};

function isMissingTableError(err: { code?: string; message?: string } | null | undefined): boolean {
  if (!err) return false;
  return (
    err.code === '42P01' ||
    err.code === 'PGRST205' ||
    Boolean(err.message && /does not exist|could not find the table/i.test(err.message))
  );
}
