import { useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import { Truck, TrendingUp, TrendingDown, Fuel, Wrench, Route, ArrowRight } from 'lucide-react';
import { useApp } from '../context/AppContext';
import { StatCard } from '../components/ui/StatCard';
import {
  addMoney,
  calculateAccountBalance,
  calculateDieselMileage,
  calculateScopeSummary,
  calculateTripMetrics,
} from '../lib/accounting';
import { currentMonthKey, formatINR, todayISO } from '../lib/format';

export function LorryBusinessPage() {
  const { lang, t, data } = useApp();
  const navigate = useNavigate();

  const stats = useMemo(() => {
    const monthStart = `${currentMonthKey()}-01`;
    const summary = calculateScopeSummary(data.transactions, 'business', data.accounts, monthStart, todayISO());
    const activeTrips = data.trips.filter((tr) => !tr.deletedAt);
    const totalTripProfit = activeTrips.reduce(
      (acc, tr) => addMoney(acc, calculateTripMetrics(tr, data.tripPayments).estimatedProfit),
      0
    );
    const totalPending = activeTrips.reduce(
      (acc, tr) => addMoney(acc, calculateTripMetrics(tr, data.tripPayments).pendingBalance),
      0
    );
    const mileage = calculateDieselMileage(data.dieselLogs);
    const bizCash = data.accounts
      .filter((a) => a.scope === 'business')
      .reduce((acc, a) => addMoney(acc, calculateAccountBalance(a, data.transactions, data.loans)), 0);
    const totalMaintenance = data.maintenanceLogs
      .filter((m) => !m.deletedAt)
      .reduce((acc, m) => addMoney(acc, m.amount), 0);

    return { summary, totalTripProfit, totalPending, mileage, bizCash, totalMaintenance, tripCount: activeTrips.length };
  }, [data]);

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-extrabold text-[#10243A] flex items-center gap-2">
            <Truck className="h-6 w-6 text-[#087F8C]" />
            {t('navBusiness')}
          </h1>
          <p className="text-xs text-slate-500 mt-0.5">
            {data.family.vehicleNumber} • {data.family.vehicleName}
          </p>
        </div>
        <button
          type="button"
          onClick={() => navigate('/trips?new=1')}
          className="inline-flex items-center justify-center gap-2 rounded-xl bg-[#087F8C] px-4 py-2.5 text-sm font-bold text-white hover:bg-[#06636D]"
        >
          <Route className="h-4 w-4" />
          {t('qaAddTrip')}
        </button>
      </div>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard label={t('monthlyBizIncome')} value={stats.summary.income} icon={<TrendingUp className="h-5 w-5" />} tone="income" />
        <StatCard label={t('monthlyBizExpense')} value={stats.summary.expense} icon={<TrendingDown className="h-5 w-5" />} tone="expense" />
        <StatCard label={t('lorryProfit')} value={stats.summary.netOperatingProfit} icon={<Truck className="h-5 w-5" />} tone={stats.summary.netOperatingProfit >= 0 ? 'teal' : 'expense'} />
        <StatCard label={lang === 'ta' ? 'தொழில் கணக்கு இருப்பு' : 'Business Cash & Bank'} value={stats.bizCash} icon={<Truck className="h-5 w-5" />} tone="navy" />
      </div>

      <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
        <div className="rounded-2xl border border-slate-200 bg-white p-5">
          <div className="flex items-center justify-between mb-3">
            <span className="text-sm font-bold text-[#10243A] flex items-center gap-2">
              <Route className="h-4 w-4 text-[#087F8C]" />
              {t('navTrips')} ({stats.tripCount})
            </span>
            <button onClick={() => navigate('/trips')} className="text-xs font-semibold text-[#087F8C] flex items-center gap-1">
              Open <ArrowRight className="h-3.5 w-3.5" />
            </button>
          </div>
          <div className="space-y-2 text-sm">
            <div className="flex justify-between">
              <span className="text-slate-500">{lang === 'ta' ? 'மதிப்பிடப்பட்ட பயண லாபம்' : 'Est. Trip Profit'}</span>
              <span className="font-bold text-[#0F8A5F] tabular-nums">{formatINR(stats.totalTripProfit)}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-slate-500">{t('customerPending')}</span>
              <span className="font-bold text-amber-700 tabular-nums">{formatINR(stats.totalPending)}</span>
            </div>
          </div>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-5">
          <div className="flex items-center justify-between mb-3">
            <span className="text-sm font-bold text-[#10243A] flex items-center gap-2">
              <Fuel className="h-4 w-4 text-amber-600" />
              {lang === 'ta' ? 'டீசல் & மைலேஜ்' : 'Diesel & Mileage'}
            </span>
            <button onClick={() => navigate('/diesel-maintenance?tab=diesel')} className="text-xs font-semibold text-[#087F8C] flex items-center gap-1">
              Open <ArrowRight className="h-3.5 w-3.5" />
            </button>
          </div>
          <div className="space-y-2 text-sm">
            <div className="flex justify-between">
              <span className="text-slate-500">{lang === 'ta' ? 'சராசரி மைலேஜ்' : 'Avg Mileage'}</span>
              <span className="font-bold text-[#087F8C] tabular-nums">{stats.mileage.avgMileageKmPerLitre} km/L</span>
            </div>
            <div className="flex justify-between">
              <span className="text-slate-500">{lang === 'ta' ? 'மொத்த டீசல் செலவு' : 'Total Diesel Spent'}</span>
              <span className="font-bold text-[#C93B3B] tabular-nums">{formatINR(stats.mileage.totalSpent)}</span>
            </div>
          </div>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-5">
          <div className="flex items-center justify-between mb-3">
            <span className="text-sm font-bold text-[#10243A] flex items-center gap-2">
              <Wrench className="h-4 w-4 text-slate-600" />
              {lang === 'ta' ? 'பராமரிப்பு' : 'Maintenance'}
            </span>
            <button onClick={() => navigate('/diesel-maintenance?tab=maintenance')} className="text-xs font-semibold text-[#087F8C] flex items-center gap-1">
              Open <ArrowRight className="h-3.5 w-3.5" />
            </button>
          </div>
          <div className="space-y-2 text-sm">
            <div className="flex justify-between">
              <span className="text-slate-500">{lang === 'ta' ? 'மொத்த பராமரிப்பு' : 'Total Logged Cost'}</span>
              <span className="font-bold text-[#C93B3B] tabular-nums">{formatINR(stats.totalMaintenance)}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-slate-500">{lang === 'ta' ? 'ஆவணங்கள்' : 'Vehicle Documents'}</span>
              <span className="font-bold text-[#10243A]">{data.vehicleDocuments.length}</span>
            </div>
          </div>
        </div>
      </div>

      {/* Business Accounts List */}
      <div className="rounded-2xl border border-slate-200 bg-white p-5">
        <h2 className="text-base font-bold text-[#10243A] mb-3">
          {lang === 'ta' ? 'தொழில் வங்கி & ரொக்கக் கணக்குகள்' : 'Business Cash & Bank Accounts'}
        </h2>
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {data.accounts
            .filter((a) => a.scope === 'business')
            .map((a) => (
              <div key={a.id} className="rounded-xl border border-slate-100 bg-[#F3F6FA] p-4">
                <div className="text-xs font-semibold uppercase text-slate-500">{a.accountType}</div>
                <div className="mt-1 text-sm font-bold text-[#10243A]">{a.name}</div>
                <div className="mt-2 text-xl font-extrabold tabular-nums text-[#087F8C]">
                  {formatINR(calculateAccountBalance(a, data.transactions, data.loans))}
                </div>
              </div>
            ))}
        </div>
      </div>
    </div>
  );
}
