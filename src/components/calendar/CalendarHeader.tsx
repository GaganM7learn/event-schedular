import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { ChevronLeft, ChevronRight, Search, Star, X } from 'lucide-react';
import { MONTH_NAMES } from '../../utils/calendarDate';

export interface CalendarHeaderProps {
  year: number;
  month: number; // 0-indexed
  searchQuery: string;
  onSearchChange: (value: string) => void;
  onPrevMonth: () => void;
  onNextMonth: () => void;
  onSelectMonth: (month: number) => void;
  onSelectYear: (year: number) => void;
  onToday: () => void;
}

export const CalendarHeader: React.FC<CalendarHeaderProps> = ({
  year,
  month,
  searchQuery,
  onSearchChange,
  onPrevMonth,
  onNextMonth,
  onSelectMonth,
  onSelectYear,
  onToday,
}) => {
  const [mobileSearchOpen, setMobileSearchOpen] = useState(false);

  const currentYear = new Date().getFullYear();
  const minYear = Math.min(currentYear - 3, year - 1);
  const maxYear = Math.max(currentYear + 4, year + 1);
  const yearOptions: number[] = [];
  for (let y = minYear; y <= maxYear; y += 1) {
    yearOptions.push(y);
  }

  const showSearchInput = mobileSearchOpen || searchQuery.trim().length > 0;

  return (
    <header className="mb-3 sm:mb-4">
      <div className="flex flex-wrap items-center justify-between gap-2 sm:gap-3">
        {/* Left: Current Month/Year Title & Month/Year Selectors */}
        <div className="flex flex-wrap items-center gap-2 sm:gap-2.5">
          <div className="flex items-center gap-1">
            <button
              type="button"
              onClick={onPrevMonth}
              aria-label="Previous month"
              className="inline-flex items-center justify-center w-8 h-8 sm:w-9 sm:h-9 rounded-full bg-[#f7feff] border border-[#c5e8ee] text-[#0f3d46] hover:bg-[#e5f7fa] transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#13c5c5] cursor-pointer"
            >
              <ChevronLeft className="w-4 h-4" aria-hidden="true" />
            </button>
            <button
              type="button"
              onClick={onNextMonth}
              aria-label="Next month"
              className="inline-flex items-center justify-center w-8 h-8 sm:w-9 sm:h-9 rounded-full bg-[#f7feff] border border-[#c5e8ee] text-[#0f3d46] hover:bg-[#e5f7fa] transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#13c5c5] cursor-pointer"
            >
              <ChevronRight className="w-4 h-4" aria-hidden="true" />
            </button>
          </div>

          <h1 className="text-lg sm:text-2xl font-bold tracking-tight text-[#0f3d46] mr-1">
            {MONTH_NAMES[month]} {year}
          </h1>

          <div className="flex items-center gap-1.5">
            <label htmlFor="calendar-month-select" className="sr-only">
              Select month
            </label>
            <select
              id="calendar-month-select"
              value={month}
              onChange={(e) => onSelectMonth(Number(e.target.value))}
              aria-label="Select month"
              className="h-8 sm:h-9 px-2.5 rounded-xl bg-[#f7feff] border border-[#c5e8ee] text-xs sm:text-sm font-medium text-[#0f3d46] hover:bg-[#eefafd] focus:outline-none focus:ring-2 focus:ring-[#13c5c5] cursor-pointer"
            >
              {MONTH_NAMES.map((name, index) => (
                <option key={name} value={index}>
                  {name}
                </option>
              ))}
            </select>

            <label htmlFor="calendar-year-select" className="sr-only">
              Select year
            </label>
            <select
              id="calendar-year-select"
              value={year}
              onChange={(e) => onSelectYear(Number(e.target.value))}
              aria-label="Select year"
              className="h-8 sm:h-9 px-2.5 rounded-xl bg-[#f7feff] border border-[#c5e8ee] text-xs sm:text-sm font-medium text-[#0f3d46] hover:bg-[#eefafd] focus:outline-none focus:ring-2 focus:ring-[#13c5c5] cursor-pointer"
            >
              {yearOptions.map((y) => (
                <option key={y} value={y}>
                  {y}
                </option>
              ))}
            </select>
          </div>
        </div>

        {/* Right: Today shortcut, Search control, and discreet Star entry */}
        <div className="flex items-center gap-1.5 sm:gap-2 ml-auto">
          <button
            type="button"
            onClick={onToday}
            className="h-8 sm:h-9 px-3 rounded-xl bg-[#f7feff] border border-[#c5e8ee] text-xs sm:text-sm font-semibold text-[#0f3d46] hover:bg-[#e5f7fa] transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#13c5c5] cursor-pointer"
          >
            Today
          </button>

          {/* Desktop inline search */}
          <div className="hidden md:flex items-center relative">
            <Search
              className="w-4 h-4 text-[#4b747d] absolute left-3 pointer-events-none"
              aria-hidden="true"
            />
            <input
              type="search"
              value={searchQuery}
              onChange={(e) => onSearchChange(e.target.value)}
              placeholder="Search events..."
              aria-label="Search events"
              className="h-9 w-48 lg:w-56 pl-9 pr-8 rounded-xl bg-[#f7feff] border border-[#c5e8ee] text-sm text-[#0f3d46] placeholder:text-[#6f97a0] focus:outline-none focus:ring-2 focus:ring-[#13c5c5]"
            />
            {searchQuery && (
              <button
                type="button"
                onClick={() => onSearchChange('')}
                aria-label="Clear search"
                className="absolute right-2 p-0.5 rounded-full text-[#4b747d] hover:text-[#0f3d46] cursor-pointer"
              >
                <X className="w-3.5 h-3.5" aria-hidden="true" />
              </button>
            )}
          </div>

          {/* Mobile/tablet search icon toggle */}
          <button
            type="button"
            onClick={() => setMobileSearchOpen((prev) => !prev)}
            aria-label={showSearchInput ? 'Hide event search' : 'Search events'}
            aria-expanded={showSearchInput}
            className={`md:hidden inline-flex items-center justify-center w-8 h-8 rounded-full border transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#13c5c5] cursor-pointer ${
              showSearchInput
                ? 'bg-[#2d82c9] border-[#2d82c9] text-white'
                : 'bg-[#f7feff] border-[#c5e8ee] text-[#0f3d46] hover:bg-[#e5f7fa]'
            }`}
          >
            <Search className="w-4 h-4" aria-hidden="true" />
          </button>

          {/* Discreet keyboard-accessible host login shortcut */}
          <Link
            to="/host/login"
            aria-label="Host portal login"
            title="Host portal"
            className="inline-flex items-center justify-center w-8 h-8 rounded-full text-[#7ea7b0] hover:text-[#0f3d46] hover:bg-[#cceef3]/70 transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#13c5c5]"
          >
            <Star className="w-3.5 h-3.5" aria-hidden="true" />
          </Link>
        </div>
      </div>

      {/* Expandable mobile/tablet search bar */}
      {showSearchInput && (
        <div className="mt-2.5 md:hidden relative">
          <Search
            className="w-4 h-4 text-[#4b747d] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
            aria-hidden="true"
          />
          <input
            type="search"
            value={searchQuery}
            onChange={(e) => onSearchChange(e.target.value)}
            placeholder="Search events by title, room, or category..."
            aria-label="Search events"
            className="w-full h-9 pl-9 pr-9 rounded-xl bg-[#f7feff] border border-[#c5e8ee] text-sm text-[#0f3d46] placeholder:text-[#6f97a0] focus:outline-none focus:ring-2 focus:ring-[#13c5c5]"
          />
          {searchQuery && (
            <button
              type="button"
              onClick={() => onSearchChange('')}
              aria-label="Clear search"
              className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 rounded-full text-[#4b747d] hover:text-[#0f3d46] cursor-pointer"
            >
              <X className="w-3.5 h-3.5" aria-hidden="true" />
            </button>
          )}
        </div>
      )}
    </header>
  );
};
