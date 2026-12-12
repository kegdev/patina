import { lazy, type ComponentType } from 'react';

const RELOAD_KEY = 'patina.chunkReload';

/**
 * React.lazy for a page. After a deploy, an open tab may ask for page code that no longer
 * exists. Reload once to pick up the new version. If it fails again right after a reload, the
 * error reaches the ErrorBoundary instead of looping.
 *
 * The signature matches React.lazy, so pages with or without props both work.
 */
// `any` here is the same constraint React.lazy uses.
export function lazyPage<T extends ComponentType<any>>(load: () => Promise<{ default: T }>) {
  return lazy(async (): Promise<{ default: T }> => {
    try {
      const mod = await load();
      sessionStorage.removeItem(RELOAD_KEY);
      return mod;
    } catch (err) {
      if (navigator.onLine && !sessionStorage.getItem(RELOAD_KEY)) {
        sessionStorage.setItem(RELOAD_KEY, '1');
        location.reload();
        // The page is reloading. Never settle, so nothing renders in the meantime.
        return new Promise(() => {});
      }
      throw err;
    }
  });
}
