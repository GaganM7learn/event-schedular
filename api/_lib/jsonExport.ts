import { formatUtcIsoTimestamp, type ExportRegistrationRow } from './excelExport';

export interface StructuredEventMetadata {
  id: string;
  title: string;
  date: string;
}

export interface StructuredRegistrationJsonItem {
  registration_id: string;
  event_id: string;
  event_title: string;
  event_date: string;
  student_name: string;
  college_name: string;
  academic_year: number;
  team_members: string[];
  submitted_at: string;
}

export interface StructuredRegistrationsJsonPayload {
  exported_at: string;
  scope: 'event' | 'date' | 'all' | 'filtered';
  total_count: number;
  event: StructuredEventMetadata | null;
  filters: Record<string, unknown>;
  registrations: StructuredRegistrationJsonItem[];
}

export function buildStructuredRegistrationsJson(
  rows: ExportRegistrationRow[],
  options: {
    scope: 'event' | 'date' | 'all' | 'filtered';
    filters: Record<string, unknown>;
    singleEvent?: StructuredEventMetadata | null;
  },
): StructuredRegistrationsJsonPayload {
  let eventMeta: StructuredEventMetadata | null = options.singleEvent ?? null;

  if (!eventMeta && rows.length > 0) {
    const distinctIds = new Set(rows.map((r) => r.event_id));
    if (distinctIds.size === 1) {
      eventMeta = {
        id: rows[0].event_id,
        title: rows[0].event_title,
        date: rows[0].event_date,
      };
    }
  }

  const registrations: StructuredRegistrationJsonItem[] = rows.map((row) => {
    const team_members = [
      row.member_1,
      row.member_2,
      row.member_3,
      row.member_4,
      row.member_5,
    ].filter((m): m is string => Boolean(m && m.trim().length > 0));

    return {
      registration_id: row.id,
      event_id: row.event_id,
      event_title: row.event_title,
      event_date: row.event_date,
      student_name: row.student_name,
      college_name: row.college_name,
      academic_year: row.academic_year,
      team_members,
      submitted_at: formatUtcIsoTimestamp(row.created_at),
    };
  });

  return {
    exported_at: new Date().toISOString(),
    scope: options.scope,
    total_count: registrations.length,
    event: eventMeta,
    filters: options.filters,
    registrations,
  };
}
