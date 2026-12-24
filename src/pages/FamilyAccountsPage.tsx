import React, { useMemo, useState } from 'react';
import { Home, Wallet, PiggyBank, Plus, Target } from 'lucide-react';
import { useApp } from '../context/AppContext';
import { Modal } from '../components/ui/Modal';
import { addMoney, calculateAccountBalance } from '../lib/accounting';
import { currentMonthKey, formatINR } from '../lib/format';
import { SYSTEM_CATEGORIES, getCategoryLabel } from '../data/categories';
import type { AccountScope, AccountType } from '../types';

export function FamilyAccountsPage() {
  const { lang, t, data, addAccount, addBudget, addSavingsGoal, updateSavingsGoalAmount } = useApp();
  const monthKey = currentMonthKey();

  const [accModal, setAccModal] = useState(false);
  const [budModal, setBudModal] = useState(false);
  const [goalModal, setGoalModal] = useState(false);

  // Account form
  const [accName, setAccName] = useState('');
  const [accScope, setAccScope] = useState<AccountScope>('family');
  const [accType, setAccType] = useState<AccountType>('bank');
  const [accOpening, setAccOpening] = useState('0');
  const [accBank, setAccBank] = useState('');

  // Budget form
  const [bCat, setBCat] = useState('groceries');
  const [bLimit, setBLimit] = useState('');

  // Goal form
  const [gName, setGName] = useState('');
  const [gTarget, setGTarget] = useState('');
  const [gCurrent, setGCurrent] = useState('0');

  const spentByCategory = useMemo(() => {
    const map = new Map<string, number>();
    for (const tx of data.transactions) {
      if (tx.deletedAt || tx.scope !== 'family' || tx.type !== 'expense') continue;
      if (!tx.txDate.startsWith(monthKey)) continue;
      map.set(tx.categorySlug, addMoney(map.get(tx.categorySlug) ?? 0, tx.amount));
    }
    return map;
  }, [data.transactions, monthKey]);

  const handleAddAccount = (e: React.FormEvent) => {
    e.preventDefault();
    if (!accName.trim()) return;
    addAccount({
      name: accName.trim(),
      scope: accScope,
      accountType: accType,
      openingBalance: parseFloat(accOpening) || 0,
      bankName: accBank.trim() || undefined,
      isActive: true,
    });
    setAccModal(false);
    setAccName('');
    setAccOpening('0');
    setAccBank('');
  };

  const handleAddBudget = (e: React.FormEvent) => {
    e.preventDefault();
    const limit = parseFloat(bLimit) || 0;
    if (limit <= 0) return;
    addBudget({ monthKey, scope: 'family', categorySlug: bCat, limitAmount: limit });
    setBudModal(false);
    setBLimit('');
  };

  const handleAddGoal = (e: React.FormEvent) => {
    e.preventDefault();
    const target = parseFloat(gTarget) || 0;
    if (!gName.trim() || target <= 0) return;
    addSavingsGoal({
      name: gName.trim(),
      targetAmount: target,
      currentAmount: parseFloat(gCurrent) || 0,
    });
    setGoalModal(false);
    setGName('');
    setGTarget('');
    setGCurrent('0');
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <h1 className="text-2xl font-extrabold text-[#10243A] flex items-center gap-2">
          <Home className="h-6 w-6 text-[#087F8C]" />
          {t('navFamily')}
        </h1>
        <div className="flex flex-wrap gap-2">
          <button onClick={() => setAccModal(true)} className="inline-flex items-center gap-1.5 rounded-xl bg-[#10243A] px-3.5 py-2 text-xs font-bold text-white">
            <Plus className="h-3.5 w-3.5" /> Add Account
          </button>
          <button onClick={() => setBudModal(true)} className="inline-flex items-center gap-1.5 rounded-xl bg-[#087F8C] px-3.5 py-2 text-xs font-bold text-white">
            <Plus className="h-3.5 w-3.5" /> Set Budget
          </button>
          <button onClick={() => setGoalModal(true)} className="inline-flex items-center gap-1.5 rounded-xl bg-[#0F8A5F] px-3.5 py-2 text-xs font-bold text-white">
            <Plus className="h-3.5 w-3.5" /> Savings Goal
          </button>
        </div>
      </div>

      {/* All Cash & Bank Accounts */}
      <div className="rounded-2xl border border-slate-200 bg-white p-5 space-y-4">
        <h2 className="text-base font-bold text-[#10243A] flex items-center gap-2">
          <Wallet className="h-4.5 w-4.5 text-[#087F8C]" />
          {t('totalCashBank')}
        </h2>
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
          {data.accounts.map((acc) => {
            const bal = calculateAccountBalance(acc, data.transactions, data.loans);
            return (
              <div key={acc.id} className="rounded-xl border border-slate-100 bg-[#F3F6FA] p-4">
                <div className="flex items-center justify-between">
                  <span className={`rounded-full px-2 py-0.5 text-[10px] font-bold uppercase ${acc.scope === 'business' ? 'bg-[#E6F4F5] text-[#087F8C]' : 'bg-indigo-100 text-indigo-700'}`}>
                    {acc.scope}
                  </span>
                  <span className="text-[10px] font-semibold uppercase text-slate-400">{acc.accountType}</span>
                </div>
                <div className="mt-2 text-sm font-bold text-[#10243A]">{acc.name}</div>
                <div className={`mt-1 text-xl font-extrabold tabular-nums ${bal >= 0 ? 'text-[#10243A]' : 'text-[#C93B3B]'}`}>
                  {formatINR(bal)}
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* Monthly Family Budgets */}
      <div className="rounded-2xl border border-slate-200 bg-white p-5 space-y-4">
        <h2 className="text-base font-bold text-[#10243A] flex items-center gap-2">
          <Target className="h-4.5 w-4.5 text-[#087F8C]" />
          {lang === 'ta' ? `மாதாந்திர குடும்ப பட்ஜெட் (${monthKey})` : `Monthly Family Budgets (${monthKey})`}
        </h2>
        {data.budgets.length === 0 ? (
          <p className="text-sm text-slate-400">{t('noData')}</p>
        ) : (
          <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
            {data.budgets.map((b) => {
              const spent = spentByCategory.get(b.categorySlug) ?? 0;
              const pct = b.limitAmount > 0 ? Math.min((spent / b.limitAmount) * 100, 100) : 0;
              const over = spent > b.limitAmount;
              return (
                <div key={b.id} className="rounded-xl border border-slate-100 bg-[#F3F6FA] p-4 space-y-2">
                  <div className="flex items-center justify-between text-xs font-bold">
                    <span className="text-[#10243A]">{getCategoryLabel(b.categorySlug, lang)}</span>
                    <span className={over ? 'text-[#C93B3B]' : 'text-slate-600'}>
                      {formatINR(spent)} / {formatINR(b.limitAmount)}
                    </span>
                  </div>
                  <div className="h-2.5 w-full overflow-hidden rounded-full bg-slate-200">
                    <div
                      className={`h-full rounded-full transition-all ${over ? 'bg-[#C93B3B]' : 'bg-[#087F8C]'}`}
                      style={{ width: `${pct}%` }}
                    />
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Savings Goals */}
      <div className="rounded-2xl border border-slate-200 bg-white p-5 space-y-4">
        <h2 className="text-base font-bold text-[#10243A] flex items-center gap-2">
          <PiggyBank className="h-4.5 w-4.5 text-[#0F8A5F]" />
          {lang === 'ta' ? 'சேமிப்பு இலக்குகள்' : 'Savings Goals'}
        </h2>
        {data.savingsGoals.length === 0 ? (
          <p className="text-sm text-slate-400">{t('noData')}</p>
        ) : (
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
            {data.savingsGoals.map((g) => {
              const pct = g.targetAmount > 0 ? Math.min((g.currentAmount / g.targetAmount) * 100, 100) : 0;
              return (
                <div key={g.id} className="rounded-xl border border-slate-100 bg-[#F3F6FA] p-4 space-y-2.5">
                  <div className="flex items-center justify-between">
                    <span className="text-sm font-bold text-[#10243A]">{g.name}</span>
                    <span className="text-xs font-extrabold text-[#0F8A5F]">{pct.toFixed(0)}%</span>
                  </div>
                  <div className="h-2.5 w-full overflow-hidden rounded-full bg-slate-200">
                    <div className="h-full rounded-full bg-[#0F8A5F]" style={{ width: `${pct}%` }} />
                  </div>
                  <div className="flex items-center justify-between text-xs">
                    <span className="text-slate-600 tabular-nums">
                      {formatINR(g.currentAmount)} / {formatINR(g.targetAmount)}
                    </span>
                    <button
                      type="button"
                      onClick={() => updateSavingsGoalAmount(g.id, g.currentAmount + 1000)}
                      className="rounded-lg bg-white border border-slate-200 px-2 py-1 text-[11px] font-bold text-[#0F8A5F] hover:bg-emerald-50"
                    >
                      + ₹1,000
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Add Account Modal */}
      <Modal open={accModal} onClose={() => setAccModal(false)} title="Add Account">
        <form onSubmit={handleAddAccount} className="space-y-3">
          <input type="text" required value={accName} onChange={(e) => setAccName(e.target.value)} placeholder="Account Name (e.g. Indian Bank)" className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm" />
          <div className="grid grid-cols-2 gap-3">
            <select value={accScope} onChange={(e) => setAccScope(e.target.value as AccountScope)} className="rounded-xl border border-slate-300 px-3 py-2 text-sm">
              <option value="family">{t('family')}</option>
              <option value="business">{t('business')}</option>
            </select>
            <select value={accType} onChange={(e) => setAccType(e.target.value as AccountType)} className="rounded-xl border border-slate-300 px-3 py-2 text-sm">
              <option value="cash">{t('cash')}</option>
              <option value="bank">{t('bank')}</option>
              <option value="upi">UPI</option>
              <option value="other">{t('other')}</option>
            </select>
          </div>
          <input type="number" value={accOpening} onChange={(e) => setAccOpening(e.target.value)} placeholder="Opening Balance ₹" className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm" />
          <input type="text" value={accBank} onChange={(e) => setAccBank(e.target.value)} placeholder="Bank Name (optional)" className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm" />
          <div className="flex justify-end gap-2 pt-2">
            <button type="button" onClick={() => setAccModal(false)} className="rounded-xl border border-slate-300 px-4 py-2 text-sm">{t('cancel')}</button>
            <button type="submit" className="rounded-xl bg-[#087F8C] px-5 py-2 text-sm font-bold text-white">{t('save')}</button>
          </div>
        </form>
      </Modal>

      {/* Budget Modal */}
      <Modal open={budModal} onClose={() => setBudModal(false)} title="Set Monthly Budget">
        <form onSubmit={handleAddBudget} className="space-y-3">
          <select value={bCat} onChange={(e) => setBCat(e.target.value)} className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm">
            {SYSTEM_CATEGORIES.filter((c) => c.scope === 'family' && c.type === 'expense').map((c) => (
              <option key={c.slug} value={c.slug}>{lang === 'ta' ? c.nameTa : c.nameEn}</option>
            ))}
          </select>
          <input type="number" required min="1" value={bLimit} onChange={(e) => setBLimit(e.target.value)} placeholder="Monthly Limit ₹" className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm font-bold" />
          <div className="flex justify-end gap-2 pt-2">
            <button type="button" onClick={() => setBudModal(false)} className="rounded-xl border border-slate-300 px-4 py-2 text-sm">{t('cancel')}</button>
            <button type="submit" className="rounded-xl bg-[#087F8C] px-5 py-2 text-sm font-bold text-white">{t('save')}</button>
          </div>
        </form>
      </Modal>

      {/* Goal Modal */}
      <Modal open={goalModal} onClose={() => setGoalModal(false)} title="Add Savings Goal">
        <form onSubmit={handleAddGoal} className="space-y-3">
          <input type="text" required value={gName} onChange={(e) => setGName(e.target.value)} placeholder="Goal Name (e.g. New Tyre Fund)" className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm" />
          <input type="number" required min="1" value={gTarget} onChange={(e) => setGTarget(e.target.value)} placeholder="Target Amount ₹" className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm font-bold" />
          <input type="number" min="0" value={gCurrent} onChange={(e) => setGCurrent(e.target.value)} placeholder="Saved So Far ₹" className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm" />
          <div className="flex justify-end gap-2 pt-2">
            <button type="button" onClick={() => setGoalModal(false)} className="rounded-xl border border-slate-300 px-4 py-2 text-sm">{t('cancel')}</button>
            <button type="submit" className="rounded-xl bg-[#0F8A5F] px-5 py-2 text-sm font-bold text-white">{t('save')}</button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
