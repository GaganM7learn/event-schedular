import React, { useRef, useState } from 'react';
import { Calendar, Clock, MapPin, RotateCcw } from 'lucide-react';
import { formatZodErrors } from '../../../shared/validation/common';
import { studentRegistrationSchema } from '../../../shared/validation/registrationSchema';
import { submitStudentRegistration } from '../../services/registrationsService';
import type { PublicEvent } from '../../types/event';
import type { RegistrationConfirmation } from '../../types/registration';
import { AppApiError, extractErrorMessage } from '../../utils/errorUtils';
import { formatReadableDate, formatTimeRange } from '../../utils/formatters';
import { Alert } from '../ui/Alert';
import { Button } from '../ui/Button';
import { Input } from '../ui/Input';
import { Select } from '../ui/Select';

export interface RegistrationFormStepProps {
  eventsOnDate: PublicEvent[];
  selectedEventId: string;
  onSelectEventId: (eventId: string) => void;
  canGoBack: boolean;
  onBack: () => void;
  onCancel: () => void;
  onSuccess: (confirmation: RegistrationConfirmation) => void;
}

interface FormValues {
  student_name: string;
  college_name: string;
  academic_year: string;
  member_1: string;
  member_2: string;
  member_3: string;
  member_4: string;
  member_5: string;
  member5None: boolean;
  website: string; // honeypot
}

const initialValues: FormValues = {
  student_name: '',
  college_name: '',
  academic_year: '1',
  member_1: '',
  member_2: '',
  member_3: '',
  member_4: '',
  member_5: '',
  member5None: false,
  website: '',
};

const ACADEMIC_YEAR_OPTIONS = [
  { value: '1', label: '1st Year' },
  { value: '2', label: '2nd Year' },
  { value: '3', label: '3rd Year' },
  { value: '4', label: '4th Year' },
] as const;

function createUuid(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }
  return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, (c) => {
    const r = (Math.random() * 16) | 0;
    const v = c === 'x' ? r : (r & 0x3) | 0x8;
    return v.toString(16);
  });
}

export const RegistrationFormStep: React.FC<RegistrationFormStepProps> = ({
  eventsOnDate,
  selectedEventId,
  onSelectEventId,
  canGoBack,
  onBack,
  onCancel,
  onSuccess,
}) => {
  const [values, setValues] = useState<FormValues>(initialValues);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string[]>>({});
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [canSafeRetry, setCanSafeRetry] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const inFlightRef = useRef(false);
  const idempotencyKeyRef = useRef<string>(createUuid());

  const activeEvent =
    eventsOnDate.find((evt) => evt.id === selectedEventId) ?? eventsOnDate[0] ?? null;

  const handleFieldChange = (field: keyof FormValues, nextValue: string | boolean) => {
    setValues((prev) => ({ ...prev, [field]: nextValue }));
    if (typeof field === 'string' && fieldErrors[field]) {
      setFieldErrors((prev) => {
        const copy = { ...prev };
        delete copy[field];
        return copy;
      });
    }
    if (submitError) {
      setSubmitError(null);
      setCanSafeRetry(false);
      idempotencyKeyRef.current = createUuid();
    }
  };

  const executeSubmission = async () => {
    if (inFlightRef.current || !activeEvent) return;
    setSubmitError(null);
    setCanSafeRetry(false);

    const parsed = studentRegistrationSchema.safeParse({
      event_id: activeEvent.id,
      expected_event_date: activeEvent.event_date,
      student_name: values.student_name,
      college_name: values.college_name,
      academic_year: Number(values.academic_year),
      member_1: values.member_1,
      member_2: values.member_2 || null,
      member_3: values.member_3 || null,
      member_4: values.member_4 || null,
      member_5: values.member5None ? null : values.member_5 || null,
      idempotency_key: idempotencyKeyRef.current,
      website: values.website,
    });

    if (!parsed.success) {
      setFieldErrors(formatZodErrors(parsed.error));
      return;
    }

    setFieldErrors({});
    inFlightRef.current = true;
    setIsSubmitting(true);

    try {
      const confirmation = await submitStudentRegistration(parsed.data);
      onSuccess(confirmation);
    } catch (err) {
      if (err instanceof AppApiError && err.details) {
        setFieldErrors(err.details);
      }

      const isTransient =
        err instanceof AppApiError &&
        (err.code === 'NETWORK_ERROR' || err.status >= 500 || err.status === 0);

      setCanSafeRetry(isTransient);
      if (!isTransient) {
        // Non-transient validation/duplicate conflict gets a fresh key once corrected
        idempotencyKeyRef.current = createUuid();
      }
      setSubmitError(extractErrorMessage(err, 'Unable to submit your registration right now.'));
    } finally {
      inFlightRef.current = false;
      setIsSubmitting(false);
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    void executeSubmission();
  };

  return (
    <form onSubmit={handleSubmit} noValidate className="space-y-4">
      {/* Honeypot anti-bot trap (kept hidden from screen readers and keyboard focus) */}
      <div className="sr-only" aria-hidden="true">
        <label htmlFor="registration-website-hp">Website</label>
        <input
          id="registration-website-hp"
          name="website"
          type="text"
          tabIndex={-1}
          autoComplete="off"
          value={values.website}
          onChange={(e) => handleFieldChange('website', e.target.value)}
        />
      </div>

      {/* Selected Event Context */}
      {activeEvent && (
        <div className="p-3 rounded-xl bg-[#e7f7fa] border border-[#bfe3ea]">
          <p className="font-semibold text-sm text-[#0f3d46]">{activeEvent.title}</p>
          <div className="mt-1 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-[#4b747d]">
            <span className="inline-flex items-center gap-1">
              <Calendar className="w-3.5 h-3.5" aria-hidden="true" />
              {formatReadableDate(activeEvent.event_date)}
            </span>
            <span className="inline-flex items-center gap-1">
              <Clock className="w-3.5 h-3.5" aria-hidden="true" />
              {formatTimeRange(activeEvent.start_time, activeEvent.end_time)}
            </span>
            {activeEvent.location && (
              <span className="inline-flex items-center gap-1">
                <MapPin className="w-3.5 h-3.5" aria-hidden="true" />
                {activeEvent.location}
              </span>
            )}
          </div>
        </div>
      )}

      {submitError && (
        <Alert variant="error" title="Registration could not be completed">
          <div className="space-y-2">
            <p>{submitError}</p>
            {canSafeRetry && (
              <Button
                type="button"
                size="sm"
                variant="secondary"
                onClick={() => void executeSubmission()}
                disabled={isSubmitting}
              >
                <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
                Retry Safely
              </Button>
            )}
          </div>
        </Alert>
      )}

      {/* Student Details */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
        <div className="sm:col-span-2">
          <Input
            label="Student Name"
            name="student_name"
            required
            maxLength={120}
            placeholder="Primary student name"
            value={values.student_name}
            onChange={(e) => handleFieldChange('student_name', e.target.value)}
            error={fieldErrors.student_name?.[0]}
            disabled={isSubmitting}
          />
        </div>

        <div className="sm:col-span-2">
          <Select
            label="Event"
            name="event_id"
            required
            value={activeEvent?.id ?? ''}
            onChange={(e) => {
              onSelectEventId(e.target.value);
              idempotencyKeyRef.current = createUuid();
            }}
            options={eventsOnDate.map((evt) => ({
              value: evt.id,
              label: `${evt.title} (${formatTimeRange(evt.start_time, evt.end_time)})`,
            }))}
            error={fieldErrors.event_id?.[0]}
            disabled={isSubmitting}
            className="w-full"
          />
        </div>

        <Input
          label="College Name"
          name="college_name"
          required
          maxLength={160}
          placeholder="e.g., Institute of Technology"
          value={values.college_name}
          onChange={(e) => handleFieldChange('college_name', e.target.value)}
          error={fieldErrors.college_name?.[0]}
          disabled={isSubmitting}
        />

        <Select
          label="Academic Year"
          name="academic_year"
          required
          value={values.academic_year}
          onChange={(e) => handleFieldChange('academic_year', e.target.value)}
          options={ACADEMIC_YEAR_OPTIONS}
          error={fieldErrors.academic_year?.[0]}
          disabled={isSubmitting}
          className="w-full"
        />
      </div>

      {/* Team Details */}
      <div className="pt-2 border-t border-[#d8eff4] space-y-3">
        <div>
          <p className="text-xs font-semibold uppercase tracking-wide text-[#4b747d]">
            Team Details
          </p>
          <p className="text-xs text-[#4b747d] mt-0.5">
            Individual participation is supported with Member 1 only. Members 2–5 are optional.
          </p>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
          <Input
            label="Member 1"
            name="member_1"
            required
            maxLength={120}
            placeholder="Individual or Team Lead name"
            value={values.member_1}
            onChange={(e) => handleFieldChange('member_1', e.target.value)}
            error={fieldErrors.member_1?.[0]}
            disabled={isSubmitting}
          />

          <Input
            label="Member 2 (Optional)"
            name="member_2"
            maxLength={120}
            placeholder="Optional"
            value={values.member_2}
            onChange={(e) => handleFieldChange('member_2', e.target.value)}
            error={fieldErrors.member_2?.[0]}
            disabled={isSubmitting}
          />

          <Input
            label="Member 3 (Optional)"
            name="member_3"
            maxLength={120}
            placeholder="Optional"
            value={values.member_3}
            onChange={(e) => handleFieldChange('member_3', e.target.value)}
            error={fieldErrors.member_3?.[0]}
            disabled={isSubmitting}
          />

          <Input
            label="Member 4 (Optional)"
            name="member_4"
            maxLength={120}
            placeholder="Optional"
            value={values.member_4}
            onChange={(e) => handleFieldChange('member_4', e.target.value)}
            error={fieldErrors.member_4?.[0]}
            disabled={isSubmitting}
          />

          {/* Member 5 with explicit None option */}
          <div className="sm:col-span-2 space-y-1.5">
            <div className="flex items-center justify-between gap-2">
              <label
                htmlFor="member-5-input"
                className="block text-xs sm:text-sm font-medium text-[#0f3d46]"
              >
                Member 5 (Optional)
              </label>
              <label className="inline-flex items-center gap-1.5 text-xs font-medium text-[#0f3d46] cursor-pointer select-none">
                <input
                  type="checkbox"
                  checked={values.member5None}
                  onChange={(e) => {
                    const checked = e.target.checked;
                    setValues((prev) => ({
                      ...prev,
                      member5None: checked,
                      member_5: checked ? '' : prev.member_5,
                    }));
                  }}
                  disabled={isSubmitting}
                  className="w-3.5 h-3.5 accent-[#0d4b56]"
                />
                None (No 5th member)
              </label>
            </div>
            <input
              id="member-5-input"
              name="member_5"
              type="text"
              maxLength={120}
              disabled={isSubmitting || values.member5None}
              placeholder={values.member5None ? 'None' : 'Optional member name'}
              value={values.member5None ? 'None' : values.member_5}
              onChange={(e) => handleFieldChange('member_5', e.target.value)}
              className="w-full h-10 px-3 rounded-xl bg-white border border-[#bfe3ea] text-sm text-[#0f3d46] placeholder:text-[#7da3ab] focus:outline-none focus:ring-2 focus:ring-[#13c5c5]/60 disabled:bg-[#eef7f9] disabled:text-[#6d949c]"
            />
            {fieldErrors.member_5?.[0] && (
              <p className="text-xs text-[#c0392b]" role="alert">
                {fieldErrors.member_5[0]}
              </p>
            )}
          </div>
        </div>
      </div>

      <div className="pt-2 flex flex-col-reverse sm:flex-row sm:items-center sm:justify-between gap-2">
        <div>
          {canGoBack && (
            <Button
              variant="ghost"
              onClick={onBack}
              disabled={isSubmitting}
              className="w-full sm:w-auto"
            >
              Back to Events
            </Button>
          )}
        </div>
        <div className="flex flex-col-reverse sm:flex-row gap-2">
          <Button variant="secondary" onClick={onCancel} disabled={isSubmitting}>
            Cancel
          </Button>
          <Button type="submit" variant="turquoise" isLoading={isSubmitting}>
            {isSubmitting ? 'Submitting...' : 'Confirm Registration'}
          </Button>
        </div>
      </div>
    </form>
  );
};
