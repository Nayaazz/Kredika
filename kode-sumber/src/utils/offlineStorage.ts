export interface OfflineOutboxRecord {
  id: string;
  actionType: string;
  label: string;
  payload?: unknown;
  createdAt: string;
  status: 'pending' | 'synced';
  retryCount: number;
}

const DB_NAME = 'kredika_offline_db';
const DB_VERSION = 1;
const OUTBOX_STORE = 'outbox';
const SNAPSHOT_STORE = 'snapshots';
const SNAPSHOT_KEY = 'latest_state';
const FALLBACK_OUTBOX_KEY = 'kredika_offline_sync_queue_v1';

function hasIndexedDB(): boolean {
  return typeof window !== 'undefined' && typeof window.indexedDB !== 'undefined';
}

function openOfflineDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    if (!hasIndexedDB()) {
      reject(new Error('IndexedDB tidak tersedia'));
      return;
    }

    const request = window.indexedDB.open(DB_NAME, DB_VERSION);

    request.onupgradeneeded = () => {
      const db = request.result;
      if (!db.objectStoreNames.contains(OUTBOX_STORE)) {
        const outbox = db.createObjectStore(OUTBOX_STORE, { keyPath: 'id' });
        outbox.createIndex('createdAt', 'createdAt', { unique: false });
      }
      if (!db.objectStoreNames.contains(SNAPSHOT_STORE)) {
        db.createObjectStore(SNAPSHOT_STORE, { keyPath: 'key' });
      }
    };

    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error ?? new Error('Gagal membuka IndexedDB'));
  });
}

function readFallbackOutbox(): OfflineOutboxRecord[] {
  try {
    const raw = localStorage.getItem(FALLBACK_OUTBOX_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.map((item) => ({
      id: String(item.id ?? `sync-${Date.now()}`),
      actionType: String(item.actionType ?? 'mutation'),
      label: String(item.label ?? 'Perubahan offline'),
      payload: item.payload,
      createdAt: String(item.createdAt ?? new Date().toISOString()),
      status: item.status === 'synced' ? 'synced' : 'pending',
      retryCount: typeof item.retryCount === 'number' ? item.retryCount : 0,
    }));
  } catch {
    return [];
  }
}

function writeFallbackOutbox(items: OfflineOutboxRecord[]): void {
  try {
    localStorage.setItem(FALLBACK_OUTBOX_KEY, JSON.stringify(items));
  } catch {
    // Ignore storage quota errors
  }
}

export async function enqueueOfflineMutation(
  record: OfflineOutboxRecord
): Promise<OfflineOutboxRecord[]> {
  const existingFallback = readFallbackOutbox().filter((item) => item.id !== record.id);
  const nextFallback = [...existingFallback, record];
  writeFallbackOutbox(nextFallback);

  if (!hasIndexedDB()) {
    return nextFallback;
  }

  try {
    const db = await openOfflineDb();
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(OUTBOX_STORE, 'readwrite');
      tx.objectStore(OUTBOX_STORE).put(record);
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
    db.close();
  } catch {
    // Fallback to localStorage already persisted above
  }

  return getPendingOfflineMutations();
}

export async function getPendingOfflineMutations(): Promise<OfflineOutboxRecord[]> {
  const fallbackItems = readFallbackOutbox();

  if (!hasIndexedDB()) {
    return fallbackItems.filter((item) => item.status === 'pending');
  }

  try {
    const db = await openOfflineDb();
    const records = await new Promise<OfflineOutboxRecord[]>((resolve, reject) => {
      const tx = db.transaction(OUTBOX_STORE, 'readonly');
      const req = tx.objectStore(OUTBOX_STORE).getAll();
      req.onsuccess = () => resolve((req.result as OfflineOutboxRecord[]) ?? []);
      req.onerror = () => reject(req.error);
    });
    db.close();

    // Merge any fallback items that might not have entered IndexedDB yet
    const mergedMap = new Map<string, OfflineOutboxRecord>();
    for (const item of [...records, ...fallbackItems]) {
      if (item.status === 'pending') {
        mergedMap.set(item.id, item);
      }
    }

    return Array.from(mergedMap.values()).sort((a, b) =>
      a.createdAt.localeCompare(b.createdAt)
    );
  } catch {
    return fallbackItems.filter((item) => item.status === 'pending');
  }
}

export async function clearSyncedMutations(syncedIds: string[]): Promise<void> {
  if (syncedIds.length === 0) return;
  const idSet = new Set(syncedIds);
  const remainingFallback = readFallbackOutbox().filter((item) => !idSet.has(item.id));
  writeFallbackOutbox(remainingFallback);

  if (!hasIndexedDB()) return;

  try {
    const db = await openOfflineDb();
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(OUTBOX_STORE, 'readwrite');
      const store = tx.objectStore(OUTBOX_STORE);
      for (const id of syncedIds) {
        store.delete(id);
      }
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
    db.close();
  } catch {
    // Ignore cleanup errors
  }
}

export async function saveStateSnapshot<T>(state: T): Promise<void> {
  if (!hasIndexedDB()) return;

  try {
    const db = await openOfflineDb();
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(SNAPSHOT_STORE, 'readwrite');
      tx.objectStore(SNAPSHOT_STORE).put({
        key: SNAPSHOT_KEY,
        updatedAt: new Date().toISOString(),
        data: state,
      });
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
    db.close();
  } catch {
    // localStorage in App.tsx remains primary synchronous backup
  }
}

export async function loadStateSnapshot<T>(): Promise<T | null> {
  if (!hasIndexedDB()) return null;

  try {
    const db = await openOfflineDb();
    const result = await new Promise<{ data?: T } | undefined>((resolve, reject) => {
      const tx = db.transaction(SNAPSHOT_STORE, 'readonly');
      const req = tx.objectStore(SNAPSHOT_STORE).get(SNAPSHOT_KEY);
      req.onsuccess = () => resolve(req.result as { data?: T } | undefined);
      req.onerror = () => reject(req.error);
    });
    db.close();
    return result?.data ?? null;
  } catch {
    return null;
  }
}

export async function clearAllOfflineData(): Promise<void> {
  try {
    localStorage.removeItem(FALLBACK_OUTBOX_KEY);
  } catch {
    // Ignore storage errors
  }

  if (!hasIndexedDB()) return;

  try {
    const db = await openOfflineDb();
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction([OUTBOX_STORE, SNAPSHOT_STORE], 'readwrite');
      tx.objectStore(OUTBOX_STORE).clear();
      tx.objectStore(SNAPSHOT_STORE).clear();
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
    db.close();
  } catch {
    // Ignore cleanup errors
  }
}
