import { z } from 'zod';

export const DATE_KEY_REGEX = /^\d{4}-\d{2}-\d{2}$/;
export const TIME_REGEX = /^([01]\d|2[0-3]):[0-5]\d(:[0-5]\d)?$/;
export const MONTH_QUERY_REGEX = /^\d{4}-(0[1-9]|1[0-2])$/;
export const UUID_REGEX = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export function isRealCalendarDate(value: string): boolean {
  if (!DATE_KEY_REGEX.test(value)) return false;
  const [year, month, day] = value.split('-').map(Number);
  const parsed = new Date(Date.UTC(year, month - 1, day));
  return (
    parsed.getUTCFullYear() === year &&
    parsed.getUTCMonth() === month - 1 &&
    parsed.getUTCDate() === day
  );
}

export const uuidSchema = z
  .string()
  .trim()
  .regex(UUID_REGEX, 'Must be a valid UUID identifier.');

export const calendarDateSchema = z
  .string()
  .trim()
  .refine(isRealCalendarDate, 'Must be a valid calendar date in YYYY-MM-DD format.');

export const timeStringSchema = z
  .string()
  .trim()
  .regex(TIME_REGEX, 'Must be a valid time in HH:MM format.')
  .transform((val) => val.slice(0, 5));

export const monthQuerySchema = z
  .string()
  .trim()
  .regex(MONTH_QUERY_REGEX, 'Month parameter must use YYYY-MM format.');

export const emailSchema = z
  .string()
  .trim()
  .toLowerCase()
  .min(1, 'Email address is required.')
  .max(160, 'Email address must be 160 characters or fewer.')
  .regex(/^[^\s@]+@[^\s@]+\.[^\s@]+$/, 'Please enter a valid email address.');

export function formatZodErrors(error: z.ZodError): Record<string, string[]> {
  const details: Record<string, string[]> = {};
  for (const issue of error.issues) {
    const key = issue.path.length > 0 ? issue.path.join('.') : '_form';
    if (!details[key]) {
      details[key] = [];
    }
    details[key].push(issue.message);
  }
  return details;
}
