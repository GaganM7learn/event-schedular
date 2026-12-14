import { appConfig } from '../config/env';
import type { HostDashboardSummary } from '../types/api';
import type { EventFormPayload, HostEvent, PublicEvent } from '../types/event';
import { AppApiError } from '../utils/errorUtils';
import {
  getCachedEvents,
  invalidatePublicEventCache,
  setCachedEvents,
} from '../utils/eventCache';
import { apiRequest } from './apiClient';
import { getSupabaseClient } from './supabaseClient';

export interface FetchPublicEventsParams {
  startDate: string;
  endDate: string;
  search?: string;
}

export async function fetchPublicEvents(
  params: FetchPublicEventsParams,
): Promise<PublicEvent[]> {
  if (!appConfig.isSupabaseConfigured) {
    throw new AppApiError(
      'Supabase is not configured yet. Add VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY to your .env file.',
      { code: 'SUPABASE_NOT_CONFIGURED', status: 503 },
    );
  }

  const normalizedSearch = params.search?.trim() || '';
  const cacheKey = `range:${params.startDate}:${params.endDate}:${normalizedSearch.toLowerCase()}`;
  const cached = getCachedEvents(cacheKey);
  if (cached) {
    return cached;
  }

  const query = new URLSearchParams({
    startDate: params.startDate,
    endDate: params.endDate,
  });
  if (normalizedSearch) {
    query.set('search', normalizedSearch);
  }

  try {
    const events = await apiRequest<PublicEvent[]>(`/api/events?${query.toString()}`);
    setCachedEvents(cacheKey, events);
    return events;
  } catch (err) {
    const isLocalProxyMissing =
      import.meta.env.DEV &&
      err instanceof AppApiError &&
      (err.code === 'NETWORK_ERROR' || err.code === 'SERVER_UNAVAILABLE');

    if (!isLocalProxyMissing) {
      throw err;
    }

    const supabase = getSupabaseClient();
    if (!supabase) throw err;

    const { data, error } = await supabase.rpc('list_public_events', {
      p_start_date: params.startDate,
      p_end_date: params.endDate,
    });

    if (error) {
      throw new AppApiError(error.message || 'Failed to load events from Supabase.', {
        code: 'SUPABASE_READ_ERROR',
        status: 500,
      });
    }

    const rows = (data ?? []) as PublicEvent[];
    const term = normalizedSearch.toLowerCase();
    const filtered = term
      ? rows.filter(
          (event) =>
            event.title.toLowerCase().includes(term) ||
            (event.location || '').toLowerCase().includes(term) ||
            (event.description || '').toLowerCase().includes(term),
        )
      : rows;

    setCachedEvents(cacheKey, filtered);
    return filtered;
  }
}

export async function fetchPublicEventById(id: string): Promise<PublicEvent> {
  return apiRequest<PublicEvent>(`/api/events/${encodeURIComponent(id)}`);
}

export async function fetchPublicEventsForDate(dateKey: string): Promise<PublicEvent[]> {
  if (!appConfig.isSupabaseConfigured) {
    throw new AppApiError(
      'Supabase is not configured yet. Add VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY to your .env file.',
      { code: 'SUPABASE_NOT_CONFIGURED', status: 503 },
    );
  }

  const cacheKey = `date:${dateKey}`;
  const cached = getCachedEvents(cacheKey);
  if (cached) {
    return cached;
  }

  const query = new URLSearchParams({ date: dateKey });

  try {
    const events = await apiRequest<PublicEvent[]>(`/api/events?${query.toString()}`);
    setCachedEvents(cacheKey, events, 10_000);
    return events;
  } catch (err) {
    const isLocalProxyMissing =
      import.meta.env.DEV &&
      err instanceof AppApiError &&
      (err.code === 'NETWORK_ERROR' || err.code === 'SERVER_UNAVAILABLE');

    if (!isLocalProxyMissing) {
      throw err;
    }

    const supabase = getSupabaseClient();
    if (!supabase) throw err;

    const { data, error } = await supabase.rpc('list_public_events', {
      p_start_date: dateKey,
      p_end_date: dateKey,
    });

    if (error) {
      throw new AppApiError(error.message || 'Failed to load events for selected date.', {
        code: 'SUPABASE_READ_ERROR',
        status: 500,
      });
    }

    const events = (data ?? []) as PublicEvent[];
    setCachedEvents(cacheKey, events, 10_000);
    return events;
  }
}

export async function fetchHostDashboard(
  accessToken: string,
  todayDateKey: string,
): Promise<HostDashboardSummary> {
  const query = new URLSearchParams({ today: todayDateKey });
  return apiRequest<HostDashboardSummary>(`/api/host/dashboard?${query.toString()}`, {
    token: accessToken,
  });
}

export async function fetchHostEvents(accessToken: string): Promise<HostEvent[]> {
  return apiRequest<HostEvent[]>('/api/host/events', { token: accessToken });
}

export async function createHostEvent(
  payload: EventFormPayload,
  accessToken: string,
): Promise<HostEvent> {
  const created = await apiRequest<HostEvent>('/api/host/events', {
    method: 'POST',
    body: payload,
    token: accessToken,
  });
  invalidatePublicEventCache();
  return created;
}

export async function updateHostEvent(
  id: string,
  payload: Partial<EventFormPayload>,
  accessToken: string,
): Promise<HostEvent> {
  const updated = await apiRequest<HostEvent>(`/api/host/events/${encodeURIComponent(id)}`, {
    method: 'PATCH',
    body: payload,
    token: accessToken,
  });
  invalidatePublicEventCache();
  return updated;
}

export async function archiveHostEvent(
  id: string,
  accessToken: string,
): Promise<HostEvent> {
  const archived = await apiRequest<HostEvent>(`/api/host/events/${encodeURIComponent(id)}`, {
    method: 'DELETE',
    token: accessToken,
  });
  invalidatePublicEventCache();
  return archived;
}
