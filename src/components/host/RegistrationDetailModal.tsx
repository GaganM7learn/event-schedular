import React from 'react';
import { Building2, Calendar, Clock, GraduationCap, MapPin, Users } from 'lucide-react';
import type { RegistrationRecord } from '../../types/registration';
import {
  formatAcademicYearLabel,
  formatDateTimeDisplay,
  formatLongDate,
  formatTimeRange,
} from '../../utils/formatters';
import { Badge } from '../ui/Badge';
import { Button } from '../ui/Button';
import { Modal } from '../ui/Modal';

export interface RegistrationDetailModalProps {
  registration: RegistrationRecord | null;
  onClose: () => void;
}

export const RegistrationDetailModal: React.FC<RegistrationDetailModalProps> = ({
  registration,
  onClose,
}) => {
  if (!registration) return null;

  const teamMembers = [
    registration.member_1,
    registration.member_2,
    registration.member_3,
    registration.member_4,
    registration.member_5,
  ].filter((m): m is string => Boolean(m && m.trim().length > 0));

  return (
    <Modal
      isOpen={Boolean(registration)}
      onClose={onClose}
      title="Registration Details"
      subtitle={`Submitted ${formatDateTimeDisplay(registration.created_at)}`}
      maxWidthClass="max-w-lg"
    >
      <div className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-[#d5eef3]">
          <div>
            <p className="text-xs font-medium text-[#4b747d]">Registration ID</p>
            <p className="font-mono text-xs font-semibold text-[#0f3d46]">{registration.id}</p>
          </div>
          <Badge tone="turquoise">
            {teamMembers.length} team member{teamMembers.length === 1 ? '' : 's'}
          </Badge>
        </div>

        {/* Event Info */}
        <div className="p-3.5 rounded-xl bg-[#eefafd] border border-[#cdeaf0] space-y-1.5">
          <div className="flex items-center justify-between gap-2">
            <p className="font-semibold text-sm text-[#0f3d46]">
              {registration.event?.title || 'Event'}
            </p>
            {registration.event && (
              <Badge tone={registration.event.is_active ? 'blue' : 'neutral'}>
                {registration.event.is_active ? 'Active' : 'Archived'}
              </Badge>
            )}
          </div>
          <div className="flex flex-wrap gap-x-4 gap-y-1 text-xs text-[#4b747d]">
            <span className="inline-flex items-center gap-1">
              <Calendar className="w-3.5 h-3.5" aria-hidden="true" />
              {formatLongDate(registration.event_date)}
            </span>
            {registration.event?.start_time && (
              <span className="inline-flex items-center gap-1">
                <Clock className="w-3.5 h-3.5" aria-hidden="true" />
                {formatTimeRange(registration.event.start_time, registration.event.end_time)}
              </span>
            )}
            {registration.event?.location && (
              <span className="inline-flex items-center gap-1">
                <MapPin className="w-3.5 h-3.5" aria-hidden="true" />
                {registration.event.location}
              </span>
            )}
          </div>
        </div>

        {/* Primary Student Info */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-sm">
          <div className="p-3 rounded-xl bg-white border border-[#d5eef3]">
            <p className="text-xs font-medium text-[#4b747d]">Student Name</p>
            <p className="font-semibold text-[#0f3d46] mt-0.5">{registration.student_name}</p>
          </div>

          <div className="p-3 rounded-xl bg-white border border-[#d5eef3]">
            <p className="text-xs font-medium text-[#4b747d] inline-flex items-center gap-1">
              <GraduationCap className="w-3.5 h-3.5" aria-hidden="true" />
              Academic Year
            </p>
            <p className="font-semibold text-[#0f3d46] mt-0.5">
              {formatAcademicYearLabel(registration.academic_year)}
            </p>
          </div>

          <div className="p-3 rounded-xl bg-white border border-[#d5eef3] sm:col-span-2">
            <p className="text-xs font-medium text-[#4b747d] inline-flex items-center gap-1">
              <Building2 className="w-3.5 h-3.5" aria-hidden="true" />
              College Name
            </p>
            <p className="font-semibold text-[#0f3d46] mt-0.5">{registration.college_name}</p>
          </div>
        </div>

        {/* Complete Team List */}
        <div className="p-3.5 rounded-xl bg-white border border-[#d5eef3]">
          <p className="text-xs font-semibold uppercase tracking-wide text-[#4b747d] inline-flex items-center gap-1.5 mb-2.5">
            <Users className="w-3.5 h-3.5 text-[#2d82c9]" aria-hidden="true" />
            Complete Team Roster
          </p>
          <ol className="space-y-1.5">
            {teamMembers.map((member, index) => (
              <li
                key={`${index}-${member}`}
                className="flex items-center gap-2.5 text-sm text-[#0f3d46] py-1 px-2 rounded-lg bg-[#f4fbfd]"
              >
                <span className="inline-flex items-center justify-center w-5 h-5 rounded-full bg-[#2d82c9] text-white text-xs font-semibold shrink-0">
                  {index + 1}
                </span>
                <span className="font-medium">{member}</span>
                {index === 0 && (
                  <span className="ml-auto text-[11px] font-medium text-[#4b747d]">
                    Member 1
                  </span>
                )}
              </li>
            ))}
          </ol>
        </div>

        <div className="flex justify-end pt-1">
          <Button variant="secondary" onClick={onClose}>
            Close
          </Button>
        </div>
      </div>
    </Modal>
  );
};
