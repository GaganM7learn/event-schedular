import { z } from 'zod';
import { calendarDateSchema, timeStringSchema } from './common';

const optionalTrimmedText = (maxLen: number, label: string) =>
  z
    .union([z.string().trim().max(maxLen, `${label} must be ${maxLen} characters or fewer.`), z.null()])
    .transform((val) => (val && val.trim().length > 0 ? val.trim() : null));

const optionalTimeField = z
  .union([timeStringSchema, z.literal(''), z.null()])
  .transform((val) => (val && val.length > 0 ? val : null));

const eventFields = {
  title: z
    .string()
    .trim()
    .min(2, 'Event title must be at least 2 characters.')
    .max(140, 'Event title must be 140 characters or fewer.'),
  description: optionalTrimmedText(3000, 'Description'),
  event_date: calendarDateSchema,
  start_time: optionalTimeField,
  end_time: optionalTimeField,
  location: optionalTrimmedText(160, 'Location'),
  is_active: z.boolean(),
};

export const eventInputSchema = z
  .object({
    ...eventFields,
    description: eventFields.description.optional().default(null),
    start_time: eventFields.start_time.optional().default(null),
    end_time: eventFields.end_time.optional().default(null),
    location: eventFields.location.optional().default(null),
    is_active: eventFields.is_active.optional().default(true),
  })
  .refine((data) => !(data.end_time && !data.start_time), {
    message: 'Start time is required when an end time is specified.',
    path: ['start_time'],
  })
  .refine(
    (data) => {
      if (!data.start_time || !data.end_time) return true;
      return data.end_time > data.start_time;
    },
    {
      message: 'End time must be later than start time.',
      path: ['end_time'],
    },
  );

export const eventUpdateSchema = z
  .object(eventFields)
  .partial()
  .refine(
    (data) => {
      if (data.start_time && data.end_time) {
        return data.end_time > data.start_time;
      }
      return true;
    },
    {
      message: 'End time must be later than start time.',
      path: ['end_time'],
    },
  );

export const publicEventsQuerySchema = z
  .object({
    date: calendarDateSchema.optional(),
    month: z
      .string()
      .trim()
      .regex(/^\d{4}-(0[1-9]|1[0-2])$/, 'Month must be YYYY-MM.')
      .optional(),
    startDate: calendarDateSchema.optional(),
    endDate: calendarDateSchema.optional(),
    search: z.string().trim().max(100).optional(),
  })
  .refine(
    (data) => {
      if (data.startDate && data.endDate) {
        return data.endDate >= data.startDate;
      }
      return true;
    },
    {
      message: 'endDate must be on or after startDate.',
      path: ['endDate'],
    },
  );

export type EventInput = z.infer<typeof eventInputSchema>;
export type EventUpdateInput = z.infer<typeof eventUpdateSchema>;
