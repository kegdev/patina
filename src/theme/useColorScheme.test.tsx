import { act, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { useColorScheme } from './useColorScheme';

function Probe() {
  return <output>{useColorScheme()}</output>;
}

/** A controllable matchMedia for '(prefers-color-scheme: dark)'. */
function mockSystem(dark: boolean) {
  const listeners = new Set<() => void>();
  const mql = {
    matches: dark,
    addEventListener: (_: string, fn: () => void) => listeners.add(fn),
    removeEventListener: (_: string, fn: () => void) => listeners.delete(fn),
  };
  vi.stubGlobal('matchMedia', vi.fn(() => mql));
  return {
    set(next: boolean) {
      mql.matches = next;
      listeners.forEach((fn) => fn());
    },
  };
}

afterEach(() => vi.unstubAllGlobals());

describe('useColorScheme', () => {
  it('reads the system setting', () => {
    mockSystem(true);
    render(<Probe />);
    expect(screen.getByRole('status')).toHaveTextContent('dark');
  });

  it('updates when the system setting changes', () => {
    const system = mockSystem(false);
    render(<Probe />);
    expect(screen.getByRole('status')).toHaveTextContent('light');
    act(() => system.set(true));
    expect(screen.getByRole('status')).toHaveTextContent('dark');
  });
});
