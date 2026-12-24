import React, { useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { Fuel, Wrench, FileText, Plus, Trash2, AlertTriangle, CheckCircle2 } from 'lucide-react';
import { useApp } from '../context/AppContext';
import { Modal } from '../components/ui/Modal';
import { calculateDieselMileage } from '../lib/accounting';
import { daysUntil, formatDateIN, formatINR, todayISO } from '../lib/format';
import type { MaintenanceType, PaymentMode, VehicleDocType } from '../types';

export function DieselMaintenancePage() {
  const { lang, t, data, addDieselLog, softDeleteDieselLog, addMaintenanceLog, softDeleteMaintenanceLog, addVehicleDocument, deleteVehicleDocument } = useApp();
  const [searchParams, setSearchParams] = useSearchParams();
  const tab = (searchParams.get('tab') as 'diesel' | 'maintenance' | 'documents') || 'diesel';

  const [dieselModal, setDieselModal] = useState(false);
  const [maintModal, setMaintModal] = useState(false);
  const [docModal, setDocModal] = useState(false);

  // Diesel Form
  const [dDate, setDDate] = useState(todayISO());
  const [dLitres, setDLitres] = useState('');
  const [dRate, setDRate] = useState('93');
  const [dOdo, setDOdo] = useState('');
  const [dStation, setDStation] = useState('');
  const [dMode, setDMode] = useState<PaymentMode>('cash');
  const [dAccountId, setDAccountId] = useState(data.accounts.find((a) => a.scope === 'business')?.id ?? data.accounts[0]?.id ?? '');

  // Maintenance Form
  const [mDate, setMDate] = useState(todayISO());
  const [mType, setMType] = useState<MaintenanceType>('service');
  const [mGarage, setMGarage] = useState('');
  const [mAmount, setMAmount] = useState('');
  const [mOdo, setMOdo] = useState('');
  const [mNextDate, setMNextDate] = useState('');
  const [mDesc, setMDesc] = useState('');
  const [mAccountId, setMAccountId] = useState(data.accounts.find((a) => a.scope === 'business')?.id ?? data.accounts[0]?.id ?? '');

  // Vehicle Doc Form
  const [docType, setDocType] = useState<VehicleDocType>('insurance');
  const [docNo, setDocNo] = useState('');
  const [docProvider, setDocProvider] = useState('');
  const [docExpiry, setDocExpiry] = useState('');
  const [docAmount, setDocAmount] = useState('');
  const [docReminder, setDocReminder] = useState('30');

  const mileage = useMemo(() => calculateDieselMileage(data.dieselLogs), [data.dieselLogs]);

  const handleAddDiesel = (e: React.FormEvent) => {
    e.preventDefault();
    const litres = parseFloat(dLitres) || 0;
    const rate = parseFloat(dRate) || 0;
    const total = Math.round(litres * rate * 100) / 100;
    if (litres <= 0 || rate <= 0 || !dAccountId) return;
    addDieselLog({
      logDate: dDate,
      litres,
      ratePerLitre: rate,
      totalAmount: total,
      odometer: parseFloat(dOdo) || 0,
      fuelStation: dStation.trim(),
      accountId: dAccountId,
      paymentMode: dMode,
    });
    setDieselModal(false);
    setDLitres('');
    setDOdo('');
    setDStation('');
  };

  const handleAddMaint = (e: React.FormEvent) => {
    e.preventDefault();
    const amt = parseFloat(mAmount) || 0;
    if (!mAccountId) return;
    addMaintenanceLog({
      serviceDate: mDate,
      maintenanceType: mType,
      garage: mGarage.trim(),
      amount: amt,
      odometer: parseFloat(mOdo) || 0,
      nextServiceDate: mNextDate || undefined,
      description: mDesc.trim(),
      accountId: mAccountId,
      paymentMode: 'bank',
    });
    setMaintModal(false);
    setMGarage('');
    setMAmount('');
    setMOdo('');
    setMDesc('');
  };

  const handleAddDoc = (e: React.FormEvent) => {
    e.preventDefault();
    if (!docExpiry) return;
    addVehicleDocument({
      docType,
      documentNumber: docNo.trim(),
      provider: docProvider.trim(),
      expiryDate: docExpiry,
      amountPaid: parseFloat(docAmount) || 0,
      reminderDays: parseInt(docReminder, 10) || 30,
    });
    setDocModal(false);
    setDocNo('');
    setDocProvider('');
    setDocExpiry('');
    setDocAmount('');
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <h1 className="text-2xl font-extrabold text-[#10243A] flex items-center gap-2">
          <Fuel className="h-6 w-6 text-[#087F8C]" />
          {t('navDiesel')}
        </h1>
        <div className="flex flex-wrap gap-2">
          <button type="button" onClick={() => setDieselModal(true)} className="inline-flex items-center gap-1.5 rounded-xl bg-amber-600 px-3.5 py-2 text-xs font-bold text-white hover:bg-amber-700">
            <Plus className="h-3.5 w-3.5" /> {t('qaAddDiesel')}
          </button>
          <button type="button" onClick={() => setMaintModal(true)} className="inline-flex items-center gap-1.5 rounded-xl bg-[#10243A] px-3.5 py-2 text-xs font-bold text-white hover:bg-[#1A3654]">
            <Plus className="h-3.5 w-3.5" /> {t('qaAddMaintenance')}
          </button>
          <button type="button" onClick={() => setDocModal(true)} className="inline-flex items-center gap-1.5 rounded-xl bg-[#087F8C] px-3.5 py-2 text-xs font-bold text-white hover:bg-[#06636D]">
            <Plus className="h-3.5 w-3.5" /> {lang === 'ta' ? 'ஆவணம் சேர்' : 'Add Doc'}
          </button>
        </div>
      </div>

      {/* Tabs */}
      <div className="flex gap-1.5 rounded-2xl bg-white p-1.5 border border-slate-200 w-fit">
        {[
          { key: 'diesel', label: lang === 'ta' ? 'டீசல் & மைலேஜ்' : 'Diesel & Mileage', icon: Fuel },
          { key: 'maintenance', label: lang === 'ta' ? 'பராமரிப்பு / டயர்' : 'Maintenance / Tyre', icon: Wrench },
          { key: 'documents', label: lang === 'ta' ? 'ஆவண நினைவூட்டல்' : 'Documents & Expiry', icon: FileText },
        ].map((item) => {
          const Icon = item.icon;
          return (
            <button
              key={item.key}
              type="button"
              onClick={() => setSearchParams({ tab: item.key })}
              className={`flex items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-bold transition ${
                tab === item.key ? 'bg-[#087F8C] text-white' : 'text-slate-600 hover:bg-slate-100'
              }`}
            >
              <Icon className="h-3.5 w-3.5" />
              {item.label}
            </button>
          );
        })}
      </div>

      {/* DIESEL TAB */}
      {tab === 'diesel' && (
        <div className="space-y-4">
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            <div className="rounded-2xl border border-slate-200 bg-white p-4">
              <div className="text-xs text-slate-500">Avg Mileage</div>
              <div className="mt-1 text-2xl font-extrabold text-[#087F8C] tabular-nums">{mileage.avgMileageKmPerLitre} <span className="text-xs">km/L</span></div>
            </div>
            <div className="rounded-2xl border border-slate-200 bg-white p-4">
              <div className="text-xs text-slate-500">Total Litres</div>
              <div className="mt-1 text-2xl font-extrabold text-[#10243A] tabular-nums">{mileage.totalLitres} <span className="text-xs">L</span></div>
            </div>
            <div className="rounded-2xl border border-slate-200 bg-white p-4">
              <div className="text-xs text-slate-500">Total Spent</div>
              <div className="mt-1 text-2xl font-extrabold text-[#C93B3B] tabular-nums">{formatINR(mileage.totalSpent)}</div>
            </div>
            <div className="rounded-2xl border border-slate-200 bg-white p-4">
              <div className="text-xs text-slate-500">Avg Rate / L</div>
              <div className="mt-1 text-2xl font-extrabold text-amber-700 tabular-nums">{formatINR(mileage.avgRatePerLitre, true)}</div>
            </div>
          </div>

          <div className="rounded-2xl border border-slate-200 bg-white overflow-hidden">
            {data.dieselLogs.filter((l) => !l.deletedAt).length === 0 ? (
              <div className="py-12 text-center text-sm text-slate-400">{t('noData')}</div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full min-w-[640px] text-left text-sm">
                  <thead className="bg-[#F3F6FA] text-xs font-bold uppercase text-slate-500">
                    <tr>
                      <th className="px-4 py-3">{t('date')}</th>
                      <th className="px-4 py-3">Station</th>
                      <th className="px-4 py-3">Odometer</th>
                      <th className="px-4 py-3">Litres</th>
                      <th className="px-4 py-3">Rate</th>
                      <th className="px-4 py-3 text-right">Total</th>
                      <th className="px-4 py-3 text-right">{t('actions')}</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {data.dieselLogs.filter((l) => !l.deletedAt).map((l) => (
                      <tr key={l.id}>
                        <td className="px-4 py-3 text-xs">{formatDateIN(l.logDate)}</td>
                        <td className="px-4 py-3 text-xs font-semibold text-[#10243A]">{l.fuelStation || '—'}</td>
                        <td className="px-4 py-3 text-xs tabular-nums">{l.odometer.toLocaleString('en-IN')} km</td>
                        <td className="px-4 py-3 text-xs tabular-nums">{l.litres} L</td>
                        <td className="px-4 py-3 text-xs tabular-nums">{formatINR(l.ratePerLitre, true)}</td>
                        <td className="px-4 py-3 text-right text-xs font-extrabold text-[#C93B3B] tabular-nums">{formatINR(l.totalAmount)}</td>
                        <td className="px-4 py-3 text-right">
                          <button onClick={() => softDeleteDieselLog(l.id)} className="rounded-lg p-1.5 text-slate-400 hover:bg-red-50 hover:text-red-600">
                            <Trash2 className="h-4 w-4" />
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>
      )}

      {/* MAINTENANCE TAB */}
      {tab === 'maintenance' && (
        <div className="rounded-2xl border border-slate-200 bg-white overflow-hidden">
          {data.maintenanceLogs.filter((m) => !m.deletedAt).length === 0 ? (
            <div className="py-12 text-center text-sm text-slate-400">{t('noData')}</div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full min-w-[680px] text-left text-sm">
                <thead className="bg-[#F3F6FA] text-xs font-bold uppercase text-slate-500">
                  <tr>
                    <th className="px-4 py-3">{t('date')}</th>
                    <th className="px-4 py-3">Type</th>
                    <th className="px-4 py-3">Garage / Workshop</th>
                    <th className="px-4 py-3">Odometer</th>
                    <th className="px-4 py-3">Next Service</th>
                    <th className="px-4 py-3 text-right">{t('amount')}</th>
                    <th className="px-4 py-3 text-right">{t('actions')}</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {data.maintenanceLogs.filter((m) => !m.deletedAt).map((m) => (
                    <tr key={m.id}>
                      <td className="px-4 py-3 text-xs">{formatDateIN(m.serviceDate)}</td>
                      <td className="px-4 py-3">
                        <span className="rounded-full bg-slate-100 px-2.5 py-0.5 text-[10px] font-bold uppercase text-slate-700">{m.maintenanceType}</span>
                      </td>
                      <td className="px-4 py-3 text-xs">
                        <div className="font-semibold text-[#10243A]">{m.garage || '—'}</div>
                        <div className="text-slate-400">{m.description}</div>
                      </td>
                      <td className="px-4 py-3 text-xs tabular-nums">{m.odometer ? `${m.odometer.toLocaleString('en-IN')} km` : '—'}</td>
                      <td className="px-4 py-3 text-xs">{m.nextServiceDate ? formatDateIN(m.nextServiceDate) : '—'}</td>
                      <td className="px-4 py-3 text-right text-xs font-extrabold text-[#C93B3B] tabular-nums">{formatINR(m.amount)}</td>
                      <td className="px-4 py-3 text-right">
                        <button onClick={() => softDeleteMaintenanceLog(m.id)} className="rounded-lg p-1.5 text-slate-400 hover:bg-red-50 hover:text-red-600">
                          <Trash2 className="h-4 w-4" />
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      {/* DOCUMENTS TAB */}
      {tab === 'documents' && (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          {data.vehicleDocuments.length === 0 ? (
            <div className="col-span-full rounded-2xl border border-dashed border-slate-300 bg-white py-12 text-center text-sm text-slate-400">{t('noData')}</div>
          ) : (
            data.vehicleDocuments.map((d) => {
              const left = daysUntil(d.expiryDate);
              const urgent = left <= d.reminderDays;
              return (
                <div key={d.id} className={`rounded-2xl border p-4 bg-white space-y-2 ${urgent ? 'border-amber-300' : 'border-slate-200'}`}>
                  <div className="flex items-start justify-between">
                    <div>
                      <span className="text-xs font-bold uppercase text-[#087F8C]">{d.docType.replace('_', ' ')}</span>
                      <div className="text-sm font-bold text-[#10243A]">{d.documentNumber || '—'}</div>
                      <div className="text-xs text-slate-500">{d.provider}</div>
                    </div>
                    <button onClick={() => deleteVehicleDocument(d.id)} className="rounded-lg p-1 text-slate-400 hover:text-red-600">
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                  <div className="flex items-center justify-between border-t border-slate-100 pt-2 text-xs">
                    <span className="text-slate-500">Expires: <strong className="text-[#10243A]">{formatDateIN(d.expiryDate)}</strong></span>
                    <span className={`inline-flex items-center gap-1 font-bold ${left <= 0 ? 'text-red-600' : urgent ? 'text-amber-700' : 'text-[#0F8A5F]'}`}>
                      {urgent ? <AlertTriangle className="h-3.5 w-3.5" /> : <CheckCircle2 className="h-3.5 w-3.5" />}
                      {left <= 0 ? 'EXPIRED' : `${left} days left`}
                    </span>
                  </div>
                </div>
              );
            })
          )}
        </div>
      )}

      {/* Diesel Modal */}
      <Modal open={dieselModal} onClose={() => setDieselModal(false)} title={t('qaAddDiesel')}>
        <form onSubmit={handleAddDiesel} className="space-y-3">
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="text-xs font-semibold text-slate-600">{t('date')}</label>
              <input type="date" required value={dDate} onChange={(e) => setDDate(e.target.value)} className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2 text-sm" />
            </div>
            <div>
              <label className="text-xs font-semibold text-slate-600">Odometer (km)</label>
              <input type="number" required value={dOdo} onChange={(e) => setDOdo(e.target.value)} className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2 text-sm" />
            </div>
            <div>
              <label className="text-xs font-semibold text-slate-600">Litres *</label>
              <input type="number" required step="0.01" min="0.1" value={dLitres} onChange={(e) => setDLitres(e.target.value)} className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2 text-sm font-bold" />
            </div>
            <div>
              <label className="text-xs font-semibold text-slate-600">Rate / L (₹) *</label>
              <input type="number" required step="0.01" min="1" value={dRate} onChange={(e) => setDRate(e.target.value)} className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2 text-sm" />
            </div>
          </div>
          <div className="rounded-xl bg-[#F3F6FA] px-3 py-2 text-sm font-bold text-[#10243A]">
            Total: {formatINR((parseFloat(dLitres) || 0) * (parseFloat(dRate) || 0), true)}
          </div>
          <input type="text" value={dStation} onChange={(e) => setDStation(e.target.value)} placeholder="Fuel station (e.g. IOCL Ulundurpet)" className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm" />
          <div className="grid grid-cols-2 gap-3">
            <select value={dAccountId} onChange={(e) => setDAccountId(e.target.value)} className="rounded-xl border border-slate-300 px-3 py-2 text-sm">
              {data.accounts.map((a) => <option key={a.id} value={a.id}>{a.name}</option>)}
            </select>
            <select value={dMode} onChange={(e) => setDMode(e.target.value as PaymentMode)} className="rounded-xl border border-slate-300 px-3 py-2 text-sm">
              <option value="cash">{t('cash')}</option>
              <option value="upi">UPI</option>
              <option value="bank">{t('bank')}</option>
            </select>
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <button type="button" onClick={() => setDieselModal(false)} className="rounded-xl border border-slate-300 px-4 py-2 text-sm">{t('cancel')}</button>
            <button type="submit" className="rounded-xl bg-amber-600 px-5 py-2 text-sm font-bold text-white">{t('save')}</button>
          </div>
        </form>
      </Modal>

      {/* Maintenance Modal */}
      <Modal open={maintModal} onClose={() => setMaintModal(false)} title={t('qaAddMaintenance')}>
        <form onSubmit={handleAddMaint} className="space-y-3">
          <div className="grid grid-cols-2 gap-3">
            <input type="date" required value={mDate} onChange={(e) => setMDate(e.target.value)} className="rounded-xl border border-slate-300 px-3 py-2 text-sm" />
            <select value={mType} onChange={(e) => setMType(e.target.value as MaintenanceType)} className="rounded-xl border border-slate-300 px-3 py-2 text-sm">
              <option value="service">Service</option>
              <option value="tyre">Tyre</option>
              <option value="battery">Battery</option>
              <option value="repair">Repair</option>
              <option value="insurance">Insurance</option>
              <option value="road_tax">Road Tax</option>
              <option value="permit">Permit</option>
              <option value="other">Other</option>
            </select>
            <input type="number" required min="0" value={mAmount} onChange={(e) => setMAmount(e.target.value)} placeholder="Amount ₹" className="rounded-xl border border-slate-300 px-3 py-2 text-sm font-bold" />
            <input type="number" value={mOdo} onChange={(e) => setMOdo(e.target.value)} placeholder="Odometer km" className="rounded-xl border border-slate-300 px-3 py-2 text-sm" />
          </div>
          <input type="text" value={mGarage} onChange={(e) => setMGarage(e.target.value)} placeholder="Garage / Workshop" className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm" />
          <input type="text" value={mDesc} onChange={(e) => setMDesc(e.target.value)} placeholder="Work description" className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm" />
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="text-[11px] text-slate-500">Next Service Date</label>
              <input type="date" value={mNextDate} onChange={(e) => setMNextDate(e.target.value)} className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2 text-sm" />
            </div>
            <div>
              <label className="text-[11px] text-slate-500">{t('account')}</label>
              <select value={mAccountId} onChange={(e) => setMAccountId(e.target.value)} className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2 text-sm">
                {data.accounts.map((a) => <option key={a.id} value={a.id}>{a.name}</option>)}
              </select>
            </div>
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <button type="button" onClick={() => setMaintModal(false)} className="rounded-xl border border-slate-300 px-4 py-2 text-sm">{t('cancel')}</button>
            <button type="submit" className="rounded-xl bg-[#10243A] px-5 py-2 text-sm font-bold text-white">{t('save')}</button>
          </div>
        </form>
      </Modal>

      {/* Document Modal */}
      <Modal open={docModal} onClose={() => setDocModal(false)} title={lang === 'ta' ? 'வாகன ஆவணம் சேர்' : 'Add Vehicle Document'}>
        <form onSubmit={handleAddDoc} className="space-y-3">
          <div className="grid grid-cols-2 gap-3">
            <select value={docType} onChange={(e) => setDocType(e.target.value as VehicleDocType)} className="rounded-xl border border-slate-300 px-3 py-2 text-sm">
              <option value="insurance">Insurance</option>
              <option value="fitness">Fitness (FC)</option>
              <option value="permit">Permit</option>
              <option value="road_tax">Road Tax</option>
              <option value="pollution">Pollution (PUC)</option>
              <option value="rc">RC</option>
            </select>
            <input type="text" value={docNo} onChange={(e) => setDocNo(e.target.value)} placeholder="Document No" className="rounded-xl border border-slate-300 px-3 py-2 text-sm" />
            <input type="text" value={docProvider} onChange={(e) => setDocProvider(e.target.value)} placeholder="Provider / RTO" className="rounded-xl border border-slate-300 px-3 py-2 text-sm" />
            <input type="number" value={docAmount} onChange={(e) => setDocAmount(e.target.value)} placeholder="Amount Paid ₹" className="rounded-xl border border-slate-300 px-3 py-2 text-sm" />
            <div>
              <label className="text-[11px] text-slate-500">Expiry Date *</label>
              <input type="date" required value={docExpiry} onChange={(e) => setDocExpiry(e.target.value)} className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2 text-sm" />
            </div>
            <div>
              <label className="text-[11px] text-slate-500">Remind Before (days)</label>
              <input type="number" value={docReminder} onChange={(e) => setDocReminder(e.target.value)} className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2 text-sm" />
            </div>
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <button type="button" onClick={() => setDocModal(false)} className="rounded-xl border border-slate-300 px-4 py-2 text-sm">{t('cancel')}</button>
            <button type="submit" className="rounded-xl bg-[#087F8C] px-5 py-2 text-sm font-bold text-white">{t('save')}</button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
