import { parseDateKey } from './calendarDate';

/**
 * Formats HH:MM or HH:MM:SS into localized 12-hour time like "2:30 PM".
 */
export function formatTimeDisplay(timeStr: string | null | undefined): string {
  if (!timeStr) return '';
  const parts = timeStr.split(':');
  const hours = Number(parts[0]);
  const minutes = Number(parts[1] ?? '0');
  if (Number.isNaN(hours) || Number.isNaN(minutes)) return timeStr;

  const period = hours >= 12 ? 'PM' : 'AM';
  const normalizedHour = hours % 12 === 0 ? 12 : hours % 12;
  return `${normalizedHour}:${String(minutes).padStart(2, '0')} ${period}`;
}

/**
 * Normalizes HH:MM:SS to HH:MM for HTML time inputs.
 */
export function toTimeInputValue(timeStr: string | null | undefined): string {
  if (!timeStr) return '';
  return timeStr.slice(0, 5);
}

/**
 * Formats a YYYY-MM-DD date string into a readable label, e.g. "Mon, Dec 14, 2026".
 */
export function formatReadableDate(dateKey: string): string {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(dateKey)) return dateKey;
  const date = parseDateKey(dateKey);
  return new Intl.DateTimeFormat('en-US', {
    weekday: 'short',
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  }).format(date);
}

/**
 * Formats a YYYY-MM-DD date string into a long heading, e.g. "Monday, December 14, 2026".
 */
export function formatLongDate(dateKey: string): string {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(dateKey)) return dateKey;
  const date = parseDateKey(dateKey);
  return new Intl.DateTimeFormat('en-US', {
    weekday: 'long',
    month: 'long',
    day: 'numeric',
    year: 'numeric',
  }).format(date);
}

export function formatTimeRange(
  startTime: string | null | undefined,
  endTime: string | null | undefined,
): string {
  if (!startTime) return 'Time TBA';
  const start = formatTimeDisplay(startTime);
  if (!endTime) return start;
  return `${start} – ${formatTimeDisplay(endTime)}`;
}

export function formatAcademicYearLabel(year: number): string {
  switch (year) {
    case 1:
      return '1st Year';
    case 2:
      return '2nd Year';
    case 3:
      return '3rd Year';
    case 4:
      return '4th Year';
    default:
      return `Year ${year}`;
  }
}

export function formatDateTimeDisplay(isoString: string): string {
  const date = new Date(isoString);
  if (Number.isNaN(date.getTime())) return isoString;
  return new Intl.DateTimeFormat('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
  }).format(date);
}
