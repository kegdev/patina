import { describe, expect, it } from 'vitest';
import { FAST_CLOSE_MS, describeSignInError, errorCode } from './authErrors';

describe('errorCode', () => {
  it('reads a Firebase error code', () => {
    expect(errorCode({ code: 'auth/popup-blocked' })).toBe('auth/popup-blocked');
  });
  it('falls back to unknown', () => {
    expect(errorCode(new Error('x'))).toBe('unknown');
    expect(errorCode(null)).toBe('unknown');
  });
});

describe('describeSignInError', () => {
  it('includes the code in every message', () => {
    expect(describeSignInError('auth/configuration-not-found', 0)).toMatch(
      /Get started.*\(auth\/configuration-not-found\)$/,
    );
    expect(describeSignInError('auth/something-new', 0)).toBe('Sign-in failed. Please try again. (auth/something-new)');
  });

  it('stays quiet when the user closes the popup after a while', () => {
    expect(describeSignInError('auth/popup-closed-by-user', FAST_CLOSE_MS)).toBeNull();
  });

  it('reports a popup that closes almost immediately', () => {
    expect(describeSignInError('auth/popup-closed-by-user', 300)).toMatch(/closed before finishing/);
  });

  it('ignores a superseded popup request', () => {
    expect(describeSignInError('auth/cancelled-popup-request', 0)).toBeNull();
  });
});
