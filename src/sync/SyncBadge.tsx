import { useSyncStatus } from './useSyncStatus';

/**
 * Shows when changes are waiting for the server, or when the device is offline. Shows
 * nothing when everything is saved. `unsynced` adds spots Firestore still has queued from an
 * earlier session (this session's writes are counted by the sync store).
 */
export function SyncBadge({ unsynced = 0 }: { unsynced?: number }) {
  const { pending, online } = useSyncStatus();
  const waiting = Math.max(pending, unsynced);

  if (!online) {
    return (
      <span className="sync-badge offline" role="status" title="Changes save on this device and sync when you're back online.">
        Offline{waiting > 0 ? ` · ${waiting} waiting` : ''}
      </span>
    );
  }
  if (waiting > 0) {
    return (
      <span className="sync-badge saving" role="status">
        Saving…
      </span>
    );
  }
  return null;
}
