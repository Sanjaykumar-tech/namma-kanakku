export type Language = 'en' | 'ta';
export type AccountScope = 'business' | 'family';
export type AccountType = 'cash' | 'bank' | 'upi' | 'other';
export type PaymentMode = 'cash' | 'bank' | 'upi' | 'other';
export type TransactionType = 'income' | 'expense' | 'transfer' | 'loan_repayment';
export type TripStatus = 'draft' | 'in_progress' | 'completed' | 'partially_paid' | 'paid';
export type MemberRole = 'owner' | 'admin' | 'member' | 'viewer';
export type MaintenanceType = 'service' | 'tyre' | 'battery' | 'repair' | 'insurance' | 'road_tax' | 'permit' | 'other';
export type VehicleDocType = 'insurance' | 'fitness' | 'permit' | 'road_tax' | 'pollution' | 'rc' | 'other';

export interface Profile {
  id: string;
  fullName: string;
  phone?: string;
  email?: string;
  preferredLanguage: Language;
}

export interface Family {
  id: string;
  name: string;
  ownerId: string;
  vehicleNumber: string;
  vehicleName: string;
  currency: 'INR';
  timezone: 'Asia/Kolkata';
  isDemo: boolean;
}

export interface FamilyMember {
  id: string;
  familyId: string;
  userId?: string;
  displayName: string;
  email?: string;
  phone?: string;
  role: MemberRole;
  status: 'invited' | 'active' | 'revoked';
  canViewBusiness: boolean;
  canViewFamily: boolean;
  canEditTransactions: boolean;
  createdAt: string;
}

export interface Account {
  id: string;
  familyId: string;
  name: string;
  scope: AccountScope;
  accountType: AccountType;
  openingBalance: number;
  bankName?: string;
  accountLast4?: string;
  isActive: boolean;
  createdAt: string;
}

export interface Category {
  slug: string;
  nameEn: string;
  nameTa: string;
  scope: AccountScope | 'both';
  type: 'income' | 'expense';
}

export interface Customer {
  id: string;
  familyId: string;
  name: string;
  phone: string;
  address: string;
  notes?: string;
  createdAt: string;
  deletedAt?: string | null;
}

export interface Trip {
  id: string;
  familyId: string;
  tripCode: string;
  tripDate: string; // YYYY-MM-DD
  customerId?: string;
  customerName: string;
  startLocation: string;
  destination: string;
  freightAmount: number;
  startOdometer: number;
  endOdometer: number;
  dieselLitres: number;
  dieselAmount: number;
  tollAmount: number;
  loadingAmount: number;
  driverBata: number;
  otherExpenses: number;
  status: TripStatus;
  notes?: string;
  attachments?: string[];
  version: number;
  createdByName: string;
  createdAt: string;
  updatedAt: string;
  deletedAt?: string | null;
}

export interface TripPayment {
  id: string;
  familyId: string;
  tripId: string;
  customerId?: string;
  paymentDate: string; // YYYY-MM-DD
  amount: number;
  paymentMode: PaymentMode;
  accountId: string;
  isAdvance: boolean;
  receiptNo: string;
  notes?: string;
  createdByName: string;
  createdAt: string;
  deletedAt?: string | null;
}

export interface Transaction {
  id: string;
  familyId: string;
  type: TransactionType;
  scope: AccountScope;
  categorySlug: string;
  amount: number;
  txDate: string; // YYYY-MM-DD
  paymentMode: PaymentMode;
  accountId: string;
  targetAccountId?: string; // for transfers
  tripId?: string;
  customerId?: string;
  loanId?: string;
  description: string;
  attachmentUrl?: string;
  addedByName: string;
  principalPart?: number; // for loan_repayment
  interestPart?: number; // for loan_repayment
  version: number;
  createdAt: string;
  updatedAt: string;
  deletedAt?: string | null;
}

export interface DieselLog {
  id: string;
  familyId: string;
  logDate: string;
  litres: number;
  ratePerLitre: number;
  totalAmount: number;
  odometer: number;
  fuelStation: string;
  accountId: string;
  paymentMode: PaymentMode;
  tripId?: string;
  notes?: string;
  createdByName: string;
  createdAt: string;
  deletedAt?: string | null;
}

export interface MaintenanceLog {
  id: string;
  familyId: string;
  serviceDate: string;
  maintenanceType: MaintenanceType;
  garage: string;
  amount: number;
  odometer: number;
  nextServiceDate?: string;
  nextServiceOdometer?: number;
  description: string;
  accountId: string;
  paymentMode: PaymentMode;
  createdByName: string;
  createdAt: string;
  deletedAt?: string | null;
}

export interface Loan {
  id: string;
  familyId: string;
  name: string;
  lenderOrBorrower: string;
  direction: 'borrowed' | 'lent';
  scope: AccountScope;
  principalAmount: number;
  interestRateAnnual: number;
  tenureMonths: number;
  emiAmount: number;
  startDate: string;
  nextDueDate?: string;
  notes?: string;
  createdAt: string;
}

export interface LoanPayment {
  id: string;
  familyId: string;
  loanId: string;
  paymentDate: string;
  totalAmount: number;
  principalAmount: number;
  interestAmount: number;
  accountId: string;
  paymentMode: PaymentMode;
  notes?: string;
  createdByName: string;
  createdAt: string;
}

export interface Budget {
  id: string;
  familyId: string;
  monthKey: string; // YYYY-MM
  scope: AccountScope;
  categorySlug: string;
  limitAmount: number;
}

export interface SavingsGoal {
  id: string;
  familyId: string;
  name: string;
  targetAmount: number;
  currentAmount: number;
  targetDate?: string;
  notes?: string;
}

export interface VehicleDocument {
  id: string;
  familyId: string;
  docType: VehicleDocType;
  documentNumber: string;
  provider: string;
  issueDate?: string;
  expiryDate: string;
  amountPaid: number;
  reminderDays: number;
  notes?: string;
}

export interface AuditLog {
  id: string;
  familyId: string;
  entityType: string;
  entityId?: string;
  action: 'create' | 'update' | 'delete' | 'transfer' | 'payment' | 'role_change';
  summary: string;
  performedByName: string;
  createdAt: string;
}

export interface AppDataState {
  family: Family;
  members: FamilyMember[];
  accounts: Account[];
  customers: Customer[];
  trips: Trip[];
  tripPayments: TripPayment[];
  transactions: Transaction[];
  dieselLogs: DieselLog[];
  maintenanceLogs: MaintenanceLog[];
  loans: Loan[];
  loanPayments: LoanPayment[];
  budgets: Budget[];
  savingsGoals: SavingsGoal[];
  vehicleDocuments: VehicleDocument[];
  auditLogs: AuditLog[];
}
