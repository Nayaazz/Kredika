import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  ArrowRight,
  Calendar,
  CalendarDays,
  CheckCircle2,
  CheckSquare,
  ChevronLeft,
  ChevronRight,
  FileText,
  Home,
  Layers,
  Lock,
  Pencil,
  Plus,
  RotateCcw,
  ShieldCheck,
  ShoppingCart,
  Square,
  Trash2,
  TrendingUp,
  Wallet,
  X,
} from 'lucide-react';
import { AnimatedBlueBackdrop } from '../components/AnimatedBlueBackdrop';
import { BlueFrameParticles } from '../components/BlueFrameParticles';
import { MonthSpanStepper } from '../components/MonthSpanStepper';
import {
  bookHasData,
  buildBulkEntriesForBook,
  calculateFinancialReadiness,
  clampMonthSpan,
  createEmptyBookForYm,
  formatIDR,
  formatInputDots,
  formatMonthTitleFromYm,
  formatShortIDR,
  formatShortIndonesianDate,
  getCurrentYearMonth,
  getDefaultRecapDateForBook,
  getMonthDateBounds,
  getMonthRange,
  getTodayIsoDate,
  INDONESIAN_MONTHS,
  normalizeBookIdToYm,
  parseDigits,
  parseYearMonth,
  syncDateToYm,
  formatDec,
  getMonthProgress,
  getTotalDaysInYms,
} from '../data/mockData';
import {
  DailyBookEntry,
  MonthlyBook,
  Outlet,
  PageRoute,
  PeriodSetupConfig,
  PiutangItem,
  TransactionCategory,
  UtangItem,
} from '../types';

interface TransaksiViewProps {
  outlets: Outlet[];
  selectedOutletId: string;
  onSelectOutlet: (id: string) => void;
  books: MonthlyBook[];
  periodSetup: PeriodSetupConfig | null;
  onUpdatePeriodSetup: (setup: PeriodSetupConfig | null) => void;
  onApplyPeriodAndClear?: (setup: PeriodSetupConfig | null, clearTarget: string[] | 'ALL') => void;
  utangList: UtangItem[];
  piutangList: PiutangItem[];
  onUpdateBook: (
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
  ) => void;
  onNavigate: (route: PageRoute) => void;
  onOpenQuickTransaction?: () => void;
  onOpenReportPreview?: () => void;
  onOpenSimulator: (tab: 'kur' | 'hpp') => void;
  onShowToast: (message: string) => void;
}

const DAILY_CATEGORIES: {
  id: TransactionCategory;
  label: string;
  shortLabel: string;
  badgeClass: string;
  activeBtnClass: string;
  dotClass: string;
  cellChipClass: string;
  defaultNote: string;
}[] = [
  {
    id: 'Pemasukan',
    label: 'Pemasukan (+)',
    shortLabel: 'Pemasukan (+)',
    badgeClass: 'bg-emerald-50 text-[#00875A] border-emerald-200',
    activeBtnClass: 'bg-[#00875A] text-white border-[#00875A]',
    dotClass: 'bg-[#00875A]',
    cellChipClass: 'bg-emerald-100/90 text-[#00875A]',
    defaultNote: 'Penjualan harian toko',
  },
  {
    id: 'Operasional',
    label: 'Operasional (-)',
    shortLabel: 'Operasional (-)',
    badgeClass: 'bg-rose-50 text-rose-700 border-rose-200',
    activeBtnClass: 'bg-rose-600 text-white border-rose-600',
    dotClass: 'bg-rose-600',
    cellChipClass: 'bg-rose-100/90 text-rose-700',
    defaultNote: 'Biaya operasional harian',
  },
  {
    id: 'HPP',
    label: 'HPP',
    shortLabel: 'HPP',
    badgeClass: 'bg-amber-50 text-amber-800 border-amber-200',
    activeBtnClass: 'bg-amber-600 text-white border-amber-600',
    dotClass: 'bg-amber-500',
    cellChipClass: 'bg-amber-100/90 text-amber-800',
    defaultNote: 'Belanja bahan baku / stok',
  },
  {
    id: 'Data Aset',
    label: 'Data Aset',
    shortLabel: 'Data Aset',
    badgeClass: 'bg-[#EFF6FF] text-[#1E40AF] border-[#BFDBFE]',
    activeBtnClass: 'bg-[#1E40AF] text-white border-[#1E40AF]',
    dotClass: 'bg-[#1E40AF]',
    cellChipClass: 'bg-blue-100/90 text-[#1E40AF]',
    defaultNote: 'Pengadaan aset / peralatan usaha',
  },
];

const WEEKDAY_LABELS = ['Sen', 'Sel', 'Rab', 'Kam', 'Jum', 'Sab', 'Min'];
const INDONESIAN_DAYS = ['Minggu', 'Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat', 'Sabtu'];

function formatIsoDate(year: number, monthIndex: number, day: number): string {
  const m = String(monthIndex + 1).padStart(2, '0');
  const d = String(day).padStart(2, '0');
  return `${year}-${m}-${d}`;
}

function formatFullIndonesianDate(isoDate: string): string {
  const parts = isoDate.split('-').map(Number);
  if (parts.length !== 3 || parts.some(Number.isNaN)) return isoDate;
  const [year, month, day] = parts;
  const dateObj = new Date(year, month - 1, day);
  return `${INDONESIAN_DAYS[dateObj.getDay()]}, ${day} ${INDONESIAN_MONTHS[month - 1]} ${year}`;
}

export const TransaksiView: React.FC<TransaksiViewProps> = ({
  outlets,
  selectedOutletId,
  onSelectOutlet,
  books,
  periodSetup,
  onUpdatePeriodSetup,
  onApplyPeriodAndClear,
  utangList,
  piutangList,
  onUpdateBook,
  onNavigate,
  onOpenReportPreview,
  onOpenSimulator,
  onShowToast,
}) => {
  const activeOutlet = useMemo(
    () => outlets.find((o) => o.id === selectedOutletId) ?? null,
    [outlets, selectedOutletId]
  );
  const currentYm = getCurrentYearMonth();

  const [draftSpan, setDraftSpan] = useState<number>(
    clampMonthSpan(periodSetup?.span ?? 3)
  );
  const [showPeriodBar, setShowPeriodBar] = useState(false);
  const [monthPage, setMonthPage] = useState(1);
  const [isEditingMonths, setIsEditingMonths] = useState(false);
  const [markedDeleteIndices, setMarkedDeleteIndices] = useState<number[]>([]);
  const [showResetConfirm, setShowResetConfirm] = useState(false);
  const [pendingMonthRemovalConfirm, setPendingMonthRemovalConfirm] = useState<{
    nextSetup: PeriodSetupConfig;
    removedPopulatedBooks: MonthlyBook[];
    removedAllYms: string[];
    toastText: string;
  } | null>(null);
  const [highlightPeriodPicker, setHighlightPeriodPicker] = useState(false);
  const periodPickerRef = useRef<HTMLDivElement | null>(null);

  const handleFocusPeriodPicker = () => {
    periodPickerRef.current?.scrollIntoView({ behavior: 'smooth', block: 'center' });
    setHighlightPeriodPicker(true);
    window.setTimeout(() => {
      const inputEl = periodPickerRef.current?.querySelector('input');
      if (inputEl instanceof HTMLInputElement) {
        inputEl.focus({ preventScroll: true });
        inputEl.select();
      }
    }, 260);
    window.setTimeout(() => {
      setHighlightPeriodPicker(false);
    }, 1600);
  };

  useEffect(() => {
    setDraftSpan(clampMonthSpan(periodSetup?.span ?? 3));
    setShowPeriodBar(false);
    setMonthPage(1);
    setIsEditingMonths(false);
    setMarkedDeleteIndices([]);
    setShowResetConfirm(false);
    setPendingMonthRemovalConfirm(null);
  }, [selectedOutletId, periodSetup]);

  const [editingBook, setEditingBook] = useState<MonthlyBook | null>(null);
  const [editMode, setEditMode] = useState<'Harian' | 'Sekaligus'>('Harian');

  // Calendar view modal state
  const [calendarBookId, setCalendarBookId] = useState<string | null>(null);
  const [selectedCalendarDate, setSelectedCalendarDate] = useState<string>('');
  const [editingCalEntryId, setEditingCalEntryId] = useState<string | null>(null);
  const [calEditCategory, setCalEditCategory] = useState<TransactionCategory>('Pemasukan');
  const [calEditDate, setCalEditDate] = useState<string>('');
  const [calEditAmountText, setCalEditAmountText] = useState<string>('');
  const [calEditNote, setCalEditNote] = useState<string>('');

  // Bulk ("Sekaligus") state
  const [bulkDate, setBulkDate] = useState('');
  const [editOmzetText, setEditOmzetText] = useState('');
  const [editHppText, setEditHppText] = useState('');
  const [editOpexText, setEditOpexText] = useState('');
  const [editAsetText, setEditAsetText] = useState('');

  const editOmzet = parseDigits(editOmzetText);
  const editHpp = parseDigits(editHppText);
  const editOpex = parseDigits(editOpexText);
  const editAset = parseDigits(editAsetText);

  // Daily ("Per Hari") state
  const [editDailyEntries, setEditDailyEntries] = useState<DailyBookEntry[]>([]);
  const [dailyDate, setDailyDate] = useState(() => getTodayIsoDate());
  const [dailyCategory, setDailyCategory] = useState<TransactionCategory>('Pemasukan');
  const [dailyAmountText, setDailyAmountText] = useState('');
  const [dailyNote, setDailyNote] = useState('');
  const [dailyEntryWarning, setDailyEntryWarning] = useState<string | null>(null);
  const [bulkEntryWarning, setBulkEntryWarning] = useState<string | null>(null);

  const visibleBooks = useMemo(() => {
    if (!periodSetup) return [];
    const targetYms = getMonthRange(periodSetup.anchorMonth, periodSetup.span);
    return targetYms.map((ym, idx) => {
      const existing = books.find((b) => normalizeBookIdToYm(b.id) === ym);
      const isLast = idx === targetYms.length - 1;
      const indexLabel =
        targetYms.length === 1
          ? ym === currentYm
            ? 'BULAN SAAT INI'
            : 'BULAN TERPILIH'
          : idx === 0
            ? 'BULAN PERTAMA (KE-1)'
            : isLast
              ? ym === currentYm
                ? 'BULAN TERAKHIR · SAAT INI'
                : 'BULAN TERAKHIR'
              : `BULAN KE-${idx + 1}`;
      if (existing) {
        return {
          ...existing,
          id: ym,
          monthIndexLabel: indexLabel,
          monthTitle: formatMonthTitleFromYm(ym),
          isCurrentMonth: isLast,
        };
      }
      return createEmptyBookForYm(ym, indexLabel, isLast);
    });
  }, [books, periodSetup, currentYm]);

  const calendarBook = useMemo(
    () =>
      visibleBooks.find((b) => b.id === calendarBookId) ??
      books.find((b) => normalizeBookIdToYm(b.id) === calendarBookId) ??
      null,
    [visibleBooks, books, calendarBookId]
  );

  const isBookIndexEditable = (idx: number): boolean => {
    if (idx < 0 || idx >= visibleBooks.length) return false;
    if (visibleBooks.length <= 2) return true;
    if (idx === 0 || idx === visibleBooks.length - 1) return true;
    if (bookHasData(visibleBooks[idx])) return true;
    if (idx > 0 && bookHasData(visibleBooks[idx - 1])) return true;
    return idx < visibleBooks.length - 1 && bookHasData(visibleBooks[idx + 1]);
  };

  const isBookIdEditable = (bookId: string): boolean => {
    const norm = normalizeBookIdToYm(bookId);
    const idx = visibleBooks.findIndex((b) => b.id === norm);
    return isBookIndexEditable(idx);
  };

  const isCalendarBookEditable = calendarBook ? isBookIdEditable(calendarBook.id) : false;

  const readiness = useMemo(
    () => calculateFinancialReadiness(books, utangList, piutangList, periodSetup),
    [books, utangList, piutangList, periodSetup]
  );

  const totals = useMemo(() => {
    const activeBooks = visibleBooks;
    const totalOmzet = activeBooks.reduce((s, b) => s + b.omzet, 0);
    const totalHpp = activeBooks.reduce((s, b) => s + b.hpp, 0);
    const totalOpex = activeBooks.reduce((s, b) => s + b.opex, 0);
    const totalNet = totalOmzet - totalHpp - totalOpex;
    const hppRatio = totalOmzet > 0 ? ((totalHpp + totalOpex) / totalOmzet) * 100 : 0;
    const netMargin = totalOmzet > 0 ? (totalNet / totalOmzet) * 100 : 0;

    const totalUtangAktif = utangList.reduce(
      (s, u) => s + Math.max(0, u.totalAmount - u.paidAmount),
      0
    );
    const activeUtangCount = utangList.filter(
      (u) => Math.max(0, u.totalAmount - u.paidAmount) > 0
    ).length;
    const totalPiutangAktif = piutangList.reduce(
      (s, p) => s + Math.max(0, p.totalAmount - p.paidAmount),
      0
    );
    const activePiutangCount = piutangList.filter(
      (p) => Math.max(0, p.totalAmount - p.paidAmount) > 0
    ).length;

    const hasBookData = activeBooks.some((b) => bookHasData(b));

    // Hari nyata sesuai kalender (mis. Okt 31 + Nov 30 + Des 31 = 92 hari, bukan 3 x 30).
    const targetRequiredDays = getTotalDaysInYms(
      getMonthRange(getCurrentYearMonth(), clampMonthSpan(periodSetup?.span ?? 3))
    );
    const filledDays = !periodSetup
      ? 0
      : Math.min(
          targetRequiredDays,
          activeBooks.reduce((sum, b) => {
            const hasCashOrAsset =
              b.omzet > 0 || b.hpp > 0 || b.opex > 0 || (b.aset ?? 0) > 0;
            // Rekap bulanan dihitung penuh sejumlah hari bulan itu; untuk bulan berjalan
            // hanya sampai hari ini agar tidak melebihi kenyataan.
            const progress = getMonthProgress(b.id);
            const monthDays = progress.isCurrentMonth ? progress.dayOfMonth : progress.daysInMonth;
            if (b.mode === 'Sekaligus' && hasCashOrAsset) {
              return sum + monthDays;
            }
            const entryDays = new Set((b.dailyEntries ?? []).map((e) => e.date)).size;
            if (entryDays > 0) return sum + Math.min(entryDays, progress.daysInMonth);
            if (hasCashOrAsset) return sum + monthDays;
            return sum;
          }, 0)
        );
    const completenessPct = Math.round((filledDays / targetRequiredDays) * 100);

    return {
      totalOmzet,
      avgOmzet: totalOmzet / Math.max(1, activeBooks.length),
      totalBeban: totalHpp + totalOpex,
      totalNet,
      hppRatio,
      netMargin,
      totalUtangAktif,
      activeUtangCount,
      totalPiutangAktif,
      activePiutangCount,
      hasBookData,
      filledDays,
      targetRequiredDays,
      completenessPct,
      maxPlafon: periodSetup && readiness.isKurEligible ? readiness.maxPlafon : 0,
      score: periodSetup ? readiness.score : 0,
      latestOmzet: periodSetup ? readiness.latestOmzet : 0,
      latestLaba: periodSetup ? readiness.latestLaba : 0,
      periodLabel: periodSetup ? readiness.periodLabel : 'Belum Dipilih',
      consecutiveTrailingMonths: readiness.consecutiveTrailingActiveMonths,
      isKurEligible: readiness.isKurEligible,
      kurStatus: readiness.kurStatus,
      kurReasonMessage: readiness.kurReasonMessage,
    };
  }, [visibleBooks, periodSetup, utangList, piutangList, readiness]);

  const dailyTotals = useMemo(() => {
    return editDailyEntries.reduce(
      (acc, entry) => {
        if (entry.category === 'Pemasukan') acc.omzet += entry.amount;
        else if (entry.category === 'Operasional') acc.opex += entry.amount;
        else if (entry.category === 'HPP') acc.hpp += entry.amount;
        else if (entry.category === 'Data Aset') acc.aset += entry.amount;
        return acc;
      },
      { omzet: 0, hpp: 0, opex: 0, aset: 0 }
    );
  }, [editDailyEntries]);

  const calendarData = useMemo(() => {
    if (!calendarBook) return null;
    const { year, monthIndex } = parseYearMonth(calendarBook.id);
    const firstWeekday = new Date(year, monthIndex, 1).getDay();
    const startOffset = (firstWeekday + 6) % 7; // Monday = 0
    const daysInMonth = new Date(year, monthIndex + 1, 0).getDate();

    const entriesByDate: Record<string, DailyBookEntry[]> = {};
    for (const entry of calendarBook.dailyEntries ?? []) {
      const syncedEntryDate = syncDateToYm(entry.date, calendarBook.id);
      if (!entriesByDate[syncedEntryDate]) {
        entriesByDate[syncedEntryDate] = [];
      }
      entriesByDate[syncedEntryDate].push({ ...entry, date: syncedEntryDate });
    }

    const activeDaysCount = Object.keys(entriesByDate).length;
    const cells: ({ day: number; isoDate: string } | null)[] = [];
    for (let i = 0; i < startOffset; i += 1) {
      cells.push(null);
    }
    for (let d = 1; d <= daysInMonth; d += 1) {
      cells.push({
        day: d,
        isoDate: formatIsoDate(year, monthIndex, d),
      });
    }

    return {
      year,
      monthIndex,
      cells,
      entriesByDate,
      activeDaysCount,
    };
  }, [calendarBook]);

  const openBookEditor = (
    book: MonthlyBook,
    overrideDate?: string,
    forceMode?: 'Harian' | 'Sekaligus'
  ) => {
    if (!isBookIdEditable(book.id)) {
      onShowToast(
        'Bulan ini belum terbuka. Lengkapi bulan berdekatan secara berurutan atau isi bulan saat ini terlebih dahulu.'
      );
      return;
    }
    const defaultDate = getDefaultRecapDateForBook(book.id);
    const existingBulkDate =
      (book.dailyEntries ?? []).find((e) => e.note.includes('Rekap Sekaligus'))?.date ||
      (book.dailyEntries ?? [])[0]?.date ||
      defaultDate;
    const syncedOverride = overrideDate ? syncDateToYm(overrideDate, book.id) : undefined;

    const todayIso = getTodayIsoDate();

    setEditingBook(book);
    setEditMode(forceMode ?? book.mode);
    setBulkDate(syncedOverride ?? syncDateToYm(todayIso, book.id));
    setEditOmzetText(book.omzet > 0 ? formatInputDots(String(book.omzet)) : '');
    setEditHppText(book.hpp > 0 ? formatInputDots(String(book.hpp)) : '');
    setEditOpexText(book.opex > 0 ? formatInputDots(String(book.opex)) : '');
    setEditAsetText((book.aset ?? 0) > 0 ? formatInputDots(String(book.aset ?? 0)) : '');
    setEditDailyEntries(book.dailyEntries ?? []);
    setDailyDate(syncedOverride ?? syncDateToYm(todayIso, book.id));
    setDailyCategory('Pemasukan');
    setDailyAmountText('');
    setDailyNote('');
    setDailyEntryWarning(null);
    setBulkEntryWarning(null);
  };

  const openCalendarModal = (book: MonthlyBook) => {
    const entries = book.dailyEntries ?? [];
    const sortedDates = [...entries]
      .map((e) => syncDateToYm(e.date, book.id))
      .sort((a, b) => b.localeCompare(a));
    setEditingCalEntryId(null);
    setCalendarBookId(book.id);
    setSelectedCalendarDate(sortedDates[0] || getDefaultRecapDateForBook(book.id));
  };

  const startEditingCalendarEntry = (entry: DailyBookEntry) => {
    setEditingCalEntryId(entry.id);
    setCalEditCategory(entry.category);
    setCalEditDate(calendarBook ? syncDateToYm(entry.date, calendarBook.id) : entry.date);
    setCalEditAmountText(formatInputDots(String(entry.amount)));
    setCalEditNote(entry.note);
  };

  const applyCalendarEntriesUpdate = (nextEntries: DailyBookEntry[]) => {
    if (!calendarBook) return;
    const omzet = nextEntries
      .filter((e) => e.category === 'Pemasukan')
      .reduce((s, e) => s + e.amount, 0);
    const hpp = nextEntries
      .filter((e) => e.category === 'HPP')
      .reduce((s, e) => s + e.amount, 0);
    const opex = nextEntries
      .filter((e) => e.category === 'Operasional')
      .reduce((s, e) => s + e.amount, 0);
    const aset = nextEntries
      .filter((e) => e.category === 'Data Aset')
      .reduce((s, e) => s + e.amount, 0);
    const uniqueDays = new Set(nextEntries.map((e) => e.date)).size;
    const preservedMode = calendarBook.mode;

    onUpdateBook(calendarBook.id, {
      mode: preservedMode,
      omzet,
      hpp,
      opex,
      aset,
      dailyEntries: nextEntries,
      completenessLabel:
        preservedMode === 'Sekaligus'
          ? nextEntries.length > 0
            ? 'Lengkap'
            : 'Belum Ada Catatan'
          : uniqueDays > 0
            ? `${uniqueDays} Hari Tercatat`
            : 'Belum Ada Catatan',
    });
  };

  const handleSaveCalendarEntryEdit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!calendarBook || !editingCalEntryId) return;
    const amount = parseDigits(calEditAmountText);
    if (amount <= 0) return;

    const syncedDate = syncDateToYm(calEditDate || selectedCalendarDate, calendarBook.id);
    const catMeta = DAILY_CATEGORIES.find((c) => c.id === calEditCategory);
    const updatedEntries = (calendarBook.dailyEntries ?? []).map((entry) =>
      entry.id === editingCalEntryId
        ? {
            ...entry,
            category: calEditCategory,
            date: syncedDate,
            amount,
            note: calEditNote.trim() || catMeta?.defaultNote || entry.note,
          }
        : entry
    );

    applyCalendarEntriesUpdate(updatedEntries);
    setSelectedCalendarDate(syncedDate);
    setEditingCalEntryId(null);
    onShowToast('Catatan transaksi pada kalender berhasil diperbarui.');
  };

  const handleDeleteCalendarEntry = (entryId: string) => {
    if (!calendarBook) return;
    const updatedEntries = (calendarBook.dailyEntries ?? []).filter(
      (entry) => entry.id !== entryId
    );
    applyCalendarEntriesUpdate(updatedEntries);
    if (editingCalEntryId === entryId) {
      setEditingCalEntryId(null);
    }
    onShowToast('Catatan harian berhasil dihapus dari kalender.');
  };

  const createDailyEntryFromDraft = (
    amount: number,
    rawNote: string
  ): DailyBookEntry | null => {
    if (!editingBook || amount <= 0) return null;
    const catMeta = DAILY_CATEGORIES.find((c) => c.id === dailyCategory);
    const resolvedNote = rawNote.trim() || catMeta?.defaultNote || 'Catatan transaksi harian';
    const fallbackDate = getDefaultRecapDateForBook(editingBook.id);
    const syncedDate = syncDateToYm(dailyDate || fallbackDate, editingBook.id);

    return {
      id: `de-${Date.now()}`,
      date: syncedDate,
      category: dailyCategory,
      amount,
      note: resolvedNote,
    };
  };

  const handleAddDailyEntry = () => {
    if (!editingBook) return;
    const amount = parseDigits(dailyAmountText);
    if (amount <= 0) {
      setDailyEntryWarning('Nominal transaksi wajib diisi lebih dari Rp 0 sebelum menambah catatan.');
      return;
    }

    const newEntry = createDailyEntryFromDraft(amount, dailyNote);
    if (!newEntry) return;

    setDailyEntryWarning(null);
    setEditDailyEntries((prev) => [newEntry, ...prev]);
    setDailyDate(newEntry.date);
    setDailyNote('');
    setDailyAmountText('');
  };

  const handleRemoveDailyEntry = (id: string) => {
    setEditDailyEntries((prev) => prev.filter((item) => item.id !== id));
  };

  const handleSwitchMode = (nextMode: 'Harian' | 'Sekaligus') => {
    setDailyEntryWarning(null);
    setBulkEntryWarning(null);
    if (nextMode === 'Sekaligus' && editDailyEntries.length > 0) {
      setEditOmzetText(dailyTotals.omzet > 0 ? formatInputDots(String(dailyTotals.omzet)) : '');
      setEditHppText(dailyTotals.hpp > 0 ? formatInputDots(String(dailyTotals.hpp)) : '');
      setEditOpexText(dailyTotals.opex > 0 ? formatInputDots(String(dailyTotals.opex)) : '');
      setEditAsetText(dailyTotals.aset > 0 ? formatInputDots(String(dailyTotals.aset)) : '');
    }
    setEditMode(nextMode);
  };

  const saveBookEdit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingBook) return;

    if (editMode === 'Harian') {
      const pendingAmount = parseDigits(dailyAmountText);
      const pendingEntry =
        pendingAmount > 0 ? createDailyEntryFromDraft(pendingAmount, dailyNote) : null;
      const finalEntries = pendingEntry
        ? [pendingEntry, ...editDailyEntries]
        : editDailyEntries;
      if (finalEntries.length === 0) {
        setDailyEntryWarning(
          'Anda belum menambahkan catatan transaksi. Harap isi nominal dan klik "Tambah Catatan" terlebih dahulu sebelum menyimpan.'
        );
        onShowToast('Harap tambahkan minimal 1 catatan transaksi terlebih dahulu.');
        return;
      }
      const finalTotals = finalEntries.reduce(
        (acc, item) => {
          if (item.category === 'Pemasukan') acc.omzet += item.amount;
          else if (item.category === 'HPP') acc.hpp += item.amount;
          else if (item.category === 'Operasional') acc.opex += item.amount;
          else if (item.category === 'Data Aset') acc.aset += item.amount;
          return acc;
        },
        { omzet: 0, hpp: 0, opex: 0, aset: 0 }
      );
      const uniqueDays = new Set(finalEntries.map((entry) => entry.date)).size;
      onUpdateBook(editingBook.id, {
        mode: 'Harian',
        omzet: finalTotals.omzet,
        hpp: finalTotals.hpp,
        opex: finalTotals.opex,
        aset: finalTotals.aset,
        dailyEntries: finalEntries,
        completenessLabel:
          uniqueDays > 0 ? `${uniqueDays} Hari Tercatat` : 'Belum Ada Catatan',
      });
      onShowToast(
        `Catatan harian ${editingBook.monthTitle} berhasil disimpan (${finalEntries.length} entri).`
      );
    } else {
      if (editOmzet <= 0 && editHpp <= 0 && editOpex <= 0 && editAset <= 0) {
        setBulkEntryWarning(
          'Anda belum mengisi catatan nominal rekap bulan ini. Harap isi minimal satu kolom pemasukan, beban, HPP, atau aset terlebih dahulu.'
        );
        onShowToast('Harap isi nominal transaksi terlebih dahulu.');
        return;
      }
      const now = new Date();
      const todayIso = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(
        now.getDate()
      ).padStart(2, '0')}`;
      const recapDate = bulkDate || syncDateToYm(todayIso, editingBook.id);
      const historicalTag = `${now.getDate()} ${INDONESIAN_MONTHS[now.getMonth()]} ${now.getFullYear()}`;
      const bulkEntries = (
        buildBulkEntriesForBook({
          bookId: editingBook.id,
          date: recapDate,
          omzet: editOmzet,
          hpp: editHpp,
          opex: editOpex,
          aset: editAset,
          outletId: activeOutlet?.id as Exclude<Outlet['id'], 'all'> | undefined,
          outletName: activeOutlet?.shortName,
        }) ?? []
      ).map((entry) => ({
        ...entry,
        note: `${entry.note} · Dicatat ${historicalTag}`,
      }));
      onUpdateBook(editingBook.id, {
        mode: 'Sekaligus',
        omzet: editOmzet,
        hpp: editHpp,
        opex: editOpex,
        aset: editAset,
        dailyEntries: bulkEntries,
        completenessLabel:
          editOmzet > 0 || editHpp > 0 || editOpex > 0 || editAset > 0
            ? 'Lengkap'
            : 'Belum Ada Catatan',
      });
      onShowToast(
        `Rekap sekaligus ${editingBook.monthTitle} tersimpan (historis pencatatan ${historicalTag}).`
      );
    }
    setEditingBook(null);
  };

  return (
    <div className="max-w-7xl mx-auto px-3 sm:px-6 lg:px-8 pt-2.5 sm:pt-4 pb-2 space-y-3.5 sm:space-y-4">
      {/* Breadcrumb & Header */}
      <section className="space-y-2 sm:space-y-2.5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <nav aria-label="Breadcrumb" className="flex items-center gap-1.5 sm:gap-2 text-[11px] sm:text-xs font-medium text-slate-500">
            <button
              type="button"
              onClick={() => onNavigate('beranda')}
              className="inline-flex items-center gap-1 hover:text-[#1E40AF] cursor-pointer"
            >
              <Home className="w-3.5 h-3.5" />
              <span>Beranda</span>
            </button>
            <span aria-hidden="true">/</span>
            <span className="text-[#1E40AF] font-semibold truncate">Catatan Transaksi &amp; Rekap Bulanan</span>
          </nav>
        </div>

        <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-3 sm:gap-4">
          <div className="space-y-1 max-w-3xl">
            <div className="text-[11px] sm:text-xs font-semibold text-[#1E40AF]">
              Modul Pembukuan Standar SAK-EMKM ·{' '}
              {activeOutlet?.name ?? outlets[0]?.name ?? 'Outlet Usaha'}
            </div>
            <h1 className="text-xl sm:text-3xl font-extrabold text-[#0E234E] tracking-tight">
              Catatan Transaksi &amp; Rekap Bulanan
            </h1>
            <p className="text-xs sm:text-sm text-slate-600 leading-relaxed">
              Kelola ringkasan pembukuan dengan pilihan input per hari atau sekaligus, meliputi Pemasukan (+), Operasional (-), HPP, dan Data Aset usaha.
            </p>
          </div>
          {!periodSetup && (
            <button
              type="button"
              onClick={handleFocusPeriodPicker}
              className="px-3.5 sm:px-4 py-2 sm:py-2.5 rounded-xl bg-[#1E40AF] hover:bg-[#1E3A8A] text-white text-xs sm:text-sm font-bold shadow-sm inline-flex items-center gap-2 cursor-pointer self-start lg:self-auto transition-colors whitespace-nowrap"
            >
              <Calendar className="w-4 h-4" />
              <span>Mulai Isi Transaksi Baru</span>
              <ArrowRight className="w-4 h-4" />
            </button>
          )}
        </div>

        {/* Store / Outlet Filter Bar (Concrete Outlet Only for Transaction Entry) */}
        <div className="flex flex-nowrap items-center justify-between gap-1.5 sm:gap-2 p-1.5 sm:p-2 bg-white/95 rounded-2xl border border-slate-200/80 shadow-xs">
          <div className="flex items-center gap-1 sm:gap-1.5 flex-1 min-w-0 overflow-x-auto kredika-no-scrollbar flex-nowrap">
            {outlets.map((outlet) => (
              <button
                key={outlet.id}
                type="button"
                onClick={() => onSelectOutlet(outlet.id)}
                className={`px-2.5 sm:px-3.5 py-1.5 sm:py-2 rounded-xl text-[11px] sm:text-sm font-semibold transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                  selectedOutletId === outlet.id
                    ? 'bg-[#0E234E] text-white'
                    : 'bg-slate-50 text-slate-700 hover:bg-slate-100'
                }`}
              >
                {outlet.name}
              </button>
            ))}
          </div>
          <span className="text-[11px] sm:text-xs font-medium text-slate-500 px-1.5 sm:px-2 shrink-0 truncate max-w-[95px] sm:max-w-none">
            <span className="hidden sm:inline">Menampilkan: </span>
            <strong className="text-[#0E234E]">{activeOutlet?.shortName ?? outlets[0]?.shortName ?? 'Outlet'}</strong>
          </span>
        </div>
      </section>

      {/* 3-Column Financial Overview Grid */}
      <section className="grid grid-cols-1 lg:grid-cols-3 gap-3.5 sm:gap-4 items-stretch">
        <div className="relative overflow-hidden bg-[linear-gradient(135deg,#0E234E_0%,#153370_50%,#1E40AF_100%)] border border-blue-400/25 shadow-md text-white rounded-2xl p-4 sm:p-5 flex flex-col justify-between gap-3.5 sm:gap-4">
          <BlueFrameParticles density="card" />
          <div className="relative z-10 flex items-start justify-between gap-2">
            <div className="flex items-center gap-2.5 sm:gap-3 min-w-0">
              <div className="w-9 h-9 sm:w-10 sm:h-10 rounded-xl bg-white/15 flex items-center justify-center text-[#93C5FD] shrink-0">
                <Wallet className="w-4 h-4 sm:w-5 sm:h-5" />
              </div>
              <div className="min-w-0">
                <div className="text-[10.5px] sm:text-[11px] uppercase tracking-wider text-blue-200 font-semibold truncate">
                  {periodSetup
                    ? periodSetup.span === 1
                      ? `Periode ${formatMonthTitleFromYm(periodSetup.anchorMonth)}`
                      : `Akumulasi ${periodSetup.span} Bulan Terakhir`
                    : 'Periode Belum Dipilih'}
                </div>
                <div className="text-xs sm:text-sm font-bold">Total Saldo Kas &amp; Omzet</div>
              </div>
            </div>
            <span className="text-[11px] sm:text-xs font-semibold text-[#93C5FD] shrink-0 whitespace-nowrap">
              {!periodSetup
                ? 'Menunggu'
                : totals.hasBookData
                  ? 'Aktif Tercatat'
                  : 'Belum Ada Data'}
            </span>
          </div>

          <div className="relative z-10">
            <div className="text-2xl sm:text-3xl font-extrabold tabular-nums tracking-tight">
              {formatIDR(totals.totalOmzet)}
            </div>
            <div className="text-[11px] sm:text-xs text-blue-100/85 mt-1">
              {!periodSetup
                ? 'Pilih rentang bulan di bawah untuk menampilkan akumulasi'
                : totals.hasBookData
                  ? `Rekap kas ${visibleBooks.length} bulan terpilih`
                  : 'Belum ada pemasukan tercatat pada periode ini'}
            </div>
          </div>

          <div className="relative z-10 grid grid-cols-2 gap-2.5 sm:gap-3 bg-white/10 rounded-xl p-2.5 sm:p-3">
            <div>
              <span className="block text-[10.5px] sm:text-[11px] text-blue-100/85 truncate">
                {periodSetup ? `Omzet ${totals.periodLabel}` : 'Kas Masuk Bersih'}
              </span>
              <span className="text-xs sm:text-sm font-bold tabular-nums">
                {formatShortIDR(periodSetup ? totals.latestOmzet : totals.totalOmzet)}
              </span>
            </div>
            <div>
              <span className="block text-[10.5px] sm:text-[11px] text-blue-100/85">Rata-rata / Bulan</span>
              <span className="text-xs sm:text-sm font-bold tabular-nums">
                {formatShortIDR(totals.avgOmzet)}
              </span>
            </div>
          </div>
        </div>

        <div className="bg-white/95 rounded-2xl p-4 sm:p-5 border border-slate-200/80 flex flex-col justify-between gap-3">
          <div className="flex items-center justify-between gap-2">
            <div className="w-9 h-9 sm:w-10 sm:h-10 rounded-xl bg-[#EFF6FF] flex items-center justify-center text-[#1E40AF] shrink-0">
              <ShoppingCart className="w-4 h-4 sm:w-5 sm:h-5" />
            </div>
            <span className="text-[11px] sm:text-xs font-semibold text-[#1E40AF]">Beban &amp; HPP Wajar &lt;70%</span>
          </div>
          <div>
            <div className="text-[11px] sm:text-xs font-semibold text-slate-500">Pengeluaran Pokok &amp; Operasional</div>
            <div className="text-xs sm:text-sm font-bold text-[#0E234E]">Total Beban &amp; HPP</div>
            <div className="text-xl sm:text-2xl font-extrabold text-[#0E234E] tabular-nums mt-1">
              {formatIDR(totals.totalBeban)}
            </div>
          </div>
          <div className="space-y-1.5">
            <div className="flex items-center justify-between text-[11px] sm:text-xs">
              <span className="text-slate-500">Rasio Total Beban &amp; HPP</span>
              <span className="font-bold text-[#1E40AF] tabular-nums">
                {formatDec(totals.hppRatio, 1)}% dari Omzet
              </span>
            </div>
            <div className="w-full bg-slate-100 h-2 rounded-full overflow-hidden">
              <div
                className="bg-[#1E40AF] h-full rounded-full"
                style={{ width: `${Math.min(100, totals.hppRatio)}%` }}
              />
            </div>
          </div>
        </div>

        <div className="bg-white/95 rounded-2xl p-4 sm:p-5 border border-slate-200/80 flex flex-col justify-between gap-3">
          <div className="flex items-center justify-between gap-2">
            <div className="w-9 h-9 sm:w-10 sm:h-10 rounded-xl bg-emerald-50 flex items-center justify-center text-[#00875A] shrink-0">
              <TrendingUp className="w-4 h-4 sm:w-5 sm:h-5" />
            </div>
            <span
              className={`text-[11px] sm:text-xs font-semibold text-right ${
                !totals.hasBookData
                  ? 'text-slate-500'
                  : totals.isKurEligible && totals.maxPlafon > 0
                    ? 'text-[#00875A]'
                    : !totals.isKurEligible
                      ? 'text-rose-600'
                      : totals.totalNet < 0
                        ? 'text-rose-600'
                        : totals.netMargin < 15
                          ? 'text-amber-600'
                          : 'text-[#00875A]'
              }`}
            >
              {totals.isKurEligible && totals.maxPlafon > 0
                ? `Limit KUR: ${formatShortIDR(totals.maxPlafon)}`
                : !totals.hasBookData
                  ? 'Menunggu Data'
                  : !totals.isKurEligible
                    ? `Belum Layak KUR (${totals.consecutiveTrailingMonths}/3 bln)`
                    : totals.totalNet < 0
                      ? 'Defisit / Rugi'
                      : totals.netMargin < 15
                        ? 'Surplus Tipis'
                        : 'Surplus Sehat'}
            </span>
          </div>
          <div>
            <div className="text-[11px] sm:text-xs font-semibold text-slate-500">Surplus Usaha</div>
            <div className="text-xs sm:text-sm font-bold text-[#0E234E]">Laba Bersih Terkonsolidasi</div>
            <div
              className={`text-xl sm:text-2xl font-extrabold tabular-nums mt-1 ${
                totals.totalNet < 0 ? 'text-rose-600' : 'text-[#0E234E]'
              }`}
            >
              {formatIDR(totals.totalNet)}
            </div>
          </div>
          <div className="space-y-1.5">
            <div className="flex items-center justify-between text-xs">
              <span className="text-slate-500">
                {periodSetup && totals.hasBookData
                  ? `Laba ${totals.periodLabel}: ${formatShortIDR(totals.latestLaba)}`
                  : 'Margin Bersih Akumulatif'}
              </span>
              <span
                className={`font-bold tabular-nums ${
                  !totals.hasBookData
                    ? 'text-slate-500'
                    : totals.netMargin < 0
                      ? 'text-rose-600'
                      : totals.netMargin < 15
                        ? 'text-amber-600'
                        : 'text-[#00875A]'
                }`}
              >
                Margin {formatDec(totals.netMargin, 1)}%
              </span>
            </div>
            <div className="w-full bg-slate-100 h-2 rounded-full overflow-hidden">
              <div
                className={`h-full rounded-full ${
                  totals.netMargin < 0
                    ? 'bg-rose-500'
                    : totals.netMargin < 15
                      ? 'bg-amber-500'
                      : 'bg-[#00875A]'
                }`}
                style={{ width: `${Math.min(100, Math.max(0, totals.netMargin))}%` }}
              />
            </div>
          </div>
        </div>
      </section>

      {/* Utang & Piutang Summary Bar */}
      <section className="bg-white/95 border border-slate-200/80 rounded-2xl p-3.5 sm:p-4">
        <div className="flex flex-col lg:flex-row items-stretch justify-between gap-4">
          <div
            onClick={() => {
              onSelectOutlet(selectedOutletId);
              onNavigate('utang');
              window.scrollTo({ top: 0, behavior: 'smooth' });
            }}
            className="flex-1 flex flex-col justify-between gap-2 rounded-xl p-2 -m-2 hover:bg-orange-50/40 transition-colors cursor-pointer"
          >
            <div className="flex items-start justify-between gap-2">
              <div>
                <div className="text-[11px] sm:text-xs text-orange-600 font-semibold">Kewajiban Finansial</div>
                <h3 className="text-xs sm:text-sm font-bold text-[#0E234E]">
                  Total Kewajiban Utang Aktif
                </h3>
              </div>
              <span className="text-[11px] sm:text-xs font-semibold text-orange-600 shrink-0">
                {totals.activeUtangCount > 0
                  ? `${totals.activeUtangCount} kreditur aktif`
                  : utangList.length > 0
                    ? 'Semua lunas'
                    : 'Belum ada utang'}
              </span>
            </div>
            <div className="text-xl sm:text-2xl font-extrabold text-orange-600 tabular-nums">
              {formatIDR(totals.totalUtangAktif)}
            </div>
            <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] sm:text-xs text-slate-500">
              <span>
                {totals.activeUtangCount > 0
                  ? `Sisa kewajiban aktif · ${activeOutlet?.shortName ?? 'Toko ini'}`
                  : utangList.length > 0
                    ? 'Seluruh kewajiban utang di toko ini sudah lunas'
                    : 'Belum ada kewajiban utang tercatat di toko ini'}
              </span>
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  onSelectOutlet(selectedOutletId);
                  onNavigate('utang');
                  window.scrollTo({ top: 0, behavior: 'smooth' });
                }}
                className="px-3.5 sm:px-4 py-1.5 sm:py-2 rounded-xl bg-orange-500 hover:bg-orange-600 text-white text-[11px] sm:text-xs font-bold inline-flex items-center gap-1.5 shadow-xs transition-colors cursor-pointer whitespace-nowrap shrink-0"
              >
                <span>Perbarui</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>

          <div className="hidden lg:block w-px bg-slate-200" />
          <div className="block lg:hidden h-px bg-slate-200" />

          <div
            onClick={() => {
              onSelectOutlet(selectedOutletId);
              onNavigate('piutang');
              window.scrollTo({ top: 0, behavior: 'smooth' });
            }}
            className="flex-1 flex flex-col justify-between gap-2 rounded-xl p-2 -m-2 hover:bg-orange-50/40 transition-colors cursor-pointer"
          >
            <div className="flex items-start justify-between gap-2">
              <div>
                <div className="text-[11px] sm:text-xs text-[#00875A] font-semibold">Aset Lancar Berjalan</div>
                <h3 className="text-xs sm:text-sm font-bold text-[#0E234E]">
                  Total Piutang Aktif (Belum Lunas)
                </h3>
              </div>
              <span className="text-[11px] sm:text-xs font-semibold text-[#00875A] shrink-0">
                {totals.activePiutangCount > 0
                  ? `${totals.activePiutangCount} pelanggan aktif`
                  : piutangList.length > 0
                    ? 'Semua lunas'
                    : 'Belum ada piutang'}
              </span>
            </div>
            <div className="text-xl sm:text-2xl font-extrabold text-orange-600 tabular-nums">
              {formatIDR(totals.totalPiutangAktif)}
            </div>
            <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] sm:text-xs text-slate-500">
              <span>
                {totals.activePiutangCount > 0
                  ? `Tagihan berjalan · ${activeOutlet?.shortName ?? 'Toko ini'}`
                  : piutangList.length > 0
                    ? 'Seluruh tagihan piutang di toko ini sudah lunas'
                    : 'Belum ada tagihan piutang tercatat di toko ini'}
              </span>
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  onSelectOutlet(selectedOutletId);
                  onNavigate('piutang');
                  window.scrollTo({ top: 0, behavior: 'smooth' });
                }}
                className="px-3.5 sm:px-4 py-1.5 sm:py-2 rounded-xl bg-orange-500 hover:bg-orange-600 text-white text-[11px] sm:text-xs font-bold inline-flex items-center gap-1.5 shadow-xs transition-colors cursor-pointer whitespace-nowrap shrink-0"
              >
                <span>Perbarui</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>
        </div>
      </section>

      {/* Completeness Banner */}
      <section className="bg-[#EFF6FF] border border-[#BFDBFE] rounded-2xl p-3.5 sm:p-4 flex flex-col md:flex-row items-start md:items-center justify-between gap-3">
        <div className="flex items-start sm:items-center gap-3 sm:gap-4 w-full">
          <div className="w-9 h-9 sm:w-11 sm:h-11 rounded-full bg-[#1E40AF] text-white flex items-center justify-center shrink-0">
            <ShieldCheck className="w-4 h-4 sm:w-5 sm:h-5" />
          </div>
          <div className="flex-1 space-y-1 min-w-0">
            <div className="flex flex-wrap items-center justify-between gap-1.5 sm:gap-2">
              <span className="font-bold text-xs sm:text-sm text-[#0E234E]">
                {periodSetup
                  ? `Kelengkapan Data: Terisi ${totals.filledDays} dari ${totals.targetRequiredDays} hari (${periodSetup.span} Bulan${periodSetup.span === 3 ? ' Rekomendasi Bank' : ''})`
                  : 'Kelengkapan Data: Pilih periode bulan terlebih dahulu untuk menghitung kesiapan berkas'}
              </span>
              <span className="text-[11px] sm:text-xs font-bold text-[#1E40AF] tabular-nums">
                {totals.completenessPct}% Tercapai
                {totals.isKurEligible && totals.maxPlafon > 0
                  ? ` · Limit KUR Aktif ${formatIDR(totals.maxPlafon)}`
                  : totals.hasBookData
                    ? ` · Belum Layak (${totals.consecutiveTrailingMonths}/3 bln berurutan) · Limit Rp 0`
                    : ''}
              </span>
            </div>
            <p className="text-[11px] sm:text-xs text-slate-600 leading-relaxed">
              {!periodSetup
                ? 'Pilih rentang 1 sampai 24 bulan di bawah untuk mulai mencatat pemasukan dan pengeluaran.'
                : totals.filledDays > 0
                  ? totals.isKurEligible
                    ? `Sinkron dengan Dashboard (${totals.periodLabel}): Skor Kelayakan ${totals.score}/100 & Limit Plafon ${formatIDR(totals.maxPlafon)}.`
                    : `Skor Kelayakan ${totals.score}/100 · Limit Plafon Rp 0. ${totals.kurReasonMessage}`
                  : 'Belum ada hari tercatat pada periode ini. Mulai isi catatan harian atau rekap bulanan.'}
            </p>
            <div className="w-full max-w-xl bg-[#DBEAFE] h-1.5 rounded-full overflow-hidden">
              <div
                className="bg-[#1E40AF] h-full rounded-full transition-all"
                style={{ width: `${totals.completenessPct}%` }}
              />
            </div>
          </div>
        </div>
        <button
          type="button"
          onClick={() => onOpenSimulator('kur')}
          className="w-full md:w-auto px-4 py-2 sm:py-2.5 rounded-xl bg-[#1E40AF] hover:bg-[#1E3A8A] text-white text-xs font-semibold whitespace-nowrap shrink-0 cursor-pointer text-center"
        >
          Lihat Audit Kelayakan
        </button>
      </section>

      {/* Monthly Cash Book Cards (Hidden until periodSetup is selected) */}
      <section className="space-y-3.5">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 sm:gap-3">
          <div>
            <h2 className="text-lg sm:text-xl font-bold text-[#0E234E]">Rincian Buku Kas Bulanan</h2>
            <p className="text-[11px] sm:text-xs text-slate-500 mt-0.5 leading-relaxed">
              {periodSetup
                ? visibleBooks.length === 1
                  ? `Menampilkan 1 bulan (${formatMonthTitleFromYm(visibleBooks[0].id)}). Pilih bulan untuk input Per Hari atau Sekaligus.`
                  : `Menampilkan ${visibleBooks.length} bulan (${formatMonthTitleFromYm(visibleBooks[0].id)} – ${formatMonthTitleFromYm(visibleBooks[visibleBooks.length - 1].id)}). Tampilan 6 bulan per halaman.`
                : 'Bulan pencatatan belum ditampilkan sebelum Anda memilih rentang periode pencatatan (1–24 bulan).'}
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-1.5 sm:gap-2 self-start sm:self-auto">
            {onOpenReportPreview && (
              <button
                type="button"
                onClick={onOpenReportPreview}
                className="px-2.5 sm:px-3.5 py-1.5 sm:py-2 rounded-xl bg-white hover:bg-slate-50 border border-slate-200 text-[#0E234E] text-[11px] sm:text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
              >
                <FileText className="w-3.5 h-3.5 text-[#1E40AF]" />
                <span>Lihat Laporan</span>
              </button>
            )}
            {periodSetup && (
              <>
                <button
                  type="button"
                  onClick={() => {
                    if (visibleBooks.length <= 1) {
                      onShowToast('Minimal harus ada 2 bulan untuk menggunakan hapus bulan berurutan.');
                      return;
                    }
                    setShowPeriodBar(false);
                    setIsEditingMonths((prev) => {
                      if (prev) setMarkedDeleteIndices([]);
                      return !prev;
                    });
                  }}
                  className={`px-2.5 sm:px-3.5 py-1.5 sm:py-2 rounded-xl border text-[11px] sm:text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer transition-colors whitespace-nowrap ${
                    isEditingMonths
                      ? 'bg-rose-600 border-rose-600 text-white'
                      : 'bg-white hover:bg-slate-50 border-slate-200 text-[#0E234E]'
                  }`}
                >
                  <Pencil className="w-3.5 h-3.5" />
                  <span>{isEditingMonths ? 'Batal Edit' : 'Edit Bulan'}</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setIsEditingMonths(false);
                    setMarkedDeleteIndices([]);
                    setDraftSpan(clampMonthSpan(periodSetup.span));
                    setShowPeriodBar((prev) => !prev);
                  }}
                  className="px-2.5 sm:px-3.5 py-1.5 sm:py-2 rounded-xl bg-[#EFF6FF] hover:bg-[#DBEAFE] border border-[#BFDBFE] text-[#1E40AF] text-[11px] sm:text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
                >
                  <Calendar className="w-3.5 h-3.5" />
                  <span>Ubah Bulan ({periodSetup.span} Bln)</span>
                </button>
                <button
                  type="button"
                  onClick={() => setShowResetConfirm(true)}
                  className="px-2.5 sm:px-3 py-1.5 sm:py-2 rounded-xl bg-slate-100 hover:bg-rose-50 hover:text-rose-700 text-slate-600 text-[11px] sm:text-xs font-semibold inline-flex items-center gap-1 cursor-pointer transition-colors whitespace-nowrap"
                  title="Reset pilihan bulan"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  <span>Reset</span>
                </button>
              </>
            )}
          </div>
        </div>

        {periodSetup && showPeriodBar && (() => {
          const previewRange = getMonthRange(currentYm, draftSpan);
          const hasPendingSpanChange = clampMonthSpan(draftSpan) !== clampMonthSpan(periodSetup.span);

          const commitPeriodChange = () => {
            const finalSpan = clampMonthSpan(draftSpan);
            const finalRange = getMonthRange(currentYm, finalSpan);
            const finalSet = new Set(finalRange);
            const currentRange = getMonthRange(periodSetup.anchorMonth, periodSetup.span);
            const removedYms = currentRange.filter((ym) => !finalSet.has(ym));
            const removedPopulated = visibleBooks.filter(
              (b) => removedYms.includes(b.id) && bookHasData(b)
            );
            const nextToast =
              finalRange.length <= 3
                ? `Menampilkan buku kas ${finalRange.map(formatMonthTitleFromYm).join(', ')}.`
                : `Menampilkan buku kas ${finalRange.length} bulan terakhir (${formatMonthTitleFromYm(finalRange[0])} – ${formatMonthTitleFromYm(finalRange[finalRange.length - 1])}).`;

            if (removedPopulated.length > 0) {
              setPendingMonthRemovalConfirm({
                nextSetup: { span: finalSpan, anchorMonth: currentYm },
                removedPopulatedBooks: removedPopulated,
                removedAllYms: removedYms,
                toastText: `${nextToast} Data pada bulan yang dihapus telah dibersihkan.`,
              });
              return;
            }

            if (onApplyPeriodAndClear) {
              onApplyPeriodAndClear({ span: finalSpan, anchorMonth: currentYm }, removedYms);
            } else {
              onUpdatePeriodSetup({ span: finalSpan, anchorMonth: currentYm });
            }
            setEditingBook(null);
            setCalendarBookId(null);
            setMonthPage(1);
            setShowPeriodBar(false);
            onShowToast(nextToast);
          };

          const cancelPeriodChange = () => {
            setDraftSpan(clampMonthSpan(periodSetup.span));
            setShowPeriodBar(false);
          };

          return (
            <div className="bg-[#EFF6FF]/80 border border-[#BFDBFE] rounded-2xl p-4 flex flex-col lg:flex-row lg:items-center justify-between gap-3">
              <div className="flex flex-wrap items-center gap-2.5">
                <MonthSpanStepper
                  value={draftSpan}
                  min={1}
                  max={24}
                  onChange={(nextSpan) => setDraftSpan(clampMonthSpan(nextSpan))}
                  ariaLabel="Ubah rentang bulan 1 sampai 24"
                />

                <div className="h-10 px-3 rounded-xl bg-white border border-slate-200 text-xs font-semibold text-[#0E234E] inline-flex items-center gap-1.5">
                  <span className="text-slate-500">Patokan Bulan Saat Ini:</span>
                  <strong className="text-[#1E40AF]">{formatMonthTitleFromYm(currentYm)}</strong>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-2 text-xs">
                <span className="text-slate-600">
                  {hasPendingSpanChange ? 'Akan tampil:' : 'Aktif:'}{' '}
                  <strong className="text-[#1E40AF]">
                    {previewRange.length <= 3
                      ? previewRange.map(formatMonthTitleFromYm).join(' → ')
                      : `${formatMonthTitleFromYm(previewRange[0])} – ${formatMonthTitleFromYm(previewRange[previewRange.length - 1])} (${previewRange.length} bln)`}
                  </strong>
                </span>
                <button
                  type="button"
                  onClick={cancelPeriodChange}
                  className="px-3 py-1.5 rounded-lg bg-white hover:bg-slate-100 border border-slate-200 text-slate-700 font-semibold cursor-pointer"
                >
                  Batal
                </button>
                <button
                  type="button"
                  onClick={commitPeriodChange}
                  className="px-3.5 py-1.5 rounded-lg bg-[#1E40AF] hover:bg-[#1E3A8A] text-white font-bold cursor-pointer"
                >
                  Selesai
                </button>
              </div>
            </div>
          );
        })()}

        {!periodSetup ? (() => {
          const previewMonths = getMonthRange(currentYm, draftSpan);

          return (
            <div
              id="section-pilih-bulan"
              ref={periodPickerRef}
              className={`bg-white/95 border rounded-2xl p-4 sm:p-5 space-y-3.5 shadow-xs transition-all duration-300 ${
                highlightPeriodPicker
                  ? 'border-[#1E40AF] ring-4 ring-[#1E40AF]/20'
                  : 'border-slate-200/80'
              }`}
            >
              <div className="flex items-start gap-4 max-w-2xl">
                <div className="w-12 h-12 rounded-2xl bg-[#EFF6FF] text-[#1E40AF] flex items-center justify-center shrink-0">
                  <Calendar className="w-6 h-6" />
                </div>
                <div className="space-y-1.5">
                  <div className="text-xs font-bold uppercase tracking-wider text-[#1E40AF]">
                    Mulai Pencatatan Bulan
                  </div>
                  <h3 className="text-base sm:text-lg font-extrabold text-[#0E234E]">
                    Pilih Rentang Bulan Pencatatan Transaksi Terlebih Dahulu
                  </h3>
                  <p className="text-xs sm:text-sm text-slate-600 leading-relaxed">
                    Tentukan rentang pencatatan dari{' '}
                    <strong className="text-[#1E40AF]">1 hingga 24 bulan terakhir</strong> dengan patokan bulan saat ini ({formatMonthTitleFromYm(currentYm)}).
                  </p>
                </div>
              </div>

              {/* Logical Inline Month Picker with 1-24 Month Stepper Frame Bar anchored to Current Month */}
              <div className="bg-[#F8FAFC] rounded-xl border border-slate-200/80 p-4 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
                <div className="flex flex-wrap items-center gap-2.5">
                  <MonthSpanStepper
                    value={draftSpan}
                    min={1}
                    max={24}
                    onChange={(nextSpan) => setDraftSpan(clampMonthSpan(nextSpan))}
                    ariaLabel="Pilih rentang bulan 1 sampai 24"
                  />

                  <div className="h-10 px-3 rounded-xl bg-slate-50 border border-slate-200 text-xs font-semibold text-[#0E234E] inline-flex items-center gap-1.5">
                    <span className="text-slate-500">Patokan Bulan Saat Ini:</span>
                    <strong className="text-[#1E40AF]">{formatMonthTitleFromYm(currentYm)}</strong>
                  </div>
                </div>

                <div className="flex flex-wrap items-center justify-between lg:justify-end gap-3">
                  <div className="text-xs text-slate-600">
                    Akan tampil:{' '}
                    <strong className="text-[#1E40AF]">
                      {previewMonths.length <= 3
                        ? previewMonths.map(formatMonthTitleFromYm).join(' → ')
                        : `${formatMonthTitleFromYm(previewMonths[0])} – ${formatMonthTitleFromYm(previewMonths[previewMonths.length - 1])} (${previewMonths.length} bulan)`}
                    </strong>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      onUpdatePeriodSetup({
                        span: clampMonthSpan(draftSpan),
                        anchorMonth: currentYm,
                      });
                      onShowToast(
                        previewMonths.length <= 3
                          ? `Menampilkan buku kas ${previewMonths.map(formatMonthTitleFromYm).join(', ')}.`
                          : `Menampilkan buku kas ${previewMonths.length} bulan terakhir (${formatMonthTitleFromYm(previewMonths[0])} – ${formatMonthTitleFromYm(previewMonths[previewMonths.length - 1])}).`
                      );
                    }}
                    className="h-10 px-4 rounded-xl bg-[#1E40AF] hover:bg-[#1E3A8A] text-white text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer shrink-0"
                  >
                    <Calendar className="w-3.5 h-3.5" />
                    <span>Tampilkan Bulan</span>
                  </button>
                </div>
              </div>
            </div>
          );
        })() : (() => {
          const MONTHS_PER_PAGE = 6;
          const totalMonthPages = Math.max(1, Math.ceil(visibleBooks.length / MONTHS_PER_PAGE));
          const safeMonthPage = Math.min(monthPage, totalMonthPages);
          const pageStartIdx = (safeMonthPage - 1) * MONTHS_PER_PAGE;
          const pagedBooks = visibleBooks.slice(pageStartIdx, pageStartIdx + MONTHS_PER_PAGE);

          const markedSet = new Set(markedDeleteIndices);
          const lastBookIdx = visibleBooks.length - 1;
          const remainingIndices = visibleBooks
            .map((_, idx) => idx)
            .filter((idx) => !markedSet.has(idx));
          const minRemaining = remainingIndices[0] ?? 0;
          const maxRemaining = remainingIndices[remainingIndices.length - 1] ?? 0;
          const highestMarkedIdx =
            markedDeleteIndices.length > 0 ? Math.max(...markedDeleteIndices) : -1;
          const nextDeletableFromStartIdx =
            highestMarkedIdx + 1 < lastBookIdx &&
            visibleBooks[highestMarkedIdx + 1]?.id !== currentYm
              ? highestMarkedIdx + 1
              : -1;

          const toggleMonthForDelete = (globalIdx: number) => {
            const targetBook = visibleBooks[globalIdx];
            if (!targetBook) return;

            if (globalIdx === lastBookIdx || targetBook.id === currentYm) {
              onShowToast(
                'Bulan saat ini tidak dapat dihapus. Penghapusan hanya bisa dimulai dari bulan awal secara berurutan.'
              );
              return;
            }

            if (markedSet.has(globalIdx)) {
              if (globalIdx !== highestMarkedIdx) {
                onShowToast(
                  'Pembatalan pilihan hapus harus berurutan dari bulan terakhir yang dipilih agar urutan tetap rapi.'
                );
                return;
              }
              setMarkedDeleteIndices((prev) => prev.filter((i) => i !== globalIdx));
              return;
            }

            if (remainingIndices.length <= 1) {
              onShowToast('Minimal harus menyisakan bulan saat ini dalam daftar.');
              return;
            }

            if (globalIdx !== nextDeletableFromStartIdx) {
              onShowToast(
                'Penghapusan hanya dapat dimulai dari bulan awal dan berurutan ke bulan berikutnya (tidak bisa melompati bulan).'
              );
              return;
            }
            setMarkedDeleteIndices((prev) => [...prev, globalIdx].sort((a, b) => a - b));
          };

          const handleApplyDeleteMonths = () => {
            if (markedDeleteIndices.length === 0) {
              setIsEditingMonths(false);
              return;
            }
            const remainingYms = remainingIndices.map((idx) => visibleBooks[idx].id);
            const removedYms = markedDeleteIndices.map((idx) => visibleBooks[idx].id);
            const removedPopulated = markedDeleteIndices
              .map((idx) => visibleBooks[idx])
              .filter((b) => bookHasData(b));
            const nextSpan = remainingYms.length;
            const nextAnchor = remainingYms[remainingYms.length - 1];
            const removedCount = markedDeleteIndices.length;
            const nextToast = `${removedCount} bulan awal berurutan dihapus. Kini menampilkan ${nextSpan} bulan (${formatMonthTitleFromYm(remainingYms[0])}${nextSpan > 1 ? ` – ${formatMonthTitleFromYm(nextAnchor)}` : ''}).`;

            if (removedPopulated.length > 0) {
              setPendingMonthRemovalConfirm({
                nextSetup: { span: nextSpan, anchorMonth: nextAnchor },
                removedPopulatedBooks: removedPopulated,
                removedAllYms: removedYms,
                toastText: nextToast,
              });
              return;
            }

            if (onApplyPeriodAndClear) {
              onApplyPeriodAndClear({ span: nextSpan, anchorMonth: nextAnchor }, removedYms);
            } else {
              onUpdatePeriodSetup({ span: nextSpan, anchorMonth: nextAnchor });
            }
            setEditingBook(null);
            setCalendarBookId(null);
            setIsEditingMonths(false);
            setMarkedDeleteIndices([]);
            setMonthPage(1);
            onShowToast(nextToast);
          };

          return (
            <div className="space-y-4">
              {isEditingMonths && (
                <div className="bg-rose-50/90 border border-rose-200 rounded-2xl p-4 flex flex-col lg:flex-row lg:items-center justify-between gap-3">
                  <div className="space-y-1">
                    <div className="text-xs font-bold text-rose-700">
                      Mode Edit Bulan (Hapus Berurutan dari Bulan Awal)
                    </div>
                    <p className="text-xs text-slate-700 leading-relaxed">
                      Bulan saat ini (<strong>{formatMonthTitleFromYm(visibleBooks[lastBookIdx]?.id ?? currentYm)}</strong>) dilindungi dan tidak dapat dihapus. Anda hanya dapat menghapus mulai dari bulan paling awal secara berurutan ke kanan.
                    </p>
                    {markedDeleteIndices.length > 0 && remainingIndices.length > 0 && (
                      <div className="text-[11px] font-semibold text-[#0E234E] pt-0.5">
                        Dipilih hapus: <span className="text-rose-600">{markedDeleteIndices.length} bulan</span> · Tersisa:{' '}
                        <span className="text-[#1E40AF]">
                          {remainingIndices.length} bulan ({formatMonthTitleFromYm(visibleBooks[minRemaining].id)}
                          {remainingIndices.length > 1 ? ` – ${formatMonthTitleFromYm(visibleBooks[maxRemaining].id)}` : ''})
                        </span>
                      </div>
                    )}
                  </div>
                  <div className="flex flex-wrap items-center gap-2 shrink-0">
                    {markedDeleteIndices.length > 0 && (
                      <button
                        type="button"
                        onClick={() => setMarkedDeleteIndices([])}
                        className="px-3 py-2 rounded-xl bg-white hover:bg-slate-50 border border-slate-200 text-xs font-semibold text-slate-600 cursor-pointer"
                      >
                        Reset Pilihan
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => {
                        setIsEditingMonths(false);
                        setMarkedDeleteIndices([]);
                      }}
                      className="px-3 py-2 rounded-xl bg-white hover:bg-slate-50 border border-slate-200 text-xs font-semibold text-slate-600 cursor-pointer"
                    >
                      Batal
                    </button>
                    <button
                      type="button"
                      onClick={handleApplyDeleteMonths}
                      disabled={markedDeleteIndices.length === 0}
                      className="px-4 py-2 rounded-xl bg-rose-600 hover:bg-rose-700 disabled:opacity-45 text-white text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer disabled:cursor-default"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                      <span>
                        Hapus {markedDeleteIndices.length > 0 ? `${markedDeleteIndices.length} ` : ''}Bulan Dipilih
                      </span>
                    </button>
                  </div>
                </div>
              )}

              <div className={`grid grid-cols-1 ${pagedBooks.length === 1 && visibleBooks.length === 1 ? 'md:grid-cols-1 max-w-md' : 'md:grid-cols-2 lg:grid-cols-3'} gap-4`}>
                {pagedBooks.map((book, localIdx) => {
                  const globalIdx = pageStartIdx + localIdx;
                  const isProtectedCurrent = globalIdx === lastBookIdx || book.id === currentYm;
                  const isMarkedDelete = markedSet.has(globalIdx);
                  const canSelectBoundary =
                    isEditingMonths &&
                    !isProtectedCurrent &&
                    !isMarkedDelete &&
                    remainingIndices.length > 1 &&
                    globalIdx === nextDeletableFromStartIdx;
                  const canUndoBoundary =
                    isEditingMonths &&
                    isMarkedDelete &&
                    globalIdx === highestMarkedIdx;

                  const netProfit = book.omzet - book.hpp - book.opex;
                  const margin = book.omzet > 0 ? (netProfit / book.omzet) * 100 : 0;

                  return (
                    <div
                      key={book.id}
                      onClick={isEditingMonths ? () => toggleMonthForDelete(globalIdx) : undefined}
                      className={`rounded-2xl p-4 border flex flex-col justify-between gap-3.5 transition-all ${
                        isEditingMonths ? (isProtectedCurrent ? 'cursor-not-allowed ' : 'cursor-pointer ') : ''
                      }${
                        isMarkedDelete
                          ? 'bg-rose-50/90 border-rose-400 ring-2 ring-rose-200/70 opacity-85'
                          : isEditingMonths && isProtectedCurrent
                            ? 'bg-blue-50/60 border-[#BFDBFE]'
                            : isEditingMonths && canSelectBoundary
                              ? 'bg-white/95 border-slate-200 hover:border-rose-300 hover:bg-rose-50/30'
                              : 'bg-white/95 border-slate-200/80'
                      }`}
                    >
                      <div>
                        <div className="flex items-start justify-between gap-2">
                          <div>
                            <span className="text-[11px] font-bold text-slate-500 tracking-wide">
                              {book.monthIndexLabel}
                            </span>
                            <h3 className={`text-base sm:text-lg font-bold mt-0.5 ${isMarkedDelete ? 'text-rose-700 line-through' : 'text-[#0E234E]'}`}>
                              {book.monthTitle}
                            </h3>
                          </div>
                          {isEditingMonths ? (
                            <span
                              className={`inline-flex items-center gap-1 px-2 py-1 rounded-lg text-[10.5px] sm:text-[11px] font-bold whitespace-nowrap ${
                                isProtectedCurrent
                                  ? 'bg-[#EFF6FF] text-[#1E40AF] border border-[#BFDBFE]'
                                  : isMarkedDelete
                                    ? 'bg-rose-600 text-white'
                                    : canSelectBoundary
                                      ? 'bg-slate-100 text-[#0E234E]'
                                      : 'bg-slate-100 text-slate-400'
                              }`}
                            >
                              {isProtectedCurrent ? (
                                <>
                                  <Lock className="w-3 h-3" />
                                  <span>Bulan Saat Ini</span>
                                </>
                              ) : isMarkedDelete ? (
                                <>
                                  <CheckSquare className="w-3.5 h-3.5" />
                                  <span>{canUndoBoundary ? 'Batalkan Hapus' : 'Dihapus'}</span>
                                </>
                              ) : canSelectBoundary ? (
                                <>
                                  <Square className="w-3.5 h-3.5" />
                                  <span>Pilih Hapus</span>
                                </>
                              ) : (
                                <span>Urut dari Awal</span>
                              )}
                            </span>
                          ) : (
                            <span className="text-[11px] sm:text-xs font-semibold text-[#1E40AF] whitespace-nowrap">
                              {book.mode === 'Harian' ? 'Per Hari' : 'Sekaligus'} · {book.completenessLabel}
                            </span>
                          )}
                        </div>

                        <div className="mt-3.5 sm:mt-4 space-y-1.5 sm:space-y-2 text-xs">
                          <div className="flex items-center justify-between text-slate-600">
                            <span>Pemasukan (+)</span>
                            <span className="font-bold text-[#00875A] text-xs sm:text-sm tabular-nums">
                              {formatIDR(book.omzet)}
                            </span>
                          </div>
                          <div className="flex items-center justify-between text-slate-600">
                            <span>Operasional (-)</span>
                            <span className="font-semibold text-rose-600 tabular-nums">
                              {formatIDR(book.opex)}
                            </span>
                          </div>
                          <div className="flex items-center justify-between text-slate-600">
                            <span>HPP / Bahan Baku</span>
                            <span className="font-semibold text-amber-700 tabular-nums">
                              {formatIDR(book.hpp)}
                            </span>
                          </div>
                          <div className="flex items-center justify-between text-slate-600">
                            <span>Data Aset</span>
                            <span className="font-semibold text-[#1E40AF] tabular-nums">
                              {formatIDR(book.aset ?? 0)}
                            </span>
                          </div>
                        </div>

                        <div className="mt-3.5 sm:mt-4 bg-[#EFF6FF] border border-[#DBEAFE] rounded-xl p-3 sm:p-3.5">
                          <div className="flex items-center justify-between text-[11px] sm:text-xs font-semibold text-slate-600">
                            <span>Laba Bersih Riil</span>
                            <span className="text-[#1E40AF] tabular-nums">
                              Margin {formatDec(margin, 1)}%
                            </span>
                          </div>
                          <div className="text-lg sm:text-xl font-extrabold text-[#1E40AF] tabular-nums mt-1">
                            {formatIDR(netProfit)}
                          </div>
                        </div>
                      </div>

                      {!isEditingMonths && (() => {
                        const isEditableMonth = isBookIndexEditable(globalIdx);
                        return (
                          <div className="grid grid-cols-2 gap-2">
                            <button
                              type="button"
                              onClick={() => openCalendarModal(book)}
                              className="py-2 sm:py-2.5 px-2.5 sm:px-3 rounded-xl text-[11px] sm:text-xs font-semibold flex items-center justify-center gap-1.5 bg-[#EFF6FF] hover:bg-[#DBEAFE] text-[#1E40AF] transition-colors cursor-pointer whitespace-nowrap"
                            >
                              <CalendarDays className="w-3.5 h-3.5 sm:w-4 sm:h-4 shrink-0" />
                              <span>Lihat Kalender</span>
                            </button>
                            {isEditableMonth ? (
                              <button
                                type="button"
                                onClick={() => openBookEditor(book)}
                                className={`py-2 sm:py-2.5 px-2.5 sm:px-3 rounded-xl text-[11px] sm:text-xs font-semibold flex items-center justify-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap ${
                                  book.isCurrentMonth
                                    ? 'bg-[#1E40AF] hover:bg-[#1E3A8A] text-white'
                                    : 'bg-slate-100 hover:bg-slate-200 text-[#0E234E]'
                                }`}
                              >
                                <Calendar className="w-3.5 h-3.5 sm:w-4 sm:h-4 shrink-0" />
                                <span>{book.isCurrentMonth ? 'Kelola Input' : 'Input Data'}</span>
                              </button>
                            ) : (
                              <button
                                type="button"
                                disabled
                                title="Lengkapi bulan sebelumnya secara berurutan agar bulan ini terbuka."
                                className="py-2.5 px-3 rounded-xl text-xs font-semibold flex items-center justify-center gap-1.5 bg-slate-100 text-slate-400 cursor-not-allowed whitespace-nowrap"
                              >
                                <Lock className="w-3.5 h-3.5 shrink-0" />
                                <span>Terkunci</span>
                              </button>
                            )}
                          </div>
                        );
                      })()}
                    </div>
                  );
                })}
              </div>

              {/* 6-Month Pagination Bar (Kelipatan 6) */}
              <div className="bg-white/95 border border-slate-200/80 rounded-2xl px-4 py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div className="text-xs text-slate-600">
                  Menampilkan{' '}
                  <strong className="text-[#0E234E]">
                    Bulan {pageStartIdx + 1}–{Math.min(pageStartIdx + MONTHS_PER_PAGE, visibleBooks.length)}
                  </strong>{' '}
                  dari <strong className="text-[#1E40AF]">{visibleBooks.length} bulan</strong>{' '}
                  <span className="text-slate-400">(Kelipatan 6 bulan / halaman)</span>
                </div>

                <div className="flex items-center gap-1.5 self-start sm:self-auto">
                  <button
                    type="button"
                    onClick={() => setMonthPage((p) => Math.max(1, p - 1))}
                    disabled={safeMonthPage <= 1}
                    aria-label="Halaman bulan sebelumnya"
                    className="h-8 px-2.5 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 disabled:opacity-40 text-xs font-semibold text-[#0E234E] inline-flex items-center gap-1 cursor-pointer disabled:cursor-default"
                  >
                    <ChevronLeft className="w-3.5 h-3.5" />
                    <span>Sebelumnya</span>
                  </button>

                  {Array.from({ length: totalMonthPages }, (_, idx) => {
                    const pageNum = idx + 1;
                    const active = pageNum === safeMonthPage;
                    return (
                      <button
                        key={pageNum}
                        type="button"
                        onClick={() => setMonthPage(pageNum)}
                        aria-current={active ? 'page' : undefined}
                        className={`w-8 h-8 rounded-lg text-xs font-bold tabular-nums transition-colors cursor-pointer ${
                          active
                            ? 'bg-[#1E40AF] text-white shadow-xs'
                            : 'bg-slate-50 hover:bg-slate-100 text-[#0E234E] border border-slate-200'
                        }`}
                      >
                        {pageNum}
                      </button>
                    );
                  })}

                  <button
                    type="button"
                    onClick={() => setMonthPage((p) => Math.min(totalMonthPages, p + 1))}
                    disabled={safeMonthPage >= totalMonthPages}
                    aria-label="Halaman bulan berikutnya"
                    className="h-8 px-2.5 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 disabled:opacity-40 text-xs font-semibold text-[#0E234E] inline-flex items-center gap-1 cursor-pointer disabled:cursor-default"
                  >
                    <span>Berikutnya</span>
                    <ChevronRight className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            </div>
          );
        })()}
      </section>

      {/* Bank Audit Readiness Box */}
      <section className="bg-white/95 rounded-2xl p-4 sm:p-5 border border-slate-200/80 space-y-3">
        <div>
          <h3 className="text-base font-bold text-[#0E234E]">
            Analisis Ambang Batas Beban (HPP + Opex) &amp; Ketahanan Kas
          </h3>
          <p className="text-xs text-slate-500">
            Acuan umum penilaian kelayakan kredit usaha mikro (bukan keputusan bank)
          </p>
        </div>

        <p className="text-sm text-slate-600 leading-relaxed">
          Dalam penilaian kelayakan pinjaman KUR Mikro, bank meneliti kestabilan rasio total beban (HPP + operasional) terhadap omzet agar berada di bawah{' '}
          <strong className="text-[#0E234E]">70%</strong>. Konsistensi pencatatan arus kas digital minimal{' '}
          <strong className="text-[#0E234E]">90 hari</strong> membantu bank menilai konsistensi usaha Anda.
        </p>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div className="p-4 rounded-xl bg-[#F8FAFC] border border-slate-200/70 space-y-1.5">
            <div className="flex justify-between text-xs">
              <span className="font-semibold text-[#0E234E]">Rasio Total Beban (HPP + Opex)</span>
              <span
                className={`font-bold tabular-nums ${
                  !totals.hasBookData
                    ? 'text-slate-500'
                    : totals.hppRatio <= 70
                      ? 'text-[#00875A]'
                      : 'text-rose-600'
                }`}
              >
                {formatDec(totals.hppRatio, 1)}% (
                {!totals.hasBookData
                  ? 'Belum Ada Data'
                  : totals.hppRatio <= 70
                    ? 'Ideal'
                    : 'Melebihi Batas 70%'}
                )
              </span>
            </div>
            <div className="w-full bg-slate-200 h-2 rounded-full overflow-hidden">
              <div
                className={`h-full rounded-full ${
                  totals.hppRatio <= 70
                    ? 'bg-[#00875A]'
                    : 'bg-rose-500'
                }`}
                style={{ width: `${Math.min(100, totals.hppRatio)}%` }}
              />
            </div>
            <span className="text-[11px] text-slate-500 block">
              Batas maksimal rasio beban: 70% dari omzet
            </span>
          </div>

          <div className="p-4 rounded-xl bg-[#F8FAFC] border border-slate-200/70 space-y-1.5">
            <div className="flex justify-between text-xs">
              <span className="font-semibold text-[#0E234E]">Kesiapan Dokumen SAK-EMKM</span>
              <span className="font-bold text-[#1E40AF] tabular-nums">
                {totals.completenessPct}% (
                {totals.completenessPct >= 80
                  ? 'Lengkap'
                  : totals.hasBookData
                    ? 'Berjalan'
                    : 'Menunggu Input'}
                )
              </span>
            </div>
            <div className="w-full bg-slate-200 h-2 rounded-full overflow-hidden">
              <div
                className="bg-[#1E40AF] h-full rounded-full transition-all"
                style={{ width: `${totals.completenessPct}%` }}
              />
            </div>
            <span className="text-[11px] text-slate-500 block">
              Laporan Arus Kas &amp; Kelayakan Usaha
            </span>
          </div>
        </div>
      </section>

      {/* Edit Monthly Book Modal: 2 Pilihan (Input Per Hari vs Input Sekaligus) */}
      {editingBook && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-[#0E234E]/60 backdrop-blur-xs"
          role="dialog"
          aria-modal="true"
        >
          <form
            onSubmit={saveBookEdit}
            className="w-full max-w-2xl max-h-[90vh] bg-white rounded-2xl shadow-[0_24px_60px_-15px_rgba(14,35,78,0.42)] border-0 overflow-hidden flex flex-col"
          >
            <div className="relative overflow-hidden px-3.5 sm:px-5 py-2.5 sm:py-3 bg-[linear-gradient(135deg,#0E234E_0%,#153370_50%,#1E40AF_100%)] text-white flex items-center justify-between gap-2 sm:gap-3 shrink-0">
              <AnimatedBlueBackdrop density="header" />
              <div className="relative z-10 min-w-0">
                <h3 className="text-xs sm:text-base font-bold truncate">Kelola Input {editingBook.monthTitle}</h3>
                <p className="text-[10px] sm:text-[11px] text-blue-100/85 truncate">
                  Pilih metode Input Per Hari atau Input Sekaligus
                </p>
              </div>
              <div className="relative z-10 flex items-center gap-1.5 sm:gap-2 shrink-0">
                <button
                  type="button"
                  onClick={() => {
                    const targetBook = editingBook;
                    setEditingBook(null);
                    openCalendarModal(targetBook);
                  }}
                  className="px-2 sm:px-3 py-1 sm:py-1.5 rounded-lg bg-white/15 hover:bg-white/25 text-white text-[11px] sm:text-xs font-semibold inline-flex items-center gap-1 sm:gap-1.5 cursor-pointer whitespace-nowrap"
                >
                  <CalendarDays className="w-3.5 h-3.5" />
                  <span><span className="hidden sm:inline">Lihat </span>Kalender</span>
                </button>
                <button
                  type="button"
                  onClick={() => setEditingBook(null)}
                  aria-label="Tutup modal input"
                  className="w-7 h-7 sm:w-8 sm:h-8 rounded-full bg-white/10 hover:bg-white/20 flex items-center justify-center cursor-pointer shrink-0"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>

            <div className="p-4 sm:p-5 space-y-3.5 overflow-y-auto flex-1">
              {/* Mode Choice Tabs */}
              <div className="grid grid-cols-2 gap-2 p-1 bg-[#EFF6FF] rounded-xl border border-[#BFDBFE]">
                <button
                  type="button"
                  onClick={() => handleSwitchMode('Harian')}
                  className={`p-2.5 rounded-lg text-left transition-all cursor-pointer flex items-center gap-2 ${
                    editMode === 'Harian'
                      ? 'bg-[#1E40AF] text-white shadow-xs'
                      : 'text-[#0E234E] hover:bg-white'
                  }`}
                >
                  <Calendar className="w-4 h-4 shrink-0" />
                  <div>
                    <div className="text-xs font-bold">Input Per Hari</div>
                    <div
                      className={`text-[10px] ${
                        editMode === 'Harian' ? 'text-blue-100' : 'text-slate-500'
                      }`}
                    >
                      Catatan penjualan &amp; kas per hari
                    </div>
                  </div>
                </button>

                <button
                  type="button"
                  onClick={() => handleSwitchMode('Sekaligus')}
                  className={`p-2.5 rounded-lg text-left transition-all cursor-pointer flex items-center gap-2 ${
                    editMode === 'Sekaligus'
                      ? 'bg-[#1E40AF] text-white shadow-xs'
                      : 'text-[#0E234E] hover:bg-white'
                  }`}
                >
                  <Layers className="w-4 h-4 shrink-0" />
                  <div>
                    <div className="text-xs font-bold">Input Sekaligus</div>
                    <div
                      className={`text-[10px] ${
                        editMode === 'Sekaligus' ? 'text-blue-100' : 'text-slate-500'
                      }`}
                    >
                      Input total rekap 1 bulan penuh
                    </div>
                  </div>
                </button>
              </div>

              {editMode === 'Harian' ? (
                <div className="space-y-3">
                  {/* Daily Input Form */}
                  <div className="bg-[#F8FAFC] rounded-xl p-3 space-y-2.5 border border-[#DBEAFE]">
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-bold text-[#0E234E]">
                        Tambah Catatan Penjualan / Transaksi Per Hari
                      </span>
                      <span className="text-[11px] text-slate-500">
                        4 pos pencatatan tersedia
                      </span>
                    </div>

                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                      {DAILY_CATEGORIES.map((cat) => (
                        <button
                          key={cat.id}
                          type="button"
                          onClick={() => setDailyCategory(cat.id)}
                          className={`py-2 px-2.5 rounded-lg text-xs font-bold border transition-colors cursor-pointer ${
                            dailyCategory === cat.id
                              ? cat.activeBtnClass
                              : 'bg-white text-[#0E234E] border-slate-200 hover:bg-slate-50'
                          }`}
                        >
                          {cat.label}
                        </button>
                      ))}
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                      <div>
                        <div className="flex items-center justify-between gap-2 mb-1">
                          <label className="block text-[11px] font-semibold text-slate-600">
                            Tanggal Transaksi
                          </label>
                          <span className="text-[10px] font-semibold text-[#1E40AF]">
                            Bisa Diubah
                          </span>
                        </div>
                        <input
                          type="date"
                          min={getMonthDateBounds(editingBook.id).minDate}
                          max={getMonthDateBounds(editingBook.id).maxDate}
                          value={syncDateToYm(dailyDate || getDefaultRecapDateForBook(editingBook.id), editingBook.id)}
                          onChange={(e) => {
                            setDailyDate(
                              e.target.value
                                ? syncDateToYm(e.target.value, editingBook.id)
                                : getDefaultRecapDateForBook(editingBook.id)
                            );
                            if (dailyEntryWarning) setDailyEntryWarning(null);
                          }}
                          className="w-full h-10 px-3 rounded-xl bg-white border border-slate-200 text-xs font-semibold text-[#0E234E] cursor-pointer focus:outline-none focus:ring-2 focus:ring-[#1E40AF]/25"
                        />
                      </div>
                      <div className="sm:col-span-2">
                        <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                          Nominal (Rp) *
                        </label>
                        <div className="relative">
                          <span className="absolute left-3 top-1/2 -translate-y-1/2 text-xs font-bold text-[#1E40AF]">
                            Rp
                          </span>
                          <input
                            type="text"
                            inputMode="numeric"
                            placeholder="0"
                            value={dailyAmountText}
                            onChange={(e) => {
                              setDailyAmountText(formatInputDots(e.target.value));
                              if (dailyEntryWarning) setDailyEntryWarning(null);
                            }}
                            className="w-full h-10 pl-9 pr-3 rounded-xl bg-white border border-slate-200 text-sm font-bold tabular-nums text-[#0E234E] placeholder:text-slate-400"
                          />
                        </div>
                      </div>
                    </div>

                    <div className="flex flex-col sm:flex-row gap-2">
                      <input
                        type="text"
                        placeholder={`${
                          DAILY_CATEGORIES.find((c) => c.id === dailyCategory)?.defaultNote ??
                          'Keterangan catatan harian'
                        } (opsional)`}
                        value={dailyNote}
                        onChange={(e) => {
                          setDailyNote(e.target.value);
                          if (dailyEntryWarning) setDailyEntryWarning(null);
                        }}
                        className="flex-1 h-10 px-3 rounded-xl bg-white border border-slate-200 text-xs text-[#0E234E]"
                      />
                      <button
                        type="button"
                        onClick={handleAddDailyEntry}
                        className="h-10 px-4 rounded-xl bg-[#1E40AF] hover:bg-[#1E3A8A] text-white text-xs font-bold inline-flex items-center justify-center gap-1.5 shrink-0 cursor-pointer"
                      >
                        <Plus className="w-4 h-4" />
                        <span>Tambah Catatan</span>
                      </button>
                    </div>

                    {dailyEntryWarning && (
                      <div
                        role="alert"
                        className="flex items-start gap-2 p-2.5 rounded-xl bg-amber-50 border border-amber-200 text-amber-900 text-xs font-medium"
                      >
                        <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
                        <span>{dailyEntryWarning}</span>
                      </div>
                    )}
                  </div>

                  {/* Daily Entries List */}
                  <div className="space-y-2">
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-bold text-[#0E234E]">
                        Catatan Penjualan &amp; Transaksi Harian ({editDailyEntries.length} entri)
                      </span>
                      <span className="text-slate-500">
                        Total otomatis dijumlahkan ke buku bulan ini
                      </span>
                    </div>

                    {editDailyEntries.length === 0 ? (
                      <div className="p-5 rounded-xl bg-slate-50 border border-dashed border-slate-200 text-center text-xs text-slate-500">
                        Belum ada catatan harian untuk bulan ini. Tambahkan catatan Pemasukan (+), Operasional (-), HPP, atau Data Aset di form atas.
                      </div>
                    ) : (
                      <div className="max-h-36 overflow-y-auto space-y-1.5 pr-1">
                        {[...editDailyEntries]
                          .sort((a, b) => b.date.localeCompare(a.date))
                          .map((entry) => {
                            const catMeta = DAILY_CATEGORIES.find(
                              (c) => c.id === entry.category
                            );
                            return (
                              <div
                                key={entry.id}
                                className="flex items-center justify-between gap-3 p-3 rounded-xl bg-white border border-slate-200/80"
                              >
                                <div className="min-w-0 space-y-0.5">
                                  <div className="flex flex-wrap items-center gap-2">
                                    <span className="text-[11px] font-mono-num text-slate-500">
                                      {entry.date}
                                    </span>
                                    <span
                                      className={`px-2 py-0.5 rounded-md border text-[10px] font-bold ${
                                        catMeta?.badgeClass ?? 'bg-slate-100 text-slate-700'
                                      }`}
                                    >
                                      {catMeta?.shortLabel ?? entry.category}
                                    </span>
                                  </div>
                                  <div className="text-xs font-semibold text-[#0E234E] truncate">
                                    {entry.note}
                                  </div>
                                </div>
                                <div className="flex items-center gap-2 shrink-0">
                                  <span
                                    className={`text-xs font-bold tabular-nums ${
                                      entry.category === 'Pemasukan'
                                        ? 'text-[#00875A]'
                                        : entry.category === 'Operasional'
                                          ? 'text-rose-600'
                                          : 'text-[#0E234E]'
                                    }`}
                                  >
                                    {entry.category === 'Pemasukan' ? '+' : ''}
                                    {entry.category === 'Operasional' ? '-' : ''}
                                    {formatIDR(entry.amount)}
                                  </span>
                                  <button
                                    type="button"
                                    onClick={() => handleRemoveDailyEntry(entry.id)}
                                    title="Hapus catatan"
                                    className="w-7 h-7 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50 flex items-center justify-center cursor-pointer"
                                  >
                                    <Trash2 className="w-3.5 h-3.5" />
                                  </button>
                                </div>
                              </div>
                            );
                          })}
                      </div>
                    )}
                  </div>

                  {/* Auto Summary of Daily Entries */}
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 p-3.5 rounded-xl bg-[#EFF6FF] border border-[#BFDBFE] text-xs">
                    <div>
                      <span className="text-[11px] text-slate-600 block">Pemasukan (+)</span>
                      <span className="font-bold text-[#00875A] tabular-nums">
                        {formatIDR(dailyTotals.omzet)}
                      </span>
                    </div>
                    <div>
                      <span className="text-[11px] text-slate-600 block">Operasional (-)</span>
                      <span className="font-bold text-rose-600 tabular-nums">
                        {formatIDR(dailyTotals.opex)}
                      </span>
                    </div>
                    <div>
                      <span className="text-[11px] text-slate-600 block">HPP</span>
                      <span className="font-bold text-[#0E234E] tabular-nums">
                        {formatIDR(dailyTotals.hpp)}
                      </span>
                    </div>
                    <div>
                      <span className="text-[11px] text-slate-600 block">Data Aset</span>
                      <span className="font-bold text-[#1E40AF] tabular-nums">
                        {formatIDR(dailyTotals.aset)}
                      </span>
                    </div>
                  </div>
                </div>
              ) : (
                /* Input Sekaligus Mode (tanpa pilih bulan/tanggal — otomatis ikut tanggal historis saat ini) */
                <div className="space-y-4">
                  <div className="p-3 rounded-xl bg-[#EFF6FF]/75 border border-[#BFDBFE] flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                    <div>
                      <div className="text-xs font-bold text-[#0E234E]">
                        Input Sekaligus · Pencatatan Historis Otomatis
                      </div>
                      <span className="text-[11px] text-slate-600">
                        Tidak perlu memilih bulan atau tanggal. Rekap tersimpan ke{' '}
                        <strong className="text-[#1E40AF]">{editingBook.monthTitle}</strong> dengan jejak pencatatan saat ini ({formatMonthTitleFromYm(currentYm)}).
                      </span>
                    </div>
                    <span className="px-2.5 py-1 rounded-lg bg-white border border-[#BFDBFE] text-[11px] font-bold text-[#1E40AF] whitespace-nowrap self-start sm:self-center">
                      Historis: {new Date().getDate()} {INDONESIAN_MONTHS[new Date().getMonth()]} {new Date().getFullYear()}
                    </span>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                    <div>
                      <label className="block text-xs font-semibold text-slate-700 mb-1">
                        Pemasukan (+) / Omzet Bruto (Rp)
                      </label>
                      <input
                        type="text"
                        inputMode="numeric"
                        placeholder="0"
                        value={editOmzetText}
                        onChange={(e) => {
                          setEditOmzetText(formatInputDots(e.target.value));
                          if (bulkEntryWarning) setBulkEntryWarning(null);
                        }}
                        className="w-full h-10 px-3 rounded-xl bg-slate-50 border border-slate-200 text-sm font-bold tabular-nums text-[#00875A] placeholder:text-slate-400"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-slate-700 mb-1">
                        Operasional (-) / Biaya Operasional (Rp)
                      </label>
                      <input
                        type="text"
                        inputMode="numeric"
                        placeholder="0"
                        value={editOpexText}
                        onChange={(e) => {
                          setEditOpexText(formatInputDots(e.target.value));
                          if (bulkEntryWarning) setBulkEntryWarning(null);
                        }}
                        className="w-full h-10 px-3 rounded-xl bg-slate-50 border border-slate-200 text-sm font-bold tabular-nums text-rose-600 placeholder:text-slate-400"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-slate-700 mb-1">
                        HPP / Bahan Baku (Rp)
                      </label>
                      <input
                        type="text"
                        inputMode="numeric"
                        placeholder="0"
                        value={editHppText}
                        onChange={(e) => {
                          setEditHppText(formatInputDots(e.target.value));
                          if (bulkEntryWarning) setBulkEntryWarning(null);
                        }}
                        className="w-full h-10 px-3 rounded-xl bg-slate-50 border border-slate-200 text-sm font-bold tabular-nums text-[#0E234E] placeholder:text-slate-400"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-slate-700 mb-1">
                        Data Aset Usaha (Rp)
                      </label>
                      <input
                        type="text"
                        inputMode="numeric"
                        placeholder="0"
                        value={editAsetText}
                        onChange={(e) => {
                          setEditAsetText(formatInputDots(e.target.value));
                          if (bulkEntryWarning) setBulkEntryWarning(null);
                        }}
                        className="w-full h-10 px-3 rounded-xl bg-slate-50 border border-slate-200 text-sm font-bold tabular-nums text-[#1E40AF] placeholder:text-slate-400"
                      />
                    </div>
                  </div>

                  {bulkEntryWarning && (
                    <div
                      role="alert"
                      className="flex items-start gap-2 p-2.5 rounded-xl bg-amber-50 border border-amber-200 text-amber-900 text-xs font-medium"
                    >
                      <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
                      <span>{bulkEntryWarning}</span>
                    </div>
                  )}

                  <div className="p-3.5 rounded-xl bg-[#EFF6FF] border border-[#BFDBFE] flex flex-wrap items-center justify-between gap-2 text-xs">
                    <div>
                      <span className="font-semibold text-slate-700">Laba Bersih Terhitung: </span>
                      <span className="font-bold text-[#1E40AF] text-sm tabular-nums">
                        {formatIDR(editOmzet - editHpp - editOpex)}
                      </span>
                    </div>
                    <div>
                      <span className="font-semibold text-slate-700">Total Data Aset: </span>
                      <span className="font-bold text-[#0E234E] tabular-nums">
                        {formatIDR(editAset)}
                      </span>
                    </div>
                  </div>
                </div>
              )}
            </div>

            <div className="px-5 py-3 bg-slate-50 border-t border-slate-100 flex items-center justify-end gap-2 shrink-0">
              <button
                type="button"
                onClick={() => setEditingBook(null)}
                className="px-4 py-2 rounded-lg text-xs font-semibold text-slate-600 hover:bg-slate-200/60 cursor-pointer"
              >
                Batal
              </button>
              <button
                type="submit"
                className="px-4 py-2 rounded-lg bg-[#1E40AF] hover:bg-[#1E3A8A] text-white text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
              >
                <CheckCircle2 className="w-3.5 h-3.5" />
                <span>Simpan Rekap Bulan Ini</span>
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Floating Monthly Calendar View Modal (Compact 100% Laptop Viewport Fit) */}
      {calendarBook && calendarData && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-2 sm:p-3 bg-[#0E234E]/60 backdrop-blur-xs"
          role="dialog"
          aria-modal="true"
          aria-label={`Kalender Transaksi ${calendarBook.monthTitle}`}
          onClick={() => setCalendarBookId(null)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-5xl max-h-[94vh] bg-white rounded-2xl shadow-[0_24px_60px_-15px_rgba(14,35,78,0.42)] border-0 overflow-hidden flex flex-col"
          >
            {/* Compact Header */}
            <div className="relative overflow-hidden px-3.5 sm:px-5 py-2.5 bg-[linear-gradient(135deg,#0E234E_0%,#153370_50%,#1E40AF_100%)] text-white flex items-center justify-between gap-2.5 sm:gap-3 shrink-0">
              <AnimatedBlueBackdrop density="header" />
              <div className="relative z-10 flex items-center gap-2 sm:gap-2.5 min-w-0">
                <div className="w-7 h-7 sm:w-8 sm:h-8 rounded-lg bg-white/15 flex items-center justify-center shrink-0">
                  <CalendarDays className="w-3.5 h-3.5 sm:w-4 sm:h-4 text-[#93C5FD]" />
                </div>
                <div className="min-w-0">
                  <h3 className="text-xs sm:text-base font-bold truncate">
                    Kalender · {calendarBook.monthTitle}
                    {activeOutlet ? ` (${activeOutlet.shortName})` : ''}
                  </h3>
                  <p className="text-[10px] sm:text-[11px] text-blue-100/85 truncate">
                    Klik tanggal untuk melihat rincian catatan harian
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setCalendarBookId(null)}
                aria-label="Tutup kalender transaksi"
                className="relative z-10 w-7 h-7 rounded-full bg-white/10 hover:bg-white/20 flex items-center justify-center shrink-0 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Compact Category Color Legend */}
            <div className="px-3.5 sm:px-5 py-2 bg-[#F8FAFC] border-b border-slate-200/80 flex flex-wrap items-center justify-between gap-2 shrink-0">
              <div className="flex flex-wrap items-center gap-2.5 sm:gap-3.5 text-[11px] font-semibold text-slate-700">
                {DAILY_CATEGORIES.map((cat) => (
                  <div key={cat.id} className="inline-flex items-center gap-1.5">
                    <span className={`w-2.5 h-2.5 rounded-full ${cat.dotClass}`} />
                    <span>{cat.label}</span>
                  </div>
                ))}
              </div>
              <div className="text-[11px] font-semibold text-[#1E40AF] tabular-nums">
                {calendarData.activeDaysCount > 0
                  ? calendarBook.mode === 'Sekaligus'
                    ? `Rekap Sekaligus tercatat pada ${calendarData.activeDaysCount} tanggal`
                    : `${calendarData.activeDaysCount} hari memiliki catatan harian`
                  : 'Belum ada catatan tercatat'}
              </div>
            </div>

            {/* Compact Calendar Grid + Selected Day Detail */}
            <div className="p-2.5 sm:p-4 grid grid-cols-1 lg:grid-cols-12 gap-3.5 flex-1 min-h-0 overflow-y-auto">
              {/* Left: Monthly Calendar Grid */}
              <div className="lg:col-span-8 space-y-1.5">
                <div className="grid grid-cols-7 gap-1 text-center">
                  {WEEKDAY_LABELS.map((dayName, idx) => (
                    <div
                      key={dayName}
                      className={`py-1 text-[10px] font-bold uppercase tracking-wider ${
                        idx === 6 ? 'text-rose-600' : 'text-slate-500'
                      }`}
                    >
                      {dayName}
                    </div>
                  ))}
                </div>

                <div className="grid grid-cols-7 gap-1">
                  {calendarData.cells.map((cell, idx) => {
                    if (!cell) {
                      return (
                        <div
                          key={`empty-${idx}`}
                          className="h-[44px] sm:h-[48px] rounded-lg bg-slate-50/60 border border-slate-100"
                        />
                      );
                    }

                    const dayEntries = calendarData.entriesByDate[cell.isoDate] ?? [];
                    const isSelected = selectedCalendarDate === cell.isoDate;
                    const hasEntries = dayEntries.length > 0;

                    const categoryTotals = DAILY_CATEGORIES.map((cat) => ({
                      cat,
                      total: dayEntries
                        .filter((e) => e.category === cat.id)
                        .reduce((sum, e) => sum + e.amount, 0),
                    })).filter((item) => item.total > 0);

                    const primaryCategory = categoryTotals[0];

                    return (
                      <button
                        key={cell.isoDate}
                        type="button"
                        onClick={() => {
                          setSelectedCalendarDate(cell.isoDate);
                          setEditingCalEntryId(null);
                        }}
                        className={`h-[44px] sm:h-[48px] p-1 sm:p-1.5 rounded-lg border text-left flex flex-col justify-between transition-all cursor-pointer overflow-hidden ${
                          isSelected
                            ? 'bg-[#EFF6FF] border-[#1E40AF] ring-2 ring-[#1E40AF]/20'
                            : hasEntries
                              ? 'bg-white border-slate-200 hover:border-[#93C5FD] hover:bg-slate-50/70'
                              : 'bg-slate-50/40 border-slate-100 hover:border-slate-200 hover:bg-white'
                        }`}
                      >
                        <div className="flex items-center justify-between w-full">
                          <span
                            className={`text-[10px] sm:text-[11px] font-bold leading-none tabular-nums ${
                              isSelected
                                ? 'text-[#1E40AF]'
                                : hasEntries
                                  ? 'text-[#0E234E]'
                                  : 'text-slate-400'
                            }`}
                          >
                            {cell.day}
                          </span>
                          {hasEntries && (
                            <span className="inline-flex items-center gap-0.5">
                              {categoryTotals.map(({ cat }) => (
                                <span
                                  key={cat.id}
                                  className={`w-1.5 h-1.5 rounded-full ${cat.dotClass}`}
                                />
                              ))}
                            </span>
                          )}
                        </div>

                        {primaryCategory ? (
                          <div className="flex items-center gap-1 w-full">
                            <div
                              className={`hidden sm:block flex-1 min-w-0 px-1 py-0.5 rounded text-[9px] leading-none font-bold truncate tabular-nums ${primaryCategory.cat.cellChipClass}`}
                            >
                              {primaryCategory.cat.id === 'Pemasukan'
                                ? `+${formatShortIDR(primaryCategory.total)}`
                                : primaryCategory.cat.id === 'Operasional'
                                  ? `-${formatShortIDR(primaryCategory.total)}`
                                  : `${primaryCategory.cat.shortLabel} ${formatShortIDR(primaryCategory.total)}`}
                            </div>
                            <span
                              className={`sm:hidden text-[9px] font-bold leading-none tabular-nums truncate ${
                                primaryCategory.cat.id === 'Pemasukan'
                                  ? 'text-[#00875A]'
                                  : primaryCategory.cat.id === 'Operasional'
                                    ? 'text-rose-600'
                                    : 'text-[#1E40AF]'
                              }`}
                            >
                              {categoryTotals.length}x
                            </span>
                            {categoryTotals.length > 1 && (
                              <span className="hidden sm:inline text-[8px] font-bold text-slate-500 shrink-0">
                                +{categoryTotals.length - 1}
                              </span>
                            )}
                          </div>
                        ) : (
                          <span className="text-[9px] text-slate-300 leading-none">—</span>
                        )}
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Right: Compact Selected Date Detail Panel */}
              <div className="lg:col-span-4 bg-[#F8FAFC] border border-slate-200/80 rounded-xl p-3.5 flex flex-col justify-between gap-2.5">
                {(() => {
                  const selectedEntries =
                    calendarData.entriesByDate[selectedCalendarDate] ?? [];
                  const dayIncome = selectedEntries
                    .filter((e) => e.category === 'Pemasukan')
                    .reduce((s, e) => s + e.amount, 0);
                  const dayOpex = selectedEntries
                    .filter((e) => e.category === 'Operasional')
                    .reduce((s, e) => s + e.amount, 0);
                  const dayHpp = selectedEntries
                    .filter((e) => e.category === 'HPP')
                    .reduce((s, e) => s + e.amount, 0);
                  const dayAset = selectedEntries
                    .filter((e) => e.category === 'Data Aset')
                    .reduce((s, e) => s + e.amount, 0);

                  return (
                    <>
                      <div className="space-y-2.5 min-h-0">
                        <div className="border-b border-slate-200 pb-2">
                          <div className="text-[10px] font-semibold uppercase tracking-wider text-[#1E40AF]">
                            Detail Tanggal Dipilih
                          </div>
                          <div className="text-xs sm:text-sm font-bold text-[#0E234E] mt-0.5">
                            {formatFullIndonesianDate(selectedCalendarDate)}
                          </div>
                        </div>

                        {editingCalEntryId ? (
                          <form
                            onSubmit={handleSaveCalendarEntryEdit}
                            className="p-3 rounded-xl bg-white border border-[#BFDBFE] space-y-2.5"
                          >
                            <div className="flex items-center justify-between">
                              <span className="text-xs font-bold text-[#0E234E]">
                                Edit Catatan Transaksi
                              </span>
                              <button
                                type="button"
                                onClick={() => setEditingCalEntryId(null)}
                                className="text-[11px] font-semibold text-slate-500 hover:text-[#0E234E] cursor-pointer"
                              >
                                Batal
                              </button>
                            </div>

                            <div className="grid grid-cols-2 gap-1.5">
                              {DAILY_CATEGORIES.map((cat) => (
                                <button
                                  key={cat.id}
                                  type="button"
                                  onClick={() => setCalEditCategory(cat.id)}
                                  className={`py-1.5 px-2 rounded-lg text-[10px] font-bold border transition-colors cursor-pointer ${
                                    calEditCategory === cat.id
                                      ? cat.activeBtnClass
                                      : 'bg-slate-50 text-[#0E234E] border-slate-200 hover:bg-slate-100'
                                  }`}
                                >
                                  {cat.label}
                                </button>
                              ))}
                            </div>

                            <div className="grid grid-cols-2 gap-2">
                              <div>
                                <div className="flex items-center justify-between gap-1 mb-0.5">
                                  <label className="block text-[10px] font-semibold text-slate-600">
                                    Tanggal *
                                  </label>
                                  <button
                                    type="button"
                                    onClick={() => setCalEditDate('')}
                                    disabled={!calEditDate}
                                    className={`inline-flex items-center gap-0.5 text-[10px] font-semibold ${
                                      calEditDate
                                        ? 'text-slate-500 hover:text-rose-600 cursor-pointer'
                                        : 'text-slate-300 cursor-default'
                                    }`}
                                  >
                                    <RotateCcw className="w-2.5 h-2.5" />
                                    <span>Reset</span>
                                  </button>
                                </div>
                                <input
                                  type="date"
                                  required
                                  min={getMonthDateBounds(calendarBook.id).minDate}
                                  max={getMonthDateBounds(calendarBook.id).maxDate}
                                  value={calEditDate}
                                  onChange={(e) =>
                                    setCalEditDate(
                                      e.target.value
                                        ? syncDateToYm(e.target.value, calendarBook.id)
                                        : ''
                                    )
                                  }
                                  className={`w-full h-8 px-2 rounded-lg bg-slate-50 border border-slate-200 text-[11px] font-medium ${
                                    calEditDate ? 'text-[#0E234E]' : 'text-slate-400'
                                  }`}
                                />
                              </div>
                              <div>
                                <label className="block text-[10px] font-semibold text-slate-600 mb-0.5">
                                  Nominal (Rp)
                                </label>
                                <input
                                  type="text"
                                  required
                                  placeholder="0"
                                  value={calEditAmountText}
                                  onChange={(e) =>
                                    setCalEditAmountText(formatInputDots(e.target.value))
                                  }
                                  className="w-full h-8 px-2 rounded-lg bg-slate-50 border border-slate-200 text-xs font-bold tabular-nums text-[#0E234E] placeholder:text-slate-400"
                                />
                              </div>
                            </div>

                            <div>
                              <label className="block text-[10px] font-semibold text-slate-600 mb-0.5">
                                Keterangan
                              </label>
                              <input
                                type="text"
                                value={calEditNote}
                                onChange={(e) => setCalEditNote(e.target.value)}
                                className="w-full h-8 px-2.5 rounded-lg bg-slate-50 border border-slate-200 text-[11px] text-[#0E234E]"
                              />
                            </div>

                            <div className="flex items-center justify-end gap-1.5 pt-1">
                              <button
                                type="button"
                                onClick={() => setEditingCalEntryId(null)}
                                className="px-2.5 py-1.5 rounded-lg text-[11px] font-semibold text-slate-600 hover:bg-slate-100 cursor-pointer"
                              >
                                Batal
                              </button>
                              <button
                                type="submit"
                                className="px-3 py-1.5 rounded-lg bg-[#1E40AF] hover:bg-[#1E3A8A] text-white text-[11px] font-bold cursor-pointer"
                              >
                                Simpan Perubahan
                              </button>
                            </div>
                          </form>
                        ) : selectedEntries.length > 0 ? (
                          <>
                            <div className="grid grid-cols-2 gap-1.5 text-[11px]">
                              <div className="p-2 rounded-lg bg-white border border-emerald-200/80">
                                <span className="text-[10px] text-slate-500 block">
                                  Pemasukan (+)
                                </span>
                                <span className="font-bold text-[#00875A] tabular-nums">
                                  {formatIDR(dayIncome)}
                                </span>
                              </div>
                              <div className="p-2 rounded-lg bg-white border border-rose-200/80">
                                <span className="text-[10px] text-slate-500 block">
                                  Operasional (-)
                                </span>
                                <span className="font-bold text-rose-600 tabular-nums">
                                  {formatIDR(dayOpex)}
                                </span>
                              </div>
                              <div className="p-2 rounded-lg bg-white border border-amber-200/80">
                                <span className="text-[10px] text-slate-500 block">HPP</span>
                                <span className="font-bold text-amber-700 tabular-nums">
                                  {formatIDR(dayHpp)}
                                </span>
                              </div>
                              <div className="p-2 rounded-lg bg-white border border-blue-200/80">
                                <span className="text-[10px] text-slate-500 block">
                                  Data Aset
                                </span>
                                <span className="font-bold text-[#1E40AF] tabular-nums">
                                  {formatIDR(dayAset)}
                                </span>
                              </div>
                            </div>

                            <div className="space-y-1.5 max-h-[145px] overflow-y-auto pr-1">
                              {selectedEntries.map((entry) => {
                                const catMeta = DAILY_CATEGORIES.find(
                                  (c) => c.id === entry.category
                                );
                                return (
                                  <div
                                    key={entry.id}
                                    className="p-2 rounded-lg bg-white border border-slate-200/80 space-y-1"
                                  >
                                    <div className="flex items-center justify-between gap-2">
                                      <span
                                        className={`px-1.5 py-0.5 rounded border text-[9px] font-bold ${
                                          catMeta?.badgeClass ?? 'bg-slate-100 text-slate-700'
                                        }`}
                                      >
                                        {catMeta?.shortLabel ?? entry.category}
                                      </span>
                                      <span
                                        className={`text-[11px] font-bold tabular-nums ${
                                          entry.category === 'Pemasukan'
                                            ? 'text-[#00875A]'
                                            : entry.category === 'Operasional'
                                              ? 'text-rose-600'
                                              : entry.category === 'HPP'
                                                ? 'text-amber-700'
                                                : 'text-[#1E40AF]'
                                        }`}
                                      >
                                        {entry.category === 'Pemasukan' ? '+' : ''}
                                        {entry.category === 'Operasional' ? '-' : ''}
                                        {formatIDR(entry.amount)}
                                      </span>
                                    </div>
                                    <div className="flex items-center justify-between gap-2">
                                      <div className="text-[11px] text-[#0E234E] font-medium leading-snug min-w-0 truncate">
                                        {entry.note}
                                        {entry.outletName && !activeOutlet
                                          ? ` (${entry.outletName})`
                                          : ''}
                                      </div>
                                      {isCalendarBookEditable && (
                                        <div className="flex items-center gap-1 shrink-0">
                                          <button
                                            type="button"
                                            onClick={() => startEditingCalendarEntry(entry)}
                                            className="px-1.5 py-0.5 rounded bg-[#EFF6FF] hover:bg-[#DBEAFE] text-[#1E40AF] text-[10px] font-bold inline-flex items-center gap-1 cursor-pointer"
                                            title="Edit catatan ini"
                                          >
                                            <Pencil className="w-2.5 h-2.5" />
                                            <span>Edit</span>
                                          </button>
                                          <button
                                            type="button"
                                            onClick={() => handleDeleteCalendarEntry(entry.id)}
                                            className="p-1 rounded text-slate-400 hover:text-rose-600 hover:bg-rose-50 cursor-pointer"
                                            title="Hapus catatan ini"
                                            aria-label="Hapus catatan"
                                          >
                                            <Trash2 className="w-3 h-3" />
                                          </button>
                                        </div>
                                      )}
                                    </div>
                                  </div>
                                );
                              })}
                            </div>
                          </>
                        ) : (
                          <div className="p-4 rounded-xl bg-white border border-dashed border-slate-200 text-center space-y-1">
                            <div className="text-xs font-semibold text-[#0E234E]">
                              Belum Ada Catatan Harian
                            </div>
                            <p className="text-[11px] text-slate-500">
                              Tidak ada entri Pemasukan, Operasional, HPP, atau Data Aset pada tanggal ini.
                            </p>
                          </div>
                        )}
                      </div>

                      {isCalendarBookEditable ? (
                        <button
                          type="button"
                          onClick={() => {
                            const targetBook = calendarBook;
                            const targetDate = selectedCalendarDate;
                            setCalendarBookId(null);
                            openBookEditor(targetBook, targetDate, 'Harian');
                          }}
                          className="w-full h-9 px-3 rounded-xl bg-[#1E40AF] hover:bg-[#1E3A8A] text-white text-xs font-bold inline-flex items-center justify-center gap-1.5 transition-colors cursor-pointer shrink-0"
                        >
                          <Plus className="w-3.5 h-3.5" />
                          <span>Tambah Catatan di Tanggal Ini</span>
                        </button>
                      ) : (
                        <div className="w-full px-3 py-2 rounded-xl bg-slate-100 border border-slate-200 text-slate-500 text-[11px] font-semibold inline-flex items-center justify-center gap-1.5 shrink-0 text-center">
                          <Lock className="w-3.5 h-3.5 shrink-0" />
                          <span>Bulan terkunci · Lengkapi bulan sebelumnya secara berurutan</span>
                        </div>
                      )}
                    </>
                  );
                })()}
              </div>
            </div>

            {/* Compact Footer Summary & Close */}
            <div className="px-3.5 sm:px-5 py-2.5 bg-slate-50 border-t border-slate-200/80 flex flex-col sm:flex-row sm:items-center justify-between gap-2 shrink-0">
              <div className="flex flex-wrap items-center gap-x-3 sm:gap-x-4 gap-y-1 text-[11px] sm:text-xs">
                <span>
                  <span className="text-slate-500">Pemasukan: </span>
                  <strong className="text-[#00875A] tabular-nums">
                    {formatIDR(calendarBook.omzet)}
                  </strong>
                </span>
                <span>
                  <span className="text-slate-500">Operasional: </span>
                  <strong className="text-rose-600 tabular-nums">
                    {formatIDR(calendarBook.opex)}
                  </strong>
                </span>
                <span>
                  <span className="text-slate-500">HPP: </span>
                  <strong className="text-amber-700 tabular-nums">
                    {formatIDR(calendarBook.hpp)}
                  </strong>
                </span>
                <span>
                  <span className="text-slate-500">Data Aset: </span>
                  <strong className="text-[#1E40AF] tabular-nums">
                    {formatIDR(calendarBook.aset ?? 0)}
                  </strong>
                </span>
              </div>
              <div className="flex items-center gap-2 self-end sm:self-auto">
                {isCalendarBookEditable && (
                  <button
                    type="button"
                    onClick={() => {
                      const targetBook = calendarBook;
                      setCalendarBookId(null);
                      openBookEditor(targetBook);
                    }}
                    className="px-3.5 py-1.5 rounded-lg bg-[#EFF6FF] hover:bg-[#DBEAFE] text-[#1E40AF] text-xs font-bold cursor-pointer whitespace-nowrap"
                  >
                    Kelola Input Bulan
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => setCalendarBookId(null)}
                  className="px-3.5 py-1.5 rounded-lg bg-slate-200/80 hover:bg-slate-300/70 text-[#0E234E] text-xs font-bold cursor-pointer"
                >
                  Tutup
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Reset Period Confirmation Modal */}
      {showResetConfirm && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 backdrop-blur-xs p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="reset-confirm-title"
        >
          <div className="bg-white rounded-2xl border-0 shadow-[0_24px_60px_-15px_rgba(14,35,78,0.42)] max-w-md w-full p-5 sm:p-6 space-y-4">
            <div className="flex items-start gap-3.5">
              <div className="w-11 h-11 rounded-2xl bg-rose-50 border border-rose-200 text-rose-600 flex items-center justify-center shrink-0">
                <AlertTriangle className="w-5 h-5" />
              </div>
              <div className="space-y-1">
                <h3
                  id="reset-confirm-title"
                  className="text-base sm:text-lg font-extrabold text-[#0E234E]"
                >
                  Anda yakin ingin menghapus semuanya?
                </h3>
                <p className="text-xs sm:text-sm text-slate-600 leading-relaxed">
                  Tindakan ini akan mereset seluruh tampilan daftar bulan pada{' '}
                  <strong className="text-[#0E234E]">
                    {activeOutlet?.name ?? 'outlet ini'}
                  </strong>{' '}
                  dan mengembalikan Anda ke pilihan rentang bulan awal.
                </p>
              </div>
            </div>

            <div className="flex items-center justify-end gap-2.5 pt-2">
              <button
                type="button"
                onClick={() => setShowResetConfirm(false)}
                className="px-4 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs sm:text-sm font-semibold cursor-pointer transition-colors"
              >
                Batal
              </button>
              <button
                type="button"
                onClick={() => {
                  setShowResetConfirm(false);
                  setShowPeriodBar(false);
                  setIsEditingMonths(false);
                  setMarkedDeleteIndices([]);
                  setEditingBook(null);
                  setCalendarBookId(null);
                  if (onApplyPeriodAndClear) {
                    onApplyPeriodAndClear(null, 'ALL');
                  } else {
                    onUpdatePeriodSetup(null);
                  }
                  onShowToast('Semua data transaksi dan periode bulan pada toko ini telah direset.');
                }}
                className="px-4 py-2 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-xs sm:text-sm font-bold inline-flex items-center gap-1.5 cursor-pointer transition-colors"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                <span>Ya, Hapus Semua</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Populated Month Removal Confirmation Modal (Ubah Bulan lebih pendek / Edit Bulan) */}
      {pendingMonthRemovalConfirm && (() => {
        const shortNames = pendingMonthRemovalConfirm.removedPopulatedBooks.map(
          (b) => INDONESIAN_MONTHS[parseYearMonth(b.id).monthIndex]
        );
        const headlineMonths =
          shortNames.length === 1
            ? shortNames[0]
            : shortNames.length === 2
              ? `${shortNames[0]} dan ${shortNames[1]}`
              : `${shortNames.slice(0, -1).join(', ')}, dan ${shortNames[shortNames.length - 1]}`;

        return (
          <div
            className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 backdrop-blur-xs p-4"
            role="dialog"
            aria-modal="true"
            aria-labelledby="shrink-confirm-title"
          >
            <div className="bg-white rounded-2xl border-0 shadow-[0_24px_60px_-15px_rgba(14,35,78,0.42)] max-w-md w-full p-5 sm:p-6 space-y-4">
              <div className="flex items-start gap-3.5">
                <div className="w-11 h-11 rounded-2xl bg-amber-50 border border-amber-200 text-amber-600 flex items-center justify-center shrink-0">
                  <AlertTriangle className="w-5 h-5" />
                </div>
                <div className="space-y-1.5">
                  <h3
                    id="shrink-confirm-title"
                    className="text-base sm:text-lg font-extrabold text-[#0E234E]"
                  >
                    {headlineMonths} telah terisi, apakah Anda ingin menghapus?
                  </h3>
                  <p className="text-xs sm:text-sm text-slate-600 leading-relaxed">
                    Mengubah ke durasi yang lebih kecil akan menghapus data transaksi yang sudah Anda isi pada bulan{' '}
                    <strong className="text-[#0E234E]">
                      {pendingMonthRemovalConfirm.removedPopulatedBooks
                        .map((b) => b.monthTitle)
                        .join(', ')}
                    </strong>
                    .
                  </p>
                </div>
              </div>

              <div className="rounded-xl bg-rose-50/70 border border-rose-200/80 p-3 space-y-1.5 max-h-32 overflow-y-auto">
                {pendingMonthRemovalConfirm.removedPopulatedBooks.map((b) => (
                  <div
                    key={b.id}
                    className="flex items-center justify-between gap-2 text-xs text-[#0E234E]"
                  >
                    <span className="font-bold">{b.monthTitle}</span>
                    <span className="tabular-nums text-rose-700 font-semibold">
                      Pemasukan {formatIDR(b.omzet)}
                    </span>
                  </div>
                ))}
              </div>

              <div className="flex items-center justify-end gap-2.5 pt-1">
                <button
                  type="button"
                  onClick={() => setPendingMonthRemovalConfirm(null)}
                  className="px-4 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs sm:text-sm font-semibold cursor-pointer transition-colors"
                >
                  Batal
                </button>
                <button
                  type="button"
                  onClick={() => {
                    const pending = pendingMonthRemovalConfirm;
                    setPendingMonthRemovalConfirm(null);
                    if (onApplyPeriodAndClear) {
                      onApplyPeriodAndClear(pending.nextSetup, pending.removedAllYms);
                    } else {
                      onUpdatePeriodSetup(pending.nextSetup);
                    }
                    setEditingBook(null);
                    setCalendarBookId(null);
                    setShowPeriodBar(false);
                    setIsEditingMonths(false);
                    setMarkedDeleteIndices([]);
                    setMonthPage(1);
                    onShowToast(pending.toastText);
                  }}
                  className="px-4 py-2 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-xs sm:text-sm font-bold inline-flex items-center gap-1.5 cursor-pointer transition-colors"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  <span>Ya, Hapus</span>
                </button>
              </div>
            </div>
          </div>
        );
      })()}
    </div>
  );
};
