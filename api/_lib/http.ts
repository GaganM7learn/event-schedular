import type { VercelRequest, VercelResponse } from '@vercel/node';
import { HttpError, normalizeApiError } from './errorHandler';
import { createRequestId, logStructured } from './logger';

export function sendSuccess<T>(
  res: VercelResponse,
  data: T,
  status = 200,
  options: { cacheControl?: string } = {},
): void {
  res.setHeader('Cache-Control', options.cacheControl ?? 'no-store');
  res.status(status).json({ data });
}

export function sendError(
  res: VercelResponse,
  error: unknown,
  req?: VercelRequest,
): void {
  const normalized = normalizeApiError(error);
  const requestId = createRequestId();
  res.setHeader('Cache-Control', 'no-store');
  res.setHeader('X-Request-Id', requestId);

  logStructured(normalized.status >= 500 ? 'error' : 'warn', 'api_error', {
    requestId,
    method: req?.method,
    url: req?.url,
    status: normalized.status,
    code: normalized.body.error.code,
  });

  res.status(normalized.status).json(normalized.body);
}

export function assertMethod(
  req: VercelRequest,
  res: VercelResponse,
  allowedMethods: string[],
): string {
  const method = (req.method || 'GET').toUpperCase();
  if (!allowedMethods.includes(method)) {
    res.setHeader('Allow', allowedMethods.join(', '));
    throw new HttpError(
      405,
      'METHOD_NOT_ALLOWED',
      `HTTP method ${method} is not allowed on this route.`,
    );
  }
  return method;
}

export function getQueryParam(req: VercelRequest, key: string): string | undefined {
  const raw = req.query?.[key];
  if (typeof raw === 'string') return raw;
  if (Array.isArray(raw) && raw.length > 0) return raw[0];
  return undefined;
}

export function parseJsonBody(req: VercelRequest): unknown {
  const rawContentType = req.headers?.['content-type'];
  if (typeof rawContentType === 'string' && !rawContentType.toLowerCase().includes('application/json')) {
    throw new HttpError(
      415,
      'UNSUPPORTED_MEDIA_TYPE',
      'Content-Type must be application/json.',
    );
  }

  if (req.body === undefined || req.body === null) {
    return {};
  }
  if (typeof req.body === 'string') {
    const trimmed = req.body.trim();
    if (!trimmed) return {};
    try {
      return JSON.parse(trimmed);
    } catch {
      throw new HttpError(400, 'INVALID_JSON', 'Request body must be valid JSON.');
    }
  }
  return req.body;
}
