import type { VercelRequest, VercelResponse } from '@vercel/node';
import { calendarDateSchema } from '../../shared/validation/common';
import { requireAuthenticatedHost } from '../_lib/authGuard';
import { assertMethod, getQueryParam, sendError, sendSuccess } from '../_lib/http';
import { withTimeout } from '../_lib/logger';
import {
  normalizeJoinedEventRow,
  REGISTRATION_WITH_EVENT_SELECT,
} from '../_lib/registrationQueries';
import { getSupabaseAdmin } from '../_lib/supabaseAdmin';

export default async function handler(req: VercelRequest, res: VercelResponse): Promise<void> {
  try {
    assertMethod(req, res, ['GET']);
    await requireAuthenticatedHost(req);

    const rawToday = getQueryParam(req, 'today');
    const todayDate = rawToday
      ? calendarDateSchema.parse(rawToday)
      : new Date().toISOString().slice(0, 10);

    const supabaseAdmin = getSupabaseAdmin();

    const [
      totalEventsRes,
      activeEventsRes,
      archivedEventsRes,
      totalRegistrationsRes,
      todayEventsRes,
      upcomingEventsRes,
      recentRegistrationsRes,
      aggregatedEventsRes,
    ] = await withTimeout(
      Promise.all([
        supabaseAdmin.from('events').select('id', { count: 'exact', head: true }),
        supabaseAdmin
          .from('events')
          .select('id', { count: 'exact', head: true })
          .eq('is_active', true),
        supabaseAdmin
          .from('events')
          .select('id', { count: 'exact', head: true })
          .eq('is_active', false),
        supabaseAdmin.from('registrations').select('id', { count: 'exact', head: true }),
        supabaseAdmin
          .from('events')
          .select(
            'id, title, description, event_date, start_time, end_time, location, is_active, created_by, created_at, updated_at',
            { count: 'exact' },
          )
          .eq('is_active', true)
          .eq('event_date', todayDate)
          .order('start_time', { ascending: true, nullsFirst: false }),
        supabaseAdmin
          .from('events')
          .select(
            'id, title, description, event_date, start_time, end_time, location, is_active, created_by, created_at, updated_at',
            { count: 'exact' },
          )
          .eq('is_active', true)
          .gte('event_date', todayDate)
          .order('event_date', { ascending: true })
          .order('start_time', { ascending: true, nullsFirst: false })
          .limit(6),
        supabaseAdmin
          .from('registrations')
          .select(REGISTRATION_WITH_EVENT_SELECT)
          .order('created_at', { ascending: false })
          .limit(5),
        supabaseAdmin.rpc('list_host_events_with_counts'),
      ]),
      8000,
      'Host dashboard summary',
    );

    const errors = [
      totalEventsRes.error,
      activeEventsRes.error,
      archivedEventsRes.error,
      totalRegistrationsRes.error,
      todayEventsRes.error,
      upcomingEventsRes.error,
      recentRegistrationsRes.error,
    ].filter(Boolean);

    if (errors.length > 0) {
      throw errors[0];
    }

    const countsByEvent = new Map<string, number>();
    if (!aggregatedEventsRes.error && Array.isArray(aggregatedEventsRes.data)) {
      for (const item of aggregatedEventsRes.data as Array<{
        id: string;
        registration_count: number;
      }>) {
        countsByEvent.set(item.id, Number(item.registration_count ?? 0));
      }
    }

    const enrichEvent = <T extends { id: string }>(evt: T) => ({
      ...evt,
      registration_count: countsByEvent.get(evt.id) ?? 0,
    });

    sendSuccess(res, {
      totalEvents: totalEventsRes.count ?? 0,
      activeEvents: activeEventsRes.count ?? 0,
      archivedEvents: archivedEventsRes.count ?? 0,
      todayEventsCount: todayEventsRes.count ?? (todayEventsRes.data?.length ?? 0),
      upcomingEventsCount: upcomingEventsRes.count ?? (upcomingEventsRes.data?.length ?? 0),
      totalRegistrations: totalRegistrationsRes.count ?? 0,
      todayEvents: (todayEventsRes.data ?? []).map(enrichEvent),
      upcomingEvents: (upcomingEventsRes.data ?? []).map(enrichEvent),
      recentRegistrations: (recentRegistrationsRes.data ?? []).map(normalizeJoinedEventRow),
    });
  } catch (error) {
    sendError(res, error, req);
  }
}
