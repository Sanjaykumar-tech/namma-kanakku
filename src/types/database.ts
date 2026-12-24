/**
 * TypeScript definitions matching the NAMMA KANAKKU Supabase PostgreSQL schema.
 * Run migrations in supabase/migrations/001, 002, 003 in your Supabase SQL Editor.
 */

export interface DbProfile {
  id: string;
  full_name: string;
  phone: string | null;
  preferred_language: 'en' | 'ta';
  avatar_url: string | null;
  created_at: string;
  updated_at: string;
}

export interface DbFamily {
  id: string;
  name: string;
  owner_id: string;
  currency: string;
  timezone: string;
  vehicle_number: string | null;
  vehicle_name: string | null;
  invite_code: string | null;
  is_demo: boolean;
  created_at: string;
  updated_at: string;
}

export interface DbFamilyMember {
  id: string;
  family_id: string;
  user_id: string | null;
  display_name: string;
  email: string | null;
  phone: string | null;
  role: 'owner' | 'admin' | 'member' | 'viewer';
  status: 'invited' | 'active' | 'revoked';
  can_view_business: boolean;
  can_view_family: boolean;
  can_edit_transactions: boolean;
  invited_by: string | null;
  created_at: string;
  updated_at: string;
}

export interface DbAccount {
  id: string;
  family_id: string;
  name: string;
  scope: 'business' | 'family';
  account_type: 'cash' | 'bank' | 'upi' | 'other';
  opening_balance: number;
  current_balance: number;
  bank_name: string | null;
  account_last4: string | null;
  is_active: boolean;
  created_by: string | null;
  created_at: string;
  updated_at: string;
}

export interface DbCustomer {
  id: string;
  family_id: string;
  name: string;
  phone: string | null;
  address: string | null;
  notes: string | null;
  created_by: string | null;
  deleted_at: string | null;
  created_at: string;
  updated_at: string;
}

export interface DbTrip {
  id: string;
  family_id: string;
  trip_code: string;
  trip_date: string;
  customer_id: string | null;
  customer_name: string;
  start_location: string;
  destination: string;
  freight_amount: number;
  advance_received: number;
  start_odometer: number;
  end_odometer: number;
  diesel_litres: number;
  diesel_amount: number;
  toll_amount: number;
  loading_amount: number;
  driver_bata: number;
  other_expenses: number;
  status: 'draft' | 'in_progress' | 'completed' | 'partially_paid' | 'paid';
  notes: string | null;
  version: number;
  created_by: string | null;
  deleted_at: string | null;
  created_at: string;
  updated_at: string;
}

export interface DbTripPayment {
  id: string;
  family_id: string;
  trip_id: string;
  customer_id: string | null;
  payment_date: string;
  amount: number;
  payment_mode: 'cash' | 'bank' | 'upi' | 'other';
  account_id: string | null;
  is_advance: boolean;
  receipt_no: string | null;
  notes: string | null;
  created_by: string | null;
  deleted_at: string | null;
  created_at: string;
  updated_at: string;
}

export interface DbTransaction {
  id: string;
  family_id: string;
  type: 'income' | 'expense' | 'transfer' | 'loan_repayment';
  scope: 'business' | 'family';
  category_slug: string;
  amount: number;
  tx_date: string;
  payment_mode: 'cash' | 'bank' | 'upi' | 'other';
  account_id: string | null;
  target_account_id: string | null;
  trip_id: string | null;
  customer_id: string | null;
  loan_id: string | null;
  description: string;
  attachment_url: string | null;
  added_by_name: string | null;
  principal_part: number;
  interest_part: number;
  version: number;
  created_by: string | null;
  deleted_at: string | null;
  created_at: string;
  updated_at: string;
}

export interface DbDieselLog {
  id: string;
  family_id: string;
  log_date: string;
  litres: number;
  rate_per_litre: number;
  total_amount: number;
  odometer: number;
  fuel_station: string | null;
  account_id: string | null;
  payment_mode: 'cash' | 'bank' | 'upi' | 'other';
  trip_id: string | null;
  notes: string | null;
  created_by: string | null;
  deleted_at: string | null;
  created_at: string;
}

export interface DbMaintenanceLog {
  id: string;
  family_id: string;
  service_date: string;
  maintenance_type: 'service' | 'tyre' | 'battery' | 'repair' | 'insurance' | 'road_tax' | 'permit' | 'other';
  garage: string | null;
  amount: number;
  odometer: number;
  next_service_date: string | null;
  next_service_odometer: number | null;
  description: string | null;
  account_id: string | null;
  payment_mode: 'cash' | 'bank' | 'upi' | 'other';
  created_by: string | null;
  deleted_at: string | null;
  created_at: string;
}

export interface DbLoan {
  id: string;
  family_id: string;
  name: string;
  lender_or_borrower: string;
  direction: 'borrowed' | 'lent';
  scope: 'business' | 'family';
  principal_amount: number;
  interest_rate_annual: number;
  tenure_months: number;
  emi_amount: number;
  start_date: string;
  next_due_date: string | null;
  outstanding_principal: number;
  status: 'active' | 'closed';
  notes: string | null;
  created_at: string;
}

export interface DbLoanPayment {
  id: string;
  family_id: string;
  loan_id: string;
  payment_date: string;
  total_amount: number;
  principal_amount: number;
  interest_amount: number;
  account_id: string | null;
  payment_mode: 'cash' | 'bank' | 'upi' | 'other';
  notes: string | null;
  created_at: string;
}

export interface DbBudget {
  id: string;
  family_id: string;
  month_key: string;
  scope: 'business' | 'family';
  category_slug: string;
  limit_amount: number;
}

export interface DbSavingsGoal {
  id: string;
  family_id: string;
  name: string;
  target_amount: number;
  current_amount: number;
  target_date: string | null;
  notes: string | null;
}

export interface DbVehicleDocument {
  id: string;
  family_id: string;
  doc_type: 'insurance' | 'fitness' | 'permit' | 'road_tax' | 'pollution' | 'rc' | 'other';
  document_number: string | null;
  provider: string | null;
  issue_date: string | null;
  expiry_date: string;
  amount_paid: number;
  reminder_days: number;
  notes: string | null;
}

export interface DbAuditLog {
  id: string;
  family_id: string;
  entity_type: string;
  entity_id: string | null;
  action: 'create' | 'update' | 'delete' | 'transfer' | 'payment' | 'role_change';
  summary: string;
  performed_by_name: string | null;
  created_at: string;
}
