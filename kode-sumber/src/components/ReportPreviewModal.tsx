import React, { useEffect, useMemo, useState } from 'react';
import type { jsPDF as JsPDFType } from 'jspdf';
import type { CellHookData } from 'jspdf-autotable';
import {
  AlertTriangle,
  Building2,
  CheckSquare,
  Download,
  FileSpreadsheet,
  FileText,
  Lock,
  Square,
  Store,
  X,
} from 'lucide-react';
import {
  aggregateOutletBooks,
  bookHasData,
  createEmptyBookForYm,
  formatDueCountdownLabel,
  formatIDR,
  formatMonthTitleFromYm,
  getCurrentYearMonth,
  getMonthRange,
  getTrailingActiveStats,
  INDONESIAN_MONTHS,
  normalizeBookIdToYm,
  pruneBooksTo24Months,
  formatDec,
  getMonthProgress,
  getPiutangPaymentKind,
} from '../data/mockData';
import {
  MonthlyBook,
  Outlet,
  OutletId,
  PeriodSetupConfig,
  PiutangItem,
  PiutangReceipt,
  UserProfile,
  UtangItem,
} from '../types';
import { AnimatedBlueBackdrop } from './AnimatedBlueBackdrop';

interface ReportPreviewModalProps {
  open: boolean;
  outlets: Outlet[];
  initialOutletId: OutletId;
  booksByOutlet: Record<string, MonthlyBook[]>;
  periodSetupByOutlet: Record<string, PeriodSetupConfig | null | undefined>;
  allUtangList: UtangItem[];
  allPiutangList: PiutangItem[];
  allPiutangReceipts?: PiutangReceipt[];
  userProfile?: UserProfile;
  onClose: () => void;
  onShowToast: (message: string) => void;
}

type ReportRangeOption = 3 | 6 | 12 | 24;

const RANGE_OPTIONS: { id: ReportRangeOption; label: string }[] = [
  { id: 3, label: '3 Bulan Terakhir' },
  { id: 6, label: '6 Bulan Terakhir' },
  { id: 12, label: '12 Bulan Terakhir' },
  { id: 24, label: '24 Bulan Terakhir' },
];

function formatTodayIndonesian(): string {
  const now = new Date();
  return `${now.getDate()} ${INDONESIAN_MONTHS[now.getMonth()]} ${now.getFullYear()}`;
}

function buildLetterNumber(storeSlug: string): string {
  const now = new Date();
  const ym = `${now.getFullYear()}.${String(now.getMonth() + 1).padStart(2, '0')}`;
  const code = storeSlug.slice(0, 4).toUpperCase() || 'UMKM';
  return `01/${code}/LAP-KEU/${ym}`;
}

function getStoreCodeLetter(index: number): string {
  return `Toko ${String.fromCharCode(65 + (index % 26))}`;
}

interface ScopedSummary {
  scopedOutlets: Outlet[];
  outletCodeById: Map<string, string>;
  slicedBooks: MonthlyBook[];
  populatedMonthsCount: number;
  consecutiveTrailingMonths: number;
  hasStaleOrDisconnectedData: boolean;
  canPrintReport: boolean;
  currentMonthTitle: string;
  /** Judul bulan berjalan bila belum lengkap (masuk dalam rekap), selain itu null. */
  partialMonthTitle: string | null;
  partialNote: string | null;
  scopedUtang: UtangItem[];
  scopedPiutang: PiutangItem[];
  totalOmzet: number;
  totalHpp: number;
  totalOpex: number;
  totalAset: number;
  totalNet: number;
  netMargin: number;
  totalUtangPokok: number;
  totalUtangDibayar: number;
  totalUtangAktif: number;
  totalPiutangPokok: number;
  totalPiutangDibayar: number;
  totalPiutangAktif: number;
  perOutletStats: {
    storeCode: string;
    outlet: Outlet;
    populatedCount: number;
    consecutiveTrailingCount: number;
    omzet: number;
    hpp: number;
    opex: number;
    aset: number;
    net: number;
    utangAktif: number;
    piutangAktif: number;
    sharePct: number;
  }[];
}

function buildScopedSummary(
  targetOutlets: Outlet[],
  booksByOutlet: Record<string, MonthlyBook[]>,
  _periodSetupByOutlet: Record<string, PeriodSetupConfig | null | undefined>,
  allUtangList: UtangItem[],
  allPiutangList: PiutangItem[],
  rangeMonths: number
): ScopedSummary {
  const scopedOutlets = targetOutlets;
  const scopedIdSet = new Set<string>(scopedOutlets.map((o) => o.id));
  const outletCodeById = new Map<string, string>();
  scopedOutlets.forEach((o, idx) => {
    outletCodeById.set(o.id, getStoreCodeLetter(idx));
  });

  const currentYm = getCurrentYearMonth();
  const currentMonthTitle = formatMonthTitleFromYm(currentYm);
  const currentProgress = getMonthProgress(currentYm);
  const scopedBooksRecord: Record<string, MonthlyBook[]> = {};
  const rawScopedBooksRecord: Record<string, MonthlyBook[]> = {};
  for (const outlet of scopedOutlets) {
    const rawList = booksByOutlet[outlet.id] ?? [];
    rawScopedBooksRecord[outlet.id] = rawList;
    scopedBooksRecord[outlet.id] = pruneBooksTo24Months(rawList, currentYm);
  }

  const combinedBooks =
    scopedOutlets.length === 1
      ? (scopedBooksRecord[scopedOutlets[0].id] ?? [])
      : aggregateOutletBooks(scopedBooksRecord);

  const rawCombinedBooks =
    scopedOutlets.length === 1
      ? (rawScopedBooksRecord[scopedOutlets[0].id] ?? [])
      : aggregateOutletBooks(scopedBooksRecord);

  const trailingStats = getTrailingActiveStats(rawCombinedBooks, currentYm);
  const consecutiveTrailingMonths = trailingStats.consecutiveTrailingActiveMonths;
  const populatedMonthsCount = trailingStats.totalPopulatedMonths;
  const hasStaleOrDisconnectedData = trailingStats.hasStaleOrDisconnectedData;
  const canPrintReport = consecutiveTrailingMonths >= 3;

  const effectiveMonths =
    consecutiveTrailingMonths >= 3
      ? Math.min(Math.max(3, rangeMonths), consecutiveTrailingMonths)
      : Math.max(1, consecutiveTrailingMonths);

  const byYm = new Map<string, MonthlyBook>();
  for (const b of combinedBooks) {
    byYm.set(normalizeBookIdToYm(b.id), b);
  }

  // Strictly anchor printable report window to the current system month (never fallback to stale past periods)
  const targetYms = getMonthRange(currentYm, effectiveMonths);

  const slicedBooks: MonthlyBook[] = targetYms.map((ym, idx) => {
    const found = byYm.get(ym);
    if (found) {
      return {
        ...found,
        id: ym,
        monthTitle: formatMonthTitleFromYm(ym),
      };
    }
    return createEmptyBookForYm(ym, `BULAN KE-${idx + 1}`, idx === targetYms.length - 1);
  });

  const scopedUtang = allUtangList.filter((u) => scopedIdSet.has(u.outletId ?? 'tebet'));
  const scopedPiutang = allPiutangList.filter((p) => scopedIdSet.has(p.outletId ?? 'tebet'));

  const totalOmzet = slicedBooks.reduce((s, b) => s + b.omzet, 0);
  const totalHpp = slicedBooks.reduce((s, b) => s + b.hpp, 0);
  const totalOpex = slicedBooks.reduce((s, b) => s + b.opex, 0);
  const totalAset = slicedBooks.reduce((s, b) => s + (b.aset ?? 0), 0);
  const totalNet = totalOmzet - totalHpp - totalOpex;
  const netMargin = totalOmzet > 0 ? (totalNet / totalOmzet) * 100 : 0;

  const totalUtangPokok = scopedUtang.reduce((s, u) => s + u.totalAmount, 0);
  const totalUtangDibayar = scopedUtang.reduce((s, u) => s + u.paidAmount, 0);
  const totalUtangAktif = scopedUtang.reduce(
    (s, u) => s + Math.max(0, u.totalAmount - u.paidAmount),
    0
  );

  const totalPiutangPokok = scopedPiutang.reduce((s, p) => s + p.totalAmount, 0);
  const totalPiutangDibayar = scopedPiutang.reduce((s, p) => s + p.paidAmount, 0);
  const totalPiutangAktif = scopedPiutang.reduce(
    (s, p) => s + Math.max(0, p.totalAmount - p.paidAmount),
    0
  );

  const perOutletStats = scopedOutlets.map((outlet, idx) => {
    const oBooks = scopedBooksRecord[outlet.id] ?? [];
    const oTrailing = getTrailingActiveStats(rawScopedBooksRecord[outlet.id] ?? [], currentYm);
    const oMap = new Map<string, MonthlyBook>();
    for (const b of oBooks) {
      oMap.set(normalizeBookIdToYm(b.id), b);
    }
    let omzet = 0;
    let hpp = 0;
    let opex = 0;
    let aset = 0;
    for (const ym of targetYms) {
      const found = oMap.get(ym);
      if (found) {
        omzet += found.omzet;
        hpp += found.hpp;
        opex += found.opex;
        aset += found.aset ?? 0;
      }
    }
    const oUtang = allUtangList
      .filter((u) => (u.outletId ?? 'tebet') === outlet.id)
      .reduce((s, u) => s + Math.max(0, u.totalAmount - u.paidAmount), 0);
    const oPiutang = allPiutangList
      .filter((p) => (p.outletId ?? 'tebet') === outlet.id)
      .reduce((s, p) => s + Math.max(0, p.totalAmount - p.paidAmount), 0);

    return {
      storeCode: getStoreCodeLetter(idx),
      outlet,
      populatedCount: oBooks.filter((b) => bookHasData(b)).length,
      consecutiveTrailingCount: oTrailing.consecutiveTrailingActiveMonths,
      omzet,
      hpp,
      opex,
      aset,
      net: omzet - hpp - opex,
      utangAktif: oUtang,
      piutangAktif: oPiutang,
      sharePct: totalOmzet > 0 ? (omzet / totalOmzet) * 100 : 0,
    };
  });

  return {
    scopedOutlets,
    outletCodeById,
    slicedBooks,
    populatedMonthsCount,
    consecutiveTrailingMonths,
    hasStaleOrDisconnectedData,
    canPrintReport,
    currentMonthTitle,
    partialMonthTitle: currentProgress.isPartial ? currentMonthTitle : null,
    partialNote: currentProgress.isPartial
      ? `Catatan: ${currentMonthTitle} baru tercatat sampai tanggal ${currentProgress.dayOfMonth} dari ${currentProgress.daysInMonth} hari, sehingga data bulan tersebut belum lengkap satu bulan penuh.`
      : null,
    scopedUtang,
    scopedPiutang,
    totalOmzet,
    totalHpp,
    totalOpex,
    totalAset,
    totalNet,
    netMargin,
    totalUtangPokok,
    totalUtangDibayar,
    totalUtangAktif,
    totalPiutangPokok,
    totalPiutangDibayar,
    totalPiutangAktif,
    perOutletStats,
  };
}

function toCleanFileSegment(raw: string, fallback: string): string {
  const cleaned = raw
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-zA-Z0-9\s]+/g, ' ')
    .trim()
    .split(/\s+/)
    .filter(Boolean)
    .map((word) => word.charAt(0).toUpperCase() + word.slice(1))
    .join('_');
  return cleaned || fallback;
}

function buildReportDownloadFileName(params: {
  ownerName: string;
  businessName: string;
  singleOutletName?: string;
  outletCount: number;
  monthsCount: number;
  extension: 'pdf' | 'csv';
}): string {
  const { ownerName, businessName, singleOutletName, outletCount, monthsCount, extension } = params;
  const ownerSegment = toCleanFileSegment(ownerName, 'Pemilik_Usaha');

  let storeSegment: string;
  if (singleOutletName) {
    const cleanOutlet = toCleanFileSegment(singleOutletName, 'Toko');
    const startsWithStoreWord = /^(Toko|Cabang|Kios|Outlet|Warung|Kedai)/i.test(cleanOutlet);
    storeSegment = startsWithStoreWord ? cleanOutlet : `Toko_${cleanOutlet}`;
  } else {
    const hasCustomBiz = businessName.trim() !== '' && businessName !== 'Usaha UMKM';
    const bizSegment = hasCustomBiz ? toCleanFileSegment(businessName, 'Usaha') : 'Gabungan';
    storeSegment = `${bizSegment}_${outletCount}_Toko`;
  }

  return `Laporan_${ownerSegment}_${storeSegment}_${monthsCount}_Bulan_Kredika.${extension}`;
}

export const ReportPreviewModal: React.FC<ReportPreviewModalProps> = ({
  open,
  outlets,
  initialOutletId,
  booksByOutlet,
  periodSetupByOutlet,
  allUtangList,
  allPiutangList,
  allPiutangReceipts = [],
  userProfile,
  onClose,
  onShowToast,
}) => {
  const [filterOutletId, setFilterOutletId] = useState<OutletId>(initialOutletId || 'all');
  const [range, setRange] = useState<number>(3);
  const [rangeWarning, setRangeWarning] = useState<string | null>(null);
  const [showPdfStorePicker, setShowPdfStorePicker] = useState(false);
  const [selectedPdfOutletIds, setSelectedPdfOutletIds] = useState<string[]>([]);
  const [pdfPickerError, setPdfPickerError] = useState<string | null>(null);
  const [isGeneratingPdf, setIsGeneratingPdf] = useState(false);

  const previewTargetOutlets = useMemo(() => {
    if (filterOutletId === 'all') return outlets;
    const found = outlets.find((o) => o.id === filterOutletId);
    return found ? [found] : outlets;
  }, [filterOutletId, outlets]);

  const scopedTrailingMonthsCount = useMemo(() => {
    const currentYm = getCurrentYearMonth();
    const scopedBooksRecord: Record<string, MonthlyBook[]> = {};
    for (const o of previewTargetOutlets) {
      scopedBooksRecord[o.id] = booksByOutlet[o.id] ?? [];
    }
    const combinedBooks =
      previewTargetOutlets.length === 1
        ? (scopedBooksRecord[previewTargetOutlets[0].id] ?? [])
        : aggregateOutletBooks(scopedBooksRecord);
    return getTrailingActiveStats(combinedBooks, currentYm).consecutiveTrailingActiveMonths;
  }, [previewTargetOutlets, booksByOutlet]);

  useEffect(() => {
    if (!open) return;
    setFilterOutletId(initialOutletId || 'all');
    setRangeWarning(null);
    setShowPdfStorePicker(false);
    setPdfPickerError(null);
  }, [open, initialOutletId]);

  useEffect(() => {
    if (!open) return;
    if (scopedTrailingMonthsCount === 0) {
      setRange(1);
    } else if (scopedTrailingMonthsCount < 3) {
      setRange(scopedTrailingMonthsCount);
    } else {
      setRange((prev) => {
        if (prev > scopedTrailingMonthsCount || ![3, 6, 12, 24].includes(prev)) {
          return 3;
        }
        return prev;
      });
    }
    setRangeWarning(null);
  }, [open, scopedTrailingMonthsCount, filterOutletId]);

  const summary = useMemo(
    () =>
      buildScopedSummary(
        previewTargetOutlets,
        booksByOutlet,
        periodSetupByOutlet,
        allUtangList,
        allPiutangList,
        range
      ),
    [previewTargetOutlets, booksByOutlet, periodSetupByOutlet, allUtangList, allPiutangList, range]
  );

  if (!open) return null;

  const populatedMonthsCount = summary.populatedMonthsCount;
  const consecutiveTrailingMonths = summary.consecutiveTrailingMonths;
  const canPrintReport = summary.canPrintReport;
  const activeMonthsDisplayed = summary.slicedBooks.length;

  const reportLockReason = summary.hasStaleOrDisconnectedData && consecutiveTrailingMonths === 0
    ? `Laporan belum dapat dicetak atau diunduh: Catatan transaksi yang ada hanya berasal dari periode lama/terputus, sedangkan ${summary.currentMonthTitle} dan 3 bulan terakhir berturut-turut masih kosong.`
    : summary.hasStaleOrDisconnectedData
      ? `Laporan belum dapat dicetak atau diunduh: Minimal harus memiliki catatan transaksi aktif pada 3 bulan terakhir berturut-turut hingga ${summary.currentMonthTitle} (baru terpenuhi ${consecutiveTrailingMonths}/3 bulan; catatan lama yang terputus tidak dihitung).`
      : `Laporan belum dapat dicetak atau diunduh: Usaha minimal harus memiliki catatan transaksi aktif pada 3 bulan terakhir berturut-turut hingga ${summary.currentMonthTitle} (baru terpenuhi ${consecutiveTrailingMonths}/3 bulan).`;

  const handleSelectRange = (requestedMonths: ReportRangeOption) => {
    if (consecutiveTrailingMonths === 0) {
      setRangeWarning(reportLockReason);
      onShowToast(reportLockReason);
      return;
    }
    if (requestedMonths > consecutiveTrailingMonths) {
      const msg = `Tidak dapat menampilkan rekap ${requestedMonths} bulan terakhir karena data aktif berturut-turut hingga ${summary.currentMonthTitle} baru terpenuhi ${consecutiveTrailingMonths} bulan. Lengkapi pencatatan aktif berturut-turut hingga ${requestedMonths} bulan terlebih dahulu.`;
      setRangeWarning(msg);
      onShowToast(
        `Data aktif berturut-turut baru ${consecutiveTrailingMonths} bulan. Laporan ${requestedMonths} bulan belum tersedia.`
      );
      return;
    }
    setRangeWarning(null);
    setRange(requestedMonths);
  };

  const isMultiOutletPreview = summary.scopedOutlets.length > 1;
  const singlePreviewOutlet =
    summary.scopedOutlets.length === 1 ? summary.scopedOutlets[0] : null;

  const customBusinessName =
    userProfile?.businessName &&
    userProfile.businessName.trim() !== '' &&
    userProfile.businessName !== 'Toko Berkah Mandiri'
      ? userProfile.businessName.trim()
      : 'Usaha UMKM';

  const kopMainTitle = singlePreviewOutlet ? singlePreviewOutlet.name : customBusinessName;
  const kopSubTitle = singlePreviewOutlet
    ? `${customBusinessName} · ${summary.perOutletStats[0]?.storeCode ?? 'Toko A'}`
    : `Laporan Gabungan ${summary.scopedOutlets.length} Unit Toko`;

  const storeSummaryShort = singlePreviewOutlet
    ? `${summary.perOutletStats[0]?.storeCode ?? 'Toko A'} (${singlePreviewOutlet.name})`
    : summary.perOutletStats
        .map((st) => `${st.storeCode} (${st.outlet.shortName})`)
        .join(', ');

  const storeAddressLine = singlePreviewOutlet
    ? singlePreviewOutlet.address
    : summary.perOutletStats
        .map((st) => `${st.storeCode}: ${st.outlet.address}`)
        .join('  |  ');

  const storeSlug = (singlePreviewOutlet ? singlePreviewOutlet.shortName : 'Gabungan_Toko')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '_');

  const ownerName = userProfile?.fullName || 'Pemilik Usaha';
  const ownerNik = userProfile?.nik || '-';
  const ownerPhone = userProfile?.phone || '-';
  const ownerEmail = userProfile?.email || '-';
  const ownerCity = userProfile?.city?.trim() || '';
  const ownerCityPrefix = ownerCity ? `${ownerCity}, ` : '';
  const issuedDate = formatTodayIndonesian();
  const letterNo = buildLetterNumber(storeSlug);

  const periodRangeLabel =
    summary.slicedBooks.length > 0
      ? summary.slicedBooks.length === 1
        ? summary.slicedBooks[0].monthTitle
        : `${summary.slicedBooks[0].monthTitle} s.d. ${summary.slicedBooks[summary.slicedBooks.length - 1].monthTitle}`
      : 'Belum Ada Periode Terisi';

  const topOutletStat = isMultiOutletPreview
    ? [...summary.perOutletStats].sort((a, b) => b.omzet - a.omzet)[0]
    : summary.perOutletStats[0];

  const letterParagraph1 = isMultiOutletPreview
    ? `Bersama surat ini kami kirimkan laporan keuangan ${customBusinessName} yang mencakup ${summary.scopedOutlets.length} unit toko (${storeSummaryShort}) untuk periode ${periodRangeLabel} (${activeMonthsDisplayed} bulan${summary.partialMonthTitle ? `, termasuk ${summary.partialMonthTitle} yang belum penuh` : ''}). Dokumen ini disusun sebagai arsip pembukuan resmi usaha sekaligus kelengkapan administrasi perbankan maupun mitra kerja.`
    : `Bersama surat ini kami kirimkan laporan keuangan ${singlePreviewOutlet?.name ?? customBusinessName} (${summary.perOutletStats[0]?.storeCode ?? 'Toko A'}) yang beralamat di ${singlePreviewOutlet?.address ?? '-'} untuk periode ${periodRangeLabel} (${activeMonthsDisplayed} bulan${summary.partialMonthTitle ? `, termasuk ${summary.partialMonthTitle} yang belum penuh` : ''}). Dokumen ini disusun sebagai arsip pembukuan resmi sekaligus kelengkapan administrasi perbankan.`;

  const letterParagraph2 =
    `Selama periode tersebut, pembukuan mencatat total pemasukan sebesar ${formatIDR(summary.totalOmzet)} dengan laba bersih sebesar ${formatIDR(summary.totalNet)} (margin ${formatDec(summary.netMargin, 1)}%).` +
    (isMultiOutletPreview && topOutletStat && topOutletStat.omzet > 0
      ? ` Pemasukan tertinggi disumbang oleh ${topOutletStat.storeCode} (${topOutletStat.outlet.name}) sebesar ${formatIDR(topOutletStat.omzet)}.`
      : '') +
    ` Hingga surat ini diterbitkan, sisa utang usaha berjumlah ${formatIDR(summary.totalUtangAktif)} dan piutang pelanggan sebesar ${formatIDR(summary.totalPiutangAktif)}, dengan rincian lengkap pada tabel berikut.` +
    (summary.partialNote ? ` ${summary.partialNote}` : '');

  const csvSafe = (val: string | number) => {
    const str = String(val);
    if (str.includes(',') || str.includes('"') || str.includes('\n')) {
      return `"${str.replace(/"/g, '""')}"`;
    }
    return str;
  };

  const handleDownloadCsv = () => {
    if (!canPrintReport) {
      setRangeWarning(reportLockReason);
      onShowToast(reportLockReason);
      return;
    }

    const header = [
      'Periode Bulan',
      'Pemasukan (Rp)',
      'HPP (Rp)',
      'Operasional (Rp)',
      'Data Aset (Rp)',
      'Laba Bersih (Rp)',
    ];
    const rows = summary.slicedBooks.map((b) => [
      csvSafe(b.monthTitle),
      b.omzet,
      b.hpp,
      b.opex,
      b.aset ?? 0,
      b.omzet - b.hpp - b.opex,
    ]);
    rows.push([
      csvSafe(`TOTAL (${activeMonthsDisplayed} Bulan)`),
      summary.totalOmzet,
      summary.totalHpp,
      summary.totalOpex,
      summary.totalAset,
      summary.totalNet,
    ]);

    const outletRows = summary.perOutletStats.map((st) => [
      csvSafe(`${st.storeCode} - ${st.outlet.name}`),
      csvSafe(st.outlet.address),
      st.omzet,
      st.hpp,
      st.opex,
      st.net,
      st.utangAktif,
      st.piutangAktif,
    ]);

    const utangHeader = [
      'Toko',
      'Kreditur / Supplier',
      'No. Faktur',
      'Keterangan',
      'Total Utang (Rp)',
      'Sudah Dibayar (Rp)',
      'Sisa Utang (Rp)',
      'Jatuh Tempo',
      'Status',
    ];
    const utangRows = summary.scopedUtang.map((u) => {
      const sisa = Math.max(0, u.totalAmount - u.paidAmount);
      const dueMeta = formatDueCountdownLabel(u.dueDate, sisa === 0, 'utang');
      const code = summary.outletCodeById.get(u.outletId ?? 'tebet') ?? 'Toko A';
      const outletObj = outlets.find((o) => o.id === (u.outletId ?? 'tebet'));
      return [
        csvSafe(`${code} (${outletObj?.shortName ?? '-'})`),
        csvSafe(u.creditorName),
        csvSafe(u.invoiceNo),
        csvSafe(u.description),
        u.totalAmount,
        u.paidAmount,
        sisa,
        csvSafe(u.dueDate),
        csvSafe(sisa === 0 ? 'Lunas' : u.installmentNote || dueMeta.label),
      ];
    });

    const piutangHeader = [
      'Toko',
      'Pelanggan / Mitra',
      'No. Invoice',
      'Keterangan',
      'Total Tagihan (Rp)',
      'Sudah Dibayar (Rp)',
      'Sisa Piutang (Rp)',
      'Jatuh Tempo',
      'Status',
    ];
    const piutangRows = summary.scopedPiutang.map((p) => {
      const sisa = Math.max(0, p.totalAmount - p.paidAmount);
      const dueMeta = formatDueCountdownLabel(p.dueDate, sisa === 0, 'piutang');
      const code = summary.outletCodeById.get(p.outletId ?? 'tebet') ?? 'Toko A';
      const outletObj = outlets.find((o) => o.id === (p.outletId ?? 'tebet'));
      return [
        csvSafe(`${code} (${outletObj?.shortName ?? '-'})`),
        csvSafe(p.customerName),
        csvSafe(p.invoiceNo),
        csvSafe(p.description),
        p.totalAmount,
        p.paidAmount,
        sisa,
        csvSafe(p.dueDate),
        csvSafe(sisa === 0 ? 'Lunas' : dueMeta.label),
      ];
    });

    const csvContent =
      '\uFEFF' +
      [
        `LAPORAN REKAPITULASI PENJUALAN ARUS KAS & UTANG PIUTANG,${csvSafe(kopMainTitle)}`,
        `Nomor Surat,${csvSafe(letterNo)}`,
        `Rentang Rekap,${csvSafe(`${activeMonthsDisplayed} Bulan Terakhir (${periodRangeLabel})`)}`,
        ...(summary.partialNote ? [`Catatan,${csvSafe(summary.partialNote)}`] : []),
        `Tanggal Terbit,${csvSafe(issuedDate)}`,
        `Pemilik Usaha,${csvSafe(ownerName)}`,
        `Daftar Toko,${csvSafe(storeSummaryShort)}`,
        `Total Omzet,${summary.totalOmzet}`,
        `Total Laba Bersih,${summary.totalNet}`,
        `Total Sisa Utang,${summary.totalUtangAktif}`,
        `Total Sisa Piutang,${summary.totalPiutangAktif}`,
        '',
        'RINGKASAN PER TOKO',
        'Kode & Nama Toko,Alamat,Pemasukan (Rp),HPP (Rp),Operasional (Rp),Laba Bersih (Rp),Sisa Utang (Rp),Sisa Piutang (Rp)',
        ...outletRows.map((r) => r.join(',')),
        '',
        'REKAP PENJUALAN & ARUS KAS BULANAN',
        header.join(','),
        ...rows.map((r) => r.join(',')),
        '',
        'RINCIAN UTANG USAHA',
        utangHeader.join(','),
        ...utangRows.map((r) => r.join(',')),
        '',
        'RINCIAN PIUTANG PELANGGAN',
        piutangHeader.join(','),
        ...piutangRows.map((r) => r.join(',')),
        '',
        `Keterangan,${csvSafe('Transaksi ini dibantu oleh perhitungan Kredika.')}`,
      ].join('\n');

    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = buildReportDownloadFileName({
      ownerName,
      businessName: customBusinessName,
      singleOutletName: singlePreviewOutlet?.name,
      outletCount: summary.scopedOutlets.length,
      monthsCount: activeMonthsDisplayed,
      extension: 'csv',
    });
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);

    onShowToast(`Laporan CSV (${activeMonthsDisplayed} bulan terakhir) berhasil diunduh.`);
  };

  const openPdfStoreChecklist = () => {
    if (!canPrintReport) {
      setRangeWarning(reportLockReason);
      onShowToast(reportLockReason);
      return;
    }
    const defaultChecked =
      filterOutletId === 'all'
        ? outlets.map((o) => o.id)
        : outlets.some((o) => o.id === filterOutletId)
          ? [filterOutletId]
          : outlets.map((o) => o.id);
    setSelectedPdfOutletIds(defaultChecked);
    setPdfPickerError(null);
    setShowPdfStorePicker(true);
  };

  const togglePdfOutlet = (id: string) => {
    setPdfPickerError(null);
    setSelectedPdfOutletIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    );
  };

  const toggleSelectAllPdfOutlets = () => {
    setPdfPickerError(null);
    if (selectedPdfOutletIds.length === outlets.length) {
      setSelectedPdfOutletIds([]);
    } else {
      setSelectedPdfOutletIds(outlets.map((o) => o.id));
    }
  };

  const generateCombinedPdf = async (chosenOutlets: Outlet[]) => {
    if (chosenOutlets.length === 0) {
      setPdfPickerError('Pilih minimal 1 toko sebelum mengunduh laporan PDF.');
      return;
    }

    setIsGeneratingPdf(true);
    try {
      const pdfSummary = buildScopedSummary(
        chosenOutlets,
        booksByOutlet,
        periodSetupByOutlet,
        allUtangList,
        allPiutangList,
        range
      );

      if (!pdfSummary.canPrintReport) {
        setPdfPickerError(
          `Toko yang dipilih belum memenuhi syarat cetak laporan: Minimal harus memiliki catatan transaksi aktif pada 3 bulan terakhir berturut-turut hingga ${pdfSummary.currentMonthTitle} (saat ini baru terpenuhi ${pdfSummary.consecutiveTrailingMonths}/3 bulan).`
        );
        return;
      }

      const isMultiChosen = chosenOutlets.length > 1;
      const singleChosen = chosenOutlets.length === 1 ? chosenOutlets[0] : null;
      const pdfMonthsCount = pdfSummary.slicedBooks.length;

      const pdfKopTitle = singleChosen
        ? singleChosen.name.toUpperCase()
        : customBusinessName.toUpperCase();

      const pdfKopSub = singleChosen
        ? `${customBusinessName} · ${pdfSummary.perOutletStats[0]?.storeCode ?? 'Toko A'}`
        : `Laporan Konsolidasi ${chosenOutlets.length} Unit Toko`;

      const pdfStoreNamesList = pdfSummary.perOutletStats
        .map((st) => `${st.storeCode} (${st.outlet.name})`)
        .join(', ');

      const pdfStoreAddr = singleChosen
        ? singleChosen.address
        : pdfSummary.perOutletStats
            .map((st) => `${st.storeCode}: ${st.outlet.address}`)
            .join(' | ');

      const pdfSlug = (singleChosen ? singleChosen.shortName : `${chosenOutlets.length}_Toko`)
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, '_');

      const pdfLetterNo = buildLetterNumber(pdfSlug);
      const pdfPeriodLabel =
        pdfSummary.slicedBooks.length > 0
          ? pdfSummary.slicedBooks.length === 1
            ? pdfSummary.slicedBooks[0].monthTitle
            : `${pdfSummary.slicedBooks[0].monthTitle} s.d. ${pdfSummary.slicedBooks[pdfSummary.slicedBooks.length - 1].monthTitle}`
          : 'Periode Belum Dipilih';

      const topPdfOutlet = isMultiChosen
        ? [...pdfSummary.perOutletStats].sort((a, b) => b.omzet - a.omzet)[0]
        : pdfSummary.perOutletStats[0];

      const [
        { jsPDF },
        { default: autoTable },
        { drawKredikaPdfLogo },
        { drawJustifiedParagraph, registerPlusJakartaSansFont },
      ] = await Promise.all([
        import('jspdf'),
        import('jspdf-autotable'),
        import('../utils/kredikaGuidePdf'),
        import('../utils/pdfFonts'),
      ]);

      const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });
      const fontFamily = await registerPlusJakartaSansFont(doc);
      const pageWidth = doc.internal.pageSize.getWidth();
      const pageHeight = doc.internal.pageSize.getHeight();
      const margin = 16;
      const contentWidth = pageWidth - margin * 2;

      const fmtPdfDate = (iso: string) => {
        const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(iso);
        if (!m) return iso;
        const bln = ['Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun', 'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des'];
        return `${Number(m[3])} ${bln[Number(m[2]) - 1]} ${m[1]}`;
      };

      const getLastY = (fallback: number) => {
        const meta = doc as JsPDFType & { lastAutoTable?: { finalY: number } };
        return meta.lastAutoTable?.finalY ?? fallback;
      };

      const drawTotalTopRule = (hookData: {
        section: string;
        cell: { x: number; y: number; width: number };
      }) => {
        if (hookData.section === 'foot') {
          doc.setDrawColor(0, 0, 0);
          doc.setLineWidth(0.45);
          doc.line(
            hookData.cell.x,
            hookData.cell.y,
            hookData.cell.x + hookData.cell.width,
            hookData.cell.y
          );
        }
      };

      const fitCurrencyCell = (
        hookData: CellHookData,
        colWidths: Record<number, number>
      ) => {
        if (hookData.section !== 'body' && hookData.section !== 'foot') return;
        const colW = colWidths[hookData.column.index];
        if (!colW) return;
        const lines = hookData.cell.text;
        if (!lines || lines.length === 0) return;
        if (!lines.some((l) => /^-?Rp\s/.test(l.trim()))) return;

        const pad = hookData.cell.styles.cellPadding;
        const hPad =
          typeof pad === 'number'
            ? pad * 2
            : Array.isArray(pad)
              ? (pad[1] ?? pad[0] ?? 1.5) + (pad[3] ?? pad[1] ?? pad[0] ?? 1.5)
              : (pad?.left ?? 1.5) + (pad?.right ?? 1.5);
        const availWidth = Math.max(8, colW - hPad - 0.6);

        const rawStyle = hookData.cell.styles.fontStyle;
        const safeStyle =
          rawStyle === 'bold' || rawStyle === 'italic' || rawStyle === 'bolditalic'
            ? rawStyle
            : 'normal';

        const size = hookData.cell.styles.fontSize || 7.5;
        doc.setFont(fontFamily, safeStyle);
        doc.setFontSize(size);

        const longestWidth = Math.max(...lines.map((l) => doc.getTextWidth(l)));
        if (longestWidth > availWidth) {
          const scaled = Math.floor(((size * availWidth) / longestWidth) * 10) / 10;
          hookData.cell.styles.fontSize = Math.max(5.2, scaled);
        }
      };

      const blueHeadStyles = {
        font: fontFamily,
        fillColor: [255, 255, 255] as [number, number, number],
        textColor: [0, 0, 0] as [number, number, number],
        fontStyle: 'bold' as const,
        lineColor: [0, 0, 0] as [number, number, number],
        lineWidth: 0.25,
      };

      type StyledLine =
        | { kind: 'inline'; boldText: string; greyText: string }
        | { kind: 'bold'; text: string }
        | { kind: 'grey'; text: string };

      const getCellPaddingBox = (cell: CellHookData['cell']) => {
        const pad = cell.styles.cellPadding;
        if (typeof pad === 'number') {
          return { top: pad, right: pad, bottom: pad, left: pad };
        }
        if (Array.isArray(pad)) {
          return {
            top: pad[0] ?? 2,
            right: pad[1] ?? pad[0] ?? 2,
            bottom: pad[2] ?? pad[0] ?? 2,
            left: pad[3] ?? pad[1] ?? pad[0] ?? 2,
          };
        }
        return {
          top: pad?.top ?? 2,
          right: pad?.right ?? 2,
          bottom: pad?.bottom ?? 2,
          left: pad?.left ?? 2,
        };
      };

      const buildStyledStoreLines = (
        entries: Array<{ boldText: string; greyText: string }>,
        availWidth: number,
        fontSize: number
      ): StyledLine[] => {
        const result: StyledLine[] = [];
        for (const entry of entries) {
          doc.setFontSize(fontSize);
          doc.setFont(fontFamily, 'bold');
          const boldW = doc.getTextWidth(entry.boldText);
          doc.setFont(fontFamily, 'normal');
          const spaceW = doc.getTextWidth(' ');
          const greyW = doc.getTextWidth(entry.greyText);

          if (boldW + spaceW + greyW <= availWidth) {
            result.push({ kind: 'inline', boldText: entry.boldText, greyText: entry.greyText });
          } else {
            doc.setFont(fontFamily, 'bold');
            const boldWrapped = doc.splitTextToSize(entry.boldText, availWidth) as string[];
            for (const bLine of boldWrapped) {
              result.push({ kind: 'bold', text: bLine });
            }
            doc.setFont(fontFamily, 'normal');
            const greyWrapped = doc.splitTextToSize(entry.greyText, availWidth) as string[];
            for (const gLine of greyWrapped) {
              result.push({ kind: 'grey', text: gLine });
            }
          }
        }
        return result;
      };

      const drawStyledLinesInCell = (cell: CellHookData['cell'], lines: StyledLine[], fontSize: number) => {
        if (lines.length === 0) return;
        const pad = getCellPaddingBox(cell);
        const fontPtToMm = fontSize / doc.internal.scaleFactor;
        const lineHeight = fontPtToMm * 1.24;
        let y = cell.y + pad.top + fontPtToMm * 0.85;
        const x = cell.x + pad.left;

        doc.setFontSize(fontSize);
        for (const line of lines) {
          if (line.kind === 'inline') {
            doc.setFont(fontFamily, 'bold');
            doc.setTextColor(14, 35, 78);
            doc.text(line.boldText, x, y);
            const offsetX = doc.getTextWidth(`${line.boldText} `);
            doc.setFont(fontFamily, 'normal');
            doc.setTextColor(100, 116, 139);
            doc.text(line.greyText, x + offsetX, y);
          } else if (line.kind === 'bold') {
            doc.setFont(fontFamily, 'bold');
            doc.setTextColor(14, 35, 78);
            doc.text(line.text, x, y);
          } else {
            doc.setFont(fontFamily, 'normal');
            doc.setTextColor(100, 116, 139);
            doc.text(line.text, x, y);
          }
          y += lineHeight;
        }
      };

      // --- KOP SURAT RESMI ---
      doc.setTextColor(15, 39, 74);
      doc.setFont(fontFamily, 'bold');
      doc.setFontSize(14);
      doc.text(pdfKopTitle, pageWidth / 2, 16, { align: 'center' });

      doc.setFont(fontFamily, 'bold');
      doc.setFontSize(8.8);
      doc.setTextColor(51, 65, 85);
      doc.text(pdfKopSub, pageWidth / 2, 21, { align: 'center' });

      doc.setFont(fontFamily, 'normal');
      doc.setFontSize(8.2);
      doc.setTextColor(71, 85, 105);
      const addrLines = doc.splitTextToSize(
        `${pdfStoreAddr} | Telp: ${ownerPhone} · Email: ${ownerEmail}`,
        contentWidth - 8
      ) as string[];
      doc.text(addrLines.slice(0, 2), pageWidth / 2, 25.5, { align: 'center' });

      const lineY = 25.5 + addrLines.slice(0, 2).length * 4 + 1.5;
      doc.setDrawColor(15, 39, 74);
      doc.setLineWidth(0.8);
      doc.line(margin, lineY, pageWidth - margin, lineY);
      doc.setDrawColor(148, 163, 184);
      doc.setLineWidth(0.25);
      doc.line(margin, lineY + 1.2, pageWidth - margin, lineY + 1.2);

      // --- NOMOR, LAMPIRAN, PERIHAL & TANGGAL ---
      let cursorY = lineY + 8;
      doc.setFont(fontFamily, 'normal');
      doc.setFontSize(9);
      doc.setTextColor(30, 41, 59);
      doc.text(`Nomor     : ${pdfLetterNo}`, margin, cursorY);
      doc.text(`${ownerCityPrefix}${issuedDate}`, pageWidth - margin, cursorY, { align: 'right' });
      cursorY += 4.8;
      doc.text('Lampiran  : 1 (Satu) Berkas Laporan Keuangan', margin, cursorY);
      cursorY += 4.8;
      doc.setFont(fontFamily, 'bold');
      doc.setTextColor(15, 39, 74);
      doc.text(
        `Perihal     : Laporan Keuangan Usaha (${pdfMonthsCount} Bulan Terakhir)`,
        margin,
        cursorY
      );

      // --- KEPADA YTH ---
      cursorY += 8;
      doc.setFont(fontFamily, 'normal');
      doc.setFontSize(9);
      doc.setTextColor(30, 41, 59);
      doc.text('Kepada Yth.', margin, cursorY);
      cursorY += 4.5;
      doc.setFont(fontFamily, 'bold');
      doc.setTextColor(15, 39, 74);
      doc.text('Bapak/Ibu Pimpinan Bank / Mitra Usaha Terkait', margin, cursorY);
      cursorY += 4.5;
      doc.setFont(fontFamily, 'normal');
      doc.setTextColor(30, 41, 59);
      doc.text('di Tempat', margin, cursorY);

      // --- JUDUL SURAT ---
      cursorY += 8.5;
      doc.setFont(fontFamily, 'bold');
      doc.setFontSize(10.5);
      doc.setTextColor(15, 39, 74);
      doc.text(
        'LAPORAN REKAPITULASI PENJUALAN, ARUS KAS & UTANG PIUTANG',
        pageWidth / 2,
        cursorY,
        { align: 'center' }
      );
      cursorY += 7;

      // --- PARAGRAF SURAT (RATA KANAN KIRI) ---
      doc.setFont(fontFamily, 'bold');
      doc.setFontSize(9);
      doc.setTextColor(15, 39, 74);
      doc.text('Dengan hormat,', margin, cursorY);
      cursorY += 5;

      doc.setFont(fontFamily, 'normal');
      doc.setFontSize(9);
      doc.setTextColor(30, 41, 59);
      const p1 = isMultiChosen
        ? `Bersama surat ini kami kirimkan laporan keuangan ${customBusinessName} yang mencakup ${chosenOutlets.length} unit toko (${pdfStoreNamesList}) untuk periode ${pdfPeriodLabel} (${pdfMonthsCount} bulan${pdfSummary.partialMonthTitle ? `, termasuk ${pdfSummary.partialMonthTitle} yang belum penuh` : ''}). Dokumen ini disusun sebagai arsip pembukuan resmi usaha sekaligus kelengkapan administrasi perbankan maupun mitra kerja.`
        : `Bersama surat ini kami kirimkan laporan keuangan ${singleChosen?.name ?? customBusinessName} (${pdfSummary.perOutletStats[0]?.storeCode ?? 'Toko A'}) yang beralamat di ${singleChosen?.address ?? '-'} untuk periode ${pdfPeriodLabel} (${pdfMonthsCount} bulan${pdfSummary.partialMonthTitle ? `, termasuk ${pdfSummary.partialMonthTitle} yang belum penuh` : ''}). Dokumen ini disusun sebagai arsip pembukuan resmi sekaligus kelengkapan administrasi perbankan.`;
      cursorY = drawJustifiedParagraph(doc, p1, margin, cursorY, contentWidth, 4.4) + 2.8;

      const p2 =
        `Selama periode tersebut, pembukuan mencatat total pemasukan sebesar ${formatIDR(pdfSummary.totalOmzet)} dengan laba bersih sebesar ${formatIDR(pdfSummary.totalNet)} (margin ${formatDec(pdfSummary.netMargin, 1)}%).` +
        (isMultiChosen && topPdfOutlet && topPdfOutlet.omzet > 0
          ? ` Pemasukan tertinggi disumbang oleh ${topPdfOutlet.storeCode} (${topPdfOutlet.outlet.name}) sebesar ${formatIDR(topPdfOutlet.omzet)}.`
          : '') +
        ` Hingga surat ini diterbitkan, sisa utang usaha berjumlah ${formatIDR(pdfSummary.totalUtangAktif)} dan piutang pelanggan sebesar ${formatIDR(pdfSummary.totalPiutangAktif)}, dengan rincian lengkap pada tabel berikut.` +
        (pdfSummary.partialNote ? ` ${pdfSummary.partialNote}` : '');
      cursorY = drawJustifiedParagraph(doc, p2, margin, cursorY, contentWidth, 4.4) + 4.5;

      // --- IDENTITAS PEMILIK & UNIT TOKO (HEADER BIRU GELAP, BARIS PUTIH BERSIH) ---
      let identityStoreLines: StyledLine[] = [];
      autoTable(doc, {
        rowPageBreak: 'avoid',
        startY: cursorY,
        margin: { left: margin, right: margin },
        tableWidth: contentWidth,
        theme: 'grid',
        styles: {
          font: fontFamily,
          fontSize: 8.2,
          cellPadding: 2.2,
          fillColor: [255, 255, 255],
          textColor: [15, 23, 42],
          lineColor: [0, 0, 0],
          lineWidth: 0.25,
        },
        headStyles: blueHeadStyles,
        bodyStyles: {
          fillColor: [255, 255, 255],
        },
        didParseCell: (hookData) => {
          if (hookData.section === 'body' && hookData.row.index === 2 && hookData.column.index === 1) {
            const availW = Math.max(20, contentWidth - 52 - 4.8);
            identityStoreLines = buildStyledStoreLines(
              pdfSummary.perOutletStats.map((st) => ({
                boldText: `${st.storeCode} — ${st.outlet.name}`,
                greyText: `(${st.outlet.address})`,
              })),
              availW,
              8.2
            );
            hookData.cell.text = Array(Math.max(1, identityStoreLines.length)).fill(' ');
          }
        },
        didDrawCell: (hookData) => {
          if (hookData.section === 'body' && hookData.row.index === 2 && hookData.column.index === 1) {
            drawStyledLinesInCell(hookData.cell, identityStoreLines, 8.2);
          }
        },
        head: [['Identitas Penanggung Jawab & Cakupan Unit Toko', 'Keterangan']],
        body: [
          ['Nama Pemilik / NIK', `${ownerName} (NIK: ${ownerNik})`],
          ['Bidang Usaha / Periode', `${userProfile?.businessType || 'Makanan & Minuman'} · ${pdfPeriodLabel} (${pdfMonthsCount} Bulan)`],
          ['Unit Toko Tercakup', pdfSummary.perOutletStats.map((st) => `${st.storeCode} — ${st.outlet.name} (${st.outlet.address})`).join('\n')],
        ],
        columnStyles: {
          0: { cellWidth: 52, fontStyle: 'bold', textColor: [14, 35, 78] },
          1: { cellWidth: contentWidth - 52 },
        },
      });

      cursorY = getLastY(cursorY + 24) + 7;

      // --- TABEL I: RINGKASAN PER TOKO ---
      if (cursorY > pageHeight - 48) {
        doc.addPage();
        cursorY = 18;
      }
      doc.setFont(fontFamily, 'bold');
      doc.setFontSize(9.5);
      doc.setTextColor(14, 35, 78);
      doc.text(
        isMultiChosen
          ? `I. Ringkasan Kinerja per Toko (${chosenOutlets.length} Unit Toko)`
          : `I. Ringkasan Kinerja ${pdfSummary.perOutletStats[0]?.storeCode ?? 'Toko A'}`,
        margin,
        cursorY
      );

      const t1Widths: Record<number, number> = { 0: 42, 1: 26, 2: 25, 3: 25, 4: 26, 5: 34 };
      const t1StoreCellLayouts = new Map<number, StyledLine[]>();
      autoTable(doc, {
        rowPageBreak: 'avoid',
        startY: cursorY + 2.5,
        margin: { left: margin, right: margin },
        tableWidth: contentWidth,
        theme: 'grid',
        styles: {
          font: fontFamily,
          fontSize: 7.5,
          cellPadding: { top: 2.2, right: 1.5, bottom: 2.2, left: 1.5 },
          fillColor: [255, 255, 255],
          textColor: [15, 23, 42],
          lineColor: [0, 0, 0],
          lineWidth: 0.25,
        },
        headStyles: blueHeadStyles,
        bodyStyles: {
          fillColor: [255, 255, 255],
        },
        footStyles: {
          font: fontFamily,
          fillColor: [255, 255, 255],
          textColor: [0, 0, 0],
          lineColor: [0, 0, 0],
          lineWidth: 0.25,
          fontStyle: 'bold',
        },
        didParseCell: (hookData) => {
          fitCurrencyCell(hookData, t1Widths);
          if (hookData.section === 'body' && hookData.column.index === 0) {
            const st = pdfSummary.perOutletStats[hookData.row.index];
            if (st) {
              const availW = t1Widths[0] - 3.4;
              doc.setFontSize(7.5);
              doc.setFont(fontFamily, 'bold');
              const nameLines = (doc.splitTextToSize(`${st.storeCode} — ${st.outlet.name}`, availW) as string[]).map(
                (t) => ({ kind: 'bold' as const, text: t })
              );
              doc.setFont(fontFamily, 'normal');
              const addrLines = (doc.splitTextToSize(st.outlet.address, availW) as string[]).map(
                (t) => ({ kind: 'grey' as const, text: t })
              );
              const combined = [...nameLines, ...addrLines];
              t1StoreCellLayouts.set(hookData.row.index, combined);
              hookData.cell.text = Array(Math.max(1, combined.length)).fill(' ');
            }
          }
        },
        didDrawCell: (hookData) => {
          drawTotalTopRule(hookData);
          if (hookData.section === 'body' && hookData.column.index === 0) {
            const layout = t1StoreCellLayouts.get(hookData.row.index);
            if (layout) {
              drawStyledLinesInCell(hookData.cell, layout, 7.5);
            }
          }
        },
        head: [['Unit Toko & Lokasi', 'Pemasukan', 'HPP', 'Operasional', 'Laba Bersih', 'Utang / Piutang']],
        body: pdfSummary.perOutletStats.map((st) => [
          `${st.storeCode} — ${st.outlet.name}\n${st.outlet.address}`,
          formatIDR(st.omzet),
          formatIDR(st.hpp),
          formatIDR(st.opex),
          formatIDR(st.net),
          `${formatIDR(st.utangAktif)} /\n${formatIDR(st.piutangAktif)}`,
        ]),
        foot: isMultiChosen
          ? [
              [
                `Total Gabungan (${chosenOutlets.length} Toko)`,
                formatIDR(pdfSummary.totalOmzet),
                formatIDR(pdfSummary.totalHpp),
                formatIDR(pdfSummary.totalOpex),
                formatIDR(pdfSummary.totalNet),
                `${formatIDR(pdfSummary.totalUtangAktif)} /\n${formatIDR(pdfSummary.totalPiutangAktif)}`,
              ],
            ]
          : undefined,
        columnStyles: {
          0: { cellWidth: t1Widths[0] },
          1: { cellWidth: t1Widths[1], halign: 'right' },
          2: { cellWidth: t1Widths[2], halign: 'right' },
          3: { cellWidth: t1Widths[3], halign: 'right' },
          4: { cellWidth: t1Widths[4], halign: 'right', fontStyle: 'bold', textColor: [4, 120, 87] },
          5: { cellWidth: t1Widths[5], halign: 'right' },
        },
      });

      cursorY = getLastY(cursorY + 22) + 7;

      // --- TABEL II: ARUS KAS BULANAN ---
      if (cursorY > pageHeight - 50) {
        doc.addPage();
        cursorY = 18;
      }
      doc.setFont(fontFamily, 'bold');
      doc.setFontSize(9.5);
      doc.setTextColor(15, 39, 74);
      doc.text(`II. Rincian Penjualan & Arus Kas Bulanan (${pdfMonthsCount} Bulan)`, margin, cursorY);

      const t2Widths: Record<number, number> = { 0: 33, 1: 29, 2: 29, 3: 29, 4: 29, 5: 29 };
      autoTable(doc, {
        rowPageBreak: 'avoid',
        startY: cursorY + 2.5,
        margin: { left: margin, right: margin },
        tableWidth: contentWidth,
        theme: 'grid',
        styles: {
          font: fontFamily,
          fontSize: 7.8,
          cellPadding: { top: 2.2, right: 1.5, bottom: 2.2, left: 1.5 },
          fillColor: [255, 255, 255],
          textColor: [15, 23, 42],
          lineColor: [0, 0, 0],
          lineWidth: 0.25,
        },
        headStyles: blueHeadStyles,
        bodyStyles: {
          fillColor: [255, 255, 255],
        },
        footStyles: {
          font: fontFamily,
          fillColor: [255, 255, 255],
          textColor: [0, 0, 0],
          lineColor: [0, 0, 0],
          lineWidth: 0.25,
          fontStyle: 'bold',
        },
        didParseCell: (hookData) => fitCurrencyCell(hookData, t2Widths),
        didDrawCell: drawTotalTopRule,
        head: [['Bulan', 'Pemasukan', 'HPP', 'Operasional', 'Data Aset', 'Laba Bersih']],
        body: pdfSummary.slicedBooks.map((b) => [
          b.monthTitle,
          formatIDR(b.omzet),
          formatIDR(b.hpp),
          formatIDR(b.opex),
          formatIDR(b.aset ?? 0),
          formatIDR(b.omzet - b.hpp - b.opex),
        ]),
        foot: [
          [
            `Total (${pdfMonthsCount} Bulan)`,
            formatIDR(pdfSummary.totalOmzet),
            formatIDR(pdfSummary.totalHpp),
            formatIDR(pdfSummary.totalOpex),
            formatIDR(pdfSummary.totalAset),
            formatIDR(pdfSummary.totalNet),
          ],
        ],
        columnStyles: {
          0: { cellWidth: t2Widths[0] },
          1: { cellWidth: t2Widths[1], halign: 'right' },
          2: { cellWidth: t2Widths[2], halign: 'right' },
          3: { cellWidth: t2Widths[3], halign: 'right' },
          4: { cellWidth: t2Widths[4], halign: 'right' },
          5: { cellWidth: t2Widths[5], halign: 'right', fontStyle: 'bold', textColor: [4, 120, 87] },
        },
      });

      cursorY = getLastY(cursorY + 25) + 7;

      // --- TABEL III: UTANG USAHA ---
      if (cursorY > pageHeight - 45) {
        doc.addPage();
        cursorY = 18;
      }
      doc.setFont(fontFamily, 'bold');
      doc.setFontSize(9.5);
      doc.setTextColor(15, 39, 74);
      doc.text('III. Rincian Kewajiban Utang Usaha', margin, cursorY);

      const t3Widths: Record<number, number> = { 0: 21, 1: 31, 2: 25, 3: 26, 4: 24, 5: 26, 6: 25 };
      autoTable(doc, {
        rowPageBreak: 'avoid',
        startY: cursorY + 2.5,
        margin: { left: margin, right: margin },
        tableWidth: contentWidth,
        theme: 'grid',
        styles: {
          font: fontFamily,
          fontSize: 7.3,
          cellPadding: { top: 2, right: 1.4, bottom: 2, left: 1.4 },
          fillColor: [255, 255, 255],
          textColor: [15, 23, 42],
          lineColor: [0, 0, 0],
          lineWidth: 0.25,
        },
        headStyles: blueHeadStyles,
        bodyStyles: {
          fillColor: [255, 255, 255],
        },
        footStyles: {
          font: fontFamily,
          fillColor: [255, 255, 255],
          textColor: [0, 0, 0],
          lineColor: [0, 0, 0],
          lineWidth: 0.25,
          fontStyle: 'bold',
        },
        didParseCell: (hookData) => fitCurrencyCell(hookData, t3Widths),
        didDrawCell: drawTotalTopRule,
        head: [['Unit Toko', 'Kreditur & Faktur', 'Keterangan', 'Total Utang', 'Dibayar', 'Sisa Utang', 'Jatuh Tempo / Status']],
        body:
          pdfSummary.scopedUtang.length > 0
            ? pdfSummary.scopedUtang.map((u) => {
                const sisa = Math.max(0, u.totalAmount - u.paidAmount);
                const dueMeta = formatDueCountdownLabel(u.dueDate, sisa === 0, 'utang');
                const code = pdfSummary.outletCodeById.get(u.outletId ?? 'tebet') ?? 'Toko A';
                const outletObj = outlets.find((o) => o.id === (u.outletId ?? 'tebet'));
                return [
                  `${code}\n${outletObj?.shortName ?? '-'}`,
                  `${u.creditorName}\n${u.invoiceNo}`,
                  u.description,
                  formatIDR(u.totalAmount),
                  formatIDR(u.paidAmount),
                  formatIDR(sisa),
                  `${fmtPdfDate(u.dueDate)}\n${sisa === 0 ? u.installmentNote || 'Lunas' : u.installmentNote || dueMeta.label}`,
                ];
              })
            : [['-', 'Tidak ada catatan utang usaha', '-', '-', '-', '-', '-']],
        foot:
          pdfSummary.scopedUtang.length > 0
            ? [
                [
                  'Total Utang',
                  '-',
                  '-',
                  formatIDR(pdfSummary.totalUtangPokok),
                  formatIDR(pdfSummary.totalUtangDibayar),
                  formatIDR(pdfSummary.totalUtangAktif),
                  '-',
                ],
              ]
            : undefined,
        columnStyles: {
          0: { cellWidth: t3Widths[0] },
          1: { cellWidth: t3Widths[1] },
          2: { cellWidth: t3Widths[2] },
          3: { cellWidth: t3Widths[3], halign: 'right' },
          4: { cellWidth: t3Widths[4], halign: 'right' },
          5: { cellWidth: t3Widths[5], halign: 'right', fontStyle: 'bold', textColor: [194, 65, 12] },
          6: { cellWidth: t3Widths[6] },
        },
      });

      cursorY = getLastY(cursorY + 25) + 7;

      // --- TABEL IV: PIUTANG PELANGGAN ---
      if (cursorY > pageHeight - 45) {
        doc.addPage();
        cursorY = 18;
      }
      doc.setFont(fontFamily, 'bold');
      doc.setFontSize(9.5);
      doc.setTextColor(15, 39, 74);
      doc.text('IV. Rincian Piutang Pelanggan', margin, cursorY);

      const t4Widths: Record<number, number> = { 0: 21, 1: 31, 2: 25, 3: 26, 4: 24, 5: 26, 6: 25 };
      autoTable(doc, {
        rowPageBreak: 'avoid',
        startY: cursorY + 2.5,
        margin: { left: margin, right: margin },
        tableWidth: contentWidth,
        theme: 'grid',
        styles: {
          font: fontFamily,
          fontSize: 7.3,
          cellPadding: { top: 2, right: 1.4, bottom: 2, left: 1.4 },
          fillColor: [255, 255, 255],
          textColor: [15, 23, 42],
          lineColor: [0, 0, 0],
          lineWidth: 0.25,
        },
        headStyles: blueHeadStyles,
        bodyStyles: {
          fillColor: [255, 255, 255],
        },
        footStyles: {
          font: fontFamily,
          fillColor: [255, 255, 255],
          textColor: [0, 0, 0],
          lineColor: [0, 0, 0],
          lineWidth: 0.25,
          fontStyle: 'bold',
        },
        didParseCell: (hookData) => fitCurrencyCell(hookData, t4Widths),
        didDrawCell: drawTotalTopRule,
        head: [['Unit Toko', 'Pelanggan & Invoice', 'Keterangan', 'Total Tagihan', 'Dibayar', 'Sisa Piutang', 'Jatuh Tempo / Status']],
        body:
          pdfSummary.scopedPiutang.length > 0
            ? pdfSummary.scopedPiutang.map((p) => {
                const sisa = Math.max(0, p.totalAmount - p.paidAmount);
                const dueMeta = formatDueCountdownLabel(p.dueDate, sisa === 0, 'piutang');
                const payKind = getPiutangPaymentKind(p, allPiutangReceipts);
                const code = pdfSummary.outletCodeById.get(p.outletId ?? 'tebet') ?? 'Toko A';
                const outletObj = outlets.find((o) => o.id === (p.outletId ?? 'tebet'));
                return [
                  `${code}\n${outletObj?.shortName ?? '-'}`,
                  `${p.customerName}\n${p.invoiceNo}`,
                  p.description,
                  formatIDR(p.totalAmount),
                  formatIDR(p.paidAmount),
                  formatIDR(sisa),
                  `${fmtPdfDate(p.dueDate)}\n${sisa === 0 ? 'Lunas' : payKind === 'dp' ? `Baru DP (${dueMeta.label})` : payKind === 'cicilan' ? `Cicilan (${dueMeta.label})` : dueMeta.label}`,
                ];
              })
            : [['-', 'Tidak ada catatan piutang pelanggan', '-', '-', '-', '-', '-']],
        foot:
          pdfSummary.scopedPiutang.length > 0
            ? [
                [
                  'Total Piutang',
                  '-',
                  '-',
                  formatIDR(pdfSummary.totalPiutangPokok),
                  formatIDR(pdfSummary.totalPiutangDibayar),
                  formatIDR(pdfSummary.totalPiutangAktif),
                  '-',
                ],
              ]
            : undefined,
        columnStyles: {
          0: { cellWidth: t4Widths[0] },
          1: { cellWidth: t4Widths[1] },
          2: { cellWidth: t4Widths[2] },
          3: { cellWidth: t4Widths[3], halign: 'right' },
          4: { cellWidth: t4Widths[4], halign: 'right' },
          5: { cellWidth: t4Widths[5], halign: 'right', fontStyle: 'bold', textColor: [29, 78, 216] },
          6: { cellWidth: t4Widths[6] },
        },
      });

      cursorY = getLastY(cursorY + 25) + 9;

      // --- PENUTUP & TANDA TANGAN ---
      if (cursorY > pageHeight - 44) {
        doc.addPage();
        cursorY = 18;
      }

      doc.setFont(fontFamily, 'normal');
      doc.setFontSize(8.8);
      doc.setTextColor(30, 41, 59);
      cursorY =
        drawJustifiedParagraph(
          doc,
          'Demikian laporan keuangan ini kami sampaikan sesuai catatan pembukuan usaha yang tercatat hingga tanggal surat ini diterbitkan untuk digunakan sebagaimana mestinya. Atas perhatian dan kerja sama Bapak/Ibu, kami ucapkan terima kasih.',
          margin,
          cursorY,
          contentWidth,
          4.4
        ) + 6;

      const sigX = pageWidth - margin - 65;
      doc.setFont(fontFamily, 'normal');
      doc.setFontSize(8.8);
      doc.setTextColor(15, 39, 74);
      doc.text(`${ownerCityPrefix}${issuedDate}`, sigX, cursorY);
      doc.text('Hormat kami,', sigX, cursorY + 4.8);

      doc.setDrawColor(15, 39, 74);
      doc.setLineWidth(0.35);
      doc.line(sigX, cursorY + 21, pageWidth - margin, cursorY + 21);

      doc.setFont(fontFamily, 'bold');
      doc.text(ownerName, sigX, cursorY + 25.5);
      doc.setFont(fontFamily, 'normal');
      doc.setFontSize(8);
      doc.setTextColor(71, 85, 105);
      doc.text(singleChosen ? singleChosen.name : customBusinessName, sigX, cursorY + 29.5);

      const pageCount = doc.getNumberOfPages();
      for (let i = 1; i <= pageCount; i += 1) {
        doc.setPage(i);
        doc.setDrawColor(203, 213, 225);
        doc.setLineWidth(0.25);
        doc.line(margin, pageHeight - 14, pageWidth - margin, pageHeight - 14);

        drawKredikaPdfLogo(doc, margin, pageHeight - 11.4, 5.2);

        doc.setFont(fontFamily, 'italic');
        doc.setFontSize(7.5);
        doc.setTextColor(14, 35, 78);
        doc.text('Transaksi ini dibantu oleh perhitungan Kredika.', margin + 7, pageHeight - 8);

        doc.setFont(fontFamily, 'normal');
        doc.setTextColor(100, 116, 139);
        doc.text(`Halaman ${i} dari ${pageCount}`, pageWidth - margin, pageHeight - 8, {
          align: 'right',
        });
      }

      const pdfFileName = buildReportDownloadFileName({
        ownerName,
        businessName: customBusinessName,
        singleOutletName: singleChosen?.name,
        outletCount: chosenOutlets.length,
        monthsCount: pdfMonthsCount,
        extension: 'pdf',
      });
      doc.save(pdfFileName);
      setShowPdfStorePicker(false);
      onShowToast(
        `PDF Surat Laporan (${pdfMonthsCount} bulan) untuk ${chosenOutlets.length} toko berhasil diunduh.`
      );
    } finally {
      setIsGeneratingPdf(false);
    }
  };

  const selectedPdfOutlets = outlets.filter((o) => selectedPdfOutletIds.includes(o.id));
  const allOutletsChecked = outlets.length > 0 && selectedPdfOutletIds.length === outlets.length;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-2 sm:p-5 bg-[#0E234E]/60 backdrop-blur-xs overflow-y-auto"
      role="dialog"
      aria-modal="true"
      aria-labelledby="report-preview-title"
      onClick={onClose}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="relative w-full max-w-6xl max-h-[94vh] bg-white rounded-2xl shadow-[0_24px_60px_-15px_rgba(14,35,78,0.42)] border-0 overflow-hidden flex flex-col"
      >
        {/* Header Bar */}
        <div className="relative overflow-hidden px-4 sm:px-6 py-3 sm:py-3.5 bg-[#0E234E] text-white flex items-center justify-between gap-3 shrink-0">
          <AnimatedBlueBackdrop density="header" />
          <div className="relative z-10 flex items-center gap-3 min-w-0">
            <div className="w-9 h-9 rounded-lg bg-white/15 flex items-center justify-center text-[#93C5FD] shrink-0">
              <FileText className="w-4 h-4" />
            </div>
            <div className="min-w-0">
              <h2 id="report-preview-title" className="text-sm sm:text-base font-bold truncate">
                Surat Laporan Keuangan Usaha
              </h2>
              <p className="text-[11px] sm:text-xs text-blue-100/90 truncate">
                {storeSummaryShort} · Aktif berurutan: {consecutiveTrailingMonths} bln (total {populatedMonthsCount} bln)
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Tutup pratinjau laporan"
            className="relative z-10 w-8 h-8 rounded-lg bg-white/10 hover:bg-white/20 flex items-center justify-center cursor-pointer shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Document Controls Toolbar */}
        <div className="px-4 sm:px-6 py-3 bg-[#F8FAFF] border-b border-[#D8E3F4] space-y-2 shrink-0">
          <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-2.5 sm:gap-3">
            {/* Rentang Rekap */}
            <div className="flex flex-wrap items-center gap-1.5 sm:gap-2">
              <span className="text-xs font-bold text-[#0E234E] mr-1">
                Rentang Rekap ({consecutiveTrailingMonths} bln terakhir):
              </span>
              {consecutiveTrailingMonths > 0 && consecutiveTrailingMonths < 3 && (
                <button
                  type="button"
                  onClick={() => {
                    setRangeWarning(null);
                    setRange(consecutiveTrailingMonths);
                  }}
                  className={`px-2.5 sm:px-3 py-1.5 rounded-lg text-xs font-bold transition-colors cursor-pointer ${
                    range === consecutiveTrailingMonths
                      ? 'bg-[#0E234E] text-white shadow-xs'
                      : 'bg-white text-[#0E234E] border border-[#CBD8EC] hover:bg-slate-100'
                  }`}
                >
                  {consecutiveTrailingMonths} Bln Terkini
                </button>
              )}
              {RANGE_OPTIONS.map((opt) => {
                const isLocked = opt.id > consecutiveTrailingMonths;
                const isActive = !isLocked && range === opt.id;
                return (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => handleSelectRange(opt.id)}
                    className={`px-2.5 sm:px-3 py-1.5 rounded-lg text-xs font-bold inline-flex items-center gap-1.5 transition-colors cursor-pointer ${
                      isActive
                        ? 'bg-[#0E234E] text-white shadow-xs'
                        : isLocked
                          ? 'bg-slate-100 text-slate-400 border border-slate-200 hover:bg-amber-50 hover:text-amber-800 hover:border-amber-300'
                          : 'bg-white text-[#0E234E] border border-[#CBD8EC] hover:bg-slate-100'
                    }`}
                  >
                    {isLocked && <Lock className="w-3 h-3 shrink-0" />}
                    <span>{opt.label}</span>
                  </button>
                );
              })}
            </div>

            {/* Filter Toko */}
            <div className="flex flex-wrap sm:flex-nowrap items-center gap-2">
              <label
                htmlFor="report-store-filter"
                className="text-xs font-bold text-[#0E234E] inline-flex items-center gap-1.5 shrink-0"
              >
                <Store className="w-3.5 h-3.5 text-[#0E234E]" />
                <span>Filter Toko:</span>
              </label>
              <select
                id="report-store-filter"
                value={filterOutletId}
                onChange={(e) => setFilterOutletId(e.target.value as OutletId)}
                className="w-full sm:w-auto px-3 py-1.5 rounded-lg bg-white border border-[#CBD8EC] text-xs font-bold text-[#0E234E] focus:outline-none focus:ring-2 focus:ring-[#0E234E]/25 cursor-pointer"
              >
                <option value="all">Semua Toko ({outlets.length} Toko)</option>
                {outlets.map((o, idx) => (
                  <option key={o.id} value={o.id}>
                    {getStoreCodeLetter(idx)} — {o.name}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {!canPrintReport && (
            <div
              role="alert"
              className="flex items-start gap-2.5 px-3 py-2.5 rounded-lg bg-rose-50 border border-rose-200 text-rose-900 text-xs"
            >
              <Lock className="w-4 h-4 text-rose-600 shrink-0 mt-0.5" />
              <div className="space-y-0.5">
                <div className="font-bold text-rose-950">
                  Cetak &amp; Unduh Laporan Dikunci ({consecutiveTrailingMonths}/3 Bulan Aktif Berturut-turut)
                </div>
                <p className="font-medium leading-relaxed text-rose-800">{reportLockReason}</p>
              </div>
            </div>
          )}

          {rangeWarning && canPrintReport && (
            <div
              role="alert"
              className="flex items-start justify-between gap-2.5 px-3 py-2 rounded-lg bg-amber-50 border border-amber-200 text-amber-900 text-xs"
            >
              <div className="flex items-start gap-2">
                <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
                <span className="font-medium leading-relaxed">{rangeWarning}</span>
              </div>
              <button
                type="button"
                onClick={() => setRangeWarning(null)}
                aria-label="Tutup peringatan"
                className="text-amber-700 hover:text-amber-950 p-0.5 cursor-pointer shrink-0"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
          )}
        </div>

        {/* Formal A4 Document Workspace */}
        <div className="p-2.5 sm:p-8 overflow-y-auto flex-1 bg-slate-100">
          <article
            style={{ fontFamily: "'Plus Jakarta Sans', -apple-system, BlinkMacSystemFont, sans-serif" }}
            className="max-w-4xl mx-auto bg-white border border-slate-300 shadow-md overflow-hidden text-[#0F274A] text-[13px] sm:text-[13.5px] leading-relaxed"
          >
            <div className="px-4 sm:px-12 py-5 sm:py-10 space-y-5 sm:space-y-6">
              {/* KOP SURAT RESMI */}
              <header className="text-center space-y-1 pb-4 border-b-[3px] border-[#0F274A] relative">
                <h3 className="text-xl sm:text-2xl font-extrabold uppercase tracking-tight text-[#0F274A]">
                  {kopMainTitle}
                </h3>
                <div className="text-[13px] font-bold text-slate-700">{kopSubTitle}</div>
                <div className="text-[12px] text-slate-600 pt-0.5">{storeAddressLine}</div>
                <div className="text-[12px] font-medium text-slate-600">
                  Telp: {ownerPhone} · Email: {ownerEmail}
                </div>
                <div className="absolute left-0 right-0 -bottom-[5px] border-b border-slate-400" />
              </header>

              {/* NOMOR, LAMPIRAN, PERIHAL & TANGGAL */}
              <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3 pt-1 text-[13px]">
                <table className="border-collapse">
                  <tbody>
                    <tr>
                      <td className="pr-3 py-0.5 text-slate-600 w-24">Nomor</td>
                      <td className="pr-2 py-0.5">:</td>
                      <td className="py-0.5 font-bold text-[#0F274A]">{letterNo}</td>
                    </tr>
                    <tr>
                      <td className="pr-3 py-0.5 text-slate-600">Lampiran</td>
                      <td className="pr-2 py-0.5">:</td>
                      <td className="py-0.5">1 (Satu) Berkas Laporan Keuangan</td>
                    </tr>
                    <tr>
                      <td className="pr-3 py-0.5 text-slate-600">Perihal</td>
                      <td className="pr-2 py-0.5">:</td>
                      <td className="py-0.5 font-bold text-[#0F274A]">
                        Laporan Keuangan Usaha ({activeMonthsDisplayed} Bulan Terakhir)
                      </td>
                    </tr>
                  </tbody>
                </table>

                <div className="sm:text-right text-[#0F274A] whitespace-nowrap font-semibold">
                  {ownerCityPrefix}{issuedDate}
                </div>
              </div>

              {/* KEPADA & JUDUL SURAT */}
              <div className="space-y-4">
                <div className="text-[13px] text-slate-700 leading-snug">
                  <div>Kepada Yth.</div>
                  <div className="font-bold text-[#0F274A]">
                    Bapak/Ibu Pimpinan Bank / Mitra Usaha Terkait
                  </div>
                  <div>di Tempat</div>
                </div>

                <div className="text-center pt-1 pb-1">
                  <h4 className="text-[15px] sm:text-base font-extrabold uppercase tracking-wide text-[#0F274A]">
                    Laporan Rekapitulasi Penjualan, Arus Kas &amp; Utang Piutang
                  </h4>
                </div>
              </div>

              {/* ISI SURAT ALAMI & SINKRON (RATA KANAN KIRI) */}
              <div className="space-y-3 text-[13.5px] text-slate-800 leading-relaxed">
                <p className="font-semibold text-[#0F274A]">Dengan hormat,</p>
                <p className="text-justify">{letterParagraph1}</p>
                <p className="text-justify">{letterParagraph2}</p>
              </div>

              {/* IDENTITAS PEMILIK & UNIT TOKO (TABEL PUTIH BERSIH, GARIS HITAM) */}
              <div className="overflow-x-auto bg-white">
                <table className="w-full border-collapse bg-white text-[12.5px] border border-black [&_th]:border [&_th]:border-black [&_td]:border [&_td]:border-black">
                  <thead>
                    <tr className="bg-white text-black">
                      <th className="py-2 px-3 text-left font-bold w-48">
                        Identitas Penanggung Jawab &amp; Unit Toko
                      </th>
                      <th className="py-2 px-3 text-left font-bold">Keterangan</th>
                    </tr>
                  </thead>
                  <tbody className="bg-white">
                    <tr className="bg-white">
                      <td className="py-2 px-3 font-semibold text-[#0F274A]">Nama Pemilik / NIK</td>
                      <td className="py-2 px-3 text-slate-800">
                        <span className="font-bold text-[#0F274A]">{ownerName}</span> (NIK:{' '}
                        <span className="tabular-nums">{ownerNik}</span>)
                      </td>
                    </tr>
                    <tr className="bg-white">
                      <td className="py-2 px-3 font-semibold text-[#0F274A]">
                        Bidang Usaha / Periode
                      </td>
                      <td className="py-2 px-3 text-slate-800">
                        {userProfile?.businessType || 'Makanan & Minuman'} · {periodRangeLabel} (
                        {activeMonthsDisplayed} Bulan)
                      </td>
                    </tr>
                    <tr className="bg-white">
                      <td className="py-2 px-3 font-semibold text-[#0F274A] align-top">
                        Unit Toko Tercakup
                      </td>
                      <td className="py-2 px-3 text-slate-800 space-y-1">
                        {summary.perOutletStats.map((st) => (
                          <div key={st.outlet.id}>
                            <span className="font-bold text-[#0E234E]">
                              {st.storeCode} — {st.outlet.name}
                            </span>{' '}
                            <span className="text-slate-500 font-normal">({st.outlet.address})</span>
                          </div>
                        ))}
                      </td>
                    </tr>
                  </tbody>
                </table>
              </div>

              {/* BAGIAN I: RINGKASAN KINERJA PER TOKO */}
              <div className="space-y-2">
                <div className="font-extrabold text-[14px] text-[#0F274A]">
                  I. Ringkasan Kinerja per Toko ({summary.scopedOutlets.length} Unit Toko)
                </div>
                <div className="overflow-x-auto bg-white">
                  <table className="w-full border-collapse bg-white text-[12.5px] border border-black [&_th]:border [&_th]:border-black [&_td]:border [&_td]:border-black">
                    <thead>
                      <tr className="bg-white text-black">
                        <th className="py-2.5 px-3 text-left font-bold">Unit Toko &amp; Alamat</th>
                        <th className="py-2.5 px-3 text-right font-bold">Pemasukan</th>
                        <th className="py-2.5 px-3 text-right font-bold">HPP</th>
                        <th className="py-2.5 px-3 text-right font-bold">Operasional</th>
                        <th className="py-2.5 px-3 text-right font-bold">Laba Bersih</th>
                        <th className="py-2.5 px-3 text-right font-bold">Utang / Piutang</th>
                      </tr>
                    </thead>
                    <tbody className="bg-white">
                      {summary.perOutletStats.map((st) => (
                        <tr key={st.outlet.id} className="bg-white">
                          <td className="py-2.5 px-3">
                            <div className="font-bold text-[#0F274A]">
                              {st.storeCode} — {st.outlet.name}
                            </div>
                            <div className="text-[11.5px] text-slate-500">{st.outlet.address}</div>
                          </td>
                          <td className="py-2.5 px-3 text-right font-semibold text-[#0F274A] tabular-nums whitespace-nowrap">
                            {formatIDR(st.omzet)}
                          </td>
                          <td className="py-2.5 px-3 text-right text-slate-700 tabular-nums whitespace-nowrap">
                            {formatIDR(st.hpp)}
                          </td>
                          <td className="py-2.5 px-3 text-right text-slate-700 tabular-nums whitespace-nowrap">
                            {formatIDR(st.opex)}
                          </td>
                          <td
                            className={`py-2.5 px-3 text-right font-bold tabular-nums whitespace-nowrap ${
                              st.net >= 0 ? 'text-[#047857]' : 'text-rose-700'
                            }`}
                          >
                            {formatIDR(st.net)}
                          </td>
                          <td className="py-2.5 px-3 text-right tabular-nums whitespace-nowrap">
                            <span className={st.utangAktif > 0 ? 'text-[#C2410C] font-semibold' : 'text-slate-600'}>
                              {formatIDR(st.utangAktif)}
                            </span>{' '}
                            <span className="text-slate-400">/</span>{' '}
                            <span className={st.piutangAktif > 0 ? 'text-[#0E234E] font-semibold' : 'text-slate-600'}>
                              {formatIDR(st.piutangAktif)}
                            </span>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                    {isMultiOutletPreview && (
                      <tfoot>
                        <tr className="bg-white font-extrabold text-black border-t-2 border-black">
                          <td className="py-2.5 px-3">
                            Total Gabungan ({summary.scopedOutlets.length} Toko)
                          </td>
                          <td className="py-2.5 px-3 text-right tabular-nums whitespace-nowrap">
                            {formatIDR(summary.totalOmzet)}
                          </td>
                          <td className="py-2.5 px-3 text-right tabular-nums whitespace-nowrap">
                            {formatIDR(summary.totalHpp)}
                          </td>
                          <td className="py-2.5 px-3 text-right tabular-nums whitespace-nowrap">
                            {formatIDR(summary.totalOpex)}
                          </td>
                          <td className="py-2.5 px-3 text-right text-[#047857] tabular-nums whitespace-nowrap">
                            {formatIDR(summary.totalNet)}
                          </td>
                          <td className="py-2.5 px-3 text-right tabular-nums whitespace-nowrap">
                            {formatIDR(summary.totalUtangAktif)} / {formatIDR(summary.totalPiutangAktif)}
                          </td>
                        </tr>
                      </tfoot>
                    )}
                  </table>
                </div>
              </div>

              {/* BAGIAN II: RINCIAN BULANAN */}
              <div className="space-y-2">
                <div className="font-extrabold text-[14px] text-[#0F274A]">
                  II. Rincian Penjualan &amp; Arus Kas Bulanan ({activeMonthsDisplayed} Bulan)
                </div>
                <div className="overflow-x-auto bg-white">
                  <table className="w-full border-collapse bg-white text-[12.5px] border border-black [&_th]:border [&_th]:border-black [&_td]:border [&_td]:border-black">
                    <thead>
                      <tr className="bg-white text-black">
                        <th className="py-2.5 px-3 text-left font-bold">Bulan</th>
                        <th className="py-2.5 px-3 text-right font-bold">Pemasukan</th>
                        <th className="py-2.5 px-3 text-right font-bold">HPP</th>
                        <th className="py-2.5 px-3 text-right font-bold">Operasional</th>
                        <th className="py-2.5 px-3 text-right font-bold">Data Aset</th>
                        <th className="py-2.5 px-3 text-right font-bold">Laba Bersih</th>
                      </tr>
                    </thead>
                    <tbody className="bg-white">
                      {summary.slicedBooks.map((book) => {
                        const net = book.omzet - book.hpp - book.opex;
                        return (
                          <tr key={book.id} className="bg-white">
                            <td className="py-2 px-3 whitespace-nowrap font-bold text-[#0F274A]">
                              {book.monthTitle}
                            </td>
                            <td className="py-2 px-3 text-right font-semibold text-[#0F274A] tabular-nums whitespace-nowrap">
                              {formatIDR(book.omzet)}
                            </td>
                            <td className="py-2 px-3 text-right text-slate-700 tabular-nums whitespace-nowrap">
                              {formatIDR(book.hpp)}
                            </td>
                            <td className="py-2 px-3 text-right text-slate-700 tabular-nums whitespace-nowrap">
                              {formatIDR(book.opex)}
                            </td>
                            <td className="py-2 px-3 text-right text-slate-700 tabular-nums whitespace-nowrap">
                              {formatIDR(book.aset ?? 0)}
                            </td>
                            <td
                              className={`py-2 px-3 text-right font-bold tabular-nums whitespace-nowrap ${
                                net >= 0 ? 'text-[#047857]' : 'text-rose-700'
                              }`}
                            >
                              {formatIDR(net)}
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                    <tfoot>
                      <tr className="bg-white font-extrabold text-black border-t-2 border-black">
                        <td className="py-2.5 px-3">
                          Total ({activeMonthsDisplayed} Bulan)
                        </td>
                        <td className="py-2.5 px-3 text-right tabular-nums whitespace-nowrap">
                          {formatIDR(summary.totalOmzet)}
                        </td>
                        <td className="py-2.5 px-3 text-right tabular-nums whitespace-nowrap">
                          {formatIDR(summary.totalHpp)}
                        </td>
                        <td className="py-2.5 px-3 text-right tabular-nums whitespace-nowrap">
                          {formatIDR(summary.totalOpex)}
                        </td>
                        <td className="py-2.5 px-3 text-right tabular-nums whitespace-nowrap">
                          {formatIDR(summary.totalAset)}
                        </td>
                        <td className="py-2.5 px-3 text-right text-[#047857] tabular-nums whitespace-nowrap">
                          {formatIDR(summary.totalNet)}
                        </td>
                      </tr>
                    </tfoot>
                  </table>
                </div>
              </div>

              {/* BAGIAN III: UTANG USAHA */}
              <div className="space-y-2">
                <div className="font-extrabold text-[14px] text-[#0F274A]">
                  III. Rincian Kewajiban Utang Usaha
                </div>
                <div className="overflow-x-auto bg-white">
                  <table className="w-full border-collapse bg-white text-[12.5px] border border-black [&_th]:border [&_th]:border-black [&_td]:border [&_td]:border-black">
                    <thead>
                      <tr className="bg-white text-black">
                        <th className="py-2.5 px-3 text-left font-bold">Unit Toko</th>
                        <th className="py-2.5 px-3 text-left font-bold">Kreditur / Faktur</th>
                        <th className="py-2.5 px-3 text-left font-bold">Keterangan</th>
                        <th className="py-2.5 px-3 text-right font-bold">Total Utang</th>
                        <th className="py-2.5 px-3 text-right font-bold">Dibayar</th>
                        <th className="py-2.5 px-3 text-right font-bold">Sisa Utang</th>
                        <th className="py-2.5 px-3 text-left font-bold">Jatuh Tempo &amp; Status</th>
                      </tr>
                    </thead>
                    <tbody className="bg-white">
                      {summary.scopedUtang.length === 0 ? (
                        <tr className="bg-white">
                          <td
                            colSpan={7}
                            className="py-4 px-3 text-center text-slate-500"
                          >
                            Tidak ada catatan utang usaha pada unit toko ini.
                          </td>
                        </tr>
                      ) : (
                        summary.scopedUtang.map((u) => {
                          const sisa = Math.max(0, u.totalAmount - u.paidAmount);
                          const dueMeta = formatDueCountdownLabel(u.dueDate, sisa === 0, 'utang');
                          const code = summary.outletCodeById.get(u.outletId ?? 'tebet') ?? 'Toko A';
                          const outletObj = outlets.find((o) => o.id === (u.outletId ?? 'tebet'));
                          return (
                            <tr key={u.id} className="bg-white">
                              <td className="py-2 px-3 whitespace-nowrap">
                                <div className="font-bold text-[#0F274A]">{code}</div>
                                <div className="text-[11px] text-slate-600">
                                  {outletObj?.shortName ?? '-'}
                                </div>
                              </td>
                              <td className="py-2 px-3">
                                <div className="font-bold text-[#0F274A]">{u.creditorName}</div>
                                <div className="text-[11px] text-slate-500">{u.invoiceNo}</div>
                              </td>
                              <td className="py-2 px-3 text-slate-700">{u.description}</td>
                              <td className="py-2 px-3 text-right tabular-nums whitespace-nowrap">
                                {formatIDR(u.totalAmount)}
                              </td>
                              <td className="py-2 px-3 text-right tabular-nums whitespace-nowrap">
                                {formatIDR(u.paidAmount)}
                              </td>
                              <td
                                className={`py-2 px-3 text-right font-bold tabular-nums whitespace-nowrap ${
                                  sisa > 0 ? 'text-[#C2410C]' : 'text-[#047857]'
                                }`}
                              >
                                {formatIDR(sisa)}
                              </td>
                              <td className="py-2 px-3 text-[12px]">
                                <div className="font-semibold text-[#0F274A] whitespace-nowrap">
                                  {u.dueDate}
                                </div>
                                <div
                                  className={`font-semibold ${
                                    sisa === 0
                                      ? 'text-[#047857]'
                                      : dueMeta.isOverdue
                                        ? 'text-rose-700'
                                        : 'text-[#B45309]'
                                  }`}
                                >
                                  {sisa === 0
                                    ? u.installmentNote || 'Lunas'
                                    : u.installmentNote || dueMeta.label}
                                </div>
                              </td>
                            </tr>
                          );
                        })
                      )}
                    </tbody>
                    {summary.scopedUtang.length > 0 && (
                      <tfoot>
                        <tr className="bg-white font-extrabold text-black border-t-2 border-black">
                          <td colSpan={3} className="py-2.5 px-3">
                            Total Utang Usaha
                          </td>
                          <td className="py-2.5 px-3 text-right tabular-nums whitespace-nowrap">
                            {formatIDR(summary.totalUtangPokok)}
                          </td>
                          <td className="py-2.5 px-3 text-right tabular-nums whitespace-nowrap">
                            {formatIDR(summary.totalUtangDibayar)}
                          </td>
                          <td className="py-2.5 px-3 text-right text-[#C2410C] tabular-nums whitespace-nowrap">
                            {formatIDR(summary.totalUtangAktif)}
                          </td>
                          <td className="py-2.5 px-3" />
                        </tr>
                      </tfoot>
                    )}
                  </table>
                </div>
              </div>

              {/* BAGIAN IV: PIUTANG PELANGGAN */}
              <div className="space-y-2">
                <div className="font-extrabold text-[14px] text-[#0F274A]">
                  IV. Rincian Piutang Pelanggan
                </div>
                <div className="overflow-x-auto bg-white">
                  <table className="w-full border-collapse bg-white text-[12.5px] border border-black [&_th]:border [&_th]:border-black [&_td]:border [&_td]:border-black">
                    <thead>
                      <tr className="bg-white text-black">
                        <th className="py-2.5 px-3 text-left font-bold">Unit Toko</th>
                        <th className="py-2.5 px-3 text-left font-bold">Pelanggan / Invoice</th>
                        <th className="py-2.5 px-3 text-left font-bold">Keterangan</th>
                        <th className="py-2.5 px-3 text-right font-bold">Total Tagihan</th>
                        <th className="py-2.5 px-3 text-right font-bold">Dibayar</th>
                        <th className="py-2.5 px-3 text-right font-bold">Sisa Piutang</th>
                        <th className="py-2.5 px-3 text-left font-bold">Jatuh Tempo &amp; Status</th>
                      </tr>
                    </thead>
                    <tbody className="bg-white">
                      {summary.scopedPiutang.length === 0 ? (
                        <tr className="bg-white">
                          <td
                            colSpan={7}
                            className="py-4 px-3 text-center text-slate-500"
                          >
                            Tidak ada catatan piutang pelanggan pada unit toko ini.
                          </td>
                        </tr>
                      ) : (
                        summary.scopedPiutang.map((p) => {
                          const sisa = Math.max(0, p.totalAmount - p.paidAmount);
                          const dueMeta = formatDueCountdownLabel(p.dueDate, sisa === 0, 'piutang');
                          const code = summary.outletCodeById.get(p.outletId ?? 'tebet') ?? 'Toko A';
                          const outletObj = outlets.find((o) => o.id === (p.outletId ?? 'tebet'));
                          return (
                            <tr key={p.id} className="bg-white">
                              <td className="py-2 px-3 whitespace-nowrap">
                                <div className="font-bold text-[#0F274A]">{code}</div>
                                <div className="text-[11px] text-slate-600">
                                  {outletObj?.shortName ?? '-'}
                                </div>
                              </td>
                              <td className="py-2 px-3">
                                <div className="font-bold text-[#0F274A]">{p.customerName}</div>
                                <div className="text-[11px] text-slate-500">{p.invoiceNo}</div>
                              </td>
                              <td className="py-2 px-3 text-slate-700">{p.description}</td>
                              <td className="py-2 px-3 text-right tabular-nums whitespace-nowrap">
                                {formatIDR(p.totalAmount)}
                              </td>
                              <td className="py-2 px-3 text-right tabular-nums whitespace-nowrap">
                                {formatIDR(p.paidAmount)}
                              </td>
                              <td
                                className={`py-2 px-3 text-right font-bold tabular-nums whitespace-nowrap ${
                                  sisa > 0 ? 'text-[#0E234E]' : 'text-[#047857]'
                                }`}
                              >
                                {formatIDR(sisa)}
                              </td>
                              <td className="py-2 px-3 text-[12px]">
                                <div className="font-semibold text-[#0F274A] whitespace-nowrap">
                                  {p.dueDate}
                                </div>
                                <div
                                  className={`font-semibold ${
                                    sisa === 0
                                      ? 'text-[#047857]'
                                      : dueMeta.isOverdue
                                        ? 'text-rose-700'
                                        : 'text-[#0E234E]'
                                  }`}
                                >
                                  {sisa === 0
                                    ? 'Lunas'
                                    : getPiutangPaymentKind(p, allPiutangReceipts) === 'dp'
                                      ? `Baru DP · ${dueMeta.label}`
                                      : getPiutangPaymentKind(p, allPiutangReceipts) === 'cicilan'
                                        ? `Cicilan · ${dueMeta.label}`
                                        : dueMeta.label}
                                </div>
                              </td>
                            </tr>
                          );
                        })
                      )}
                    </tbody>
                    {summary.scopedPiutang.length > 0 && (
                      <tfoot>
                        <tr className="bg-white font-extrabold text-black border-t-2 border-black">
                          <td colSpan={3} className="py-2.5 px-3">
                            Total Piutang Pelanggan
                          </td>
                          <td className="py-2.5 px-3 text-right tabular-nums whitespace-nowrap">
                            {formatIDR(summary.totalPiutangPokok)}
                          </td>
                          <td className="py-2.5 px-3 text-right tabular-nums whitespace-nowrap">
                            {formatIDR(summary.totalPiutangDibayar)}
                          </td>
                          <td className="py-2.5 px-3 text-right text-[#0E234E] tabular-nums whitespace-nowrap">
                            {formatIDR(summary.totalPiutangAktif)}
                          </td>
                          <td className="py-2.5 px-3" />
                        </tr>
                      </tfoot>
                    )}
                  </table>
                </div>
              </div>

              {/* PENUTUP & BLOK TANDA TANGAN */}
              <div className="pt-2 space-y-6">
                <p className="text-[13.5px] text-slate-800 text-justify">
                  Demikian laporan keuangan ini kami sampaikan sesuai catatan pembukuan usaha yang tercatat hingga tanggal surat ini diterbitkan untuk digunakan sebagaimana mestinya. Atas perhatian dan kerja sama Bapak/Ibu, kami ucapkan terima kasih.
                </p>

                <div className="flex justify-end">
                  <div className="w-72 text-[13px] text-[#0F274A] space-y-1">
                    <div>
                      {ownerCityPrefix}{issuedDate}
                    </div>
                    <div className="font-medium">Hormat kami,</div>
                    <div className="h-14 border-b border-[#0F274A]" />
                    <div className="font-bold pt-1 text-[#0F274A]">{ownerName}</div>
                    <div className="text-[12px] font-medium text-slate-600">
                      {singlePreviewOutlet ? singlePreviewOutlet.name : customBusinessName}
                    </div>
                  </div>
                </div>
              </div>

              {/* KETERANGAN PENERBIT */}
              <footer className="mt-4 pt-3 border-t border-[#CBD8EC] flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-[11.5px]">
                <span className="inline-flex items-center gap-2 italic text-[#0E234E]">
                  <span
                    aria-hidden="true"
                    className="w-6 h-6 rounded-md bg-slate-100 border border-slate-200 inline-flex items-center justify-center shrink-0"
                  >
                    <svg className="w-4 h-4" viewBox="0 0 24 24" fill="none">
                      <path
                        d="M4.5 17L9.5 12L13.5 15.5L19.5 7.5"
                        stroke="#00A06F"
                        strokeWidth="2.4"
                        strokeLinecap="round"
                        strokeLinejoin="round"
                      />
                      <path
                        d="M15 7.5H19.5V12"
                        stroke="#0E234E"
                        strokeWidth="2.4"
                        strokeLinecap="round"
                        strokeLinejoin="round"
                      />
                    </svg>
                  </span>
                  <span>Transaksi ini dibantu oleh perhitungan Kredika.</span>
                </span>
                <span className="font-semibold text-slate-600">Kredika · {letterNo}</span>
              </footer>
            </div>
          </article>
        </div>

        {/* Footer Actions */}
        <div className="px-4 sm:px-6 py-3 sm:py-3.5 bg-[#F8FAFF] border-t border-[#D8E3F4] flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 shrink-0">
          <span
            title={`Menampilkan laporan ${activeMonthsDisplayed} bulan terakhir (${storeSummaryShort}).`}
            className="text-xs font-medium text-slate-600 min-w-0 flex-1 truncate"
          >
            {canPrintReport
              ? `Menampilkan laporan ${activeMonthsDisplayed} bulan terakhir (${storeSummaryShort}).`
              : `Pratinjau terbatas (${consecutiveTrailingMonths}/3 bln aktif berurutan) · Cetak dikunci`}
          </span>
          <div className="flex flex-wrap items-center justify-end gap-2 shrink-0 sm:ml-auto">
            <button
              type="button"
              onClick={onClose}
              className="px-3.5 sm:px-4 py-2 rounded-lg text-xs font-semibold text-slate-600 hover:bg-slate-200/70 cursor-pointer whitespace-nowrap shrink-0"
            >
              Tutup
            </button>
            <button
              type="button"
              onClick={handleDownloadCsv}
              disabled={!canPrintReport}
              className="px-3.5 sm:px-4 py-2 rounded-lg bg-white border border-[#CBD8EC] hover:bg-slate-100 disabled:opacity-50 disabled:cursor-not-allowed text-[#0E234E] text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap shrink-0"
            >
              <FileSpreadsheet className="w-4 h-4 text-[#00875A]" />
              <span>Unduh CSV</span>
            </button>
            <button
              type="button"
              onClick={openPdfStoreChecklist}
              disabled={isGeneratingPdf || !canPrintReport}
              className="px-3.5 sm:px-4 py-2 rounded-lg bg-[#0E234E] hover:bg-[#163573] disabled:opacity-50 disabled:cursor-not-allowed text-white text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer shadow-xs whitespace-nowrap shrink-0"
            >
              <Download className="w-4 h-4" />
              <span>{isGeneratingPdf ? 'Membuat PDF...' : 'Unduh Laporan PDF'}</span>
            </button>
          </div>
        </div>

        {/* Checklist Multi-Toko PDF Overlay Frame */}
        {showPdfStorePicker && (
          <div
            onClick={() => setShowPdfStorePicker(false)}
            className="fixed inset-0 z-60 flex items-center justify-center p-4 bg-[#0E234E]/65 backdrop-blur-xs"
            role="dialog"
            aria-modal="true"
            aria-labelledby="pdf-store-picker-title"
          >
            <div
              onClick={(e) => e.stopPropagation()}
              className="w-full max-w-lg max-h-[88vh] bg-white rounded-2xl shadow-[0_24px_60px_-15px_rgba(14,35,78,0.42)] border-0 overflow-hidden flex flex-col"
            >
              <div className="relative overflow-hidden px-5 py-4 bg-[#0E234E] text-white flex items-center justify-between gap-3 shrink-0">
                <AnimatedBlueBackdrop density="header" />
                <div className="relative z-10 flex items-center gap-2.5 min-w-0">
                  <div className="w-9 h-9 rounded-xl bg-white/15 flex items-center justify-center text-[#93C5FD] shrink-0">
                    <Building2 className="w-4 h-4" />
                  </div>
                  <div className="min-w-0">
                    <h3 id="pdf-store-picker-title" className="text-sm font-bold truncate">
                      Pilih Toko untuk Laporan PDF
                    </h3>
                    <p className="text-[11px] text-blue-100/85 truncate">
                      Centang satu, beberapa, atau semua toko dalam satu surat PDF.
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setShowPdfStorePicker(false)}
                  aria-label="Tutup pilihan toko PDF"
                  className="relative z-10 w-8 h-8 rounded-full bg-white/10 hover:bg-white/20 flex items-center justify-center cursor-pointer shrink-0"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <div className="p-5 overflow-y-auto space-y-3">
                <div className="flex items-center justify-between gap-2 pb-2 border-b border-slate-100">
                  <button
                    type="button"
                    onClick={toggleSelectAllPdfOutlets}
                    className="inline-flex items-center gap-2 text-xs font-bold text-[#0E234E] hover:text-[#163573] cursor-pointer"
                  >
                    {allOutletsChecked ? (
                      <CheckSquare className="w-4 h-4 text-[#0E234E]" />
                    ) : (
                      <Square className="w-4 h-4 text-slate-400" />
                    )}
                    <span>{allOutletsChecked ? 'Batalkan Pilih Semua' : 'Pilih Semua Toko'}</span>
                  </button>
                  <span className="text-[11px] font-semibold text-slate-500 tabular-nums">
                    {selectedPdfOutletIds.length} dari {outlets.length} toko dipilih
                  </span>
                </div>

                <div className="space-y-2">
                  {outlets.map((outletItem, idx) => {
                    const checked = selectedPdfOutletIds.includes(outletItem.id);
                    const oBooks = booksByOutlet[outletItem.id] ?? [];
                    const trailingOutletMonths = getTrailingActiveStats(
                      oBooks,
                      getCurrentYearMonth()
                    ).consecutiveTrailingActiveMonths;
                    const activeU = allUtangList.filter(
                      (u) =>
                        (u.outletId ?? 'tebet') === outletItem.id &&
                        u.totalAmount - u.paidAmount > 0
                    ).length;
                    const activeP = allPiutangList.filter(
                      (p) =>
                        (p.outletId ?? 'tebet') === outletItem.id &&
                        p.totalAmount - p.paidAmount > 0
                    ).length;

                    return (
                      <button
                        key={outletItem.id}
                        type="button"
                        onClick={() => togglePdfOutlet(outletItem.id)}
                        className={`w-full text-left p-3 rounded-xl border transition-all flex items-start gap-3 cursor-pointer ${
                          checked
                            ? 'bg-slate-100/90 border-[#0E234E]/45'
                            : 'bg-white border-slate-200 hover:bg-slate-50'
                        }`}
                      >
                        <span className="mt-0.5 shrink-0">
                          {checked ? (
                            <CheckSquare className="w-4 h-4 text-[#0E234E]" />
                          ) : (
                            <Square className="w-4 h-4 text-slate-400" />
                          )}
                        </span>
                        <div className="min-w-0 flex-1">
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <span className="text-xs font-bold text-[#0E234E] truncate">
                              {getStoreCodeLetter(idx)} — {outletItem.name}
                            </span>
                            <span
                              className={`text-[11px] font-semibold px-2 py-0.5 rounded-md border tabular-nums ${
                                trailingOutletMonths >= 3
                                  ? 'bg-emerald-50 border-emerald-200 text-[#00875A]'
                                  : 'bg-white border-slate-200 text-slate-600'
                              }`}
                            >
                              {trailingOutletMonths} bln aktif berurutan
                            </span>
                          </div>
                          <p className="text-[11px] text-slate-500 mt-0.5 line-clamp-1">
                            {outletItem.address}
                          </p>
                          {(activeU > 0 || activeP > 0) && (
                            <p className="text-[10.5px] font-medium text-slate-600 mt-1">
                              {activeP > 0 ? `${activeP} piutang aktif` : ''}
                              {activeP > 0 && activeU > 0 ? ' · ' : ''}
                              {activeU > 0 ? `${activeU} utang aktif` : ''}
                            </p>
                          )}
                        </div>
                      </button>
                    );
                  })}
                </div>

                {pdfPickerError && (
                  <div
                    role="alert"
                    className="flex items-start gap-2 px-3 py-2 rounded-xl bg-rose-50 border border-rose-200 text-rose-800 text-xs font-medium"
                  >
                    <AlertTriangle className="w-4 h-4 text-rose-600 shrink-0 mt-0.5" />
                    <span>{pdfPickerError}</span>
                  </div>
                )}
              </div>

              <div className="px-5 py-3.5 bg-slate-50 border-t border-slate-100 flex items-center justify-end gap-2 shrink-0">
                <button
                  type="button"
                  onClick={() => setShowPdfStorePicker(false)}
                  className="px-4 py-2 rounded-xl text-xs font-semibold text-slate-600 hover:bg-slate-200/70 cursor-pointer"
                >
                  Batal
                </button>
                <button
                  type="button"
                  disabled={isGeneratingPdf || selectedPdfOutlets.length === 0}
                  onClick={() => void generateCombinedPdf(selectedPdfOutlets)}
                  className="px-4 py-2 rounded-xl bg-[#0E234E] hover:bg-[#163573] disabled:opacity-50 text-white text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer shadow-xs"
                >
                  <Download className="w-3.5 h-3.5" />
                  <span>
                    {isGeneratingPdf
                      ? 'Menyiapkan PDF...'
                      : `Buat & Unduh PDF (${selectedPdfOutletIds.length} Toko)`}
                  </span>
                </button>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
