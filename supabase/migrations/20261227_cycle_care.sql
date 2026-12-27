-- =============================================================================
-- BECOMING ME — Cycle Care (Optional & Private Menstrual Cycle Tracking)
-- Safe, idempotent migration. Does not modify or drop any existing tables.
-- =============================================================================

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

-- Strict Row Level Security: private per authenticated owner only
alter table public.cycle_settings enable row level security;
alter table public.period_logs enable row level security;

drop policy if exists "owner_all" on public.cycle_settings;
drop policy if exists "owner_all" on public.period_logs;

create policy "owner_all" on public.cycle_settings
  for all using (auth.uid() = user_id) with check (auth.uid() = user_id);

create policy "owner_all" on public.period_logs
  for all using (auth.uid() = user_id) with check (auth.uid() = user_id);

-- Explicit grants for PostgREST / Supabase authenticated API role
grant select, insert, update, delete on
  public.cycle_settings,
  public.period_logs
to authenticated;
