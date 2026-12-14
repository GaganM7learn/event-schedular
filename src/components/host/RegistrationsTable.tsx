import React from 'react';
import { ChevronLeft, ChevronRight, Eye, Search, Users } from 'lucide-react';
import type { HostEvent } from '../../types/event';
import type { RegistrationRecord } from '../../types/registration';
import {
  formatAcademicYearLabel,
  formatDateTimeDisplay,
  formatReadableDate,
} from '../../utils/formatters';
import { Badge } from '../ui/Badge';
import { Button } from '../ui/Button';
import { EmptyState } from '../ui/EmptyState';

export interface RegistrationsTableProps {
  registrations: RegistrationRecord[];
  totalCount: number;
  page: number;
  pageSize: number;
  totalPages: number;
  events: HostEvent[];
  selectedEventId: string;
  selectedDate: string;
  selectedCollege: string;
  selectedAcademicYear: number | '';
  searchQuery: string;
  isLoading: boolean;
  onChangeEventId: (eventId: string) => void;
  onChangeDate: (date: string) => void;
  onChangeCollege: (college: string) => void;
  onChangeAcademicYear: (year: number | '') => void;
  onChangeSearch: (search: string) => void;
  onClearFilters: () => void;
  onPageChange: (nextPage: number) => void;
  onPageSizeChange: (nextSize: number) => void;
  onViewDetails: (record: RegistrationRecord) => void;
}

export const RegistrationsTable: React.FC<RegistrationsTableProps> = ({
  registrations,
  totalCount,
  page,
  pageSize,
  totalPages,
  events,
  selectedEventId,
  selectedDate,
  selectedCollege,
  selectedAcademicYear,
  searchQuery,
  isLoading,
  onChangeEventId,
  onChangeDate,
  onChangeCollege,
  onChangeAcademicYear,
  onChangeSearch,
  onClearFilters,
  onPageChange,
  onPageSizeChange,
  onViewDetails,
}) => {
  const hasFilters = Boolean(
    selectedEventId ||
      selectedDate ||
      selectedCollege.trim() ||
      selectedAcademicYear ||
      searchQuery.trim(),
  );

  return (
    <div className="space-y-4">
      {/* Multi-Criteria Filter Bar */}
      <div className="p-4 rounded-2xl bg-[#f7feff] border border-[#c5e8ee] space-y-3">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
          <div>
            <label htmlFor="filter-event" className="block text-xs font-medium text-[#4b747d] mb-1">
              Event
            </label>
            <select
              id="filter-event"
              value={selectedEventId}
              onChange={(e) => onChangeEventId(e.target.value)}
              className="w-full h-10 px-3 rounded-xl bg-white border border-[#bfe3ea] text-sm text-[#0f3d46]"
            >
              <option value="">All events</option>
              {events.map((evt) => (
                <option key={evt.id} value={evt.id}>
                  {evt.title} ({evt.event_date}){evt.is_active ? '' : ' [Archived]'}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label htmlFor="filter-date" className="block text-xs font-medium text-[#4b747d] mb-1">
              Date
            </label>
            <input
              id="filter-date"
              type="date"
              value={selectedDate}
              onChange={(e) => onChangeDate(e.target.value)}
              className="w-full h-10 px-3 rounded-xl bg-white border border-[#bfe3ea] text-sm text-[#0f3d46]"
            />
          </div>

          <div>
            <label htmlFor="filter-college" className="block text-xs font-medium text-[#4b747d] mb-1">
              College
            </label>
            <input
              id="filter-college"
              type="text"
              value={selectedCollege}
              onChange={(e) => onChangeCollege(e.target.value)}
              placeholder="Filter by college"
              className="w-full h-10 px-3 rounded-xl bg-white border border-[#bfe3ea] text-sm text-[#0f3d46]"
            />
          </div>

          <div>
            <label htmlFor="filter-year" className="block text-xs font-medium text-[#4b747d] mb-1">
              Academic Year
            </label>
            <select
              id="filter-year"
              value={selectedAcademicYear}
              onChange={(e) =>
                onChangeAcademicYear(e.target.value ? Number(e.target.value) : '')
              }
              className="w-full h-10 px-3 rounded-xl bg-white border border-[#bfe3ea] text-sm text-[#0f3d46]"
            >
              <option value="">All years (1–4)</option>
              <option value="1">1st Year</option>
              <option value="2">2nd Year</option>
              <option value="3">3rd Year</option>
              <option value="4">4th Year</option>
            </select>
          </div>

          <div>
            <label htmlFor="filter-search" className="block text-xs font-medium text-[#4b747d] mb-1">
              Search
            </label>
            <div className="relative">
              <Search
                className="w-4 h-4 text-[#4b747d] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
                aria-hidden="true"
              />
              <input
                id="filter-search"
                type="search"
                value={searchQuery}
                onChange={(e) => onChangeSearch(e.target.value)}
                placeholder="Student or member name"
                className="w-full h-10 pl-9 pr-3 rounded-xl bg-white border border-[#bfe3ea] text-sm text-[#0f3d46]"
              />
            </div>
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-[#4b747d]">
          <span>
            Showing <strong className="text-[#0f3d46]">{registrations.length}</strong> of{' '}
            <strong className="text-[#0f3d46]">{totalCount}</strong> matching registration
            {totalCount === 1 ? '' : 's'}
          </span>
          {hasFilters && (
            <button
              type="button"
              onClick={onClearFilters}
              className="font-semibold text-[#2d82c9] hover:underline cursor-pointer"
            >
              Clear all filters
            </button>
          )}
        </div>
      </div>

      {/* Results Table */}
      {isLoading ? (
        <div className="p-8 rounded-2xl bg-[#f7feff] border border-[#c5e8ee] text-center text-sm text-[#4b747d]">
          Loading paginated registrations...
        </div>
      ) : registrations.length === 0 ? (
        <EmptyState
          icon={<Users className="w-5 h-5" aria-hidden="true" />}
          title="No matching student registrations"
          description="Try clearing your event, date, college, academic year, or search filters."
        />
      ) : (
        <div className="rounded-2xl bg-[#f7feff] border border-[#c5e8ee] overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-sm">
              <thead>
                <tr className="bg-[#eefafd] border-b border-[#cdeaf0] text-xs font-semibold uppercase tracking-wide text-[#4b747d]">
                  <th className="py-3 px-4">Student Name</th>
                  <th className="py-3 px-4">College</th>
                  <th className="py-3 px-4">Academic Year</th>
                  <th className="py-3 px-4">Event</th>
                  <th className="py-3 px-4">Team Members</th>
                  <th className="py-3 px-4">Submitted</th>
                  <th className="py-3 px-4 text-right">Details</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#dff1f5]">
                {registrations.map((rec) => {
                  const members = [
                    rec.member_1,
                    rec.member_2,
                    rec.member_3,
                    rec.member_4,
                    rec.member_5,
                  ].filter((m): m is string => Boolean(m && m.trim().length > 0));

                  return (
                    <tr
                      key={rec.id}
                      onClick={() => onViewDetails(rec)}
                      className="hover:bg-[#f0fafd] transition-colors cursor-pointer align-top"
                    >
                      <td className="py-3 px-4 font-semibold text-[#0f3d46]">
                        {rec.student_name}
                      </td>
                      <td className="py-3 px-4 text-xs sm:text-sm text-[#355e67]">
                        {rec.college_name}
                      </td>
                      <td className="py-3 px-4">
                        <Badge tone="teal">{formatAcademicYearLabel(rec.academic_year)}</Badge>
                      </td>
                      <td className="py-3 px-4">
                        <p className="font-medium text-[#0f3d46]">
                          {rec.event?.title || 'Event'}
                        </p>
                        <p className="text-xs text-[#4b747d]">
                          {formatReadableDate(rec.event_date)}
                        </p>
                      </td>
                      <td className="py-3 px-4 text-xs text-[#355e67] max-w-xs">
                        <p className="font-medium text-[#0f3d46]">{members.length} member(s)</p>
                        <p className="mt-0.5 text-[#4b747d] truncate">{members.join(', ')}</p>
                      </td>
                      <td className="py-3 px-4 text-xs text-[#4b747d] whitespace-nowrap">
                        {formatDateTimeDisplay(rec.created_at)}
                      </td>
                      <td className="py-3 px-4 text-right">
                        <Button
                          size="sm"
                          variant="secondary"
                          onClick={(e) => {
                            e.stopPropagation();
                            onViewDetails(rec);
                          }}
                        >
                          <Eye className="w-3.5 h-3.5" aria-hidden="true" />
                          View
                        </Button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>

          {/* Server-Side Pagination Controls */}
          <div className="px-4 py-3 border-t border-[#d5eef3] bg-[#eefafd] flex flex-wrap items-center justify-between gap-3 text-xs sm:text-sm">
            <div className="flex items-center gap-2 text-[#4b747d]">
              <label htmlFor="page-size-select">Rows per page:</label>
              <select
                id="page-size-select"
                value={pageSize}
                onChange={(e) => onPageSizeChange(Number(e.target.value))}
                className="h-8 px-2 rounded-lg bg-white border border-[#bfe3ea] text-[#0f3d46]"
              >
                <option value={10}>10</option>
                <option value={20}>20</option>
                <option value={50}>50</option>
              </select>
            </div>

            <div className="flex items-center gap-2">
              <span className="text-[#4b747d]">
                Page <strong className="text-[#0f3d46]">{page}</strong> of{' '}
                <strong className="text-[#0f3d46]">{totalPages}</strong>
              </span>
              <Button
                size="sm"
                variant="secondary"
                disabled={page <= 1}
                onClick={() => onPageChange(page - 1)}
              >
                <ChevronLeft className="w-3.5 h-3.5" aria-hidden="true" />
                Prev
              </Button>
              <Button
                size="sm"
                variant="secondary"
                disabled={page >= totalPages}
                onClick={() => onPageChange(page + 1)}
              >
                Next
                <ChevronRight className="w-3.5 h-3.5" aria-hidden="true" />
              </Button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
