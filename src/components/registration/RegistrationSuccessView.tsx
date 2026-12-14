import React from 'react';
import { Calendar, CheckCircle2, Clock, MapPin, Printer } from 'lucide-react';
import type { RegistrationConfirmation } from '../../types/registration';
import {
  formatAcademicYearLabel,
  formatDateTimeDisplay,
  formatLongDate,
  formatTimeDisplay,
} from '../../utils/formatters';
import { Button } from '../ui/Button';

export interface RegistrationSuccessViewProps {
  confirmation: RegistrationConfirmation;
  onDone: () => void;
}

export const RegistrationSuccessView: React.FC<RegistrationSuccessViewProps> = ({
  confirmation,
  onDone,
}) => {
  const members = [
    confirmation.member_1,
    confirmation.member_2,
    confirmation.member_3,
    confirmation.member_4,
    confirmation.member_5,
  ].filter((m): m is string => Boolean(m && m.trim().length > 0));

  const referenceCode = confirmation.registration_id.slice(0, 8).toUpperCase();

  return (
    <div id="printable-confirmation" className="space-y-4">
      <div className="flex flex-col items-center text-center pt-1 pb-2">
        <div className="w-12 h-12 rounded-full bg-[#d7f7eb] text-[#0c6b4e] flex items-center justify-center mb-3">
          <CheckCircle2 className="w-6 h-6" aria-hidden="true" />
        </div>
        <h3 className="text-base sm:text-lg font-semibold text-[#0f3d46]">
          Registration Confirmed
        </h3>
        <p className="mt-1 text-xs sm:text-sm text-[#4b747d]">
          Your registration for{' '}
          <span className="font-semibold text-[#0f3d46]">{confirmation.event_title}</span> has
          been saved.
        </p>
      </div>

      <div className="rounded-xl bg-[#eefafd] border border-[#c5e8ee] p-4 space-y-2.5 text-xs sm:text-sm">
        <div className="flex items-center justify-between gap-2 pb-2 border-b border-[#d5eef3]">
          <span className="text-[#4b747d]">Reference ID</span>
          <span className="font-mono text-xs font-semibold text-[#0f3d46]" title={confirmation.registration_id}>
            {referenceCode} ({confirmation.registration_id})
          </span>
        </div>

        <div className="flex items-center gap-2 text-[#0f3d46]">
          <Calendar className="w-4 h-4 text-[#2d82c9] shrink-0" aria-hidden="true" />
          <span>{formatLongDate(confirmation.event_date)}</span>
        </div>

        {confirmation.start_time && (
          <div className="flex items-center gap-2 text-[#0f3d46]">
            <Clock className="w-4 h-4 text-[#2d82c9] shrink-0" aria-hidden="true" />
            <span>{formatTimeDisplay(confirmation.start_time)}</span>
          </div>
        )}

        {confirmation.location && (
          <div className="flex items-center gap-2 text-[#0f3d46]">
            <MapPin className="w-4 h-4 text-[#2d82c9] shrink-0" aria-hidden="true" />
            <span>{confirmation.location}</span>
          </div>
        )}

        <div className="pt-2 border-t border-[#d5eef3] grid grid-cols-1 sm:grid-cols-2 gap-2.5 text-xs">
          <div>
            <span className="text-[#4b747d] block">Student Name</span>
            <span className="font-medium text-[#0f3d46]">{confirmation.student_name}</span>
          </div>
          <div>
            <span className="text-[#4b747d] block">Academic Year</span>
            <span className="font-medium text-[#0f3d46]">
              {formatAcademicYearLabel(confirmation.academic_year)}
            </span>
          </div>
          <div className="sm:col-span-2">
            <span className="text-[#4b747d] block">College Name</span>
            <span className="font-medium text-[#0f3d46]">{confirmation.college_name}</span>
          </div>
          <div className="sm:col-span-2">
            <span className="text-[#4b747d] block">
              Team Information (
              {members.length === 1 ? 'Individual Participation' : `${members.length} Members`})
            </span>
            <ol className="mt-1 space-y-0.5 font-medium text-[#0f3d46] list-decimal list-inside">
              {members.map((member, index) => (
                <li key={`${index}-${member}`}>{member}</li>
              ))}
            </ol>
          </div>
          <div className="sm:col-span-2 text-[11px] text-[#4b747d]">
            Recorded at {formatDateTimeDisplay(confirmation.created_at)}
          </div>
        </div>
      </div>

      <div className="no-print flex flex-col-reverse sm:flex-row sm:justify-between gap-2 pt-1">
        <Button
          type="button"
          variant="secondary"
          onClick={() => window.print()}
        >
          <Printer className="w-4 h-4" aria-hidden="true" />
          Print Confirmation
        </Button>
        <Button type="button" variant="primary" onClick={onDone}>
          Back to Calendar
        </Button>
      </div>
    </div>
  );
};
