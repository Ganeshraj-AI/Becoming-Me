-- =============================================================================
-- becoming me. — CONSOLIDATED UPGRADE SCRIPT (Existing Installations Only)
-- Single idempotent script that upgrades ANY older Becoming Me / Soleil
-- database to the exact same final structure as supabase/schema.sql.
--
-- SAFETY GUARANTEES:
--   • Never drops tables, truncates data, or deletes user records.
--   • Safe to re-run multiple times (IF NOT EXISTS / DROP ... IF EXISTS / OR REPLACE).
--   • Creates all missing tables, columns, indexes, constraints, functions,
--     triggers, RLS policies, grants/revokes, and storage policies.
--   • Backfills safe default preference rows for existing users without
--     overwriting any existing user data.
--
-- Fresh project? Run supabase/schema.sql instead.
-- After either script, run supabase/rls_test.sql to verify.
-- =============================================================================

create extension if not exists "pgcrypto";

-- =============================================================================
-- 0. SHARED HELPER FUNCTIONS
-- =============================================================================

create or replace function public.set_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

create or replace function public.protect_profile_billing_fields()
returns trigger
language plpgsql
as $$
begin
  if current_user = 'authenticated' or current_user = 'anon' then
    if new.plan_name is distinct from old.plan_name then
      new.plan_name := old.plan_name;
    end if;
  end if;
  return new;
end;
$$;

-- =============================================================================
-- 1. CORE TABLES & SAFE COLUMN/CONSTRAINT UPGRADES
-- =============================================================================

create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  email text,
  first_name text not null default 'Friend',
  last_name text not null default '',
  initials text not null default 'B',
  avatar_url text,
  timezone text not null default 'Asia/Kolkata',
  week_start text not null default 'monday' check (week_start in ('monday', 'sunday')),
  date_format text not null default 'MMM d, yyyy',
  currency text not null default 'INR' check (currency in ('INR', 'USD', 'EUR', 'GBP')),
  theme text not null default 'cream' check (theme in ('cream', 'paper', 'sage', 'blush', 'evening', 'plum', 'midnight')),
  daily_reading_goal_pages int not null default 25 check (daily_reading_goal_pages > 0),
  notifications jsonb not null default '{"morningBrief":true,"habitReminders":true,"eventAlerts":true,"weeklyReviewPrompt":true}'::jsonb,
  custom_reflections jsonb not null default '[]'::jsonb,
  onboarding_completed boolean not null default false,
  plan_name text not null default 'Becoming Me Free',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- Safe additive column checks for very early installations
alter table public.profiles add column if not exists last_name text not null default '';
alter table public.profiles add column if not exists avatar_url text;
alter table public.profiles add column if not exists daily_reading_goal_pages int not null default 25;
alter table public.profiles add column if not exists notifications jsonb not null default '{"morningBrief":true,"habitReminders":true,"eventAlerts":true,"weeklyReviewPrompt":true}'::jsonb;
alter table public.profiles add column if not exists custom_reflections jsonb not null default '[]'::jsonb;
alter table public.profiles add column if not exists onboarding_completed boolean not null default false;
alter table public.profiles add column if not exists plan_name text not null default 'Becoming Me Free';
alter table public.profiles add column if not exists updated_at timestamptz not null default now();

-- Expand theme CHECK constraint safely to support all 7 frontend ThemeMode values
alter table public.profiles drop constraint if exists profiles_theme_check;
alter table public.profiles add constraint profiles_theme_check
  check (theme in ('cream', 'paper', 'sage', 'blush', 'evening', 'plum', 'midnight'));

drop trigger if exists trg_profiles_updated_at on public.profiles;
create trigger trg_profiles_updated_at
  before update on public.profiles
  for each row execute function public.set_updated_at();

drop trigger if exists trg_profiles_protect_billing on public.profiles;
create trigger trg_profiles_protect_billing
  before update on public.profiles
  for each row execute function public.protect_profile_billing_fields();

create table if not exists public.user_preferences (
  user_id uuid primary key references auth.users(id) on delete cascade,
  timezone text not null default 'Asia/Kolkata',
  week_start text not null default 'monday' check (week_start in ('monday', 'sunday')),
  date_format text not null default 'MMM d, yyyy',
  currency text not null default 'INR' check (currency in ('INR', 'USD', 'EUR', 'GBP')),
  theme text not null default 'cream' check (theme in ('cream', 'paper', 'sage', 'blush', 'evening', 'plum', 'midnight')),
  accent_color text not null default '#C94F32',
  reduced_motion boolean not null default false,
  font_scale text not null default 'default' check (font_scale in ('compact', 'default', 'relaxed')),
  updated_at timestamptz not null default now()
);

alter table public.user_preferences drop constraint if exists user_preferences_theme_check;
alter table public.user_preferences add constraint user_preferences_theme_check
  check (theme in ('cream', 'paper', 'sage', 'blush', 'evening', 'plum', 'midnight'));

drop trigger if exists trg_user_preferences_updated_at on public.user_preferences;
create trigger trg_user_preferences_updated_at
  before update on public.user_preferences
  for each row execute function public.set_updated_at();

create table if not exists public.notification_preferences (
  user_id uuid primary key references auth.users(id) on delete cascade,
  morning_brief boolean not null default true,
  habit_reminders boolean not null default true,
  event_alerts boolean not null default true,
  weekly_review_prompt boolean not null default true,
  hydration_reminders boolean not null default false,
  quiet_hours_start time default '22:00',
  quiet_hours_end time default '07:00',
  updated_at timestamptz not null default now()
);

drop trigger if exists trg_notification_preferences_updated_at on public.notification_preferences;
create trigger trg_notification_preferences_updated_at
  before update on public.notification_preferences
  for each row execute function public.set_updated_at();

-- =============================================================================
-- 2. PLANNING TABLES
-- =============================================================================

create table if not exists public.goals (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  title text not null check (char_length(trim(title)) > 0),
  description text,
  horizon text not null default 'short_term' check (horizon in ('short_term', 'long_term')),
  category text not null default 'Personal',
  target_date date,
  color text not null default '#C94F32',
  milestones jsonb not null default '[]'::jsonb,
  completed boolean not null default false,
  completed_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists idx_goals_user on public.goals(user_id, created_at desc);

drop trigger if exists trg_goals_updated_at on public.goals;
create trigger trg_goals_updated_at
  before update on public.goals
  for each row execute function public.set_updated_at();

create table if not exists public.goal_milestones (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  goal_id uuid not null references public.goals(id) on delete cascade,
  title text not null check (char_length(trim(title)) > 0),
  completed boolean not null default false,
  sort_order int not null default 0,
  completed_at timestamptz,
  created_at timestamptz not null default now()
);
create index if not exists idx_goal_milestones_goal on public.goal_milestones(goal_id);
create index if not exists idx_goal_milestones_user on public.goal_milestones(user_id);

create table if not exists public.calendar_events (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  title text not null check (char_length(trim(title)) > 0),
  description text,
  event_date date not null,
  start_time time,
  end_time time,
  all_day boolean not null default false,
  category text not null default 'Personal',
  color text not null default '#C94F32',
  recurrence text not null default 'none' check (recurrence in ('none', 'daily', 'weekly', 'monthly')),
  reminder_minutes int,
  completed boolean not null default false,
  location text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists idx_calendar_events_user_date on public.calendar_events(user_id, event_date);

drop trigger if exists trg_events_updated_at on public.calendar_events;
create trigger trg_events_updated_at
  before update on public.calendar_events
  for each row execute function public.set_updated_at();

create table if not exists public.tasks (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  title text not null check (char_length(trim(title)) > 0),
  description text,
  due_date date not null,
  priority text not null default 'medium' check (priority in ('low', 'medium', 'high')),
  category text not null default 'Personal',
  tags text[] not null default '{}',
  list_name text not null default 'Personal',
  completed boolean not null default false,
  completed_at timestamptz,
  is_focus_priority boolean not null default false,
  focus_order int,
  recurrence text not null default 'none' check (recurrence in ('none', 'daily', 'weekly', 'monthly')),
  goal_id uuid references public.goals(id) on delete set null,
  calendar_event_id uuid references public.calendar_events(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
alter table public.tasks add column if not exists calendar_event_id uuid references public.calendar_events(id) on delete set null;
create index if not exists idx_tasks_user_due on public.tasks(user_id, due_date);
create index if not exists idx_tasks_user_focus on public.tasks(user_id, is_focus_priority) where is_focus_priority = true;

drop trigger if exists trg_tasks_updated_at on public.tasks;
create trigger trg_tasks_updated_at
  before update on public.tasks
  for each row execute function public.set_updated_at();

create table if not exists public.task_subtasks (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  task_id uuid not null references public.tasks(id) on delete cascade,
  title text not null check (char_length(trim(title)) > 0),
  completed boolean not null default false,
  sort_order int not null default 0,
  created_at timestamptz not null default now()
);
create index if not exists idx_task_subtasks_task on public.task_subtasks(task_id);
create index if not exists idx_task_subtasks_user on public.task_subtasks(user_id);

create table if not exists public.reminders (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  title text not null check (char_length(trim(title)) > 0),
  remind_at timestamptz not null,
  source_type text check (source_type in ('task', 'event', 'habit', 'water', 'journal', 'custom')),
  source_id uuid,
  delivered boolean not null default false,
  created_at timestamptz not null default now()
);
create index if not exists idx_reminders_user_due on public.reminders(user_id, remind_at) where delivered = false;

create table if not exists public.notes (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  title text not null default 'Untitled Note',
  description text,
  content text not null default '',
  category text not null default 'General',
  tags text[] not null default '{}',
  pinned boolean not null default false,
  archived boolean not null default false,
  color text not null default '#FBF5EA',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists idx_notes_user on public.notes(user_id, archived, pinned desc, updated_at desc);

drop trigger if exists trg_notes_updated_at on public.notes;
create trigger trg_notes_updated_at
  before update on public.notes
  for each row execute function public.set_updated_at();

-- =============================================================================
-- 3. HABITS & GAMIFICATION TABLES
-- =============================================================================

create table if not exists public.habits (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  title text not null check (char_length(trim(title)) > 0),
  description text,
  category text not null default 'Wellness',
  color text not null default '#54745A',
  schedule_type text not null default 'daily' check (schedule_type in ('daily', 'weekdays', 'custom')),
  target_days int[] not null default '{0,1,2,3,4,5,6}',
  archived boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists idx_habits_user on public.habits(user_id, archived);

drop trigger if exists trg_habits_updated_at on public.habits;
create trigger trg_habits_updated_at
  before update on public.habits
  for each row execute function public.set_updated_at();

create table if not exists public.habit_logs (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  habit_id uuid not null references public.habits(id) on delete cascade,
  log_date date not null,
  completed boolean not null default true,
  created_at timestamptz not null default now(),
  unique (habit_id, log_date)
);
create index if not exists idx_habit_logs_user_date on public.habit_logs(user_id, log_date desc);

create table if not exists public.xp_events (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  event_key text not null,
  source_type text not null,
  source_id text not null,
  xp_amount int not null check (xp_amount > 0),
  label text not null,
  occurred_on date not null default current_date,
  created_at timestamptz not null default now(),
  unique (user_id, event_key)
);
create index if not exists idx_xp_events_user_date on public.xp_events(user_id, occurred_on desc);

create table if not exists public.activity_logs (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  activity_date date not null default current_date,
  source_type text not null,
  source_id text not null,
  summary text not null default '',
  created_at timestamptz not null default now(),
  unique (user_id, source_type, source_id, activity_date)
);
create index if not exists idx_activity_logs_user_date on public.activity_logs(user_id, activity_date desc);

create table if not exists public.user_levels (
  user_id uuid primary key references auth.users(id) on delete cascade,
  total_xp int not null default 0 check (total_xp >= 0),
  current_level int not null default 1 check (current_level >= 1),
  updated_at timestamptz not null default now()
);

drop trigger if exists trg_user_levels_updated_at on public.user_levels;
create trigger trg_user_levels_updated_at
  before update on public.user_levels
  for each row execute function public.set_updated_at();

create table if not exists public.user_streaks (
  user_id uuid primary key references auth.users(id) on delete cascade,
  current_streak int not null default 0 check (current_streak >= 0),
  longest_streak int not null default 0 check (longest_streak >= 0),
  last_active_date date,
  updated_at timestamptz not null default now()
);

drop trigger if exists trg_user_streaks_updated_at on public.user_streaks;
create trigger trg_user_streaks_updated_at
  before update on public.user_streaks
  for each row execute function public.set_updated_at();

create table if not exists public.achievements (
  id uuid primary key default gen_random_uuid(),
  code text unique not null,
  title text not null,
  description text not null,
  category text not null default 'Milestones',
  threshold int not null default 1,
  xp_bonus int not null default 25
);

create table if not exists public.user_achievements (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  achievement_id uuid not null references public.achievements(id) on delete cascade,
  unlocked_at timestamptz not null default now(),
  unique (user_id, achievement_id)
);
create index if not exists idx_user_achievements_user on public.user_achievements(user_id);

create table if not exists public.challenges (
  id uuid primary key default gen_random_uuid(),
  code text unique not null,
  title text not null,
  cadence text not null check (cadence in ('daily', 'weekly')),
  target_count int not null default 1,
  xp_reward int not null default 20
);

create table if not exists public.challenge_progress (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  challenge_id uuid not null references public.challenges(id) on delete cascade,
  period_start date not null default current_date,
  current_count int not null default 0,
  completed boolean not null default false,
  completed_at timestamptz,
  unique (user_id, challenge_id, period_start)
);
create index if not exists idx_challenge_progress_user on public.challenge_progress(user_id, period_start desc);

create or replace function public.award_xp_safe(
  p_event_key text,
  p_source_type text,
  p_source_id text,
  p_xp_amount int,
  p_label text,
  p_occurred_on date default current_date
)
returns table (awarded boolean, new_total_xp int, new_level int)
language plpgsql
security definer
set search_path = public
as $$
declare
  v_uid uuid := auth.uid();
  v_inserted int;
  v_total int;
  v_level int;
begin
  if v_uid is null then
    raise exception 'Authentication required';
  end if;

  insert into public.xp_events (user_id, event_key, source_type, source_id, xp_amount, label, occurred_on)
  values (v_uid, p_event_key, p_source_type, p_source_id, greatest(1, p_xp_amount), p_label, p_occurred_on)
  on conflict (user_id, event_key) do nothing;

  get diagnostics v_inserted = row_count;

  select coalesce(sum(xp_amount), 0) into v_total
  from public.xp_events where user_id = v_uid;

  v_level := greatest(1, floor(v_total / 200.0)::int + 1);

  insert into public.user_levels (user_id, total_xp, current_level)
  values (v_uid, v_total, v_level)
  on conflict (user_id) do update
    set total_xp = excluded.total_xp,
        current_level = excluded.current_level,
        updated_at = now();

  return query select (v_inserted > 0), v_total, v_level;
end;
$$;

-- =============================================================================
-- 4. WELLNESS & CYCLE CARE TABLES
-- =============================================================================

create table if not exists public.water_logs (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  log_date date not null default current_date,
  amount_ml int not null check (amount_ml > 0 and amount_ml <= 5000),
  created_at timestamptz not null default now()
);
create index if not exists idx_water_logs_user_date on public.water_logs(user_id, log_date desc);

create table if not exists public.water_goals (
  user_id uuid primary key references auth.users(id) on delete cascade,
  daily_target_ml int not null default 2500 check (daily_target_ml between 500 and 10000),
  glass_size_ml int not null default 250 check (glass_size_ml between 50 and 1000),
  updated_at timestamptz not null default now()
);

drop trigger if exists trg_water_goals_updated_at on public.water_goals;
create trigger trg_water_goals_updated_at
  before update on public.water_goals
  for each row execute function public.set_updated_at();

create table if not exists public.sleep_logs (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  log_date date not null,
  bed_time time not null,
  wake_time time not null,
  duration_minutes int not null check (duration_minutes > 0 and duration_minutes <= 1440),
  quality int not null default 4 check (quality between 1 and 5),
  created_at timestamptz not null default now(),
  unique (user_id, log_date)
);
create index if not exists idx_sleep_logs_user_date on public.sleep_logs(user_id, log_date desc);

create table if not exists public.meditation_logs (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  log_date date not null default current_date,
  duration_minutes int not null check (duration_minutes > 0),
  pattern text not null default '4-6 Calm',
  completed_cycles int not null default 0,
  created_at timestamptz not null default now()
);
create index if not exists idx_meditation_logs_user_date on public.meditation_logs(user_id, log_date desc);

create table if not exists public.cycle_settings (
  user_id uuid primary key references auth.users(id) on delete cascade,
  enabled boolean not null default false,
  average_cycle_length int not null default 28 check (average_cycle_length between 15 and 60),
  average_period_length int not null default 5 check (average_period_length between 1 and 14),
  manual_next_period_date date null,
  updated_at timestamptz not null default now()
);

drop trigger if exists trg_cycle_settings_updated_at on public.cycle_settings;
create trigger trg_cycle_settings_updated_at
  before update on public.cycle_settings
  for each row execute function public.set_updated_at();

create table if not exists public.period_logs (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  start_date date not null,
  end_date date null,
  flow_intensity text null check (flow_intensity in ('spotting', 'light', 'medium', 'heavy')),
  symptoms text[] not null default '{}',
  notes text null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint period_logs_valid_dates check (end_date is null or end_date >= start_date)
);
create index if not exists idx_period_logs_user_start on public.period_logs(user_id, start_date desc);

drop trigger if exists trg_period_logs_updated_at on public.period_logs;
create trigger trg_period_logs_updated_at
  before update on public.period_logs
  for each row execute function public.set_updated_at();

-- =============================================================================
-- 5. FINANCE TABLES
-- =============================================================================

create table if not exists public.transactions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  title text not null check (char_length(trim(title)) > 0),
  type text not null check (type in ('income', 'expense')),
  amount numeric(14, 2) not null check (amount >= 0),
  category text not null,
  tx_date date not null,
  payment_method text not null default 'UPI',
  notes text,
  recurring boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists idx_transactions_user_date on public.transactions(user_id, tx_date desc);

drop trigger if exists trg_transactions_updated_at on public.transactions;
create trigger trg_transactions_updated_at
  before update on public.transactions
  for each row execute function public.set_updated_at();

create table if not exists public.budgets (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  category text not null,
  monthly_limit numeric(14, 2) not null check (monthly_limit > 0),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (user_id, category)
);
create index if not exists idx_budgets_user on public.budgets(user_id);

drop trigger if exists trg_budgets_updated_at on public.budgets;
create trigger trg_budgets_updated_at
  before update on public.budgets
  for each row execute function public.set_updated_at();

create table if not exists public.savings_goals (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  title text not null check (char_length(trim(title)) > 0),
  target_amount numeric(14, 2) not null check (target_amount > 0),
  current_amount numeric(14, 2) not null default 0 check (current_amount >= 0),
  target_date date,
  color text not null default '#668B9D',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists idx_savings_goals_user on public.savings_goals(user_id);

drop trigger if exists trg_savings_goals_updated_at on public.savings_goals;
create trigger trg_savings_goals_updated_at
  before update on public.savings_goals
  for each row execute function public.set_updated_at();

-- =============================================================================
-- 6. JOURNAL TABLES
-- =============================================================================

create table if not exists public.journal_entries (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  entry_date date not null,
  title text not null default 'Untitled reflection',
  mood text not null default 'calm' check (mood in ('radiant', 'calm', 'content', 'reflective', 'tired', 'stressed')),
  gratitude jsonb not null default '[]'::jsonb,
  prompt text not null default '',
  content text not null default '',
  tags text[] not null default '{}',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists idx_journal_user_date on public.journal_entries(user_id, entry_date desc);

drop trigger if exists trg_journal_updated_at on public.journal_entries;
create trigger trg_journal_updated_at
  before update on public.journal_entries
  for each row execute function public.set_updated_at();

create table if not exists public.mood_logs (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  log_date date not null default current_date,
  mood text not null check (mood in ('radiant', 'calm', 'content', 'reflective', 'tired', 'stressed')),
  intensity int not null default 3 check (intensity between 1 and 5),
  note text,
  created_at timestamptz not null default now()
);
create index if not exists idx_mood_logs_user_date on public.mood_logs(user_id, log_date desc);

create table if not exists public.gratitude_entries (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  entry_date date not null default current_date,
  item_text text not null check (char_length(trim(item_text)) > 0),
  created_at timestamptz not null default now()
);
create index if not exists idx_gratitude_user_date on public.gratitude_entries(user_id, entry_date desc);

-- =============================================================================
-- 7. LIBRARY TABLES
-- =============================================================================

create table if not exists public.books (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  title text not null check (char_length(trim(title)) > 0),
  author text not null,
  status text not null default 'want_to_read' check (status in ('want_to_read', 'reading', 'completed')),
  total_pages int not null default 200 check (total_pages > 0),
  current_page int not null default 0 check (current_page >= 0),
  rating int check (rating between 1 and 5),
  cover_color text not null default '#668B9D',
  cover_image text,
  genre text not null default 'General',
  notes text,
  highlights jsonb not null default '[]'::jsonb,
  started_at date,
  completed_at date,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
alter table public.books add column if not exists cover_image text;
alter table public.books add column if not exists started_at date;
alter table public.books add column if not exists completed_at date;
create index if not exists idx_books_user on public.books(user_id, status);

drop trigger if exists trg_books_updated_at on public.books;
create trigger trg_books_updated_at
  before update on public.books
  for each row execute function public.set_updated_at();

create table if not exists public.reading_logs (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  book_id uuid not null references public.books(id) on delete cascade,
  session_date date not null default current_date,
  pages_read int not null check (pages_read > 0),
  minutes int,
  created_at timestamptz not null default now()
);
create index if not exists idx_reading_logs_user_book on public.reading_logs(user_id, book_id, session_date desc);

create table if not exists public.reading_goals (
  user_id uuid primary key references auth.users(id) on delete cascade,
  annual_books_target int not null default 12 check (annual_books_target between 1 and 500),
  daily_pages_target int not null default 20 check (daily_pages_target between 1 and 500),
  updated_at timestamptz not null default now()
);

drop trigger if exists trg_reading_goals_updated_at on public.reading_goals;
create trigger trg_reading_goals_updated_at
  before update on public.reading_goals
  for each row execute function public.set_updated_at();

create table if not exists public.book_highlights (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  book_id uuid not null references public.books(id) on delete cascade,
  page int,
  quote_text text not null,
  note text,
  created_at timestamptz not null default now()
);
create index if not exists idx_book_highlights_book on public.book_highlights(book_id);
create index if not exists idx_book_highlights_user on public.book_highlights(user_id);

-- =============================================================================
-- 8. VISION BOARDS & WEEKLY REVIEWS
-- =============================================================================

create table if not exists public.visions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  title text not null check (char_length(trim(title)) > 0),
  category text not null default 'Lifestyle',
  description text,
  items jsonb not null default '[]'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists idx_visions_user on public.visions(user_id, created_at desc);

drop trigger if exists trg_visions_updated_at on public.visions;
create trigger trg_visions_updated_at
  before update on public.visions
  for each row execute function public.set_updated_at();

create table if not exists public.weekly_reviews (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  week_start date not null,
  best_moment text not null default '',
  what_went_well text not null default '',
  what_could_improve text not null default '',
  next_week_focus text not null default '',
  energy_rating int not null default 4 check (energy_rating between 1 and 5),
  saved_at timestamptz not null default now(),
  unique (user_id, week_start)
);
create index if not exists idx_weekly_reviews_user on public.weekly_reviews(user_id, week_start desc);

-- =============================================================================
-- 9. BILLING TABLES (ORDERS, PAYMENTS, ENTITLEMENTS)
-- =============================================================================

create table if not exists public.orders (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  razorpay_order_id text unique not null,
  plan_code text not null default 'pro_yearly',
  amount_paise int not null check (amount_paise > 0),
  currency text not null default 'INR',
  status text not null default 'created' check (status in ('created', 'paid', 'failed', 'refunded')),
  metadata jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists idx_orders_user on public.orders(user_id, created_at desc);

drop trigger if exists trg_orders_updated_at on public.orders;
create trigger trg_orders_updated_at
  before update on public.orders
  for each row execute function public.set_updated_at();

create table if not exists public.payments (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  order_id uuid not null references public.orders(id) on delete cascade,
  razorpay_payment_id text unique not null,
  razorpay_signature text not null,
  amount_paise int not null,
  currency text not null default 'INR',
  status text not null default 'captured' check (status in ('captured', 'failed', 'refunded')),
  method text,
  paid_at timestamptz not null default now()
);
create index if not exists idx_payments_user on public.payments(user_id, paid_at desc);

create table if not exists public.entitlements (
  user_id uuid primary key references auth.users(id) on delete cascade,
  plan_code text not null default 'free' check (plan_code in ('free', 'pro_monthly', 'pro_yearly', 'lifetime')),
  status text not null default 'active' check (status in ('active', 'trialing', 'past_due', 'cancelled')),
  current_period_end timestamptz,
  updated_at timestamptz not null default now()
);

drop trigger if exists trg_entitlements_updated_at on public.entitlements;
create trigger trg_entitlements_updated_at
  before update on public.entitlements
  for each row execute function public.set_updated_at();

-- =============================================================================
-- 10. UPDATED AUTH SIGNUP TRIGGER + SAFE BACKFILL FOR EXISTING USERS
-- =============================================================================

create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  v_first text;
begin
  v_first := coalesce(
    nullif(trim(new.raw_user_meta_data->>'first_name'), ''),
    split_part(coalesce(new.email, 'Friend'), '@', 1)
  );

  insert into public.profiles (id, email, first_name, initials)
  values (new.id, new.email, v_first, upper(left(v_first, 1)))
  on conflict (id) do nothing;

  insert into public.entitlements (user_id, plan_code, status)
  values (new.id, 'free', 'active')
  on conflict (user_id) do nothing;

  insert into public.user_preferences (user_id)
  values (new.id)
  on conflict (user_id) do nothing;

  insert into public.notification_preferences (user_id)
  values (new.id)
  on conflict (user_id) do nothing;

  insert into public.user_levels (user_id)
  values (new.id)
  on conflict (user_id) do nothing;

  insert into public.user_streaks (user_id)
  values (new.id)
  on conflict (user_id) do nothing;

  insert into public.water_goals (user_id)
  values (new.id)
  on conflict (user_id) do nothing;

  insert into public.reading_goals (user_id)
  values (new.id)
  on conflict (user_id) do nothing;

  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- Backfill safe default rows for existing users (never overwrites existing values)
insert into public.entitlements (user_id, plan_code, status)
select id, 'free', 'active' from auth.users
on conflict (user_id) do nothing;

insert into public.user_preferences (user_id)
select id from auth.users
on conflict (user_id) do nothing;

insert into public.notification_preferences (user_id)
select id from auth.users
on conflict (user_id) do nothing;

insert into public.user_levels (user_id)
select id from auth.users
on conflict (user_id) do nothing;

insert into public.user_streaks (user_id)
select id from auth.users
on conflict (user_id) do nothing;

insert into public.water_goals (user_id)
select id from auth.users
on conflict (user_id) do nothing;

insert into public.reading_goals (user_id)
select id from auth.users
on conflict (user_id) do nothing;

-- =============================================================================
-- 11. ROW LEVEL SECURITY (RLS), PARENT-OWNER CHECKS & GRANTS (ALL 41 TABLES)
-- =============================================================================

grant usage on schema public to anon, authenticated;

do $$
declare
  tbl text;
begin
  foreach tbl in array array[
    'user_preferences','notification_preferences',
    'goals','calendar_events','tasks','reminders','notes',
    'habits','xp_events','activity_logs','user_levels','user_streaks',
    'user_achievements','challenge_progress',
    'water_logs','water_goals','sleep_logs','meditation_logs',
    'cycle_settings','period_logs',
    'transactions','budgets','savings_goals',
    'journal_entries','mood_logs','gratitude_entries',
    'books','reading_goals',
    'visions','weekly_reviews'
  ] loop
    execute format('alter table public.%I enable row level security', tbl);
    execute format('drop policy if exists "owner_all" on public.%I', tbl);
    execute format(
      'create policy "owner_all" on public.%I for all using (auth.uid() = user_id) with check (auth.uid() = user_id)',
      tbl
    );
    execute format('grant select, insert, update, delete on public.%I to authenticated', tbl);
  end loop;
end $$;

alter table public.profiles enable row level security;
drop policy if exists "owner_all" on public.profiles;
create policy "owner_all" on public.profiles
  for all using (auth.uid() = id) with check (auth.uid() = id);
grant select, insert, update, delete on public.profiles to authenticated;

-- Child tables verify parent ownership in WITH CHECK (blocks cross-user FK linkage)
alter table public.task_subtasks enable row level security;
drop policy if exists "owner_all" on public.task_subtasks;
create policy "owner_all" on public.task_subtasks
  for all
  using (auth.uid() = user_id)
  with check (
    auth.uid() = user_id
    and exists (select 1 from public.tasks t where t.id = task_id and t.user_id = auth.uid())
  );
grant select, insert, update, delete on public.task_subtasks to authenticated;

alter table public.habit_logs enable row level security;
drop policy if exists "owner_all" on public.habit_logs;
create policy "owner_all" on public.habit_logs
  for all
  using (auth.uid() = user_id)
  with check (
    auth.uid() = user_id
    and exists (select 1 from public.habits h where h.id = habit_id and h.user_id = auth.uid())
  );
grant select, insert, update, delete on public.habit_logs to authenticated;

alter table public.reading_logs enable row level security;
drop policy if exists "owner_all" on public.reading_logs;
create policy "owner_all" on public.reading_logs
  for all
  using (auth.uid() = user_id)
  with check (
    auth.uid() = user_id
    and exists (select 1 from public.books b where b.id = book_id and b.user_id = auth.uid())
  );
grant select, insert, update, delete on public.reading_logs to authenticated;

alter table public.goal_milestones enable row level security;
drop policy if exists "owner_all" on public.goal_milestones;
create policy "owner_all" on public.goal_milestones
  for all
  using (auth.uid() = user_id)
  with check (
    auth.uid() = user_id
    and exists (select 1 from public.goals g where g.id = goal_id and g.user_id = auth.uid())
  );
grant select, insert, update, delete on public.goal_milestones to authenticated;

alter table public.book_highlights enable row level security;
drop policy if exists "owner_all" on public.book_highlights;
create policy "owner_all" on public.book_highlights
  for all
  using (auth.uid() = user_id)
  with check (
    auth.uid() = user_id
    and exists (select 1 from public.books b where b.id = book_id and b.user_id = auth.uid())
  );
grant select, insert, update, delete on public.book_highlights to authenticated;

-- Billing tables: strictly read-only for authenticated users; writes require service_role
do $$
declare
  tbl text;
begin
  foreach tbl in array array['orders', 'payments', 'entitlements'] loop
    execute format('alter table public.%I enable row level security', tbl);
    execute format('drop policy if exists "owner_select" on public.%I', tbl);
    execute format('drop policy if exists "owner_all" on public.%I', tbl);
    execute format('create policy "owner_select" on public.%I for select using (auth.uid() = user_id)', tbl);
    execute format('revoke insert, update, delete, truncate on public.%I from anon, authenticated', tbl);
    execute format('grant select on public.%I to authenticated', tbl);
  end loop;
end $$;

-- Read-only catalog tables
alter table public.achievements enable row level security;
alter table public.challenges enable row level security;
drop policy if exists "read_catalog" on public.achievements;
drop policy if exists "read_catalog" on public.challenges;
create policy "read_catalog" on public.achievements for select to authenticated using (true);
create policy "read_catalog" on public.challenges for select to authenticated using (true);
revoke insert, update, delete, truncate on public.achievements, public.challenges from anon, authenticated;
grant select on public.achievements, public.challenges to authenticated;

grant execute on function public.award_xp_safe(text, text, text, int, text, date) to authenticated;

-- =============================================================================
-- 12. STORAGE BUCKET & OWNER-ONLY POLICIES
-- =============================================================================

insert into storage.buckets (id, name, public)
values ('soleil-media', 'soleil-media', false)
on conflict (id) do nothing;

drop policy if exists "soleil_media_owner_select" on storage.objects;
drop policy if exists "soleil_media_owner_insert" on storage.objects;
drop policy if exists "soleil_media_owner_update" on storage.objects;
drop policy if exists "soleil_media_owner_delete" on storage.objects;

create policy "soleil_media_owner_select" on storage.objects
  for select using (bucket_id = 'soleil-media' and auth.uid()::text = (storage.foldername(name))[1]);

create policy "soleil_media_owner_insert" on storage.objects
  for insert with check (bucket_id = 'soleil-media' and auth.uid()::text = (storage.foldername(name))[1]);

create policy "soleil_media_owner_update" on storage.objects
  for update
  using (bucket_id = 'soleil-media' and auth.uid()::text = (storage.foldername(name))[1])
  with check (bucket_id = 'soleil-media' and auth.uid()::text = (storage.foldername(name))[1]);

create policy "soleil_media_owner_delete" on storage.objects
  for delete using (bucket_id = 'soleil-media' and auth.uid()::text = (storage.foldername(name))[1]);
