import {
  MonthlyBook,
  Outlet,
  PeriodSetupConfig,
  PiutangItem,
  PiutangReceipt,
  Transaction,
  UtangItem,
  UtangPayment,
} from '../types';

export const INDONESIAN_MONTHS = [
  'Januari',
  'Februari',
  'Maret',
  'April',
  'Mei',
  'Juni',
  'Juli',
  'Agustus',
  'September',
  'Oktober',
  'November',
  'Desember',
];

export const INDONESIAN_SHORT_MONTHS = [
  'Jan',
  'Feb',
  'Mar',
  'Apr',
  'Mei',
  'Jun',
  'Jul',
  'Agu',
  'Sep',
  'Okt',
  'Nov',
  'Des',
];

export const BUSINESS_CATEGORIES = [
  'Makanan & Minuman',
  'Toko Kelontong & Sembako',
  'Ritel & Minimarket',
  'Fashion & Pakaian',
  'Kerajinan & Kriya',
  'Jasa & Layanan',
  'Bengkel & Otomotif',
] as const;

export function formatIDR(amount: number): string {
  const abs = Math.round(Math.abs(amount));
  const formatted = abs.toString().replace(/\B(?=(\d{3})+(?!\d))/g, '.');
  return amount < 0 ? `-Rp ${formatted}` : `Rp ${formatted}`;
}

export function formatTightIDR(amount: number): string {
  const abs = Math.round(Math.abs(amount));
  const formatted = abs.toString().replace(/\B(?=(\d{3})+(?!\d))/g, '.');
  return amount < 0 ? `-Rp${formatted}` : `Rp${formatted}`;
}

export function formatShortIDR(amount: number): string {
  const jt = amount / 1_000_000;
  return `Rp ${jt.toFixed(1).replace('.', ',')} jt`;
}

export function formatInputDots(raw: string): string {
  const digits = raw.replace(/\D/g, '');
  if (!digits) return '';
  return parseInt(digits, 10).toString().replace(/\B(?=(\d{3})+(?!\d))/g, '.');
}

export function parseDigits(raw: string): number {
  const digits = raw.replace(/\D/g, '');
  return digits ? parseInt(digits, 10) : 0;
}

export function getTodayIsoDate(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function offsetIsoDateFromToday(daysOffset: number): string {
  const now = new Date();
  const d = new Date(now.getFullYear(), now.getMonth(), now.getDate() + daysOffset);
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

export function computeDueDaysRemaining(dueDateIso: string, referenceDate?: Date): number {
  const parts = dueDateIso.split('-').map(Number);
  if (parts.length !== 3 || parts.some(Number.isNaN)) return 0;
  const [y, m, d] = parts;
  const dueMidnight = new Date(y, m - 1, d).getTime();
  const ref = referenceDate ?? new Date();
  const todayMidnight = new Date(ref.getFullYear(), ref.getMonth(), ref.getDate()).getTime();
  return Math.round((dueMidnight - todayMidnight) / 86_400_000);
}

export function formatDueCountdownLabel(
  dueDateIso: string,
  isPaid: boolean,
  mode: 'utang' | 'piutang' = 'utang'
): {
  days: number;
  label: string;
  isOverdue: boolean;
  isDueToday: boolean;
  isUrgent: boolean;
} {
  const days = computeDueDaysRemaining(dueDateIso);
  if (isPaid) {
    return { days, label: 'Lunas', isOverdue: false, isDueToday: false, isUrgent: false };
  }
  if (days < 0) {
    return {
      days,
      label: `Terlambat ${Math.abs(days)} Hari`,
      isOverdue: true,
      isDueToday: false,
      isUrgent: true,
    };
  }
  if (days === 0) {
    return {
      days,
      label: 'Jatuh Tempo Hari Ini',
      isOverdue: false,
      isDueToday: true,
      isUrgent: true,
    };
  }
  if (mode === 'piutang') {
    return {
      days,
      label: days <= 2 ? `Prioritas Tagih (${days} Hari)` : `Tempo ${days} Hari`,
      isOverdue: false,
      isDueToday: false,
      isUrgent: days <= 2,
    };
  }
  return {
    days,
    label: `Sisa ${days} Hari`,
    isOverdue: false,
    isDueToday: false,
    isUrgent: days <= 6,
  };
}

export function normalizeWhatsappIndo(raw: string): string {
  const digits = raw.replace(/\D/g, '');
  if (!digits) return '';
  if (digits.startsWith('62')) return digits;
  if (digits.startsWith('0')) return `62${digits.slice(1)}`;
  if (digits.startsWith('8')) return `62${digits}`;
  return digits;
}

export function buildPolitePiutangWaMessage(params: {
  customerName: string;
  invoiceNo: string;
  description: string;
  totalAmount?: number;
  remainingAmount: number;
  dueDate: string;
  dueDaysRemaining: number;
  businessName?: string;
  variant?: 'reminder' | 'formal';
}): string {
  const {
    customerName,
    invoiceNo,
    description,
    totalAmount,
    remainingAmount,
    dueDate,
    dueDaysRemaining,
    businessName = 'Usaha Kami',
    variant = 'reminder',
  } = params;

  const cleanRecipient = customerName.trim();
  const formattedDue = formatShortIndonesianDate(dueDate);
  const formattedTotal = formatIDR(
    typeof totalAmount === 'number' && totalAmount > 0 ? totalAmount : remainingAmount
  );
  const formattedRemaining = formatIDR(remainingAmount);
  const hasPartialPayment =
    typeof totalAmount === 'number' && totalAmount > remainingAmount;

  const tempoClause =
    dueDaysRemaining < 0
      ? `telah melewati jatuh tempo pada ${formattedDue} (${Math.abs(dueDaysRemaining)} hari yang lalu)`
      : dueDaysRemaining === 0
        ? `jatuh tempo pada hari ini, ${formattedDue}`
        : `akan jatuh tempo pada ${formattedDue} (${dueDaysRemaining} hari ke depan)`;

  const detailPoints = [
    `• Nama Pelanggan: ${cleanRecipient}`,
    `• No. Piutang: ${invoiceNo}`,
    `• Keterangan: ${description}`,
    `• Total Piutang: ${formattedTotal}`,
    ...(hasPartialPayment ? [`• Sisa Tagihan: ${formattedRemaining}`] : []),
    `• Tanggal Jatuh Tempo: ${formattedDue}`,
  ];

  if (variant === 'formal') {
    return [
      `Dengan hormat, Bapak/Ibu ${cleanRecipient}.`,
      '',
      `Perkenalkan kami dari ${businessName}. Melalui pesan ini kami bermaksud menyampaikan konfirmasi resmi terkait pencatatan tagihan piutang berikut:`,
      ...detailPoints,
      '',
      `Tagihan tersebut tercatat ${tempoClause}.`,
      `Apabila Bapak/Ibu telah melakukan pembayaran atau memerlukan penyesuaian jadwal pelunasan, mohon berkenan mengonfirmasi serta mengirimkan bukti transfer agar segera kami catat dan verifikasi di pembukuan kami.`,
      '',
      `Atas perhatian, kepercayaan, dan kerja sama baik Bapak/Ibu, kami ucapkan terima kasih.`,
      `Hormat kami,`,
      `${businessName}`,
    ].join('\n');
  }

  return [
    `Assalamu'alaikum / Selamat sejahtera, Bapak/Ibu ${cleanRecipient}.`,
    '',
    `Dengan hormat, kami dari ${businessName} bermaksud menyampaikan pengingat halus mengenai tagihan piutang dengan rincian berikut:`,
    ...detailPoints,
    '',
    `Status jatuh tempo saat ini ${tempoClause}.`,
    `Apabila Bapak/Ibu berkenan melakukan pelunasan atau konfirmasi jadwal pembayaran, silakan membalas pesan ini. Apabila pembayaran sudah dilakukan sebelumnya, mohon berkenan mengirimkan bukti transfernya agar segera kami perbarui.`,
    '',
    `Terima kasih banyak atas kerja sama dan kepercayaannya. Semoga usaha Bapak/Ibu senantiasa lancar.`,
    `Hormat kami,`,
    `${businessName}`,
  ].join('\n');
}

export function getCurrentYearMonth(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  return `${y}-${m}`;
}

export function normalizeBookIdToYm(bookId: string): string {
  if (/^\d{4}-\d{2}$/.test(bookId)) return bookId;
  const recent6 = getMonthRange(getCurrentYearMonth(), 6);
  const legacyOrder: Record<string, number> = {
    'book-okt': 0,
    'book-nov': 1,
    'book-des': 2,
    'book-jan': 3,
    'book-feb': 4,
    'book-mar': 5,
  };
  const idx = legacyOrder[bookId];
  return typeof idx === 'number' && recent6[idx] ? recent6[idx] : getCurrentYearMonth();
}

export function parseYearMonth(ymOrBookId: string): {
  year: number;
  monthIndex: number; // 0-11
  ym: string;
} {
  const ym = normalizeBookIdToYm(ymOrBookId);
  const [yStr, mStr] = ym.split('-');
  const now = new Date();
  const year = Number(yStr) || now.getFullYear();
  const monthNum = Math.min(12, Math.max(1, Number(mStr) || now.getMonth() + 1));
  return {
    year,
    monthIndex: monthNum - 1,
    ym: `${year}-${String(monthNum).padStart(2, '0')}`,
  };
}

export function formatMonthTitleFromYm(ymOrBookId: string): string {
  const { year, monthIndex } = parseYearMonth(ymOrBookId);
  return `${INDONESIAN_MONTHS[monthIndex]} ${year}`;
}

export function formatShortMonthFromYm(ymOrBookId: string): string {
  const { year, monthIndex } = parseYearMonth(ymOrBookId);
  return `${INDONESIAN_SHORT_MONTHS[monthIndex]} ${String(year).slice(-2)}`;
}

export function getDaysInYm(ymOrBookId: string): number {
  const { year, monthIndex } = parseYearMonth(ymOrBookId);
  return new Date(year, monthIndex + 1, 0).getDate();
}

/** Format angka desimal gaya Indonesia (koma sebagai pemisah desimal), mis. 23,8. */
export function formatDec(value: number, digits = 1): string {
  if (!Number.isFinite(value)) return '0';
  return value.toFixed(digits).replace('.', ',');
}

/** Posisi hari berjalan pada suatu bulan (memakai jumlah hari nyata bulan & tahun tsb). */
export function getMonthProgress(
  ymOrBookId: string,
  today: Date = new Date()
): { isCurrentMonth: boolean; isPartial: boolean; dayOfMonth: number; daysInMonth: number } {
  const ym = normalizeBookIdToYm(ymOrBookId);
  const daysInMonth = getDaysInYm(ym);
  const todayYm = `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, '0')}`;
  const isCurrentMonth = ym === todayYm;
  const dayOfMonth = isCurrentMonth ? today.getDate() : daysInMonth;
  return {
    isCurrentMonth,
    // Bulan berjalan dianggap belum lengkap sampai hari terakhirnya.
    isPartial: isCurrentMonth && dayOfMonth < daysInMonth,
    dayOfMonth,
    daysInMonth,
  };
}

/** Total hari nyata pada rentang bulan (mis. Okt+Nov+Des 2026 = 92 hari, bukan 90). */
export function getTotalDaysInYms(yms: string[]): number {
  return yms.reduce((sum, ym) => sum + getDaysInYm(ym), 0);
}

export function getMonthDateBounds(ymOrBookId: string): { minDate: string; maxDate: string } {
  const { year, monthIndex, ym } = parseYearMonth(ymOrBookId);
  const lastDay = new Date(year, monthIndex + 1, 0).getDate();
  return {
    minDate: `${ym}-01`,
    maxDate: `${ym}-${String(lastDay).padStart(2, '0')}`,
  };
}

export function syncDateToYm(currentDate: string, targetYmOrBookId: string): string {
  const { year, monthIndex, ym } = parseYearMonth(targetYmOrBookId);
  const lastDay = new Date(year, monthIndex + 1, 0).getDate();
  const parsedDay = Number(currentDate.split('-')[2]);
  const defaultDay = Math.min(new Date().getDate(), lastDay);
  const day =
    !Number.isNaN(parsedDay) && parsedDay >= 1
      ? Math.min(parsedDay, lastDay)
      : defaultDay;
  return `${ym}-${String(day).padStart(2, '0')}`;
}

export function formatShortIndonesianDate(isoDate: string): string {
  const parts = isoDate.split('-').map(Number);
  if (parts.length !== 3 || parts.some(Number.isNaN)) return isoDate;
  const [year, month, day] = parts;
  const monthLabel = INDONESIAN_SHORT_MONTHS[month - 1] ?? '';
  return `${day} ${monthLabel} ${year}`;
}

export function clampMonthSpan(span: number): number {
  if (!Number.isFinite(span)) return 1;
  return Math.min(24, Math.max(1, Math.round(span)));
}

export function getMonthRange(anchorYm: string, span: number): string[] {
  const safeSpan = clampMonthSpan(span);
  const { year, monthIndex } = parseYearMonth(anchorYm);
  const list: string[] = [];
  for (let offset = safeSpan - 1; offset >= 0; offset -= 1) {
    const d = new Date(year, monthIndex - offset, 1);
    const y = d.getFullYear();
    const m = String(d.getMonth() + 1).padStart(2, '0');
    list.push(`${y}-${m}`);
  }
  return list;
}

export function monthsBetweenInclusive(startYm: string, endYm: string): number {
  const start = parseYearMonth(startYm);
  const end = parseYearMonth(endYm);
  return (end.year - start.year) * 12 + (end.monthIndex - start.monthIndex) + 1;
}

export function getEarliestAllowedYearMonth(referenceYm = getCurrentYearMonth()): string {
  return getMonthRange(referenceYm, 24)[0];
}

export function clampToMaxYm(ym: string, maxYm = getCurrentYearMonth()): string {
  const normalized = normalizeBookIdToYm(ym);
  return normalized > maxYm ? maxYm : normalized;
}

export function pruneBooksTo24Months(
  books: MonthlyBook[],
  referenceYm = getCurrentYearMonth()
): MonthlyBook[] {
  const earliestAllowed = getEarliestAllowedYearMonth(referenceYm);
  return books.filter((b) => {
    const ym = normalizeBookIdToYm(b.id);
    return ym >= earliestAllowed && ym <= referenceYm;
  });
}

export function getAvailableYears(books: MonthlyBook[]): number[] {
  const currentYear = new Date().getFullYear();
  let minYear = Math.min(currentYear - 2, currentYear);
  for (const b of books) {
    const { year } = parseYearMonth(b.id);
    if (year < minYear) minYear = year;
  }
  const years: number[] = [];
  for (let y = minYear; y <= currentYear; y += 1) {
    years.push(y);
  }
  return years;
}

export function bookHasData(book?: MonthlyBook): boolean {
  if (!book) return false;
  return (
    book.omzet > 0 ||
    book.hpp > 0 ||
    book.opex > 0 ||
    (book.aset ?? 0) > 0 ||
    (book.dailyEntries?.length ?? 0) > 0
  );
}

export function getSuggestedAnchorMonth(books: MonthlyBook[]): string {
  const validBooks = pruneBooksTo24Months(books);
  const populated = validBooks
    .filter((b) => bookHasData(b))
    .map((b) => normalizeBookIdToYm(b.id))
    .sort((a, b) => a.localeCompare(b));
  if (populated.length > 0) {
    return clampToMaxYm(populated[populated.length - 1]);
  }
  return getCurrentYearMonth();
}

export function getSuggestedPeriodSetup(
  books: MonthlyBook[],
  referenceYm = getCurrentYearMonth()
): PeriodSetupConfig | null {
  const validBooks = pruneBooksTo24Months(books, referenceYm);
  const populatedYms = validBooks
    .filter((b) => bookHasData(b))
    .map((b) => normalizeBookIdToYm(b.id))
    .sort((a, b) => a.localeCompare(b));

  if (populatedYms.length === 0) {
    return null;
  }

  const earliestPopulated = populatedYms[0];
  const latestPopulated = populatedYms[populatedYms.length - 1];
  const spanFromEarliestToNow = clampMonthSpan(
    monthsBetweenInclusive(earliestPopulated, referenceYm)
  );

  if (populatedYms.length === 1 && earliestPopulated === referenceYm) {
    return { span: 1, anchorMonth: referenceYm };
  }

  if (latestPopulated === referenceYm) {
    return {
      span: clampMonthSpan(
        Math.max(populatedYms.length === 1 ? 1 : 3, spanFromEarliestToNow)
      ),
      anchorMonth: referenceYm,
    };
  }

  return {
    span: spanFromEarliestToNow,
    anchorMonth: referenceYm,
  };
}

export function normalizePeriodSetupToCurrentMonth(
  setup: PeriodSetupConfig | null | undefined,
  books: MonthlyBook[],
  referenceYm = getCurrentYearMonth()
): PeriodSetupConfig | null {
  if (!setup) return null;

  const clampedSpan = clampMonthSpan(setup.span);
  const anchor = normalizeBookIdToYm(setup.anchorMonth);

  if (anchor >= referenceYm) {
    return { span: clampedSpan, anchorMonth: referenceYm };
  }

  const earliestAllowed = getEarliestAllowedYearMonth(referenceYm);
  const validBooks = pruneBooksTo24Months(books, referenceYm);
  const validPopulatedYms = validBooks
    .filter((b) => bookHasData(b))
    .map((b) => normalizeBookIdToYm(b.id))
    .sort((a, b) => a.localeCompare(b));

  if (anchor < earliestAllowed) {
    if (validPopulatedYms.length > 0) {
      return getSuggestedPeriodSetup(validBooks, referenceYm);
    }
    return null;
  }

  const oldStart = getMonthRange(anchor, clampedSpan)[0];
  const effectiveStart = oldStart < earliestAllowed ? earliestAllowed : oldStart;
  const nextSpan = clampMonthSpan(monthsBetweenInclusive(effectiveStart, referenceYm));
  return {
    span: nextSpan,
    anchorMonth: referenceYm,
  };
}

export function createEmptyBookForYm(
  ym: string,
  indexLabel = 'PERIODE TERPILIH',
  isCurrentMonth = false
): MonthlyBook {
  const normalized = normalizeBookIdToYm(ym);
  return {
    id: normalized,
    monthIndexLabel: indexLabel,
    monthTitle: formatMonthTitleFromYm(normalized),
    mode: 'Harian',
    completenessLabel: 'Belum Ada Catatan',
    isCurrentMonth,
    omzet: 0,
    hpp: 0,
    opex: 0,
    aset: 0,
    dailyEntries: [],
    projectedOmzet: 0,
    projectedNet: 0,
  };
}

export function getDefaultRecapDateForBook(bookId: string): string {
  const { year, monthIndex, ym } = parseYearMonth(bookId);
  const lastDay = new Date(year, monthIndex + 1, 0).getDate();
  if (ym === getCurrentYearMonth()) {
    const todayDay = Math.min(new Date().getDate(), lastDay);
    return `${ym}-${String(todayDay).padStart(2, '0')}`;
  }
  return `${ym}-${String(lastDay).padStart(2, '0')}`;
}

function dayInYm(ym: string, desiredDay: number): string {
  const { year, monthIndex } = parseYearMonth(ym);
  const maxAllowed =
    ym === getCurrentYearMonth()
      ? Math.min(new Date().getDate(), new Date(year, monthIndex + 1, 0).getDate())
      : new Date(year, monthIndex + 1, 0).getDate();
  const safeDay = Math.max(1, Math.min(desiredDay, maxAllowed));
  return `${ym}-${String(safeDay).padStart(2, '0')}`;
}

export const INITIAL_OUTLETS: Outlet[] = [
  { id: 'tebet', name: 'Cabang Utama - Tebet', shortName: 'Tebet', address: 'Jl. Tebet Raya No. 42, Jakarta Selatan' },
  { id: 'bsd', name: 'Cabang 2 - BSD Ruko', shortName: 'BSD Ruko', address: 'Ruko Golden Boulevard Blok C-12, Tangerang' },
  { id: 'juanda', name: 'Kios Stasiun Juanda', shortName: 'Kios Juanda', address: 'Area Kuliner Stasiun Juanda, Jakarta Pusat' },
  { id: 'kemang', name: 'Cabang Baru - Kemang', shortName: 'Kemang', address: 'Jl. Kemang Raya No. 18, Jakarta Selatan' },
];

const TODAY_COMPACT = getTodayIsoDate().replace(/-/g, '');
const YESTERDAY_COMPACT = offsetIsoDateFromToday(-1).replace(/-/g, '');

export const INITIAL_TRANSACTIONS: Transaction[] = [
  {
    id: 'trx-1',
    code: `TRX-${TODAY_COMPACT}-001`,
    dateLabel: 'Hari ini, 14:20',
    title: 'Penjualan Grosir Sembako',
    entity: 'Transaksi Kas Toko',
    outletId: 'tebet',
    outletName: 'Tebet',
    type: 'Pemasukan',
    amount: 3450000,
    status: 'Berhasil',
  },
  {
    id: 'trx-2',
    code: `TRX-${TODAY_COMPACT}-002`,
    dateLabel: 'Hari ini, 11:05',
    title: 'Restok Minyak Goreng & Beras',
    entity: 'Belanja Bahan Pokok',
    outletId: 'bsd',
    outletName: 'BSD Ruko',
    type: 'HPP',
    amount: 5200000,
    status: 'Berhasil',
  },
  {
    id: 'trx-3',
    code: `TRX-${TODAY_COMPACT}-003`,
    dateLabel: 'Hari ini, 09:30',
    title: 'Pembayaran Tagihan Listrik & Wifi',
    entity: 'Beban Operasional Bulanan',
    outletId: 'tebet',
    outletName: 'Tebet',
    type: 'Operasional',
    amount: 820000,
    status: 'Lunas',
  },
  {
    id: 'trx-4',
    code: `TRX-${YESTERDAY_COMPACT}-018`,
    dateLabel: 'Kemarin, 19:45',
    title: 'Rekap Transaksi QRIS Harian',
    entity: 'Transaksi QRIS Harian',
    outletId: 'juanda',
    outletName: 'Kios Juanda',
    type: 'Pemasukan',
    amount: 2180000,
    status: 'Settled',
  },
  {
    id: 'trx-5',
    code: `TRX-${YESTERDAY_COMPACT}-017`,
    dateLabel: 'Kemarin, 15:10',
    title: 'Pengadaan Etalase & Timbangan Digital',
    entity: 'Aset Peralatan Toko',
    outletId: 'tebet',
    outletName: 'Tebet',
    type: 'Data Aset',
    amount: 3500000,
    status: 'Lunas',
  },
];

const INITIAL_3M = getMonthRange(getCurrentYearMonth(), 3);
const INIT_YM_1 = INITIAL_3M[0];
const INIT_YM_2 = INITIAL_3M[1];
const INIT_YM_3 = INITIAL_3M[2];

export const INITIAL_MONTHLY_BOOKS: MonthlyBook[] = [
  {
    id: INIT_YM_1,
    monthIndexLabel: 'BULAN KE-1',
    monthTitle: formatMonthTitleFromYm(INIT_YM_1),
    mode: 'Sekaligus',
    completenessLabel: 'Lengkap',
    omzet: 38500000,
    hpp: 19800000,
    opex: 6200000,
    aset: 2500000,
    dailyEntries: [],
  },
  {
    id: INIT_YM_2,
    monthIndexLabel: 'BULAN KE-2',
    monthTitle: formatMonthTitleFromYm(INIT_YM_2),
    mode: 'Sekaligus',
    completenessLabel: 'Lengkap',
    omzet: 41000000,
    hpp: 21200000,
    opex: 6400000,
    aset: 1800000,
    dailyEntries: [],
  },
  {
    id: INIT_YM_3,
    monthIndexLabel: 'BULAN BERJALAN',
    monthTitle: formatMonthTitleFromYm(INIT_YM_3),
    mode: 'Harian',
    completenessLabel: '6 Hari Tercatat',
    isCurrentMonth: true,
    omzet: 45000000,
    hpp: 22770000,
    opex: 6600000,
    aset: 3500000,
    dailyEntries: [
      {
        id: 'de-1',
        date: dayInYm(INIT_YM_3, 8),
        category: 'Pemasukan',
        amount: 9200000,
        note: 'Penjualan harian kasir & QRIS',
        outletId: 'tebet',
        outletName: 'Tebet',
      },
      {
        id: 'de-2',
        date: dayInYm(INIT_YM_3, 8),
        category: 'Operasional',
        amount: 2400000,
        note: 'Tagihan listrik, air, internet & kurir harian',
        outletId: 'bsd',
        outletName: 'BSD Ruko',
      },
      {
        id: 'de-3',
        date: dayInYm(INIT_YM_3, 7),
        category: 'Pemasukan',
        amount: 11400000,
        note: 'Penjualan harian katering & grosir',
        outletId: 'tebet',
        outletName: 'Tebet',
      },
      {
        id: 'de-4',
        date: dayInYm(INIT_YM_3, 6),
        category: 'HPP',
        amount: 12770000,
        note: 'Belanja bahan baku mingguan & kemasan',
        outletId: 'bsd',
        outletName: 'BSD Ruko',
      },
      {
        id: 'de-5',
        date: dayInYm(INIT_YM_3, 5),
        category: 'Data Aset',
        amount: 3500000,
        note: 'Pengadaan etalase kaca & timbangan digital',
        outletId: 'tebet',
        outletName: 'Tebet',
      },
      {
        id: 'de-6',
        date: dayInYm(INIT_YM_3, 4),
        category: 'Pemasukan',
        amount: 12900000,
        note: 'Penjualan harian paket sembako & retail',
        outletId: 'bsd',
        outletName: 'BSD Ruko',
      },
      {
        id: 'de-7',
        date: dayInYm(INIT_YM_3, 3),
        category: 'HPP',
        amount: 10000000,
        note: 'Restok minyak goreng, beras & tepung',
        outletId: 'tebet',
        outletName: 'Tebet',
      },
      {
        id: 'de-8',
        date: dayInYm(INIT_YM_3, 2),
        category: 'Operasional',
        amount: 4200000,
        note: 'Gaji mingguan karyawan & kebersihan ruko',
        outletId: 'tebet',
        outletName: 'Tebet',
      },
      {
        id: 'de-9',
        date: dayInYm(INIT_YM_3, 1),
        category: 'Pemasukan',
        amount: 11500000,
        note: 'Penjualan harian outlet & pesanan mitra',
        outletId: 'juanda',
        outletName: 'Kios Juanda',
      },
    ],
    projectedOmzet: 48650000,
    projectedNet: 18240000,
  },
];

/**
 * Jenis pembayaran yang sudah masuk pada sebuah piutang:
 * 'dp' = baru uang muka (belum ada cicilan lain), 'cicilan' = ada pembayaran setelah DP / pembayaran bertahap.
 */
export function getPiutangPaymentKind(
  item: PiutangItem,
  receipts: PiutangReceipt[]
): 'none' | 'dp' | 'cicilan' {
  if (item.paidAmount <= 0) return 'none';
  const dpReceipt = receipts.find(
    (r) =>
      r.id === `rec-dp-${item.id}` ||
      (r.channel === 'Uang Muka (DP)' &&
        r.customerName === item.customerName &&
        r.amount === item.paidAmount)
  );
  if (dpReceipt && dpReceipt.amount >= item.paidAmount) return 'dp';
  return 'cicilan';
}

export function buildBulkEntriesForBook(params: {
  bookId: string;
  date: string;
  omzet: number;
  hpp: number;
  opex: number;
  aset: number;
  outletId?: Exclude<Outlet['id'], 'all'>;
  outletName?: string;
}): MonthlyBook['dailyEntries'] {
  const { bookId, date, omzet, hpp, opex, aset, outletId, outletName } = params;
  const entries: NonNullable<MonthlyBook['dailyEntries']> = [];
  const prefix = outletId ? `bulk-${outletId}-${bookId}` : `bulk-${bookId}-${Date.now()}`;

  if (omzet > 0) {
    entries.push({
      id: `${prefix}-omzet`,
      date,
      category: 'Pemasukan',
      amount: omzet,
      note: 'Rekap Sekaligus Bulanan (Pemasukan)',
      outletId,
      outletName,
    });
  }
  if (hpp > 0) {
    entries.push({
      id: `${prefix}-hpp`,
      date,
      category: 'HPP',
      amount: hpp,
      note: 'Rekap Sekaligus Bulanan (HPP)',
      outletId,
      outletName,
    });
  }
  if (opex > 0) {
    entries.push({
      id: `${prefix}-opex`,
      date,
      category: 'Operasional',
      amount: opex,
      note: 'Rekap Sekaligus Bulanan (Operasional)',
      outletId,
      outletName,
    });
  }
  if (aset > 0) {
    entries.push({
      id: `${prefix}-aset`,
      date,
      category: 'Data Aset',
      amount: aset,
      note: 'Rekap Sekaligus Bulanan (Data Aset)',
      outletId,
      outletName,
    });
  }

  return entries;
}

export function createEmptyBooks(): MonthlyBook[] {
  return [];
}

function buildOutletBooks(ratio: number, outletId: 'tebet' | 'bsd' | 'juanda'): MonthlyBook[] {
  const shortNameMap: Record<'tebet' | 'bsd' | 'juanda', string> = {
    tebet: 'Tebet',
    bsd: 'BSD Ruko',
    juanda: 'Kios Juanda',
  };

  return INITIAL_MONTHLY_BOOKS.map((book) => {
    if (book.id === INIT_YM_3) {
      const entries = (book.dailyEntries ?? []).filter((e) => e.outletId === outletId);
      const omzet = entries.filter((e) => e.category === 'Pemasukan').reduce((s, e) => s + e.amount, 0);
      const hpp = entries.filter((e) => e.category === 'HPP').reduce((s, e) => s + e.amount, 0);
      const opex = entries.filter((e) => e.category === 'Operasional').reduce((s, e) => s + e.amount, 0);
      const aset = entries.filter((e) => e.category === 'Data Aset').reduce((s, e) => s + e.amount, 0);
      const uniqueDays = new Set(entries.map((e) => e.date)).size;
      return {
        ...book,
        omzet,
        hpp,
        opex,
        aset,
        dailyEntries: entries,
        completenessLabel: uniqueDays > 0 ? `${uniqueDays} Hari Tercatat` : 'Belum Ada Catatan',
      };
    }

    const omzet = Math.round((book.omzet * ratio) / 10000) * 10000;
    const hpp = Math.round((book.hpp * ratio) / 10000) * 10000;
    const opex = Math.round((book.opex * ratio) / 10000) * 10000;
    const aset = Math.round((book.aset * ratio) / 10000) * 10000;

    return {
      ...book,
      omzet,
      hpp,
      opex,
      aset,
      dailyEntries: buildBulkEntriesForBook({
        bookId: book.id,
        date: getDefaultRecapDateForBook(book.id),
        omzet,
        hpp,
        opex,
        aset,
        outletId,
        outletName: shortNameMap[outletId],
      }),
    };
  });
}

export const INITIAL_BOOKS_BY_OUTLET: Record<string, MonthlyBook[]> = {
  tebet: buildOutletBooks(0.5, 'tebet'),
  bsd: buildOutletBooks(0.32, 'bsd'),
  juanda: buildOutletBooks(0.18, 'juanda'),
  kemang: createEmptyBooks(),
};

export function aggregateOutletBooks(booksByOutlet: Record<string, MonthlyBook[]>): MonthlyBook[] {
  const referenceYm = getCurrentYearMonth();
  const earliestAllowed = getMonthRange(referenceYm, 24)[0];
  const byId = new Map<string, MonthlyBook[]>();
  for (const list of Object.values(booksByOutlet)) {
    for (const book of list) {
      const normalizedId = normalizeBookIdToYm(book.id);
      if (normalizedId < earliestAllowed || normalizedId > referenceYm) {
        continue;
      }
      const bucket = byId.get(normalizedId) ?? [];
      bucket.push({
        ...book,
        id: normalizedId,
        monthTitle: formatMonthTitleFromYm(normalizedId),
      });
      byId.set(normalizedId, bucket);
    }
  }

  const sortedIds = Array.from(byId.keys()).sort((a, b) => a.localeCompare(b));
  return sortedIds.map((ym, idx) => {
    const items = byId.get(ym) ?? [];
    let omzet = 0;
    let hpp = 0;
    let opex = 0;
    let aset = 0;
    const mergedEntries: MonthlyBook['dailyEntries'] = [];
    let hasSekaligus = false;

    for (const found of items) {
      omzet += found.omzet;
      hpp += found.hpp;
      opex += found.opex;
      aset += found.aset ?? 0;
      if (found.mode === 'Sekaligus' && (found.omzet > 0 || found.hpp > 0 || found.opex > 0)) {
        hasSekaligus = true;
      }
      if (found.dailyEntries && found.dailyEntries.length > 0) {
        mergedEntries.push(...found.dailyEntries);
      }
    }

    mergedEntries.sort((a, b) => b.date.localeCompare(a.date));
    const uniqueDays = new Set(mergedEntries.map((e) => e.date)).size;
    const hasValues = omzet > 0 || hpp > 0 || opex > 0 || aset > 0 || mergedEntries.length > 0;
    const isLast = idx === sortedIds.length - 1;

    return {
      id: ym,
      monthIndexLabel: isLast ? 'BULAN TERKINI' : `BULAN KE-${idx + 1}`,
      monthTitle: formatMonthTitleFromYm(ym),
      mode: uniqueDays > 0 && !hasSekaligus ? 'Harian' : hasSekaligus ? 'Sekaligus' : 'Harian',
      completenessLabel:
        uniqueDays > 0
          ? `${uniqueDays} Hari Tercatat`
          : hasValues
            ? 'Lengkap'
            : 'Belum Ada Catatan',
      isCurrentMonth: isLast,
      omzet,
      hpp,
      opex,
      aset,
      dailyEntries: mergedEntries,
    };
  });
}

export function isMonthCashflowActive(book?: MonthlyBook): boolean {
  if (!book) return false;
  return (
    bookHasData(book) &&
    (book.omzet > 0 || book.hpp > 0 || book.opex > 0)
  );
}

export interface TrailingActiveStats {
  referenceYm: string;
  consecutiveTrailingActiveMonths: number;
  consecutiveTrailingBooks: MonthlyBook[];
  totalPopulatedMonths: number;
  hasAnyHistoricalData: boolean;
  hasStaleOrDisconnectedData: boolean;
}

export function getTrailingActiveStats(
  books: MonthlyBook[],
  referenceYm = getCurrentYearMonth()
): TrailingActiveStats {
  const byYm = new Map<string, MonthlyBook>();
  let totalPopulatedMonths = 0;

  for (const b of books) {
    const ym = normalizeBookIdToYm(b.id);
    if (ym > referenceYm) continue;
    if (bookHasData(b)) {
      totalPopulatedMonths += 1;
    }
    const existing = byYm.get(ym);
    if (!existing) {
      byYm.set(ym, { ...b, id: ym, monthTitle: formatMonthTitleFromYm(ym) });
    } else {
      const mergedOmzet = existing.omzet + b.omzet;
      const mergedHpp = existing.hpp + b.hpp;
      const mergedOpex = existing.opex + b.opex;
      const mergedAset = (existing.aset ?? 0) + (b.aset ?? 0);
      byYm.set(ym, {
        ...existing,
        omzet: mergedOmzet,
        hpp: mergedHpp,
        opex: mergedOpex,
        aset: mergedAset,
        dailyEntries: [...(existing.dailyEntries ?? []), ...(b.dailyEntries ?? [])],
      });
    }
  }

  const { year, monthIndex } = parseYearMonth(referenceYm);
  const consecutiveNewestFirst: MonthlyBook[] = [];

  for (let offset = 0; offset < 24; offset += 1) {
    const d = new Date(year, monthIndex - offset, 1);
    const ym = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
    const candidate = byYm.get(ym);
    if (!isMonthCashflowActive(candidate)) {
      break;
    }
    consecutiveNewestFirst.push(candidate!);
  }

  const consecutiveTrailingBooks = [...consecutiveNewestFirst].reverse();
  const consecutiveTrailingActiveMonths = consecutiveTrailingBooks.length;
  const consecutiveYmSet = new Set(consecutiveTrailingBooks.map((b) => b.id));

  let hasAnyHistoricalData = false;
  let hasStaleOrDisconnectedData = false;
  for (const b of books) {
    if (!bookHasData(b)) continue;
    hasAnyHistoricalData = true;
    const ym = normalizeBookIdToYm(b.id);
    if (!consecutiveYmSet.has(ym)) {
      hasStaleOrDisconnectedData = true;
    }
  }

  return {
    referenceYm,
    consecutiveTrailingActiveMonths,
    consecutiveTrailingBooks,
    totalPopulatedMonths,
    hasAnyHistoricalData,
    hasStaleOrDisconnectedData,
  };
}

export interface FinancialReadinessSummary {
  scopedBooks: MonthlyBook[];
  latestBook: MonthlyBook | null;
  latestOmzet: number;
  latestHpp: number;
  latestOpex: number;
  latestLaba: number;
  latestGrossMargin: number;
  latestNetMargin: number;
  omzetMomPct: number | null;
  totalOmzet: number;
  totalHpp: number;
  totalOpex: number;
  totalBeban: number;
  totalNet: number;
  avgOmzet: number;
  hppRatio: number;
  netMargin: number;
  score: number;
  maxPlafon: number;
  safeInstallment: number;
  estInstallment36: number;
  dscrRatio: number;
  periodLabel: string;
  latestMonthTitle: string;
  hasTransactions: boolean;
  hasDebt: boolean;
  isStoreEmpty: boolean;
  consecutiveTrailingActiveMonths: number;
  totalPopulatedMonths: number;
  eligibleAvgNet: number;
  isKurEligible: boolean;
  kurStatus: 'Layak' | 'Belum Layak' | 'Belum Ada Data';
  kurReasonMessage: string | null;
  hasStaleOrDisconnectedData: boolean;
  /** Bulan berjalan yang belum selesai (mis. 'Desember 2026'), atau null bila bulan sudah lengkap. */
  partialMonthTitle: string | null;
  partialMonthDay: number;
  partialMonthDays: number;
  /** Jumlah bulan LENGKAP yang dipakai untuk rata-rata laba/plafon. */
  avgMonthsUsed: number;
  /** true bila bulan berjalan yang belum lengkap sengaja tidak dihitung dalam rata-rata. */
  avgExcludesPartialMonth: boolean;
  /** Rata-rata omzet per bulan dari bulan lengkap (maks. 3 bulan terakhir); 0 bila belum ada. */
  avgCompleteMonthOmzet: number;
  /** Estimasi kewajiban cicilan utang aktif per bulan dari daftar Utang Usaha. */
  existingMonthlyDebt: number;
  /** Rata-rata omzet bulanan pada jendela kelayakan KUR. */
  eligibleAvgOmzet: number;
}

/** Estimasi beban cicilan bulanan dari daftar utang aktif (sisa utang dibagi tenor bulan antara tanggal faktur dan jatuh tempo). */
export function estimateExistingMonthlyDebt(utangList: UtangItem[]): number {
  let total = 0;
  for (const u of utangList) {
    const remaining = Math.max(0, Number(u.totalAmount || 0) - Number(u.paidAmount || 0));
    if (remaining <= 0 || u.status === 'paid') continue;
    const issueMs = Date.parse(u.issueDate);
    const dueMs = Date.parse(u.dueDate);
    const termDays =
      Number.isFinite(issueMs) && Number.isFinite(dueMs) && dueMs > issueMs
        ? Math.max(1, Math.round((dueMs - issueMs) / 86_400_000))
        : 30;
    const termMonths = Math.max(1, Math.round(termDays / 30));
    total += Math.round(remaining / termMonths);
  }
  return total;
}

export function calculateCombinedLatestLaba(
  booksByOutlet: Record<string, MonthlyBook[]>
): number {
  const currentYm = getCurrentYearMonth();
  return Object.values(booksByOutlet).reduce((sum, outletBooks) => {
    const current = outletBooks.find(
      (b) => normalizeBookIdToYm(b.id) === currentYm && isMonthCashflowActive(b)
    );
    if (!current) return sum;
    return sum + (current.omzet - current.hpp - current.opex);
  }, 0);
}

export function calculateFinancialReadiness(
  books: MonthlyBook[],
  utangList: UtangItem[],
  piutangList: PiutangItem[],
  periodSetup?: PeriodSetupConfig | null,
  _overrideLatestLaba?: number
): FinancialReadinessSummary {
  const currentYm = getCurrentYearMonth();
  const sortedBooks = [...books].sort((a, b) =>
    normalizeBookIdToYm(a.id).localeCompare(normalizeBookIdToYm(b.id))
  );

  const trailingStats = getTrailingActiveStats(sortedBooks, currentYm);
  const {
    consecutiveTrailingActiveMonths,
    consecutiveTrailingBooks,
    totalPopulatedMonths,
    hasAnyHistoricalData,
    hasStaleOrDisconnectedData,
  } = trailingStats;

  let scopedBooks: MonthlyBook[];
  if (periodSetup) {
    const targetYms = getMonthRange(currentYm, periodSetup.span);
    scopedBooks = targetYms.map((ym, idx) => {
      const existing = sortedBooks.find((b) => normalizeBookIdToYm(b.id) === ym);
      const isLast = idx === targetYms.length - 1;
      const indexLabel =
        targetYms.length === 1
          ? 'BULAN SAAT INI'
          : isLast
            ? 'BULAN TERKINI'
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
  } else {
    scopedBooks = sortedBooks;
  }

  const populatedScoped = scopedBooks.filter((b) => bookHasData(b));
  const populatedAll = sortedBooks.filter((b) => bookHasData(b));

  const currentYmBook =
    sortedBooks.find((b) => normalizeBookIdToYm(b.id) === currentYm && bookHasData(b)) ??
    null;

  const latestBook =
    currentYmBook ??
    populatedScoped[populatedScoped.length - 1] ??
    scopedBooks[scopedBooks.length - 1] ??
    populatedAll[populatedAll.length - 1] ??
    null;

  const latestYm = latestBook ? normalizeBookIdToYm(latestBook.id) : null;
  const prevBook =
    latestYm
      ? [...populatedAll]
          .filter((b) => normalizeBookIdToYm(b.id) < latestYm)
          .pop() ?? null
      : null;

  const totalOmzet = scopedBooks.reduce((s, b) => s + b.omzet, 0);
  const totalHpp = scopedBooks.reduce((s, b) => s + b.hpp, 0);
  const totalOpex = scopedBooks.reduce((s, b) => s + b.opex, 0);
  const totalBeban = totalHpp + totalOpex;
  const totalNet = totalOmzet - totalBeban;
  const avgOmzet = totalOmzet / Math.max(1, scopedBooks.length);
  const hppRatio = totalOmzet > 0 ? (totalBeban / totalOmzet) * 100 : 0;
  const netMargin = totalOmzet > 0 ? (totalNet / totalOmzet) * 100 : 0;

  const hasTransactions =
    totalOmzet > 0 ||
    totalBeban > 0 ||
    scopedBooks.some((b) => (b.aset ?? 0) > 0) ||
    hasAnyHistoricalData;
  const hasDebt = utangList.length > 0 || piutangList.length > 0;
  const isStoreEmpty =
    !hasTransactions &&
    populatedAll.length === 0 &&
    !hasDebt;

  const latestOmzet = currentYmBook ? currentYmBook.omzet : (latestBook?.omzet ?? 0);
  const latestHpp = currentYmBook ? currentYmBook.hpp : (latestBook?.hpp ?? 0);
  const latestOpex = currentYmBook ? currentYmBook.opex : (latestBook?.opex ?? 0);
  const latestLaba = latestOmzet - latestHpp - latestOpex;
  const latestGrossMargin =
    latestOmzet > 0 ? ((latestOmzet - latestHpp) / latestOmzet) * 100 : 0;
  const latestNetMargin = latestOmzet > 0 ? (latestLaba / latestOmzet) * 100 : 0;

  const omzetMomPct =
    prevBook && prevBook.omzet > 0 && latestYm === currentYm
      ? ((latestOmzet - prevBook.omzet) / prevBook.omzet) * 100
      : null;

  // Evaluate KUR eligibility strictly from consecutive trailing active months ending at currentYm (3-24 months window; min 3 months required)
  const evalWindowCount =
    consecutiveTrailingActiveMonths >= 3
      ? Math.min(
          24,
          Math.max(
            3,
            Math.min(
              consecutiveTrailingActiveMonths,
              periodSetup?.span && periodSetup.span >= 3 ? periodSetup.span : consecutiveTrailingActiveMonths
            )
          )
        )
      : consecutiveTrailingActiveMonths;

  const eligibleWindowBooks =
    evalWindowCount > 0
      ? consecutiveTrailingBooks.slice(-evalWindowCount)
      : [];

  // Bulan berjalan yang belum selesai tidak ikut dirata-rata: 1 hari data akan menekan
  // (atau menggelembungkan) rata-rata laba & plafon. Dipakai hanya bila tidak ada bulan lengkap.
  const completeWindowBooks = eligibleWindowBooks.filter(
    (b) => !getMonthProgress(b.id).isPartial
  );
  const avgBooks =
    completeWindowBooks.length > 0 ? completeWindowBooks : eligibleWindowBooks;
  const avgExcludesPartialMonth =
    completeWindowBooks.length > 0 &&
    completeWindowBooks.length < eligibleWindowBooks.length;

  const eligibleOmzet = avgBooks.reduce((s, b) => s + b.omzet, 0);
  const eligibleHpp = avgBooks.reduce((s, b) => s + b.hpp, 0);
  const eligibleOpex = avgBooks.reduce((s, b) => s + b.opex, 0);
  const eligibleNetTotal = eligibleOmzet - eligibleHpp - eligibleOpex;
  const eligibleAvgNet =
    avgBooks.length > 0 ? Math.round(eligibleNetTotal / avgBooks.length) : 0;
  const avgCompleteMonthOmzet = (() => {
    const completePopulated = sortedBooks
      .filter((b) => bookHasData(b) && !getMonthProgress(b.id).isPartial)
      .filter((b) => normalizeBookIdToYm(b.id) <= currentYm)
      .slice(-3);
    return completePopulated.length > 0
      ? Math.round(completePopulated.reduce((s, b) => s + b.omzet, 0) / completePopulated.length)
      : 0;
  })();
  const currentProgress = getMonthProgress(currentYm);
  const eligibleNetMargin =
    eligibleOmzet > 0 ? (eligibleNetTotal / eligibleOmzet) * 100 : 0;

  const meetsTrailing3Months = consecutiveTrailingActiveMonths >= 3;
  const isKurEligible = meetsTrailing3Months && eligibleAvgNet > 0;

  let kurStatus: 'Layak' | 'Belum Layak' | 'Belum Ada Data';
  let kurReasonMessage: string | null = null;

  if (!hasAnyHistoricalData && !hasTransactions) {
    kurStatus = 'Belum Ada Data';
    kurReasonMessage =
      'Belum memenuhi syarat KUR: Usaha harus memiliki catatan transaksi aktif minimal 3 bulan terakhir berturut-turut hingga bulan berjalan.';
  } else if (!meetsTrailing3Months) {
    kurStatus = 'Belum Layak';
    if (consecutiveTrailingActiveMonths === 0 && hasStaleOrDisconnectedData) {
      kurReasonMessage =
        'Belum memenuhi syarat KUR: Catatan transaksi hanya berasal dari periode lama/terputus dan bulan berjalan masih kosong. Wajib memiliki catatan aktif minimal 3 bulan terakhir berturut-turut hingga bulan berjalan.';
    } else if (hasStaleOrDisconnectedData) {
      kurReasonMessage = `Belum memenuhi syarat KUR: Usaha harus memiliki catatan transaksi aktif minimal 3 bulan terakhir berturut-turut hingga bulan berjalan (baru terpenuhi ${consecutiveTrailingActiveMonths}/3 bulan berurutan hingga ${formatMonthTitleFromYm(currentYm)}; data lama yang terputus tidak dihitung).`;
    } else {
      kurReasonMessage = `Belum memenuhi syarat KUR: Usaha harus memiliki catatan transaksi aktif minimal 3 bulan terakhir berturut-turut hingga bulan berjalan (baru terpenuhi ${consecutiveTrailingActiveMonths}/3 bulan).`;
    }
  } else if (eligibleAvgNet <= 0) {
    kurStatus = 'Belum Layak';
    kurReasonMessage =
      'Belum memenuhi syarat KUR: Rata-rata laba bersih selama periode aktif berturut-turut masih negatif atau Rp 0.';
  } else {
    kurStatus = 'Layak';
    kurReasonMessage = null;
  }

  let score = 0;
  if (isKurEligible) {
    score = Math.min(96, Math.max(58, Math.round(58 + eligibleNetMargin * 0.7)));
  } else if (!hasAnyHistoricalData && !hasTransactions) {
    score = 0;
  } else if (consecutiveTrailingActiveMonths === 0) {
    // Stale / disconnected past data without active current month receives strict expiry penalty
    score = 15;
  } else if (!meetsTrailing3Months) {
    // Incomplete trailing streak (< 3 months): penalized well below eligible threshold (< 50)
    const profitBonus =
      eligibleAvgNet > 0 ? Math.min(8, Math.round(Math.max(0, eligibleNetMargin) * 0.2)) : 0;
    score = Math.min(44, Math.max(18, Math.round(18 + consecutiveTrailingActiveMonths * 8 + profitBonus)));
  } else {
    // 3+ trailing months but negative/zero average net profit
    score = Math.min(42, Math.max(20, Math.round(32 + Math.max(-12, eligibleNetMargin * 0.3))));
  }

  const eligibleAvgOmzet =
    avgBooks.length > 0 ? Math.round(eligibleOmzet / avgBooks.length) : 0;

  // Aturan DSCR & skala usaha:
  // 1) Total cicilan (utang aktif + cicilan KUR baru) maksimal laba bersih / 1,5 (DSCR >= 1,5x).
  // 2) Plafon dibatasi skala omzet (maks. 3x rata-rata omzet bulanan) dan batas atas Rp 150 juta.
  const KUR_MIN_DSCR = 1.5;
  const monthlyRate = 0.06 / 12;
  const factor36 = Math.pow(1 + monthlyRate, 36);
  const installmentPerRupiah36 = (monthlyRate * factor36) / (factor36 - 1);
  const existingMonthlyDebt = estimateExistingMonthlyDebt(utangList);
  const safeInstallmentRaw = isKurEligible
    ? Math.max(0, eligibleAvgNet / KUR_MIN_DSCR - existingMonthlyDebt)
    : 0;
  const safeInstallment = isKurEligible ? Math.floor(safeInstallmentRaw / 10000) * 10000 : 0;
  const maxPlafonByDscr = isKurEligible
    ? Math.min(
        150000000,
        Math.floor(safeInstallmentRaw / installmentPerRupiah36 / 1000000) * 1000000
      )
    : 0;
  const maxPlafonByOmzet =
    eligibleAvgOmzet > 0
      ? Math.floor((eligibleAvgOmzet * 3) / 1000000) * 1000000
      : 0;
  const maxPlafon = isKurEligible
    ? Math.max(0, Math.min(maxPlafonByDscr, maxPlafonByOmzet))
    : 0;
  const estInstallment36 =
    maxPlafon > 0 ? Math.round((maxPlafon * installmentPerRupiah36) / 10000) * 10000 : 0;
  const totalMonthlyDebt = estInstallment36 + existingMonthlyDebt;
  const dscrRatio =
    isKurEligible && totalMonthlyDebt > 0 && eligibleAvgNet > 0
      ? Number((eligibleAvgNet / totalMonthlyDebt).toFixed(1))
      : 0;

  const periodLabel = latestBook ? formatShortMonthFromYm(latestBook.id) : 'Belum Ada';
  const latestMonthTitle = latestBook ? formatMonthTitleFromYm(latestBook.id) : 'Belum Ada';

  return {
    scopedBooks,
    latestBook,
    latestOmzet,
    latestHpp,
    latestOpex,
    latestLaba,
    latestGrossMargin,
    latestNetMargin,
    omzetMomPct,
    totalOmzet,
    totalHpp,
    totalOpex,
    totalBeban,
    totalNet,
    avgOmzet,
    hppRatio,
    netMargin,
    score,
    maxPlafon,
    safeInstallment,
    estInstallment36,
    dscrRatio,
    periodLabel,
    latestMonthTitle,
    hasTransactions,
    hasDebt,
    isStoreEmpty,
    consecutiveTrailingActiveMonths,
    totalPopulatedMonths,
    eligibleAvgNet,
    isKurEligible,
    kurStatus,
    kurReasonMessage,
    hasStaleOrDisconnectedData,
    partialMonthTitle: currentProgress.isPartial ? formatMonthTitleFromYm(currentYm) : null,
    partialMonthDay: currentProgress.dayOfMonth,
    partialMonthDays: currentProgress.daysInMonth,
    avgMonthsUsed: avgBooks.length,
    avgExcludesPartialMonth,
    avgCompleteMonthOmzet,
    existingMonthlyDebt,
    eligibleAvgOmzet,
  };
}

const INV_PREFIX_CURRENT = `${new Date().getFullYear()}/${String(new Date().getMonth() + 1).padStart(2, '0')}`;

export const INITIAL_PIUTANG: PiutangItem[] = [
  {
    id: 'piu-1',
    outletId: 'tebet',
    invoiceNo: `INV-${INV_PREFIX_CURRENT}/077`,
    initials: 'RN',
    customerName: 'Resto Rasa Nusantara (Pak Hendra)',
    customerType: 'Mitra / Korporasi',
    description: 'Suplai Bumbu & Daging Mingguan',
    whatsapp: '0812-7761-9023',
    totalAmount: 5000000,
    paidAmount: 3000000,
    issueDate: offsetIsoDateFromToday(-14),
    dueDate: offsetIsoDateFromToday(2),
    dueDaysRemaining: 2,
    category: 'Pesanan Katering / Pre-Order Massal',
    status: 'priority',
  },
  {
    id: 'piu-2',
    outletId: 'tebet',
    invoiceNo: `INV-${INV_PREFIX_CURRENT}/089`,
    initials: 'KB',
    customerName: 'Katering Berkah Ibu Hj. Maryam',
    customerType: 'Pelanggan Tetap',
    description: 'Pesanan Prasmanan & Bento Box',
    whatsapp: '0812-9844-3210',
    totalAmount: 8500000,
    paidAmount: 4000000,
    issueDate: offsetIsoDateFromToday(-10),
    dueDate: offsetIsoDateFromToday(4),
    dueDaysRemaining: 4,
    category: 'Pesanan Katering / Pre-Order Massal',
    status: 'soon',
  },
  {
    id: 'piu-3',
    outletId: 'bsd',
    invoiceNo: `INV-${INV_PREFIX_CURRENT}/094`,
    initials: 'TM',
    customerName: 'Toko Kelontong Mitra Abadi',
    customerType: 'Reseller / Agen',
    description: 'Pasokan Grosir Sembako & Minuman',
    whatsapp: '0813-4421-8890',
    totalAmount: 6200000,
    paidAmount: 0,
    issueDate: offsetIsoDateFromToday(-7),
    dueDate: offsetIsoDateFromToday(8),
    dueDaysRemaining: 8,
    category: 'Penjualan Produk Jadi / Siap Jual',
    status: 'active',
  },
  {
    id: 'piu-4',
    outletId: 'bsd',
    invoiceNo: `INV-${INV_PREFIX_CURRENT}/102`,
    initials: 'HG',
    customerName: 'Hotel Grand Melati (Event Banquet)',
    customerType: 'Mitra / Korporasi',
    description: 'Pengadaan Snack Box 500 Pax',
    whatsapp: '0811-2290-4501',
    totalAmount: 9000000,
    paidAmount: 4500000,
    issueDate: offsetIsoDateFromToday(-5),
    dueDate: offsetIsoDateFromToday(12),
    dueDaysRemaining: 12,
    category: 'Pesanan Katering / Pre-Order Massal',
    status: 'active',
  },
  {
    id: 'piu-5',
    outletId: 'juanda',
    invoiceNo: `INV-${INV_PREFIX_CURRENT}/065`,
    initials: 'WS',
    customerName: 'Warung Kopi Senja Barokah',
    customerType: 'Pelanggan Tetap',
    description: 'Bubuk Kopi & Sirup Kemasan',
    whatsapp: '0856-9102-3314',
    totalAmount: 3750000,
    paidAmount: 3750000,
    issueDate: offsetIsoDateFromToday(-18),
    dueDate: offsetIsoDateFromToday(5),
    dueDaysRemaining: 5,
    category: 'Penjualan Produk Jadi / Siap Jual',
    status: 'paid',
  },
];

export const INITIAL_PIUTANG_RECEIPTS: PiutangReceipt[] = [
  {
    id: 'rec-1',
    outletId: 'juanda',
    customerName: 'Warung Kopi Senja Barokah',
    note: `Pelunasan Final • ${formatShortIndonesianDate(offsetIsoDateFromToday(-2))}`,
    dateLabel: formatShortIndonesianDate(offsetIsoDateFromToday(-2)),
    amount: 1750000,
    channel: 'BCA Masuk',
  },
  {
    id: 'rec-2',
    outletId: 'tebet',
    customerName: 'Resto Rasa Nusantara',
    note: `Cicilan Tahap 1 • ${formatShortIndonesianDate(offsetIsoDateFromToday(-4))}`,
    dateLabel: formatShortIndonesianDate(offsetIsoDateFromToday(-4)),
    amount: 3000000,
    channel: 'QRIS POS',
  },
  {
    id: 'rec-3',
    outletId: 'bsd',
    customerName: 'CV Mitra Boga Sejahtera',
    note: `Pelunasan Faktur • ${formatShortIndonesianDate(offsetIsoDateFromToday(-7))}`,
    dateLabel: formatShortIndonesianDate(offsetIsoDateFromToday(-7)),
    amount: 4500000,
    channel: 'Mandiri Usaha',
  },
];

const YEAR_CURRENT = new Date().getFullYear();

export const INITIAL_UTANG: UtangItem[] = [
  {
    id: 'uta-tebet-1',
    outletId: 'tebet',
    invoiceNo: `UTG-${YEAR_CURRENT}-014`,
    creditorName: 'CV Sumber Pangan Nusantara',
    creditorType: 'Pemasok / Supplier Bahan',
    description: 'Stok Beras, Minyak & Tepung Bulanan',
    category: 'bahan-baku',
    totalAmount: 4500000,
    paidAmount: 0,
    issueDate: offsetIsoDateFromToday(-11),
    dueDate: offsetIsoDateFromToday(3),
    dueDaysRemaining: 3,
    status: 'urgent',
  },
  {
    id: 'uta-tebet-2',
    outletId: 'tebet',
    invoiceNo: `UTG-${YEAR_CURRENT}-021`,
    creditorName: 'Supplier Kemasan Box Pratama',
    creditorType: 'Pemasok / Supplier Bahan',
    description: 'Kemasan Katering & Kantong Food-Grade',
    category: 'bahan-baku',
    totalAmount: 3000000,
    paidAmount: 0,
    issueDate: offsetIsoDateFromToday(-5),
    dueDate: offsetIsoDateFromToday(10),
    dueDaysRemaining: 10,
    status: 'running',
  },
];

export const INITIAL_UTANG_PAYMENTS: UtangPayment[] = [];
