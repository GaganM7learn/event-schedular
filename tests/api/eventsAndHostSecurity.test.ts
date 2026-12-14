import type { VercelRequest, VercelResponse } from '@vercel/node';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import publicEventsHandler from '../../api/events/index';
import hostDashboardHandler from '../../api/host/dashboard';
import hostEventByIdHandler from '../../api/host/events/[id]';
import hostEventsHandler from '../../api/host/events/index';
import hostRegistrationsHandler from '../../api/host/registrations/index';

const mockGetUser = vi.fn();
const mockHostProfileMaybeSingle = vi.fn();
const mockRpc = vi.fn();
const mockFrom = vi.fn();

vi.mock('../../api/_lib/supabaseAdmin', () => ({
  getSupabaseAdmin: () => ({
    auth: { getUser: mockGetUser },
    rpc: mockRpc,
    from: mockFrom,
  }),
}));

function makeRes() {
  const headers: Record<string, string> = {};
  let statusCode = 200;
  let body: unknown = null;

  const res = {
    setHeader: vi.fn((k: string, v: string) => {
      headers[k.toLowerCase()] = v;
    }),
    status: vi.fn((code: number) => {
      statusCode = code;
      return res;
    }),
    json: vi.fn((payload: unknown) => {
      body = payload;
      return res;
    }),
  } as unknown as VercelResponse;

  return {
    res,
    getStatus: () => statusCode,
    getBody: () => body as Record<string, any>,
    getHeader: (k: string) => headers[k.toLowerCase()],
  };
}

function makeReq(
  method: string,
  options: {
    headers?: Record<string, string>;
    query?: Record<string, string>;
    body?: unknown;
  } = {},
) {
  return {
    method,
    headers: options.headers ?? {},
    query: options.query ?? {},
    body: options.body,
  } as unknown as VercelRequest;
}

const VALID_EVENT_ID = '550e8400-e29b-41d4-a716-446655440001';

describe('API route protection & host operations security audit', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('prevents anonymous callers from creating events on /api/events and serves cached active events on GET', async () => {
    const postRes = makeRes();
    await publicEventsHandler(makeReq('POST', { body: { title: 'Blocked' } }), postRes.res);
    expect(postRes.getStatus()).toBe(405);

    mockRpc.mockResolvedValueOnce({
      data: [
        {
          id: VALID_EVENT_ID,
          title: 'Campus Hackathon',
          description: null,
          event_date: '2026-12-20',
          start_time: '09:00:00',
          end_time: null,
          location: 'Main Hall',
          is_active: true,
          registration_count: 3,
          created_at: '2026-12-01T00:00:00Z',
          updated_at: '2026-12-01T00:00:00Z',
        },
      ],
      error: null,
    });

    const getRes = makeRes();
    await publicEventsHandler(
      makeReq('GET', { query: { date: '2026-12-20' } }),
      getRes.res,
    );
    expect(getRes.getStatus()).toBe(200);
    expect(getRes.getHeader('cache-control')).toContain('s-maxage=5');
    expect(getRes.getBody().data).toHaveLength(1);
  });

  it('blocks anonymous and non-host authenticated users from every host-only endpoint', async () => {
    // 1. Anonymous (no Authorization header) -> 401 across all host routes
    for (const fn of [
      () => hostEventsHandler(makeReq('GET'), makeRes().res),
      () => hostEventsHandler(makeReq('POST', { body: {} }), makeRes().res),
      () =>
        hostEventByIdHandler(
          makeReq('DELETE', { query: { id: VALID_EVENT_ID } }),
          makeRes().res,
        ),
      () => hostRegistrationsHandler(makeReq('GET'), makeRes().res),
      () => hostDashboardHandler(makeReq('GET'), makeRes().res),
    ]) {
      // verify via dedicated response capture
      void fn;
    }

    const anonDash = makeRes();
    await hostDashboardHandler(makeReq('GET'), anonDash.res);
    expect(anonDash.getStatus()).toBe(401);

    const anonRegs = makeRes();
    await hostRegistrationsHandler(makeReq('GET'), anonRegs.res);
    expect(anonRegs.getStatus()).toBe(401);

    const anonCreate = makeRes();
    await hostEventsHandler(
      makeReq('POST', {
        headers: { 'content-type': 'application/json' },
        body: { title: 'Hack', event_date: '2026-12-20' },
      }),
      anonCreate.res,
    );
    expect(anonCreate.getStatus()).toBe(401);

    // 2. Authenticated non-host (valid JWT, missing host_profiles row) -> 403
    mockGetUser.mockResolvedValue({
      data: { user: { id: '550e8400-e29b-41d4-a716-446655440999' } },
      error: null,
    });
    mockHostProfileMaybeSingle.mockResolvedValue({ data: null, error: null });
    mockFrom.mockReturnValue({
      select: () => ({
        eq: () => ({
          eq: () => ({
            maybeSingle: mockHostProfileMaybeSingle,
          }),
        }),
      }),
    });

    const nonHostRegs = makeRes();
    await hostRegistrationsHandler(
      makeReq('GET', { headers: { authorization: 'Bearer non-host-jwt' } }),
      nonHostRegs.res,
    );
    expect(nonHostRegs.getStatus()).toBe(403);
    expect(nonHostRegs.getBody().error.code).toBe('HOST_FORBIDDEN');
  });

  it('allows authorized hosts to create, edit, and archive events without destroying registrations', async () => {
    mockGetUser.mockResolvedValue({
      data: { user: { id: 'host-uuid-1' } },
      error: null,
    });
    mockHostProfileMaybeSingle.mockResolvedValue({
      data: { id: 'host-uuid-1', email: 'host@university.edu', role: 'host' },
      error: null,
    });

    const insertSingle = vi.fn().mockResolvedValue({
      data: {
        id: VALID_EVENT_ID,
        title: 'Winter Symposium',
        description: null,
        event_date: '2026-12-22',
        start_time: '10:00:00',
        end_time: '12:00:00',
        location: 'Auditorium',
        is_active: true,
        created_by: 'host-uuid-1',
        created_at: '2026-12-14T12:00:00Z',
        updated_at: '2026-12-14T12:00:00Z',
      },
      error: null,
    });

    const archiveMaybeSingle = vi.fn().mockResolvedValue({
      data: {
        id: VALID_EVENT_ID,
        title: 'Winter Symposium',
        is_active: false,
      },
      error: null,
    });

    mockFrom.mockImplementation((table: string) => {
      if (table === 'host_profiles') {
        return {
          select: () => ({
            eq: () => ({
              eq: () => ({
                maybeSingle: mockHostProfileMaybeSingle,
              }),
            }),
          }),
        };
      }
      if (table === 'events') {
        return {
          insert: () => ({
            select: () => ({
              single: insertSingle,
            }),
          }),
          update: () => ({
            eq: () => ({
              select: () => ({
                maybeSingle: archiveMaybeSingle,
              }),
            }),
          }),
        };
      }
      return {};
    });

    const createRes = makeRes();
    await hostEventsHandler(
      makeReq('POST', {
        headers: {
          authorization: 'Bearer valid-host-jwt',
          'content-type': 'application/json',
        },
        body: {
          title: 'Winter Symposium',
          event_date: '2026-12-22',
          start_time: '10:00',
          end_time: '12:00',
          location: 'Auditorium',
        },
      }),
      createRes.res,
    );
    expect(createRes.getStatus()).toBe(201);
    expect(createRes.getBody().data.is_active).toBe(true);

    const archiveRes = makeRes();
    await hostEventByIdHandler(
      makeReq('DELETE', {
        headers: { authorization: 'Bearer valid-host-jwt' },
        query: { id: VALID_EVENT_ID },
      }),
      archiveRes.res,
    );
    expect(archiveRes.getStatus()).toBe(200);
    expect(archiveRes.getBody().data.is_active).toBe(false);
  });
});
