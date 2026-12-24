-- ============================================================================
-- NAMMA KANAKKU — Migration 003: Lorry Details, Trip Expenses,
-- Invite Codes, Auto-Profile Trigger, Family Onboarding RPCs & Realtime
-- ============================================================================

-- Add invite_code to families so members can join securely using a short code
ALTER TABLE public.families
  ADD COLUMN IF NOT EXISTS invite_code TEXT UNIQUE
  DEFAULT ('NK-' || upper(substr(replace(gen_random_uuid()::text, '-', ''), 1, 6)));

UPDATE public.families
SET invite_code = 'NK-' || upper(substr(replace(gen_random_uuid()::text, '-', ''), 1, 6))
WHERE invite_code IS NULL;

-- Optional dedicated lorry_details table (per family)
CREATE TABLE IF NOT EXISTS public.lorry_details (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  family_id UUID NOT NULL REFERENCES public.families(id) ON DELETE CASCADE,
  vehicle_number TEXT NOT NULL,
  vehicle_name TEXT NOT NULL DEFAULT 'Own Lorry',
  model_year INT,
  capacity_tons NUMERIC(6, 2),
  driver_name TEXT,
  driver_phone TEXT,
  current_odometer NUMERIC(12, 2) NOT NULL DEFAULT 0,
  is_active BOOLEAN NOT NULL DEFAULT true,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- Optional itemized trip_expenses table
CREATE TABLE IF NOT EXISTS public.trip_expenses (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  family_id UUID NOT NULL REFERENCES public.families(id) ON DELETE CASCADE,
  trip_id UUID NOT NULL REFERENCES public.trips(id) ON DELETE CASCADE,
  category_slug TEXT NOT NULL,
  amount NUMERIC(14, 2) NOT NULL CHECK (amount >= 0),
  notes TEXT,
  created_by UUID REFERENCES auth.users(id),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- RLS for new tables
ALTER TABLE public.lorry_details ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.trip_expenses ENABLE ROW LEVEL SECURITY;

CREATE POLICY "lorry_details_select" ON public.lorry_details FOR SELECT USING (public.is_family_member(family_id));
CREATE POLICY "lorry_details_insert" ON public.lorry_details FOR INSERT WITH CHECK (public.can_write_family(family_id));
CREATE POLICY "lorry_details_update" ON public.lorry_details FOR UPDATE USING (public.can_write_family(family_id));
CREATE POLICY "lorry_details_delete" ON public.lorry_details FOR DELETE USING (public.is_family_admin(family_id));

CREATE POLICY "trip_expenses_select" ON public.trip_expenses FOR SELECT USING (public.is_family_member(family_id));
CREATE POLICY "trip_expenses_insert" ON public.trip_expenses FOR INSERT WITH CHECK (public.can_write_family(family_id));
CREATE POLICY "trip_expenses_update" ON public.trip_expenses FOR UPDATE USING (public.can_write_family(family_id));
CREATE POLICY "trip_expenses_delete" ON public.trip_expenses FOR DELETE USING (public.is_family_admin(family_id));

CREATE INDEX IF NOT EXISTS idx_lorry_details_family ON public.lorry_details(family_id);
CREATE INDEX IF NOT EXISTS idx_trip_expenses_trip ON public.trip_expenses(trip_id);

-- Auto-create profile row when a new user signs up via Supabase Auth
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  INSERT INTO public.profiles (id, full_name, preferred_language)
  VALUES (
    NEW.id,
    COALESCE(NEW.raw_user_meta_data->>'full_name', split_part(NEW.email, '@', 1)),
    'en'
  )
  ON CONFLICT (id) DO NOTHING;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS on_auth_user_created ON auth.users;
CREATE TRIGGER on_auth_user_created
  AFTER INSERT ON auth.users
  FOR EACH ROW EXECUTE FUNCTION public.handle_new_user();

-- Atomic RPC: Create a new Family Workspace with owner membership + default accounts + lorry
CREATE OR REPLACE FUNCTION public.create_family_workspace(
  p_family_name TEXT,
  p_vehicle_number TEXT DEFAULT 'TN 00 AA 0000',
  p_vehicle_name TEXT DEFAULT 'Own Lorry',
  p_owner_name TEXT DEFAULT 'Owner'
)
RETURNS UUID
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_family_id UUID;
BEGIN
  IF auth.uid() IS NULL THEN
    RAISE EXCEPTION 'Authentication required';
  END IF;

  INSERT INTO public.families (name, owner_id, vehicle_number, vehicle_name)
  VALUES (p_family_name, auth.uid(), upper(p_vehicle_number), p_vehicle_name)
  RETURNING id INTO v_family_id;

  INSERT INTO public.family_members (
    family_id, user_id, display_name, email, role, status,
    can_view_business, can_view_family, can_edit_transactions, invited_by
  ) VALUES (
    v_family_id, auth.uid(), p_owner_name,
    (SELECT email FROM auth.users WHERE id = auth.uid()),
    'owner', 'active', true, true, true, auth.uid()
  );

  INSERT INTO public.lorry_details (family_id, vehicle_number, vehicle_name)
  VALUES (v_family_id, upper(p_vehicle_number), p_vehicle_name);

  INSERT INTO public.accounts (family_id, name, scope, account_type, opening_balance, current_balance, created_by)
  VALUES
    (v_family_id, 'Business Cash', 'business', 'cash', 0, 0, auth.uid()),
    (v_family_id, 'Household Cash', 'family', 'cash', 0, 0, auth.uid());

  INSERT INTO public.audit_logs (family_id, entity_type, entity_id, action, summary, performed_by, performed_by_name)
  VALUES (v_family_id, 'family', v_family_id, 'create', 'Created family workspace: ' || p_family_name, auth.uid(), p_owner_name);

  RETURN v_family_id;
END;
$$;

-- Atomic RPC: Join an existing family using its invite code
CREATE OR REPLACE FUNCTION public.join_family_by_invite_code(
  p_invite_code TEXT,
  p_display_name TEXT DEFAULT 'Family Member'
)
RETURNS UUID
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_family_id UUID;
BEGIN
  IF auth.uid() IS NULL THEN
    RAISE EXCEPTION 'Authentication required';
  END IF;

  SELECT id INTO v_family_id
  FROM public.families
  WHERE upper(invite_code) = upper(trim(p_invite_code));

  IF v_family_id IS NULL THEN
    RAISE EXCEPTION 'Invalid family invite code';
  END IF;

  INSERT INTO public.family_members (
    family_id, user_id, display_name, email, role, status,
    can_view_business, can_view_family, can_edit_transactions
  ) VALUES (
    v_family_id, auth.uid(), p_display_name,
    (SELECT email FROM auth.users WHERE id = auth.uid()),
    'member', 'active', true, true, true
  )
  ON CONFLICT (family_id, user_id) DO UPDATE
  SET status = 'active', updated_at = now();

  INSERT INTO public.audit_logs (family_id, entity_type, entity_id, action, summary, performed_by, performed_by_name)
  VALUES (v_family_id, 'member', auth.uid(), 'create', p_display_name || ' joined via invite code', auth.uid(), p_display_name);

  RETURN v_family_id;
END;
$$;

-- Enable Supabase Realtime on core family tables (safe if already added)
DO $$
DECLARE
  tbl TEXT;
BEGIN
  FOREACH tbl IN ARRAY ARRAY[
    'accounts', 'customers', 'trips', 'trip_payments', 'transactions',
    'diesel_logs', 'maintenance_logs', 'loans', 'loan_payments',
    'budgets', 'savings_goals', 'vehicle_documents', 'family_members', 'audit_logs'
  ]
  LOOP
    BEGIN
      EXECUTE format('ALTER PUBLICATION supabase_realtime ADD TABLE public.%I;', tbl);
    EXCEPTION WHEN duplicate_object THEN
      NULL;
    END;
  END LOOP;
END $$;
