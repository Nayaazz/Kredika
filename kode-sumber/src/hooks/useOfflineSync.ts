import { useCallback, useEffect, useRef, useState } from 'react';
import {
  clearSyncedMutations,
  enqueueOfflineMutation,
  getPendingOfflineMutations,
  OfflineOutboxRecord,
} from '../utils/offlineStorage';

const LAST_SYNC_KEY = 'kredika_last_synced_at_v1';

export type OfflineSyncItem = OfflineOutboxRecord;

function loadLastSyncedAt(): string | null {
  try {
    return localStorage.getItem(LAST_SYNC_KEY);
  } catch {
    return null;
  }
}

async function sendMutationsToServer(
  items: OfflineOutboxRecord[],
  customSyncHandler?: () => Promise<boolean>
): Promise<boolean> {
  if (customSyncHandler) {
    return customSyncHandler();
  }

  const syncEndpoint = import.meta.env.VITE_SYNC_API_URL?.trim();
  if (!syncEndpoint) {
    // Pure local-first mode (no external API configured): local IndexedDB + localStorage snapshot is authoritative
    return true;
  }

  const response = await fetch(syncEndpoint, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      source: 'kredika-pwa',
      syncedAt: new Date().toISOString(),
      mutations: items,
    }),
  });

  return response.ok;
}

export function useOfflineSync(
  onSyncComplete?: (syncedCount: number) => void,
  customSyncHandler?: () => Promise<boolean>
) {
  const [isOnline, setIsOnline] = useState<boolean>(
    typeof navigator !== 'undefined' ? navigator.onLine : true
  );
  const [queue, setQueue] = useState<OfflineOutboxRecord[]>([]);
  const [isSyncing, setIsSyncing] = useState<boolean>(false);
  const [lastSyncedAt, setLastSyncedAt] = useState<string | null>(loadLastSyncedAt);
  const isFlushingRef = useRef(false);
  const customSyncHandlerRef = useRef(customSyncHandler);
  customSyncHandlerRef.current = customSyncHandler;

  const refreshQueueFromStorage = useCallback(async () => {
    const pending = await getPendingOfflineMutations();
    setQueue(pending);
    return pending;
  }, []);

  const markAllSynced = useCallback(async () => {
    const pending = await getPendingOfflineMutations();
    if (pending.length > 0) {
      await clearSyncedMutations(pending.map((item) => item.id));
    }
    setQueue([]);
    const nowIso = new Date().toISOString();
    setLastSyncedAt(nowIso);
    try {
      localStorage.setItem(LAST_SYNC_KEY, nowIso);
    } catch {
      // Ignore storage errors
    }
  }, []);

  const resetSyncState = useCallback(() => {
    setQueue([]);
    setLastSyncedAt(null);
    try {
      localStorage.removeItem(LAST_SYNC_KEY);
    } catch {
      // Ignore storage errors
    }
  }, []);

  const flushQueue = useCallback(async () => {
    if (isFlushingRef.current) return 0;
    if (typeof navigator !== 'undefined' && !navigator.onLine) {
      return 0;
    }

    const pending = await getPendingOfflineMutations();
    if (pending.length === 0) {
      setQueue([]);
      return 0;
    }

    isFlushingRef.current = true;
    setIsSyncing(true);
    try {
      if ('serviceWorker' in navigator) {
        const reg = await navigator.serviceWorker.ready.catch(() => null);
        const syncManager = (
          reg as
            | (ServiceWorkerRegistration & {
                sync?: { register: (tag: string) => Promise<void> };
              })
            | null
        )?.sync;
        if (syncManager) {
          await syncManager.register('kredika-offline-sync').catch(() => undefined);
        }
      }

      const delivered = await sendMutationsToServer(pending, customSyncHandlerRef.current);
      if (!delivered) {
        return 0;
      }

      const syncedIds = pending.map((item) => item.id);
      await clearSyncedMutations(syncedIds);
      const remaining = await getPendingOfflineMutations();

      const nowIso = new Date().toISOString();
      setQueue(remaining);
      setLastSyncedAt(nowIso);
      try {
        localStorage.setItem(LAST_SYNC_KEY, nowIso);
      } catch {
        // Ignore storage errors
      }

      onSyncComplete?.(syncedIds.length);
      return syncedIds.length;
    } catch {
      // Keep items safely in IndexedDB outbox for next automatic retry
      return 0;
    } finally {
      isFlushingRef.current = false;
      setIsSyncing(false);
    }
  }, [onSyncComplete]);

  useEffect(() => {
    void refreshQueueFromStorage().then((pending) => {
      if (typeof navigator !== 'undefined' && navigator.onLine && pending.length > 0) {
        void flushQueue();
      }
    });
  }, [flushQueue, refreshQueueFromStorage]);

  useEffect(() => {
    const handleOnline = () => {
      setIsOnline(true);
      void flushQueue();
    };
    const handleOffline = () => {
      setIsOnline(false);
    };
    const handleConnectivityCheck = () => {
      if (typeof navigator === 'undefined') return;
      const onlineNow = navigator.onLine;
      setIsOnline(onlineNow);
      if (onlineNow) {
        void getPendingOfflineMutations().then((pending) => {
          setQueue(pending);
          if (pending.length > 0) {
            void flushQueue();
          }
        });
      }
    };

    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);
    window.addEventListener('focus', handleConnectivityCheck);
    document.addEventListener('visibilitychange', handleConnectivityCheck);

    return () => {
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
      window.removeEventListener('focus', handleConnectivityCheck);
      document.removeEventListener('visibilitychange', handleConnectivityCheck);
    };
  }, [flushQueue]);

  const recordMutation = useCallback(
    (label: string, payload?: unknown, actionType = 'transaction_mutation') => {
      const item: OfflineOutboxRecord = {
        id: `sync-${Date.now()}-${Math.floor(Math.random() * 10000)}`,
        actionType,
        label,
        payload,
        createdAt: new Date().toISOString(),
        status: 'pending',
        retryCount: 0,
      };

      const onlineNow = typeof navigator === 'undefined' ? true : navigator.onLine;

      if (!onlineNow) {
        void enqueueOfflineMutation(item).then((nextQueue) => {
          setQueue(nextQueue);
        });
        return;
      }

      if (customSyncHandlerRef.current) {
        // Di mode server, App.tsx yang mengonfirmasi waktu sinkronisasi lewat markAllSynced()
        return;
      }

      const syncEndpoint = import.meta.env.VITE_SYNC_API_URL?.trim();
      if (syncEndpoint) {
        void sendMutationsToServer([item])
          .then((ok) => {
            if (!ok) {
              return enqueueOfflineMutation(item).then(setQueue);
            }
            const nowIso = new Date().toISOString();
            setLastSyncedAt(nowIso);
            try {
              localStorage.setItem(LAST_SYNC_KEY, nowIso);
            } catch {
              // Ignore storage errors
            }
          })
          .catch(() => {
            void enqueueOfflineMutation(item).then(setQueue);
          });
        return;
      }

      const nowIso = new Date().toISOString();
      setLastSyncedAt(nowIso);
      try {
        localStorage.setItem(LAST_SYNC_KEY, nowIso);
      } catch {
        // Ignore storage errors
      }
    },
    []
  );

  return {
    isOnline,
    isSyncing,
    pendingQueue: queue,
    pendingCount: queue.length,
    lastSyncedAt,
    recordMutation,
    syncNow: flushQueue,
    markAllSynced,
    resetSyncState,
  };
}
