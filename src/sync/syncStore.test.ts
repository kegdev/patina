import { beforeEach, describe, expect, it, vi } from 'vitest';
import { describeWriteError, dismissError, getSnapshot, record, resetSyncStore, subscribe } from './syncStore';

const flush = () => new Promise((r) => setTimeout(r, 0));

beforeEach(() => {
  resetSyncStore();
  vi.spyOn(console, 'error').mockImplementation(() => {});
});

describe('syncStore', () => {
  it('counts writes until the server answers', async () => {
    let finish!: () => void;
    record(new Promise<void>((r) => (finish = r)), 'the spot');
    record(Promise.resolve(), 'a photo');
    expect(getSnapshot().pending).toBe(2);
    await flush();
    expect(getSnapshot().pending).toBe(1);
    finish();
    await flush();
    expect(getSnapshot()).toEqual({ pending: 0, errors: [] });
  });

  it('keeps a readable error for a rejected write, until dismissed', async () => {
    record(Promise.reject(Object.assign(new Error('x'), { code: 'permission-denied' })), 'a photo');
    await flush();
    const { pending, errors } = getSnapshot();
    expect(pending).toBe(0);
    expect(errors).toHaveLength(1);
    expect(errors[0].message).toMatch(/Couldn’t save a photo.*permission-denied/);
    dismissError(errors[0].id);
    expect(getSnapshot().errors).toEqual([]);
  });

  it('notifies subscribers', async () => {
    const listener = vi.fn();
    const unsubscribe = subscribe(listener);
    record(Promise.resolve(), 'the spot');
    await flush();
    expect(listener).toHaveBeenCalledTimes(2); // start and finish
    unsubscribe();
  });
});

describe('describeWriteError', () => {
  it('explains common Firestore codes', () => {
    expect(describeWriteError('the spot', { code: 'resource-exhausted' })).toMatch(/daily limit/);
    expect(describeWriteError('the spot', { code: 'unauthenticated' })).toMatch(/signed out/);
    expect(describeWriteError('the spot', { code: 'unavailable' })).toBe('Couldn’t save the spot (unavailable). Try again.');
    expect(describeWriteError('the spot', new Error('boom'))).toBe('Couldn’t save the spot. Try again.');
  });
});
