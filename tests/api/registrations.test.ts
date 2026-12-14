import type { VercelRequest, VercelResponse } from '@vercel/node';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { resetMemoryRateLimitsForTests } from '../../api/_lib/rateLimit';
import handler from '../../api/registrations/index';

const mockRpc = vi.fn();
const mockMaybeSingle = vi.fn();
const mockEq = vi.fn(() => ({ maybeSingle: mockMaybeSingle }));
const mockSelect = vi.fn(() => ({ eq: mockEq }));
const mockFrom = vi.fn(() => ({ select: mockSelect }));

vi.mock('../../api/_lib/supabaseAdmin', () => ({
  getSupabaseAdmin: () => ({
    rpc: mockRpc,
    from: mockFrom,
  }),
}));

function makeMockRes() {
  const headers: Record<string, string> = {};
  let statusCode = 200;
  let jsonBody: unknown = null;

  const res = {
    setHeader: vi.fn((k: string, v: string) => {
      headers[k.toLowerCase()] = v;
    }),
    status: vi.fn((code: number) => {
      statusCode = code;
      return res;
    }),
    json: vi.fn((payload: unknown) => {
      jsonBody = payload;
      return res;
    }),
  } as unknown as VercelResponse;

  return {
    res,
    getStatus: () => statusCode,
    getBody: () => jsonBody as Record<string, any>,
    getHeader: (k: string) => headers[k.toLowerCase()],
  };
}

function makePostReq(
  body: Record<string, unknown>,
  ip = '10.0.0.1',
  contentType = 'application/json',
) {
  return {
    method: 'POST',
    headers: {
      'content-type': contentType,
      'x-forwarded-for': ip,
    },
    socket: { remoteAddress: ip },
    body,
  } as unknown as VercelRequest;
}

const VALID_EVENT_ID = '550e8400-e29b-41d4-a716-446655440001';
const VALID_IDEM_KEY = '550e8400-e29b-41d4-a716-446655440111';

describe('POST /api/registrations', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    resetMemoryRateLimitsForTests();
    mockMaybeSingle.mockResolvedValue({
      data: { id: VALID_EVENT_ID, event_date: '2026-12-20', is_active: true },
      error: null,
    });
  });

  it('registers an individual student (Member 1 only, Member 2-5 null) and verifies RPC parameters', async () => {
    mockRpc.mockImplementation(async (fnName: string) => {
      if (fnName === 'check_registration_rate_limit') {
        return { data: [{ allowed: true, remaining: 9, retry_after_seconds: 0 }], error: null };
      }
      return {
        data: [
          {
            registration_id: 'reg-1',
            event_id: VALID_EVENT_ID,
            event_title: 'Robotics Workshop',
            event_date: '2026-12-20',
            start_time: '10:00:00',
            location: 'Hall A',
            student_name: 'Jordan Patel',
            college_name: 'Engineering College',
            academic_year: 2,
            member_1: 'Jordan Patel',
            member_2: null,
            member_3: null,
            member_4: null,
            member_5: null,
            created_at: '2026-12-14T11:00:00Z',
          },
        ],
        error: null,
      };
    });

    const mock = makeMockRes();
    await handler(
      makePostReq(
        {
          event_id: VALID_EVENT_ID,
          expected_event_date: '2026-12-20',
          student_name: '  Jordan Patel  ',
          college_name: 'Engineering College',
          academic_year: 2,
          member_1: 'Jordan Patel',
          member_5: 'None',
          idempotency_key: VALID_IDEM_KEY,
        },
        '10.0.0.10',
      ),
      mock.res,
    );

    expect(mock.getStatus()).toBe(201);
    expect(mock.getBody().data.registration_id).toBe('reg-1');
    expect(mockRpc).toHaveBeenCalledWith(
      'register_student_for_event',
      expect.objectContaining({
        p_event_id: VALID_EVENT_ID,
        p_student_name: 'Jordan Patel',
        p_member_1: 'Jordan Patel',
        p_member_2: null,
        p_member_5: null,
        p_idempotency_key: VALID_IDEM_KEY,
      }),
    );
  });

  it('blocks non-JSON CSRF form posts (415) and rejects invalid event IDs, date mismatches, archived events, and bots', async () => {
    const csrfAttempt = makeMockRes();
    await handler(
      makePostReq(
        { event_id: VALID_EVENT_ID },
        '10.0.0.5',
        'application/x-www-form-urlencoded',
      ),
      csrfAttempt.res,
    );
    expect(csrfAttempt.getStatus()).toBe(415);
    expect(csrfAttempt.getBody().error.code).toBe('UNSUPPORTED_MEDIA_TYPE');

    const invalidId = makeMockRes();
    await handler(
      makePostReq({
        event_id: 'not-a-uuid',
        student_name: 'Test',
        college_name: 'College',
        academic_year: 1,
        member_1: 'Test',
      }),
      invalidId.res,
    );
    expect(invalidId.getStatus()).toBe(400);

    const botAttempt = makeMockRes();
    await handler(
      makePostReq({
        event_id: VALID_EVENT_ID,
        student_name: 'Bot',
        college_name: 'College',
        academic_year: 1,
        member_1: 'Bot',
        website: 'https://spam.example',
      }),
      botAttempt.res,
    );
    expect(botAttempt.getStatus()).toBe(400);

    mockMaybeSingle.mockResolvedValueOnce({
      data: { id: VALID_EVENT_ID, event_date: '2026-12-21', is_active: true },
      error: null,
    });
    mockRpc.mockResolvedValueOnce({ data: [{ allowed: true }], error: null });
    const mismatch = makeMockRes();
    await handler(
      makePostReq(
        {
          event_id: VALID_EVENT_ID,
          expected_event_date: '2026-12-20',
          student_name: 'Alex',
          college_name: 'College',
          academic_year: 1,
          member_1: 'Alex',
        },
        '10.0.0.11',
      ),
      mismatch.res,
    );
    expect(mismatch.getStatus()).toBe(400);
    expect(mismatch.getBody().error.code).toBe('EVENT_DATE_MISMATCH');

    mockMaybeSingle.mockResolvedValueOnce({
      data: { id: VALID_EVENT_ID, event_date: '2026-12-20', is_active: false },
      error: null,
    });
    mockRpc.mockResolvedValueOnce({ data: [{ allowed: true }], error: null });
    const archived = makeMockRes();
    await handler(
      makePostReq(
        {
          event_id: VALID_EVENT_ID,
          expected_event_date: '2026-12-20',
          student_name: 'Alex',
          college_name: 'College',
          academic_year: 1,
          member_1: 'Alex',
        },
        '10.0.0.12',
      ),
      archived.res,
    );
    expect(archived.getStatus()).toBe(404);
    expect(archived.getBody().error.code).toBe('EVENT_NOT_AVAILABLE');
  });

  it('handles duplicate submissions (409), database errors (500), and simultaneous requests cleanly', async () => {
    mockRpc.mockImplementation(async (fnName: string, args: Record<string, unknown>) => {
      if (fnName === 'check_registration_rate_limit') {
        return { data: [{ allowed: true }], error: null };
      }
      if (args.p_student_name === 'Duplicate Student') {
        return { data: null, error: { code: '23505', message: 'DUPLICATE_REGISTRATION' } };
      }
      if (args.p_student_name === 'DB Failure') {
        return { data: null, error: { message: 'connection terminated unexpectedly' } };
      }
      return {
        data: [
          {
            registration_id: `reg-${args.p_idempotency_key}`,
            event_id: VALID_EVENT_ID,
            event_title: 'Concurrent Hackathon',
            event_date: '2026-12-20',
            start_time: '09:00:00',
            location: 'Lab 1',
            student_name: args.p_student_name,
            college_name: args.p_college_name,
            academic_year: args.p_academic_year,
            member_1: args.p_member_1,
            member_2: args.p_member_2,
            member_3: null,
            member_4: null,
            member_5: null,
            created_at: '2026-12-14T11:05:00Z',
          },
        ],
        error: null,
      };
    });

    const dupRes = makeMockRes();
    await handler(
      makePostReq(
        {
          event_id: VALID_EVENT_ID,
          student_name: 'Duplicate Student',
          college_name: 'College',
          academic_year: 3,
          member_1: 'Duplicate Student',
        },
        '10.0.0.20',
      ),
      dupRes.res,
    );
    expect(dupRes.getStatus()).toBe(409);
    expect(dupRes.getBody().error.code).toBe('DUPLICATE_REGISTRATION');

    const dbErrRes = makeMockRes();
    await handler(
      makePostReq(
        {
          event_id: VALID_EVENT_ID,
          student_name: 'DB Failure',
          college_name: 'College',
          academic_year: 3,
          member_1: 'DB Failure',
        },
        '10.0.0.21',
      ),
      dbErrRes.res,
    );
    expect(dbErrRes.getStatus()).toBe(500);

    const concurrentCalls = Array.from({ length: 5 }, async (_, idx) => {
      const res = makeMockRes();
      const key = `550e8400-e29b-41d4-a716-44665544020${idx}`;
      await handler(
        makePostReq(
          {
            event_id: VALID_EVENT_ID,
            student_name: `Student ${idx}`,
            college_name: `College ${idx}`,
            academic_year: 4,
            member_1: `Student ${idx}`,
            member_2: `Teammate ${idx}`,
            idempotency_key: key,
          },
          `10.0.1.${idx}`,
        ),
        res.res,
      );
      return res;
    });

    const results = await Promise.all(concurrentCalls);
    expect(results.every((r) => r.getStatus() === 201)).toBe(true);
  });

  it('enforces server-side rate limiting (429) on rapid repeated attempts', async () => {
    mockRpc.mockImplementation(async (fnName: string) => {
      if (fnName === 'check_registration_rate_limit') {
        return { data: [{ allowed: true }], error: null };
      }
      return {
        data: [
          {
            registration_id: 'reg-burst',
            event_id: VALID_EVENT_ID,
            event_title: 'Event',
            event_date: '2026-12-20',
            start_time: null,
            location: null,
            student_name: 'Burst',
            college_name: 'College',
            academic_year: 1,
            member_1: 'Burst',
            member_2: null,
            member_3: null,
            member_4: null,
            member_5: null,
            created_at: '2026-12-14T11:10:00Z',
          },
        ],
        error: null,
      };
    });

    for (let i = 0; i < 10; i += 1) {
      const res = makeMockRes();
      await handler(
        makePostReq(
          {
            event_id: VALID_EVENT_ID,
            student_name: `User ${i}`,
            college_name: 'College',
            academic_year: 1,
            member_1: `User ${i}`,
          },
          '10.0.0.88',
        ),
        res.res,
      );
      expect(res.getStatus()).toBe(201);
    }

    const blocked = makeMockRes();
    await handler(
      makePostReq(
        {
          event_id: VALID_EVENT_ID,
          student_name: 'Blocked User',
          college_name: 'College',
          academic_year: 1,
          member_1: 'Blocked User',
        },
        '10.0.0.88',
      ),
      blocked.res,
    );
    expect(blocked.getStatus()).toBe(429);
    expect(blocked.getBody().error.code).toBe('RATE_LIMIT_EXCEEDED');
    expect(blocked.getHeader('retry-after')).toBeDefined();
  });
});
