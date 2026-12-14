import type { VercelRequest, VercelResponse } from '@vercel/node';
import { uuidSchema } from '../../shared/validation/common';
import { studentRegistrationSchema } from '../../shared/validation/registrationSchema';
import { HttpError } from '../_lib/errorHandler';
import { assertMethod, parseJsonBody, sendError, sendSuccess } from '../_lib/http';
import { withTimeout } from '../_lib/logger';
import { enforceRegistrationRateLimit } from '../_lib/rateLimit';
import { getSupabaseAdmin } from '../_lib/supabaseAdmin';

export default async function handler(req: VercelRequest, res: VercelResponse): Promise<void> {
  try {
    assertMethod(req, res, ['POST']);

    const body = parseJsonBody(req);
    const input = studentRegistrationSchema.parse(body);

    const rawHeaderKey = req.headers['idempotency-key'];
    const headerIdempotencyKey =
      typeof rawHeaderKey === 'string' && rawHeaderKey.trim()
        ? uuidSchema.parse(rawHeaderKey)
        : undefined;
    const idempotencyKey = input.idempotency_key ?? headerIdempotencyKey ?? null;

    const supabaseAdmin = getSupabaseAdmin();

    // Distributed + burst rate limiting
    await withTimeout(
      enforceRegistrationRateLimit(req, res, supabaseAdmin),
      3000,
      'Rate limit verification',
    );

    // Optional date-consistency guard when client supplies expected_event_date
    if (input.expected_event_date) {
      const { data: eventRow, error: eventErr } = await withTimeout(
        supabaseAdmin
          .from('events')
          .select('id, event_date, is_active')
          .eq('id', input.event_id)
          .maybeSingle(),
        5000,
        'Event schedule verification',
      );

      if (eventErr) {
        throw eventErr;
      }

      if (!eventRow || !eventRow.is_active) {
        throw new HttpError(
          404,
          'EVENT_NOT_AVAILABLE',
          'The selected event was not found or has been archived.',
        );
      }

      if (eventRow.event_date !== input.expected_event_date) {
        throw new HttpError(
          400,
          'EVENT_DATE_MISMATCH',
          'The selected event date does not match the event schedule. Please refresh and try again.',
        );
      }
    }

    const { data, error } = await withTimeout(
      supabaseAdmin.rpc('register_student_for_event', {
        p_event_id: input.event_id,
        p_student_name: input.student_name,
        p_college_name: input.college_name,
        p_academic_year: input.academic_year,
        p_member_1: input.member_1,
        p_member_2: input.member_2 ?? null,
        p_member_3: input.member_3 ?? null,
        p_member_4: input.member_4 ?? null,
        p_member_5: input.member_5 ?? null,
        p_idempotency_key: idempotencyKey,
      }),
      8000,
      'Student registration write',
    );

    if (error) {
      throw error;
    }

    const confirmation = Array.isArray(data) ? data[0] : data;
    if (!confirmation) {
      throw new HttpError(
        500,
        'REGISTRATION_FAILED',
        'Registration could not be recorded. Please try again.',
      );
    }

    sendSuccess(res, confirmation, 201);
  } catch (error) {
    sendError(res, error, req);
  }
}
