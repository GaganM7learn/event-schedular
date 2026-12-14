import type { VercelRequest, VercelResponse } from '@vercel/node';
import { isServerSupabaseConfigured } from './_lib/env';
import { assertMethod, sendError, sendSuccess } from './_lib/http';

export default function handler(req: VercelRequest, res: VercelResponse): void {
  try {
    assertMethod(req, res, ['GET']);
    sendSuccess(res, {
      status: 'ok',
      supabaseConfigured: isServerSupabaseConfigured(),
      timestamp: new Date().toISOString(),
    });
  } catch (error) {
    sendError(res, error, req);
  }
}
