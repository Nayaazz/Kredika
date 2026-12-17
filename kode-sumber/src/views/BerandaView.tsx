import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowRight,
  Building2,
  Calculator,
  Check,
  ChevronLeft,
  ChevronRight,
  FileText,
  Info,
  Landmark,
  Lightbulb,
  PlusCircle,
  Receipt,
  RotateCcw,
  ShieldCheck,
  Store,
  TrendingUp,
  Wallet,
  X,
} from 'lucide-react';
import { AnimatedBlueBackdrop } from '../components/AnimatedBlueBackdrop';
import { BlueFrameParticles } from '../components/BlueFrameParticles';
import { FaqSection } from '../components/FaqSection';
import { ReportPreviewModal } from '../components/ReportPreviewModal';
import {
  bookHasData,
  BUSINESS_CATEGORIES,
  calculateFinancialReadiness,
  computeDueDaysRemaining,
  formatDueCountdownLabel,
  formatIDR,
  formatShortIndonesianDate,
  formatShortMonthFromYm,
  getCurrentYearMonth,
  getMonthRange,
  normalizeBookIdToYm,
  pruneBooksTo24Months,
  formatDec,
} from '../data/mockData';
import { AgunanInfo } from '../components/AgunanInfo';
import {
  MonthlyBook,
  Outlet,
  PageRoute,
  PeriodSetupConfig,
  PiutangItem,
  UserProfile,
  UtangItem,
} from '../types';

const CHECKLIST_STORAGE_KEY = 'kredika_doc_checklist_v1';

interface DocChecklistState {
  ktpKk: boolean;
  aktaNikah: boolean;
  npwp: boolean;
  nibSku: boolean;
  laporanKas: boolean;
}

const DEFAULT_DOC_CHECKLIST: DocChecklistState = {
  ktpKk: false,
  aktaNikah: false,
  npwp: false,
  nibSku: false,
  laporanKas: false,
};

function loadDocChecklist(): DocChecklistState {
  try {
    const raw = localStorage.getItem(CHECKLIST_STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<DocChecklistState>;
      return {
        ktpKk: Boolean(parsed.ktpKk),
        aktaNikah: Boolean(parsed.aktaNikah),
        npwp: Boolean(parsed.npwp),
        nibSku: Boolean(parsed.nibSku),
        laporanKas: Boolean(parsed.laporanKas),
      };
    }
  } catch {
    // Ignore storage errors
  }
  return DEFAULT_DOC_CHECKLIST;
}

interface BerandaViewProps {
  userProfile: UserProfile;
  outlets: Outlet[];
  selectedOutletId: string;
  onSelectOutlet: (id: string) => void;
  books: MonthlyBook[];
  booksByOutlet: Record<string, MonthlyBook[]>;
  periodSetup: PeriodSetupConfig | null;
  periodSetupByOutlet: Record<string, PeriodSetupConfig | null>;
  combinedLatestLaba?: number;
  utangList: UtangItem[];
  piutangList: PiutangItem[];
  allUtangList: UtangItem[];
  allPiutangList: PiutangItem[];
  onAddOutlet: (name: string, address: string, businessType?: string) => void;
  onNavigate: (route: PageRoute) => void;
  onOpenSimulator: (tab: 'kur' | 'hpp') => void;
  onShowToast: (message: string) => void;
}

export const BerandaView: React.FC<BerandaViewProps> = ({
  userProfile,
  outlets,
  selectedOutletId,
  onSelectOutlet,
  books,
  booksByOutlet,
  periodSetup,
  periodSetupByOutlet,
  combinedLatestLaba,
  utangList,
  piutangList,
  allUtangList,
  allPiutangList,
  onAddOutlet,
  onNavigate,
  onOpenSimulator,
  onShowToast,
}) => {
  const [timeframe, setTimeframe] = useState<'3bln' | '6bln' | '12bln' | '24bln'>('3bln');
  const [hoveredPoint, setHoveredPoint] = useState<number | null>(null);
  const [selectedPoint, setSelectedPoint] = useState<number | null>(null);
  const [docChecklist, setDocChecklist] = useState<DocChecklistState>(loadDocChecklist);
  const [reportModalOpen, setReportModalOpen] = useState<boolean>(false);
  const [showStrategyModal, setShowStrategyModal] = useState<boolean>(false);
  const [showAddOutletModal, setShowAddOutletModal] = useState<boolean>(false);

  useEffect(() => {
    if (!showStrategyModal && !showAddOutletModal) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        if (showStrategyModal) setShowStrategyModal(false);
        if (showAddOutletModal) setShowAddOutletModal(false);
      }
    };
    document.addEventListener('keydown', onKeyDown);
    return () => document.removeEventListener('keydown', onKeyDown);
  }, [showStrategyModal, showAddOutletModal]);
  const [newOutletName, setNewOutletName] = useState('');
  const [newOutletAddress, setNewOutletAddress] = useState('');
  const [newOutletCategory, setNewOutletCategory] = useState<string>(
    (BUSINESS_CATEGORIES as readonly string[]).includes(userProfile.businessType)
      ? userProfile.businessType
      : 'Makanan & Minuman'
  );
  const [customOutletCategory, setCustomOutletCategory] = useState('');
  const [outletFormError, setOutletFormError] = useState<string | null>(null);
  const outletStripRef = useRef<HTMLDivElement | null>(null);
  const [canScrollOutletsLeft, setCanScrollOutletsLeft] = useState(false);
  const [canScrollOutletsRight, setCanScrollOutletsRight] = useState(false);

  const updateOutletScrollControls = useCallback(() => {
    const el = outletStripRef.current;
    if (!el) return;
    setCanScrollOutletsLeft(el.scrollLeft > 4);
    setCanScrollOutletsRight(el.scrollLeft + el.clientWidth < el.scrollWidth - 4);
  }, []);

  useEffect(() => {
    const rafId = window.requestAnimationFrame(updateOutletScrollControls);
    window.addEventListener('resize', updateOutletScrollControls);
    return () => {
      window.cancelAnimationFrame(rafId);
      window.removeEventListener('resize', updateOutletScrollControls);
    };
  }, [outlets.length, updateOutletScrollControls]);

  useEffect(() => {
    const el = outletStripRef.current;
    if (!el) return;
    const handleWheel = (e: WheelEvent) => {
      if (el.scrollWidth <= el.clientWidth) return;
      if (Math.abs(e.deltaY) > Math.abs(e.deltaX)) {
        e.preventDefault();
        el.scrollLeft += e.deltaY;
        updateOutletScrollControls();
      }
    };
    el.addEventListener('wheel', handleWheel, { passive: false });
    return () => el.removeEventListener('wheel', handleWheel);
  }, [updateOutletScrollControls]);

  const scrollOutletsBy = (direction: 'left' | 'right') => {
    const el = outletStripRef.current;
    if (!el) return;
    const step = Math.max(180, Math.round(el.clientWidth * 0.55));
    el.scrollBy({
      left: direction === 'left' ? -step : step,
      behavior: 'smooth',
    });
  };

  useEffect(() => {
    try {
      localStorage.setItem(CHECKLIST_STORAGE_KEY, JSON.stringify(docChecklist));
    } catch {
      // Ignore storage errors
    }
  }, [docChecklist]);

  const toggleDocItem = (key: keyof DocChecklistState) => {
    setDocChecklist((prev) => ({ ...prev, [key]: !prev[key] }));
  };

  const checkedDocsCount = useMemo(
    () => Object.values(docChecklist).filter(Boolean).length,
    [docChecklist]
  );
  const docReadinessPct = Math.round((checkedDocsCount / 5) * 100);

  const selectedOutletObj = useMemo(
    () => outlets.find((o) => o.id === selectedOutletId) ?? null,
    [outlets, selectedOutletId]
  );

  const sortedBooks = useMemo(() => {
    return [...books].sort((a, b) =>
      normalizeBookIdToYm(a.id).localeCompare(normalizeBookIdToYm(b.id))
    );
  }, [books]);

  const readiness = useMemo(
    () =>
      calculateFinancialReadiness(
        sortedBooks,
        utangList,
        piutangList,
        periodSetup
      ),
    [sortedBooks, utangList, piutangList, periodSetup]
  );

  const isAllOutlets = selectedOutletId === 'all';

  const metrics = useMemo(() => {
    const consolidatedGrossMargin =
      readiness.totalOmzet > 0
        ? ((readiness.totalOmzet - readiness.totalHpp) / readiness.totalOmzet) * 100
        : 0;
    const populatedMonthsCount = readiness.scopedBooks.filter((b) => bookHasData(b)).length;
    return {
      omzet: readiness.latestOmzet,
      totalOmzetAll: readiness.totalOmzet,
      margin: isAllOutlets ? consolidatedGrossMargin : readiness.latestGrossMargin,
      laba: readiness.latestLaba,
      eligibleAvgNet: readiness.eligibleAvgNet,
      totalLabaAll: readiness.totalNet,
      netMargin: isAllOutlets ? readiness.netMargin : readiness.latestNetMargin,
      omzetMomPct: readiness.omzetMomPct,
      score: readiness.score,
      hasTransactions: readiness.hasTransactions,
      hasDebt: readiness.hasDebt,
      isStoreEmpty: readiness.isStoreEmpty,
      maxPlafon: readiness.maxPlafon,
      safeInstallment: readiness.safeInstallment,
      estInstallment36: readiness.estInstallment36,
      existingMonthlyDebt: readiness.existingMonthlyDebt,
      eligibleAvgOmzet: readiness.eligibleAvgOmzet,
      dscrRatio: readiness.dscrRatio,
      periodLabel: readiness.periodLabel,
      populatedMonthsCount,
      consecutiveTrailingMonths: readiness.consecutiveTrailingActiveMonths,
      isKurEligible: readiness.isKurEligible,
      kurStatus: readiness.kurStatus,
      kurReasonMessage: readiness.kurReasonMessage,
      hasStaleOrDisconnectedData: readiness.hasStaleOrDisconnectedData,
      avgMonthsUsed: readiness.avgMonthsUsed,
      avgExcludesPartialMonth: readiness.avgExcludesPartialMonth,
      partialMonthTitle: readiness.partialMonthTitle,
      partialMonthDay: readiness.partialMonthDay,
      partialMonthDays: readiness.partialMonthDays,
      // Omzet ada tetapi HPP kosong: margin kotor 100% itu semu, bukan kondisi sehat.
      hppEmpty: isAllOutlets
        ? readiness.totalOmzet > 0 && readiness.totalHpp === 0
        : readiness.latestOmzet > 0 && readiness.latestHpp === 0,
    };
  }, [readiness, isAllOutlets]);

  const scoreTheme = useMemo(() => {
    if (!metrics.hasTransactions || metrics.score <= 0) {
      return {
        scoreText: 'text-slate-400',
        iconBox: 'bg-slate-100 text-slate-400',
        statusText: 'text-slate-500',
        statusLabel: 'Belum Ada Data',
        gradeLabel: 'Mulai Catat',
      };
    }
    if (!metrics.isKurEligible) {
      return {
        scoreText: 'text-rose-600',
        iconBox: 'bg-rose-50 text-rose-600',
        statusText: 'text-rose-600',
        statusLabel: 'Belum Layak',
        gradeLabel:
          metrics.consecutiveTrailingMonths === 0 && metrics.hasStaleOrDisconnectedData
            ? 'Data Kedaluwarsa'
            : `${metrics.consecutiveTrailingMonths}/3 Bln Berurutan`,
      };
    }
    if (metrics.score >= 85) {
      return {
        scoreText: 'text-[#1E40AF]',
        iconBox: 'bg-[#EFF6FF] text-[#1E40AF]',
        statusText: 'text-[#1E40AF]',
        statusLabel: 'Layak · Sangat Potensial',
        gradeLabel: 'Grade A',
      };
    }
    if (metrics.score >= 70) {
      return {
        scoreText: 'text-[#00875A]',
        iconBox: 'bg-emerald-50 text-[#00875A]',
        statusText: 'text-[#00875A]',
        statusLabel: 'Layak & Sehat',
        gradeLabel: metrics.score >= 78 ? 'Grade A-' : 'Grade B+',
      };
    }
    return {
      scoreText: 'text-[#00875A]',
      iconBox: 'bg-emerald-50 text-[#00875A]',
      statusText: 'text-[#00875A]',
      statusLabel: 'Layak KUR',
      gradeLabel: 'Grade B',
    };
  }, [
    metrics.hasTransactions,
    metrics.score,
    metrics.isKurEligible,
    metrics.consecutiveTrailingMonths,
    metrics.hasStaleOrDisconnectedData,
  ]);

  const marginTheme = useMemo(() => {
    const hasRevenue = metrics.totalOmzetAll > 0 || metrics.omzet > 0;
    if (!metrics.hasTransactions || !hasRevenue) {
      return {
        label: 'Menunggu input HPP',
        textClass: 'text-slate-500 font-medium',
        iconBoxClass: 'bg-slate-100 text-slate-400',
      };
    }
    if (metrics.hppEmpty) {
      return {
        label: 'HPP belum diisi · margin belum akurat',
        textClass: 'text-amber-600 font-semibold',
        iconBoxClass: 'bg-amber-50 text-amber-700',
      };
    }
    if (metrics.margin < 0) {
      return {
        label: 'Margin Negatif / Defisit',
        textClass: 'text-rose-600 font-semibold',
        iconBoxClass: 'bg-rose-50 text-rose-600',
      };
    }
    if (metrics.margin < 25) {
      return {
        label: 'Margin Tipis · Perlu Evaluasi',
        textClass: 'text-rose-600 font-semibold',
        iconBoxClass: 'bg-rose-50 text-rose-600',
      };
    }
    if (metrics.margin < 40) {
      return {
        label: 'Cukup · Di Bawah Target 40%',
        textClass: 'text-amber-600 font-semibold',
        iconBoxClass: 'bg-amber-50 text-amber-700',
      };
    }
    return {
      label: 'Sehat & Terkendali',
      textClass: 'text-[#00875A] font-semibold',
      iconBoxClass: 'bg-emerald-50 text-[#00875A]',
    };
  }, [metrics.hasTransactions, metrics.margin, metrics.omzet, metrics.totalOmzetAll, metrics.hppEmpty]);

  const chartData = useMemo(() => {
    const hasAnyPopulated = sortedBooks.some((b) => bookHasData(b));
    if (!hasAnyPopulated) return [];

    const spanMonths =
      timeframe === '24bln'
        ? 24
        : timeframe === '12bln'
          ? 12
          : timeframe === '6bln'
            ? 6
            : 3;

    const byYm = new Map<string, MonthlyBook>();
    for (const b of sortedBooks) {
      byYm.set(normalizeBookIdToYm(b.id), b);
    }

    const anchorYm = getCurrentYearMonth();
    const targetYms = getMonthRange(anchorYm, spanMonths);

    return targetYms.map((ym, idx, arr) => {
      const b = byYm.get(ym);
      const omzet = (b?.omzet ?? 0) / 1_000_000;
      const hpp = (b?.hpp ?? 0) / 1_000_000;
      const opex = (b?.opex ?? 0) / 1_000_000;
      const laba = omzet - hpp - opex;
      const shortLabel = formatShortMonthFromYm(ym);
      return {
        id: ym,
        year: Number(ym.slice(0, 4)),
        shortLabel,
        month: idx === arr.length - 1 ? `${shortLabel} (Kini)` : shortLabel,
        omzet,
        hpp,
        opex,
        laba,
      };
    });
  }, [sortedBooks, timeframe]);

  const chartYMax = useMemo(() => {
    const maxVal = chartData.reduce(
      (max, item) => Math.max(max, item.omzet, item.hpp, item.opex, Math.max(0, item.laba)),
      0
    );
    if (maxVal <= 0) return 60;
    const raw = Math.ceil((maxVal * 1.15) / 15) * 15;
    return Math.max(15, raw);
  }, [chartData]);

  const handleOutletSelect = (id: string) => {
    onSelectOutlet(id);
  };

  const handleCreateOutlet = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newOutletName.trim()) {
      setOutletFormError('Nama toko atau cabang wajib diisi.');
      return;
    }
    if (newOutletCategory === 'Lainnya' && !customOutletCategory.trim()) {
      setOutletFormError('Tuliskan jenis atau bidang usaha toko baru.');
      return;
    }
    if (!newOutletAddress.trim()) {
      setOutletFormError(
        'Lokasi toko wajib diisi. Jika berjualan dari rumah, Anda bisa mengisi alamat rumah Anda.'
      );
      return;
    }
    const resolvedCategory =
      newOutletCategory === 'Lainnya' ? customOutletCategory.trim() : newOutletCategory;
    onAddOutlet(newOutletName.trim(), newOutletAddress.trim(), resolvedCategory);
    setNewOutletName('');
    setNewOutletAddress('');
    setCustomOutletCategory('');
    setOutletFormError(null);
    setShowAddOutletModal(false);
  };

  const cashflowStrategy = useMemo(() => {
    const activeUtangItems = utangList
      .map((u) => ({
        ...u,
        remaining: Math.max(0, u.totalAmount - u.paidAmount),
        liveDueDays: computeDueDaysRemaining(u.dueDate),
      }))
      .filter((u) => u.remaining > 0)
      .sort((a, b) => a.liveDueDays - b.liveDueDays);

    const activePiutangItems = piutangList
      .map((p) => ({
        ...p,
        remaining: Math.max(0, p.totalAmount - p.paidAmount),
        liveDueDays: computeDueDaysRemaining(p.dueDate),
      }))
      .filter((p) => p.remaining > 0)
      .sort((a, b) => a.liveDueDays - b.liveDueDays);

    const totalUtangAktif = activeUtangItems.reduce((s, u) => s + u.remaining, 0);
    const totalPiutangAktif = activePiutangItems.reduce((s, p) => s + p.remaining, 0);
    const nearestUtang = activeUtangItems[0] ?? null;
    const earliestPiutang = activePiutangItems[0] ?? null;
    const piutangPartnerPreview = activePiutangItems
      .slice(0, 2)
      .map((p) => p.customerName.split('(')[0].trim())
      .join(' & ');

    const omzetNow = metrics.omzet;
    const labaNow = metrics.laba;
    const scopeText = isAllOutlets
      ? 'seluruh outlet'
      : selectedOutletObj?.shortName ?? 'toko ini';

    if (omzetNow <= 0 && metrics.totalOmzetAll <= 0) {
      if (totalUtangAktif > 0 || totalPiutangAktif > 0) {
        return {
          compactText: `Sisa utang ${formatIDR(totalUtangAktif)} & piutang ${formatIDR(totalPiutangAktif)}, namun pemasukan ${scopeText} belum tercatat.`,
          primaryText: `Anda memiliki sisa utang usaha ${formatIDR(totalUtangAktif)} dan piutang aktif ${formatIDR(totalPiutangAktif)}, namun pemasukan penjualan ${scopeText} belum tercatat.`,
          tipText:
            'Segera catat pemasukan penjualan bulan ini agar rasio likuiditas dan kemampuan bayar utang dapat terhitung otomatis.',
          totalUtangAktif,
          totalPiutangAktif,
          activeUtangItems: activeUtangItems.slice(0, 3),
          activePiutangItems: activePiutangItems.slice(0, 3),
          scopeText,
          actionRoute: 'transaksi' as PageRoute,
          actionLabel: 'Catat Penjualan Sekarang',
        };
      }
      return {
        compactText: `Belum ada pemasukan tercatat untuk ${scopeText}. Mulai isi transaksi agar strategi kas tersusun.`,
        primaryText: `Belum ada pemasukan penjualan yang tercatat untuk ${scopeText}.`,
        tipText:
          'Mulai isi catatan pemasukan serta HPP secara berurutan agar Kredika dapat memantau arus kas bulanan dan menjaga margin tetap sehat.',
        totalUtangAktif,
        totalPiutangAktif,
        activeUtangItems: [] as typeof activeUtangItems,
        activePiutangItems: [] as typeof activePiutangItems,
        scopeText,
        actionRoute: 'transaksi' as PageRoute,
        actionLabel: 'Mulai Isi Transaksi Baru',
      };
    }

    const salesPart =
      labaNow >= 0
        ? `Pemasukan ${scopeText} periode ${readiness.latestMonthTitle} masuk ${formatIDR(omzetNow)} dengan laba bersih ${formatIDR(labaNow)} (margin ${formatDec(metrics.netMargin, 1)}%).`
        : `Pemasukan ${scopeText} periode ${readiness.latestMonthTitle} tercatat ${formatIDR(omzetNow)}, namun pengeluaran masih lebih besar ${formatIDR(Math.abs(labaNow))}.`;

    let compactText = '';
    let obligationPart = '';
    if (totalUtangAktif > 0 && activePiutangItems.length > 0 && earliestPiutang) {
      compactText = `Pemasukan ${formatIDR(omzetNow)} & masih ada utang ${formatIDR(totalUtangAktif)}. Ingatkan ${activePiutangItems.length} pelanggan piutang sebelum ${formatShortIndonesianDate(earliestPiutang.dueDate)} supaya kas tetap aman.`;
      obligationPart = `Anda punya sisa utang ${formatIDR(totalUtangAktif)}${nearestUtang ? ` (paling dekat ke ${nearestUtang.creditorName} pada ${formatShortIndonesianDate(nearestUtang.dueDate)})` : ''}. Sebaiknya segera follow-up ${activePiutangItems.length} tagihan pelanggan (${piutangPartnerPreview}, total ${formatIDR(totalPiutangAktif)}) sebelum ${formatShortIndonesianDate(earliestPiutang.dueDate)} agar uang masuk bisa langsung dipakai menutup kewajiban.`;
    } else if (totalUtangAktif > 0 && nearestUtang) {
      const targetWeeklyReserve = Math.max(
        0,
        Math.round((labaNow > 0 ? labaNow * 0.25 : omzetNow * 0.1) / 1000) * 1000
      );
      compactText = `Pemasukan ${formatIDR(omzetNow)} & sisa utang ${formatIDR(totalUtangAktif)}. Sisihkan sekitar ${formatIDR(targetWeeklyReserve)} sebelum ${formatShortIndonesianDate(nearestUtang.dueDate)}.`;
      obligationPart = `Saat ini ada utang ${formatIDR(totalUtangAktif)} dengan tempo terdekat ke ${nearestUtang.creditorName} pada ${formatShortIndonesianDate(nearestUtang.dueDate)}. Sisihkan sekitar ${formatIDR(targetWeeklyReserve)} dari penjualan bulan ini supaya cicilan terbayar tenang tanpa mengganggu belanja stok.`;
    } else if (activePiutangItems.length > 0 && earliestPiutang) {
      compactText = `Omzet ${formatIDR(omzetNow)} tanpa tunggakan utang. Tagih ${activePiutangItems.length} piutang mitra (${formatIDR(totalPiutangAktif)}) sebelum ${formatShortIndonesianDate(earliestPiutang.dueDate)}.`;
      obligationPart = `Utang usaha aman Rp 0, tapi ada ${activePiutangItems.length} tagihan piutang sebesar ${formatIDR(totalPiutangAktif)} dari ${piutangPartnerPreview}. Pastikan penagihan tuntas sebelum ${formatShortIndonesianDate(earliestPiutang.dueDate)} agar modal kerja cepat berputar kembali.`;
    } else if (labaNow < 0 || metrics.netMargin < 15) {
      compactText = `Omzet ${formatIDR(omzetNow)}, margin bersih baru ${formatDec(metrics.netMargin, 1)}%. Yuk cek lagi belanja bahan dan biaya operasional bulan ini.`;
      obligationPart = `Tidak ada utang maupun piutang tertunda, namun margin bersih baru ${formatDec(metrics.netMargin, 1)}%. Coba tinjau ulang harga bahan baku (HPP) atau pos pengeluaran rutin terhadap penjualan ${formatIDR(omzetNow)} bulan ini.`;
    } else {
      const cashReserve = Math.max(0, Math.round((labaNow * 0.2) / 1000) * 1000);
      compactText = `Penjualan ${formatIDR(omzetNow)} & laba ${formatIDR(labaNow)} terjaga baik. Sisihkan ${formatIDR(cashReserve)} sebagai kas cadangan toko.`;
      obligationPart = `Arus kas lancar tanpa utang tertunggak. Sisihkan sekitar 20% laba bersih (${formatIDR(cashReserve)}) untuk dana darurat toko dan prioritaskan stok barang yang paling cepat laku.`;
    }

    const actionRoute: PageRoute =
      activePiutangItems.length > 0
        ? 'piutang'
        : totalUtangAktif > 0
          ? 'utang'
          : 'transaksi';
    const actionLabel =
      activePiutangItems.length > 0
        ? `Kelola ${activePiutangItems.length} Faktur Piutang`
        : totalUtangAktif > 0
          ? 'Atur Jadwal Bayar Utang'
          : 'Tambah Catatan Kas';

    return {
      compactText,
      primaryText: salesPart,
      tipText: obligationPart,
      totalUtangAktif,
      totalPiutangAktif,
      activeUtangItems: activeUtangItems.slice(0, 3),
      activePiutangItems: activePiutangItems.slice(0, 3),
      scopeText,
      actionRoute,
      actionLabel,
    };
  }, [utangList, piutangList, metrics, isAllOutlets, selectedOutletObj, readiness.latestMonthTitle]);

  const dashOffset = 251.2 * (1 - docReadinessPct / 100);

  return (
    <div className="max-w-7xl mx-auto px-3 sm:px-6 lg:px-8 pt-2.5 sm:pt-4 pb-2 space-y-3.5 sm:space-y-4">
      {/* Page Greeting Header */}
      <section id="section-top" className="flex flex-col lg:flex-row lg:items-center justify-between gap-2.5 sm:gap-3 scroll-mt-20">
        <div className="space-y-1">
          <div className="flex flex-wrap items-center gap-1.5 sm:gap-2 text-[11px] sm:text-xs font-medium text-slate-500">
            <span className="text-[#1E40AF] font-semibold">Ringkasan Operasional Harian</span>
            <span aria-hidden="true">·</span>
            <span>Pemilik: {userProfile.fullName}</span>
          </div>
          <h1 className="text-xl sm:text-3xl font-extrabold text-[#0E234E] tracking-tight">
            Selamat Datang di Kredika
          </h1>
          <p className="text-xs sm:text-sm text-slate-600 lg:whitespace-nowrap leading-relaxed">
            Pantau kas multi-outlet, kendalikan HPP, dan cek kesiapan modal usaha dalam satu tampilan.
          </p>
        </div>

        <button
          type="button"
          onClick={() => onOpenSimulator('kur')}
          className="px-3.5 sm:px-4 py-2 rounded-xl bg-[#1E40AF] hover:bg-[#1E3A8A] text-white text-xs sm:text-sm font-semibold transition-colors cursor-pointer self-start lg:self-center whitespace-nowrap"
        >
          Simulasi KUR Bank
        </button>
      </section>

      {/* Workspace Toolbar: Single Horizontal Row on Mobile & Desktop */}
      <section className="flex flex-nowrap items-center justify-between gap-1.5 sm:gap-2 p-1.5 sm:p-2 bg-white/95 rounded-2xl border border-slate-200/80 shadow-xs">
        <div className="shrink-0 sm:pr-2 sm:border-r sm:border-slate-200/80">
          <button
            type="button"
            onClick={() => handleOutletSelect('all')}
            className={`px-2 sm:px-3.5 py-1.5 sm:py-2 rounded-xl text-[10.5px] sm:text-sm font-semibold transition-colors flex items-center gap-1 sm:gap-1.5 cursor-pointer whitespace-nowrap shrink-0 ${
              selectedOutletId === 'all'
                ? 'bg-[#0E234E] text-white'
                : 'bg-slate-50 text-slate-700 hover:bg-slate-100'
            }`}
          >
            <Store className="w-3.5 h-3.5 sm:w-4 sm:h-4 shrink-0" />
            <span>Semua Outlet ({outlets.length})</span>
          </button>
        </div>

        <div className="flex-1 min-w-0 flex items-center gap-1">
          {canScrollOutletsLeft && (
            <button
              type="button"
              onClick={() => scrollOutletsBy('left')}
              aria-label="Geser daftar outlet ke kiri"
              className="w-6 h-7 sm:w-7 sm:h-8 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-600 flex items-center justify-center shrink-0 cursor-pointer transition-colors"
            >
              <ChevronLeft className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
            </button>
          )}
          <div
            ref={outletStripRef}
            onScroll={updateOutletScrollControls}
            className="flex-1 min-w-0 flex items-center gap-1 sm:gap-1.5 overflow-x-auto kredika-no-scrollbar scroll-smooth"
          >
            {outlets.map((outlet) => (
              <button
                key={outlet.id}
                type="button"
                onClick={() => handleOutletSelect(outlet.id)}
                className={`px-2.5 sm:px-3.5 py-1.5 sm:py-2 rounded-xl text-[10.5px] sm:text-sm font-semibold transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                  selectedOutletId === outlet.id
                    ? 'bg-[#0E234E] text-white'
                    : 'bg-slate-50 text-slate-700 hover:bg-slate-100'
                }`}
              >
                {outlet.name}
              </button>
            ))}
          </div>
          {canScrollOutletsRight && (
            <button
              type="button"
              onClick={() => scrollOutletsBy('right')}
              aria-label="Geser daftar outlet ke kanan"
              className="w-6 h-7 sm:w-7 sm:h-8 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-600 flex items-center justify-center shrink-0 cursor-pointer transition-colors"
            >
              <ChevronRight className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
            </button>
          )}
        </div>

        <div className="shrink-0 sm:pl-2 sm:border-l sm:border-slate-200/80">
          <button
            type="button"
            onClick={() => setShowAddOutletModal(true)}
            className="px-2 sm:px-3.5 py-1.5 sm:py-2 rounded-xl bg-[#EFF6FF] hover:bg-[#DBEAFE] text-[#1E40AF] text-[10.5px] sm:text-sm font-semibold transition-colors flex items-center gap-1 sm:gap-1.5 cursor-pointer whitespace-nowrap shrink-0"
          >
            <Building2 className="w-3.5 h-3.5 sm:w-4 sm:h-4 shrink-0" />
            <span>Tambah Outlet Baru</span>
          </button>
        </div>
      </section>

      {metrics.isStoreEmpty && selectedOutletObj && (
        <section className="bg-amber-50/90 border border-amber-200 rounded-2xl p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-start gap-3">
            <div className="w-10 h-10 rounded-xl bg-amber-100 text-amber-700 flex items-center justify-center shrink-0">
              <Store className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-sm font-bold text-[#0E234E]">
                {selectedOutletObj.name} Belum Memiliki Catatan Transaksi &amp; Utang
              </h2>
              <p className="text-xs text-slate-600 mt-0.5">
                Toko ini baru ditambahkan dan masih kosong. Catat transaksi pemasukan, operasional, atau utang pertama untuk mengaktifkan grafik performa dan skor kelayakan KUR.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => onNavigate('transaksi')}
            className="px-4 py-2.5 rounded-xl bg-[#1E40AF] hover:bg-[#1E3A8A] text-white text-xs font-bold inline-flex items-center gap-1.5 shrink-0 cursor-pointer whitespace-nowrap self-start sm:self-center"
          >
            <PlusCircle className="w-4 h-4" />
            <span>Mulai Isi Transaksi Baru</span>
          </button>
        </section>
      )}

      {/* 4 KPI Summary Cards */}
      <section className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-3.5">
        <div className="relative overflow-hidden bg-[linear-gradient(135deg,#0E234E_0%,#153370_50%,#1E40AF_100%)] border border-blue-400/25 shadow-md text-white p-3.5 sm:p-4 rounded-2xl flex flex-col justify-between gap-2.5 sm:gap-3">
          <BlueFrameParticles density="card" />
          <div className="relative z-10 flex items-center justify-between gap-2">
            <span className="text-[11px] sm:text-xs font-semibold text-blue-100">
              {isAllOutlets ? 'Total Omzet Semua Outlet' : 'Total Omzet Periode Aktif'}
            </span>
            <div className="w-7 h-7 sm:w-8 sm:h-8 rounded-lg bg-white/15 flex items-center justify-center text-[#93C5FD] shrink-0">
              <Wallet className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
            </div>
          </div>
          <div className="relative z-10 text-xl sm:text-[26px] font-bold text-white tabular-nums tracking-tight">
            {formatIDR(isAllOutlets ? metrics.totalOmzetAll : metrics.omzet)}
          </div>
          <div className="relative z-10 flex flex-wrap items-center justify-between gap-x-2 gap-y-0.5 text-[11px] sm:text-xs pt-2 border-t border-white/15">
            {metrics.hasTransactions ? (
              isAllOutlets ? (
                <span className="text-[#6EE7B7] font-semibold inline-flex items-center gap-1">
                  <TrendingUp className="w-3.5 h-3.5" /> {outlets.length} outlet · {metrics.populatedMonthsCount} bln
                </span>
              ) : metrics.omzetMomPct !== null ? (
                <span
                  className={`font-semibold inline-flex items-center gap-1 ${
                    metrics.omzetMomPct >= 0 ? 'text-[#6EE7B7]' : 'text-rose-300'
                  }`}
                >
                  <TrendingUp className="w-3.5 h-3.5" />{' '}
                  {metrics.omzetMomPct >= 0 ? '+' : ''}
                  {formatDec(metrics.omzetMomPct, 1)}% vs bulan lalu
                </span>
              ) : (
                <span className="text-[#6EE7B7] font-semibold inline-flex items-center gap-1">
                  <TrendingUp className="w-3.5 h-3.5" /> Bulan aktif tercatat
                </span>
              )
            ) : (
              <span className="text-blue-100/80 font-medium">Belum ada pemasukan</span>
            )}
            <span className="text-blue-100/90">
              {isAllOutlets ? 'Semua Periode' : `Periode ${metrics.periodLabel}`}
            </span>
          </div>
        </div>

        <div className="bg-white/95 p-3.5 sm:p-4 rounded-2xl border border-slate-200/80 flex flex-col justify-between gap-2.5 sm:gap-3">
          <div className="flex items-center justify-between gap-2">
            <span className="text-[11px] sm:text-xs font-semibold text-slate-500">
              {isAllOutlets ? 'Margin Laba Kotor Konsolidasi' : 'Margin Laba Kotor'}
            </span>
            <div className={`w-7 h-7 sm:w-8 sm:h-8 rounded-lg flex items-center justify-center shrink-0 ${marginTheme.iconBoxClass}`}>
              <Calculator className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
            </div>
          </div>
          <div className="text-xl sm:text-[26px] font-bold text-[#0E234E] tabular-nums tracking-tight">
            {formatDec(metrics.margin, 1)}%
          </div>
          <div className="flex flex-wrap items-center justify-between gap-x-2 gap-y-0.5 text-[11px] sm:text-xs pt-2 border-t border-slate-100">
            <span className={marginTheme.textClass}>{marginTheme.label}</span>
            <span className="text-slate-500">Target ≥ 40%</span>
          </div>
        </div>

        <div className="bg-white/95 p-3.5 sm:p-4 rounded-2xl border border-slate-200/80 flex flex-col justify-between gap-2.5 sm:gap-3">
          <div className="flex items-center justify-between gap-2">
            <span className="text-[11px] sm:text-xs font-semibold text-slate-500">
              {isAllOutlets ? 'Total Laba Bersih Semua Outlet' : 'Estimasi Laba Bersih'}
            </span>
            <div className="w-7 h-7 sm:w-8 sm:h-8 rounded-lg bg-emerald-50 flex items-center justify-center text-[#00875A] shrink-0">
              <TrendingUp className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
            </div>
          </div>
          <div className="text-xl sm:text-[26px] font-bold text-[#0E234E] tabular-nums tracking-tight">
            {formatIDR(isAllOutlets ? metrics.totalLabaAll : metrics.laba)}
          </div>
          <div className="flex flex-wrap items-center justify-between gap-x-2 gap-y-0.5 text-[11px] sm:text-xs pt-2 border-t border-slate-100">
            <span className="text-slate-600">
              Net Margin:{' '}
              <strong className="text-[#0E234E] tabular-nums">
                {formatDec(metrics.netMargin, 1)}%
              </strong>
            </span>
            <span className="text-slate-500">
              {isAllOutlets ? 'Seluruh Outlet & Bulan' : 'Setelah Opex'}
            </span>
          </div>
        </div>

        <div className="bg-white/95 p-3.5 sm:p-4 rounded-2xl border border-slate-200/80 flex flex-col justify-between gap-2.5 sm:gap-3">
          <div className="flex items-center justify-between gap-2">
            <span className="text-[11px] sm:text-xs font-semibold text-slate-500">Skor Kelayakan KUR</span>
            <div className={`w-7 h-7 sm:w-8 sm:h-8 rounded-lg flex items-center justify-center shrink-0 ${scoreTheme.iconBox}`}>
              <ShieldCheck className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
            </div>
          </div>
          <div className="flex items-baseline gap-1.5">
            <span className={`text-2xl sm:text-3xl font-extrabold tabular-nums tracking-tight ${scoreTheme.scoreText}`}>
              {metrics.score}
            </span>
            <span className="text-xs sm:text-sm font-medium text-slate-400">/ 100</span>
          </div>
          <div className="flex flex-wrap items-center justify-between gap-x-2 gap-y-0.5 text-[11px] sm:text-xs pt-2 border-t border-slate-100">
            <span className={`font-semibold ${scoreTheme.statusText}`}>
              {scoreTheme.statusLabel}
            </span>
            <span className="text-slate-500 font-medium">
              {scoreTheme.gradeLabel}
            </span>
          </div>
        </div>
      </section>

      {/* Main Chart + Quick Shortcuts */}
      <section id="section-laporan" className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-stretch scroll-mt-20">
        {/* Left: Sales & Profit Trend Chart */}
        <div className="lg:col-span-8 bg-white/95 p-3.5 sm:p-5 rounded-2xl border border-slate-200/80 flex flex-col justify-between gap-3.5">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 sm:gap-3 pb-3 border-b border-slate-100">
            <div>
              <h2 className="text-base sm:text-lg font-bold text-[#0E234E]">
                Tren Kas, Modal &amp; Laba Bersih
              </h2>
              <p className="text-[11px] sm:text-xs text-slate-500 mt-0.5">
                Performa omzet, modal HPP, beban operasional, dan laba bersih usaha
              </p>
            </div>
            <div className="flex flex-wrap items-center justify-between sm:justify-end gap-2 sm:gap-3">
              <div className="flex flex-wrap items-center gap-2 sm:gap-3 text-[11px] sm:text-xs font-medium text-slate-600">
                <span className="inline-flex items-center gap-1">
                  <span className="w-2 h-2 sm:w-2.5 sm:h-2.5 rounded-full bg-[#1E40AF]" />
                  Omzet
                </span>
                <span className="inline-flex items-center gap-1">
                  <span className="w-2 h-2 sm:w-2.5 sm:h-2.5 rounded-full bg-[#D97706]" />
                  HPP
                </span>
                <span className="inline-flex items-center gap-1">
                  <span className="w-2 h-2 sm:w-2.5 sm:h-2.5 rounded-full bg-[#00A06F]" />
                  Laba Bersih
                </span>
                <span className="inline-flex items-center gap-1">
                  <span className="w-2 h-2 sm:w-2.5 sm:h-2.5 rounded-full bg-[#DC2626]" />
                  Operasional
                </span>
              </div>
              <div className="inline-flex items-center bg-slate-100 p-0.5 rounded-lg text-[11px] sm:text-xs shrink-0">
                {(
                  [
                    { id: '3bln', label: '3 Bln' },
                    { id: '6bln', label: '6 Bln' },
                    { id: '12bln', label: '12 Bln' },
                    { id: '24bln', label: '24 Bln' },
                  ] as const
                ).map((item) => (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => {
                      setTimeframe(item.id);
                      setSelectedPoint(null);
                      setHoveredPoint(null);
                    }}
                    className={`px-2 sm:px-2.5 py-1 rounded-md font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                      timeframe === item.id
                        ? 'bg-white text-[#1E40AF] shadow-xs'
                        : 'text-slate-600 hover:text-[#0E234E]'
                    }`}
                  >
                    {item.label}
                  </button>
                ))}
              </div>
            </div>
          </div>

          {/* Interactive SVG Chart */}
          <div className="bg-[#F8FAFC] rounded-xl p-2.5 sm:p-4 border border-slate-200/70 relative">
            {chartData.length === 0 ? (
              <div className="h-56 flex flex-col items-center justify-center text-center px-4 space-y-2.5">
                <div className="w-10 h-10 rounded-xl bg-[#EFF6FF] text-[#1E40AF] flex items-center justify-center">
                  <TrendingUp className="w-5 h-5" />
                </div>
                <div>
                  <div className="text-sm font-bold text-[#0E234E]">
                    Belum Ada Bulan yang Terisi Data Kas
                  </div>
                  <p className="text-xs text-slate-500 max-w-sm mt-0.5">
                    Grafik tren hanya menampilkan bulan yang sudah Anda isi. Catat pemasukan atau pengeluaran minimal 1 bulan untuk melihat grafik.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => onNavigate('transaksi')}
                  className="px-4 py-2 rounded-xl bg-[#1E40AF] hover:bg-[#1E3A8A] text-white text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
                >
                  <PlusCircle className="w-3.5 h-3.5" />
                  <span>Isi Catatan Transaksi</span>
                </button>
              </div>
            ) : (
              <>
                {(() => {
                  const safeSelected =
                    selectedPoint !== null && selectedPoint < chartData.length ? selectedPoint : null;
                  const safeHovered =
                    hoveredPoint !== null && hoveredPoint < chartData.length ? hoveredPoint : null;
                  const activePoint = safeHovered ?? safeSelected;
                  const activeDatum = activePoint !== null ? chartData[activePoint] : null;

                  const getNearestChartIndex = (clientX: number, rect: DOMRect): number | null => {
                    if (rect.width <= 0 || chartData.length === 0) return null;
                    if (chartData.length === 1) return 0;
                    const svgX = ((clientX - rect.left) / rect.width) * 600;
                    const step = 470 / (chartData.length - 1);
                    const idx = Math.round((svgX - 80) / step);
                    return Math.max(0, Math.min(chartData.length - 1, idx));
                  };

                  return (
                    <>
                      {/* Fixed-height detail bar so SVG never shifts or flickers on hover/click */}
                      <div className="mb-2 min-h-[38px] flex items-center">
                        {activeDatum ? (
                          <div className="w-full flex flex-wrap items-center justify-between gap-x-2.5 gap-y-1 px-2.5 sm:px-3 py-1.5 rounded-lg bg-[#0E234E] text-white text-[11px] sm:text-xs">
                            <span className="font-bold">{activeDatum.month}</span>
                            <div className="flex flex-wrap items-center gap-x-2.5 gap-y-0.5 sm:gap-3 tabular-nums">
                              <span>
                                Omzet: Rp {formatDec(activeDatum.omzet, 1)} jt
                              </span>
                              <span className="text-amber-300">
                                HPP: Rp {formatDec(activeDatum.hpp, 1)} jt
                              </span>
                              <span className={activeDatum.laba < 0 ? 'text-rose-300' : 'text-[#6EE7B7]'}>
                                {activeDatum.laba < 0 ? 'Rugi' : 'Laba'}: {activeDatum.laba < 0 ? '-' : ''}Rp{' '}
                                {formatDec(Math.abs(activeDatum.laba), 1)} jt
                              </span>
                              <span className="text-red-300">
                                Opex: Rp {formatDec(activeDatum.opex, 1)} jt
                              </span>
                            </div>
                          </div>
                        ) : (
                          <div className="w-full flex items-center justify-between gap-2 px-2.5 sm:px-3 py-1.5 rounded-lg bg-[#EFF6FF] border border-[#DBEAFE] text-slate-600 text-[11px] sm:text-xs">
                            <span>
                              Arahkan kursor atau klik garis/titik grafik untuk melihat detail omzet, HPP, laba &amp; opex.
                            </span>
                          </div>
                        )}
                      </div>

                      <svg
                        className="w-full h-44 sm:h-52 overflow-visible cursor-pointer select-none"
                        viewBox="0 0 600 190"
                        preserveAspectRatio="none"
                        onMouseMove={(e) => {
                          const idx = getNearestChartIndex(
                            e.clientX,
                            e.currentTarget.getBoundingClientRect()
                          );
                          if (idx !== null && idx !== hoveredPoint) {
                            setHoveredPoint(idx);
                          }
                        }}
                        onMouseLeave={() => setHoveredPoint(null)}
                        onClick={(e) => {
                          const idx = getNearestChartIndex(
                            e.clientX,
                            e.currentTarget.getBoundingClientRect()
                          );
                          if (idx !== null) {
                            setSelectedPoint((prev) => (prev === idx ? null : idx));
                          }
                        }}
                      >
                  <defs>
                    <linearGradient id="omzetAreaGrad" x1="0" x2="0" y1="0" y2="1">
                      <stop offset="0%" stopColor="#1E40AF" stopOpacity="0.22" />
                      <stop offset="100%" stopColor="#1E40AF" stopOpacity="0" />
                    </linearGradient>
                    <linearGradient id="hppAreaGrad" x1="0" x2="0" y1="0" y2="1">
                      <stop offset="0%" stopColor="#D97706" stopOpacity="0.18" />
                      <stop offset="100%" stopColor="#D97706" stopOpacity="0" />
                    </linearGradient>
                    <linearGradient id="labaAreaGrad" x1="0" x2="0" y1="0" y2="1">
                      <stop offset="0%" stopColor="#00A06F" stopOpacity="0.20" />
                      <stop offset="100%" stopColor="#00A06F" stopOpacity="0" />
                    </linearGradient>
                    <linearGradient id="opexAreaGrad" x1="0" x2="0" y1="0" y2="1">
                      <stop offset="0%" stopColor="#DC2626" stopOpacity="0.16" />
                      <stop offset="100%" stopColor="#DC2626" stopOpacity="0" />
                    </linearGradient>
                  </defs>

                  {[30, 75, 120, 165].map((y, idx) => {
                    const tickVal = Math.round(chartYMax * ((3 - idx) / 3));
                    return (
                      <g key={y}>
                        <line
                          x1="44"
                          x2="575"
                          y1={y}
                          y2={y}
                          stroke="#DCE5F2"
                          strokeDasharray="4 4"
                          strokeWidth="1"
                        />
                        <text
                          x="36"
                          y={y + 4}
                          textAnchor="end"
                          fill="#64748B"
                          fontSize="10"
                          fontWeight="500"
                        >
                          {tickVal}jt
                        </text>
                      </g>
                    );
                  })}

                  {(() => {
                    const count = chartData.length;
                    const step = count > 1 ? 470 / (count - 1) : 0;
                    const toX = (i: number) => (count === 1 ? 315 : 80 + i * step);
                    const toY = (val: number) => 165 - Math.min(1, val / chartYMax) * 135;

                    const buildSmoothLine = (pts: { x: number; y: number }[]): string => {
                      if (pts.length === 0) return '';
                      if (pts.length === 1) {
                        const p = pts[0];
                        return `M 90 ${p.y} C 165 ${p.y}, 240 ${p.y}, ${p.x} ${p.y} C 390 ${p.y}, 465 ${p.y}, 540 ${p.y}`;
                      }
                      let d = `M ${pts[0].x} ${pts[0].y}`;
                      for (let i = 1; i < pts.length; i += 1) {
                        const prev = pts[i - 1];
                        const curr = pts[i];
                        const dx = (curr.x - prev.x) * 0.44;
                        d += ` C ${prev.x + dx} ${prev.y}, ${curr.x - dx} ${curr.y}, ${curr.x} ${curr.y}`;
                      }
                      return d;
                    };

                    const buildSmoothArea = (pts: { x: number; y: number }[]): string => {
                      if (pts.length === 0) return '';
                      const line = buildSmoothLine(pts);
                      if (pts.length === 1) {
                        return `${line} L 540 165 L 90 165 Z`;
                      }
                      return `${line} L ${pts[pts.length - 1].x} 165 L ${pts[0].x} 165 Z`;
                    };

                    const omzetPts = chartData.map((d, i) => ({ x: toX(i), y: toY(d.omzet) }));
                    const hppPts = chartData.map((d, i) => ({ x: toX(i), y: toY(d.hpp) }));
                    const labaPts = chartData.map((d, i) => ({ x: toX(i), y: toY(Math.max(0, d.laba)) }));
                    const opexPts = chartData.map((d, i) => ({ x: toX(i), y: toY(d.opex) }));

                    const series = [
                      {
                        key: 'omzet',
                        pts: omzetPts,
                        stroke: '#1E40AF',
                        fillId: 'omzetAreaGrad',
                        strokeWidth: 2.8,
                      },
                      {
                        key: 'hpp',
                        pts: hppPts,
                        stroke: '#D97706',
                        fillId: 'hppAreaGrad',
                        strokeWidth: 2.3,
                      },
                      {
                        key: 'laba',
                        pts: labaPts,
                        stroke: '#00A06F',
                        fillId: 'labaAreaGrad',
                        strokeWidth: 2.5,
                      },
                      {
                        key: 'opex',
                        pts: opexPts,
                        stroke: '#DC2626',
                        fillId: 'opexAreaGrad',
                        strokeWidth: 2.1,
                      },
                    ];

                    const activePoint =
                      (hoveredPoint !== null && hoveredPoint < chartData.length
                        ? hoveredPoint
                        : null) ??
                      (selectedPoint !== null && selectedPoint < chartData.length
                        ? selectedPoint
                        : null);

                    return (
                      <g className="pointer-events-none">
                        {activePoint !== null && chartData[activePoint] && (
                          <line
                            x1={toX(activePoint)}
                            x2={toX(activePoint)}
                            y1="24"
                            y2="165"
                            stroke="#94A3B8"
                            strokeDasharray="3 3"
                            strokeWidth="1.2"
                          />
                        )}
                        {series.map((s) => (
                          <path
                            key={`${s.key}-area`}
                            d={buildSmoothArea(s.pts)}
                            fill={`url(#${s.fillId})`}
                          />
                        ))}
                        {series.map((s) => (
                          <path
                            key={`${s.key}-line`}
                            d={buildSmoothLine(s.pts)}
                            fill="none"
                            stroke={s.stroke}
                            strokeWidth={s.strokeWidth}
                            strokeLinecap="round"
                            strokeLinejoin="round"
                          />
                        ))}
                        {chartData.map((d, i) => (
                          <g key={d.id}>
                            <circle
                              cx={toX(i)}
                              cy={toY(d.omzet)}
                              r={activePoint === i ? 5.5 : 4}
                              fill={i === count - 1 || activePoint === i ? '#1E40AF' : '#ffffff'}
                              stroke={i === count - 1 || activePoint === i ? '#ffffff' : '#1E40AF'}
                              strokeWidth="2.2"
                            />
                            <circle
                              cx={toX(i)}
                              cy={toY(d.hpp)}
                              r={activePoint === i ? 5 : 3.5}
                              fill={i === count - 1 || activePoint === i ? '#D97706' : '#ffffff'}
                              stroke={i === count - 1 || activePoint === i ? '#ffffff' : '#D97706'}
                              strokeWidth="2"
                            />
                            <circle
                              cx={toX(i)}
                              cy={toY(Math.max(0, d.laba))}
                              r={activePoint === i ? 5.5 : 4}
                              fill={
                                d.laba < 0
                                  ? '#DC2626'
                                  : i === count - 1 || activePoint === i
                                    ? '#00A06F'
                                    : '#ffffff'
                              }
                              stroke={
                                d.laba < 0
                                  ? '#ffffff'
                                  : i === count - 1 || activePoint === i
                                    ? '#ffffff'
                                    : '#00A06F'
                              }
                              strokeWidth="2.2"
                            />
                            <circle
                              cx={toX(i)}
                              cy={toY(d.opex)}
                              r={activePoint === i ? 5 : 3.5}
                              fill={i === count - 1 || activePoint === i ? '#DC2626' : '#ffffff'}
                              stroke={i === count - 1 || activePoint === i ? '#ffffff' : '#DC2626'}
                              strokeWidth="2"
                            />
                          </g>
                        ))}
                      </g>
                    );
                  })()}
                      </svg>

                      <div className="flex items-center justify-between text-center pt-2 pl-8 sm:pl-10 pr-2 sm:pr-4 gap-0.5">
                        {chartData.map((d, i) => {
                          const isSelected = activePoint === i;
                          const isLast = i === chartData.length - 1;
                          const showLabel =
                            chartData.length <= 6
                              ? true
                              : chartData.length <= 12
                                ? i === 0 || isLast || i % 2 === 1
                                : i === 0 || isLast || i % 4 === 0;
                          const displayText =
                            chartData.length <= 6
                              ? d.month
                              : showLabel
                                ? d.shortLabel
                                : '';
                          return (
                            <button
                              key={d.id}
                              type="button"
                              title={d.month}
                              onClick={() => setSelectedPoint((prev) => (prev === i ? null : i))}
                              className={`flex-1 min-w-0 cursor-pointer transition-colors rounded py-0.5 truncate ${
                                chartData.length > 6 ? 'text-[10px]' : 'text-xs'
                              } ${
                                isSelected
                                  ? 'text-[#1E40AF] font-extrabold bg-[#EFF6FF]'
                                  : isLast
                                    ? 'text-[#1E40AF] font-bold hover:bg-slate-100'
                                    : 'text-slate-500 font-medium hover:text-[#0E234E] hover:bg-slate-100'
                              }`}
                            >
                              {displayText || '·'}
                            </button>
                          );
                        })}
                      </div>
                    </>
                  );
                })()}
              </>
            )}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 sm:gap-3">
            <div className="bg-[#F8FAFC] rounded-xl p-3 sm:p-3.5 border border-slate-200/70 flex items-center justify-between gap-2">
              <div className="min-w-0">
                <span className="text-[11px] sm:text-xs text-slate-500 block">Estimasi Plafon Maks</span>
                <span className="text-base sm:text-lg font-bold text-[#0E234E] tabular-nums">
                  {formatIDR(metrics.maxPlafon)}
                </span>
                <span className="text-[11px] text-slate-500 block">
                  {metrics.isKurEligible
                    ? `Laba ${metrics.avgMonthsUsed} bln lengkap · maks. 3× omzet${metrics.existingMonthlyDebt > 0 ? ` · potong beban utang ${formatIDR(metrics.existingMonthlyDebt)}/bln` : ''}${metrics.avgExcludesPartialMonth ? ` (${metrics.partialMonthTitle} belum dihitung)` : ''}`
                    : `Belum Layak (${metrics.consecutiveTrailingMonths}/3 bln berurutan)`}
                </span>
              </div>
              <span
                className={`text-[11px] sm:text-xs font-semibold tabular-nums shrink-0 ${
                  metrics.isKurEligible ? 'text-[#00875A]' : 'text-rose-600'
                }`}
              >
                {metrics.isKurEligible ? `DSCR ${formatDec(metrics.dscrRatio, 1)}x` : 'Belum Layak'}
              </span>
            </div>
            <div className="bg-[#F8FAFC] rounded-xl p-3 sm:p-3.5 border border-slate-200/70 flex items-center justify-between gap-2">
              <div className="min-w-0">
                <span className="text-[11px] sm:text-xs text-slate-500 block">Batas Cicilan Baru Aman</span>
                <span className="text-base sm:text-lg font-bold text-[#1E40AF] tabular-nums">
                  {formatIDR(metrics.safeInstallment)}{' '}
                  <span className="text-xs font-normal text-slate-500">/bln</span>
                </span>
                <span className="text-[11px] text-slate-500 block">
                  {metrics.isKurEligible
                    ? metrics.existingMonthlyDebt > 0
                      ? `Laba ÷ 1,5 dikurangi cicilan utang aktif ${formatIDR(metrics.existingMonthlyDebt)}/bln`
                      : 'Maks. laba bersih ÷ 1,5 (DSCR ≥ 1,5x)'
                    : 'Wajib 3 bln terakhir aktif'}
                </span>
              </div>
              <span className="text-[11px] sm:text-xs font-semibold text-[#1E40AF] shrink-0">DSCR ≥ 1,5x</span>
            </div>
          </div>

          <div
            className={`flex items-start gap-2 px-3.5 sm:px-4 py-3 rounded-xl text-xs border ${
              metrics.isKurEligible
                ? 'bg-[#EFF6FF] border-[#DBEAFE] text-[#0E234E]'
                : 'bg-amber-50/90 border-amber-200 text-amber-950'
            }`}
          >
            <Info
              className={`w-4 h-4 shrink-0 mt-0.5 ${
                metrics.isKurEligible ? 'text-[#1E40AF]' : 'text-amber-600'
              }`}
            />
            <span className="leading-relaxed">
              {metrics.kurReasonMessage
                ? metrics.kurReasonMessage
                : chartData.length > 0
                  ? isAllOutlets
                    ? `Grafik menampilkan total gabungan ${chartData.length} bulan terakhir hingga bulan berjalan dari seluruh outlet.`
                    : `Grafik menampilkan ${chartData.length} bulan terakhir hingga bulan berjalan pada toko ini.`
                  : 'Belum ada transaksi pemasukan atau utang pada toko ini. Catat transaksi pertama untuk membentuk grafik.'}
            </span>
          </div>
        </div>

        {/* Right: Quick Shortcuts & Strategy */}
        <div className="lg:col-span-4 flex flex-col gap-3.5">
          <div className="bg-white/95 p-3.5 sm:p-5 rounded-2xl border border-slate-200/80 flex-1 flex flex-col justify-between">
            <div>
              <h3 className="text-sm sm:text-base font-bold text-[#0E234E]">Aksi Pintas Cepat</h3>
              <p className="text-[11px] sm:text-xs text-slate-500 mt-0.5 mb-2.5 sm:mb-3">
                Pintasan langsung untuk mencatat arus kas harian dan memeriksa kesiapan modal.
              </p>

              <div className="space-y-2">
                <button
                  type="button"
                  onClick={() => {
                    onNavigate('transaksi');
                    window.scrollTo({ top: 0, behavior: 'smooth' });
                  }}
                  className="w-full group flex items-center justify-between p-2.5 sm:p-3 rounded-xl bg-[#F8FAFC] border border-slate-200/70 hover:bg-blue-50/80 hover:border-transparent text-left transition-colors cursor-pointer focus:outline-none"
                >
                  <div className="flex items-center gap-2.5 sm:gap-3 min-w-0">
                    <div className="w-8 h-8 sm:w-9 sm:h-9 rounded-lg bg-blue-100/80 group-hover:bg-[#1E40AF] flex items-center justify-center text-[#1E40AF] group-hover:text-white transition-colors shrink-0">
                      <PlusCircle className="w-4 h-4 sm:w-5 sm:h-5" />
                    </div>
                    <div className="min-w-0">
                      <div className="text-xs sm:text-sm font-bold text-[#0E234E] truncate">
                        Mulai Isi Transaksi Baru
                      </div>
                      <div className="text-[11px] sm:text-xs text-slate-500 truncate">
                        Buka halaman transaksi &amp; kalender kas
                      </div>
                    </div>
                  </div>
                  <ChevronRight className="w-4 h-4 text-slate-400 group-hover:text-[#1E40AF] shrink-0" />
                </button>

                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      onNavigate('utang');
                      window.scrollTo({ top: 0, behavior: 'smooth' });
                    }}
                    className="group flex items-center justify-between gap-1.5 p-2.5 sm:p-3 rounded-xl bg-[#F8FAFC] border border-slate-200/70 hover:bg-orange-50/80 hover:border-transparent text-left transition-colors cursor-pointer focus:outline-none min-w-0"
                  >
                    <div className="flex items-center gap-2 min-w-0">
                      <div className="w-8 h-8 rounded-lg bg-orange-100/80 group-hover:bg-orange-600 flex items-center justify-center text-orange-700 group-hover:text-white transition-colors shrink-0">
                        <Wallet className="w-4 h-4" />
                      </div>
                      <div className="min-w-0">
                        <div className="text-xs font-bold text-[#0E234E] truncate">
                          Utang Usaha
                        </div>
                        <div className="text-[10px] sm:text-[11px] text-slate-500 truncate">
                          Tagihan supplier
                        </div>
                      </div>
                    </div>
                    <ChevronRight className="w-3.5 h-3.5 text-slate-400 group-hover:text-orange-700 shrink-0" />
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      onNavigate('piutang');
                      window.scrollTo({ top: 0, behavior: 'smooth' });
                    }}
                    className="group flex items-center justify-between gap-1.5 p-2.5 sm:p-3 rounded-xl bg-[#F8FAFC] border border-slate-200/70 hover:bg-teal-50/80 hover:border-transparent text-left transition-colors cursor-pointer focus:outline-none min-w-0"
                  >
                    <div className="flex items-center gap-2 min-w-0">
                      <div className="w-8 h-8 rounded-lg bg-teal-100/80 group-hover:bg-teal-600 flex items-center justify-center text-teal-700 group-hover:text-white transition-colors shrink-0">
                        <Receipt className="w-4 h-4" />
                      </div>
                      <div className="min-w-0">
                        <div className="text-xs font-bold text-[#0E234E] truncate">
                          Piutang
                        </div>
                        <div className="text-[10px] sm:text-[11px] text-slate-500 truncate">
                          Tagih invoice WA
                        </div>
                      </div>
                    </div>
                    <ChevronRight className="w-3.5 h-3.5 text-slate-400 group-hover:text-teal-700 shrink-0" />
                  </button>
                </div>

                <button
                  type="button"
                  onClick={() => onOpenSimulator('hpp')}
                  className="w-full group flex items-center justify-between p-2.5 sm:p-3 rounded-xl bg-[#F8FAFC] border border-slate-200/70 hover:bg-amber-50/80 hover:border-transparent text-left transition-colors cursor-pointer focus:outline-none"
                >
                  <div className="flex items-center gap-2.5 sm:gap-3 min-w-0">
                    <div className="w-8 h-8 sm:w-9 sm:h-9 rounded-lg bg-amber-100/80 group-hover:bg-amber-600 flex items-center justify-center text-amber-700 group-hover:text-white transition-colors shrink-0">
                      <Calculator className="w-4 h-4 sm:w-5 sm:h-5" />
                    </div>
                    <div className="min-w-0">
                      <div className="text-xs sm:text-sm font-bold text-[#0E234E] truncate">
                        Hitung HPP Produk
                      </div>
                      <div className="text-[11px] sm:text-xs text-slate-500 truncate">
                        Formula biaya modal &amp; margin
                      </div>
                    </div>
                  </div>
                  <ChevronRight className="w-4 h-4 text-slate-400 group-hover:text-amber-700 shrink-0" />
                </button>

                <button
                  type="button"
                  onClick={() => onOpenSimulator('kur')}
                  className="w-full group flex items-center justify-between p-2.5 sm:p-3 rounded-xl bg-[#F8FAFC] border border-slate-200/70 hover:bg-emerald-50/80 hover:border-transparent text-left transition-colors cursor-pointer focus:outline-none"
                >
                  <div className="flex items-center gap-2.5 sm:gap-3 min-w-0">
                    <div className="w-8 h-8 sm:w-9 sm:h-9 rounded-lg bg-emerald-100/80 group-hover:bg-[#00875A] flex items-center justify-center text-[#00875A] group-hover:text-white transition-colors shrink-0">
                      <Landmark className="w-4 h-4 sm:w-5 sm:h-5" />
                    </div>
                    <div className="min-w-0">
                      <div className="text-xs sm:text-sm font-bold text-[#0E234E] truncate">
                        Uji Simulasi KUR Bank
                      </div>
                      <div className="text-[11px] sm:text-xs text-slate-500 truncate">
                        Cek plafon &amp; tenor pinjaman
                      </div>
                    </div>
                  </div>
                  <ChevronRight className="w-4 h-4 text-slate-400 group-hover:text-[#00875A] shrink-0" />
                </button>

                <button
                  type="button"
                  onClick={() => setReportModalOpen(true)}
                  className="w-full group flex items-center justify-between p-2.5 sm:p-3 rounded-xl bg-[#F8FAFC] border border-slate-200/70 hover:bg-indigo-50/80 hover:border-transparent text-left transition-colors cursor-pointer focus:outline-none"
                >
                  <div className="flex items-center gap-2.5 sm:gap-3 min-w-0">
                    <div className="w-8 h-8 sm:w-9 sm:h-9 rounded-lg bg-indigo-100/80 group-hover:bg-indigo-600 flex items-center justify-center text-indigo-700 group-hover:text-white transition-colors shrink-0">
                      <FileText className="w-4 h-4 sm:w-5 sm:h-5" />
                    </div>
                    <div className="min-w-0">
                      <div className="text-xs sm:text-sm font-bold text-[#0E234E] truncate">
                        Lihat Laporan Rekap
                      </div>
                      <div className="text-[11px] sm:text-xs text-slate-500 truncate">
                        Ringkasan penjualan toko &amp; unduh PDF
                      </div>
                    </div>
                  </div>
                  <ChevronRight className="w-4 h-4 text-slate-400 group-hover:text-indigo-700 shrink-0" />
                </button>
              </div>
            </div>

            <div className="mt-3 pt-3 border-t border-slate-100 space-y-1 text-xs text-slate-400 leading-relaxed">
              <p>
                Setiap transaksi harian atau rekap bulanan langsung memperbarui grafik tren dan ringkasan laporan usaha Anda.
              </p>
            </div>
          </div>

          <div className="relative overflow-hidden bg-[linear-gradient(135deg,#0E234E_0%,#153370_50%,#1E40AF_100%)] border border-blue-400/25 shadow-md text-white p-4 sm:p-4.5 rounded-2xl flex items-start gap-3 shrink-0">
            <BlueFrameParticles density="card" />
            <div className="relative z-10 w-9 h-9 rounded-xl bg-white/15 flex items-center justify-center shrink-0 text-[#93C5FD]">
              <Lightbulb className="w-5 h-5" />
            </div>
            <div className="relative z-10 min-w-0 flex-1 space-y-1.5">
              <h4 className="text-sm font-bold">
                Arus Kas {readiness.latestMonthTitle !== 'Belum Ada' ? readiness.latestMonthTitle : 'Bulan Ini'}
              </h4>
              <p className="text-xs text-blue-100 leading-relaxed line-clamp-3">
                {cashflowStrategy.compactText}
              </p>
              <button
                type="button"
                onClick={() => setShowStrategyModal(true)}
                className="inline-flex items-center gap-1 text-xs font-bold text-[#93C5FD] hover:text-white transition-colors cursor-pointer pt-0.5"
              >
                <span>Lihat Selengkapnya</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>
        </div>
      </section>

      {/* Panduan Kelengkapan Berkas Pengajuan ke Bank (User-Checkable) */}
      <section id="section-kelayakan" className="bg-white/95 p-3.5 sm:p-5 rounded-2xl border border-slate-200/80 space-y-3.5 scroll-mt-20">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <div>
            <div className="text-[11px] sm:text-xs font-semibold text-[#1E40AF]">Panduan Kelengkapan Berkas Bank</div>
            <h2 className="text-base sm:text-lg font-bold text-[#0E234E]">
              Daftar Dokumen yang Perlu Disiapkan ke Bank
            </h2>
            <p className="text-[11px] sm:text-xs text-slate-500 mt-0.5 leading-relaxed">
              Kredika adalah alat bantu hitung penghasilan UMKM. Centang berkas di bawah ini sesuai dokumen yang sudah Anda miliki sebelum mengajukan ke bank.
            </p>
          </div>
          {checkedDocsCount > 0 ? (
            <button
              type="button"
              onClick={() => setDocChecklist(DEFAULT_DOC_CHECKLIST)}
              className="self-start sm:self-center px-3 py-1.5 sm:px-3.5 sm:py-2 rounded-lg bg-slate-100 hover:bg-slate-200 text-[#0E234E] text-xs font-semibold inline-flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span>Reset Ceklis</span>
            </button>
          ) : (
            <span className="self-start sm:self-center text-[11px] sm:text-xs font-medium text-slate-500">
              Centang manual berkas Anda
            </span>
          )}
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-3.5 sm:gap-4 items-center">
          <div className="lg:col-span-7 bg-[#F8FAFC] p-3 sm:p-4 rounded-2xl border border-slate-200/70">
            <div className="flex flex-col sm:flex-row items-center gap-3.5 sm:gap-4">
              <div className="relative w-24 h-24 sm:w-28 sm:h-28 shrink-0 flex items-center justify-center">
                <svg className="w-full h-full -rotate-90" viewBox="0 0 100 100">
                  <circle cx="50" cy="50" r="40" fill="transparent" stroke="#DBEAFE" strokeWidth="8" />
                  <circle
                    cx="50"
                    cy="50"
                    r="40"
                    fill="transparent"
                    stroke="#1E40AF"
                    strokeWidth="8"
                    strokeLinecap="round"
                    strokeDasharray="251.2"
                    strokeDashoffset={dashOffset}
                    className="transition-all duration-300"
                  />
                </svg>
                <div className="absolute flex flex-col items-center justify-center text-center">
                  <span className="text-lg sm:text-xl font-extrabold text-[#0E234E] tabular-nums">
                    {docReadinessPct}%
                  </span>
                  <span className="text-[10.5px] sm:text-[11px] font-medium text-slate-500 tabular-nums">
                    {checkedDocsCount}/5 Berkas
                  </span>
                </div>
              </div>

              <div className="flex-1 w-full grid grid-cols-1 sm:grid-cols-2 gap-2.5 sm:gap-3 text-xs">
                <div className="p-3 bg-white rounded-xl border border-slate-200/80 space-y-2">
                  <div className="font-bold text-[#0E234E]">Identitas Pemilik</div>
                  {(
                    [
                      { key: 'ktpKk', label: 'KTP & Kartu Keluarga (KK)' },
                      { key: 'aktaNikah', label: 'Surat Nikah / Akta Usaha' },
                    ] as const
                  ).map((item) => {
                    const checked = docChecklist[item.key];
                    return (
                      <button
                        key={item.key}
                        type="button"
                        role="checkbox"
                        aria-checked={checked}
                        onClick={() => toggleDocItem(item.key)}
                        className="w-full flex items-center gap-2 text-left py-1 rounded-lg hover:bg-slate-50 transition-colors cursor-pointer"
                      >
                        <span
                          className={`w-4 h-4 rounded flex items-center justify-center border shrink-0 transition-colors ${
                            checked
                              ? 'bg-[#00875A] border-[#00875A] text-white'
                              : 'bg-white border-slate-300 text-transparent'
                          }`}
                        >
                          <Check className="w-3 h-3" strokeWidth={3} />
                        </span>
                        <span className={checked ? 'text-[#0E234E] font-semibold' : 'text-slate-600'}>
                          {item.label}
                        </span>
                      </button>
                    );
                  })}
                </div>

                <div className="p-3 bg-white rounded-xl border border-slate-200/80 space-y-2">
                  <div className="font-bold text-[#0E234E]">Pajak &amp; Legalitas</div>
                  {(
                    [
                      { key: 'npwp', label: 'NPWP Pribadi / Usaha' },
                      { key: 'nibSku', label: 'NIB / SKU / SIUP Aktif' },
                    ] as const
                  ).map((item) => {
                    const checked = docChecklist[item.key];
                    return (
                      <button
                        key={item.key}
                        type="button"
                        role="checkbox"
                        aria-checked={checked}
                        onClick={() => toggleDocItem(item.key)}
                        className="w-full flex items-center gap-2 text-left py-1 rounded-lg hover:bg-slate-50 transition-colors cursor-pointer"
                      >
                        <span
                          className={`w-4 h-4 rounded flex items-center justify-center border shrink-0 transition-colors ${
                            checked
                              ? 'bg-[#00875A] border-[#00875A] text-white'
                              : 'bg-white border-slate-300 text-transparent'
                          }`}
                        >
                          <Check className="w-3 h-3" strokeWidth={3} />
                        </span>
                        <span className={checked ? 'text-[#0E234E] font-semibold' : 'text-slate-600'}>
                          {item.label}
                        </span>
                      </button>
                    );
                  })}
                </div>

                <div
                  className={`sm:col-span-2 p-3 rounded-xl border flex items-center justify-between gap-2 text-left transition-colors ${
                    docChecklist.laporanKas
                      ? 'bg-emerald-50/70 border-emerald-200'
                      : 'bg-[#EFF6FF] border-[#BFDBFE]'
                  }`}
                >
                  <button
                    type="button"
                    role="checkbox"
                    aria-checked={docChecklist.laporanKas}
                    aria-disabled={!metrics.hasTransactions}
                    title={
                      metrics.hasTransactions
                        ? undefined
                        : 'Catat transaksi kas dulu sebelum menandai berkas ini siap'
                    }
                    onClick={() => {
                      if (!metrics.hasTransactions) return;
                      toggleDocItem('laporanKas');
                    }}
                    className={`flex items-center gap-2.5 min-w-0 text-left ${
                      metrics.hasTransactions ? 'cursor-pointer' : 'cursor-not-allowed opacity-80'
                    }`}
                  >
                    <span
                      className={`w-4 h-4 rounded flex items-center justify-center border shrink-0 transition-colors ${
                        docChecklist.laporanKas
                          ? 'bg-[#00875A] border-[#00875A] text-white'
                          : 'bg-white border-slate-300 text-transparent'
                      }`}
                    >
                      <Check className="w-3 h-3" strokeWidth={3} />
                    </span>
                    <span className="font-semibold text-[#0E234E] text-[11px] sm:text-xs">
                      Rekap Arus Kas Penghasilan UMKM (dari Kredika)
                    </span>
                  </button>
                  {docChecklist.laporanKas ? (
                    <span className="text-[11px] font-bold text-[#1E40AF] shrink-0 whitespace-nowrap">
                      Sudah Siap
                    </span>
                  ) : metrics.hasTransactions ? (
                    <span className="text-[11px] font-bold text-[#1E40AF] shrink-0 whitespace-nowrap">
                      Data Tersedia
                    </span>
                  ) : (
                    <button
                      type="button"
                      onClick={() => onNavigate('transaksi')}
                      className="text-[11px] font-bold text-[#1E40AF] hover:text-[#1E3A8A] hover:underline shrink-0 whitespace-nowrap cursor-pointer inline-flex items-center gap-1"
                    >
                      Catat Kas Dulu
                      <ArrowRight className="w-3 h-3" />
                    </button>
                  )}
                </div>
              </div>
            </div>
          </div>

          <div
            className={`lg:col-span-5 p-4 sm:p-5 rounded-2xl border flex flex-col justify-between gap-3.5 sm:gap-4 ${
              metrics.isKurEligible
                ? 'bg-[#EFF6FF] border-[#BFDBFE]'
                : 'bg-amber-50/75 border-amber-200'
            }`}
          >
            <div className="space-y-1.5">
              <div className="flex items-center justify-between gap-2 text-xs">
                <span
                  className={`font-bold ${
                    metrics.isKurEligible ? 'text-[#1E40AF]' : 'text-amber-900'
                  }`}
                >
                  Limit Plafon KUR Aktif
                </span>
                <span
                  className={`font-bold px-2 py-0.5 rounded-md whitespace-nowrap ${
                    metrics.isKurEligible
                      ? 'bg-emerald-100 text-[#00875A]'
                      : 'bg-rose-100 text-rose-700'
                  }`}
                >
                  {metrics.kurStatus}
                </span>
              </div>
              <div className="text-lg sm:text-xl font-extrabold text-[#0E234E] tabular-nums">
                {metrics.isKurEligible && metrics.maxPlafon > 0
                  ? formatIDR(metrics.maxPlafon)
                  : 'Rp 0 (Belum Layak)'}
              </div>
              <p className="text-[11px] sm:text-xs text-slate-600 leading-relaxed">
                {metrics.isKurEligible && metrics.maxPlafon > 0 ? (
                  <>
                    Suku bunga acuan <strong className="text-[#0E234E]">6% efektif p.a.</strong> (akad ke-1 sesuai Permenko No. 1/2026). Estimasi cicilan {formatIDR(metrics.estInstallment36)}/bln (tenor 36 bulan) dari rata-rata laba bersih {formatIDR(metrics.eligibleAvgNet)}/bln dan batas 3× omzet ({metrics.avgMonthsUsed} bln lengkap
                    {metrics.existingMonthlyDebt > 0
                      ? `; dikurangi estimasi beban utang aktif ${formatIDR(metrics.existingMonthlyDebt)}/bln`
                      : ''}
                    {metrics.avgExcludesPartialMonth
                      ? `; ${metrics.partialMonthTitle} baru tercatat sampai tanggal ${metrics.partialMonthDay} dari ${metrics.partialMonthDays} hari, jadi belum ikut dihitung`
                      : ''}
                    ).
                  </>
                ) : (
                  metrics.kurReasonMessage ||
                  'Belum memenuhi syarat KUR: Usaha harus memiliki catatan transaksi aktif minimal 3 bulan terakhir berturut-turut hingga bulan berjalan.'
                )}
              </p>
              {metrics.isKurEligible && metrics.maxPlafon > 0 && (
                <AgunanInfo plafon={metrics.maxPlafon} className="mt-2" />
              )}
            </div>
            <div
              className={`pt-3 border-t flex items-center justify-between gap-2 text-[11px] sm:text-xs ${
                metrics.isKurEligible ? 'border-[#BFDBFE]' : 'border-amber-200'
              }`}
            >
              <span className="text-[#0E234E] font-medium">
                {metrics.isKurEligible && metrics.maxPlafon > 0
                  ? `Kapasitas DSCR ${formatDec(metrics.dscrRatio, 1)}x`
                  : `Aktif Berurutan: ${metrics.consecutiveTrailingMonths}/3 Bln`}
              </span>
              <button
                type="button"
                onClick={() => onOpenSimulator('kur')}
                className="font-bold text-[#1E40AF] hover:underline cursor-pointer whitespace-nowrap"
              >
                Sesuaikan Simulasi →
              </button>
            </div>
          </div>
        </div>
      </section>

      {/* 4 Frame — 4 Langkah Cepat Hitung */}
      <section id="section-langkah" className="space-y-3 scroll-mt-20">
        <div>
          <div className="text-[11px] sm:text-xs font-semibold text-[#1E40AF]">Panduan Praktis</div>
          <h2 className="text-base sm:text-lg font-bold text-[#0E234E]">
            4 Langkah Cepat Hitung Kesehatan Kas &amp; Batas Pinjaman KUR
          </h2>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4 items-stretch">
          {[
            {
              step: '01',
              title: 'Hitung Omzet & Kas',
              desc: 'Catat pemasukan harian atau rekap bulanan dari semua cabang outlet secara rapi.',
              icon: FileText,
              iconBg: 'bg-blue-50 text-[#1E40AF]',
            },
            {
              step: '02',
              title: 'Hitung HPP & Margin',
              desc: 'Ukur biaya pokok bahan baku dan kemasan agar margin kotor tetap di atas 40%.',
              icon: Calculator,
              iconBg: 'bg-amber-50 text-amber-700',
            },
            {
              step: '03',
              title: 'Hitung Rasio Utang',
              desc: 'Pantau cicilan dan kewajiban supplier supaya beban tetap aman di bawah 30% omzet.',
              icon: ShieldCheck,
              iconBg: 'bg-indigo-50 text-indigo-700',
            },
            {
              step: '04',
              title: 'Hitung Simulasi KUR',
              desc: 'Tentukan batas pinjaman dan tenor angsuran paling ideal sebelum mengajukan ke bank.',
              icon: Landmark,
              iconBg: 'bg-emerald-50 text-[#00875A]',
            },
          ].map((card) => {
            const Icon = card.icon;
            return (
              <div
                key={card.step}
                className="bg-white/90 backdrop-blur-xs rounded-2xl p-3.5 sm:p-5 border border-slate-200/80 flex flex-col justify-start gap-2 sm:gap-2.5"
              >
                <div className="flex items-center justify-between mb-0.5 sm:mb-1">
                  <div className={`w-8 h-8 sm:w-9 sm:h-9 rounded-xl ${card.iconBg} flex items-center justify-center`}>
                    <Icon className="w-4 h-4" />
                  </div>
                  <span className="text-sm font-extrabold text-slate-300 tabular-nums">
                    {card.step}
                  </span>
                </div>
                <h3 className="text-sm font-bold text-[#0E234E]">{card.title}</h3>
                <p className="text-xs text-slate-600 leading-relaxed">{card.desc}</p>
              </div>
            );
          })}
        </div>
      </section>

      {/* FAQ Section */}
      <FaqSection
        id="section-bantuan"
        onOpenSimulator={onOpenSimulator}
        onSecondaryContact={() =>
          onShowToast('Layanan pendampingan UMKM Kredika tersedia melalui email layanankredika@gmail.com.')
        }
      />

      {/* Add Outlet Modal */}
      {showAddOutletModal && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#0E234E]/60 backdrop-blur-xs"
          role="dialog"
          aria-modal="true"
        >
          <form
            onSubmit={handleCreateOutlet}
            className="w-full max-w-md bg-white rounded-2xl shadow-[0_24px_60px_-15px_rgba(14,35,78,0.42)] border-0 overflow-hidden"
          >
            <div className="relative overflow-hidden px-5 py-3.5 bg-[linear-gradient(135deg,#0E234E_0%,#153370_55%,#1E40AF_100%)] text-white flex items-center justify-between gap-3">
              <AnimatedBlueBackdrop density="header" />
              <div className="relative z-10 flex items-center gap-2.5">
                <div className="w-8 h-8 rounded-lg bg-white/15 flex items-center justify-center text-[#93C5FD]">
                  <Store className="w-4 h-4" />
                </div>
                <h3 className="text-base font-bold">Tambah Outlet / Toko Baru</h3>
              </div>
              <button
                type="button"
                onClick={() => {
                  setOutletFormError(null);
                  setShowAddOutletModal(false);
                }}
                aria-label="Tutup modal tambah outlet"
                className="relative z-10 w-8 h-8 rounded-lg bg-white/10 hover:bg-white/20 text-white flex items-center justify-center cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-5 space-y-4">
              {outletFormError && (
                <div className="p-2.5 rounded-xl bg-rose-50 border border-rose-200 text-xs font-semibold text-rose-700">
                  {outletFormError}
                </div>
              )}
              <div className="space-y-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Nama Toko / Cabang *
                  </label>
                  <input
                    type="text"
                    required
                    placeholder="Contoh: Cabang 3 atau Toko Online Melati"
                    value={newOutletName}
                    onChange={(e) => {
                      setNewOutletName(e.target.value);
                      if (outletFormError) setOutletFormError(null);
                    }}
                    className="w-full h-10 px-3 rounded-xl bg-slate-50 border border-slate-200 text-sm focus:outline-none focus:ring-2 focus:ring-[#1E40AF]/25"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Bidang / Jenis Toko *
                  </label>
                  <select
                    value={newOutletCategory}
                    onChange={(e) => {
                      setNewOutletCategory(e.target.value);
                      if (outletFormError) setOutletFormError(null);
                    }}
                    className="w-full h-10 px-3 rounded-xl bg-slate-50 border border-slate-200 text-sm text-[#0E234E] focus:outline-none focus:ring-2 focus:ring-[#1E40AF]/25"
                  >
                    {BUSINESS_CATEGORIES.map((cat) => (
                      <option key={cat} value={cat}>
                        {cat}
                      </option>
                    ))}
                    <option value="Lainnya">Lainnya (Tulis Sendiri)</option>
                  </select>
                </div>
                {newOutletCategory === 'Lainnya' && (
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                      Tulis Jenis Toko Lainnya *
                    </label>
                    <input
                      type="text"
                      required
                      placeholder="Contoh: Laundry Kiloan, Fotokopi & ATK, Skincare..."
                      value={customOutletCategory}
                      onChange={(e) => {
                        setCustomOutletCategory(e.target.value);
                        if (outletFormError) setOutletFormError(null);
                      }}
                      className="w-full h-10 px-3 rounded-xl bg-slate-50 border border-slate-200 text-sm focus:outline-none focus:ring-2 focus:ring-[#1E40AF]/25"
                    />
                  </div>
                )}
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Lokasi / Alamat Lengkap Toko *
                  </label>
                  <input
                    type="text"
                    required
                    placeholder="Alamat lengkap: jalan, nomor, kelurahan, kota"
                    value={newOutletAddress}
                    onChange={(e) => {
                      setNewOutletAddress(e.target.value);
                      if (outletFormError) setOutletFormError(null);
                    }}
                    className="w-full h-10 px-3 rounded-xl bg-slate-50 border border-slate-200 text-sm focus:outline-none focus:ring-2 focus:ring-[#1E40AF]/25"
                  />
                  <p className="text-[11px] text-slate-500 mt-1">
                    Wajib diisi. Jika berjualan dari rumah, masukkan alamat lengkap rumah/tempat usaha Anda.
                  </p>
                </div>
              </div>
              <div className="flex items-center justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => {
                    setOutletFormError(null);
                    setShowAddOutletModal(false);
                  }}
                  className="px-4 py-2 rounded-lg text-sm font-semibold text-slate-600 hover:bg-slate-100 cursor-pointer"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 rounded-lg bg-[#1E40AF] hover:bg-[#1E3A8A] text-white text-sm font-semibold cursor-pointer"
                >
                  Simpan Toko
                </button>
              </div>
            </div>
          </form>
        </div>
      )}
      {/* Centered Modal: Detail Arus Kas Bulan Ini */}
      {showStrategyModal && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#0E234E]/60 backdrop-blur-xs"
          role="dialog"
          aria-modal="true"
          aria-label={`Arus Kas ${readiness.latestMonthTitle !== 'Belum Ada' ? readiness.latestMonthTitle : 'Bulan Ini'}`}
          onClick={() => setShowStrategyModal(false)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-xl bg-white rounded-2xl shadow-[0_24px_60px_-15px_rgba(14,35,78,0.42)] border-0 overflow-hidden"
          >
            <div className="relative overflow-hidden px-5 py-4 bg-[linear-gradient(135deg,#0E234E_0%,#153370_55%,#1E40AF_100%)] text-white flex items-start justify-between gap-3">
              <AnimatedBlueBackdrop density="header" />
              <div className="relative z-10 flex items-start gap-3">
                <div className="w-9 h-9 rounded-xl bg-white/15 flex items-center justify-center shrink-0 text-[#93C5FD]">
                  <Lightbulb className="w-5 h-5" />
                </div>
                <div>
                  <div className="text-[11px] font-semibold text-[#93C5FD] uppercase tracking-wider">
                    Rekomendasi Kas · {cashflowStrategy.scopeText}
                  </div>
                  <h3 className="text-base sm:text-lg font-bold leading-snug">
                    Arus Kas {readiness.latestMonthTitle !== 'Belum Ada' ? readiness.latestMonthTitle : 'Bulan Ini'}
                  </h3>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setShowStrategyModal(false)}
                aria-label="Tutup detail arus kas"
                className="relative z-10 w-8 h-8 rounded-lg bg-white/10 hover:bg-white/20 text-white flex items-center justify-center shrink-0 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-5 space-y-4 max-h-[75vh] overflow-y-auto">
              {/* Key Cashflow Snapshot */}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 text-xs">
                <div className="p-3 rounded-xl bg-[#EFF6FF] border border-[#DBEAFE]">
                  <span className="block text-[11px] text-slate-500">Penjualan Periode Ini</span>
                  <span className="text-sm font-extrabold text-[#0E234E] tabular-nums">
                    {formatIDR(metrics.omzet)}
                  </span>
                </div>
                <div className="p-3 rounded-xl bg-slate-50 border border-slate-200/80">
                  <span className="block text-[11px] text-slate-500">Sisa Utang Usaha</span>
                  <span className="text-sm font-extrabold text-orange-600 tabular-nums">
                    {formatIDR(cashflowStrategy.totalUtangAktif)}
                  </span>
                </div>
                <div className="p-3 rounded-xl bg-slate-50 border border-slate-200/80">
                  <span className="block text-[11px] text-slate-500">Piutang Menunggu Tagih</span>
                  <span className="text-sm font-extrabold text-[#00875A] tabular-nums">
                    {formatIDR(cashflowStrategy.totalPiutangAktif)}
                  </span>
                </div>
              </div>

              <div className="space-y-2.5">
                <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200/80 text-xs sm:text-sm text-[#0E234E] font-medium leading-relaxed">
                  {cashflowStrategy.primaryText}
                </div>
                <div className="p-3.5 rounded-xl bg-[#EFF6FF]/70 border border-[#BFDBFE] text-xs sm:text-sm text-slate-700 leading-relaxed">
                  {cashflowStrategy.tipText}
                </div>
              </div>

              {(cashflowStrategy.activePiutangItems.length > 0 ||
                cashflowStrategy.activeUtangItems.length > 0) && (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                  {cashflowStrategy.activePiutangItems.length > 0 && (
                    <div className="p-3 rounded-xl bg-white border border-slate-200 space-y-2">
                      <div className="font-bold text-[#0E234E]">
                        Faktur Piutang Prioritas
                      </div>
                      <ul className="space-y-1.5">
                        {cashflowStrategy.activePiutangItems.map((item) => (
                          <li key={item.id} className="flex items-center justify-between gap-2">
                            <span className="text-slate-600 truncate">
                              {item.customerName.split('(')[0].trim()}
                            </span>
                            <span className="font-bold text-[#00875A] tabular-nums shrink-0">
                              {formatIDR(item.remaining)}
                            </span>
                          </li>
                        ))}
                      </ul>
                    </div>
                  )}

                  {cashflowStrategy.activeUtangItems.length > 0 && (
                    <div className="p-3 rounded-xl bg-white border border-slate-200 space-y-2">
                      <div className="font-bold text-[#0E234E]">
                        Kewajiban Utang Terdekat
                      </div>
                      <ul className="space-y-1.5">
                        {cashflowStrategy.activeUtangItems.map((item) => (
                          <li key={item.id} className="flex items-center justify-between gap-2">
                            <span className="text-slate-600 truncate">
                              {item.creditorName}
                            </span>
                            <span className="font-bold text-orange-600 tabular-nums shrink-0">
                              {formatIDR(item.remaining)}
                            </span>
                          </li>
                        ))}
                      </ul>
                    </div>
                  )}
                </div>
              )}
            </div>

            <div className="px-5 py-3.5 bg-slate-50 border-t border-slate-200 flex flex-wrap items-center justify-between gap-2">
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => {
                    setShowStrategyModal(false);
                    onNavigate(cashflowStrategy.actionRoute);
                  }}
                  className="px-4 py-2 rounded-xl bg-[#1E40AF] hover:bg-[#1E3A8A] text-white text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
                >
                  <span>{cashflowStrategy.actionLabel}</span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setShowStrategyModal(false);
                    onOpenSimulator('kur');
                  }}
                  className="px-3.5 py-2 rounded-xl bg-white hover:bg-blue-50 border border-slate-200 text-[#0E234E] text-xs font-semibold cursor-pointer"
                >
                  Cek Simulasi KUR
                </button>
              </div>
              <button
                type="button"
                onClick={() => setShowStrategyModal(false)}
                className="px-3.5 py-2 rounded-xl text-xs font-semibold text-slate-600 hover:bg-slate-200/70 cursor-pointer"
              >
                Tutup
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Report Preview Modal (Lihat Laporan sebelum Unduh PDF/CSV) */}
      <ReportPreviewModal
        open={reportModalOpen}
        outlets={outlets}
        initialOutletId={selectedOutletId}
        booksByOutlet={booksByOutlet}
        periodSetupByOutlet={periodSetupByOutlet}
        allUtangList={allUtangList}
        allPiutangList={allPiutangList}
        userProfile={userProfile}
        onClose={() => setReportModalOpen(false)}
        onShowToast={onShowToast}
      />
    </div>
  );
};
