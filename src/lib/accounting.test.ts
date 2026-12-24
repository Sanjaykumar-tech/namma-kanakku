import { describe, it, expect } from 'vitest';
import {
  addMoney,
  subMoney,
  calculateTripMetrics,
  calculateCustomerLedger,
  calculateAccountBalance,
  calculateScopeSummary,
  calculateDieselMileage,
  calculateEMI,
  calculateLoanOutstanding,
  findPotentialDuplicate,
} from './accounting';
import { parseVoiceInput } from './voiceParser';
import type { Account, Customer, DieselLog, Loan, LoanPayment, Transaction, Trip, TripPayment } from '../types';

describe('NAMMA KANAKKU — Exact Money Arithmetic', () => {
  it('avoids floating-point drift on INR calculations', () => {
    expect(addMoney(0.1, 0.2)).toBe(0.3);
    expect(subMoney(1000.1, 0.05)).toBe(1000.05);
  });
});

describe('NAMMA KANAKKU — Trip Accounting (No Advance Double-Count)', () => {
  const trip: Trip = {
    id: 't1',
    familyId: 'f1',
    tripCode: 'TRP-001',
    tripDate: '2026-12-20',
    customerId: 'c1',
    customerName: 'Sri Sakthi',
    startLocation: 'Coimbatore',
    destination: 'Chennai',
    freightAmount: 40000,
    startOdometer: 10000,
    endOdometer: 10500,
    dieselLitres: 100,
    dieselAmount: 9300,
    tollAmount: 1500,
    loadingAmount: 1000,
    driverBata: 2000,
    otherExpenses: 200,
    status: 'completed',
    version: 1,
    createdByName: 'Owner',
    createdAt: '',
    updatedAt: '',
  };

  it('calculates distance, trip cost, profit, received and pending accurately', () => {
    const payments: TripPayment[] = [
      { id: 'p1', familyId: 'f1', tripId: 't1', paymentDate: '2026-12-20', amount: 15000, paymentMode: 'upi', accountId: 'a1', isAdvance: true, receiptNo: 'R1', createdByName: 'Owner', createdAt: '' },
      { id: 'p2', familyId: 'f1', tripId: 't1', paymentDate: '2026-12-22', amount: 10000, paymentMode: 'bank', accountId: 'a1', isAdvance: false, receiptNo: 'R2', createdByName: 'Owner', createdAt: '' },
    ];
    const m = calculateTripMetrics(trip, payments);
    expect(m.distanceKm).toBe(500);
    expect(m.tripCost).toBe(14000);
    expect(m.estimatedProfit).toBe(26000);
    // Advance (15000) + partial payment (10000) = 25000 (NOT 40000!)
    expect(m.totalReceived).toBe(25000);
    expect(m.pendingBalance).toBe(15000);
    expect(m.computedStatus).toBe('partially_paid');
  });

  it('marks trip paid when full freight is collected', () => {
    const payments: TripPayment[] = [
      { id: 'p1', familyId: 'f1', tripId: 't1', paymentDate: '2026-12-20', amount: 40000, paymentMode: 'bank', accountId: 'a1', isAdvance: false, receiptNo: 'R1', createdByName: 'Owner', createdAt: '' },
    ];
    const m = calculateTripMetrics(trip, payments);
    expect(m.pendingBalance).toBe(0);
    expect(m.computedStatus).toBe('paid');
  });
});

describe('NAMMA KANAKKU — Separation of Business/Family, Transfers & Loans', () => {
  const accounts: Account[] = [
    { id: 'biz', familyId: 'f1', name: 'Biz Bank', scope: 'business', accountType: 'bank', openingBalance: 50000, isActive: true, createdAt: '' },
    { id: 'fam', familyId: 'f1', name: 'Fam Bank', scope: 'family', accountType: 'bank', openingBalance: 10000, isActive: true, createdAt: '' },
  ];

  const txs: Transaction[] = [
    { id: '1', familyId: 'f1', type: 'income', scope: 'business', categorySlug: 'trip_freight', amount: 30000, txDate: '2026-12-10', paymentMode: 'bank', accountId: 'biz', description: 'Freight', addedByName: 'Owner', version: 1, createdAt: '', updatedAt: '' },
    { id: '2', familyId: 'f1', type: 'expense', scope: 'business', categorySlug: 'diesel', amount: 10000, txDate: '2026-12-10', paymentMode: 'bank', accountId: 'biz', description: 'Diesel', addedByName: 'Owner', version: 1, createdAt: '', updatedAt: '' },
    // Transfer from business to family: must NOT be counted as family income or business expense!
    { id: '3', familyId: 'f1', type: 'transfer', scope: 'business', categorySlug: 'transfer', amount: 15000, txDate: '2026-12-11', paymentMode: 'bank', accountId: 'biz', targetAccountId: 'fam', description: 'Drawing', addedByName: 'Owner', version: 1, createdAt: '', updatedAt: '' },
    // Loan repayment: Principal 12000 (NOT expense), Interest 3000 (EXPENSE)
    { id: '4', familyId: 'f1', type: 'loan_repayment', scope: 'business', categorySlug: 'loan_emi', amount: 15000, principalPart: 12000, interestPart: 3000, txDate: '2026-12-12', paymentMode: 'bank', accountId: 'biz', loanId: 'l1', description: 'EMI', addedByName: 'Owner', version: 1, createdAt: '', updatedAt: '' },
    // Soft-deleted transaction: must be ignored
    { id: '5', familyId: 'f1', type: 'expense', scope: 'family', categorySlug: 'groceries', amount: 99999, txDate: '2026-12-12', paymentMode: 'cash', accountId: 'fam', description: 'Deleted', addedByName: 'Owner', version: 1, createdAt: '', updatedAt: '', deletedAt: '2026-12-13' },
  ];

  it('excludes transfers from income & expense and counts only loan interest as expense', () => {
    const biz = calculateScopeSummary(txs, 'business', accounts);
    expect(biz.income).toBe(30000);
    expect(biz.expense).toBe(13000); // 10000 diesel + 3000 interest ONLY
    expect(biz.interestPaid).toBe(3000);
    expect(biz.principalRepaid).toBe(12000);
    expect(biz.transfersOut).toBe(15000);
    expect(biz.netOperatingProfit).toBe(17000);

    const fam = calculateScopeSummary(txs, 'family', accounts);
    expect(fam.income).toBe(0); // transfer in is NOT income
    expect(fam.expense).toBe(0); // soft-deleted ignored
    expect(fam.transfersIn).toBe(15000);
  });

  it('updates actual cash/bank balances accurately', () => {
    // biz: 50000 + 30000 - 10000 - 15000 (transfer out) - 15000 (full loan outflow) = 40000
    expect(calculateAccountBalance(accounts[0], txs)).toBe(40000);
    // fam: 10000 + 15000 (transfer in) = 25000
    expect(calculateAccountBalance(accounts[1], txs)).toBe(25000);
  });

  it('detects potential duplicate transactions', () => {
    const dup = findPotentialDuplicate(
      { txDate: '2026-12-10', amount: 10000, categorySlug: 'diesel', scope: 'business', type: 'expense' },
      txs
    );
    expect(dup?.id).toBe('2');
  });
});

describe('NAMMA KANAKKU — Customer Ledger, Diesel Mileage & Loans', () => {
  it('calculates customer pending receivables correctly', () => {
    const customer: Customer = { id: 'c1', familyId: 'f1', name: 'Test Customer', phone: '', address: '', createdAt: '' };
    const trips: Trip[] = [
      { id: 't1', familyId: 'f1', tripCode: 'T1', tripDate: '2026-12-01', customerId: 'c1', customerName: 'Test Customer', startLocation: 'A', destination: 'B', freightAmount: 20000, startOdometer: 0, endOdometer: 0, dieselLitres: 0, dieselAmount: 0, tollAmount: 0, loadingAmount: 0, driverBata: 0, otherExpenses: 0, status: 'partially_paid', version: 1, createdByName: 'O', createdAt: '', updatedAt: '' },
    ];
    const payments: TripPayment[] = [
      { id: 'p1', familyId: 'f1', tripId: 't1', paymentDate: '2026-12-01', amount: 8000, paymentMode: 'cash', accountId: 'a1', isAdvance: true, receiptNo: 'R1', createdByName: 'O', createdAt: '' },
    ];
    const ledger = calculateCustomerLedger(customer, trips, payments);
    expect(ledger.totalBilled).toBe(20000);
    expect(ledger.totalReceived).toBe(8000);
    expect(ledger.pendingBalance).toBe(12000);
  });

  it('calculates diesel mileage in km/L accurately', () => {
    const logs: DieselLog[] = [
      { id: 'd1', familyId: 'f1', logDate: '2026-12-01', litres: 100, ratePerLitre: 93, totalAmount: 9300, odometer: 10000, fuelStation: 'S1', accountId: 'a1', paymentMode: 'cash', createdByName: 'O', createdAt: '' },
      { id: 'd2', familyId: 'f1', logDate: '2026-12-05', litres: 100, ratePerLitre: 93, totalAmount: 9300, odometer: 10450, fuelStation: 'S2', accountId: 'a1', paymentMode: 'cash', createdByName: 'O', createdAt: '' },
    ];
    const stats = calculateDieselMileage(logs);
    expect(stats.totalDistanceKm).toBe(450);
    expect(stats.avgMileageKmPerLitre).toBe(4.5);
  });

  it('calculates loan EMI & outstanding principal accurately', () => {
    const emi = calculateEMI(100000, 12, 12);
    expect(emi).toBeGreaterThan(8880);
    expect(emi).toBeLessThan(8890);

    const loan: Loan = { id: 'l1', familyId: 'f1', name: 'L1', lenderOrBorrower: 'Bank', direction: 'borrowed', scope: 'business', principalAmount: 100000, interestRateAnnual: 12, tenureMonths: 12, emiAmount: emi, startDate: '2026-01-01', createdAt: '' };
    const payments: LoanPayment[] = [
      { id: 'lp1', familyId: 'f1', loanId: 'l1', paymentDate: '2026-02-01', totalAmount: 8885, principalAmount: 7885, interestAmount: 1000, accountId: 'a1', paymentMode: 'bank', createdByName: 'O', createdAt: '' },
    ];
    expect(calculateLoanOutstanding(loan, payments)).toBe(92115);
  });
});

describe('NAMMA KANAKKU — Voice Entry Parser (Tamil / Tanglish / English)', () => {
  it('parses Tanglish diesel entry', () => {
    const res = parseVoiceInput('Innaiku diesel 3000 rupees');
    expect(res.amount).toBe(3000);
    expect(res.categorySlug).toBe('diesel');
    expect(res.scope).toBe('business');
    expect(res.type).toBe('expense');
    expect(res.confidence).toBe('high');
  });

  it('parses English grocery entry', () => {
    const res = parseVoiceInput('Grocery 1500');
    expect(res.amount).toBe(1500);
    expect(res.categorySlug).toBe('groceries');
    expect(res.scope).toBe('family');
    expect(res.type).toBe('expense');
  });

  it('parses trip income entry', () => {
    const res = parseVoiceInput('Trip income 25000');
    expect(res.amount).toBe(25000);
    expect(res.categorySlug).toBe('trip_freight');
    expect(res.scope).toBe('business');
    expect(res.type).toBe('income');
  });
});
