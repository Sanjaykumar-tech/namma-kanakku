-- ============================================================================
-- NAMMA KANAKKU — Supabase PostgreSQL Schema (Migration 001)
-- நம்ம குடும்பம் • நம்ம தொழில் • நம்ம கணக்கு
-- All money columns use NUMERIC(14,2) — never floating-point.
-- All timestamps use TIMESTAMPTZ (displayed in Asia/Kolkata on client).
-- ============================================================================

CREATE EXTENSION IF NOT EXISTS "pgcrypto";

-- 1. PROFILES
CREATE TABLE IF NOT EXISTS public.profiles (
  id UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  full_name TEXT NOT NULL,
  phone TEXT,
  preferred_language TEXT NOT NULL DEFAULT 'en' CHECK (preferred_language IN ('en', 'ta')),
  avatar_url TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- 2. FAMILIES
CREATE TABLE IF NOT EXISTS public.families (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name TEXT NOT NULL,
  owner_id UUID NOT NULL REFERENCES auth.users(id),
  currency TEXT NOT NULL DEFAULT 'INR',
  timezone TEXT NOT NULL DEFAULT 'Asia/Kolkata',
  vehicle_number TEXT,
  vehicle_name TEXT,
  is_demo BOOLEAN NOT NULL DEFAULT false,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- 3. FAMILY MEMBERS & PERMISSIONS
CREATE TABLE IF NOT EXISTS public.family_members (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  family_id UUID NOT NULL REFERENCES public.families(id) ON DELETE CASCADE,
  user_id UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  display_name TEXT NOT NULL,
  email TEXT,
  phone TEXT,
  role TEXT NOT NULL CHECK (role IN ('owner', 'admin', 'member', 'viewer')),
  status TEXT NOT NULL DEFAULT 'active' CHECK (status IN ('invited', 'active', 'revoked')),
  can_view_business BOOLEAN NOT NULL DEFAULT true,
  can_view_family BOOLEAN NOT NULL DEFAULT true,
  can_edit_transactions BOOLEAN NOT NULL DEFAULT false,
  invited_by UUID REFERENCES auth.users(id),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (family_id, user_id)
);

-- 4. ACCOUNTS (Cash, Bank, UPI, Business vs Family)
CREATE TABLE IF NOT EXISTS public.accounts (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  family_id UUID NOT NULL REFERENCES public.families(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  scope TEXT NOT NULL CHECK (scope IN ('business', 'family')),
  account_type TEXT NOT NULL CHECK (account_type IN ('cash', 'bank', 'upi', 'other')),
  opening_balance NUMERIC(14, 2) NOT NULL DEFAULT 0,
  current_balance NUMERIC(14, 2) NOT NULL DEFAULT 0,
  bank_name TEXT,
  account_last4 TEXT,
  is_active BOOLEAN NOT NULL DEFAULT true,
  created_by UUID REFERENCES auth.users(id),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- 5. CATEGORIES (Bilingual EN / TA)
CREATE TABLE IF NOT EXISTS public.categories (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  family_id UUID REFERENCES public.families(id) ON DELETE CASCADE,
  slug TEXT NOT NULL,
  name_en TEXT NOT NULL,
  name_ta TEXT NOT NULL,
  scope TEXT NOT NULL CHECK (scope IN ('business', 'family', 'both')),
  type TEXT NOT NULL CHECK (type IN ('income', 'expense')),
  is_system BOOLEAN NOT NULL DEFAULT false,
  created_by UUID REFERENCES auth.users(id),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- 6. CUSTOMERS
CREATE TABLE IF NOT EXISTS public.customers (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  family_id UUID NOT NULL REFERENCES public.families(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  phone TEXT,
  address TEXT,
  notes TEXT,
  created_by UUID REFERENCES auth.users(id),
  deleted_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- 7. TRIPS (Lorry Trip Management)
CREATE TABLE IF NOT EXISTS public.trips (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  family_id UUID NOT NULL REFERENCES public.families(id) ON DELETE CASCADE,
  trip_code TEXT NOT NULL,
  trip_date DATE NOT NULL,
  customer_id UUID REFERENCES public.customers(id) ON DELETE SET NULL,
  customer_name TEXT NOT NULL,
  start_location TEXT NOT NULL,
  destination TEXT NOT NULL,
  freight_amount NUMERIC(14, 2) NOT NULL CHECK (freight_amount >= 0),
  advance_received NUMERIC(14, 2) NOT NULL DEFAULT 0 CHECK (advance_received >= 0),
  start_odometer NUMERIC(12, 2) NOT NULL DEFAULT 0 CHECK (start_odometer >= 0),
  end_odometer NUMERIC(12, 2) NOT NULL DEFAULT 0 CHECK (end_odometer >= 0),
  distance_km NUMERIC(12, 2) GENERATED ALWAYS AS (GREATEST(end_odometer - start_odometer, 0)) STORED,
  diesel_litres NUMERIC(10, 2) NOT NULL DEFAULT 0 CHECK (diesel_litres >= 0),
  diesel_amount NUMERIC(14, 2) NOT NULL DEFAULT 0 CHECK (diesel_amount >= 0),
  toll_amount NUMERIC(14, 2) NOT NULL DEFAULT 0 CHECK (toll_amount >= 0),
  loading_amount NUMERIC(14, 2) NOT NULL DEFAULT 0 CHECK (loading_amount >= 0),
  driver_bata NUMERIC(14, 2) NOT NULL DEFAULT 0 CHECK (driver_bata >= 0),
  other_expenses NUMERIC(14, 2) NOT NULL DEFAULT 0 CHECK (other_expenses >= 0),
  status TEXT NOT NULL DEFAULT 'draft' CHECK (status IN ('draft', 'in_progress', 'completed', 'partially_paid', 'paid')),
  notes TEXT,
  attachments JSONB NOT NULL DEFAULT '[]'::jsonb,
  version INT NOT NULL DEFAULT 1,
  created_by UUID REFERENCES auth.users(id),
  deleted_at TIMESTAMPTZ,
  deleted_by UUID REFERENCES auth.users(id),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (family_id, trip_code)
);

-- 8. TRIP PAYMENTS (Supports multiple partial payments; advance is a payment, never double-counted)
CREATE TABLE IF NOT EXISTS public.trip_payments (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  family_id UUID NOT NULL REFERENCES public.families(id) ON DELETE CASCADE,
  trip_id UUID NOT NULL REFERENCES public.trips(id) ON DELETE CASCADE,
  customer_id UUID REFERENCES public.customers(id) ON DELETE SET NULL,
  payment_date DATE NOT NULL,
  amount NUMERIC(14, 2) NOT NULL CHECK (amount > 0),
  payment_mode TEXT NOT NULL CHECK (payment_mode IN ('cash', 'bank', 'upi', 'other')),
  account_id UUID REFERENCES public.accounts(id) ON DELETE SET NULL,
  is_advance BOOLEAN NOT NULL DEFAULT false,
  receipt_no TEXT,
  notes TEXT,
  created_by UUID REFERENCES auth.users(id),
  deleted_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- 9. TRANSACTIONS (Actual cash/bank movements)
CREATE TABLE IF NOT EXISTS public.transactions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  family_id UUID NOT NULL REFERENCES public.families(id) ON DELETE CASCADE,
  type TEXT NOT NULL CHECK (type IN ('income', 'expense', 'transfer', 'loan_repayment')),
  scope TEXT NOT NULL CHECK (scope IN ('business', 'family')),
  category_slug TEXT NOT NULL,
  amount NUMERIC(14, 2) NOT NULL CHECK (amount > 0),
  tx_date DATE NOT NULL,
  payment_mode TEXT NOT NULL CHECK (payment_mode IN ('cash', 'bank', 'upi', 'other')),
  account_id UUID REFERENCES public.accounts(id) ON DELETE SET NULL,
  target_account_id UUID REFERENCES public.accounts(id) ON DELETE SET NULL,
  trip_id UUID REFERENCES public.trips(id) ON DELETE SET NULL,
  customer_id UUID REFERENCES public.customers(id) ON DELETE SET NULL,
  loan_id UUID,
  description TEXT NOT NULL DEFAULT '',
  attachment_url TEXT,
  added_by_name TEXT,
  is_duplicate_override BOOLEAN NOT NULL DEFAULT false,
  principal_part NUMERIC(14, 2) NOT NULL DEFAULT 0,
  interest_part NUMERIC(14, 2) NOT NULL DEFAULT 0,
  version INT NOT NULL DEFAULT 1,
  created_by UUID REFERENCES auth.users(id),
  updated_by UUID REFERENCES auth.users(id),
  deleted_at TIMESTAMPTZ,
  deleted_by UUID REFERENCES auth.users(id),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- 10. DIESEL LOGS
CREATE TABLE IF NOT EXISTS public.diesel_logs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  family_id UUID NOT NULL REFERENCES public.families(id) ON DELETE CASCADE,
  log_date DATE NOT NULL,
  litres NUMERIC(10, 2) NOT NULL CHECK (litres > 0),
  rate_per_litre NUMERIC(10, 2) NOT NULL CHECK (rate_per_litre > 0),
  total_amount NUMERIC(14, 2) NOT NULL CHECK (total_amount > 0),
  odometer NUMERIC(12, 2) NOT NULL CHECK (odometer >= 0),
  fuel_station TEXT,
  account_id UUID REFERENCES public.accounts(id) ON DELETE SET NULL,
  payment_mode TEXT NOT NULL DEFAULT 'cash' CHECK (payment_mode IN ('cash', 'bank', 'upi', 'other')),
  trip_id UUID REFERENCES public.trips(id) ON DELETE SET NULL,
  notes TEXT,
  created_by UUID REFERENCES auth.users(id),
  deleted_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- 11. MAINTENANCE LOGS (incl. tyre & battery history)
CREATE TABLE IF NOT EXISTS public.maintenance_logs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  family_id UUID NOT NULL REFERENCES public.families(id) ON DELETE CASCADE,
  service_date DATE NOT NULL,
  maintenance_type TEXT NOT NULL CHECK (maintenance_type IN ('service', 'tyre', 'battery', 'repair', 'insurance', 'road_tax', 'permit', 'other')),
  garage TEXT,
  amount NUMERIC(14, 2) NOT NULL CHECK (amount >= 0),
  odometer NUMERIC(12, 2) NOT NULL DEFAULT 0,
  next_service_date DATE,
  next_service_odometer NUMERIC(12, 2),
  description TEXT,
  account_id UUID REFERENCES public.accounts(id) ON DELETE SET NULL,
  payment_mode TEXT NOT NULL DEFAULT 'cash' CHECK (payment_mode IN ('cash', 'bank', 'upi', 'other')),
  created_by UUID REFERENCES auth.users(id),
  deleted_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- 12. LOANS (Borrowed and Lent)
CREATE TABLE IF NOT EXISTS public.loans (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  family_id UUID NOT NULL REFERENCES public.families(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  lender_or_borrower TEXT NOT NULL,
  direction TEXT NOT NULL CHECK (direction IN ('borrowed', 'lent')),
  scope TEXT NOT NULL CHECK (scope IN ('business', 'family')),
  principal_amount NUMERIC(14, 2) NOT NULL CHECK (principal_amount > 0),
  interest_rate_annual NUMERIC(6, 2) NOT NULL DEFAULT 0 CHECK (interest_rate_annual >= 0),
  tenure_months INT NOT NULL DEFAULT 12 CHECK (tenure_months > 0),
  emi_amount NUMERIC(14, 2) NOT NULL DEFAULT 0 CHECK (emi_amount >= 0),
  start_date DATE NOT NULL,
  next_due_date DATE,
  outstanding_principal NUMERIC(14, 2) NOT NULL CHECK (outstanding_principal >= 0),
  status TEXT NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'closed')),
  notes TEXT,
  created_by UUID REFERENCES auth.users(id),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- 13. LOAN PAYMENTS (Principal vs Interest split!)
CREATE TABLE IF NOT EXISTS public.loan_payments (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  family_id UUID NOT NULL REFERENCES public.families(id) ON DELETE CASCADE,
  loan_id UUID NOT NULL REFERENCES public.loans(id) ON DELETE CASCADE,
  payment_date DATE NOT NULL,
  total_amount NUMERIC(14, 2) NOT NULL CHECK (total_amount > 0),
  principal_amount NUMERIC(14, 2) NOT NULL DEFAULT 0 CHECK (principal_amount >= 0),
  interest_amount NUMERIC(14, 2) NOT NULL DEFAULT 0 CHECK (interest_amount >= 0),
  account_id UUID REFERENCES public.accounts(id) ON DELETE SET NULL,
  payment_mode TEXT NOT NULL DEFAULT 'bank' CHECK (payment_mode IN ('cash', 'bank', 'upi', 'other')),
  notes TEXT,
  created_by UUID REFERENCES auth.users(id),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  CHECK (principal_amount + interest_amount = total_amount)
);

-- 14. BUDGETS (Monthly family/business category limits)
CREATE TABLE IF NOT EXISTS public.budgets (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  family_id UUID NOT NULL REFERENCES public.families(id) ON DELETE CASCADE,
  month_key TEXT NOT NULL, -- YYYY-MM
  scope TEXT NOT NULL CHECK (scope IN ('business', 'family')),
  category_slug TEXT NOT NULL,
  limit_amount NUMERIC(14, 2) NOT NULL CHECK (limit_amount >= 0),
  created_by UUID REFERENCES auth.users(id),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (family_id, month_key, scope, category_slug)
);

-- 15. SAVINGS GOALS
CREATE TABLE IF NOT EXISTS public.savings_goals (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  family_id UUID NOT NULL REFERENCES public.families(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  target_amount NUMERIC(14, 2) NOT NULL CHECK (target_amount > 0),
  current_amount NUMERIC(14, 2) NOT NULL DEFAULT 0 CHECK (current_amount >= 0),
  target_date DATE,
  notes TEXT,
  created_by UUID REFERENCES auth.users(id),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- 16. VEHICLE DOCUMENTS (Insurance, Fitness, Permit, Road Tax expiry reminders)
CREATE TABLE IF NOT EXISTS public.vehicle_documents (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  family_id UUID NOT NULL REFERENCES public.families(id) ON DELETE CASCADE,
  doc_type TEXT NOT NULL CHECK (doc_type IN ('insurance', 'fitness', 'permit', 'road_tax', 'pollution', 'rc', 'other')),
  document_number TEXT,
  provider TEXT,
  issue_date DATE,
  expiry_date DATE NOT NULL,
  amount_paid NUMERIC(14, 2) NOT NULL DEFAULT 0,
  reminder_days INT NOT NULL DEFAULT 30,
  attachment_url TEXT,
  notes TEXT,
  created_by UUID REFERENCES auth.users(id),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- 17. AUDIT LOGS (Complete trail for creates, edits, soft deletes)
CREATE TABLE IF NOT EXISTS public.audit_logs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  family_id UUID NOT NULL REFERENCES public.families(id) ON DELETE CASCADE,
  entity_type TEXT NOT NULL,
  entity_id UUID,
  action TEXT NOT NULL CHECK (action IN ('create', 'update', 'delete', 'transfer', 'payment', 'role_change')),
  summary TEXT NOT NULL,
  old_data JSONB,
  new_data JSONB,
  performed_by UUID REFERENCES auth.users(id),
  performed_by_name TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- 18. NOTIFICATIONS
CREATE TABLE IF NOT EXISTS public.notifications (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  family_id UUID NOT NULL REFERENCES public.families(id) ON DELETE CASCADE,
  user_id UUID REFERENCES auth.users(id) ON DELETE CASCADE,
  title_en TEXT NOT NULL,
  title_ta TEXT NOT NULL,
  message_en TEXT NOT NULL,
  message_ta TEXT NOT NULL,
  severity TEXT NOT NULL DEFAULT 'info' CHECK (severity IN ('info', 'warning', 'danger', 'success')),
  is_read BOOLEAN NOT NULL DEFAULT false,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- Foreign key link from transactions.loan_id
ALTER TABLE public.transactions
  ADD CONSTRAINT fk_transactions_loan
  FOREIGN KEY (loan_id) REFERENCES public.loans(id) ON DELETE SET NULL;

-- INDEXES
CREATE INDEX IF NOT EXISTS idx_family_members_family ON public.family_members(family_id);
CREATE INDEX IF NOT EXISTS idx_family_members_user ON public.family_members(user_id);
CREATE INDEX IF NOT EXISTS idx_accounts_family ON public.accounts(family_id);
CREATE INDEX IF NOT EXISTS idx_customers_family ON public.customers(family_id) WHERE deleted_at IS NULL;
CREATE INDEX IF NOT EXISTS idx_trips_family_date ON public.trips(family_id, trip_date DESC) WHERE deleted_at IS NULL;
CREATE INDEX IF NOT EXISTS idx_trip_payments_trip ON public.trip_payments(trip_id) WHERE deleted_at IS NULL;
CREATE INDEX IF NOT EXISTS idx_transactions_family_date ON public.transactions(family_id, tx_date DESC) WHERE deleted_at IS NULL;
CREATE INDEX IF NOT EXISTS idx_transactions_scope ON public.transactions(family_id, scope, type) WHERE deleted_at IS NULL;
CREATE INDEX IF NOT EXISTS idx_diesel_logs_family_date ON public.diesel_logs(family_id, log_date DESC) WHERE deleted_at IS NULL;
CREATE INDEX IF NOT EXISTS idx_maintenance_logs_family_date ON public.maintenance_logs(family_id, service_date DESC) WHERE deleted_at IS NULL;
CREATE INDEX IF NOT EXISTS idx_loans_family ON public.loans(family_id);
CREATE INDEX IF NOT EXISTS idx_loan_payments_loan ON public.loan_payments(loan_id);
CREATE INDEX IF NOT EXISTS idx_vehicle_docs_expiry ON public.vehicle_documents(family_id, expiry_date);
CREATE INDEX IF NOT EXISTS idx_audit_logs_family_created ON public.audit_logs(family_id, created_at DESC);
