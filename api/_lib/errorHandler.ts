import { ZodError } from 'zod';
import { formatZodErrors } from '../../shared/validation/common';
import { ServerConfigError } from './env';

export class HttpError extends Error {
  readonly status: number;
  readonly code: string;
  readonly details?: Record<string, string[]>;

  constructor(
    status: number,
    code: string,
    message: string,
    details?: Record<string, string[]>,
  ) {
    super(message);
    this.name = 'HttpError';
    this.status = status;
    this.code = code;
    this.details = details;
  }
}

export interface NormalizedErrorResponse {
  status: number;
  body: {
    error: {
      code: string;
      message: string;
      details?: Record<string, string[]>;
    };
  };
}

export function normalizeApiError(error: unknown): NormalizedErrorResponse {
  if (error instanceof HttpError) {
    return {
      status: error.status,
      body: {
        error: {
          code: error.code,
          message: error.message,
          ...(error.details ? { details: error.details } : {}),
        },
      },
    };
  }

  if (error instanceof ServerConfigError) {
    return {
      status: error.status,
      body: {
        error: {
          code: error.code,
          message: error.message,
        },
      },
    };
  }

  if (error instanceof ZodError) {
    return {
      status: 400,
      body: {
        error: {
          code: 'VALIDATION_ERROR',
          message: 'Please correct the highlighted fields and try again.',
          details: formatZodErrors(error),
        },
      },
    };
  }

  if (typeof error === 'object' && error !== null && ('code' in error || 'message' in error)) {
    const dbErr = error as { code?: string; message?: string };
    const msg = typeof dbErr.message === 'string' ? dbErr.message : '';

    if (
      dbErr.code === 'P0002' ||
      msg.includes('EVENT_NOT_AVAILABLE') ||
      msg.includes('EVENT_NOT_FOUND')
    ) {
      return {
        status: 404,
        body: {
          error: {
            code: 'EVENT_NOT_AVAILABLE',
            message: 'The selected event was not found or has been archived.',
          },
        },
      };
    }

    if (dbErr.code === 'P0003' || msg.includes('EVENT_ARCHIVED')) {
      return {
        status: 409,
        body: {
          error: {
            code: 'EVENT_ARCHIVED',
            message: 'Registrations are closed because this event has been archived.',
          },
        },
      };
    }

    if (msg.includes('EVENT_DATE_MISMATCH')) {
      return {
        status: 400,
        body: {
          error: {
            code: 'EVENT_DATE_MISMATCH',
            message: 'The registration date must match the scheduled event date.',
          },
        },
      };
    }

    if (dbErr.code === '23505' || msg.includes('DUPLICATE_REGISTRATION')) {
      return {
        status: 409,
        body: {
          error: {
            code: 'DUPLICATE_REGISTRATION',
            message: 'A registration for this student and team lead has already been submitted for this event.',
          },
        },
      };
    }

    if (dbErr.code === '23503') {
      return {
        status: 409,
        body: {
          error: {
            code: 'FOREIGN_KEY_CONSTRAINT',
            message: 'This operation conflicts with linked registration records. Archive the event instead.',
          },
        },
      };
    }

    if (dbErr.code === '22P02') {
      return {
        status: 400,
        body: {
          error: {
            code: 'INVALID_IDENTIFIER',
            message: 'The supplied identifier format is invalid.',
          },
        },
      };
    }
  }

  console.error('[API Unhandled Error]', error);
  return {
    status: 500,
    body: {
      error: {
        code: 'INTERNAL_SERVER_ERROR',
        message: 'An unexpected server error occurred. Please try again shortly.',
      },
    },
  };
}
