import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { HostDashboardPage } from './HostDashboardPage';
import { HostLoginPage } from './HostLoginPage';

const mockLogin = vi.fn();
const mockLogout = vi.fn();
const mockHandleSessionExpired = vi.fn();
const mockClearSessionNotice = vi.fn();

const mockAuthState = {
  session: { access_token: 'mock-host-jwt' },
  profile: {
    id: 'host-1',
    email: 'host@university.edu',
    role: 'host' as const,
    created_at: '2026-12-01T00:00:00Z',
  },
  isLoading: false,
  isAuthenticatedHost: true,
  sessionNotice: null as string | null,
  clearSessionNotice: mockClearSessionNotice,
  handleSessionExpired: mockHandleSessionExpired,
  login: mockLogin,
  logout: mockLogout,
};

vi.mock('../../auth/AuthContext', () => ({
  useHostAuth: () => mockAuthState,
}));

vi.mock('../../config/env', () => ({
  appConfig: {
    supabaseUrl: 'https://example.supabase.co',
    supabaseAnonKey: 'test-anon-key',
    appName: 'Campus Event Calendar',
    apiBaseUrl: '',
    isSupabaseConfigured: true,
  },
}));

const mockFetchHostDashboard = vi.fn();
const mockFetchHostEvents = vi.fn();
const mockCreateHostEvent = vi.fn();
const mockArchiveHostEvent = vi.fn();
const mockUpdateHostEvent = vi.fn();

vi.mock('../../services/eventsService', () => ({
  fetchHostDashboard: (...args: unknown[]) => mockFetchHostDashboard(...args),
  fetchHostEvents: (...args: unknown[]) => mockFetchHostEvents(...args),
  createHostEvent: (...args: unknown[]) => mockCreateHostEvent(...args),
  updateHostEvent: (...args: unknown[]) => mockUpdateHostEvent(...args),
  archiveHostEvent: (...args: unknown[]) => mockArchiveHostEvent(...args),
}));

const mockFetchHostRegistrations = vi.fn();
const mockDownloadRegistrationsExport = vi.fn();

vi.mock('../../services/registrationsService', () => ({
  fetchHostRegistrations: (...args: unknown[]) => mockFetchHostRegistrations(...args),
  downloadRegistrationsExport: (...args: unknown[]) => mockDownloadRegistrationsExport(...args),
}));

const sampleEvents = [
  {
    id: '550e8400-e29b-41d4-a716-446655440001',
    title: 'Robotics Seminar',
    description: 'Autonomous systems workshop',
    event_date: '2026-12-14',
    start_time: '10:00:00',
    end_time: '12:00:00',
    location: 'Hall A',
    is_active: true,
    registration_count: 2,
    created_by: 'host-1',
    created_at: '2026-12-01T00:00:00Z',
    updated_at: '2026-12-01T00:00:00Z',
  },
];

const sampleRegistration = {
  id: 'reg-1001',
  event_id: sampleEvents[0].id,
  event_date: '2026-12-14',
  student_name: 'Maya Lin',
  college_name: 'National Engineering College',
  academic_year: 3,
  member_1: 'Maya Lin',
  member_2: 'Arjun Rao',
  member_3: 'Elena Brooks',
  member_4: null,
  member_5: null,
  created_at: '2026-12-14T09:15:00Z',
  updated_at: '2026-12-14T09:15:00Z',
  event: {
    id: sampleEvents[0].id,
    title: 'Robotics Seminar',
    event_date: '2026-12-14',
    start_time: '10:00:00',
    end_time: '12:00:00',
    location: 'Hall A',
    is_active: true,
  },
};

describe('Host Portal (Login, Dashboard, Calendar, Registrations & Export)', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockAuthState.isAuthenticatedHost = true;
    mockFetchHostDashboard.mockResolvedValue({
      totalEvents: 1,
      activeEvents: 1,
      archivedEvents: 0,
      upcomingEventsCount: 1,
      todayEventsCount: 1,
      totalRegistrations: 2,
      todayEvents: sampleEvents,
      upcomingEvents: sampleEvents,
      recentRegistrations: [sampleRegistration],
    });
    mockFetchHostEvents.mockResolvedValue(sampleEvents);
    mockFetchHostRegistrations.mockResolvedValue({
      items: [sampleRegistration],
      totalCount: 15,
      page: 1,
      pageSize: 10,
      totalPages: 2,
    });
    mockDownloadRegistrationsExport.mockResolvedValue({
      blob: new Blob(['{}'], { type: 'application/json' }),
      filename: 'registrations-all.json',
    });

    if (!URL.createObjectURL) {
      Object.defineProperty(URL, 'createObjectURL', {
        value: vi.fn(() => 'blob:mock'),
        writable: true,
      });
    }
    if (!URL.revokeObjectURL) {
      Object.defineProperty(URL, 'revokeObjectURL', {
        value: vi.fn(),
        writable: true,
      });
    }
  });

  it('toggles password visibility and validates credentials on HostLoginPage', async () => {
    mockAuthState.isAuthenticatedHost = false;
    const user = userEvent.setup();

    render(
      <MemoryRouter>
        <HostLoginPage />
      </MemoryRouter>,
    );

    const passwordInput = screen.getByLabelText(/Password/i, { selector: 'input' });
    expect(passwordInput).toHaveAttribute('type', 'password');

    await user.click(screen.getByRole('button', { name: 'Show password' }));
    expect(passwordInput).toHaveAttribute('type', 'text');

    await user.click(screen.getByRole('button', { name: 'Hide password' }));
    expect(passwordInput).toHaveAttribute('type', 'password');

    await user.click(screen.getByRole('button', { name: 'Sign In to Host Portal' }));
    expect(screen.getByText('Email address is required.')).toBeInTheDocument();
  });

  it('renders real dashboard metrics, opens registration team details, and supports calendar + archive + export flows', async () => {
    const user = userEvent.setup();

    render(
      <MemoryRouter>
        <HostDashboardPage />
      </MemoryRouter>,
    );

    // Dashboard metrics and recent registrations load
    await waitFor(() => {
      expect(screen.getByText('Maya Lin')).toBeInTheDocument();
    });
    expect(screen.getByText('Total Events')).toBeInTheDocument();
    expect(screen.getByText('Total Registrations')).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: 'Upcoming Events' })).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: "Today's Events" })).toBeInTheDocument();

    // Open individual registration detail modal
    await user.click(screen.getByRole('button', { name: /Maya Lin/i }));
    expect(screen.getByText('Complete Team Roster')).toBeInTheDocument();
    expect(screen.getByText('Arjun Rao')).toBeInTheDocument();
    expect(screen.getByText('Elena Brooks')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Close dialog' }));

    // Switch to Manage Events & trigger Archive confirmation
    await user.click(screen.getByRole('button', { name: /Manage Events/i }));
    await user.click(screen.getByRole('button', { name: 'Archive Robotics Seminar' }));
    expect(screen.getByText(/hides it from the public student calendar/i)).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Archive Event' }));
    expect(mockArchiveHostEvent).toHaveBeenCalledWith(sampleEvents[0].id, 'mock-host-jwt');

    // Switch to Event Calendar tab
    await user.click(screen.getByRole('button', { name: 'Event Calendar' }));
    await waitFor(() => {
      expect(screen.getByText('Selected Date')).toBeInTheDocument();
    });

    // Switch to Registrations & Export tab -> verify pagination & JSON/Excel export options
    await user.click(screen.getByRole('button', { name: 'Registrations & Export' }));
    await waitFor(() => {
      expect(screen.getByText('Export Registrations')).toBeInTheDocument();
    });

    await user.click(screen.getByRole('button', { name: 'Next' }));
    await waitFor(() => {
      expect(mockFetchHostRegistrations).toHaveBeenLastCalledWith(
        'mock-host-jwt',
        expect.objectContaining({ page: 2, pageSize: 10 }),
      );
    });

    // Trigger Export All Registrations -> JSON
    const jsonButtons = screen.getAllByRole('button', { name: 'JSON' });
    await user.click(jsonButtons[jsonButtons.length - 1]);
    await waitFor(() => {
      expect(mockDownloadRegistrationsExport).toHaveBeenCalledWith(
        'mock-host-jwt',
        expect.objectContaining({ scope: 'all', format: 'json' }),
      );
    });
  });
});
