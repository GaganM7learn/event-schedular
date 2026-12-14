import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { CalendarDays, Plus, RefreshCw } from 'lucide-react';
import { CalendarGrid } from '../../components/calendar/CalendarGrid';
import { CalendarHeader } from '../../components/calendar/CalendarHeader';
import { CalendarSkeleton } from '../../components/calendar/CalendarSkeleton';
import { DayEventsModal } from '../../components/calendar/DayEventsModal';
import { EventDetailModal } from '../../components/calendar/EventDetailModal';
import { RegistrationModal } from '../../components/registration/RegistrationModal';
import { Alert } from '../../components/ui/Alert';
import { Button } from '../../components/ui/Button';
import { appConfig } from '../../config/env';
import { fetchPublicEvents } from '../../services/eventsService';
import type { PublicEvent } from '../../types/event';
import {
  buildMonthlyCalendarGrid,
  getTodayDateKey,
  MONTH_NAMES,
  stepMonth,
} from '../../utils/calendarDate';
import { extractErrorMessage } from '../../utils/errorUtils';
import { formatReadableDate } from '../../utils/formatters';

export const CalendarPortalPage: React.FC = () => {
  const initialDate = useMemo(() => new Date(), []);
  const todayKey = useMemo(() => getTodayDateKey(initialDate), [initialDate]);

  const [viewYear, setViewYear] = useState(initialDate.getFullYear());
  const [viewMonth, setViewMonth] = useState(initialDate.getMonth());
  const [selectedDateKey, setSelectedDateKey] = useState<string>(todayKey);
  const [searchQuery, setSearchQuery] = useState('');
  const [debouncedSearch, setDebouncedSearch] = useState('');

  const [events, setEvents] = useState<PublicEvent[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);

  const [detailEvent, setDetailEvent] = useState<PublicEvent | null>(null);
  const [overflowDateKey, setOverflowDateKey] = useState<string | null>(null);
  const [registerModalState, setRegisterModalState] = useState<{
    isOpen: boolean;
    dateKey: string | null;
    initialEventId: string | null;
  }>({
    isOpen: false,
    dateKey: null,
    initialEventId: null,
  });

  useEffect(() => {
    const timer = window.setTimeout(() => {
      setDebouncedSearch(searchQuery.trim());
    }, 220);
    return () => window.clearTimeout(timer);
  }, [searchQuery]);

  const gridRange = useMemo(
    () => buildMonthlyCalendarGrid(viewYear, viewMonth),
    [viewYear, viewMonth],
  );

  const loadMonthEvents = useCallback(async () => {
    if (!appConfig.isSupabaseConfigured) {
      setEvents([]);
      setIsLoading(false);
      setLoadError(
        'Database connection is not configured yet. Set VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY in your environment to load live events.',
      );
      return;
    }

    setIsLoading(true);
    setLoadError(null);

    try {
      const data = await fetchPublicEvents({
        startDate: gridRange.startDate,
        endDate: gridRange.endDate,
        search: debouncedSearch || undefined,
      });
      setEvents(data);
    } catch (err) {
      setEvents([]);
      setLoadError(extractErrorMessage(err, 'Unable to load calendar events.'));
    } finally {
      setIsLoading(false);
    }
  }, [gridRange.startDate, gridRange.endDate, debouncedSearch]);

  useEffect(() => {
    void loadMonthEvents();
  }, [loadMonthEvents]);

  const eventsByDate = useMemo(() => {
    const map: Record<string, PublicEvent[]> = {};
    for (const evt of events) {
      if (!map[evt.event_date]) {
        map[evt.event_date] = [];
      }
      map[evt.event_date].push(evt);
    }
    return map;
  }, [events]);

  const syncSelectedDateToMonth = useCallback(
    (nextYear: number, nextMonth: number) => {
      const now = new Date();
      if (now.getFullYear() === nextYear && now.getMonth() === nextMonth) {
        setSelectedDateKey(getTodayDateKey(now));
      } else {
        setSelectedDateKey(`${nextYear}-${String(nextMonth + 1).padStart(2, '0')}-01`);
      }
    },
    [],
  );

  const handlePrevMonth = () => {
    const next = stepMonth(viewYear, viewMonth, -1);
    setViewYear(next.year);
    setViewMonth(next.month);
    syncSelectedDateToMonth(next.year, next.month);
  };

  const handleNextMonth = () => {
    const next = stepMonth(viewYear, viewMonth, 1);
    setViewYear(next.year);
    setViewMonth(next.month);
    syncSelectedDateToMonth(next.year, next.month);
  };

  const handleSelectMonth = (nextMonth: number) => {
    setViewMonth(nextMonth);
    syncSelectedDateToMonth(viewYear, nextMonth);
  };

  const handleSelectYear = (nextYear: number) => {
    setViewYear(nextYear);
    syncSelectedDateToMonth(nextYear, viewMonth);
  };

  const handleToday = () => {
    const now = new Date();
    setViewYear(now.getFullYear());
    setViewMonth(now.getMonth());
    setSelectedDateKey(getTodayDateKey(now));
  };

  const openRegistrationForDate = useCallback(
    (dateKey: string, initialEventId: string | null = null) => {
      setSelectedDateKey(dateKey);
      setRegisterModalState({
        isOpen: true,
        dateKey,
        initialEventId,
      });
    },
    [],
  );

  const handleEventClick = useCallback((evt: PublicEvent) => {
    setDetailEvent(evt);
  }, []);

  const handleOpenOverflow = useCallback((dateKey: string) => {
    setOverflowDateKey(dateKey);
  }, []);

  const anyModalOpen =
    Boolean(detailEvent) || Boolean(overflowDateKey) || registerModalState.isOpen;

  const overflowEvents = overflowDateKey ? eventsByDate[overflowDateKey] ?? [] : [];
  const registerDateEvents = registerModalState.dateKey
    ? eventsByDate[registerModalState.dateKey] ?? []
    : [];

  return (
    <div className="min-h-screen bg-[#dff4f7] text-[#0f3d46] pb-20 sm:pb-10">
      <div className="max-w-7xl mx-auto px-2 sm:px-5 lg:px-8 pt-3 sm:pt-6">
        <CalendarHeader
          year={viewYear}
          month={viewMonth}
          searchQuery={searchQuery}
          onSearchChange={setSearchQuery}
          onPrevMonth={handlePrevMonth}
          onNextMonth={handleNextMonth}
          onSelectMonth={handleSelectMonth}
          onSelectYear={handleSelectYear}
          onToday={handleToday}
        />

        {loadError && (
          <Alert variant="warning" title="Calendar connection notice" className="mb-3">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
              <span>{loadError}</span>
              <Button
                size="sm"
                variant="secondary"
                onClick={() => void loadMonthEvents()}
                className="self-start sm:self-auto shrink-0"
              >
                <RefreshCw className="w-3.5 h-3.5" aria-hidden="true" />
                Retry
              </Button>
            </div>
          </Alert>
        )}

        {!isLoading && !loadError && events.length === 0 && (
          <div className="mb-3 px-3.5 py-2.5 rounded-xl bg-[#f7feff] border border-[#c5e8ee] flex flex-wrap items-center justify-between gap-2 text-xs sm:text-sm text-[#355e67]">
            <span className="inline-flex items-center gap-2">
              <CalendarDays className="w-4 h-4 text-[#2d82c9] shrink-0" aria-hidden="true" />
              {debouncedSearch
                ? `No events matched "${debouncedSearch}" in ${MONTH_NAMES[viewMonth]} ${viewYear}.`
                : `No published events scheduled for ${MONTH_NAMES[viewMonth]} ${viewYear} yet.`}
            </span>
            {debouncedSearch && (
              <button
                type="button"
                onClick={() => setSearchQuery('')}
                className="text-xs font-semibold text-[#2d82c9] hover:underline cursor-pointer"
              >
                Clear search
              </button>
            )}
          </div>
        )}

        {isLoading ? (
          <CalendarSkeleton />
        ) : (
          <CalendarGrid
            days={gridRange.days}
            eventsByDate={eventsByDate}
            selectedDateKey={selectedDateKey}
            onSelectDate={setSelectedDateKey}
            onEventClick={handleEventClick}
            onOpenOverflow={handleOpenOverflow}
            onOpenRegister={openRegistrationForDate}
          />
        )}
      </div>

      {/* Floating Turquoise Action Button synced with the currently selected date */}
      {!anyModalOpen && (
        <button
          type="button"
          onClick={() => openRegistrationForDate(selectedDateKey)}
          aria-label={`Register for events on ${formatReadableDate(selectedDateKey)}`}
          title={`Register on ${formatReadableDate(selectedDateKey)}`}
          className="fixed bottom-5 right-5 z-40 inline-flex items-center gap-2 h-12 px-4 sm:h-13 sm:px-5 rounded-full bg-[#13c5c5] hover:bg-[#0ea9a9] text-[#08333b] hover:text-white font-semibold text-sm shadow-lg transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0f3d46] cursor-pointer"
        >
          <Plus className="w-5 h-5 stroke-[2.5]" aria-hidden="true" />
          <span>Register</span>
        </button>
      )}

      <EventDetailModal
        event={detailEvent}
        onClose={() => setDetailEvent(null)}
        onRegisterClick={(evt) => {
          setDetailEvent(null);
          openRegistrationForDate(evt.event_date, evt.id);
        }}
      />

      <DayEventsModal
        dateKey={overflowDateKey}
        events={overflowEvents}
        onClose={() => setOverflowDateKey(null)}
        onSelectEvent={(evt) => {
          setOverflowDateKey(null);
          setDetailEvent(evt);
        }}
        onRegisterDate={(dateKey) => openRegistrationForDate(dateKey)}
      />

      <RegistrationModal
        isOpen={registerModalState.isOpen}
        dateKey={registerModalState.dateKey}
        eventsOnDate={registerDateEvents}
        initialEventId={registerModalState.initialEventId}
        onClose={() =>
          setRegisterModalState({ isOpen: false, dateKey: null, initialEventId: null })
        }
        onRegistrationComplete={() => {
          void loadMonthEvents();
        }}
      />
    </div>
  );
};
