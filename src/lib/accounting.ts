import type {
  Account,
  Customer,
  DieselLog,
  Loan,
  LoanPayment,
  Transaction,
  Trip,
  TripPayment,
  TripStatus,
} from '../types';

/**
 * Exact paise-level arithmetic helpers to eliminate floating-point drift.
 */
export function toPaise(amount: number): number {
  return Math.round((Number.isFinite(amount) ? amount : 0) * 100);
}

export function fromPaise(paise: number): number {
  return Math.round(paise) / 100;
}

export function addMoney(...values: number[]): number {
  const sum = values.reduce((acc, v) => acc + toPaise(v), 0);
  return fromPaise(sum);
}

export function subMoney(a: number, b: number): number {
  return fromPaise(toPaise(a) - toPaise(b));
}

export function roundMoney(v: number): number {
  return fromPaise(toPaise(v));
}

/**
 * Trip calculations
 * Accounting Rules:
 * - Distance = max(endOdometer - startOdometer, 0)
 * - Trip Cost = diesel + toll + loading/unloading + driver bata + other expenses
 * - Estimated Trip Profit = freightAmount - tripCost
 * - Received = SUM(trip_payments for trip) — advance is stored as a trip_payment with isAdvance=true,
 *   so advance is NEVER double-counted as additional income.
 * - Pending = max(freightAmount - received, 0)
 */
export interface TripMetrics {
  distanceKm: number;
  tripCost: number;
  estimatedProfit: number;
  totalReceived: number;
  pendingBalance: number;
  computedStatus: TripStatus;
}

export function calculateTripMetrics(trip: Trip, tripPayments: TripPayment[]): TripMetrics {
  const distanceKm = Math.max(roundMoney(trip.endOdometer - trip.startOdometer), 0);
  const tripCost = addMoney(
    trip.dieselAmount,
    trip.tollAmount,
    trip.loadingAmount,
    trip.driverBata,
    trip.otherExpenses
  );
  const estimatedProfit = subMoney(trip.freightAmount, tripCost);

  const activePayments = tripPayments.filter(
    (p) => p.tripId === trip.id && !p.deletedAt
  );
  const totalReceived = activePayments.reduce(
    (acc, p) => addMoney(acc, p.amount),
    0
  );
  const pendingBalance = Math.max(subMoney(trip.freightAmount, totalReceived), 0);

  let computedStatus: TripStatus = trip.status;
  if (totalReceived >= trip.freightAmount && trip.freightAmount > 0) {
    computedStatus = 'paid';
  } else if (totalReceived > 0 && pendingBalance > 0) {
    computedStatus = 'partially_paid';
  }

  return {
    distanceKm,
    tripCost,
    estimatedProfit,
    totalReceived,
    pendingBalance,
    computedStatus,
  };
}

/**
 * Customer Ledger Balance
 * Pending invoices are receivables, NOT cash received.
 */
export interface CustomerLedgerSummary {
  customerId: string;
  customerName: string;
  totalBilled: number;
  totalReceived: number;
  pendingBalance: number;
  tripCount: number;
}

export function calculateCustomerLedger(
  customer: Customer,
  trips: Trip[],
  tripPayments: TripPayment[]
): CustomerLedgerSummary {
  const customerTrips = trips.filter(
    (t) =>
      !t.deletedAt &&
      (t.customerId === customer.id ||
        t.customerName.trim().toLowerCase() === customer.name.trim().toLowerCase())
  );
  const tripIds = new Set(customerTrips.map((t) => t.id));
  const totalBilled = customerTrips.reduce(
    (acc, t) => addMoney(acc, t.freightAmount),
    0
  );
  const totalReceived = tripPayments
    .filter((p) => !p.deletedAt && tripIds.has(p.tripId))
    .reduce((acc, p) => addMoney(acc, p.amount), 0);
  const pendingBalance = Math.max(subMoney(totalBilled, totalReceived), 0);

  return {
    customerId: customer.id,
    customerName: customer.name,
    totalBilled,
    totalReceived,
    pendingBalance,
    tripCount: customerTrips.length,
  };
}

/**
 * Account balance calculation strictly from ACTUAL cash/bank movements:
 * - Opening balance
 * - + income into account
 * - - expense from account
 * - - loan_repayment out (for borrowed) / + loan_repayment in (for lent)
 * - Transfers: - amount from source account, + amount to target account (NEVER income/expense)
 * Soft-deleted transactions are excluded.
 */
export function calculateAccountBalance(
  account: Account,
  transactions: Transaction[],
  loans: Loan[] = []
): number {
  let balancePaise = toPaise(account.openingBalance);
  const loanMap = new Map(loans.map((l) => [l.id, l]));

  for (const tx of transactions) {
    if (tx.deletedAt) continue;
    const amt = toPaise(tx.amount);

    if (tx.type === 'income' && tx.accountId === account.id) {
      balancePaise += amt;
    } else if (tx.type === 'expense' && tx.accountId === account.id) {
      balancePaise -= amt;
    } else if (tx.type === 'transfer') {
      if (tx.accountId === account.id) balancePaise -= amt;
      if (tx.targetAccountId === account.id) balancePaise += amt;
    } else if (tx.type === 'loan_repayment' && tx.accountId === account.id) {
      const loan = tx.loanId ? loanMap.get(tx.loanId) : undefined;
      if (loan?.direction === 'lent') {
        balancePaise += amt;
      } else {
        balancePaise -= amt;
      }
    }
  }

  return fromPaise(balancePaise);
}

/**
 * Period Summary implementing strict accounting rules:
 * 1. Business income != family income.
 * 2. Transfers are EXCLUDED from both income and expense.
 * 3. Loan principal repayment is NOT an ordinary expense; ONLY interestPart is an expense!
 * 4. Soft-deleted records are excluded.
 */
export interface ScopeFinancialSummary {
  income: number;
  expense: number; // includes ordinary expenses + loan interest only
  interestPaid: number;
  principalRepaid: number;
  transfersIn: number;
  transfersOut: number;
  netOperatingProfit: number;
}

export function calculateScopeSummary(
  transactions: Transaction[],
  scope: 'business' | 'family',
  accounts: Account[],
  dateFrom?: string,
  dateTo?: string
): ScopeFinancialSummary {
  const scopeAccountIds = new Set(
    accounts.filter((a) => a.scope === scope).map((a) => a.id)
  );

  let income = 0;
  let expense = 0;
  let interestPaid = 0;
  let principalRepaid = 0;
  let transfersIn = 0;
  let transfersOut = 0;

  for (const tx of transactions) {
    if (tx.deletedAt) continue;
    if (dateFrom && tx.txDate < dateFrom) continue;
    if (dateTo && tx.txDate > dateTo) continue;

    if (tx.type === 'transfer') {
      if (scopeAccountIds.has(tx.accountId) && !scopeAccountIds.has(tx.targetAccountId ?? '')) {
        transfersOut = addMoney(transfersOut, tx.amount);
      } else if (!scopeAccountIds.has(tx.accountId) && scopeAccountIds.has(tx.targetAccountId ?? '')) {
        transfersIn = addMoney(transfersIn, tx.amount);
      }
      continue; // Transfers NEVER affect income or expense
    }

    if (tx.scope !== scope) continue;

    if (tx.type === 'income') {
      income = addMoney(income, tx.amount);
    } else if (tx.type === 'expense') {
      expense = addMoney(expense, tx.amount);
    } else if (tx.type === 'loan_repayment') {
      // ONLY interest is counted as expense; principal repayment reduces liability
      const interest = tx.interestPart ?? 0;
      const principal = tx.principalPart ?? 0;
      interestPaid = addMoney(interestPaid, interest);
      principalRepaid = addMoney(principalRepaid, principal);
      expense = addMoney(expense, interest);
    }
  }

  return {
    income,
    expense,
    interestPaid,
    principalRepaid,
    transfersIn,
    transfersOut,
    netOperatingProfit: subMoney(income, expense),
  };
}

/**
 * Diesel mileage calculator (km per litre)
 * Sorts logs by odometer ascending and calculates weighted average across consecutive fills.
 */
export interface MileageStats {
  totalLitres: number;
  totalSpent: number;
  totalDistanceKm: number;
  avgMileageKmPerLitre: number;
  avgRatePerLitre: number;
  segments: Array<{
    logId: string;
    logDate: string;
    odometer: number;
    distanceKm: number;
    litres: number;
    mileage: number;
  }>;
}

export function calculateDieselMileage(logs: DieselLog[]): MileageStats {
  const active = logs
    .filter((l) => !l.deletedAt)
    .slice()
    .sort((a, b) => a.odometer - b.odometer || a.logDate.localeCompare(b.logDate));

  const totalLitres = active.reduce((acc, l) => roundMoney(acc + l.litres), 0);
  const totalSpent = active.reduce((acc, l) => addMoney(acc, l.totalAmount), 0);
  const avgRatePerLitre = totalLitres > 0 ? roundMoney(totalSpent / totalLitres) : 0;

  let totalDistanceKm = 0;
  let litresForDistance = 0;
  const segments: MileageStats['segments'] = [];

  for (let i = 1; i < active.length; i++) {
    const prev = active[i - 1];
    const curr = active[i];
    const dist = Math.max(roundMoney(curr.odometer - prev.odometer), 0);
    if (dist > 0 && curr.litres > 0) {
      totalDistanceKm = roundMoney(totalDistanceKm + dist);
      litresForDistance = roundMoney(litresForDistance + curr.litres);
      segments.push({
        logId: curr.id,
        logDate: curr.logDate,
        odometer: curr.odometer,
        distanceKm: dist,
        litres: curr.litres,
        mileage: roundMoney(dist / curr.litres),
      });
    }
  }

  return {
    totalLitres,
    totalSpent,
    totalDistanceKm,
    avgMileageKmPerLitre:
      litresForDistance > 0 ? roundMoney(totalDistanceKm / litresForDistance) : 0,
    avgRatePerLitre,
    segments,
  };
}

/**
 * Loan outstanding balance & EMI calculation
 */
export function calculateLoanOutstanding(loan: Loan, loanPayments: LoanPayment[]): number {
  const repaidPrincipal = loanPayments
    .filter((p) => p.loanId === loan.id)
    .reduce((acc, p) => addMoney(acc, p.principalAmount), 0);
  return Math.max(subMoney(loan.principalAmount, repaidPrincipal), 0);
}

export function calculateEMI(
  principal: number,
  annualRatePercent: number,
  tenureMonths: number
): number {
  if (principal <= 0 || tenureMonths <= 0) return 0;
  const r = annualRatePercent / 12 / 100;
  if (r === 0) return roundMoney(principal / tenureMonths);
  const factor = Math.pow(1 + r, tenureMonths);
  return roundMoney((principal * r * factor) / (factor - 1));
}

export interface EmiScheduleRow {
  month: number;
  emi: number;
  principal: number;
  interest: number;
  remainingBalance: number;
}

export function generateEmiSchedule(
  principal: number,
  annualRatePercent: number,
  tenureMonths: number
): EmiScheduleRow[] {
  const emi = calculateEMI(principal, annualRatePercent, tenureMonths);
  const r = annualRatePercent / 12 / 100;
  let balance = principal;
  const rows: EmiScheduleRow[] = [];

  for (let m = 1; m <= tenureMonths && balance > 0.01; m++) {
    const interest = roundMoney(balance * r);
    const principalPart = m === tenureMonths ? balance : Math.min(subMoney(emi, interest), balance);
    balance = Math.max(subMoney(balance, principalPart), 0);
    rows.push({
      month: m,
      emi: addMoney(principalPart, interest),
      principal: principalPart,
      interest,
      remainingBalance: balance,
    });
  }

  return rows;
}

/**
 * Duplicate transaction detector
 * Warns if a similar non-deleted transaction exists on the same date with same amount & category & scope.
 */
export function findPotentialDuplicate(
  candidate: {
    txDate: string;
    amount: number;
    categorySlug: string;
    scope: 'business' | 'family';
    type: string;
  },
  existing: Transaction[],
  excludeId?: string
): Transaction | undefined {
  return existing.find(
    (tx) =>
      !tx.deletedAt &&
      tx.id !== excludeId &&
      tx.txDate === candidate.txDate &&
      toPaise(tx.amount) === toPaise(candidate.amount) &&
      tx.categorySlug === candidate.categorySlug &&
      tx.scope === candidate.scope &&
      tx.type === candidate.type
  );
}
