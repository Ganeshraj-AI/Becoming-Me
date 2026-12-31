import React, { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react';
import type { Session, User } from '@supabase/supabase-js';
import { isSupabaseConfigured, supabase } from '../lib/supabase';
import type { UserProfile } from '../types/auth';

interface AuthContextValue {
  session: Session | null;
  user: User | null;
  profile: UserProfile | null;
  hasAccess: boolean;
  loading: boolean;
  isConfigured: boolean;
  signUp: (email: string, password: string, fullName: string) => Promise<{ error: string | null; needsVerification: boolean }>;
  signIn: (email: string, password: string) => Promise<{ error: string | null }>;
  signUpWithEmail: (email: string, password: string, fullName: string) => Promise<{ error: string | null; needsVerification: boolean }>;
  signInWithEmail: (email: string, password: string) => Promise<{ error: string | null }>;
  signInWithGoogle: () => Promise<{ error: string | null }>;
  signOut: () => Promise<void>;
  refreshProfile: () => Promise<UserProfile | null>;
  resetPassword: (email: string) => Promise<{ error: string | null }>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [session, setSession] = useState<Session | null>(null);
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [loading, setLoading] = useState<boolean>(isSupabaseConfigured);
  const activeUserIdRef = useRef<string | null>(null);

  const fetchProfile = useCallback(async (userId: string): Promise<UserProfile | null> => {
    if (!supabase) return null;
    try {
      const { data, error } = await supabase
        .from('profiles')
        .select(
          'id, email, full_name, has_purchased, plan_type, purchase_status, amount_paid, coupon_used, razorpay_payment_id, razorpay_order_id, purchased_at, created_at, updated_at'
        )
        .eq('id', userId)
        .maybeSingle();

      if (error) {
        console.warn('[AuthContext] Could not fetch profile:', error.message);
        setProfile((prev) => (prev?.id === userId ? prev : null));
        return null;
      }

      const typedProfile = (data as UserProfile | null) ?? null;
      setProfile(typedProfile);
      return typedProfile;
    } catch (err) {
      console.warn('[AuthContext] Unexpected error fetching profile:', err);
      setProfile((prev) => (prev?.id === userId ? prev : null));
      return null;
    }
  }, []);

  useEffect(() => {
    if (!isSupabaseConfigured || !supabase) {
      setLoading(false);
      return;
    }

    let active = true;

    supabase.auth.getSession().then(async ({ data }) => {
      if (!active) return;
      const nextSession = data.session;
      const nextUserId = nextSession?.user?.id ?? null;
      activeUserIdRef.current = nextUserId;
      setSession(nextSession);
      if (nextUserId) {
        await fetchProfile(nextUserId);
      } else {
        setProfile(null);
      }
      if (active) setLoading(false);
    });

    const { data: listener } = supabase.auth.onAuthStateChange((_event, nextSession) => {
      const nextUserId = nextSession?.user?.id ?? null;
      const prevUserId = activeUserIdRef.current;
      activeUserIdRef.current = nextUserId;
      setSession(nextSession);

      if (nextUserId) {
        if (nextUserId !== prevUserId) {
          setLoading(true);
          void fetchProfile(nextUserId).finally(() => {
            if (active) setLoading(false);
          });
        }
      } else {
        setProfile(null);
        setLoading(false);
        try {
          localStorage.removeItem('soleil_planner_state_v1');
        } catch {
          // ignore
        }
      }
    });

    return () => {
      active = false;
      listener.subscription.unsubscribe();
    };
  }, [fetchProfile]);

  const refreshProfile = useCallback(async (): Promise<UserProfile | null> => {
    const userId = session?.user?.id;
    if (!userId) return null;
    return fetchProfile(userId);
  }, [fetchProfile, session?.user?.id]);

  const signUpWithEmail = useCallback(async (email: string, password: string, fullName: string) => {
    if (!supabase) return { error: 'Supabase is not configured.', needsVerification: false };
    const cleanName = fullName.trim() || 'Friend';
    const firstName = cleanName.split(/\s+/)[0] || 'Friend';
    const { data, error } = await supabase.auth.signUp({
      email: email.trim(),
      password,
      options: {
        emailRedirectTo: window.location.origin,
        data: {
          full_name: cleanName,
          first_name: firstName,
        },
      },
    });
    if (error) return { error: error.message, needsVerification: false };
    if (data.session?.user?.id) {
      await fetchProfile(data.session.user.id);
    }
    return { error: null, needsVerification: !data.session };
  }, [fetchProfile]);

  const signInWithEmail = useCallback(async (email: string, password: string) => {
    if (!supabase) return { error: 'Supabase is not configured.' };
    const { data, error } = await supabase.auth.signInWithPassword({
      email: email.trim(),
      password,
    });
    if (error) return { error: error.message };
    if (data.user?.id) {
      await fetchProfile(data.user.id);
    }
    return { error: null };
  }, [fetchProfile]);

  const signInWithGoogle = useCallback(async () => {
    if (!supabase) return { error: 'Supabase is not configured.' };
    const { error } = await supabase.auth.signInWithOAuth({
      provider: 'google',
      options: {
        redirectTo: window.location.origin,
      },
    });
    return { error: error ? error.message : null };
  }, []);

  const signOut = useCallback(async () => {
    if (supabase) await supabase.auth.signOut();
    try {
      localStorage.removeItem('soleil_planner_state_v1');
    } catch {
      // ignore
    }
    setSession(null);
    setProfile(null);
  }, []);

  const resetPassword = useCallback(async (email: string) => {
    if (!supabase) return { error: 'Supabase is not configured.' };
    const { error } = await supabase.auth.resetPasswordForEmail(email.trim(), {
      redirectTo: window.location.origin,
    });
    return { error: error ? error.message : null };
  }, []);

  const hasAccess = Boolean(
    profile?.has_purchased && profile?.purchase_status === 'paid'
  );

  return (
    <AuthContext.Provider
      value={{
        session,
        user: session?.user ?? null,
        profile,
        hasAccess,
        loading,
        isConfigured: isSupabaseConfigured,
        signUp: signUpWithEmail,
        signIn: signInWithEmail,
        signUpWithEmail,
        signInWithEmail,
        signInWithGoogle,
        signOut,
        refreshProfile,
        resetPassword,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
};

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside AuthProvider');
  return ctx;
}
