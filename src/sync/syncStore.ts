// Tracks writes made in this session: how many are waiting for the server, and any the
// server rejected. Firestore queues writes offline and resolves them when they sync, so a
// write's promise settles only once the server has answered.

export interface SyncError {
  id: number;
  message: string;
}

export interface SyncSnapshot {
  pending: number;
  errors: SyncError[];
}

let snapshot: SyncSnapshot = { pending: 0, errors: [] };
let nextId = 1;
const listeners = new Set<() => void>();

function set(next: Partial<SyncSnapshot>) {
  snapshot = { ...snapshot, ...next };
  listeners.forEach((l) => l());
}

export function subscribe(listener: () => void): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

export const getSnapshot = (): SyncSnapshot => snapshot;

export function describeWriteError(what: string, err: unknown): string {
  const code = (err as { code?: string } | null)?.code ?? '';
  if (code === 'permission-denied') {
    return `Couldn’t save ${what}. The server rejected it (permission-denied). The data may be invalid, or you may no longer be a member.`;
  }
  if (code === 'resource-exhausted') return `Couldn’t save ${what}. The free plan’s daily limit was reached. Try again tomorrow.`;
  if (code === 'unauthenticated') return `Couldn’t save ${what}. You were signed out. Sign in and try again.`;
  return `Couldn’t save ${what}${code ? ` (${code})` : ''}. Try again.`;
}

/**
 * Records a write. `what` names it for the error message, for example "the spot" or "a
 * photo". Errors are shown by <SyncToasts>, so callers don't need to handle them.
 */
export function record(promise: Promise<unknown>, what: string): void {
  set({ pending: snapshot.pending + 1 });
  promise.then(
    () => set({ pending: snapshot.pending - 1 }),
    (err) => {
      console.error(`[patina] saving ${what} failed`, err);
      set({
        pending: snapshot.pending - 1,
        errors: [...snapshot.errors, { id: nextId++, message: describeWriteError(what, err) }],
      });
    },
  );
}

export function dismissError(id: number): void {
  set({ errors: snapshot.errors.filter((e) => e.id !== id) });
}

/** For tests. */
export function resetSyncStore(): void {
  snapshot = { pending: 0, errors: [] };
}
