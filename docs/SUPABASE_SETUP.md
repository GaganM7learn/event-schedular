# Supabase Database, Schema, Authentication & RLS Guide

## 1. Migration Execution Order

Apply the version-controlled SQL files in [`supabase/migrations/`](../supabase/migrations/) in order via the Supabase SQL Editor or Supabase CLI:

1. `001_initial_schema.sql` — Creates `public.host_profiles`, `public.events`, `public.registrations`, foreign keys, constraints, timestamp triggers, and the registration date-consistency trigger.
2. `002_indexes_and_functions.sql` — Creates calendar/reporting indexes, `is_authorized_host()`, `list_public_events()`, `register_student_for_event()`, and `archive_event()`.
3. `003_rls_and_host_security.sql` — Activates Row Level Security on all tables, configures least-privilege policies, and restricts function execution privileges.
4. `004_phase5_submission_protection.sql` — Adds `idempotency_key` tracking on `registrations`, `public.api_rate_limits` (locked to `service_role`), `check_registration_rate_limit()`, and upgrades `register_student_for_event()` with atomic idempotent replay.
5. `005_phase6_performance_and_pooling.sql` — Enables `pg_trgm` GIN search indexes, composite registration indexes, `list_host_events_with_counts()`, and self-cleaning rate-limit buckets.

---

## 2. Database Relationships & Data Integrity

- **`auth.users(id)` -> `public.host_profiles(id)` (1:1):**
  `host_profiles.id` is the primary key and references `auth.users(id) ON DELETE CASCADE`. Only users present in `host_profiles` with `role = 'host'` are recognized as authorized hosts.
- **`public.host_profiles(id)` -> `public.events(created_by)` (1:N):**
  Tracks which host created an event (`ON DELETE SET NULL`). One date (`event_date`) may hold multiple events.
- **`public.events(id, event_date)` -> `public.registrations(event_id, event_date)` (1:N):**
  A registration belongs to exactly one event (`NOT NULL`). The composite foreign key `(event_id, event_date) REFERENCES public.events(id, event_date) ON UPDATE CASCADE ON DELETE RESTRICT` plus the `trg_registrations_consistency` trigger enforce:
  1. **Date Consistency:** Registration `event_date` is derived automatically from `events.event_date` on insert (`register_student_for_event`) and stays synchronized if a host updates an event's date (`ON UPDATE CASCADE`). Mismatched dates are rejected (`EVENT_DATE_MISMATCH`).
  2. **History Preservation (Soft Archival):** `ON DELETE RESTRICT` prevents deleting events that have registrations. Hosts archive events via `is_active = false`, hiding them from public visitors while keeping all historical registrations intact.

---

## 3. Row Level Security (RLS) Policies

| Table | `anon` (Public Student Portal) | Authenticated Non-Host | Authenticated Authorized Host | `service_role` (Serverless API) |
|---|---|---|---|---|
| `host_profiles` | Denied | Denied | `SELECT` own row only | Full access (provisioning) |
| `events` | `SELECT` where `is_active = true` | `SELECT` where `is_active = true` | `SELECT` all, `INSERT`, `UPDATE` (archive/edit); no `DELETE` | Full access |
| `registrations` | Denied (read & write blocked) | Denied (read & write blocked) | `SELECT` only (read & export) | `INSERT` via `register_student_for_event` |

- Public student registrations always pass through `POST /api/registrations`, which validates payloads with Zod (`studentRegistrationSchema`) and executes `register_student_for_event` using `SUPABASE_SERVICE_ROLE_KEY`.

---

## 4. Environment Variables

### Public Frontend (Vercel + `.env`)
- `VITE_SUPABASE_URL` — Supabase Project URL (`https://<ref>.supabase.co`)
- `VITE_SUPABASE_ANON_KEY` — Supabase Publishable / Anon Key (safe for browser use under RLS)

### Server-Only (`api/` Serverless Functions & `scripts/provision-host.mjs`)
- `SUPABASE_URL` — Supabase Project URL
- `SUPABASE_SERVICE_ROLE_KEY` — Supabase Service Role / Secret Key (**NEVER prefix with `VITE_`**)

---

## 5. Initial Host Account Setup (No Public Sign-Up)

1. In **Supabase Dashboard -> Authentication -> Providers / Sign In**, disable public email sign-ups (**Allow new users to sign up = OFF**).
2. Provision your host account using **either**:
   - **Option A (Dashboard + SQL Editor):**
     1. Go to **Authentication -> Users -> Add User -> Create new user**, enter your host email and strong password, and copy the created user UUID.
     2. Run in SQL Editor:
        ```sql
        INSERT INTO public.host_profiles (id, email, role)
        VALUES ('<auth-user-uuid>', '<host-email>', 'host');
        ```
   - **Option B (Server-side Script):**
     Configure `.env` with `SUPABASE_URL` and `SUPABASE_SERVICE_ROLE_KEY`, then run:
     ```bash
     node scripts/provision-host.mjs
     ```
     You will be prompted interactively for the host email and password.

---

## 6. Verification Queries & Testing

Run [`supabase/verification/verify_access_controls.sql`](../supabase/verification/verify_access_controls.sql) in the Supabase SQL Editor to test:
- RLS activation on all three tables
- Index creation (`events.event_date`, `events.is_active`, `registrations.event_id`, `registrations.event_date`, `registrations.created_at`)
- `SET LOCAL ROLE anon` visibility (active events visible, `host_profiles` and `registrations` blocked)
- `SET LOCAL ROLE authenticated` with a non-host UUID (`is_authorized_host() = false`, `registrations = 0`) vs a provisioned host UUID (`is_authorized_host() = true`, full event + registration visibility)
