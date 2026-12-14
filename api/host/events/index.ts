import type { VercelRequest, VercelResponse } from '@vercel/node';
import { eventInputSchema } from '../../../shared/validation/eventSchema';
import { requireAuthenticatedHost } from '../../_lib/authGuard';
import { assertMethod, parseJsonBody, sendError, sendSuccess } from '../../_lib/http';
import { withTimeout } from '../../_lib/logger';
import { getSupabaseAdmin } from '../../_lib/supabaseAdmin';

export default async function handler(req: VercelRequest, res: VercelResponse): Promise<void> {
  try {
    const method = assertMethod(req, res, ['GET', 'POST']);
    const host = await requireAuthenticatedHost(req);
    const supabaseAdmin = getSupabaseAdmin();

    if (method === 'GET') {
      // Server-side SQL aggregation avoids loading thousands of registration rows into Node.
      const rpcRes = await withTimeout(
        supabaseAdmin.rpc('list_host_events_with_counts'),
        8000,
        'Host events query',
      );

      if (!rpcRes.error && Array.isArray(rpcRes.data)) {
        sendSuccess(res, rpcRes.data);
        return;
      }

      // Fallback if migration 005 has not been applied yet
      const { data: events, error: eventsError } = await withTimeout(
        supabaseAdmin
          .from('events')
          .select(
            'id, title, description, event_date, start_time, end_time, location, is_active, created_by, created_at, updated_at',
          )
          .order('event_date', { ascending: true })
          .order('start_time', { ascending: true, nullsFirst: false }),
        8000,
        'Host events fallback query',
      );

      if (eventsError) {
        throw eventsError;
      }

      const enriched = await Promise.all(
        (events ?? []).map(async (evt) => {
          const { count } = await supabaseAdmin
            .from('registrations')
            .select('id', { count: 'exact', head: true })
            .eq('event_id', evt.id);
          return {
            ...evt,
            registration_count: count ?? 0,
          };
        }),
      );

      sendSuccess(res, enriched);
      return;
    }

    const body = parseJsonBody(req);
    const input = eventInputSchema.parse(body);

    const { data: created, error: insertError } = await withTimeout(
      supabaseAdmin
        .from('events')
        .insert({
          title: input.title,
          description: input.description,
          event_date: input.event_date,
          start_time: input.start_time,
          end_time: input.end_time,
          location: input.location,
          is_active: input.is_active,
          created_by: host.id,
        })
        .select(
          'id, title, description, event_date, start_time, end_time, location, is_active, created_by, created_at, updated_at',
        )
        .single(),
      8000,
      'Create host event',
    );

    if (insertError) {
      throw insertError;
    }

    sendSuccess(
      res,
      {
        ...created,
        registration_count: 0,
      },
      201,
    );
  } catch (error) {
    sendError(res, error, req);
  }
}
