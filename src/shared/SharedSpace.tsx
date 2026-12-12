import { createContext, useContext, useEffect, useMemo, useState } from 'react';
import { Link, NavLink, Navigate, Route, Routes, useParams } from 'react-router-dom';
import type { Firestore } from 'firebase/firestore';
import { watchPublicSpace, type PublicSpace } from '../services/spaceService';
import type { Spot } from '../services/spotService';
import { useSpots } from '../spots/useSpots';
import { useSpotFilters } from '../spots/useSpotFilters';
import { matchesFilter, sortSpots, tagCounts } from '../spots/filters';
import { getCurrentPosition } from '../utils/geolocation';
import { MapView } from '../map/MapView';
import type { LatLng, MapFocus } from '../map/types';
import { FilterBar } from '../components/FilterBar';
import { SpotList } from '../components/SpotList';
import { SpotSheet } from '../components/SpotSheet';
import { SpotListView } from '../components/SpotListView';
import { SpotDetailView } from '../components/SpotDetailView';
import { Logo } from '../components/Logo';

// A space opened from its share link: /shared/<spaceId>. No sign-in. Everything is
// read-only, and the Firestore rules allow reads only while the owner has sharing on.

interface SharedApi {
  db: Firestore;
  spaceId: string;
  name: string;
  spots: Spot[];
  loading: boolean;
  error: string | null;
  base: string;
}

const SharedContext = createContext<SharedApi | null>(null);
const useShared = () => {
  const ctx = useContext(SharedContext);
  if (!ctx) throw new Error('useShared must be used inside SharedSpace');
  return ctx;
};

/** Keeps search engines away from shared pages, in case a link is posted somewhere public. */
function useNoIndex() {
  useEffect(() => {
    const meta = document.createElement('meta');
    meta.name = 'robots';
    meta.content = 'noindex, nofollow';
    document.head.appendChild(meta);
    return () => meta.remove();
  }, []);
}

export function SharedSpace({ db }: { db: Firestore }) {
  const { spaceId = '' } = useParams();
  const [info, setInfo] = useState<PublicSpace>({ status: 'loading' });
  useNoIndex();

  useEffect(() => {
    setInfo({ status: 'loading' });
    return watchPublicSpace(db, spaceId, setInfo);
  }, [db, spaceId]);

  // Only subscribe to spots once the space is known to be shared, so a turned-off link
  // doesn't surface a permission error.
  const { spots, loading, error } = useSpots(db, info.status === 'shared' ? spaceId : undefined);

  const api = useMemo<SharedApi | null>(
    () =>
      info.status === 'shared'
        ? { db, spaceId, name: info.name, spots, loading, error, base: `/shared/${spaceId}` }
        : null,
    [db, spaceId, info, spots, loading, error],
  );

  useEffect(() => {
    if (info.status === 'shared') document.title = `${info.name} · Patina`;
    return () => {
      document.title = 'Patina';
    };
  }, [info]);

  if (info.status === 'loading') return <main className="screen center">Loading...</main>;
  if (!api) {
    return (
      <main className="screen center stack">
        <h1>
          <Logo />
        </h1>
        <p>This link isn’t shared, or its owner turned sharing off.</p>
        <p className="muted">Ask the person who sent it for a new link.</p>
      </main>
    );
  }

  return (
    <SharedContext.Provider value={api}>
      <Routes>
        <Route index element={<SharedMap />} />
        <Route path="list" element={<SharedList />} />
        <Route path="spots/:spotId" element={<SharedSpot />} />
        <Route path="*" element={<Navigate to="." replace />} />
      </Routes>
    </SharedContext.Provider>
  );
}

function SharedHeader({ search }: { search: string }) {
  const { name, base } = useShared();
  const qs = search ? `?${search}` : '';
  return (
    <>
      <header className="map-header">
        <strong className="brand">
          <Logo />
        </strong>
        <span className="space-name">{name}</span>
        <nav className="view-toggle" aria-label="View">
          {/* NavLink sets aria-current="page" on the active view, which the toggle styles use. */}
          <NavLink to={`${base}${qs}`} end>
            Map
          </NavLink>
          <NavLink to={`${base}/list${qs}`}>List</NavLink>
        </nav>
      </header>
      <p className="shared-banner" role="note">
        Shared by link · View only
      </p>
    </>
  );
}

function SharedMap() {
  const { spots, error, base } = useShared();
  const filters = useSpotFilters();
  const tags = useMemo(() => tagCounts(spots), [spots]);
  // As on the member map, the type filter is a list-view control.
  const mapFilter = useMemo(() => ({ q: filters.filter.q, tags: filters.filter.tags }), [filters.filter]);
  const shown = useMemo(() => spots.filter((s) => matchesFilter(s, mapFilter)), [spots, mapFilter]);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [userLocation, setUserLocation] = useState<LatLng | null>(null);
  const [focus, setFocus] = useState<MapFocus | null>(null);
  const [locating, setLocating] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);

  const markers = useMemo(
    () => shown.map((s) => ({ id: s.id, position: { lat: s.lat, lng: s.lng }, label: s.name })),
    [shown],
  );
  const selected = shown.find((s) => s.id === selectedId) ?? null;

  async function locate() {
    setLocating(true);
    setNotice(null);
    try {
      const here = await getCurrentPosition();
      setUserLocation(here);
      setFocus({ ...here, zoom: 14 });
    } catch (err) {
      setNotice((err as Error).message);
    } finally {
      setLocating(false);
    }
  }

  return (
    <div className="map-screen">
      <SharedHeader search={filters.search} />
      {spots.length > 0 && (
        <FilterBar
          filter={mapFilter}
          tags={tags}
          shown={shown.length}
          total={spots.length}
          onQuery={filters.setQuery}
          onToggleTag={filters.toggleTag}
          onClear={filters.clear}
        />
      )}
      <MapView
        className="map-main"
        fullscreen
        markers={markers}
        fitMarkers
        selectedId={selectedId}
        userLocation={userLocation}
        focus={focus}
        fallback={<SpotList spots={sortSpots(shown, 'name')} base={base} empty="No spots match." />}
        onMapClick={() => setSelectedId(null)}
        onMarkerClick={setSelectedId}
      />
      <div className="map-actions">
        <button onClick={() => void locate()} disabled={locating}>
          {locating ? 'Locating...' : 'My location'}
        </button>
      </div>
      {(error || notice) && (
        <p className="map-notice error" role="alert">
          {error ? `Could not load spots: ${error}` : notice}
        </p>
      )}
      {selected && (
        <SpotSheet spot={selected} detailsLink={`${base}/spots/${selected.id}`} onClose={() => setSelectedId(null)} />
      )}
      {spots.length === 0 && <p className="map-hint">This space has no spots yet.</p>}
      {spots.length > 0 && shown.length === 0 && (
        <p className="map-hint">
          No spots match.{' '}
          <button className="link" onClick={filters.clear}>
            Clear filters
          </button>
        </p>
      )}
    </div>
  );
}

function SharedList() {
  const { spots, loading, error, base } = useShared();
  const { search } = useSpotFilters();
  return (
    <div className="list-screen">
      <SharedHeader search={search} />
      <SpotListView spots={spots} loading={loading} error={error} base={base} emptyText="This space has no spots yet." />
    </div>
  );
}

function SharedSpot() {
  const { spotId } = useParams();
  const { db, spaceId, spots, loading, base } = useShared();
  const spot = spots.find((s) => s.id === spotId);

  if (loading) return <main className="screen">Loading...</main>;
  if (!spot) {
    return (
      <main className="screen">
        <p>This spot was not found. It may have been deleted.</p>
        <Link to={base}>Back</Link>
      </main>
    );
  }
  return (
    <SpotDetailView
      db={db}
      spaceId={spaceId}
      spot={spot}
      backTo={base}
      tagLink={(t) => `${base}/list?tags=${encodeURIComponent(t)}`}
    />
  );
}
