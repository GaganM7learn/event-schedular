import type { VercelRequest, VercelResponse } from '@vercel/node';
import { uuidSchema } from '../../../shared/validation/common';
import { eventUpdateSchema } from '../../../shared/validation/eventSchema';
import { requireAuthenticatedHost } from '../../_lib/authGuard';
import { HttpError } from '../../_lib/errorHandler';
import { assertMethod, getQueryParam, parseJsonBody, sendError, sendSuccess } from '../../_lib/http';
import { withTimeout } from '../../_lib/logger';
import { getSupabaseAdmin } from '../../_lib/supabaseAdmin';

export default async function handler(req: VercelRequest, res: VercelResponse): Promise<void> {
  try {
    const method = assertMethod(req, res, ['PATCH', 'DELETE']);
    await requireAuthenticatedHost(req);
    const id = uuidSchema.parse(getQueryParam(req, 'id'));
    const supabaseAdmin = getSupabaseAdmin();

    // Soft-delete / archive policy: never silently destroy registration history.
    if (method === 'DELETE') {
      const { data: archived, error: archiveError } = await withTimeout(
        supabaseAdmin
          .from('events')
          .update({ is_active: false })
          .eq('id', id)
          .select(
            'id, title, description, event_date, start_time, end_time, location, is_active, created_by, created_at, updated_at',
          )
          .maybeSingle(),
        8000,
        'Archive host event',
      );

      if (archiveError) {
        throw archiveError;
      }

      if (!archived) {
        throw new HttpError(404, 'EVENT_NOT_FOUND', 'Event not found.');
      }

      sendSuccess(res, archived);
      return;
    }

    const body = parseJsonBody(req);
    const updates = eventUpdateSchema.parse(body);

    const { data: existing, error: fetchError } = await withTimeout(
      supabaseAdmin
        .from('events')
        .select('id, start_time, end_time')
        .eq('id', id)
        .maybeSingle(),
      7000,
      'Lookup host event for update',
    );

    if (fetchError) {
      throw fetchError;
    }

    if (!existing) {
      throw new HttpError(404, 'EVENT_NOT_FOUND', 'Event not found.');
    }

    const mergedStart =
      updates.start_time !== undefined
        ? updates.start_time
        : existing.start_time
          ? String(existing.start_time).slice(0, 5)
          : null;
    const mergedEnd =
      updates.end_time !== undefined
        ? updates.end_time
        : existing.end_time
          ? String(existing.end_time).slice(0, 5)
          : null;

    if (mergedEnd && !mergedStart) {
      throw new HttpError(
        400,
        'VALIDATION_ERROR',
        'Start time is required when an end time is specified.',
        { start_time: ['Start time is required when an end time is specified.'] },
      );
    }

    if (mergedStart && mergedEnd && mergedEnd <= mergedStart) {
      throw new HttpError(400, 'VALIDATION_ERROR', 'End time must be later than start time.', {
        end_time: ['End time must be later than start time.'],
      });
    }

    const { data: updated, error: updateError } = await withTimeout(
      supabaseAdmin
        .from('events')
        .update(updates)
        .eq('id', id)
        .select(
          'id, title, description, event_date, start_time, end_time, location, is_active, created_by, created_at, updated_at',
        )
        .single(),
      8000,
      'Update host event',
    );

    if (updateError) {
      throw updateError;
    }

    const { count, error: countError } = await withTimeout(
      supabaseAdmin
        .from('registrations')
        .select('id', { count: 'exact', head: true })
        .eq('event_id', id),
      5000,
      'Count event registrations',
    );

    if (countError) {
      throw countError;
    }

    sendSuccess(res, {
      ...updated,
      registration_count: count ?? 0,
    });
  } catch (error) {
    sendError(res, error, req);
  }
}
