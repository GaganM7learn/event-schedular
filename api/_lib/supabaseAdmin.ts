import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import { getServerEnv } from './env';

let cachedAdminClient: SupabaseClient | null = null;
let cachedKeySignature = '';

/**
 * Returns a server-only Supabase admin client using the service_role key.
 * NEVER import this module in frontend code under src/.
 */
export function getSupabaseAdmin(): SupabaseClient {
  const { supabaseUrl, supabaseServiceRoleKey } = getServerEnv();
  const signature = `${supabaseUrl}::${supabaseServiceRoleKey.slice(-8)}`;

  if (!cachedAdminClient || cachedKeySignature !== signature) {
    cachedAdminClient = createClient(supabaseUrl, supabaseServiceRoleKey, {
      auth: {
        autoRefreshToken: false,
        persistSession: false,
      },
    });
    cachedKeySignature = signature;
  }

  return cachedAdminClient;
}
