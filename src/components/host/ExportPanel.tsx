import React, { useState } from 'react';
import { Calendar, Download, FileSpreadsheet, FileJson, Filter, Layers } from 'lucide-react';
import type { ExportFormat, ExportScope } from '../../services/registrationsService';
import type { HostEvent } from '../../types/event';
import { formatAcademicYearLabel } from '../../utils/formatters';
import { Button } from '../ui/Button';

export interface ExportPanelProps {
  events: HostEvent[];
  selectedEventId: string;
  selectedDate: string;
  selectedCollege: string;
  selectedAcademicYear: number | '';
  searchQuery: string;
  onExport: (scope: ExportScope, format: ExportFormat) => Promise<void>;
}

export const ExportPanel: React.FC<ExportPanelProps> = ({
  events,
  selectedEventId,
  selectedDate,
  selectedCollege,
  selectedAcademicYear,
  searchQuery,
  onExport,
}) => {
  const [activeExportKey, setActiveExportKey] = useState<string | null>(null);

  const runExport = async (scope: ExportScope, format: ExportFormat) => {
    const key = `${scope}:${format}`;
    setActiveExportKey(key);
    try {
      await onExport(scope, format);
    } finally {
      setActiveExportKey(null);
    }
  };

  const selectedEvent = events.find((e) => e.id === selectedEventId);
  const activeFilterSummary = [
    selectedEvent ? `Event: ${selectedEvent.title}` : null,
    selectedDate ? `Date: ${selectedDate}` : null,
    selectedCollege.trim() ? `College: ${selectedCollege.trim()}` : null,
    selectedAcademicYear ? formatAcademicYearLabel(selectedAcademicYear) : null,
    searchQuery.trim() ? `Search: "${searchQuery.trim()}"` : null,
  ].filter(Boolean);

  const isBusy = activeExportKey !== null;

  return (
    <section
      aria-label="Export registrations"
      className="p-4 sm:p-5 rounded-2xl bg-[#f7feff] border border-[#c5e8ee] space-y-4"
    >
      <div className="flex items-center gap-2">
        <Download className="w-4 h-4 text-[#2d82c9]" aria-hidden="true" />
        <div>
          <h2 className="text-sm sm:text-base font-semibold text-[#0f3d46]">
            Export Registrations
          </h2>
          <p className="text-xs text-[#4b747d]">
            Download server-generated Excel (.xlsx) or JSON files directly from Supabase.
          </p>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-3">
        {/* 1. Export Selected Event */}
        <div className="p-3.5 rounded-xl bg-white border border-[#cdeaf0] flex flex-col justify-between gap-3">
          <div>
            <p className="text-xs font-semibold text-[#0f3d46] inline-flex items-center gap-1.5">
              <Layers className="w-3.5 h-3.5 text-[#2d82c9]" aria-hidden="true" />
              Export Selected Event
            </p>
            <p className="mt-1 text-xs text-[#4b747d] truncate">
              {selectedEvent
                ? `${selectedEvent.title} (${selectedEvent.event_date})`
                : 'Select an event in the filter bar above.'}
            </p>
          </div>
          <div className="flex items-center gap-2">
            <Button
              size="sm"
              variant="turquoise"
              disabled={!selectedEventId || isBusy}
              isLoading={activeExportKey === 'event:xlsx'}
              onClick={() => void runExport('event', 'xlsx')}
              className="flex-1"
            >
              <FileSpreadsheet className="w-3.5 h-3.5" aria-hidden="true" />
              Excel
            </Button>
            <Button
              size="sm"
              variant="secondary"
              disabled={!selectedEventId || isBusy}
              isLoading={activeExportKey === 'event:json'}
              onClick={() => void runExport('event', 'json')}
              className="flex-1"
            >
              <FileJson className="w-3.5 h-3.5" aria-hidden="true" />
              JSON
            </Button>
          </div>
        </div>

        {/* 2. Export Selected Date */}
        <div className="p-3.5 rounded-xl bg-white border border-[#cdeaf0] flex flex-col justify-between gap-3">
          <div>
            <p className="text-xs font-semibold text-[#0f3d46] inline-flex items-center gap-1.5">
              <Calendar className="w-3.5 h-3.5 text-[#2d82c9]" aria-hidden="true" />
              Export Selected Date
            </p>
            <p className="mt-1 text-xs text-[#4b747d]">
              {selectedDate
                ? `Selected date: ${selectedDate}`
                : 'Select a date in the filter bar above.'}
            </p>
          </div>
          <div className="flex items-center gap-2">
            <Button
              size="sm"
              variant="turquoise"
              disabled={!selectedDate || isBusy}
              isLoading={activeExportKey === 'date:xlsx'}
              onClick={() => void runExport('date', 'xlsx')}
              className="flex-1"
            >
              <FileSpreadsheet className="w-3.5 h-3.5" aria-hidden="true" />
              Excel
            </Button>
            <Button
              size="sm"
              variant="secondary"
              disabled={!selectedDate || isBusy}
              isLoading={activeExportKey === 'date:json'}
              onClick={() => void runExport('date', 'json')}
              className="flex-1"
            >
              <FileJson className="w-3.5 h-3.5" aria-hidden="true" />
              JSON
            </Button>
          </div>
        </div>

        {/* 3. Export Filtered Results */}
        <div className="p-3.5 rounded-xl bg-white border border-[#cdeaf0] flex flex-col justify-between gap-3">
          <div>
            <p className="text-xs font-semibold text-[#0f3d46] inline-flex items-center gap-1.5">
              <Filter className="w-3.5 h-3.5 text-[#2d82c9]" aria-hidden="true" />
              Export Filtered Results
            </p>
            <p className="mt-1 text-xs text-[#4b747d] line-clamp-2">
              {activeFilterSummary.length > 0
                ? activeFilterSummary.join(' · ')
                : 'All active filters combined (currently unfiltered).'}
            </p>
          </div>
          <div className="flex items-center gap-2">
            <Button
              size="sm"
              variant="turquoise"
              disabled={isBusy}
              isLoading={activeExportKey === 'filtered:xlsx'}
              onClick={() => void runExport('filtered', 'xlsx')}
              className="flex-1"
            >
              <FileSpreadsheet className="w-3.5 h-3.5" aria-hidden="true" />
              Excel
            </Button>
            <Button
              size="sm"
              variant="secondary"
              disabled={isBusy}
              isLoading={activeExportKey === 'filtered:json'}
              onClick={() => void runExport('filtered', 'json')}
              className="flex-1"
            >
              <FileJson className="w-3.5 h-3.5" aria-hidden="true" />
              JSON
            </Button>
          </div>
        </div>

        {/* 4. Export All Registrations */}
        <div className="p-3.5 rounded-xl bg-white border border-[#cdeaf0] flex flex-col justify-between gap-3">
          <div>
            <p className="text-xs font-semibold text-[#0f3d46] inline-flex items-center gap-1.5">
              <Download className="w-3.5 h-3.5 text-[#2d82c9]" aria-hidden="true" />
              Export All Registrations
            </p>
            <p className="mt-1 text-xs text-[#4b747d]">
              Full historical registration dataset across all events and dates.
            </p>
          </div>
          <div className="flex items-center gap-2">
            <Button
              size="sm"
              variant="primary"
              disabled={isBusy}
              isLoading={activeExportKey === 'all:xlsx'}
              onClick={() => void runExport('all', 'xlsx')}
              className="flex-1"
            >
              <FileSpreadsheet className="w-3.5 h-3.5" aria-hidden="true" />
              Excel
            </Button>
            <Button
              size="sm"
              variant="secondary"
              disabled={isBusy}
              isLoading={activeExportKey === 'all:json'}
              onClick={() => void runExport('all', 'json')}
              className="flex-1"
            >
              <FileJson className="w-3.5 h-3.5" aria-hidden="true" />
              JSON
            </Button>
          </div>
        </div>
      </div>
    </section>
  );
};
