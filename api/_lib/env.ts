export class ServerConfigError extends Error {
  readonly code = 'SUPABASE_NOT_CONFIGURED';
  readonly status = 503;

  constructor(message = 'Backend database credentials are not configured on the server.') {
    super(message);
    this.name = 'ServerConfigError';
  }
}

export interface ServerEnv {
  supabaseUrl: string;
  supabaseServiceRoleKey: string;
}

export function getServerEnv(): ServerEnv {
  const supabaseUrl = (process.env.SUPABASE_URL || process.env.VITE_SUPABASE_URL || '').trim();
  const supabaseServiceRoleKey = (
    process.env.SUPABASE_SECRET_KEY ||
    process.env.SUPABASE_SERVICE_ROLE_KEY ||
    ''
  ).trim();

  const isUrlMissing =
    !supabaseUrl ||
    supabaseUrl.includes('your-project-id') ||
    !supabaseUrl.startsWith('http');
  const isKeyMissing =
    !supabaseServiceRoleKey ||
    supabaseServiceRoleKey === 'your-supabase-secret-key' ||
    supabaseServiceRoleKey === 'your-supabase-service-role-key';

  if (isUrlMissing || isKeyMissing) {
    throw new ServerConfigError(
      'Supabase server environment variables (SUPABASE_URL and SUPABASE_SECRET_KEY / SUPABASE_SERVICE_ROLE_KEY) must be configured.',
    );
  }

  return {
    supabaseUrl,
    supabaseServiceRoleKey,
  };
}

export function isServerSupabaseConfigured(): boolean {
  try {
    getServerEnv();
    return true;
  } catch {
    return false;
  }
}
