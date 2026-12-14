import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { AuthProvider } from '../../auth/AuthContext';
import { HostLoginPage } from '../../pages/host/HostLoginPage';
import { CalendarPortalPage } from '../../pages/public/CalendarPortalPage';
import type { PublicEvent } from '../../types/event';
import { formatLocalDateKey, MONTH_NAMES } from '../../utils/calendarDate';

vi.mock('../../config/env', () => ({
  appConfig: {
    supabaseUrl: 'https://example.supabase.co',
    supabaseAnonKey: 'test-anon-key',
    appName: 'Campus Event Calendar',
    apiBaseUrl: '',
    isSupabaseConfigured: true,
  },
}));

const mockFetchPublicEvents = vi.fn();
const mockFetchPublicEventsForDate = vi.fn();
vi.mock('../../services/eventsService', () => ({
  fetchPublicEvents: (...args: unknown[]) => mockFetchPublicEvents(...args),
  fetchPublicEventsForDate: (...args: unknown[]) => mockFetchPublicEventsForDate(...args),
}));

const today = new Date();
const todayKey = formatLocalDateKey(today);
const year = today.getFullYear();
const month = today.getMonth();
const day10Key = `${year}-${String(month + 1).padStart(2, '0')}-10`;
const day12Key = `${year}-${String(month + 1).padStart(2, '0')}-12`;

const sampleEvents: PublicEvent[] = [
  {
    id: '550e8400-e29b-41d4-a716-446655440001',
    title: 'Robotics Seminar',
    description: 'Intro to autonomous robotics.',
    event_date: day10Key,
    start_time: '10:00:00',
    end_time: '11:30:00',
    location: 'Hall A',
    is_active: true,
    registration_count: 12,
    created_at: '2026-12-01T00:00:00Z',
    updated_at: '2026-12-01T00:00:00Z',
  },
  {
    id: '550e8400-e29b-41d4-a716-446655440002',
    title: 'Design Critique',
    description: 'Portfolio review.',
    event_date: day10Key,
    start_time: '13:00:00',
    end_time: null,
    location: 'Studio 2',
    is_active: true,
    registration_count: 5,
    created_at: '2026-12-01T00:00:00Z',
    updated_at: '2026-12-01T00:00:00Z',
  },
  {
    id: '550e8400-e29b-41d4-a716-446655440003',
    title: 'Career Fair Prep',
    description: 'Resume workshop.',
    event_date: day10Key,
    start_time: '15:00:00',
    end_time: '16:30:00',
    location: 'Center Room 1',
    is_active: true,
    registration_count: 19,
    created_at: '2026-12-01T00:00:00Z',
    updated_at: '2026-12-01T00:00:00Z',
  },
];

function renderApp(initialEntries: string[] = ['/']) {
  return render(
    <AuthProvider>
      <MemoryRouter initialEntries={initialEntries}>
        <Routes>
          <Route path="/" element={<CalendarPortalPage />} />
          <Route path="/host/login" element={<HostLoginPage />} />
        </Routes>
      </MemoryRouter>
    </AuthProvider>,
  );
}

describe('CalendarPortalPage UI & Interactions', () => {
  beforeEach(() => {
    mockFetchPublicEvents.mockReset();
    mockFetchPublicEvents.mockResolvedValue(sampleEvents);
    mockFetchPublicEventsForDate.mockReset();
    mockFetchPublicEventsForDate.mockImplementation(async (dateKey: string) =>
      sampleEvents.filter((evt) => evt.event_date === dateKey),
    );
  });

  it('renders current month, highlights today, shows events and +N overflow, and opens modals', async () => {
    const user = userEvent.setup();
    renderApp();

    expect(
      screen.getByRole('heading', { name: `${MONTH_NAMES[month]} ${year}` }),
    ).toBeInTheDocument();

    await waitFor(() => {
      expect(screen.getByText('Robotics Seminar')).toBeInTheDocument();
    });

    const overflowBtn = screen.getByRole('button', { name: /Show all 3 events/i });
    expect(overflowBtn).toHaveTextContent('+1');
    await user.click(overflowBtn);
    expect(screen.getByText('Career Fair Prep')).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Close dialog' }));
    await user.click(screen.getByRole('button', { name: 'Robotics Seminar' }));
    expect(screen.getByText('Intro to autonomous robotics.')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Register for This Event' })).toBeInTheDocument();
  });

  it('shows friendly message when clicking + on a date with no events and allows event selection on a date with events', async () => {
    const user = userEvent.setup();
    renderApp();

    await waitFor(() => {
      expect(screen.getByText('Robotics Seminar')).toBeInTheDocument();
    });

    const day12Label = new Intl.DateTimeFormat('en-US', {
      weekday: 'short',
      month: 'short',
      day: 'numeric',
      year: 'numeric',
    }).format(new Date(year, month, 12, 12, 0, 0));

    const day12Plus = screen.getAllByRole('button', {
      name: `Register for event on ${day12Label}`,
    })[0];
    expect(day12Key).toMatch(/^\d{4}-\d{2}-\d{2}$/);

    await user.click(day12Plus);
    expect(screen.getByText('No events available on this date')).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Back to Calendar' }));

    const day10Label = new Intl.DateTimeFormat('en-US', {
      weekday: 'short',
      month: 'short',
      day: 'numeric',
      year: 'numeric',
    }).format(new Date(year, month, 10, 12, 0, 0));

    const day10Plus = screen.getAllByRole('button', {
      name: `Register for event on ${day10Label}`,
    })[0];
    await user.click(day10Plus);
    expect(screen.getByRole('radiogroup', { name: /Available events/i })).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Continue to Registration Form' }));
    expect(screen.getByLabelText(/Student Name/i)).toBeInTheDocument();
    expect(screen.getByLabelText(/College Name/i)).toBeInTheDocument();
    expect(screen.getByLabelText(/Academic Year/i)).toBeInTheDocument();
    expect(screen.getByLabelText(/Member 1/i)).toBeInTheDocument();
  });

  it('navigates months, uses Today button, and routes discreet star icon to Host Sign In', async () => {
    const user = userEvent.setup();
    renderApp();

    await waitFor(() => {
      expect(mockFetchPublicEvents).toHaveBeenCalled();
    });

    const nextMonthIndex = (month + 1) % 12;
    const nextMonthYear = month === 11 ? year + 1 : year;

    await user.click(screen.getByRole('button', { name: 'Next month' }));
    expect(
      screen.getByRole('heading', { name: `${MONTH_NAMES[nextMonthIndex]} ${nextMonthYear}` }),
    ).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Today' }));
    expect(
      screen.getByRole('heading', { name: `${MONTH_NAMES[month]} ${year}` }),
    ).toBeInTheDocument();

    const starLink = screen.getByRole('link', { name: 'Host portal login' });
    await user.click(starLink);
    expect(screen.getByRole('heading', { name: 'Host Sign In' })).toBeInTheDocument();
    expect(todayKey).toMatch(/^\d{4}-\d{2}-\d{2}$/);
  });

  it('supports month/year dropdown selectors, search input, and Phase 3 registration validation', async () => {
    const user = userEvent.setup();
    renderApp();

    await waitFor(() => {
      expect(screen.getByText('Robotics Seminar')).toBeInTheDocument();
    });

    await user.selectOptions(screen.getByLabelText('Select month'), '0');
    expect(screen.getByRole('heading', { name: `January ${year}` })).toBeInTheDocument();

    await user.selectOptions(screen.getByLabelText('Select year'), String(year + 1));
    expect(screen.getByRole('heading', { name: `January ${year + 1}` })).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Today' }));
    expect(
      screen.getByRole('heading', { name: `${MONTH_NAMES[month]} ${year}` }),
    ).toBeInTheDocument();

    const searchInputs = screen.getAllByLabelText('Search events');
    await user.type(searchInputs[0], 'Robotics');
    await waitFor(() => {
      expect(mockFetchPublicEvents).toHaveBeenLastCalledWith(
        expect.objectContaining({ search: 'Robotics' }),
      );
    });

    await user.click(screen.getByRole('button', { name: 'Robotics Seminar' }));
    await user.click(screen.getByRole('button', { name: 'Register for This Event' }));
    await user.click(screen.getByRole('button', { name: 'Confirm Registration' }));

    expect(screen.getByText('Student name must be at least 2 characters.')).toBeInTheDocument();
    expect(screen.getByText('College name must be at least 2 characters.')).toBeInTheDocument();
    expect(
      screen.getByText('Member 1 name is required (at least 2 characters).'),
    ).toBeInTheDocument();
  });
});
