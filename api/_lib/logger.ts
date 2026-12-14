import { randomUUID } from 'node:crypto';
import { HttpError } from './errorHandler';

export type LogLevel = 'info' | 'warn' | 'error';

export function createRequestId(): string {
  return randomUUID().slice(0, 12);
}

export function logStructured(
  level: LogLevel,
  event: string,
  fields: Record<string, unknown> = {},
): void {
  const payload = {
    timestamp: new Date().toISOString(),
    level,
    event,
    ...fields,
  };
  const line = JSON.stringify(payload);
  if (level === 'error') {
    console.error(line);
  } else if (level === 'warn') {
    console.warn(line);
  } else {
    console.info(line);
  }
}

export async function withTimeout<T>(
  operation: PromiseLike<T>,
  timeoutMs = 8000,
  operationName = 'Database operation',
): Promise<T> {
  let timer: ReturnType<typeof setTimeout> | undefined;

  const timeoutPromise = new Promise<never>((_, reject) => {
    timer = setTimeout(() => {
      reject(
        new HttpError(
          504,
          'REQUEST_TIMEOUT',
          `${operationName} timed out after ${timeoutMs}ms. Please try again.`,
        ),
      );
    }, timeoutMs);
  });

  try {
    return await Promise.race([Promise.resolve(operation), timeoutPromise]);
  } finally {
    if (timer !== undefined) {
      clearTimeout(timer);
    }
  }
}
