import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { Timestamp } from 'firebase/firestore';
import { usePlaceDetails } from '../spots/usePlaceDetails';
import { refreshStaleCoordinates } from '../spots/refreshCoordinates';
import { useSpaces } from '../spaces/SpacesContext';
import { useSpots } from '../spots/useSpots';
import { MapView } from '../map/MapView';
import type { LatLng, MapFocus } from '../map/types';
import type { Space } from '../services/spaceService';
import { spotTypeLabel } from '../services/spotService';
import { getCurrentPosition } from '../utils/geolocation';
import { OpenInMaps } from '../components/OpenInMaps';
import { SpaceHeader } from '../components/SpaceHeader';
import { InstallBanner } from '../pwa/InstallBanner';
import { FilterBar } from '../components/FilterBar';
import { SpotList } from '../components/SpotList';
import { matchesFilter, sortSpots, tagCounts } from '../spots/filters';
import { useSpotFilters } from '../spots/useSpotFilters';
import { Logo } from '../components/Logo';
import { CreateSpaceForm } from './CreateSpaceForm';

export function HomePage() {
  const { loading, error, active } = useSpaces();

  if (loading) return <main className="screen">Loading spaces...</main>;
  if (!active) {
    return (
      <main className="screen stack">
        <h1>
        <Logo />
      </h1>
        {error && (
          <p className="error" role="alert">
            Could not load your spaces: {error}
          </p>
        )}
        <h2>Create your first space</h2>
        <p>A space is a shared set of spots. Add other people by their Google email.</p>
        <CreateSpaceForm />
      </main>
    );
  }
  return <SpaceMap space={active} />;
}

function SpaceMap({ space }: { space: Space }) {
  const { db } = useSpaces();
  const { spots, error, loading, unsynced } = useSpots(db, space.id);
  const filters = useSpotFilters();
  const tags = useMemo(() => tagCounts(spots), [spots]);
  // The map uses search and tags only. The type filter is a list-view control.
  const mapFilter = useMemo(() => ({ q: filters.filter.q, tags: filters.filter.tags }), [filters.filter]);
  const shown = useMemo(() => spots.filter((s) => matchesFilter(s, mapFilter)), [spots, mapFilter]);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [tapPoint, setTapPoint] = useState<(LatLng & { placeId?: string }) | null>(null);
  const tapPlace = usePlaceDetails(tapPoint?.placeId ? { provider: 'google', id: tapPoint.placeId, fetchedAt: Timestamp.now() } : null);
  const [userLocation, setUserLocation] = useState<LatLng | null>(null);
  const [focus, setFocus] = useState<MapFocus | null>(null);
  const [locating, setLocating] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);

  const markers = useMemo(
    () => shown.map((s) => ({ id: s.id, position: { lat: s.lat, lng: s.lng }, label: s.name })),
    [shown],
  );
  const selected = shown.find((s) => s.id === selectedId) ?? null;
  const base = `/spaces/${space.id}`;

  // Keep Google-sourced coordinates inside Google's 30-day caching limit.
  useEffect(() => {
    if (!loading) void refreshStaleCoordinates(db, space.id, spots);
  }, [db, space.id, spots, loading]);

  const newSpotLink = tapPoint
    ? `${base}/spots/new?lat=${tapPoint.lat}&lng=${tapPoint.lng}${tapPoint.placeId ? `&placeId=${encodeURIComponent(tapPoint.placeId)}` : ''}`
    : `${base}/spots/new`;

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
      <SpaceHeader space={space} view="map" search={filters.search} unsynced={unsynced} />
      <InstallBanner />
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
        draft={tapPoint}
        userLocation={userLocation}
        focus={focus}
        fallback={<SpotList spots={sortSpots(shown, 'name')} base={base} empty="No spots match." />}
        onMapClick={(p, placeId) => {
          if (selectedId) setSelectedId(null);
          else setTapPoint({ ...p, placeId });
        }}
        onMarkerClick={(id) => {
          setTapPoint(null);
          setSelectedId(id);
        }}
      />

      <div className="map-actions">
        <button onClick={() => void locate()} disabled={locating}>
          {locating ? 'Locating...' : 'My location'}
        </button>
        <Link className="button primary" to={`${base}/spots/new`}>
          + Add spot
        </Link>
      </div>

      {(error || notice) && (
        <p className="map-notice error" role="alert">
          {error ? `Could not load spots: ${error}` : notice}
        </p>
      )}

      {selected && (
        <section className="sheet" aria-label={selected.name}>
          <div className="bar">
            <h2>
              <Link className="sheet-title" to={`${base}/spots/${selected.id}`}>
                {selected.name}
              </Link>
            </h2>
            <button className="link" onClick={() => setSelectedId(null)} aria-label="Close">
              Close
            </button>
          </div>
          <p className="muted">
            {spotTypeLabel(selected.type)}
            {selected.address && ` · ${selected.address}`}
          </p>
          {selected.tags.length > 0 && (
            <div className="chips small">
              {selected.tags.map((t) => (
                <span key={t} className="chip">
                  {t}
                </span>
              ))}
            </div>
          )}
          <OpenInMaps
            position={selected}
            name={selected.name}
            googlePlaceId={selected.place?.provider === 'google' ? selected.place.id : undefined}
          />
          {/* Full width at the bottom of the card, where either thumb reaches it. */}
          <Link className="button primary sheet-primary" to={`${base}/spots/${selected.id}`}>
            View details
          </Link>
        </section>
      )}

      {tapPoint && !selected && (
        <section className="sheet" aria-label="New spot">
          {tapPoint.placeId ? (
            <>
              <h2>{tapPlace?.name ?? 'Loading place...'}</h2>
              {tapPlace?.address && <p className="muted">{tapPlace.address}</p>}
              <OpenInMaps
                position={tapPlace?.position ?? tapPoint}
                name={tapPlace?.name ?? ''}
                googlePlaceId={tapPoint.placeId}
              />
              <p className="attribution">Google Maps</p>
            </>
          ) : (
            <p>Add a spot at this pin?</p>
          )}
          <div className="row">
            <Link className="button primary" to={newSpotLink}>
              {tapPoint.placeId ? 'Save this spot' : 'Add spot here'}
            </Link>
            <button onClick={() => setTapPoint(null)}>Cancel</button>
          </div>
        </section>
      )}

      {spots.length === 0 && !selected && !tapPoint && (
        <p className="map-hint">No spots yet. Tap a shop on the map, or tap Add spot.</p>
      )}
      {spots.length > 0 && shown.length === 0 && !tapPoint && (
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
