import React, { useState } from 'react';
import { motion } from 'framer-motion';
import { ArrowRight, CheckCircle2, Mail, Lock, User } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { BRAND_CONFIG } from '../config/brand';

type AuthMode = 'login' | 'signup' | 'reset';

export const AuthPage: React.FC = () => {
  const { signIn, signUp, resetPassword, isConfigured } = useAuth();
  const [mode, setMode] = useState<AuthMode>('login');
  const [firstName, setFirstName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setMessage(null);
    setBusy(true);

    try {
      if (mode === 'login') {
        const res = await signIn(email, password);
        if (res.error) setError(res.error);
      } else if (mode === 'signup') {
        if (password.length < 6) {
          setError('Please choose a password of at least 6 characters.');
          return;
        }
        const res = await signUp(email, password, firstName);
        if (res.error) {
          setError(res.error);
        } else if (res.needsVerification) {
          setMessage('Check your email for a verification link to activate your Becoming Me space.');
        }
      } else {
        const res = await resetPassword(email);
        if (res.error) setError(res.error);
        else setMessage('Password reset instructions have been sent to your email.');
      }
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="min-h-screen grid grid-cols-1 lg:grid-cols-12 paper-texture">
      {/* Left Editorial Artwork Column */}
      <div className="hidden lg:flex lg:col-span-6 relative overflow-hidden flex-col justify-between p-12 border-r border-[#292A24]/12 bg-[#F2E6D3]">
        <img
          src="/images/hero-coast.jpg"
          alt="Amalfi Coast editorial illustration"
          className="absolute inset-0 w-full h-full object-cover object-right opacity-95"
        />
        <div className="absolute inset-0 bg-gradient-to-t from-[#292A24]/55 via-transparent to-[#F8F0E2]/70" />

        <div className="relative z-10">
          <span className="font-editorial text-4xl font-bold text-[#292A24]">
            {BRAND_CONFIG.wordmark}
            <span className="text-[#C94F32]">{BRAND_CONFIG.punctuation}</span>
          </span>
        </div>

        <div className="relative z-10 max-w-md text-[#FBF5EA]">
          <p className="font-cormorant italic text-2xl mb-2 opacity-95">
            {BRAND_CONFIG.tagline}
          </p>
          <h1 className="font-editorial text-5xl font-bold leading-[1.02]">
            Grow gently.
            <br />
            Live intentionally.
          </h1>
          <p className="text-sm text-[#F8F0E2]/85 mt-4 leading-relaxed">
            Your private, multi-device sanctuary for tasks, habits, calendar blocks, finances, journal reflections, books, and life goals.
          </p>
        </div>
      </div>

      {/* Right Authentication Form Column */}
      <div className="lg:col-span-6 flex items-center justify-center p-6 sm:p-10">
        <motion.div
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          className="w-full max-w-md editorial-panel p-7 sm:p-9 space-y-6"
        >
          <div className="lg:hidden mb-2">
            <span className="font-editorial text-3xl font-bold text-[#292A24]">
              {BRAND_CONFIG.wordmark}
              <span className="text-[#C94F32]">{BRAND_CONFIG.punctuation}</span>
            </span>
          </div>

          <div>
            <p className="text-[11px] font-medium uppercase tracking-[0.14em] text-[#C94F32] mb-1">
              {mode === 'login' ? 'Welcome Back' : mode === 'signup' ? 'Begin Your Sanctuary' : 'Account Recovery'}
            </p>
            <h2 className="font-editorial text-3xl sm:text-4xl font-bold text-[#292A24] leading-tight">
              {mode === 'login' && 'Sign in to becoming me.'}
              {mode === 'signup' && 'Create your account.'}
              {mode === 'reset' && 'Reset password.'}
            </h2>
          </div>

          {!isConfigured && (
            <div className="p-3.5 rounded-xl bg-[#E9D39D]/45 border border-[#C28D28]/30 text-xs text-[#292A24] leading-relaxed">
              <strong className="font-semibold">Supabase credentials not set yet.</strong> Add{' '}
              <code className="px-1 rounded bg-[#292A24]/10">VITE_SUPABASE_URL</code> and{' '}
              <code className="px-1 rounded bg-[#292A24]/10">VITE_SUPABASE_ANON_KEY</code> to enable live multi-user accounts.
            </div>
          )}

          {error && (
            <div className="p-3 rounded-xl bg-[#D94B37]/12 border border-[#D94B37]/30 text-xs text-[#9E2D1E]">
              {error}
            </div>
          )}

          {message && (
            <div className="p-3 rounded-xl bg-[#54745A]/15 border border-[#54745A]/30 text-xs text-[#2E4633] flex items-start gap-2">
              <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" />
              <span>{message}</span>
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-4">
            {mode === 'signup' && (
              <div>
                <label className="block text-xs font-medium text-[#5E594D] mb-1.5">First name</label>
                <div className="relative">
                  <User className="w-4 h-4 text-[#7E786B] absolute left-3.5 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    value={firstName}
                    onChange={(e) => setFirstName(e.target.value)}
                    placeholder="e.g. Meera"
                    className="w-full pl-10 pr-4 py-2.5 text-sm editorial-input"
                    required
                  />
                </div>
              </div>
            )}

            <div>
              <label className="block text-xs font-medium text-[#5E594D] mb-1.5">Email address</label>
              <div className="relative">
                <Mail className="w-4 h-4 text-[#7E786B] absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="you@example.com"
                  className="w-full pl-10 pr-4 py-2.5 text-sm editorial-input"
                  required
                />
              </div>
            </div>

            {mode !== 'reset' && (
              <div>
                <label className="block text-xs font-medium text-[#5E594D] mb-1.5">Password</label>
                <div className="relative">
                  <Lock className="w-4 h-4 text-[#7E786B] absolute left-3.5 top-1/2 -translate-y-1/2" />
                  <input
                    type="password"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="••••••••"
                    className="w-full pl-10 pr-4 py-2.5 text-sm editorial-input"
                    required
                  />
                </div>
              </div>
            )}

            <button
              type="submit"
              disabled={busy || !isConfigured}
              className="w-full py-3 rounded-full bg-[#C94F32] text-[#FBF5EA] text-sm font-medium hover:bg-[#AE4127] disabled:opacity-55 transition-colors inline-flex items-center justify-center gap-2"
            >
              {busy ? 'Please wait...' : mode === 'login' ? 'Sign In' : mode === 'signup' ? 'Create Account' : 'Send Reset Link'}
              <ArrowRight className="w-4 h-4" />
            </button>
          </form>

          <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-[#5E594D] pt-2 border-t border-[#292A24]/10">
            {mode === 'login' ? (
              <>
                <button onClick={() => setMode('signup')} className="hover:text-[#C94F32] font-medium">
                  Need an account? Sign up
                </button>
                <button onClick={() => setMode('reset')} className="hover:text-[#292A24]">
                  Forgot password?
                </button>
              </>
            ) : (
              <button onClick={() => setMode('login')} className="hover:text-[#C94F32] font-medium">
                ← Back to sign in
              </button>
            )}
          </div>

        </motion.div>
      </div>
    </div>
  );
};
