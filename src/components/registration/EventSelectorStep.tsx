import React from 'react';
import { CalendarX2, Clock, MapPin, Users } from 'lucide-react';
import type { PublicEvent } from '../../types/event';
import { formatLongDate, formatTimeRange } from '../../utils/formatters';
import { Badge } from '../ui/Badge';
import { Button } from '../ui/Button';
import { EmptyState } from '../ui/EmptyState';

export interface EventSelectorStepProps {
  dateKey: string;
  events: PublicEvent[];
  selectedEventId: string;
  onSelectEventId: (eventId: string) => void;
  onContinue: () => void;
  onClose: () => void;
}

export const EventSelectorStep: React.FC<EventSelectorStepProps> = ({
  dateKey,
  events,
  selectedEventId,
  onSelectEventId,
  onContinue,
  onClose,
}) => {
  if (events.length === 0) {
    return (
      <div className="space-y-4">
        <EmptyState
          icon={<CalendarX2 className="w-5 h-5" aria-hidden="true" />}
          title="No events available on this date"
          description={`There are no active events scheduled for ${formatLongDate(dateKey)}. Pick another date with blue event chips on the calendar to register.`}
          action={
            <Button variant="secondary" onClick={onClose}>
              Back to Calendar
            </Button>
          }
        />
      </div>
    );
  }

  const selectedEvent = events.find((e) => e.id === selectedEventId) ?? null;

  return (
    <div className="space-y-4">
      <p className="text-xs sm:text-sm text-[#355e67]">
        Choose an event scheduled on{' '}
        <span className="font-semibold text-[#0f3d46]">{formatLongDate(dateKey)}</span> to
        continue with your registration:
      </p>

      <div className="space-y-2.5" role="radiogroup" aria-label="Available events on selected date">
        {events.map((event) => {
          const isChecked = event.id === selectedEventId;

          return (
            <label
              key={event.id}
              className={`block p-3.5 rounded-xl border transition-colors cursor-pointer ${
                isChecked
                  ? 'bg-[#e7f8fb] border-[#13c5c5] ring-2 ring-[#13c5c5]/40'
                  : 'bg-white border-[#c5e8ee] hover:border-[#8cd0dd]'
              }`}
            >
              <div className="flex items-start gap-3">
                <input
                  type="radio"
                  name="selected_event"
                  value={event.id}
                  checked={isChecked}
                  onChange={() => onSelectEventId(event.id)}
                  className="mt-1 accent-[#0d4b56] cursor-pointer"
                />
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="font-semibold text-sm text-[#0f3d46]">{event.title}</span>
                    <Badge tone="teal">Active</Badge>
                  </div>

                  <div className="mt-1.5 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-[#4b747d]">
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
                    <span className="inline-flex items-center gap-1">
                      <Users className="w-3.5 h-3.5" aria-hidden="true" />
                      {event.registration_count} registered
                    </span>
                  </div>
                </div>
              </div>
            </label>
          );
        })}
      </div>

      <div className="pt-2 flex flex-col-reverse sm:flex-row sm:justify-end gap-2">
        <Button variant="secondary" onClick={onClose}>
          Cancel
        </Button>
        <Button variant="turquoise" disabled={!selectedEvent} onClick={onContinue}>
          Continue to Registration Form
        </Button>
      </div>
    </div>
  );
};
