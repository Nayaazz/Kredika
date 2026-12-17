import React from 'react';
import { RefreshCw } from 'lucide-react';

interface OfflineSyncBannerProps {
  isOnline: boolean;
  isSyncing: boolean;
  pendingCount: number;
  onSyncNow: () => void;
}

export const OfflineSyncBanner: React.FC<OfflineSyncBannerProps> = ({
  isOnline,
  isSyncing,
  pendingCount,
  onSyncNow,
}) => {
  if (!isOnline || (!isSyncing && pendingCount === 0)) {
    return null;
  }

  return (
    <div
      role="status"
      className="fixed bottom-4 left-4 z-50 flex items-center gap-2.5 rounded-xl bg-[#1E40AF] px-3.5 py-2 text-xs font-semibold text-white shadow-lg border border-blue-400/40 max-w-sm"
    >
      <RefreshCw className={`w-4 h-4 shrink-0 ${isSyncing ? 'animate-spin' : ''}`} />
      <span>
        {isSyncing
          ? `Menyinkronkan ${pendingCount} data offline...`
          : `${pendingCount} data offline siap disinkronkan`}
      </span>
      {!isSyncing && (
        <button
          type="button"
          onClick={onSyncNow}
          className="px-2 py-0.5 rounded-lg bg-white text-[#1E40AF] text-[11px] font-bold hover:bg-blue-50 cursor-pointer shrink-0"
        >
          Sinkronkan
        </button>
      )}
    </div>
  );
};
