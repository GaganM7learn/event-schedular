export interface PublicEvent {
  id: string;
  title: string;
  description: string | null;
  event_date: string; // YYYY-MM-DD
  start_time: string | null; // HH:MM or HH:MM:SS
  end_time: string | null;
  location: string | null;
  is_active: boolean;
  registration_count: number;
  created_at: string;
  updated_at: string;
}

export interface HostEvent extends PublicEvent {
  created_by: string | null;
}

export interface EventFormPayload {
  title: string;
  description: string | null;
  event_date: string;
  start_time: string | null;
  end_time: string | null;
  location: string | null;
  is_active: boolean;
}
