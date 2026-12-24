-- ============================================================================
-- NAMMA KANAKKU — RLS Policies & Atomic Financial Functions (Migration 002)
-- ============================================================================

-- Helper: Check if current user is an active member of a family
CREATE OR REPLACE FUNCTION public.is_family_member(p_family_id UUID)
RETURNS BOOLEAN
LANGUAGE sql
SECURITY DEFINER
STABLE
AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.family_members
    WHERE family_id = p_family_id
      AND user_id = auth.uid()
      AND status = 'active'
  );
$$;

-- Helper: Check if current user can write (owner, admin, or member)
CREATE OR REPLACE FUNCTION public.can_write_family(p_family_id UUID)
RETURNS BOOLEAN
LANGUAGE sql
SECURITY DEFINER
STABLE
AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.family_members
    WHERE family_id = p_family_id
      AND user_id = auth.uid()
      AND status = 'active'
      AND role IN ('owner', 'admin', 'member')
  );
$$;

-- Helper: Check if current user is owner or admin
CREATE OR REPLACE FUNCTION public.is_family_admin(p_family_id UUID)
RETURNS BOOLEAN
LANGUAGE sql
SECURITY DEFINER
STABLE
AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.family_members
    WHERE family_id = p_family_id
      AND user_id = auth.uid()
      AND status = 'active'
      AND role IN ('owner', 'admin')
  );
$$;

-- Enable RLS on ALL tables
ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.families ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.family_members ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.accounts ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.categories ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.customers ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.trips ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.trip_payments ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.transactions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.diesel_logs ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.maintenance_logs ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.loans ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.loan_payments ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.budgets ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.savings_goals ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.vehicle_documents ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.audit_logs ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.notifications ENABLE ROW LEVEL SECURITY;

-- Profiles: own profile only
CREATE POLICY "profiles_select_own" ON public.profiles FOR SELECT USING (id = auth.uid());
CREATE POLICY "profiles_update_own" ON public.profiles FOR UPDATE USING (id = auth.uid());
CREATE POLICY "profiles_insert_own" ON public.profiles FOR INSERT WITH CHECK (id = auth.uid());

-- Families
CREATE POLICY "families_select" ON public.families FOR SELECT USING (public.is_family_member(id) OR owner_id = auth.uid());
CREATE POLICY "families_insert" ON public.families FOR INSERT WITH CHECK (owner_id = auth.uid());
CREATE POLICY "families_update" ON public.families FOR UPDATE USING (public.is_family_admin(id));

-- Family members
CREATE POLICY "fm_select" ON public.family_members FOR SELECT USING (public.is_family_member(family_id) OR user_id = auth.uid());
CREATE POLICY "fm_insert" ON public.family_members FOR INSERT WITH CHECK (public.is_family_admin(family_id) OR user_id = auth.uid());
CREATE POLICY "fm_update" ON public.family_members FOR UPDATE USING (public.is_family_admin(family_id));
CREATE POLICY "fm_delete" ON public.family_members FOR DELETE USING (public.is_family_admin(family_id));

-- Macro-style RLS for family-scoped tables
DO $$
DECLARE
  tbl TEXT;
BEGIN
  FOREACH tbl IN ARRAY ARRAY[
    'accounts', 'customers', 'trips', 'trip_payments', 'transactions',
    'diesel_logs', 'maintenance_logs', 'loans', 'loan_payments',
    'budgets', 'savings_goals', 'vehicle_documents', 'notifications'
  ]
  LOOP
    EXECUTE format('CREATE POLICY "%I_select" ON public.%I FOR SELECT USING (public.is_family_member(family_id));', tbl, tbl);
    EXECUTE format('CREATE POLICY "%I_insert" ON public.%I FOR INSERT WITH CHECK (public.can_write_family(family_id));', tbl, tbl);
    EXECUTE format('CREATE POLICY "%I_update" ON public.%I FOR UPDATE USING (public.can_write_family(family_id));', tbl, tbl);
    EXECUTE format('CREATE POLICY "%I_delete" ON public.%I FOR DELETE USING (public.is_family_admin(family_id));', tbl, tbl);
  END LOOP;
END $$;

-- Categories: readable if system or belongs to user's family
CREATE POLICY "categories_select" ON public.categories FOR SELECT USING (is_system = true OR public.is_family_member(family_id));
CREATE POLICY "categories_write" ON public.categories FOR INSERT WITH CHECK (public.is_family_admin(family_id));

-- Audit logs: append-only for members, readable by family
CREATE POLICY "audit_select" ON public.audit_logs FOR SELECT USING (public.is_family_member(family_id));
CREATE POLICY "audit_insert" ON public.audit_logs FOR INSERT WITH CHECK (public.is_family_member(family_id));

-- ============================================================================
-- ATOMIC FINANCIAL RPC: Transfer between accounts (NEVER counts as income/expense)
-- ============================================================================
CREATE OR REPLACE FUNCTION public.transfer_between_accounts(
  p_family_id UUID,
  p_from_account_id UUID,
  p_to_account_id UUID,
  p_amount NUMERIC(14,2),
  p_tx_date DATE,
  p_description TEXT DEFAULT 'Account transfer',
  p_member_name TEXT DEFAULT ''
)
RETURNS UUID
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
DECLARE
  v_tx_id UUID;
  v_from_scope TEXT;
BEGIN
  IF NOT public.can_write_family(p_family_id) THEN
    RAISE EXCEPTION 'Unauthorized';
  END IF;
  IF p_amount <= 0 OR p_from_account_id = p_to_account_id THEN
    RAISE EXCEPTION 'Invalid transfer amount or accounts';
  END IF;

  SELECT scope INTO v_from_scope FROM public.accounts WHERE id = p_from_account_id AND family_id = p_family_id;
  IF v_from_scope IS NULL THEN
    RAISE EXCEPTION 'Source account not found';
  END IF;

  UPDATE public.accounts
  SET current_balance = current_balance - p_amount, updated_at = now()
  WHERE id = p_from_account_id AND family_id = p_family_id;

  UPDATE public.accounts
  SET current_balance = current_balance + p_amount, updated_at = now()
  WHERE id = p_to_account_id AND family_id = p_family_id;

  INSERT INTO public.transactions (
    family_id, type, scope, category_slug, amount, tx_date, payment_mode,
    account_id, target_account_id, description, added_by_name, created_by
  ) VALUES (
    p_family_id, 'transfer', v_from_scope, 'transfer', p_amount, p_tx_date, 'bank',
    p_from_account_id, p_to_account_id, p_description, p_member_name, auth.uid()
  ) RETURNING id INTO v_tx_id;

  INSERT INTO public.audit_logs (family_id, entity_type, entity_id, action, summary, performed_by, performed_by_name)
  VALUES (p_family_id, 'transaction', v_tx_id, 'transfer', p_description || ' (₹' || p_amount || ')', auth.uid(), p_member_name);

  RETURN v_tx_id;
END;
$$;

-- ============================================================================
-- ATOMIC FINANCIAL RPC: Record trip payment (no double counting)
-- ============================================================================
CREATE OR REPLACE FUNCTION public.record_trip_payment(
  p_family_id UUID,
  p_trip_id UUID,
  p_account_id UUID,
  p_amount NUMERIC(14,2),
  p_payment_date DATE,
  p_payment_mode TEXT,
  p_is_advance BOOLEAN DEFAULT false,
  p_notes TEXT DEFAULT '',
  p_member_name TEXT DEFAULT ''
)
RETURNS UUID
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
DECLARE
  v_payment_id UUID;
  v_trip RECORD;
  v_total_paid NUMERIC(14,2);
  v_new_status TEXT;
BEGIN
  IF NOT public.can_write_family(p_family_id) THEN
    RAISE EXCEPTION 'Unauthorized';
  END IF;
  IF p_amount <= 0 THEN
    RAISE EXCEPTION 'Payment amount must be greater than zero';
  END IF;

  SELECT * INTO v_trip FROM public.trips WHERE id = p_trip_id AND family_id = p_family_id AND deleted_at IS NULL;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Trip not found';
  END IF;

  INSERT INTO public.trip_payments (
    family_id, trip_id, customer_id, payment_date, amount, payment_mode,
    account_id, is_advance, receipt_no, notes, created_by
  ) VALUES (
    p_family_id, p_trip_id, v_trip.customer_id, p_payment_date, p_amount, p_payment_mode,
    p_account_id, p_is_advance, 'RCP-' || to_char(now(), 'YYYYMMDDHH24MISS'), p_notes, auth.uid()
  ) RETURNING id INTO v_payment_id;

  -- Record actual cash receipt in transactions ledger
  INSERT INTO public.transactions (
    family_id, type, scope, category_slug, amount, tx_date, payment_mode,
    account_id, trip_id, customer_id, description, added_by_name, created_by
  ) VALUES (
    p_family_id, 'income', 'business', 'trip_freight', p_amount, p_payment_date, p_payment_mode,
    p_account_id, p_trip_id, v_trip.customer_id,
    v_trip.trip_code || ' - ' || CASE WHEN p_is_advance THEN 'Advance' ELSE 'Payment' END || ' (' || v_trip.customer_name || ')',
    p_member_name, auth.uid()
  );

  -- Update account balance
  IF p_account_id IS NOT NULL THEN
    UPDATE public.accounts
    SET current_balance = current_balance + p_amount, updated_at = now()
    WHERE id = p_account_id AND family_id = p_family_id;
  END IF;

  -- Recompute total paid & update trip status
  SELECT COALESCE(SUM(amount), 0) INTO v_total_paid
  FROM public.trip_payments
  WHERE trip_id = p_trip_id AND deleted_at IS NULL;

  IF v_total_paid >= v_trip.freight_amount THEN
    v_new_status := 'paid';
  ELSIF v_total_paid > 0 THEN
    v_new_status := 'partially_paid';
  ELSE
    v_new_status := v_trip.status;
  END IF;

  UPDATE public.trips
  SET status = v_new_status, version = version + 1, updated_at = now()
  WHERE id = p_trip_id;

  INSERT INTO public.audit_logs (family_id, entity_type, entity_id, action, summary, performed_by, performed_by_name)
  VALUES (p_family_id, 'trip_payment', v_payment_id, 'payment', v_trip.trip_code || ' payment ₹' || p_amount, auth.uid(), p_member_name);

  RETURN v_payment_id;
END;
$$;

-- ============================================================================
-- ATOMIC FINANCIAL RPC: Record loan payment (principal vs interest split)
-- ============================================================================
CREATE OR REPLACE FUNCTION public.record_loan_payment(
  p_family_id UUID,
  p_loan_id UUID,
  p_account_id UUID,
  p_payment_date DATE,
  p_principal NUMERIC(14,2),
  p_interest NUMERIC(14,2),
  p_payment_mode TEXT,
  p_notes TEXT DEFAULT '',
  p_member_name TEXT DEFAULT ''
)
RETURNS UUID
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
DECLARE
  v_payment_id UUID;
  v_loan RECORD;
  v_total NUMERIC(14,2);
BEGIN
  IF NOT public.can_write_family(p_family_id) THEN
    RAISE EXCEPTION 'Unauthorized';
  END IF;
  v_total := p_principal + p_interest;
  IF v_total <= 0 THEN
    RAISE EXCEPTION 'Total loan payment must be positive';
  END IF;

  SELECT * INTO v_loan FROM public.loans WHERE id = p_loan_id AND family_id = p_family_id;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Loan not found';
  END IF;

  INSERT INTO public.loan_payments (
    family_id, loan_id, payment_date, total_amount, principal_amount, interest_amount,
    account_id, payment_mode, notes, created_by
  ) VALUES (
    p_family_id, p_loan_id, p_payment_date, v_total, p_principal, p_interest,
    p_account_id, p_payment_mode, p_notes, auth.uid()
  ) RETURNING id INTO v_payment_id;

  -- Update outstanding principal
  UPDATE public.loans
  SET outstanding_principal = GREATEST(outstanding_principal - p_principal, 0),
      status = CASE WHEN outstanding_principal - p_principal <= 0 THEN 'closed' ELSE 'active' END,
      updated_at = now()
  WHERE id = p_loan_id;

  -- Cash outflow from account
  IF p_account_id IS NOT NULL THEN
    UPDATE public.accounts
    SET current_balance = CASE
      WHEN v_loan.direction = 'borrowed' THEN current_balance - v_total
      ELSE current_balance + v_total
    END, updated_at = now()
    WHERE id = p_account_id AND family_id = p_family_id;
  END IF;

  -- Record transaction with explicit principal/interest split
  -- Accounting rule: ONLY interest is an expense; principal repayment is NOT an ordinary expense!
  INSERT INTO public.transactions (
    family_id, type, scope, category_slug, amount, tx_date, payment_mode,
    account_id, loan_id, principal_part, interest_part, description, added_by_name, created_by
  ) VALUES (
    p_family_id, 'loan_repayment', v_loan.scope, 'loan_emi', v_total, p_payment_date, p_payment_mode,
    p_account_id, p_loan_id, p_principal, p_interest,
    'EMI: ' || v_loan.name || ' (P: ₹' || p_principal || ', I: ₹' || p_interest || ')',
    p_member_name, auth.uid()
  );

  INSERT INTO public.audit_logs (family_id, entity_type, entity_id, action, summary, performed_by, performed_by_name)
  VALUES (p_family_id, 'loan_payment', v_payment_id, 'payment', v_loan.name || ' EMI ₹' || v_total, auth.uid(), p_member_name);

  RETURN v_payment_id;
END;
$$;
