-- =============================================================================
-- BECOMING ME — Backend Audit & Security Hardening Migration
-- Safe, idempotent, non-destructive. Preserves all existing users and data.
-- Run this in the Supabase SQL Editor on existing databases.
-- =============================================================================

create extension if not exists "pgcrypto";

-- -----------------------------------------------------------------------------
-- 1. Ensure updated_at trigger helper exists
-- -----------------------------------------------------------------------------
create or replace function public.set_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

-- -----------------------------------------------------------------------------
-- 2. Fix profiles.theme CHECK constraint (allow all 7 frontend ThemeMode values)
-- -----------------------------------------------------------------------------
do $$
begin
  alter table public.profiles drop constraint if exists profiles_theme_check;
  alter table public.profiles add constraint profiles_theme_check
    check (theme in ('cream', 'paper', 'sage', 'blush', 'evening', 'plum', 'midnight'));
exception when undefined_table then
  null;
end $$;

do $$
begin
  alter table public.user_preferences drop constraint if exists user_preferences_theme_check;
  alter table public.user_preferences add constraint user_preferences_theme_check
    check (theme in ('cream', 'paper', 'sage', 'blush', 'evening', 'plum', 'midnight'));
exception when undefined_table then
  null;
end $$;

-- -----------------------------------------------------------------------------
-- 3. Protect billing-sensitive fields on public.profiles from client tampering
--    Authenticated users may update their own profile, but NOT plan_name.
--    Server-side service_role retains full update access.
-- -----------------------------------------------------------------------------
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

drop trigger if exists trg_profiles_protect_billing on public.profiles;
create trigger trg_profiles_protect_billing
  before update on public.profiles
  for each row execute function public.protect_profile_billing_fields();

-- -----------------------------------------------------------------------------
-- 4. Ensure all wellness, gamification, and cycle care tables exist
-- -----------------------------------------------------------------------------
create table if not exists public.water_logs (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  log_date date not null default current_date,
  amount_ml int not null check (amount_ml > 0 and amount_ml <= 5000),
  created_at timestamptz not null default now()
);
create index if not exists idx_water_logs_user_date on public.water_logs(user_id, log_date desc);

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

create table if not exists public.cycle_settings (
  user_id uuid primary key references auth.users(id) on delete cascade,
  enabled boolean not null default false,
  average_cycle_length int not null default 28 check (average_cycle_length between 15 and 60),
  average_period_length int not null default 5 check (average_period_length between 1 and 14),
  manual_next_period_date date null,
  updated_at timestamptz not null default now()
);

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

-- updated_at triggers for tables missing them
drop trigger if exists trg_savings_goals_updated_at on public.savings_goals;
create trigger trg_savings_goals_updated_at
  before update on public.savings_goals
  for each row execute function public.set_updated_at();

drop trigger if exists trg_cycle_settings_updated_at on public.cycle_settings;
create trigger trg_cycle_settings_updated_at
  before update on public.cycle_settings
  for each row execute function public.set_updated_at();

drop trigger if exists trg_period_logs_updated_at on public.period_logs;
create trigger trg_period_logs_updated_at
  before update on public.period_logs
  for each row execute function public.set_updated_at();

-- -----------------------------------------------------------------------------
-- 5. Strengthen RLS on foreign-key child tables so User A cannot reference
--    User B's parent task/habit/book/goal UUID
-- -----------------------------------------------------------------------------
alter table public.task_subtasks enable row level security;
drop policy if exists "owner_all" on public.task_subtasks;
create policy "owner_all" on public.task_subtasks
  for all
  using (auth.uid() = user_id)
  with check (
    auth.uid() = user_id
    and exists (
      select 1 from public.tasks t
      where t.id = task_id and t.user_id = auth.uid()
    )
  );

alter table public.habit_logs enable row level security;
drop policy if exists "owner_all" on public.habit_logs;
create policy "owner_all" on public.habit_logs
  for all
  using (auth.uid() = user_id)
  with check (
    auth.uid() = user_id
    and exists (
      select 1 from public.habits h
      where h.id = habit_id and h.user_id = auth.uid()
    )
  );

alter table public.reading_logs enable row level security;
drop policy if exists "owner_all" on public.reading_logs;
create policy "owner_all" on public.reading_logs
  for all
  using (auth.uid() = user_id)
  with check (
    auth.uid() = user_id
    and exists (
      select 1 from public.books b
      where b.id = book_id and b.user_id = auth.uid()
    )
  );

do $$
begin
  if exists (select 1 from information_schema.tables where table_schema = 'public' and table_name = 'goal_milestones') then
    execute 'alter table public.goal_milestones enable row level security';
    execute 'drop policy if exists "owner_all" on public.goal_milestones';
    execute $pol$
      create policy "owner_all" on public.goal_milestones
        for all
        using (auth.uid() = user_id)
        with check (
          auth.uid() = user_id
          and exists (
            select 1 from public.goals g
            where g.id = goal_id and g.user_id = auth.uid()
          )
        )
    $pol$;
  end if;

  if exists (select 1 from information_schema.tables where table_schema = 'public' and table_name = 'book_highlights') then
    execute 'alter table public.book_highlights enable row level security';
    execute 'drop policy if exists "owner_all" on public.book_highlights';
    execute $pol$
      create policy "owner_all" on public.book_highlights
        for all
        using (auth.uid() = user_id)
        with check (
          auth.uid() = user_id
          and exists (
            select 1 from public.books b
            where b.id = book_id and b.user_id = auth.uid()
          )
        )
    $pol$;
  end if;
end $$;

-- -----------------------------------------------------------------------------
-- 6. Ensure RLS & Grants on wellness, gamification, and cycle care tables
-- -----------------------------------------------------------------------------
do $$
declare
  tbl text;
begin
  foreach tbl in array array[
    'water_logs', 'sleep_logs', 'meditation_logs', 'xp_events',
    'cycle_settings', 'period_logs'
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

-- -----------------------------------------------------------------------------
-- 7. Defense-in-depth: strictly revoke client writes on billing tables
-- -----------------------------------------------------------------------------
revoke insert, update, delete, truncate on
  public.orders,
  public.payments,
  public.entitlements
from anon, authenticated;

grant select on
  public.orders,
  public.payments,
  public.entitlements
to authenticated;
