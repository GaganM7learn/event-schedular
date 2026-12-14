import { createHash } from 'node:crypto';
import type { SupabaseClient } from '@supabase/supabase-js';
import type { VercelRequest, VercelResponse } from '@vercel/node';
import { HttpError } from './errorHandler';

const WINDOW_SECONDS = 60;
const MAX_REQUESTS_PER_WINDOW = 10;

interface MemoryBucket {
  count: number;
  windowStartMs: number;
}

const memoryBuckets = new Map<string, MemoryBucket>();

export function extractClientIp(req: VercelRequest): string {
  const forwarded = req.headers['x-forwarded-for'];
  if (typeof forwarded === 'string' && forwarded.trim()) {
    return forwarded.split(',')[0].trim();
  }
  if (Array.isArray(forwarded) && forwarded.length > 0) {
    return forwarded[0].trim();
  }
  const realIp = req.headers['x-real-ip'];
  if (typeof realIp === 'string' && realIp.trim()) {
    return realIp.trim();
  }
  return req.socket?.remoteAddress || 'unknown';
}

export function hashClientIdentifier(ip: string): string {
  return createHash('sha256').update(`reg:${ip}`).digest('hex').slice(0, 32);
}

function checkMemoryBurstLimit(bucketKey: string): { allowed: boolean; retryAfter: number } {
  const now = Date.now();
  const existing = memoryBuckets.get(bucketKey);

  if (!existing || now - existing.windowStartMs >= WINDOW_SECONDS * 1000) {
    memoryBuckets.set(bucketKey, { count: 1, windowStartMs: now });
    return { allowed: true, retryAfter: 0 };
  }

  if (existing.count >= MAX_REQUESTS_PER_WINDOW) {
    const retryAfter = Math.max(
      1,
      Math.ceil((existing.windowStartMs + WINDOW_SECONDS * 1000 - now) / 1000),
    );
    return { allowed: false, retryAfter };
  }

  existing.count += 1;
  return { allowed: true, retryAfter: 0 };
}

/**
 * Optional Upstash Redis REST fixed-window limiter (only active when env vars are supplied).
 */
async function checkOptionalUpstashRateLimit(
  bucketKey: string,
): Promise<{ allowed: boolean; retryAfter: number } | null> {
  const redisUrl = (process.env.UPSTASH_REDIS_REST_URL || '').trim().replace(/\/+$/, '');
  const redisToken = (process.env.UPSTASH_REDIS_REST_TOKEN || '').trim();
  if (!redisUrl || !redisToken) {
    return null;
  }

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 1500);

  try {
    const key = `ratelimit:reg:${bucketKey}`;
    const response = await fetch(`${redisUrl}/pipeline`, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${redisToken}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify([
        ['INCR', key],
        ['EXPIRE', key, WINDOW_SECONDS, 'NX'],
        ['TTL', key],
      ]),
      signal: controller.signal,
    });

    if (!response.ok) return null;
    const results = (await response.json()) as Array<{ result?: number }>;
    const count = Number(results?.[0]?.result ?? 0);
    const ttl = Math.max(1, Number(results?.[2]?.result ?? WINDOW_SECONDS));

    if (count > MAX_REQUESTS_PER_WINDOW) {
      return { allowed: false, retryAfter: ttl };
    }
    return { allowed: true, retryAfter: 0 };
  } catch {
    return null;
  } finally {
    clearTimeout(timeout);
  }
}

export async function enforceRegistrationRateLimit(
  req: VercelRequest,
  res: VercelResponse,
  supabaseAdmin: SupabaseClient,
): Promise<void> {
  const ip = extractClientIp(req);
  const bucketKey = hashClientIdentifier(ip);

  const memCheck = checkMemoryBurstLimit(bucketKey);
  if (!memCheck.allowed) {
    res.setHeader('Retry-After', String(memCheck.retryAfter));
    throw new HttpError(
      429,
      'RATE_LIMIT_EXCEEDED',
      `Too many registration attempts. Please wait ${memCheck.retryAfter} seconds before trying again.`,
    );
  }

  // Prefer optional Upstash Redis when configured; otherwise use PostgreSQL RPC.
  const redisCheck = await checkOptionalUpstashRateLimit(bucketKey);
  if (redisCheck) {
    if (!redisCheck.allowed) {
      res.setHeader('Retry-After', String(redisCheck.retryAfter));
      throw new HttpError(
        429,
        'RATE_LIMIT_EXCEEDED',
        `Too many registration attempts. Please wait ${redisCheck.retryAfter} seconds before trying again.`,
      );
    }
    return;
  }

  const { data, error } = await supabaseAdmin.rpc('check_registration_rate_limit', {
    p_bucket_key: bucketKey,
    p_window_seconds: WINDOW_SECONDS,
    p_max_requests: MAX_REQUESTS_PER_WINDOW,
  });

  if (error || !data) {
    return;
  }

  const row = (Array.isArray(data) ? data[0] : data) as
    | { allowed?: boolean; retry_after_seconds?: number }
    | undefined;

  if (row && row.allowed === false) {
    const retryAfter = row.retry_after_seconds ?? WINDOW_SECONDS;
    res.setHeader('Retry-After', String(retryAfter));
    throw new HttpError(
      429,
      'RATE_LIMIT_EXCEEDED',
      `Too many registration attempts. Please wait ${retryAfter} seconds before trying again.`,
    );
  }
}

export function resetMemoryRateLimitsForTests(): void {
  memoryBuckets.clear();
}
