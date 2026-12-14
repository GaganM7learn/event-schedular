import ExcelJS from 'exceljs';
import { describe, expect, it } from 'vitest';
import {
  buildRegistrationsWorkbook,
  buildUniqueSheetName,
  sanitizeSpreadsheetValue,
} from './excelExport';
import { buildStructuredRegistrationsJson } from './jsonExport';

describe('Excel & JSON export utilities', () => {
  it('neutralizes leading spreadsheet formula injection characters', () => {
    expect(sanitizeSpreadsheetValue('=CMD()')).toBe("'=CMD()");
    expect(sanitizeSpreadsheetValue('+1+1')).toBe("'+1+1");
    expect(sanitizeSpreadsheetValue('-SUM(A1)')).toBe("'-SUM(A1)");
    expect(sanitizeSpreadsheetValue('@import')).toBe("'@import");
    expect(sanitizeSpreadsheetValue('Regular Name')).toBe('Regular Name');
  });

  it('sanitizes and deduplicates Excel worksheet names within 31 characters', () => {
    const used = new Set<string>(['all registrations', 'summary']);
    const first = buildUniqueSheetName(
      'Very Long Event Title: Robotics / AI [2026]?',
      '2026-12-20',
      used,
    );
    const second = buildUniqueSheetName(
      'Very Long Event Title: Robotics / AI [2026]?',
      '2026-12-20',
      used,
    );

    expect(first.length).toBeLessThanOrEqual(31);
    expect(second.length).toBeLessThanOrEqual(31);
    expect(first).not.toBe(second);
    expect(first).not.toMatch(/[[\]:*?/\\]/);
  });

  it('builds multi-sheet xlsx workbooks with exact 12 columns and separate sheets per event', async () => {
    const buffer = await buildRegistrationsWorkbook(
      [
        {
          id: 'reg-1',
          event_id: 'evt-1',
          event_title: 'AI Systems Talk',
          event_date: '2026-12-18',
          student_name: 'Maya Lin',
          college_name: 'State Engineering College',
          academic_year: 3,
          member_1: 'Maya Lin',
          member_2: '=malicious',
          member_3: null,
          member_4: null,
          member_5: null,
          created_at: '2026-12-14T10:00:00Z',
        },
        {
          id: 'reg-2',
          event_id: 'evt-2',
          event_title: 'Robotics Expo',
          event_date: '2026-12-19',
          student_name: 'Jordan Patel',
          college_name: 'Metro Tech',
          academic_year: 1,
          member_1: 'Jordan Patel',
          member_2: null,
          member_3: null,
          member_4: null,
          member_5: null,
          created_at: '2026-12-14T11:00:00Z',
        },
      ],
      'December Export',
    );

    expect(buffer.byteLength).toBeGreaterThan(1000);

    const workbook = new ExcelJS.Workbook();
    await workbook.xlsx.load(buffer as unknown as ArrayBuffer);

    const mainSheet = workbook.getWorksheet('All Registrations');
    const summarySheet = workbook.getWorksheet('Summary');
    const aiSheet = workbook.getWorksheet('AI Systems Talk (12-18)');
    const roboticsSheet = workbook.getWorksheet('Robotics Expo (12-19)');

    expect(mainSheet).toBeDefined();
    expect(summarySheet).toBeDefined();
    expect(aiSheet).toBeDefined();
    expect(roboticsSheet).toBeDefined();

    // Verify exact 12 headers
    const rawValues = mainSheet ? (mainSheet.getRow(1).values as unknown[]) : [];
    const headers = rawValues.slice(1);
    expect(headers).toEqual([
      'Registration ID',
      'Student Name',
      'Event Name',
      'Event Date',
      'College',
      'Academic Year',
      'Member 1',
      'Member 2',
      'Member 3',
      'Member 4',
      'Member 5',
      'Submitted At',
    ]);

    expect(mainSheet?.getRow(2).getCell(2).value).toBe('Maya Lin');
    expect(mainSheet?.getRow(2).getCell(8).value).toBe("'=malicious");
    expect(mainSheet?.getRow(2).getCell(11).value).toBe('');
    expect(mainSheet?.getRow(2).getCell(12).value).toBe('2026-12-14T10:00:00.000Z');
  });

  it('builds structured JSON downloads with event metadata and filtered team_members arrays', () => {
    const payload = buildStructuredRegistrationsJson(
      [
        {
          id: 'reg-1',
          event_id: 'evt-1',
          event_title: 'AI Systems Talk',
          event_date: '2026-12-18',
          student_name: 'Maya Lin',
          college_name: 'State Engineering College',
          academic_year: 3,
          member_1: 'Maya Lin',
          member_2: 'Arjun Rao',
          member_3: null,
          member_4: null,
          member_5: null,
          created_at: '2026-12-14T10:00:00Z',
        },
      ],
      {
        scope: 'event',
        filters: { eventId: 'evt-1' },
      },
    );

    expect(payload.event).toEqual({
      id: 'evt-1',
      title: 'AI Systems Talk',
      date: '2026-12-18',
    });
    expect(payload.registrations[0]).toEqual({
      registration_id: 'reg-1',
      event_id: 'evt-1',
      event_title: 'AI Systems Talk',
      event_date: '2026-12-18',
      student_name: 'Maya Lin',
      college_name: 'State Engineering College',
      academic_year: 3,
      team_members: ['Maya Lin', 'Arjun Rao'],
      submitted_at: '2026-12-14T10:00:00.000Z',
    });
  });

  it('benchmarks 1,000-row and 5,000-row multi-event ExcelJS & JSON export throughput', async () => {
    const buildRows = (count: number) =>
      Array.from({ length: count }, (_, i) => ({
        id: `reg-${i}`,
        event_id: `evt-${(i % 5) + 1}`,
        event_title: `Event ${(i % 5) + 1}`,
        event_date: `2026-12-${String(10 + (i % 5)).padStart(2, '0')}`,
        student_name: `Student ${i}`,
        college_name: `College ${(i % 20) + 1}`,
        academic_year: (i % 4) + 1,
        member_1: `Lead ${i}`,
        member_2: i % 2 === 0 ? `Member B ${i}` : null,
        member_3: null,
        member_4: null,
        member_5: null,
        created_at: '2026-12-14T12:00:00.000Z',
      }));

    const rows1k = buildRows(1000);
    const t0 = performance.now();
    const buf1k = await buildRegistrationsWorkbook(rows1k, '1K Benchmark');
    const xlsx1kMs = Math.round(performance.now() - t0);

    const t1 = performance.now();
    const json1k = JSON.stringify(
      buildStructuredRegistrationsJson(rows1k, { scope: 'all', filters: {} }),
    );
    const json1kMs = Math.round(performance.now() - t1);

    const rows5k = buildRows(5000);
    const t2 = performance.now();
    const buf5k = await buildRegistrationsWorkbook(rows5k, '5K Benchmark');
    const xlsx5kMs = Math.round(performance.now() - t2);

    console.info(
      `[Export Benchmark] 1,000 rows: XLSX=${xlsx1kMs}ms (${Math.round(buf1k.byteLength / 1024)}KB), JSON=${json1kMs}ms (${Math.round(Buffer.byteLength(json1k) / 1024)}KB) | 5,000 rows: XLSX=${xlsx5kMs}ms (${Math.round(buf5k.byteLength / 1024)}KB)`,
    );

    expect(buf1k.byteLength).toBeGreaterThan(10_000);
    expect(buf5k.byteLength).toBeGreaterThan(50_000);
    expect(xlsx5kMs).toBeLessThan(15_000);
  });
});
