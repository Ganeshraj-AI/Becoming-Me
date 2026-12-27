-- =============================================================================
-- Becoming Me — Safe Non-Destructive v2 Database Migration
-- Extends existing schema with normalized personalization, gamification,
-- wellness, journal, reading, reminder, and finance domain tables.
-- Safe to run multiple times (idempotent; preserves all existing user data).
-- =============================================================================

create extension if not exists "pgcrypto";

-- Helper trigger for updated_at
create or replace function public.set_updated_at()
returns trigger language plpgsql as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

-- -----------------------------------------------------------------------------
-- 1. USER & PERSONALIZATION DOMAIN
-- -----------------------------------------------------------------------------
create table if not exists public.user_preferences (
  user_id uuid primary key references auth.users(id) on delete cascade,
  timezone text not null default 'Asia/Kolkata',
  week_start text not null default 'monday' check (week_start in ('monday', 'sunday')),
  date_format text not null default 'MMM d, yyyy',
  currency text not null default 'INR' check (currency in ('INR', 'USD', 'EUR', 'GBP')),
  theme text not null default 'cream' check (theme in ('cream', 'paper', 'sage', 'blush', 'evening', 'plum')),
  accent_color text not null default '#C94F32',
  reduced_motion boolean not null default false,
  font_scale text not null default 'default' check (font_scale in ('compact', 'default', 'relaxed')),
  updated_at timestamptz not null default now()
);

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

-- -----------------------------------------------------------------------------
-- 2. PRODUCTIVITY DOMAIN (add goal_milestones & reminders cleanly)
-- -----------------------------------------------------------------------------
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

-- -----------------------------------------------------------------------------
-- 3. GAMIFICATION, ACTIVITY, LEVELS, STREAKS & CHALLENGES
-- -----------------------------------------------------------------------------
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

create table if not exists public.user_streaks (
  user_id uuid primary key references auth.users(id) on delete cascade,
  current_streak int not null default 0 check (current_streak >= 0),
  longest_streak int not null default 0 check (longest_streak >= 0),
  last_active_date date,
  updated_at timestamptz not null default now()
);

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

-- Atomic idempotent XP awarding RPC (guarantees zero duplicate XP per event_key)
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

-- -----------------------------------------------------------------------------
-- 4. WELLNESS GOALS & BREATHING SESSIONS
-- -----------------------------------------------------------------------------
create table if not exists public.water_goals (
  user_id uuid primary key references auth.users(id) on delete cascade,
  daily_target_ml int not null default 2500 check (daily_target_ml between 500 and 10000),
  glass_size_ml int not null default 250 check (glass_size_ml between 50 and 1000),
  updated_at timestamptz not null default now()
);

create table if not exists public.reading_goals (
  user_id uuid primary key references auth.users(id) on delete cascade,
  annual_books_target int not null default 12 check (annual_books_target between 1 and 500),
  daily_pages_target int not null default 20 check (daily_pages_target between 1 and 500),
  updated_at timestamptz not null default now()
);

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

-- -----------------------------------------------------------------------------
-- 5. JOURNAL NORMALIZED EXTENSIONS (mood_logs & gratitude_entries)
-- -----------------------------------------------------------------------------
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

-- -----------------------------------------------------------------------------
-- 6. SAFE PROFILE CHECK CONSTRAINT EXPANSION (allow new themes)
-- -----------------------------------------------------------------------------
do $$
begin
  alter table public.profiles drop constraint if exists profiles_theme_check;
  alter table public.profiles add constraint profiles_theme_check
    check (theme in ('cream', 'paper', 'sage', 'blush', 'evening', 'plum'));
exception when undefined_table then
  null;
end $$;

-- -----------------------------------------------------------------------------
-- 7. ENABLE RLS, POLICIES & EXPLICIT GRANTS
-- -----------------------------------------------------------------------------
do $$
declare
  tbl text;
begin
  foreach tbl in array array[
    'user_preferences','notification_preferences','goal_milestones','reminders',
    'activity_logs','user_levels','user_streaks','user_achievements',
    'challenge_progress','water_goals','reading_goals','book_highlights',
    'mood_logs','gratitude_entries'
  ] loop
    execute format('alter table public.%I enable row level security', tbl);
    execute format('drop policy if exists "owner_all" on public.%I', tbl);
    execute format('create policy "owner_all" on public.%I for all using (auth.uid() = user_id) with check (auth.uid() = user_id)', tbl);
    execute format('grant select, insert, update, delete on public.%I to authenticated', tbl);
  end loop;
end $$;

-- Public catalog tables are readable by authenticated users (managed by server/admin)
alter table public.achievements enable row level security;
alter table public.challenges enable row level security;
drop policy if exists "read_catalog" on public.achievements;
drop policy if exists "read_catalog" on public.challenges;
create policy "read_catalog" on public.achievements for select to authenticated using (true);
create policy "read_catalog" on public.challenges for select to authenticated using (true);
grant select on public.achievements, public.challenges to authenticated;

grant execute on function public.award_xp_safe(text, text, text, int, text, date) to authenticated;

-- Backfill safe default preference rows for existing users without modifying existing data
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
