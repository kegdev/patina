import { act, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { SyncBadge } from './SyncBadge';
import { SyncToasts } from './SyncToasts';
import { record, resetSyncStore } from './syncStore';

function setOnline(online: boolean) {
  vi.spyOn(navigator, 'onLine', 'get').mockReturnValue(online);
  window.dispatchEvent(new Event(online ? 'online' : 'offline'));
}

beforeEach(() => {
  resetSyncStore();
  vi.spyOn(console, 'error').mockImplementation(() => {});
});
afterEach(() => vi.restoreAllMocks());

describe('SyncBadge', () => {
  it('shows nothing when online and everything is saved', () => {
    setOnline(true);
    const { container } = render(<SyncBadge />);
    expect(container).toBeEmptyDOMElement();
  });

  it('shows Saving while a write is waiting for the server', async () => {
    setOnline(true);
    render(<SyncBadge />);
    let finish!: () => void;
    act(() => record(new Promise<void>((r) => (finish = r)), 'the spot'));
    expect(screen.getByRole('status')).toHaveTextContent('Saving…');
    await act(async () => finish());
    expect(screen.queryByRole('status')).toBeNull();
  });

  it('shows Offline with the number of changes waiting', () => {
    setOnline(false);
    render(<SyncBadge unsynced={2} />);
    expect(screen.getByRole('status')).toHaveTextContent('Offline · 2 waiting');
  });

  it('updates when the connection drops', () => {
    setOnline(true);
    render(<SyncBadge />);
    act(() => setOnline(false));
    expect(screen.getByRole('status')).toHaveTextContent('Offline');
  });
});

describe('SyncToasts', () => {
  it('shows a rejected save until dismissed', async () => {
    setOnline(true);
    render(<SyncToasts />);
    await act(async () => {
      record(Promise.reject(Object.assign(new Error('x'), { code: 'permission-denied' })), 'a photo');
      await new Promise((r) => setTimeout(r, 0));
    });
    expect(screen.getByRole('alert')).toHaveTextContent('Couldn’t save a photo');
    act(() => screen.getByRole('button', { name: 'Dismiss' }).click());
    expect(screen.queryByRole('alert')).toBeNull();
  });
});
