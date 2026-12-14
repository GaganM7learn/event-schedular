# Phase 6: Export System, Performance Architecture & 1,000-User Load Testing

## 1. Export Architecture & Verification
- **Excel (`.xlsx`) via ExcelJS (`api/_lib/excelExport.ts`):**
  - Exact 12-column schema: `Registration ID`, `Student Name`, `Event Name`, `Event Date`, `College`, `Academic Year`, `Member 1`–`Member 5`, and `Submitted At` (ISO-8601 UTC).
  - Generates `All Registrations`, `Summary` (with per-event counts and year distribution), and separate sanitized per-event worksheets (capped safely at `25` event tabs).
  - Escapes leading formula-injection triggers (`=`, `+`, `-`, `@`, `\t`, `\r`).
  - Batched database retrieval (`1,000` rows/chunk) with a synchronous `10,000`-row cap (`413 EXPORT_LIMIT_EXCEEDED`).
- **JSON via `api/_lib/jsonExport.ts`:**
  - Serializes `{ exported_at, scope, total_count, event: { id, title, date } | null, filters, registrations: [{ registration_id, event_id, event_title, event_date, student_name, college_name, academic_year, team_members, submitted_at }] }`.

---

## 2. Concurrency & Bottleneck Optimizations Applied

### Database (`005_phase6_performance_and_pooling.sql`)
- **Removed N+1 / Full Registration Table Scan:** Added `list_host_events_with_counts()` PostgreSQL RPC so `GET /api/host/events` and `GET /api/host/dashboard` compute event registration counts inside PostgreSQL instead of downloading every registration row into Node.
- **Trigram & Composite Indexes:** Added `pg_trgm` GIN indexes on `student_name` and `college_name`, composite `(event_id, created_at DESC)`, `(academic_year, created_at DESC)`, and `idx_api_rate_limits_window_started` with opportunistic expired-bucket cleanup.
- **Connection Pooling:** `@supabase/supabase-js` communicates over Supabase's managed HTTP REST/PostgREST + PgBouncer pooler, avoiding direct TCP connection exhaustion from stateless Vercel functions.

### Backend (`api/`)
- **Edge Caching on Public Reads:** `GET /api/events` sets `Cache-Control: public, max-age=0, s-maxage=5, stale-while-revalidate=15`, allowing Vercel's Edge CDN to absorb concurrent calendar traffic spikes while keeping private host routes `Cache-Control: no-store`.
- **Timeouts & Structured Telemetry:** `withTimeout()` (`7–8s` DB timeout returning `504 REQUEST_TIMEOUT`) and structured JSON error logs with `X-Request-Id`.
- **Distributed Rate Limiting:** Supports optional Upstash Redis REST (`UPSTASH_REDIS_REST_URL` + `UPSTASH_REDIS_REST_TOKEN`) and falls back to PostgreSQL `check_registration_rate_limit()` + per-instance memory burst limits.

### Frontend (`src/`)
- **TTL/LRU Event Cache (`src/utils/eventCache.ts`):** Caches public monthly & per-date event queries for 25s/10s and invalidates immediately on registration submission or host event mutations.
- **Code Splitting & Render Memoization:** Lazy routes (`HostLoginPage`, `HostDashboardPage`), vendor chunk separation in `vite.config.ts`, `React.memo` on `CalendarDayCell` & `EventChip`, debounced search/college inputs, and an application-wide `ErrorBoundary`.
- **Client Request Timeouts & Idempotent Retries:** `apiRequest` enforces a 12s timeout and automatically retries transient `502/503/504`/network failures strictly for idempotent `GET`/`HEAD` requests.

---

## 3. Acceptance Targets (Staging k6 Verification)
Run [`load-tests/k6/eventschedular-load.js`](../load-tests/k6/eventschedular-load.js) at `100`, `250`, `500`, and `1,000` VUs against a staging deployment:
- **Public Calendar / Event Reads:** `p95 < 500ms`, `p99 < 1,200ms`, error rate `< 1%`
- **Student Registration Writes:** `p95 < 1,200ms`, `p99 < 2,500ms`, zero lost committed writes, `0%` unguarded `5xx` DB errors

## 4. Remaining Scalability Limitations (Honest Assessment)
- **Live 1,000-User Verification Pending Staging Run:** Local tests verify logic, bundle chunking, and ExcelJS generation speed, but live `100–1,000` VU network/Supabase throughput has NOT been executed yet (no live staging URL or Supabase credentials are configured in this workspace).
- **PostgreSQL Rate Limiter Under Heavy Write Bursts:** Without optional Upstash Redis, rate-limit updates contend on `api_rate_limits` row locks per hashed IP; enabling `UPSTASH_REDIS_REST_URL` + `UPSTASH_REDIS_REST_TOKEN` offloads rate-limit writes from Postgres.
- **Synchronous Export Ceiling (`10,000` rows):** Exports exceeding `10,000` rows return `413` to prevent Vercel Serverless timeout/OOM; larger datasets should use background queue/signed-storage jobs.
- **Supabase Compute Plan Limits:** Sustained `1,000` concurrent write-heavy VUs depend on your Supabase project's compute tier and PgBouncer pool size.
