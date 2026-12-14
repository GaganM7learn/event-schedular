import type { VercelRequest, VercelResponse } from '@vercel/node';
import { uuidSchema } from '../../shared/validation/common';
import { HttpError } from '../_lib/errorHandler';
import { assertMethod, getQueryParam, sendError, sendSuccess } from '../_lib/http';
import { withTimeout } from '../_lib/logger';
import { getSupabaseAdmin } from '../_lib/supabaseAdmin';

export default async function handler(req: VercelRequest, res: VercelResponse): Promise<void> {
  try {
    assertMethod(req, res, ['GET']);

    const id = uuidSchema.parse(getQueryParam(req, 'id'));
    const supabaseAdmin = getSupabaseAdmin();

    const { data: event, error } = await withTimeout(
      supabaseAdmin
        .from('events')
        .select(
          'id, title, description, event_date, start_time, end_time, location, is_active, created_at, updated_at',
        )
        .eq('id', id)
        .eq('is_active', true)
        .maybeSingle(),
      7000,
      'Public event detail lookup',
    );

    if (error) {
      throw error;
    }

    if (!event) {
      throw new HttpError(404, 'EVENT_NOT_FOUND', 'Event not found or archived.');
    }

    const { count, error: countError } = await withTimeout(
      supabaseAdmin
        .from('registrations')
        .select('id', { count: 'exact', head: true })
        .eq('event_id', id),
      5000,
      'Event registration count lookup',
    );

    if (countError) {
      throw countError;
    }

    sendSuccess(
      res,
      {
        ...event,
        registration_count: count ?? 0,
      },
      200,
      { cacheControl: 'public, max-age=0, s-maxage=5, stale-while-revalidate=15' },
    );
  } catch (error) {
    sendError(res, error, req);
  }
}
