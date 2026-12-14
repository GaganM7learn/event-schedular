import { describe, expect, it } from 'vitest';
import {
  buildMonthlyCalendarGrid,
  formatLocalDateKey,
  getMonthQueryValue,
  stepMonth,
} from './calendarDate';

describe('calendarDate utilities', () => {
  it('builds exact Sunday-to-Saturday cells with previous and next month padding for Dec 2026', () => {
    const today = new Date(2026, 11, 14, 12, 0, 0);
    const grid = buildMonthlyCalendarGrid(2026, 11, today);

    expect(grid.days).toHaveLength(35);
    expect(grid.days[0].dateKey).toBe('2026-11-29'); // Sunday before Dec 1 (Tue)
    expect(grid.days[0].isCurrentMonth).toBe(false);
    expect(grid.days[2].dateKey).toBe('2026-12-01');
    expect(grid.days[2].isCurrentMonth).toBe(true);
    expect(grid.days[34].dateKey).toBe('2027-01-02'); // Saturday after Dec 31 (Thu)
    expect(grid.days[34].isCurrentMonth).toBe(false);

    const decDays = grid.days.filter((d) => d.isCurrentMonth);
    expect(decDays).toHaveLength(31);

    const todayCell = grid.days.find((d) => d.isToday);
    expect(todayCell?.dateKey).toBe('2026-12-14');
  });

  it('handles leap years (Feb 2024) and exact 4-week non-leap February (Feb 2026)', () => {
    const feb2024 = buildMonthlyCalendarGrid(2024, 1, new Date(2024, 1, 10));
    expect(feb2024.days.filter((d) => d.isCurrentMonth)).toHaveLength(29);
    expect(feb2024.days.length % 7).toBe(0);

    const feb2026 = buildMonthlyCalendarGrid(2026, 1, new Date(2026, 1, 10));
    expect(feb2026.days).toHaveLength(28); // Feb 1 2026 is Sunday, Feb 28 is Saturday
    expect(feb2026.days.every((d) => d.isCurrentMonth)).toBe(true);
  });

  it('builds 6 weeks when needed (Aug 2026 starts on Saturday)', () => {
    const aug2026 = buildMonthlyCalendarGrid(2026, 7, new Date(2026, 7, 1));
    expect(aug2026.days).toHaveLength(42);
    expect(aug2026.days[0].dateKey).toBe('2026-07-26');
    expect(aug2026.days[6].dateKey).toBe('2026-08-01');
  });

  it('steps months cleanly across year boundaries', () => {
    expect(stepMonth(2026, 11, 1)).toEqual({ year: 2027, month: 0 });
    expect(stepMonth(2026, 0, -1)).toEqual({ year: 2025, month: 11 });
    expect(getMonthQueryValue(2026, 0)).toBe('2026-01');
    expect(formatLocalDateKey(new Date(2026, 11, 5))).toBe('2026-12-05');
  });
});
