import type { HostEvent } from './event';
import type { RegistrationRecord } from './registration';

export interface ApiErrorBody {
  error: {
    code: string;
    message: string;
    details?: Record<string, string[]>;
  };
}

export interface ApiSuccessBody<T> {
  data: T;
}

export interface HostProfile {
  id: string;
  email: string;
  role: 'host';
  created_at: string;
}

export interface HostDashboardSummary {
  totalEvents: number;
  activeEvents: number;
  archivedEvents: number;
  upcomingEventsCount: number;
  todayEventsCount: number;
  totalRegistrations: number;
  todayEvents: HostEvent[];
  upcomingEvents: HostEvent[];
  recentRegistrations: RegistrationRecord[];
}
