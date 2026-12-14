import React from 'react';
import type { PublicEvent } from '../../types/event';
import { WEEKDAY_LABELS, type CalendarDay } from '../../utils/calendarDate';
import { CalendarDayCell } from './CalendarDayCell';

export interface CalendarGridProps {
  days: CalendarDay[];
  eventsByDate: Record<string, PublicEvent[]>;
  selectedDateKey: string;
  onSelectDate: (dateKey: string) => void;
  onEventClick: (event: PublicEvent) => void;
  onOpenOverflow: (dateKey: string, events: PublicEvent[]) => void;
  onOpenRegister: (dateKey: string) => void;
}

export const CalendarGrid: React.FC<CalendarGridProps> = ({
  days,
  eventsByDate,
  selectedDateKey,
  onSelectDate,
  onEventClick,
  onOpenOverflow,
  onOpenRegister,
}) => {
  return (
    <section
      aria-label="Monthly event calendar"
      className="rounded-2xl bg-[#eaf8fb]/90 border border-[#bfe3ea] p-1.5 sm:p-3 shadow-[0_4px_18px_rgba(15,61,70,0.06)]"
    >
      {/* Weekday column headers (Sunday - Saturday) */}
      <div className="grid grid-cols-7 gap-1 sm:gap-2 mb-1.5 sm:mb-2">
        {WEEKDAY_LABELS.map((day) => (
          <div
            key={day.full}
            aria-label={day.full}
            className="text-center py-1 text-[11px] sm:text-xs font-semibold uppercase tracking-wide text-[#2d5d67]"
          >
            <span className="sm:hidden">{day.short}</span>
            <span className="hidden sm:inline">{day.short}</span>
          </div>
        ))}
      </div>

      {/* Dynamic 7-column day grid */}
      <div className="grid grid-cols-7 gap-1 sm:gap-2">
        {days.map((day) => (
          <CalendarDayCell
            key={day.dateKey}
            day={day}
            events={eventsByDate[day.dateKey] ?? []}
            isSelected={selectedDateKey === day.dateKey}
            onSelectDate={onSelectDate}
            onEventClick={onEventClick}
            onOpenOverflow={onOpenOverflow}
            onOpenRegister={onOpenRegister}
          />
        ))}
      </div>
    </section>
  );
};
