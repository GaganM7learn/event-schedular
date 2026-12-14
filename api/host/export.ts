import type { VercelRequest, VercelResponse } from '@vercel/node';
import { hostExportQuerySchema } from '../../shared/validation/registrationSchema';
import { requireAuthenticatedHost } from '../_lib/authGuard';
import { HttpError } from '../_lib/errorHandler';
import {
  buildRegistrationsWorkbook,
  MAX_SYNC_EXPORT_ROWS,
  type ExportRegistrationRow,
} from '../_lib/excelExport';
import {
  buildStructuredRegistrationsJson,
  type StructuredEventMetadata,
} from '../_lib/jsonExport';
import { assertMethod, getQueryParam, sendError } from '../_lib/http';
import { withTimeout } from '../_lib/logger';
import {
  applyRegistrationFilters,
  normalizeJoinedEventRow,
} from '../_lib/registrationQueries';
import { getSupabaseAdmin } from '../_lib/supabaseAdmin';

const BATCH_SIZE = 1000;

export default async function handler(req: VercelRequest, res: VercelResponse): Promise<void> {
  try {
    assertMethod(req, res, ['GET']);
    await requireAuthenticatedHost(req);

    const parsed = hostExportQuerySchema.parse({
      scope: getQueryParam(req, 'scope'),
      format: getQueryParam(req, 'format'),
      eventId: getQueryParam(req, 'eventId'),
      eventDate: getQueryParam(req, 'eventDate'),
      month: getQueryParam(req, 'month'),
      college: getQueryParam(req, 'college'),
      academicYear: getQueryParam(req, 'academicYear'),
      search: getQueryParam(req, 'search'),
    });

    if (parsed.scope === 'event' && !parsed.eventId) {
      throw new HttpError(400, 'MISSING_EVENT_ID', 'Select an event before exporting by event.');
    }

    if (parsed.scope === 'date' && !parsed.eventDate) {
      throw new HttpError(400, 'MISSING_EVENT_DATE', 'Select a date before exporting by date.');
    }

    const activeFilters =
      parsed.scope === 'all'
        ? {}
        : parsed.scope === 'event'
          ? { eventId: parsed.eventId }
          : parsed.scope === 'date'
            ? { eventDate: parsed.eventDate }
            : {
                eventId: parsed.eventId,
                eventDate: parsed.eventDate,
                month: parsed.month,
                college: parsed.college,
                academicYear: parsed.academicYear,
                search: parsed.search,
              };

    const supabaseAdmin = getSupabaseAdmin();

    // Check total matching count upfront to enforce memory-safe synchronous limit
    const countQuery = applyRegistrationFilters(supabaseAdmin, activeFilters, {
      withCount: true,
    }).range(0, 0);

    const { count: matchingCount, error: countError } = await withTimeout(
      countQuery,
      6000,
      'Export size verification',
    );
    if (countError) {
      throw countError;
    }

    if ((matchingCount ?? 0) > MAX_SYNC_EXPORT_ROWS) {
      throw new HttpError(
        413,
        'EXPORT_LIMIT_EXCEEDED',
        `This export matches ${matchingCount} records, exceeding the ${MAX_SYNC_EXPORT_ROWS.toLocaleString()} row synchronous limit. Filter by event or date to export in smaller batches.`,
      );
    }

    const collected: ReturnType<typeof normalizeJoinedEventRow>[] = [];
    for (let offset = 0; offset < MAX_SYNC_EXPORT_ROWS; offset += BATCH_SIZE) {
      const { data, error } = await withTimeout(
        applyRegistrationFilters(supabaseAdmin, activeFilters).range(
          offset,
          offset + BATCH_SIZE - 1,
        ),
        8000,
        'Export batch retrieval',
      );
      if (error) {
        throw error;
      }
      const batch = (data ?? []).map(normalizeJoinedEventRow);
      collected.push(...batch);
      if (batch.length < BATCH_SIZE) {
        break;
      }
    }

    const exportRows: ExportRegistrationRow[] = collected.map((item) => {
      const record = item as Record<string, unknown>;
      const evt = record.event as
        | {
            title?: string;
            event_date?: string;
          }
        | undefined;

      return {
        id: String(record.id),
        event_id: String(record.event_id),
        event_title: evt?.title || 'Event',
        event_date: String(record.event_date || evt?.event_date || ''),
        student_name: String(record.student_name),
        college_name: String(record.college_name),
        academic_year: Number(record.academic_year),
        member_1: String(record.member_1),
        member_2: (record.member_2 as string | null) ?? null,
        member_3: (record.member_3 as string | null) ?? null,
        member_4: (record.member_4 as string | null) ?? null,
        member_5: (record.member_5 as string | null) ?? null,
        created_at: String(record.created_at),
      };
    });

    const stamp = new Date().toISOString().slice(0, 10);
    const scopeTag =
      parsed.scope === 'event'
        ? 'selected-event'
        : parsed.scope === 'date'
          ? parsed.eventDate || 'selected-date'
          : parsed.scope === 'all'
            ? 'all'
            : 'filtered';

    if (parsed.format === 'json') {
      let singleEvent: StructuredEventMetadata | null = null;
      if (parsed.scope === 'event' && parsed.eventId) {
        const { data: evtRow } = await supabaseAdmin
          .from('events')
          .select('id, title, event_date')
          .eq('id', parsed.eventId)
          .maybeSingle();
        if (evtRow) {
          singleEvent = {
            id: evtRow.id,
            title: evtRow.title,
            date: evtRow.event_date,
          };
        }
      }

      const payload = buildStructuredRegistrationsJson(exportRows, {
        scope: parsed.scope,
        filters: activeFilters,
        singleEvent,
      });

      res.setHeader('Content-Type', 'application/json; charset=utf-8');
      res.setHeader(
        'Content-Disposition',
        `attachment; filename="registrations-${scopeTag}-${stamp}.json"`,
      );
      res.setHeader('Cache-Control', 'no-store');
      res.status(200).send(JSON.stringify(payload, null, 2));
      return;
    }

    const reportLabel =
      parsed.scope === 'event' && exportRows[0]?.event_title
        ? `Registrations — ${exportRows[0].event_title}`
        : parsed.scope === 'date' && parsed.eventDate
          ? `Registrations — ${parsed.eventDate}`
          : parsed.scope === 'all'
            ? 'All Student Registrations'
            : 'Filtered Student Registrations';

    const buffer = await buildRegistrationsWorkbook(exportRows, reportLabel);
    res.setHeader(
      'Content-Type',
      'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
    );
    res.setHeader(
      'Content-Disposition',
      `attachment; filename="registrations-${scopeTag}-${stamp}.xlsx"`,
    );
    res.setHeader('Cache-Control', 'no-store');
    res.status(200).send(buffer);
  } catch (error) {
    sendError(res, error, req);
  }
}
