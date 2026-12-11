import { act, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { Auth } from 'firebase/auth';
import { AuthProvider } from './AuthContext';
import { SignInPage } from '../pages/SignInPage';

const fb = vi.hoisted(() => ({
  signInWithPopup: vi.fn(),
  signInWithRedirect: vi.fn(),
}));

vi.mock('firebase/auth', () => ({
  GoogleAuthProvider: class {
    setCustomParameters() {}
  },
  getRedirectResult: vi.fn(() => Promise.resolve(null)),
  onAuthStateChanged: vi.fn(() => () => {}),
  signInWithPopup: fb.signInWithPopup,
  signInWithRedirect: fb.signInWithRedirect,
  signOut: vi.fn(),
}));

const auth = {} as Auth;

function renderSignIn() {
  return render(
    <AuthProvider auth={auth}>
      <SignInPage />
    </AuthProvider>,
  );
}

const firebaseError = (code: string) => Object.assign(new Error(code), { code });

beforeEach(() => {
  fb.signInWithPopup.mockReset();
  fb.signInWithRedirect.mockReset();
  vi.spyOn(console, 'error').mockImplementation(() => {});
});

describe('sign-in', () => {
  it('opens only one popup when the button is clicked repeatedly', async () => {
    let finish!: () => void;
    fb.signInWithPopup.mockReturnValue(new Promise<void>((resolve) => (finish = resolve)));
    renderSignIn();

    const button = screen.getByRole('button', { name: /sign in with google/i });
    await userEvent.dblClick(button);
    expect(fb.signInWithPopup).toHaveBeenCalledTimes(1);
    expect(screen.getByRole('button')).toBeDisabled();
    expect(screen.getByRole('button')).toHaveTextContent('Signing in...');

    await act(async () => finish());
    expect(screen.getByRole('button')).toBeEnabled();
  });

  it('shows the Firebase error code when sign-in fails', async () => {
    fb.signInWithPopup.mockRejectedValue(firebaseError('auth/configuration-not-found'));
    renderSignIn();
    await userEvent.click(screen.getByRole('button'));
    expect(await screen.findByRole('alert')).toHaveTextContent('(auth/configuration-not-found)');
    expect(console.error).toHaveBeenCalled();
  });

  it('reports a popup that closes immediately', async () => {
    fb.signInWithPopup.mockRejectedValue(firebaseError('auth/popup-closed-by-user'));
    renderSignIn();
    await userEvent.click(screen.getByRole('button'));
    expect(await screen.findByRole('alert')).toHaveTextContent(/closed before finishing/);
  });

  it('falls back to redirect when the popup is blocked', async () => {
    fb.signInWithPopup.mockRejectedValue(firebaseError('auth/popup-blocked'));
    fb.signInWithRedirect.mockResolvedValue(undefined);
    renderSignIn();
    await userEvent.click(screen.getByRole('button'));
    expect(fb.signInWithRedirect).toHaveBeenCalledTimes(1);
    expect(screen.queryByRole('alert')).toBeNull();
  });
});
