import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowRight,
  Bell,
  Building2,
  Calendar,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  CreditCard,
  Eye,
  FileText,
  Home,
  Landmark,
  Package,
  PieChart,
  Plus,
  RefreshCw,
  RotateCcw,
  Save,
  Search,
  ShieldCheck,
  Store,
  Truck,
  Wallet,
  X,
} from 'lucide-react';
import { AnimatedBlueBackdrop } from '../components/AnimatedBlueBackdrop';
import {
  bookHasData,
  computeDueDaysRemaining,
  formatDueCountdownLabel,
  formatIDR,
  formatInputDots,
  formatMonthTitleFromYm,
  formatShortIndonesianDate,
  formatTightIDR,
  getCurrentYearMonth,
  getEarliestAllowedYearMonth,
  getTodayIsoDate,
  parseDigits,
  formatDec,
} from '../data/mockData';
import { MonthlyBook, Outlet, PageRoute, UtangItem, UtangPayment } from '../types';

interface UtangViewProps {
  outlets?: Outlet[];
  selectedOutletId?: string;
  onSelectOutlet?: (id: string) => void;
  items: UtangItem[];
  payments: UtangPayment[];
  books?: MonthlyBook[];
  syncedPaymentIds?: string[];
  unsyncedPaymentsCount?: number;
  onSyncToCashBook?: () => void;
  monthlyOmzet?: number;
  totalOmzet?: number;
  /** Jumlah bulan lengkap yang menjadi dasar rata-rata omzet. */
  completeMonthsCount?: number;
  monthlyNetProfit?: number;
  ownerEmail?: string;
  onOpenSimulator?: (tab: 'kur' | 'hpp') => void;
  onUpdateDueDate?: (id: string, nextDueDate: string) => void;
  onRecordPayment: (id: string, amount: number, channel: string, note: string, payDateIso: string, category: 'Operasional' | 'HPP' | 'Data Aset') => void;
  onAddUtang: (
    newItem: Omit<UtangItem, 'id' | 'invoiceNo' | 'dueDaysRemaining' | 'status'> & {
      invoiceNo?: string;
    }
  ) => void;
  onNavigate: (route: PageRoute) => void;
  onOpenReportPreview?: () => void;
  onShowToast: (message: string) => void;
}

function generateDefaultUtangInvoiceNo(): string {
  const y = new Date().getFullYear();
  const seq = String(Math.floor(100 + Math.random() * 899));
  return `UTG-${y}-${seq}`;
}

export const UtangView: React.FC<UtangViewProps> = ({
  outlets = [],
  selectedOutletId = 'all',
  onSelectOutlet,
  items,
  payments,
  books = [],
  syncedPaymentIds = [],
  unsyncedPaymentsCount = 0,
  onSyncToCashBook,
  monthlyOmzet = 0,
  totalOmzet = 0,
  completeMonthsCount = 0,
  monthlyNetProfit = 0,
  onOpenSimulator,
  onUpdateDueDate,
  onRecordPayment,
  onAddUtang,
  onNavigate,
  onOpenReportPreview,
  onShowToast,
}) => {
  const activeOutlet = useMemo(
    () => outlets.find((o) => o.id === selectedOutletId) ?? null,
    [outlets, selectedOutletId]
  );
  const [showNewModal, setShowNewModal] = useState(false);
  const [showRecommendationModal, setShowRecommendationModal] = useState(false);
  const [showCashbookModal, setShowCashbookModal] = useState(false);
  const [showEmptyCashbookWarning, setShowEmptyCashbookWarning] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [filterStatus, setFilterStatus] = useState<'all' | 'urgent' | 'partial' | 'paid'>('all');
  const [sortBy, setSortBy] = useState<'tempo_asc' | 'nominal_desc'>('tempo_asc');
  const [paymentPage, setPaymentPage] = useState(1);

  // Pay modal
  const [payingItem, setPayingItem] = useState<UtangItem | null>(null);
  const [payAmountText, setPayAmountText] = useState('');
  const [payDate, setPayDate] = useState(() => getTodayIsoDate());
  const [payChannel, setPayChannel] = useState('BCA Operasional Toko');
  const [payCategory, setPayCategory] = useState<'Operasional' | 'HPP' | 'Data Aset'>('Operasional');
  // Saran kategori Buku Kas mengikuti jenis utangnya; tetap bisa diubah di form.
  useEffect(() => {
    if (!payingItem) return;
    setPayCategory(
      payingItem.category === 'bahan-baku' ? 'HPP' : payingItem.category === 'mesin' ? 'Data Aset' : 'Operasional'
    );
  }, [payingItem]);
  const [payNote, setPayNote] = useState('');

  // Detail modal
  const [detailItemId, setDetailItemId] = useState<string | null>(null);
  const [editingDueDate, setEditingDueDate] = useState('');

  // Create Utang form state
  const [invoiceNoInput, setInvoiceNoInput] = useState('');
  const [creditorType, setCreditorType] = useState('Pemasok / Supplier Bahan');
  const [creditorName, setCreditorName] = useState('');
  const [nominalText, setNominalText] = useState('');
  const [category, setCategory] = useState<UtangItem['category']>('bahan-baku');
  const [description, setDescription] = useState('');
  const [issueDate, setIssueDate] = useState(() => getTodayIsoDate());
  const [dueDate, setDueDate] = useState('');

  const detailItem = useMemo(
    () => (detailItemId ? items.find((i) => i.id === detailItemId) ?? null : null),
    [detailItemId, items]
  );

  const summary = useMemo(() => {
    const activeItems = items.filter((i) => i.totalAmount - i.paidAmount > 0);
    const totalActive = activeItems.reduce((s, i) => s + (i.totalAmount - i.paidAmount), 0);
    const dueSoonItems = activeItems.filter((i) => computeDueDaysRemaining(i.dueDate) <= 7);
    const dueSoonTotal = dueSoonItems.reduce((s, i) => s + (i.totalAmount - i.paidAmount), 0);
    const overdueCount = activeItems.filter((i) => computeDueDaysRemaining(i.dueDate) < 0).length;
    const paidThisMonth = payments.reduce((s, p) => s + p.amount, 0);

    // Basis = rata-rata omzet bulan lengkap. Omzet bulan berjalan yang baru sebagian tidak dipakai.
    const omzetBasis = monthlyOmzet;
    const hasOmzetBasis = omzetBasis > 0;
    const dsrNum = totalActive === 0 ? 0 : hasOmzetBasis ? (totalActive / omzetBasis) * 100 : 100;

    const dsrLabel =
      totalActive === 0
        ? {
            statusText: 'Bebas Utang (0%)',
            textClass: 'text-[#00875A]',
            footerText: 'Kapasitas kredit usaha dalam kondisi penuh',
          }
        : !hasOmzetBasis
          ? {
              statusText: 'Data Belum Cukup',
              textClass: 'text-slate-500',
              footerText: 'Rasio dihitung setelah ada minimal 1 bulan pencatatan lengkap',
            }
          : dsrNum < 30
            ? {
                statusText: 'Sangat Sehat (<30%)',
                textClass: 'text-[#00875A]',
                footerText: 'Memenuhi batas aman SLIK OJK & KUR bank',
              }
            : dsrNum <= 50
              ? {
                  statusText: 'Waspada (30%–50%)',
                  textClass: 'text-amber-600',
                  footerText: 'Prioritaskan pelunasan supplier sebelum tambah utang',
                }
              : {
                  statusText: 'Tinggi (>50%)',
                  textClass: 'text-red-600',
                  footerText: 'Kendalikan beban utang terhadap omzet toko',
                };

    return {
      totalActive,
      activeCount: activeItems.length,
      dueSoonTotal,
      dueSoonCount: dueSoonItems.length,
      overdueCount,
      paidThisMonth,
      omzetBasis,
      hasOmzetBasis,
      dsrNum,
      dsrDisplay: totalActive === 0 ? '0,0%' : !hasOmzetBasis ? '—' : `${formatDec(dsrNum, 1)}%`,
      dsrLabel,
    };
  }, [items, payments, monthlyOmzet, totalOmzet]);

  const syncedPaymentSet = useMemo(() => new Set(syncedPaymentIds), [syncedPaymentIds]);

  const cashBookSummary = useMemo(() => {
    const populatedBooks = books.filter((b) => bookHasData(b));
    const totalBookOmzet = books.reduce((s, b) => s + b.omzet, 0);
    const totalBookHpp = books.reduce((s, b) => s + b.hpp, 0);
    const totalBookOpex = books.reduce((s, b) => s + b.opex, 0);
    const netCash = totalBookOmzet - totalBookHpp - totalBookOpex;
    const recentDailyEntries = populatedBooks
      .flatMap((book) =>
        (book.dailyEntries ?? []).map((entry) => ({
          ...entry,
          monthTitle: book.monthTitle,
        }))
      )
      .sort((a, b) => b.date.localeCompare(a.date));
    const hasBookCash = populatedBooks.length > 0;
    return {
      populatedBooks: [...populatedBooks].reverse(),
      recentDailyEntries,
      totalBookOmzet,
      totalBookHpp,
      totalBookOpex,
      netCash,
      hasBookCash,
    };
  }, [books]);

  const filteredItems = useMemo(() => {
    return items
      .filter((item) => {
        const remaining = item.totalAmount - item.paidAmount;
        const liveDays = computeDueDaysRemaining(item.dueDate);
        if (filterStatus === 'urgent' && (remaining <= 0 || liveDays > 7)) return false;
        if (filterStatus === 'partial' && (remaining <= 0 || item.paidAmount === 0)) return false;
        if (filterStatus === 'paid' && remaining > 0) return false;

        if (searchQuery.trim()) {
          const q = searchQuery.toLowerCase();
          return (
            item.creditorName.toLowerCase().includes(q) ||
            item.description.toLowerCase().includes(q) ||
            item.invoiceNo.toLowerCase().includes(q)
          );
        }
        return true;
      })
      .sort((a, b) => {
        if (sortBy === 'nominal_desc') {
          return b.totalAmount - b.paidAmount - (a.totalAmount - a.paidAmount);
        }
        const aPaid = a.totalAmount - a.paidAmount <= 0;
        const bPaid = b.totalAmount - b.paidAmount <= 0;
        if (aPaid !== bPaid) return aPaid ? 1 : -1;
        return computeDueDaysRemaining(a.dueDate) - computeDueDaysRemaining(b.dueDate);
      });
  }, [items, filterStatus, searchQuery, sortBy]);

  const prioritizedActiveDebts = useMemo(() => {
    return items
      .filter((i) => i.totalAmount - i.paidAmount > 0)
      .sort((a, b) => computeDueDaysRemaining(a.dueDate) - computeDueDaysRemaining(b.dueDate));
  }, [items]);

  const weeklyDueItems = useMemo(() => {
    return prioritizedActiveDebts.filter((i) => computeDueDaysRemaining(i.dueDate) <= 7);
  }, [prioritizedActiveDebts]);

  const openPayModal = (item: UtangItem) => {
    setPayingItem(item);
    setPayAmountText('');
    setPayDate(getTodayIsoDate());
    setPayChannel('BCA Operasional Toko');
    setPayNote(`Pelunasan ${item.invoiceNo} - ${item.creditorName}`);
  };

  const openDetailModal = (item: UtangItem) => {
    setDetailItemId(item.id);
    setEditingDueDate(item.dueDate);
  };

  const handleOpenNewModal = () => {
    setInvoiceNoInput(generateDefaultUtangInvoiceNo());
    setIssueDate(getTodayIsoDate());
    setDueDate('');
    setShowNewModal(true);
  };

  // Validasi form pembayaran: nominal maksimal = sisa utang, tanggal tidak boleh di masa depan
  // dan harus masih di rentang Buku Kas (24 bulan terakhir).
  const payRemaining = payingItem ? Math.max(0, payingItem.totalAmount - payingItem.paidAmount) : 0;
  const payAmountValue = parseDigits(payAmountText);
  const payMinDate = `${getEarliestAllowedYearMonth()}-01`;
  const payMaxDate = getTodayIsoDate();
  const payAmountError =
    payAmountText.trim() === ''
      ? null
      : payAmountValue <= 0
        ? 'Nominal pembayaran harus lebih dari Rp 0.'
        : payAmountValue > payRemaining
          ? `Nominal melebihi sisa utang. Maksimal ${formatIDR(payRemaining)}.`
          : null;
  const payDateError =
    !payDate
      ? null
      : payDate > payMaxDate
        ? 'Tanggal pembayaran tidak boleh di masa depan.'
        : payDate < payMinDate
          ? 'Tanggal pembayaran terlalu lampau (maksimal 24 bulan terakhir).'
          : null;

  const handleConfirmPayment = (e: React.FormEvent) => {
    e.preventDefault();
    if (!payingItem) return;
    const amount = parseDigits(payAmountText);
    if (amount <= 0 || !payDate) return;
    if (amount > payRemaining || payDate > payMaxDate || payDate < payMinDate) return;
    onRecordPayment(payingItem.id, amount, payChannel, payNote, payDate, payCategory);
    setPayingItem(null);
  };

  const handleCreateUtangSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const totalAmount = parseDigits(nominalText);
    if (!creditorName.trim() || totalAmount <= 0 || !issueDate || !dueDate) return;
    if (dueDate < issueDate) {
      onShowToast('Tanggal jatuh tempo tidak boleh lebih awal dari tanggal faktur.');
      return;
    }

    onAddUtang({
      invoiceNo: invoiceNoInput.trim() || generateDefaultUtangInvoiceNo(),
      creditorName: creditorName.trim(),
      creditorType,
      description: description.trim() || 'Kewajiban Dagang / Operasional',
      category,
      totalAmount,
      paidAmount: 0,
      issueDate,
      dueDate,
    });
    setInvoiceNoInput('');
    setCreditorName('');
    setDescription('');
    setNominalText('');
    setIssueDate(getTodayIsoDate());
    setDueDate('');
    setShowNewModal(false);
  };

  const handleSaveDetailDueDate = () => {
    if (!detailItem || !editingDueDate || !onUpdateDueDate) return;
    if (editingDueDate === detailItem.dueDate) return;
    if (editingDueDate < getTodayIsoDate()) {
      onShowToast('Tanggal jatuh tempo harus hari ini atau tanggal ke depan.');
      return;
    }
    onUpdateDueDate(detailItem.id, editingDueDate);
  };

  const todayIso = getTodayIsoDate();
  // Jatuh tempo boleh sudah lewat (mis. mencatat tagihan lama yang belum dibayar); minimal sama dengan tanggal faktur.
  const minForwardDueDate = issueDate || undefined;
  const PAYMENTS_PER_PAGE = 2;
  const totalPaymentPages = Math.max(1, Math.ceil(payments.length / PAYMENTS_PER_PAGE));
  const safePaymentPage = Math.min(paymentPage, totalPaymentPages);
  const paginatedPayments = payments.slice(
    (safePaymentPage - 1) * PAYMENTS_PER_PAGE,
    safePaymentPage * PAYMENTS_PER_PAGE
  );

  const createNominalNum = parseDigits(nominalText);
  const newDueCountdown = dueDate ? formatDueCountdownLabel(dueDate, false, 'utang') : null;
  const safeMonthlyDebtBudget = Math.max(0, Math.round(monthlyNetProfit / 1.5));

  const categoryLabels: Record<UtangItem['category'], string> = {
    'bahan-baku': 'Bahan Baku / Stok Dagang',
    sewa: 'Sewa Tempat & Fasilitas',
    mesin: 'Pengadaan Alat & Mesin',
    kas: 'Pinjaman Kas Operasional',
  };

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-3 sm:pt-4 pb-2 space-y-4">
      {/* Breadcrumb */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <nav aria-label="Breadcrumb" className="flex items-center gap-2 text-xs font-medium text-slate-500">
          <button
            type="button"
            onClick={() => onNavigate('beranda')}
            className="inline-flex items-center gap-1 hover:text-[#1E40AF] cursor-pointer"
          >
            <Home className="w-3.5 h-3.5" />
            <span>Beranda</span>
          </button>
          <span aria-hidden="true">/</span>
          <button
            type="button"
            onClick={() => onNavigate('transaksi')}
            className="hover:text-[#1E40AF] cursor-pointer"
          >
            Catatan Transaksi
          </button>
          <span aria-hidden="true">/</span>
          <span className="text-[#1E40AF] font-semibold">Utang Usaha</span>
        </nav>
      </div>

      {/* Header */}
      <section className="flex flex-col lg:flex-row lg:items-center justify-between gap-3 sm:gap-4">
        <div className="space-y-1 max-w-2xl">
          <div className="text-[11px] sm:text-xs font-semibold text-[#1E40AF]">
            Manajemen Liabilitas · {activeOutlet ? activeOutlet.name : `Semua Outlet (${outlets.length})`} · Periode {formatMonthTitleFromYm(getCurrentYearMonth())}
          </div>
          <h1 className="text-xl sm:text-3xl font-extrabold text-[#0E234E] tracking-tight">
            Daftar Utang &amp; Liabilitas Usaha
          </h1>
          <p className="text-xs sm:text-sm text-slate-600 leading-relaxed">
            Kelola kewajiban pembayaran supplier bahan baku, pinjaman modal kerja, dan hitung mundur jatuh tempo otomatis sesuai tanggal kalender terbaru.
          </p>
        </div>

        <div className="flex items-center gap-2 w-full sm:w-auto lg:self-auto shrink-0">
          {onOpenReportPreview && (
            <button
              type="button"
              onClick={onOpenReportPreview}
              className="flex-1 sm:flex-initial justify-center inline-flex items-center gap-1.5 sm:gap-2 bg-white hover:bg-slate-50 text-[#0E234E] border border-slate-200 px-3 sm:px-4 py-2 sm:py-2.5 rounded-xl text-xs sm:text-sm font-semibold transition-colors cursor-pointer whitespace-nowrap"
            >
              <FileText className="w-4 h-4 text-[#1E40AF] shrink-0" />
              <span>Lihat Laporan PDF</span>
            </button>
          )}
          <button
            type="button"
            onClick={handleOpenNewModal}
            className="flex-1 sm:flex-initial justify-center inline-flex items-center gap-1.5 sm:gap-2 bg-[#1E40AF] hover:bg-[#1E3A8A] text-white px-3.5 sm:px-5 py-2 sm:py-2.5 rounded-xl text-xs sm:text-sm font-semibold transition-colors cursor-pointer whitespace-nowrap"
          >
            <Plus className="w-4 h-4 shrink-0" />
            <span>Catat Utang Baru</span>
          </button>
        </div>
      </section>

      {/* Outlet Filter Bar */}
      {outlets.length > 0 && onSelectOutlet && (
        <section className="flex flex-nowrap items-center justify-between gap-1.5 sm:gap-2 p-1.5 sm:p-2 bg-white/95 rounded-2xl border border-slate-200/80 shadow-xs">
          <div className="flex items-center gap-1 sm:gap-1.5 flex-1 min-w-0 overflow-x-auto kredika-no-scrollbar flex-nowrap">
            <button
              type="button"
              onClick={() => onSelectOutlet('all')}
              className={`px-2.5 sm:px-3.5 py-1.5 sm:py-2 rounded-xl text-[11px] sm:text-sm font-semibold transition-colors inline-flex items-center gap-1 sm:gap-1.5 cursor-pointer whitespace-nowrap shrink-0 ${
                selectedOutletId === 'all'
                  ? 'bg-[#0E234E] text-white'
                  : 'bg-slate-50 text-slate-700 hover:bg-slate-100'
              }`}
            >
              <Store className="w-3.5 h-3.5 sm:w-4 sm:h-4 shrink-0" />
              <span>Semua Outlet ({outlets.length})</span>
            </button>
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
          <span className="text-[11px] sm:text-xs font-medium text-slate-500 px-1.5 sm:px-2 shrink-0 truncate max-w-[90px] sm:max-w-none">
            <span className="hidden sm:inline">Menampilkan: </span>
            <strong className="text-[#0E234E]">
              {activeOutlet?.shortName ?? 'Semua Outlet'}
            </strong>
          </span>
        </section>
      )}

      {/* 4 KPI Cards */}
      <section className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
        <div className="bg-white/95 p-4 sm:p-5 rounded-2xl border border-slate-200/80 flex flex-col justify-between gap-2.5 sm:gap-3">
          <div className="flex items-center justify-between gap-2">
            <span className="text-[11px] sm:text-xs font-semibold text-slate-500">Total Kewajiban Aktif</span>
            <div className="w-7 h-7 sm:w-8 sm:h-8 rounded-lg bg-[#EFF6FF] flex items-center justify-center text-[#1E40AF] shrink-0">
              <Wallet className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
            </div>
          </div>
          <div>
            <div className="text-xl sm:text-2xl font-extrabold text-orange-600 tabular-nums">
              {formatIDR(summary.totalActive)}
            </div>
            <div className="text-[11px] sm:text-xs text-[#1E40AF] font-medium mt-1">
              {summary.activeCount > 0
                ? `${summary.activeCount} kreditur aktif tercatat`
                : 'Tidak ada kewajiban aktif'}
            </div>
          </div>
          <div className="pt-2 sm:pt-2.5 border-t border-slate-100 text-[11px] sm:text-xs text-slate-500">
            {summary.totalActive === 0
              ? 'Semua kewajiban usaha lunas'
              : summary.dsrNum < 30 && summary.hasOmzetBasis
                ? 'Beban utang dalam batas aman (<30%)'
                : 'Pantau jatuh tempo pembayaran berkala'}
          </div>
        </div>

        <div className="bg-white/95 p-4 sm:p-5 rounded-2xl border border-slate-200/80 flex flex-col justify-between gap-2.5 sm:gap-3">
          <div className="flex items-center justify-between gap-2">
            <span className="text-[11px] sm:text-xs font-semibold text-slate-500">Tempo &le; 7 Hari</span>
            <div className="w-7 h-7 sm:w-8 sm:h-8 rounded-lg bg-red-50 flex items-center justify-center text-red-600 shrink-0">
              <Bell className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
            </div>
          </div>
          <div>
            <div
              className={`text-xl sm:text-2xl font-extrabold tabular-nums ${
                summary.dueSoonCount > 0 ? 'text-red-600' : 'text-[#0E234E]'
              }`}
            >
              {formatIDR(summary.dueSoonTotal)}
            </div>
            <div
              className={`text-[11px] sm:text-xs font-semibold mt-1 ${
                summary.dueSoonCount > 0 ? 'text-red-600' : 'text-[#00875A]'
              }`}
            >
              {summary.dueSoonCount > 0
                ? `${summary.dueSoonCount} tagihan menunggu`
                : 'Tidak ada tempo minggu ini'}
            </div>
          </div>
          <div className="pt-2 sm:pt-2.5 border-t border-slate-100 text-[11px] sm:text-xs text-slate-500">
            {summary.overdueCount > 0
              ? `${summary.overdueCount} tagihan melewati tanggal tempo`
              : 'Hitung mundur otomatis dari kalender'}
          </div>
        </div>

        <div className="bg-white/95 p-4 sm:p-5 rounded-2xl border border-slate-200/80 flex flex-col justify-between gap-2.5 sm:gap-3">
          <div className="flex items-center justify-between gap-2">
            <span className="text-[11px] sm:text-xs font-semibold text-slate-500">Dibayarkan Tercatat</span>
            <div className="w-7 h-7 sm:w-8 sm:h-8 rounded-lg bg-emerald-50 flex items-center justify-center text-[#00875A] shrink-0">
              <CheckCircle2 className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
            </div>
          </div>
          <div>
            <div className="text-xl sm:text-2xl font-extrabold text-[#0E234E] tabular-nums">
              {formatIDR(summary.paidThisMonth)}
            </div>
            <div className="text-[11px] sm:text-xs text-[#00875A] font-medium mt-1">
              {payments.length} pembayaran tercatat
            </div>
          </div>
          <div className="pt-2 sm:pt-2.5 border-t border-slate-100 text-[11px] sm:text-xs text-slate-500">
            {payments.length > 0
              ? 'Terhubung langsung dengan riwayat pelunasan'
              : 'Belum ada transaksi pelunasan'}
          </div>
        </div>

        <div className="bg-white/95 p-4 sm:p-5 rounded-2xl border border-slate-200/80 flex flex-col justify-between gap-2.5 sm:gap-3">
          <div className="flex items-center justify-between gap-2">
            <span className="text-[11px] sm:text-xs font-semibold text-slate-500">Rasio Utang / Omzet</span>
            <div className="w-7 h-7 sm:w-8 sm:h-8 rounded-lg bg-[#EFF6FF] flex items-center justify-center text-[#1E40AF] shrink-0">
              <PieChart className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
            </div>
          </div>
          <div>
            <div className="flex items-baseline gap-1.5">
              <span
                className={`text-xl sm:text-2xl font-extrabold tabular-nums ${
                  summary.totalActive === 0
                    ? 'text-[#00875A]'
                    : !summary.hasOmzetBasis
                      ? 'text-slate-400'
                      : summary.dsrNum < 30
                        ? 'text-[#00875A]'
                        : summary.dsrNum <= 50
                          ? 'text-amber-600'
                          : 'text-red-600'
                }`}
              >
                {summary.dsrDisplay}
              </span>
              <span className="text-[11px] sm:text-xs text-slate-500">
                {monthlyOmzet > 0 ? '/ rata-rata omzet bln lengkap' : ''}
              </span>
            </div>
            <div className={`text-[11px] sm:text-xs font-semibold mt-1 ${summary.dsrLabel.textClass}`}>
              {summary.dsrLabel.statusText}
            </div>
          </div>
          <div className="pt-2 sm:pt-2.5 border-t border-slate-100 text-[11px] sm:text-xs text-slate-500">
            {summary.dsrLabel.footerText}
          </div>
        </div>
      </section>

      {/* Bankability Insight */}
      <section className="bg-[#EFF6FF] border border-[#BFDBFE] rounded-2xl p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3 sm:gap-4">
        <div className="flex items-start gap-3 sm:gap-3.5">
          <div className="w-9 h-9 sm:w-10 sm:h-10 rounded-xl bg-[#1E40AF] text-white flex items-center justify-center shrink-0">
            <ShieldCheck className="w-4 h-4 sm:w-5 sm:h-5" />
          </div>
          <div className="space-y-0.5">
            <h2 className="text-xs sm:text-sm font-bold text-[#0E234E]">
              Tips Kepatuhan &amp; Skor Perbankan UMKM (SLIK OJK)
            </h2>
            <p className="text-[11px] sm:text-xs text-slate-600 max-w-3xl leading-relaxed">
              Pembayaran tepat waktu pada supplier dan cicilan modal kerja menjaga <strong className="text-[#1E40AF]">rasio utang terhadap omzet di bawah 30%</strong> sebagai acuan umum kesehatan utang usaha (berbeda dari DSCR di simulator KUR).
            </p>
          </div>
        </div>
        <button
          type="button"
          onClick={() => setShowRecommendationModal(true)}
          className="px-3.5 sm:px-4 py-2 rounded-xl bg-white hover:bg-slate-50 text-[#1E40AF] text-xs font-semibold border border-[#BFDBFE] inline-flex items-center gap-1.5 shrink-0 cursor-pointer self-start sm:self-center whitespace-nowrap"
        >
          <span>Cek Rekomendasi</span>
          <ArrowRight className="w-3.5 h-3.5" />
        </button>
      </section>

      {/* Search & Filter */}
      <section className="bg-white/95 rounded-2xl p-3 sm:p-4 border border-slate-200/80 flex flex-col lg:flex-row lg:items-center justify-between gap-2.5 sm:gap-3">
        <div className="relative flex-1 w-full min-w-0 lg:max-w-md">
          <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Cari nama kreditur, supplier, no. faktur..."
            className="w-full h-9 sm:h-10 bg-slate-50 border border-slate-200 pl-10 pr-4 rounded-xl text-xs sm:text-sm text-[#0E234E] placeholder:text-slate-400 focus:outline-none focus:bg-white focus:ring-2 focus:ring-[#1E40AF]/20"
          />
        </div>

        <div className="flex flex-col sm:flex-row sm:flex-wrap items-stretch sm:items-center gap-2">
          <div className="inline-flex items-center overflow-x-auto kredika-no-scrollbar bg-slate-100 p-1 rounded-xl gap-1 max-w-full">
            {(
              [
                { id: 'all', label: `Semua (${items.length})` },
                { id: 'urgent', label: 'Mendekati Tempo' },
                { id: 'partial', label: 'Kurang Bayar' },
                { id: 'paid', label: 'Lunas' },
              ] as const
            ).map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setFilterStatus(tab.id)}
                className={`px-2.5 sm:px-3 py-1.5 rounded-lg text-[11px] sm:text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                  filterStatus === tab.id
                    ? 'bg-white text-[#1E40AF] shadow-xs'
                    : 'text-slate-600 hover:text-[#0E234E]'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>

          <select
            value={sortBy}
            onChange={(e) => setSortBy(e.target.value as 'tempo_asc' | 'nominal_desc')}
            className="w-full sm:w-auto h-9 px-3 rounded-xl bg-slate-100 text-[11px] sm:text-xs font-semibold text-[#0E234E] cursor-pointer focus:outline-none"
          >
            <option value="tempo_asc">Urutkan: Jatuh Tempo Terdekat</option>
            <option value="nominal_desc">Urutkan: Sisa Utang Terbesar</option>
          </select>
        </div>
      </section>

      {/* Main Debt Table */}
      <section className="bg-white/95 rounded-2xl border border-slate-200/80 overflow-hidden">
        <div className="px-4 sm:px-5 py-3.5 sm:py-4 border-b border-slate-100 flex items-center justify-between gap-2">
          <h2 className="text-sm sm:text-base font-bold text-[#0E234E]">Daftar Rincian Kewajiban</h2>
          <span className="text-[11px] sm:text-xs text-slate-500 whitespace-nowrap">{filteredItems.length} entri ditampilkan</span>
        </div>

        {/* Mobile Card View (< md) */}
        <div className="md:hidden divide-y divide-slate-100">
          {filteredItems.map((item) => {
            const remaining = Math.max(0, item.totalAmount - item.paidAmount);
            const isPaid = remaining === 0;
            const progress = item.totalAmount > 0 ? (item.paidAmount / item.totalAmount) * 100 : 0;
            const dueMeta = formatDueCountdownLabel(item.dueDate, isPaid, 'utang');

            return (
              <div
                key={`mob-${item.id}`}
                className={`p-4 space-y-3 ${dueMeta.isUrgent ? 'bg-red-50/25' : ''}`}
              >
                <div className="flex items-start justify-between gap-2.5">
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span className="font-bold text-sm text-[#0E234E] truncate">
                        {item.creditorName}
                      </span>
                      {selectedOutletId === 'all' && outlets.length > 0 && (
                        <span className="text-[10px] font-semibold px-1.5 py-0.5 rounded bg-slate-100 text-slate-600 shrink-0">
                          {outlets.find((o) => o.id === (item.outletId ?? 'tebet'))?.shortName ?? 'Toko'}
                        </span>
                      )}
                    </div>
                    <div className="text-xs text-slate-500 truncate">
                      {item.description} ·{' '}
                      <span className="font-mono-num text-slate-600 font-semibold">
                        {item.invoiceNo}
                      </span>
                    </div>
                  </div>
                  <div className="text-right shrink-0">
                    <div
                      className={`text-sm font-extrabold tabular-nums whitespace-nowrap ${
                        isPaid ? 'text-[#00875A]' : 'text-orange-600'
                      }`}
                    >
                      {isPaid ? formatTightIDR(item.totalAmount) : formatTightIDR(remaining)}
                    </div>
                    <div className="text-[11px] text-slate-500 tabular-nums whitespace-nowrap">
                      {isPaid ? 'Lunas' : `dari ${formatTightIDR(item.totalAmount)}`}
                    </div>
                  </div>
                </div>

                <div className="space-y-1">
                  <div className="flex items-center justify-between text-[11px] font-semibold">
                    <span className={isPaid ? 'text-[#00875A]' : 'text-[#1E40AF]'}>
                      {isPaid ? '100% Lunas' : `Terbayar ${formatDec(progress, 0)}%`}
                    </span>
                    <span className="text-slate-500">
                      {item.installmentNote || (isPaid ? 'Selesai' : `Sisa ${formatTightIDR(remaining)}`)}
                    </span>
                  </div>
                  <div className="w-full h-1.5 rounded-full bg-slate-100 overflow-hidden">
                    <div
                      className={`h-full rounded-full ${isPaid ? 'bg-[#00875A]' : 'bg-[#1E40AF]'}`}
                      style={{ width: `${Math.min(100, progress)}%` }}
                    />
                  </div>
                </div>

                <div className="flex flex-wrap items-center justify-between gap-2 text-xs pt-0.5">
                  <div className="flex items-center gap-1.5">
                    <Calendar className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                    <span className={dueMeta.isUrgent ? 'text-red-600 font-semibold' : 'text-[#0E234E] font-semibold'}>
                      {formatShortIndonesianDate(item.dueDate)}
                    </span>
                    <span
                      className={`font-semibold ${
                        isPaid ? 'text-[#00875A]' : dueMeta.isUrgent ? 'text-red-600' : 'text-slate-500'
                      }`}
                    >
                      · {dueMeta.label}
                    </span>
                  </div>
                  <div className="flex items-center gap-1.5 ml-auto">
                    {!isPaid && (
                      <button
                        type="button"
                        onClick={() => openPayModal(item)}
                        className="inline-flex items-center gap-1 bg-[#1E40AF] hover:bg-[#1E3A8A] text-white px-3 py-1.5 rounded-lg text-xs font-semibold cursor-pointer"
                      >
                        <CreditCard className="w-3.5 h-3.5" />
                        <span>Bayar</span>
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => openDetailModal(item)}
                      title="Lihat Detail"
                      className="w-8 h-8 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-600 flex items-center justify-center cursor-pointer"
                    >
                      <Eye className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              </div>
            );
          })}
          {filteredItems.length === 0 && (
            <div className="py-10 px-4 text-center text-sm text-slate-500">
              {items.length === 0
                ? `Belum ada catatan utang di ${activeOutlet?.shortName ?? 'toko ini'}. Klik "Catat Utang Baru" untuk menambahkan.`
                : 'Tidak ada catatan utang yang cocok dengan filter pencarian Anda.'}
            </div>
          )}
        </div>

        {/* Desktop Table View (>= md) */}
        <div className="hidden md:block overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="bg-slate-50 text-slate-500 text-[11px] font-semibold uppercase tracking-wider">
                <th className="py-3 px-5">Kreditur / Keterangan</th>
                <th className="py-3 px-4">Total &amp; Sisa Utang</th>
                <th className="py-3 px-4">Progres Pelunasan</th>
                <th className="py-3 px-4">Jatuh Tempo</th>
                <th className="py-3 px-5 text-right">Aksi</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-sm">
              {filteredItems.map((item) => {
                const remaining = Math.max(0, item.totalAmount - item.paidAmount);
                const isPaid = remaining === 0;
                const progress = item.totalAmount > 0 ? (item.paidAmount / item.totalAmount) * 100 : 0;
                const dueMeta = formatDueCountdownLabel(item.dueDate, isPaid, 'utang');

                return (
                  <tr
                    key={item.id}
                    className={`hover:bg-slate-50/70 transition-colors ${
                      dueMeta.isUrgent ? 'bg-red-50/25' : ''
                    }`}
                  >
                    <td className="py-4 px-5">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-bold text-[#0E234E]">{item.creditorName}</span>
                        {selectedOutletId === 'all' && outlets.length > 0 && (
                          <span className="text-[10px] font-semibold px-2 py-0.5 rounded-md bg-slate-100 text-slate-600">
                            {outlets.find((o) => o.id === (item.outletId ?? 'tebet'))?.shortName ?? 'Toko'}
                          </span>
                        )}
                      </div>
                      <div className="text-xs text-slate-500">
                        {item.description} ·{' '}
                        <span className="font-mono-num text-slate-600 font-semibold">
                          {item.invoiceNo}
                        </span>
                      </div>
                    </td>

                    <td className="py-4 px-4 whitespace-nowrap">
                      <div
                        className={`font-bold tabular-nums ${
                          isPaid ? 'text-[#00875A]' : 'text-orange-600'
                        }`}
                      >
                        {isPaid ? formatIDR(item.totalAmount) : formatIDR(remaining)}
                      </div>
                      <div className="text-xs text-slate-500 tabular-nums">
                        {isPaid ? 'Lunas sepenuhnya' : `dari ${formatIDR(item.totalAmount)}`}
                      </div>
                    </td>

                    <td className="py-4 px-4">
                      <div className="w-36 space-y-1">
                        <div className="flex justify-between text-[11px] font-semibold">
                          <span className={isPaid ? 'text-[#00875A]' : 'text-[#1E40AF]'}>
                            {isPaid ? '100% Lunas' : `Terbayar ${formatDec(progress, 0)}%`}
                          </span>
                        </div>
                        <div className="w-full h-2 rounded-full bg-slate-100 overflow-hidden">
                          <div
                            className={`h-full rounded-full ${
                              isPaid ? 'bg-[#00875A]' : 'bg-[#1E40AF]'
                            }`}
                            style={{ width: `${Math.min(100, progress)}%` }}
                          />
                        </div>
                        <div className="text-[11px] text-slate-500">
                          {item.installmentNote ||
                            (isPaid ? 'Selesai' : `Sisa ${formatIDR(remaining)}`)}
                        </div>
                      </div>
                    </td>

                    <td className="py-4 px-4 whitespace-nowrap">
                      <div
                        className={`text-xs font-semibold ${
                          dueMeta.isUrgent ? 'text-red-600' : 'text-[#0E234E]'
                        }`}
                      >
                        {formatShortIndonesianDate(item.dueDate)}
                      </div>
                      <div
                        className={`text-xs font-semibold mt-0.5 ${
                          isPaid
                            ? 'text-[#00875A]'
                            : dueMeta.isUrgent
                              ? 'text-red-600'
                              : 'text-slate-500'
                        }`}
                      >
                        {dueMeta.label}
                      </div>
                    </td>

                    <td className="py-4 px-5 text-right whitespace-nowrap">
                      <div className="inline-flex items-center gap-2">
                        {!isPaid ? (
                          <button
                            type="button"
                            onClick={() => openPayModal(item)}
                            className="inline-flex items-center gap-1.5 bg-[#1E40AF] hover:bg-[#1E3A8A] text-white px-3.5 py-1.5 rounded-lg text-xs font-semibold transition-colors cursor-pointer"
                          >
                            <CreditCard className="w-3.5 h-3.5" />
                            <span>Bayar Sekarang</span>
                          </button>
                        ) : (
                          <span className="inline-flex items-center gap-1 text-xs font-semibold text-[#00875A] px-2">
                            <CheckCircle2 className="w-4 h-4" />
                            <span>Lunas</span>
                          </span>
                        )}
                        <button
                          type="button"
                          onClick={() => openDetailModal(item)}
                          title="Lihat Detail & Ubah Jatuh Tempo"
                          className="w-8 h-8 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-600 flex items-center justify-center transition-colors cursor-pointer"
                        >
                          <Eye className="w-4 h-4" />
                        </button>
                      </div>
                    </td>
                  </tr>
                );
              })}

              {filteredItems.length === 0 && (
                <tr>
                  <td colSpan={5} className="py-10 text-center text-sm text-slate-500">
                    {items.length === 0
                      ? `Belum ada catatan utang di ${activeOutlet?.shortName ?? 'toko ini'}. Klik "Catat Utang Baru" untuk menambahkan.`
                      : 'Tidak ada catatan utang yang cocok dengan filter pencarian Anda.'}
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </section>

      {/* Bottom Payment History & Weekly Schedule */}
      <section className="grid grid-cols-1 lg:grid-cols-3 gap-4 sm:gap-6 items-start">
        <div className="lg:col-span-2 bg-white/95 rounded-2xl p-3.5 sm:p-5 border border-slate-200/80 space-y-3 sm:space-y-3.5">
          <div className="flex flex-wrap items-center justify-between gap-2 pb-2.5 sm:pb-3 border-b border-slate-100">
            <div>
              <h3 className="text-sm sm:text-base font-bold text-[#0E234E]">Riwayat Pembayaran Terbaru</h3>
              <p className="text-[11px] sm:text-xs text-slate-500">
                {unsyncedPaymentsCount > 0
                  ? 'Riwayat pembayaran utang (sebagian belum masuk ke buku kas)'
                  : 'Riwayat pelunasan utang yang telah masuk ke buku kas'}
              </p>
            </div>
            <div className="flex items-center gap-2">
              {payments.length > PAYMENTS_PER_PAGE && (
                <div className="inline-flex items-center gap-1 rounded-lg bg-slate-50 border border-slate-200 px-1.5 py-1 text-[11px] font-semibold text-slate-600">
                  <button
                    type="button"
                    onClick={() => setPaymentPage((p) => Math.max(1, p - 1))}
                    disabled={safePaymentPage <= 1}
                    aria-label="Halaman riwayat sebelumnya"
                    className="p-0.5 rounded hover:bg-slate-200 disabled:opacity-35 cursor-pointer disabled:cursor-default"
                  >
                    <ChevronLeft className="w-3.5 h-3.5" />
                  </button>
                  <span className="px-1 tabular-nums">
                    {safePaymentPage}/{totalPaymentPages}
                  </span>
                  <button
                    type="button"
                    onClick={() => setPaymentPage((p) => Math.min(totalPaymentPages, p + 1))}
                    disabled={safePaymentPage >= totalPaymentPages}
                    aria-label="Halaman riwayat berikutnya"
                    className="p-0.5 rounded hover:bg-slate-200 disabled:opacity-35 cursor-pointer disabled:cursor-default"
                  >
                    <ChevronRight className="w-3.5 h-3.5" />
                  </button>
                </div>
              )}
              <button
                type="button"
                onClick={() => {
                  if (items.length === 0 && payments.length === 0 && !cashBookSummary.hasBookCash) {
                    setShowEmptyCashbookWarning(true);
                    return;
                  }
                  setShowCashbookModal(true);
                }}
                className="text-[11px] sm:text-xs font-bold text-[#1E40AF] hover:underline cursor-pointer outline-none focus:outline-none"
              >
                Buku Kas Lengkap →
              </button>
            </div>
          </div>

          <div className="divide-y divide-slate-100">
            {paginatedPayments.map((pay) => {
              const isSynced = syncedPaymentSet.has(pay.id);
              const statusLabel = isSynced
                ? pay.badgeText === 'Lunas Total'
                  ? 'Lunas · Masuk Buku Kas'
                  : 'Terverifikasi · Masuk Buku Kas'
                : pay.badgeText === 'Lunas Total'
                  ? 'Lunas · Belum Masuk Buku Kas'
                  : 'Belum Masuk Buku Kas';
              return (
                <div
                  key={pay.id}
                  className="py-2 sm:py-2.5 flex items-center justify-between gap-2.5 sm:gap-3"
                >
                  <div className="min-w-0 flex-1">
                    <div className="text-xs sm:text-sm font-bold text-[#0E234E] truncate">{pay.creditorName}</div>
                    <div className="text-[11px] sm:text-xs text-slate-500 truncate">
                      {pay.channelNote} · Ref: <span className="font-mono-num">{pay.refCode}</span> ·{' '}
                      {pay.dateLabel}
                    </div>
                  </div>
                  <div className="text-right shrink-0">
                    <div className="text-xs sm:text-sm font-bold text-[#0E234E] tracking-[-0.025em] whitespace-nowrap">
                      {formatTightIDR(pay.amount)}
                    </div>
                    <div
                      className={`text-[11px] sm:text-xs font-semibold whitespace-nowrap ${
                        isSynced ? 'text-[#00875A]' : 'text-amber-700'
                      }`}
                    >
                      {statusLabel}
                    </div>
                  </div>
                </div>
              );
            })}
            {payments.length === 0 && (
              <div className="py-4 text-center text-xs text-slate-500">
                Belum ada riwayat pelunasan utang tercatat.
              </div>
            )}
          </div>

          <div className="pt-2 flex flex-wrap items-center justify-between gap-2 text-[11px] sm:text-xs text-slate-500">
            <span>
              Total pelunasan tercatat:{' '}
              <strong className="text-[#0E234E] tracking-[-0.025em] whitespace-nowrap">
                {formatTightIDR(summary.paidThisMonth)}
              </strong>
            </span>
            <div className="flex flex-wrap items-center gap-2">
              {unsyncedPaymentsCount > 0 && onSyncToCashBook ? (
                <button
                  type="button"
                  onClick={onSyncToCashBook}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#1E40AF] hover:bg-[#1E3A8A] text-white font-semibold transition-colors cursor-pointer outline-none focus:outline-none"
                >
                  <RefreshCw className="w-3.5 h-3.5" />
                  <span>Sinkronkan {unsyncedPaymentsCount} Pembayaran ke Buku Kas</span>
                </button>
              ) : payments.length > 0 ? (
                <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#EFF6FF] text-[#1E40AF] font-semibold">
                  <CheckCircle2 className="w-3.5 h-3.5 text-[#00875A]" />
                  <span>Seluruh Pembayaran Tersinkron ke Buku Kas</span>
                </span>
              ) : null}
            </div>
          </div>
        </div>

        <div className="bg-white/95 rounded-2xl p-3.5 sm:p-5 border border-slate-200/80 space-y-3">
          <div className="flex items-center justify-between pb-2 border-b border-slate-100">
            <h3 className="text-xs sm:text-sm font-bold text-[#0E234E]">Jadwal Minggu Ini</h3>
            <Calendar className="w-4 h-4 text-[#1E40AF]" />
          </div>

          {weeklyDueItems.slice(0, 3).map((item) => {
            const countdown = formatDueCountdownLabel(item.dueDate, false, 'utang');
            return (
              <div
                key={item.id}
                className="p-2.5 sm:p-3 rounded-xl bg-[#F8FAFC] border border-slate-200/70 flex items-center justify-between gap-2"
              >
                <div className="min-w-0">
                  <div className="text-xs sm:text-sm font-bold text-[#0E234E] truncate">
                    {item.creditorName}
                  </div>
                  <div className="text-[10px] sm:text-[11px] text-slate-500">
                    Tempo {formatShortIndonesianDate(item.dueDate)}
                  </div>
                  <div className="text-[11px] sm:text-xs text-red-600 font-semibold tabular-nums">
                    {formatIDR(item.totalAmount - item.paidAmount)} · {countdown.label}
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => openPayModal(item)}
                  className="px-2.5 py-1.5 rounded-lg bg-[#1E40AF] hover:bg-[#1E3A8A] text-white text-[11px] font-semibold shrink-0 cursor-pointer"
                >
                  Bayar
                </button>
              </div>
            );
          })}

          {weeklyDueItems.length === 0 && (
            <div className="p-3 rounded-xl bg-emerald-50/70 border border-emerald-200/70 text-xs text-[#00875A] font-medium">
              Tidak ada tagihan utang yang jatuh tempo dalam 7 hari ke depan.
            </div>
          )}
        </div>
      </section>

      {/* Modal: Rekomendasi & Strategi Pelunasan DSR */}
      {showRecommendationModal && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-[#0E234E]/60 backdrop-blur-xs"
          role="dialog"
          aria-modal="true"
          onClick={() => setShowRecommendationModal(false)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-2xl max-h-[90vh] bg-white rounded-2xl shadow-[0_24px_60px_-15px_rgba(14,35,78,0.42)] border-0 overflow-hidden flex flex-col"
          >
            <div className="relative overflow-hidden px-5 py-3.5 bg-[linear-gradient(135deg,#0E234E_0%,#153370_50%,#1E40AF_100%)] text-white flex items-center justify-between shrink-0">
              <AnimatedBlueBackdrop density="header" />
              <div className="relative z-10 flex items-center gap-2.5">
                <div className="w-8 h-8 rounded-lg bg-white/15 flex items-center justify-center text-[#93C5FD]">
                  <ShieldCheck className="w-4 h-4" />
                </div>
                <div>
                  <h3 className="text-sm sm:text-base font-bold">
                    Rekomendasi Pelunasan &amp; Kesehatan Utang
                  </h3>
                  <p className="text-[11px] text-blue-100/85">
                    Dihitung langsung dari catatan utang aktif &amp; omzet/laba bersih toko Anda
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setShowRecommendationModal(false)}
                className="relative z-10 w-8 h-8 rounded-full bg-white/10 hover:bg-white/20 flex items-center justify-center cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-4 sm:p-5 space-y-4 overflow-y-auto flex-1 text-xs">
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div className="p-3.5 rounded-xl bg-[#F8FAFC] border border-slate-200">
                  <span className="text-slate-500 block">Rasio Utang / Omzet</span>
                  <span className={`text-lg font-extrabold tabular-nums ${summary.dsrLabel.textClass}`}>
                    {summary.dsrDisplay}
                  </span>
                  <span className="text-[11px] text-slate-600 block mt-0.5">
                    {summary.dsrLabel.statusText}
                  </span>
                </div>
                <div className="p-3.5 rounded-xl bg-[#F8FAFC] border border-slate-200">
                  <span className="text-slate-500 block">Basis Omzet Tersedia</span>
                  <span className="text-lg font-extrabold text-[#0E234E] tabular-nums">
                    {formatIDR(summary.omzetBasis)}
                  </span>
                  <span className="text-[11px] text-slate-600 block mt-0.5">
                    {monthlyOmzet > 0
                      ? `Rata-rata ${completeMonthsCount} bulan lengkap (bulan berjalan belum dihitung)`
                      : 'Belum ada bulan yang lengkap'}
                  </span>
                </div>
                <div className="p-3.5 rounded-xl bg-[#F8FAFC] border border-slate-200">
                  <span className="text-slate-500 block">Batas Cicilan Aman (DSCR ≥ 1,5x)</span>
                  <span className="text-lg font-extrabold text-[#1E40AF] tabular-nums">
                    {formatIDR(safeMonthlyDebtBudget)}
                  </span>
                  <span className="text-[11px] text-slate-600 block mt-0.5">
                    Dari laba bersih {formatIDR(monthlyNetProfit)}/bln
                  </span>
                </div>
              </div>

              <div className="p-3.5 rounded-xl bg-[#EFF6FF] border border-[#BFDBFE] text-[#0E234E] leading-relaxed">
                {summary.totalActive === 0 ? (
                  <span>
                    <strong>Posisi sangat kuat:</strong> Tidak ada utang aktif saat ini. Anda berada pada rasio bebas utang dan siap mengajukan plafon modal kerja bila diperlukan.
                  </span>
                ) : !summary.hasOmzetBasis ? (
                  <span>
                    <strong>Data belum cukup:</strong> Total utang aktif {formatIDR(summary.totalActive)}. Rasio terhadap omzet baru bisa dinilai setelah ada minimal 1 bulan pencatatan yang lengkap.
                  </span>
                ) : summary.dsrNum >= 30 && summary.hasOmzetBasis ? (
                  <span>
                    <strong>Saran Prioritas:</strong> Rasio utang Anda saat ini ({summary.dsrDisplay}) melebihi ambang ideal bank (30%). Lunasi kewajiban supplier terdekat terlebih dahulu sebelum menambah pinjaman baru.
                  </span>
                ) : (
                  <span>
                    <strong>Kondisi Sehat:</strong> Kewajiban utang sebesar{' '}
                    <strong>{formatIDR(summary.totalActive)}</strong> masih terkelola baik terhadap omzet. Jaga pembayaran tepat waktu untuk mempertahankan rekam jejak SLIK OJK yang bersih.
                  </span>
                )}
              </div>

              <div className="space-y-2">
                <div className="font-bold text-sm text-[#0E234E]">
                  Urutan Prioritas Pembayaran Utang Aktif
                </div>
                {prioritizedActiveDebts.length === 0 ? (
                  <div className="p-4 rounded-xl bg-emerald-50 border border-emerald-200 text-[#00875A] font-semibold">
                    Tidak ada antrean tagihan utang yang perlu dibayar saat ini.
                  </div>
                ) : (
                  <div className="space-y-2">
                    {prioritizedActiveDebts.map((item, idx) => {
                      const rem = Math.max(0, item.totalAmount - item.paidAmount);
                      const countdown = formatDueCountdownLabel(item.dueDate, false, 'utang');
                      return (
                        <div
                          key={item.id}
                          className="p-3 rounded-xl bg-[#F8FAFC] border border-slate-200/80 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5"
                        >
                          <div>
                            <div className="font-bold text-[#0E234E]">
                              #{idx + 1} · {item.creditorName}{' '}
                              <span className="font-mono-num text-slate-500 font-normal">
                                ({item.invoiceNo})
                              </span>
                            </div>
                            <div className="text-slate-600 mt-0.5">
                              Sisa <strong className="text-orange-600">{formatIDR(rem)}</strong> · Tempo{' '}
                              {formatShortIndonesianDate(item.dueDate)} (
                              <span className={countdown.isUrgent ? 'text-red-600 font-semibold' : 'text-[#1E40AF] font-semibold'}>
                                {countdown.label}
                              </span>
                              )
                            </div>
                          </div>
                          <button
                            type="button"
                            onClick={() => {
                              setShowRecommendationModal(false);
                              openPayModal(item);
                            }}
                            className="px-3 py-1.5 rounded-lg bg-[#1E40AF] hover:bg-[#1E3A8A] text-white font-semibold shrink-0 cursor-pointer"
                          >
                            Bayar Sekarang
                          </button>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            </div>

            <div className="px-5 py-3 bg-slate-50 border-t border-slate-100 flex flex-wrap items-center justify-between gap-2 shrink-0">
              <div className="flex flex-wrap items-center gap-2">
                {onOpenSimulator && (
                  <button
                    type="button"
                    onClick={() => {
                      setShowRecommendationModal(false);
                      onOpenSimulator('kur');
                    }}
                    className="px-3.5 py-2 rounded-lg bg-white border border-slate-200 hover:bg-blue-50 text-[#1E40AF] text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
                  >
                    <Landmark className="w-3.5 h-3.5" />
                    <span>Uji Simulasi KUR</span>
                  </button>
                )}
              </div>
              <button
                type="button"
                onClick={() => setShowRecommendationModal(false)}
                className="px-4 py-2 rounded-lg bg-[#0E234E] hover:bg-[#1E40AF] text-white text-xs font-bold cursor-pointer"
              >
                Tutup
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Modal: Bayar Sekarang */}
      {payingItem && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-[#0E234E]/60 backdrop-blur-xs"
          role="dialog"
          aria-modal="true"
        >
          <form
            onSubmit={handleConfirmPayment}
            className="w-full max-w-xl max-h-[90vh] bg-white rounded-2xl shadow-[0_24px_60px_-15px_rgba(14,35,78,0.42)] border-0 overflow-hidden flex flex-col"
          >
            <div className="relative overflow-hidden px-5 py-3 bg-[linear-gradient(135deg,#0E234E_0%,#153370_50%,#1E40AF_100%)] text-white flex items-center justify-between shrink-0">
              <AnimatedBlueBackdrop density="header" />
              <div className="relative z-10">
                <h3 className="text-sm sm:text-base font-bold">
                  Pembayaran Utang Usaha · {payingItem.invoiceNo}
                </h3>
                <p className="text-[11px] text-blue-100/85">
                  {payingItem.creditorName} (Sisa:{' '}
                  {formatIDR(Math.max(0, payingItem.totalAmount - payingItem.paidAmount))})
                </p>
              </div>
              <button
                type="button"
                onClick={() => setPayingItem(null)}
                className="relative z-10 w-8 h-8 rounded-full bg-white/10 hover:bg-white/20 flex items-center justify-center cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-4 sm:p-5 space-y-3 overflow-y-auto flex-1">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Nominal yang Ingin Dibayarkan (Rp)
                </label>
                <div className="relative">
                  <span className="absolute left-3.5 top-1/2 -translate-y-1/2 font-bold text-[#1E40AF]">
                    Rp
                  </span>
                  <input
                    type="text"
                    inputMode="numeric"
                    placeholder="0"
                    required
                    value={payAmountText}
                    onChange={(e) => setPayAmountText(formatInputDots(e.target.value))}
                    className="w-full h-11 pl-11 pr-4 rounded-xl bg-slate-50 border border-slate-200 text-lg font-bold tabular-nums text-[#0E234E] placeholder:text-slate-400"
                  />
                </div>
                <div className="flex flex-wrap gap-2 mt-2">
                  {[
                    {
                      label: 'Bayar Penuh',
                      val: Math.max(0, payingItem.totalAmount - payingItem.paidAmount),
                    },
                    {
                      label: 'Bayar 50%',
                      val: Math.round(
                        Math.max(0, payingItem.totalAmount - payingItem.paidAmount) / 2
                      ),
                    },
                    { label: 'Rp 1.000.000', val: 1000000 },
                  ]
                    .filter(
                      (preset, idx) =>
                        idx < 2 || (preset.val < payRemaining && preset.val !== Math.round(payRemaining / 2))
                    )
                    .map((preset) => (
                    <button
                      key={preset.label}
                      type="button"
                      onClick={() => setPayAmountText(formatInputDots(String(preset.val)))}
                      className="px-3 py-1 rounded-lg bg-[#EFF6FF] hover:bg-[#DBEAFE] text-[#1E40AF] text-xs font-semibold cursor-pointer"
                    >
                      {preset.label}
                    </button>
                  ))}
                </div>
                {payAmountError && (
                  <p role="alert" className="mt-2 text-[11px] font-semibold text-rose-600">
                    {payAmountError}
                  </p>
                )}
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <div className="flex items-center justify-between gap-2 mb-1">
                    <label className="block text-xs font-semibold text-slate-700">
                      Tanggal Pembayaran *
                    </label>
                    <button
                      type="button"
                      onClick={() => setPayDate('')}
                      disabled={!payDate}
                      className={`inline-flex items-center gap-1 text-[11px] font-semibold transition-colors ${
                        payDate
                          ? 'text-slate-500 hover:text-rose-600 cursor-pointer'
                          : 'text-slate-300 cursor-default'
                      }`}
                    >
                      <RotateCcw className="w-3 h-3" />
                      <span>Reset</span>
                    </button>
                  </div>
                  <input
                    type="date"
                    required
                    min={payMinDate}
                    max={payMaxDate}
                    value={payDate}
                    onChange={(e) => setPayDate(e.target.value)}
                    className={`w-full h-10 px-3 rounded-xl bg-slate-50 border border-slate-200 text-sm ${
                      payDate ? 'text-[#0E234E]' : 'text-slate-400'
                    }`}
                  />
                  {payDateError && (
                    <p role="alert" className="mt-1 text-[11px] font-semibold text-rose-600">
                      {payDateError}
                    </p>
                  )}
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Sumber Dana / Rekening
                  </label>
                  <select
                    value={payChannel}
                    onChange={(e) => setPayChannel(e.target.value)}
                    className="w-full h-10 px-3 rounded-xl bg-slate-50 border border-slate-200 text-sm"
                  >
                    <option value="BCA Operasional Toko">BCA Operasional Toko</option>
                    <option value="Mandiri Usaha">Mandiri Usaha</option>
                    <option value="Kas Tunai Laci Toko">Kas Tunai Laci Toko</option>
                  </select>
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Dicatat di Buku Kas Sebagai
                </label>
                <select
                  value={payCategory}
                  onChange={(e) => setPayCategory(e.target.value as 'Operasional' | 'HPP' | 'Data Aset')}
                  className="w-full h-10 px-3 rounded-xl bg-slate-50 border border-slate-200 text-sm"
                >
                  <option value="Operasional">Operasional (sewa, listrik, gaji, dll.)</option>
                  <option value="HPP">HPP (pembelian bahan baku / barang dagang)</option>
                  <option value="Data Aset">Data Aset (mesin, peralatan, kendaraan)</option>
                </select>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Referensi &amp; Catatan
                </label>
                <input
                  type="text"
                  value={payNote}
                  onChange={(e) => setPayNote(e.target.value)}
                  className="w-full h-10 px-3 rounded-xl bg-slate-50 border border-slate-200 text-sm"
                />
              </div>
            </div>

            <div className="px-5 py-3 bg-slate-50 border-t border-slate-100 flex items-center justify-end gap-2 shrink-0">
              <button
                type="button"
                onClick={() => setPayingItem(null)}
                className="px-4 py-2 rounded-lg text-xs font-semibold text-slate-600 hover:bg-slate-200/60 cursor-pointer"
              >
                Batal
              </button>
              <button
                type="submit"
                disabled={!!payAmountError || !!payDateError}
                className="px-4 py-2 rounded-lg bg-[#1E40AF] hover:bg-[#1E3A8A] text-white text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
              >
                <CheckCircle2 className="w-3.5 h-3.5" />
                <span>Konfirmasi &amp; Catat Pembayaran</span>
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Detail Modal + Ubah Jatuh Tempo */}
      {detailItem && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#0E234E]/60 backdrop-blur-xs"
          role="dialog"
          aria-modal="true"
          onClick={() => setDetailItemId(null)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-md bg-white rounded-2xl p-6 shadow-[0_24px_60px_-15px_rgba(14,35,78,0.42)] border-0 space-y-4"
          >
            <div className="flex items-start justify-between">
              <div>
                <span className="font-mono-num text-xs font-semibold text-[#1E40AF]">
                  {detailItem.invoiceNo}
                </span>
                <h3 className="text-lg font-bold text-[#0E234E]">{detailItem.creditorName}</h3>
                <p className="text-xs text-slate-500">{detailItem.creditorType}</p>
              </div>
              <button
                type="button"
                onClick={() => setDetailItemId(null)}
                className="w-8 h-8 rounded-full bg-slate-100 hover:bg-slate-200 flex items-center justify-center cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="bg-[#F8FAFC] border border-slate-200/70 rounded-xl p-4 space-y-2 text-xs">
              <div className="flex justify-between gap-2">
                <span className="text-slate-500">Rincian:</span>
                <span className="font-semibold text-[#0E234E] text-right">
                  {detailItem.description}
                </span>
              </div>
              <div className="flex justify-between gap-2">
                <span className="text-slate-500">Jatuh Tempo:</span>
                <span className="font-semibold text-[#0E234E]">
                  {formatShortIndonesianDate(detailItem.dueDate)} (
                  {
                    formatDueCountdownLabel(
                      detailItem.dueDate,
                      detailItem.totalAmount - detailItem.paidAmount <= 0,
                      'utang'
                    ).label
                  }
                  )
                </span>
              </div>
              <div className="flex justify-between gap-2">
                <span className="text-slate-500">Total Kewajiban:</span>
                <span className="font-bold tabular-nums">{formatIDR(detailItem.totalAmount)}</span>
              </div>
              <div className="flex justify-between gap-2">
                <span className="text-slate-500">Sudah Dibayarkan:</span>
                <span className="font-bold text-[#00875A] tabular-nums">
                  {formatIDR(detailItem.paidAmount)}
                </span>
              </div>
              <div className="flex justify-between pt-2 border-t border-slate-200">
                <span className="font-semibold text-[#0E234E]">Sisa Utang:</span>
                <span className="font-extrabold text-[#1E40AF] tabular-nums">
                  {formatIDR(Math.max(0, detailItem.totalAmount - detailItem.paidAmount))}
                </span>
              </div>
            </div>

            {onUpdateDueDate && (
              <div className="bg-slate-50 border border-slate-200/70 rounded-xl p-3 space-y-2">
                <label className="block text-xs font-semibold text-slate-700">
                  Ubah Tanggal Jatuh Tempo (Sisa Hari Berubah Otomatis)
                </label>
                <div className="flex items-center gap-2">
                  <input
                    type="date"
                    min={todayIso}
                    value={editingDueDate}
                    onChange={(e) => setEditingDueDate(e.target.value)}
                    className="flex-1 h-9 px-3 rounded-lg bg-white border border-slate-200 text-xs font-semibold text-[#0E234E]"
                  />
                  <button
                    type="button"
                    onClick={handleSaveDetailDueDate}
                    disabled={!editingDueDate || editingDueDate === detailItem.dueDate}
                    className={`px-3 h-9 rounded-lg text-xs font-bold transition-colors ${
                      editingDueDate && editingDueDate !== detailItem.dueDate
                        ? 'bg-[#1E40AF] hover:bg-[#1E3A8A] text-white cursor-pointer'
                        : 'bg-slate-200 text-slate-400 cursor-default'
                    }`}
                  >
                    Simpan Tanggal
                  </button>
                </div>
              </div>
            )}

            <div className="flex items-center gap-2">
              {detailItem.totalAmount - detailItem.paidAmount > 0 && (
                <button
                  type="button"
                  onClick={() => {
                    const target = detailItem;
                    setDetailItemId(null);
                    openPayModal(target);
                  }}
                  className="flex-1 py-2.5 rounded-xl bg-[#1E40AF] hover:bg-[#1E3A8A] text-white text-xs font-bold transition-colors cursor-pointer"
                >
                  Bayar Sekarang
                </button>
              )}
              <button
                type="button"
                onClick={() => setDetailItemId(null)}
                className="flex-1 py-2.5 rounded-xl bg-[#0E234E] hover:bg-[#1E40AF] text-white text-xs font-semibold transition-colors cursor-pointer"
              >
                Tutup
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Modal: Catat Utang Baru */}
      {showNewModal && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-[#0E234E]/60 backdrop-blur-xs"
          role="dialog"
          aria-modal="true"
        >
          <form
            onSubmit={handleCreateUtangSubmit}
            className="w-full max-w-2xl max-h-[90vh] bg-white rounded-2xl shadow-[0_24px_60px_-15px_rgba(14,35,78,0.42)] border-0 overflow-hidden flex flex-col"
          >
            <div className="relative overflow-hidden px-5 py-3 bg-[linear-gradient(135deg,#0E234E_0%,#153370_50%,#1E40AF_100%)] text-white flex items-center justify-between shrink-0">
              <AnimatedBlueBackdrop density="header" />
              <div className="relative z-10">
                <h3 className="text-sm sm:text-base font-bold">Catat Utang &amp; Kewajiban Baru</h3>
                <p className="text-[11px] text-blue-100/85">
                  Pencatatan tagihan supplier atau pinjaman modal kerja agar rasio DSCR tetap sehat
                </p>
              </div>
              <button
                type="button"
                onClick={() => setShowNewModal(false)}
                className="relative z-10 w-8 h-8 rounded-full bg-white/10 hover:bg-white/20 flex items-center justify-center cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-4 sm:p-5 space-y-3.5 overflow-y-auto flex-1">
              {/* Section 1 */}
              <div className="bg-[#F8FAFC] rounded-xl p-3.5 border border-slate-200/70 space-y-2.5">
                <div className="text-xs font-bold text-[#1E40AF]">
                  1. Kreditur / Pemberi Pinjaman &amp; No. Faktur
                </div>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                  {[
                    'Pemasok / Supplier Bahan',
                    'Koperasi / Lembaga',
                    'Bank / KUR',
                    'Perorangan / Rekan',
                  ].map((type) => (
                    <button
                      key={type}
                      type="button"
                      onClick={() => setCreditorType(type)}
                      className={`px-2.5 py-1.5 rounded-lg text-xs font-semibold transition-colors cursor-pointer ${
                        creditorType === type
                          ? 'bg-[#1E40AF] text-white'
                          : 'bg-white border border-slate-200 text-slate-600 hover:bg-slate-50'
                      }`}
                    >
                      {type}
                    </button>
                  ))}
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label
                      className="block text-xs font-semibold text-slate-700 mb-1"
                      htmlFor="modal-creditor-name-input"
                    >
                      Nama Penerima Pembayaran / Instansi *
                    </label>
                    <div className="relative">
                      <Store className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                      <input
                        id="modal-creditor-name-input"
                        type="text"
                        required
                        placeholder="Contoh: PT Sumber Pangan Nusantara"
                        value={creditorName}
                        onChange={(e) => setCreditorName(e.target.value)}
                        className="w-full h-10 pl-9 pr-3 rounded-xl bg-white border border-slate-200 text-sm text-[#0E234E]"
                      />
                    </div>
                  </div>
                  <div>
                    <div className="flex items-center justify-between gap-2 mb-1">
                      <label className="block text-xs font-semibold text-slate-700">
                        Nomor Faktur / Referensi
                      </label>
                      <button
                        type="button"
                        onClick={() => setInvoiceNoInput(generateDefaultUtangInvoiceNo())}
                        className="text-[11px] font-semibold text-[#1E40AF] hover:underline inline-flex items-center gap-1 cursor-pointer"
                      >
                        <RefreshCw className="w-3 h-3" />
                        <span>Acak Baru</span>
                      </button>
                    </div>
                    <input
                      type="text"
                      placeholder="UTG-2026-101"
                      value={invoiceNoInput}
                      onChange={(e) => setInvoiceNoInput(e.target.value)}
                      className="w-full h-10 px-3 rounded-xl bg-white border border-slate-200 text-sm font-mono-num text-[#0E234E]"
                    />
                  </div>
                </div>
              </div>

              {/* Section 2 */}
              <div className="bg-[#F8FAFC] rounded-xl p-4 border border-slate-200/70 space-y-3">
                <div className="text-xs font-bold text-[#1E40AF]">
                  2. Nominal Pokok Utang
                </div>
                <div>
                  <label
                    className="block text-xs font-semibold text-slate-700 mb-1"
                    htmlFor="modal-utang-nominal-input"
                  >
                    Total Kewajiban (Rp) *
                  </label>
                  <div className="flex rounded-xl bg-white border border-slate-200 overflow-hidden">
                    <span className="px-3.5 bg-slate-100 flex items-center font-bold text-[#1E40AF]">
                      Rp
                    </span>
                    <input
                      id="modal-utang-nominal-input"
                      type="text"
                      inputMode="numeric"
                      placeholder="0"
                      required
                      value={nominalText}
                      onChange={(e) => setNominalText(formatInputDots(e.target.value))}
                      className="w-full h-10 px-3 text-base font-bold tabular-nums text-[#0E234E] placeholder:text-slate-400 focus:outline-none"
                    />
                  </div>
                  <div className="flex flex-wrap gap-2 mt-2">
                    {[1000000, 5000000, 10000000, 25000000].map((inc) => (
                      <button
                        key={inc}
                        type="button"
                        onClick={() =>
                          setNominalText(formatInputDots(String(parseDigits(nominalText) + inc)))
                        }
                        className="px-2.5 py-1 rounded-lg bg-white border border-slate-200 hover:bg-slate-50 text-xs font-semibold cursor-pointer tabular-nums"
                      >
                        +{inc / 1000000} Juta
                      </button>
                    ))}
                    <button
                      type="button"
                      onClick={() => setNominalText('')}
                      className="px-2.5 py-1 text-xs font-semibold text-slate-500 hover:text-red-600 cursor-pointer ml-auto"
                    >
                      Reset
                    </button>
                  </div>
                </div>
                <div className="h-10 px-3 rounded-xl bg-[#EFF6FF] border border-[#DBEAFE] flex items-center justify-between text-sm font-bold text-[#1E40AF] tabular-nums">
                  <span>Ringkasan Pokok ({categoryLabels[category]}):</span>
                  <span>{formatIDR(createNominalNum)}</span>
                </div>
              </div>

              {/* Section 3 */}
              <div className="bg-[#F8FAFC] rounded-xl p-4 border border-slate-200/70 space-y-3">
                <div className="text-xs font-bold text-[#1E40AF]">
                  3. Kategori &amp; Peruntukan
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  {(
                    [
                      {
                        id: 'bahan-baku',
                        title: 'Bahan Baku / Stok Dagang',
                        sub: 'Modal inventaris toko & gudang',
                        icon: Package,
                      },
                      {
                        id: 'sewa',
                        title: 'Sewa Tempat & Fasilitas',
                        sub: 'Ruko, kios, atau sewa gudang',
                        icon: Building2,
                      },
                      {
                        id: 'mesin',
                        title: 'Pengadaan Alat & Mesin',
                        sub: 'Aset produksi dan operasional',
                        icon: Truck,
                      },
                      {
                        id: 'kas',
                        title: 'Pinjaman Kas Operasional',
                        sub: 'Talangan gaji & kelancaran kas',
                        icon: Wallet,
                      },
                    ] as const
                  ).map((cat) => {
                    const Icon = cat.icon;
                    const active = category === cat.id;
                    return (
                      <button
                        key={cat.id}
                        type="button"
                        onClick={() => setCategory(cat.id)}
                        className={`p-3 rounded-xl text-left flex items-start gap-2.5 border transition-colors cursor-pointer ${
                          active
                            ? 'bg-[#0E234E] text-white border-[#0E234E]'
                            : 'bg-white text-[#0E234E] border-slate-200 hover:bg-slate-50'
                        }`}
                      >
                        <div
                          className={`p-1.5 rounded-lg shrink-0 ${
                            active ? 'bg-white/10 text-[#93C5FD]' : 'bg-[#EFF6FF] text-[#1E40AF]'
                          }`}
                        >
                          <Icon className="w-4 h-4" />
                        </div>
                        <div className="min-w-0">
                          <div className="text-xs font-bold truncate">{cat.title}</div>
                          <div
                            className={`text-[11px] ${
                              active ? 'text-blue-200' : 'text-slate-500'
                            }`}
                          >
                            {cat.sub}
                          </div>
                        </div>
                      </button>
                    );
                  })}
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Catatan / Detail Rincian
                  </label>
                  <input
                    type="text"
                    placeholder="Contoh: Pembelian tepung 20 sak & minyak goreng 100L"
                    value={description}
                    onChange={(e) => setDescription(e.target.value)}
                    className="w-full h-10 px-3 rounded-xl bg-white border border-slate-200 text-sm"
                  />
                </div>
              </div>

              {/* Section 4 */}
              <div className="bg-[#F8FAFC] rounded-xl p-4 border border-slate-200/70 space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <div className="text-xs font-bold text-[#1E40AF]">
                    4. Jadwal Jatuh Tempo
                  </div>
                  {newDueCountdown && (
                    <span
                      className={`text-[11px] font-bold ${
                        newDueCountdown.isUrgent ? 'text-red-600' : 'text-[#00875A]'
                      }`}
                    >
                      Status: {newDueCountdown.label}
                    </span>
                  )}
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <div className="flex items-center justify-between gap-2 mb-1">
                      <label className="block text-xs font-semibold text-slate-700">
                        Tanggal Transaksi *
                      </label>
                      <button
                        type="button"
                        onClick={() => setIssueDate('')}
                        disabled={!issueDate}
                        className={`inline-flex items-center gap-1 text-[11px] font-semibold transition-colors ${
                          issueDate
                            ? 'text-slate-500 hover:text-rose-600 cursor-pointer'
                            : 'text-slate-300 cursor-default'
                        }`}
                      >
                        <RotateCcw className="w-3 h-3" />
                        <span>Reset</span>
                      </button>
                    </div>
                    <input
                      type="date"
                      required
                      value={issueDate}
                      onChange={(e) => setIssueDate(e.target.value)}
                      className={`w-full h-10 px-3 rounded-xl bg-white border border-slate-200 text-sm ${
                        issueDate ? 'text-[#0E234E]' : 'text-slate-400'
                      }`}
                    />
                  </div>
                  <div>
                    <div className="flex items-center justify-between gap-2 mb-1">
                      <label className="block text-xs font-semibold text-slate-700">
                        Tanggal Jatuh Tempo *
                      </label>
                      <button
                        type="button"
                        onClick={() => setDueDate('')}
                        disabled={!dueDate}
                        className={`inline-flex items-center gap-1 text-[11px] font-semibold transition-colors ${
                          dueDate
                            ? 'text-slate-500 hover:text-rose-600 cursor-pointer'
                            : 'text-slate-300 cursor-default'
                        }`}
                      >
                        <RotateCcw className="w-3 h-3" />
                        <span>Reset</span>
                      </button>
                    </div>
                    <input
                      type="date"
                      required
                      min={minForwardDueDate}
                      value={dueDate}
                      onChange={(e) => setDueDate(e.target.value)}
                      className={`w-full h-10 px-3 rounded-xl bg-white border border-slate-200 text-sm ${
                        dueDate ? 'text-[#0E234E]' : 'text-slate-400'
                      }`}
                    />
                  </div>
                </div>
              </div>
            </div>

            <div className="px-5 py-3 bg-slate-50 border-t border-slate-100 flex items-center justify-end gap-2 shrink-0">
              <button
                type="button"
                onClick={() => setShowNewModal(false)}
                className="px-4 py-2 rounded-lg text-xs font-semibold text-slate-600 hover:bg-slate-200/60 cursor-pointer"
              >
                Batal
              </button>
              <button
                type="submit"
                className="px-4 py-2 rounded-lg bg-[#1E40AF] hover:bg-[#1E3A8A] text-white text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
              >
                <Save className="w-3.5 h-3.5" />
                <span>Simpan Catatan Utang</span>
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Warning Modal: Buku Kas Lengkap Kosong */}
      {showEmptyCashbookWarning && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#0E234E]/60 backdrop-blur-xs"
          role="dialog"
          aria-modal="true"
          onClick={() => setShowEmptyCashbookWarning(false)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-md bg-white rounded-2xl shadow-[0_24px_60px_-15px_rgba(14,35,78,0.42)] border-0 overflow-hidden"
          >
            <div className="relative overflow-hidden px-5 py-3.5 bg-[linear-gradient(135deg,#0E234E_0%,#153370_50%,#1E40AF_100%)] text-white flex items-center justify-between">
              <AnimatedBlueBackdrop density="header" />
              <div className="relative z-10 flex items-center gap-2.5">
                <div className="w-8 h-8 rounded-lg bg-amber-400/20 text-amber-200 flex items-center justify-center shrink-0">
                  <AlertTriangle className="w-4 h-4" />
                </div>
                <h3 className="text-sm sm:text-base font-bold">
                  Buku Kas Utang Belum Terisi
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setShowEmptyCashbookWarning(false)}
                className="relative z-10 w-8 h-8 rounded-full bg-white/10 hover:bg-white/20 flex items-center justify-center cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="p-5 space-y-4 text-xs text-slate-600 leading-relaxed">
              <p>
                Saat ini belum ada catatan utang maupun riwayat pembayaran utang pada toko yang dipilih, sehingga Buku Kas Lengkap Utang belum dapat ditampilkan.
              </p>
              <div className="p-3 rounded-xl bg-amber-50 border border-amber-200 text-amber-900 font-medium">
                Tambahkan minimal satu catatan utang atau pembayaran agar rekap Buku Kas Lengkap Utang terisi otomatis.
              </div>
              <div className="flex items-center justify-end gap-2 pt-1">
                <button
                  type="button"
                  onClick={() => setShowEmptyCashbookWarning(false)}
                  className="px-4 py-2 rounded-lg text-xs font-semibold text-slate-600 hover:bg-slate-100 cursor-pointer"
                >
                  Tutup
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setShowEmptyCashbookWarning(false);
                    handleOpenNewModal();
                  }}
                  className="px-4 py-2 rounded-lg bg-[#1E40AF] hover:bg-[#1E3A8A] text-white text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>Catat Utang Baru</span>
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Modal: Buku Kas Lengkap Utang Usaha */}
      {showCashbookModal && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-[#0E234E]/60 backdrop-blur-xs"
          role="dialog"
          aria-modal="true"
          onClick={() => setShowCashbookModal(false)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-3xl max-h-[90vh] bg-white rounded-2xl shadow-[0_24px_60px_-15px_rgba(14,35,78,0.42)] border-0 overflow-hidden flex flex-col"
          >
            <div className="relative overflow-hidden px-5 py-3.5 bg-[linear-gradient(135deg,#0E234E_0%,#153370_50%,#1E40AF_100%)] text-white flex items-center justify-between shrink-0">
              <AnimatedBlueBackdrop density="header" />
              <div className="relative z-10 flex items-center gap-2.5">
                <div className="w-9 h-9 rounded-xl bg-white/15 text-[#93C5FD] flex items-center justify-center shrink-0">
                  <FileText className="w-4 h-4" />
                </div>
                <div>
                  <h3 className="text-sm sm:text-base font-bold">
                    Buku Kas Lengkap Utang &amp; Pelunasan
                  </h3>
                  <p className="text-[11px] text-blue-100/85">
                    Rekap seluruh kewajiban aktif dan mutasi pembayaran tercatat
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setShowCashbookModal(false)}
                className="relative z-10 w-8 h-8 rounded-full bg-white/10 hover:bg-white/20 flex items-center justify-center cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-3.5 sm:p-5 space-y-4 overflow-y-auto flex-1 text-xs">
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                <div className="p-3.5 rounded-xl bg-[#F8FAFC]">
                  <span className="text-slate-500 block">Pemasukan Kas</span>
                  <span className="text-base sm:text-lg font-extrabold text-[#00875A] tracking-[-0.025em] whitespace-nowrap">
                    {formatTightIDR(cashBookSummary.totalBookOmzet)}
                  </span>
                </div>
                <div className="p-3.5 rounded-xl bg-[#F8FAFC]">
                  <span className="text-slate-500 block">HPP + Operasional</span>
                  <span className="text-base sm:text-lg font-extrabold text-[#0E234E] tracking-[-0.025em] whitespace-nowrap">
                    {formatTightIDR(cashBookSummary.totalBookHpp + cashBookSummary.totalBookOpex)}
                  </span>
                </div>
                <div className="p-3.5 rounded-xl bg-[#EFF6FF]">
                  <span className="text-[#1E40AF] block">Saldo Kas Bersih</span>
                  <span
                    className={`text-base sm:text-lg font-extrabold tracking-[-0.025em] whitespace-nowrap ${
                      cashBookSummary.netCash < 0 ? 'text-rose-600' : 'text-[#0E234E]'
                    }`}
                  >
                    {formatTightIDR(cashBookSummary.netCash)}
                  </span>
                </div>
                <div className="p-3.5 rounded-xl bg-orange-50/80">
                  <span className="text-orange-800 block">Sisa Utang Aktif</span>
                  <span className="text-base sm:text-lg font-extrabold text-orange-600 tracking-[-0.025em] whitespace-nowrap">
                    {formatTightIDR(summary.totalActive)}
                  </span>
                </div>
              </div>

              <div className="space-y-2">
                <div className="font-bold text-sm text-[#0E234E]">
                  Daftar Kewajiban Utang ({items.length})
                </div>
                {items.length > 0 ? (
                  <div className="overflow-x-auto rounded-xl bg-[#F8FAFC]">
                    <table className="w-full text-left border-collapse">
                      <thead className="bg-slate-100/90 text-[#0E234E] font-bold">
                        <tr>
                          <th className="px-3 py-2">Kreditur / Faktur</th>
                          <th className="px-3 py-2">Jatuh Tempo</th>
                          <th className="px-3 py-2 text-right">Pokok</th>
                          <th className="px-3 py-2 text-right">Dibayar</th>
                          <th className="px-3 py-2 text-right">Sisa</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100 bg-white/70">
                        {items.map((it) => {
                          const sisa = Math.max(0, it.totalAmount - it.paidAmount);
                          return (
                            <tr key={it.id}>
                              <td className="px-3 py-2">
                                <div className="font-bold text-[#0E234E]">{it.creditorName}</div>
                                <div className="text-[11px] text-slate-500 font-mono-num">{it.invoiceNo}</div>
                              </td>
                              <td className="px-3 py-2 text-slate-600 whitespace-nowrap">{formatShortIndonesianDate(it.dueDate)}</td>
                              <td className="px-3 py-2 text-right tracking-[-0.025em] whitespace-nowrap">{formatTightIDR(it.totalAmount)}</td>
                              <td className="px-3 py-2 text-right tracking-[-0.025em] text-[#00875A] whitespace-nowrap">{formatTightIDR(it.paidAmount)}</td>
                              <td className="px-3 py-2 text-right font-bold tracking-[-0.025em] text-orange-600 whitespace-nowrap">{formatTightIDR(sisa)}</td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>
                ) : (
                  <div className="p-3 rounded-xl bg-slate-50/90 text-slate-500">
                    Belum ada catatan kewajiban utang pada toko ini.
                  </div>
                )}
              </div>

              <div className="space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <div className="font-bold text-sm text-[#0E234E]">
                    Riwayat Mutasi Pembayaran ({payments.length})
                  </div>
                  {unsyncedPaymentsCount > 0 && onSyncToCashBook && (
                    <button
                      type="button"
                      onClick={onSyncToCashBook}
                      className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-[#1E40AF] hover:bg-[#1E3A8A] text-white text-[11px] font-semibold cursor-pointer outline-none focus:outline-none"
                    >
                      <RefreshCw className="w-3 h-3" />
                      <span>Sinkronkan {unsyncedPaymentsCount} Pembayaran</span>
                    </button>
                  )}
                </div>
                {payments.length === 0 ? (
                  <div className="p-3 rounded-xl bg-slate-50/90 text-slate-500">
                    Belum ada mutasi pembayaran utang yang tercatat.
                  </div>
                ) : (
                  <div className="space-y-1.5 rounded-xl bg-[#F8FAFC] p-2">
                    {payments.map((pay) => {
                      const isSynced = syncedPaymentSet.has(pay.id);
                      return (
                        <div key={pay.id} className="p-2.5 rounded-lg bg-white flex items-center justify-between gap-3">
                          <div className="min-w-0 flex-1">
                            <div className="flex items-center gap-2 flex-wrap">
                              <span className="font-bold text-[#0E234E] truncate">{pay.creditorName}</span>
                              <span
                                className={`text-[10px] font-bold px-2 py-0.5 rounded-full ${
                                  isSynced
                                    ? 'bg-emerald-100 text-emerald-800'
                                    : 'bg-amber-100 text-amber-800'
                                }`}
                              >
                                {isSynced ? 'Tersinkron ke Kas' : 'Belum Disinkron'}
                              </span>
                            </div>
                            <div className="text-[11px] text-slate-500 truncate mt-0.5">
                              {pay.channelNote} · {pay.refCode} · {pay.dateLabel}
                            </div>
                          </div>
                          <span className="font-bold text-[#00875A] tracking-[-0.025em] whitespace-nowrap shrink-0">
                            {formatTightIDR(pay.amount)}
                          </span>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>

              {cashBookSummary.recentDailyEntries.length > 0 && (
                <div className="space-y-2">
                  <div className="font-bold text-sm text-[#0E234E]">
                    Mutasi Buku Kas Terbaru ({cashBookSummary.populatedBooks.length} Bulan Terisi)
                  </div>
                  <div className="space-y-1.5 rounded-xl bg-[#F8FAFC] p-2 max-h-40 overflow-y-auto">
                    {cashBookSummary.recentDailyEntries.slice(0, 6).map((entry) => {
                      const isInflow = entry.category === 'Pemasukan';
                      return (
                        <div
                          key={entry.id}
                          className="p-2 rounded-lg bg-white flex items-center justify-between gap-2 text-xs"
                        >
                          <div className="min-w-0 flex-1">
                            <div className="font-semibold text-[#0E234E] truncate">{entry.note}</div>
                            <div className="text-[11px] text-slate-500">
                              {formatShortIndonesianDate(entry.date)} · {entry.category}
                              {entry.outletName ? ` · ${entry.outletName}` : ''}
                            </div>
                          </div>
                          <div
                            className={`font-bold tracking-[-0.025em] shrink-0 whitespace-nowrap ${
                              isInflow ? 'text-[#00875A]' : 'text-slate-700'
                            }`}
                          >
                            {isInflow ? '+' : '-'}
                            {formatTightIDR(entry.amount)}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}
            </div>

            <div className="px-5 py-3 bg-slate-50 flex flex-wrap items-center justify-between gap-2 shrink-0">
              <button
                type="button"
                onClick={() => {
                  setShowCashbookModal(false);
                  onNavigate('transaksi');
                }}
                className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#1E40AF] hover:underline cursor-pointer outline-none focus:outline-none"
              >
                <span>Buka Catatan Transaksi Lengkap</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
              <button
                type="button"
                onClick={() => setShowCashbookModal(false)}
                className="px-4 py-2 rounded-lg bg-[#0E234E] hover:bg-[#1E40AF] text-white text-xs font-bold cursor-pointer outline-none focus:outline-none"
              >
                Tutup
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
