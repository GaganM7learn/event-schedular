import type { VercelRequest, VercelResponse } from '@vercel/node';
import { hostRegistrationsQuerySchema } from '../../../shared/validation/registrationSchema';
import { requireAuthenticatedHost } from '../../_lib/authGuard';
import { assertMethod, getQueryParam, sendError, sendSuccess } from '../../_lib/http';
import { withTimeout } from '../../_lib/logger';
import {
  applyRegistrationFilters,
  normalizeJoinedEventRow,
} from '../../_lib/registrationQueries';
import { getSupabaseAdmin } from '../../_lib/supabaseAdmin';

export default async function handler(req: VercelRequest, res: VercelResponse): Promise<void> {
  try {
    assertMethod(req, res, ['GET']);
    await requireAuthenticatedHost(req);

    const parsed = hostRegistrationsQuerySchema.parse({
      eventId: getQueryParam(req, 'eventId'),
      eventDate: getQueryParam(req, 'eventDate'),
      month: getQueryParam(req, 'month'),
      college: getQueryParam(req, 'college'),
      academicYear: getQueryParam(req, 'academicYear'),
      search: getQueryParam(req, 'search'),
      page: getQueryParam(req, 'page'),
      pageSize: getQueryParam(req, 'pageSize'),
    });

    const supabaseAdmin = getSupabaseAdmin();
    const from = (parsed.page - 1) * parsed.pageSize;
    const to = from + parsed.pageSize - 1;

    const query = applyRegistrationFilters(supabaseAdmin, parsed, { withCount: true }).range(
      from,
      to,
    );

    const { data, count, error } = await withTimeout(
      query,
      8000,
      'Paginated host registrations query',
    );
    if (error) {
      throw error;
    }

    const totalCount = count ?? 0;
    const totalPages = Math.max(1, Math.ceil(totalCount / parsed.pageSize));
    const items = (data ?? []).map(normalizeJoinedEventRow);

    sendSuccess(res, {
      items,
      totalCount,
      page: parsed.page,
      pageSize: parsed.pageSize,
      totalPages,
    });
  } catch (error) {
    sendError(res, error, req);
  }
}
