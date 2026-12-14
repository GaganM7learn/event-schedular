-- ============================================================================
-- Verification Queries: Anonymous vs Authenticated Host Access Checks
-- Run in Supabase SQL Editor inside transactions (ROLLBACK cleans test probes).
-- ============================================================================

-- 1. Verify RLS is enabled on every application table
SELECT schemaname, tablename, rowsecurity
FROM pg_tables
WHERE schemaname = 'public'
  AND tablename IN ('host_profiles', 'events', 'registrations')
ORDER BY tablename;

-- 2. Verify all expected indexes exist
SELECT tablename, indexname, indexdef
FROM pg_indexes
WHERE schemaname = 'public'
  AND tablename IN ('events', 'registrations')
ORDER BY tablename, indexname;

-- 3. Test ANONYMOUS role boundaries (should return active events only, 0 host_profiles, fail on registrations)
BEGIN;
SET LOCAL ROLE anon;
SELECT count(*) AS visible_active_events FROM public.events;
SELECT count(*) AS visible_host_profiles FROM public.host_profiles; -- Expect 0 rows
-- Expect permission/RLS error or 0 rows on direct registrations read:
SELECT count(*) AS visible_registrations FROM public.registrations;
ROLLBACK;

-- 4. Test ANONYMOUS insert rejection on events and registrations (run separately; each statement errors)
-- BEGIN; SET LOCAL ROLE anon; INSERT INTO public.events (title, event_date) VALUES ('Blocked', current_date); ROLLBACK;
-- BEGIN; SET LOCAL ROLE anon; INSERT INTO public.registrations (event_id, event_date, student_name, college_name, academic_year, member_1) VALUES (gen_random_uuid(), current_date, 'Test', 'College', 1, 'Member'); ROLLBACK;

-- 5. Test AUTHENTICATED NON-HOST user (replace UUID with a non-host auth.users id if one exists)
BEGIN;
SET LOCAL ROLE authenticated;
SELECT set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-000000000000', true);
SELECT public.is_authorized_host() AS is_host; -- Expect false
SELECT count(*) AS non_host_registrations_visible FROM public.registrations; -- Expect 0
ROLLBACK;

-- 6. Test AUTHENTICATED AUTHORIZED HOST access (replace <HOST_UUID> with a real row from public.host_profiles)
-- BEGIN;
-- SET LOCAL ROLE authenticated;
-- SELECT set_config('request.jwt.claim.sub', '<HOST_UUID>', true);
-- SELECT public.is_authorized_host() AS is_host; -- Expect true
-- SELECT count(*) AS host_visible_events FROM public.events; -- Active + archived events
-- SELECT count(*) AS host_visible_registrations FROM public.registrations; -- All registrations
-- ROLLBACK;
