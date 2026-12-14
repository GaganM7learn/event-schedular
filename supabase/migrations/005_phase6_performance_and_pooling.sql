-- ============================================================================
-- Migration 005: High-Concurrency Database Optimizations & Aggregation RPCs
-- Run order: 5 of 5
-- ============================================================================

-- Enable trigram indexing for fast ILIKE substring search on college/student names
CREATE EXTENSION IF NOT EXISTS pg_trgm;

-- ----------------------------------------------------------------------------
-- 1. Additional Performance Indexes for Filtering, Sorting & Rate-Limit Cleanup
-- ----------------------------------------------------------------------------
CREATE INDEX IF NOT EXISTS idx_registrations_event_id_created
    ON public.registrations (event_id, created_at DESC);

CREATE INDEX IF NOT EXISTS idx_registrations_academic_year_created
    ON public.registrations (academic_year, created_at DESC);

CREATE INDEX IF NOT EXISTS idx_registrations_student_name_trgm
    ON public.registrations USING gin (student_name gin_trgm_ops);

CREATE INDEX IF NOT EXISTS idx_registrations_college_name_trgm
    ON public.registrations USING gin (college_name gin_trgm_ops);

CREATE INDEX IF NOT EXISTS idx_api_rate_limits_window_started
    ON public.api_rate_limits (window_started_at);

-- ----------------------------------------------------------------------------
-- 2. Server-Side Event Aggregation RPC (Eliminates fetching all registration IDs)
-- ----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.list_host_events_with_counts()
RETURNS TABLE (
    id uuid,
    title text,
    description text,
    event_date date,
    start_time time,
    end_time time,
    location text,
    is_active boolean,
    created_by uuid,
    created_at timestamptz,
    updated_at timestamptz,
    registration_count integer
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
        e.created_by,
        e.created_at,
        e.updated_at,
        COALESCE(COUNT(r.id), 0)::integer AS registration_count
    FROM public.events e
    LEFT JOIN public.registrations r
        ON r.event_id = e.id
    GROUP BY e.id
    ORDER BY e.event_date ASC, e.start_time ASC NULLS LAST, e.title ASC;
$$;

REVOKE ALL ON FUNCTION public.list_host_events_with_counts() FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.list_host_events_with_counts() TO service_role;

-- ----------------------------------------------------------------------------
-- 3. Self-Cleaning Rate Limit Check (Prevents api_rate_limits table bloat)
-- ----------------------------------------------------------------------------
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
    -- Opportunistic cleanup of expired buckets (~1% of calls) to avoid bloat
    IF random() < 0.01 THEN
        DELETE FROM public.api_rate_limits
        WHERE window_started_at < v_now - interval '1 hour';
    END IF;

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
