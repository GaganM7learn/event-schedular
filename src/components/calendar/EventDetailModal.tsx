import React from 'react';
import { Calendar, Clock, MapPin, Users } from 'lucide-react';
import type { PublicEvent } from '../../types/event';
import { formatLongDate, formatTimeRange } from '../../utils/formatters';
import { Badge } from '../ui/Badge';
import { Button } from '../ui/Button';
import { Modal } from '../ui/Modal';

export interface EventDetailModalProps {
  event: PublicEvent | null;
  onClose: () => void;
  onRegisterClick: (event: PublicEvent) => void;
}

export const EventDetailModal: React.FC<EventDetailModalProps> = ({
  event,
  onClose,
  onRegisterClick,
}) => {
  if (!event) return null;

  return (
    <Modal
      isOpen={Boolean(event)}
      onClose={onClose}
      title={event.title}
      subtitle={formatLongDate(event.event_date)}
    >
      <div className="space-y-4">
        <div className="flex flex-wrap items-center gap-2">
          <Badge tone="turquoise">
            <Users className="w-3 h-3" aria-hidden="true" />
            {event.registration_count} team{event.registration_count === 1 ? '' : 's'} registered
          </Badge>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 p-3.5 rounded-xl bg-[#eefafd] border border-[#cdeaf0] text-sm">
          <div className="flex items-start gap-2.5">
            <Calendar className="w-4 h-4 text-[#2d82c9] mt-0.5 shrink-0" aria-hidden="true" />
            <div>
              <p className="text-xs font-medium text-[#4b747d]">Date</p>
              <p className="font-medium text-[#0f3d46]">{formatLongDate(event.event_date)}</p>
            </div>
          </div>

          <div className="flex items-start gap-2.5">
            <Clock className="w-4 h-4 text-[#2d82c9] mt-0.5 shrink-0" aria-hidden="true" />
            <div>
              <p className="text-xs font-medium text-[#4b747d]">Time</p>
              <p className="font-medium text-[#0f3d46]">
                {formatTimeRange(event.start_time, event.end_time)}
              </p>
            </div>
          </div>

          <div className="flex items-start gap-2.5 sm:col-span-2">
            <MapPin className="w-4 h-4 text-[#2d82c9] mt-0.5 shrink-0" aria-hidden="true" />
            <div>
              <p className="text-xs font-medium text-[#4b747d]">Location</p>
              <p className="font-medium text-[#0f3d46]">
                {event.location?.trim() || 'Location TBA'}
              </p>
            </div>
          </div>
        </div>

        <div>
          <h3 className="text-xs font-semibold uppercase tracking-wider text-[#4b747d] mb-1.5">
            About this event
          </h3>
          <p className="text-sm text-[#1e4d57] leading-relaxed whitespace-pre-line">
            {event.description?.trim() || 'No additional description was provided by the organizer.'}
          </p>
        </div>

        <div className="pt-2 flex flex-col-reverse sm:flex-row sm:justify-end gap-2">
          <Button variant="secondary" onClick={onClose}>
            Close
          </Button>
          <Button variant="turquoise" onClick={() => onRegisterClick(event)}>
            Register for This Event
          </Button>
        </div>
      </div>
    </Modal>
  );
};
