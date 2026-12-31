import React, { useRef, useState } from 'react';
import { Download, Upload, Database, CheckCircle2, LogOut, Sparkles, CalendarHeart, Trash2, AlertTriangle } from 'lucide-react';
import { useApp } from '../context/AppContext';
import { useAuth } from '../context/AuthContext';
import { startRazorpayCheckout } from '../services/razorpay';
import { isSupabaseConfigured } from '../services/supabase';
import { BRAND_CONFIG } from '../config/brand';
import { BASE_PRICE_INR, formatINR } from '../config/checkout';
import type { CurrencyCode, ThemeMode, UserProfile } from '../types';
import { cn } from '../utils/cn';
import { PageHeroBanner } from '../components/ui/PageHeroBanner';
import { ConfirmDialog } from '../components/ui/ConfirmDialog';

export const SettingsPage: React.FC = () => {
  const { state, updateProfile, updateCycleSettings, deleteAllCycleData, importData, resetAllData, notify } = useApp();
  const { user, hasAccess, refreshProfile, signOut } = useAuth();
  const { profile } = state;
  const fileRef = useRef<HTMLInputElement>(null);
  const [upgrading, setUpgrading] = useState(false);
  const [resetOpen, setResetOpen] = useState(false);
  const [resetting, setResetting] = useState(false);

  const handleConfirmReset = async () => {
    if (resetting) return;
    setResetting(true);
    try {
      const ok = await resetAllData();
      if (ok) setResetOpen(false);
    } finally {
      setResetting(false);
    }
  };

  const handleUpgrade = async () => {
    if (upgrading) return;
    setUpgrading(true);
    try {
      const res = await startRazorpayCheckout('lifetime_2027', profile.email, profile.firstName, refreshProfile);
      notify(res.success ? 'Access unlocked' : 'Checkout notice', res.message, res.success ? 'success' : 'info');
    } finally {
      setUpgrading(false);
    }
  };

  const exportJSON = () => {
    const blob = new Blob([JSON.stringify(state, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `becoming-me-backup-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
    notify('Backup exported', 'Saved as JSON file.');
  };

  const handleImport = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const parsed = JSON.parse(String(reader.result));
        if (parsed && parsed.profile && Array.isArray(parsed.tasks)) {
          importData(parsed);
        } else {
          notify('Invalid backup file', 'Please select a valid Becoming Me JSON export.', 'error');
        }
      } catch {
        notify('Import failed', 'Could not read JSON file.', 'error');
      }
    };
    reader.readAsText(file);
    e.target.value = '';
  };

  const toggleNotif = (key: keyof UserProfile['notifications']) => {
    updateProfile({
      notifications: { ...profile.notifications, [key]: !profile.notifications[key] },
    });
  };

  return (
    <div className="min-h-screen paper-texture p-5 sm:p-8 lg:p-10 space-y-6 max-w-4xl">
      <PageHeroBanner
        eyebrow="Personalization & Data"
        title="Settings"
        scriptLine="Tailor your sanctuary to feel like home."
        imageSrc="/images/sidebar-dome.jpg"
        accentColor="#C94F32"
      />

      {/* Profile */}
      <section className="editorial-panel p-6 space-y-4">
        <h2 className="font-editorial text-2xl font-semibold">Profile</h2>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className="block text-xs font-medium text-[#5E594D] mb-1">First name (used in greeting)</label>
            <input
              type="text"
              value={profile.firstName}
              onChange={(e) => updateProfile({ firstName: e.target.value })}
              className="w-full px-3.5 py-2 text-sm editorial-input"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-[#5E594D] mb-1">Email</label>
            <input
              type="email"
              value={profile.email}
              onChange={(e) => updateProfile({ email: e.target.value })}
              className="w-full px-3.5 py-2 text-sm editorial-input"
            />
          </div>
        </div>
      </section>

      {/* Preferences */}
      <section className="editorial-panel p-6 space-y-4">
        <h2 className="font-editorial text-2xl font-semibold">Preferences</h2>
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <div>
            <label className="block text-xs font-medium text-[#5E594D] mb-1">Currency</label>
            <select
              value={profile.currency}
              onChange={(e) => updateProfile({ currency: e.target.value as CurrencyCode })}
              className="w-full px-3 py-2 text-sm editorial-input"
            >
              <option value="INR">INR (₹)</option>
              <option value="USD">USD ($)</option>
              <option value="EUR">EUR (€)</option>
              <option value="GBP">GBP (£)</option>
            </select>
          </div>
          <div>
            <label className="block text-xs font-medium text-[#5E594D] mb-1">Week starts on</label>
            <select
              value={profile.weekStart}
              onChange={(e) => updateProfile({ weekStart: e.target.value as 'monday' | 'sunday' })}
              className="w-full px-3 py-2 text-sm editorial-input"
            >
              <option value="monday">Monday</option>
              <option value="sunday">Sunday</option>
            </select>
          </div>
          <div>
            <label className="block text-xs font-medium text-[#5E594D] mb-1">Timezone</label>
            <input
              type="text"
              value={profile.timezone}
              onChange={(e) => updateProfile({ timezone: e.target.value })}
              className="w-full px-3 py-2 text-sm editorial-input"
            />
          </div>
        </div>

        {/* Trio-Color Swatch Theme Picker matching reference */}
        <div>
          <label className="block text-xs font-medium text-[#5E594D] mb-2.5">Atmosphere Theme</label>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            {([
              ['cream', 'Mocha Cream', 'Sunday coffee', ['#F8F0E2', '#C94F32', '#7D5A44']],
              ['sage', 'Sage Morning', 'Windows open', ['#E8EFE6', '#54745A', '#97B89B']],
              ['blush', 'Blush', 'Golden hour', ['#F5EAE7', '#C9687A', '#E8B8B0']],
              ['paper', 'Warm Paper', 'Sunlit stationery', ['#EFE0C9', '#C94F32', '#D4A84D']],
            ] as [ThemeMode, string, string, string[]][]).map(([mode, label, desc, [c1, c2, c3]]) => (
              <button
                key={mode}
                onClick={() => updateProfile({ theme: mode })}
                className={cn(
                  'flex items-center gap-3.5 px-4 py-3 rounded-[18px] text-left border transition-all',
                  profile.theme === mode
                    ? 'border-[#C94F32] bg-[#C94F32]/8 shadow-sm ring-2 ring-[#C94F32]/18'
                    : 'border-[#292A24]/14 bg-[#FBF5EA]/70 hover:border-[#292A24]/28'
                )}
              >
                <svg viewBox="0 0 36 36" className="w-9 h-9 shrink-0 rounded-full border border-[#292A24]/12 overflow-hidden">
                  <path d="M18 18 L18 0 A18 18 0 0 1 33.6 27 Z" fill={c1} />
                  <path d="M18 18 L33.6 27 A18 18 0 0 1 2.4 27 Z" fill={c2} />
                  <path d="M18 18 L2.4 27 A18 18 0 0 1 18 0 Z" fill={c3} />
                </svg>
                <div className="min-w-0">
                  <p className="text-sm font-semibold text-[#292A24] leading-tight truncate">{label}</p>
                  <p className="text-[11px] text-[#7E786B] truncate">{desc}</p>
                </div>
              </button>
            ))}
          </div>
        </div>
      </section>

      {/* Notifications */}
      <section className="editorial-panel p-6 space-y-3">
        <h2 className="font-editorial text-2xl font-semibold">Notifications</h2>
        {([
          ['morningBrief', 'Morning brief & top 3 focus reminder'],
          ['habitReminders', 'Gentle daily habit check-ins'],
          ['eventAlerts', 'Upcoming calendar event alerts'],
          ['weeklyReviewPrompt', 'Sunday evening weekly review invitation'],
        ] as [keyof UserProfile['notifications'], string][]).map(([key, label]) => (
          <label key={key} className="flex items-center justify-between py-2 border-b border-[#292A24]/8 last:border-0 cursor-pointer">
            <span className="text-sm text-[#292A24]">{label}</span>
            <input
              type="checkbox"
              checked={profile.notifications[key]}
              onChange={() => toggleNotif(key)}
              className="w-4 h-4 accent-[#C94F32]"
            />
          </label>
        ))}
      </section>

      {/* Cycle Care (Optional & Private) */}
      <section className="editorial-panel p-6 space-y-4">
        <div className="flex items-start justify-between gap-4">
          <div className="flex items-start gap-2.5">
            <span className="mt-0.5 inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-[#F7E7EA] text-[#9C4A58]">
              <CalendarHeart className="h-4 w-4" />
            </span>
            <div>
              <h2 className="font-editorial text-2xl font-semibold leading-none">Cycle Care (Optional)</h2>
              <p className="text-xs text-[#5E594D] mt-1">
                Show the private menstrual cycle tracking card on Home & Wellness and subtle period markers on Calendar. Never inferred automatically.
              </p>
            </div>
          </div>
          <label className="relative inline-flex shrink-0 cursor-pointer items-center">
            <input
              type="checkbox"
              checked={state.cycleSettings.enabled}
              onChange={(e) => {
                updateCycleSettings({ enabled: e.target.checked });
                notify(
                  e.target.checked ? 'Cycle Care enabled' : 'Cycle Care hidden',
                  e.target.checked
                    ? 'The Cycle Care card now appears on Home and Wellness.'
                    : 'Your logged entries remain private unless you delete them.'
                );
              }}
              className="peer sr-only"
            />
            <div className="h-6 w-11 rounded-full bg-[#DED4C7] transition peer-checked:bg-[#9C4A58] after:absolute after:left-0.5 after:top-0.5 after:h-5 after:w-5 after:rounded-full after:bg-white after:shadow-sm after:transition-all peer-checked:after:translate-x-5" />
          </label>
        </div>

        {state.cycleSettings.enabled && (
          <div className="space-y-4 border-t border-[#292A24]/10 pt-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-medium text-[#5E594D] mb-1">Typical cycle length (days)</label>
                <input
                  type="number"
                  min={15}
                  max={60}
                  value={state.cycleSettings.averageCycleLength}
                  onChange={(e) => {
                    const val = Math.min(60, Math.max(15, parseInt(e.target.value, 10) || 28));
                    updateCycleSettings({ averageCycleLength: val });
                  }}
                  className="w-full px-3 py-2 text-sm editorial-input"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-[#5E594D] mb-1">Typical period length (days)</label>
                <input
                  type="number"
                  min={1}
                  max={14}
                  value={state.cycleSettings.averagePeriodLength}
                  onChange={(e) => {
                    const val = Math.min(14, Math.max(1, parseInt(e.target.value, 10) || 5));
                    updateCycleSettings({ averagePeriodLength: val });
                  }}
                  className="w-full px-3 py-2 text-sm editorial-input"
                />
              </div>
            </div>
            <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
              <p className="text-[11px] text-[#7E786B]">
                Cycle records are private to your account under strict Row Level Security and are never shared or used as medical advice.
              </p>
              <button
                type="button"
                onClick={() => {
                  if (window.confirm('Delete all logged period entries and disable Cycle Care? This cannot be undone.')) {
                    deleteAllCycleData();
                  }
                }}
                className="inline-flex items-center gap-1.5 rounded-full border border-[#DEC9CC] px-3 py-1.5 text-xs font-medium text-[#9C4A58] hover:bg-[#F7E7EA]"
              >
                <Trash2 className="h-3.5 w-3.5" />
                Delete all cycle data
              </button>
            </div>
          </div>
        )}
      </section>

      {/* Cloud & Subscription */}
      <section className="editorial-panel-warm p-6 space-y-3">
        <div className="flex items-center justify-between flex-wrap gap-2">
          <div className="flex items-center gap-2.5">
            <Database className="w-5 h-5 text-[#54745A]" />
            <div>
              <h2 className="font-editorial text-2xl font-semibold leading-none">Sync & Plan</h2>
              <p className="text-xs text-[#5E594D] mt-1">
                {BRAND_CONFIG.wordmark}. v{BRAND_CONFIG.version} · {profile.planName}
              </p>
            </div>
          </div>
          <span className="inline-flex items-center gap-1.5 text-xs font-medium px-3 py-1 rounded-full bg-[#FBF5EA] border border-[#292A24]/14">
            <CheckCircle2 className="w-3.5 h-3.5 text-[#54745A]" />
            {isSupabaseConfigured ? 'Cloud synced (Supabase RLS)' : 'Supabase required'}
          </span>
        </div>
        <p className="text-xs text-[#5E594D] leading-relaxed">
          {user ? (
            <>Signed in as <strong>{user.email}</strong>. Your records are stored privately in PostgreSQL protected by Row Level Security.</>
          ) : (
            <>Please configure Supabase to connect your private multi-user account.</>
          )}
        </p>
        <div className="flex flex-wrap items-center gap-2.5 pt-1">
          {hasAccess ? (
            <span className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-[#54745A]/15 text-[#3C5541] text-xs font-medium">
              <CheckCircle2 className="w-3.5 h-3.5" /> Lifetime 2027 Access Active
            </span>
          ) : (
            <button
              onClick={handleUpgrade}
              disabled={upgrading}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-[#C94F32] text-[#FBF5EA] text-xs font-medium hover:bg-[#AE4127] disabled:opacity-60"
            >
              <Sparkles className="w-3.5 h-3.5" /> {upgrading ? 'Opening Checkout...' : `Unlock Lifetime 2027 (${formatINR(BASE_PRICE_INR)})`}
            </button>
          )}
          <button
            onClick={() => signOut()}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full border border-[#292A24]/20 text-xs font-medium hover:bg-[#292A24]/6"
          >
            <LogOut className="w-3.5 h-3.5" /> Sign Out
          </button>
        </div>
      </section>

      {/* Data Export / Import */}
      <section className="editorial-panel p-6 flex flex-wrap items-center gap-3">
        <button
          onClick={exportJSON}
          className="inline-flex items-center gap-2 px-4 py-2 rounded-full bg-[#292A24] text-[#F8F0E2] text-xs font-medium hover:bg-[#C94F32] transition-colors"
        >
          <Download className="w-3.5 h-3.5" /> Export Backup (JSON)
        </button>
        <button
          onClick={() => fileRef.current?.click()}
          className="inline-flex items-center gap-2 px-4 py-2 rounded-full border border-[#292A24]/20 text-xs font-medium hover:bg-[#EAD7BC]/40"
        >
          <Upload className="w-3.5 h-3.5" /> Import Backup
        </button>
        <input ref={fileRef} type="file" accept="application/json" onChange={handleImport} className="hidden" />
      </section>

      {/* Danger Zone */}
      <section className="editorial-panel p-6 border-[#D94B37]/30 bg-[#FDF4F2]/80 space-y-3">
        <div className="flex items-start gap-2.5">
          <span className="mt-0.5 inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-[#D94B37]/12 text-[#D94B37]">
            <AlertTriangle className="h-4 w-4" />
          </span>
          <div>
            <h2 className="font-editorial text-2xl font-semibold text-[#9E2D1E] leading-none">
              Danger Zone
            </h2>
            <p className="text-xs text-[#5E594D] mt-1.5 leading-relaxed">
              Permanently erase all tasks, habits, events, birthdays, water/sleep/cycle logs, finance records,
              journal entries, vision boards, notes, books/highlights, and reviews. Your account, login session,
              email, and paid access stay completely intact.
            </p>
          </div>
        </div>
        <div className="pt-1">
          <button
            type="button"
            disabled={resetting}
            onClick={() => setResetOpen(true)}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-full bg-[#D94B37] text-white text-xs font-medium hover:bg-[#B83B29] transition-colors disabled:opacity-60 disabled:cursor-not-allowed"
          >
            <Trash2 className="w-3.5 h-3.5" />
            {resetting ? 'Resetting...' : 'Reset All Data'}
          </button>
        </div>
      </section>

      <ConfirmDialog
        open={resetOpen}
        title="Reset all planner data?"
        message="This will permanently delete all tasks, habits, events, birthdays, .ics imports, water/sleep/cycle logs, finance budgets/goals/transactions, journal entries, Polaroid photos metadata, vision boards, notes, books/highlights, and weekly/monthly reviews. Your account, login session, and paid access will remain intact."
        confirmLabel="Reset All Data"
        requiredConfirmText="RESET"
        loading={resetting}
        onConfirm={handleConfirmReset}
        onCancel={() => {
          if (!resetting) setResetOpen(false);
        }}
      />
    </div>
  );
};
