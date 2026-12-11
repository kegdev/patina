import { dismissError } from './syncStore';
import { useSyncStatus } from './useSyncStatus';

/** Save errors from anywhere in the app, shown until dismissed. */
export function SyncToasts() {
  const { errors } = useSyncStatus();
  if (errors.length === 0) return null;
  return (
    <div className="toasts" role="alert">
      {errors.map((e) => (
        <div key={e.id} className="toast error-toast">
          <span>{e.message}</span>
          <button type="button" className="link" onClick={() => dismissError(e.id)} aria-label="Dismiss">
            Dismiss
          </button>
        </div>
      ))}
    </div>
  );
}
