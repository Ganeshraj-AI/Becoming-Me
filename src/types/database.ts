/**
 * Typed Database Schema Reference matching Supabase PostgreSQL tables.
 * Keep synchronized with supabase/schema.sql and supabase/migrations/*.sql.
 */

export interface DbTables {
  profiles: {
    id: string;
    email: string | null;
    first_name: string;
    last_name: string;
    initials: string;
    avatar_url: string | null;
    timezone: string;
    week_start: 'monday' | 'sunday';
    date_format: string;
    currency: 'INR' | 'USD' | 'EUR' | 'GBP';
    theme: 'cream' | 'paper' | 'sage' | 'blush' | 'evening' | 'plum' | 'midnight';
    daily_reading_goal_pages: number;
    notifications: Record<string, boolean>;
    custom_reflections: string[];
    onboarding_completed: boolean;
    plan_name: string;
    created_at: string;
    updated_at: string;
  };
  user_preferences: {
    user_id: string;
    timezone: string;
    week_start: 'monday' | 'sunday';
    date_format: string;
    currency: 'INR' | 'USD' | 'EUR' | 'GBP';
    theme: 'cream' | 'paper' | 'sage' | 'blush' | 'evening' | 'plum' | 'midnight';
    accent_color: string;
    reduced_motion: boolean;
    font_scale: 'compact' | 'default' | 'relaxed';
    updated_at: string;
  };
  user_levels: {
    user_id: string;
    total_xp: number;
    current_level: number;
    updated_at: string;
  };
  user_streaks: {
    user_id: string;
    current_streak: number;
    longest_streak: number;
    last_active_date: string | null;
    updated_at: string;
  };
  xp_events: {
    id: string;
    user_id: string;
    event_key: string;
    source_type: string;
    source_id: string;
    xp_amount: number;
    label: string;
    occurred_on: string;
    created_at: string;
  };
  water_logs: {
    id: string;
    user_id: string;
    log_date: string;
    amount_ml: number;
    created_at: string;
  };
  water_goals: {
    user_id: string;
    daily_target_ml: number;
    glass_size_ml: number;
    updated_at: string;
  };
  sleep_logs: {
    id: string;
    user_id: string;
    log_date: string;
    bed_time: string;
    wake_time: string;
    duration_minutes: number;
    quality: number;
    created_at: string;
  };
  meditation_logs: {
    id: string;
    user_id: string;
    log_date: string;
    duration_minutes: number;
    pattern: string;
    completed_cycles: number;
    created_at: string;
  };
  mood_logs: {
    id: string;
    user_id: string;
    log_date: string;
    mood: 'radiant' | 'calm' | 'content' | 'reflective' | 'tired' | 'stressed';
    intensity: number;
    note: string | null;
    created_at: string;
  };
  gratitude_entries: {
    id: string;
    user_id: string;
    entry_date: string;
    item_text: string;
    created_at: string;
  };
  book_highlights: {
    id: string;
    user_id: string;
    book_id: string;
    page: number | null;
    quote_text: string;
    note: string | null;
    created_at: string;
  };
  reminders: {
    id: string;
    user_id: string;
    title: string;
    remind_at: string;
    source_type: 'task' | 'event' | 'habit' | 'water' | 'journal' | 'custom' | null;
    source_id: string | null;
    delivered: boolean;
    created_at: string;
  };
  cycle_settings: {
    user_id: string;
    enabled: boolean;
    average_cycle_length: number;
    average_period_length: number;
    manual_next_period_date: string | null;
    updated_at: string;
  };
  period_logs: {
    id: string;
    user_id: string;
    start_date: string;
    end_date: string | null;
    flow_intensity: 'spotting' | 'light' | 'medium' | 'heavy' | null;
    symptoms: string[];
    notes: string | null;
    created_at: string;
    updated_at: string;
  };
}
