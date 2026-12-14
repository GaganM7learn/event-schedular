-- ============================================================================
-- Migration 004: Submission Idempotency & Server-Side Rate Limiting
-- Run order: 4 of 4
-- ============================================================================

-- ----------------------------------------------------------------------------
-- 1. Idempotency key support on registrations (protects double-clicks & retries)
-- ----------------------------------------------------------------------------
ALTER TABLE public.registrations
    ADD COLUMN IF NOT EXISTS idempotency_key text;

CREATE UNIQUE INDEX IF NOT EXISTS idx_registrations_idempotency_key
    ON public.registrations (idempotency_key)
    WHERE idempotency_key IS NOT NULL;

-- ----------------------------------------------------------------------------
-- 2. Distributed Rate Limiting Table (Service-Role Only)
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.api_rate_limits (
    bucket_key text PRIMARY KEY,
    request_count integer NOT NULL DEFAULT 1,
    window_started_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.api_rate_limits ENABLE ROW LEVEL SECURITY;
-- Zero policies for anon or authenticated: strictly private to service_role.

CREATE OR REPLACE FUNCTION public.check_registration_rate_limit(
    p_bucket_key text,
    p_window_seconds integer DEFAULT 60,
    p_max_requests integer DEFAULT 10
)
RETURNS TABLE (
    allowed boolean,
    remaining integer,
    retry_after_seconds integer
)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
    v_now timestamptz := now();
    v_row public.api_rate_limits%ROWTYPE;
    v_elapsed integer;
BEGIN
    INSERT INTO public.api_rate_limits (bucket_key, request_count, window_started_at)
    VALUES (p_bucket_key, 1, v_now)
    ON CONFLICT (bucket_key) DO NOTHING;

    SELECT *
    INTO v_row
    FROM public.api_rate_limits
    WHERE bucket_key = p_bucket_key
    FOR UPDATE;

    v_elapsed := EXTRACT(EPOCH FROM (v_now - v_row.window_started_at))::integer;

    IF v_elapsed >= p_window_seconds THEN
        UPDATE public.api_rate_limits
        SET request_count = 1,
            window_started_at = v_now
        WHERE bucket_key = p_bucket_key
        RETURNING * INTO v_row;

        RETURN QUERY SELECT true, GREATEST(0, p_max_requests - 1), 0;
        RETURN;
    END IF;

    IF v_row.request_count > p_max_requests THEN
        RETURN QUERY SELECT false, 0, GREATEST(1, p_window_seconds - v_elapsed);
        RETURN;
    END IF;

    -- Note: if this is the exact initial insert in this transaction, count is already 1
    IF v_row.window_started_at = v_now AND v_row.request_count = 1 THEN
        RETURN QUERY SELECT true, GREATEST(0, p_max_requests - 1), 0;
        RETURN;
    END IF;

    IF v_row.request_count >= p_max_requests THEN
        RETURN QUERY SELECT false, 0, GREATEST(1, p_window_seconds - v_elapsed);
        RETURN;
    END IF;

    UPDATE public.api_rate_limits
    SET request_count = v_row.request_count + 1
    WHERE bucket_key = p_bucket_key
    RETURNING * INTO v_row;

    RETURN QUERY SELECT true, GREATEST(0, p_max_requests - v_row.request_count), 0;
END;
$$;

REVOKE ALL ON FUNCTION public.check_registration_rate_limit(text, integer, integer) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.check_registration_rate_limit(text, integer, integer) TO service_role;

-- ----------------------------------------------------------------------------
-- 3. Upgrade register_student_for_event with atomic idempotency replay
-- ----------------------------------------------------------------------------
DROP FUNCTION IF EXISTS public.register_student_for_event(
    uuid, text, text, integer, text, text, text, text, text
);

CREATE OR REPLACE FUNCTION public.register_student_for_event(
    p_event_id uuid,
    p_student_name text,
    p_college_name text,
    p_academic_year integer,
    p_member_1 text,
    p_member_2 text DEFAULT NULL,
    p_member_3 text DEFAULT NULL,
    p_member_4 text DEFAULT NULL,
    p_member_5 text DEFAULT NULL,
    p_idempotency_key text DEFAULT NULL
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
    v_existing public.registrations%ROWTYPE;
    v_inserted public.registrations%ROWTYPE;
    v_clean_idem text := nullif(trim(coalesce(p_idempotency_key, '')), '');
BEGIN
    -- Idempotent replay check before inserting
    IF v_clean_idem IS NOT NULL THEN
        SELECT *
        INTO v_existing
        FROM public.registrations r
        WHERE r.idempotency_key = v_clean_idem;

        IF FOUND THEN
            SELECT *
            INTO v_event
            FROM public.events e
            WHERE e.id = v_existing.event_id;

            RETURN QUERY
            SELECT
                v_existing.id,
                v_existing.event_id,
                coalesce(v_event.title, 'Event'),
                v_existing.event_date,
                v_event.start_time,
                v_event.location,
                v_existing.student_name,
                v_existing.college_name,
                v_existing.academic_year,
                v_existing.member_1,
                v_existing.member_2,
                v_existing.member_3,
                v_existing.member_4,
                v_existing.member_5,
                v_existing.created_at;
            RETURN;
        END IF;
    END IF;

    SELECT *
    INTO v_event
    FROM public.events
    WHERE id = p_event_id
    FOR SHARE;

    IF NOT FOUND OR v_event.is_active IS DISTINCT FROM true THEN
        RAISE EXCEPTION 'EVENT_NOT_AVAILABLE' USING ERRCODE = 'P0002';
    END IF;

    BEGIN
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
            member_5,
            idempotency_key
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
            nullif(trim(coalesce(p_member_5, '')), ''),
            v_clean_idem
        )
        RETURNING * INTO v_inserted;
    EXCEPTION
        WHEN unique_violation THEN
            IF v_clean_idem IS NOT NULL THEN
                SELECT *
                INTO v_inserted
                FROM public.registrations r
                WHERE r.idempotency_key = v_clean_idem;
                IF FOUND THEN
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
                    RETURN;
                END IF;
            END IF;
            RAISE EXCEPTION 'DUPLICATE_REGISTRATION' USING ERRCODE = '23505';
    END;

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

REVOKE ALL ON FUNCTION public.register_student_for_event(
    uuid, text, text, integer, text, text, text, text, text, text
) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.register_student_for_event(
    uuid, text, text, integer, text, text, text, text, text, text
) TO service_role;
