import type { Session } from '@supabase/supabase-js';
import type { HostProfile } from '../types/api';
import { AppApiError } from '../utils/errorUtils';
import { getSupabaseClient } from './supabaseClient';

export interface VerifiedHostSession {
  session: Session;
  profile: HostProfile;
}

export async function fetchVerifiedHostProfile(userId: string): Promise<HostProfile | null> {
  const supabase = getSupabaseClient();
  if (!supabase) return null;

  const { data, error } = await supabase
    .from('host_profiles')
    .select('id, email, role, created_at')
    .eq('id', userId)
    .eq('role', 'host')
    .maybeSingle();

  if (error || !data) {
    return null;
  }

  return data as HostProfile;
}

export async function validateActiveSupabaseSession(session: Session | null): Promise<{
  session: Session | null;
  profile: HostProfile | null;
  reason?: 'expired' | 'unauthorized';
}> {
  if (!session?.access_token || !session.user) {
    return { session: null, profile: null };
  }

  const supabase = getSupabaseClient();
  if (!supabase) {
    return { session: null, profile: null };
  }

  // Verify the JWT server-side with Supabase Auth to catch revoked or expired tokens.
  const { data: userCheck, error: userError } = await supabase.auth.getUser(session.access_token);
  if (userError || !userCheck.user) {
    await supabase.auth.signOut();
    return { session: null, profile: null, reason: 'expired' };
  }

  const profile = await fetchVerifiedHostProfile(userCheck.user.id);
  if (!profile) {
    await supabase.auth.signOut();
    return { session: null, profile: null, reason: 'unauthorized' };
  }

  return { session, profile };
}

export async function signInHost(email: string, password: string): Promise<VerifiedHostSession> {
  const supabase = getSupabaseClient();
  if (!supabase) {
    throw new AppApiError(
      'Supabase client configuration is missing. Check your .env environment variables.',
      { code: 'SUPABASE_NOT_CONFIGURED', status: 503 },
    );
  }

  const { data, error } = await supabase.auth.signInWithPassword({
    email: email.trim().toLowerCase(),
    password,
  });

  if (error || !data.session || !data.user) {
    throw new AppApiError(error?.message || 'Invalid host email or password.', {
      code: 'AUTH_INVALID_CREDENTIALS',
      status: 401,
    });
  }

  const profile = await fetchVerifiedHostProfile(data.user.id);
  if (!profile) {
    await supabase.auth.signOut();
    throw new AppApiError(
      'Access denied. This account does not hold an authorized host role.',
      { code: 'HOST_UNAUTHORIZED', status: 403 },
    );
  }

  return {
    session: data.session,
    profile,
  };
}

export async function signOutHost(): Promise<void> {
  const supabase = getSupabaseClient();
  if (!supabase) return;
  await supabase.auth.signOut();
}
