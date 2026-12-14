import type { SupabaseClient } from '@supabase/supabase-js';

export const REGISTRATION_WITH_EVENT_SELECT = `
  id,
  event_id,
  event_date,
  student_name,
  college_name,
  academic_year,
  member_1,
  member_2,
  member_3,
  member_4,
  member_5,
  created_at,
  updated_at,
  event:events (
    id,
    title,
    event_date,
    start_time,
    end_time,
    location,
    is_active
  )
`;

export function getMonthDateBounds(month: string): { start: string; end: string } {
  const [yearStr, monthStr] = month.split('-');
  const year = Number(yearStr);
  const monthIdx = Number(monthStr) - 1;
  const lastDay = new Date(Date.UTC(year, monthIdx + 1, 0)).getUTCDate();
  return {
    start: `${month}-01`,
    end: `${month}-${String(lastDay).padStart(2, '0')}`,
  };
}

/**
 * Strips PostgREST logic operators & wildcard tokens to keep .or() and .ilike() filters safe.
 */
export function sanitizeFilterToken(raw: string): string {
  return raw.replace(/[,()%_\\*]/g, ' ').replace(/\s+/g, ' ').trim();
}

export interface NormalizedRegistrationQueryFilters {
  eventId?: string;
  eventDate?: string;
  month?: string;
  college?: string;
  academicYear?: number | '';
  search?: string;
}

export function applyRegistrationFilters(
  supabaseAdmin: SupabaseClient,
  filters: NormalizedRegistrationQueryFilters,
  options: { withCount?: boolean } = {},
) {
  let query = supabaseAdmin
    .from('registrations')
    .select(REGISTRATION_WITH_EVENT_SELECT, options.withCount ? { count: 'exact' } : undefined)
    .order('created_at', { ascending: false });

  if (filters.eventId) {
    query = query.eq('event_id', filters.eventId);
  }

  if (filters.eventDate) {
    query = query.eq('event_date', filters.eventDate);
  } else if (filters.month) {
    const bounds = getMonthDateBounds(filters.month);
    query = query.gte('event_date', bounds.start).lte('event_date', bounds.end);
  }

  if (filters.academicYear) {
    query = query.eq('academic_year', Number(filters.academicYear));
  }

  if (filters.college) {
    const cleanCollege = sanitizeFilterToken(filters.college);
    if (cleanCollege) {
      query = query.ilike('college_name', `%${cleanCollege}%`);
    }
  }

  if (filters.search) {
    const cleanSearch = sanitizeFilterToken(filters.search);
    if (cleanSearch) {
      const pattern = `%${cleanSearch}%`;
      query = query.or(
        [
          `student_name.ilike.${pattern}`,
          `college_name.ilike.${pattern}`,
          `member_1.ilike.${pattern}`,
          `member_2.ilike.${pattern}`,
          `member_3.ilike.${pattern}`,
          `member_4.ilike.${pattern}`,
          `member_5.ilike.${pattern}`,
        ].join(','),
      );
    }
  }

  return query;
}

export function normalizeJoinedEventRow<T extends { event?: unknown }>(row: T) {
  return {
    ...row,
    event: Array.isArray(row.event) ? row.event[0] : row.event,
  };
}
