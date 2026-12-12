import { useState } from 'react';
import type { Firestore } from 'firebase/firestore';
import { setSharing, shareUrl, type Space } from '../services/spaceService';
import { record } from '../sync/syncStore';

/** Link sharing for a space. The owner can turn it on or off. Anyone in the space can copy the link. */
export function ShareSettings({ db, space, isOwner }: { db: Firestore; space: Space; isOwner: boolean }) {
  const [copied, setCopied] = useState(false);
  const url = shareUrl(space.id);

  async function copy() {
    try {
      await navigator.clipboard.writeText(url);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // Clipboard blocked (for example on plain http). The link is selectable below.
      window.prompt('Copy this link:', url);
    }
  }

  function toggle(on: boolean) {
    if (!on && !confirm('Turn off link sharing? Anyone with the link loses access right away.')) return;
    record(setSharing(db, space, on), on ? 'link sharing' : 'turning off link sharing');
  }

  return (
    <section className="stack" aria-label="Share with a link">
      <h2>Share with a link</h2>
      {isOwner ? (
        <label className="checkbox">
          <input type="checkbox" checked={space.shared} onChange={(e) => toggle(e.target.checked)} />
          <span>Anyone with the link can view this space</span>
        </label>
      ) : (
        <p className="muted">{space.shared ? 'Link sharing is on.' : 'Link sharing is off. Only the owner can turn it on.'}</p>
      )}
      {space.shared ? (
        <>
          <div className="row">
            <input readOnly value={url} aria-label="Share link" onFocus={(e) => e.target.select()} />
            <button type="button" onClick={() => void copy()}>
              {copied ? 'Copied' : 'Copy link'}
            </button>
          </div>
          <p className="muted hint">
            People with this link can see every spot, note and photo on the map and list, without signing in. They can’t
            add, edit or delete anything. {isOwner ? 'Turning sharing off stops the link working.' : ''}
          </p>
        </>
      ) : (
        isOwner && (
          <p className="muted hint">
            Off by default. When it’s on, anyone with the link can view this space without signing in, but can’t change it.
          </p>
        )
      )}
    </section>
  );
}
