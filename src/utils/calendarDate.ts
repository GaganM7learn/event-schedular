export interface CalendarDay {
  dateKey: string; // YYYY-MM-DD in local calendar coordinates
  date: Date;
  year: number;
  month: number; // 0-indexed (0 = Jan, 11 = Dec)
  dayOfMonth: number;
  weekday: number; // 0 = Sun, 6 = Sat
  isCurrentMonth: boolean;
  isToday: boolean;
}

export interface CalendarGridRange {
  startDate: string; // YYYY-MM-DD
  endDate: string; // YYYY-MM-DD
  days: CalendarDay[];
}

export const WEEKDAY_LABELS = [
  { short: 'Sun', compact: 'S', full: 'Sunday' },
  { short: 'Mon', compact: 'M', full: 'Monday' },
  { short: 'Tue', compact: 'T', full: 'Tuesday' },
  { short: 'Wed', compact: 'W', full: 'Wednesday' },
  { short: 'Thu', compact: 'T', full: 'Thursday' },
  { short: 'Fri', compact: 'F', full: 'Friday' },
  { short: 'Sat', compact: 'S', full: 'Saturday' },
] as const;

export const MONTH_NAMES = [
  'January',
  'February',
  'March',
  'April',
  'May',
  'June',
  'July',
  'August',
  'September',
  'October',
  'November',
  'December',
] as const;

/**
 * Formats a local Date into YYYY-MM-DD without UTC timezone shift.
 */
export function formatLocalDateKey(date: Date): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

export function getTodayDateKey(referenceDate: Date = new Date()): string {
  return formatLocalDateKey(referenceDate);
}

/**
 * Parses a YYYY-MM-DD string into a local Date at noon to avoid DST midnight edge cases.
 */
export function parseDateKey(dateKey: string): Date {
  const [yearStr, monthStr, dayStr] = dateKey.split('-');
  const year = Number(yearStr);
  const month = Number(monthStr) - 1;
  const day = Number(dayStr);
  return new Date(year, month, day, 12, 0, 0, 0);
}

/**
 * Generates a complete Sunday–Saturday matrix for the given year & 0-indexed month.
 * Always includes leading previous-month days and trailing next-month days when needed.
 */
export function buildMonthlyCalendarGrid(
  year: number,
  month: number,
  referenceToday: Date = new Date(),
): CalendarGridRange {
  const todayKey = formatLocalDateKey(referenceToday);
  const firstOfMonth = new Date(year, month, 1, 12, 0, 0, 0);
  const firstWeekday = firstOfMonth.getDay(); // 0 (Sun) .. 6 (Sat)
  const daysInMonth = new Date(year, month + 1, 0, 12, 0, 0, 0).getDate();

  const totalCells = Math.ceil((firstWeekday + daysInMonth) / 7) * 7;
  const gridStartDate = new Date(year, month, 1 - firstWeekday, 12, 0, 0, 0);

  const days: CalendarDay[] = [];
  for (let offset = 0; offset < totalCells; offset += 1) {
    const cellDate = new Date(
      gridStartDate.getFullYear(),
      gridStartDate.getMonth(),
      gridStartDate.getDate() + offset,
      12,
      0,
      0,
      0,
    );
    const dateKey = formatLocalDateKey(cellDate);
    days.push({
      dateKey,
      date: cellDate,
      year: cellDate.getFullYear(),
      month: cellDate.getMonth(),
      dayOfMonth: cellDate.getDate(),
      weekday: cellDate.getDay(),
      isCurrentMonth: cellDate.getFullYear() === year && cellDate.getMonth() === month,
      isToday: dateKey === todayKey,
    });
  }

  return {
    startDate: days[0].dateKey,
    endDate: days[days.length - 1].dateKey,
    days,
  };
}

export function stepMonth(year: number, month: number, delta: number): { year: number; month: number } {
  const shifted = new Date(year, month + delta, 1, 12, 0, 0, 0);
  return {
    year: shifted.getFullYear(),
    month: shifted.getMonth(),
  };
}

export function getMonthQueryValue(year: number, month: number): string {
  return `${year}-${String(month + 1).padStart(2, '0')}`;
}
