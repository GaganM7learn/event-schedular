import ExcelJS from 'exceljs';

export const MAX_SYNC_EXPORT_ROWS = 10000;
const MAX_EVENT_WORKSHEETS = 25;

export interface ExportRegistrationRow {
  id: string;
  event_id: string;
  event_title: string;
  event_date: string;
  student_name: string;
  college_name: string;
  academic_year: number;
  member_1: string;
  member_2: string | null;
  member_3: string | null;
  member_4: string | null;
  member_5: string | null;
  created_at: string;
}

/**
 * Prevents spreadsheet formula injection when cells are opened in Excel or Google Sheets.
 */
export function sanitizeSpreadsheetValue(value: string | null | undefined): string {
  const text = (value ?? '').toString();
  if (/^[=+\-@\t\r]/.test(text)) {
    return `'${text}`;
  }
  return text;
}

export function formatUtcIsoTimestamp(raw: string): string {
  const date = new Date(raw);
  if (Number.isNaN(date.getTime())) return raw;
  return date.toISOString();
}

/**
 * Produces a valid <=31 char Excel worksheet name free of forbidden characters or collisions.
 */
export function buildUniqueSheetName(
  title: string,
  eventDate: string,
  usedNames: Set<string>,
): string {
  const cleanedTitle = title
    .replace(/[[\]:*?/\\]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();

  const baseTitle = cleanedTitle || 'Event';
  const shortDate = /^\d{4}-\d{2}-\d{2}$/.test(eventDate) ? eventDate.slice(5) : '';
  const suffix = shortDate ? ` (${shortDate})` : '';
  const maxBaseLen = Math.max(1, 31 - suffix.length);

  let candidate = `${baseTitle.slice(0, maxBaseLen).trim()}${suffix}`.slice(0, 31);
  if (!candidate) candidate = 'Event';

  if (!usedNames.has(candidate.toLowerCase())) {
    usedNames.add(candidate.toLowerCase());
    return candidate;
  }

  let counter = 2;
  while (counter < 1000) {
    const countTag = `_${counter}`;
    const trimmed = candidate.slice(0, Math.max(1, 31 - countTag.length)).trim();
    const deduped = `${trimmed}${countTag}`;
    if (!usedNames.has(deduped.toLowerCase())) {
      usedNames.add(deduped.toLowerCase());
      return deduped;
    }
    counter += 1;
  }

  return `Event_${Date.now().toString().slice(-6)}`.slice(0, 31);
}

const REGISTRATION_COLUMNS: Partial<ExcelJS.Column>[] = [
  { header: 'Registration ID', key: 'id', width: 38 },
  { header: 'Student Name', key: 'student_name', width: 24 },
  { header: 'Event Name', key: 'event_title', width: 28 },
  { header: 'Event Date', key: 'event_date', width: 14 },
  { header: 'College', key: 'college_name', width: 30 },
  { header: 'Academic Year', key: 'academic_year', width: 15 },
  { header: 'Member 1', key: 'member_1', width: 22 },
  { header: 'Member 2', key: 'member_2', width: 22 },
  { header: 'Member 3', key: 'member_3', width: 22 },
  { header: 'Member 4', key: 'member_4', width: 22 },
  { header: 'Member 5', key: 'member_5', width: 22 },
  { header: 'Submitted At', key: 'submitted_at', width: 26 },
];

function populateRegistrationWorksheet(
  sheet: ExcelJS.Worksheet,
  rows: ExportRegistrationRow[],
  headerFillColor = 'FF0F3D46',
) {
  sheet.columns = REGISTRATION_COLUMNS;

  const headerRow = sheet.getRow(1);
  headerRow.font = { bold: true, color: { argb: 'FFFFFFFF' }, size: 11 };
  headerRow.fill = {
    type: 'pattern',
    pattern: 'solid',
    fgColor: { argb: headerFillColor },
  };
  headerRow.alignment = { vertical: 'middle', horizontal: 'left' };
  headerRow.height = 24;

  for (const row of rows) {
    sheet.addRow({
      id: sanitizeSpreadsheetValue(row.id),
      student_name: sanitizeSpreadsheetValue(row.student_name),
      event_title: sanitizeSpreadsheetValue(row.event_title),
      event_date: sanitizeSpreadsheetValue(row.event_date),
      college_name: sanitizeSpreadsheetValue(row.college_name),
      academic_year: row.academic_year,
      member_1: sanitizeSpreadsheetValue(row.member_1),
      member_2: row.member_2 ? sanitizeSpreadsheetValue(row.member_2) : '',
      member_3: row.member_3 ? sanitizeSpreadsheetValue(row.member_3) : '',
      member_4: row.member_4 ? sanitizeSpreadsheetValue(row.member_4) : '',
      member_5: row.member_5 ? sanitizeSpreadsheetValue(row.member_5) : '',
      submitted_at: sanitizeSpreadsheetValue(formatUtcIsoTimestamp(row.created_at)),
    });
  }

  sheet.autoFilter = {
    from: { row: 1, column: 1 },
    to: { row: Math.max(1, rows.length + 1), column: 12 },
  };
}

/**
 * Generates an in-memory .xlsx buffer compatible with Vercel Serverless Functions.
 * Adds per-event worksheets automatically when exporting multiple events (up to 25 tabs).
 */
export async function buildRegistrationsWorkbook(
  rows: ExportRegistrationRow[],
  reportTitle = 'Student Event Registrations',
): Promise<Buffer> {
  const workbook = new ExcelJS.Workbook();
  workbook.creator = 'Campus Event Calendar';
  workbook.created = new Date();

  const groupedByEvent = new Map<
    string,
    { event_title: string; event_date: string; rows: ExportRegistrationRow[] }
  >();

  for (const row of rows) {
    const key = row.event_id || `${row.event_title}::${row.event_date}`;
    const existing = groupedByEvent.get(key);
    if (existing) {
      existing.rows.push(row);
    } else {
      groupedByEvent.set(key, {
        event_title: row.event_title,
        event_date: row.event_date,
        rows: [row],
      });
    }
  }

  // Primary consolidated worksheet
  const mainSheet = workbook.addWorksheet('All Registrations', {
    views: [{ state: 'frozen', ySplit: 1 }],
  });
  populateRegistrationWorksheet(mainSheet, rows, 'FF0F3D46');

  // Summary worksheet with per-event breakdown
  const summarySheet = workbook.addWorksheet('Summary');
  summarySheet.columns = [
    { header: 'Metric / Event', key: 'metric', width: 34 },
    { header: 'Value / Date', key: 'value', width: 28 },
    { header: 'Registrations', key: 'count', width: 16 },
  ];
  summarySheet.getRow(1).font = { bold: true, color: { argb: 'FFFFFFFF' } };
  summarySheet.getRow(1).fill = {
    type: 'pattern',
    pattern: 'solid',
    fgColor: { argb: 'FF2D82C9' },
  };

  summarySheet.addRow({
    metric: 'Report Title',
    value: sanitizeSpreadsheetValue(reportTitle),
    count: '',
  });
  summarySheet.addRow({
    metric: 'Generated At (UTC)',
    value: new Date().toISOString(),
    count: '',
  });
  summarySheet.addRow({
    metric: 'Total Registrations Exported',
    value: `${groupedByEvent.size} event(s)`,
    count: rows.length,
  });

  if (groupedByEvent.size > MAX_EVENT_WORKSHEETS) {
    summarySheet.addRow({
      metric: 'Worksheet Limit Note',
      value: `Per-event sheets omitted (> ${MAX_EVENT_WORKSHEETS} events); see All Registrations`,
      count: '',
    });
  }

  for (const yr of [1, 2, 3, 4]) {
    summarySheet.addRow({
      metric: `Academic Year ${yr}`,
      value: 'Students / Teams',
      count: rows.filter((r) => r.academic_year === yr).length,
    });
  }

  summarySheet.addRow({ metric: '', value: '', count: '' });
  summarySheet.addRow({
    metric: 'Event Breakdown',
    value: 'Event Date',
    count: 'Count',
  });

  for (const group of groupedByEvent.values()) {
    summarySheet.addRow({
      metric: sanitizeSpreadsheetValue(group.event_title),
      value: sanitizeSpreadsheetValue(group.event_date),
      count: group.rows.length,
    });
  }

  // Separate worksheet per event when exporting multiple events (bounded safely)
  if (groupedByEvent.size >= 2 && groupedByEvent.size <= MAX_EVENT_WORKSHEETS) {
    const usedNames = new Set<string>(['all registrations', 'summary']);
    for (const group of groupedByEvent.values()) {
      const sheetName = buildUniqueSheetName(group.event_title, group.event_date, usedNames);
      const eventSheet = workbook.addWorksheet(sheetName, {
        views: [{ state: 'frozen', ySplit: 1 }],
      });
      populateRegistrationWorksheet(eventSheet, group.rows, 'FF1F6DA8');
    }
  }

  const arrayBuffer = await workbook.xlsx.writeBuffer();
  return Buffer.from(arrayBuffer);
}
