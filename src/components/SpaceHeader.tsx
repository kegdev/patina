import { useEffect } from 'react';
import { Link } from 'react-router-dom';
import { Logo } from './Logo';
import { setLastView } from '../spots/lastView';
import { SyncBadge } from '../sync/SyncBadge';
import { useSpaces } from '../spaces/SpacesContext';
import type { Space } from '../services/spaceService';

/** Header for the map and list views. `search` keeps the filters when switching views. */
interface Props {
  space: Space;
  view: 'map' | 'list';
  search: string;
  /** Spots Firestore still has queued, for the sync badge. */
  unsynced?: number;
}

export function SpaceHeader({ space, view, search, unsynced = 0 }: Props) {
  const { spaces, setActiveId } = useSpaces();
  const qs = search ? `?${search}` : '';
  // Remember which view is open, so the app reopens to it.
  useEffect(() => setLastView(view), [view]);

  return (
    <header className="map-header">
      <strong className="brand">
        <Logo />
      </strong>
      {spaces.length > 1 ? (
        <select aria-label="Space" value={space.id} onChange={(e) => setActiveId(e.target.value)}>
          {spaces.map((s) => (
            <option key={s.id} value={s.id}>
              {s.name}
            </option>
          ))}
        </select>
      ) : (
        <span className="space-name">{space.name}</span>
      )}
      <SyncBadge unsynced={unsynced} />
      <nav className="view-toggle" aria-label="View">
        <Link to={`/map${qs}`} aria-current={view === 'map' ? 'page' : undefined}>
          Map
        </Link>
        <Link to={`/list${qs}`} aria-current={view === 'list' ? 'page' : undefined}>
          List
        </Link>
      </nav>
      <Link to={`/spaces/${space.id}`} className="header-link">
        Space
      </Link>
    </header>
  );
}
