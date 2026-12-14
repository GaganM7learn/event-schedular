import React from 'react';
import { Check } from 'lucide-react';
import type { PublicEvent } from '../../types/event';

export interface EventChipProps {
  event: PublicEvent;
  onClick: (event: PublicEvent) => void;
}

export const EventChip: React.FC<EventChipProps> = React.memo(({ event, onClick }) => {
  return (
    <button
      type="button"
      onClick={(e) => {
        e.stopPropagation();
        onClick(event);
      }}
      title={event.title}
      className="group w-full flex items-center gap-1 sm:gap-1.5 px-1 sm:px-1.5 py-0.5 sm:py-1 rounded-md bg-[#2d82c9] hover:bg-[#216cad] text-white text-left transition-colors duration-150 focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-[#0f3d46] cursor-pointer shadow-[0_1px_2px_rgba(15,61,70,0.08)]"
    >
      <span
        aria-hidden="true"
        className="shrink-0 inline-flex items-center justify-center w-3 h-3 sm:w-3.5 sm:h-3.5 rounded-full bg-white/20 text-white"
      >
        <Check className="w-2 h-2 sm:w-2.5 sm:h-2.5 stroke-[2.75]" />
      </span>
      <span className="min-w-0 flex-1 truncate text-[10px] sm:text-[11px] lg:text-xs font-medium leading-tight">
        {event.title}
      </span>
    </button>
  );
});

EventChip.displayName = 'EventChip';
