-- =============================================================================
-- becoming me. — Complete RLS & Schema Verification Script (All 41 Tables)
-- Run this in Supabase SQL Editor after schema.sql or after applying migrations.
-- =============================================================================

begin;

-- 1. Confirm all 41 expected tables exist AND have rowsecurity = true
select
  schemaname,
  tablename,
  rowsecurity
from pg_tables
where schemaname = 'public'
  and tablename in (
    -- Core (3)
    'profiles','user_preferences','notification_preferences',
    -- Planning (7)
    'goals','goal_milestones','calendar_events','tasks','task_subtasks','reminders','notes',
    -- Habits & Gamification (10)
    'habits','habit_logs','xp_events','activity_logs','user_levels','user_streaks',
    'achievements','user_achievements','challenges','challenge_progress',
    -- Wellness (4)
    'water_logs','water_goals','sleep_logs','meditation_logs',
    -- Cycle Care (2)
    'cycle_settings','period_logs',
    -- Finance (3)
    'transactions','budgets','savings_goals',
    -- Journal (3)
    'journal_entries','mood_logs','gratitude_entries',
    -- Library (4)
    'books','reading_logs','reading_goals','book_highlights',
    -- Vision & Reviews (2)
    'visions','weekly_reviews',
    -- Billing (3)
    'orders','payments','entitlements'
  )
order by tablename;

-- 2. Confirm ZERO public tables have RLS disabled (expected: 0 rows)
select tablename, rowsecurity
from pg_tables
where schemaname = 'public'
  and rowsecurity = false
order by tablename;

-- 3. Confirm every public table has active RLS policies (incl. child FK checks)
select
  tablename,
  policyname,
  cmd,
  qual,
  with_check
from pg_policies
where schemaname = 'public'
order by tablename, policyname;

-- 4. Confirm billing & catalog tables are strictly SELECT-only for anon/authenticated
-- (Expected: ONLY SELECT for authenticated; ZERO INSERT/UPDATE/DELETE/TRUNCATE)
select
  grantee,
  table_name,
  privilege_type
from information_schema.role_table_grants
where table_schema = 'public'
  and grantee in ('authenticated', 'anon')
  and table_name in ('orders', 'payments', 'entitlements', 'achievements', 'challenges')
order by table_name, grantee, privilege_type;

-- 5. Confirm theme CHECK constraints allow all 7 frontend ThemeMode values
select
  conrelid::regclass as table_name,
  conname,
  pg_get_constraintdef(oid) as constraint_def
from pg_constraint
where conname in ('profiles_theme_check', 'user_preferences_theme_check')
order by table_name;

-- 6. Confirm private storage bucket & owner-only storage.objects policies exist
select id, name, public from storage.buckets where id = 'soleil-media';

select policyname, cmd, qual, with_check
from pg_policies
where schemaname = 'storage'
  and tablename = 'objects'
  and policyname like 'soleil_media_%'
order by policyname;

-- 7. Confirm protect_profile_billing_fields trigger exists on public.profiles
select trigger_name, event_manipulation, action_timing
from information_schema.triggers
where event_object_schema = 'public'
  and event_object_table = 'profiles'
order by trigger_name;

-- 8. Confirm child-table parent-ownership checks exist in WITH CHECK policies
select tablename, policyname, with_check
from pg_policies
where schemaname = 'public'
  and tablename in ('task_subtasks', 'habit_logs', 'reading_logs', 'goal_milestones', 'book_highlights')
order by tablename;

-- 9. Optional interactive two-user isolation test (replace UUIDs and uncomment):
-- select set_config('request.jwt.claims', json_build_object('sub', '<USER_A_UUID>', 'role', 'authenticated')::text, true);
-- set local role authenticated;
-- select count(*) from public.period_logs     where user_id = '<USER_B_UUID>'; -- MUST be 0
-- select count(*) from public.cycle_settings  where user_id = '<USER_B_UUID>'; -- MUST be 0
-- select count(*) from public.goals           where user_id = '<USER_B_UUID>'; -- MUST be 0
-- select count(*) from public.journal_entries where user_id = '<USER_B_UUID>'; -- MUST be 0
-- select count(*) from public.transactions    where user_id = '<USER_B_UUID>'; -- MUST be 0
-- update public.profiles set plan_name = 'hacked' where id = '<USER_A_UUID>';  -- plan_name MUST stay unchanged

rollback;
