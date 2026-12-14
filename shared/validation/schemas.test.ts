import { describe, expect, it } from 'vitest';
import { eventInputSchema, eventUpdateSchema } from './eventSchema';
import {
  hostExportQuerySchema,
  hostLoginSchema,
  hostRegistrationsQuerySchema,
  studentRegistrationSchema,
} from './registrationSchema';

describe('shared validation schemas', () => {
  it('validates event input with optional fields omitted or populated', () => {
    const minimal = eventInputSchema.safeParse({
      title: 'Open Hackathon',
      event_date: '2026-12-20',
    });
    expect(minimal.success).toBe(true);
    if (minimal.success) {
      expect(minimal.data.start_time).toBeNull();
      expect(minimal.data.end_time).toBeNull();
      expect(minimal.data.location).toBeNull();
      expect(minimal.data.is_active).toBe(true);
    }

    const full = eventInputSchema.safeParse({
      title: 'Cloud Architecture Workshop',
      description: 'Hands-on session',
      event_date: '2026-12-20',
      start_time: '14:00',
      end_time: '16:30',
      location: 'Auditorium B',
      is_active: true,
    });
    expect(full.success).toBe(true);
  });

  it('rejects impossible calendar dates, end_time without start_time, and inverted times', () => {
    const badDate = eventInputSchema.safeParse({
      title: 'Invalid Date Event',
      event_date: '2026-02-30',
    });
    expect(badDate.success).toBe(false);

    const endWithoutStart = eventInputSchema.safeParse({
      title: 'Missing Start',
      event_date: '2026-12-20',
      end_time: '14:00',
    });
    expect(endWithoutStart.success).toBe(false);

    const badTime = eventInputSchema.safeParse({
      title: 'Inverted Time Event',
      event_date: '2026-12-20',
      start_time: '15:00',
      end_time: '14:00',
    });
    expect(badTime.success).toBe(false);
  });

  it('validates student/team registration payloads, academic_year bounds (1-4), and optional members', () => {
    const valid = studentRegistrationSchema.safeParse({
      event_id: '550e8400-e29b-41d4-a716-446655440000',
      student_name: '  Avery Chen ',
      college_name: 'National Institute of Technology',
      academic_year: '3',
      member_1: 'Avery Chen',
      member_2: '  Priya Nair ',
      member_3: '',
      member_4: null,
    });

    expect(valid.success).toBe(true);
    if (valid.success) {
      expect(valid.data.student_name).toBe('Avery Chen');
      expect(valid.data.academic_year).toBe(3);
      expect(valid.data.member_2).toBe('Priya Nair');
      expect(valid.data.member_3).toBeNull();
      expect(valid.data.member_4).toBeNull();
    }

    const outOfRangeYear = studentRegistrationSchema.safeParse({
      event_id: '550e8400-e29b-41d4-a716-446655440000',
      student_name: 'Avery Chen',
      college_name: 'Tech College',
      academic_year: 5,
      member_1: 'Avery Chen',
    });
    expect(outOfRangeYear.success).toBe(false);
  });

  it('rejects malformed host login credentials', () => {
    const result = hostLoginSchema.safeParse({
      email: 'not-an-email',
      password: '123',
    });
    expect(result.success).toBe(false);
  });

  it('validates partial event updates and archival flags without overwriting omitted fields', () => {
    const result = eventUpdateSchema.safeParse({
      is_active: false,
    });

    expect(result.success).toBe(true);
    if (result.success) {
      expect(result.data).toEqual({ is_active: false });
      expect('title' in result.data).toBe(false);
    }
  });

  it('validates paginated registration filter queries and export options', () => {
    const regQuery = hostRegistrationsQuerySchema.safeParse({
      eventDate: '2026-12-14',
      academicYear: '2',
      college: 'State Tech',
      page: '2',
      pageSize: '20',
    });
    expect(regQuery.success).toBe(true);
    if (regQuery.success) {
      expect(regQuery.data.page).toBe(2);
      expect(regQuery.data.pageSize).toBe(20);
      expect(regQuery.data.academicYear).toBe(2);
    }

    const exportQuery = hostExportQuerySchema.safeParse({
      scope: 'date',
      format: 'json',
      eventDate: '2026-12-14',
    });
    expect(exportQuery.success).toBe(true);
    if (exportQuery.success) {
      expect(exportQuery.data.scope).toBe('date');
      expect(exportQuery.data.format).toBe('json');
    }
  });
});
