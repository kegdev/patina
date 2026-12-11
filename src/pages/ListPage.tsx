import { useMemo, useState } from 'react';
import { Link, Navigate } from 'react-router-dom';
import { useSpaces } from '../spaces/SpacesContext';
import { useSpots } from '../spots/useSpots';
import { useSpotFilters } from '../spots/useSpotFilters';
import { isSpotType, matchesFilter, sortSpots, tagCounts, typeCounts, type SortKey } from '../spots/filters';
import { spotTypeLabel } from '../services/spotService';
import { getCurrentPosition, lastKnownPosition } from '../utils/geolocation';
import type { LatLng } from '../map/types';
import { SpaceHeader } from '../components/SpaceHeader';
import { InstallBanner } from '../pwa/InstallBanner';
import { FilterBar } from '../components/FilterBar';
import { SpotList } from '../components/SpotList';

export function ListPage() {
  const { db, loading: spacesLoading, active } = useSpaces();
  const { spots, loading, error, unsynced } = useSpots(db, active?.id);
  const filters = useSpotFilters();
  const [here, setHere] = useState<LatLng | null>(() => lastKnownPosition());
  const [locating, setLocating] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);

  const tags = useMemo(() => tagCounts(spots), [spots]);
  const selectedType = filters.filter.type;
  const typeOptions = useMemo(() => {
    const used = typeCounts(spots);
    // Keep a selected type listed even after its last spot is gone, so it can be turned off.
    if (selectedType && !used.some((t) => t.type === selectedType)) {
      return [...used, { type: selectedType, label: spotTypeLabel(selectedType), count: 0 }];
    }
    return used;
  }, [spots, selectedType]);
  const shown = useMemo(
    () => sortSpots(spots.filter((s) => matchesFilter(s, filters.filter)), filters.sort, here),
    [spots, filters.filter, filters.sort, here],
  );

  if (spacesLoading) return <main className="screen">Loading...</main>;
  // Not '/', which could redirect straight back to the list.
  if (!active) return <Navigate to="/map" replace />;

  async function locate() {
    setLocating(true);
    setNotice(null);
    try {
      setHere(await getCurrentPosition());
    } catch (err) {
      setNotice((err as Error).message);
    } finally {
      setLocating(false);
    }
  }

  function changeSort(sort: SortKey) {
    filters.setSort(sort);
    // "Nearest" needs a location. Ask on this tap, which the browser treats as a user gesture.
    if (sort === 'distance' && !here) void locate();
  }

  const base = `/spaces/${active.id}`;

  return (
    <div className="list-screen">
      <SpaceHeader space={active} view="list" search={filters.search} unsynced={unsynced} />
      <InstallBanner />
      <main className="screen stack">
        <FilterBar
          filter={filters.filter}
          tags={tags}
          shown={shown.length}
          total={spots.length}
          onQuery={filters.setQuery}
          onToggleTag={filters.toggleTag}
          onClear={filters.clear}
        />
        <div className="list-controls">
          {typeOptions.length > 0 && (
            <span className="field-inline">
              <label htmlFor="type-filter">Type</label>
              <select
                id="type-filter"
                value={filters.filter.type ?? ''}
                onChange={(e) => filters.setType(isSpotType(e.target.value) ? e.target.value : null)}
              >
                <option value="">All types</option>
                {typeOptions.map((t) => (
                  <option key={t.type} value={t.type}>
                    {t.label} ({t.count})
                  </option>
                ))}
              </select>
            </span>
          )}
          <span className="field-inline">
            <label htmlFor="sort">Sort</label>
            <select id="sort" value={filters.sort} onChange={(e) => changeSort(e.target.value as SortKey)}>
              <option value="recent">Recent</option>
              <option value="distance">Nearest</option>
              <option value="rating">Rating</option>
              <option value="name">Name</option>
            </select>
          </span>
        </div>
        <div className="row">
          {filters.sort === 'distance' && !here && (
            <button type="button" onClick={() => void locate()} disabled={locating}>
              {locating ? 'Locating...' : 'Use my location'}
            </button>
          )}
          <Link className="button primary" to={`${base}/spots/new`}>
            + Add spot
          </Link>
        </div>
        {(error || notice) && (
          <p className="error" role="alert">
            {error ? `Could not load spots: ${error}` : notice}
          </p>
        )}
        {loading ? (
          <p className="muted">Loading spots...</p>
        ) : (
          <SpotList
            spots={shown}
            base={base}
            here={here}
            empty={spots.length === 0 ? 'No spots yet. Tap Add spot to save your first one.' : 'No spots match.'}
          />
        )}
      </main>
    </div>
  );
}
