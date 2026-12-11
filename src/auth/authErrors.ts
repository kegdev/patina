/** A popup that closes faster than this was almost certainly closed by an error, not the user. */
export const FAST_CLOSE_MS = 2000;

const MESSAGES: Record<string, string> = {
  'auth/network-request-failed': 'No connection. Try signing in again when you are online.',
  'auth/unauthorized-domain': 'This domain is not in Firebase Auth authorized domains.',
  'auth/configuration-not-found':
    'Firebase Authentication is not set up for this project. In the Firebase console, open Authentication and click Get started.',
  'auth/operation-not-allowed': 'Google sign-in is not enabled. Enable it under Authentication > Sign-in method.',
  'auth/popup-closed-by-user':
    'The sign-in window closed before finishing. Check the browser console for details, or try again.',
};

export function errorCode(err: unknown): string {
  const code = (err as { code?: unknown } | null)?.code;
  return typeof code === 'string' ? code : 'unknown';
}

/**
 * Returns the message to show for a failed sign-in, or null when nothing should be shown
 * (the user deliberately closed the popup). The Firebase code is always included.
 */
export function describeSignInError(code: string, elapsedMs: number): string | null {
  if (code === 'auth/cancelled-popup-request') return null;
  if (code === 'auth/popup-closed-by-user' && elapsedMs >= FAST_CLOSE_MS) return null;
  const text = MESSAGES[code] ?? 'Sign-in failed. Please try again.';
  return `${text} (${code})`;
}
