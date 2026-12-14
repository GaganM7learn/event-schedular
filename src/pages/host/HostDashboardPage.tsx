import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Archive,
  ArchiveRestore,
  CalendarDays,
  Clock,
  Edit2,
  Eye,
  Plus,
  Users,
} from 'lucide-react';
import { useHostAuth } from '../../auth/AuthContext';
import { EventFormModal } from '../../components/host/EventFormModal';
import { ExportPanel } from '../../components/host/ExportPanel';
import { HostCalendarView } from '../../components/host/HostCalendarView';
import { HostLayout } from '../../components/host/HostLayout';
import { RegistrationDetailModal } from '../../components/host/RegistrationDetailModal';
import { RegistrationsTable } from '../../components/host/RegistrationsTable';
import { Alert } from '../../components/ui/Alert';
import { Badge } from '../../components/ui/Badge';
import { Button } from '../../components/ui/Button';
import { ConfirmDialog } from '../../components/ui/ConfirmDialog';
import { EmptyState } from '../../components/ui/EmptyState';
import {
  archiveHostEvent,
  createHostEvent,
  fetchHostDashboard,
  fetchHostEvents,
  updateHostEvent,
} from '../../services/eventsService';
import {
  downloadRegistrationsExport,
  fetchHostRegistrations,
  type ExportFormat,
  type ExportScope,
} from '../../services/registrationsService';
import type { HostDashboardSummary } from '../../types/api';
import type { EventFormPayload, HostEvent } from '../../types/event';
import type { PaginatedRegistrationsResult, RegistrationRecord } from '../../types/registration';
import { getTodayDateKey } from '../../utils/calendarDate';
import { AppApiError, extractErrorMessage } from '../../utils/errorUtils';
import {
  formatAcademicYearLabel,
  formatDateTimeDisplay,
  formatReadableDate,
  formatTimeRange,
} from '../../utils/formatters';

type ActiveTab = 'overview' | 'calendar' | 'events' | 'registrations';

export const HostDashboardPage: React.FC = () => {
  const { session, handleSessionExpired } = useHostAuth();
  const accessToken = session?.access_token ?? '';
  const todayKey = useMemo(() => getTodayDateKey(new Date()), []);

  const [activeTab, setActiveTab] = useState<ActiveTab>('overview');
  const [dashboard, setDashboard] = useState<HostDashboardSummary | null>(null);
  const [events, setEvents] = useState<HostEvent[]>([]);
  const [isLoadingDashboard, setIsLoadingDashboard] = useState(true);
  const [isLoadingEvents, setIsLoadingEvents] = useState(true);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  // Event create / edit / archive state
  const [eventModalOpen, setEventModalOpen] = useState(false);
  const [editingEvent, setEditingEvent] = useState<HostEvent | null>(null);
  const [defaultEventDate, setDefaultEventDate] = useState('');
  const [archivingEvent, setArchivingEvent] = useState<HostEvent | null>(null);
  const [isArchiving, setIsArchiving] = useState(false);

  // Host Calendar selected date + registrations for that date
  const [calendarDateKey, setCalendarDateKey] = useState(todayKey);
  const [calendarDateRegs, setCalendarDateRegs] = useState<RegistrationRecord[]>([]);
  const [isLoadingCalendarDateRegs, setIsLoadingCalendarDateRegs] = useState(false);

  // Paginated registrations tab state
  const [filterEventId, setFilterEventId] = useState('');
  const [filterDate, setFilterDate] = useState('');
  const [filterCollege, setFilterCollege] = useState('');
  const [filterAcademicYear, setFilterAcademicYear] = useState<number | ''>('');
  const [filterSearch, setFilterSearch] = useState('');
  const [debouncedCollege, setDebouncedCollege] = useState('');
  const [debouncedSearch, setDebouncedSearch] = useState('');
  const [page, setPage] = useState(1);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      setDebouncedCollege(filterCollege.trim());
      setDebouncedSearch(filterSearch.trim());
    }, 220);
    return () => window.clearTimeout(timer);
  }, [filterCollege, filterSearch]);
  const [pageSize, setPageSize] = useState(10);
  const [regResult, setRegResult] = useState<PaginatedRegistrationsResult>({
    items: [],
    totalCount: 0,
    page: 1,
    pageSize: 10,
    totalPages: 1,
  });
  const [isLoadingRegistrations, setIsLoadingRegistrations] = useState(false);

  // Registration details modal
  const [detailRegistration, setDetailRegistration] = useState<RegistrationRecord | null>(null);

  const handleApiFailure = useCallback(
    async (err: unknown, fallback: string) => {
      if (err instanceof AppApiError && err.status === 401) {
        await handleSessionExpired();
        return;
      }
      setErrorMessage(extractErrorMessage(err, fallback));
    },
    [handleSessionExpired],
  );

  const loadDashboard = useCallback(async () => {
    if (!accessToken) return;
    setIsLoadingDashboard(true);
    try {
      const summary = await fetchHostDashboard(accessToken, todayKey);
      setDashboard(summary);
    } catch (err) {
      await handleApiFailure(err, 'Unable to load dashboard summary.');
    } finally {
      setIsLoadingDashboard(false);
    }
  }, [accessToken, todayKey, handleApiFailure]);

  const loadEvents = useCallback(async () => {
    if (!accessToken) return;
    setIsLoadingEvents(true);
    try {
      const data = await fetchHostEvents(accessToken);
      setEvents(data);
    } catch (err) {
      await handleApiFailure(err, 'Unable to load host events.');
    } finally {
      setIsLoadingEvents(false);
    }
  }, [accessToken, handleApiFailure]);

  const loadCalendarDateRegistrations = useCallback(async () => {
    if (!accessToken || activeTab !== 'calendar') return;
    setIsLoadingCalendarDateRegs(true);
    try {
      const res = await fetchHostRegistrations(accessToken, {
        eventDate: calendarDateKey,
        page: 1,
        pageSize: 25,
      });
      setCalendarDateRegs(res.items);
    } catch (err) {
      await handleApiFailure(err, 'Unable to load registrations for selected date.');
    } finally {
      setIsLoadingCalendarDateRegs(false);
    }
  }, [accessToken, activeTab, calendarDateKey, handleApiFailure]);

  const loadRegistrations = useCallback(async () => {
    if (!accessToken || activeTab !== 'registrations') return;
    setIsLoadingRegistrations(true);
    try {
      const data = await fetchHostRegistrations(accessToken, {
        eventId: filterEventId || undefined,
        eventDate: filterDate || undefined,
        college: debouncedCollege || undefined,
        academicYear: filterAcademicYear || undefined,
        search: debouncedSearch || undefined,
        page,
        pageSize,
      });
      setRegResult(data);
    } catch (err) {
      await handleApiFailure(err, 'Unable to load student registrations.');
    } finally {
      setIsLoadingRegistrations(false);
    }
  }, [
    accessToken,
    activeTab,
    filterEventId,
    filterDate,
    debouncedCollege,
    filterAcademicYear,
    debouncedSearch,
    page,
    pageSize,
    handleApiFailure,
  ]);

  useEffect(() => {
    setErrorMessage(null);
    void Promise.all([loadDashboard(), loadEvents()]);
  }, [loadDashboard, loadEvents]);

  useEffect(() => {
    void loadCalendarDateRegistrations();
  }, [loadCalendarDateRegistrations]);

  useEffect(() => {
    void loadRegistrations();
  }, [loadRegistrations]);

  const refreshHostData = async () => {
    await Promise.all([loadDashboard(), loadEvents(), loadCalendarDateRegistrations()]);
  };

  const handleSaveEvent = async (payload: EventFormPayload, existingId?: string) => {
    if (!accessToken) return;
    try {
      if (existingId) {
        await updateHostEvent(existingId, payload, accessToken);
      } else {
        await createHostEvent(payload, accessToken);
      }
      await refreshHostData();
    } catch (err) {
      if (err instanceof AppApiError && err.status === 401) {
        await handleSessionExpired();
      }
      throw err;
    }
  };

  const handleArchiveConfirm = async () => {
    if (!accessToken || !archivingEvent) return;
    setIsArchiving(true);
    try {
      if (archivingEvent.is_active) {
        await archiveHostEvent(archivingEvent.id, accessToken);
      } else {
        await updateHostEvent(archivingEvent.id, { is_active: true }, accessToken);
      }
      setArchivingEvent(null);
      await refreshHostData();
    } catch (err) {
      await handleApiFailure(err, 'Failed to update event archive status.');
    } finally {
      setIsArchiving(false);
    }
  };

  const handleExport = async (scope: ExportScope, format: ExportFormat) => {
    if (!accessToken) return;
    setErrorMessage(null);
    try {
      const { blob, filename } = await downloadRegistrationsExport(accessToken, {
        scope,
        format,
        filters: {
          eventId: filterEventId || undefined,
          eventDate: filterDate || undefined,
          college: filterCollege || undefined,
          academicYear: filterAcademicYear || undefined,
          search: filterSearch || undefined,
        },
      });
      const objectUrl = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = objectUrl;
      link.download = filename;
      document.body.appendChild(link);
      link.click();
      link.remove();
      URL.revokeObjectURL(objectUrl);
    } catch (err) {
      await handleApiFailure(err, 'Failed to export registrations.');
    }
  };

  const openCreateModal = (prefillDate = '') => {
    setEditingEvent(null);
    setDefaultEventDate(prefillDate);
    setEventModalOpen(true);
  };

  const tabs: { id: ActiveTab; label: string }[] = [
    { id: 'overview', label: 'Dashboard' },
    { id: 'calendar', label: 'Event Calendar' },
    { id: 'events', label: `Manage Events (${events.length})` },
    { id: 'registrations', label: 'Registrations & Export' },
  ];

  return (
    <HostLayout>
      <div className="space-y-6">
        {errorMessage && <Alert variant="error">{errorMessage}</Alert>}

        {/* Top Navigation Tabs & Create Button */}
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="inline-flex flex-wrap rounded-xl bg-[#eefafd] border border-[#c5e8ee] p-1 gap-1">
            {tabs.map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setActiveTab(tab.id)}
                className={`px-3.5 py-1.5 rounded-lg text-xs sm:text-sm font-medium transition-colors cursor-pointer ${
                  activeTab === tab.id
                    ? 'bg-[#0d4b56] text-white'
                    : 'text-[#0f3d46] hover:bg-[#daf3f8]'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>

          <Button variant="turquoise" onClick={() => openCreateModal('')}>
            <Plus className="w-4 h-4" aria-hidden="true" />
            Create Event
          </Button>
        </div>

        {/* TAB 1: OVERVIEW DASHBOARD */}
        {activeTab === 'overview' && (
          <div className="space-y-6">
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
              <div className="p-4 rounded-2xl bg-[#f7feff] border border-[#c5e8ee]">
                <p className="text-xs font-medium text-[#4b747d]">Total Events</p>
                <p className="mt-1 text-2xl font-bold text-[#0f3d46]">
                  {isLoadingDashboard ? '—' : (dashboard?.totalEvents ?? 0)}
                </p>
                <p className="mt-0.5 text-[11px] text-[#4b747d]">
                  {dashboard
                    ? `${dashboard.activeEvents} active · ${dashboard.archivedEvents} archived`
                    : 'Loading breakdown'}
                </p>
              </div>

              <div className="p-4 rounded-2xl bg-[#f7feff] border border-[#c5e8ee]">
                <p className="text-xs font-medium text-[#4b747d]">Total Registrations</p>
                <p className="mt-1 text-2xl font-bold text-[#0d4b56]">
                  {isLoadingDashboard ? '—' : (dashboard?.totalRegistrations ?? 0)}
                </p>
                <p className="mt-0.5 text-[11px] text-[#4b747d]">Across all events</p>
              </div>

              <div className="p-4 rounded-2xl bg-[#f7feff] border border-[#c5e8ee]">
                <p className="text-xs font-medium text-[#4b747d]">Upcoming Events</p>
                <p className="mt-1 text-2xl font-bold text-[#2d82c9]">
                  {isLoadingDashboard ? '—' : (dashboard?.upcomingEventsCount ?? 0)}
                </p>
                <p className="mt-0.5 text-[11px] text-[#4b747d]">Active from today onward</p>
              </div>

              <div className="p-4 rounded-2xl bg-[#f7feff] border border-[#c5e8ee]">
                <p className="text-xs font-medium text-[#4b747d]">Today&apos;s Events</p>
                <p className="mt-1 text-2xl font-bold text-[#0f3d46]">
                  {isLoadingDashboard ? '—' : (dashboard?.todayEventsCount ?? 0)}
                </p>
                <p className="mt-0.5 text-[11px] text-[#4b747d]">{formatReadableDate(todayKey)}</p>
              </div>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
              {/* Today's Events */}
              <div className="p-4 rounded-2xl bg-[#f7feff] border border-[#c5e8ee] space-y-3">
                <h2 className="text-sm font-bold text-[#0f3d46] flex items-center gap-2">
                  <CalendarDays className="w-4 h-4 text-[#2d82c9]" aria-hidden="true" />
                  Today&apos;s Events
                </h2>
                {isLoadingDashboard ? (
                  <p className="text-xs text-[#4b747d]">Loading today&apos;s schedule...</p>
                ) : (dashboard?.todayEvents.length ?? 0) === 0 ? (
                  <p className="text-xs text-[#4b747d]">No active events scheduled for today.</p>
                ) : (
                  <div className="space-y-2">
                    {dashboard!.todayEvents.map((evt) => (
                      <div
                        key={evt.id}
                        className="p-3 rounded-xl bg-white border border-[#cdeaf0] space-y-1"
                      >
                        <p className="font-semibold text-sm text-[#0f3d46]">{evt.title}</p>
                        <p className="text-xs text-[#4b747d]">
                          {formatTimeRange(evt.start_time, evt.end_time)}
                          {evt.location ? ` · ${evt.location}` : ''}
                        </p>
                        <p className="text-xs font-medium text-[#2d82c9]">
                          {evt.registration_count} registered
                        </p>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {/* Upcoming Events */}
              <div className="p-4 rounded-2xl bg-[#f7feff] border border-[#c5e8ee] space-y-3">
                <h2 className="text-sm font-bold text-[#0f3d46] flex items-center gap-2">
                  <Clock className="w-4 h-4 text-[#2d82c9]" aria-hidden="true" />
                  Upcoming Events
                </h2>
                {isLoadingDashboard ? (
                  <p className="text-xs text-[#4b747d]">Loading upcoming events...</p>
                ) : (dashboard?.upcomingEvents.length ?? 0) === 0 ? (
                  <p className="text-xs text-[#4b747d]">No upcoming active events.</p>
                ) : (
                  <div className="space-y-2">
                    {dashboard!.upcomingEvents.map((evt) => (
                      <div
                        key={evt.id}
                        className="p-3 rounded-xl bg-white border border-[#cdeaf0] flex items-center justify-between gap-2"
                      >
                        <div className="min-w-0">
                          <p className="font-semibold text-sm text-[#0f3d46] truncate">
                            {evt.title}
                          </p>
                          <p className="text-xs text-[#4b747d]">
                            {formatReadableDate(evt.event_date)} ·{' '}
                            {formatTimeRange(evt.start_time, evt.end_time)}
                          </p>
                        </div>
                        <Badge tone="blue">{evt.registration_count}</Badge>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {/* Recent Registrations */}
              <div className="p-4 rounded-2xl bg-[#f7feff] border border-[#c5e8ee] space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <h2 className="text-sm font-bold text-[#0f3d46] flex items-center gap-2">
                    <Users className="w-4 h-4 text-[#2d82c9]" aria-hidden="true" />
                    Recent Registrations
                  </h2>
                  <button
                    type="button"
                    onClick={() => setActiveTab('registrations')}
                    className="text-xs font-semibold text-[#2d82c9] hover:underline cursor-pointer"
                  >
                    View all
                  </button>
                </div>

                {isLoadingDashboard ? (
                  <p className="text-xs text-[#4b747d]">Loading recent registrations...</p>
                ) : (dashboard?.recentRegistrations.length ?? 0) === 0 ? (
                  <p className="text-xs text-[#4b747d]">No registrations submitted yet.</p>
                ) : (
                  <div className="space-y-2">
                    {dashboard!.recentRegistrations.map((rec) => (
                      <button
                        key={rec.id}
                        type="button"
                        onClick={() => setDetailRegistration(rec)}
                        className="w-full text-left p-3 rounded-xl bg-white hover:bg-[#eefafd] border border-[#cdeaf0] transition-colors cursor-pointer"
                      >
                        <div className="flex items-center justify-between gap-2">
                          <p className="font-semibold text-xs sm:text-sm text-[#0f3d46] truncate">
                            {rec.student_name}
                          </p>
                          <Eye className="w-3.5 h-3.5 text-[#2d82c9] shrink-0" aria-hidden="true" />
                        </div>
                        <p className="text-xs text-[#4b747d] truncate">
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
        )}

        {/* TAB 2: HOST EVENT CALENDAR */}
        {activeTab === 'calendar' && (
          <HostCalendarView
            events={events}
            selectedDateKey={calendarDateKey}
            selectedDateRegistrations={calendarDateRegs}
            isLoadingDateRegistrations={isLoadingCalendarDateRegs}
            onSelectDate={setCalendarDateKey}
            onCreateEventForDate={(dateKey) => openCreateModal(dateKey)}
            onEditEvent={(evt) => {
              setEditingEvent(evt);
              setEventModalOpen(true);
            }}
            onToggleArchiveEvent={(evt) => setArchivingEvent(evt)}
            onOpenRegistrationDetail={setDetailRegistration}
            onOpenDateRegistrationsTab={(dateKey) => {
              setFilterDate(dateKey);
              setPage(1);
              setActiveTab('registrations');
            }}
          />
        )}

        {/* TAB 3: MANAGE EVENTS LIST */}
        {activeTab === 'events' && (
          isLoadingEvents ? (
            <div className="p-8 rounded-2xl bg-[#f7feff] border border-[#c5e8ee] text-center text-sm text-[#4b747d]">
              Loading events...
            </div>
          ) : events.length === 0 ? (
            <EmptyState
              icon={<CalendarDays className="w-5 h-5" aria-hidden="true" />}
              title="No events created yet"
              description="Create your first event to immediately display it on the public student calendar."
              action={
                <Button variant="turquoise" onClick={() => openCreateModal('')}>
                  <Plus className="w-4 h-4" aria-hidden="true" />
                  Create Event
                </Button>
              }
            />
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {events.map((evt) => (
                <div
                  key={evt.id}
                  className={`p-4 rounded-2xl bg-[#f7feff] border flex flex-col justify-between gap-3 ${
                    evt.is_active ? 'border-[#c5e8ee]' : 'border-[#d3e2e6] opacity-80'
                  }`}
                >
                  <div>
                    <div className="flex items-start justify-between gap-2">
                      <h2 className="font-semibold text-base text-[#0f3d46]">{evt.title}</h2>
                      <Badge tone={evt.is_active ? 'turquoise' : 'neutral'}>
                        {evt.is_active ? 'Active' : 'Archived'}
                      </Badge>
                    </div>
                    <p className="mt-1 text-xs text-[#4b747d]">
                      {formatReadableDate(evt.event_date)} ·{' '}
                      {formatTimeRange(evt.start_time, evt.end_time)}
                      {evt.location ? ` · ${evt.location}` : ''}
                    </p>
                  </div>

                  <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-[#e0f2f5]">
                    <Badge tone="blue">
                      <Users className="w-3 h-3" aria-hidden="true" />
                      {evt.registration_count} registered
                    </Badge>

                    <div className="flex items-center gap-1.5">
                      <Button
                        size="sm"
                        variant="secondary"
                        onClick={() => {
                          setFilterEventId(evt.id);
                          setPage(1);
                          setActiveTab('registrations');
                        }}
                      >
                        Roster
                      </Button>
                      <Button
                        size="icon"
                        variant="ghost"
                        aria-label={`Edit ${evt.title}`}
                        onClick={() => {
                          setEditingEvent(evt);
                          setEventModalOpen(true);
                        }}
                      >
                        <Edit2 className="w-4 h-4" aria-hidden="true" />
                      </Button>
                      <Button
                        size="icon"
                        variant="ghost"
                        aria-label={evt.is_active ? `Archive ${evt.title}` : `Restore ${evt.title}`}
                        title={evt.is_active ? 'Archive event' : 'Restore event'}
                        onClick={() => setArchivingEvent(evt)}
                        className={
                          evt.is_active
                            ? 'text-[#92400e] hover:bg-[#fef3c7]'
                            : 'text-[#0c6b4e] hover:bg-[#d7f7eb]'
                        }
                      >
                        {evt.is_active ? (
                          <Archive className="w-4 h-4" aria-hidden="true" />
                        ) : (
                          <ArchiveRestore className="w-4 h-4" aria-hidden="true" />
                        )}
                      </Button>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )
        )}

        {/* TAB 4: PAGINATED REGISTRATIONS & FOUR-SCOPE EXPORT */}
        {activeTab === 'registrations' && (
          <div className="space-y-4">
            <RegistrationsTable
              registrations={regResult.items}
              totalCount={regResult.totalCount}
              page={regResult.page}
              pageSize={regResult.pageSize}
              totalPages={regResult.totalPages}
              events={events}
              selectedEventId={filterEventId}
              selectedDate={filterDate}
              selectedCollege={filterCollege}
              selectedAcademicYear={filterAcademicYear}
              searchQuery={filterSearch}
              isLoading={isLoadingRegistrations}
              onChangeEventId={(val) => {
                setFilterEventId(val);
                setPage(1);
              }}
              onChangeDate={(val) => {
                setFilterDate(val);
                setPage(1);
              }}
              onChangeCollege={(val) => {
                setFilterCollege(val);
                setPage(1);
              }}
              onChangeAcademicYear={(val) => {
                setFilterAcademicYear(val);
                setPage(1);
              }}
              onChangeSearch={(val) => {
                setFilterSearch(val);
                setPage(1);
              }}
              onClearFilters={() => {
                setFilterEventId('');
                setFilterDate('');
                setFilterCollege('');
                setFilterAcademicYear('');
                setFilterSearch('');
                setPage(1);
              }}
              onPageChange={setPage}
              onPageSizeChange={(nextSize) => {
                setPageSize(nextSize);
                setPage(1);
              }}
              onViewDetails={setDetailRegistration}
            />

            <ExportPanel
              events={events}
              selectedEventId={filterEventId}
              selectedDate={filterDate}
              selectedCollege={filterCollege}
              selectedAcademicYear={filterAcademicYear}
              searchQuery={filterSearch}
              onExport={handleExport}
            />
          </div>
        )}
      </div>

      <EventFormModal
        isOpen={eventModalOpen}
        editingEvent={editingEvent}
        defaultDate={defaultEventDate}
        onClose={() => {
          setEventModalOpen(false);
          setEditingEvent(null);
          setDefaultEventDate('');
        }}
        onSave={handleSaveEvent}
      />

      <RegistrationDetailModal
        registration={detailRegistration}
        onClose={() => setDetailRegistration(null)}
      />

      <ConfirmDialog
        isOpen={Boolean(archivingEvent)}
        onClose={() => setArchivingEvent(null)}
        onConfirm={() => void handleArchiveConfirm()}
        title={archivingEvent?.is_active ? 'Archive Event' : 'Restore Event'}
        message={
          archivingEvent?.is_active
            ? `Archiving "${archivingEvent?.title}" hides it from the public student calendar while preserving all registration records.`
            : `Restore "${archivingEvent?.title}" so it becomes active on the public student calendar again?`
        }
        confirmLabel={archivingEvent?.is_active ? 'Archive Event' : 'Restore Event'}
        variant={archivingEvent?.is_active ? 'danger' : 'primary'}
        isConfirming={isArchiving}
      />
    </HostLayout>
  );
};
