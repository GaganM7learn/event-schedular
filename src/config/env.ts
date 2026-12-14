interface FrontendConfig {
  supabaseUrl: string;
  supabaseAnonKey: string;
  appName: string;
  apiBaseUrl: string;
  isSupabaseConfigured: boolean;
}

const rawSupabaseUrl = (import.meta.env.VITE_SUPABASE_URL ?? '').trim();
const rawSupabasePublicKey = (
  import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY ||
  import.meta.env.VITE_SUPABASE_ANON_KEY ||
  ''
).trim();
const rawAppName = (import.meta.env.VITE_APP_NAME ?? 'Campus Event Calendar').trim();
const rawApiBaseUrl = (import.meta.env.VITE_API_BASE_URL ?? '').trim().replace(/\/+$/, '');

const hasPlaceholderUrl =
  rawSupabaseUrl.length === 0 ||
  rawSupabaseUrl.includes('your-project-id') ||
  !rawSupabaseUrl.startsWith('http');

const hasPlaceholderOrSecretKey =
  rawSupabasePublicKey.length === 0 ||
  rawSupabasePublicKey === 'your-supabase-publishable-key' ||
  rawSupabasePublicKey === 'your-supabase-anon-key' ||
  rawSupabasePublicKey.startsWith('sb_secret_');

export const appConfig: FrontendConfig = {
  supabaseUrl: rawSupabaseUrl,
  supabaseAnonKey: rawSupabasePublicKey,
  appName: rawAppName || 'Campus Event Calendar',
  apiBaseUrl: rawApiBaseUrl,
  isSupabaseConfigured: !hasPlaceholderUrl && !hasPlaceholderOrSecretKey,
};
