import React, { createContext, useContext, useEffect, useState, useCallback, useMemo, useRef } from 'react';
import type {
  Account,
  AppDataState,
  AuditLog,
  Budget,
  Customer,
  DieselLog,
  FamilyMember,
  Language,
  Loan,
  LoanPayment,
  MaintenanceLog,
  MemberRole,
  PaymentMode,
  SavingsGoal,
  Transaction,
  Trip,
  TripPayment,
  VehicleDocument,
} from '../types';
import { createDemoDataState, createEmptyFamilyState } from '../data/demoData';
import { TRANSLATIONS, type TranslationKey } from '../i18n/translations';
import { generateId, todayISO } from '../lib/format';
import { getSupabaseClient, isSupabaseConfigured } from '../lib/supabase';
import { fetchCloudWorkspace, subscribeToFamilyRealtime } from '../lib/supabaseSync';
import { findPotentialDuplicate } from '../lib/accounting';

const STORAGE_KEY_DATA = 'namma_kanakku_data_v1';
const STORAGE_KEY_LANG = 'namma_kanakku_lang_v1';
const STORAGE_KEY_SESSION = 'namma_kanakku_session_v1';

export type AppMode = 'unauthenticated' | 'demo' | 'local' | 'supabase';

interface AppSession {
  mode: AppMode;
  userId?: string;
  userName: string;
  userEmail?: string;
  role: MemberRole;
  needsFamilySetup?: boolean;
  inviteCode?: string | null;
  cloudError?: string;
}

interface AppContextValue {
  lang: Language;
  setLang: (lang: Language) => void;
  t: (key: TranslationKey) => string;
  session: AppSession;
  data: AppDataState;
  isSupabaseReady: boolean;
  cloudLoading: boolean;
  toast: { message: string; type: 'success' | 'error' | 'info' } | null;
  showToast: (message: string, type?: 'success' | 'error' | 'info') => void;

  // Auth / Mode
  enterDemoMode: () => void;
  startLocalWorkspace: (familyName: string, vehicleNumber: string, ownerName: string) => void;
  signInWithSupabase: (email: string, password: string) => Promise<{ error?: string }>;
  signUpWithSupabase: (email: string, password: string, fullName: string) => Promise<{ error?: string }>;
  sendPasswordReset: (email: string) => Promise<{ error?: string }>;
  createCloudFamily: (familyName: string, vehicleNumber: string, vehicleName: string, ownerName: string) => Promise<{ error?: string }>;
  joinCloudFamily: (inviteCode: string, displayName: string) => Promise<{ error?: string }>;
  refreshCloudData: () => Promise<void>;
  signOut: () => Promise<void>;
  resetDemoData: () => void;

  // Data operations
  addTransaction: (
    tx: Omit<Transaction, 'id' | 'familyId' | 'addedByName' | 'version' | 'createdAt' | 'updatedAt'>,
    allowDuplicate?: boolean
  ) => { ok: boolean; duplicate?: Transaction };
  updateTransaction: (id: string, patch: Partial<Transaction>) => void;
  softDeleteTransaction: (id: string) => void;
  transferBetweenAccounts: (params: {
    fromAccountId: string;
    toAccountId: string;
    amount: number;
    txDate: string;
    description: string;
  }) => void;

  addTrip: (
    trip: Omit<Trip, 'id' | 'familyId' | 'tripCode' | 'version' | 'createdByName' | 'createdAt' | 'updatedAt'>,
    initialAdvance?: { amount: number; paymentMode: PaymentMode; accountId: string }
  ) => Trip;
  updateTrip: (id: string, patch: Partial<Trip>) => void;
  softDeleteTrip: (id: string) => void;
  recordTripPayment: (params: {
    tripId: string;
    amount: number;
    paymentDate: string;
    paymentMode: PaymentMode;
    accountId: string;
    isAdvance: boolean;
    notes?: string;
  }) => TripPayment;

  addCustomer: (customer: Omit<Customer, 'id' | 'familyId' | 'createdAt'>) => Customer;
  updateCustomer: (id: string, patch: Partial<Customer>) => void;
  softDeleteCustomer: (id: string) => void;

  addDieselLog: (log: Omit<DieselLog, 'id' | 'familyId' | 'createdByName' | 'createdAt'>, alsoRecordExpense?: boolean) => void;
  softDeleteDieselLog: (id: string) => void;

  addMaintenanceLog: (log: Omit<MaintenanceLog, 'id' | 'familyId' | 'createdByName' | 'createdAt'>, alsoRecordExpense?: boolean) => void;
  softDeleteMaintenanceLog: (id: string) => void;

  addVehicleDocument: (doc: Omit<VehicleDocument, 'id' | 'familyId'>) => void;
  deleteVehicleDocument: (id: string) => void;

  addAccount: (acc: Omit<Account, 'id' | 'familyId' | 'createdAt'>) => void;
  addBudget: (budget: Omit<Budget, 'id' | 'familyId'>) => void;
  addSavingsGoal: (goal: Omit<SavingsGoal, 'id' | 'familyId'>) => void;
  updateSavingsGoalAmount: (id: string, amount: number) => void;

  addLoan: (loan: Omit<Loan, 'id' | 'familyId' | 'createdAt'>) => void;
  recordLoanPayment: (params: {
    loanId: string;
    paymentDate: string;
    principalAmount: number;
    interestAmount: number;
    accountId: string;
    paymentMode: PaymentMode;
    notes?: string;
  }) => void;

  inviteMember: (member: Omit<FamilyMember, 'id' | 'familyId' | 'createdAt' | 'status'>) => void;
  updateMemberRole: (id: string, role: MemberRole) => void;
  revokeMember: (id: string) => void;

  updateFamilySettings: (patch: Partial<AppDataState['family']>) => void;
  importBackupJSON: (json: string) => boolean;
}

const AppContext = createContext<AppContextValue | null>(null);

function loadInitialLang(): Language {
  try {
    const saved = localStorage.getItem(STORAGE_KEY_LANG);
    return saved === 'ta' ? 'ta' : 'en';
  } catch {
    return 'en';
  }
}

function loadInitialSession(): AppSession {
  try {
    const raw = localStorage.getItem(STORAGE_KEY_SESSION);
    if (raw) {
      const parsed = JSON.parse(raw) as AppSession;
      if (parsed.mode === 'supabase') return { mode: 'unauthenticated', userName: 'User', role: 'owner' };
      return parsed;
    }
  } catch {
    // ignore
  }
  return { mode: 'unauthenticated', userName: 'User', role: 'owner' };
}

function loadInitialData(mode: AppMode): AppDataState {
  try {
    const raw = localStorage.getItem(STORAGE_KEY_DATA);
    if (raw) return JSON.parse(raw) as AppDataState;
  } catch {
    // ignore
  }
  return mode === 'demo' ? createDemoDataState() : createEmptyFamilyState();
}

export function AppProvider({ children }: { children: React.ReactNode }) {
  const [lang, setLangState] = useState<Language>(loadInitialLang);
  const [session, setSession] = useState<AppSession>(loadInitialSession);
  const [data, setData] = useState<AppDataState>(() => loadInitialData(loadInitialSession().mode));
  const [cloudLoading, setCloudLoading] = useState(false);
  const [toast, setToast] = useState<{ message: string; type: 'success' | 'error' | 'info' } | null>(null);
  const unsubRef = useRef<(() => void) | null>(null);

  const showToast = useCallback((message: string, type: 'success' | 'error' | 'info' = 'success') => {
    setToast({ message, type });
    setTimeout(() => {
      setToast((prev) => (prev?.message === message ? null : prev));
    }, 3500);
  }, []);

  const setLang = useCallback((next: Language) => {
    setLangState(next);
    try {
      localStorage.setItem(STORAGE_KEY_LANG, next);
    } catch {
      // ignore
    }
    document.documentElement.lang = next;
  }, []);

  const t = useCallback(
    (key: TranslationKey) => TRANSLATIONS[lang][key] ?? TRANSLATIONS.en[key] ?? key,
    [lang]
  );

  // Sync Supabase workspace for an authenticated user
  const hydrateCloudUser = useCallback(
    async (userId: string, userName: string, userEmail?: string) => {
      setCloudLoading(true);
      const res = await fetchCloudWorkspace(userId);
      setCloudLoading(false);

      if (res.schemaError) {
        setSession({
          mode: 'supabase',
          userId,
          userName,
          userEmail,
          role: 'owner',
          needsFamilySetup: true,
          cloudError: res.schemaError,
        });
        return;
      }

      if (!res.hasFamily || !res.data || !res.familyId) {
        setSession({
          mode: 'supabase',
          userId,
          userName,
          userEmail,
          role: 'owner',
          needsFamilySetup: true,
        });
        return;
      }

      setData(res.data);
      setSession({
        mode: 'supabase',
        userId,
        userName,
        userEmail,
        role: res.role ?? 'member',
        needsFamilySetup: false,
        inviteCode: res.inviteCode,
      });

      // Live Realtime sync across family devices
      unsubRef.current?.();
      unsubRef.current = subscribeToFamilyRealtime(res.familyId, () => {
        fetchCloudWorkspace(userId).then((updated) => {
          if (updated.data) setData(updated.data);
        });
      });
    },
    []
  );

  // Check existing Supabase session on boot
  useEffect(() => {
    const sb = getSupabaseClient();
    if (!sb) return;

    sb.auth.getSession().then(({ data: s }) => {
      const user = s.session?.user;
      if (user) {
        const name = (user.user_metadata?.full_name as string) || user.email?.split('@')[0] || 'Family Member';
        hydrateCloudUser(user.id, name, user.email);
      }
    });

    const { data: listener } = sb.auth.onAuthStateChange((event, nextSession) => {
      if (event === 'SIGNED_OUT') {
        unsubRef.current?.();
        unsubRef.current = null;
      } else if (event === 'SIGNED_IN' && nextSession?.user) {
        const user = nextSession.user;
        const name = (user.user_metadata?.full_name as string) || user.email?.split('@')[0] || 'Family Member';
        hydrateCloudUser(user.id, name, user.email);
      }
    });

    return () => {
      listener.subscription.unsubscribe();
      unsubRef.current?.();
    };
  }, [hydrateCloudUser]);

  // Persist local/demo session & data
  useEffect(() => {
    try {
      if (session.mode !== 'supabase') {
        localStorage.setItem(STORAGE_KEY_SESSION, JSON.stringify(session));
      }
    } catch {
      // ignore
    }
  }, [session]);

  useEffect(() => {
    if (session.mode === 'demo' || session.mode === 'local') {
      try {
        localStorage.setItem(STORAGE_KEY_DATA, JSON.stringify(data));
      } catch {
        // ignore
      }
    }
  }, [data, session.mode]);

  const appendAudit = useCallback(
    (prev: AppDataState, entry: Omit<AuditLog, 'id' | 'familyId' | 'createdAt' | 'performedByName'>): AuditLog[] => {
      const log: AuditLog = {
        id: generateId('aud'),
        familyId: prev.family.id,
        createdAt: new Date().toISOString(),
        performedByName: session.userName,
        ...entry,
      };
      return [log, ...prev.auditLogs].slice(0, 200);
    },
    [session.userName]
  );

  const enterDemoMode = useCallback(() => {
    unsubRef.current?.();
    const demo = createDemoDataState();
    setData(demo);
    setSession({ mode: 'demo', userName: 'Murugan (Appa)', userEmail: 'murugan.demo@example.com', role: 'owner' });
    showToast(lang === 'ta' ? 'டெமோ முறை தொடங்கப்பட்டது (மாதிரி தரவு)' : 'Demo mode enabled with sample data', 'info');
  }, [lang, showToast]);

  const startLocalWorkspace = useCallback(
    (familyName: string, vehicleNumber: string, ownerName: string) => {
      unsubRef.current?.();
      const fresh = createEmptyFamilyState(familyName, vehicleNumber, ownerName);
      setData(fresh);
      setSession({ mode: 'local', userName: ownerName || 'Owner', role: 'owner' });
      showToast(lang === 'ta' ? 'குடும்ப கணக்கு தயாராக உள்ளது!' : 'Family workspace created locally!', 'success');
    },
    [lang, showToast]
  );

  const signInWithSupabase = useCallback(async (email: string, password: string) => {
    const sb = getSupabaseClient();
    if (!sb) return { error: 'Supabase credentials are not configured in .env.' };
    const { data: authData, error } = await sb.auth.signInWithPassword({ email, password });
    if (error) return { error: error.message };
    if (authData.user) {
      const name = (authData.user.user_metadata?.full_name as string) || email.split('@')[0];
      await hydrateCloudUser(authData.user.id, name, email);
    }
    return {};
  }, [hydrateCloudUser]);

  const signUpWithSupabase = useCallback(async (email: string, password: string, fullName: string) => {
    const sb = getSupabaseClient();
    if (!sb) return { error: 'Supabase credentials are not configured in .env.' };
    const { error } = await sb.auth.signUp({
      email,
      password,
      options: { data: { full_name: fullName } },
    });
    if (error) return { error: error.message };
    showToast('Account created! Please check your email to confirm and sign in.', 'info');
    return {};
  }, [showToast]);

  const sendPasswordReset = useCallback(async (email: string) => {
    const sb = getSupabaseClient();
    if (!sb) return { error: 'Supabase credentials are not configured.' };
    const { error } = await sb.auth.resetPasswordForEmail(email, {
      redirectTo: window.location.origin,
    });
    if (error) return { error: error.message };
    showToast('Password reset link sent to your email!', 'success');
    return {};
  }, [showToast]);

  const createCloudFamily = useCallback(
    async (familyName: string, vehicleNumber: string, vehicleName: string, ownerName: string) => {
      const sb = getSupabaseClient();
      if (!sb || !session.userId) return { error: 'Not signed in.' };
      const { error } = await sb.rpc('create_family_workspace', {
        p_family_name: familyName,
        p_vehicle_number: vehicleNumber,
        p_vehicle_name: vehicleName,
        p_owner_name: ownerName,
      });
      if (error) return { error: error.message };
      await hydrateCloudUser(session.userId, ownerName, session.userEmail);
      showToast('Cloud family workspace created!', 'success');
      return {};
    },
    [hydrateCloudUser, session.userEmail, session.userId, showToast]
  );

  const joinCloudFamily = useCallback(
    async (inviteCode: string, displayName: string) => {
      const sb = getSupabaseClient();
      if (!sb || !session.userId) return { error: 'Not signed in.' };
      const { error } = await sb.rpc('join_family_by_invite_code', {
        p_invite_code: inviteCode,
        p_display_name: displayName,
      });
      if (error) return { error: error.message };
      await hydrateCloudUser(session.userId, displayName, session.userEmail);
      showToast('Joined family workspace!', 'success');
      return {};
    },
    [hydrateCloudUser, session.userEmail, session.userId, showToast]
  );

  const refreshCloudData = useCallback(async () => {
    if (session.mode === 'supabase' && session.userId) {
      await hydrateCloudUser(session.userId, session.userName, session.userEmail);
    }
  }, [hydrateCloudUser, session.mode, session.userEmail, session.userId, session.userName]);

  const signOut = useCallback(async () => {
    const sb = getSupabaseClient();
    unsubRef.current?.();
    unsubRef.current = null;
    if (sb && session.mode === 'supabase') {
      await sb.auth.signOut();
    }
    setSession({ mode: 'unauthenticated', userName: 'User', role: 'owner' });
    showToast(lang === 'ta' ? 'வெளியேறினீர்கள்' : 'Signed out', 'info');
  }, [lang, session.mode, showToast]);

  const resetDemoData = useCallback(() => {
    setData(createDemoDataState());
    showToast(lang === 'ta' ? 'மாதிரி தரவு மீட்டமைக்கப்பட்டது' : 'Demo data reset', 'info');
  }, [lang, showToast]);

  const isCloud = session.mode === 'supabase' && !session.needsFamilySetup;

  const addTransaction = useCallback(
    (
      txInput: Omit<Transaction, 'id' | 'familyId' | 'addedByName' | 'version' | 'createdAt' | 'updatedAt'>,
      allowDuplicate = false
    ) => {
      if (!allowDuplicate) {
        const dup = findPotentialDuplicate(
          {
            txDate: txInput.txDate,
            amount: txInput.amount,
            categorySlug: txInput.categorySlug,
            scope: txInput.scope,
            type: txInput.type,
          },
          data.transactions
        );
        if (dup) return { ok: false, duplicate: dup };
      }

      const now = new Date().toISOString();
      const newTx: Transaction = {
        ...txInput,
        id: generateId('tx'),
        familyId: data.family.id,
        addedByName: session.userName,
        version: 1,
        createdAt: now,
        updatedAt: now,
      };

      setData((prev) => ({
        ...prev,
        transactions: [newTx, ...prev.transactions],
        auditLogs: appendAudit(prev, {
          entityType: 'transaction',
          entityId: newTx.id,
          action: 'create',
          summary: `${newTx.type.toUpperCase()} (${newTx.scope}) ₹${newTx.amount} — ${newTx.description || newTx.categorySlug}`,
        }),
      }));

      if (isCloud) {
        const sb = getSupabaseClient();
        sb?.from('transactions').insert({
          id: newTx.id,
          family_id: data.family.id,
          type: newTx.type,
          scope: newTx.scope,
          category_slug: newTx.categorySlug,
          amount: newTx.amount,
          tx_date: newTx.txDate,
          payment_mode: newTx.paymentMode,
          account_id: newTx.accountId || null,
          target_account_id: newTx.targetAccountId || null,
          trip_id: newTx.tripId || null,
          customer_id: newTx.customerId || null,
          loan_id: newTx.loanId || null,
          description: newTx.description,
          added_by_name: session.userName,
          principal_part: newTx.principalPart ?? 0,
          interest_part: newTx.interestPart ?? 0,
          created_by: session.userId ?? null,
        }).then(({ error }) => {
          if (error) showToast(`Cloud sync error: ${error.message}`, 'error');
        });
      }

      showToast(lang === 'ta' ? 'பதிவு சேமிக்கப்பட்டது' : 'Transaction saved');
      return { ok: true };
    },
    [appendAudit, data.family.id, data.transactions, isCloud, lang, session.userId, session.userName, showToast]
  );

  const updateTransaction = useCallback(
    (id: string, patch: Partial<Transaction>) => {
      setData((prev) => ({
        ...prev,
        transactions: prev.transactions.map((tx) =>
          tx.id === id ? { ...tx, ...patch, version: tx.version + 1, updatedAt: new Date().toISOString() } : tx
        ),
        auditLogs: appendAudit(prev, {
          entityType: 'transaction',
          entityId: id,
          action: 'update',
          summary: `Updated transaction ${id.slice(0, 8)}`,
        }),
      }));
      if (isCloud) {
        const sb = getSupabaseClient();
        sb?.from('transactions').update({
          amount: patch.amount,
          description: patch.description,
          tx_date: patch.txDate,
          updated_at: new Date().toISOString(),
        }).eq('id', id).then();
      }
      showToast(lang === 'ta' ? 'மாற்றம் சேமிக்கப்பட்டது' : 'Transaction updated');
    },
    [appendAudit, isCloud, lang, showToast]
  );

  const softDeleteTransaction = useCallback(
    (id: string) => {
      const now = new Date().toISOString();
      setData((prev) => {
        const target = prev.transactions.find((x) => x.id === id);
        return {
          ...prev,
          transactions: prev.transactions.map((tx) =>
            tx.id === id ? { ...tx, deletedAt: now, updatedAt: now } : tx
          ),
          auditLogs: appendAudit(prev, {
            entityType: 'transaction',
            entityId: id,
            action: 'delete',
            summary: `Soft-deleted transaction ₹${target?.amount ?? 0} (${target?.description ?? ''})`,
          }),
        };
      });
      if (isCloud) {
        const sb = getSupabaseClient();
        sb?.from('transactions').update({ deleted_at: now, deleted_by: session.userId ?? null }).eq('id', id).then();
      }
      showToast(lang === 'ta' ? 'பதிவு நீக்கப்பட்டது (Audit log-இல் உள்ளது)' : 'Transaction removed (logged in audit trail)', 'info');
    },
    [appendAudit, isCloud, lang, session.userId, showToast]
  );

  const transferBetweenAccounts = useCallback(
    (params: { fromAccountId: string; toAccountId: string; amount: number; txDate: string; description: string }) => {
      const now = new Date().toISOString();
      setData((prev) => {
        const fromAcc = prev.accounts.find((a) => a.id === params.fromAccountId);
        const toAcc = prev.accounts.find((a) => a.id === params.toAccountId);
        const tx: Transaction = {
          id: generateId('tx'),
          familyId: prev.family.id,
          type: 'transfer',
          scope: fromAcc?.scope ?? 'business',
          categorySlug: 'transfer',
          amount: params.amount,
          txDate: params.txDate,
          paymentMode: 'bank',
          accountId: params.fromAccountId,
          targetAccountId: params.toAccountId,
          description: params.description || `Transfer: ${fromAcc?.name ?? ''} → ${toAcc?.name ?? ''}`,
          addedByName: session.userName,
          version: 1,
          createdAt: now,
          updatedAt: now,
        };
        return {
          ...prev,
          transactions: [tx, ...prev.transactions],
          auditLogs: appendAudit(prev, {
            entityType: 'transaction',
            entityId: tx.id,
            action: 'transfer',
            summary: `Transfer ₹${params.amount}: ${fromAcc?.name ?? ''} → ${toAcc?.name ?? ''} (NOT income/expense)`,
          }),
        };
      });
      if (isCloud) {
        const sb = getSupabaseClient();
        sb?.rpc('transfer_between_accounts', {
          p_family_id: data.family.id,
          p_from_account_id: params.fromAccountId,
          p_to_account_id: params.toAccountId,
          p_amount: params.amount,
          p_tx_date: params.txDate,
          p_description: params.description || 'Account transfer',
          p_member_name: session.userName,
        }).then(({ error }) => {
          if (error) showToast(`Transfer error: ${error.message}`, 'error');
        });
      }
      showToast(lang === 'ta' ? 'கணக்கு மாற்றம் முடிந்தது' : 'Transfer recorded (excluded from income/expense)');
    },
    [appendAudit, data.family.id, isCloud, lang, session.userName, showToast]
  );

  const addTrip = useCallback(
    (
      tripInput: Omit<Trip, 'id' | 'familyId' | 'tripCode' | 'version' | 'createdByName' | 'createdAt' | 'updatedAt'>,
      initialAdvance?: { amount: number; paymentMode: PaymentMode; accountId: string }
    ): Trip => {
      const now = new Date().toISOString();
      const nextNum = data.trips.length + 1;
      const year = todayISO().slice(0, 4);
      const newTrip: Trip = {
        ...tripInput,
        id: generateId('trip'),
        familyId: data.family.id,
        tripCode: `TRP-${year}-${String(nextNum).padStart(3, '0')}`,
        version: 1,
        createdByName: session.userName,
        createdAt: now,
        updatedAt: now,
      };

      const newPayments: TripPayment[] = [];
      const newTxs: Transaction[] = [];

      if (initialAdvance && initialAdvance.amount > 0) {
        const pay: TripPayment = {
          id: generateId('tp'),
          familyId: data.family.id,
          tripId: newTrip.id,
          customerId: newTrip.customerId,
          paymentDate: newTrip.tripDate,
          amount: initialAdvance.amount,
          paymentMode: initialAdvance.paymentMode,
          accountId: initialAdvance.accountId,
          isAdvance: true,
          receiptNo: `RCP-${Date.now().toString().slice(-5)}`,
          notes: 'Initial advance',
          createdByName: session.userName,
          createdAt: now,
        };
        newPayments.push(pay);
        newTrip.status = initialAdvance.amount >= newTrip.freightAmount ? 'paid' : 'partially_paid';

        newTxs.push({
          id: generateId('tx'),
          familyId: data.family.id,
          type: 'income',
          scope: 'business',
          categorySlug: 'trip_freight',
          amount: initialAdvance.amount,
          txDate: newTrip.tripDate,
          paymentMode: initialAdvance.paymentMode,
          accountId: initialAdvance.accountId,
          tripId: newTrip.id,
          customerId: newTrip.customerId,
          description: `${newTrip.tripCode} Advance (${newTrip.customerName})`,
          addedByName: session.userName,
          version: 1,
          createdAt: now,
          updatedAt: now,
        });
      }

      setData((prev) => ({
        ...prev,
        trips: [newTrip, ...prev.trips],
        tripPayments: [...newPayments, ...prev.tripPayments],
        transactions: [...newTxs, ...prev.transactions],
        auditLogs: appendAudit(prev, {
          entityType: 'trip',
          entityId: newTrip.id,
          action: 'create',
          summary: `Created ${newTrip.tripCode}: ${newTrip.startLocation} → ${newTrip.destination} (Freight ₹${newTrip.freightAmount})`,
        }),
      }));

      if (isCloud) {
        const sb = getSupabaseClient();
        sb?.from('trips').insert({
          id: newTrip.id,
          family_id: data.family.id,
          trip_code: newTrip.tripCode,
          trip_date: newTrip.tripDate,
          customer_id: newTrip.customerId ?? null,
          customer_name: newTrip.customerName,
          start_location: newTrip.startLocation,
          destination: newTrip.destination,
          freight_amount: newTrip.freightAmount,
          advance_received: initialAdvance?.amount ?? 0,
          start_odometer: newTrip.startOdometer,
          end_odometer: newTrip.endOdometer,
          diesel_litres: newTrip.dieselLitres,
          diesel_amount: newTrip.dieselAmount,
          toll_amount: newTrip.tollAmount,
          loading_amount: newTrip.loadingAmount,
          driver_bata: newTrip.driverBata,
          other_expenses: newTrip.otherExpenses,
          status: newTrip.status,
          notes: newTrip.notes ?? null,
          created_by: session.userId ?? null,
        }).then(async ({ error }) => {
          if (error) {
            showToast(`Trip sync error: ${error.message}`, 'error');
            return;
          }
          if (initialAdvance && initialAdvance.amount > 0) {
            await sb.rpc('record_trip_payment', {
              p_family_id: data.family.id,
              p_trip_id: newTrip.id,
              p_account_id: initialAdvance.accountId,
              p_amount: initialAdvance.amount,
              p_payment_date: newTrip.tripDate,
              p_payment_mode: initialAdvance.paymentMode,
              p_is_advance: true,
              p_notes: 'Initial advance',
              p_member_name: session.userName,
            });
          }
        });
      }

      showToast(lang === 'ta' ? `${newTrip.tripCode} சேர்க்கப்பட்டது` : `${newTrip.tripCode} created`);
      return newTrip;
    },
    [appendAudit, data.family.id, data.trips.length, isCloud, lang, session.userId, session.userName, showToast]
  );

  const updateTrip = useCallback(
    (id: string, patch: Partial<Trip>) => {
      setData((prev) => ({
        ...prev,
        trips: prev.trips.map((tr) =>
          tr.id === id ? { ...tr, ...patch, version: tr.version + 1, updatedAt: new Date().toISOString() } : tr
        ),
        auditLogs: appendAudit(prev, {
          entityType: 'trip',
          entityId: id,
          action: 'update',
          summary: `Updated trip ${patch.tripCode ?? id.slice(0, 8)}`,
        }),
      }));
      showToast(lang === 'ta' ? 'பயணம் புதுப்பிக்கப்பட்டது' : 'Trip updated');
    },
    [appendAudit, lang, showToast]
  );

  const softDeleteTrip = useCallback(
    (id: string) => {
      const now = new Date().toISOString();
      setData((prev) => ({
        ...prev,
        trips: prev.trips.map((tr) => (tr.id === id ? { ...tr, deletedAt: now } : tr)),
        auditLogs: appendAudit(prev, {
          entityType: 'trip',
          entityId: id,
          action: 'delete',
          summary: `Soft-deleted trip ${id.slice(0, 8)}`,
        }),
      }));
      if (isCloud) {
        const sb = getSupabaseClient();
        sb?.from('trips').update({ deleted_at: now, deleted_by: session.userId ?? null }).eq('id', id).then();
      }
      showToast(lang === 'ta' ? 'பயணம் நீக்கப்பட்டது' : 'Trip removed', 'info');
    },
    [appendAudit, isCloud, lang, session.userId, showToast]
  );

  const recordTripPayment = useCallback(
    (params: {
      tripId: string;
      amount: number;
      paymentDate: string;
      paymentMode: PaymentMode;
      accountId: string;
      isAdvance: boolean;
      notes?: string;
    }): TripPayment => {
      const now = new Date().toISOString();
      const payment: TripPayment = {
        id: generateId('tp'),
        familyId: data.family.id,
        tripId: params.tripId,
        paymentDate: params.paymentDate,
        amount: params.amount,
        paymentMode: params.paymentMode,
        accountId: params.accountId,
        isAdvance: params.isAdvance,
        receiptNo: `RCP-${Date.now().toString().slice(-5)}`,
        notes: params.notes,
        createdByName: session.userName,
        createdAt: now,
      };

      setData((prev) => {
        const trip = prev.trips.find((tr) => tr.id === params.tripId);
        const existingPaid = prev.tripPayments
          .filter((p) => p.tripId === params.tripId && !p.deletedAt)
          .reduce((acc, p) => acc + p.amount, 0);
        const newTotal = existingPaid + params.amount;
        const newStatus = trip && newTotal >= trip.freightAmount ? 'paid' : 'partially_paid';

        const tx: Transaction = {
          id: generateId('tx'),
          familyId: prev.family.id,
          type: 'income',
          scope: 'business',
          categorySlug: 'trip_freight',
          amount: params.amount,
          txDate: params.paymentDate,
          paymentMode: params.paymentMode,
          accountId: params.accountId,
          tripId: params.tripId,
          customerId: trip?.customerId,
          description: `${trip?.tripCode ?? 'Trip'} ${params.isAdvance ? 'Advance' : 'Payment'} (${trip?.customerName ?? ''})`,
          addedByName: session.userName,
          version: 1,
          createdAt: now,
          updatedAt: now,
        };

        payment.customerId = trip?.customerId;

        return {
          ...prev,
          tripPayments: [payment, ...prev.tripPayments],
          transactions: [tx, ...prev.transactions],
          trips: prev.trips.map((tr) =>
            tr.id === params.tripId ? { ...tr, status: newStatus, version: tr.version + 1, updatedAt: now } : tr
          ),
          auditLogs: appendAudit(prev, {
            entityType: 'trip_payment',
            entityId: payment.id,
            action: 'payment',
            summary: `${trip?.tripCode ?? 'Trip'} payment ₹${params.amount} (${payment.receiptNo})`,
          }),
        };
      });

      if (isCloud) {
        const sb = getSupabaseClient();
        sb?.rpc('record_trip_payment', {
          p_family_id: data.family.id,
          p_trip_id: params.tripId,
          p_account_id: params.accountId,
          p_amount: params.amount,
          p_payment_date: params.paymentDate,
          p_payment_mode: params.paymentMode,
          p_is_advance: params.isAdvance,
          p_notes: params.notes ?? '',
          p_member_name: session.userName,
        }).then(({ error }) => {
          if (error) showToast(`Payment sync error: ${error.message}`, 'error');
        });
      }

      showToast(lang === 'ta' ? 'பணம் பெறப்பட்டதாக பதிவு செய்யப்பட்டது' : 'Payment recorded & receipt generated');
      return payment;
    },
    [appendAudit, data.family.id, isCloud, lang, session.userName, showToast]
  );

  const addCustomer = useCallback(
    (input: Omit<Customer, 'id' | 'familyId' | 'createdAt'>): Customer => {
      const cust: Customer = {
        ...input,
        id: generateId('cust'),
        familyId: data.family.id,
        createdAt: new Date().toISOString(),
      };
      setData((prev) => ({
        ...prev,
        customers: [cust, ...prev.customers],
        auditLogs: appendAudit(prev, {
          entityType: 'customer',
          entityId: cust.id,
          action: 'create',
          summary: `Added customer: ${cust.name}`,
        }),
      }));
      if (isCloud) {
        const sb = getSupabaseClient();
        sb?.from('customers').insert({
          id: cust.id,
          family_id: data.family.id,
          name: cust.name,
          phone: cust.phone,
          address: cust.address,
          notes: cust.notes ?? null,
          created_by: session.userId ?? null,
        }).then();
      }
      showToast(lang === 'ta' ? 'வாடிக்கையாளர் சேர்க்கப்பட்டார்' : 'Customer added');
      return cust;
    },
    [appendAudit, data.family.id, isCloud, lang, session.userId, showToast]
  );

  const updateCustomer = useCallback((id: string, patch: Partial<Customer>) => {
    setData((prev) => ({
      ...prev,
      customers: prev.customers.map((c) => (c.id === id ? { ...c, ...patch } : c)),
    }));
  }, []);

  const softDeleteCustomer = useCallback((id: string) => {
    const now = new Date().toISOString();
    setData((prev) => ({
      ...prev,
      customers: prev.customers.map((c) => (c.id === id ? { ...c, deletedAt: now } : c)),
    }));
    if (isCloud) {
      getSupabaseClient()?.from('customers').update({ deleted_at: now }).eq('id', id).then();
    }
  }, [isCloud]);

  const addDieselLog = useCallback(
    (input: Omit<DieselLog, 'id' | 'familyId' | 'createdByName' | 'createdAt'>, alsoRecordExpense = true) => {
      const now = new Date().toISOString();
      const log: DieselLog = {
        ...input,
        id: generateId('dl'),
        familyId: data.family.id,
        createdByName: session.userName,
        createdAt: now,
      };
      const newTxs: Transaction[] = alsoRecordExpense
        ? [
            {
              id: generateId('tx'),
              familyId: data.family.id,
              type: 'expense',
              scope: 'business',
              categorySlug: 'diesel',
              amount: input.totalAmount,
              txDate: input.logDate,
              paymentMode: input.paymentMode,
              accountId: input.accountId,
              tripId: input.tripId,
              description: `${input.fuelStation || 'Diesel'} — ${input.litres}L @ ₹${input.ratePerLitre}`,
              addedByName: session.userName,
              version: 1,
              createdAt: now,
              updatedAt: now,
            },
          ]
        : [];
      setData((prev) => ({
        ...prev,
        dieselLogs: [log, ...prev.dieselLogs],
        transactions: [...newTxs, ...prev.transactions],
        auditLogs: appendAudit(prev, {
          entityType: 'diesel_log',
          entityId: log.id,
          action: 'create',
          summary: `Diesel ${log.litres}L — ₹${log.totalAmount} @ ${log.odometer} km`,
        }),
      }));
      if (isCloud) {
        const sb = getSupabaseClient();
        sb?.from('diesel_logs').insert({
          id: log.id,
          family_id: data.family.id,
          log_date: log.logDate,
          litres: log.litres,
          rate_per_litre: log.ratePerLitre,
          total_amount: log.totalAmount,
          odometer: log.odometer,
          fuel_station: log.fuelStation,
          account_id: log.accountId || null,
          payment_mode: log.paymentMode,
          created_by: session.userId ?? null,
        }).then();
        if (newTxs[0]) {
          sb?.from('transactions').insert({
            id: newTxs[0].id,
            family_id: data.family.id,
            type: 'expense',
            scope: 'business',
            category_slug: 'diesel',
            amount: newTxs[0].amount,
            tx_date: newTxs[0].txDate,
            payment_mode: newTxs[0].paymentMode,
            account_id: newTxs[0].accountId || null,
            description: newTxs[0].description,
            added_by_name: session.userName,
            created_by: session.userId ?? null,
          }).then();
        }
      }
      showToast(lang === 'ta' ? 'டீசல் பதிவு சேமிக்கப்பட்டது' : 'Diesel log saved');
    },
    [appendAudit, data.family.id, isCloud, lang, session.userId, session.userName, showToast]
  );

  const softDeleteDieselLog = useCallback((id: string) => {
    const now = new Date().toISOString();
    setData((prev) => ({
      ...prev,
      dieselLogs: prev.dieselLogs.map((l) => (l.id === id ? { ...l, deletedAt: now } : l)),
    }));
    if (isCloud) getSupabaseClient()?.from('diesel_logs').update({ deleted_at: now }).eq('id', id).then();
  }, [isCloud]);

  const addMaintenanceLog = useCallback(
    (input: Omit<MaintenanceLog, 'id' | 'familyId' | 'createdByName' | 'createdAt'>, alsoRecordExpense = true) => {
      const now = new Date().toISOString();
      const log: MaintenanceLog = {
        ...input,
        id: generateId('ml'),
        familyId: data.family.id,
        createdByName: session.userName,
        createdAt: now,
      };
      const catSlug = ['tyre', 'battery', 'service', 'insurance', 'road_tax', 'permit'].includes(input.maintenanceType)
        ? input.maintenanceType
        : 'maintenance';
      const newTxs: Transaction[] =
        alsoRecordExpense && input.amount > 0
          ? [
              {
                id: generateId('tx'),
                familyId: data.family.id,
                type: 'expense',
                scope: 'business',
                categorySlug: catSlug,
                amount: input.amount,
                txDate: input.serviceDate,
                paymentMode: input.paymentMode,
                accountId: input.accountId,
                description: `${input.maintenanceType.toUpperCase()} — ${input.garage || input.description}`,
                addedByName: session.userName,
                version: 1,
                createdAt: now,
                updatedAt: now,
              },
            ]
          : [];
      setData((prev) => ({
        ...prev,
        maintenanceLogs: [log, ...prev.maintenanceLogs],
        transactions: [...newTxs, ...prev.transactions],
        auditLogs: appendAudit(prev, {
          entityType: 'maintenance_log',
          entityId: log.id,
          action: 'create',
          summary: `Maintenance (${log.maintenanceType}) ₹${log.amount}`,
        }),
      }));
      if (isCloud) {
        const sb = getSupabaseClient();
        sb?.from('maintenance_logs').insert({
          id: log.id,
          family_id: data.family.id,
          service_date: log.serviceDate,
          maintenance_type: log.maintenanceType,
          garage: log.garage,
          amount: log.amount,
          odometer: log.odometer,
          next_service_date: log.nextServiceDate ?? null,
          description: log.description,
          account_id: log.accountId || null,
          payment_mode: log.paymentMode,
          created_by: session.userId ?? null,
        }).then();
      }
      showToast(lang === 'ta' ? 'பராமரிப்பு பதிவு சேமிக்கப்பட்டது' : 'Maintenance log saved');
    },
    [appendAudit, data.family.id, isCloud, lang, session.userId, session.userName, showToast]
  );

  const softDeleteMaintenanceLog = useCallback((id: string) => {
    const now = new Date().toISOString();
    setData((prev) => ({
      ...prev,
      maintenanceLogs: prev.maintenanceLogs.map((l) => (l.id === id ? { ...l, deletedAt: now } : l)),
    }));
    if (isCloud) getSupabaseClient()?.from('maintenance_logs').update({ deleted_at: now }).eq('id', id).then();
  }, [isCloud]);

  const addVehicleDocument = useCallback((doc: Omit<VehicleDocument, 'id' | 'familyId'>) => {
    const newDoc: VehicleDocument = { ...doc, id: generateId('vd'), familyId: data.family.id };
    setData((prev) => ({ ...prev, vehicleDocuments: [newDoc, ...prev.vehicleDocuments] }));
    if (isCloud) {
      getSupabaseClient()?.from('vehicle_documents').insert({
        id: newDoc.id,
        family_id: data.family.id,
        doc_type: newDoc.docType,
        document_number: newDoc.documentNumber,
        provider: newDoc.provider,
        expiry_date: newDoc.expiryDate,
        amount_paid: newDoc.amountPaid,
        reminder_days: newDoc.reminderDays,
        created_by: session.userId ?? null,
      }).then();
    }
    showToast(lang === 'ta' ? 'ஆவணம் சேர்க்கப்பட்டது' : 'Document reminder added');
  }, [data.family.id, isCloud, lang, session.userId, showToast]);

  const deleteVehicleDocument = useCallback((id: string) => {
    setData((prev) => ({ ...prev, vehicleDocuments: prev.vehicleDocuments.filter((d) => d.id !== id) }));
    if (isCloud) getSupabaseClient()?.from('vehicle_documents').delete().eq('id', id).then();
  }, [isCloud]);

  const addAccount = useCallback((acc: Omit<Account, 'id' | 'familyId' | 'createdAt'>) => {
    const newAcc: Account = { ...acc, id: generateId('acc'), familyId: data.family.id, createdAt: new Date().toISOString() };
    setData((prev) => ({ ...prev, accounts: [...prev.accounts, newAcc] }));
    if (isCloud) {
      getSupabaseClient()?.from('accounts').insert({
        id: newAcc.id,
        family_id: data.family.id,
        name: newAcc.name,
        scope: newAcc.scope,
        account_type: newAcc.accountType,
        opening_balance: newAcc.openingBalance,
        current_balance: newAcc.openingBalance,
        bank_name: newAcc.bankName ?? null,
        created_by: session.userId ?? null,
      }).then();
    }
    showToast(lang === 'ta' ? 'கணக்கு சேர்க்கப்பட்டது' : 'Account added');
  }, [data.family.id, isCloud, lang, session.userId, showToast]);

  const addBudget = useCallback((budget: Omit<Budget, 'id' | 'familyId'>) => {
    const newBud: Budget = { ...budget, id: generateId('bud'), familyId: data.family.id };
    setData((prev) => {
      const filtered = prev.budgets.filter(
        (b) => !(b.monthKey === budget.monthKey && b.scope === budget.scope && b.categorySlug === budget.categorySlug)
      );
      return { ...prev, budgets: [...filtered, newBud] };
    });
    if (isCloud) {
      getSupabaseClient()?.from('budgets').upsert({
        family_id: data.family.id,
        month_key: budget.monthKey,
        scope: budget.scope,
        category_slug: budget.categorySlug,
        limit_amount: budget.limitAmount,
        created_by: session.userId ?? null,
      }, { onConflict: 'family_id,month_key,scope,category_slug' }).then();
    }
    showToast(lang === 'ta' ? 'பட்ஜெட் சேமிக்கப்பட்டது' : 'Budget saved');
  }, [data.family.id, isCloud, lang, session.userId, showToast]);

  const addSavingsGoal = useCallback((goal: Omit<SavingsGoal, 'id' | 'familyId'>) => {
    const newGoal: SavingsGoal = { ...goal, id: generateId('sg'), familyId: data.family.id };
    setData((prev) => ({ ...prev, savingsGoals: [...prev.savingsGoals, newGoal] }));
    if (isCloud) {
      getSupabaseClient()?.from('savings_goals').insert({
        id: newGoal.id,
        family_id: data.family.id,
        name: newGoal.name,
        target_amount: newGoal.targetAmount,
        current_amount: newGoal.currentAmount,
        created_by: session.userId ?? null,
      }).then();
    }
    showToast(lang === 'ta' ? 'சேமிப்பு இலக்கு சேர்க்கப்பட்டது' : 'Savings goal added');
  }, [data.family.id, isCloud, lang, session.userId, showToast]);

  const updateSavingsGoalAmount = useCallback((id: string, amount: number) => {
    const safe = Math.max(amount, 0);
    setData((prev) => ({
      ...prev,
      savingsGoals: prev.savingsGoals.map((g) => (g.id === id ? { ...g, currentAmount: safe } : g)),
    }));
    if (isCloud) getSupabaseClient()?.from('savings_goals').update({ current_amount: safe }).eq('id', id).then();
  }, [isCloud]);

  const addLoan = useCallback((loan: Omit<Loan, 'id' | 'familyId' | 'createdAt'>) => {
    const newLoan: Loan = { ...loan, id: generateId('loan'), familyId: data.family.id, createdAt: new Date().toISOString() };
    setData((prev) => ({
      ...prev,
      loans: [newLoan, ...prev.loans],
      auditLogs: appendAudit(prev, {
        entityType: 'loan',
        entityId: newLoan.id,
        action: 'create',
        summary: `Loan (${newLoan.direction}): ${newLoan.name} ₹${newLoan.principalAmount}`,
      }),
    }));
    if (isCloud) {
      getSupabaseClient()?.from('loans').insert({
        id: newLoan.id,
        family_id: data.family.id,
        name: newLoan.name,
        lender_or_borrower: newLoan.lenderOrBorrower,
        direction: newLoan.direction,
        scope: newLoan.scope,
        principal_amount: newLoan.principalAmount,
        interest_rate_annual: newLoan.interestRateAnnual,
        tenure_months: newLoan.tenureMonths,
        emi_amount: newLoan.emiAmount,
        start_date: newLoan.startDate,
        outstanding_principal: newLoan.principalAmount,
        created_by: session.userId ?? null,
      }).then();
    }
    showToast(lang === 'ta' ? 'கடன் சேர்க்கப்பட்டது' : 'Loan added');
  }, [appendAudit, data.family.id, isCloud, lang, session.userId, showToast]);

  const recordLoanPayment = useCallback(
    (params: {
      loanId: string;
      paymentDate: string;
      principalAmount: number;
      interestAmount: number;
      accountId: string;
      paymentMode: PaymentMode;
      notes?: string;
    }) => {
      const now = new Date().toISOString();
      const total = params.principalAmount + params.interestAmount;
      const lp: LoanPayment = {
        id: generateId('lp'),
        familyId: data.family.id,
        loanId: params.loanId,
        paymentDate: params.paymentDate,
        totalAmount: total,
        principalAmount: params.principalAmount,
        interestAmount: params.interestAmount,
        accountId: params.accountId,
        paymentMode: params.paymentMode,
        notes: params.notes,
        createdByName: session.userName,
        createdAt: now,
      };
      setData((prev) => {
        const loan = prev.loans.find((l) => l.id === params.loanId);
        const tx: Transaction = {
          id: generateId('tx'),
          familyId: prev.family.id,
          type: 'loan_repayment',
          scope: loan?.scope ?? 'business',
          categorySlug: 'loan_emi',
          amount: total,
          principalPart: params.principalAmount,
          interestPart: params.interestAmount,
          txDate: params.paymentDate,
          paymentMode: params.paymentMode,
          accountId: params.accountId,
          loanId: params.loanId,
          description: `EMI: ${loan?.name ?? 'Loan'} (P: ₹${params.principalAmount}, I: ₹${params.interestAmount})`,
          addedByName: session.userName,
          version: 1,
          createdAt: now,
          updatedAt: now,
        };
        return {
          ...prev,
          loanPayments: [lp, ...prev.loanPayments],
          transactions: [tx, ...prev.transactions],
          auditLogs: appendAudit(prev, {
            entityType: 'loan_payment',
            entityId: lp.id,
            action: 'payment',
            summary: `${loan?.name ?? 'Loan'} EMI ₹${total} (Principal ₹${params.principalAmount} + Interest ₹${params.interestAmount})`,
          }),
        };
      });
      if (isCloud) {
        getSupabaseClient()?.rpc('record_loan_payment', {
          p_family_id: data.family.id,
          p_loan_id: params.loanId,
          p_account_id: params.accountId,
          p_payment_date: params.paymentDate,
          p_principal: params.principalAmount,
          p_interest: params.interestAmount,
          p_payment_mode: params.paymentMode,
          p_notes: params.notes ?? '',
          p_member_name: session.userName,
        }).then(({ error }) => {
          if (error) showToast(`EMI sync error: ${error.message}`, 'error');
        });
      }
      showToast(lang === 'ta' ? 'EMI பதிவு செய்யப்பட்டது' : 'EMI payment recorded (only interest counted as expense)');
    },
    [appendAudit, data.family.id, isCloud, lang, session.userName, showToast]
  );

  const inviteMember = useCallback(
    (member: Omit<FamilyMember, 'id' | 'familyId' | 'createdAt' | 'status'>) => {
      const m: FamilyMember = { ...member, id: generateId('mem'), familyId: data.family.id, status: 'invited', createdAt: new Date().toISOString() };
      setData((prev) => ({
        ...prev,
        members: [...prev.members, m],
        auditLogs: appendAudit(prev, { entityType: 'member', entityId: m.id, action: 'create', summary: `Invited ${m.displayName} (${m.role})` }),
      }));
      if (isCloud) {
        getSupabaseClient()?.from('family_members').insert({
          id: m.id,
          family_id: data.family.id,
          display_name: m.displayName,
          email: m.email ?? null,
          phone: m.phone ?? null,
          role: m.role,
          status: 'invited',
          invited_by: session.userId ?? null,
        }).then();
      }
      showToast(lang === 'ta' ? 'உறுப்பினர் அழைப்பு அனுப்பப்பட்டது' : 'Member invited');
    },
    [appendAudit, data.family.id, isCloud, lang, session.userId, showToast]
  );

  const updateMemberRole = useCallback(
    (id: string, role: MemberRole) => {
      setData((prev) => ({
        ...prev,
        members: prev.members.map((m) => (m.id === id ? { ...m, role } : m)),
        auditLogs: appendAudit(prev, { entityType: 'member', entityId: id, action: 'role_change', summary: `Changed member role to ${role}` }),
      }));
      if (isCloud) getSupabaseClient()?.from('family_members').update({ role }).eq('id', id).then();
    },
    [appendAudit, isCloud]
  );

  const revokeMember = useCallback(
    (id: string) => {
      setData((prev) => ({
        ...prev,
        members: prev.members.map((m) => (m.id === id ? { ...m, status: 'revoked' } : m)),
        auditLogs: appendAudit(prev, { entityType: 'member', entityId: id, action: 'role_change', summary: 'Revoked member access' }),
      }));
      if (isCloud) getSupabaseClient()?.from('family_members').update({ status: 'revoked' }).eq('id', id).then();
      showToast(lang === 'ta' ? 'அணுகல் ரத்து செய்யப்பட்டது' : 'Member access revoked', 'info');
    },
    [appendAudit, isCloud, lang, showToast]
  );

  const updateFamilySettings = useCallback(
    (patch: Partial<AppDataState['family']>) => {
      setData((prev) => ({ ...prev, family: { ...prev.family, ...patch } }));
      if (isCloud) {
        getSupabaseClient()?.from('families').update({
          name: patch.name,
          vehicle_number: patch.vehicleNumber,
          vehicle_name: patch.vehicleName,
        }).eq('id', data.family.id).then();
      }
      showToast(lang === 'ta' ? 'அமைப்புகள் சேமிக்கப்பட்டன' : 'Settings saved');
    },
    [data.family.id, isCloud, lang, showToast]
  );

  const importBackupJSON = useCallback(
    (json: string): boolean => {
      try {
        const parsed = JSON.parse(json) as AppDataState;
        if (!parsed.family || !Array.isArray(parsed.transactions)) return false;
        setData(parsed);
        showToast(lang === 'ta' ? 'காப்புப்பிரதி மீட்டமைக்கப்பட்டது' : 'Backup restored successfully');
        return true;
      } catch {
        showToast(lang === 'ta' ? 'தவறான காப்புப்பிரதி கோப்பு' : 'Invalid backup JSON file', 'error');
        return false;
      }
    },
    [lang, showToast]
  );

  const value = useMemo<AppContextValue>(
    () => ({
      lang, setLang, t, session, data, isSupabaseReady: isSupabaseConfigured, cloudLoading, toast, showToast,
      enterDemoMode, startLocalWorkspace, signInWithSupabase, signUpWithSupabase, sendPasswordReset,
      createCloudFamily, joinCloudFamily, refreshCloudData, signOut, resetDemoData,
      addTransaction, updateTransaction, softDeleteTransaction, transferBetweenAccounts,
      addTrip, updateTrip, softDeleteTrip, recordTripPayment,
      addCustomer, updateCustomer, softDeleteCustomer,
      addDieselLog, softDeleteDieselLog, addMaintenanceLog, softDeleteMaintenanceLog,
      addVehicleDocument, deleteVehicleDocument, addAccount, addBudget, addSavingsGoal, updateSavingsGoalAmount,
      addLoan, recordLoanPayment, inviteMember, updateMemberRole, revokeMember,
      updateFamilySettings, importBackupJSON,
    }),
    [
      lang, setLang, t, session, data, cloudLoading, toast, showToast,
      enterDemoMode, startLocalWorkspace, signInWithSupabase, signUpWithSupabase, sendPasswordReset,
      createCloudFamily, joinCloudFamily, refreshCloudData, signOut, resetDemoData,
      addTransaction, updateTransaction, softDeleteTransaction, transferBetweenAccounts,
      addTrip, updateTrip, softDeleteTrip, recordTripPayment,
      addCustomer, updateCustomer, softDeleteCustomer,
      addDieselLog, softDeleteDieselLog, addMaintenanceLog, softDeleteMaintenanceLog,
      addVehicleDocument, deleteVehicleDocument, addAccount, addBudget, addSavingsGoal, updateSavingsGoalAmount,
      addLoan, recordLoanPayment, inviteMember, updateMemberRole, revokeMember,
      updateFamilySettings, importBackupJSON,
    ]
  );

  return <AppContext.Provider value={value}>{children}</AppContext.Provider>;
}

export function useApp() {
  const ctx = useContext(AppContext);
  if (!ctx) throw new Error('useApp must be used within AppProvider');
  return ctx;
}
