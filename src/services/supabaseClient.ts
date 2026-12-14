import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import { appConfig } from '../config/env';

let browserClient: SupabaseClient | null = null;

/**
 * Returns the browser Supabase client using only the public anon key.
 * Returns null if environment variables are not configured yet.
 */
export function getSupabaseClient(): SupabaseClient | null {
  if (!appConfig.isSupabaseConfigured) {
    return null;
  }

  if (!browserClient) {
    browserClient = createClient(appConfig.supabaseUrl, appConfig.supabaseAnonKey, {
      auth: {
        persistSession: true,
        autoRefreshToken: true,
        detectSessionInUrl: true,
      },
    });
  }

  return browserClient;
}
