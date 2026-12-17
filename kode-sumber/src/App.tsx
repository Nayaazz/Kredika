/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { Suspense, lazy, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { AlertTriangle, ArrowRight, Bell, CalendarClock, CheckCircle2, Eye, RefreshCw, WifiOff, X } from 'lucide-react';
import { AnimatedBlueBackdrop } from './components/AnimatedBlueBackdrop';
import type { AuthSuccessPayload } from './components/AuthModal';
import { Footer } from './components/Footer';
import { BerandaSectionId, LandingSectionId, Navbar } from './components/Navbar';
import { OfflineSyncBanner } from './components/OfflineSyncBanner';
import type { ProfileTab } from './components/ProfileModal';
import { SplashIntro, SplashLogoStage } from './components/SplashIntro';
import { useOfflineSync } from './hooks/useOfflineSync';
import { clearAllOfflineData, loadStateSnapshot, saveStateSnapshot } from './utils/offlineStorage';
import {
  aggregateOutletBooks,
  bookHasData,
  buildBulkEntriesForBook,
  calculateCombinedLatestLaba,
  calculateFinancialReadiness,
  computeDueDaysRemaining,
  createEmptyBookForYm,
  createEmptyBooks,
  formatDueCountdownLabel,
  formatIDR,
  formatMonthTitleFromYm,
  formatShortIndonesianDate,
  getCurrentYearMonth,
  getDefaultRecapDateForBook,
  getEarliestAllowedYearMonth,
  getMonthRange,
  getSuggestedPeriodSetup,
  getTodayIsoDate,
  INITIAL_BOOKS_BY_OUTLET,
  INITIAL_OUTLETS,
  INITIAL_PIUTANG,
  INITIAL_PIUTANG_RECEIPTS,
  INITIAL_TRANSACTIONS,
  INITIAL_UTANG,
  INITIAL_UTANG_PAYMENTS,
  getMonthProgress,
  normalizeBookIdToYm,
  normalizePeriodSetupToCurrentMonth,
  pruneBooksTo24Months,
  syncDateToYm,
} from './data/mockData';
import {
  DailyBookEntry,
  MonthlyBook,
  Outlet,
  PageRoute,
  PeriodSetupConfig,
  PiutangItem,
  PiutangReceipt,
  RegisteredAccount,
  Transaction,
  TransactionCategory,
  UserProfile,
  UtangItem,
  UtangPayment,
} from './types';
import { LandingView } from './views/LandingView';

const AuthModal = lazy(() => import('./components/AuthModal').then((m) => ({ default: m.AuthModal })));
const HppCalculatorModal = lazy(() => import('./components/HppCalculatorModal').then((m) => ({ default: m.HppCalculatorModal })));
const KurSimulatorModal = lazy(() => import('./components/KurSimulatorModal').then((m) => ({ default: m.KurSimulatorModal })));
const ProfileModal = lazy(() => import('./components/ProfileModal').then((m) => ({ default: m.ProfileModal })));
const QuickTransactionModal = lazy(() => import('./components/QuickTransactionModal').then((m) => ({ default: m.QuickTransactionModal })));
const ReportPreviewModal = lazy(() => import('./components/ReportPreviewModal').then((m) => ({ default: m.ReportPreviewModal })));
const BerandaView = lazy(() => import('./views/BerandaView').then((m) => ({ default: m.BerandaView })));
const PiutangView = lazy(() => import('./views/PiutangView').then((m) => ({ default: m.PiutangView })));
const TransaksiView = lazy(() => import('./views/TransaksiView').then((m) => ({ default: m.TransaksiView })));
const UtangView = lazy(() => import('./views/UtangView').then((m) => ({ default: m.UtangView })));

import {
  apiChangePassword,
  apiDeleteAccount,
  apiLogout,
  apiPull,
  apiPush,
  ApiError,
  getToken,
  isServerMode,
  setToken,
} from './utils/serverApi';
import { clearSyncMeta, readSyncMeta, syncFingerprint, writeSyncMeta } from './utils/syncMeta';

const STORAGE_KEY = 'kredika_umkm_state_v2';
const AUTH_KEY = 'kredika_auth_v1';

const INITIAL_USER_PROFILE: UserProfile = {
  fullName: 'Asrini Farida',
  nik: '3174011505920004',
  businessName: 'Usaha Makanan & Minuman Nusantara',
  businessType: 'Makanan & Minuman',
  email: 'name@gmail.com',
  phone: '0812-8890-4412',
  city: 'Jakarta Selatan',
};

const INITIAL_REGISTERED_ACCOUNTS: RegisteredAccount[] = [
  {
    nik: '3174011505920004',
    email: 'name@gmail.com',
    phone: '0812-8890-4412',
    fullName: 'Asrini Farida',
    businessName: 'Usaha Makanan & Minuman Nusantara',
    businessType: 'Makanan & Minuman',
  },
];

interface PersistedState {
  demoSyncVersion?: number;
  userProfile: UserProfile;
  registeredAccounts: RegisteredAccount[];
  outlets: Outlet[];
  transactions: Transaction[];
  booksByOutlet: Record<string, MonthlyBook[]>;
  periodSetupByOutlet: Record<string, PeriodSetupConfig | null>;
  piutangList: PiutangItem[];
  piutangReceipts: PiutangReceipt[];
  syncedPiutangReceiptIds?: string[];
  utangList: UtangItem[];
  utangPayments: UtangPayment[];
  syncedUtangPaymentIds?: string[];
  lastInputDateByOutlet?: Record<string, string>;
  seenNotificationIds?: string[];
}

function loadInitialAuth(): boolean {
  try {
    return localStorage.getItem(AUTH_KEY) === 'true';
  } catch {
    return false;
  }
}

function normalizeBookList(
  books: MonthlyBook[],
  outletId?: string,
  outletName?: string
): MonthlyBook[] {
  const byYm = new Map<string, MonthlyBook>();
  for (const b of books) {
    const ym = normalizeBookIdToYm(b.id);
    const aset = typeof b.aset === 'number' ? b.aset : 0;
    const rawEntries = Array.isArray(b.dailyEntries)
      ? b.dailyEntries.map((entry) => ({
          ...entry,
          date: syncDateToYm(entry.date, ym),
        }))
      : [];
    const hasBulkAmounts = b.omzet > 0 || b.hpp > 0 || b.opex > 0 || aset > 0;
    const dailyEntries =
      b.mode === 'Sekaligus' && hasBulkAmounts && rawEntries.length === 0
        ? (buildBulkEntriesForBook({
            bookId: ym,
            date: getDefaultRecapDateForBook(ym),
            omzet: b.omzet,
            hpp: b.hpp,
            opex: b.opex,
            aset,
            outletId: outletId as Exclude<Outlet['id'], 'all'> | undefined,
            outletName,
          }) ?? [])
        : rawEntries;

    byYm.set(ym, {
      ...b,
      id: ym,
      monthTitle: formatMonthTitleFromYm(ym),
      aset,
      dailyEntries,
    });
  }

  return pruneBooksTo24Months(
    Array.from(byYm.values()).sort((a, b) => a.id.localeCompare(b.id))
  );
}

type DebtReminderStage = 'overdue' | 'h0' | 'h3' | 'h7' | 'h14' | 'initial';

function getDebtReminderMeta(dueDateIso: string): {
  stage: DebtReminderStage;
  days: number;
  badgeLabel: string;
  reminderText: string;
  isUrgentStage: boolean;
} {
  const days = computeDueDaysRemaining(dueDateIso);
  const formattedDate = formatShortIndonesianDate(dueDateIso);
  if (days < 0) {
    return {
      stage: 'overdue',
      days,
      badgeLabel: 'Sudah Jatuh Tempo',
      reminderText: `Sudah Jatuh Tempo · Terlambat ${Math.abs(days)} hari (${formattedDate})`,
      isUrgentStage: true,
    };
  }
  if (days === 0) {
    return {
      stage: 'h0',
      days,
      badgeLabel: 'Jatuh Tempo Hari Ini',
      reminderText: `Jatuh Tempo Hari Ini (${formattedDate})`,
      isUrgentStage: true,
    };
  }
  if (days <= 3) {
    return {
      stage: 'h3',
      days,
      badgeLabel: 'Pengingat 3 Hari',
      reminderText: `Pengingat 3 Hari · Sisa ${days} hari lagi jatuh tempo (${formattedDate})`,
      isUrgentStage: true,
    };
  }
  if (days <= 7) {
    return {
      stage: 'h7',
      days,
      badgeLabel: 'Pengingat 7 Hari',
      reminderText: `Pengingat 7 Hari · Sisa ${days} hari lagi jatuh tempo (${formattedDate})`,
      isUrgentStage: true,
    };
  }
  if (days <= 14) {
    return {
      stage: 'h14',
      days,
      badgeLabel: 'Pengingat 14 Hari',
      reminderText: `Pengingat 14 Hari · Sisa ${days} hari lagi jatuh tempo (${formattedDate})`,
      isUrgentStage: true,
    };
  }
  return {
    stage: 'initial',
    days,
    badgeLabel: 'Baru',
    reminderText: `Sisa ${days} hari lagi jatuh tempo (${formattedDate})`,
    isUrgentStage: false,
  };
}

function sanitizePersistedState(parsed: Partial<PersistedState>): PersistedState | null {
  if (
    !parsed.outlets ||
    !parsed.transactions ||
    !parsed.booksByOutlet ||
    !parsed.piutangList ||
    !parsed.utangList
  ) {
    return null;
  }
  const normalizedBooksByOutlet: Record<string, MonthlyBook[]> = {};
        for (const outlet of parsed.outlets) {
          const existing = parsed.booksByOutlet[outlet.id];
          normalizedBooksByOutlet[outlet.id] = existing
            ? normalizeBookList(existing, outlet.id, outlet.shortName)
            : createEmptyBooks();
        }
        const normalizedTransactions: Transaction[] = parsed.transactions.map((t) => {
          const rawType = t.type as string;
          const mappedType: TransactionCategory =
            rawType === 'Pengeluaran HPP'
              ? 'HPP'
              : rawType === 'Beban Opex'
                ? 'Operasional'
                : (t.type as TransactionCategory);
          return { ...t, type: mappedType };
        });
        const rawBusinessName = parsed.userProfile?.businessName;
        const legacyTypeMap: Record<string, string> = {
          'Kuliner & Sembako': 'Makanan & Minuman',
          'Kafe & Minuman': 'Makanan & Minuman',
          'Toko Kelontong & Retail': 'Toko Kelontong & Sembako',
          'Fashion & Kerajinan': 'Fashion & Pakaian',
          'Jasa & Bengkel': 'Jasa & Layanan',
        };
        const rawType = parsed.userProfile?.businessType;
        const normalizedBusinessType =
          (rawType && legacyTypeMap[rawType]) || rawType || INITIAL_USER_PROFILE.businessType;
        const mergedProfile: UserProfile = {
          ...INITIAL_USER_PROFILE,
          ...(parsed.userProfile ?? {}),
          businessName:
            rawBusinessName &&
            rawBusinessName !== 'Toko Berkah Mandiri' &&
            rawBusinessName !== 'Usaha Kuliner & Sembako Nusantara'
              ? rawBusinessName
              : INITIAL_USER_PROFILE.businessName,
          businessType: normalizedBusinessType,
          nik: parsed.userProfile?.nik || INITIAL_USER_PROFILE.nik,
          // Kota tidak boleh jatuh ke nilai demo ("Jakarta Selatan") untuk akun sungguhan.
          city:
            typeof parsed.userProfile?.city === 'string'
              ? parsed.userProfile.city
              : parsed.userProfile?.nik && parsed.userProfile.nik !== INITIAL_USER_PROFILE.nik
                ? ''
                : INITIAL_USER_PROFILE.city,
        };

        const needsDemoV3Sync = (parsed.demoSyncVersion ?? 1) < 3;
        const initialPiutangById = new Map(INITIAL_PIUTANG.map((p) => [p.id, p]));
        const legacyDemoUtangIds = new Set(['uta-1', 'uta-2', 'uta-3', 'uta-4', 'uta-5']);
        const legacyDemoPaymentIds = new Set(['pay-1', 'pay-2', 'pay-3']);

        const syncedPiutangList = parsed.piutangList.map((item) => {
          const fresh = initialPiutangById.get(item.id);
          const isStaleDemoDate =
            needsDemoV3Sync &&
            fresh &&
            (computeDueDaysRemaining(item.dueDate) < 0 || /^202[45]|^2026-0[1-9]/.test(item.dueDate));
          const nextIssue = isStaleDemoDate ? fresh.issueDate : item.issueDate;
          const nextDue = isStaleDemoDate ? fresh.dueDate : item.dueDate;
          const nextInvoice = isStaleDemoDate ? fresh.invoiceNo : item.invoiceNo;
          const isPaid = item.paidAmount >= item.totalAmount || item.status === 'paid';
          return {
            ...item,
            invoiceNo: nextInvoice,
            issueDate: nextIssue,
            dueDate: nextDue,
            dueDaysRemaining: computeDueDaysRemaining(nextDue),
            status: isPaid ? ('paid' as const) : item.status,
          };
        });

        const needsDemoV5Sync = (parsed.demoSyncVersion ?? 1) < 5;
        const baseSyncedUtang = (
          needsDemoV3Sync
            ? parsed.utangList.filter((item) => !legacyDemoUtangIds.has(item.id))
            : parsed.utangList
        ).map((item) => {
          const isPaid = item.paidAmount >= item.totalAmount || item.status === 'paid';
          return {
            ...item,
            dueDaysRemaining: computeDueDaysRemaining(item.dueDate),
            status: isPaid ? ('paid' as const) : item.status,
          };
        });

        const syncedUtangList =
          needsDemoV5Sync && baseSyncedUtang.length === 0 ? INITIAL_UTANG : baseSyncedUtang;

        const initialReceiptOutletMap = new Map(
          INITIAL_PIUTANG_RECEIPTS.map((r) => [r.id, r.outletId ?? 'tebet'])
        );
        const syncedPiutangReceipts = (parsed.piutangReceipts ?? INITIAL_PIUTANG_RECEIPTS).map(
          (r) => {
            if (r.outletId) return r;
            const matched = syncedPiutangList.find((p) => p.customerName === r.customerName);
            return {
              ...r,
              outletId: matched?.outletId ?? initialReceiptOutletMap.get(r.id) ?? 'tebet',
            };
          }
        );

        const rawUtangPayments = parsed.utangPayments ?? INITIAL_UTANG_PAYMENTS;
        const syncedUtangPayments = (
          needsDemoV3Sync
            ? rawUtangPayments.filter((p) => !legacyDemoPaymentIds.has(p.id))
            : rawUtangPayments
        ).map((p) => {
          if (p.outletId) return p;
          const matched = syncedUtangList.find((u) => u.creditorName === p.creditorName);
          return {
            ...p,
            outletId: matched?.outletId ?? 'tebet',
          };
        });

        const cleanedRegisteredAccounts =
          Array.isArray(parsed.registeredAccounts) && parsed.registeredAccounts.length > 0
            ? parsed.registeredAccounts.map((acc) => ({
                ...acc,
                businessName:
                  acc.businessName === 'Toko Berkah Mandiri'
                    ? INITIAL_USER_PROFILE.businessName
                    : acc.businessName,
              }))
            : INITIAL_REGISTERED_ACCOUNTS;

        const currentYm = getCurrentYearMonth();
        const rawPeriodMap = parsed.periodSetupByOutlet ?? {};
        const syncedPeriodMap: Record<string, PeriodSetupConfig | null> = {};
        for (const [outletKey, cfg] of Object.entries(rawPeriodMap)) {
          syncedPeriodMap[outletKey] = normalizePeriodSetupToCurrentMonth(
            cfg,
            normalizedBooksByOutlet[outletKey] ?? [],
            currentYm
          );
        }

        const needsDemoV8Sync = (parsed.demoSyncVersion ?? 1) < 8;
        const activeNotifIdSet = new Set([
          ...syncedUtangList
            .filter((u) => u.totalAmount - u.paidAmount > 0 && u.status !== 'paid')
            .map((u) => u.id),
          ...syncedPiutangList
            .filter((p) => p.totalAmount - p.paidAmount > 0 && p.status !== 'paid')
            .map((p) => p.id),
        ]);
        return {
          demoSyncVersion: 8,
          userProfile: mergedProfile,
          registeredAccounts: cleanedRegisteredAccounts,
          outlets: parsed.outlets,
          transactions: normalizedTransactions,
          booksByOutlet: normalizedBooksByOutlet,
          periodSetupByOutlet: syncedPeriodMap,
          piutangList: syncedPiutangList,
          piutangReceipts: syncedPiutangReceipts,
          syncedPiutangReceiptIds: parsed.syncedPiutangReceiptIds ?? ['rec-2'],
          utangList: syncedUtangList,
          utangPayments: syncedUtangPayments,
          syncedUtangPaymentIds: parsed.syncedUtangPaymentIds ?? [],
          lastInputDateByOutlet: parsed.lastInputDateByOutlet ?? {},
          seenNotificationIds: needsDemoV8Sync
            ? []
            : Array.isArray(parsed.seenNotificationIds)
              ? parsed.seenNotificationIds.filter((seenKey) => {
                  if (!seenKey.includes('::')) return false;
                  const baseId = seenKey.split('::')[0];
                  return activeNotifIdSet.has(baseId);
                })
              : [],
        };
}

function createDefaultState(): PersistedState {
  return {
    demoSyncVersion: 8,
    userProfile: INITIAL_USER_PROFILE,
    registeredAccounts: INITIAL_REGISTERED_ACCOUNTS,
    outlets: INITIAL_OUTLETS,
    transactions: INITIAL_TRANSACTIONS,
    booksByOutlet: INITIAL_BOOKS_BY_OUTLET,
    periodSetupByOutlet: {},
    piutangList: INITIAL_PIUTANG,
    piutangReceipts: INITIAL_PIUTANG_RECEIPTS,
    syncedPiutangReceiptIds: ['rec-2'],
    utangList: INITIAL_UTANG,
    utangPayments: INITIAL_UTANG_PAYMENTS,
    syncedUtangPaymentIds: [],
    lastInputDateByOutlet: {},
    seenNotificationIds: [],
  };
}

function loadInitialState(): PersistedState {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<PersistedState>;
      const sanitized = sanitizePersistedState(parsed);
      if (sanitized) return sanitized;
    }
  } catch {
    // Fallback to initial state if storage unavailable or malformed
  }
  return createDefaultState();
}

function upsertBookInList(
  books: MonthlyBook[],
  targetYm: string,
  updater: (book: MonthlyBook) => MonthlyBook
): MonthlyBook[] {
  const normalizedYm = normalizeBookIdToYm(targetYm);
  const exists = books.some((b) => normalizeBookIdToYm(b.id) === normalizedYm);
  const baseList = exists
    ? books
    : [...books, createEmptyBookForYm(normalizedYm, 'PERIODE TERPILIH', true)];

  const updated = baseList
    .map((b) => (normalizeBookIdToYm(b.id) === normalizedYm ? updater({ ...b, id: normalizedYm }) : b))
    .sort((a, b) => a.id.localeCompare(b.id));
  return pruneBooksTo24Months(updated);
}

const ISO_DATE_RE = /^\d{4}-\d{2}-\d{2}$/;

/** Tanggal pembayaran yang valid (YYYY-MM-DD); kosong/format salah dianggap hari ini. */
function resolvePaymentDate(dateIso?: string): string {
  return dateIso && ISO_DATE_RE.test(dateIso) ? dateIso : getTodayIsoDate();
}

function formatPaymentDateLabel(dateIso: string, todayLabel: string): string {
  return dateIso === getTodayIsoDate() ? todayLabel : formatShortIndonesianDate(dateIso);
}

/** Bulan dari sebuah tanggal ISO masih berada di rentang Buku Kas (24 bulan terakhir s.d. bulan berjalan). */
function isDateWithinCashBookRange(dateIso: string): boolean {
  const ym = dateIso.slice(0, 7);
  const currentYm = getCurrentYearMonth();
  return ym >= getEarliestAllowedYearMonth(currentYm) && ym <= currentYm;
}

export default function App() {
  const [showSplash, setShowSplash] = useState<boolean>(true);
  const [splashLogoStage, setSplashLogoStage] = useState<SplashLogoStage>('hidden');
  const [isLoggedIn, setIsLoggedIn] = useState<boolean>(loadInitialAuth);
  const [isDemoMode, setIsDemoMode] = useState<boolean>(false);
  const isDemoModeRef = useRef<boolean>(false);
  isDemoModeRef.current = isDemoMode;
  const serverReadyRef = useRef<boolean>(false);
  const serverVersionRef = useRef<number | null>(null);
  const [serverSaveStatus, setServerSaveStatus] = useState<'idle' | 'saving' | 'saved' | 'error' | 'conflict'>('idle');
  const [serverSaveError, setServerSaveError] = useState<string | null>(null);
  const [activeRoute, setActiveRoute] = useState<PageRoute>('beranda');
  const [activeBerandaSection, setActiveBerandaSection] = useState<BerandaSectionId>('top');
  const [activeLandingSection, setActiveLandingSection] = useState<LandingSectionId>('hero');
  const [state, setState] = useState<PersistedState>(loadInitialState);
  const [selectedOutletId, setSelectedOutletId] = useState<string>('all');
  const [quickTrxOpen, setQuickTrxOpen] = useState(false);
  const [quickTrxPrefill, setQuickTrxPrefill] = useState<{ type: TransactionCategory; amount: number; title: string } | null>(null);
  const [reportModalOpen, setReportModalOpen] = useState(false);
  const [authModal, setAuthModal] = useState<{
    open: boolean;
    mode: 'login' | 'register';
    prefillEmail?: string;
    notice?: string | null;
  }>({
    open: false,
    mode: 'login',
  });
  const [profileModal, setProfileModal] = useState<{ open: boolean; tab: ProfileTab }>({
    open: false,
    tab: 'profil',
  });
  const [simulatorModal, setSimulatorModal] = useState<{
    open: boolean;
    tab: 'kur' | 'kur-syarat' | 'hpp';
  }>({ open: false, tab: 'kur' });
  const [toastMessage, setToastMessage] = useState<string | null>(null);

  const showToast = useCallback((msg: string) => {
    setToastMessage(msg);
    window.setTimeout(() => {
      setToastMessage((prev) => (prev === msg ? null : prev));
    }, 3600);
  }, []);

  const handleSyncComplete = useCallback(
    (syncedCount: number) => {
      showToast(
        `Koneksi kembali online! ${syncedCount} perubahan offline berhasil disinkronkan.`
      );
    },
    [showToast]
  );

  const serverSyncHandlerRef = useRef<(() => Promise<boolean>) | null>(null);
  const {
    isOnline,
    isSyncing,
    pendingCount,
    lastSyncedAt,
    recordMutation: rawRecordMutation,
    syncNow,
    markAllSynced,
    resetSyncState,
  } = useOfflineSync(
    handleSyncComplete,
    isServerMode()
      ? () => (serverSyncHandlerRef.current ? serverSyncHandlerRef.current() : Promise.resolve(false))
      : undefined
  );
  const recordMutation = useCallback(
    (label: string, payload?: unknown, actionType?: string) => {
      if (isDemoModeRef.current) return;
      rawRecordMutation(label, payload, actionType);
    },
    [rawRecordMutation]
  );
  const [offlineNoticeDismissed, setOfflineNoticeDismissed] = useState(false);

  useEffect(() => {
    if (isOnline) {
      setOfflineNoticeDismissed(false);
    }
  }, [isOnline]);

  const handleOpenOfflineNotice = useCallback(() => {
    setOfflineNoticeDismissed(false);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }, []);

  useEffect(() => {
    if (isDemoMode || (isServerMode() && !isLoggedIn)) return;
    try {
      if (!localStorage.getItem(STORAGE_KEY)) {
        void loadStateSnapshot<PersistedState>().then((snapshot) => {
          if (snapshot) {
            const sanitized = sanitizePersistedState(snapshot);
            if (sanitized) setState(sanitized);
          }
        });
      }
    } catch {
      // Ignore storage errors
    }
  }, [isLoggedIn, isDemoMode]);

  useEffect(() => {
    if (isDemoMode || (isServerMode() && !isLoggedIn)) return;
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch {
      // Ignore storage quota errors
    }
    void saveStateSnapshot(state);
  }, [state, isLoggedIn, isDemoMode]);

  // --- Sinkronisasi dengan server (MySQL) ---
  const stateRef = useRef(state);
  stateRef.current = state;
  const lastSeenStateRef = useRef(state);
  // State yang berasal dari server tidak boleh dianggap sebagai perubahan pengguna.
  const serverStatesRef = useRef(new WeakSet<object>());
  const latestPayloadRef = useRef<any>(null);
  const unsyncedRef = useRef(false);
  const changeSeqRef = useRef(0);
  const inFlightRef = useRef(false);
  const inFlightPromiseRef = useRef<Promise<boolean> | null>(null);
  const conflictRef = useRef(false);
  const retryTimerRef = useRef<number | null>(null);
  const lastErrorToastAtRef = useRef<number>(0);

  const replaceWithServerData = useCallback((srv: any, version?: number) => {
    if (typeof version === 'number') serverVersionRef.current = version;
    conflictRef.current = false;
    unsyncedRef.current = false;
    if (Array.isArray(srv?.outlets) && srv.outlets.length > 0) {
      setState((prev) => {
        const merged = sanitizePersistedState({
          ...srv,
          demoSyncVersion: 8,
          registeredAccounts: prev.registeredAccounts,
        });
        if (!merged) return prev;
        serverStatesRef.current.add(merged);
        return merged;
      });
      writeSyncMeta({ owner: srv.userProfile?.nik ?? '', version: serverVersionRef.current, dirty: false });
    }
  }, []);

  // Data server tidak boleh menimpa perubahan lokal yang belum tersimpan.
  const applyServerData = useCallback(
    (srv: any, version?: number): 'server' | 'local' | 'conflict' => {
      const meta = readSyncMeta();
      if (meta?.dirty && meta.owner === srv?.userProfile?.nik) {
        const server = sanitizePersistedState({ ...srv, demoSyncVersion: 8, registeredAccounts: [] });
        if (syncFingerprint(stateRef.current) !== syncFingerprint(server)) {
          unsyncedRef.current = true;
          if (meta.version === version) {
            serverVersionRef.current = meta.version;
            return 'local';
          }
          serverVersionRef.current = meta.version;
          conflictRef.current = true;
          setServerSaveStatus('conflict');
          setServerSaveError(
            'Ada perubahan di perangkat ini yang belum tersimpan, sementara data di server juga sudah berubah. Pilih data mana yang dipakai.'
          );
          return 'conflict';
        }
      }
      replaceWithServerData(srv, version);
      return 'server';
    },
    [replaceWithServerData]
  );

  // 2) Setiap data berubah: tandai belum tersimpan (tahan muat ulang), lalu kirim setelah 1,5 detik.
  //    Server memeriksa versi data agar 2 perangkat tidak saling menimpa secara diam-diam.
  const pushToServer = useCallback((keepalive = false, forceOverwrite = false): Promise<boolean> => {
    const token = getToken();
    if (!isServerMode() || isDemoModeRef.current || !serverReadyRef.current || !token) return Promise.resolve(false);
    if (!forceOverwrite && (!unsyncedRef.current || conflictRef.current)) return Promise.resolve(false);
    // Satu permintaan pada satu waktu, agar tidak bentrok dengan versinya sendiri.
    if (inFlightRef.current) return inFlightPromiseRef.current ?? Promise.resolve(false);
    const payload = latestPayloadRef.current;
    if (!payload) return Promise.resolve(false);
    const seq = changeSeqRef.current;
    inFlightRef.current = true;
    unsyncedRef.current = false;
    conflictRef.current = false;
    setServerSaveStatus('saving');
    const promise = apiPush(payload, keepalive, {
      baseVersion: serverVersionRef.current,
      forceOverwrite,
    })
      .then((res) => {
        inFlightRef.current = false;
        inFlightPromiseRef.current = null;
        if (getToken() !== token) return false;
        if (typeof res?.version === 'number') {
          serverVersionRef.current = res.version;
        }
        const pending = changeSeqRef.current !== seq;
        writeSyncMeta({ owner: payload.userProfile.nik, version: serverVersionRef.current, dirty: pending });
        setServerSaveStatus('saved');
        setServerSaveError(null);
        if (retryTimerRef.current !== null) {
          window.clearTimeout(retryTimerRef.current);
          retryTimerRef.current = null;
        }
        if (pending) {
          unsyncedRef.current = true;
          window.setTimeout(() => void pushToServer(), 300);
        } else {
          void markAllSynced();
        }
        if (forceOverwrite) {
          showToast('Data perangkat ini berhasil disimpan ke server.');
        }
        return true;
      })
      .catch((err) => {
        inFlightRef.current = false;
        inFlightPromiseRef.current = null;
        if (getToken() !== token) return false;
        unsyncedRef.current = true;
        if (err instanceof ApiError && err.status === 401) {
          setToken(null);
          setIsLoggedIn(false);
          return false;
        }
        if (err instanceof ApiError && err.status === 409) {
          conflictRef.current = true;
          if (retryTimerRef.current !== null) {
            window.clearTimeout(retryTimerRef.current);
            retryTimerRef.current = null;
          }
          setServerSaveStatus('conflict');
          setServerSaveError(err.message);
          showToast('Konflik sinkronisasi: data di server sudah diubah dari perangkat lain.');
          return false;
        }
        const msg = err instanceof Error ? err.message : 'Gagal menyimpan data ke server.';
        setServerSaveStatus('error');
        setServerSaveError(msg);
        const now = Date.now();
        if (now - lastErrorToastAtRef.current > 20000) {
          lastErrorToastAtRef.current = now;
          showToast(`Gagal menyimpan ke server: ${msg}`);
        }
        if (retryTimerRef.current === null) {
          retryTimerRef.current = window.setTimeout(() => {
            retryTimerRef.current = null;
            void pushToServer();
          }, 15000);
        }
        return false;
      });
    inFlightPromiseRef.current = promise;
    return promise;
  }, [markAllSynced, showToast]);

  serverSyncHandlerRef.current = async () => {
    if (!isServerMode() || isDemoModeRef.current || !serverReadyRef.current || !getToken()) return false;
    if (conflictRef.current) return false;
    if (inFlightPromiseRef.current) return inFlightPromiseRef.current;
    if (!unsyncedRef.current && !readSyncMeta()?.dirty && serverSaveStatus !== 'error') {
      return true;
    }
    unsyncedRef.current = true;
    return pushToServer(false, false);
  };

  useEffect(() => {
    const changed = state !== lastSeenStateRef.current;
    lastSeenStateRef.current = state;
    if (!isServerMode() || isDemoMode || !isLoggedIn) return;
    const { registeredAccounts: _omit, ...payload } = state;
    latestPayloadRef.current = payload;
    if (changed && !serverStatesRef.current.has(state)) {
      unsyncedRef.current = true;
      changeSeqRef.current += 1;
      const meta = readSyncMeta();
      writeSyncMeta({
        owner: state.userProfile.nik,
        version: serverVersionRef.current ?? (meta?.owner === state.userProfile.nik ? meta.version : null),
        dirty: true,
      });
    }
    if (!unsyncedRef.current) return;
    const timer = window.setTimeout(() => pushToServer(), 1500);
    return () => window.clearTimeout(timer);
  }, [state, isLoggedIn, isDemoMode, pushToServer]);

  // 1) Saat halaman dibuka dalam keadaan sudah login: ambil data terbaru dari server.
  useEffect(() => {
    if (!isServerMode() || isDemoMode || !isLoggedIn) return;
    if (!getToken()) {
      setIsLoggedIn(false);
      return;
    }
    if (serverReadyRef.current) return;
    let cancelled = false;
    apiPull()
      .then(({ state: srv, version }) => {
        if (cancelled) return;
        const result = applyServerData(srv, version);
        serverReadyRef.current = true;
        if (result === 'local') pushToServer();
      })
      .catch((err) => {
        if (cancelled) return;
        if (err instanceof ApiError && err.status === 401) {
          setToken(null);
          setIsLoggedIn(false);
          return;
        }
        // Offline / server tidak terjangkau: pakai data lokal, tetap boleh menyimpan nanti
        const meta = readSyncMeta();
        if (meta?.owner === stateRef.current.userProfile.nik) {
          serverVersionRef.current = meta.version;
          if (meta.dirty) unsyncedRef.current = true;
        }
        serverReadyRef.current = true;
        setServerSaveStatus('error');
        setServerSaveError(err instanceof Error ? err.message : 'Gagal memuat data terbaru dari server.');
      });
    return () => {
      cancelled = true;
    };
  }, [isLoggedIn, isDemoMode, applyServerData, pushToServer]);

  const handlePullLatestFromServer = useCallback(() => {
    if (!isServerMode() || isDemoMode || !getToken()) return;
    if (!window.confirm('Perubahan di perangkat ini yang belum tersimpan akan dibuang. Lanjutkan?')) return;
    apiPull()
      .then(({ state: srv, version }) => {
        if (retryTimerRef.current !== null) {
          window.clearTimeout(retryTimerRef.current);
          retryTimerRef.current = null;
        }
        replaceWithServerData(srv, version);
        void markAllSynced();
        setServerSaveStatus('saved');
        setServerSaveError(null);
        showToast('Data terbaru dari server berhasil dimuat.');
      })
      .catch((err) => {
        if (err instanceof ApiError && err.status === 401) {
          setToken(null);
          setIsLoggedIn(false);
          return;
        }
        showToast(err instanceof Error ? err.message : 'Gagal mengambil data dari server.');
      });
  }, [showToast, replaceWithServerData]);

  useEffect(() => {
    if (!isServerMode() || isDemoMode || !isLoggedIn) return;
    const onOnline = () => {
      if (serverSaveStatus !== 'conflict') pushToServer();
    };
    const refreshFromServerIfIdle = () => {
      const busy = () =>
        unsyncedRef.current || inFlightRef.current || conflictRef.current || readSyncMeta()?.dirty;
      if (!serverReadyRef.current || busy() || !getToken()) {
        return;
      }
      apiPull()
        .then(({ state: srv, version }) => {
          if (busy()) return;
          if (typeof version === 'number' && serverVersionRef.current !== null && version > serverVersionRef.current) {
            replaceWithServerData(srv, version);
            showToast('Data terbaru dari perangkat lain berhasil disinkronkan.');
          }
        })
        .catch(() => undefined);
    };
    const onHide = () => {
      if (document.visibilityState === 'hidden') {
        if (serverSaveStatus !== 'conflict') pushToServer(true);
      } else if (document.visibilityState === 'visible') {
        refreshFromServerIfIdle();
      }
    };
    const onPageHide = () => {
      if (serverSaveStatus !== 'conflict') pushToServer(true);
    };
    window.addEventListener('online', onOnline);
    window.addEventListener('focus', refreshFromServerIfIdle);
    window.addEventListener('pagehide', onPageHide);
    document.addEventListener('visibilitychange', onHide);
    return () => {
      window.removeEventListener('online', onOnline);
      window.removeEventListener('focus', refreshFromServerIfIdle);
      window.removeEventListener('pagehide', onPageHide);
      document.removeEventListener('visibilitychange', onHide);
    };
  }, [isLoggedIn, isDemoMode, pushToServer, serverSaveStatus, showToast, replaceWithServerData]);

  useEffect(() => {
    if (isDemoMode) return;
    try {
      localStorage.setItem(AUTH_KEY, isLoggedIn ? 'true' : 'false');
    } catch {
      // Ignore storage quota errors
    }
  }, [isLoggedIn, isDemoMode]);

  // Global background scroll lock whenever any modal dialog is open
  useEffect(() => {
    const syncBodyScrollLock = () => {
      const hasOpenModal = Boolean(document.querySelector('[aria-modal="true"]'));
      const htmlEl = document.documentElement;
      const bodyEl = document.body;

      if (hasOpenModal) {
        const scrollbarGap = window.innerWidth - htmlEl.clientWidth;
        htmlEl.style.overflow = 'hidden';
        bodyEl.style.overflow = 'hidden';
        if (scrollbarGap > 0) {
          bodyEl.style.paddingRight = `${scrollbarGap}px`;
        }
      } else {
        htmlEl.style.overflow = '';
        bodyEl.style.overflow = '';
        bodyEl.style.paddingRight = '';
      }
    };

    syncBodyScrollLock();
    const observer = new MutationObserver(syncBodyScrollLock);
    observer.observe(document.body, {
      childList: true,
      subtree: true,
      attributes: true,
      attributeFilter: ['aria-modal'],
    });

    return () => {
      observer.disconnect();
      document.documentElement.style.overflow = '';
      document.body.style.overflow = '';
      document.body.style.paddingRight = '';
    };
  }, []);

  // Dynamic Navbar Scroll-Spy
  useEffect(() => {
    let rafId = 0;

    const updateActiveNavFromScroll = () => {
      rafId = 0;
      const scrollY = window.scrollY;
      const nearBottom =
        window.innerHeight + scrollY >= document.documentElement.scrollHeight - 40;

      if (!isLoggedIn || activeRoute === 'tentang') {
        const landingSections: LandingSectionId[] = ['hero', 'fitur', 'cara-kerja', 'faq', 'tentang'];
        const withPositions = landingSections
          .map((id) => {
            const el = document.getElementById(id);
            if (!el) return null;
            return { id, top: el.getBoundingClientRect().top };
          })
          .filter((item): item is { id: LandingSectionId; top: number } => item !== null)
          .sort((a, b) => a.top - b.top);

        if (withPositions.length === 0) return;

        if (scrollY < 80) {
          setActiveLandingSection('hero');
          return;
        }
        if (nearBottom) {
          setActiveLandingSection(withPositions[withPositions.length - 1].id);
          return;
        }

        let current: LandingSectionId = withPositions[0].id;
        for (const item of withPositions) {
          if (item.top <= 170) {
            current = item.id;
          }
        }
        setActiveLandingSection(current);
        return;
      }

      if (activeRoute === 'beranda') {
        const berandaSections: { id: BerandaSectionId; domId: string }[] = [
          { id: 'top', domId: 'section-top' },
          { id: 'kelayakan', domId: 'section-kelayakan' },
          { id: 'langkah', domId: 'section-langkah' },
          { id: 'bantuan', domId: 'section-bantuan' },
        ];
        const withPositions = berandaSections
          .map((item) => {
            const el = document.getElementById(item.domId);
            if (!el) return null;
            return { id: item.id, top: el.getBoundingClientRect().top };
          })
          .filter((item): item is { id: BerandaSectionId; top: number } => item !== null);

        if (withPositions.length === 0) return;

        if (scrollY < 80) {
          setActiveBerandaSection('top');
          return;
        }
        if (nearBottom) {
          setActiveBerandaSection('bantuan');
          return;
        }

        let current: BerandaSectionId = 'top';
        for (const item of withPositions) {
          if (item.top <= 170) {
            current = item.id;
          }
        }
        setActiveBerandaSection(current);
      }
    };

    const handleScroll = () => {
      if (rafId) return;
      rafId = window.requestAnimationFrame(updateActiveNavFromScroll);
    };

    window.addEventListener('scroll', handleScroll, { passive: true });
    updateActiveNavFromScroll();

    return () => {
      window.removeEventListener('scroll', handleScroll);
      if (rafId) window.cancelAnimationFrame(rafId);
    };
  }, [isLoggedIn, activeRoute]);

  const handleNavigate = (route: PageRoute) => {
    const isChangingPage = route !== activeRoute;
    setActiveRoute(route);
    if (route === 'beranda') {
      setActiveBerandaSection('top');
    }
    window.scrollTo({ top: 0, behavior: isChangingPage ? 'auto' : 'smooth' });
  };

  const handleSelectBerandaSection = (section: BerandaSectionId) => {
    const switchingRoute = activeRoute !== 'beranda';
    setActiveRoute('beranda');
    setActiveBerandaSection(section);

    const scrollToTarget = () => {
      if (section === 'top') {
        window.scrollTo({ top: 0, behavior: 'smooth' });
        return;
      }
      const el = document.getElementById(`section-${section}`);
      if (el) {
        el.scrollIntoView({ behavior: 'smooth', block: 'start' });
      }
    };

    if (switchingRoute) {
      window.setTimeout(scrollToTarget, 60);
    } else {
      window.requestAnimationFrame(scrollToTarget);
    }
  };

  const handleSelectLandingSection = (section: LandingSectionId) => {
    setActiveLandingSection(section);
    if (section === 'hero') {
      window.scrollTo({ top: 0, behavior: 'smooth' });
      return;
    }
    const el = document.getElementById(section);
    if (el) {
      el.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  };

  const handleResetPassword = (resetEmail: string, newPassword: string) => {
    const normalizedEmail = resetEmail.trim().toLowerCase();
    setState((prev) => ({
      ...prev,
      registeredAccounts: prev.registeredAccounts.map((acc) =>
        acc.email.trim().toLowerCase() === normalizedEmail
          ? { ...acc, password: newPassword }
          : acc
      ),
    }));
    recordMutation('Reset kata sandi via email');
    showToast(`Kata sandi untuk ${resetEmail} berhasil diperbarui. Silakan masuk.`);
  };

  const handleAuthSuccess = (payload: AuthSuccessPayload, mode: 'login' | 'register') => {
    if (mode === 'register') {
      const normalizedNik = payload.nik.replace(/\D/g, '');
      const duplicateNik = state.registeredAccounts.some(
        (acc) => acc.nik.replace(/\D/g, '') === normalizedNik
      );
      if (duplicateNik) {
        showToast('NIK tersebut sudah terdaftar. Gunakan NIK lain atau masuk dengan akun yang ada.');
        return;
      }

      const slug =
        payload.businessName
          .toLowerCase()
          .replace(/[^a-z0-9]+/g, '-')
          .replace(/^-|-$/g, '')
          .slice(0, 16) || 'usaha';
      const newOutletId = `outlet-${slug}-${Date.now().toString(36)}` as Outlet['id'];
      const shortName =
        payload.businessName.split('-')[0].trim().slice(0, 18) || 'Outlet Utama';
      const newOutlet: Outlet = {
        id: newOutletId,
        name: payload.businessName,
        shortName,
        address: payload.businessAddress,
        businessType: payload.businessType,
      };

      setSelectedOutletId(newOutletId);
      setState((prev) => {
        const newAccount: RegisteredAccount = {
          nik: payload.nik,
          email: payload.email,
          phone: payload.phone,
          fullName: payload.fullName,
          businessName: payload.businessName,
          businessType: payload.businessType,
          businessAddress: payload.businessAddress,
          password: payload.password,
        };
        return {
          ...prev,
          demoSyncVersion: 8,
          userProfile: {
            ...prev.userProfile,
            fullName: payload.fullName,
            nik: payload.nik,
            businessName: payload.businessName,
            businessType: payload.businessType,
            email: payload.email,
            phone: payload.phone,
            city: payload.city ?? '',
          },
          registeredAccounts: [...prev.registeredAccounts, newAccount],
          outlets: [newOutlet],
          booksByOutlet: {
            [newOutletId]: createEmptyBooks(),
          },
          periodSetupByOutlet: {},
          transactions: [],
          piutangList: [],
          piutangReceipts: [],
          syncedPiutangReceiptIds: [],
          utangList: [],
          utangPayments: [],
          syncedUtangPaymentIds: [],
          lastInputDateByOutlet: {},
          seenNotificationIds: [],
        };
      });

      recordMutation('Pendaftaran akun & toko');
      setAuthModal({
        open: true,
        mode: 'login',
        prefillEmail: payload.email,
        notice: `Pendaftaran ${payload.fullName} berhasil! Silakan masuk menggunakan email dan kata sandi Anda.`,
      });
      showToast('Pendaftaran berhasil! Silakan masuk terlebih dahulu melalui menu login.');
      return;
    }

    isDemoModeRef.current = false;
    setIsDemoMode(false);

    let keepLocal = false;
    if (isServerMode()) {
      if (typeof payload.serverVersion === 'number') {
        serverVersionRef.current = payload.serverVersion;
      }
      conflictRef.current = false;
      unsyncedRef.current = false;
      const srv = payload.serverState;
      if (Array.isArray(srv?.outlets) && srv.outlets.length > 0) {
        setServerSaveStatus('idle');
        setServerSaveError(null);
        keepLocal = applyServerData(srv, payload.serverVersion) !== 'server';
        if (!keepLocal) setSelectedOutletId('all');
      } else if (state.userProfile.nik !== payload.nik) {
        // Akun baru tanpa data di server: mulai dari buku kosong, jangan pakai data akun lain di browser ini
        const slug =
          payload.businessName.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 16) || 'usaha';
        const newOutletId = `outlet-${slug}-${Date.now().toString(36)}` as Outlet['id'];
        setSelectedOutletId(newOutletId);
        setState((prev) => ({
          ...prev,
          demoSyncVersion: 8,
          outlets: [
            {
              id: newOutletId,
              name: payload.businessName,
              shortName: payload.businessName.split('-')[0].trim().slice(0, 18) || 'Outlet Utama',
              address: payload.businessAddress,
              businessType: payload.businessType,
            },
          ],
          booksByOutlet: { [newOutletId]: createEmptyBooks() },
          periodSetupByOutlet: {},
          transactions: [],
          piutangList: [],
          piutangReceipts: [],
          syncedPiutangReceiptIds: [],
          utangList: [],
          utangPayments: [],
          syncedUtangPaymentIds: [],
          lastInputDateByOutlet: {},
          seenNotificationIds: [],
        }));
      }
      serverReadyRef.current = true;
      if (!conflictRef.current) {
        setServerSaveStatus('idle');
        setServerSaveError(null);
      }
    }

    // Jangan timpa profil lokal yang belum tersimpan dengan profil lama dari server.
    if (!keepLocal) setState((prev) => {
      const next = {
      ...prev,
      userProfile: {
        ...prev.userProfile,
        fullName: payload.fullName || prev.userProfile.fullName,
        nik: payload.nik || prev.userProfile.nik,
        businessName: payload.businessName || prev.userProfile.businessName,
        businessType: payload.businessType || prev.userProfile.businessType,
        email: payload.email || prev.userProfile.email,
        phone: payload.phone || prev.userProfile.phone,
        city: payload.city !== undefined ? payload.city : prev.userProfile.city,
      },
      };
      if (serverStatesRef.current.has(prev)) serverStatesRef.current.add(next);
      return next;
    });

    setIsLoggedIn(true);
    setActiveRoute('beranda');
    setActiveBerandaSection('top');
    setAuthModal({ open: false, mode: 'login', prefillEmail: undefined, notice: null });
    window.scrollTo({ top: 0, behavior: 'smooth' });
    recordMutation('Masuk akun');
  };

  const handleSaveProfile = (updated: UserProfile) => {
    setState((prev) => ({
      ...prev,
      userProfile: updated,
    }));
    recordMutation('Pembaruan profil usaha');
    showToast('Data diri pemilik usaha berhasil diperbarui.');
  };

  const clearLocalUserSessionData = useCallback(() => {
    setToken(null);
    serverReadyRef.current = false;
    serverVersionRef.current = null;
    unsyncedRef.current = false;
    conflictRef.current = false;
    latestPayloadRef.current = null;
    inFlightRef.current = false;
    inFlightPromiseRef.current = null;
    if (retryTimerRef.current !== null) {
      window.clearTimeout(retryTimerRef.current);
      retryTimerRef.current = null;
    }
    setServerSaveStatus('idle');
    setServerSaveError(null);
    clearSyncMeta();
    resetSyncState();
    try {
      localStorage.removeItem(STORAGE_KEY);
      localStorage.setItem(AUTH_KEY, 'false');
    } catch {
      // Ignore storage errors
    }
    void clearAllOfflineData();
    setSelectedOutletId('all');
    const clean = createDefaultState();
    serverStatesRef.current.add(clean);
    setState(clean);
  }, [resetSyncState]);

  const handleEnterDemoMode = useCallback(() => {
    const demo = createDefaultState();
    serverStatesRef.current.add(demo);
    isDemoModeRef.current = true;
    setIsDemoMode(true);
    setState(demo);
    setSelectedOutletId('all');
    setServerSaveStatus('idle');
    setServerSaveError(null);
    setAuthModal((prev) => ({ ...prev, open: false, prefillEmail: undefined, notice: null }));
    setIsLoggedIn(true);
    setActiveRoute('beranda');
    setActiveBerandaSection('top');
    window.scrollTo({ top: 0, behavior: 'smooth' });
    showToast('Masuk ke Mode Demo (data contoh 3+ bulan, tidak disimpan ke server).');
  }, [showToast]);

  const handleLogout = () => {
    if (isDemoMode) {
      isDemoModeRef.current = false;
      setIsDemoMode(false);
      setIsLoggedIn(false);
      setSelectedOutletId('all');
      const clean = createDefaultState();
      serverStatesRef.current.add(clean);
      setState(clean);
      setProfileModal((prev) => ({ ...prev, open: false }));
      setActiveLandingSection('hero');
      window.scrollTo({ top: 0, behavior: 'smooth' });
      showToast('Keluar dari Mode Demo.');
      return;
    }
    if (isServerMode()) {
      const hasUnsaved =
        unsyncedRef.current || inFlightRef.current || conflictRef.current || Boolean(readSyncMeta()?.dirty);
      if (
        hasUnsaved &&
        !window.confirm(
          'Ada perubahan yang belum tersimpan ke server (mungkin karena sinyal terputus). Jika Anda keluar sekarang, perubahan itu akan hilang. Tetap keluar?'
        )
      ) {
        return;
      }
      void apiLogout();
      clearLocalUserSessionData();
    }
    setIsLoggedIn(false);
    setProfileModal((prev) => ({ ...prev, open: false }));
    setActiveLandingSection('hero');
    window.scrollTo({ top: 0, behavior: 'smooth' });
    showToast('Anda telah keluar dari akun.');
  };

  const handleChangePassword = async (currentPassword: string, newPassword: string) => {
    if (isServerMode()) {
      await apiChangePassword(currentPassword, newPassword);
      showToast('Kata sandi akun berhasil diperbarui.');
      return;
    }
    const emailKey = state.userProfile.email.trim().toLowerCase();
    const matched = state.registeredAccounts.find(
      (acc) => acc.email.trim().toLowerCase() === emailKey
    );
    if (matched?.password && matched.password !== currentPassword) {
      throw new Error('Kata sandi saat ini tidak sesuai.');
    }
    setState((prev) => ({
      ...prev,
      registeredAccounts: prev.registeredAccounts.map((acc) =>
        acc.email.trim().toLowerCase() === emailKey ? { ...acc, password: newPassword } : acc
      ),
    }));
    showToast('Kata sandi berhasil diperbarui.');
  };

  const handleDeleteAccount = async (password: string) => {
    if (isServerMode()) {
      await apiDeleteAccount(password);
      clearLocalUserSessionData();
    } else {
      const emailKey = state.userProfile.email.trim().toLowerCase();
      setState((prev) => ({
        ...prev,
        registeredAccounts: prev.registeredAccounts.filter(
          (acc) => acc.email.trim().toLowerCase() !== emailKey
        ),
      }));
      localStorage.removeItem(STORAGE_KEY);
      clearSyncMeta();
      resetSyncState();
      void clearAllOfflineData();
      setSelectedOutletId('all');
      setState(createDefaultState());
    }
    setIsLoggedIn(false);
    setProfileModal((prev) => ({ ...prev, open: false }));
    setActiveLandingSection('hero');
    window.scrollTo({ top: 0, behavior: 'smooth' });
    showToast('Akun dan seluruh data usaha Anda telah dihapus.');
  };

  const handleAddOutlet = (name: string, address: string, businessType?: string) => {
    const cleanName = name.trim();
    const cleanAddress = address.trim();
    const cleanBusinessType = (businessType || state.userProfile.businessType || 'Makanan & Minuman').trim();
    if (!cleanName || !cleanAddress) {
      showToast('Nama toko dan alamat lengkap toko wajib diisi.');
      return;
    }
    const id = `outlet-${Date.now()}` as Outlet['id'];
    const shortName = cleanName.split('-')[0].trim().slice(0, 18);
    setState((prev) => ({
      ...prev,
      outlets: [
        ...prev.outlets,
        {
          id,
          name: cleanName,
          shortName,
          address: cleanAddress,
          businessType: cleanBusinessType,
        },
      ],
      booksByOutlet: {
        ...prev.booksByOutlet,
        [id]: createEmptyBooks(),
      },
    }));
    setSelectedOutletId(id);
    recordMutation(`Tambah toko ${cleanName}`);
    showToast(`Outlet "${cleanName}" (${cleanBusinessType}) berhasil ditambahkan (data awal Rp 0).`);
  };

  const handleUpdateOutletAddress = (outletId: string, address: string) => {
    const cleanAddress = address.trim();
    if (!cleanAddress) {
      showToast('Alamat toko wajib diisi dan tidak boleh kosong.');
      return;
    }
    setState((prev) => ({
      ...prev,
      outlets: prev.outlets.map((o) =>
        o.id === outletId ? { ...o, address: cleanAddress } : o
      ),
    }));
    recordMutation('Pembaruan alamat toko');
    showToast('Alamat toko berhasil diperbarui.');
  };

  const handleDeleteOutlet = (outletId: string) => {
    if (state.outlets.length <= 1) {
      showToast('Minimal harus menyisakan 1 toko aktif.');
      return;
    }
    const targetOutlet = state.outlets.find((o) => o.id === outletId);
    if (!targetOutlet) return;

    setState((prev) => {
      if (prev.outlets.length <= 1) return prev;
      const nextOutlets = prev.outlets.filter((o) => o.id !== outletId);
      const nextBooksByOutlet = { ...prev.booksByOutlet };
      delete nextBooksByOutlet[outletId];
      const nextPeriodSetupByOutlet = { ...prev.periodSetupByOutlet };
      delete nextPeriodSetupByOutlet[outletId];

      const removedDebtIds = new Set([
        ...prev.utangList
          .filter((u) => (u.outletId ?? 'tebet') === outletId)
          .map((u) => u.id),
        ...prev.piutangList
          .filter((p) => (p.outletId ?? 'tebet') === outletId)
          .map((p) => p.id),
      ]);

      return {
        ...prev,
        outlets: nextOutlets,
        transactions: prev.transactions.filter((t) => t.outletId !== outletId),
        booksByOutlet: nextBooksByOutlet,
        periodSetupByOutlet: nextPeriodSetupByOutlet,
        utangList: prev.utangList.filter((u) => (u.outletId ?? 'tebet') !== outletId),
        piutangList: prev.piutangList.filter((p) => (p.outletId ?? 'tebet') !== outletId),
        seenNotificationIds: (prev.seenNotificationIds ?? []).filter((seenKey) => {
          const baseId = seenKey.split('::')[0];
          return !removedDebtIds.has(baseId);
        }),
      };
    });

    if (selectedOutletId === outletId) {
      setSelectedOutletId('all');
    }
    recordMutation(`Hapus toko ${targetOutlet.name}`);
    showToast(`Toko "${targetOutlet.name}" beserta datanya berhasil dihapus.`);
  };

  const effectiveTransaksiOutletId =
    selectedOutletId === 'all' ? (state.outlets[0]?.id ?? 'tebet') : selectedOutletId;

  const handleUpdatePeriodSetup = (setup: PeriodSetupConfig | null) => {
    const targetKey = activeRoute === 'transaksi' ? effectiveTransaksiOutletId : selectedOutletId;
    if (targetKey === 'all') return;
    setState((prev) => ({
      ...prev,
      periodSetupByOutlet: {
        ...prev.periodSetupByOutlet,
        [targetKey]: setup,
      },
    }));
    recordMutation('Pengaturan periode pencatatan');
  };

  const handleApplyPeriodAndClear = (
    nextSetup: PeriodSetupConfig | null,
    clearTarget: string[] | 'ALL'
  ) => {
    const targetKey = activeRoute === 'transaksi' ? effectiveTransaksiOutletId : selectedOutletId;
    if (targetKey === 'all') return;

    const clearAll = clearTarget === 'ALL';
    const ymSet = clearAll
      ? null
      : new Set(clearTarget.map((ym) => normalizeBookIdToYm(ym)));

    setState((prev) => {
      const currentBooks = prev.booksByOutlet[targetKey] ?? createEmptyBooks();
      const nextBooks = currentBooks.map((b) => {
        const norm = normalizeBookIdToYm(b.id);
        if (!clearAll && (!ymSet || !ymSet.has(norm))) return b;
        return {
          ...b,
          omzet: 0,
          hpp: 0,
          opex: 0,
          aset: 0,
          dailyEntries: [],
          completenessLabel: 'Belum Ada Catatan',
        };
      });

      const nextTransactions = prev.transactions.filter((t) => {
        if (t.outletId !== targetKey) return true;
        if (clearAll) return false;
        const codeMatch = t.code.match(/^TRX-(\d{4})(\d{2})/);
        if (codeMatch && ymSet) {
          const trxYm = `${codeMatch[1]}-${codeMatch[2]}`;
          return !ymSet.has(trxYm);
        }
        return true;
      });

      const nextLastInputByOutlet = { ...(prev.lastInputDateByOutlet ?? {}) };
      if (clearAll || !nextBooks.some(bookHasData)) {
        delete nextLastInputByOutlet[targetKey];
      }

      return {
        ...prev,
        transactions: nextTransactions,
        booksByOutlet: {
          ...prev.booksByOutlet,
          [targetKey]: nextBooks,
        },
        periodSetupByOutlet: {
          ...prev.periodSetupByOutlet,
          [targetKey]: nextSetup,
        },
        lastInputDateByOutlet: nextLastInputByOutlet,
      };
    });

    recordMutation(
      clearAll
        ? 'Reset periode & data kas toko'
        : `Perbarui periode & hapus ${clearTarget.length} bulan`,
      { outletId: targetKey, nextSetup, clearTarget },
      clearAll ? 'reset_outlet_books' : 'clear_books'
    );
  };

  const handleApplyPeriodOnly = (setup: PeriodSetupConfig) => {
    const targetOutletKey = activeRoute === 'transaksi' ? effectiveTransaksiOutletId : selectedOutletId;
    if (targetOutletKey === 'all') return;
    setState((prev) => ({
      ...prev,
      periodSetupByOutlet: {
        ...prev.periodSetupByOutlet,
        [targetOutletKey]: setup,
      },
    }));
    recordMutation('Penyesuaian periode transaksi');
    const monthsLabel = getMonthRange(setup.anchorMonth, setup.span)
      .map(formatMonthTitleFromYm)
      .join(', ');
    showToast(`Periode pencatatan diatur ke ${setup.span} bulan (${monthsLabel}).`);
  };

  const handleAddQuickTransaction = (payload: {
    periodSetup: PeriodSetupConfig;
    type: TransactionCategory;
    monthId: string;
    outletId: Outlet['id'];
    date: string;
    amount: number;
    title: string;
    entity: string;
  }) => {
    const outlet = state.outlets.find((o) => o.id === payload.outletId);
    const targetYm = normalizeBookIdToYm(
      /^\d{4}-\d{2}-\d{2}$/.test(payload.date) ? payload.date.slice(0, 7) : payload.monthId
    );
    const syncedDate = syncDateToYm(payload.date, targetYm);

    const newTrx: Transaction = {
      id: `trx-${Date.now()}`,
      code: `TRX-${syncedDate.replace(/-/g, '')}-${Math.floor(100 + Math.random() * 900)}`,
      dateLabel: formatShortIndonesianDate(syncedDate),
      title: payload.title,
      entity: payload.entity,
      outletId: payload.outletId,
      outletName: outlet?.shortName ?? 'Tebet',
      type: payload.type,
      amount: payload.amount,
      status: 'Berhasil',
    };

    const newDailyEntry: DailyBookEntry = {
      id: `de-${Date.now()}`,
      date: syncedDate,
      category: payload.type,
      amount: payload.amount,
      note: `${payload.title} (${outlet?.shortName ?? 'Outlet'})`,
      outletId: payload.outletId as Exclude<Outlet['id'], 'all'>,
      outletName: outlet?.shortName ?? 'Outlet',
    };

    setState((prev) => {
      const targetOutletBooks = prev.booksByOutlet[payload.outletId] ?? createEmptyBooks();
      const updatedOutletBooks = upsertBookInList(targetOutletBooks, targetYm, (book) => {
        const updatedEntries = [newDailyEntry, ...(book.dailyEntries ?? [])];
        const uniqueDays = new Set(updatedEntries.map((e) => e.date)).size;
        return {
          ...book,
          omzet: payload.type === 'Pemasukan' ? book.omzet + payload.amount : book.omzet,
          hpp: payload.type === 'HPP' ? book.hpp + payload.amount : book.hpp,
          opex: payload.type === 'Operasional' ? book.opex + payload.amount : book.opex,
          aset: payload.type === 'Data Aset' ? (book.aset ?? 0) + payload.amount : (book.aset ?? 0),
          dailyEntries: updatedEntries,
          completenessLabel:
            book.mode === 'Harian' ? `${uniqueDays} Hari Tercatat` : book.completenessLabel,
        };
      });

      return {
        ...prev,
        transactions: [newTrx, ...prev.transactions],
        booksByOutlet: {
          ...prev.booksByOutlet,
          [payload.outletId]: updatedOutletBooks,
        },
        periodSetupByOutlet: {
          ...prev.periodSetupByOutlet,
          [payload.outletId]: payload.periodSetup,
        },
        lastInputDateByOutlet: {
          ...(prev.lastInputDateByOutlet ?? {}),
          [payload.outletId]: getTodayIsoDate(),
        },
      };
    });

    recordMutation(
      `Transaksi ${payload.type} (${formatShortIndonesianDate(syncedDate)})`,
      { ...payload, syncedDate, transaction: newTrx, dailyEntry: newDailyEntry },
      'quick_transaction'
    );
    showToast(
      `Transaksi ${payload.type} (${formatShortIndonesianDate(syncedDate)}) senilai ${formatIDR(payload.amount)} tersimpan ke ${outlet?.shortName ?? 'Buku Kas'}.`
    );
  };

  const handleUpdateBook = (
    bookId: string,
    payload: {
      mode: 'Sekaligus' | 'Harian';
      omzet: number;
      hpp: number;
      opex: number;
      aset: number;
      dailyEntries: DailyBookEntry[];
      completenessLabel: string;
    }
  ) => {
    const targetYm = normalizeBookIdToYm(bookId);
    const targetOutletId = activeRoute === 'transaksi' ? effectiveTransaksiOutletId : selectedOutletId;

    setState((prev) => {
      if (targetOutletId !== 'all') {
        const outletObj = prev.outlets.find((o) => o.id === targetOutletId);
        const scopedEntries = payload.dailyEntries.map((entry) => ({
          ...entry,
          date: syncDateToYm(entry.date, targetYm),
          outletId: entry.outletId ?? (targetOutletId as Exclude<Outlet['id'], 'all'>),
          outletName: entry.outletName ?? outletObj?.shortName,
        }));
        const currentBooks = prev.booksByOutlet[targetOutletId] ?? createEmptyBooks();
        const nextOutletBooks = upsertBookInList(currentBooks, targetYm, (b) => ({
          ...b,
          mode: payload.mode,
          omzet: payload.omzet,
          hpp: payload.hpp,
          opex: payload.opex,
          aset: payload.aset,
          dailyEntries: scopedEntries,
          completenessLabel: payload.completenessLabel,
        }));
        return {
          ...prev,
          booksByOutlet: {
            ...prev.booksByOutlet,
            [targetOutletId]: nextOutletBooks,
          },
        };
      }

      const primaryOutletId = prev.outlets[0]?.id ?? 'tebet';
      const nextBooksByOutlet: Record<string, MonthlyBook[]> = { ...prev.booksByOutlet };

      const hasTaggedEntries =
        payload.dailyEntries.length > 0 &&
        payload.dailyEntries.every((entry) => Boolean(entry.outletId));

      if (payload.mode === 'Harian' || hasTaggedEntries) {
        const entriesByOutlet: Record<string, DailyBookEntry[]> = {};
        for (const outlet of prev.outlets) {
          entriesByOutlet[outlet.id] = [];
        }
        for (const entry of payload.dailyEntries) {
          const targetId = entry.outletId ?? primaryOutletId;
          if (!entriesByOutlet[targetId]) {
            entriesByOutlet[targetId] = [];
          }
          const outletMeta = prev.outlets.find((o) => o.id === targetId);
          entriesByOutlet[targetId].push({
            ...entry,
            date: syncDateToYm(entry.date, targetYm),
            outletId: targetId as Exclude<Outlet['id'], 'all'>,
            outletName: entry.outletName ?? outletMeta?.shortName,
          });
        }

        for (const outlet of prev.outlets) {
          const list = nextBooksByOutlet[outlet.id] ?? createEmptyBooks();
          const outletEntries = entriesByOutlet[outlet.id] ?? [];
          const uniqueDays = new Set(outletEntries.map((e) => e.date)).size;
          nextBooksByOutlet[outlet.id] = upsertBookInList(list, targetYm, (b) => ({
            ...b,
            mode: payload.mode,
            omzet: outletEntries
              .filter((e) => e.category === 'Pemasukan')
              .reduce((s, e) => s + e.amount, 0),
            hpp: outletEntries
              .filter((e) => e.category === 'HPP')
              .reduce((s, e) => s + e.amount, 0),
            opex: outletEntries
              .filter((e) => e.category === 'Operasional')
              .reduce((s, e) => s + e.amount, 0),
            aset: outletEntries
              .filter((e) => e.category === 'Data Aset')
              .reduce((s, e) => s + e.amount, 0),
            dailyEntries: outletEntries,
            completenessLabel:
              payload.mode === 'Sekaligus'
                ? outletEntries.length > 0
                  ? 'Lengkap'
                  : 'Belum Ada Catatan'
                : uniqueDays > 0
                  ? `${uniqueDays} Hari Tercatat`
                  : 'Belum Ada Catatan',
          }));
        }
      } else {
        const recapDate = syncDateToYm(
          payload.dailyEntries[0]?.date ?? getDefaultRecapDateForBook(targetYm),
          targetYm
        );
        const otherOutlets = prev.outlets.filter((o) => o.id !== primaryOutletId);
        const sumOther = (field: 'omzet' | 'hpp' | 'opex' | 'aset') =>
          otherOutlets.reduce((sum, o) => {
            const found = (nextBooksByOutlet[o.id] ?? []).find(
              (b) => normalizeBookIdToYm(b.id) === targetYm
            );
            return sum + (found ? (found[field] ?? 0) : 0);
          }, 0);

        const distributeField = (
          field: 'omzet' | 'hpp' | 'opex' | 'aset',
          targetTotal: number
        ) => {
          const otherTotal = sumOther(field);
          if (otherTotal <= targetTotal) {
            return {
              primaryVal: targetTotal - otherTotal,
              scale: 1,
            };
          }
          return {
            primaryVal: 0,
            scale: otherTotal > 0 ? targetTotal / otherTotal : 0,
          };
        };

        const dOmzet = distributeField('omzet', payload.omzet);
        const dHpp = distributeField('hpp', payload.hpp);
        const dOpex = distributeField('opex', payload.opex);
        const dAset = distributeField('aset', payload.aset);

        for (const outlet of prev.outlets) {
          const list = nextBooksByOutlet[outlet.id] ?? createEmptyBooks();
          nextBooksByOutlet[outlet.id] = upsertBookInList(list, targetYm, (b) => {
            const nextOmzet =
              outlet.id === primaryOutletId
                ? dOmzet.primaryVal
                : Math.round(b.omzet * dOmzet.scale);
            const nextHpp =
              outlet.id === primaryOutletId
                ? dHpp.primaryVal
                : Math.round(b.hpp * dHpp.scale);
            const nextOpex =
              outlet.id === primaryOutletId
                ? dOpex.primaryVal
                : Math.round(b.opex * dOpex.scale);
            const nextAset =
              outlet.id === primaryOutletId
                ? dAset.primaryVal
                : Math.round((b.aset ?? 0) * dAset.scale);

            return {
              ...b,
              mode: 'Sekaligus',
              omzet: nextOmzet,
              hpp: nextHpp,
              opex: nextOpex,
              aset: nextAset,
              dailyEntries:
                buildBulkEntriesForBook({
                  bookId: targetYm,
                  date: recapDate,
                  omzet: nextOmzet,
                  hpp: nextHpp,
                  opex: nextOpex,
                  aset: nextAset,
                  outletId: outlet.id as Exclude<Outlet['id'], 'all'>,
                  outletName: outlet.shortName,
                }) ?? [],
              completenessLabel:
                nextOmzet > 0 || nextHpp > 0 || nextOpex > 0 || nextAset > 0
                  ? 'Lengkap'
                  : b.completenessLabel,
            };
          });
        }
      }

      const hasBookAmountOrEntries =
        payload.omzet > 0 ||
        payload.hpp > 0 ||
        payload.opex > 0 ||
        payload.aset > 0 ||
        payload.dailyEntries.length > 0;
      const nextLastInputByOutlet = { ...(prev.lastInputDateByOutlet ?? {}) };
      if (hasBookAmountOrEntries) {
        const todayIso = getTodayIsoDate();
        if (targetOutletId === 'all') {
          for (const o of prev.outlets) {
            nextLastInputByOutlet[o.id] = todayIso;
          }
        } else {
          nextLastInputByOutlet[targetOutletId] = todayIso;
        }
      }

      return {
        ...prev,
        booksByOutlet: nextBooksByOutlet,
        lastInputDateByOutlet: nextLastInputByOutlet,
      };
    });
    recordMutation(
      `Pembaruan buku kas ${targetYm}`,
      { bookId: targetYm, outletId: targetOutletId, ...payload },
      'update_monthly_book'
    );
  };

  const handleRecordPiutangPayment = (
    id: string,
    amount: number,
    channel: string,
    note: string,
    payDateIso?: string
  ) => {
    const target = state.piutangList.find((p) => p.id === id);
    if (!target) return;

    const remaining = Math.max(0, target.totalAmount - target.paidAmount);
    if (!Number.isFinite(amount) || amount <= 0) {
      showToast('Nominal pembayaran harus lebih dari Rp 0.');
      return;
    }
    if (remaining <= 0) {
      showToast(`Tagihan ${target.invoiceNo} sudah lunas.`);
      return;
    }
    // Nominal yang dicatat tidak boleh melebihi sisa tagihan.
    const applied = Math.min(amount, remaining);
    const paymentDate = resolvePaymentDate(payDateIso);
    if (!isDateWithinCashBookRange(paymentDate) || paymentDate > getTodayIsoDate()) {
      showToast('Tanggal penerimaan harus hari ini atau tanggal lampau dalam 24 bulan terakhir.');
      return;
    }

    const newPaid = target.paidAmount + applied;
    const isNowPaid = newPaid >= target.totalAmount;

    const receipt: PiutangReceipt = {
      id: `rec-${Date.now()}`,
      outletId: target.outletId ?? 'tebet',
      customerName: target.customerName,
      note: `${note} · ${formatPaymentDateLabel(paymentDate, 'Hari ini')}`,
      dateLabel: formatPaymentDateLabel(paymentDate, 'Hari ini'),
      dateIso: paymentDate,
      amount: applied,
      channel,
    };

    setState((prev) => ({
      ...prev,
      piutangList: prev.piutangList.map((p) =>
        p.id === id
          ? {
              ...p,
              paidAmount: newPaid,
              status: isNowPaid ? 'paid' : p.status,
            }
          : p
      ),
      piutangReceipts: [receipt, ...prev.piutangReceipts],
      seenNotificationIds: isNowPaid
        ? (prev.seenNotificationIds ?? []).filter(
            (seenId) => seenId !== id && !seenId.startsWith(`${id}::`)
          )
        : prev.seenNotificationIds,
    }));
    if (isNowPaid) {
      setOpeningUnseenNotifIds((prev) =>
        prev.filter((itemId) => itemId !== id && !itemId.startsWith(`${id}::`))
      );
    }

    recordMutation(`Pembayaran piutang ${target.customerName}`);
    showToast(
      `Penerimaan ${formatIDR(applied)} dari ${target.customerName} berhasil dicatat.`
    );
  };

  const handleAddPiutang = (
    newItem: Omit<PiutangItem, 'id' | 'initials' | 'dueDaysRemaining' | 'status' | 'invoiceNo'> & {
      invoiceNo?: string;
    }
  ) => {
    const words = newItem.customerName.trim().split(/\s+/);
    const initials =
      words.length >= 2
        ? `${words[0][0]}${words[1][0]}`.toUpperCase()
        : newItem.customerName.slice(0, 2).toUpperCase();

    const dpAmount = Math.min(newItem.totalAmount, Math.max(0, newItem.paidAmount));
    const remaining = newItem.totalAmount - dpAmount;
    const scopedOutletId = (
      selectedOutletId === 'all' ? (state.outlets[0]?.id ?? 'tebet') : selectedOutletId
    ) as Exclude<Outlet['id'], 'all'>;
    const now = new Date();
    const fallbackInvoice = `INV-${now.getFullYear()}/${String(now.getMonth() + 1).padStart(2, '0')}/${Math.floor(110 + Math.random() * 880)}`;
    const item: PiutangItem = {
      ...newItem,
      paidAmount: dpAmount,
      outletId: scopedOutletId,
      id: `piu-${Date.now()}`,
      invoiceNo: newItem.invoiceNo?.trim() || fallbackInvoice,
      initials,
      dueDaysRemaining: computeDueDaysRemaining(newItem.dueDate),
      status: remaining <= 0 ? 'paid' : 'active',
    };

    // DP dicatat sebagai penerimaan kas (struk), supaya ikut masuk Buku Kas saat sinkronisasi.
    const dpReceipt: PiutangReceipt | null =
      dpAmount > 0
        ? {
            id: `rec-dp-${item.id}`,
            outletId: scopedOutletId,
            customerName: item.customerName,
            note: `Uang muka (DP) ${item.invoiceNo} · ${formatShortIndonesianDate(item.issueDate)}`,
            dateLabel: formatShortIndonesianDate(item.issueDate),
            dateIso: ISO_DATE_RE.test(item.issueDate) ? item.issueDate : getTodayIsoDate(),
            amount: dpAmount,
            channel: 'Uang Muka (DP)',
          }
        : null;

    setState((prev) => ({
      ...prev,
      piutangList: [item, ...prev.piutangList],
      piutangReceipts: dpReceipt ? [dpReceipt, ...prev.piutangReceipts] : prev.piutangReceipts,
    }));
    recordMutation(`Tagihan piutang ${item.customerName}`);
    showToast(`Tagihan ${item.invoiceNo} untuk ${item.customerName} berhasil diterbitkan.`);
  };

  const handleUpdatePiutangDueDate = (id: string, nextDueDate: string) => {
    if (!nextDueDate) return;
    setState((prev) => ({
      ...prev,
      piutangList: prev.piutangList.map((p) =>
        p.id === id
          ? {
              ...p,
              dueDate: nextDueDate,
              dueDaysRemaining: computeDueDaysRemaining(nextDueDate),
            }
          : p
      ),
    }));
    recordMutation('Pembaruan jatuh tempo piutang');
    showToast(`Tanggal jatuh tempo piutang diperbarui ke ${formatShortIndonesianDate(nextDueDate)}.`);
  };

  const handleSyncPiutangToCashBook = () => {
    const syncedSet = new Set(state.syncedPiutangReceiptIds ?? []);
    const scopedReceipts =
      selectedOutletId === 'all'
        ? state.piutangReceipts
        : state.piutangReceipts.filter((r) => (r.outletId ?? 'tebet') === selectedOutletId);
    const unsyncedReceipts = scopedReceipts.filter((r) => !syncedSet.has(r.id));

    if (unsyncedReceipts.length === 0) {
      showToast('Seluruh penerimaan piutang sudah tersinkron ke Buku Kas.');
      return;
    }

    const fallbackOutletId = (
      selectedOutletId === 'all' ? (state.outlets[0]?.id ?? 'tebet') : selectedOutletId
    ) as Exclude<Outlet['id'], 'all'>;

    // Setiap penerimaan masuk ke bulan sesuai tanggalnya. Data lama tanpa tanggal memakai hari ini.
    const dated = unsyncedReceipts.map((r) => ({ r, iso: resolvePaymentDate(r.dateIso) }));
    const syncable = dated.filter((x) => isDateWithinCashBookRange(x.iso));
    const skippedCount = dated.length - syncable.length;

    if (syncable.length === 0) {
      showToast(
        'Tanggal penerimaan berada di luar rentang Buku Kas (24 bulan terakhir), sehingga belum bisa disinkronkan.'
      );
      return;
    }

    const totalAdded = syncable.reduce((s, x) => s + x.r.amount, 0);
    const syncedMonths = Array.from(new Set(syncable.map((x) => x.iso.slice(0, 7)))).sort();

    const newTrxEntries: Transaction[] = syncable.map(({ r, iso }, idx) => {
      const rOutletId = (r.outletId ?? fallbackOutletId) as Exclude<Outlet['id'], 'all'>;
      const outletMeta = state.outlets.find((o) => o.id === rOutletId);
      return {
        id: `trx-piu-${Date.now()}-${idx}`,
        code: `TRX-${iso.replace(/-/g, '')}-${Math.floor(100 + Math.random() * 899)}`,
        dateLabel: formatShortIndonesianDate(iso),
        title: `Pelunasan Piutang · ${r.customerName}`,
        entity: r.channel,
        outletId: rOutletId,
        outletName: outletMeta?.shortName ?? 'Toko',
        type: 'Pemasukan',
        amount: r.amount,
        status: 'Berhasil',
      };
    });

    setState((prev) => {
      const nextBooksByOutlet: Record<string, MonthlyBook[]> = { ...prev.booksByOutlet };
      const byOutletMonth = new Map<string, { oId: string; ym: string; entries: DailyBookEntry[] }>();
      syncable.forEach(({ r, iso }, idx) => {
        const rOutletId = (r.outletId ?? fallbackOutletId) as Exclude<Outlet['id'], 'all'>;
        const outletMeta = prev.outlets.find((o) => o.id === rOutletId);
        const ym = iso.slice(0, 7);
        const key = `${rOutletId}|${ym}`;
        const group = byOutletMonth.get(key) ?? { oId: rOutletId, ym, entries: [] };
        group.entries.push({
          id: `de-piu-${Date.now()}-${idx}`,
          date: iso,
          category: 'Pemasukan',
          amount: r.amount,
          note: `Pelunasan Piutang ${r.customerName} (${r.channel})`,
          outletId: rOutletId,
          outletName: outletMeta?.shortName ?? 'Toko',
        });
        byOutletMonth.set(key, group);
      });

      for (const { oId, ym, entries } of byOutletMonth.values()) {
        const addedForGroup = entries.reduce((s, e) => s + e.amount, 0);
        const targetBooks = nextBooksByOutlet[oId] ?? createEmptyBooks();
        nextBooksByOutlet[oId] = upsertBookInList(targetBooks, ym, (book) => {
          const mergedEntries = [...entries, ...(book.dailyEntries ?? [])];
          const uniqueDays = new Set(mergedEntries.map((e) => e.date)).size;
          return {
            ...book,
            omzet: book.omzet + addedForGroup,
            dailyEntries: mergedEntries,
            completenessLabel:
              book.mode === 'Harian' ? `${uniqueDays} Hari Tercatat` : 'Lengkap',
          };
        });
      }

      return {
        ...prev,
        transactions: [...newTrxEntries, ...prev.transactions],
        booksByOutlet: nextBooksByOutlet,
        syncedPiutangReceiptIds: [
          ...(prev.syncedPiutangReceiptIds ?? []),
          ...syncable.map((x) => x.r.id),
        ],
      };
    });

    recordMutation(`Sinkron ${syncable.length} penerimaan piutang ke Buku Kas`);
    const monthsLabel =
      syncedMonths.length === 1
        ? formatMonthTitleFromYm(syncedMonths[0])
        : `${syncedMonths.length} bulan (${syncedMonths.map(formatMonthTitleFromYm).join(', ')})`;
    showToast(
      `${syncable.length} setoran piutang (${formatIDR(totalAdded)}) berhasil disinkronkan ke Buku Kas ${monthsLabel}.` +
        (skippedCount > 0
          ? ` ${skippedCount} penerimaan di luar rentang 24 bulan belum disinkronkan.`
          : '')
    );
  };

  const handleRecordUtangPayment = (
    id: string,
    amount: number,
    channel: string,
    note: string,
    payDateIso?: string,
    category: 'Operasional' | 'HPP' | 'Data Aset' = 'Operasional'
  ) => {
    const target = state.utangList.find((u) => u.id === id);
    if (!target) return;

    const remaining = Math.max(0, target.totalAmount - target.paidAmount);
    if (!Number.isFinite(amount) || amount <= 0) {
      showToast('Nominal pembayaran harus lebih dari Rp 0.');
      return;
    }
    if (remaining <= 0) {
      showToast(`Utang ${target.invoiceNo} sudah lunas.`);
      return;
    }
    // Nominal yang dicatat tidak boleh melebihi sisa utang.
    const applied = Math.min(amount, remaining);
    const paymentDate = resolvePaymentDate(payDateIso);
    if (!isDateWithinCashBookRange(paymentDate) || paymentDate > getTodayIsoDate()) {
      showToast('Tanggal pembayaran harus hari ini atau tanggal lampau dalam 24 bulan terakhir.');
      return;
    }

    const newPaid = target.paidAmount + applied;
    const isNowPaid = newPaid >= target.totalAmount;

    const payment: UtangPayment = {
      id: `pay-${Date.now()}`,
      outletId: target.outletId ?? 'tebet',
      creditorName: target.creditorName,
      channelNote: `${channel} (${note})`,
      refCode: `#TX-${Math.floor(10000 + Math.random() * 89999)}`,
      dateLabel: formatPaymentDateLabel(paymentDate, 'Hari ini • Baru saja'),
      dateIso: paymentDate,
      amount: applied,
      badgeText: isNowPaid ? 'Lunas Total' : 'Menunggu Sinkron',
      category,
    };

    setState((prev) => ({
      ...prev,
      utangList: prev.utangList.map((u) =>
        u.id === id
          ? {
              ...u,
              paidAmount: newPaid,
              status: isNowPaid ? 'paid' : 'partial',
            }
          : u
      ),
      utangPayments: [payment, ...prev.utangPayments],
      seenNotificationIds: isNowPaid
        ? (prev.seenNotificationIds ?? []).filter(
            (seenId) => seenId !== id && !seenId.startsWith(`${id}::`)
          )
        : prev.seenNotificationIds,
    }));
    if (isNowPaid) {
      setOpeningUnseenNotifIds((prev) =>
        prev.filter((itemId) => itemId !== id && !itemId.startsWith(`${id}::`))
      );
    }

    recordMutation(`Pembayaran utang ${target.creditorName}`);
    showToast(
      `Pembayaran ${formatIDR(applied)} ke ${target.creditorName} berhasil dicatat.`
    );
  };

  const handleAddUtang = (
    newItem: Omit<UtangItem, 'id' | 'invoiceNo' | 'dueDaysRemaining' | 'status'> & {
      invoiceNo?: string;
    }
  ) => {
    const scopedOutletId = (
      selectedOutletId === 'all' ? (state.outlets[0]?.id ?? 'tebet') : selectedOutletId
    ) as Exclude<Outlet['id'], 'all'>;
    const item: UtangItem = {
      ...newItem,
      outletId: scopedOutletId,
      id: `uta-${Date.now()}`,
      invoiceNo:
        newItem.invoiceNo?.trim() ||
        `UTG-${new Date().getFullYear()}-${Math.floor(100 + Math.random() * 899)}`,
      dueDaysRemaining: computeDueDaysRemaining(newItem.dueDate),
      status: 'running',
    };

    setState((prev) => ({
      ...prev,
      utangList: [item, ...prev.utangList],
    }));
    recordMutation(`Catatan utang ${item.creditorName}`);
    showToast(`Catatan utang baru ke ${item.creditorName} berhasil disimpan.`);
  };

  const handleUpdateUtangDueDate = (id: string, nextDueDate: string) => {
    if (!nextDueDate) return;
    setState((prev) => ({
      ...prev,
      utangList: prev.utangList.map((u) =>
        u.id === id
          ? {
              ...u,
              dueDate: nextDueDate,
              dueDaysRemaining: computeDueDaysRemaining(nextDueDate),
            }
          : u
      ),
    }));
    recordMutation('Pembaruan jatuh tempo utang');
    showToast(`Tanggal jatuh tempo utang diperbarui ke ${formatShortIndonesianDate(nextDueDate)}.`);
  };

  const handleSyncUtangToCashBook = () => {
    const syncedSet = new Set(state.syncedUtangPaymentIds ?? []);
    const scopedPayments =
      selectedOutletId === 'all'
        ? state.utangPayments
        : state.utangPayments.filter((p) => (p.outletId ?? 'tebet') === selectedOutletId);
    const unsyncedPayments = scopedPayments.filter((p) => !syncedSet.has(p.id));

    if (unsyncedPayments.length === 0) {
      showToast('Seluruh pembayaran utang sudah tersinkron ke Buku Kas.');
      return;
    }

    const fallbackOutletId = (
      selectedOutletId === 'all' ? (state.outlets[0]?.id ?? 'tebet') : selectedOutletId
    ) as Exclude<Outlet['id'], 'all'>;

    // Setiap pembayaran masuk ke bulan sesuai tanggalnya. Data lama tanpa tanggal memakai hari ini.
    const dated = unsyncedPayments.map((p) => ({ p, iso: resolvePaymentDate(p.dateIso) }));
    const syncable = dated.filter((x) => isDateWithinCashBookRange(x.iso));
    const skippedCount = dated.length - syncable.length;

    if (syncable.length === 0) {
      showToast(
        'Tanggal pembayaran berada di luar rentang Buku Kas (24 bulan terakhir), sehingga belum bisa disinkronkan.'
      );
      return;
    }

    const totalAdded = syncable.reduce((s, x) => s + x.p.amount, 0);
    const syncedMonths = Array.from(new Set(syncable.map((x) => x.iso.slice(0, 7)))).sort();

    const newTrxEntries: Transaction[] = syncable.map(({ p, iso }, idx) => {
      const pOutletId = (p.outletId ?? fallbackOutletId) as Exclude<Outlet['id'], 'all'>;
      const outletMeta = state.outlets.find((o) => o.id === pOutletId);
      return {
        id: `trx-uta-${Date.now()}-${idx}`,
        code: `TRX-${iso.replace(/-/g, '')}-${Math.floor(100 + Math.random() * 899)}`,
        dateLabel: formatShortIndonesianDate(iso),
        title: `Pembayaran Utang · ${p.creditorName}`,
        entity: p.channelNote,
        outletId: pOutletId,
        outletName: outletMeta?.shortName ?? 'Toko',
        type: p.category ?? 'Operasional',
        amount: p.amount,
        status: 'Lunas',
      };
    });

    setState((prev) => {
      const nextBooksByOutlet: Record<string, MonthlyBook[]> = { ...prev.booksByOutlet };
      const byOutletMonth = new Map<string, { oId: string; ym: string; entries: DailyBookEntry[] }>();
      syncable.forEach(({ p, iso }, idx) => {
        const pOutletId = (p.outletId ?? fallbackOutletId) as Exclude<Outlet['id'], 'all'>;
        const outletMeta = prev.outlets.find((o) => o.id === pOutletId);
        const ym = iso.slice(0, 7);
        const key = `${pOutletId}|${ym}`;
        const group = byOutletMonth.get(key) ?? { oId: pOutletId, ym, entries: [] };
        group.entries.push({
          id: `de-uta-${Date.now()}-${idx}`,
          date: iso,
          category: p.category ?? 'Operasional',
          amount: p.amount,
          note: `Pembayaran Utang ${p.creditorName} (${p.channelNote})`,
          outletId: pOutletId,
          outletName: outletMeta?.shortName ?? 'Toko',
        });
        byOutletMonth.set(key, group);
      });

      for (const { oId, ym, entries } of byOutletMonth.values()) {
        const sumBy = (c: string) =>
          entries.filter((e) => e.category === c).reduce((s, e) => s + e.amount, 0);
        const targetBooks = nextBooksByOutlet[oId] ?? createEmptyBooks();
        nextBooksByOutlet[oId] = upsertBookInList(targetBooks, ym, (book) => {
          const mergedEntries = [...entries, ...(book.dailyEntries ?? [])];
          const uniqueDays = new Set(mergedEntries.map((e) => e.date)).size;
          return {
            ...book,
            opex: book.opex + sumBy('Operasional'),
            hpp: book.hpp + sumBy('HPP'),
            aset: (book.aset ?? 0) + sumBy('Data Aset'),
            dailyEntries: mergedEntries,
            completenessLabel:
              book.mode === 'Harian' ? `${uniqueDays} Hari Tercatat` : 'Lengkap',
          };
        });
      }

      return {
        ...prev,
        transactions: [...newTrxEntries, ...prev.transactions],
        booksByOutlet: nextBooksByOutlet,
        syncedUtangPaymentIds: [
          ...(prev.syncedUtangPaymentIds ?? []),
          ...syncable.map((x) => x.p.id),
        ],
      };
    });

    recordMutation(`Sinkron ${syncable.length} pembayaran utang ke Buku Kas`);
    const monthsLabel =
      syncedMonths.length === 1
        ? formatMonthTitleFromYm(syncedMonths[0])
        : `${syncedMonths.length} bulan (${syncedMonths.map(formatMonthTitleFromYm).join(', ')})`;
    showToast(
      `${syncable.length} pembayaran utang (${formatIDR(totalAdded)}) berhasil disinkronkan ke Buku Kas ${monthsLabel}.` +
        (skippedCount > 0
          ? ` ${skippedCount} pembayaran di luar rentang 24 bulan belum disinkronkan.`
          : '')
    );
  };

  // Reset hanya untuk sesi demo lokal (akun demo bawaan, tanpa database). Untuk akun sungguhan
  // tombolnya disembunyikan karena reset akan mengganti seluruh pembukuan dengan data contoh,
  // dan di mode database data contoh itu ikut tersinkron ke server.
  const isDemoSession = isDemoMode || (!isServerMode() && state.userProfile.nik === INITIAL_USER_PROFILE.nik);

  const handleResetDemoData = () => {
    if (!isDemoSession) return;
    if (
      typeof window !== 'undefined' &&
      !window.confirm(
        'Kembalikan semua data ke contoh demo? Seluruh perubahan di browser ini akan hilang dan tidak bisa dipulihkan.'
      )
    ) {
      return;
    }
    if (!isDemoMode) localStorage.removeItem(STORAGE_KEY);
    setSelectedOutletId('all');
    setState(createDefaultState());
    showToast('Data demo berhasil dikembalikan ke kondisi awal.');
  };

  const activeBooks = useMemo(() => {
    if (selectedOutletId === 'all') {
      return aggregateOutletBooks(state.booksByOutlet);
    }
    return pruneBooksTo24Months(state.booksByOutlet[selectedOutletId] ?? createEmptyBooks());
  }, [selectedOutletId, state.booksByOutlet]);

  const activeUtangList = useMemo(() => {
    if (selectedOutletId === 'all') return state.utangList;
    return state.utangList.filter((u) => (u.outletId ?? 'tebet') === selectedOutletId);
  }, [selectedOutletId, state.utangList]);

  const activePiutangList = useMemo(() => {
    if (selectedOutletId === 'all') return state.piutangList;
    return state.piutangList.filter((p) => (p.outletId ?? 'tebet') === selectedOutletId);
  }, [selectedOutletId, state.piutangList]);

  const activePiutangReceipts = useMemo(() => {
    if (selectedOutletId === 'all') return state.piutangReceipts;
    return state.piutangReceipts.filter((r) => (r.outletId ?? 'tebet') === selectedOutletId);
  }, [selectedOutletId, state.piutangReceipts]);

  const activeUtangPayments = useMemo(() => {
    if (selectedOutletId === 'all') return state.utangPayments;
    return state.utangPayments.filter((p) => (p.outletId ?? 'tebet') === selectedOutletId);
  }, [selectedOutletId, state.utangPayments]);

  const lockedQuickOutlet = useMemo(() => {
    return state.outlets.find((o) => o.id === selectedOutletId) ?? state.outlets[0];
  }, [selectedOutletId, state.outlets]);

  const hasExplicitPeriod = Object.prototype.hasOwnProperty.call(
    state.periodSetupByOutlet,
    selectedOutletId
  );

  const currentPeriodSetup: PeriodSetupConfig | null = useMemo(() => {
    if (selectedOutletId === 'all') {
      return null;
    }
    if (hasExplicitPeriod) {
      return normalizePeriodSetupToCurrentMonth(
        state.periodSetupByOutlet[selectedOutletId],
        activeBooks
      );
    }
    return getSuggestedPeriodSetup(activeBooks);
  }, [hasExplicitPeriod, state.periodSetupByOutlet, selectedOutletId, activeBooks]);

  const transaksiBooks = useMemo(
    () => pruneBooksTo24Months(state.booksByOutlet[effectiveTransaksiOutletId] ?? createEmptyBooks()),
    [state.booksByOutlet, effectiveTransaksiOutletId]
  );

  const transaksiUtangList = useMemo(
    () => state.utangList.filter((u) => (u.outletId ?? 'tebet') === effectiveTransaksiOutletId),
    [state.utangList, effectiveTransaksiOutletId]
  );

  const transaksiPiutangList = useMemo(
    () => state.piutangList.filter((p) => (p.outletId ?? 'tebet') === effectiveTransaksiOutletId),
    [state.piutangList, effectiveTransaksiOutletId]
  );

  const hasExplicitTransaksiPeriod = Object.prototype.hasOwnProperty.call(
    state.periodSetupByOutlet,
    effectiveTransaksiOutletId
  );

  const transaksiPeriodSetup: PeriodSetupConfig | null = useMemo(() => {
    if (hasExplicitTransaksiPeriod) {
      return normalizePeriodSetupToCurrentMonth(
        state.periodSetupByOutlet[effectiveTransaksiOutletId],
        transaksiBooks
      );
    }
    return getSuggestedPeriodSetup(transaksiBooks);
  }, [hasExplicitTransaksiPeriod, state.periodSetupByOutlet, effectiveTransaksiOutletId, transaksiBooks]);

  const registeredNiks = useMemo(
    () => state.registeredAccounts.map((a) => a.nik),
    [state.registeredAccounts]
  );

  const combinedAllOutletsLatestLaba = useMemo(
    () => calculateCombinedLatestLaba(state.booksByOutlet),
    [state.booksByOutlet]
  );

  const readinessSummary = useMemo(() => {
    const isTransaksi = activeRoute === 'transaksi';
    return calculateFinancialReadiness(
      isTransaksi ? transaksiBooks : activeBooks,
      isTransaksi ? transaksiUtangList : activeUtangList,
      isTransaksi ? transaksiPiutangList : activePiutangList,
      isTransaksi ? transaksiPeriodSetup : currentPeriodSetup,
      !isTransaksi && selectedOutletId === 'all' ? combinedAllOutletsLatestLaba : undefined
    );
  }, [
    activeRoute,
    selectedOutletId,
    combinedAllOutletsLatestLaba,
    transaksiBooks,
    transaksiUtangList,
    transaksiPiutangList,
    transaksiPeriodSetup,
    activeBooks,
    activeUtangList,
    activePiutangList,
    currentPeriodSetup,
  ]);
  const currentMonthlyNet = readinessSummary.isKurEligible
    ? Math.max(0, readinessSummary.eligibleAvgNet)
    : Math.max(0, readinessSummary.latestLaba);

  const activeOmzetMetrics = useMemo(() => {
    // Basis rasio utang = rata-rata omzet per bulan dari bulan LENGKAP (maks. 3 bulan terakhir).
    // Bulan berjalan yang belum selesai tidak dipakai karena omzetnya baru sebagian.
    const currentYm = getCurrentYearMonth();
    const completePopulated = [...activeBooks]
      .filter((b) => bookHasData(b))
      .filter((b) => normalizeBookIdToYm(b.id) <= currentYm)
      .filter((b) => !getMonthProgress(b.id).isPartial)
      .sort((a, b) => normalizeBookIdToYm(a.id).localeCompare(normalizeBookIdToYm(b.id)))
      .slice(-3);
    const monthlyOmzet =
      completePopulated.length > 0
        ? Math.round(completePopulated.reduce((s, b) => s + b.omzet, 0) / completePopulated.length)
        : 0;
    const totalOmzet = activeBooks.reduce((s, b) => s + b.omzet, 0);
    return { monthlyOmzet, totalOmzet, completeMonthsCount: completePopulated.length };
  }, [activeBooks]);

  const unsyncedReceiptsCount = useMemo(() => {
    const syncedSet = new Set(state.syncedPiutangReceiptIds ?? []);
    return activePiutangReceipts.filter((r) => !syncedSet.has(r.id)).length;
  }, [activePiutangReceipts, state.syncedPiutangReceiptIds]);

  const unsyncedUtangPaymentsCount = useMemo(() => {
    const syncedSet = new Set(state.syncedUtangPaymentIds ?? []);
    return activeUtangPayments.filter((p) => !syncedSet.has(p.id)).length;
  }, [activeUtangPayments, state.syncedUtangPaymentIds]);

  const [notificationModalOpen, setNotificationModalOpen] = useState(false);
  const [openingUnseenNotifIds, setOpeningUnseenNotifIds] = useState<string[]>([]);
  const [todayDateKey, setTodayDateKey] = useState(() => getTodayIsoDate());

  useEffect(() => {
    const refreshDateKey = () => {
      const next = getTodayIsoDate();
      setTodayDateKey((prev) => (prev === next ? prev : next));
    };
    const timer = window.setInterval(refreshDateKey, 60_000);
    window.addEventListener('focus', refreshDateKey);
    return () => {
      window.clearInterval(timer);
      window.removeEventListener('focus', refreshDateKey);
    };
  }, []);

  const notificationSummary = useMemo(() => {
    const todayIso = todayDateKey;
    const seenSet = new Set(state.seenNotificationIds ?? []);
    const outletMap = new Map(state.outlets.map((o) => [o.id, o]));
    const allBookList = Object.values(state.booksByOutlet).flat();

    const hasEntryDatedToday = allBookList.some((book) =>
      (book.dailyEntries ?? []).some((entry) => entry.date === todayIso)
    );

    const lastInputMap = state.lastInputDateByOutlet ?? {};
    const hasLoggedInputToday = state.outlets.some((o) => lastInputMap[o.id] === todayIso);
    const hasTodayEntry = hasEntryDatedToday || hasLoggedInputToday;

    const activeUtangNotifs = state.utangList
      .filter((u) => {
        const remaining = Math.max(0, Number(u.totalAmount || 0) - Number(u.paidAmount || 0));
        return remaining > 0 && u.status !== 'paid';
      })
      .map((u) => {
        const outlet = outletMap.get(u.outletId ?? 'tebet');
        const branchName = outlet?.name ?? outlet?.shortName ?? 'Cabang Utama';
        const remaining = Math.max(0, Number(u.totalAmount || 0) - Number(u.paidAmount || 0));
        const reminder = getDebtReminderMeta(u.dueDate);
        const notifKey = `${u.id}::${reminder.stage}`;
        return {
          ...u,
          branchName,
          remaining,
          reminder,
          notifKey,
          dueInfo: formatDueCountdownLabel(u.dueDate, false, 'utang'),
          isUnseen: !seenSet.has(notifKey),
        };
      })
      .sort((a, b) => {
        const aTop = notificationModalOpen
          ? openingUnseenNotifIds.includes(a.notifKey)
          : a.isUnseen;
        const bTop = notificationModalOpen
          ? openingUnseenNotifIds.includes(b.notifKey)
          : b.isUnseen;
        if (aTop !== bTop) return aTop ? -1 : 1;
        return a.reminder.days - b.reminder.days;
      });

    const activePiutangNotifs = state.piutangList
      .filter((p) => {
        const remaining = Math.max(0, Number(p.totalAmount || 0) - Number(p.paidAmount || 0));
        return remaining > 0 && p.status !== 'paid';
      })
      .map((p) => {
        const outlet = outletMap.get(p.outletId ?? 'tebet');
        const branchName = outlet?.name ?? outlet?.shortName ?? 'Cabang Utama';
        const remaining = Math.max(0, Number(p.totalAmount || 0) - Number(p.paidAmount || 0));
        const reminder = getDebtReminderMeta(p.dueDate);
        const notifKey = `${p.id}::${reminder.stage}`;
        return {
          ...p,
          branchName,
          remaining,
          reminder,
          notifKey,
          dueInfo: formatDueCountdownLabel(p.dueDate, false, 'piutang'),
          isUnseen: !seenSet.has(notifKey),
        };
      })
      .sort((a, b) => {
        const aTop = notificationModalOpen
          ? openingUnseenNotifIds.includes(a.notifKey)
          : a.isUnseen;
        const bTop = notificationModalOpen
          ? openingUnseenNotifIds.includes(b.notifKey)
          : b.isUnseen;
        if (aTop !== bTop) return aTop ? -1 : 1;
        return a.reminder.days - b.reminder.days;
      });

    const allDebtNotifs = [...activeUtangNotifs, ...activePiutangNotifs];
    const overdueCount = allDebtNotifs.filter((item) => item.reminder.days <= 0).length;
    const dueSoon14Count = allDebtNotifs.filter(
      (item) => item.reminder.days > 0 && item.reminder.days <= 14
    ).length;

    const badgeCount = activeUtangNotifs.length + activePiutangNotifs.length;
    const unseenCount =
      activeUtangNotifs.filter((u) => u.isUnseen).length +
      activePiutangNotifs.filter((p) => p.isUnseen).length;

    return {
      todayIso,
      hasTodayEntry,
      activeUtangNotifs,
      activePiutangNotifs,
      overdueCount,
      dueSoon14Count,
      badgeCount,
      unseenCount,
    };
  }, [
    todayDateKey,
    state.booksByOutlet,
    state.lastInputDateByOutlet,
    state.outlets,
    state.utangList,
    state.piutangList,
    state.seenNotificationIds,
    notificationModalOpen,
    openingUnseenNotifIds,
  ]);

  const openingUnseenNotifSet = useMemo(
    () => new Set(openingUnseenNotifIds),
    [openingUnseenNotifIds]
  );

  const handleOpenNotifications = () => {
    const unseenKeys = [
      ...notificationSummary.activePiutangNotifs
        .filter((p) => p.isUnseen)
        .map((p) => p.notifKey),
      ...notificationSummary.activeUtangNotifs
        .filter((u) => u.isUnseen)
        .map((u) => u.notifKey),
    ];
    const activeItemIds = new Set([
      ...notificationSummary.activeUtangNotifs.map((u) => u.id),
      ...notificationSummary.activePiutangNotifs.map((p) => p.id),
    ]);
    const visibleKeys = [
      ...notificationSummary.activePiutangNotifs.map((p) => p.notifKey),
      ...notificationSummary.activeUtangNotifs.map((u) => u.notifKey),
    ];

    setOpeningUnseenNotifIds(unseenKeys);
    setState((prev) => {
      const merged = new Set([
        ...(prev.seenNotificationIds ?? []).filter((seenKey) => {
          if (!seenKey.includes('::')) return false;
          const baseId = seenKey.split('::')[0];
          return activeItemIds.has(baseId);
        }),
        ...visibleKeys,
      ]);
      return {
        ...prev,
        seenNotificationIds: Array.from(merged),
      };
    });
    setNotificationModalOpen(true);
  };

  const handleCloseNotifications = useCallback(() => {
    setOpeningUnseenNotifIds([]);
    setNotificationModalOpen(false);
  }, []);

  useEffect(() => {
    if (!notificationModalOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') handleCloseNotifications();
    };
    document.addEventListener('keydown', onKeyDown);
    return () => document.removeEventListener('keydown', onKeyDown);
  }, [notificationModalOpen, handleCloseNotifications]);

  const handleSplashFinish = useCallback(() => {
    setSplashLogoStage('ready');
    setShowSplash(false);
  }, []);

  return (
    <div className="min-h-screen flex flex-col text-[#0E234E]">
      {showSplash && (
        <SplashIntro
          onPhaseChange={setSplashLogoStage}
          onFinish={handleSplashFinish}
        />
      )}

      <Navbar
        isLoggedIn={isLoggedIn}
        userProfile={state.userProfile}
        outletsCount={state.outlets.length}
        logoStage={showSplash ? splashLogoStage : 'ready'}
        activeRoute={activeRoute}
        activeBerandaSection={activeBerandaSection}
        activeLandingSection={activeLandingSection}
        onSelectBerandaSection={handleSelectBerandaSection}
        onSelectLandingSection={handleSelectLandingSection}
        isOnline={isOnline}
        isSyncing={isSyncing}
        pendingSyncCount={isDemoMode ? 0 : pendingCount}
        lastSyncedAt={isDemoMode ? null : lastSyncedAt}
        notificationCount={notificationSummary.unseenCount}
        onSyncNow={() => void syncNow()}
        onOpenOfflineNotice={handleOpenOfflineNotice}
        onOpenNotifications={handleOpenNotifications}
        onOpenAuth={(mode) => setAuthModal({ open: true, mode })}
        onOpenProfile={(tab) => setProfileModal({ open: true, tab })}
        onLogout={handleLogout}
      />

      <main className="flex-1 pt-20">
        {isDemoMode && isLoggedIn && (
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-3">
            <div
              role="status"
              className="rounded-2xl bg-[#EFF6FF] border border-[#BFDBFE] px-4 py-2.5 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5"
            >
              <div className="flex items-center gap-2.5 min-w-0">
                <div className="w-8 h-8 rounded-xl bg-[#1E40AF] text-white flex items-center justify-center shrink-0">
                  <Eye className="w-4 h-4" />
                </div>
                <p className="text-xs text-[#0E234E] leading-snug">
                  <strong>Mode Demo Interaktif:</strong> Anda melihat data usaha contoh (3+ bulan kas, HPP, utang-piutang, &amp; simulasi KUR). Perubahan tidak dikirim ke server.
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={() => {
                    handleLogout();
                    setAuthModal({ open: true, mode: 'register' });
                  }}
                  className="px-3 py-1.5 rounded-lg bg-[#1E40AF] hover:bg-[#1E3A8A] text-white text-xs font-bold cursor-pointer"
                >
                  Daftar Akun Asli
                </button>
                <button
                  type="button"
                  onClick={handleLogout}
                  className="px-3 py-1.5 rounded-lg bg-white hover:bg-slate-100 text-slate-700 border border-slate-200 text-xs font-semibold cursor-pointer"
                >
                  Keluar Demo
                </button>
              </div>
            </div>
          </div>
        )}

        {isServerMode() && !isDemoMode && isLoggedIn && (serverSaveStatus === 'error' || serverSaveStatus === 'conflict') && (
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-3">
            <div
              role="alert"
              className={`rounded-2xl bg-white px-4 py-3 shadow-xs flex flex-col sm:flex-row sm:items-center justify-between gap-3 border ${
                serverSaveStatus === 'conflict' ? 'border-amber-300' : 'border-rose-200'
              }`}
            >
              <div className="flex items-start gap-3 min-w-0">
                <div
                  className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 border ${
                    serverSaveStatus === 'conflict'
                      ? 'bg-amber-50 text-amber-700 border-amber-200'
                      : 'bg-rose-50 text-rose-600 border-rose-200'
                  }`}
                >
                  <AlertTriangle className="w-4 h-4" />
                </div>
                <div className="min-w-0">
                  <div className="text-xs sm:text-sm font-bold text-[#0E234E]">
                    {serverSaveStatus === 'conflict'
                      ? 'Data di Server Lebih Baru (Perubahan Perangkat Lain)'
                      : 'Penyimpanan ke Server Gagal'}
                  </div>
                  <p className="text-[11px] sm:text-xs text-slate-600 mt-0.5 leading-relaxed">
                    {serverSaveError ||
                      'Perubahan terbaru belum tersimpan ke server. Periksa koneksi Anda lalu coba lagi.'}
                  </p>
                </div>
              </div>
              <div className="flex flex-wrap items-center gap-2 shrink-0">
                {serverSaveStatus === 'conflict' ? (
                  <>
                    <button
                      type="button"
                      onClick={handlePullLatestFromServer}
                      className="px-3 py-1.5 rounded-lg bg-[#1E40AF] hover:bg-[#1E3A8A] text-white text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
                    >
                      <RefreshCw className="w-3.5 h-3.5" />
                      <span>Ambil Data Server</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => pushToServer(false, true)}
                      className="px-3 py-1.5 rounded-lg bg-white hover:bg-amber-50 text-amber-800 border border-amber-300 text-xs font-semibold cursor-pointer"
                    >
                      Timpa dengan Data Ini
                    </button>
                  </>
                ) : (
                  <button
                    type="button"
                    onClick={() => {
                      unsyncedRef.current = true;
                      pushToServer();
                    }}
                    className="px-3 py-1.5 rounded-lg bg-[#1E40AF] hover:bg-[#1E3A8A] text-white text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
                  >
                    <RefreshCw className="w-3.5 h-3.5" />
                    <span>Coba Simpan Lagi</span>
                  </button>
                )}
              </div>
            </div>
          </div>
        )}

        {!isOnline && !offlineNoticeDismissed && (
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-3">
            <div
              role="alert"
              className="rounded-2xl bg-white border border-rose-200 px-4 py-3 shadow-xs flex items-center justify-between gap-3"
            >
              <div className="flex items-center gap-3 min-w-0">
                <div className="relative w-9 h-9 rounded-xl bg-red-500/15 text-red-600 border border-red-200 flex items-center justify-center shrink-0">
                  <WifiOff className="w-4 h-4 text-red-600 kredika-wifi-offline-blink" />
                  <span
                    aria-hidden="true"
                    className="absolute bottom-0.5 right-0.5 flex h-2.5 w-2.5 kredika-offline-blink"
                  >
                    <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-red-500 opacity-90" />
                    <span className="relative inline-flex rounded-full h-2.5 w-2.5 bg-red-600 ring-2 ring-white" />
                  </span>
                </div>
                <div className="min-w-0">
                  <div className="text-xs sm:text-sm font-bold text-[#0E234E]">
                    Koneksi Internet Terputus (Mode Offline)
                  </div>
                  <p className="text-[11px] sm:text-xs text-slate-600">
                    Anda sedang tidak terhubung ke internet. Data yang diisi tetap tersimpan lokal dan akan tersinkron otomatis saat koneksi kembali.
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setOfflineNoticeDismissed(true)}
                aria-label="Tutup peringatan offline"
                className="w-8 h-8 rounded-lg text-slate-400 hover:text-[#0E234E] hover:bg-slate-100 flex items-center justify-center shrink-0 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          </div>
        )}

        {!isLoggedIn ? (
          <div key="landing" className="kredika-page-fade-in">
            <LandingView
              onOpenAuth={(mode) => setAuthModal({ open: true, mode })}
              onEnterDemo={handleEnterDemoMode}
              onOpenSimulator={(tab) => setSimulatorModal({ open: true, tab })}
              onShowToast={showToast}
            />
          </div>
        ) : (
          <div key={activeRoute} className="kredika-page-fade-in">
            <Suspense
              fallback={
                <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-16 text-center text-xs font-semibold text-slate-500">
                  Memuat halaman pembukuan...
                </div>
              }
            >
              {activeRoute === 'beranda' && (
                <BerandaView
                  userProfile={state.userProfile}
                  outlets={state.outlets}
                  selectedOutletId={selectedOutletId}
                  onSelectOutlet={setSelectedOutletId}
                  books={activeBooks}
                  booksByOutlet={state.booksByOutlet}
                  periodSetupByOutlet={state.periodSetupByOutlet}
                  periodSetup={currentPeriodSetup}
                  combinedLatestLaba={
                    selectedOutletId === 'all' ? combinedAllOutletsLatestLaba : undefined
                  }
                  utangList={activeUtangList}
                  piutangList={activePiutangList}
                  allUtangList={state.utangList}
                  allPiutangList={state.piutangList}
                  onAddOutlet={handleAddOutlet}
                  onNavigate={handleNavigate}
                  onOpenSimulator={(tab) => setSimulatorModal({ open: true, tab })}
                  onShowToast={showToast}
                />
              )}

              {activeRoute === 'transaksi' && (
                <TransaksiView
                  outlets={state.outlets}
                  selectedOutletId={effectiveTransaksiOutletId}
                  onSelectOutlet={setSelectedOutletId}
                  books={transaksiBooks}
                  periodSetup={transaksiPeriodSetup}
                  onUpdatePeriodSetup={handleUpdatePeriodSetup}
                  onApplyPeriodAndClear={handleApplyPeriodAndClear}
                  utangList={transaksiUtangList}
                  piutangList={transaksiPiutangList}
                  onUpdateBook={handleUpdateBook}
                  onNavigate={handleNavigate}
                  onOpenQuickTransaction={() => setQuickTrxOpen(true)}
                  onOpenReportPreview={() => setReportModalOpen(true)}
                  onOpenSimulator={(tab) => setSimulatorModal({ open: true, tab })}
                  onShowToast={showToast}
                />
              )}

              {activeRoute === 'piutang' && (
                <PiutangView
                  outlets={state.outlets}
                  selectedOutletId={selectedOutletId}
                  onSelectOutlet={setSelectedOutletId}
                  items={activePiutangList}
                  receipts={activePiutangReceipts}
                  books={activeBooks}
                  syncedReceiptIds={state.syncedPiutangReceiptIds ?? []}
                  businessName={state.userProfile.businessName}
                  unsyncedReceiptsCount={unsyncedReceiptsCount}
                  onSyncToCashBook={handleSyncPiutangToCashBook}
                  onUpdateDueDate={handleUpdatePiutangDueDate}
                  onRecordPayment={handleRecordPiutangPayment}
                  onAddPiutang={handleAddPiutang}
                  onNavigate={handleNavigate}
                  onOpenReportPreview={() => setReportModalOpen(true)}
                  onShowToast={showToast}
                />
              )}

              {activeRoute === 'utang' && (
                <UtangView
                  outlets={state.outlets}
                  selectedOutletId={selectedOutletId}
                  onSelectOutlet={setSelectedOutletId}
                  items={activeUtangList}
                  payments={activeUtangPayments}
                  books={activeBooks}
                  syncedPaymentIds={state.syncedUtangPaymentIds ?? []}
                  unsyncedPaymentsCount={unsyncedUtangPaymentsCount}
                  onSyncToCashBook={handleSyncUtangToCashBook}
                  monthlyOmzet={activeOmzetMetrics.monthlyOmzet}
                  totalOmzet={activeOmzetMetrics.totalOmzet}
                  completeMonthsCount={activeOmzetMetrics.completeMonthsCount}
                  monthlyNetProfit={currentMonthlyNet}
                  ownerEmail={state.userProfile.email}
                  onOpenSimulator={(tab) => setSimulatorModal({ open: true, tab })}
                  onUpdateDueDate={handleUpdateUtangDueDate}
                  onRecordPayment={handleRecordUtangPayment}
                  onAddUtang={handleAddUtang}
                  onNavigate={handleNavigate}
                  onOpenReportPreview={() => setReportModalOpen(true)}
                  onShowToast={showToast}
                />
              )}

              {activeRoute === 'tentang' && (
                <LandingView
                  onOpenAuth={(mode) => setAuthModal({ open: true, mode })}
                  onOpenSimulator={(tab) => setSimulatorModal({ open: true, tab })}
                  onShowToast={showToast}
                />
              )}
            </Suspense>
          </div>
        )}
      </main>

      <Footer
        isLoggedIn={isLoggedIn}
        onNavigate={handleNavigate}
        onOpenSimulator={(tab) => setSimulatorModal({ open: true, tab })}
        onOpenReportPreview={() => setReportModalOpen(true)}
        onOpenAuth={(mode) => setAuthModal({ open: true, mode })}
        onShowToast={showToast}
        onResetDemoData={isDemoSession ? handleResetDemoData : undefined}
      />

      <Suspense fallback={null}>
        {authModal.open && (
          <AuthModal
            key={`${authModal.mode}-${authModal.open}-${authModal.prefillEmail ?? ''}`}
            open={authModal.open}
            initialMode={authModal.mode}
            initialEmail={authModal.prefillEmail}
            initialNotice={authModal.notice}
            registeredNiks={registeredNiks}
            registeredAccounts={state.registeredAccounts}
            onClose={() =>
              setAuthModal((prev) => ({ ...prev, open: false, prefillEmail: undefined, notice: null }))
            }
            onSuccess={handleAuthSuccess}
            onResetPassword={handleResetPassword}
            onEnterDemo={handleEnterDemoMode}
          />
        )}

        {profileModal.open && (
          <ProfileModal
            open={profileModal.open}
            initialTab={profileModal.tab}
            profile={state.userProfile}
            outlets={state.outlets}
            selectedOutletId={selectedOutletId}
            booksByOutlet={state.booksByOutlet}
            isOnline={isOnline}
            isSyncing={isSyncing}
            isDemoMode={isDemoMode}
            pendingSyncCount={isDemoMode ? 0 : pendingCount}
            onSyncNow={() => void syncNow()}
            onClose={() => setProfileModal((prev) => ({ ...prev, open: false }))}
            onSaveProfile={handleSaveProfile}
            onSelectOutlet={(id) => {
              setSelectedOutletId(id);
              const target = state.outlets.find((o) => o.id === id);
              if (target) showToast(`Menampilkan data untuk ${target.name}.`);
            }}
            onAddOutlet={handleAddOutlet}
            onUpdateOutletAddress={handleUpdateOutletAddress}
            onDeleteOutlet={handleDeleteOutlet}
            onChangePassword={handleChangePassword}
            onDeleteAccount={handleDeleteAccount}
            onLogout={handleLogout}
          />
        )}

        {quickTrxOpen && (
          <QuickTransactionModal
            open={quickTrxOpen}
            lockedOutlet={lockedQuickOutlet}
            books={activeRoute === 'transaksi' ? transaksiBooks : activeBooks}
            currentPeriodSetup={activeRoute === 'transaksi' ? transaksiPeriodSetup : currentPeriodSetup}
            onApplyPeriodOnly={handleApplyPeriodOnly}
            prefill={quickTrxPrefill}
            onClose={() => {
              setQuickTrxOpen(false);
              setQuickTrxPrefill(null);
            }}
            onSubmit={handleAddQuickTransaction}
          />
        )}

        {reportModalOpen && (
          <ReportPreviewModal
            open={reportModalOpen}
            outlets={state.outlets}
            initialOutletId={activeRoute === 'transaksi' ? effectiveTransaksiOutletId : selectedOutletId}
            booksByOutlet={state.booksByOutlet}
            periodSetupByOutlet={state.periodSetupByOutlet}
            allUtangList={state.utangList}
            allPiutangList={state.piutangList}
            allPiutangReceipts={state.piutangReceipts}
            userProfile={state.userProfile}
            onClose={() => setReportModalOpen(false)}
            onShowToast={showToast}
          />
        )}

        {simulatorModal.open && (simulatorModal.tab === 'kur' || simulatorModal.tab === 'kur-syarat') && (
          <KurSimulatorModal
            key={`kur-${simulatorModal.open}-${simulatorModal.tab}`}
            open={simulatorModal.open && (simulatorModal.tab === 'kur' || simulatorModal.tab === 'kur-syarat')}
            monthlyNetProfit={currentMonthlyNet}
            monthlyAvgOmzet={readinessSummary.eligibleAvgOmzet}
            existingMonthlyDebt={readinessSummary.existingMonthlyDebt}
            populatedMonthsCount={
              (activeRoute === 'transaksi' ? transaksiBooks : activeBooks).filter((b) => bookHasData(b)).length
            }
            consecutiveTrailingMonths={readinessSummary.consecutiveTrailingActiveMonths}
            isKurEligible={readinessSummary.isKurEligible}
            maxSafePlafon={readinessSummary.maxPlafon}
            kurReasonMessage={readinessSummary.kurReasonMessage}
            activeOutletName={
              activeRoute === 'transaksi'
                ? (state.outlets.find((o) => o.id === effectiveTransaksiOutletId)?.name ?? undefined)
                : selectedOutletId === 'all'
                  ? 'Semua Toko'
                  : (state.outlets.find((o) => o.id === selectedOutletId)?.name ?? undefined)
            }
            activeUtangCount={
              (activeRoute === 'transaksi' ? transaksiUtangList : activeUtangList).filter(
                (u) => u.totalAmount - u.paidAmount > 0 && u.status !== 'paid'
              ).length
            }
            isLoggedIn={isLoggedIn}
            initialView={simulatorModal.tab === 'kur-syarat' ? 'syarat' : 'simulator'}
            userProfile={state.userProfile}
            onClose={() => setSimulatorModal((prev) => ({ ...prev, open: false }))}
            onShowToast={showToast}
          />
        )}

        {simulatorModal.open && simulatorModal.tab === 'hpp' && (
          <HppCalculatorModal
            key={`hpp-${simulatorModal.open}`}
            open={simulatorModal.open && simulatorModal.tab === 'hpp'}
            onClose={() => setSimulatorModal((prev) => ({ ...prev, open: false }))}
            onUseInTransaction={(amount, title) => {
              setSimulatorModal((prev) => ({ ...prev, open: false }));
              setQuickTrxPrefill({ type: 'HPP', amount, title });
              setQuickTrxOpen(true);
            }}
          />
        )}
      </Suspense>

      <OfflineSyncBanner
        isOnline={isOnline}
        isSyncing={isSyncing}
        pendingCount={isDemoMode ? 0 : pendingCount}
        onSyncNow={() => void syncNow()}
      />

      {/* Global Notification & Pengingat Harian Modal */}
      {isLoggedIn && notificationModalOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#0E234E]/60 backdrop-blur-xs"
          role="dialog"
          aria-modal="true"
          aria-label="Pusat Notifikasi & Pengingat Harian"
          onClick={handleCloseNotifications}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-xl max-h-[88vh] bg-white rounded-2xl shadow-[0_24px_60px_-15px_rgba(14,35,78,0.42)] border-0 overflow-hidden flex flex-col"
          >
            <div className="relative overflow-hidden px-5 py-4 bg-[linear-gradient(135deg,#0E234E_0%,#153370_55%,#1E40AF_100%)] text-white flex items-start justify-between gap-3 shrink-0">
              <AnimatedBlueBackdrop density="header" />
              <div className="relative z-10 flex items-start gap-3">
                <div className="w-9 h-9 rounded-xl bg-white/15 flex items-center justify-center shrink-0 text-[#93C5FD]">
                  <Bell className="w-5 h-5" />
                </div>
                <div>
                  <div className="text-[11px] font-semibold text-[#93C5FD] uppercase tracking-wider">
                    Pengingat Seluruh Cabang ({state.outlets.length} Cabang)
                  </div>
                  <h3 className="text-base sm:text-lg font-bold leading-snug">
                    Notifikasi Operasional Usaha
                  </h3>
                </div>
              </div>
              <button
                type="button"
                onClick={handleCloseNotifications}
                aria-label="Tutup notifikasi"
                className="relative z-10 w-8 h-8 rounded-lg bg-white/10 hover:bg-white/20 text-white flex items-center justify-center shrink-0 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-5 space-y-4 overflow-y-auto flex-1">
              {/* Pengingat Input Harian (hanya tampil jika hari ini belum diisi) */}
              {!notificationSummary.hasTodayEntry && (
                <div className="p-3.5 rounded-xl border bg-amber-50 border-amber-200 space-y-2">
                  <div className="flex items-start gap-2.5">
                    <div className="w-8 h-8 rounded-lg flex items-center justify-center shrink-0 bg-amber-100 text-amber-700">
                      <CalendarClock className="w-4 h-4" />
                    </div>
                    <div>
                      <div className="text-xs font-bold text-[#0E234E]">
                        Masukkan Transaksi Hari Ini
                      </div>
                      <p className="text-[11px] text-slate-600 mt-0.5 leading-relaxed">
                        Belum ada transaksi pada tanggal {formatShortIndonesianDate(notificationSummary.todayIso)}. Catat pemasukan atau pengeluaran agar arus kas harian tidak terlewat.
                      </p>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      handleCloseNotifications();
                      handleNavigate('transaksi');
                    }}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#1E40AF] hover:bg-[#1E3A8A] text-white text-xs font-bold cursor-pointer"
                  >
                    <span>Masukkan Transaksi Hari Ini</span>
                    <ArrowRight className="w-3.5 h-3.5" />
                  </button>
                </div>
              )}

              {/* Ringkasan Pengingat Jatuh Tempo (H-14, H-7, H-3 & Lewat Tempo) */}
              {(notificationSummary.overdueCount > 0 || notificationSummary.dueSoon14Count > 0) && (
                <div className="p-3.5 rounded-xl border border-blue-200 bg-[#EFF6FF]/75 flex items-start gap-2.5">
                  <div className="w-8 h-8 rounded-lg bg-[#1E40AF]/10 text-[#1E40AF] flex items-center justify-center shrink-0">
                    <Bell className="w-4 h-4" />
                  </div>
                  <div className="text-[11px] text-[#0E234E] leading-relaxed">
                    <div className="font-bold">Pengingat Jatuh Tempo Otomatis (14, 7, &amp; 3 Hari Lagi)</div>
                    <div className="text-slate-600 mt-0.5">
                      {notificationSummary.overdueCount > 0 && (
                        <span className="font-semibold text-rose-700">
                          {notificationSummary.overdueCount} sudah jatuh tempo / hari ini
                        </span>
                      )}
                      {notificationSummary.overdueCount > 0 && notificationSummary.dueSoon14Count > 0 && ' · '}
                      {notificationSummary.dueSoon14Count > 0 && (
                        <span>
                          {notificationSummary.dueSoon14Count} pengingat jatuh tempo dalam 14 hari ke depan
                        </span>
                      )}
                    </div>
                  </div>
                </div>
              )}

              {/* Pembaruan Piutang Pelanggan (Semua Cabang) */}
              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <h4 className="text-xs font-bold uppercase tracking-wider text-slate-500">
                    Piutang Pelanggan Aktif ({notificationSummary.activePiutangNotifs.length})
                  </h4>
                  <button
                    type="button"
                    onClick={() => {
                      handleCloseNotifications();
                      setSelectedOutletId('all');
                      handleNavigate('piutang');
                    }}
                    className="text-xs font-bold text-[#1E40AF] hover:underline cursor-pointer"
                  >
                    Kelola Piutang
                  </button>
                </div>

                {notificationSummary.activePiutangNotifs.length === 0 ? (
                  <div className="p-3 rounded-xl bg-white border border-slate-200/80 text-xs text-slate-500">
                    Tidak ada tagihan piutang pelanggan yang menunggu pelunasan.
                  </div>
                ) : (
                  <div className="space-y-2">
                    {notificationSummary.activePiutangNotifs.map((item) => {
                      const isNewNotif = openingUnseenNotifSet.has(item.notifKey);
                      const isCriticalDue = item.reminder.days <= 3;
                      return (
                        <button
                          key={item.id}
                          type="button"
                          onClick={() => {
                            handleCloseNotifications();
                            if (selectedOutletId !== 'all' && item.outletId) {
                              setSelectedOutletId(item.outletId);
                            }
                            handleNavigate('piutang');
                          }}
                          className={`w-full text-left p-3 rounded-xl border flex items-center justify-between gap-3 transition-colors cursor-pointer ${
                            isNewNotif
                              ? 'kredika-notif-new-pulse border-[#93C5FD]'
                              : 'bg-white hover:bg-slate-50 border-slate-200/80'
                          }`}
                        >
                          <div className="min-w-0 space-y-0.5">
                            <div className="flex items-center gap-2">
                              <span
                                className={`text-xs font-bold truncate ${
                                  isNewNotif ? 'kredika-notif-text-pulse' : 'text-[#0E234E]'
                                }`}
                              >
                                {item.customerName}
                              </span>
                              {isNewNotif && (
                                <span className="inline-flex items-center gap-1 text-[10px] font-bold shrink-0 kredika-notif-text-pulse">
                                  <span className="w-1.5 h-1.5 rounded-full bg-[#2563EB]" />
                                  {item.reminder.badgeLabel === 'Baru'
                                    ? 'Baru'
                                    : `Baru · ${item.reminder.badgeLabel}`}
                                </span>
                              )}
                            </div>
                            <div
                              className={`text-[11px] font-semibold truncate ${
                                isNewNotif ? 'kredika-notif-text-pulse' : 'text-[#1E40AF]'
                              }`}
                            >
                              {item.branchName} · Piutang: {item.description}
                            </div>
                            <div
                              className={`text-[11px] truncate ${
                                isNewNotif
                                  ? 'kredika-notif-text-pulse opacity-90'
                                  : item.reminder.days < 0
                                    ? 'text-rose-700 font-semibold'
                                    : isCriticalDue
                                      ? 'text-amber-700 font-semibold'
                                      : 'text-slate-500'
                              }`}
                            >
                              {item.invoiceNo} · {item.reminder.reminderText}
                            </div>
                          </div>
                          <span className="text-xs font-extrabold text-[#00875A] tabular-nums shrink-0">
                            {formatIDR(item.remaining)}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                )}
              </div>

              {/* Pembaruan Utang Usaha (Semua Cabang) */}
              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <h4 className="text-xs font-bold uppercase tracking-wider text-slate-500">
                    Utang Usaha Aktif ({notificationSummary.activeUtangNotifs.length})
                  </h4>
                  <button
                    type="button"
                    onClick={() => {
                      handleCloseNotifications();
                      setSelectedOutletId('all');
                      handleNavigate('utang');
                    }}
                    className="text-xs font-bold text-[#1E40AF] hover:underline cursor-pointer"
                  >
                    Kelola Utang
                  </button>
                </div>

                {notificationSummary.activeUtangNotifs.length === 0 ? (
                  <div className="p-3 rounded-xl bg-white border border-slate-200/80 text-xs text-slate-500">
                    Belum ada kewajiban utang usaha aktif yang tercatat.
                  </div>
                ) : (
                  <div className="space-y-2">
                    {notificationSummary.activeUtangNotifs.map((item) => {
                      const isNewNotif = openingUnseenNotifSet.has(item.notifKey);
                      const isCriticalDue = item.reminder.days <= 3;
                      return (
                        <button
                          key={item.id}
                          type="button"
                          onClick={() => {
                            handleCloseNotifications();
                            if (selectedOutletId !== 'all' && item.outletId) {
                              setSelectedOutletId(item.outletId);
                            }
                            handleNavigate('utang');
                          }}
                          className={`w-full text-left p-3 rounded-xl border flex items-center justify-between gap-3 transition-colors cursor-pointer ${
                            isNewNotif
                              ? 'kredika-notif-new-pulse border-[#93C5FD]'
                              : 'bg-white hover:bg-slate-50 border-slate-200/80'
                          }`}
                        >
                          <div className="min-w-0 space-y-0.5">
                            <div className="flex items-center gap-2">
                              <span
                                className={`text-xs font-bold truncate ${
                                  isNewNotif ? 'kredika-notif-text-pulse' : 'text-[#0E234E]'
                                }`}
                              >
                                {item.creditorName}
                              </span>
                              {isNewNotif && (
                                <span className="inline-flex items-center gap-1 text-[10px] font-bold shrink-0 kredika-notif-text-pulse">
                                  <span className="w-1.5 h-1.5 rounded-full bg-[#2563EB]" />
                                  {item.reminder.badgeLabel === 'Baru'
                                    ? 'Baru'
                                    : `Baru · ${item.reminder.badgeLabel}`}
                                </span>
                              )}
                            </div>
                            <div
                              className={`text-[11px] font-semibold truncate ${
                                isNewNotif ? 'kredika-notif-text-pulse' : 'text-orange-700'
                              }`}
                            >
                              {item.branchName} · Utang: {item.description}
                            </div>
                            <div
                              className={`text-[11px] truncate ${
                                isNewNotif
                                  ? 'kredika-notif-text-pulse opacity-90'
                                  : item.reminder.days < 0
                                    ? 'text-rose-700 font-semibold'
                                    : isCriticalDue
                                      ? 'text-amber-700 font-semibold'
                                      : 'text-slate-500'
                              }`}
                            >
                              {item.invoiceNo} · {item.reminder.reminderText}
                            </div>
                          </div>
                          <span className="text-xs font-extrabold text-orange-600 tabular-nums shrink-0">
                            {formatIDR(item.remaining)}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                )}
              </div>
            </div>

            <div className="px-5 py-3 bg-slate-50 border-t border-slate-200 flex items-center justify-end shrink-0">
              <button
                type="button"
                onClick={handleCloseNotifications}
                className="px-4 py-2 rounded-xl bg-[#0E234E] hover:bg-[#1E40AF] text-white text-xs font-bold cursor-pointer"
              >
                Tutup
              </button>
            </div>
          </div>
        </div>
      )}

      {toastMessage && (
        <div
          role="status"
          className="fixed bottom-6 right-6 z-50 bg-[#0E234E] text-white px-4 py-3 rounded-xl shadow-lg flex items-center gap-2.5 text-sm font-medium max-w-md border border-blue-400/25"
        >
          <CheckCircle2 className="w-4 h-4 text-[#93C5FD] shrink-0" />
          <span>{toastMessage}</span>
        </div>
      )}
    </div>
  );
}
