import type { VercelRequest, VercelResponse } from '@vercel/node';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import handler from '../../api/host/export';

const mockRequireAuthenticatedHost = vi.fn((..._args: unknown[]) =>
  Promise.resolve({
    id: 'host-1',
    email: 'host@university.edu',
    role: 'host',
  }),
);
vi.mock('../../api/_lib/authGuard', () => ({
  requireAuthenticatedHost: (...args: unknown[]) => mockRequireAuthenticatedHost(...args),
}));

const mockRange = vi.fn();
const mockApplyFilters = vi.fn((..._args: unknown[]) => ({ range: mockRange }));
vi.mock('../../api/_lib/registrationQueries', () => ({
  applyRegistrationFilters: (...args: unknown[]) => mockApplyFilters(...args),
  normalizeJoinedEventRow: (r: unknown) => r,
}));

const mockEventMaybeSingle = vi.fn();
vi.mock('../../api/_lib/supabaseAdmin', () => ({
  getSupabaseAdmin: () => ({
    from: () => ({
      select: () => ({
        eq: () => ({
          maybeSingle: mockEventMaybeSingle,
        }),
      }),
    }),
  }),
}));

function makeMockRes() {
  const headers: Record<string, string> = {};
  let statusCode = 200;
  let sentBody: unknown = null;

  const res = {
    setHeader: vi.fn((k: string, v: string) => {
      headers[k.toLowerCase()] = v;
    }),
    status: vi.fn((code: number) => {
      statusCode = code;
      return res;
    }),
    json: vi.fn((payload: unknown) => {
      sentBody = payload;
      return res;
    }),
    send: vi.fn((payload: unknown) => {
      sentBody = payload;
      return res;
    }),
  } as unknown as VercelResponse;

  return {
    res,
    getStatus: () => statusCode,
    getBody: () => sentBody,
    getHeader: (k: string) => headers[k.toLowerCase()],
  };
}

function makeGetReq(query: Record<string, string>) {
  return {
    method: 'GET',
    headers: { authorization: 'Bearer mock-jwt' },
    query,
  } as unknown as VercelRequest;
}

const VALID_EVENT_ID = '550e8400-e29b-41d4-a716-446655440001';

describe('GET /api/host/export', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockRequireAuthenticatedHost.mockResolvedValue({
      id: 'host-1',
      email: 'host@university.edu',
      role: 'host',
    });
    mockEventMaybeSingle.mockResolvedValue({
      data: { id: VALID_EVENT_ID, title: 'Robotics Seminar', event_date: '2026-12-20' },
      error: null,
    });
  });

  it('blocks unauthenticated callers from exporting student records', async () => {
    const { HttpError } = await import('../../api/_lib/errorHandler');
    mockRequireAuthenticatedHost.mockRejectedValueOnce(
      new HttpError(401, 'AUTH_REQUIRED', 'Host authentication token is required.'),
    );

    const mock = makeMockRes();
    await handler(makeGetReq({ scope: 'all', format: 'xlsx' }), mock.res);
    expect(mock.getStatus()).toBe(401);
  });

  it('rejects missing scope parameters and oversized exports (> 10,000 rows)', async () => {
    const missingEvent = makeMockRes();
    await handler(makeGetReq({ scope: 'event', format: 'xlsx' }), missingEvent.res);
    expect(missingEvent.getStatus()).toBe(400);

    mockRange.mockResolvedValueOnce({ count: 10001, data: [], error: null });
    const oversized = makeMockRes();
    await handler(makeGetReq({ scope: 'all', format: 'xlsx' }), oversized.res);
    expect(oversized.getStatus()).toBe(413);
  });

  it('streams structured JSON and Excel .xlsx downloads for authorized hosts', async () => {
    const dbRow = {
      id: 'reg-1',
      event_id: VALID_EVENT_ID,
      event_date: '2026-12-20',
      student_name: 'Maya Lin',
      college_name: 'Tech University',
      academic_year: 2,
      member_1: 'Maya Lin',
      member_2: 'Arjun Rao',
      member_3: null,
      member_4: null,
      member_5: null,
      created_at: '2026-12-14T10:00:00.000Z',
      event: {
        id: VALID_EVENT_ID,
        title: 'Robotics Seminar',
        event_date: '2026-12-20',
      },
    };

    mockRange
      .mockResolvedValueOnce({ count: 1, data: [dbRow], error: null })
      .mockResolvedValueOnce({ data: [dbRow], error: null });

    const jsonMock = makeMockRes();
    await handler(
      makeGetReq({ scope: 'event', eventId: VALID_EVENT_ID, format: 'json' }),
      jsonMock.res,
    );
    expect(jsonMock.getStatus()).toBe(200);
    expect(jsonMock.getHeader('content-type')).toContain('application/json');
    expect(jsonMock.getHeader('content-disposition')).toContain('.json');
    const parsed = JSON.parse(String(jsonMock.getBody()));
    expect(parsed.event.title).toBe('Robotics Seminar');
    expect(parsed.registrations[0].team_members).toEqual(['Maya Lin', 'Arjun Rao']);

    mockRange
      .mockResolvedValueOnce({ count: 1, data: [dbRow], error: null })
      .mockResolvedValueOnce({ data: [dbRow], error: null });

    const xlsxMock = makeMockRes();
    await handler(
      makeGetReq({ scope: 'event', eventId: VALID_EVENT_ID, format: 'xlsx' }),
      xlsxMock.res,
    );
    expect(xlsxMock.getStatus()).toBe(200);
    expect(xlsxMock.getHeader('content-type')).toContain(
      'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
    );
    expect(xlsxMock.getHeader('content-disposition')).toContain('.xlsx');
    expect(Buffer.isBuffer(xlsxMock.getBody())).toBe(true);
  });
});
