import React, { useState } from 'react';
import { motion } from 'framer-motion';
import { ArrowRight, CheckCircle2, Loader2, Lock, Mail, User } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { BASE_PRICE_INR, formatINR } from '../config/checkout';

type AuthMode = 'login' | 'signup' | 'reset';

interface AuthPageProps {
  onBackToPricing?: () => void;
}

export const AuthPage: React.FC<AuthPageProps> = ({ onBackToPricing }) => {
  const { signInWithEmail, signUpWithEmail, signInWithGoogle, resetPassword, isConfigured } = useAuth();
  const [mode, setMode] = useState<AuthMode>('login');
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [googleBusy, setGoogleBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setMessage(null);
    setBusy(true);

    try {
      if (mode === 'login') {
        const res = await signInWithEmail(email, password);
        if (res.error) {
          if (/invalid login credentials/i.test(res.error)) {
            setError('No account found or wrong password. New here? Switch to Create Account.');
          } else {
            setError(res.error);
          }
        }
      } else if (mode === 'signup') {
        if (password.length < 6) {
          setError('Please choose a password of at least 6 characters.');
          return;
        }
        const res = await signUpWithEmail(email, password, fullName);
        if (res.error) {
          if (/already registered|already exists/i.test(res.error)) {
            setError('An account with this email already exists. Switch to Sign In instead.');
          } else {
            setError(res.error);
          }
        } else if (res.needsVerification) {
          setMessage('Check your email for a verification link to activate your becoming me. account.');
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

  const handleGoogle = async () => {
    setError(null);
    setGoogleBusy(true);
    try {
      const res = await signInWithGoogle();
      if (res.error) setError(res.error);
    } finally {
      setGoogleBusy(false);
    }
  };

  return (
    <div className="lp-shell min-h-screen flex items-center justify-center p-5 sm:p-8 bg-[#FBF7F0]">
      <motion.div
        initial={{ opacity: 0, y: 16 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.4, ease: [0.22, 1, 0.36, 1] }}
        className="relative w-full max-w-md rounded-[28px] bg-[#FFFDF9] border-2 border-[#1B2238] shadow-[6px_8px_0px_#1B2238] p-7 sm:p-9 text-[#1B2238]"
      >
        {/* Masking tape strip */}
        <div className="tape" />

        {/* Lemon accent dot */}
        <span
          aria-hidden="true"
          className="absolute -top-3 -right-3 w-7 h-7 rounded-full bg-[#F6C84C] border-2 border-[#1B2238] shadow-[2px_2px_0px_#1B2238]"
        />

        <div className="text-center mb-6">
          <span className="font-fraunces text-3xl font-black tracking-tight text-[#1B2238]">
            becoming me<span className="text-[#C84B31]">.</span>
          </span>
          <p className="font-instrument italic text-lg text-[#1B2238]/65 mt-1">
            {mode === 'login'
              ? 'Welcome back to your calm space.'
              : mode === 'signup'
                ? 'Create your 2027 sanctuary.'
                : 'Recover your account access.'}
          </p>
        </div>

        {/* Toggle tabs */}
        {mode !== 'reset' && (
          <div className="grid grid-cols-2 p-1 rounded-full bg-[#F4ECE0] border border-[#1B2238]/12 mb-5">
            <button
              type="button"
              onClick={() => {
                setMode('login');
                setError(null);
                setMessage(null);
              }}
              className={`py-2 rounded-full text-xs font-semibold transition cursor-pointer ${
                mode === 'login'
                  ? 'bg-[#1B2238] text-[#FFFDF9] shadow-sm'
                  : 'text-[#1B2238]/65 hover:text-[#1B2238]'
              }`}
            >
              Sign In
            </button>
            <button
              type="button"
              onClick={() => {
                setMode('signup');
                setError(null);
                setMessage(null);
              }}
              className={`py-2 rounded-full text-xs font-semibold transition cursor-pointer ${
                mode === 'signup'
                  ? 'bg-[#1B2238] text-[#FFFDF9] shadow-sm'
                  : 'text-[#1B2238]/65 hover:text-[#1B2238]'
              }`}
            >
              Create Account
            </button>
          </div>
        )}

        {!isConfigured && (
          <div className="mb-4 p-3 rounded-xl bg-[#F6C84C]/25 border border-[#1B2238]/15 text-xs text-[#1B2238] leading-relaxed">
            <strong>Supabase not configured yet.</strong> Add{' '}
            <code className="px-1 rounded bg-white/80">VITE_SUPABASE_URL</code> and{' '}
            <code className="px-1 rounded bg-white/80">VITE_SUPABASE_ANON_KEY</code> to your{' '}
            <code className="px-1 rounded bg-white/80">.env</code> file.
          </div>
        )}

        {error && (
          <div className="mb-4 p-3 rounded-xl bg-[#C84B31]/10 border border-[#C84B31]/30 text-xs font-medium text-[#9E2D1E] leading-relaxed">
            <span>{error}</span>
            {mode === 'login' && /switch to create account/i.test(error) && (
              <button
                type="button"
                onClick={() => {
                  setMode('signup');
                  setError(null);
                  setMessage(null);
                }}
                className="ml-1.5 underline font-semibold text-[#C84B31] cursor-pointer"
              >
                Create Account →
              </button>
            )}
          </div>
        )}

        {message && (
          <div className="mb-4 p-3 rounded-xl bg-[#4A5D4E]/12 border border-[#4A5D4E]/30 text-xs font-medium text-[#37473B] flex items-start gap-2">
            <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5 text-[#4A5D4E]" />
            <span>{message}</span>
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-3.5">
          {mode === 'signup' && (
            <div>
              <label className="block text-[11px] font-semibold uppercase tracking-wider text-[#1B2238]/65 mb-1">
                Full Name
              </label>
              <div className="relative">
                <User className="w-4 h-4 text-[#1B2238]/40 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  type="text"
                  required
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  placeholder="Your full name"
                  className="w-full h-11 pl-10 pr-3.5 rounded-xl bg-[#FBF7F0] border border-[#1B2238]/20 text-sm text-[#1B2238] placeholder:text-[#1B2238]/40 focus:outline-none focus:border-[#C84B31] focus:ring-2 focus:ring-[#C84B31]/15"
                />
              </div>
            </div>
          )}

          <div>
            <label className="block text-[11px] font-semibold uppercase tracking-wider text-[#1B2238]/65 mb-1">
              Email Address
            </label>
            <div className="relative">
              <Mail className="w-4 h-4 text-[#1B2238]/40 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="you@example.com"
                className="w-full h-11 pl-10 pr-3.5 rounded-xl bg-[#FBF7F0] border border-[#1B2238]/20 text-sm text-[#1B2238] placeholder:text-[#1B2238]/40 focus:outline-none focus:border-[#C84B31] focus:ring-2 focus:ring-[#C84B31]/15"
              />
            </div>
          </div>

          {mode !== 'reset' && (
            <div>
              <div className="flex items-center justify-between mb-1">
                <label className="text-[11px] font-semibold uppercase tracking-wider text-[#1B2238]/65">
                  Password
                </label>
                {mode === 'login' && (
                  <button
                    type="button"
                    onClick={() => {
                      setMode('reset');
                      setError(null);
                      setMessage(null);
                    }}
                    className="text-[11px] font-medium text-[#C84B31] hover:underline cursor-pointer"
                  >
                    Forgot?
                  </button>
                )}
              </div>
              <div className="relative">
                <Lock className="w-4 h-4 text-[#1B2238]/40 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  type="password"
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="••••••••"
                  className="w-full h-11 pl-10 pr-3.5 rounded-xl bg-[#FBF7F0] border border-[#1B2238]/20 text-sm text-[#1B2238] placeholder:text-[#1B2238]/40 focus:outline-none focus:border-[#C84B31] focus:ring-2 focus:ring-[#C84B31]/15"
                />
              </div>
            </div>
          )}

          <button
            type="submit"
            disabled={busy || !isConfigured}
            className="hard-shadow w-full mt-2 inline-flex items-center justify-center gap-2 rounded-full bg-[#F6C84C] hover:bg-[#f2be32] border-2 border-[#1B2238] text-[#1B2238] font-fraunces font-bold text-base py-3.5 cursor-pointer disabled:opacity-55"
          >
            {busy ? (
              <>
                <Loader2 className="w-4 h-4 animate-spin" />
                Please wait...
              </>
            ) : (
              <>
                {mode === 'login'
                  ? 'Sign In'
                  : mode === 'signup'
                    ? 'Create Account'
                    : 'Send Reset Link'}
                <ArrowRight className="w-4 h-4" />
              </>
            )}
          </button>
        </form>

        {mode === 'reset' && (
          <button
            type="button"
            onClick={() => {
              setMode('login');
              setError(null);
              setMessage(null);
            }}
            className="w-full mt-3 text-center text-xs font-medium text-[#1B2238]/65 hover:text-[#1B2238] cursor-pointer"
          >
            ← Back to Sign In
          </button>
        )}

        {mode !== 'reset' && isConfigured && (
          <>
            <div className="my-5 flex items-center gap-3 text-[11px] text-[#1B2238]/40">
              <span className="flex-1 h-px bg-[#1B2238]/12" />
              <span>or</span>
              <span className="flex-1 h-px bg-[#1B2238]/12" />
            </div>

            <button
              type="button"
              onClick={handleGoogle}
              disabled={googleBusy}
              className="w-full h-11 rounded-full bg-[#FFFDF9] border border-[#1B2238]/25 hover:bg-[#F4ECE0] text-xs font-semibold text-[#1B2238] inline-flex items-center justify-center gap-2 transition cursor-pointer disabled:opacity-60"
            >
              {googleBusy ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : (
                <svg className="w-4 h-4" viewBox="0 0 24 24" aria-hidden="true">
                  <path
                    fill="#EA4335"
                    d="M12 10.2v3.9h5.5c-.2 1.3-1.5 3.9-5.5 3.9-3.3 0-6-2.7-6-6s2.7-6 6-6c1.9 0 3.1.8 3.8 1.5l2.6-2.5C16.7 3.4 14.6 2.5 12 2.5 6.8 2.5 2.5 6.8 2.5 12S6.8 21.5 12 21.5c6.9 0 9.1-4.8 9.1-7.3 0-.5-.1-.9-.1-1.3H12z"
                  />
                </svg>
              )}
              Continue with Google
            </button>
          </>
        )}

        <p className="mt-6 pt-5 border-t border-dashed border-[#1B2238]/15 text-center text-xs text-[#1B2238]/65 leading-relaxed">
          Create your free account to get started, then unlock full access with a one-time{' '}
          <button
            type="button"
            onClick={onBackToPricing}
            className="font-semibold text-[#C84B31] hover:underline cursor-pointer"
          >
            {formatINR(BASE_PRICE_INR)} pass
          </button>
          .
        </p>
      </motion.div>
    </div>
  );
};
