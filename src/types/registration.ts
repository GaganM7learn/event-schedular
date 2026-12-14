export interface RegistrationRecord {
  id: string;
  event_id: string;
  event_date: string;
  student_name: string;
  college_name: string;
  academic_year: number;
  member_1: string;
  member_2: string | null;
  member_3: string | null;
  member_4: string | null;
  member_5: string | null;
  created_at: string;
  updated_at: string;
  event?: {
    id: string;
    title: string;
    event_date: string;
    start_time: string | null;
    end_time: string | null;
    location: string | null;
    is_active: boolean;
  };
}

export interface PaginatedRegistrationsResult {
  items: RegistrationRecord[];
  totalCount: number;
  page: number;
  pageSize: number;
  totalPages: number;
}

export interface StudentRegistrationPayload {
  event_id: string;
  expected_event_date?: string;
  student_name: string;
  college_name: string;
  academic_year: number;
  member_1: string;
  member_2?: string | null;
  member_3?: string | null;
  member_4?: string | null;
  member_5?: string | null;
  idempotency_key?: string;
  website?: string;
}

export interface RegistrationConfirmation {
  registration_id: string;
  event_id: string;
  event_title: string;
  event_date: string;
  start_time: string | null;
  location: string | null;
  student_name: string;
  college_name: string;
  academic_year: number;
  member_1: string;
  member_2: string | null;
  member_3: string | null;
  member_4: string | null;
  member_5: string | null;
  created_at: string;
}
