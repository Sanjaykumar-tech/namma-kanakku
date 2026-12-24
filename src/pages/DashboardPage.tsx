import { useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  TrendingUp,
  TrendingDown,
  Wallet,
  Truck,
  Home,
  Users,
  Landmark,
  Plus,
  Route,
  Fuel,
  Wrench,
  CreditCard,
  AlertTriangle,
  ArrowUpRight,
  ArrowDownRight,
} from 'lucide-react';
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
} from 'recharts';
import { useApp } from '../context/AppContext';
import { StatCard } from '../components/ui/StatCard';
import {
  addMoney,
  calculateAccountBalance,
  calculateLoanOutstanding,
  calculateScopeSummary,
  calculateTripMetrics,
} from '../lib/accounting';
import { currentMonthKey, daysUntil, formatDateIN, formatINR, todayISO } from '../lib/format';
import { getCategoryLabel } from '../data/categories';

export function DashboardPage() {
  const { lang, t, data } = useApp();
  const navigate = useNavigate();
  const today = todayISO();
  const monthStart = `${currentMonthKey()}-01`;

  const [dateFrom, setDateFrom] = useState(monthStart);
  const [dateTo, setDateTo] = useState(today);

  const metrics = useMemo(() => {
    const todayBiz = calculateScopeSummary(data.transactions, 'business', data.accounts, today, today);
    const periodBiz = calculateScopeSummary(data.transactions, 'business', data.accounts, dateFrom, dateTo);
    const periodFam = calculateScopeSummary(data.transactions, 'family', data.accounts, dateFrom, dateTo);

    const totalCashBank = data.accounts.reduce(
      (acc, a) => addMoney(acc, calculateAccountBalance(a, data.transactions, data.loans)),
      0
    );

    const customerPending = data.trips
      .filter((tr) => !tr.deletedAt)
      .reduce((acc, tr) => addMoney(acc, calculateTripMetrics(tr, data.tripPayments).pendingBalance), 0);

    const loanOutstanding = data.loans
      .filter((l) => l.direction === 'borrowed')
      .reduce((acc, l) => addMoney(acc, calculateLoanOutstanding(l, data.loanPayments)), 0);

    return { todayBiz, periodBiz, periodFam, totalCashBank, customerPending, loanOutstanding };
  }, [data, today, dateFrom, dateTo]);

  // Monthly chart data (last 6 months or grouped by month in transactions)
  const chartData = useMemo(() => {
    const map = new Map<string, { month: string; bizIncome: number; bizExpense: number; famExpense: number }>();
    const activeTxs = data.transactions.filter((tx) => !tx.deletedAt && tx.type !== 'transfer');
    for (const tx of activeTxs) {
      const m = tx.txDate.slice(0, 7);
      const entry = map.get(m) ?? { month: m, bizIncome: 0, bizExpense: 0, famExpense: 0 };
      if (tx.scope === 'business' && tx.type === 'income') entry.bizIncome = addMoney(entry.bizIncome, tx.amount);
      if (tx.scope === 'business' && tx.type === 'expense') entry.bizExpense = addMoney(entry.bizExpense, tx.amount);
      if (tx.scope === 'business' && tx.type === 'loan_repayment') entry.bizExpense = addMoney(entry.bizExpense, tx.interestPart ?? 0);
      if (tx.scope === 'family' && tx.type === 'expense') entry.famExpense = addMoney(entry.famExpense, tx.amount);
      map.set(m, entry);
    }
    return Array.from(map.values()).sort((a, b) => a.month.localeCompare(b.month));
  }, [data.transactions]);

  const expiringDocs = useMemo(
    () =>
      data.vehicleDocuments
        .map((d) => ({ ...d, days: daysUntil(d.expiryDate) }))
        .filter((d) => d.days <= d.reminderDays)
        .sort((a, b) => a.days - b.days),
    [data.vehicleDocuments]
  );

  const recentTxs = data.transactions.filter((tx) => !tx.deletedAt).slice(0, 6);
  const recentTrips = data.trips.filter((tr) => !tr.deletedAt).slice(0, 4);

  const quickActions = [
    { label: t('qaAddTrip'), icon: Route, to: '/trips?new=1', cls: 'bg-[#10243A] text-white' },
    { label: t('qaAddIncome'), icon: ArrowUpRight, to: '/transactions?new=income', cls: 'bg-[#0F8A5F] text-white' },
    { label: t('qaAddExpense'), icon: ArrowDownRight, to: '/transactions?new=expense', cls: 'bg-[#C93B3B] text-white' },
    { label: t('qaReceivePayment'), icon: CreditCard, to: '/customers', cls: 'bg-[#087F8C] text-white' },
    { label: t('qaAddDiesel'), icon: Fuel, to: '/diesel-maintenance?tab=diesel', cls: 'bg-amber-600 text-white' },
    { label: t('qaAddMaintenance'), icon: Wrench, to: '/diesel-maintenance?tab=maintenance', cls: 'bg-slate-700 text-white' },
  ];

  return (
    <div className="space-y-6">
      {/* Page Title & Date Filter */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="text-2xl font-extrabold text-[#10243A]">{t('navDashboard')}</h1>
          <p className="text-xs text-slate-500 mt-0.5">{t('accountingNote')}</p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <input
            type="date"
            value={dateFrom}
            onChange={(e) => setDateFrom(e.target.value)}
            className="rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium"
          />
          <span className="text-xs text-slate-400">→</span>
          <input
            type="date"
            value={dateTo}
            onChange={(e) => setDateTo(e.target.value)}
            className="rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium"
          />
        </div>
      </div>

      {/* Document Expiry Alert */}
      {expiringDocs.length > 0 && (
        <div className="flex flex-col gap-2 rounded-2xl border border-amber-200 bg-amber-50 p-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-start gap-2.5">
            <AlertTriangle className="h-5 w-5 shrink-0 text-amber-600 mt-0.5" />
            <div>
              <div className="text-sm font-bold text-amber-900">
                {lang === 'ta'
                  ? `${expiringDocs.length} வாகன ஆவணம் விரைவில் காலாவதியாகிறது`
                  : `${expiringDocs.length} Vehicle Document(s) Expiring Soon`}
              </div>
              <div className="text-xs text-amber-800">
                {expiringDocs
                  .map((d) => `${d.docType.toUpperCase()} (${d.days <= 0 ? 'EXPIRED' : `${d.days}d left`})`)
                  .join(' • ')}
              </div>
            </div>
          </div>
          <button
            type="button"
            onClick={() => navigate('/diesel-maintenance?tab=documents')}
            className="shrink-0 rounded-xl bg-amber-600 px-3 py-1.5 text-xs font-bold text-white hover:bg-amber-700"
          >
            {lang === 'ta' ? 'பார்க்க' : 'View'}
          </button>
        </div>
      )}

      {/* Quick Actions */}
      <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3 lg:grid-cols-6">
        {quickActions.map((qa) => {
          const Icon = qa.icon;
          return (
            <button
              key={qa.label}
              type="button"
              onClick={() => navigate(qa.to)}
              className={`flex items-center justify-center gap-2 rounded-2xl px-3 py-3 text-xs font-bold shadow-xs transition active:scale-[0.98] hover:opacity-95 ${qa.cls}`}
            >
              <Icon className="h-4 w-4 shrink-0" />
              <span className="truncate">{qa.label}</span>
            </button>
          );
        })}
      </div>

      {/* Business KPI Grid */}
      <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2 xl:grid-cols-5">
        <StatCard
          label={t('todayBizIncome')}
          value={metrics.todayBiz.income}
          icon={<TrendingUp className="h-4.5 w-4.5" />}
          tone="income"
        />
        <StatCard
          label={t('todayBizExpense')}
          value={metrics.todayBiz.expense}
          icon={<TrendingDown className="h-4.5 w-4.5" />}
          tone="expense"
        />
        <StatCard
          label={t('monthlyBizIncome')}
          value={metrics.periodBiz.income}
          icon={<Truck className="h-4.5 w-4.5" />}
          tone="income"
        />
        <StatCard
          label={t('monthlyBizExpense')}
          value={metrics.periodBiz.expense}
          icon={<TrendingDown className="h-4.5 w-4.5" />}
          tone="expense"
          subtext={metrics.periodBiz.interestPaid > 0 ? `Incl. ₹${metrics.periodBiz.interestPaid} loan interest` : undefined}
        />
        <StatCard
          label={t('lorryProfit')}
          value={metrics.periodBiz.netOperatingProfit}
          icon={<Plus className="h-4.5 w-4.5" />}
          tone={metrics.periodBiz.netOperatingProfit >= 0 ? 'teal' : 'expense'}
        />
      </div>

      {/* Family & Consolidated KPI Grid */}
      <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2 xl:grid-cols-5">
        <StatCard
          label={t('familyIncome')}
          value={metrics.periodFam.income}
          icon={<Home className="h-4.5 w-4.5" />}
          tone="income"
          subtext={metrics.periodFam.transfersIn > 0 ? `+₹${metrics.periodFam.transfersIn} transfer (excluded)` : undefined}
        />
        <StatCard
          label={t('familyExpense')}
          value={metrics.periodFam.expense}
          icon={<Home className="h-4.5 w-4.5" />}
          tone="expense"
        />
        <StatCard
          label={t('totalCashBank')}
          value={metrics.totalCashBank}
          icon={<Wallet className="h-4.5 w-4.5" />}
          tone="navy"
        />
        <StatCard
          label={t('customerPending')}
          value={metrics.customerPending}
          icon={<Users className="h-4.5 w-4.5" />}
          tone="amber"
          subtext={lang === 'ta' ? 'வர வேண்டியது (ரொக்கம் அல்ல)' : 'Receivable (not cash)'}
        />
        <StatCard
          label={t('loanOutstanding')}
          value={metrics.loanOutstanding}
          icon={<Landmark className="h-4.5 w-4.5" />}
          tone="expense"
        />
      </div>

      {/* Chart + Recent Trips */}
      <div className="grid grid-cols-1 gap-5 xl:grid-cols-3">
        <div className="rounded-2xl border border-slate-200/80 bg-white p-5 shadow-xs xl:col-span-2">
          <h2 className="text-base font-bold text-[#10243A] mb-4">{t('monthlyChartTitle')}</h2>
          {chartData.length === 0 ? (
            <div className="flex h-64 items-center justify-center text-sm text-slate-400">
              {t('noData')}
            </div>
          ) : (
            <div className="h-64 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={chartData}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
                  <XAxis dataKey="month" tick={{ fontSize: 12 }} />
                  <YAxis tick={{ fontSize: 11 }} />
                  <Tooltip formatter={(val: number) => formatINR(val)} />
                  <Legend wrapperStyle={{ fontSize: 12 }} />
                  <Bar dataKey="bizIncome" name={lang === 'ta' ? 'தொழில் வரவு' : 'Business Income'} fill="#0F8A5F" radius={[6, 6, 0, 0]} />
                  <Bar dataKey="bizExpense" name={lang === 'ta' ? 'தொழில் செலவு' : 'Business Expense'} fill="#C93B3B" radius={[6, 6, 0, 0]} />
                  <Bar dataKey="famExpense" name={lang === 'ta' ? 'குடும்ப செலவு' : 'Family Expense'} fill="#087F8C" radius={[6, 6, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          )}
        </div>

        <div className="rounded-2xl border border-slate-200/80 bg-white p-5 shadow-xs">
          <div className="flex items-center justify-between mb-4">
            <h2 className="text-base font-bold text-[#10243A]">{t('recentTrips')}</h2>
            <button
              type="button"
              onClick={() => navigate('/trips')}
              className="text-xs font-semibold text-[#087F8C] hover:underline"
            >
              {t('all')} →
            </button>
          </div>
          {recentTrips.length === 0 ? (
            <div className="py-10 text-center text-sm text-slate-400">{t('noData')}</div>
          ) : (
            <div className="space-y-3">
              {recentTrips.map((tr) => {
                const m = calculateTripMetrics(tr, data.tripPayments);
                return (
                  <div
                    key={tr.id}
                    onClick={() => navigate('/trips')}
                    className="cursor-pointer rounded-xl border border-slate-100 bg-[#F3F6FA] p-3 transition hover:border-[#087F8C]/40"
                  >
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-bold text-[#10243A]">{tr.tripCode}</span>
                      <span className="text-xs font-extrabold tabular-nums text-[#0F8A5F]">
                        {formatINR(tr.freightAmount)}
                      </span>
                    </div>
                    <div className="mt-1 text-xs text-slate-600 truncate">
                      {tr.startLocation} → {tr.destination}
                    </div>
                    <div className="mt-1.5 flex items-center justify-between text-[11px]">
                      <span className="text-slate-400">{formatDateIN(tr.tripDate)}</span>
                      <span className={m.pendingBalance > 0 ? 'font-semibold text-amber-700' : 'font-semibold text-[#0F8A5F]'}>
                        {m.pendingBalance > 0 ? `${t('pending')}: ${formatINR(m.pendingBalance)}` : t('statusPaid')}
                      </span>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>

      {/* Recent Transactions */}
      <div className="rounded-2xl border border-slate-200/80 bg-white p-5 shadow-xs">
        <div className="flex items-center justify-between mb-4">
          <h2 className="text-base font-bold text-[#10243A]">{t('recentTransactions')}</h2>
          <button
            type="button"
            onClick={() => navigate('/transactions')}
            className="text-xs font-semibold text-[#087F8C] hover:underline"
          >
            {t('all')} →
          </button>
        </div>
        {recentTxs.length === 0 ? (
          <div className="py-8 text-center text-sm text-slate-400">{t('noData')}</div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[600px] text-left text-sm">
              <thead>
                <tr className="border-b border-slate-100 text-xs font-semibold uppercase text-slate-400">
                  <th className="py-2 pr-3">{t('date')}</th>
                  <th className="py-2 pr-3">{t('category')}</th>
                  <th className="py-2 pr-3">{t('description')}</th>
                  <th className="py-2 pr-3">Ledger</th>
                  <th className="py-2 text-right">{t('amount')}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-50">
                {recentTxs.map((tx) => (
                  <tr key={tx.id} className="hover:bg-slate-50/60">
                    <td className="py-2.5 pr-3 text-xs text-slate-500 whitespace-nowrap">{formatDateIN(tx.txDate)}</td>
                    <td className="py-2.5 pr-3 text-xs font-semibold text-[#10243A]">
                      {getCategoryLabel(tx.categorySlug, lang)}
                    </td>
                    <td className="py-2.5 pr-3 text-xs text-slate-600 max-w-[260px] truncate">{tx.description}</td>
                    <td className="py-2.5 pr-3">
                      <span
                        className={`rounded-full px-2 py-0.5 text-[10px] font-bold uppercase ${
                          tx.type === 'transfer'
                            ? 'bg-slate-100 text-slate-600'
                            : tx.scope === 'business'
                              ? 'bg-[#E6F4F5] text-[#087F8C]'
                              : 'bg-indigo-50 text-indigo-700'
                        }`}
                      >
                        {tx.type === 'transfer' ? t('transfer') : tx.scope === 'business' ? t('business') : t('family')}
                      </span>
                    </td>
                    <td
                      className={`py-2.5 text-right text-xs font-extrabold tabular-nums whitespace-nowrap ${
                        tx.type === 'income'
                          ? 'text-[#0F8A5F]'
                          : tx.type === 'transfer'
                            ? 'text-slate-500'
                            : 'text-[#C93B3B]'
                      }`}
                    >
                      {tx.type === 'income' ? '+' : tx.type === 'transfer' ? '⇄ ' : '-'}
                      {formatINR(tx.amount)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
