import { useSyncExternalStore } from 'react';

// Chrome, Edge and Samsung Internet fire `beforeinstallprompt` when the app can be installed.
// It can fire before React mounts, so listen from module load (imported in main.tsx).
// iOS has no such event; users add the app from Safari's Share menu.

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>;
}

let deferred: BeforeInstallPromptEvent | null = null;
let installed = false;
const listeners = new Set<() => void>();
const emit = () => listeners.forEach((l) => l());

if (typeof window !== 'undefined') {
  window.addEventListener('beforeinstallprompt', (e) => {
    e.preventDefault(); // show our own button instead of the browser's mini-infobar
    deferred = e as BeforeInstallPromptEvent;
    emit();
  });
  window.addEventListener('appinstalled', () => {
    deferred = null;
    installed = true;
    emit();
  });
}

export function isStandalone(): boolean {
  return (
    window.matchMedia?.('(display-mode: standalone)').matches ||
    (navigator as Navigator & { standalone?: boolean }).standalone === true
  );
}

export function isIOS(ua = navigator.userAgent, touchPoints = navigator.maxTouchPoints ?? 0): boolean {
  return /iPhone|iPad|iPod/.test(ua) || (/Macintosh/.test(ua) && touchPoints > 1);
}

export type InstallState =
  | { kind: 'installed' }
  | { kind: 'prompt'; install: () => Promise<void> }
  | { kind: 'ios' }
  | { kind: 'unavailable' };

let cached: InstallState = { kind: 'unavailable' };
let cacheKey = '';

function getState(): InstallState {
  const key = `${installed}|${Boolean(deferred)}`;
  if (key === cacheKey) return cached;
  cacheKey = key;
  if (installed || isStandalone()) cached = { kind: 'installed' };
  else if (deferred) {
    const event = deferred;
    cached = {
      kind: 'prompt',
      install: async () => {
        await event.prompt();
        await event.userChoice;
        deferred = null; // a prompt can only be used once
        emit();
      },
    };
  } else if (isIOS()) cached = { kind: 'ios' };
  else cached = { kind: 'unavailable' };
  return cached;
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

export function useInstall(): InstallState {
  return useSyncExternalStore(subscribe, getState);
}

const DISMISSED_KEY = 'patina.installBannerDismissed';

export function bannerDismissed(): boolean {
  try {
    return localStorage.getItem(DISMISSED_KEY) === '1';
  } catch {
    return true;
  }
}

export function dismissBanner(): void {
  try {
    localStorage.setItem(DISMISSED_KEY, '1');
  } catch {
    // ignore
  }
}
