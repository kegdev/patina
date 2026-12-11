import { useState } from 'react';
import { bannerDismissed, dismissBanner, useInstall } from './install';

/** "Install Patina" with the browser's prompt, or Safari instructions on iPhone and iPad. */
export function InstallHelp() {
  const state = useInstall();
  if (state.kind === 'installed') return <p className="muted">Patina is installed on this device.</p>;
  if (state.kind === 'prompt') {
    return (
      <button type="button" onClick={() => void state.install()}>
        Install Patina
      </button>
    );
  }
  if (state.kind === 'ios') {
    return <p className="muted">In Safari, tap Share, then Add to Home Screen.</p>;
  }
  return <p className="muted">Use your browser’s menu to install or add Patina to your home screen.</p>;
}

/** A one-time, dismissible banner on the map and list when the app can be installed. */
export function InstallBanner() {
  const state = useInstall();
  const [hidden, setHidden] = useState(bannerDismissed);
  if (hidden || (state.kind !== 'prompt' && state.kind !== 'ios')) return null;

  function close() {
    dismissBanner();
    setHidden(true);
  }

  return (
    <div className="install-banner" role="region" aria-label="Install Patina">
      <span>
        {state.kind === 'prompt'
          ? 'Install Patina for quick access and offline use.'
          : 'Add Patina to your home screen: tap Share, then Add to Home Screen.'}
      </span>
      <span className="row">
        {state.kind === 'prompt' && (
          <button type="button" className="primary" onClick={() => void state.install().then(close)}>
            Install
          </button>
        )}
        <button type="button" className="link" onClick={close}>
          Not now
        </button>
      </span>
    </div>
  );
}
