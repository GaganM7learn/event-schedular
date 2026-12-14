import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import type { Session } from '@supabase/supabase-js';
import type { HostProfile } from '../types/api';
import {
  signInHost,
  signOutHost,
  validateActiveSupabaseSession,
} from '../services/authService';
import { getSupabaseClient } from '../services/supabaseClient';

interface AuthContextValue {
  session: Session | null;
  profile: HostProfile | null;
  isLoading: boolean;
  isAuthenticatedHost: boolean;
  sessionNotice: string | null;
  clearSessionNotice: () => void;
  handleSessionExpired: () => Promise<void>;
  login: (email: string, password: string) => Promise<void>;
  logout: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | undefined>(undefined);

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [session, setSession] = useState<Session | null>(null);
  const [profile, setProfile] = useState<HostProfile | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [sessionNotice, setSessionNotice] = useState<string | null>(null);

  const syncSession = useCallback(async (nextSession: Session | null) => {
    const validated = await validateActiveSupabaseSession(nextSession);
    setSession(validated.session);
    setProfile(validated.profile);

    if (validated.reason === 'expired') {
      setSessionNotice('Your host session expired. Please sign in again.');
    } else if (validated.reason === 'unauthorized') {
      setSessionNotice('Unauthorized account signed out. Host role is required.');
    }

    setIsLoading(false);
  }, []);

  useEffect(() => {
    const supabase = getSupabaseClient();
    if (!supabase) {
      setIsLoading(false);
      return;
    }

    let isMounted = true;

    supabase.auth.getSession().then(({ data }) => {
      if (isMounted) {
        void syncSession(data.session);
      }
    });

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((event, nextSession) => {
      if (!isMounted) return;
      if (event === 'SIGNED_OUT') {
        setSession(null);
        setProfile(null);
        setIsLoading(false);
        return;
      }
      void syncSession(nextSession);
    });

    return () => {
      isMounted = false;
      subscription.unsubscribe();
    };
  }, [syncSession]);

  const login = useCallback(async (email: string, password: string) => {
    setSessionNotice(null);
    const result = await signInHost(email, password);
    setSession(result.session);
    setProfile(result.profile);
  }, []);

  const logout = useCallback(async () => {
    setSessionNotice(null);
    await signOutHost();
    setSession(null);
    setProfile(null);
  }, []);

  const handleSessionExpired = useCallback(async () => {
    await signOutHost();
    setSession(null);
    setProfile(null);
    setSessionNotice('Your host session expired. Please sign in again.');
  }, []);

  const clearSessionNotice = useCallback(() => {
    setSessionNotice(null);
  }, []);

  return (
    <AuthContext.Provider
      value={{
        session,
        profile,
        isLoading,
        isAuthenticatedHost: Boolean(session && profile?.role === 'host'),
        sessionNotice,
        clearSessionNotice,
        handleSessionExpired,
        login,
        logout,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
};

export function useHostAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error('useHostAuth must be used inside AuthProvider');
  }
  return ctx;
}
