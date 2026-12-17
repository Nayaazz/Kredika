import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowRight,
  Calendar,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Copy,
  ExternalLink,
  Eye,
  FileText,
  Home,
  Lightbulb,
  Lock,
  MessageSquare,
  Plus,
  Receipt,
  RefreshCw,
  RotateCcw,
  Search,
  Send,
  ShieldCheck,
  Sparkles,
  Store,
  TrendingUp,
  Wallet,
  X,
} from 'lucide-react';
import { AnimatedBlueBackdrop } from '../components/AnimatedBlueBackdrop';
import {
  bookHasData,
  buildPolitePiutangWaMessage,
  computeDueDaysRemaining,
  formatDueCountdownLabel,
  formatIDR,
  formatInputDots,
  formatShortIndonesianDate,
  formatTightIDR,
  getEarliestAllowedYearMonth,
  getTodayIsoDate,
  normalizeWhatsappIndo,
  parseDigits,
  formatDec,
} from '../data/mockData';
import { MonthlyBook, Outlet, PageRoute, PiutangItem, PiutangReceipt } from '../types';

interface PiutangViewProps {
  outlets?: Outlet[];
  selectedOutletId?: string;
  onSelectOutlet?: (id: string) => void;
  items: PiutangItem[];
  receipts: PiutangReceipt[];
  books?: MonthlyBook[];
  syncedReceiptIds?: string[];
  businessName?: string;
  unsyncedReceiptsCount?: number;
  onSyncToCashBook?: () => void;
  onUpdateDueDate?: (id: string, nextDueDate: string) => void;
  onRecordPayment: (id: string, amount: number, channel: string, note: string, payDateIso: string) => void;
  onAddPiutang: (
    newItem: Omit<PiutangItem, 'id' | 'initials' | 'dueDaysRemaining' | 'status' | 'invoiceNo'> & {
      invoiceNo?: string;
    }
  ) => void;
  onNavigate: (route: PageRoute) => void;
  onOpenReportPreview?: () => void;
  onShowToast: (message: string) => void;
}

function generateDefaultInvoiceNo(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const seq = String(Math.floor(100 + Math.random() * 899));
  return `INV-${y}/${m}/${seq}`;
}

export const PiutangView: React.FC<PiutangViewProps> = ({
  outlets = [],
  selectedOutletId = 'all',
  onSelectOutlet,
  items,
  receipts,
  books = [],
  syncedReceiptIds = [],
  businessName = 'Usaha Kami',
  unsyncedReceiptsCount = 0,
  onSyncToCashBook,
  onUpdateDueDate,
  onRecordPayment,
  onAddPiutang,
  onNavigate,
  onOpenReportPreview,
  onShowToast,
}) => {
  const activeOutlet = useMemo(
    () => outlets.find((o) => o.id === selectedOutletId) ?? null,
    [outlets, selectedOutletId]
  );
  const [searchQuery, setSearchQuery] = useState('');
  const [filterStatus, setFilterStatus] = useState<'all' | 'soon' | 'unpaid' | 'paid'>('all');
  const [sortBy, setSortBy] = useState<'due_asc' | 'amount_desc'>('due_asc');
  const [receiptPage, setReceiptPage] = useState(1);

  // Modal states
  const [payingItem, setPayingItem] = useState<PiutangItem | null>(null);
  const [payAmountText, setPayAmountText] = useState('');
  const [payDate, setPayDate] = useState(() => getTodayIsoDate());
  const [payChannel, setPayChannel] = useState('BCA Masuk');
  const [payNote, setPayNote] = useState('Pelunasan sisa invoice pelanggan');

  const [detailItemId, setDetailItemId] = useState<string | null>(null);
  const [editingDueDate, setEditingDueDate] = useState('');
  const [showNewModal, setShowNewModal] = useState(false);
  const [showTipsModal, setShowTipsModal] = useState(false);
  const [showCashBookModal, setShowCashBookModal] = useState(false);
  const [cashWarningMessage, setCashWarningMessage] = useState<string | null>(null);

  // WhatsApp Targeted Modal state
  const [waTargetItem, setWaTargetItem] = useState<PiutangItem | null>(null);
  const [waPhoneInput, setWaPhoneInput] = useState('');
  const [waVariant, setWaVariant] = useState<'reminder' | 'formal'>('reminder');
  const [waMessage, setWaMessage] = useState('');

  // New Piutang form state
  const [invoiceNoInput, setInvoiceNoInput] = useState('');
  const [customerType, setCustomerType] = useState('Pelanggan Tetap');
  const [customerName, setCustomerName] = useState('');
  const [whatsapp, setWhatsapp] = useState('');
  const [nominalText, setNominalText] = useState('');
  const [dpText, setDpText] = useState('');
  const [issueDate, setIssueDate] = useState(() => getTodayIsoDate());
  const [dueDate, setDueDate] = useState('');
  const [category, setCategory] = useState('Pesanan Katering / Pre-Order Massal');
  const [description, setDescription] = useState('');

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

    const totalBilled = items.reduce((s, i) => s + i.totalAmount, 0);
    const totalPaidAcrossInvoices = items.reduce((s, i) => s + Math.min(i.totalAmount, i.paidAmount), 0);
    const paidCount = items.filter((i) => i.totalAmount - i.paidAmount <= 0).length;

    // Rasio hanya dihitung dari faktur yang sudah bisa dinilai: lunas atau sudah lewat jatuh tempo.
    // Faktur yang belum jatuh tempo dan belum lunas belum ikut dinilai.
    const evaluableItems = items.filter(
      (i) => i.totalAmount - i.paidAmount <= 0 || computeDueDaysRemaining(i.dueDate) < 0
    );
    const hasTimelyData = evaluableItems.length > 0;
    const timelyCount = evaluableItems.filter((i) => i.totalAmount - i.paidAmount <= 0).length;
    const timelyRate = hasTimelyData ? (timelyCount / evaluableItems.length) * 100 : 0;
    const paidPortionPct = totalBilled > 0 ? (totalPaidAcrossInvoices / totalBilled) * 100 : 0;

    const collectStatus =
      items.length === 0
        ? {
            label: 'Belum Ada Tagihan',
            textClass: 'text-slate-500',
            subText: 'Catat tagihan pertama untuk pantau rasio',
          }
        : !hasTimelyData
          ? {
              label: 'Belum Ada Faktur Jatuh Tempo',
              textClass: 'text-slate-500',
              subText: 'Rasio dihitung setelah ada faktur yang jatuh tempo atau lunas',
            }
        : timelyRate >= 80
          ? {
              label: 'Kolektibilitas Lancar',
              textClass: 'text-[#00875A]',
              subText: 'Memenuhi standar sehat perbankan (>=80%)',
            }
          : timelyRate >= 50
            ? {
                label: 'Perlu Penagihan Aktif',
                textClass: 'text-amber-600',
                subText: `${overdueCount} tagihan melewati tempo`,
              }
            : {
                label: 'Risiko Menunggak',
                textClass: 'text-red-600',
                subText: `${overdueCount} tagihan terlambat perlu WA`,
              };

    return {
      totalActive,
      activeCount: activeItems.length,
      dueSoonTotal,
      dueSoonCount: dueSoonItems.length,
      overdueCount,
      collectedTotal: totalPaidAcrossInvoices,
      paymentCount: Math.max(receipts.length, items.filter((i) => i.paidAmount > 0).length),
      paidCount,
      totalCount: items.length,
      timelyRate,
      hasTimelyData,
      paidPortionPct,
      collectStatus,
    };
  }, [items, receipts]);

  const syncedReceiptSet = useMemo(() => new Set(syncedReceiptIds), [syncedReceiptIds]);

  // Validasi form pembayaran: nominal maksimal = sisa tagihan, tanggal tidak boleh di masa depan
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
          ? `Nominal melebihi sisa tagihan. Maksimal ${formatIDR(payRemaining)}.`
          : null;
  const payDateError =
    !payDate
      ? null
      : payDate > payMaxDate
        ? 'Tanggal penerimaan tidak boleh di masa depan.'
        : payDate < payMinDate
          ? 'Tanggal penerimaan terlalu lampau (maksimal 24 bulan terakhir).'
          : null;

  const cashBookSummary = useMemo(() => {
    const populatedBooks = books.filter((b) => bookHasData(b));
    const totalOmzet = books.reduce((s, b) => s + b.omzet, 0);
    const totalHpp = books.reduce((s, b) => s + b.hpp, 0);
    const totalOpex = books.reduce((s, b) => s + b.opex, 0);
    const totalAset = books.reduce((s, b) => s + b.aset, 0);
    const netCash = totalOmzet - totalHpp - totalOpex;
    const totalReceipts = receipts.reduce((s, r) => s + r.amount, 0);

    const recentDailyEntries = populatedBooks
      .flatMap((book) =>
        (book.dailyEntries ?? []).map((entry) => ({
          ...entry,
          monthTitle: book.monthTitle,
        }))
      )
      .sort((a, b) => b.date.localeCompare(a.date));

    const hasBookCash = populatedBooks.length > 0;
    const hasAnyCashData = receipts.length > 0 || hasBookCash;

    return {
      populatedBooks: [...populatedBooks].reverse(),
      recentDailyEntries,
      totalOmzet,
      totalHpp,
      totalOpex,
      totalAset,
      netCash,
      totalReceipts,
      hasBookCash,
      hasAnyCashData,
    };
  }, [books, receipts]);

  useEffect(() => {
    setCashWarningMessage(null);
  }, [selectedOutletId, receipts.length, cashBookSummary.hasBookCash]);

  const handleOpenCashBook = () => {
    if (!cashBookSummary.hasAnyCashData) {
      const scopeLabel = activeOutlet ? activeOutlet.name : 'outlet terpilih';
      const msg = `Belum ada data kas atau penerimaan piutang di ${scopeLabel}. Catat pemasukan kas atau terima setoran piutang terlebih dahulu.`;
      setCashWarningMessage(msg);
      onShowToast(msg);
      return;
    }
    setCashWarningMessage(null);
    setShowCashBookModal(true);
  };

  const filteredItems = useMemo(() => {
    return items
      .filter((item) => {
        const remaining = item.totalAmount - item.paidAmount;
        const liveDays = computeDueDaysRemaining(item.dueDate);
        if (filterStatus === 'soon' && (remaining <= 0 || liveDays > 7)) return false;
        if (filterStatus === 'unpaid' && remaining <= 0) return false;
        if (filterStatus === 'paid' && remaining > 0) return false;

        if (searchQuery.trim()) {
          const q = searchQuery.toLowerCase();
          return (
            item.customerName.toLowerCase().includes(q) ||
            item.invoiceNo.toLowerCase().includes(q) ||
            item.description.toLowerCase().includes(q)
          );
        }
        return true;
      })
      .sort((a, b) => {
        if (sortBy === 'amount_desc') {
          return b.totalAmount - b.paidAmount - (a.totalAmount - a.paidAmount);
        }
        const aPaid = a.totalAmount - a.paidAmount <= 0;
        const bPaid = b.totalAmount - b.paidAmount <= 0;
        if (aPaid !== bPaid) return aPaid ? 1 : -1;
        return computeDueDaysRemaining(a.dueDate) - computeDueDaysRemaining(b.dueDate);
      });
  }, [items, filterStatus, searchQuery, sortBy]);

  const weeklyPriorityItems = useMemo(() => {
    return items
      .filter((i) => i.totalAmount - i.paidAmount > 0)
      .sort((a, b) => computeDueDaysRemaining(a.dueDate) - computeDueDaysRemaining(b.dueDate));
  }, [items]);

  const openWaModal = (item: PiutangItem, variant: 'reminder' | 'formal' = 'reminder') => {
    const remaining = Math.max(0, item.totalAmount - item.paidAmount);
    const liveDays = computeDueDaysRemaining(item.dueDate);
    setWaTargetItem(item);
    setWaPhoneInput(item.whatsapp || '');
    setWaVariant(variant);
    setWaMessage(
      buildPolitePiutangWaMessage({
        customerName: item.customerName,
        invoiceNo: item.invoiceNo,
        description: item.description,
        totalAmount: item.totalAmount,
        remainingAmount: remaining,
        dueDate: item.dueDate,
        dueDaysRemaining: liveDays,
        businessName,
        variant,
      })
    );
  };

  const handleSwitchWaVariant = (variant: 'reminder' | 'formal') => {
    setWaVariant(variant);
    if (!waTargetItem) return;
    const remaining = Math.max(0, waTargetItem.totalAmount - waTargetItem.paidAmount);
    const liveDays = computeDueDaysRemaining(waTargetItem.dueDate);
    setWaMessage(
      buildPolitePiutangWaMessage({
        customerName: waTargetItem.customerName,
        invoiceNo: waTargetItem.invoiceNo,
        description: waTargetItem.description,
        totalAmount: waTargetItem.totalAmount,
        remainingAmount: remaining,
        dueDate: waTargetItem.dueDate,
        dueDaysRemaining: liveDays,
        businessName,
        variant,
      })
    );
  };

  const handleCopyWaMessage = () => {
    if (!waMessage.trim()) return;
    if (navigator.clipboard?.writeText) {
      void navigator.clipboard.writeText(waMessage).catch(() => {});
    }
    onShowToast(`Pesan pengingat tagihan ${waTargetItem?.invoiceNo ?? ''} disalin.`);
  };

  const openPayModal = (item: PiutangItem) => {
    setPayingItem(item);
    setPayAmountText('');
    setPayDate(getTodayIsoDate());
    setPayChannel('BCA Masuk');
    setPayNote(`Pembayaran tagihan ${item.invoiceNo}`);
  };

  const openDetailModal = (item: PiutangItem) => {
    setDetailItemId(item.id);
    setEditingDueDate(item.dueDate);
  };

  const handleOpenNewModal = () => {
    setInvoiceNoInput(generateDefaultInvoiceNo());
    setIssueDate(getTodayIsoDate());
    setDueDate('');
    setShowNewModal(true);
  };

  const handleConfirmPayment = (e: React.FormEvent) => {
    e.preventDefault();
    if (!payingItem) return;
    const amount = parseDigits(payAmountText);
    if (amount <= 0 || !payDate) return;
    if (amount > payRemaining || payDate > payMaxDate || payDate < payMinDate) return;
    onRecordPayment(payingItem.id, amount, payChannel, payNote, payDate);
    setPayingItem(null);
  };

  const handleCreatePiutang = (e: React.FormEvent) => {
    e.preventDefault();
    const totalAmount = parseDigits(nominalText);
    const paidAmount = Math.min(totalAmount, parseDigits(dpText));
    if (!customerName.trim() || totalAmount <= 0 || !issueDate || !dueDate) return;
    if (dueDate < issueDate) {
      onShowToast('Tanggal jatuh tempo tidak boleh lebih awal dari tanggal faktur.');
      return;
    }

    onAddPiutang({
      invoiceNo: invoiceNoInput.trim() || generateDefaultInvoiceNo(),
      customerName: customerName.trim(),
      customerType,
      description: description.trim() || 'Pesanan Produk / Jasa Tempo',
      whatsapp: whatsapp.trim() || '0812-0000-0000',
      totalAmount,
      paidAmount,
      issueDate,
      dueDate,
      category,
    });

    setInvoiceNoInput('');
    setCustomerName('');
    setWhatsapp('');
    setDescription('');
    setNominalText('');
    setDpText('');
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
  const RECEIPTS_PER_PAGE = 2;
  const totalReceiptPages = Math.max(1, Math.ceil(receipts.length / RECEIPTS_PER_PAGE));
  const safeReceiptPage = Math.min(receiptPage, totalReceiptPages);
  const paginatedReceipts = receipts.slice(
    (safeReceiptPage - 1) * RECEIPTS_PER_PAGE,
    safeReceiptPage * RECEIPTS_PER_PAGE
  );

  const newTotalNum = parseDigits(nominalText);
  const newDpNum = parseDigits(dpText);
  const newRemainingNum = Math.max(0, newTotalNum - newDpNum);
  const newDueCountdown = dueDate ? formatDueCountdownLabel(dueDate, false, 'piutang') : null;

  const normalizedWaPhone = normalizeWhatsappIndo(waPhoneInput);
  const waHref =
    normalizedWaPhone.length >= 9
      ? `https://wa.me/${normalizedWaPhone}?text=${encodeURIComponent(waMessage)}`
      : null;

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-3 sm:pt-4 pb-2 space-y-4">
      {/* Breadcrumb & Header */}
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
          <span className="text-[#1E40AF] font-semibold">Piutang Usaha</span>
        </nav>
      </div>

      <section className="flex flex-col lg:flex-row lg:items-center justify-between gap-3 sm:gap-4">
        <div className="space-y-1 max-w-3xl">
          <div className="text-[11px] sm:text-xs font-semibold text-[#1E40AF]">
            Manajemen Likuiditas &amp; Piutang Usaha · {activeOutlet ? activeOutlet.name : `Semua Outlet (${outlets.length})`}
          </div>
          <h1 className="text-xl sm:text-3xl font-extrabold text-[#0E234E] tracking-tight">
            Daftar Piutang &amp; Tagihan Pelanggan
          </h1>
          <p className="text-xs sm:text-sm text-slate-600 leading-relaxed">
            Pantau arus penagihan ke pelanggan &amp; mitra bisnis, kirim pengingat WhatsApp per nomor invoice, dan sinkronkan setoran ke buku kas usaha.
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
            <span>Catat Piutang Baru</span>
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
        <div className="bg-white/95 rounded-2xl p-4 sm:p-5 border border-slate-200/80 flex flex-col justify-between gap-2.5 sm:gap-3">
          <div className="flex items-center justify-between gap-2">
            <span className="text-[11px] sm:text-xs font-semibold text-slate-500">Total Piutang Aktif</span>
            <div className="w-7 h-7 sm:w-8 sm:h-8 rounded-lg bg-[#EFF6FF] flex items-center justify-center text-[#1E40AF] shrink-0">
              <Receipt className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
            </div>
          </div>
          <div>
            <div className="text-xl sm:text-2xl font-extrabold text-orange-600 tabular-nums">
              {formatIDR(summary.totalActive)}
            </div>
            <div className="text-[11px] sm:text-xs font-medium text-[#1E40AF] mt-1">
              {summary.activeCount > 0
                ? `${summary.activeCount} pelanggan / mitra aktif`
                : 'Tidak ada tagihan menggantung'}
            </div>
          </div>
          <div className="pt-2 sm:pt-2.5 border-t border-slate-100 text-[11px] sm:text-xs text-slate-500">
            {summary.totalActive > 0
              ? 'Potensi tambahan kas masuk saat tertagih'
              : 'Seluruh piutang tercatat sudah lunas'}
          </div>
        </div>

        <div className="bg-white/95 rounded-2xl p-4 sm:p-5 border border-slate-200/80 flex flex-col justify-between gap-2.5 sm:gap-3">
          <div className="flex items-center justify-between gap-2">
            <span className="text-[11px] sm:text-xs font-semibold text-slate-500">Jatuh Tempo &le; 7 Hari</span>
            <div className="w-7 h-7 sm:w-8 sm:h-8 rounded-lg bg-red-50 flex items-center justify-center text-red-600 shrink-0">
              <AlertTriangle className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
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
                ? `${summary.dueSoonCount} tagihan prioritas`
                : 'Belum ada tagihan mendesak'}
            </div>
          </div>
          <div className="pt-2 sm:pt-2.5 border-t border-slate-100 text-[11px] sm:text-xs text-slate-500">
            {summary.overdueCount > 0
              ? `${summary.overdueCount} tagihan sudah lewat tempo`
              : 'Hitung mundur otomatis dari tanggal jatuh tempo'}
          </div>
        </div>

        <div className="bg-white/95 rounded-2xl p-4 sm:p-5 border border-slate-200/80 flex flex-col justify-between gap-2.5 sm:gap-3">
          <div className="flex items-center justify-between gap-2">
            <span className="text-[11px] sm:text-xs font-semibold text-slate-500">Tertagih Tercatat</span>
            <div className="w-7 h-7 sm:w-8 sm:h-8 rounded-lg bg-emerald-50 flex items-center justify-center text-[#00875A] shrink-0">
              <CheckCircle2 className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
            </div>
          </div>
          <div>
            <div className="text-xl sm:text-2xl font-extrabold text-[#0E234E] tabular-nums">
              {formatIDR(summary.collectedTotal)}
            </div>
            <div className="text-[11px] sm:text-xs font-medium text-[#00875A] mt-1">
              {summary.paidCount} dari {summary.totalCount} faktur berstatus lunas
            </div>
          </div>
          <div className="pt-2 sm:pt-2.5 border-t border-slate-100 text-[11px] sm:text-xs text-slate-500 font-medium">
            {summary.paymentCount} kali pembayaran masuk diterima
          </div>
        </div>

        <div className="bg-white/95 rounded-2xl p-4 sm:p-5 border border-slate-200/80 flex flex-col justify-between gap-2.5 sm:gap-3">
          <div className="flex items-center justify-between gap-2">
            <span className="text-[11px] sm:text-xs font-semibold text-slate-500">Rasio Tertagih Tepat Waktu</span>
            <div className="w-7 h-7 sm:w-8 sm:h-8 rounded-lg bg-[#EFF6FF] flex items-center justify-center text-[#1E40AF] shrink-0">
              <TrendingUp className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
            </div>
          </div>
          <div>
            <div
              className={`text-xl sm:text-2xl font-extrabold tabular-nums ${
                !summary.hasTimelyData
                  ? 'text-slate-400'
                  : summary.timelyRate >= 80
                    ? 'text-[#00875A]'
                    : summary.timelyRate >= 50
                      ? 'text-amber-600'
                      : 'text-red-600'
              }`}
            >
              {summary.hasTimelyData ? `${formatDec(summary.timelyRate, 1)}%` : '-'}
            </div>
            <div className={`text-[11px] sm:text-xs font-semibold mt-1 ${summary.collectStatus.textClass}`}>
              {summary.collectStatus.label}
            </div>
          </div>
          <div className="pt-2 sm:pt-2.5 border-t border-slate-100 text-[11px] sm:text-xs text-slate-500">
            {summary.totalCount > 0
              ? `${formatDec(summary.paidPortionPct, 1)}% nominal faktur sudah masuk kas`
              : summary.collectStatus.subText}
          </div>
        </div>
      </section>

      {/* Liquidity Insight Banner */}
      <section className="bg-[#EFF6FF] border border-[#BFDBFE] rounded-2xl p-4 sm:p-5 flex flex-col md:flex-row md:items-center justify-between gap-3 sm:gap-4">
        <div className="flex items-start gap-3 sm:gap-3.5 max-w-3xl">
          <div className="w-9 h-9 sm:w-10 sm:h-10 rounded-xl bg-[#1E40AF] text-white flex items-center justify-center shrink-0">
            <Lightbulb className="w-4 h-4 sm:w-5 sm:h-5" />
          </div>
          <div className="space-y-1">
            <h2 className="text-xs sm:text-sm font-bold text-[#0E234E]">
              Tips Kelayakan &amp; Rasio Likuiditas UMKM (Current Ratio)
            </h2>
            <p className="text-[11px] sm:text-xs text-slate-600 leading-relaxed">
              Penagihan piutang tepat waktu meningkatkan perputaran kas harian (<em>cash turnover</em>), memperkuat skor kelayakan kredit KUR Mikro, dan mempercepat persetujuan plafon bank.
            </p>
          </div>
        </div>
        <button
          type="button"
          onClick={() => setShowTipsModal(true)}
          className="px-3.5 sm:px-4 py-2 rounded-xl bg-white hover:bg-slate-50 text-[#1E40AF] text-xs font-semibold border border-[#BFDBFE] inline-flex items-center gap-1.5 shrink-0 cursor-pointer self-start md:self-center whitespace-nowrap"
        >
          <span>Pelajari Tips Penagihan</span>
          <ArrowRight className="w-3.5 h-3.5" />
        </button>
      </section>

      {/* Search & Filter Bar */}
      <section className="bg-white/95 rounded-2xl p-3 sm:p-4 border border-slate-200/80 flex flex-col lg:flex-row lg:items-center justify-between gap-2.5 sm:gap-3">
        <div className="relative flex-1 w-full min-w-0">
          <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Cari nama pelanggan, nomor invoice / tagihan..."
            className="w-full h-9 sm:h-10 bg-slate-50 border border-slate-200 pl-10 pr-4 rounded-xl text-xs sm:text-sm text-[#0E234E] placeholder:text-slate-400 focus:outline-none focus:bg-white focus:ring-2 focus:ring-[#1E40AF]/20"
          />
        </div>

        <div className="flex flex-col sm:flex-row sm:flex-wrap items-stretch sm:items-center gap-2">
          <div className="inline-flex items-center overflow-x-auto kredika-no-scrollbar bg-slate-100 p-1 rounded-xl gap-1 max-w-full">
            {(
              [
                { id: 'all', label: `Semua (${items.length})` },
                { id: 'soon', label: 'Jatuh Tempo Dekat' },
                { id: 'unpaid', label: 'Belum Lunas' },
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
            onChange={(e) => setSortBy(e.target.value as 'due_asc' | 'amount_desc')}
            className="w-full sm:w-auto h-9 px-3 rounded-xl bg-slate-100 text-[11px] sm:text-xs font-semibold text-[#0E234E] cursor-pointer focus:outline-none"
          >
            <option value="due_asc">Urutkan: Jatuh Tempo Terdekat</option>
            <option value="amount_desc">Urutkan: Sisa Tagihan Terbesar</option>
          </select>
        </div>
      </section>

      {/* Main Receivables Table */}
      <section className="bg-white/95 rounded-2xl border border-slate-200/80 overflow-hidden">
        <div className="px-4 sm:px-5 py-3.5 sm:py-4 border-b border-slate-100 flex items-center justify-between gap-2">
          <h2 className="text-sm sm:text-base font-bold text-[#0E234E]">Daftar Tagihan Pelanggan</h2>
          <span className="text-[11px] sm:text-xs text-slate-500 whitespace-nowrap">
            Menampilkan {filteredItems.length} entri
          </span>
        </div>

        {/* Mobile Card View (< md) */}
        <div className="md:hidden divide-y divide-slate-100">
          {filteredItems.map((item) => {
            const remaining = Math.max(0, item.totalAmount - item.paidAmount);
            const isPaid = remaining === 0;
            const dueMeta = formatDueCountdownLabel(item.dueDate, isPaid, 'piutang');

            return (
              <div
                key={`mob-${item.id}`}
                className={`p-4 space-y-3 ${dueMeta.isUrgent ? 'bg-red-50/30' : ''}`}
              >
                <div className="flex items-start justify-between gap-2.5">
                  <div className="flex items-center gap-2.5 min-w-0">
                    <div
                      className={`w-9 h-9 rounded-xl flex items-center justify-center font-bold text-xs shrink-0 ${
                        dueMeta.isUrgent
                          ? 'bg-red-100 text-red-700'
                          : isPaid
                            ? 'bg-emerald-50 text-[#00875A]'
                            : 'bg-[#EFF6FF] text-[#1E40AF]'
                      }`}
                    >
                      {item.initials}
                    </div>
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span className="font-bold text-sm text-[#0E234E] truncate">
                          {item.customerName}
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
                  </div>
                  <div className="text-right shrink-0">
                    <div
                      className={`text-sm font-extrabold tabular-nums whitespace-nowrap ${
                        isPaid ? 'text-[#00875A]' : 'text-orange-600'
                      }`}
                    >
                      {isPaid ? formatTightIDR(item.totalAmount) : formatTightIDR(remaining)}
                    </div>
                    <div className="text-[11px] text-slate-500">
                      {isPaid
                        ? 'Lunas 100%'
                        : item.paidAmount > 0
                          ? `Terbayar ${Math.round((item.paidAmount / item.totalAmount) * 100)}%`
                          : 'Belum dicicil'}
                    </div>
                  </div>
                </div>

                <div className="flex flex-wrap items-center justify-between gap-2 pt-1 text-xs">
                  <div className="flex items-center gap-1.5">
                    <Calendar className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                    <span className="font-semibold text-[#0E234E]">
                      {formatShortIndonesianDate(item.dueDate)}
                    </span>
                    <span
                      className={`font-semibold ${
                        isPaid
                          ? 'text-[#00875A]'
                          : dueMeta.isUrgent
                            ? 'text-red-600'
                            : 'text-[#1E40AF]'
                      }`}
                    >
                      · {dueMeta.label}
                    </span>
                  </div>
                  <div className="flex items-center gap-1.5 ml-auto">
                    {!isPaid && (
                      <>
                        <button
                          type="button"
                          onClick={() => openWaModal(item)}
                          className="inline-flex items-center gap-1 bg-emerald-50 hover:bg-emerald-100 text-[#00875A] px-2.5 py-1.5 rounded-lg text-xs font-semibold cursor-pointer"
                        >
                          <MessageSquare className="w-3.5 h-3.5" />
                          <span>WA</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => openPayModal(item)}
                          className="inline-flex items-center gap-1 bg-[#1E40AF] hover:bg-[#1E3A8A] text-white px-3 py-1.5 rounded-lg text-xs font-semibold cursor-pointer"
                        >
                          <Wallet className="w-3.5 h-3.5" />
                          <span>Terima</span>
                        </button>
                      </>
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
                ? `Belum ada catatan piutang di ${activeOutlet?.shortName ?? 'toko ini'}. Klik "Catat Piutang Baru" untuk menambahkan.`
                : 'Tidak ada tagihan piutang yang cocok dengan filter pencarian Anda.'}
            </div>
          )}
        </div>

        {/* Desktop Table View (>= md) */}
        <div className="hidden md:block overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="bg-slate-50 text-slate-500 text-[11px] font-semibold uppercase tracking-wider">
                <th className="py-3 px-5">Pelanggan / Tagihan</th>
                <th className="py-3 px-4">Nilai Piutang &amp; Status</th>
                <th className="py-3 px-4">Jatuh Tempo</th>
                <th className="py-3 px-5 text-right">Aksi Penagihan &amp; Kas</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-sm">
              {filteredItems.map((item) => {
                const remaining = Math.max(0, item.totalAmount - item.paidAmount);
                const isPaid = remaining === 0;
                const dueMeta = formatDueCountdownLabel(item.dueDate, isPaid, 'piutang');

                return (
                  <tr
                    key={item.id}
                    className={`hover:bg-slate-50/70 transition-colors ${
                      dueMeta.isUrgent ? 'bg-red-50/30' : ''
                    }`}
                  >
                    <td className="py-4 px-5">
                      <div className="flex items-center gap-3">
                        <div
                          className={`w-10 h-10 rounded-xl flex items-center justify-center font-bold text-sm shrink-0 ${
                            dueMeta.isUrgent
                              ? 'bg-red-100 text-red-700'
                              : isPaid
                                ? 'bg-emerald-50 text-[#00875A]'
                                : 'bg-[#EFF6FF] text-[#1E40AF]'
                          }`}
                        >
                          {item.initials}
                        </div>
                        <div className="min-w-0">
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="font-bold text-[#0E234E] truncate">
                              {item.customerName}
                            </span>
                            {selectedOutletId === 'all' && outlets.length > 0 && (
                              <span className="text-[10px] font-semibold px-2 py-0.5 rounded-md bg-slate-100 text-slate-600 shrink-0">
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
                        </div>
                      </div>
                    </td>

                    <td className="py-4 px-4 whitespace-nowrap">
                      <div className="flex items-baseline gap-2">
                        <span
                          className={`font-bold tabular-nums ${
                            isPaid ? 'text-[#00875A]' : 'text-orange-600'
                          }`}
                        >
                          {isPaid ? formatIDR(item.totalAmount) : formatIDR(remaining)}
                        </span>
                        {item.paidAmount > 0 && !isPaid && (
                          <span className="text-xs text-slate-400 line-through tabular-nums">
                            {formatIDR(item.totalAmount)}
                          </span>
                        )}
                      </div>
                      <div className="text-xs text-slate-500 mt-0.5">
                        {isPaid
                          ? 'Lunas 100%'
                          : item.paidAmount > 0
                            ? `Terbayar ${Math.round((item.paidAmount / item.totalAmount) * 100)}%`
                            : 'Belum dicicil'}
                      </div>
                    </td>

                    <td className="py-4 px-4 whitespace-nowrap">
                      <div className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#0E234E]">
                        <Calendar className="w-3.5 h-3.5 text-slate-400" />
                        <span>{formatShortIndonesianDate(item.dueDate)}</span>
                      </div>
                      <div
                        className={`text-xs font-semibold mt-0.5 ${
                          isPaid
                            ? 'text-[#00875A]'
                            : dueMeta.isUrgent
                              ? 'text-red-600'
                              : 'text-[#1E40AF]'
                        }`}
                      >
                        {dueMeta.label}
                      </div>
                    </td>

                    <td className="py-4 px-5 text-right whitespace-nowrap">
                      <div className="inline-flex items-center gap-1.5">
                        {!isPaid ? (
                          <>
                            <button
                              type="button"
                              onClick={() => openWaModal(item)}
                              title={`Kirim pengingat WhatsApp untuk ${item.invoiceNo}`}
                              className="inline-flex items-center gap-1 bg-emerald-50 hover:bg-emerald-100 text-[#00875A] border border-emerald-200 px-2.5 py-1.5 rounded-lg text-xs font-semibold transition-colors cursor-pointer"
                            >
                              <MessageSquare className="w-3.5 h-3.5" />
                              <span>Kirim WA</span>
                            </button>
                            <button
                              type="button"
                              onClick={() => openPayModal(item)}
                              className="inline-flex items-center gap-1.5 bg-[#1E40AF] hover:bg-[#1E3A8A] text-white px-3.5 py-1.5 rounded-lg text-xs font-semibold transition-colors cursor-pointer"
                            >
                              <Wallet className="w-3.5 h-3.5" />
                              <span>Terima Pembayaran</span>
                            </button>
                          </>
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
                  <td colSpan={4} className="py-10 text-center text-sm text-slate-500">
                    {items.length === 0
                      ? `Belum ada catatan piutang di ${activeOutlet?.shortName ?? 'toko ini'}. Klik "Catat Piutang Baru" untuk menambahkan.`
                      : 'Tidak ada tagihan piutang yang cocok dengan filter pencarian Anda.'}
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </section>

      {/* Bottom 2 Columns: Receipts History & Weekly Reminder */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-4 sm:gap-6 items-start">
        <div className="lg:col-span-7 bg-white/95 rounded-2xl p-3.5 sm:p-5 shadow-xs border-0 ring-0 outline-none flex flex-col gap-3 sm:gap-3.5">
          <div className="flex flex-wrap items-center justify-between gap-2 pb-1.5 sm:pb-2">
            <h3 className="text-sm sm:text-base font-bold text-[#0E234E]">
              Riwayat Penerimaan Piutang Terbaru
            </h3>
            <div className="flex items-center gap-2">
              {receipts.length > RECEIPTS_PER_PAGE && (
                <div className="inline-flex items-center gap-1 rounded-lg bg-slate-100/80 px-1.5 py-1 text-[11px] font-semibold text-slate-600">
                  <button
                    type="button"
                    onClick={() => setReceiptPage((p) => Math.max(1, p - 1))}
                    disabled={safeReceiptPage <= 1}
                    aria-label="Halaman penerimaan sebelumnya"
                    className="p-0.5 rounded hover:bg-slate-200 disabled:opacity-35 cursor-pointer disabled:cursor-default outline-none focus:outline-none"
                  >
                    <ChevronLeft className="w-3.5 h-3.5" />
                  </button>
                  <span className="px-1 tabular-nums">
                    {safeReceiptPage}/{totalReceiptPages}
                  </span>
                  <button
                    type="button"
                    onClick={() => setReceiptPage((p) => Math.min(totalReceiptPages, p + 1))}
                    disabled={safeReceiptPage >= totalReceiptPages}
                    aria-label="Halaman penerimaan berikutnya"
                    className="p-0.5 rounded hover:bg-slate-200 disabled:opacity-35 cursor-pointer disabled:cursor-default outline-none focus:outline-none"
                  >
                    <ChevronRight className="w-3.5 h-3.5" />
                  </button>
                </div>
              )}
              <span className="text-[11px] sm:text-xs font-semibold text-[#1E40AF]">
                {receipts.length} transaksi tercatat
              </span>
            </div>
          </div>

          <div className="space-y-2 sm:space-y-2.5">
            {paginatedReceipts.map((rec) => {
              const isSynced = syncedReceiptSet.has(rec.id);
              return (
                <div
                  key={rec.id}
                  className="flex items-center justify-between gap-2.5 sm:gap-3 p-2.5 sm:p-3 rounded-xl bg-[#F8FAFC]"
                >
                  <div className="min-w-0 flex-1">
                    <div className="text-xs sm:text-sm font-bold text-[#0E234E] truncate">{rec.customerName}</div>
                    <div className="text-[11px] sm:text-xs text-slate-500 truncate">{rec.note}</div>
                  </div>
                  <div className="text-right shrink-0">
                    <div className="text-xs sm:text-sm font-bold text-[#00875A] tracking-[-0.025em] whitespace-nowrap">
                      +{formatTightIDR(rec.amount)}
                    </div>
                    <div className="text-[10px] sm:text-[11px] font-mono-num text-slate-500">
                      {rec.channel} ·{' '}
                      <span className={isSynced ? 'text-[#00875A] font-semibold' : 'text-amber-700 font-semibold'}>
                        {isSynced ? 'Masuk Kas' : 'Belum Masuk Kas'}
                      </span>
                    </div>
                  </div>
                </div>
              );
            })}
            {receipts.length === 0 && (
              <div className="p-4 rounded-xl bg-slate-50 text-xs text-slate-500 text-center">
                Belum ada penerimaan kas dari pelunasan piutang pada daftar ini.
              </div>
            )}
          </div>

          {cashWarningMessage && (
            <div className="p-3 rounded-xl bg-amber-50/90 text-xs text-amber-900 flex items-start justify-between gap-2.5">
              <div className="flex items-start gap-2">
                <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
                <div>
                  <div className="font-bold text-amber-950">Data Kas Belum Tersedia</div>
                  <p className="mt-0.5 text-amber-800 leading-relaxed">{cashWarningMessage}</p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setCashWarningMessage(null)}
                aria-label="Tutup peringatan kas"
                className="p-1 rounded-lg text-amber-700 hover:bg-amber-100 shrink-0 cursor-pointer outline-none focus:outline-none"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
          )}

          <div className="pt-2 flex flex-wrap items-center justify-between gap-2 text-[11px] sm:text-xs text-slate-500">
            <span>
              Total setoran tercatat:{' '}
              <strong className="text-[#0E234E] tracking-[-0.025em] whitespace-nowrap">
                {formatTightIDR(receipts.reduce((s, r) => s + r.amount, 0))}
              </strong>
            </span>
            <div className="flex flex-wrap items-center gap-2">
              {unsyncedReceiptsCount > 0 && onSyncToCashBook ? (
                <>
                  <button
                    type="button"
                    onClick={onSyncToCashBook}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#1E40AF] hover:bg-[#1E3A8A] text-white font-semibold transition-colors cursor-pointer outline-none focus:outline-none"
                  >
                    <RefreshCw className="w-3.5 h-3.5" />
                    <span>Sinkronkan {unsyncedReceiptsCount} Setoran ke Buku Kas</span>
                  </button>
                  <button
                    type="button"
                    onClick={handleOpenCashBook}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#EFF6FF] hover:bg-[#DBEAFE] text-[#1E40AF] font-semibold transition-colors cursor-pointer outline-none focus:outline-none"
                  >
                    <Wallet className="w-3.5 h-3.5" />
                    <span>Tampilkan Kas</span>
                  </button>
                </>
              ) : (
                <button
                  type="button"
                  onClick={handleOpenCashBook}
                  className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg font-semibold transition-colors cursor-pointer outline-none focus:outline-none ${
                    cashBookSummary.hasAnyCashData
                      ? 'bg-[#EFF6FF] hover:bg-[#DBEAFE] text-[#1E40AF]'
                      : 'bg-amber-50 hover:bg-amber-100 text-amber-800'
                  }`}
                >
                  {receipts.length > 0 ? (
                    <>
                      <CheckCircle2 className="w-3.5 h-3.5 text-[#00875A]" />
                      <span>Tersinkron · Tampilkan Buku Kas</span>
                    </>
                  ) : cashBookSummary.hasAnyCashData ? (
                    <>
                      <Wallet className="w-3.5 h-3.5 text-[#1E40AF]" />
                      <span>Tampilkan Buku Kas</span>
                    </>
                  ) : (
                    <>
                      <Wallet className="w-3.5 h-3.5 text-amber-700" />
                      <span>Tampilkan Buku Kas</span>
                    </>
                  )}
                </button>
              )}
            </div>
          </div>
        </div>

        <div className="lg:col-span-5 flex flex-col gap-3.5 sm:gap-4">
          <div className="bg-white/95 rounded-2xl p-3.5 sm:p-5 border border-slate-200/80 space-y-3">
            <div className="flex items-center justify-between gap-2 pb-2 border-b border-slate-100">
              <h3 className="text-xs sm:text-sm font-bold text-[#0E234E]">Jadwal Tagihan Minggu Ini</h3>
              <span className="text-[11px] sm:text-xs text-slate-500 text-right">Prioritas WA per Invoice</span>
            </div>

            <div className="space-y-2.5">
              {weeklyPriorityItems.slice(0, 3).map((item) => {
                const rem = Math.max(0, item.totalAmount - item.paidAmount);
                const countdown = formatDueCountdownLabel(item.dueDate, false, 'piutang');
                return (
                  <div
                    key={item.id}
                    className="p-2.5 sm:p-3 rounded-xl bg-[#F8FAFC] border border-slate-200/70 flex items-center justify-between gap-2.5 sm:gap-3"
                  >
                    <div className="min-w-0">
                      <div className="text-xs sm:text-sm font-bold text-[#0E234E] truncate">
                        {item.customerName}
                      </div>
                      <div className="text-[10px] sm:text-[11px] font-mono-num text-slate-500 truncate">
                        {item.invoiceNo} · Tempo {formatShortIndonesianDate(item.dueDate)}
                      </div>
                      <div
                        className={`text-[11px] sm:text-xs font-semibold tabular-nums mt-0.5 ${
                          countdown.isUrgent ? 'text-red-600' : 'text-[#1E40AF]'
                        }`}
                      >
                        {countdown.label} · {formatIDR(rem)}
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => openWaModal(item)}
                      className="px-2.5 sm:px-3 py-1.5 rounded-lg bg-[#EFF6FF] hover:bg-[#DBEAFE] text-[#1E40AF] text-[11px] sm:text-xs font-semibold inline-flex items-center gap-1 shrink-0 cursor-pointer"
                    >
                      <MessageSquare className="w-3.5 h-3.5" />
                      <span>Kirim WA</span>
                    </button>
                  </div>
                );
              })}

              {weeklyPriorityItems.length === 0 && (
                <div className="p-3.5 rounded-xl bg-emerald-50/70 border border-emerald-200/70 text-xs text-[#00875A] font-medium">
                  Semua tagihan piutang telah lunas. Tidak ada jadwal penagihan minggu ini.
                </div>
              )}
            </div>
          </div>

          <div className="bg-[#EFF6FF] rounded-2xl p-3.5 sm:p-5 border border-[#BFDBFE] space-y-2">
            <div className="flex items-center gap-2 text-[#0E234E] font-bold text-xs sm:text-sm">
              <ShieldCheck className="w-4 h-4 text-[#1E40AF]" />
              <span>{summary.collectStatus.label}</span>
            </div>
            <p className="text-[11px] sm:text-xs text-slate-600 leading-relaxed">
              Perputaran piutang (DSO) di bawah 30 hari merupakan indikator utama kelayakan KUR.{' '}
              {summary.hasTimelyData ? (
                <>
                  Saat ini rasio ketepatan waktu Anda sebesar{' '}
                  <strong className="text-[#0E234E]">{formatDec(summary.timelyRate, 1)}%</strong>.
                </>
              ) : (
                'Rasio ketepatan waktu belum bisa dihitung karena belum ada faktur yang jatuh tempo atau lunas.'
              )}
            </p>
          </div>
        </div>
      </section>

      {/* Modal: Kirim WA Pengingat Piutang Tertarget */}
      {waTargetItem && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-[#0E234E]/60 backdrop-blur-xs"
          role="dialog"
          aria-modal="true"
          onClick={() => setWaTargetItem(null)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-xl max-h-[90vh] bg-white rounded-2xl shadow-[0_24px_60px_-15px_rgba(14,35,78,0.42)] border-0 overflow-hidden flex flex-col"
          >
            <div className="relative overflow-hidden px-5 py-3 bg-[linear-gradient(135deg,#0E234E_0%,#153370_50%,#1E40AF_100%)] text-white flex items-center justify-between shrink-0">
              <AnimatedBlueBackdrop density="header" />
              <div className="relative z-10">
                <h3 className="text-sm sm:text-base font-bold">
                  Pengingat Tagihan WhatsApp · {waTargetItem.invoiceNo}
                </h3>
                <p className="text-[11px] text-blue-100/85">
                  Ditujukan ke {waTargetItem.customerName} · Sisa{' '}
                  {formatIDR(Math.max(0, waTargetItem.totalAmount - waTargetItem.paidAmount))}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setWaTargetItem(null)}
                className="relative z-10 w-8 h-8 rounded-full bg-white/10 hover:bg-white/20 flex items-center justify-center cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-4 sm:p-5 space-y-3.5 overflow-y-auto flex-1">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 bg-[#F8FAFC] p-3.5 rounded-xl border border-slate-200/70 text-xs">
                <div>
                  <span className="text-slate-500 block">Nomor Piutang / Invoice</span>
                  <span className="font-bold font-mono-num text-[#0E234E]">
                    {waTargetItem.invoiceNo}
                  </span>
                </div>
                <div>
                  <span className="text-slate-500 block">Jatuh Tempo</span>
                  <span className="font-bold text-[#0E234E]">
                    {formatShortIndonesianDate(waTargetItem.dueDate)} (
                    {formatDueCountdownLabel(waTargetItem.dueDate, false, 'piutang').label})
                  </span>
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Nomor WhatsApp Tujuan (Indonesia)
                </label>
                <input
                  type="tel"
                  value={waPhoneInput}
                  onChange={(e) => setWaPhoneInput(e.target.value)}
                  placeholder="Contoh: 0812-3456-7890"
                  className="w-full h-10 px-3 rounded-xl bg-slate-50 border border-slate-200 text-sm font-medium text-[#0E234E]"
                />
                <p className="text-[11px] text-slate-500 mt-1">
                  {waHref
                    ? `Tautan langsung tertuju ke nomor +${normalizedWaPhone} untuk tagihan ${waTargetItem.invoiceNo}.`
                    : 'Masukkan minimal 9 digit nomor WhatsApp aktif pelanggan.'}
                </p>
              </div>

              <div>
                <div className="flex flex-wrap items-center justify-between gap-2 mb-1.5">
                  <span className="text-xs font-semibold text-slate-700">
                    Gaya Bahasa Pesan (Sopan &amp; Hormat)
                  </span>
                  <div className="inline-flex bg-slate-100 p-0.5 rounded-lg gap-1">
                    <button
                      type="button"
                      onClick={() => handleSwitchWaVariant('reminder')}
                      className={`px-2.5 py-1 rounded-md text-[11px] font-semibold cursor-pointer ${
                        waVariant === 'reminder'
                          ? 'bg-white text-[#1E40AF] shadow-xs'
                          : 'text-slate-600'
                      }`}
                    >
                      Ramah &amp; Santun
                    </button>
                    <button
                      type="button"
                      onClick={() => handleSwitchWaVariant('formal')}
                      className={`px-2.5 py-1 rounded-md text-[11px] font-semibold cursor-pointer ${
                        waVariant === 'formal'
                          ? 'bg-white text-[#1E40AF] shadow-xs'
                          : 'text-slate-600'
                      }`}
                    >
                      Resmi / Korporasi
                    </button>
                  </div>
                </div>
                <textarea
                  rows={8}
                  value={waMessage}
                  onChange={(e) => setWaMessage(e.target.value)}
                  className="w-full p-3 rounded-xl bg-slate-50 border border-slate-200 text-xs sm:text-[13px] text-[#0E234E] leading-relaxed focus:outline-none focus:bg-white focus:ring-2 focus:ring-[#1E40AF]/20"
                />
              </div>
            </div>

            <div className="px-5 py-3 bg-slate-50 border-t border-slate-100 flex flex-wrap items-center justify-between gap-2 shrink-0">
              <button
                type="button"
                onClick={handleCopyWaMessage}
                className="px-3.5 py-2 rounded-lg bg-white border border-slate-200 hover:bg-slate-100 text-xs font-semibold text-[#0E234E] inline-flex items-center gap-1.5 cursor-pointer"
              >
                <Copy className="w-3.5 h-3.5 text-[#1E40AF]" />
                <span>Salin Teks</span>
              </button>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setWaTargetItem(null)}
                  className="px-3.5 py-2 rounded-lg text-xs font-semibold text-slate-600 hover:bg-slate-200/60 cursor-pointer"
                >
                  Tutup
                </button>
                {waHref ? (
                  <a
                    href={waHref}
                    target="_blank"
                    rel="noopener noreferrer"
                    onClick={() =>
                      onShowToast(
                        `Membuka WhatsApp untuk ${waTargetItem.customerName} (${waTargetItem.invoiceNo}).`
                      )
                    }
                    className="px-4 py-2 rounded-lg bg-[#00875A] hover:bg-[#047857] text-white text-xs font-bold inline-flex items-center gap-1.5"
                  >
                    <Send className="w-3.5 h-3.5" />
                    <span>Kirim via WhatsApp</span>
                    <ExternalLink className="w-3 h-3" />
                  </a>
                ) : (
                  <button
                    type="button"
                    disabled
                    className="px-4 py-2 rounded-lg bg-slate-200 text-slate-500 text-xs font-bold inline-flex items-center gap-1.5 cursor-not-allowed"
                  >
                    <Send className="w-3.5 h-3.5" />
                    <span>Lengkapi No. WA</span>
                  </button>
                )}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Modal: Panduan & Strategi Penagihan Interaktif */}
      {showTipsModal && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-[#0E234E]/60 backdrop-blur-xs"
          role="dialog"
          aria-modal="true"
          onClick={() => setShowTipsModal(false)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-2xl max-h-[90vh] bg-white rounded-2xl shadow-[0_24px_60px_-15px_rgba(14,35,78,0.42)] border-0 overflow-hidden flex flex-col"
          >
            <div className="relative overflow-hidden px-5 py-3.5 bg-[linear-gradient(135deg,#0E234E_0%,#153370_50%,#1E40AF_100%)] text-white flex items-center justify-between shrink-0">
              <AnimatedBlueBackdrop density="header" />
              <div className="relative z-10 flex items-center gap-2.5">
                <div className="w-8 h-8 rounded-lg bg-white/15 flex items-center justify-center text-[#93C5FD]">
                  <Sparkles className="w-4 h-4" />
                </div>
                <div>
                  <h3 className="text-sm sm:text-base font-bold">
                    Strategi Penagihan &amp; Percepatan Kas (DSO)
                  </h3>
                  <p className="text-[11px] text-blue-100/85">
                    Rasio ketepatan waktu saat ini{' '}
                    {summary.hasTimelyData ? `${formatDec(summary.timelyRate, 1)}%` : '- (belum ada data)'} ·{' '}
                    {summary.activeCount} tagihan aktif
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setShowTipsModal(false)}
                className="relative z-10 w-8 h-8 rounded-full bg-white/10 hover:bg-white/20 flex items-center justify-center cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-4 sm:p-5 space-y-4 overflow-y-auto flex-1 text-xs">
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                <div className="p-3 rounded-xl bg-[#F8FAFC] border border-slate-200/80">
                  <div className="font-bold text-[#0E234E] mb-1">1. Sapaan Halus H-3</div>
                  <p className="text-slate-600 leading-relaxed">
                    Kirim konfirmasi sopan 3 hari sebelum tempo agar mitra bisa menjadwalkan transfer tanpa terasa ditagih paksa.
                  </p>
                </div>
                <div className="p-3 rounded-xl bg-[#F8FAFC] border border-slate-200/80">
                  <div className="font-bold text-[#0E234E] mb-1">2. Sebutkan No. Invoice</div>
                  <p className="text-slate-600 leading-relaxed">
                    Cantumkan nomor faktur dan rincian barang supaya admin keuangan pelanggan langsung memverifikasi tagihan Anda.
                  </p>
                </div>
                <div className="p-3 rounded-xl bg-[#F8FAFC] border border-slate-200/80">
                  <div className="font-bold text-[#0E234E] mb-1">3. Sinkron Buku Kas</div>
                  <p className="text-slate-600 leading-relaxed">
                    Begitu transfer masuk, catat penerimaan &amp; sinkronkan ke Buku Kas agar grafik omzet bulanan langsung terupdate.
                  </p>
                </div>
              </div>

              <div className="space-y-2">
                <div className="font-bold text-sm text-[#0E234E]">
                  Daftar Tagihan Prioritas untuk Dihubungi Sekarang
                </div>
                {weeklyPriorityItems.length === 0 ? (
                  <div className="p-4 rounded-xl bg-emerald-50 border border-emerald-200 text-[#00875A] font-semibold">
                    Luar biasa! Seluruh piutang pelanggan Anda sudah lunas.
                  </div>
                ) : (
                  <div className="space-y-2">
                    {weeklyPriorityItems.map((item) => {
                      const rem = Math.max(0, item.totalAmount - item.paidAmount);
                      const countdown = formatDueCountdownLabel(item.dueDate, false, 'piutang');
                      return (
                        <div
                          key={item.id}
                          className="p-3 rounded-xl bg-[#F8FAFC] border border-slate-200/80 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5"
                        >
                          <div>
                            <div className="font-bold text-[#0E234E]">
                              {item.customerName}{' '}
                              <span className="font-mono-num text-slate-500 font-normal">
                                ({item.invoiceNo})
                              </span>
                            </div>
                            <div className="text-slate-600 mt-0.5">
                              Sisa <strong className="text-[#0E234E]">{formatIDR(rem)}</strong> · Tempo{' '}
                              {formatShortIndonesianDate(item.dueDate)} (
                              <span className={countdown.isUrgent ? 'text-red-600 font-semibold' : 'text-[#1E40AF] font-semibold'}>
                                {countdown.label}
                              </span>
                              )
                            </div>
                          </div>
                          <div className="flex items-center gap-1.5 shrink-0">
                            <button
                              type="button"
                              onClick={() => {
                                setShowTipsModal(false);
                                openWaModal(item);
                              }}
                              className="px-3 py-1.5 rounded-lg bg-[#00875A] hover:bg-[#047857] text-white font-semibold inline-flex items-center gap-1 cursor-pointer"
                            >
                              <MessageSquare className="w-3.5 h-3.5" />
                              <span>Kirim WA</span>
                            </button>
                            <button
                              type="button"
                              onClick={() => {
                                setShowTipsModal(false);
                                openPayModal(item);
                              }}
                              className="px-3 py-1.5 rounded-lg bg-[#1E40AF] hover:bg-[#1E3A8A] text-white font-semibold cursor-pointer"
                            >
                              Catat Bayar
                            </button>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            </div>

            <div className="px-5 py-3 bg-slate-50 border-t border-slate-100 flex justify-end shrink-0">
              <button
                type="button"
                onClick={() => setShowTipsModal(false)}
                className="px-4 py-2 rounded-lg bg-[#0E234E] hover:bg-[#1E40AF] text-white text-xs font-bold cursor-pointer"
              >
                Tutup
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Modal 1: Terima Pembayaran Piutang */}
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
                  Penerimaan Pembayaran Piutang · {payingItem.invoiceNo}
                </h3>
                <p className="text-[11px] text-blue-100/85">
                  {payingItem.customerName} (Sisa:{' '}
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
                  Nominal Pembayaran Diterima (Rp)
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
                    className="w-full h-11 pl-11 pr-4 rounded-xl bg-slate-50 border border-slate-200 text-lg font-bold tabular-nums text-[#0E234E] placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-[#1E40AF]/25"
                  />
                </div>
                <div className="flex flex-wrap gap-2 mt-2">
                  {[
                    {
                      label: 'Lunasi Sisa',
                      val: Math.max(0, payingItem.totalAmount - payingItem.paidAmount),
                    },
                    { label: 'Rp 2.000.000', val: 2000000 },
                    { label: 'Rp 1.000.000', val: 1000000 },
                  ]
                    .filter((preset, idx) => idx === 0 || preset.val < payRemaining)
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
                      Tanggal Penerimaan Kas *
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
                    Saluran Kas Masuk
                  </label>
                  <select
                    value={payChannel}
                    onChange={(e) => setPayChannel(e.target.value)}
                    className="w-full h-10 px-3 rounded-xl bg-slate-50 border border-slate-200 text-sm"
                  >
                    <option value="BCA Masuk">BCA Operasional</option>
                    <option value="Mandiri Usaha">Mandiri Usaha</option>
                    <option value="QRIS POS">QRIS POS Merchant</option>
                    <option value="Kas Tunai">Kas Tunai Toko</option>
                  </select>
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Catatan Pelunasan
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
                <span>Konfirmasi Pembayaran</span>
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Modal 2: Detail Piutang + Ubah Jatuh Tempo */}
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
                <h3 className="text-lg font-bold text-[#0E234E]">{detailItem.customerName}</h3>
                <p className="text-xs text-slate-500">{detailItem.customerType}</p>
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
                <span className="text-slate-500">Keterangan:</span>
                <span className="font-semibold text-[#0E234E] text-right">
                  {detailItem.description}
                </span>
              </div>
              <div className="flex justify-between gap-2">
                <span className="text-slate-500">WhatsApp:</span>
                <span className="font-semibold text-[#0E234E]">{detailItem.whatsapp}</span>
              </div>
              <div className="flex justify-between gap-2">
                <span className="text-slate-500">Status Tempo Saat Ini:</span>
                <span className="font-semibold text-[#1E40AF]">
                  {
                    formatDueCountdownLabel(
                      detailItem.dueDate,
                      detailItem.totalAmount - detailItem.paidAmount <= 0,
                      'piutang'
                    ).label
                  }
                </span>
              </div>
              <div className="flex justify-between gap-2">
                <span className="text-slate-500">Total Tagihan:</span>
                <span className="font-bold tabular-nums">{formatIDR(detailItem.totalAmount)}</span>
              </div>
              <div className="flex justify-between gap-2">
                <span className="text-slate-500">Sudah Dibayar:</span>
                <span className="font-bold text-[#00875A] tabular-nums">
                  {formatIDR(detailItem.paidAmount)}
                </span>
              </div>
              <div className="flex justify-between pt-2 border-t border-slate-200">
                <span className="font-semibold text-[#0E234E]">Sisa Piutang:</span>
                <span className="font-extrabold text-[#1E40AF] tabular-nums">
                  {formatIDR(Math.max(0, detailItem.totalAmount - detailItem.paidAmount))}
                </span>
              </div>
            </div>

            {onUpdateDueDate && (
              <div className="bg-slate-50 border border-slate-200/70 rounded-xl p-3 space-y-2">
                <label className="block text-xs font-semibold text-slate-700">
                  Sesuaikan Tanggal Jatuh Tempo (Hitung Mundur Otomatis)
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

            <div className="flex flex-wrap items-center gap-2">
              {detailItem.totalAmount - detailItem.paidAmount > 0 && (
                <>
                  <button
                    type="button"
                    onClick={() => {
                      const target = detailItem;
                      setDetailItemId(null);
                      openWaModal(target);
                    }}
                    className="flex-1 py-2.5 rounded-xl bg-emerald-50 hover:bg-emerald-100 text-[#00875A] border border-emerald-200 text-xs font-bold inline-flex items-center justify-center gap-1.5 cursor-pointer"
                  >
                    <MessageSquare className="w-3.5 h-3.5" />
                    <span>Kirim WA</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      const target = detailItem;
                      setDetailItemId(null);
                      openPayModal(target);
                    }}
                    className="flex-1 py-2.5 rounded-xl bg-[#1E40AF] hover:bg-[#1E3A8A] text-white text-xs font-bold inline-flex items-center justify-center gap-1.5 cursor-pointer"
                  >
                    <Wallet className="w-3.5 h-3.5" />
                    <span>Terima Bayar</span>
                  </button>
                </>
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

      {/* Modal 3: Catat Piutang Baru */}
      {showNewModal && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-[#0E234E]/60 backdrop-blur-xs"
          role="dialog"
          aria-modal="true"
        >
          <form
            onSubmit={handleCreatePiutang}
            className="w-full max-w-2xl max-h-[90vh] bg-white rounded-2xl shadow-[0_24px_60px_-15px_rgba(14,35,78,0.42)] border-0 overflow-hidden flex flex-col"
          >
            <div className="relative overflow-hidden px-5 py-3 bg-[linear-gradient(135deg,#0E234E_0%,#153370_50%,#1E40AF_100%)] text-white flex items-center justify-between shrink-0">
              <AnimatedBlueBackdrop density="header" />
              <div className="relative z-10">
                <h3 className="text-sm sm:text-base font-bold">Catat Piutang Pelanggan Baru</h3>
                <p className="text-[11px] text-blue-100/85">
                  Pencatatan tagihan invoice penjualan tempo &amp; pengingat WhatsApp otomatis per nomor piutang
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
                  1. Identitas Pelanggan &amp; Nomor Piutang
                </div>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                  {['Pelanggan Tetap', 'Mitra / Korporasi', 'Reseller / Agen', 'Umum / Retail'].map(
                    (type) => (
                      <button
                        key={type}
                        type="button"
                        onClick={() => setCustomerType(type)}
                        className={`px-2.5 py-1.5 rounded-lg text-xs font-semibold transition-colors cursor-pointer ${
                          customerType === type
                            ? 'bg-[#1E40AF] text-white'
                            : 'bg-white border border-slate-200 text-slate-600 hover:bg-slate-50'
                        }`}
                      >
                        {type}
                      </button>
                    )
                  )}
                </div>

                <div>
                  <div className="flex items-center justify-between gap-2 mb-1">
                    <label className="block text-xs font-semibold text-slate-700">
                      Nomor Piutang / No. Invoice *
                    </label>
                    <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-slate-500">
                      <Lock className="w-3 h-3 text-[#1E40AF]" />
                      <span>Terkunci Otomatis</span>
                    </span>
                  </div>
                  <div className="relative">
                    <input
                      type="text"
                      readOnly
                      tabIndex={-1}
                      value={invoiceNoInput}
                      className="w-full h-10 pl-3 pr-9 rounded-xl bg-slate-100 border border-slate-200 text-sm font-mono-num font-semibold text-slate-600 cursor-not-allowed select-none"
                    />
                    <Lock className="w-3.5 h-3.5 text-slate-400 absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                  </div>
                  <p className="text-[11px] text-slate-500 mt-1">
                    Nomor piutang dibuat otomatis oleh sistem agar seragam dan langsung masuk ke pesan WhatsApp.
                  </p>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                      Nama Pelanggan / Usaha *
                    </label>
                    <input
                      type="text"
                      required
                      placeholder="Contoh: Resto Nusantara Gurih"
                      value={customerName}
                      onChange={(e) => setCustomerName(e.target.value)}
                      className="w-full h-10 px-3 rounded-xl bg-white border border-slate-200 text-sm"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                      No. WhatsApp Tagihan
                    </label>
                    <input
                      type="tel"
                      placeholder="0812-9844-3210"
                      value={whatsapp}
                      onChange={(e) => setWhatsapp(e.target.value)}
                      className="w-full h-10 px-3 rounded-xl bg-white border border-slate-200 text-sm"
                    />
                  </div>
                </div>
              </div>

              {/* Section 2 */}
              <div className="bg-[#F8FAFC] rounded-xl p-4 border border-slate-200/70 space-y-3">
                <div className="text-xs font-bold text-[#1E40AF]">
                  2. Nilai Tagihan &amp; Down Payment (DP)
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Total Nilai Piutang (Rp) *
                  </label>
                  <div className="flex rounded-xl bg-white border border-slate-200 overflow-hidden">
                    <span className="px-3.5 bg-slate-100 flex items-center font-bold text-[#1E40AF]">
                      Rp
                    </span>
                    <input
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
                    {[500000, 1000000, 2500000, 5000000].map((inc) => (
                      <button
                        key={inc}
                        type="button"
                        onClick={() =>
                          setNominalText(formatInputDots(String(parseDigits(nominalText) + inc)))
                        }
                        className="px-2.5 py-1 rounded-lg bg-white border border-slate-200 hover:bg-slate-50 text-xs font-semibold cursor-pointer tabular-nums"
                      >
                        +{formatIDR(inc)}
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

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                      Uang Muka / DP (Rp)
                    </label>
                    <input
                      type="text"
                      inputMode="numeric"
                      placeholder="0"
                      value={dpText}
                      onChange={(e) => setDpText(formatInputDots(e.target.value))}
                      className="w-full h-9 px-3 rounded-xl bg-white border border-slate-200 text-sm font-bold tabular-nums text-[#0E234E] placeholder:text-slate-400"
                    />
                  </div>
                  <div>
                    <span className="block text-xs font-semibold text-slate-700 mb-1">
                      Sisa Tagihan Bersih
                    </span>
                    <div className="h-10 px-3 rounded-xl bg-[#EFF6FF] border border-[#DBEAFE] flex items-center justify-between text-sm font-bold text-[#1E40AF] tabular-nums">
                      <span>Sisa Piutang:</span>
                      <span>{formatIDR(newRemainingNum)}</span>
                    </div>
                  </div>
                </div>
              </div>

              {/* Section 3 */}
              <div className="bg-[#F8FAFC] rounded-xl p-4 border border-slate-200/70 space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <div className="text-xs font-bold text-[#1E40AF]">
                    3. Jadwal Tempo &amp; Kategori Penjualan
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
                        Tanggal Faktur *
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
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                      Kategori Penjualan
                    </label>
                    <select
                      value={category}
                      onChange={(e) => setCategory(e.target.value)}
                      className="w-full h-10 px-3 rounded-xl bg-white border border-slate-200 text-sm"
                    >
                      <option>Pesanan Katering / Pre-Order Massal</option>
                      <option>Penjualan Produk Jadi / Siap Jual</option>
                      <option>Jasa / Layanan Acara</option>
                      <option>Konsinyasi Mitra Ritel</option>
                    </select>
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                      Rincian Keterangan
                    </label>
                    <input
                      type="text"
                      placeholder="Contoh: 150 pax bento syukuran"
                      value={description}
                      onChange={(e) => setDescription(e.target.value)}
                      className="w-full h-10 px-3 rounded-xl bg-white border border-slate-200 text-sm"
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
                <Send className="w-3.5 h-3.5" />
                <span>Simpan &amp; Terbitkan Tagihan</span>
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Buku Kas & Penerimaan Piutang Modal */}
      {showCashBookModal && (
        <div
          className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-xs flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="cashbook-modal-title"
          onClick={() => setShowCashBookModal(false)}
        >
          <div
            className="w-full max-w-2xl max-h-[88vh] bg-white rounded-2xl border-0 ring-0 shadow-[0_24px_60px_-15px_rgba(14,35,78,0.42)] overflow-hidden flex flex-col outline-none focus:outline-none"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="relative overflow-hidden bg-[#0E234E] text-white px-5 py-4 flex items-center justify-between gap-3 shrink-0">
              <AnimatedBlueBackdrop density="header" />
              <div className="relative z-10 flex items-center gap-2.5 min-w-0">
                <div className="w-9 h-9 rounded-xl bg-white/15 flex items-center justify-center shrink-0">
                  <Wallet className="w-4 h-4 text-white" />
                </div>
                <div className="min-w-0">
                  <h3 id="cashbook-modal-title" className="text-base font-bold truncate">
                    Buku Kas &amp; Penerimaan Piutang
                  </h3>
                  <p className="text-xs text-blue-100 truncate">
                    {businessName} · {activeOutlet ? activeOutlet.name : `Semua Outlet (${outlets.length})`}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setShowCashBookModal(false)}
                aria-label="Tutup tampilan buku kas"
                className="relative z-10 w-8 h-8 rounded-full bg-white/15 hover:bg-white/25 text-white flex items-center justify-center cursor-pointer shrink-0 outline-none focus:outline-none"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-3.5 sm:p-5 overflow-y-auto space-y-5 flex-1">
              {/* 4 Cash Summary Tiles */}
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                <div className="p-3 rounded-xl bg-[#F8FAFC]">
                  <div className="text-[11px] font-medium text-slate-500">Pemasukan Kas</div>
                  <div className="text-sm font-extrabold text-[#00875A] tracking-[-0.025em] mt-0.5 whitespace-nowrap">
                    {formatTightIDR(cashBookSummary.totalOmzet)}
                  </div>
                </div>
                <div className="p-3 rounded-xl bg-[#F8FAFC]">
                  <div className="text-[11px] font-medium text-slate-500">HPP + Operasional</div>
                  <div className="text-sm font-extrabold text-[#0E234E] tracking-[-0.025em] mt-0.5 whitespace-nowrap">
                    {formatTightIDR(cashBookSummary.totalHpp + cashBookSummary.totalOpex)}
                  </div>
                </div>
                <div className="p-3 rounded-xl bg-[#EFF6FF]">
                  <div className="text-[11px] font-medium text-[#1E40AF]">Saldo Kas Bersih</div>
                  <div
                    className={`text-sm font-extrabold tracking-[-0.025em] mt-0.5 whitespace-nowrap ${
                      cashBookSummary.netCash < 0 ? 'text-rose-600' : 'text-[#0E234E]'
                    }`}
                  >
                    {formatTightIDR(cashBookSummary.netCash)}
                  </div>
                </div>
                <div className="p-3 rounded-xl bg-emerald-50/75">
                  <div className="text-[11px] font-medium text-emerald-800">Setoran Piutang</div>
                  <div className="text-sm font-extrabold text-[#00875A] tracking-[-0.025em] mt-0.5 whitespace-nowrap">
                    {formatTightIDR(cashBookSummary.totalReceipts)}
                  </div>
                </div>
              </div>

              {receipts.length === 0 && (
                <div className="p-3 rounded-xl bg-amber-50/90 text-xs text-amber-900 flex items-start gap-2">
                  <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
                  <span>
                    Belum ada setoran pelunasan piutang pada daftar ini. Menampilkan ringkasan kas usaha yang sudah tercatat.
                  </span>
                </div>
              )}

              {/* Section: Piutang Receipts */}
              <div className="space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <h4 className="text-xs font-bold uppercase tracking-wide text-[#0E234E]">
                    Penerimaan Kas dari Piutang ({receipts.length})
                  </h4>
                  {unsyncedReceiptsCount > 0 && onSyncToCashBook && (
                    <button
                      type="button"
                      onClick={onSyncToCashBook}
                      className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-[#1E40AF] hover:bg-[#1E3A8A] text-white text-[11px] font-semibold cursor-pointer outline-none focus:outline-none"
                    >
                      <RefreshCw className="w-3 h-3" />
                      <span>Sinkronkan {unsyncedReceiptsCount} Setoran</span>
                    </button>
                  )}
                </div>

                {receipts.length > 0 ? (
                  <div className="space-y-2 max-h-48 overflow-y-auto pr-0.5">
                    {receipts.map((rec) => {
                      const isSynced = syncedReceiptSet.has(rec.id);
                      return (
                        <div
                          key={rec.id}
                          className="p-3 rounded-xl bg-[#F8FAFC] flex items-center justify-between gap-3"
                        >
                          <div className="min-w-0 flex-1">
                            <div className="flex items-center gap-2 flex-wrap">
                              <span className="text-sm font-bold text-[#0E234E] truncate">
                                {rec.customerName}
                              </span>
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
                            <div className="text-xs text-slate-500 mt-0.5 truncate">
                              {rec.note} · {rec.dateLabel}
                            </div>
                          </div>
                          <div className="text-right shrink-0">
                            <div className="text-sm font-bold text-[#00875A] tracking-[-0.025em] whitespace-nowrap">
                              +{formatTightIDR(rec.amount)}
                            </div>
                            <div className="text-[11px] font-mono-num text-slate-500">
                              {rec.channel}
                            </div>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                ) : (
                  <div className="p-3 rounded-xl bg-slate-50/90 text-xs text-slate-500">
                    Belum ada transaksi penerimaan piutang tercatat.
                  </div>
                )}
              </div>

              {/* Section: Cash Book Entries & Monthly Books */}
              <div className="space-y-2">
                <h4 className="text-xs font-bold uppercase tracking-wide text-[#0E234E]">
                  Mutasi &amp; Rekap Buku Kas ({cashBookSummary.populatedBooks.length} Bulan Terisi)
                </h4>

                {cashBookSummary.recentDailyEntries.length > 0 && (
                  <div className="space-y-1.5 rounded-xl bg-[#F8FAFC] p-2 max-h-44 overflow-y-auto">
                    {cashBookSummary.recentDailyEntries.slice(0, 8).map((entry) => {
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
                )}

                {cashBookSummary.populatedBooks.length > 0 ? (
                  <div className="space-y-1.5">
                    {cashBookSummary.populatedBooks.slice(0, 6).map((book) => {
                      const monthNet = book.omzet - book.hpp - book.opex;
                      return (
                        <div
                          key={book.id}
                          className="p-2.5 rounded-xl bg-[#F8FAFC] flex flex-wrap items-center justify-between gap-2 text-xs"
                        >
                          <div>
                            <span className="font-bold text-[#0E234E]">{book.monthTitle}</span>
                            <span className="ml-2 text-[11px] text-slate-500">
                              ({book.completenessLabel})
                            </span>
                          </div>
                          <div className="flex flex-wrap items-center gap-3 tracking-[-0.025em]">
                            <span className="text-slate-600 whitespace-nowrap">
                              Masuk: <strong className="text-[#00875A]">{formatTightIDR(book.omzet)}</strong>
                            </span>
                            <span className="text-slate-600 whitespace-nowrap">
                              Beban:{' '}
                              <strong className="text-slate-800">
                                {formatTightIDR(book.hpp + book.opex)}
                              </strong>
                            </span>
                            <span className="text-slate-600 whitespace-nowrap">
                              Kas Bersih:{' '}
                              <strong className={monthNet < 0 ? 'text-rose-600' : 'text-[#1E40AF]'}>
                                {formatTightIDR(monthNet)}
                              </strong>
                            </span>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                ) : (
                  <div className="p-3 rounded-xl bg-slate-50/90 text-xs text-slate-500">
                    Belum ada rekap kas bulanan pada buku kas usaha ini.
                  </div>
                )}
              </div>
            </div>

            <div className="px-5 py-3 bg-slate-50 flex flex-wrap items-center justify-between gap-2 shrink-0">
              <button
                type="button"
                onClick={() => {
                  setShowCashBookModal(false);
                  onNavigate('transaksi');
                }}
                className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#1E40AF] hover:underline cursor-pointer outline-none focus:outline-none"
              >
                <span>Buka Catatan Transaksi Lengkap</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
              <button
                type="button"
                onClick={() => setShowCashBookModal(false)}
                className="px-4 py-2 rounded-lg bg-[#0E234E] hover:bg-[#163573] text-white text-xs font-bold cursor-pointer outline-none focus:outline-none"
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
