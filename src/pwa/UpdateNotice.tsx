import { useEffect, useState } from 'react';

/**
 * A new service worker takes over as soon as it installs (vite.config.ts), but this page keeps
 * running the old code until it reloads. When that happens, offer a refresh. Also checks for a
 * new version whenever the app comes back to the foreground, since installed apps can stay
 * open for days.
 */
export function UpdateNotice() {
  const [ready, setReady] = useState(false);

  useEffect(() => {
    if (!('serviceWorker' in navigator)) return;
    const sw = navigator.serviceWorker;
    // The first install also takes control of the page. That is not an update.
    const hadController = Boolean(sw.controller);
    const onControllerChange = () => {
      if (hadController) setReady(true);
    };
    const onVisible = () => {
      if (document.visibilityState !== 'visible') return;
      sw.getRegistration()
        .then((r) => r?.update())
        .catch(() => {}); // offline: try again next time
    };
    sw.addEventListener('controllerchange', onControllerChange);
    document.addEventListener('visibilitychange', onVisible);
    return () => {
      sw.removeEventListener('controllerchange', onControllerChange);
      document.removeEventListener('visibilitychange', onVisible);
    };
  }, []);

  if (!ready) return null;
  return (
    <div className="toasts">
      <div className="toast" role="status">
        <span>A new version of Patina is ready.</span>
        <span className="row">
          <button type="button" className="primary" onClick={() => location.reload()}>
            Refresh
          </button>
          <button type="button" className="link" onClick={() => setReady(false)}>
            Later
          </button>
        </span>
      </div>
    </div>
  );
}
