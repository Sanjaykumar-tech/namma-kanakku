import React, { useMemo, useState } from 'react';
import { Users, Plus, Phone, MapPin, Download, CreditCard, Printer } from 'lucide-react';
import { useApp } from '../context/AppContext';
import { Modal } from '../components/ui/Modal';
import { calculateCustomerLedger, calculateTripMetrics } from '../lib/accounting';
import { exportToCSV, exportToExcel, formatDateIN, formatINR, todayISO } from '../lib/format';
import type { Customer, PaymentMode, TripPayment } from '../types';

export function CustomersPage() {
  const { lang, t, data, addCustomer, recordTripPayment } = useApp();
  const [addOpen, setAddOpen] = useState(false);
  const [selectedCustomer, setSelectedCustomer] = useState<Customer | null>(null);
  const [receiptPayment, setReceiptPayment] = useState<{ payment: TripPayment; customerName: string; tripCode: string } | null>(null);

  // Add Customer
  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [address, setAddress] = useState('');
  const [notes, setNotes] = useState('');

  // Quick Payment
  const [payTripId, setPayTripId] = useState('');
  const [payAmount, setPayAmount] = useState('');
  const [payDate, setPayDate] = useState(todayISO());
  const [payMode, setPayMode] = useState<PaymentMode>('upi');
  const [payAccountId, setPayAccountId] = useState(data.accounts.find((a) => a.scope === 'business')?.id ?? data.accounts[0]?.id ?? '');

  const ledgers = useMemo(() => {
    return data.customers
      .filter((c) => !c.deletedAt)
      .map((c) => ({
        customer: c,
        summary: calculateCustomerLedger(c, data.trips, data.tripPayments),
      }))
      .sort((a, b) => b.summary.pendingBalance - a.summary.pendingBalance);
  }, [data.customers, data.trips, data.tripPayments]);

  const handleAddCustomer = (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return;
    addCustomer({ name: name.trim(), phone: phone.trim(), address: address.trim(), notes: notes.trim() });
    setName('');
    setPhone('');
    setAddress('');
    setNotes('');
    setAddOpen(false);
  };

  const handleExport = (type: 'csv' | 'excel') => {
    const rows = ledgers.map(({ customer, summary }) => ({
      Customer: customer.name,
      Phone: customer.phone,
      Address: customer.address,
      Trips: summary.tripCount,
      'Total Billed (INR)': summary.totalBilled,
      'Received (INR)': summary.totalReceived,
      'Pending (INR)': summary.pendingBalance,
    }));
    if (type === 'csv') exportToCSV('customer-pending-ledger.csv', rows);
    else exportToExcel('customer-pending-ledger.xlsx', 'Customers', rows);
  };

  const selectedCustomerTrips = useMemo(() => {
    if (!selectedCustomer) return [];
    return data.trips
      .filter(
        (tr) =>
          !tr.deletedAt &&
          (tr.customerId === selectedCustomer.id ||
            tr.customerName.toLowerCase() === selectedCustomer.name.toLowerCase())
      )
      .map((tr) => ({ trip: tr, metrics: calculateTripMetrics(tr, data.tripPayments) }));
  }, [selectedCustomer, data.trips, data.tripPayments]);

  const selectedCustomerPayments = useMemo(() => {
    if (!selectedCustomer) return [];
    const tripIds = new Set(selectedCustomerTrips.map((x) => x.trip.id));
    return data.tripPayments
      .filter((p) => !p.deletedAt && tripIds.has(p.tripId))
      .sort((a, b) => b.paymentDate.localeCompare(a.paymentDate));
  }, [selectedCustomer, selectedCustomerTrips, data.tripPayments]);

  const handleQuickPay = (e: React.FormEvent) => {
    e.preventDefault();
    const amt = parseFloat(payAmount) || 0;
    if (!payTripId || amt <= 0 || !payAccountId || !selectedCustomer) return;
    const tr = data.trips.find((x) => x.id === payTripId);
    const created = recordTripPayment({
      tripId: payTripId,
      amount: amt,
      paymentDate: payDate,
      paymentMode: payMode,
      accountId: payAccountId,
      isAdvance: false,
      notes: `Customer payment from ${selectedCustomer.name}`,
    });
    setPayAmount('');
    setPayTripId('');
    setReceiptPayment({ payment: created, customerName: selectedCustomer.name, tripCode: tr?.tripCode ?? 'Trip' });
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-extrabold text-[#10243A] flex items-center gap-2">
            <Users className="h-6 w-6 text-[#087F8C]" />
            {t('navCustomers')}
          </h1>
          <p className="text-xs text-slate-500 mt-0.5">
            {lang === 'ta'
              ? 'நிலுவைத் தொகை என்பது வர வேண்டிய கணக்கு மட்டுமே — ரொக்க இருப்பில் சேராது.'
              : 'Pending customer dues are receivables — not counted in cash balance until paid.'}
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <button type="button" onClick={() => handleExport('csv')} className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-[#10243A] hover:bg-slate-50">
            <Download className="h-3.5 w-3.5" /> CSV
          </button>
          <button type="button" onClick={() => handleExport('excel')} className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-[#10243A] hover:bg-slate-50">
            <Download className="h-3.5 w-3.5" /> Excel
          </button>
          <button type="button" onClick={() => setAddOpen(true)} className="inline-flex items-center gap-1.5 rounded-xl bg-[#087F8C] px-4 py-2 text-xs font-bold text-white hover:bg-[#06636D]">
            <Plus className="h-4 w-4" /> {lang === 'ta' ? 'வாடிக்கையாளர் சேர்' : 'Add Customer'}
          </button>
        </div>
      </div>

      {ledgers.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-slate-300 bg-white py-14 text-center text-sm text-slate-400">
          {t('noData')}
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
          {ledgers.map(({ customer, summary }) => (
            <div key={customer.id} className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs space-y-3">
              <div>
                <h3 className="text-base font-bold text-[#10243A]">{customer.name}</h3>
                {customer.phone && (
                  <p className="mt-0.5 flex items-center gap-1.5 text-xs text-slate-500">
                    <Phone className="h-3 w-3" /> {customer.phone}
                  </p>
                )}
                {customer.address && (
                  <p className="mt-0.5 flex items-center gap-1.5 text-xs text-slate-400 truncate">
                    <MapPin className="h-3 w-3 shrink-0" /> {customer.address}
                  </p>
                )}
              </div>

              <div className="grid grid-cols-3 gap-2 text-center text-xs">
                <div className="rounded-xl bg-[#F3F6FA] p-2">
                  <div className="text-[10px] text-slate-500">Billed</div>
                  <div className="font-bold tabular-nums text-[#10243A]">{formatINR(summary.totalBilled)}</div>
                </div>
                <div className="rounded-xl bg-[#E8F7F0] p-2">
                  <div className="text-[10px] text-[#0F8A5F]">{t('received')}</div>
                  <div className="font-bold tabular-nums text-[#0F8A5F]">{formatINR(summary.totalReceived)}</div>
                </div>
                <div className="rounded-xl bg-amber-50 p-2">
                  <div className="text-[10px] text-amber-700">{t('pending')}</div>
                  <div className="font-extrabold tabular-nums text-amber-800">{formatINR(summary.pendingBalance)}</div>
                </div>
              </div>

              <button
                type="button"
                onClick={() => {
                  setSelectedCustomer(customer);
                  const firstPending = data.trips.find(
                    (tr) =>
                      !tr.deletedAt &&
                      (tr.customerId === customer.id || tr.customerName === customer.name) &&
                      calculateTripMetrics(tr, data.tripPayments).pendingBalance > 0
                  );
                  if (firstPending) {
                    setPayTripId(firstPending.id);
                    setPayAmount(String(calculateTripMetrics(firstPending, data.tripPayments).pendingBalance));
                  }
                }}
                className="flex w-full items-center justify-center gap-2 rounded-xl bg-[#10243A] py-2 text-xs font-bold text-white hover:bg-[#1A3654]"
              >
                <CreditCard className="h-3.5 w-3.5" />
                {lang === 'ta' ? 'கணக்கு & பணம் பெறு' : 'View Ledger & Receive Payment'}
              </button>
            </div>
          ))}
        </div>
      )}

      {/* Add Customer Modal */}
      <Modal open={addOpen} onClose={() => setAddOpen(false)} title={lang === 'ta' ? 'புதிய வாடிக்கையாளர்' : 'Add Customer'}>
        <form onSubmit={handleAddCustomer} className="space-y-3.5">
          <div>
            <label className="text-xs font-semibold text-slate-600">Name *</label>
            <input type="text" required value={name} onChange={(e) => setName(e.target.value)} className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2 text-sm" />
          </div>
          <div>
            <label className="text-xs font-semibold text-slate-600">Phone</label>
            <input type="tel" value={phone} onChange={(e) => setPhone(e.target.value)} className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2 text-sm" />
          </div>
          <div>
            <label className="text-xs font-semibold text-slate-600">Address</label>
            <input type="text" value={address} onChange={(e) => setAddress(e.target.value)} className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2 text-sm" />
          </div>
          <div>
            <label className="text-xs font-semibold text-slate-600">{t('notes')}</label>
            <input type="text" value={notes} onChange={(e) => setNotes(e.target.value)} className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2 text-sm" />
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <button type="button" onClick={() => setAddOpen(false)} className="rounded-xl border border-slate-300 px-4 py-2 text-sm">{t('cancel')}</button>
            <button type="submit" className="rounded-xl bg-[#087F8C] px-5 py-2 text-sm font-bold text-white">{t('save')}</button>
          </div>
        </form>
      </Modal>

      {/* Customer Ledger & Payment Modal */}
      <Modal
        open={Boolean(selectedCustomer)}
        onClose={() => setSelectedCustomer(null)}
        title={selectedCustomer?.name ?? ''}
        subtitle={selectedCustomer?.phone}
        size="lg"
      >
        {selectedCustomer && (
          <div className="space-y-5">
            {/* Record Payment Form */}
            {selectedCustomerTrips.some((x) => x.metrics.pendingBalance > 0) && (
              <form onSubmit={handleQuickPay} className="rounded-2xl border border-[#087F8C]/20 bg-[#E6F4F5]/50 p-4 space-y-3">
                <div className="text-xs font-bold text-[#10243A]">{t('recordPayment')}</div>
                <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                  <select
                    required
                    value={payTripId}
                    onChange={(e) => {
                      setPayTripId(e.target.value);
                      const found = selectedCustomerTrips.find((x) => x.trip.id === e.target.value);
                      if (found) setPayAmount(String(found.metrics.pendingBalance));
                    }}
                    className="rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs"
                  >
                    <option value="">Select pending trip...</option>
                    {selectedCustomerTrips
                      .filter((x) => x.metrics.pendingBalance > 0)
                      .map(({ trip, metrics }) => (
                        <option key={trip.id} value={trip.id}>
                          {trip.tripCode} ({t('pending')}: {formatINR(metrics.pendingBalance)})
                        </option>
                      ))}
                  </select>
                  <input type="number" required min="1" value={payAmount} onChange={(e) => setPayAmount(e.target.value)} placeholder="Amount ₹" className="rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs font-bold" />
                  <input type="date" required value={payDate} onChange={(e) => setPayDate(e.target.value)} className="rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs" />
                  <select value={payMode} onChange={(e) => setPayMode(e.target.value as PaymentMode)} className="rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs">
                    <option value="upi">UPI</option>
                    <option value="bank">{t('bank')}</option>
                    <option value="cash">{t('cash')}</option>
                  </select>
                </div>
                <div className="flex justify-between gap-2">
                  <select value={payAccountId} onChange={(e) => setPayAccountId(e.target.value)} className="flex-1 rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs">
                    {data.accounts.map((a) => (
                      <option key={a.id} value={a.id}>{a.name} ({a.scope})</option>
                    ))}
                  </select>
                  <button type="submit" className="rounded-xl bg-[#0F8A5F] px-4 py-2 text-xs font-bold text-white">
                    {t('save')}
                  </button>
                </div>
              </form>
            )}

            {/* Payment History */}
            <div>
              <h4 className="text-xs font-bold uppercase text-slate-500 mb-2">Payment History</h4>
              {selectedCustomerPayments.length === 0 ? (
                <p className="text-xs text-slate-400">No payments yet.</p>
              ) : (
                <div className="space-y-2">
                  {selectedCustomerPayments.map((p) => {
                    const tr = data.trips.find((x) => x.id === p.tripId);
                    return (
                      <div key={p.id} className="flex items-center justify-between rounded-xl border border-slate-100 bg-[#F3F6FA] px-3 py-2 text-xs">
                        <div>
                          <div className="font-bold text-[#10243A]">
                            {p.receiptNo} • {tr?.tripCode ?? ''} {p.isAdvance ? '(Advance)' : ''}
                          </div>
                          <div className="text-slate-500">{formatDateIN(p.paymentDate)} • {p.paymentMode.toUpperCase()}</div>
                        </div>
                        <div className="flex items-center gap-2">
                          <span className="font-extrabold text-[#0F8A5F] tabular-nums">{formatINR(p.amount)}</span>
                          <button
                            type="button"
                            onClick={() => setReceiptPayment({ payment: p, customerName: selectedCustomer.name, tripCode: tr?.tripCode ?? 'Trip' })}
                            className="rounded-lg bg-white p-1.5 text-slate-600 border border-slate-200 hover:text-[#087F8C]"
                            title="Print Receipt"
                          >
                            <Printer className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          </div>
        )}
      </Modal>

      {/* Printable Receipt Modal */}
      <Modal
        open={Boolean(receiptPayment)}
        onClose={() => setReceiptPayment(null)}
        title="Payment Receipt"
        size="sm"
      >
        {receiptPayment && (
          <div className="space-y-4">
            <div className="rounded-2xl border border-slate-200 p-5 text-sm space-y-2">
              <div className="text-center border-b border-slate-100 pb-3">
                <div className="text-lg font-extrabold text-[#10243A]">{t('brand')}</div>
                <div className="text-[11px] text-[#087F8C]">{data.family.name} • {data.family.vehicleNumber}</div>
                <div className="mt-1 text-xs font-bold uppercase text-slate-500">Payment Receipt</div>
              </div>
              <div className="flex justify-between pt-2">
                <span className="text-slate-500">Receipt No</span>
                <span className="font-bold">{receiptPayment.payment.receiptNo}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-500">{t('date')}</span>
                <span className="font-semibold">{formatDateIN(receiptPayment.payment.paymentDate)}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-500">{t('customer')}</span>
                <span className="font-semibold">{receiptPayment.customerName}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-500">{t('tripId')}</span>
                <span className="font-semibold">{receiptPayment.tripCode}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-500">Mode</span>
                <span className="font-semibold uppercase">{receiptPayment.payment.paymentMode}</span>
              </div>
              <div className="flex justify-between border-t border-slate-200 pt-3 text-base font-extrabold text-[#0F8A5F]">
                <span>Amount Received</span>
                <span className="tabular-nums">{formatINR(receiptPayment.payment.amount)}</span>
              </div>
            </div>
            <button
              type="button"
              onClick={() => window.print()}
              className="flex w-full items-center justify-center gap-2 rounded-xl bg-[#10243A] py-2.5 text-sm font-bold text-white no-print"
            >
              <Printer className="h-4 w-4" /> {t('printPdf')}
            </button>
          </div>
        )}
      </Modal>
    </div>
  );
}
