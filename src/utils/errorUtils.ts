export class AppApiError extends Error {
  readonly code: string;
  readonly status: number;
  readonly details?: Record<string, string[]>;

  constructor(
    message: string,
    options: {
      code?: string;
      status?: number;
      details?: Record<string, string[]>;
    } = {},
  ) {
    super(message);
    this.name = 'AppApiError';
    this.code = options.code ?? 'UNKNOWN_ERROR';
    this.status = options.status ?? 500;
    this.details = options.details;
  }
}

export function extractErrorMessage(error: unknown, fallback = 'An unexpected error occurred.'): string {
  if (error instanceof AppApiError) {
    return error.message;
  }
  if (error instanceof Error && error.message.trim().length > 0) {
    return error.message;
  }
  return fallback;
}
