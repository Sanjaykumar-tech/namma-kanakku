import type {
  Account,
  AppDataState,
  AuditLog,
  Budget,
  Customer,
  DieselLog,
  Family,
  FamilyMember,
  Loan,
  LoanPayment,
  MaintenanceLog,
  SavingsGoal,
  Transaction,
  Trip,
  TripPayment,
  VehicleDocument,
} from '../types';
import type {
  DbAccount,
  DbAuditLog,
  DbBudget,
  DbCustomer,
  DbDieselLog,
  DbFamily,
  DbFamilyMember,
  DbLoan,
  DbLoanPayment,
  DbMaintenanceLog,
  DbSavingsGoal,
  DbTransaction,
  DbTrip,
  DbTripPayment,
  DbVehicleDocument,
} from '../types/database';
import { getSupabaseClient } from './supabase';

export interface CloudWorkspaceResult {
  hasFamily: boolean;
  familyId?: string;
  inviteCode?: string | null;
  role?: FamilyMember['role'];
  data?: AppDataState;
  schemaError?: string;
}

function num(v: number | string | null | undefined): number {
  const n = typeof v === 'string' ? parseFloat(v) : Number(v ?? 0);
  return Number.isFinite(n) ? n : 0;
}

function mapFamily(f: DbFamily): Family {
  return {
    id: f.id,
    name: f.name,
    ownerId: f.owner_id,
    vehicleNumber: f.vehicle_number ?? 'TN 00 AA 0000',
    vehicleName: f.vehicle_name ?? 'Own Lorry',
    currency: 'INR',
    timezone: 'Asia/Kolkata',
    isDemo: Boolean(f.is_demo),
  };
}

function mapMember(m: DbFamilyMember): FamilyMember {
  return {
    id: m.id,
    familyId: m.family_id,
    userId: m.user_id ?? undefined,
    displayName: m.display_name,
    email: m.email ?? undefined,
    phone: m.phone ?? undefined,
    role: m.role,
    status: m.status,
    canViewBusiness: m.can_view_business,
    canViewFamily: m.can_view_family,
    canEditTransactions: m.can_edit_transactions,
    createdAt: m.created_at,
  };
}

function mapAccount(a: DbAccount): Account {
  return {
    id: a.id,
    familyId: a.family_id,
    name: a.name,
    scope: a.scope,
    accountType: a.account_type,
    openingBalance: num(a.opening_balance),
    bankName: a.bank_name ?? undefined,
    accountLast4: a.account_last4 ?? undefined,
    isActive: a.is_active,
    createdAt: a.created_at,
  };
}

function mapCustomer(c: DbCustomer): Customer {
  return {
    id: c.id,
    familyId: c.family_id,
    name: c.name,
    phone: c.phone ?? '',
    address: c.address ?? '',
    notes: c.notes ?? undefined,
    createdAt: c.created_at,
    deletedAt: c.deleted_at,
  };
}

function mapTrip(t: DbTrip): Trip {
  return {
    id: t.id,
    familyId: t.family_id,
    tripCode: t.trip_code,
    tripDate: t.trip_date,
    customerId: t.customer_id ?? undefined,
    customerName: t.customer_name,
    startLocation: t.start_location,
    destination: t.destination,
    freightAmount: num(t.freight_amount),
    startOdometer: num(t.start_odometer),
    endOdometer: num(t.end_odometer),
    dieselLitres: num(t.diesel_litres),
    dieselAmount: num(t.diesel_amount),
    tollAmount: num(t.toll_amount),
    loadingAmount: num(t.loading_amount),
    driverBata: num(t.driver_bata),
    otherExpenses: num(t.other_expenses),
    status: t.status,
    notes: t.notes ?? undefined,
    version: t.version,
    createdByName: 'Family',
    createdAt: t.created_at,
    updatedAt: t.updated_at,
    deletedAt: t.deleted_at,
  };
}

function mapTripPayment(p: DbTripPayment): TripPayment {
  return {
    id: p.id,
    familyId: p.family_id,
    tripId: p.trip_id,
    customerId: p.customer_id ?? undefined,
    paymentDate: p.payment_date,
    amount: num(p.amount),
    paymentMode: p.payment_mode,
    accountId: p.account_id ?? '',
    isAdvance: p.is_advance,
    receiptNo: p.receipt_no ?? '',
    notes: p.notes ?? undefined,
    createdByName: 'Family',
    createdAt: p.created_at,
    deletedAt: p.deleted_at,
  };
}

function mapTransaction(tx: DbTransaction): Transaction {
  return {
    id: tx.id,
    familyId: tx.family_id,
    type: tx.type,
    scope: tx.scope,
    categorySlug: tx.category_slug,
    amount: num(tx.amount),
    txDate: tx.tx_date,
    paymentMode: tx.payment_mode,
    accountId: tx.account_id ?? '',
    targetAccountId: tx.target_account_id ?? undefined,
    tripId: tx.trip_id ?? undefined,
    customerId: tx.customer_id ?? undefined,
    loanId: tx.loan_id ?? undefined,
    description: tx.description,
    attachmentUrl: tx.attachment_url ?? undefined,
    addedByName: tx.added_by_name ?? 'Family',
    principalPart: num(tx.principal_part),
    interestPart: num(tx.interest_part),
    version: tx.version,
    createdAt: tx.created_at,
    updatedAt: tx.updated_at,
    deletedAt: tx.deleted_at,
  };
}

function mapDiesel(d: DbDieselLog): DieselLog {
  return {
    id: d.id,
    familyId: d.family_id,
    logDate: d.log_date,
    litres: num(d.litres),
    ratePerLitre: num(d.rate_per_litre),
    totalAmount: num(d.total_amount),
    odometer: num(d.odometer),
    fuelStation: d.fuel_station ?? '',
    accountId: d.account_id ?? '',
    paymentMode: d.payment_mode,
    tripId: d.trip_id ?? undefined,
    notes: d.notes ?? undefined,
    createdByName: 'Family',
    createdAt: d.created_at,
    deletedAt: d.deleted_at,
  };
}

function mapMaintenance(m: DbMaintenanceLog): MaintenanceLog {
  return {
    id: m.id,
    familyId: m.family_id,
    serviceDate: m.service_date,
    maintenanceType: m.maintenance_type,
    garage: m.garage ?? '',
    amount: num(m.amount),
    odometer: num(m.odometer),
    nextServiceDate: m.next_service_date ?? undefined,
    nextServiceOdometer: m.next_service_odometer !== null ? num(m.next_service_odometer) : undefined,
    description: m.description ?? '',
    accountId: m.account_id ?? '',
    paymentMode: m.payment_mode,
    createdByName: 'Family',
    createdAt: m.created_at,
    deletedAt: m.deleted_at,
  };
}

function mapLoan(l: DbLoan): Loan {
  return {
    id: l.id,
    familyId: l.family_id,
    name: l.name,
    lenderOrBorrower: l.lender_or_borrower,
    direction: l.direction,
    scope: l.scope,
    principalAmount: num(l.principal_amount),
    interestRateAnnual: num(l.interest_rate_annual),
    tenureMonths: l.tenure_months,
    emiAmount: num(l.emi_amount),
    startDate: l.start_date,
    nextDueDate: l.next_due_date ?? undefined,
    notes: l.notes ?? undefined,
    createdAt: l.created_at,
  };
}

function mapLoanPayment(lp: DbLoanPayment): LoanPayment {
  return {
    id: lp.id,
    familyId: lp.family_id,
    loanId: lp.loan_id,
    paymentDate: lp.payment_date,
    totalAmount: num(lp.total_amount),
    principalAmount: num(lp.principal_amount),
    interestAmount: num(lp.interest_amount),
    accountId: lp.account_id ?? '',
    paymentMode: lp.payment_mode,
    notes: lp.notes ?? undefined,
    createdByName: 'Family',
    createdAt: lp.created_at,
  };
}

function mapBudget(b: DbBudget): Budget {
  return {
    id: b.id,
    familyId: b.family_id,
    monthKey: b.month_key,
    scope: b.scope,
    categorySlug: b.category_slug,
    limitAmount: num(b.limit_amount),
  };
}

function mapSavingsGoal(s: DbSavingsGoal): SavingsGoal {
  return {
    id: s.id,
    familyId: s.family_id,
    name: s.name,
    targetAmount: num(s.target_amount),
    currentAmount: num(s.current_amount),
    targetDate: s.target_date ?? undefined,
    notes: s.notes ?? undefined,
  };
}

function mapVehicleDoc(d: DbVehicleDocument): VehicleDocument {
  return {
    id: d.id,
    familyId: d.family_id,
    docType: d.doc_type,
    documentNumber: d.document_number ?? '',
    provider: d.provider ?? '',
    issueDate: d.issue_date ?? undefined,
    expiryDate: d.expiry_date,
    amountPaid: num(d.amount_paid),
    reminderDays: d.reminder_days,
    notes: d.notes ?? undefined,
  };
}

function mapAudit(a: DbAuditLog): AuditLog {
  return {
    id: a.id,
    familyId: a.family_id,
    entityType: a.entity_type,
    entityId: a.entity_id ?? undefined,
    action: a.action,
    summary: a.summary,
    performedByName: a.performed_by_name ?? 'Family',
    createdAt: a.created_at,
  };
}

/**
 * Loads the authenticated user's family workspace and all financial records from Supabase.
 */
export async function fetchCloudWorkspace(userId: string): Promise<CloudWorkspaceResult> {
  const sb = getSupabaseClient();
  if (!sb) return { hasFamily: false, schemaError: 'Supabase not configured.' };

  const { data: membership, error: memErr } = await sb
    .from('family_members')
    .select('family_id, role, status')
    .eq('user_id', userId)
    .eq('status', 'active')
    .order('created_at', { ascending: true })
    .limit(1)
    .maybeSingle();

  if (memErr) {
    return {
      hasFamily: false,
      schemaError: memErr.message || 'Database tables not ready. Run SQL migrations in Supabase SQL Editor.',
    };
  }

  if (!membership?.family_id) {
    return { hasFamily: false };
  }

  const familyId = membership.family_id as string;

  const [
    famRes,
    membersRes,
    accRes,
    custRes,
    tripRes,
    tpRes,
    txRes,
    dieselRes,
    maintRes,
    loanRes,
    lpRes,
    budRes,
    goalRes,
    docRes,
    audRes,
  ] = await Promise.all([
    sb.from('families').select('*').eq('id', familyId).single(),
    sb.from('family_members').select('*').eq('family_id', familyId).order('created_at'),
    sb.from('accounts').select('*').eq('family_id', familyId).order('created_at'),
    sb.from('customers').select('*').eq('family_id', familyId).order('created_at', { ascending: false }),
    sb.from('trips').select('*').eq('family_id', familyId).order('trip_date', { ascending: false }),
    sb.from('trip_payments').select('*').eq('family_id', familyId).order('payment_date', { ascending: false }),
    sb.from('transactions').select('*').eq('family_id', familyId).order('tx_date', { ascending: false }),
    sb.from('diesel_logs').select('*').eq('family_id', familyId).order('log_date', { ascending: false }),
    sb.from('maintenance_logs').select('*').eq('family_id', familyId).order('service_date', { ascending: false }),
    sb.from('loans').select('*').eq('family_id', familyId).order('created_at', { ascending: false }),
    sb.from('loan_payments').select('*').eq('family_id', familyId).order('payment_date', { ascending: false }),
    sb.from('budgets').select('*').eq('family_id', familyId),
    sb.from('savings_goals').select('*').eq('family_id', familyId),
    sb.from('vehicle_documents').select('*').eq('family_id', familyId).order('expiry_date'),
    sb.from('audit_logs').select('*').eq('family_id', familyId).order('created_at', { ascending: false }).limit(100),
  ]);

  if (famRes.error || !famRes.data) {
    return { hasFamily: false, schemaError: famRes.error?.message };
  }

  const dbFam = famRes.data as DbFamily;

  return {
    hasFamily: true,
    familyId,
    inviteCode: dbFam.invite_code,
    role: membership.role as FamilyMember['role'],
    data: {
      family: mapFamily(dbFam),
      members: ((membersRes.data ?? []) as DbFamilyMember[]).map(mapMember),
      accounts: ((accRes.data ?? []) as DbAccount[]).map(mapAccount),
      customers: ((custRes.data ?? []) as DbCustomer[]).map(mapCustomer),
      trips: ((tripRes.data ?? []) as DbTrip[]).map(mapTrip),
      tripPayments: ((tpRes.data ?? []) as DbTripPayment[]).map(mapTripPayment),
      transactions: ((txRes.data ?? []) as DbTransaction[]).map(mapTransaction),
      dieselLogs: ((dieselRes.data ?? []) as DbDieselLog[]).map(mapDiesel),
      maintenanceLogs: ((maintRes.data ?? []) as DbMaintenanceLog[]).map(mapMaintenance),
      loans: ((loanRes.data ?? []) as DbLoan[]).map(mapLoan),
      loanPayments: ((lpRes.data ?? []) as DbLoanPayment[]).map(mapLoanPayment),
      budgets: ((budRes.data ?? []) as DbBudget[]).map(mapBudget),
      savingsGoals: ((goalRes.data ?? []) as DbSavingsGoal[]).map(mapSavingsGoal),
      vehicleDocuments: ((docRes.data ?? []) as DbVehicleDocument[]).map(mapVehicleDoc),
      auditLogs: ((audRes.data ?? []) as DbAuditLog[]).map(mapAudit),
    },
  };
}

/**
 * Subscribe to real-time PostgreSQL changes for a family so all devices stay in sync.
 */
export function subscribeToFamilyRealtime(familyId: string, onChange: () => void): () => void {
  const sb = getSupabaseClient();
  if (!sb) return () => {};

  const channel = sb
    .channel(`namma-kanakku-${familyId}`)
    .on(
      'postgres_changes',
      { event: '*', schema: 'public', filter: `family_id=eq.${familyId}` },
      () => onChange()
    )
    .subscribe();

  return () => {
    sb.removeChannel(channel);
  };
}
