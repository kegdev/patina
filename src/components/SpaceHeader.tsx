import { useEffect } from 'react';
import { Link } from 'react-router-dom';
import { setLastView } from '../spots/lastView';
import { useSpaces } from '../spaces/SpacesContext';
import type { Space } from '../services/spaceService';

/** Header for the map and list views. `search` keeps the filters when switching views. */
export function SpaceHeader({ space, view, search }: { space: Space; view: 'map' | 'list'; search: string }) {
  const { spaces, setActiveId } = useSpaces();
  const qs = search ? `?${search}` : '';
  // Remember which view is open, so the app reopens to it.
  useEffect(() => setLastView(view), [view]);

  return (
    <header className="map-header">
      <strong className="brand">Patina</strong>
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
