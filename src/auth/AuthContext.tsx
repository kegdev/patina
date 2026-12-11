import { createContext, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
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

export type AuthState =
  | { status: 'loading' }
  | { status: 'signedOut' }
  | { status: 'signedIn'; user: User; email: string };

interface AuthApi {
  state: AuthState;
  error: string | null;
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
const IGNORED = new Set(['auth/popup-closed-by-user', 'auth/cancelled-popup-request']);

function message(err: unknown): string {
  const code = (err as { code?: string })?.code ?? '';
  if (code === 'auth/network-request-failed') return 'No connection. Try signing in again when you are online.';
  if (code === 'auth/unauthorized-domain') return 'This domain is not in Firebase Auth authorized domains.';
  return 'Sign-in failed. Please try again.';
}

export function AuthProvider({ auth, children }: { auth: Auth; children: ReactNode }) {
  const [state, setState] = useState<AuthState>({ status: 'loading' });
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    getRedirectResult(auth).catch((err) => setError(message(err)));
    return onAuthStateChanged(auth, (user) => {
      if (user?.email) setState({ status: 'signedIn', user, email: user.email.toLowerCase() });
      else setState({ status: 'signedOut' });
    });
  }, [auth]);

  const api = useMemo<AuthApi>(
    () => ({
      state,
      error,
      async signIn() {
        setError(null);
        const provider = new GoogleAuthProvider();
        provider.setCustomParameters({ prompt: 'select_account' });
        try {
          await signInWithPopup(auth, provider);
        } catch (err) {
          const code = (err as { code?: string })?.code ?? '';
          if (REDIRECT_FALLBACK.has(code)) await signInWithRedirect(auth, provider);
          else if (!IGNORED.has(code)) setError(message(err));
        }
      },
      async signOut() {
        await fbSignOut(auth);
      },
    }),
    [auth, state, error],
  );

  return <AuthContext.Provider value={api}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthApi {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside AuthProvider');
  return ctx;
}
