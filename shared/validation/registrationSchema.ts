import { z } from 'zod';
import { calendarDateSchema, emailSchema, monthQuerySchema, uuidSchema } from './common';

const optionalMemberSchema = (label: string) =>
  z
    .union([z.string().trim().max(120, `${label} must be 120 characters or fewer.`), z.null()])
    .optional()
    .transform((val) => {
      const trimmed = val?.trim() ?? '';
      if (!trimmed || trimmed.toLowerCase() === 'none') {
        return null;
      }
      return trimmed;
    });

export const studentRegistrationSchema = z.object({
  event_id: uuidSchema,
  expected_event_date: calendarDateSchema.optional(),
  student_name: z
    .string()
    .trim()
    .min(2, 'Student name must be at least 2 characters.')
    .max(120, 'Student name must be 120 characters or fewer.'),
  college_name: z
    .string()
    .trim()
    .min(2, 'College name must be at least 2 characters.')
    .max(160, 'College name must be 160 characters or fewer.'),
  academic_year: z.coerce
    .number({ message: 'Academic year must be between 1 and 4.' })
    .int('Academic year must be a whole number (1 to 4).')
    .min(1, 'Academic year must be between 1 and 4.')
    .max(4, 'Academic year must be between 1 and 4.'),
  member_1: z
    .string()
    .trim()
    .min(2, 'Member 1 name is required (at least 2 characters).')
    .max(120, 'Member 1 name must be 120 characters or fewer.'),
  member_2: optionalMemberSchema('Member 2'),
  member_3: optionalMemberSchema('Member 3'),
  member_4: optionalMemberSchema('Member 4'),
  member_5: optionalMemberSchema('Member 5'),
  idempotency_key: uuidSchema.optional(),
  // Honeypot anti-bot field: human visitors leave this blank.
  website: z.string().max(0, 'Invalid form submission.').optional().default(''),
});

export const hostLoginSchema = z.object({
  email: emailSchema,
  password: z
    .string()
    .min(6, 'Password must be at least 6 characters.')
    .max(128, 'Password is too long.'),
});

const emptyToUndefined = (val: unknown) =>
  typeof val === 'string' && val.trim() === '' ? undefined : val;

export const hostRegistrationFilterFields = {
  eventId: z.preprocess(emptyToUndefined, uuidSchema.optional()),
  eventDate: z.preprocess(emptyToUndefined, calendarDateSchema.optional()),
  month: z.preprocess(emptyToUndefined, monthQuerySchema.optional()),
  college: z.preprocess(
    emptyToUndefined,
    z.string().trim().max(160, 'College filter must be 160 characters or fewer.').optional(),
  ),
  academicYear: z.preprocess(
    emptyToUndefined,
    z.coerce.number().int().min(1).max(4).optional(),
  ),
  search: z.preprocess(
    emptyToUndefined,
    z.string().trim().max(100, 'Search query must be 100 characters or fewer.').optional(),
  ),
};

export const hostRegistrationsQuerySchema = z.object({
  ...hostRegistrationFilterFields,
  page: z.preprocess(emptyToUndefined, z.coerce.number().int().min(1).default(1)),
  pageSize: z.preprocess(emptyToUndefined, z.coerce.number().int().min(1).max(100).default(10)),
});

export const hostExportQuerySchema = z.object({
  ...hostRegistrationFilterFields,
  scope: z.preprocess(
    emptyToUndefined,
    z.enum(['event', 'date', 'all', 'filtered']).default('filtered'),
  ),
  format: z.preprocess(emptyToUndefined, z.enum(['xlsx', 'json']).default('xlsx')),
});

export type StudentRegistrationInput = z.infer<typeof studentRegistrationSchema>;
export type HostLoginInput = z.infer<typeof hostLoginSchema>;
export type HostRegistrationsQuery = z.infer<typeof hostRegistrationsQuerySchema>;
export type HostExportQuery = z.infer<typeof hostExportQuerySchema>;
