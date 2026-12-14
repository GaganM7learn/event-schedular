# Campus Event Calendar & Student Registration Management System

## 1. Project Overview
A full-stack, calendar-based event scheduling and student team registration system consisting of two synchronized portals connected to one Supabase PostgreSQL database:
- **Public Student Portal (`/`):** Opens directly on a responsive 7-column monthly calendar (`Sun`–`Sat`). Students browse active events, search by keyword, inspect event details, and submit team/individual registrations (`Student Name`, `Event`, `College`, `Academic Year 1–4`, `Member 1` required + `Members 2–5` optional with an explicit `None` option) without needing an account or login.
- **Private Host Administration Portal (`/host/login`, `/host`):** Accessed via the discreet star link in the calendar header. Authorized hosts manage events (create, edit, archive/restore), inspect dashboard totals, filter and paginate student registrations, inspect full team details, and download Excel (`.xlsx`) or structured JSON exports.

---

## 2. Technology Stack
- **Frontend:** React 19, TypeScript 7, Vite 8, Tailwind CSS v4, React Router v7, Lucide React
- **Backend:** Vercel Serverless Functions (`api/**/*.ts`, Node.js `24.x`)
- **Database & Auth:** Supabase PostgreSQL (Row Level Security, composite foreign-key constraints, triggers, RPCs) + Supabase Auth (email/password)
- **Validation & Export:** Zod v4 (`shared/validation/`), ExcelJS (`api/_lib/excelExport.ts`)
- **Rate Limiting:** PostgreSQL `check_registration_rate_limit` + optional Upstash Redis REST (`UPSTASH_REDIS_REST_URL`, `UPSTASH_REDIS_REST_TOKEN`)
- **Quality & Testing:** Vitest, Testing Library, Oxlint, k6 (`load-tests/k6/`)

---

## 3. Local Installation

```bash
git clone <your-github-repo-url>
cd eventschedular
npm install
```

Requires **Node.js 24.x** (or compatible LTS) and npm.

---

## 4. Environment-Variable Setup

Copy `.env.example` to `.env`:

```bash
cp .env.example .env
```

| Variable | Visibility | Description |
|---|---|---|
| `VITE_SUPABASE_URL` | Public (Browser) | Your Supabase Project URL (`https://<project-ref>.supabase.co`) |
| `VITE_SUPABASE_PUBLISHABLE_KEY` | Public (Browser) | Supabase Publishable (or legacy Anon) Key |
| `VITE_APP_NAME` | Public (Browser) | Optional display name (`Campus Event Calendar`) |
| `VITE_API_BASE_URL` | Public (Browser) | Leave empty on Vercel / same-origin deployments |
| `SUPABASE_URL` | Server-only | Your Supabase Project URL |
| `SUPABASE_SECRET_KEY` | Server-only | Supabase Secret (or legacy `SUPABASE_SERVICE_ROLE_KEY`) — **never prefix with `VITE_`** |
| `UPSTASH_REDIS_REST_URL` | Server-only (Optional) | Optional Upstash Redis REST endpoint for edge-distributed rate limits |
| `UPSTASH_REDIS_REST_TOKEN` | Server-only (Optional) | Optional Upstash Redis REST bearer token |

*(Legacy variable names `VITE_SUPABASE_ANON_KEY` and `SUPABASE_SERVICE_ROLE_KEY` are also supported as fallbacks.)*

---

## 5. Supabase Project Configuration

1. Create a new project in [Supabase Dashboard](https://supabase.com/dashboard).
2. In **Authentication → Sign In / Providers → Email**:
   - Ensure Email provider is enabled.
   - **Disable public sign-ups** (turn off *Allow new users to sign up*) so anonymous visitors cannot self-register host accounts.
3. In **Authentication → Rate Limits**:
   - Keep strict brute-force rate limits enabled on sign-in attempts.
4. Retrieve your Project URL, Publishable/Anon key, and Secret/Service-Role key from **Project Settings → API**.

---

## 6. SQL Migration Instructions

Run the version-controlled SQL migrations in [`supabase/migrations/`](supabase/migrations/) in strict numerical order via **Supabase Dashboard → SQL Editor** (or `supabase db push`):

1. [`supabase/migrations/001_initial_schema.sql`](supabase/migrations/001_initial_schema.sql) — Tables (`host_profiles`, `events`, `registrations`), composite FK `(event_id, event_date)` with `ON UPDATE CASCADE ON DELETE RESTRICT`, triggers.
2. [`supabase/migrations/002_indexes_and_functions.sql`](supabase/migrations/002_indexes_and_functions.sql) — Indexes (`events.event_date`, `events.is_active`, `registrations.*`), `is_authorized_host()`, `list_public_events()`, `register_student_for_event()`, `archive_event()`.
3. [`supabase/migrations/003_rls_and_host_security.sql`](supabase/migrations/003_rls_and_host_security.sql) — Enables RLS and applies strict least-privilege policies and execute grants.
4. [`supabase/migrations/004_phase5_submission_protection.sql`](supabase/migrations/004_phase5_submission_protection.sql) — Adds `idempotency_key`, `api_rate_limits`, `check_registration_rate_limit()`, and atomic idempotent replay.
5. [`supabase/migrations/005_phase6_performance_and_pooling.sql`](supabase/migrations/005_phase6_performance_and_pooling.sql) — Adds `pg_trgm` GIN search indexes and `list_host_events_with_counts()`.

Verify policies using [`supabase/verification/verify_access_controls.sql`](supabase/verification/verify_access_controls.sql).

---

## 7. Host Account Provisioning

Provision authorized host accounts privately (no credentials are ever stored in source code):

- **Option A — Server-Side Script:**
  With `SUPABASE_URL` and `SUPABASE_SECRET_KEY` (or `SUPABASE_SERVICE_ROLE_KEY`) set in `.env`:
  ```bash
  npm run provision:host
  ```
- **Option B — Supabase Dashboard + SQL Editor:**
  1. Create a user in **Authentication → Users → Add User**.
  2. Insert their UUID into `public.host_profiles`:
     ```sql
     INSERT INTO public.host_profiles (id, email, role)
     VALUES ('<auth-user-uuid>', '<host-email>', 'host');
     ```

---

## 8. Local Development

- **Frontend-only dev server:**
  ```bash
  npm run dev
  ```
- **Full-stack local dev (Vite + Vercel Serverless `/api/*`):**
  ```bash
  npx vercel dev
  ```
- **Verification commands:**
  ```bash
  npm run lint
  npm run typecheck
  npm test
  npm run build
  ```

---

## 9. GitHub Push Instructions

```bash
git add .
git commit -m "feat: production event calendar and registration management system"
git branch -M main
git remote add origin https://github.com/<your-username>/<your-repo>.git
git push -u origin main
```

Never commit `.env`, `.env.local`, or `.vercel/`. Verify with `git status` before pushing.

---

## 10. Vercel Deployment

The repository includes [`vercel.json`](vercel.json) preconfigured for Vite (`npm run build`, output `dist`), SPA client routing rewrites excluding `/api/*`, security headers (`CSP`, `HSTS`, `X-Frame-Options: DENY`, `X-Content-Type-Options: nosniff`), and `Node 24.x` (`package.json` `engines.node`).

1. Sign in to [Vercel](https://vercel.com) and click **Add New… → Project**.
2. Click **Import** next to your GitHub repository.
3. Confirm Project Settings:
   - **Framework Preset:** Vite
   - **Root Directory:** `./`
   - **Build Command:** `npm run build`
   - **Output Directory:** `dist`
4. Open **Environment Variables** and add for **Production** (and **Preview**):
   - `VITE_SUPABASE_URL`
   - `VITE_SUPABASE_PUBLISHABLE_KEY`
   - `SUPABASE_URL`
   - `SUPABASE_SECRET_KEY`
   - *(Optional)* `UPSTASH_REDIS_REST_URL` and `UPSTASH_REDIS_REST_TOKEN`
5. Click **Deploy**.

---

## 11. Production Verification Checklist

1. **Health Check:** Open `https://<your-domain>/api/health` → confirm `supabaseConfigured: true`.
2. **Anonymous Security Check:**
   - `GET /api/events` → returns active events only (`200`).
   - `GET /api/host/events` (no token) → returns `401`.
   - `GET /api/host/registrations` (no token) → returns `401`.
   - `GET /api/host/export?scope=all` (no token) → returns `401`.
3. **Public Student Portal:** Load `/`, navigate months, click `+` on a date with an active event, submit individual (`Member 1` only, `Member 5 = None`) and team registrations, verify confirmation receipt and print layout.
4. **Host Portal:** Click the discreet star icon → `/host/login`, sign in with provisioned host credentials, verify dashboard counts, create/edit/archive an event and verify immediate reflection on `/`, filter/paginate registrations, download `.xlsx` and `.json` exports, and sign out.

---

## 12. Troubleshooting

- **Calendar shows "Database connection is not configured yet":** Verify `VITE_SUPABASE_URL` and `VITE_SUPABASE_PUBLISHABLE_KEY` are set and redeploy so Vite injects them at build time.
- **`503 SUPABASE_NOT_CONFIGURED` from `/api/*`:** Verify `SUPABASE_URL` and `SUPABASE_SECRET_KEY` (or `SUPABASE_SERVICE_ROLE_KEY`) are set in Vercel Environment Variables without the `VITE_` prefix.
- **`403 Access denied` on Host Login:** Ensure the user's `auth.users.id` has a row in `public.host_profiles` with `role = 'host'`.
- **PowerShell `npm.ps1` execution error on Windows:** Use `npm.cmd` in Windows PowerShell or run inside Git Bash / VS Code terminal.
#   e v e n t - s c h e d u l a r  
 