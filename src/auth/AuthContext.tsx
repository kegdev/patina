import { createContext, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import {
  GoogleAuthProvider,
  getRedirectResult,
  onAuthStateChanged,
  signInWithPopup,
  signInWithRedirect,
  signOut as fbSignOut,
  type Auth,
  type User,
} from 'firebase/auth';
import { describeSignInError, errorCode } from './authErrors';

export type AuthState =
  | { status: 'loading' }
  | { status: 'signedOut' }
  | { status: 'signedIn'; user: User; email: string };

interface AuthApi {
  state: AuthState;
  error: string | null;
  /** True while a sign-in popup or redirect is in progress. */
  pending: boolean;
  signIn: () => Promise<void>;
  signOut: () => Promise<void>;
}

const AuthContext = createContext<AuthApi | null>(null);

// Popup works in most browsers. Fall back to a full-page redirect when popups are
// blocked or unsupported (some installed PWAs and in-app browsers).
const REDIRECT_FALLBACK = new Set([
  'auth/popup-blocked',
  'auth/operation-not-supported-in-this-environment',
]);
function report(err: unknown, elapsedMs: number): string | null {
  console.error('[patina] sign-in failed', err);
  return describeSignInError(errorCode(err), elapsedMs);
}

export function AuthProvider({ auth, children }: { auth: Auth; children: ReactNode }) {
  const [state, setState] = useState<AuthState>({ status: 'loading' });
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);
  // A ref, not state, so a second click in the same render is also ignored.
  // Each signInWithPopup call opens a popup, and browsers block a second one per click.
  const inFlight = useRef(false);

  useEffect(() => {
    getRedirectResult(auth).catch((err) => setError(report(err, Infinity)));
    return onAuthStateChanged(auth, (user) => {
      if (user?.email) setState({ status: 'signedIn', user, email: user.email.toLowerCase() });
      else setState({ status: 'signedOut' });
    });
  }, [auth]);

  const api = useMemo<AuthApi>(
    () => ({
      state,
      error,
      pending,
      async signIn() {
        if (inFlight.current) return;
        inFlight.current = true;
        setPending(true);
        setError(null);
        const provider = new GoogleAuthProvider();
        provider.setCustomParameters({ prompt: 'select_account' });
        const started = Date.now();
        try {
          await signInWithPopup(auth, provider);
        } catch (err) {
          if (REDIRECT_FALLBACK.has(errorCode(err))) {
            try {
              await signInWithRedirect(auth, provider);
            } catch (redirectErr) {
              setError(report(redirectErr, Infinity));
            }
          } else {
            setError(report(err, Date.now() - started));
          }
        } finally {
          inFlight.current = false;
          setPending(false);
        }
      },
      async signOut() {
        await fbSignOut(auth);
      },
    }),
    [auth, state, error, pending],
  );

  return <AuthContext.Provider value={api}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthApi {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside AuthProvider');
  return ctx;
}
