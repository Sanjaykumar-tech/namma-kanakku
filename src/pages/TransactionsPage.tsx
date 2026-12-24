import React, { useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { ArrowLeftRight, Plus, Search, Trash2, AlertTriangle, Repeat } from 'lucide-react';
import { useApp } from '../context/AppContext';
import { Modal } from '../components/ui/Modal';
import { SYSTEM_CATEGORIES, getCategoryLabel } from '../data/categories';
import { formatDateIN, formatINR, todayISO } from '../lib/format';
import type { AccountScope, PaymentMode, Transaction, TransactionType } from '../types';

export function TransactionsPage() {
  const { lang, t, data, addTransaction, transferBetweenAccounts, softDeleteTransaction } = useApp();
  const [searchParams, setSearchParams] = useSearchParams();
  const initialNew = searchParams.get('new');

  const [scopeFilter, setScopeFilter] = useState<'all' | 'business' | 'family'>('all');
  const [typeFilter, setTypeFilter] = useState<'all' | TransactionType>('all');
  const [categoryFilter, setCategoryFilter] = useState('all');
  const [search, setSearch] = useState('');

  const [formOpen, setFormOpen] = useState(Boolean(initialNew));
  const [transferOpen, setTransferOpen] = useState(false);
  const [dupWarning, setDupWarning] = useState<Transaction | null>(null);

  // Form fields
  const [type, setType] = useState<'income' | 'expense'>(initialNew === 'income' ? 'income' : 'expense');
  const [scope, setScope] = useState<AccountScope>('business');
  const [categorySlug, setCategorySlug] = useState(initialNew === 'income' ? 'trip_freight' : 'diesel');
  const [amount, setAmount] = useState('');
  const [txDate, setTxDate] = useState(todayISO());
  const [paymentMode, setPaymentMode] = useState<PaymentMode>('cash');
  const [accountId, setAccountId] = useState(data.accounts[0]?.id ?? '');
  const [description, setDescription] = useState('');

  // Transfer fields
  const [fromAcc, setFromAcc] = useState(data.accounts.find((a) => a.scope === 'business')?.id ?? data.accounts[0]?.id ?? '');
  const [toAcc, setToAcc] = useState(data.accounts.find((a) => a.scope === 'family')?.id ?? data.accounts[1]?.id ?? '');
  const [trAmount, setTrAmount] = useState('');
  const [trDate, setTrDate] = useState(todayISO());
  const [trDesc, setTrDesc] = useState('');

  const filteredCats = useMemo(
    () =>
      SYSTEM_CATEGORIES.filter(
        (c) => (c.scope === scope || c.scope === 'both') && c.type === type
      ),
    [scope, type]
  );

  const filteredTxs = useMemo(() => {
    return data.transactions
      .filter((tx) => !tx.deletedAt)
      .filter((tx) => (scopeFilter === 'all' ? true : tx.scope === scopeFilter))
      .filter((tx) => (typeFilter === 'all' ? true : tx.type === typeFilter))
      .filter((tx) => (categoryFilter === 'all' ? true : tx.categorySlug === categoryFilter))
      .filter((tx) => {
        if (!search.trim()) return true;
        const q = search.toLowerCase();
        return (
          tx.description.toLowerCase().includes(q) ||
          getCategoryLabel(tx.categorySlug, lang).toLowerCase().includes(q) ||
          tx.addedByName.toLowerCase().includes(q)
        );
      })
      .sort((a, b) => b.txDate.localeCompare(a.txDate) || b.createdAt.localeCompare(a.createdAt));
  }, [data.transactions, scopeFilter, typeFilter, categoryFilter, search, lang]);

  const submitTransaction = (allowDuplicate = false) => {
    const amt = parseFloat(amount) || 0;
    if (amt <= 0 || !accountId) return;
    const res = addTransaction(
      {
        type,
        scope,
        categorySlug,
        amount: amt,
        txDate,
        paymentMode,
        accountId,
        description: description.trim(),
      },
      allowDuplicate
    );
    if (!res.ok && res.duplicate) {
      setDupWarning(res.duplicate);
      return;
    }
    setDupWarning(null);
    setFormOpen(false);
    setSearchParams({});
    setAmount('');
    setDescription('');
  };

  const handleTransfer = (e: React.FormEvent) => {
    e.preventDefault();
    const amt = parseFloat(trAmount) || 0;
    if (amt <= 0 || !fromAcc || !toAcc || fromAcc === toAcc) return;
    transferBetweenAccounts({
      fromAccountId: fromAcc,
      toAccountId: toAcc,
      amount: amt,
      txDate: trDate,
      description: trDesc.trim(),
    });
    setTransferOpen(false);
    setTrAmount('');
    setTrDesc('');
  };

  const getAccountName = (id?: string) => data.accounts.find((a) => a.id === id)?.name ?? '—';

  return (
    <div className="space-y-5">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-extrabold text-[#10243A] flex items-center gap-2">
            <ArrowLeftRight className="h-6 w-6 text-[#087F8C]" />
            {t('navTransactions')}
          </h1>
          <p className="text-xs text-slate-500 mt-0.5">{t('accountingNote')}</p>
        </div>
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => setTransferOpen(true)}
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-xs font-bold text-[#10243A] hover:bg-slate-50"
          >
            <Repeat className="h-4 w-4 text-[#087F8C]" />
            {t('transfer')}
          </button>
          <button
            type="button"
            onClick={() => {
              setType('expense');
              setFormOpen(true);
            }}
            className="inline-flex items-center gap-1.5 rounded-xl bg-[#087F8C] px-4 py-2.5 text-xs font-bold text-white hover:bg-[#06636D]"
          >
            <Plus className="h-4 w-4" />
            {lang === 'ta' ? 'வரவு / செலவு சேர்' : 'Add Entry'}
          </button>
        </div>
      </div>

      {/* Filters */}
      <div className="grid grid-cols-1 gap-2.5 rounded-2xl border border-slate-200 bg-white p-3.5 sm:grid-cols-2 lg:grid-cols-4">
        <div className="relative">
          <Search className="absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder={t('search')}
            className="w-full rounded-xl border border-slate-200 bg-[#F3F6FA] py-2 pl-9 pr-3 text-sm focus:border-[#087F8C] focus:bg-white focus:outline-none"
          />
        </div>
        <select value={scopeFilter} onChange={(e) => setScopeFilter(e.target.value as 'all' | 'business' | 'family')} className="rounded-xl border border-slate-200 bg-[#F3F6FA] px-3 py-2 text-sm">
          <option value="all">All Ledgers</option>
          <option value="business">{t('business')}</option>
          <option value="family">{t('family')}</option>
        </select>
        <select value={typeFilter} onChange={(e) => setTypeFilter(e.target.value as 'all' | TransactionType)} className="rounded-xl border border-slate-200 bg-[#F3F6FA] px-3 py-2 text-sm">
          <option value="all">All Types</option>
          <option value="income">{t('income')}</option>
          <option value="expense">{t('expense')}</option>
          <option value="transfer">{t('transfer')}</option>
          <option value="loan_repayment">Loan EMI</option>
        </select>
        <select value={categoryFilter} onChange={(e) => setCategoryFilter(e.target.value)} className="rounded-xl border border-slate-200 bg-[#F3F6FA] px-3 py-2 text-sm">
          <option value="all">All Categories</option>
          {SYSTEM_CATEGORIES.map((c) => (
            <option key={c.slug} value={c.slug}>{lang === 'ta' ? c.nameTa : c.nameEn}</option>
          ))}
        </select>
      </div>

      {/* Table */}
      <div className="rounded-2xl border border-slate-200 bg-white shadow-xs overflow-hidden">
        {filteredTxs.length === 0 ? (
          <div className="py-14 text-center text-sm text-slate-400">{t('noData')}</div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[740px] text-left text-sm">
              <thead className="bg-[#F3F6FA] text-xs font-bold uppercase text-slate-500">
                <tr>
                  <th className="px-4 py-3">{t('date')}</th>
                  <th className="px-4 py-3">Ledger</th>
                  <th className="px-4 py-3">{t('category')}</th>
                  <th className="px-4 py-3">{t('description')}</th>
                  <th className="px-4 py-3">{t('account')}</th>
                  <th className="px-4 py-3">Added By</th>
                  <th className="px-4 py-3 text-right">{t('amount')}</th>
                  <th className="px-4 py-3 text-right">{t('actions')}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filteredTxs.map((tx) => (
                  <tr key={tx.id} className="hover:bg-slate-50/70">
                    <td className="px-4 py-3 text-xs text-slate-600 whitespace-nowrap">{formatDateIN(tx.txDate)}</td>
                    <td className="px-4 py-3">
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
                    <td className="px-4 py-3 text-xs font-semibold text-[#10243A] whitespace-nowrap">
                      {getCategoryLabel(tx.categorySlug, lang)}
                    </td>
                    <td className="px-4 py-3 text-xs text-slate-600 max-w-[220px] truncate">{tx.description}</td>
                    <td className="px-4 py-3 text-xs text-slate-500 whitespace-nowrap">
                      {getAccountName(tx.accountId)}
                      {tx.type === 'transfer' ? ` → ${getAccountName(tx.targetAccountId)}` : ''}
                    </td>
                    <td className="px-4 py-3 text-xs text-slate-400 whitespace-nowrap">{tx.addedByName}</td>
                    <td
                      className={`px-4 py-3 text-right text-xs font-extrabold tabular-nums whitespace-nowrap ${
                        tx.type === 'income'
                          ? 'text-[#0F8A5F]'
                          : tx.type === 'transfer'
                            ? 'text-slate-600'
                            : 'text-[#C93B3B]'
                      }`}
                    >
                      {tx.type === 'income' ? '+' : tx.type === 'transfer' ? '⇄ ' : '-'}
                      {formatINR(tx.amount)}
                    </td>
                    <td className="px-4 py-3 text-right">
                      <button
                        type="button"
                        onClick={() => softDeleteTransaction(tx.id)}
                        className="rounded-lg p-1.5 text-slate-400 hover:bg-red-50 hover:text-red-600"
                        title={t('delete')}
                      >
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

      {/* Add Transaction Modal */}
      <Modal
        open={formOpen}
        onClose={() => { setFormOpen(false); setDupWarning(null); setSearchParams({}); }}
        title={type === 'income' ? t('qaAddIncome') : t('qaAddExpense')}
      >
        <form
          onSubmit={(e) => {
            e.preventDefault();
            submitTransaction(false);
          }}
          className="space-y-3.5"
        >
          {dupWarning && (
            <div className="rounded-xl border border-amber-300 bg-amber-50 p-3 text-xs text-amber-900 space-y-2">
              <div className="flex items-start gap-2 font-bold">
                <AlertTriangle className="h-4 w-4 shrink-0 text-amber-600 mt-0.5" />
                <span>Possible duplicate record detected ({formatINR(dupWarning.amount)} on {formatDateIN(dupWarning.txDate)})!</span>
              </div>
              <button
                type="button"
                onClick={() => submitTransaction(true)}
                className="rounded-lg bg-amber-600 px-3 py-1.5 text-xs font-bold text-white"
              >
                Save Anyway
              </button>
            </div>
          )}

          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              onClick={() => { setType('income'); setCategorySlug(scope === 'business' ? 'trip_freight' : 'salary'); }}
              className={`rounded-xl py-2.5 text-xs font-bold border ${type === 'income' ? 'bg-[#0F8A5F] text-white border-[#0F8A5F]' : 'bg-white text-slate-600 border-slate-200'}`}
            >
              + {t('income')}
            </button>
            <button
              type="button"
              onClick={() => { setType('expense'); setCategorySlug(scope === 'business' ? 'diesel' : 'groceries'); }}
              className={`rounded-xl py-2.5 text-xs font-bold border ${type === 'expense' ? 'bg-[#C93B3B] text-white border-[#C93B3B]' : 'bg-white text-slate-600 border-slate-200'}`}
            >
              - {t('expense')}
            </button>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="text-xs font-semibold text-slate-600">Ledger</label>
              <select
                value={scope}
                onChange={(e) => {
                  const s = e.target.value as AccountScope;
                  setScope(s);
                  const firstCat = SYSTEM_CATEGORIES.find((c) => (c.scope === s || c.scope === 'both') && c.type === type);
                  if (firstCat) setCategorySlug(firstCat.slug);
                }}
                className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
              >
                <option value="business">{t('business')}</option>
                <option value="family">{t('family')}</option>
              </select>
            </div>
            <div>
              <label className="text-xs font-semibold text-slate-600">{t('category')}</label>
              <select value={categorySlug} onChange={(e) => setCategorySlug(e.target.value)} className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2 text-sm">
                {filteredCats.map((c) => (
                  <option key={c.slug} value={c.slug}>{lang === 'ta' ? c.nameTa : c.nameEn}</option>
                ))}
              </select>
            </div>
            <div>
              <label className="text-xs font-semibold text-slate-600">{t('amount')} *</label>
              <input type="number" required min="1" step="0.01" value={amount} onChange={(e) => setAmount(e.target.value)} className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2 text-sm font-bold" />
            </div>
            <div>
              <label className="text-xs font-semibold text-slate-600">{t('date')}</label>
              <input type="date" required value={txDate} onChange={(e) => setTxDate(e.target.value)} className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2 text-sm" />
            </div>
            <div>
              <label className="text-xs font-semibold text-slate-600">{t('account')}</label>
              <select value={accountId} onChange={(e) => setAccountId(e.target.value)} className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2 text-sm">
                {data.accounts.map((a) => (
                  <option key={a.id} value={a.id}>{a.name} ({a.scope})</option>
                ))}
              </select>
            </div>
            <div>
              <label className="text-xs font-semibold text-slate-600">{t('paymentMode')}</label>
              <select value={paymentMode} onChange={(e) => setPaymentMode(e.target.value as PaymentMode)} className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2 text-sm">
                <option value="cash">{t('cash')}</option>
                <option value="upi">UPI</option>
                <option value="bank">{t('bank')}</option>
                <option value="other">{t('other')}</option>
              </select>
            </div>
          </div>

          <div>
            <label className="text-xs font-semibold text-slate-600">{t('description')}</label>
            <input type="text" value={description} onChange={(e) => setDescription(e.target.value)} className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2 text-sm" placeholder="Optional details" />
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <button type="button" onClick={() => setFormOpen(false)} className="rounded-xl border border-slate-300 px-4 py-2 text-sm">{t('cancel')}</button>
            <button type="submit" className="rounded-xl bg-[#087F8C] px-5 py-2 text-sm font-bold text-white">{t('save')}</button>
          </div>
        </form>
      </Modal>

      {/* Account Transfer Modal */}
      <Modal
        open={transferOpen}
        onClose={() => setTransferOpen(false)}
        title={lang === 'ta' ? 'கணக்கு மாற்றம் (Transfer)' : 'Transfer Between Accounts'}
        subtitle={lang === 'ta' ? 'இது வருமானமாகவோ செலவாகவோ கணக்கிடப்படாது.' : 'Transfers move money between accounts and are NEVER counted as income or expense.'}
      >
        <form onSubmit={handleTransfer} className="space-y-3.5">
          <div>
            <label className="text-xs font-semibold text-slate-600">From Account</label>
            <select value={fromAcc} onChange={(e) => setFromAcc(e.target.value)} className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2 text-sm">
              {data.accounts.map((a) => (
                <option key={a.id} value={a.id}>{a.name} ({a.scope})</option>
              ))}
            </select>
          </div>
          <div>
            <label className="text-xs font-semibold text-slate-600">To Account</label>
            <select value={toAcc} onChange={(e) => setToAcc(e.target.value)} className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2 text-sm">
              {data.accounts.map((a) => (
                <option key={a.id} value={a.id}>{a.name} ({a.scope})</option>
              ))}
            </select>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="text-xs font-semibold text-slate-600">{t('amount')} *</label>
              <input type="number" required min="1" value={trAmount} onChange={(e) => setTrAmount(e.target.value)} className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2 text-sm font-bold" />
            </div>
            <div>
              <label className="text-xs font-semibold text-slate-600">{t('date')}</label>
              <input type="date" required value={trDate} onChange={(e) => setTrDate(e.target.value)} className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2 text-sm" />
            </div>
          </div>
          <div>
            <label className="text-xs font-semibold text-slate-600">{t('description')}</label>
            <input type="text" value={trDesc} onChange={(e) => setTrDesc(e.target.value)} className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2 text-sm" placeholder="e.g. Monthly drawing for household expenses" />
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <button type="button" onClick={() => setTransferOpen(false)} className="rounded-xl border border-slate-300 px-4 py-2 text-sm">{t('cancel')}</button>
            <button type="submit" disabled={fromAcc === toAcc} className="rounded-xl bg-[#10243A] px-5 py-2 text-sm font-bold text-white disabled:opacity-50">
              {t('transfer')}
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
