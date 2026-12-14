import React, { useMemo, useState } from 'react';
import {
  Archive,
  ArchiveRestore,
  CalendarPlus,
  Check,
  ChevronLeft,
  ChevronRight,
  Clock,
  Edit2,
  Eye,
  MapPin,
  Users,
} from 'lucide-react';
import type { HostEvent } from '../../types/event';
import type { RegistrationRecord } from '../../types/registration';
import {
  buildMonthlyCalendarGrid,
  getTodayDateKey,
  MONTH_NAMES,
  stepMonth,
  WEEKDAY_LABELS,
} from '../../utils/calendarDate';
import {
  formatAcademicYearLabel,
  formatDateTimeDisplay,
  formatLongDate,
  formatTimeRange,
} from '../../utils/formatters';
import { Badge } from '../ui/Badge';
import { Button } from '../ui/Button';

export interface HostCalendarViewProps {
  events: HostEvent[];
  selectedDateKey: string;
  selectedDateRegistrations: RegistrationRecord[];
  isLoadingDateRegistrations: boolean;
  onSelectDate: (dateKey: string) => void;
  onCreateEventForDate: (dateKey: string) => void;
  onEditEvent: (event: HostEvent) => void;
  onToggleArchiveEvent: (event: HostEvent) => void;
  onOpenRegistrationDetail: (registration: RegistrationRecord) => void;
  onOpenDateRegistrationsTab: (dateKey: string) => void;
}

export const HostCalendarView: React.FC<HostCalendarViewProps> = ({
  events,
  selectedDateKey,
  selectedDateRegistrations,
  isLoadingDateRegistrations,
  onSelectDate,
  onCreateEventForDate,
  onEditEvent,
  onToggleArchiveEvent,
  onOpenRegistrationDetail,
  onOpenDateRegistrationsTab,
}) => {
  const initialDate = useMemo(() => new Date(), []);
  const [viewYear, setViewYear] = useState(initialDate.getFullYear());
  const [viewMonth, setViewMonth] = useState(initialDate.getMonth());
  const [showArchived, setShowArchived] = useState(false);

  const gridRange = useMemo(
    () => buildMonthlyCalendarGrid(viewYear, viewMonth),
    [viewYear, viewMonth],
  );

  const visibleEvents = useMemo(
    () => (showArchived ? events : events.filter((e) => e.is_active)),
    [events, showArchived],
  );

  const eventsByDate = useMemo(() => {
    const map: Record<string, HostEvent[]> = {};
    for (const evt of visibleEvents) {
      if (!map[evt.event_date]) {
        map[evt.event_date] = [];
      }
      map[evt.event_date].push(evt);
    }
    return map;
  }, [visibleEvents]);

  const selectedDateEvents = useMemo(
    () => events.filter((e) => e.event_date === selectedDateKey && (showArchived || e.is_active)),
    [events, selectedDateKey, showArchived],
  );

  const handlePrevMonth = () => {
    const next = stepMonth(viewYear, viewMonth, -1);
    setViewYear(next.year);
    setViewMonth(next.month);
  };

  const handleNextMonth = () => {
    const next = stepMonth(viewYear, viewMonth, 1);
    setViewYear(next.year);
    setViewMonth(next.month);
  };

  const handleToday = () => {
    const now = new Date();
    setViewYear(now.getFullYear());
    setViewMonth(now.getMonth());
    onSelectDate(getTodayDateKey(now));
  };

  return (
    <div className="space-y-4">
      {/* Calendar Toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={handlePrevMonth}
            aria-label="Previous month"
            className="inline-flex items-center justify-center w-9 h-9 rounded-full bg-[#f7feff] border border-[#c5e8ee] text-[#0f3d46] hover:bg-[#e5f7fa] cursor-pointer"
          >
            <ChevronLeft className="w-4 h-4" aria-hidden="true" />
          </button>
          <button
            type="button"
            onClick={handleNextMonth}
            aria-label="Next month"
            className="inline-flex items-center justify-center w-9 h-9 rounded-full bg-[#f7feff] border border-[#c5e8ee] text-[#0f3d46] hover:bg-[#e5f7fa] cursor-pointer"
          >
            <ChevronRight className="w-4 h-4" aria-hidden="true" />
          </button>
          <h2 className="text-lg sm:text-xl font-bold text-[#0f3d46] ml-1">
            {MONTH_NAMES[viewMonth]} {viewYear}
          </h2>
          <Button variant="secondary" size="sm" onClick={handleToday}>
            Today
          </Button>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <label className="inline-flex items-center gap-2 text-xs sm:text-sm font-medium text-[#0f3d46] cursor-pointer">
            <input
              type="checkbox"
              checked={showArchived}
              onChange={(e) => setShowArchived(e.target.checked)}
              className="w-4 h-4 accent-[#0d4b56]"
            />
            Show archived events
          </label>
          <Button
            variant="turquoise"
            size="sm"
            onClick={() => onCreateEventForDate(selectedDateKey)}
          >
            <CalendarPlus className="w-4 h-4" aria-hidden="true" />
            Add Event on {selectedDateKey}
          </Button>
        </div>
      </div>

      {/* Synchronized Calendar Grid + Selected Date Inspector */}
      <div className="grid grid-cols-1 xl:grid-cols-3 gap-4 items-start">
        <div className="xl:col-span-2 rounded-2xl bg-[#eaf8fb] border border-[#bfe3ea] p-2 sm:p-3">
          <div className="grid grid-cols-7 gap-1 sm:gap-2 mb-1.5">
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
            {gridRange.days.map((day) => {
              const dayEvents = eventsByDate[day.dateKey] ?? [];
              const isSelected = day.dateKey === selectedDateKey;

              return (
                <button
                  key={day.dateKey}
                  type="button"
                  onClick={() => onSelectDate(day.dateKey)}
                  className={`text-left flex flex-col rounded-xl border p-1.5 sm:p-2 min-h-[78px] sm:min-h-[98px] transition-colors cursor-pointer ${
                    day.isCurrentMonth
                      ? 'bg-[#f7feff] border-[#c5e8ee]'
                      : 'bg-[#ebf7fa]/85 border-[#d3ecef] text-[#6d949c]'
                  } ${
                    isSelected
                      ? 'ring-2 ring-[#13c5c5] border-[#13c5c5]'
                      : 'hover:border-[#8cced9]'
                  }`}
                >
                  <div className="flex items-center justify-between w-full mb-1">
                    <span
                      className={`inline-flex items-center justify-center min-w-[20px] h-5 px-1 rounded-full text-[11px] font-semibold ${
                        day.isToday
                          ? 'bg-[#0d4b56] text-white'
                          : day.isCurrentMonth
                            ? 'text-[#0f3d46]'
                            : 'text-[#6c929a]'
                      }`}
                    >
                      {day.dayOfMonth}
                    </span>
                    {dayEvents.length > 0 && (
                      <span className="text-[10px] font-semibold text-[#2d82c9]">
                        {dayEvents.length}
                      </span>
                    )}
                  </div>

                  <div className="w-full space-y-1">
                    {dayEvents.slice(0, 2).map((evt) => (
                      <div
                        key={evt.id}
                        className={`flex items-center gap-1 px-1.5 py-0.5 rounded text-[10px] sm:text-[11px] font-medium truncate ${
                          evt.is_active
                            ? 'bg-[#2d82c9] text-white'
                            : 'bg-[#cbdce1] text-[#3c5960]'
                        }`}
                      >
                        <Check className="w-2.5 h-2.5 shrink-0" aria-hidden="true" />
                        <span className="truncate">{evt.title}</span>
                      </div>
                    ))}
                    {dayEvents.length > 2 && (
                      <p className="text-[10px] font-semibold text-[#0f3d46] px-1">
                        +{dayEvents.length - 2} more
                      </p>
                    )}
                  </div>
                </button>
              );
            })}
          </div>
        </div>

        {/* Selected Date Sidebar: Events + Registrations for that date */}
        <div className="rounded-2xl bg-[#f7feff] border border-[#c5e8ee] p-4 space-y-4">
          <div className="flex items-start justify-between gap-2 pb-3 border-b border-[#d5eef3]">
            <div>
              <p className="text-xs font-medium text-[#4b747d]">Selected Date</p>
              <h3 className="text-base font-bold text-[#0f3d46]">
                {formatLongDate(selectedDateKey)}
              </h3>
            </div>
            <Button
              size="sm"
              variant="turquoise"
              onClick={() => onCreateEventForDate(selectedDateKey)}
            >
              + Event
            </Button>
          </div>

          {/* Events on Selected Date */}
          <div className="space-y-2">
            <h4 className="text-xs font-semibold uppercase tracking-wide text-[#4b747d]">
              Events on Date ({selectedDateEvents.length})
            </h4>
            {selectedDateEvents.length === 0 ? (
              <p className="text-xs text-[#4b747d] py-2">
                No events scheduled on this date.
              </p>
            ) : (
              selectedDateEvents.map((evt) => (
                <div
                  key={evt.id}
                  className="p-3 rounded-xl bg-white border border-[#cdeaf0] space-y-2"
                >
                  <div className="flex items-start justify-between gap-2">
                    <p className="font-semibold text-sm text-[#0f3d46]">{evt.title}</p>
                    <Badge tone={evt.is_active ? 'turquoise' : 'neutral'}>
                      {evt.is_active ? 'Active' : 'Archived'}
                    </Badge>
                  </div>
                  <div className="flex flex-wrap gap-x-3 gap-y-1 text-xs text-[#4b747d]">
                    <span className="inline-flex items-center gap-1">
                      <Clock className="w-3 h-3" aria-hidden="true" />
                      {formatTimeRange(evt.start_time, evt.end_time)}
                    </span>
                    {evt.location && (
                      <span className="inline-flex items-center gap-1">
                        <MapPin className="w-3 h-3" aria-hidden="true" />
                        {evt.location}
                      </span>
                    )}
                    <span className="inline-flex items-center gap-1">
                      <Users className="w-3 h-3" aria-hidden="true" />
                      {evt.registration_count} registered
                    </span>
                  </div>
                  <div className="flex items-center justify-end gap-1.5 pt-1">
                    <Button size="sm" variant="secondary" onClick={() => onEditEvent(evt)}>
                      <Edit2 className="w-3 h-3" aria-hidden="true" />
                      Edit
                    </Button>
                    <Button
                      size="sm"
                      variant="ghost"
                      onClick={() => onToggleArchiveEvent(evt)}
                    >
                      {evt.is_active ? (
                        <>
                          <Archive className="w-3 h-3" aria-hidden="true" />
                          Archive
                        </>
                      ) : (
                        <>
                          <ArchiveRestore className="w-3 h-3" aria-hidden="true" />
                          Restore
                        </>
                      )}
                    </Button>
                  </div>
                </div>
              ))
            )}
          </div>

          {/* Registrations on Selected Date */}
          <div className="space-y-2 pt-2 border-t border-[#d5eef3]">
            <div className="flex items-center justify-between gap-2">
              <h4 className="text-xs font-semibold uppercase tracking-wide text-[#4b747d]">
                Registrations on Date ({selectedDateRegistrations.length})
              </h4>
              {selectedDateRegistrations.length > 0 && (
                <button
                  type="button"
                  onClick={() => onOpenDateRegistrationsTab(selectedDateKey)}
                  className="text-xs font-semibold text-[#2d82c9] hover:underline cursor-pointer"
                >
                  Filter & Export
                </button>
              )}
            </div>

            {isLoadingDateRegistrations ? (
              <p className="text-xs text-[#4b747d] py-2">Loading registrations...</p>
            ) : selectedDateRegistrations.length === 0 ? (
              <p className="text-xs text-[#4b747d] py-2">
                No registrations recorded for {selectedDateKey}.
              </p>
            ) : (
              <div className="space-y-2 max-h-64 overflow-y-auto pr-1">
                {selectedDateRegistrations.map((rec) => (
                  <button
                    key={rec.id}
                    type="button"
                    onClick={() => onOpenRegistrationDetail(rec)}
                    className="w-full text-left p-2.5 rounded-xl bg-white hover:bg-[#eefafd] border border-[#cdeaf0] transition-colors cursor-pointer"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-semibold text-xs text-[#0f3d46] truncate">
                        {rec.student_name}
                      </span>
                      <Eye className="w-3.5 h-3.5 text-[#2d82c9] shrink-0" aria-hidden="true" />
                    </div>
                    <p className="text-[11px] text-[#4b747d] truncate">
                      {rec.college_name} · {formatAcademicYearLabel(rec.academic_year)}
                    </p>
                    <p className="text-[11px] text-[#2d82c9] truncate mt-0.5">
                      {rec.event?.title || 'Event'} · {formatDateTimeDisplay(rec.created_at)}
                    </p>
                  </button>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
