// Catatan status sinkronisasi yang bertahan setelah halaman ditutup.
// Tanpa ini, perubahan yang belum terkirim tertimpa data server saat aplikasi dibuka lagi.
const KEY = 'kredika_sync_meta_v1';

export interface SyncMeta {
  owner: string; // NIK pemilik data lokal
  version: number | null; // versi server yang menjadi dasar data lokal
  dirty: boolean; // ada perubahan lokal yang belum tersimpan di server
}

export function readSyncMeta(): SyncMeta | null {
  try {
    return JSON.parse(localStorage.getItem(KEY) ?? 'null');
  } catch {
    return null;
  }
}

export function writeSyncMeta(meta: SyncMeta): void {
  try {
    localStorage.setItem(KEY, JSON.stringify(meta));
  } catch {
    // abaikan
  }
}

export function clearSyncMeta(): void {
  try {
    localStorage.removeItem(KEY);
  } catch {
    // abaikan
  }
}

const DATA_KEYS = [
  'outlets', 'transactions', 'booksByOutlet', 'periodSetupByOutlet', 'piutangList', 'piutangReceipts',
  'syncedPiutangReceiptIds', 'utangList', 'utangPayments', 'syncedUtangPaymentIds',
];
const PROFILE_KEYS = ['fullName', 'phone', 'businessName', 'businessType', 'city'];

function canonical(v: any): any {
  if (Array.isArray(v)) return v.map(canonical);
  if (!v || typeof v !== 'object') return v;
  const out: Record<string, unknown> = {};
  for (const k of Object.keys(v).sort()) {
    const x = v[k];
    if (k === 'dueDaysRemaining' || x === undefined || x === null || x === '' || x === false) continue;
    out[k] = canonical(x);
  }
  return out;
}

/** Sidik isi data usaha, untuk mengenali data lokal yang ternyata sama dengan data server. */
export function syncFingerprint(state: any): string {
  return JSON.stringify(
    canonical({
      data: DATA_KEYS.map((k) => state?.[k] ?? null),
      profile: PROFILE_KEYS.map((k) => state?.userProfile?.[k] || null),
    })
  );
}
