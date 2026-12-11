import { useEffect, useState, useSyncExternalStore } from 'react';
import { getSnapshot, subscribe } from './syncStore';

export function useOnline(): boolean {
  const [online, setOnline] = useState(() => navigator.onLine);
  useEffect(() => {
    const on = () => setOnline(true);
    const off = () => setOnline(false);
    window.addEventListener('online', on);
    window.addEventListener('offline', off);
    return () => {
      window.removeEventListener('online', on);
      window.removeEventListener('offline', off);
    };
  }, []);
  return online;
}

export function useSyncStatus() {
  const sync = useSyncExternalStore(subscribe, getSnapshot);
  const online = useOnline();
  return { ...sync, online };
}
