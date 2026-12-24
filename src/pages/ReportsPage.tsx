import { useMemo, useState } from 'react';
import { FileBarChart2, Download, Printer } from 'lucide-react';
import { useApp } from '../context/AppContext';
import {
  addMoney,
  calculateAccountBalance,
  calculateDieselMileage,
  calculateLoanOutstanding,
  calculateScopeSummary,
  calculateTripMetrics,
} from '../lib/accounting';
import { currentMonthKey, exportToCSV, exportToExcel, formatDateIN, formatINR, todayISO } from '../lib/format';
import { getCategoryLabel } from '../data/categories';

export function ReportsPage() {
  const { lang, t, data } = useApp();
  const [dateFrom, setDateFrom] = useState(`${currentMonthKey()}-01`);
  const [dateTo, setDateTo] = useState(todayISO());

  const biz = useMemo(
    () => calculateScopeSummary(data.transactions, 'business', data.accounts, dateFrom, dateTo),
    [data.transactions, data.accounts, dateFrom, dateTo]
  );
  const fam = useMemo(
    () => calculateScopeSummary(data.transactions, 'family', data.accounts, dateFrom, dateTo),
    [data.transactions, data.accounts, dateFrom, dateTo]
  );
  const mileage = useMemo(() => calculateDieselMileage(data.dieselLogs), [data.dieselLogs]);

  const tripRows = useMemo(
    () =>
      data.trips
        .filter((tr) => !tr.deletedAt && tr.tripDate >= dateFrom && tr.tripDate <= dateTo)
        .map((tr) => {
          const m = calculateTripMetrics(tr, data.tripPayments);
          return {
            'Trip ID': tr.tripCode,
            Date: formatDateIN(tr.tripDate),
            Customer: tr.customerName,
            Route: `${tr.startLocation} -> ${tr.destination}`,
            'Freight (INR)': tr.freightAmount,
            'Cost (INR)': m.tripCost,
            'Est Profit (INR)': m.estimatedProfit,
            'Received (INR)': m.totalReceived,
            'Pending (INR)': m.pendingBalance,
            Status: m.computedStatus,
          };
        }),
    [data.trips, data.tripPayments, dateFrom, dateTo]
  );

  const txRows = useMemo(
    () =>
      data.transactions
        .filter((tx) => !tx.deletedAt && tx.txDate >= dateFrom && tx.txDate <= dateTo)
        .map((tx) => ({
          Date: formatDateIN(tx.txDate),
          Ledger: tx.scope,
          Type: tx.type,
          Category: getCategoryLabel(tx.categorySlug, lang),
          Description: tx.description,
          Mode: tx.paymentMode,
          'Amount (INR)': tx.amount,
          'Added By': tx.addedByName,
        })),
    [data.transactions, dateFrom, dateTo, lang]
  );

  const famByCategory = useMemo(() => {
    const map = new Map<string, number>();
    for (const tx of data.transactions) {
      if (tx.deletedAt || tx.scope !== 'family' || tx.type !== 'expense') continue;
      if (tx.txDate < dateFrom || tx.txDate > dateTo) continue;
      map.set(tx.categorySlug, addMoney(map.get(tx.categorySlug) ?? 0, tx.amount));
    }
    return Array.from(map.entries()).sort((a, b) => b[1] - a[1]);
  }, [data.transactions, dateFrom, dateTo]);

  const totalLoans = data.loans
    .filter((l) => l.direction === 'borrowed')
    .reduce((acc, l) => addMoney(acc, calculateLoanOutstanding(l, data.loanPayments)), 0);

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between no-print">
        <div>
          <h1 className="text-2xl font-extrabold text-[#10243A] flex items-center gap-2">
            <FileBarChart2 className="h-6 w-6 text-[#087F8C]" />
            {t('navReports')}
          </h1>
          <p className="text-xs text-slate-500 mt-0.5">{t('accountingNote')}</p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <input type="date" value={dateFrom} onChange={(e) => setDateFrom(e.target.value)} className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs" />
          <span className="text-xs text-slate-400">→</span>
          <input type="date" value={dateTo} onChange={(e) => setDateTo(e.target.value)} className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs" />
          <button onClick={() => exportToCSV(`namma-kanakku-${dateFrom}-to-${dateTo}.csv`, txRows)} className="inline-flex items-center gap-1 rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-bold hover:bg-slate-50">
            <Download className="h-3.5 w-3.5" /> CSV
          </button>
          <button onClick={() => exportToExcel(`namma-kanakku-${dateFrom}-to-${dateTo}.xlsx`, 'Transactions', txRows)} className="inline-flex items-center gap-1 rounded-xl bg-[#0F8A5F] px-3 py-2 text-xs font-bold text-white hover:bg-emerald-700">
            <Download className="h-3.5 w-3.5" /> Excel
          </button>
          <button onClick={() => window.print()} className="inline-flex items-center gap-1 rounded-xl bg-[#10243A] px-3 py-2 text-xs font-bold text-white">
            <Printer className="h-3.5 w-3.5" /> {t('printPdf')}
          </button>
        </div>
      </div>

      {/* Print Header */}
      <div className="hidden print-only text-center border-b border-slate-300 pb-3">
        <h1 className="text-xl font-extrabold">{t('brand')} — Financial Statement</h1>
        <p className="text-xs">{data.family.name} ({data.family.vehicleNumber}) • {formatDateIN(dateFrom)} to {formatDateIN(dateTo)}</p>
      </div>

      {/* P&L Summary */}
      <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
        <div className="rounded-2xl border border-slate-200 bg-white p-5 space-y-2.5 text-sm">
          <h2 className="text-base font-bold text-[#10243A] border-b border-slate-100 pb-2">
            {lang === 'ta' ? 'லாரி தொழில் லாப-நட்ட கணக்கு' : 'Lorry Business P&L'}
          </h2>
          <div className="flex justify-between"><span>Income (Actual Received)</span><span className="font-bold text-[#0F8A5F] tabular-nums">{formatINR(biz.income)}</span></div>
          <div className="flex justify-between"><span>Operating Expenses (incl. Interest)</span><span className="font-bold text-[#C93B3B] tabular-nums">{formatINR(biz.expense)}</span></div>
          <div className="flex justify-between text-xs text-slate-500"><span>↳ Loan Principal Repaid (excluded from expense)</span><span className="tabular-nums">{formatINR(biz.principalRepaid)}</span></div>
          <div className="flex justify-between border-t border-slate-200 pt-2 font-extrabold text-[#087F8C]">
            <span>Operating Profit</span><span className="tabular-nums">{formatINR(biz.netOperatingProfit)}</span>
          </div>
          <div className="text-xs text-slate-500 pt-1">Diesel Avg Mileage: <strong>{mileage.avgMileageKmPerLitre} km/L</strong></div>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-5 space-y-2.5 text-sm">
          <h2 className="text-base font-bold text-[#10243A] border-b border-slate-100 pb-2">
            {lang === 'ta' ? 'குடும்ப வரவு-செலவு அறிக்கை' : 'Family Income & Expense'}
          </h2>
          <div className="flex justify-between"><span>Family Income</span><span className="font-bold text-[#0F8A5F] tabular-nums">{formatINR(fam.income)}</span></div>
          <div className="flex justify-between"><span>Family Expenses</span><span className="font-bold text-[#C93B3B] tabular-nums">{formatINR(fam.expense)}</span></div>
          <div className="flex justify-between text-xs text-slate-500"><span>↳ Transfers In from Business (not income)</span><span className="tabular-nums">{formatINR(fam.transfersIn)}</span></div>
          <div className="flex justify-between border-t border-slate-200 pt-2 font-extrabold text-[#10243A]">
            <span>Family Surplus / Deficit</span><span className="tabular-nums">{formatINR(fam.netOperatingProfit)}</span>
          </div>
          <div className="text-xs text-slate-500 pt-1">Total Borrowed Loans Outstanding: <strong className="text-[#C93B3B]">{formatINR(totalLoans)}</strong></div>
        </div>
      </div>

      {/* Trip-wise Profit Table */}
      <div className="rounded-2xl border border-slate-200 bg-white p-5">
        <div className="flex items-center justify-between mb-3">
          <h2 className="text-base font-bold text-[#10243A]">Trip-wise Profitability</h2>
          <button
            onClick={() => exportToExcel(`trip-profit-${dateFrom}.xlsx`, 'Trips', tripRows)}
            className="text-xs font-bold text-[#087F8C] hover:underline no-print"
          >
            Export Trips Excel
          </button>
        </div>
        {tripRows.length === 0 ? (
          <p className="text-xs text-slate-400">{t('noData')}</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[680px] text-left text-xs">
              <thead className="bg-[#F3F6FA] uppercase text-slate-500">
                <tr>
                  <th className="px-3 py-2">Trip ID</th>
                  <th className="px-3 py-2">Date</th>
                  <th className="px-3 py-2">Customer</th>
                  <th className="px-3 py-2">Route</th>
                  <th className="px-3 py-2 text-right">Freight</th>
                  <th className="px-3 py-2 text-right">Cost</th>
                  <th className="px-3 py-2 text-right">Profit</th>
                  <th className="px-3 py-2 text-right">Pending</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 tabular-nums">
                {tripRows.map((r) => (
                  <tr key={r['Trip ID']}>
                    <td className="px-3 py-2 font-bold">{r['Trip ID']}</td>
                    <td className="px-3 py-2">{r.Date}</td>
                    <td className="px-3 py-2">{r.Customer}</td>
                    <td className="px-3 py-2">{r.Route}</td>
                    <td className="px-3 py-2 text-right">{formatINR(r['Freight (INR)'])}</td>
                    <td className="px-3 py-2 text-right text-[#C93B3B]">{formatINR(r['Cost (INR)'])}</td>
                    <td className="px-3 py-2 text-right font-bold text-[#087F8C]">{formatINR(r['Est Profit (INR)'])}</td>
                    <td className="px-3 py-2 text-right font-bold text-amber-700">{formatINR(r['Pending (INR)'])}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Account Balances + Family Category Breakdown */}
      <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
        <div className="rounded-2xl border border-slate-200 bg-white p-5">
          <h2 className="text-base font-bold text-[#10243A] mb-3">Account Balances</h2>
          <div className="space-y-2 text-sm">
            {data.accounts.map((a) => (
              <div key={a.id} className="flex justify-between border-b border-slate-50 pb-2">
                <span>{a.name} <span className="text-xs text-slate-400">({a.scope})</span></span>
                <span className="font-bold tabular-nums">{formatINR(calculateAccountBalance(a, data.transactions, data.loans))}</span>
              </div>
            ))}
          </div>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-5">
          <h2 className="text-base font-bold text-[#10243A] mb-3">Family Spending by Category</h2>
          {famByCategory.length === 0 ? (
            <p className="text-xs text-slate-400">{t('noData')}</p>
          ) : (
            <div className="space-y-2 text-sm">
              {famByCategory.map(([slug, amt]) => (
                <div key={slug} className="flex justify-between border-b border-slate-50 pb-2">
                  <span>{getCategoryLabel(slug, lang)}</span>
                  <span className="font-bold text-[#C93B3B] tabular-nums">{formatINR(amt)}</span>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
