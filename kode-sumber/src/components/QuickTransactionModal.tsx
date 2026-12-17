import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  Calendar,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Lock,
  X,
} from 'lucide-react';
import {
  bookHasData,
  clampMonthSpan,
  formatInputDots,
  formatMonthTitleFromYm,
  formatShortIndonesianDate,
  getCurrentYearMonth,
  getDefaultRecapDateForBook,
  getMonthDateBounds,
  getMonthRange,
  getTodayIsoDate,
  normalizeBookIdToYm,
  parseDigits,
  syncDateToYm,
} from '../data/mockData';
import { MonthlyBook, Outlet, PeriodSetupConfig, TransactionCategory } from '../types';
import { AnimatedBlueBackdrop } from './AnimatedBlueBackdrop';
import { MonthSpanStepper } from './MonthSpanStepper';

interface QuickTransactionModalProps {
  open: boolean;
  lockedOutlet: Outlet;
  books: MonthlyBook[];
  currentPeriodSetup: PeriodSetupConfig | null;
  onApplyPeriodOnly: (setup: PeriodSetupConfig) => void;
  onClose: () => void;
  prefill?: { type: TransactionCategory; amount: number; title: string } | null;
  onSubmit: (payload: {
    periodSetup: PeriodSetupConfig;
    type: TransactionCategory;
    monthId: string;
    outletId: Outlet['id'];
    date: string;
    amount: number;
    title: string;
    entity: string;
  }) => void;
}

type ModalStep = 'period' | 'months' | 'input';

const MONTHS_PER_PAGE = 6;

const CATEGORY_OPTIONS: {
  id: TransactionCategory;
  label: string;
  hint: string;
  activeClass: string;
}[] = [
  {
    id: 'Pemasukan',
    label: 'Pemasukan (+)',
    hint: 'Omzet / penjualan',
    activeClass: 'bg-[#00875A] text-white border-[#00875A]',
  },
  {
    id: 'Operasional',
    label: 'Operasional (-)',
    hint: 'Listrik, gaji, sewa',
    activeClass: 'bg-rose-600 text-white border-rose-600',
  },
  {
    id: 'HPP',
    label: 'HPP',
    hint: 'Bahan & kemasan',
    activeClass: 'bg-amber-600 text-white border-amber-600',
  },
  {
    id: 'Data Aset',
    label: 'Data Aset',
    hint: 'Mesin & inventaris',
    activeClass: 'bg-[#1E40AF] text-white border-[#1E40AF]',
  },
];

export const QuickTransactionModal: React.FC<QuickTransactionModalProps> = ({
  open,
  lockedOutlet,
  books,
  currentPeriodSetup,
  onApplyPeriodOnly,
  onClose,
  onSubmit,
  prefill,
}) => {
  const currentYm = getCurrentYearMonth();

  const [step, setStep] = useState<ModalStep>('period');
  const [monthPage, setMonthPage] = useState<number>(1);
  const [span, setSpan] = useState<number>(
    clampMonthSpan(currentPeriodSetup?.span ?? 3)
  );
  const [type, setType] = useState<TransactionCategory>('Pemasukan');
  const [monthId, setMonthId] = useState<string>(currentYm);
  const todayIso = getTodayIsoDate();
  const [date, setDate] = useState<string>(todayIso);
  const [amountText, setAmountText] = useState('');
  const [title, setTitle] = useState('');
  const [entity, setEntity] = useState('');
  const [formWarning, setFormWarning] = useState<string | null>(null);

  // Reset form hanya saat modal dibuka (atau prefill berganti). Jangan ikut berjalan saat
  // periode diterapkan ("Tampilkan Bulan"), kalau tidak langkah selalu kembali ke Langkah 1.
  const periodSetupRef = useRef(currentPeriodSetup);
  periodSetupRef.current = currentPeriodSetup;
  useEffect(() => {
    if (!open) return;
    const baseSpan = clampMonthSpan(periodSetupRef.current?.span ?? 3);
    setStep('period');
    setMonthPage(1);
    setSpan(baseSpan);
    setMonthId(currentYm);
    setDate(getTodayIsoDate());
    setAmountText('');
    setTitle('');
    setEntity('');
    setFormWarning(null);
    if (prefill) setType(prefill.type);
  }, [open, currentYm, prefill]);

  const availableMonths = useMemo(
    () => getMonthRange(currentYm, span),
    [currentYm, span]
  );

  const totalMonthPages = Math.max(1, Math.ceil(availableMonths.length / MONTHS_PER_PAGE));
  const safeMonthPage = Math.min(monthPage, totalMonthPages);
  const pagedMonths = useMemo(() => {
    const start = (safeMonthPage - 1) * MONTHS_PER_PAGE;
    return availableMonths.slice(start, start + MONTHS_PER_PAGE);
  }, [availableMonths, safeMonthPage]);

  const handleSpanChange = (nextSpan: number) => {
    const clamped = clampMonthSpan(nextSpan);
    setSpan(clamped);
    setMonthPage(1);
    const nextList = getMonthRange(currentYm, clamped);
    if (!nextList.includes(monthId)) {
      const target = nextList[nextList.length - 1];
      setMonthId(target);
      setDate(getTodayIsoDate());
    }
  };

  const handleShowMonths = () => {
    onApplyPeriodOnly({ span, anchorMonth: currentYm });
    setMonthPage(1);
    setStep('months');
  };

  const handlePickMonthToInput = (ym: string) => {
    setMonthId(ym);
    setDate(syncDateToYm(getTodayIsoDate(), ym));
    setAmountText(prefill ? formatInputDots(String(prefill.amount)) : '');
    if (prefill) {
      setType(prefill.type);
      setTitle(prefill.title);
    }
    setFormWarning(null);
    setStep('input');
  };

  if (!open) return null;

  const defaultTitleByType: Record<TransactionCategory, string> = {
    Pemasukan: 'Penjualan Harian Toko',
    Operasional: 'Beban Operasional Harian',
    HPP: 'Pembelian Bahan Baku / HPP',
    'Data Aset': 'Pengadaan Aset Usaha',
  };

  const defaultEntityByType: Record<TransactionCategory, string> = {
    Pemasukan: 'Transaksi Kas Toko',
    Operasional: 'Operasional Outlet',
    HPP: 'Belanja Bahan Pokok',
    'Data Aset': 'Inventaris & Peralatan Usaha',
  };

  const handleFormSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (step === 'period') {
      handleShowMonths();
      return;
    }
    if (step !== 'input') return;

    const amount = parseDigits(amountText);
    if (amount <= 0) {
      setFormWarning(
        'Anda belum menambahkan catatan nominal transaksi. Harap isi nominal transaksi terlebih dahulu sebelum menyimpan.'
      );
      return;
    }

    const fallbackDate = getDefaultRecapDateForBook(monthId);
    const finalDate = syncDateToYm(date || fallbackDate, monthId);
    const rawTitle = title.trim() || defaultTitleByType[type];

    onSubmit({
      periodSetup: { span, anchorMonth: currentYm },
      type,
      monthId,
      outletId: lockedOutlet.id,
      date: finalDate,
      amount,
      title: rawTitle,
      entity:
        type === 'Data Aset'
          ? entity.trim() || defaultEntityByType[type]
          : defaultEntityByType[type],
    });

    setTitle('');
    setEntity('');
    setDate(getTodayIsoDate());
    setAmountText('');
    onClose();
  };

  const headerSubtitle =
    step === 'period'
      ? 'Langkah 1: Pilih rentang bulan pencatatan terlebih dahulu'
      : step === 'months'
        ? 'Langkah 2: Klik salah satu bulan di bawah ini untuk mulai menginput transaksi'
        : `Langkah 3: Masukkan catatan transaksi untuk ${formatMonthTitleFromYm(monthId)}`;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-[#0E234E]/60 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      aria-labelledby="quick-trx-title"
      onClick={onClose}
    >
      <form
        onSubmit={handleFormSubmit}
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-xl max-h-[92vh] bg-white rounded-2xl shadow-[0_24px_60px_-15px_rgba(14,35,78,0.42)] border-0 overflow-hidden flex flex-col"
      >
        <div className="relative overflow-hidden px-5 py-3 bg-[linear-gradient(135deg,#0E234E_0%,#153370_50%,#1E40AF_100%)] text-white flex items-center justify-between gap-3 shrink-0">
          <AnimatedBlueBackdrop density="header" />
          <div className="relative z-10">
            <h2 id="quick-trx-title" className="text-sm sm:text-base font-bold">
              Mulai Isi Transaksi Baru
            </h2>
            <p className="text-[11px] text-blue-100/85">{headerSubtitle}</p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Tutup modal"
            className="relative z-10 w-8 h-8 rounded-full bg-white/10 hover:bg-white/20 flex items-center justify-center cursor-pointer shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-4 sm:p-5 space-y-3.5 overflow-y-auto flex-1">
          {/* Locked Active Store Banner */}
          <div className="px-3 py-2 rounded-xl bg-[#EFF6FF] border border-[#BFDBFE] flex items-center justify-between gap-2 text-xs">
            <span className="text-slate-600 font-medium">Toko / Outlet Aktif:</span>
            <span className="inline-flex items-center gap-1.5 font-bold text-[#0E234E]">
              <Lock className="w-3.5 h-3.5 text-[#1E40AF]" />
              <span>{lockedOutlet.name}</span>
            </span>
          </div>

          {step === 'period' && (
            <div className="p-3.5 rounded-xl bg-[#F8FAFC] border border-slate-200 space-y-3">
              <div className="flex items-center gap-1.5 text-xs font-bold text-[#0E234E]">
                <Calendar className="w-4 h-4 text-[#1E40AF]" />
                <span>Pilih Periode Bulan Pencatatan</span>
              </div>

              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 p-3 rounded-xl bg-white border border-slate-200">
                <div>
                  <div className="text-xs font-bold text-[#0E234E]">
                    Rentang Jumlah Bulan (1 – 24 Bulan Terakhir)
                  </div>
                  <div className="text-[11px] text-slate-500 mt-0.5">
                    Ketik angka atau gunakan panah atas/bawah · Patokan bulan ini ({formatMonthTitleFromYm(currentYm)})
                  </div>
                </div>
                <MonthSpanStepper
                  value={span}
                  min={1}
                  max={24}
                  onChange={handleSpanChange}
                  ariaLabel="Pilih rentang bulan 1 sampai 24"
                />
              </div>

              <div className="px-3 py-2.5 rounded-xl bg-white border border-slate-200 flex flex-wrap items-center justify-between gap-2 text-xs">
                <span className="text-slate-600 font-medium">Patokan Bulan Saat Ini (Bulan Terakhir):</span>
                <span className="font-bold text-[#1E40AF]">
                  {formatMonthTitleFromYm(currentYm)}
                </span>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-2 px-2.5 py-2 rounded-lg bg-[#EFF6FF] border border-[#DBEAFE] text-[11px] text-[#0E234E]">
                <span>
                  {span === 1 ? 'Bulan yang akan ditampilkan:' : `${span} bulan terakhir hingga bulan ini:`}{' '}
                  <strong className="text-[#1E40AF]">
                    {availableMonths.length <= 3
                      ? availableMonths.map(formatMonthTitleFromYm).join(' → ')
                      : `${formatMonthTitleFromYm(availableMonths[0])} – ${formatMonthTitleFromYm(availableMonths[availableMonths.length - 1])} (${availableMonths.length} bln)`}
                  </strong>
                </span>
              </div>
            </div>
          )}

          {step === 'months' && (
            <div className="space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <div className="text-xs font-bold text-[#0E234E]">
                    Pilih Bulan untuk Diinput ({availableMonths.length} Bulan Terakhir)
                  </div>
                  <p className="text-[11px] text-slate-500">
                    Anda hanya dapat mengisi bulan pertama atau bulan saat ini secara berurutan (bulan tengah terkunci).
                  </p>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                {pagedMonths.map((ym) => {
                  const book = books.find((b) => normalizeBookIdToYm(b.id) === ym);
                  const hasData = bookHasData(book);
                  const globalIdx = availableMonths.indexOf(ym);
                  const isFirst = availableMonths.length > 1 && globalIdx === 0;
                  const isLast = ym === currentYm || globalIdx === availableMonths.length - 1;
                  const prevYm = globalIdx > 0 ? availableMonths[globalIdx - 1] : null;
                  const prevBook = prevYm
                    ? books.find((b) => normalizeBookIdToYm(b.id) === prevYm)
                    : undefined;
                  const nextYm =
                    globalIdx < availableMonths.length - 1 ? availableMonths[globalIdx + 1] : null;
                  const nextBook = nextYm
                    ? books.find((b) => normalizeBookIdToYm(b.id) === nextYm)
                    : undefined;
                  const isEditable =
                    globalIdx === 0 ||
                    globalIdx === availableMonths.length - 1 ||
                    hasData ||
                    Boolean(prevBook && bookHasData(prevBook)) ||
                    Boolean(nextBook && bookHasData(nextBook));
                  return (
                    <button
                      key={ym}
                      type="button"
                      disabled={!isEditable}
                      onClick={() => isEditable && handlePickMonthToInput(ym)}
                      className={`p-3.5 rounded-xl border text-left transition-all flex items-center justify-between gap-3 ${
                        isEditable
                          ? 'bg-[#F8FAFC] hover:bg-[#EFF6FF] border-slate-200 hover:border-[#1E40AF] cursor-pointer group'
                          : 'bg-slate-100/80 border-slate-200/70 opacity-65 cursor-not-allowed'
                      }`}
                    >
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <span
                            className={`text-xs font-extrabold ${
                              isEditable ? 'text-[#0E234E] group-hover:text-[#1E40AF]' : 'text-slate-500'
                            }`}
                          >
                            {formatMonthTitleFromYm(ym)}
                          </span>
                          {availableMonths.length === 1 ? (
                            <span className="text-[10px] font-bold text-[#1E40AF]">(Bulan Saat Ini)</span>
                          ) : isLast ? (
                            <span className="text-[10px] font-bold text-[#1E40AF]">(Bulan Saat Ini)</span>
                          ) : isFirst ? (
                            <span className="text-[10px] font-semibold text-slate-500">(Bulan Pertama)</span>
                          ) : (
                            <span className="text-[10px] font-semibold text-slate-400">(Bulan Berurutan)</span>
                          )}
                        </div>
                        <div className="text-[11px] text-slate-500 mt-0.5">
                          {!isEditable
                            ? 'Terkunci · Lengkapi bulan sebelumnya terlebih dahulu'
                            : hasData
                              ? 'Sudah ada data · Klik untuk tambah'
                              : 'Belum ada catatan · Klik untuk isi'}
                        </div>
                      </div>
                      {isEditable ? (
                        <ArrowRight className="w-4 h-4 text-slate-400 group-hover:text-[#1E40AF] shrink-0" />
                      ) : (
                        <Lock className="w-4 h-4 text-slate-400 shrink-0" />
                      )}
                    </button>
                  );
                })}
              </div>

              {totalMonthPages > 1 && (
                <div className="flex items-center justify-between gap-2 pt-1 text-xs">
                  <span className="text-[11px] text-slate-500">
                    Halaman {safeMonthPage} dari {totalMonthPages} (6 bulan/halaman)
                  </span>
                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      onClick={() => setMonthPage((p) => Math.max(1, p - 1))}
                      disabled={safeMonthPage <= 1}
                      className="w-7 h-7 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 disabled:opacity-40 flex items-center justify-center cursor-pointer disabled:cursor-default"
                      aria-label="Halaman sebelumnya"
                    >
                      <ChevronLeft className="w-3.5 h-3.5" />
                    </button>
                    {Array.from({ length: totalMonthPages }, (_, idx) => {
                      const p = idx + 1;
                      return (
                        <button
                          key={p}
                          type="button"
                          onClick={() => setMonthPage(p)}
                          className={`w-7 h-7 rounded-lg text-[11px] font-bold cursor-pointer ${
                            p === safeMonthPage
                              ? 'bg-[#1E40AF] text-white'
                              : 'bg-slate-50 border border-slate-200 text-[#0E234E] hover:bg-slate-100'
                          }`}
                        >
                          {p}
                        </button>
                      );
                    })}
                    <button
                      type="button"
                      onClick={() => setMonthPage((p) => Math.min(totalMonthPages, p + 1))}
                      disabled={safeMonthPage >= totalMonthPages}
                      className="w-7 h-7 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 disabled:opacity-40 flex items-center justify-center cursor-pointer disabled:cursor-default"
                      aria-label="Halaman berikutnya"
                    >
                      <ChevronRight className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              )}
            </div>
          )}

          {step === 'input' && (
            <>
              <div className="px-3 py-2 rounded-xl bg-[#F8FAFC] border border-slate-200 flex items-center justify-between gap-2 text-xs">
                <span className="text-slate-600 font-medium">Bulan Terpilih:</span>
                <span className="font-bold text-[#1E40AF]">{formatMonthTitleFromYm(monthId)}</span>
              </div>

              <div>
                <span className="block text-xs font-semibold text-slate-700 mb-1.5">
                  Kategori Transaksi
                </span>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                  {CATEGORY_OPTIONS.map((opt) => (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => setType(opt.id)}
                      className={`p-2 rounded-xl text-left border transition-colors cursor-pointer ${
                        type === opt.id
                          ? opt.activeClass
                          : 'bg-slate-50 text-slate-700 border-slate-200 hover:bg-slate-100'
                      }`}
                    >
                      <div className="text-xs font-bold leading-tight">{opt.label}</div>
                      <div
                        className={`text-[10px] mt-0.5 ${
                          type === opt.id ? 'text-white/85' : 'text-slate-500'
                        }`}
                      >
                        {opt.hint}
                      </div>
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <div className="flex items-center justify-between gap-2 mb-1">
                  <label className="block text-xs font-semibold text-slate-700">
                    Tanggal Transaksi
                  </label>
                  <span className="text-[11px] font-semibold text-[#1E40AF]">
                    {formatShortIndonesianDate(syncDateToYm(date || getDefaultRecapDateForBook(monthId), monthId))}
                  </span>
                </div>
                <input
                  type="date"
                  min={getMonthDateBounds(monthId).minDate}
                  max={getMonthDateBounds(monthId).maxDate}
                  value={syncDateToYm(date || getDefaultRecapDateForBook(monthId), monthId)}
                  onChange={(e) => {
                    setDate(
                      e.target.value
                        ? syncDateToYm(e.target.value, monthId)
                        : getDefaultRecapDateForBook(monthId)
                    );
                    if (formWarning) setFormWarning(null);
                  }}
                  className="w-full h-9 px-3 rounded-xl bg-white border border-slate-200 text-xs font-semibold text-[#0E234E] cursor-pointer focus:outline-none focus:ring-2 focus:ring-[#1E40AF]/25"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Nominal (Rupiah) *
                </label>
                <div className="relative">
                  <span className="absolute left-3 top-1/2 -translate-y-1/2 text-sm font-bold text-[#1E40AF]">
                    Rp
                  </span>
                  <input
                    type="text"
                    inputMode="numeric"
                    placeholder="0"
                    value={amountText}
                    onChange={(e) => {
                      setAmountText(formatInputDots(e.target.value));
                      if (formWarning) setFormWarning(null);
                    }}
                    className="w-full h-10 pl-10 pr-3 rounded-xl bg-slate-50 border border-slate-200 text-base font-bold tabular-nums text-[#0E234E] placeholder:text-slate-400"
                  />
                </div>
              </div>

              <div className={`grid grid-cols-1 ${type === 'Data Aset' ? 'sm:grid-cols-2' : ''} gap-2.5`}>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Keterangan Transaksi
                  </label>
                  <input
                    type="text"
                    placeholder={
                      type === 'Data Aset'
                        ? 'Contoh: Mesin kasir / etalase'
                        : type === 'Operasional'
                          ? 'Contoh: Bayar listrik, wifi & gaji mingguan'
                          : type === 'HPP'
                            ? 'Contoh: Belanja bahan baku & kemasan'
                            : 'Contoh: Penjualan harian kasir & QRIS'
                    }
                    value={title}
                    onChange={(e) => {
                      setTitle(e.target.value);
                      if (formWarning) setFormWarning(null);
                    }}
                    className="w-full h-9 px-3 rounded-xl bg-slate-50 border border-slate-200 text-xs"
                  />
                </div>

                {type === 'Data Aset' && (
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                      Lokasi / Vendor Aset
                    </label>
                    <input
                      type="text"
                      placeholder="Contoh: Outlet Tebet"
                      value={entity}
                      onChange={(e) => setEntity(e.target.value)}
                      className="w-full h-9 px-3 rounded-xl bg-slate-50 border border-slate-200 text-xs"
                    />
                  </div>
                )}
              </div>

              {formWarning && (
                <div
                  role="alert"
                  className="flex items-start gap-2 p-2.5 rounded-xl bg-amber-50 border border-amber-200 text-amber-900 text-xs font-medium"
                >
                  <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
                  <span>{formWarning}</span>
                </div>
              )}
            </>
          )}
        </div>

        <div className="px-5 py-3 bg-slate-50 border-t border-slate-100 flex flex-wrap items-center justify-between gap-2 shrink-0">
          {step === 'period' ? (
            <>
              <span className="text-[11px] text-slate-500">
                Pilih rentang bulan lalu klik Tampilkan Bulan
              </span>
              <div className="flex items-center gap-2 ml-auto">
                <button
                  type="button"
                  onClick={onClose}
                  className="px-4 py-2 rounded-lg text-xs font-semibold text-slate-600 hover:bg-slate-200/60 cursor-pointer"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 rounded-lg bg-[#1E40AF] hover:bg-[#1E3A8A] text-white text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
                >
                  <Calendar className="w-3.5 h-3.5" />
                  <span>Tampilkan Bulan</span>
                </button>
              </div>
            </>
          ) : step === 'months' ? (
            <>
              <button
                type="button"
                onClick={() => setStep('period')}
                className="px-3 py-2 rounded-lg text-xs font-semibold text-[#1E40AF] hover:bg-[#EFF6FF] inline-flex items-center gap-1 cursor-pointer"
              >
                <ArrowLeft className="w-3.5 h-3.5" />
                <span>Ubah Pilihan Bulan</span>
              </button>
              <button
                type="button"
                onClick={onClose}
                className="px-4 py-2 rounded-lg bg-slate-200/80 hover:bg-slate-300/70 text-[#0E234E] text-xs font-bold cursor-pointer"
              >
                Tutup
              </button>
            </>
          ) : (
            <>
              <button
                type="button"
                onClick={() => setStep('months')}
                className="px-3 py-2 rounded-lg text-xs font-semibold text-[#1E40AF] hover:bg-[#EFF6FF] inline-flex items-center gap-1 cursor-pointer"
              >
                <ArrowLeft className="w-3.5 h-3.5" />
                <span>Pilih Bulan Lain</span>
              </button>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={onClose}
                  className="px-4 py-2 rounded-lg text-xs font-semibold text-slate-600 hover:bg-slate-200/60 cursor-pointer"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 rounded-lg bg-[#1E40AF] hover:bg-[#1E3A8A] text-white text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
                >
                  <CheckCircle2 className="w-3.5 h-3.5" />
                  <span>Simpan ke Buku Kas</span>
                </button>
              </div>
            </>
          )}
        </div>
      </form>
    </div>
  );
};
