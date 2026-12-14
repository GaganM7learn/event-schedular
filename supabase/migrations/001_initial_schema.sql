-- ============================================================================
-- Migration 001: Core Schema, Foreign Keys, Constraints & Integrity Triggers
-- Run order: 1 of 3
-- ============================================================================

CREATE EXTENSION IF NOT EXISTS pgcrypto;

-- ----------------------------------------------------------------------------
-- TABLE 1: host_profiles
-- Only authorized host administrators may hold rows in this table.
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.host_profiles (
    id uuid PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
    email text NOT NULL UNIQUE,
    role text NOT NULL DEFAULT 'host' CHECK (role = 'host'),
    created_at timestamptz NOT NULL DEFAULT now()
);

-- ----------------------------------------------------------------------------
-- TABLE 2: events
-- Shared event schedule for both Student and Host portals.
-- Events use soft archival (is_active = false) rather than destructive deletion.
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.events (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    title text NOT NULL CHECK (char_length(trim(title)) BETWEEN 2 AND 140),
    description text CHECK (description IS NULL OR char_length(description) <= 3000),
    event_date date NOT NULL,
    start_time time,
    end_time time,
    location text CHECK (location IS NULL OR char_length(trim(location)) <= 160),
    is_active boolean NOT NULL DEFAULT true,
    created_at timestamptz NOT NULL DEFAULT now(),
    updated_at timestamptz NOT NULL DEFAULT now(),
    created_by uuid REFERENCES public.host_profiles(id) ON DELETE SET NULL,
    CONSTRAINT chk_events_time_order CHECK (
        end_time IS NULL OR start_time IS NULL OR end_time > start_time
    ),
    -- Supports composite foreign-key enforcement of (event_id, event_date) consistency
    CONSTRAINT uq_events_id_date UNIQUE (id, event_date)
);

-- ----------------------------------------------------------------------------
-- TABLE 3: registrations
-- Student / team registration records linked strictly to a single event.
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.registrations (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    event_id uuid NOT NULL,
    event_date date NOT NULL,
    student_name text NOT NULL CHECK (char_length(trim(student_name)) BETWEEN 2 AND 120),
    college_name text NOT NULL CHECK (char_length(trim(college_name)) BETWEEN 2 AND 160),
    academic_year integer NOT NULL CHECK (academic_year BETWEEN 1 AND 4),
    member_1 text NOT NULL CHECK (char_length(trim(member_1)) BETWEEN 2 AND 120),
    member_2 text CHECK (member_2 IS NULL OR char_length(trim(member_2)) BETWEEN 1 AND 120),
    member_3 text CHECK (member_3 IS NULL OR char_length(trim(member_3)) BETWEEN 1 AND 120),
    member_4 text CHECK (member_4 IS NULL OR char_length(trim(member_4)) BETWEEN 1 AND 120),
    member_5 text CHECK (member_5 IS NULL OR char_length(trim(member_5)) BETWEEN 1 AND 120),
    created_at timestamptz NOT NULL DEFAULT now(),
    updated_at timestamptz NOT NULL DEFAULT now(),
    -- ON DELETE RESTRICT ensures registration history can never be silently destroyed.
    -- ON UPDATE CASCADE keeps registrations.event_date synced if a host reschedules an event.
    CONSTRAINT fk_registrations_event_date
        FOREIGN KEY (event_id, event_date)
        REFERENCES public.events(id, event_date)
        ON UPDATE CASCADE
        ON DELETE RESTRICT
);

-- ----------------------------------------------------------------------------
-- Timestamp maintenance trigger
-- ----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.set_updated_at()
RETURNS trigger
LANGUAGE plpgsql
AS $$
BEGIN
    NEW.updated_at = now();
    RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_events_set_updated_at ON public.events;
CREATE TRIGGER trg_events_set_updated_at
    BEFORE UPDATE ON public.events
    FOR EACH ROW
    EXECUTE FUNCTION public.set_updated_at();

DROP TRIGGER IF EXISTS trg_registrations_set_updated_at ON public.registrations;
CREATE TRIGGER trg_registrations_set_updated_at
    BEFORE UPDATE ON public.registrations
    FOR EACH ROW
    EXECUTE FUNCTION public.set_updated_at();

-- ----------------------------------------------------------------------------
-- Registration integrity trigger:
-- Derives event_date from events on insert/update and rejects archived events
-- or explicit conflicting event_date values.
-- ----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.enforce_registration_event_consistency()
RETURNS trigger
LANGUAGE plpgsql
AS $$
DECLARE
    v_event_date date;
    v_is_active boolean;
BEGIN
    SELECT e.event_date, e.is_active
    INTO v_event_date, v_is_active
    FROM public.events e
    WHERE e.id = NEW.event_id;

    IF NOT FOUND THEN
        RAISE EXCEPTION 'EVENT_NOT_FOUND' USING ERRCODE = 'P0002';
    END IF;

    IF TG_OP = 'INSERT' AND v_is_active IS DISTINCT FROM true THEN
        RAISE EXCEPTION 'EVENT_ARCHIVED' USING ERRCODE = 'P0003';
    END IF;

    IF NEW.event_date IS NULL THEN
        NEW.event_date := v_event_date;
    ELSIF NEW.event_date <> v_event_date THEN
        RAISE EXCEPTION 'EVENT_DATE_MISMATCH' USING ERRCODE = '22000';
    END IF;

    NEW.student_name := trim(NEW.student_name);
    NEW.college_name := trim(NEW.college_name);
    NEW.member_1 := trim(NEW.member_1);
    NEW.member_2 := nullif(trim(coalesce(NEW.member_2, '')), '');
    NEW.member_3 := nullif(trim(coalesce(NEW.member_3, '')), '');
    NEW.member_4 := nullif(trim(coalesce(NEW.member_4, '')), '');
    NEW.member_5 := nullif(trim(coalesce(NEW.member_5, '')), '');

    RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_registrations_consistency ON public.registrations;
CREATE TRIGGER trg_registrations_consistency
    BEFORE INSERT OR UPDATE ON public.registrations
    FOR EACH ROW
    EXECUTE FUNCTION public.enforce_registration_event_consistency();
