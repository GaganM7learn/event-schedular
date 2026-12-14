-- ============================================================================
-- Migration 002: Indexes & Database Functions
-- Run order: 2 of 3
-- ============================================================================

-- ----------------------------------------------------------------------------
-- 1. Required Query & Reporting Indexes
-- ----------------------------------------------------------------------------
CREATE INDEX IF NOT EXISTS idx_events_event_date
    ON public.events (event_date);

CREATE INDEX IF NOT EXISTS idx_events_is_active
    ON public.events (is_active);

-- Composite partial index optimized for public monthly calendar rendering
CREATE INDEX IF NOT EXISTS idx_events_active_date_time
    ON public.events (event_date, start_time NULLS LAST, title)
    WHERE is_active = true;

CREATE INDEX IF NOT EXISTS idx_registrations_event_id
    ON public.registrations (event_id);

CREATE INDEX IF NOT EXISTS idx_registrations_event_date
    ON public.registrations (event_date);

CREATE INDEX IF NOT EXISTS idx_registrations_created_at
    ON public.registrations (created_at DESC);

-- Prevent accidental duplicate double-submit by the exact same student/team lead on one event
CREATE UNIQUE INDEX IF NOT EXISTS idx_registrations_unique_submission
    ON public.registrations (
        event_id,
        lower(trim(student_name)),
        lower(trim(college_name)),
        lower(trim(member_1))
    );

-- ----------------------------------------------------------------------------
-- 2. Host Authorization Helper (prevents RLS self-recursion)
-- ----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.is_authorized_host()
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
    SELECT EXISTS (
        SELECT 1
        FROM public.host_profiles hp
        WHERE hp.id = auth.uid()
          AND hp.role = 'host'
    );
$$;

-- ----------------------------------------------------------------------------
-- 3. Public Event Listing RPC (strictly omits created_by and student PII)
-- ----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.list_public_events(
    p_start_date date,
    p_end_date date
)
RETURNS TABLE (
    id uuid,
    title text,
    description text,
    event_date date,
    start_time time,
    end_time time,
    location text,
    is_active boolean,
    registration_count integer,
    created_at timestamptz,
    updated_at timestamptz
)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
    SELECT
        e.id,
        e.title,
        e.description,
        e.event_date,
        e.start_time,
        e.end_time,
        e.location,
        e.is_active,
        COALESCE(COUNT(r.id), 0)::integer AS registration_count,
        e.created_at,
        e.updated_at
    FROM public.events e
    LEFT JOIN public.registrations r
        ON r.event_id = e.id
    WHERE e.is_active = true
      AND e.event_date >= p_start_date
      AND e.event_date <= p_end_date
    GROUP BY e.id
    ORDER BY e.event_date ASC, e.start_time ASC NULLS LAST, e.title ASC;
$$;

-- ----------------------------------------------------------------------------
-- 4. Server-Only Registration RPC (derives event_date from referenced event)
-- ----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.register_student_for_event(
    p_event_id uuid,
    p_student_name text,
    p_college_name text,
    p_academic_year integer,
    p_member_1 text,
    p_member_2 text DEFAULT NULL,
    p_member_3 text DEFAULT NULL,
    p_member_4 text DEFAULT NULL,
    p_member_5 text DEFAULT NULL
)
RETURNS TABLE (
    registration_id uuid,
    event_id uuid,
    event_title text,
    event_date date,
    start_time time,
    location text,
    student_name text,
    college_name text,
    academic_year integer,
    member_1 text,
    member_2 text,
    member_3 text,
    member_4 text,
    member_5 text,
    created_at timestamptz
)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
    v_event public.events%ROWTYPE;
    v_inserted public.registrations%ROWTYPE;
BEGIN
    SELECT *
    INTO v_event
    FROM public.events
    WHERE id = p_event_id
    FOR SHARE;

    IF NOT FOUND OR v_event.is_active IS DISTINCT FROM true THEN
        RAISE EXCEPTION 'EVENT_NOT_AVAILABLE' USING ERRCODE = 'P0002';
    END IF;

    INSERT INTO public.registrations (
        event_id,
        event_date,
        student_name,
        college_name,
        academic_year,
        member_1,
        member_2,
        member_3,
        member_4,
        member_5
    )
    VALUES (
        v_event.id,
        v_event.event_date,
        trim(p_student_name),
        trim(p_college_name),
        p_academic_year,
        trim(p_member_1),
        nullif(trim(coalesce(p_member_2, '')), ''),
        nullif(trim(coalesce(p_member_3, '')), ''),
        nullif(trim(coalesce(p_member_4, '')), ''),
        nullif(trim(coalesce(p_member_5, '')), '')
    )
    RETURNING * INTO v_inserted;

    RETURN QUERY
    SELECT
        v_inserted.id,
        v_event.id,
        v_event.title,
        v_inserted.event_date,
        v_event.start_time,
        v_event.location,
        v_inserted.student_name,
        v_inserted.college_name,
        v_inserted.academic_year,
        v_inserted.member_1,
        v_inserted.member_2,
        v_inserted.member_3,
        v_inserted.member_4,
        v_inserted.member_5,
        v_inserted.created_at;
END;
$$;

-- ----------------------------------------------------------------------------
-- 5. Archive Event Helper (soft-delete preserving registration history)
-- ----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.archive_event(p_event_id uuid)
RETURNS public.events
LANGUAGE plpgsql
SECURITY INVOKER
SET search_path = public
AS $$
DECLARE
    v_updated public.events%ROWTYPE;
BEGIN
    IF NOT public.is_authorized_host() THEN
        RAISE EXCEPTION 'HOST_FORBIDDEN' USING ERRCODE = '42501';
    END IF;

    UPDATE public.events
    SET is_active = false
    WHERE id = p_event_id
    RETURNING * INTO v_updated;

    IF NOT FOUND THEN
        RAISE EXCEPTION 'EVENT_NOT_FOUND' USING ERRCODE = 'P0002';
    END IF;

    RETURN v_updated;
END;
$$;
