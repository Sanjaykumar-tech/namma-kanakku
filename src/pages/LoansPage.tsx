import React, { useState } from 'react';
import { Landmark, Plus, CreditCard, Calculator } from 'lucide-react';
import { useApp } from '../context/AppContext';
import { Modal } from '../components/ui/Modal';
import { calculateEMI, calculateLoanOutstanding, generateEmiSchedule } from '../lib/accounting';
import { formatDateIN, formatINR, todayISO } from '../lib/format';
import type { AccountScope, Loan, PaymentMode } from '../types';

export function LoansPage() {
  const { lang, t, data, addLoan, recordLoanPayment } = useApp();
  const [addOpen, setAddOpen] = useState(false);
  const [payLoan, setPayLoan] = useState<Loan | null>(null);
  const [scheduleLoan, setScheduleLoan] = useState<Loan | null>(null);

  // Add Loan form
  const [name, setName] = useState('');
  const [party, setParty] = useState('');
  const [direction, setDirection] = useState<'borrowed' | 'lent'>('borrowed');
  const [scope, setScope] = useState<AccountScope>('business');
  const [principal, setPrincipal] = useState('');
  const [rate, setRate] = useState('10');
  const [tenure, setTenure] = useState('36');
  const [startDate, setStartDate] = useState(todayISO());

  // Payment form (explicit principal + interest split!)
  const [pDate, setPDate] = useState(todayISO());
  const [pPrincipal, setPPrincipal] = useState('');
  const [pInterest, setPInterest] = useState('');
  const [pMode, setPMode] = useState<PaymentMode>('bank');
  const [pAcc, setPAcc] = useState(data.accounts[0]?.id ?? '');

  const previewEmi = calculateEMI(parseFloat(principal) || 0, parseFloat(rate) || 0, parseInt(tenure, 10) || 12);

  const handleAddLoan = (e: React.FormEvent) => {
    e.preventDefault();
    const p = parseFloat(principal) || 0;
    if (!name.trim() || !party.trim() || p <= 0) return;
    addLoan({
      name: name.trim(),
      lenderOrBorrower: party.trim(),
      direction,
      scope,
      principalAmount: p,
      interestRateAnnual: parseFloat(rate) || 0,
      tenureMonths: parseInt(tenure, 10) || 12,
      emiAmount: previewEmi,
      startDate,
    });
    setAddOpen(false);
    setName('');
    setParty('');
    setPrincipal('');
  };

  const handlePayLoan = (e: React.FormEvent) => {
    e.preventDefault();
    if (!payLoan) return;
    const pr = parseFloat(pPrincipal) || 0;
    const intr = parseFloat(pInterest) || 0;
    if (pr + intr <= 0 || !pAcc) return;
    recordLoanPayment({
      loanId: payLoan.id,
      paymentDate: pDate,
      principalAmount: pr,
      interestAmount: intr,
      accountId: pAcc,
      paymentMode: pMode,
    });
    setPayLoan(null);
    setPPrincipal('');
    setPInterest('');
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-extrabold text-[#10243A] flex items-center gap-2">
            <Landmark className="h-6 w-6 text-[#087F8C]" />
            {t('navLoans')}
          </h1>
          <p className="text-xs text-slate-500 mt-0.5">
            {lang === 'ta'
              ? 'கணக்கியல் விதி: கடன் அசல் திருப்பம் சாதாரண செலவு அல்ல; வட்டி மட்டுமே செலவு.'
              : 'Accounting rule: Loan principal repayment is NOT an ordinary expense — ONLY interest is counted as expense.'}
          </p>
        </div>
        <button
          type="button"
          onClick={() => setAddOpen(true)}
          className="inline-flex items-center gap-1.5 rounded-xl bg-[#087F8C] px-4 py-2.5 text-xs font-bold text-white hover:bg-[#06636D]"
        >
          <Plus className="h-4 w-4" /> Add Loan
        </button>
      </div>

      {data.loans.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-slate-300 bg-white py-14 text-center text-sm text-slate-400">
          {t('noData')}
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
          {data.loans.map((loan) => {
            const outstanding = calculateLoanOutstanding(loan, data.loanPayments);
            const paidPct = loan.principalAmount > 0 ? Math.min(((loan.principalAmount - outstanding) / loan.principalAmount) * 100, 100) : 0;
            return (
              <div key={loan.id} className="rounded-2xl border border-slate-200 bg-white p-5 space-y-4">
                <div className="flex items-start justify-between">
                  <div>
                    <div className="flex items-center gap-2">
                      <span className={`rounded-full px-2 py-0.5 text-[10px] font-bold uppercase ${loan.direction === 'borrowed' ? 'bg-red-50 text-red-700' : 'bg-emerald-50 text-emerald-700'}`}>
                        {loan.direction}
                      </span>
                      <span className="rounded-full bg-slate-100 px-2 py-0.5 text-[10px] font-bold uppercase text-slate-600">{loan.scope}</span>
                    </div>
                    <h3 className="mt-1 text-base font-bold text-[#10243A]">{loan.name}</h3>
                    <p className="text-xs text-slate-500">{loan.lenderOrBorrower} • {loan.interestRateAnnual}% p.a. • {loan.tenureMonths}m</p>
                  </div>
                  <div className="text-right">
                    <div className="text-[11px] text-slate-400">Outstanding</div>
                    <div className="text-lg font-extrabold tabular-nums text-[#C93B3B]">{formatINR(outstanding)}</div>
                  </div>
                </div>

                <div className="h-2 w-full overflow-hidden rounded-full bg-slate-100">
                  <div className="h-full rounded-full bg-[#087F8C]" style={{ width: `${paidPct}%` }} />
                </div>

                <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-500">
                  <span>EMI: <strong className="text-[#10243A]">{formatINR(loan.emiAmount)}</strong> • Start: {formatDateIN(loan.startDate)}</span>
                  <div className="flex gap-2">
                    <button
                      type="button"
                      onClick={() => setScheduleLoan(loan)}
                      className="inline-flex items-center gap-1 rounded-xl border border-slate-200 px-3 py-1.5 font-bold text-[#10243A] hover:bg-slate-50"
                    >
                      <Calculator className="h-3.5 w-3.5" /> Schedule
                    </button>
                    {outstanding > 0 && (
                      <button
                        type="button"
                        onClick={() => {
                          setPayLoan(loan);
                          const estInterest = Math.round(outstanding * (loan.interestRateAnnual / 12 / 100));
                          setPInterest(String(estInterest));
                          setPPrincipal(String(Math.max(loan.emiAmount - estInterest, 0)));
                        }}
                        className="inline-flex items-center gap-1 rounded-xl bg-[#10243A] px-3 py-1.5 font-bold text-white hover:bg-[#1A3654]"
                      >
                        <CreditCard className="h-3.5 w-3.5" /> Record EMI
                      </button>
                    )}
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Add Loan Modal */}
      <Modal open={addOpen} onClose={() => setAddOpen(false)} title="Add Loan (Borrowed / Lent)">
        <form onSubmit={handleAddLoan} className="space-y-3">
          <input type="text" required value={name} onChange={(e) => setName(e.target.value)} placeholder="Loan Name (e.g. Lorry Finance)" className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm" />
          <input type="text" required value={party} onChange={(e) => setParty(e.target.value)} placeholder="Bank / Lender / Borrower Name" className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm" />
          <div className="grid grid-cols-2 gap-3">
            <select value={direction} onChange={(e) => setDirection(e.target.value as 'borrowed' | 'lent')} className="rounded-xl border border-slate-300 px-3 py-2 text-sm">
              <option value="borrowed">Borrowed (Payable)</option>
              <option value="lent">Lent (Receivable)</option>
            </select>
            <select value={scope} onChange={(e) => setScope(e.target.value as AccountScope)} className="rounded-xl border border-slate-300 px-3 py-2 text-sm">
              <option value="business">{t('business')}</option>
              <option value="family">{t('family')}</option>
            </select>
            <input type="number" required min="1" value={principal} onChange={(e) => setPrincipal(e.target.value)} placeholder="Principal ₹" className="rounded-xl border border-slate-300 px-3 py-2 text-sm font-bold" />
            <input type="number" step="0.1" value={rate} onChange={(e) => setRate(e.target.value)} placeholder="Interest % p.a." className="rounded-xl border border-slate-300 px-3 py-2 text-sm" />
            <input type="number" value={tenure} onChange={(e) => setTenure(e.target.value)} placeholder="Months" className="rounded-xl border border-slate-300 px-3 py-2 text-sm" />
            <input type="date" value={startDate} onChange={(e) => setStartDate(e.target.value)} className="rounded-xl border border-slate-300 px-3 py-2 text-sm" />
          </div>
          <div className="rounded-xl bg-[#E6F4F5] px-3 py-2 text-xs font-bold text-[#087F8C]">
            Estimated Monthly EMI: {formatINR(previewEmi)}
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <button type="button" onClick={() => setAddOpen(false)} className="rounded-xl border border-slate-300 px-4 py-2 text-sm">{t('cancel')}</button>
            <button type="submit" className="rounded-xl bg-[#087F8C] px-5 py-2 text-sm font-bold text-white">{t('save')}</button>
          </div>
        </form>
      </Modal>

      {/* Record EMI Modal */}
      <Modal
        open={Boolean(payLoan)}
        onClose={() => setPayLoan(null)}
        title="Record Loan Payment (Principal + Interest Split)"
        subtitle={payLoan?.name}
      >
        <form onSubmit={handlePayLoan} className="space-y-3">
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="text-xs font-semibold text-slate-600">Principal Part (₹)</label>
              <input type="number" min="0" value={pPrincipal} onChange={(e) => setPPrincipal(e.target.value)} className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2 text-sm font-bold" />
              <span className="text-[10px] text-slate-400">Reduces loan liability (not expense)</span>
            </div>
            <div>
              <label className="text-xs font-semibold text-slate-600">Interest Part (₹)</label>
              <input type="number" min="0" value={pInterest} onChange={(e) => setPInterest(e.target.value)} className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2 text-sm font-bold text-[#C93B3B]" />
              <span className="text-[10px] text-slate-400">Counted as expense</span>
            </div>
          </div>
          <div className="rounded-xl bg-[#F3F6FA] px-3 py-2 text-xs font-bold">
            Total Outflow: {formatINR((parseFloat(pPrincipal) || 0) + (parseFloat(pInterest) || 0))}
          </div>
          <div className="grid grid-cols-2 gap-3">
            <input type="date" required value={pDate} onChange={(e) => setPDate(e.target.value)} className="rounded-xl border border-slate-300 px-3 py-2 text-sm" />
            <select value={pMode} onChange={(e) => setPMode(e.target.value as PaymentMode)} className="rounded-xl border border-slate-300 px-3 py-2 text-sm">
              <option value="bank">{t('bank')}</option>
              <option value="upi">UPI</option>
              <option value="cash">{t('cash')}</option>
            </select>
          </div>
          <select value={pAcc} onChange={(e) => setPAcc(e.target.value)} className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm">
            {data.accounts.map((a) => <option key={a.id} value={a.id}>{a.name} ({a.scope})</option>)}
          </select>
          <div className="flex justify-end gap-2 pt-2">
            <button type="button" onClick={() => setPayLoan(null)} className="rounded-xl border border-slate-300 px-4 py-2 text-sm">{t('cancel')}</button>
            <button type="submit" className="rounded-xl bg-[#10243A] px-5 py-2 text-sm font-bold text-white">{t('save')}</button>
          </div>
        </form>
      </Modal>

      {/* EMI Schedule Modal */}
      <Modal open={Boolean(scheduleLoan)} onClose={() => setScheduleLoan(null)} title="EMI Amortization Schedule" subtitle={scheduleLoan?.name} size="lg">
        {scheduleLoan && (
          <div className="max-h-96 overflow-y-auto">
            <table className="w-full text-left text-xs">
              <thead className="sticky top-0 bg-[#F3F6FA] font-bold uppercase text-slate-500">
                <tr>
                  <th className="px-3 py-2">Month</th>
                  <th className="px-3 py-2 text-right">EMI</th>
                  <th className="px-3 py-2 text-right">Principal</th>
                  <th className="px-3 py-2 text-right">Interest</th>
                  <th className="px-3 py-2 text-right">Balance</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 tabular-nums">
                {generateEmiSchedule(scheduleLoan.principalAmount, scheduleLoan.interestRateAnnual, scheduleLoan.tenureMonths).map((row) => (
                  <tr key={row.month}>
                    <td className="px-3 py-2 font-semibold">{row.month}</td>
                    <td className="px-3 py-2 text-right">{formatINR(row.emi)}</td>
                    <td className="px-3 py-2 text-right text-[#087F8C]">{formatINR(row.principal)}</td>
                    <td className="px-3 py-2 text-right text-[#C93B3B]">{formatINR(row.interest)}</td>
                    <td className="px-3 py-2 text-right font-semibold">{formatINR(row.remainingBalance)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Modal>
    </div>
  );
}
