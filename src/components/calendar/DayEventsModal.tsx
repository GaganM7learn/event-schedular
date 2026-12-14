import React from 'react';
import { Check, Clock, MapPin, Plus } from 'lucide-react';
import type { PublicEvent } from '../../types/event';
import { formatLongDate, formatTimeRange } from '../../utils/formatters';
import { Badge } from '../ui/Badge';
import { Button } from '../ui/Button';
import { Modal } from '../ui/Modal';

export interface DayEventsModalProps {
  dateKey: string | null;
  events: PublicEvent[];
  onClose: () => void;
  onSelectEvent: (event: PublicEvent) => void;
  onRegisterDate: (dateKey: string) => void;
}

export const DayEventsModal: React.FC<DayEventsModalProps> = ({
  dateKey,
  events,
  onClose,
  onSelectEvent,
  onRegisterDate,
}) => {
  if (!dateKey) return null;

  return (
    <Modal
      isOpen={Boolean(dateKey)}
      onClose={onClose}
      title={`Events on ${formatLongDate(dateKey)}`}
      subtitle={`${events.length} scheduled event${events.length === 1 ? '' : 's'}`}
    >
      <div className="space-y-2.5">
        {events.map((event) => (
          <button
            key={event.id}
            type="button"
            onClick={() => onSelectEvent(event)}
            className="w-full text-left p-3.5 rounded-xl bg-white hover:bg-[#eefafd] border border-[#c5e8ee] transition-colors cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#13c5c5]"
          >
            <div className="flex items-start justify-between gap-2">
              <div className="flex items-center gap-2 min-w-0">
                <span className="inline-flex items-center justify-center w-5 h-5 rounded-full bg-[#2d82c9] text-white shrink-0">
                  <Check className="w-3 h-3" aria-hidden="true" />
                </span>
                <span className="font-semibold text-sm text-[#0f3d46] truncate">
                  {event.title}
                </span>
              </div>
              <Badge tone="blue">{event.registration_count} registered</Badge>
            </div>

            <div className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-[#4b747d] pl-7">
              <span className="inline-flex items-center gap-1">
                <Clock className="w-3.5 h-3.5" aria-hidden="true" />
                {formatTimeRange(event.start_time, event.end_time)}
              </span>
              {event.location && (
                <span className="inline-flex items-center gap-1">
                  <MapPin className="w-3.5 h-3.5" aria-hidden="true" />
                  {event.location}
                </span>
              )}
            </div>
          </button>
        ))}
      </div>

      <div className="mt-5 flex justify-end gap-2">
        <Button variant="secondary" onClick={onClose}>
          Close
        </Button>
        <Button
          variant="turquoise"
          onClick={() => {
            onClose();
            onRegisterDate(dateKey);
          }}
        >
          <Plus className="w-4 h-4" aria-hidden="true" />
          Register for an Event
        </Button>
      </div>
    </Modal>
  );
};
