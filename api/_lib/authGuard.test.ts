import type { VercelRequest } from '@vercel/node';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { requireAuthenticatedHost } from './authGuard';
import { normalizeApiError } from './errorHandler';

const mockGetUser = vi.fn();
const mockMaybeSingle = vi.fn();
const mockEqRole = vi.fn(() => ({ maybeSingle: mockMaybeSingle }));
const mockEqId = vi.fn(() => ({ eq: mockEqRole }));
const mockSelect = vi.fn(() => ({ eq: mockEqId }));
const mockFrom = vi.fn(() => ({ select: mockSelect }));

vi.mock('./supabaseAdmin', () => ({
  getSupabaseAdmin: () => ({
    auth: { getUser: mockGetUser },
    from: mockFrom,
  }),
}));

function makeReq(authorization?: string): VercelRequest {
  return {
    headers: authorization ? { authorization } : {},
  } as unknown as VercelRequest;
}

describe('requireAuthenticatedHost & API error mapping', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('rejects anonymous requests without Bearer token (401)', async () => {
    await expect(requireAuthenticatedHost(makeReq())).rejects.toMatchObject({
      status: 401,
      code: 'AUTH_REQUIRED',
    });
  });

  it('rejects expired or invalid session tokens (401)', async () => {
    mockGetUser.mockResolvedValueOnce({
      data: { user: null },
      error: { message: 'JWT expired' },
    });

    await expect(requireAuthenticatedHost(makeReq('Bearer expired-token'))).rejects.toMatchObject({
      status: 401,
      code: 'INVALID_SESSION',
    });
  });

  it('rejects authenticated users who are not authorized hosts (403)', async () => {
    mockGetUser.mockResolvedValueOnce({
      data: { user: { id: '550e8400-e29b-41d4-a716-446655440099' } },
      error: null,
    });
    mockMaybeSingle.mockResolvedValueOnce({
      data: null,
      error: null,
    });

    await expect(requireAuthenticatedHost(makeReq('Bearer student-jwt'))).rejects.toMatchObject({
      status: 403,
      code: 'HOST_FORBIDDEN',
    });
  });

  it('authorizes verified host accounts present in host_profiles', async () => {
    mockGetUser.mockResolvedValueOnce({
      data: { user: { id: '550e8400-e29b-41d4-a716-446655440010' } },
      error: null,
    });
    mockMaybeSingle.mockResolvedValueOnce({
      data: {
        id: '550e8400-e29b-41d4-a716-446655440010',
        email: 'coordinator@university.edu',
        role: 'host',
      },
      error: null,
    });

    const host = await requireAuthenticatedHost(makeReq('Bearer valid-host-jwt'));
    expect(host).toEqual({
      id: '550e8400-e29b-41d4-a716-446655440010',
      email: 'coordinator@university.edu',
      role: 'host',
    });
  });

  it('normalizes database archival and date-mismatch errors cleanly', () => {
    expect(normalizeApiError({ code: 'P0003', message: 'EVENT_ARCHIVED' }).status).toBe(409);
    expect(normalizeApiError({ message: 'EVENT_DATE_MISMATCH' }).status).toBe(400);
    expect(normalizeApiError({ code: '23503', message: 'fk' }).status).toBe(409);
  });
});
