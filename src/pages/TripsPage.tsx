import React, { useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { Plus, Search, Trash2, CreditCard, Route, CheckCircle2 } from 'lucide-react';
import { useApp } from '../context/AppContext';
import { Modal } from '../components/ui/Modal';
import { calculateTripMetrics } from '../lib/accounting';
import { formatDateIN, formatINR, todayISO } from '../lib/format';
import type { PaymentMode, Trip, TripStatus } from '../types';

export function TripsPage() {
  const { lang, t, data, addTrip, recordTripPayment, softDeleteTrip } = useApp();
  const [searchParams, setSearchParams] = useSearchParams();
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<string>('all');
  const [createOpen, setCreateOpen] = useState(searchParams.get('new') === '1');
  const [paymentTrip, setPaymentTrip] = useState<Trip | null>(null);

  // Create Trip Form State
  const [tripDate, setTripDate] = useState(todayISO());
  const [customerId, setCustomerId] = useState('');
  const [customerName, setCustomerName] = useState('');
  const [startLocation, setStartLocation] = useState('');
  const [destination, setDestination] = useState('');
  const [freightAmount, setFreightAmount] = useState('');
  const [advanceAmount, setAdvanceAmount] = useState('');
  const [advanceMode, setAdvanceMode] = useState<PaymentMode>('upi');
  const [advanceAccountId, setAdvanceAccountId] = useState(data.accounts.find((a) => a.scope === 'business')?.id ?? data.accounts[0]?.id ?? '');
  const [startOdo, setStartOdo] = useState('');
  const [endOdo, setEndOdo] = useState('');
  const [dieselLitres, setDieselLitres] = useState('');
  const [dieselAmount, setDieselAmount] = useState('');
  const [tollAmount, setTollAmount] = useState('');
  const [loadingAmount, setLoadingAmount] = useState('');
  const [driverBata, setDriverBata] = useState('');
  const [otherExpenses, setOtherExpenses] = useState('');
  const [notes, setNotes] = useState('');

  // Partial Payment Modal State
  const [payAmount, setPayAmount] = useState('');
  const [payDate, setPayDate] = useState(todayISO());
  const [payMode, setPayMode] = useState<PaymentMode>('bank');
  const [payAccountId, setPayAccountId] = useState(data.accounts.find((a) => a.scope === 'business')?.id ?? data.accounts[0]?.id ?? '');
  const [payNotes, setPayNotes] = useState('');

  const filteredTrips = useMemo(() => {
    return data.trips
      .filter((tr) => !tr.deletedAt)
      .map((tr) => ({ trip: tr, metrics: calculateTripMetrics(tr, data.tripPayments) }))
      .filter(({ trip, metrics }) => {
        if (statusFilter !== 'all' && metrics.computedStatus !== statusFilter) return false;
        if (!search.trim()) return true;
        const q = search.toLowerCase();
        return (
          trip.tripCode.toLowerCase().includes(q) ||
          trip.customerName.toLowerCase().includes(q) ||
          trip.startLocation.toLowerCase().includes(q) ||
          trip.destination.toLowerCase().includes(q)
        );
      });
  }, [data.trips, data.tripPayments, search, statusFilter]);

  const handleCreateTrip = (e: React.FormEvent) => {
    e.preventDefault();
    const freight = parseFloat(freightAmount) || 0;
    const adv = parseFloat(advanceAmount) || 0;
    const selectedCust = data.customers.find((c) => c.id === customerId);
    const finalCustName = selectedCust?.name || customerName.trim();
    if (!finalCustName || !startLocation.trim() || !destination.trim() || freight <= 0) return;

    addTrip(
      {
        tripDate,
        customerId: selectedCust?.id,
        customerName: finalCustName,
        startLocation: startLocation.trim(),
        destination: destination.trim(),
        freightAmount: freight,
        startOdometer: parseFloat(startOdo) || 0,
        endOdometer: parseFloat(endOdo) || 0,
        dieselLitres: parseFloat(dieselLitres) || 0,
        dieselAmount: parseFloat(dieselAmount) || 0,
        tollAmount: parseFloat(tollAmount) || 0,
        loadingAmount: parseFloat(loadingAmount) || 0,
        driverBata: parseFloat(driverBata) || 0,
        otherExpenses: parseFloat(otherExpenses) || 0,
        status: 'completed',
        notes: notes.trim(),
      },
      adv > 0 && advanceAccountId
        ? { amount: adv, paymentMode: advanceMode, accountId: advanceAccountId }
        : undefined
    );

    setCreateOpen(false);
    setSearchParams({});
    setFreightAmount('');
    setAdvanceAmount('');
    setStartLocation('');
    setDestination('');
    setCustomerName('');
    setStartOdo('');
    setEndOdo('');
    setDieselLitres('');
    setDieselAmount('');
    setTollAmount('');
    setLoadingAmount('');
    setDriverBata('');
    setOtherExpenses('');
    setNotes('');
  };

  const handleRecordPayment = (e: React.FormEvent) => {
    e.preventDefault();
    if (!paymentTrip) return;
    const amt = parseFloat(payAmount) || 0;
    if (amt <= 0 || !payAccountId) return;

    recordTripPayment({
      tripId: paymentTrip.id,
      amount: amt,
      paymentDate: payDate,
      paymentMode: payMode,
      accountId: payAccountId,
      isAdvance: false,
      notes: payNotes,
    });
    setPaymentTrip(null);
    setPayAmount('');
    setPayNotes('');
  };

  const statusBadge = (s: TripStatus) => {
    const map: Record<TripStatus, string> = {
      draft: 'bg-slate-100 text-slate-600',
      in_progress: 'bg-sky-100 text-sky-700',
      completed: 'bg-indigo-100 text-indigo-700',
      partially_paid: 'bg-amber-100 text-amber-800',
      paid: 'bg-emerald-100 text-emerald-700',
    };
    const labelMap: Record<TripStatus, string> = {
      draft: t('statusDraft'),
      in_progress: t('statusInProgress'),
      completed: t('statusCompleted'),
      partially_paid: t('statusPartiallyPaid'),
      paid: t('statusPaid'),
    };
    return (
      <span className={`rounded-full px-2.5 py-0.5 text-[11px] font-bold ${map[s]}`}>
        {labelMap[s]}
      </span>
    );
  };

  const liveCost =
    (parseFloat(dieselAmount) || 0) +
    (parseFloat(tollAmount) || 0) +
    (parseFloat(loadingAmount) || 0) +
    (parseFloat(driverBata) || 0) +
    (parseFloat(otherExpenses) || 0);
  const liveProfit = (parseFloat(freightAmount) || 0) - liveCost;

  return (
    <div className="space-y-5">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-extrabold text-[#10243A] flex items-center gap-2">
            <Route className="h-6 w-6 text-[#087F8C]" />
            {t('navTrips')}
          </h1>
          <p className="text-xs text-slate-500 mt-0.5">
            {lang === 'ta'
              ? 'முன்பணம் தனிப் பண வரவாக பதிவு செய்யப்படும் (இரட்டைக் கணக்கு வராது).'
              : 'Advances are recorded as trip payments — never double-counted as extra income.'}
          </p>
        </div>
        <button
          type="button"
          onClick={() => setCreateOpen(true)}
          className="inline-flex items-center justify-center gap-2 rounded-xl bg-[#087F8C] px-4 py-2.5 text-sm font-bold text-white hover:bg-[#06636D]"
        >
          <Plus className="h-4 w-4" />
          {t('qaAddTrip')}
        </button>
      </div>

      {/* Filters */}
      <div className="flex flex-col gap-3 rounded-2xl border border-slate-200 bg-white p-3.5 sm:flex-row">
        <div className="relative flex-1">
          <Search className="absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder={t('search')}
            className="w-full rounded-xl border border-slate-200 bg-[#F3F6FA] py-2 pl-9 pr-3 text-sm focus:border-[#087F8C] focus:bg-white focus:outline-none"
          />
        </div>
        <select
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
          className="rounded-xl border border-slate-200 bg-[#F3F6FA] px-3 py-2 text-sm font-medium"
        >
          <option value="all">{t('all')}</option>
          <option value="draft">{t('statusDraft')}</option>
          <option value="in_progress">{t('statusInProgress')}</option>
          <option value="completed">{t('statusCompleted')}</option>
          <option value="partially_paid">{t('statusPartiallyPaid')}</option>
          <option value="paid">{t('statusPaid')}</option>
        </select>
      </div>

      {/* Trip Cards / Table */}
      {filteredTrips.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-slate-300 bg-white py-14 text-center text-sm text-slate-400">
          {t('noData')}
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-4 xl:grid-cols-2">
          {filteredTrips.map(({ trip, metrics }) => (
            <div key={trip.id} className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs space-y-4">
              <div className="flex items-start justify-between gap-2">
                <div>
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="text-sm font-extrabold text-[#10243A]">{trip.tripCode}</span>
                    {statusBadge(metrics.computedStatus)}
                  </div>
                  <div className="mt-1 text-base font-bold text-[#10243A]">
                    {trip.startLocation} → {trip.destination}
                  </div>
                  <div className="text-xs text-slate-500">
                    {trip.customerName} • {formatDateIN(trip.tripDate)}
                    {metrics.distanceKm > 0 ? ` • ${metrics.distanceKm} km` : ''}
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => softDeleteTrip(trip.id)}
                  className="rounded-lg p-1.5 text-slate-400 hover:bg-red-50 hover:text-red-600"
                  title={t('delete')}
                >
                  <Trash2 className="h-4 w-4" />
                </button>
              </div>

              <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4 text-xs">
                <div className="rounded-xl bg-[#F3F6FA] p-2.5">
                  <div className="text-slate-500">{t('freightAmount')}</div>
                  <div className="mt-0.5 text-sm font-extrabold tabular-nums text-[#10243A]">
                    {formatINR(trip.freightAmount)}
                  </div>
                </div>
                <div className="rounded-xl bg-[#E8F7F0] p-2.5">
                  <div className="text-[#0F8A5F]">{t('received')}</div>
                  <div className="mt-0.5 text-sm font-extrabold tabular-nums text-[#0F8A5F]">
                    {formatINR(metrics.totalReceived)}
                  </div>
                </div>
                <div className="rounded-xl bg-amber-50 p-2.5">
                  <div className="text-amber-700">{t('pending')}</div>
                  <div className="mt-0.5 text-sm font-extrabold tabular-nums text-amber-800">
                    {formatINR(metrics.pendingBalance)}
                  </div>
                </div>
                <div className="rounded-xl bg-[#E6F4F5] p-2.5">
                  <div className="text-[#087F8C]">{t('estimatedProfit')}</div>
                  <div className={`mt-0.5 text-sm font-extrabold tabular-nums ${metrics.estimatedProfit >= 0 ? 'text-[#087F8C]' : 'text-[#C93B3B]'}`}>
                    {formatINR(metrics.estimatedProfit)}
                  </div>
                </div>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 pt-3 text-xs text-slate-500">
                <span>
                  {t('tripCost')}: <strong className="text-[#C93B3B] tabular-nums">{formatINR(metrics.tripCost)}</strong>
                  {' '}(D: {formatINR(trip.dieselAmount)} • T: {formatINR(trip.tollAmount)} • B: {formatINR(trip.driverBata)})
                </span>
                {metrics.pendingBalance > 0 ? (
                  <button
                    type="button"
                    onClick={() => {
                      setPaymentTrip(trip);
                      setPayAmount(String(metrics.pendingBalance));
                    }}
                    className="inline-flex items-center gap-1.5 rounded-xl bg-[#087F8C] px-3 py-1.5 text-xs font-bold text-white hover:bg-[#06636D]"
                  >
                    <CreditCard className="h-3.5 w-3.5" />
                    {t('recordPayment')}
                  </button>
                ) : (
                  <span className="inline-flex items-center gap-1 text-xs font-bold text-[#0F8A5F]">
                    <CheckCircle2 className="h-4 w-4" />
                    {t('statusPaid')}
                  </span>
                )}
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Create Trip Modal */}
      <Modal open={createOpen} onClose={() => { setCreateOpen(false); setSearchParams({}); }} title={t('qaAddTrip')} size="lg">
        <form onSubmit={handleCreateTrip} className="space-y-4">
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label className="text-xs font-semibold text-slate-600">{t('date')}</label>
              <input type="date" required value={tripDate} onChange={(e) => setTripDate(e.target.value)} className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2 text-sm" />
            </div>
            <div>
              <label className="text-xs font-semibold text-slate-600">{t('customer')}</label>
              <select
                value={customerId}
                onChange={(e) => {
                  setCustomerId(e.target.value);
                  const found = data.customers.find((c) => c.id === e.target.value);
                  if (found) setCustomerName(found.name);
                }}
                className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
              >
                <option value="">— {lang === 'ta' ? 'புதிய வாடிக்கையாளர் தட்டச்சு செய்' : 'Or type new customer'} —</option>
                {data.customers.filter((c) => !c.deletedAt).map((c) => (
                  <option key={c.id} value={c.id}>{c.name}</option>
                ))}
              </select>
            </div>
            {!customerId && (
              <div className="sm:col-span-2">
                <label className="text-xs font-semibold text-slate-600">{t('customer')} Name *</label>
                <input type="text" required value={customerName} onChange={(e) => setCustomerName(e.target.value)} className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2 text-sm" placeholder="e.g. Sri Murugan Traders" />
              </div>
            )}
            <div>
              <label className="text-xs font-semibold text-slate-600">{t('fromLocation')} *</label>
              <input type="text" required value={startLocation} onChange={(e) => setStartLocation(e.target.value)} className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2 text-sm" placeholder="Coimbatore" />
            </div>
            <div>
              <label className="text-xs font-semibold text-slate-600">{t('destination')} *</label>
              <input type="text" required value={destination} onChange={(e) => setDestination(e.target.value)} className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2 text-sm" placeholder="Chennai" />
            </div>
            <div>
              <label className="text-xs font-semibold text-slate-600">{t('freightAmount')} (₹) *</label>
              <input type="number" required min="1" value={freightAmount} onChange={(e) => setFreightAmount(e.target.value)} className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2 text-sm font-bold" />
            </div>
            <div>
              <label className="text-xs font-semibold text-slate-600">{t('advanceReceived')} (₹)</label>
              <input type="number" min="0" value={advanceAmount} onChange={(e) => setAdvanceAmount(e.target.value)} className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2 text-sm" />
            </div>
            {parseFloat(advanceAmount) > 0 && (
              <>
                <div>
                  <label className="text-xs font-semibold text-slate-600">Advance {t('account')}</label>
                  <select value={advanceAccountId} onChange={(e) => setAdvanceAccountId(e.target.value)} className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2 text-sm">
                    {data.accounts.map((a) => (
                      <option key={a.id} value={a.id}>{a.name} ({a.scope})</option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="text-xs font-semibold text-slate-600">{t('paymentMode')}</label>
                  <select value={advanceMode} onChange={(e) => setAdvanceMode(e.target.value as PaymentMode)} className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2 text-sm">
                    <option value="upi">UPI</option>
                    <option value="cash">{t('cash')}</option>
                    <option value="bank">{t('bank')}</option>
                    <option value="other">{t('other')}</option>
                  </select>
                </div>
              </>
            )}
          </div>

          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 border-t border-slate-100 pt-3">
            <div>
              <label className="text-xs font-medium text-slate-500">{t('startOdo')}</label>
              <input type="number" value={startOdo} onChange={(e) => setStartOdo(e.target.value)} className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2 text-sm" />
            </div>
            <div>
              <label className="text-xs font-medium text-slate-500">{t('endOdo')}</label>
              <input type="number" value={endOdo} onChange={(e) => setEndOdo(e.target.value)} className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2 text-sm" />
            </div>
            <div>
              <label className="text-xs font-medium text-slate-500">{t('dieselLitres')}</label>
              <input type="number" value={dieselLitres} onChange={(e) => setDieselLitres(e.target.value)} className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2 text-sm" />
            </div>
            <div>
              <label className="text-xs font-medium text-slate-500">{t('dieselAmount')}</label>
              <input type="number" value={dieselAmount} onChange={(e) => setDieselAmount(e.target.value)} className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2 text-sm" />
            </div>
            <div>
              <label className="text-xs font-medium text-slate-500">{t('toll')}</label>
              <input type="number" value={tollAmount} onChange={(e) => setTollAmount(e.target.value)} className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2 text-sm" />
            </div>
            <div>
              <label className="text-xs font-medium text-slate-500">{t('loadingUnloading')}</label>
              <input type="number" value={loadingAmount} onChange={(e) => setLoadingAmount(e.target.value)} className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2 text-sm" />
            </div>
            <div>
              <label className="text-xs font-medium text-slate-500">{t('driverBata')}</label>
              <input type="number" value={driverBata} onChange={(e) => setDriverBata(e.target.value)} className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2 text-sm" />
            </div>
            <div>
              <label className="text-xs font-medium text-slate-500">{t('otherExpenses')}</label>
              <input type="number" value={otherExpenses} onChange={(e) => setOtherExpenses(e.target.value)} className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2 text-sm" />
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl bg-[#F3F6FA] p-3 text-xs font-bold">
            <span>{t('tripCost')}: <span className="text-[#C93B3B]">{formatINR(liveCost)}</span></span>
            <span>{t('estimatedProfit')}: <span className={liveProfit >= 0 ? 'text-[#0F8A5F]' : 'text-[#C93B3B]'}>{formatINR(liveProfit)}</span></span>
          </div>

          <div>
            <label className="text-xs font-medium text-slate-500">{t('notes')}</label>
            <input type="text" value={notes} onChange={(e) => setNotes(e.target.value)} className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2 text-sm" />
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <button type="button" onClick={() => setCreateOpen(false)} className="rounded-xl border border-slate-300 px-4 py-2 text-sm font-medium">{t('cancel')}</button>
            <button type="submit" className="rounded-xl bg-[#087F8C] px-5 py-2 text-sm font-bold text-white hover:bg-[#06636D]">{t('save')}</button>
          </div>
        </form>
      </Modal>

      {/* Record Partial Payment Modal */}
      <Modal
        open={Boolean(paymentTrip)}
        onClose={() => setPaymentTrip(null)}
        title={t('recordPayment')}
        subtitle={paymentTrip ? `${paymentTrip.tripCode} — ${paymentTrip.customerName}` : ''}
      >
        <form onSubmit={handleRecordPayment} className="space-y-3.5">
          <div>
            <label className="text-xs font-semibold text-slate-600">{t('amount')} *</label>
            <input type="number" required min="1" value={payAmount} onChange={(e) => setPayAmount(e.target.value)} className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2.5 text-sm font-bold" />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="text-xs font-semibold text-slate-600">{t('date')}</label>
              <input type="date" required value={payDate} onChange={(e) => setPayDate(e.target.value)} className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2 text-sm" />
            </div>
            <div>
              <label className="text-xs font-semibold text-slate-600">{t('paymentMode')}</label>
              <select value={payMode} onChange={(e) => setPayMode(e.target.value as PaymentMode)} className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2 text-sm">
                <option value="bank">{t('bank')}</option>
                <option value="upi">UPI</option>
                <option value="cash">{t('cash')}</option>
                <option value="other">{t('other')}</option>
              </select>
            </div>
          </div>
          <div>
            <label className="text-xs font-semibold text-slate-600">{t('account')}</label>
            <select value={payAccountId} onChange={(e) => setPayAccountId(e.target.value)} className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2 text-sm">
              {data.accounts.map((a) => (
                <option key={a.id} value={a.id}>{a.name} ({a.scope})</option>
              ))}
            </select>
          </div>
          <div>
            <label className="text-xs font-semibold text-slate-600">{t('notes')}</label>
            <input type="text" value={payNotes} onChange={(e) => setPayNotes(e.target.value)} className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2 text-sm" placeholder="NEFT ref / cheque / cash" />
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <button type="button" onClick={() => setPaymentTrip(null)} className="rounded-xl border border-slate-300 px-4 py-2 text-sm font-medium">{t('cancel')}</button>
            <button type="submit" className="rounded-xl bg-[#0F8A5F] px-5 py-2 text-sm font-bold text-white hover:bg-emerald-700">{t('save')}</button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
