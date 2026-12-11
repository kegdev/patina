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
import { spotTypeLabel, type Spot } from '../services/spotService';
import { getCurrentPosition } from '../utils/geolocation';
import { OpenInMaps } from '../components/OpenInMaps';
import { CreateSpaceForm } from './CreateSpaceForm';

export function HomePage() {
  const { loading, error, active } = useSpaces();

  if (loading) return <main className="screen">Loading spaces...</main>;
  if (!active) {
    return (
      <main className="screen stack">
        <h1>Patina</h1>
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
  const { db, spaces, setActiveId } = useSpaces();
  const { spots, error, loading } = useSpots(db, space.id);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [tapPoint, setTapPoint] = useState<(LatLng & { placeId?: string }) | null>(null);
  const tapPlace = usePlaceDetails(tapPoint?.placeId ? { provider: 'google', id: tapPoint.placeId, fetchedAt: Timestamp.now() } : null);
  const [userLocation, setUserLocation] = useState<LatLng | null>(null);
  const [focus, setFocus] = useState<MapFocus | null>(null);
  const [locating, setLocating] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);

  const markers = useMemo(
    () => spots.map((s) => ({ id: s.id, position: { lat: s.lat, lng: s.lng }, label: s.name })),
    [spots],
  );
  const selected = spots.find((s) => s.id === selectedId) ?? null;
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
        <Link to={base} className="header-link">
          Space
        </Link>
      </header>

      <MapView
        className="map-main"
        fullscreen
        markers={markers}
        fitMarkers
        selectedId={selectedId}
        draft={tapPoint}
        userLocation={userLocation}
        focus={focus}
        fallback={<SpotList spots={spots} base={base} />}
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
            <h2>{selected.name}</h2>
            <button className="link" onClick={() => setSelectedId(null)} aria-label="Close">
              Close
            </button>
          </div>
          <p className="muted">
            {spotTypeLabel(selected.type)}
            {selected.address && ` · ${selected.address}`}
          </p>
          <OpenInMaps
            position={selected}
            name={selected.name}
            googlePlaceId={selected.place?.provider === 'google' ? selected.place.id : undefined}
          />
          <Link to={`${base}/spots/${selected.id}`}>Details</Link>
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
    </div>
  );
}

/** Shown instead of the map when it cannot load, for example offline. */
function SpotList({ spots, base }: { spots: Spot[]; base: string }) {
  if (spots.length === 0) return <p className="muted">No spots yet.</p>;
  const sorted = [...spots].sort((a, b) => a.name.localeCompare(b.name));
  return (
    <ul className="spot-list">
      {sorted.map((s) => (
        <li key={s.id}>
          <Link to={`${base}/spots/${s.id}`}>
            <strong>{s.name}</strong>
            <span className="muted">
              {spotTypeLabel(s.type)}
              {s.address && ` · ${s.address}`}
            </span>
          </Link>
        </li>
      ))}
    </ul>
  );
}
