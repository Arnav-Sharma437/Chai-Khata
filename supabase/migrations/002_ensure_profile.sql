-- Migration 002: Auto-create missing profile for existing auth.users accounts
-- Run this in Supabase SQL Editor if you created a user before running 001_initial_schema.sql.

CREATE OR REPLACE FUNCTION public.ensure_profile()
RETURNS TEXT
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_uid UUID := auth.uid();
  v_role TEXT;
  v_email TEXT;
  v_meta JSONB;
  v_name TEXT;
  v_mobile TEXT;
  v_shopkeeper_exists BOOLEAN;
BEGIN
  IF v_uid IS NULL THEN
    RAISE EXCEPTION 'Not authenticated';
  END IF;

  SELECT role INTO v_role FROM public.profiles WHERE id = v_uid;
  IF FOUND THEN
    RETURN v_role;
  END IF;

  SELECT email, raw_user_meta_data
    INTO v_email, v_meta
    FROM auth.users
    WHERE id = v_uid;

  SELECT EXISTS (SELECT 1 FROM public.profiles WHERE role = 'shopkeeper')
    INTO v_shopkeeper_exists;

  IF NOT v_shopkeeper_exists THEN
    v_role := 'shopkeeper';
  ELSE
    v_role := 'customer';
  END IF;

  v_name := COALESCE(NULLIF(trim(v_meta->>'full_name'), ''), split_part(COALESCE(v_email, 'User'), '@', 1));
  v_mobile := NULLIF(trim(COALESCE(v_meta->>'mobile', '')), '');

  INSERT INTO public.profiles (id, role, full_name, phone)
  VALUES (v_uid, v_role, v_name, v_mobile)
  ON CONFLICT (id) DO NOTHING;

  RETURN v_role;
END;
$$;
