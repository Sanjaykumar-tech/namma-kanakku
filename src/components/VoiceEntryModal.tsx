import { useEffect, useRef, useState } from 'react';
import { Mic, MicOff, AlertCircle, CheckCircle2 } from 'lucide-react';
import { Modal } from './ui/Modal';
import { useApp } from '../context/AppContext';
import { parseVoiceInput, type ParsedVoiceEntry } from '../lib/voiceParser';
import { SYSTEM_CATEGORIES } from '../data/categories';
import type { AccountScope, PaymentMode, TransactionType } from '../types';

interface SpeechRecognitionEventLike {
  results: ArrayLike<{ 0: { transcript: string } }>;
}

interface SpeechRecognitionLike {
  lang: string;
  interimResults: boolean;
  maxAlternatives: number;
  start: () => void;
  stop: () => void;
  onresult: ((e: SpeechRecognitionEventLike) => void) | null;
  onerror: (() => void) | null;
  onend: (() => void) | null;
}

declare global {
  interface Window {
    SpeechRecognition?: new () => SpeechRecognitionLike;
    webkitSpeechRecognition?: new () => SpeechRecognitionLike;
  }
}

interface VoiceEntryModalProps {
  open: boolean;
  onClose: () => void;
}

export function VoiceEntryModal({ open, onClose }: VoiceEntryModalProps) {
  const { lang, t, data, addTransaction } = useApp();
  const [speechLang, setSpeechLang] = useState<'ta-IN' | 'en-IN'>(lang === 'ta' ? 'ta-IN' : 'en-IN');
  const [listening, setListening] = useState(false);
  const [transcript, setTranscript] = useState('');
  const [parsed, setParsed] = useState<ParsedVoiceEntry | null>(null);
  const [amount, setAmount] = useState('');
  const [type, setType] = useState<TransactionType>('expense');
  const [scope, setScope] = useState<AccountScope>('business');
  const [categorySlug, setCategorySlug] = useState('diesel');
  const [txDate, setTxDate] = useState('');
  const [accountId, setAccountId] = useState(data.accounts[0]?.id ?? '');
  const [paymentMode, setPaymentMode] = useState<PaymentMode>('cash');
  const [description, setDescription] = useState('');
  const recRef = useRef<SpeechRecognitionLike | null>(null);

  const isSupported = typeof window !== 'undefined' && Boolean(window.SpeechRecognition || window.webkitSpeechRecognition);

  useEffect(() => {
    if (open) {
      setSpeechLang(lang === 'ta' ? 'ta-IN' : 'en-IN');
      setAccountId(data.accounts[0]?.id ?? '');
    } else {
      recRef.current?.stop();
      setListening(false);
    }
  }, [open, lang, data.accounts]);

  const applyParsed = (text: string) => {
    setTranscript(text);
    const result = parseVoiceInput(text);
    setParsed(result);
    setAmount(result.amount !== null ? String(result.amount) : '');
    setType(result.type);
    setScope(result.scope);
    setCategorySlug(result.categorySlug);
    setTxDate(result.txDate);
    setDescription(result.description);
    const matchingAccount = data.accounts.find((a) => a.scope === result.scope);
    if (matchingAccount) setAccountId(matchingAccount.id);
  };

  const toggleListen = () => {
    if (listening) {
      recRef.current?.stop();
      setListening(false);
      return;
    }
    const SpeechRec = window.SpeechRecognition || window.webkitSpeechRecognition;
    if (!SpeechRec) return;

    const rec = new SpeechRec();
    rec.lang = speechLang;
    rec.interimResults = false;
    rec.maxAlternatives = 1;
    rec.onresult = (event) => {
      const spoken = event.results[0]?.[0]?.transcript ?? '';
      if (spoken) applyParsed(spoken);
    };
    rec.onerror = () => setListening(false);
    rec.onend = () => setListening(false);
    recRef.current = rec;
    setListening(true);
    rec.start();
  };

  const handleSave = () => {
    const numAmt = parseFloat(amount);
    if (!numAmt || numAmt <= 0 || !accountId) return;
    addTransaction(
      {
        type,
        scope,
        categorySlug,
        amount: numAmt,
        txDate: txDate || new Date().toISOString().slice(0, 10),
        paymentMode,
        accountId,
        description: description || transcript,
      },
      true
    );
    setTranscript('');
    setParsed(null);
    setAmount('');
    onClose();
  };

  const filteredCats = SYSTEM_CATEGORIES.filter(
    (c) => (c.scope === scope || c.scope === 'both') && c.type === (type === 'income' ? 'income' : 'expense')
  );

  return (
    <Modal open={open} onClose={onClose} title={t('voiceTitle')} subtitle={t('voiceHint')} size="md">
      <div className="space-y-4">
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setSpeechLang('ta-IN')}
            className={`rounded-full px-3 py-1.5 text-xs font-semibold transition ${
              speechLang === 'ta-IN' ? 'bg-[#087F8C] text-white' : 'bg-slate-100 text-slate-600'
            }`}
          >
            தமிழ் (ta-IN)
          </button>
          <button
            type="button"
            onClick={() => setSpeechLang('en-IN')}
            className={`rounded-full px-3 py-1.5 text-xs font-semibold transition ${
              speechLang === 'en-IN' ? 'bg-[#087F8C] text-white' : 'bg-slate-100 text-slate-600'
            }`}
          >
            Indian English (en-IN)
          </button>
        </div>

        {!isSupported && (
          <div className="flex items-start gap-2 rounded-xl bg-amber-50 p-3 text-xs text-amber-800 border border-amber-200">
            <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" />
            <span>{t('voiceNotSupported')}</span>
          </div>
        )}

        <div className="flex flex-col items-center gap-3 rounded-2xl border border-dashed border-slate-300 bg-[#F3F6FA] p-5">
          {isSupported && (
            <button
              type="button"
              onClick={toggleListen}
              className={`flex h-16 w-16 items-center justify-center rounded-full shadow-lg transition active:scale-95 ${
                listening
                  ? 'animate-pulse bg-[#C93B3B] text-white'
                  : 'bg-[#087F8C] text-white hover:bg-[#06636D]'
              }`}
            >
              {listening ? <MicOff className="h-7 w-7" /> : <Mic className="h-7 w-7" />}
            </button>
          )}
          <div className="text-xs font-medium text-slate-600">
            {listening ? t('voiceListening') : isSupported ? t('voiceStart') : t('voiceHint')}
          </div>
          <div className="flex w-full gap-2">
            <input
              type="text"
              value={transcript}
              onChange={(e) => setTranscript(e.target.value)}
              placeholder='e.g. "Innaiku diesel 3000 rupees"'
              className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm focus:border-[#087F8C] focus:outline-none"
            />
            <button
              type="button"
              onClick={() => applyParsed(transcript)}
              className="shrink-0 rounded-xl bg-[#10243A] px-3 py-2 text-xs font-semibold text-white"
            >
              Parse
            </button>
          </div>
        </div>

        {parsed && (
          <div className="space-y-3 rounded-2xl border border-slate-200 bg-white p-4">
            <div className="flex items-center justify-between">
              <span className="flex items-center gap-1.5 text-xs font-bold text-[#10243A]">
                <CheckCircle2 className="h-4 w-4 text-[#087F8C]" />
                {t('voiceConfirm')}
              </span>
              <span
                className={`rounded-full px-2 py-0.5 text-[10px] font-bold uppercase ${
                  parsed.confidence === 'high'
                    ? 'bg-emerald-100 text-emerald-700'
                    : parsed.confidence === 'medium'
                      ? 'bg-amber-100 text-amber-700'
                      : 'bg-red-100 text-red-700'
                }`}
              >
                {parsed.confidence} confidence
              </span>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="text-[11px] font-medium text-slate-500">{t('amount')}</label>
                <input
                  type="number"
                  value={amount}
                  onChange={(e) => setAmount(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm font-bold"
                />
              </div>
              <div>
                <label className="text-[11px] font-medium text-slate-500">{t('date')}</label>
                <input
                  type="date"
                  value={txDate}
                  onChange={(e) => setTxDate(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label className="text-[11px] font-medium text-slate-500">Type</label>
                <select
                  value={type}
                  onChange={(e) => setType(e.target.value as TransactionType)}
                  className="mt-1 w-full rounded-lg border border-slate-300 px-2.5 py-2 text-sm"
                >
                  <option value="expense">{t('expense')}</option>
                  <option value="income">{t('income')}</option>
                </select>
              </div>
              <div>
                <label className="text-[11px] font-medium text-slate-500">Ledger</label>
                <select
                  value={scope}
                  onChange={(e) => setScope(e.target.value as AccountScope)}
                  className="mt-1 w-full rounded-lg border border-slate-300 px-2.5 py-2 text-sm"
                >
                  <option value="business">{t('business')}</option>
                  <option value="family">{t('family')}</option>
                </select>
              </div>
              <div>
                <label className="text-[11px] font-medium text-slate-500">{t('category')}</label>
                <select
                  value={categorySlug}
                  onChange={(e) => setCategorySlug(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-slate-300 px-2.5 py-2 text-sm"
                >
                  {filteredCats.map((c) => (
                    <option key={c.slug} value={c.slug}>
                      {lang === 'ta' ? c.nameTa : c.nameEn}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="text-[11px] font-medium text-slate-500">{t('account')}</label>
                <select
                  value={accountId}
                  onChange={(e) => setAccountId(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-slate-300 px-2.5 py-2 text-sm"
                >
                  {data.accounts.map((a) => (
                    <option key={a.id} value={a.id}>
                      {a.name} ({a.scope})
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div>
              <label className="text-[11px] font-medium text-slate-500">{t('description')}</label>
              <input
                type="text"
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
            </div>

            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={onClose}
                className="rounded-xl border border-slate-300 px-4 py-2 text-sm font-medium text-slate-700"
              >
                {t('cancel')}
              </button>
              <button
                type="button"
                onClick={handleSave}
                disabled={!amount || parseFloat(amount) <= 0}
                className="rounded-xl bg-[#087F8C] px-5 py-2 text-sm font-semibold text-white hover:bg-[#06636D] disabled:opacity-50"
              >
                {t('save')}
              </button>
            </div>
          </div>
        )}
      </div>
    </Modal>
  );
}
