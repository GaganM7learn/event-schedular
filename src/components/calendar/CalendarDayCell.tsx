import React from 'react';
import { MoreHorizontal, Plus } from 'lucide-react';
import type { PublicEvent } from '../../types/event';
import type { CalendarDay } from '../../utils/calendarDate';
import { formatReadableDate } from '../../utils/formatters';
import { EventChip } from './EventChip';

export interface CalendarDayCellProps {
  day: CalendarDay;
  events: PublicEvent[];
  isSelected: boolean;
  onSelectDate: (dateKey: string) => void;
  onEventClick: (event: PublicEvent) => void;
  onOpenOverflow: (dateKey: string, events: PublicEvent[]) => void;
  onOpenRegister: (dateKey: string) => void;
}

const MAX_VISIBLE_CHIPS = 2;

export const CalendarDayCell: React.FC<CalendarDayCellProps> = React.memo(({
  day,
  events,
  isSelected,
  onSelectDate,
  onEventClick,
  onOpenOverflow,
  onOpenRegister,
}) => {
  const visibleEvents = events.slice(0, MAX_VISIBLE_CHIPS);
  const hiddenCount = Math.max(0, events.length - MAX_VISIBLE_CHIPS);
  const readableDate = formatReadableDate(day.dateKey);

  return (
    <div
      onClick={() => onSelectDate(day.dateKey)}
      className={`group relative flex flex-col justify-between rounded-xl sm:rounded-2xl border p-1 sm:p-2 min-h-[76px] sm:min-h-[112px] lg:min-h-[124px] transition-colors duration-150 ${
        day.isCurrentMonth
          ? 'bg-[#f7feff] border-[#c5e8ee]'
          : 'bg-[#ebf7fa]/85 border-[#d3ecef] text-[#6d949c]'
      } ${
        isSelected
          ? 'ring-2 ring-[#13c5c5] border-[#13c5c5]'
          : 'hover:border-[#94d4df]'
      }`}
    >
      {/* Top row: Date number + compact mobile turquoise '+' button */}
      <div className="flex items-center justify-between gap-1 mb-1">
        <span
          aria-current={day.isToday ? 'date' : undefined}
          className={`inline-flex items-center justify-center min-w-[20px] h-5 sm:min-w-[26px] sm:h-6.5 px-1 rounded-full text-[11px] sm:text-xs font-semibold ${
            day.isToday
              ? 'bg-[#0d4b56] text-white shadow-xs'
              : day.isCurrentMonth
                ? 'text-[#0f3d46]'
                : 'text-[#6c929a]'
          }`}
        >
          {day.dayOfMonth}
        </span>

        {/* Mobile compact floating turquoise '+' button in cell header */}
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            onOpenRegister(day.dateKey);
          }}
          aria-label={`Register for event on ${readableDate}`}
          title={`Register for event on ${readableDate}`}
          className="sm:hidden inline-flex items-center justify-center w-4.5 h-4.5 rounded-full bg-[#13c5c5] hover:bg-[#0ea9a9] text-[#08333b] shadow-xs transition-colors focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-[#0f3d46] cursor-pointer shrink-0"
        >
          <Plus className="w-3 h-3 stroke-[2.5]" aria-hidden="true" />
        </button>
      </div>

      {/* Event chips list */}
      <div className="flex-1 flex flex-col gap-1 min-w-0 sm:pb-5">
        {visibleEvents.map((event) => (
          <EventChip key={event.id} event={event} onClick={onEventClick} />
        ))}

        {hiddenCount > 0 && (
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              onOpenOverflow(day.dateKey, events);
            }}
            aria-label={`Show all ${events.length} events on ${readableDate}`}
            className="inline-flex items-center justify-center gap-0.5 self-start px-1.5 py-0.5 rounded-md bg-[#dceff6] hover:bg-[#c8e5f1] text-[#0f3d46] text-[10px] sm:text-[11px] font-semibold transition-colors focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-[#13c5c5] cursor-pointer"
          >
            <MoreHorizontal className="w-3 h-3" aria-hidden="true" />
            <span>+{hiddenCount}</span>
          </button>
        )}
      </div>

      {/* Tablet/Desktop floating turquoise '+' button per date card */}
      <button
        type="button"
        onClick={(e) => {
          e.stopPropagation();
          onOpenRegister(day.dateKey);
        }}
        aria-label={`Register for event on ${readableDate}`}
        title={`Register on ${readableDate}`}
        className="hidden sm:inline-flex items-center justify-center absolute bottom-1.5 right-1.5 w-6 h-6 rounded-full bg-[#13c5c5] hover:bg-[#0ea9a9] text-[#08333b] hover:text-white shadow-xs transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0f3d46] cursor-pointer"
      >
        <Plus className="w-3.5 h-3.5 stroke-[2.5]" aria-hidden="true" />
      </button>
    </div>
  );
});

CalendarDayCell.displayName = 'CalendarDayCell';
