-- ============================================================================
-- Migration 003: Row Level Security (RLS), Policies & Function Privileges
-- Run order: 3 of 3
-- ============================================================================

ALTER TABLE public.host_profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.events ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.registrations ENABLE ROW LEVEL SECURITY;

-- ----------------------------------------------------------------------------
-- 1. host_profiles Policies
-- Anonymous: no access.
-- Authenticated: read-only access to their own authorized host row.
-- Provisioning/modifications require Dashboard SQL or service_role.
-- ----------------------------------------------------------------------------
DROP POLICY IF EXISTS "Hosts can read own profile" ON public.host_profiles;
CREATE POLICY "Hosts can read own profile"
    ON public.host_profiles
    FOR SELECT
    TO authenticated
    USING (id = auth.uid() AND role = 'host');

-- ----------------------------------------------------------------------------
-- 2. events Policies
-- Anonymous: read active events only.
-- Authenticated authorized hosts: read all (active + archived), create, update/archive.
-- No DELETE policy exists so registration history is never silently destroyed.
-- ----------------------------------------------------------------------------
DROP POLICY IF EXISTS "Public can read active events" ON public.events;
CREATE POLICY "Public can read active events"
    ON public.events
    FOR SELECT
    TO anon, authenticated
    USING (is_active = true);

DROP POLICY IF EXISTS "Authorized hosts can read all events" ON public.events;
CREATE POLICY "Authorized hosts can read all events"
    ON public.events
    FOR SELECT
    TO authenticated
    USING (public.is_authorized_host());

DROP POLICY IF EXISTS "Authorized hosts can create events" ON public.events;
CREATE POLICY "Authorized hosts can create events"
    ON public.events
    FOR INSERT
    TO authenticated
    WITH CHECK (
        public.is_authorized_host()
        AND (created_by IS NULL OR created_by = auth.uid())
    );

DROP POLICY IF EXISTS "Authorized hosts can update or archive events" ON public.events;
CREATE POLICY "Authorized hosts can update or archive events"
    ON public.events
    FOR UPDATE
    TO authenticated
    USING (public.is_authorized_host())
    WITH CHECK (public.is_authorized_host());

-- ----------------------------------------------------------------------------
-- 3. registrations Policies
-- Anonymous: zero access (reads and writes blocked at database layer).
-- Public registrations enter strictly via validated server API using service_role.
-- Authenticated authorized hosts: read registrations for reporting and export.
-- ----------------------------------------------------------------------------
DROP POLICY IF EXISTS "Authorized hosts can read registrations" ON public.registrations;
CREATE POLICY "Authorized hosts can read registrations"
    ON public.registrations
    FOR SELECT
    TO authenticated
    USING (public.is_authorized_host());

-- ----------------------------------------------------------------------------
-- 4. Least-Privilege Function Execute Grants
-- ----------------------------------------------------------------------------
REVOKE ALL ON FUNCTION public.is_authorized_host() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.is_authorized_host() TO authenticated, service_role;

REVOKE ALL ON FUNCTION public.list_public_events(date, date) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.list_public_events(date, date) TO anon, authenticated, service_role;

REVOKE ALL ON FUNCTION public.register_student_for_event(
    uuid, text, text, integer, text, text, text, text, text
) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.register_student_for_event(
    uuid, text, text, integer, text, text, text, text, text
) TO service_role;

REVOKE ALL ON FUNCTION public.archive_event(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.archive_event(uuid) TO authenticated, service_role;
