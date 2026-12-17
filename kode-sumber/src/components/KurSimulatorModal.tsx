import React, { useEffect, useMemo, useState } from 'react';
import {
  Calculator,
  CheckCircle2,
  ClipboardCheck,
  Landmark,
  Mail,
  ShieldCheck,
  X,
} from 'lucide-react';
import {
  formatIDR,
  formatInputDots,
  formatMonthTitleFromYm,
  getCurrentYearMonth,
  parseDigits,
  formatDec,
} from '../data/mockData';
import { AgunanInfo } from './AgunanInfo';
import { UserProfile } from '../types';
import { AnimatedBlueBackdrop } from './AnimatedBlueBackdrop';

interface KurSimulatorModalProps {
  open: boolean;
  monthlyNetProfit: number;
  monthlyAvgOmzet?: number;
  existingMonthlyDebt?: number;
  populatedMonthsCount?: number;
  consecutiveTrailingMonths?: number;
  isKurEligible?: boolean;
  maxSafePlafon?: number;
  kurReasonMessage?: string | null;
  activeOutletName?: string;
  activeUtangCount?: number;
  isLoggedIn?: boolean;
  initialView?: 'simulator' | 'syarat';
  userProfile?: UserProfile;
  onClose: () => void;
  onShowToast?: (msg: string) => void;
}

const KUR_RATE_OPTIONS = [
  { sequence: 0 as const, rate: 0.03, label: 'Super Mikro ≤10 jt (3%)' },
  { sequence: 1 as const, rate: 0.06, label: 'Akad ke-1 / Produksi (6%)' },
  { sequence: 2 as const, rate: 0.07, label: 'Akad ke-2 Dagang (7%)' },
  { sequence: 3 as const, rate: 0.08, label: 'Akad ke-3 Dagang (8%)' },
  { sequence: 4 as const, rate: 0.09, label: 'Akad ke-4 Dagang (9%)' },
] as const;

export const KurSimulatorModal: React.FC<KurSimulatorModalProps> = ({
  open,
  monthlyNetProfit,
  monthlyAvgOmzet = 0,
  existingMonthlyDebt = 0,
  populatedMonthsCount = 0,
  consecutiveTrailingMonths,
  isKurEligible,
  maxSafePlafon = 0,
  kurReasonMessage,
  activeOutletName,
  activeUtangCount = 0,
  isLoggedIn = false,
  initialView = 'simulator',
  userProfile,
  onClose,
  onShowToast,
}) => {
  const effectiveTrailingMonths =
    typeof consecutiveTrailingMonths === 'number'
      ? consecutiveTrailingMonths
      : populatedMonthsCount;
  const currentMonthLabel = formatMonthTitleFromYm(getCurrentYearMonth());
  const meetsTrailing3 = effectiveTrailingMonths >= 3;
  const kurEligibleFlag =
    typeof isKurEligible === 'boolean'
      ? isKurEligible
      : meetsTrailing3 && monthlyNetProfit > 0;
  const [activeTab, setActiveTab] = useState<'simulator' | 'syarat'>(initialView);
  const [plafon, setPlafon] = useState(initialView === 'syarat' ? 25000000 : maxSafePlafon > 0 ? maxSafePlafon : 0);
  const [tenor, setTenor] = useState<12 | 24 | 36>(maxSafePlafon > 0 && initialView !== 'syarat' ? 36 : 24);
  const [kurSequence, setKurSequence] = useState<0 | 1 | 2 | 3 | 4>(1);
  const [manualNetProfitText, setManualNetProfitText] = useState('');
  const [extraDebtText, setExtraDebtText] = useState('');

  useEffect(() => {
    if (!open) return;
    setActiveTab(initialView);
    if (initialView === 'syarat') {
      setPlafon((prev) => (prev === 0 ? 25000000 : prev));
    }
  }, [open, initialView]);

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    document.addEventListener('keydown', onKeyDown);
    return () => document.removeEventListener('keydown', onKeyDown);
  }, [open, onClose]);

  const effectiveMonthlyNet = useMemo(() => {
    if (monthlyNetProfit > 0) return monthlyNetProfit;
    return parseDigits(manualNetProfitText);
  }, [monthlyNetProfit, manualNetProfitText]);

  const totalExistingMonthlyDebt = useMemo(
    () => Math.max(0, existingMonthlyDebt) + parseDigits(extraDebtText),
    [existingMonthlyDebt, extraDebtText]
  );

  // Permenko 1/2026: Super Mikro 3% maks. Rp 10 juta; KUR Mikro dagang non-ekspor maks. 2 akad (6%-7%); akad 3-4 hanya KUR Kecil (> Rp 100 juta).
  const maxSequence = plafon > 100000000 ? 4 : 2;
  const activeSequence: 0 | 1 | 2 | 3 | 4 =
    kurSequence === 0
      ? plafon <= 10000000
        ? 0
        : 1
      : (Math.min(kurSequence, maxSequence) as 1 | 2 | 3 | 4);

  const handlePlafonChange = (nextPlafon: number) => {
    setPlafon(nextPlafon);
    if (nextPlafon > 10000000 && kurSequence === 0) {
      setKurSequence(1);
    }
  };

  const handleSelectScheme = (seq: 0 | 1 | 2 | 3 | 4) => {
    setKurSequence(seq);
    if (seq === 0 && plafon > 10000000) {
      setPlafon(10000000);
    }
  };

  const selectedAnnualRate = useMemo(
    () => KUR_RATE_OPTIONS.find((opt) => opt.sequence === activeSequence)?.rate ?? 0.06,
    [activeSequence]
  );

  const omzetScaleCap = useMemo(
    () =>
      monthlyAvgOmzet > 0
        ? Math.floor((monthlyAvgOmzet * 3) / 1000000) * 1000000
        : 0,
    [monthlyAvgOmzet]
  );

  const calcForTenor = (targetPlafon: number, targetTenor: 12 | 24 | 36) => {
    if (targetPlafon <= 0) {
      return {
        monthlyInstallment: 0,
        totalMonthlyDebt: totalExistingMonthlyDebt,
        dscr: 0,
        profitSharePercent: 0,
        isSafe: false,
        exceedsOmzetScale: false,
      };
    }
    const monthlyRate = selectedAnnualRate / 12;
    const factor = Math.pow(1 + monthlyRate, targetTenor);
    const monthlyInstallment = Math.round((targetPlafon * monthlyRate * factor) / (factor - 1));
    const totalMonthlyDebt = monthlyInstallment + totalExistingMonthlyDebt;
    const dscr = totalMonthlyDebt > 0 ? effectiveMonthlyNet / totalMonthlyDebt : 0;
    const profitSharePercent =
      effectiveMonthlyNet > 0
        ? (totalMonthlyDebt / effectiveMonthlyNet) * 100
        : 100;
    const exceedsOmzetScale = omzetScaleCap > 0 && targetPlafon > omzetScaleCap;
    const isSafe = dscr >= 1.5;

    return {
      monthlyInstallment,
      totalMonthlyDebt,
      dscr,
      profitSharePercent,
      isSafe,
      exceedsOmzetScale,
    };
  };

  // Plafon terbesar (kelipatan Rp 1 juta, maks Rp 150 juta) yang masih memenuhi DSCR >= 1,5x
  // setelah dikurangi cicilan utang berjalan, serta dibatasi skala 3x rata-rata omzet bulanan.
  const safePlafonForTenor = useMemo(() => {
    if (effectiveMonthlyNet <= 0) return 0;
    const availableCapacity = Math.max(0, effectiveMonthlyNet / 1.5 - totalExistingMonthlyDebt);
    if (availableCapacity <= 0) return 0;
    const monthlyRate = selectedAnnualRate / 12;
    const factor = Math.pow(1 + monthlyRate, tenor);
    const perRupiah = (monthlyRate * factor) / (factor - 1);
    const maxCap = activeSequence === 0 ? 10000000 : 150000000;
    const byDscr = Math.min(maxCap, Math.floor(availableCapacity / perRupiah / 1000000) * 1000000);
    return omzetScaleCap > 0 ? Math.min(byDscr, omzetScaleCap) : byDscr;
  }, [effectiveMonthlyNet, totalExistingMonthlyDebt, selectedAnnualRate, tenor, omzetScaleCap, activeSequence]);

  const kurCalculation = useMemo(
    () => calcForTenor(plafon, tenor),
    [plafon, tenor, effectiveMonthlyNet, totalExistingMonthlyDebt, selectedAnnualRate, omzetScaleCap]
  );

  const tenorComparison = useMemo(
    () => ([12, 24, 36] as const).map((t) => ({ tenor: t, ...calcForTenor(plafon, t) })),
    [plafon, effectiveMonthlyNet, totalExistingMonthlyDebt, selectedAnnualRate, omzetScaleCap]
  );

  const syaratStatements = useMemo(() => {
    const has3Months = effectiveTrailingMonths >= 3;
    const hasStaleOnly = populatedMonthsCount > effectiveTrailingMonths;
    const hasProfileIdentity =
      Boolean(isLoggedIn) &&
      Boolean(userProfile?.fullName?.trim()) &&
      Boolean(userProfile?.businessName?.trim()) &&
      (userProfile?.nik?.replace(/\D/g, '').length ?? 0) >= 16;
    const needsNpwp = plafon > 50000000;
    const scopeText = activeOutletName ? ` (${activeOutletName})` : '';

    return [
      {
        id: 'usaha-3-bln',
        title: `Usaha Aktif Minimal 3 Bulan Terakhir Berturut-turut (Hingga ${currentMonthLabel})`,
        statusLabel: has3Months
          ? `Memenuhi (${effectiveTrailingMonths} Bln Berurutan)`
          : effectiveTrailingMonths > 0
            ? `Belum Layak (${effectiveTrailingMonths}/3 Bln Berurutan)`
            : hasStaleOnly
              ? 'Belum Layak (Data Lama / Terputus)'
              : 'Belum Ada Riwayat (0/3 Bulan)',
        tone: has3Months ? 'ok' : effectiveTrailingMonths > 0 || hasStaleOnly ? 'warn' : 'muted',
        statement: has3Months
          ? `Catatan pembukuan arus kas aktif Anda${scopeText} sudah mencapai ${effectiveTrailingMonths} bulan terakhir berturut-turut hingga ${currentMonthLabel} dan memenuhi syarat minimal 3 bulan aktif.`
          : hasStaleOnly && effectiveTrailingMonths === 0
            ? `Terdapat ${populatedMonthsCount} bulan data lama/terputus${scopeText}, namun bulan berjalan (${currentMonthLabel}) belum memiliki rangkaian 3 bulan aktif berturut-turut. Status saat ini: Belum Layak (Limit Plafon Rp 0).`
            : effectiveTrailingMonths > 0
              ? `Pembukuan aktif berturut-turut hingga ${currentMonthLabel}${scopeText} baru mencapai ${effectiveTrailingMonths} dari 3 bulan wajib${hasStaleOnly ? ' (catatan lama yang terputus tidak dihitung)' : ''}. Lengkapi seluruh 3 bulan terakhir berturut-turut agar status berubah menjadi Layak.`
              : `Belum ada catatan transaksi aktif pada bulan berjalan (${currentMonthLabel})${scopeText}. Minimal harus memiliki catatan transaksi aktif pada 3 bulan terakhir berturut-turut.`,
      },
      {
        id: 'pembukuan-rapi',
        title: 'Rekap Omzet, HPP, dan Laba Bersih (Min. 3 Bulan Terakhir)',
        statusLabel:
          has3Months && effectiveMonthlyNet > 0
            ? `Tersedia (${effectiveTrailingMonths} Bln Berurutan)`
            : effectiveTrailingMonths > 0
              ? `Baru ${effectiveTrailingMonths}/3 Bln Berurutan`
              : 'Belum Tersedia',
        tone: has3Months && effectiveMonthlyNet > 0 ? 'ok' : effectiveTrailingMonths > 0 ? 'warn' : 'muted',
        statement:
          has3Months && effectiveMonthlyNet > 0
            ? `Rekap omzet, HPP, dan laba bersih (${formatIDR(effectiveMonthlyNet)}/bulan) sudah tersedia untuk ${effectiveTrailingMonths} bulan terakhir berturut-turut hingga ${currentMonthLabel} dan siap diekspor sebagai laporan PDF.`
            : effectiveTrailingMonths > 0
              ? `Baru tersedia ${effectiveTrailingMonths} bulan aktif berturut-turut hingga ${currentMonthLabel}. Minimal dibutuhkan 3 bulan terakhir berturut-turut untuk kelayakan plafon KUR dan mencetak laporan resmi.`
              : `Belum ada rekap omzet dan laba bersih pada bulan berjalan (${currentMonthLabel}). Catat transaksi minimal 3 bulan terakhir berturut-turut agar layak KUR dan laporan PDF dapat dicetak.`,
      },
      {
        id: 'dokumen-identitas',
        title: 'Kelengkapan Identitas & Legalitas (e-KTP, KK, dan NIB / SKU)',
        statusLabel: hasProfileIdentity ? 'Profil Usaha Terisi' : 'Perlu Dilengkapi',
        tone: hasProfileIdentity ? 'ok' : 'warn',
        statement: hasProfileIdentity
          ? `Profil pemilik (${userProfile?.fullName}) dan usaha "${userProfile?.businessName}" sudah tercatat di aplikasi. Siapkan berkas fisik e-KTP, KK, NIB/SKU${needsNpwp ? ', serta NPWP aktif (wajib untuk limit > Rp 50 juta)' : ''} saat verifikasi bank.`
          : `Masuk atau lengkapi data NIK (e-KTP) dan nama usaha di menu Profil, lalu siapkan berkas fisik e-KTP, Kartu Keluarga, serta NIB/SKU${needsNpwp ? ' dan NPWP aktif' : ''}.`,
      },
      {
        id: 'slik-bersih',
        title: 'Ketentuan Kredit Komersial, SLIK OJK & Kemampuan Bayar',
        statusLabel:
          plafon > 0 && effectiveMonthlyNet > 0
            ? `DSCR ${formatDec(kurCalculation.dscr, 2)}x (${kurCalculation.isSafe ? 'Aman' : 'Cukup Berat'})`
            : 'Ketentuan Bank',
        tone:
          plafon > 0 && effectiveMonthlyNet > 0
            ? kurCalculation.isSafe
              ? 'ok'
              : 'warn'
            : 'info',
        statement: `Calon penerima KUR tidak sedang menerima kredit modal kerja komersial dan wajib memiliki riwayat SLIK OJK Lancar (diverifikasi langsung oleh bank).${
          activeUtangCount > 0
            ? ` Di Kredika saat ini tercatat ${activeUtangCount} utang usaha aktif yang perlu dijaga ketepatan pembayarannya.`
            : ' Tidak ada tunggakan utang usaha yang tercatat di Kredika.'
        }`,
      },
    ] as const;
  }, [
    effectiveTrailingMonths,
    populatedMonthsCount,
    currentMonthLabel,
    isLoggedIn,
    userProfile,
    plafon,
    activeOutletName,
    effectiveMonthlyNet,
    kurCalculation,
    activeUtangCount,
  ]);

  const consultationMailto = useMemo(() => {
    const business = userProfile?.businessName || 'Usaha UMKM Saya';
    const owner = userProfile?.fullName || 'Pelaku UMKM';
    const subject = `Konsultasi Syarat & Cicilan KUR 2026 - ${business}`;
    const body = [
      `Halo Tim Pendampingan Kredika,`,
      ``,
      `Saya ingin berkonsultasi mengenai kesiapan syarat dan cicilan KUR untuk usaha saya:`,
      `- Nama Pemilik: ${owner}`,
      `- Nama Usaha: ${business}`,
      `- Riwayat Aktif Berturut-turut Hingga ${currentMonthLabel}: ${effectiveTrailingMonths} bulan${activeOutletName ? ` (${activeOutletName})` : ''}`,
      `- Laba Bersih Bulanan: ${formatIDR(effectiveMonthlyNet)}`,
      `- Target Plafon: ${formatIDR(plafon)} (Tenor ${tenor} bulan)`,
      `- Estimasi Cicilan: ${formatIDR(kurCalculation.monthlyInstallment)}/bulan (DSCR ${formatDec(kurCalculation.dscr, 2)}x)`,
      ``,
      `Mohon arahan langkah selanjutnya agar pengajuan berjalan lancar. Terima kasih.`,
    ].join('\n');
    return `mailto:layanankredika@gmail.com?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;
  }, [userProfile, effectiveTrailingMonths, currentMonthLabel, activeOutletName, effectiveMonthlyNet, plafon, tenor, kurCalculation]);

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-[#0E234E]/60 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      aria-labelledby="kur-modal-title"
      onClick={onClose}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="relative w-full max-w-2xl max-h-[90vh] bg-white rounded-2xl shadow-[0_24px_60px_-15px_rgba(14,35,78,0.42)] border-0 overflow-hidden flex flex-col"
      >
        {/* Dedicated KUR Header */}
        <div className="relative overflow-hidden px-5 py-3 bg-[linear-gradient(135deg,#0E234E_0%,#153370_50%,#1E40AF_100%)] text-white flex items-center justify-between gap-3 shrink-0">
          <AnimatedBlueBackdrop density="header" />
          <div className="relative z-10 flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-emerald-400/20 flex items-center justify-center text-emerald-300 shrink-0">
              <Landmark className="w-4 h-4" />
            </div>
            <div>
              <h2 id="kur-modal-title" className="text-sm sm:text-base font-bold tracking-tight">
                Simulasi &amp; Konsultasi Syarat Cicilan KUR 2026
              </h2>
              <p className="text-[11px] text-blue-100/85">
                Bunga acuan {Math.round(selectedAnnualRate * 100)}% efektif p.a. (Permenko No. 1/2026) · Hitung DSCR beserta cicilan berjalan
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Tutup simulasi KUR"
            className="relative z-10 w-8 h-8 rounded-full bg-white/10 hover:bg-white/20 flex items-center justify-center transition-colors cursor-pointer shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Interactive Tabs */}
        <div className="px-4 sm:px-5 py-2.5 bg-slate-50 border-b border-slate-200 flex flex-wrap items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={() => setActiveTab('simulator')}
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold transition-colors cursor-pointer ${
              activeTab === 'simulator'
                ? 'bg-[#1E40AF] text-white'
                : 'bg-white text-slate-600 border border-slate-200 hover:bg-slate-100'
            }`}
          >
            <Calculator className="w-3.5 h-3.5" />
            <span>Simulasi Batas Pinjaman &amp; Cicilan</span>
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('syarat')}
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold transition-colors cursor-pointer ${
              activeTab === 'syarat'
                ? 'bg-[#1E40AF] text-white'
                : 'bg-white text-slate-600 border border-slate-200 hover:bg-slate-100'
            }`}
          >
            <ClipboardCheck className="w-3.5 h-3.5" />
            <span>Konsultasi Syarat &amp; Agunan</span>
          </button>
        </div>

        {/* Body */}
        <div className="p-4 sm:p-5 space-y-4 overflow-y-auto flex-1">
          {!kurEligibleFlag && (
            <div className="p-3.5 rounded-xl bg-amber-50 border border-amber-200 text-xs text-amber-950 flex items-start gap-2.5">
              <ShieldCheck className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
              <div className="space-y-0.5">
                <div className="font-bold text-amber-900">
                  Status Kelayakan KUR Saat Ini: Belum Layak ({effectiveTrailingMonths}/3 Bulan Aktif Berturut-turut)
                </div>
                <p className="text-amber-800 leading-relaxed">
                  {kurReasonMessage ||
                    'Belum memenuhi syarat KUR: Usaha harus memiliki catatan transaksi aktif minimal 3 bulan terakhir berturut-turut hingga bulan berjalan. Estimasi limit plafon resmi saat ini Rp 0.'}
                </p>
              </div>
            </div>
          )}

          {monthlyNetProfit <= 0 && (
            <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200 space-y-1.5">
              <label
                htmlFor="kur-manual-profit"
                className="block text-xs font-semibold text-[#0E234E]"
              >
                Estimasi Laba Bersih Usaha per Bulan (Untuk Uji DSCR)
              </label>
              <div className="flex rounded-xl bg-white border border-slate-200 overflow-hidden">
                <span className="px-3 bg-slate-100 flex items-center text-xs font-bold text-[#1E40AF]">
                  Rp
                </span>
                <input
                  id="kur-manual-profit"
                  type="text"
                  inputMode="numeric"
                  placeholder="Contoh: 8.500.000"
                  value={manualNetProfitText}
                  onChange={(e) => setManualNetProfitText(formatInputDots(e.target.value))}
                  className="w-full h-9 px-3 text-sm font-bold tabular-nums text-[#0E234E] focus:outline-none"
                />
              </div>
              <p className="text-[11px] text-slate-500">
                Masukkan estimasi laba bersih bulanan agar perhitungan rasio kemampuan bayar (DSCR) langsung akurat.
              </p>
            </div>
          )}

          {activeTab === 'simulator' ? (
            <>
              <div className="p-3 rounded-xl bg-slate-50 border border-slate-200 space-y-2">
                <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                  <span className="font-semibold text-[#0E234E]">
                    Beban Cicilan Utang Berjalan / Bulan
                  </span>
                  <span className="font-bold text-[#0E234E] tabular-nums">
                    {formatIDR(totalExistingMonthlyDebt)}/bln
                  </span>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 items-center">
                  <div className="text-[11px] text-slate-600 leading-relaxed">
                    Dari catatan Utang Usaha aktif:{' '}
                    <strong className="text-[#0E234E] tabular-nums">{formatIDR(existingMonthlyDebt)}/bln</strong>
                  </div>
                  <div className="flex rounded-lg bg-white border border-slate-200 overflow-hidden">
                    <span className="px-2.5 bg-slate-100 flex items-center text-[11px] font-bold text-[#1E40AF] shrink-0">
                      + Lain Rp
                    </span>
                    <input
                      type="text"
                      inputMode="numeric"
                      aria-label="Cicilan utang lain per bulan"
                      placeholder="Cicilan lain (opsional)"
                      value={extraDebtText}
                      onChange={(e) => setExtraDebtText(formatInputDots(e.target.value))}
                      className="w-full h-8 px-2.5 text-xs font-bold tabular-nums text-[#0E234E] focus:outline-none"
                    />
                  </div>
                </div>
              </div>

              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <label className="text-xs font-semibold text-[#0E234E]" htmlFor="plafon-range">
                    Batas Maksimal Pinjaman / Limit Kredit (Plafon)
                  </label>
                  <span
                    className={`text-base font-bold tabular-nums ${
                      plafon > 0 ? 'text-[#1E40AF]' : 'text-slate-400'
                    }`}
                  >
                    {formatIDR(plafon)}
                  </span>
                </div>
                <input
                  id="plafon-range"
                  type="range"
                  min={0}
                  max={150000000}
                  step={1000000}
                  value={plafon}
                  onChange={(e) => handlePlafonChange(Number(e.target.value))}
                  className="w-full accent-[#1E40AF] cursor-pointer"
                />
                {kurEligibleFlag && (
                  <p className="text-[11px] text-slate-600">
                    Batas aman DSCR ≥ 1,5x{activeSequence === 0 ? ' (Super Mikro maks. Rp 10 jt)' : ''}
                    {omzetScaleCap > 0 ? ` & maks. 3× omzet (${formatIDR(omzetScaleCap)})` : ''} untuk tenor {tenor} bulan:{' '}
                    <strong className="tabular-nums text-[#1E40AF]">{formatIDR(safePlafonForTenor)}</strong>
                  </p>
                )}
                {kurCalculation.exceedsOmzetScale && plafon > 0 && (
                  <p className="text-[11px] text-amber-700 font-semibold">
                    Peringatan: Plafon {formatIDR(plafon)} melebihi 3× rata-rata omzet bulanan ({formatIDR(monthlyAvgOmzet)}). Bank umumnya membatasi kredit sesuai skala omzet usaha.
                  </p>
                )}
                <div className="flex justify-between text-[11px] text-slate-500 tabular-nums">
                  <span>Rp 0</span>
                  <span>Rp 50 jt</span>
                  <span>Rp 100 jt</span>
                  <span>Rp 150 jt</span>
                </div>
              </div>

              <div className="space-y-1.5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="text-xs font-semibold text-[#0E234E]">
                    Skema Bunga Efektif (Permenko No. 1/2026)
                  </span>
                  <span className="text-[11px] text-slate-500">
                    Super Mikro ≤10 jt: 3%; Produksi: 6%; Dagang non-ekspor: 6%–{maxSequence === 2 ? '7' : '9'}%
                  </span>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-1.5">
                  {KUR_RATE_OPTIONS.filter((opt) => opt.sequence <= maxSequence).map((opt) => (
                    <button
                      key={opt.sequence}
                      type="button"
                      onClick={() => handleSelectScheme(opt.sequence)}
                      className={`py-1.5 px-2.5 rounded-lg text-[11px] font-semibold border transition-colors cursor-pointer ${
                        activeSequence === opt.sequence
                          ? 'bg-[#1E40AF] text-white border-[#1E40AF]'
                          : 'bg-slate-50 text-slate-700 border-slate-200 hover:bg-slate-100'
                      }`}
                    >
                      {opt.label}
                    </button>
                  ))}
                </div>
                {activeSequence === 0 && (
                  <p className="text-[11px] text-[#1E40AF]">
                    Skema KUR Super Mikro (3% efektif/tahun) berlaku untuk pinjaman maksimal Rp 10 juta; menggeser plafon di atas Rp 10 juta otomatis beralih ke bunga 6%.
                  </p>
                )}
              </div>

              <div className="space-y-1.5">
                <span className="text-xs font-semibold text-[#0E234E] block">
                  Pilih Tenor Pinjaman
                </span>
                <div className="grid grid-cols-3 gap-2">
                  {([12, 24, 36] as const).map((t) => (
                    <button
                      key={t}
                      type="button"
                      onClick={() => setTenor(t)}
                      className={`py-2 px-3 rounded-xl text-xs font-semibold border transition-colors cursor-pointer ${
                        tenor === t
                          ? 'bg-[#1E40AF] text-white border-[#1E40AF]'
                          : 'bg-slate-50 text-slate-700 border-slate-200 hover:bg-slate-100'
                      }`}
                    >
                      {t} Bulan
                    </button>
                  ))}
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 bg-[#EFF6FF] p-3.5 rounded-xl border border-[#BFDBFE]">
                <div>
                  <span className="text-[11px] font-medium text-slate-600 block">
                    Estimasi Cicilan per Bulan
                  </span>
                  <span
                    className={`text-xl font-extrabold tabular-nums mt-0.5 block ${
                      kurCalculation.monthlyInstallment > 0 ? 'text-[#0E234E]' : 'text-slate-400'
                    }`}
                  >
                    {formatIDR(kurCalculation.monthlyInstallment)}
                  </span>
                  <span className="text-[11px] text-slate-500 mt-0.5 block">
                    {plafon === 0
                      ? 'Geser slider batas pinjaman untuk menghitung cicilan'
                      : effectiveMonthlyNet > 0
                        ? `Total beban utang ${formatIDR(kurCalculation.totalMonthlyDebt)}/bln (${formatDec(kurCalculation.profitSharePercent, 1)}% dari laba)`
                        : 'Isi laba bersih di atas untuk hitung rasio'}
                  </span>
                </div>
                <div>
                  <span className="text-[11px] font-medium text-slate-600 block">
                    Rasio Kemampuan Bayar (DSCR)
                  </span>
                  <span
                    className={`text-xl font-extrabold tabular-nums mt-0.5 block ${
                      plafon === 0
                        ? 'text-slate-400'
                        : kurCalculation.isSafe
                          ? 'text-[#00875A]'
                          : 'text-amber-600'
                    }`}
                  >
                    {formatDec(kurCalculation.dscr, 2)}x
                  </span>
                  <span
                    className={`text-[11px] mt-0.5 inline-flex items-center gap-1 font-medium ${
                      plafon === 0 ? 'text-slate-500' : 'text-slate-600'
                    }`}
                  >
                    <CheckCircle2
                      className={`w-3.5 h-3.5 ${
                        plafon === 0
                          ? 'text-slate-400'
                          : kurCalculation.isSafe
                            ? 'text-[#00875A]'
                            : 'text-amber-600'
                      }`}
                    />
                    {plafon === 0
                      ? 'Batas pinjaman masih Rp 0'
                      : kurCalculation.isSafe && !kurCalculation.exceedsOmzetScale
                        ? 'DSCR Aman (≥ 1,5x) · Estimasi'
                        : kurCalculation.isSafe && kurCalculation.exceedsOmzetScale
                          ? 'DSCR cukup, plafon > 3× omzet'
                          : effectiveMonthlyNet > 0
                            ? 'Cicilan terlalu berat vs laba & utang aktif'
                            : 'Menunggu nominal laba bersih'}
                  </span>
                </div>
              </div>

              <div className="p-3 rounded-xl bg-slate-50 border border-slate-200 text-xs text-slate-600 flex items-center justify-between gap-2">
                <span>
                  {activeSequence === 0 || (plafon > 0 && plafon <= 10000000)
                    ? 'Kategori: KUR Super Mikro / Mikro (Maks. Rp 10 jt bunga 3% untuk Super Mikro; tanpa agunan tambahan).'
                    : plafon <= 100000000
                      ? 'Kategori: KUR Mikro (Tanpa agunan tambahan hingga Rp 100 juta).'
                      : 'Kategori: KUR Kecil (Memerlukan agunan tambahan & NPWP aktif).'}
                </span>
                <button
                  type="button"
                  onClick={() => setActiveTab('syarat')}
                  className="text-[#1E40AF] font-bold hover:underline shrink-0 cursor-pointer"
                >
                  Cek Syarat Lengkap →
                </button>
              </div>
              <AgunanInfo plafon={plafon} />
            </>
          ) : (
            <div className="space-y-4 text-xs">
              <div
                className={`p-3.5 rounded-xl border flex items-start gap-2.5 ${
                  kurEligibleFlag
                    ? 'bg-[#EFF6FF] border-[#BFDBFE] text-[#0E234E]'
                    : 'bg-amber-50/80 border-amber-200 text-amber-950'
                }`}
              >
                <ShieldCheck
                  className={`w-4 h-4 shrink-0 mt-0.5 ${
                    kurEligibleFlag ? 'text-[#1E40AF]' : 'text-amber-600'
                  }`}
                />
                <div>
                  <div className="font-bold">
                    Ringkasan Kesiapan Data &amp; Syarat Pengajuan KUR
                    {activeOutletName ? ` · ${activeOutletName}` : ''}
                  </div>
                  <p className="text-slate-600 mt-0.5 leading-relaxed">
                    {kurEligibleFlag
                      ? `Status: Layak · Data pembukuan aktif berturut-turut sudah tercatat ${effectiveTrailingMonths} bulan hingga ${currentMonthLabel} dan memenuhi syarat minimal 3 bulan terakhir.`
                      : kurReasonMessage ||
                        `Status: Belum Layak · Catatan aktif berturut-turut hingga ${currentMonthLabel} baru ${effectiveTrailingMonths} dari wajib 3 bulan terakhir berturut-turut.`}
                  </p>
                </div>
              </div>

              <div className="space-y-2">
                {syaratStatements.map((item) => {
                  const cardTone =
                    item.tone === 'ok'
                      ? 'bg-emerald-50/45 border-emerald-200'
                      : item.tone === 'warn'
                        ? 'bg-amber-50/50 border-amber-200'
                        : 'bg-slate-50 border-slate-200';
                  const statusTone =
                    item.tone === 'ok'
                      ? 'text-[#00875A]'
                      : item.tone === 'warn'
                        ? 'text-amber-700'
                        : item.tone === 'info'
                          ? 'text-[#1E40AF]'
                          : 'text-slate-500';
                  return (
                    <div
                      key={item.id}
                      className={`p-3 rounded-xl border space-y-1 ${cardTone}`}
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="font-bold text-[#0E234E]">{item.title}</div>
                        <span className={`text-[11px] font-bold shrink-0 ${statusTone}`}>
                          {item.statusLabel}
                        </span>
                      </div>
                      <p className="text-slate-600 leading-relaxed">{item.statement}</p>
                    </div>
                  );
                })}
              </div>

              <div className="space-y-2">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="font-bold text-[#0E234E]">
                    Perbandingan Cicilan untuk Limit {formatIDR(plafon || 25000000)}
                  </span>
                  <div className="flex flex-wrap items-center gap-1">
                    {[10000000, 15000000, 25000000, 50000000, 100000000].map((preset) => (
                      <button
                        key={preset}
                        type="button"
                        onClick={() => handlePlafonChange(preset)}
                        className={`px-2 py-0.5 rounded text-[11px] font-semibold cursor-pointer ${
                          plafon === preset
                            ? 'bg-[#1E40AF] text-white'
                            : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                        }`}
                      >
                        {preset / 1000000}jt
                      </button>
                    ))}
                  </div>
                </div>
                <div className="overflow-x-auto rounded-xl border border-slate-200">
                  <table className="w-full text-left border-collapse">
                    <thead className="bg-slate-100 text-[#0E234E] font-bold">
                      <tr>
                        <th className="px-3 py-2">Tenor</th>
                        <th className="px-3 py-2 text-right">Cicilan / Bln</th>
                        <th className="px-3 py-2 text-right">DSCR</th>
                        <th className="px-3 py-2">Rekomendasi</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {tenorComparison.map((row) => (
                        <tr key={row.tenor} className={tenor === row.tenor ? 'bg-blue-50/50' : ''}>
                          <td className="px-3 py-2 font-bold text-[#0E234E]">{row.tenor} Bulan</td>
                          <td className="px-3 py-2 text-right font-bold tabular-nums">
                            {formatIDR(row.monthlyInstallment)}
                          </td>
                          <td className="px-3 py-2 text-right font-bold tabular-nums">
                            {effectiveMonthlyNet > 0 ? `${formatDec(row.dscr, 2)}x` : '—'}
                          </td>
                          <td className="px-3 py-2">
                            {plafon === 0 ? (
                              <span className="text-slate-400">Pilih limit</span>
                            ) : effectiveMonthlyNet <= 0 ? (
                              <span className="text-slate-500">Isi laba bersih</span>
                            ) : row.isSafe && !row.exceedsOmzetScale ? (
                              <span className="font-semibold text-[#00875A]">DSCR Aman (≥ 1,5x)</span>
                            ) : row.isSafe && row.exceedsOmzetScale ? (
                              <span className="font-semibold text-amber-600">Melebihi 3× Omzet</span>
                            ) : (
                              <span className="font-semibold text-amber-600">Cicilan Terlalu Berat</span>
                            )}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="px-5 py-3 bg-slate-50 border-t border-slate-100 flex flex-wrap items-center justify-between gap-2.5 shrink-0">
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => {
                setPlafon(activeTab === 'syarat' ? 25000000 : maxSafePlafon > 0 ? maxSafePlafon : 0);
                setTenor(maxSafePlafon > 0 && activeTab !== 'syarat' ? 36 : 24);
                setKurSequence(1);
                setExtraDebtText('');
              }}
              className="px-3 py-2 rounded-lg text-xs font-semibold text-slate-500 hover:text-[#0E234E] hover:bg-slate-200/60 transition-colors cursor-pointer"
            >
              Reset Hitungan
            </button>
            <a
              href={consultationMailto}
              onClick={() =>
                onShowToast?.('Menyiapkan email konsultasi syarat & cicilan ke layanankredika@gmail.com.')
              }
              className="px-3 py-2 rounded-lg bg-white border border-slate-200 hover:bg-blue-50 text-[#1E40AF] text-xs font-bold inline-flex items-center gap-1.5"
            >
              <Mail className="w-3.5 h-3.5" />
              <span>Kirim Konsultasi Email</span>
            </a>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="px-5 py-2 rounded-lg bg-[#0E234E] hover:bg-[#1E40AF] text-white text-xs font-bold transition-colors cursor-pointer"
          >
            Selesai
          </button>
        </div>
      </div>
    </div>
  );
};
