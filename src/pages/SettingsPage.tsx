import React, { useState } from 'react';
import { Settings, Users, Shield, Download, Upload, RotateCcw, Plus, History } from 'lucide-react';
import { useApp } from '../context/AppContext';
import { Modal } from '../components/ui/Modal';
import { formatDateIN } from '../lib/format';
import type { MemberRole } from '../types';

export function SettingsPage() {
  const {
    lang,
    setLang,
    t,
    session,
    data,
    updateFamilySettings,
    inviteMember,
    updateMemberRole,
    revokeMember,
    resetDemoData,
    importBackupJSON,
  } = useApp();

  const [familyName, setFamilyName] = useState(data.family.name);
  const [vehicleNumber, setVehicleNumber] = useState(data.family.vehicleNumber);
  const [vehicleName, setVehicleName] = useState(data.family.vehicleName);

  const [inviteOpen, setInviteOpen] = useState(false);
  const [mName, setMName] = useState('');
  const [mContact, setMContact] = useState('');
  const [mRole, setMRole] = useState<MemberRole>('member');

  const handleSaveFamily = (e: React.FormEvent) => {
    e.preventDefault();
    updateFamilySettings({
      name: familyName.trim(),
      vehicleNumber: vehicleNumber.trim().toUpperCase(),
      vehicleName: vehicleName.trim(),
    });
  };

  const handleInvite = (e: React.FormEvent) => {
    e.preventDefault();
    if (!mName.trim()) return;
    inviteMember({
      displayName: mName.trim(),
      email: mContact.includes('@') ? mContact.trim() : undefined,
      phone: !mContact.includes('@') ? mContact.trim() : undefined,
      role: mRole,
      canViewBusiness: true,
      canViewFamily: true,
      canEditTransactions: mRole !== 'viewer',
    });
    setInviteOpen(false);
    setMName('');
    setMContact('');
  };

  const downloadBackup = () => {
    const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `namma-kanakku-backup-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleRestore = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        importBackupJSON(reader.result);
      }
    };
    reader.readAsText(file);
  };

  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-extrabold text-[#10243A] flex items-center gap-2">
        <Settings className="h-6 w-6 text-[#087F8C]" />
        {t('navSettings')}
      </h1>

      <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
        {/* Family Profile */}
        <form onSubmit={handleSaveFamily} className="rounded-2xl border border-slate-200 bg-white p-5 space-y-3.5">
          <h2 className="text-base font-bold text-[#10243A]">Family & Vehicle Details</h2>
          <div>
            <label className="text-xs font-semibold text-slate-600">Family Name</label>
            <input type="text" value={familyName} onChange={(e) => setFamilyName(e.target.value)} className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2 text-sm" />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="text-xs font-semibold text-slate-600">Lorry Number</label>
              <input type="text" value={vehicleNumber} onChange={(e) => setVehicleNumber(e.target.value)} className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2 text-sm uppercase" />
            </div>
            <div>
              <label className="text-xs font-semibold text-slate-600">Vehicle Model</label>
              <input type="text" value={vehicleName} onChange={(e) => setVehicleName(e.target.value)} className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2 text-sm" />
            </div>
          </div>
          <div className="flex items-center justify-between pt-2">
            <div className="flex items-center gap-2 text-xs">
              <span className="font-semibold text-slate-600">Language:</span>
              <button type="button" onClick={() => setLang('en')} className={`rounded-lg px-2.5 py-1 font-bold ${lang === 'en' ? 'bg-[#087F8C] text-white' : 'bg-slate-100'}`}>English</button>
              <button type="button" onClick={() => setLang('ta')} className={`rounded-lg px-2.5 py-1 font-bold ${lang === 'ta' ? 'bg-[#087F8C] text-white' : 'bg-slate-100'}`}>தமிழ்</button>
            </div>
            <button type="submit" className="rounded-xl bg-[#10243A] px-4 py-2 text-xs font-bold text-white">{t('save')}</button>
          </div>
        </form>

        {/* Backup & Security */}
        <div className="rounded-2xl border border-slate-200 bg-white p-5 space-y-4">
          <h2 className="text-base font-bold text-[#10243A] flex items-center gap-2">
            <Shield className="h-4.5 w-4.5 text-[#087F8C]" />
            Backup & Security
          </h2>
          <p className="text-xs text-slate-500">
            Active Mode: <strong className="uppercase text-[#10243A]">{session.mode}</strong>. All cloud tables enforce Supabase Row Level Security (RLS) so each family's data is strictly isolated.
          </p>
          {session.inviteCode && (
            <div className="flex items-center justify-between rounded-xl border border-[#087F8C]/30 bg-[#E6F4F5] px-3.5 py-2.5 text-xs">
              <span>
                Family Invite Code: <strong className="font-mono text-sm text-[#10243A]">{session.inviteCode}</strong>
              </span>
              <button
                type="button"
                onClick={() => navigator.clipboard?.writeText(session.inviteCode ?? '')}
                className="rounded-lg bg-[#087F8C] px-2.5 py-1 text-[11px] font-bold text-white"
              >
                Copy
              </button>
            </div>
          )}
          <div className="flex flex-wrap gap-2">
            <button type="button" onClick={downloadBackup} className="inline-flex items-center gap-1.5 rounded-xl bg-[#087F8C] px-4 py-2 text-xs font-bold text-white">
              <Download className="h-3.5 w-3.5" /> Export JSON Backup
            </button>
            <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl border border-slate-300 bg-white px-4 py-2 text-xs font-bold text-[#10243A] hover:bg-slate-50">
              <Upload className="h-3.5 w-3.5" /> Restore Backup
              <input type="file" accept=".json" onChange={handleRestore} className="hidden" />
            </label>
            {session.mode === 'demo' && (
              <button type="button" onClick={resetDemoData} className="inline-flex items-center gap-1.5 rounded-xl border border-amber-300 bg-amber-50 px-4 py-2 text-xs font-bold text-amber-800">
                <RotateCcw className="h-3.5 w-3.5" /> Reset Demo Data
              </button>
            )}
          </div>
        </div>
      </div>

      {/* Family Members */}
      <div className="rounded-2xl border border-slate-200 bg-white p-5 space-y-4">
        <div className="flex items-center justify-between">
          <h2 className="text-base font-bold text-[#10243A] flex items-center gap-2">
            <Users className="h-4.5 w-4.5 text-[#087F8C]" />
            Family Members & Permissions
          </h2>
          <button type="button" onClick={() => setInviteOpen(true)} className="inline-flex items-center gap-1.5 rounded-xl bg-[#087F8C] px-3.5 py-2 text-xs font-bold text-white">
            <Plus className="h-3.5 w-3.5" /> Invite Member
          </button>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full min-w-[600px] text-left text-xs">
            <thead className="bg-[#F3F6FA] uppercase text-slate-500">
              <tr>
                <th className="px-3 py-2.5">Name</th>
                <th className="px-3 py-2.5">Contact</th>
                <th className="px-3 py-2.5">Role</th>
                <th className="px-3 py-2.5">Status</th>
                <th className="px-3 py-2.5 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {data.members.map((m) => (
                <tr key={m.id}>
                  <td className="px-3 py-3 font-bold text-[#10243A]">{m.displayName}</td>
                  <td className="px-3 py-3 text-slate-500">{m.phone || m.email || '—'}</td>
                  <td className="px-3 py-3">
                    {m.role === 'owner' ? (
                      <span className="rounded-full bg-[#10243A] px-2.5 py-0.5 text-[10px] font-bold uppercase text-white">Owner</span>
                    ) : (
                      <select
                        value={m.role}
                        onChange={(e) => updateMemberRole(m.id, e.target.value as MemberRole)}
                        className="rounded-lg border border-slate-200 px-2 py-1 text-xs font-semibold"
                      >
                        <option value="admin">Admin</option>
                        <option value="member">Member</option>
                        <option value="viewer">Viewer (Read-only)</option>
                      </select>
                    )}
                  </td>
                  <td className="px-3 py-3">
                    <span className={`rounded-full px-2 py-0.5 text-[10px] font-bold uppercase ${m.status === 'active' ? 'bg-emerald-50 text-emerald-700' : m.status === 'invited' ? 'bg-amber-50 text-amber-700' : 'bg-red-50 text-red-700'}`}>
                      {m.status}
                    </span>
                  </td>
                  <td className="px-3 py-3 text-right">
                    {m.role !== 'owner' && m.status !== 'revoked' && (
                      <button type="button" onClick={() => revokeMember(m.id)} className="text-xs font-bold text-[#C93B3B] hover:underline">
                        Revoke
                      </button>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* Audit Log */}
      <div className="rounded-2xl border border-slate-200 bg-white p-5 space-y-3">
        <h2 className="text-base font-bold text-[#10243A] flex items-center gap-2">
          <History className="h-4.5 w-4.5 text-[#087F8C]" />
          Audit Trail
        </h2>
        {data.auditLogs.length === 0 ? (
          <p className="text-xs text-slate-400">{t('noData')}</p>
        ) : (
          <div className="max-h-72 overflow-y-auto divide-y divide-slate-100 text-xs">
            {data.auditLogs.slice(0, 30).map((log) => (
              <div key={log.id} className="flex flex-col sm:flex-row sm:items-center sm:justify-between py-2 gap-1">
                <div>
                  <span className="rounded bg-slate-100 px-1.5 py-0.5 text-[10px] font-bold uppercase text-slate-600 mr-2">{log.action}</span>
                  <span className="font-medium text-[#10243A]">{log.summary}</span>
                </div>
                <span className="text-slate-400 whitespace-nowrap">{log.performedByName} • {formatDateIN(log.createdAt)}</span>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Invite Modal */}
      <Modal open={inviteOpen} onClose={() => setInviteOpen(false)} title="Invite Family Member">
        <form onSubmit={handleInvite} className="space-y-3">
          <input type="text" required value={mName} onChange={(e) => setMName(e.target.value)} placeholder="Name (e.g. Suresh)" className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm" />
          <input type="text" value={mContact} onChange={(e) => setMContact(e.target.value)} placeholder="Phone or Email" className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm" />
          <select value={mRole} onChange={(e) => setMRole(e.target.value as MemberRole)} className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm">
            <option value="admin">Admin</option>
            <option value="member">Member (Add & View)</option>
            <option value="viewer">Viewer (Read-only)</option>
          </select>
          <div className="flex justify-end gap-2 pt-2">
            <button type="button" onClick={() => setInviteOpen(false)} className="rounded-xl border border-slate-300 px-4 py-2 text-sm">{t('cancel')}</button>
            <button type="submit" className="rounded-xl bg-[#087F8C] px-5 py-2 text-sm font-bold text-white">Send Invite</button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
