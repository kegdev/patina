import { useMemo, useState, type ReactNode } from 'react';
import { useSpotFilters } from '../spots/useSpotFilters';
import { isSpotType, matchesFilter, sortSpots, tagCounts, typeCounts, type SortKey } from '../spots/filters';
import { spotTypeLabel, type Spot } from '../services/spotService';
import { getCurrentPosition, lastKnownPosition } from '../utils/geolocation';
import type { LatLng } from '../map/types';
import { FilterBar } from './FilterBar';
import { SpotList } from './SpotList';

interface Props {
  spots: Spot[];
  loading: boolean;
  error: string | null;
  /** Link prefix for each spot, for example `/spaces/abc`. Spots open at `${base}/spots/<id>`. */
  base: string;
  /** Shown next to "Use my location", for example the Add spot button. */
  actions?: ReactNode;
  emptyText: string;
}

/** Search, tag and type filters, sorting and the spot list. Used by the member and shared lists. */
export function SpotListView({ spots, loading, error, base, actions, emptyText }: Props) {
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

  const needsLocation = filters.sort === 'distance' && !here;

  return (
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
      {(needsLocation || actions) && (
        <div className="row">
          {needsLocation && (
            <button type="button" onClick={() => void locate()} disabled={locating}>
              {locating ? 'Locating...' : 'Use my location'}
            </button>
          )}
          {actions}
        </div>
      )}
      {(error || notice) && (
        <p className="error" role="alert">
          {error ? `Could not load spots: ${error}` : notice}
        </p>
      )}
      {loading ? (
        <p className="muted">Loading spots...</p>
      ) : (
        <SpotList spots={shown} base={base} here={here} empty={spots.length === 0 ? emptyText : 'No spots match.'} />
      )}
    </main>
  );
}
