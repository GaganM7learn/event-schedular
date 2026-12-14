import { appConfig } from '../config/env';
import type { ApiErrorBody, ApiSuccessBody } from '../types/api';
import { AppApiError } from '../utils/errorUtils';

interface ApiRequestOptions extends Omit<RequestInit, 'body'> {
  body?: unknown;
  token?: string;
  timeoutMs?: number;
}

const DEFAULT_TIMEOUT_MS = 12_000;
const RETRYABLE_STATUS_CODES = new Set([502, 503, 504]);

function delay(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

export async function apiRequest<T>(path: string, options: ApiRequestOptions = {}): Promise<T> {
  const { body, token, headers, timeoutMs = DEFAULT_TIMEOUT_MS, signal, ...rest } = options;
  const method = (rest.method || 'GET').toUpperCase();
  const isIdempotentRead = method === 'GET' || method === 'HEAD';
  const maxAttempts = isIdempotentRead ? 3 : 1;

  const url = `${appConfig.apiBaseUrl}${path}`;
  const requestHeaders = new Headers(headers);
  if (body !== undefined && !requestHeaders.has('Content-Type')) {
    requestHeaders.set('Content-Type', 'application/json');
  }
  if (token) {
    requestHeaders.set('Authorization', `Bearer ${token}`);
  }

  for (let attempt = 1; attempt <= maxAttempts; attempt += 1) {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), timeoutMs);

    const onExternalAbort = () => controller.abort();
    if (signal) {
      if (signal.aborted) {
        clearTimeout(timer);
        throw new AppApiError('Request was cancelled.', { code: 'ABORTED', status: 0 });
      }
      signal.addEventListener('abort', onExternalAbort, { once: true });
    }

    try {
      const response = await fetch(url, {
        ...rest,
        method,
        headers: requestHeaders,
        body: body !== undefined ? JSON.stringify(body) : undefined,
        signal: controller.signal,
      });

      const contentType = response.headers.get('content-type') || '';
      if (!contentType.includes('application/json')) {
        if (isIdempotentRead && RETRYABLE_STATUS_CODES.has(response.status) && attempt < maxAttempts) {
          await delay(200 * attempt + Math.floor(Math.random() * 120));
          continue;
        }
        throw new AppApiError(
          `Server API returned an unexpected response (${response.status}).`,
          {
            code: 'SERVER_UNAVAILABLE',
            status: response.status,
          },
        );
      }

      const payload = (await response.json()) as ApiSuccessBody<T> | ApiErrorBody;

      if (!response.ok || 'error' in payload) {
        if (isIdempotentRead && RETRYABLE_STATUS_CODES.has(response.status) && attempt < maxAttempts) {
          await delay(200 * attempt + Math.floor(Math.random() * 120));
          continue;
        }

        const errPayload = 'error' in payload ? payload.error : undefined;
        throw new AppApiError(
          errPayload?.message || `Request failed with status ${response.status}.`,
          {
            code: errPayload?.code || 'API_ERROR',
            status: response.status,
            details: errPayload?.details,
          },
        );
      }

      return payload.data;
    } catch (err) {
      if (err instanceof AppApiError) {
        throw err;
      }

      if (err instanceof DOMException && err.name === 'AbortError') {
        if (signal?.aborted) {
          throw new AppApiError('Request was cancelled.', { code: 'ABORTED', status: 0 });
        }
        if (isIdempotentRead && attempt < maxAttempts) {
          await delay(250 * attempt);
          continue;
        }
        throw new AppApiError('The server took too long to respond. Please retry.', {
          code: 'REQUEST_TIMEOUT',
          status: 504,
        });
      }

      if (isIdempotentRead && attempt < maxAttempts) {
        await delay(250 * attempt + Math.floor(Math.random() * 120));
        continue;
      }

      throw new AppApiError(
        'Unable to reach the server API. Please check your connection and try again.',
        {
          code: 'NETWORK_ERROR',
          status: 0,
        },
      );
    } finally {
      clearTimeout(timer);
      signal?.removeEventListener('abort', onExternalAbort);
    }
  }

  throw new AppApiError('Request failed after retries.', { code: 'NETWORK_ERROR', status: 0 });
}
