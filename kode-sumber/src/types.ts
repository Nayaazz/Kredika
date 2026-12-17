export type PageRoute = 'beranda' | 'transaksi' | 'piutang' | 'utang' | 'tentang';

export interface UserProfile {
  fullName: string;
  nik: string;
  businessName: string;
  businessType: string;
  email: string;
  phone: string;
  city: string;
}

export interface RegisteredAccount {
  nik: string;
  email: string;
  phone: string;
  fullName: string;
  businessName: string;
  businessType?: string;
  businessAddress?: string;
  password?: string;
}

export interface PeriodSetupConfig {
  span: number; // 1..24 months
  anchorMonth: string; // YYYY-MM
}

export type OutletId = 'all' | 'tebet' | 'bsd' | 'juanda' | 'kemang' | (string & {});

export interface Outlet {
  id: Exclude<OutletId, 'all'>;
  name: string;
  shortName: string;
  address: string;
  businessType?: string;
}

export type TransactionCategory = 'Pemasukan' | 'Operasional' | 'HPP' | 'Data Aset';

export interface DailyBookEntry {
  id: string;
  date: string;
  category: TransactionCategory;
  amount: number;
  note: string;
  outletId?: Exclude<OutletId, 'all'>;
  outletName?: string;
}

export interface Transaction {
  id: string;
  code: string;
  dateLabel: string;
  title: string;
  entity: string;
  outletId: Exclude<OutletId, 'all'>;
  outletName: string;
  type: TransactionCategory;
  amount: number;
  status: 'Berhasil' | 'Lunas' | 'Settled';
}

export interface MonthlyBook {
  id: string; // YYYY-MM (or legacy book-*)
  monthIndexLabel: string;
  monthTitle: string;
  mode: 'Sekaligus' | 'Harian';
  completenessLabel: string;
  isCurrentMonth?: boolean;
  omzet: number;
  hpp: number;
  opex: number;
  aset: number;
  dailyEntries?: DailyBookEntry[];
  projectedOmzet?: number;
  projectedNet?: number;
}

export interface PiutangItem {
  id: string;
  outletId?: Exclude<OutletId, 'all'>;
  invoiceNo: string;
  initials: string;
  customerName: string;
  customerType: string;
  description: string;
  whatsapp: string;
  totalAmount: number;
  paidAmount: number;
  issueDate: string;
  dueDate: string;
  dueDaysRemaining: number;
  category: string;
  status: 'priority' | 'soon' | 'active' | 'paid';
}

export interface PiutangReceipt {
  id: string;
  outletId?: Exclude<OutletId, 'all'>;
  customerName: string;
  note: string;
  dateLabel: string;
  /** Tanggal penerimaan (YYYY-MM-DD). Opsional untuk data lama; kosong = dianggap hari sinkron. */
  dateIso?: string;
  amount: number;
  channel: string;
}

export interface UtangItem {
  id: string;
  outletId?: Exclude<OutletId, 'all'>;
  invoiceNo: string;
  creditorName: string;
  creditorType: string;
  description: string;
  category: 'bahan-baku' | 'sewa' | 'mesin' | 'kas';
  totalAmount: number;
  paidAmount: number;
  issueDate: string;
  dueDate: string;
  dueDaysRemaining: number;
  status: 'urgent' | 'running' | 'partial' | 'paid';
  installmentNote?: string;
}

export interface UtangPayment {
  id: string;
  outletId?: Exclude<OutletId, 'all'>;
  creditorName: string;
  channelNote: string;
  refCode: string;
  dateLabel: string;
  /** Tanggal pembayaran (YYYY-MM-DD). Opsional untuk data lama; kosong = dianggap hari sinkron. */
  dateIso?: string;
  amount: number;
  badgeText: string;
  /** Kategori Buku Kas saat disinkronkan. Kosong (data lama) = Operasional. */
  category?: 'Operasional' | 'HPP' | 'Data Aset';
}
