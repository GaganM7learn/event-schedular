import type { VercelRequest, VercelResponse } from '@vercel/node';
import { publicEventsQuerySchema } from '../../shared/validation/eventSchema';
import { assertMethod, getQueryParam, sendError, sendSuccess } from '../_lib/http';
import { withTimeout } from '../_lib/logger';
import { getSupabaseAdmin } from '../_lib/supabaseAdmin';

function resolveDateRange(date?: string, month?: string, startDate?: string, endDate?: string) {
  if (date) {
    return { startDate: date, endDate: date };
  }

  if (startDate && endDate) {
    return { startDate, endDate };
  }

  const now = new Date();
  const target = month ?? `${now.getUTCFullYear()}-${String(now.getUTCMonth() + 1).padStart(2, '0')}`;
  const [yearStr, monthStr] = target.split('-');
  const year = Number(yearStr);
  const monthIdx = Number(monthStr) - 1;
  const lastDay = new Date(Date.UTC(year, monthIdx + 1, 0)).getUTCDate();

  return {
    startDate: `${year}-${String(monthIdx + 1).padStart(2, '0')}-01`,
    endDate: `${year}-${String(monthIdx + 1).padStart(2, '0')}-${String(lastDay).padStart(2, '0')}`,
  };
}

export default async function handler(req: VercelRequest, res: VercelResponse): Promise<void> {
  try {
    assertMethod(req, res, ['GET']);

    const parsedQuery = publicEventsQuerySchema.parse({
      date: getQueryParam(req, 'date'),
      month: getQueryParam(req, 'month'),
      startDate: getQueryParam(req, 'startDate'),
      endDate: getQueryParam(req, 'endDate'),
      search: getQueryParam(req, 'search'),
    });

    const { startDate, endDate } = resolveDateRange(
      parsedQuery.date,
      parsedQuery.month,
      parsedQuery.startDate,
      parsedQuery.endDate,
    );

    const supabaseAdmin = getSupabaseAdmin();
    const { data, error } = await withTimeout(
      supabaseAdmin.rpc('list_public_events', {
        p_start_date: startDate,
        p_end_date: endDate,
      }),
      7000,
      'Public events lookup',
    );

    if (error) {
      throw error;
    }

    const events = Array.isArray(data) ? data : [];
    const term = parsedQuery.search?.toLowerCase();

    const filtered = term
      ? events.filter((item) => {
          const title = String(item.title || '').toLowerCase();
          const location = String(item.location || '').toLowerCase();
          const description = String(item.description || '').toLowerCase();
          return (
            title.includes(term) ||
            location.includes(term) ||
            description.includes(term)
          );
        })
      : events;

    sendSuccess(res, filtered, 200, {
      cacheControl: 'public, max-age=0, s-maxage=5, stale-while-revalidate=15',
    });
  } catch (error) {
    sendError(res, error, req);
  }
}
