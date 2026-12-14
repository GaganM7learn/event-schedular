import { appConfig } from '../config/env';
import type {
  PaginatedRegistrationsResult,
  RegistrationConfirmation,
  StudentRegistrationPayload,
} from '../types/registration';
import { AppApiError } from '../utils/errorUtils';
import { invalidatePublicEventCache } from '../utils/eventCache';
import { apiRequest } from './apiClient';

export async function submitStudentRegistration(
  payload: StudentRegistrationPayload,
): Promise<RegistrationConfirmation> {
  const headers: Record<string, string> = {};
  if (payload.idempotency_key) {
    headers['Idempotency-Key'] = payload.idempotency_key;
  }

  const result = await apiRequest<RegistrationConfirmation>('/api/registrations', {
    method: 'POST',
    headers,
    body: payload,
  });
  invalidatePublicEventCache();
  return result;
}

export interface HostRegistrationFilters {
  eventId?: string;
  month?: string;
  eventDate?: string;
  college?: string;
  academicYear?: number | '';
  search?: string;
  page?: number;
  pageSize?: number;
}

export type ExportScope = 'event' | 'date' | 'all' | 'filtered';
export type ExportFormat = 'xlsx' | 'json';

export async function fetchHostRegistrations(
  accessToken: string,
  filters: HostRegistrationFilters = {},
): Promise<PaginatedRegistrationsResult> {
  const query = new URLSearchParams();
  if (filters.eventId) query.set('eventId', filters.eventId);
  if (filters.month) query.set('month', filters.month);
  if (filters.eventDate) query.set('eventDate', filters.eventDate);
  if (filters.college?.trim()) query.set('college', filters.college.trim());
  if (filters.academicYear) query.set('academicYear', String(filters.academicYear));
  if (filters.search?.trim()) query.set('search', filters.search.trim());
  if (filters.page) query.set('page', String(filters.page));
  if (filters.pageSize) query.set('pageSize', String(filters.pageSize));

  const qs = query.toString();
  return apiRequest<PaginatedRegistrationsResult>(
    `/api/host/registrations${qs ? `?${qs}` : ''}`,
    { token: accessToken },
  );
}

export async function downloadRegistrationsExport(
  accessToken: string,
  options: {
    scope: ExportScope;
    format: ExportFormat;
    filters?: Omit<HostRegistrationFilters, 'page' | 'pageSize'>;
  },
): Promise<{ blob: Blob; filename: string }> {
  const query = new URLSearchParams({
    scope: options.scope,
    format: options.format,
  });

  const filters = options.filters ?? {};
  if (options.scope === 'event' && filters.eventId) {
    query.set('eventId', filters.eventId);
  } else if (options.scope === 'date' && filters.eventDate) {
    query.set('eventDate', filters.eventDate);
  } else if (options.scope === 'filtered') {
    if (filters.eventId) query.set('eventId', filters.eventId);
    if (filters.month) query.set('month', filters.month);
    if (filters.eventDate) query.set('eventDate', filters.eventDate);
    if (filters.college?.trim()) query.set('college', filters.college.trim());
    if (filters.academicYear) query.set('academicYear', String(filters.academicYear));
    if (filters.search?.trim()) query.set('search', filters.search.trim());
  }

  const url = `${appConfig.apiBaseUrl}/api/host/export?${query.toString()}`;
  const response = await fetch(url, {
    headers: {
      Authorization: `Bearer ${accessToken}`,
    },
  });

  if (!response.ok) {
    let message = `Export failed with status ${response.status}.`;
    let code = 'EXPORT_FAILED';
    try {
      const json = (await response.json()) as { error?: { message?: string; code?: string } };
      if (json.error?.message) {
        message = json.error.message;
      }
      if (json.error?.code) {
        code = json.error.code;
      }
    } catch {
      // ignore non-JSON error body
    }
    throw new AppApiError(message, { code, status: response.status });
  }

  const disposition = response.headers.get('content-disposition') || '';
  const match = disposition.match(/filename="?([^"]+)"?/i);
  const fallbackExt = options.format === 'json' ? 'json' : 'xlsx';
  const filename = match?.[1] || `student-registrations.${fallbackExt}`;
  const blob = await response.blob();

  return { blob, filename };
}
