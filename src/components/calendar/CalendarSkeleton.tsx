import React from 'react';
import { WEEKDAY_LABELS } from '../../utils/calendarDate';
import { Skeleton } from '../ui/Skeleton';

export const CalendarSkeleton: React.FC = () => {
  const placeholderCells = Array.from({ length: 35 }, (_, idx) => idx);

  return (
    <div
      aria-busy="true"
      aria-label="Loading calendar events"
      className="rounded-2xl bg-[#eaf8fb]/90 border border-[#bfe3ea] p-1.5 sm:p-3 shadow-[0_4px_18px_rgba(15,61,70,0.06)]"
    >
      <div className="grid grid-cols-7 gap-1 sm:gap-2 mb-1.5 sm:mb-2">
        {WEEKDAY_LABELS.map((day) => (
          <div
            key={day.full}
            className="text-center py-1 text-[11px] sm:text-xs font-semibold uppercase tracking-wide text-[#2d5d67]"
          >
            {day.short}
          </div>
        ))}
      </div>

      <div className="grid grid-cols-7 gap-1 sm:gap-2">
        {placeholderCells.map((cell) => (
          <div
            key={cell}
            className="rounded-xl sm:rounded-2xl bg-[#f7feff] border border-[#c5e8ee] p-1.5 sm:p-2 min-h-[76px] sm:min-h-[112px] lg:min-h-[124px] flex flex-col justify-between"
          >
            <Skeleton className="w-5 h-5 rounded-full" />
            <div className="space-y-1.5 my-2">
              {cell % 3 === 0 && <Skeleton className="h-4 w-full rounded-md" />}
              {cell % 5 === 0 && <Skeleton className="h-4 w-4/5 rounded-md" />}
            </div>
            <div className="flex justify-end">
              <Skeleton className="w-5 h-5 rounded-full" />
            </div>
          </div>
        ))}
      </div>
    </div>
  );
};
