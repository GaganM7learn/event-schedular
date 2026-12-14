import type { VercelRequest } from '@vercel/node';
import { HttpError } from './errorHandler';
import { getSupabaseAdmin } from './supabaseAdmin';

export interface AuthenticatedHost {
  id: string;
  email: string;
  role: 'host';
}

export async function requireAuthenticatedHost(req: VercelRequest): Promise<AuthenticatedHost> {
  const authHeader = req.headers.authorization || '';
  const match = authHeader.match(/^Bearer\s+(.+)$/i);
  const token = match?.[1]?.trim();

  if (!token) {
    throw new HttpError(401, 'AUTH_REQUIRED', 'Host authentication token is required.');
  }

  const supabaseAdmin = getSupabaseAdmin();
  const { data: userData, error: userError } = await supabaseAdmin.auth.getUser(token);

  if (userError || !userData.user) {
    throw new HttpError(401, 'INVALID_SESSION', 'Your host session has expired or is invalid.');
  }

  const { data: profile, error: profileError } = await supabaseAdmin
    .from('host_profiles')
    .select('id, email, role')
    .eq('id', userData.user.id)
    .eq('role', 'host')
    .maybeSingle();

  if (profileError) {
    throw new HttpError(500, 'HOST_PROFILE_LOOKUP_FAILED', 'Unable to verify host permissions.');
  }

  if (!profile) {
    throw new HttpError(
      403,
      'HOST_FORBIDDEN',
      'This account does not have authorized host privileges.',
    );
  }

  return {
    id: profile.id,
    email: profile.email,
    role: 'host',
  };
}
