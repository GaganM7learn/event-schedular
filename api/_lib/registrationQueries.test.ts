import { describe, expect, it } from 'vitest';
import { getMonthDateBounds, sanitizeFilterToken } from './registrationQueries';

describe('registrationQueries helpers', () => {
  it('computes accurate inclusive date bounds for leap and regular months', () => {
    expect(getMonthDateBounds('2024-02')).toEqual({
      start: '2024-02-01',
      end: '2024-02-29',
    });
    expect(getMonthDateBounds('2026-12')).toEqual({
      start: '2026-12-01',
      end: '2026-12-31',
    });
  });

  it('strips PostgREST logic operators and wildcard characters from filter tokens', () => {
    expect(sanitizeFilterToken('MIT,email.ilike.%admin%')).toBe('MIT email.ilike. admin');
    expect(sanitizeFilterToken('State (Engineering) College_*')).toBe(
      'State Engineering College',
    );
  });
});
