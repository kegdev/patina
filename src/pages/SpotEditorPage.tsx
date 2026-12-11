import { useEffect, useMemo, useRef, useState, type FormEvent } from 'react';
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { Timestamp } from 'firebase/firestore';
import { useAuth } from '../auth/AuthContext';
import { useSpaces } from '../spaces/SpacesContext';
import { useSpots } from '../spots/useSpots';
import { MapView } from '../map/MapView';
import type { LatLng, MapFocus } from '../map/types';
import { placeSearch, type PlaceDetails } from '../search';
import { guessSpotType } from '../search/guessType';
import {
  DEFAULT_SPOT_TYPE,
  LIMITS,
  SPOT_TYPES,
  createSpot,
  deleteSpot,
  saleDateInputValue,
  updateSpot,
  validateSpot,
  type Spot,
  type SpotFormInput,
} from '../services/spotService';
import { getCurrentPosition, parseLatLng } from '../utils/geolocation';
import { PlaceSearchBox } from '../components/PlaceSearchBox';
import { record } from '../sync/syncStore';
import { TagInput } from '../components/TagInput';
import { tagCounts, type TagCount } from '../spots/filters';

export function SpotEditorPage() {
  const { spaceId, spotId } = useParams();
  const [params] = useSearchParams();
  const { db, spaces, loading: spacesLoading } = useSpaces();
  const { spots, loading } = useSpots(db, spaceId);
  const space = spaces.find((s) => s.id === spaceId);
  const existing = spotId ? spots.find((s) => s.id === spotId) : undefined;
  const knownTags = useMemo(() => tagCounts(spots), [spots]);

  if (spacesLoading || (spotId && loading)) return <main className="screen">Loading...</main>;
  if (!space || (spotId && !existing)) {
    return (
      <main className="screen">
        <p>This spot was not found.</p>
        <Link to="/">Back</Link>
      </main>
    );
  }

  const lat = Number(params.get('lat'));
  const lng = Number(params.get('lng'));
  const tapped = params.has('lat') && Number.isFinite(lat) && Number.isFinite(lng) ? { lat, lng } : null;
  // Set when the user tapped a business on the Google map.
  const tappedPlaceId = tapped ? params.get('placeId') : null;

  return (
    <SpotForm
      key={existing?.id ?? 'new'}
      spaceId={space.id}
      existing={existing}
      tapped={tapped}
      tappedPlaceId={tappedPlaceId}
      knownTags={knownTags}
    />
  );
}

function initialInput(existing: Spot | undefined, tapped: LatLng | null, tappedPlaceId: string | null): SpotFormInput {
  if (existing) {
    return {
      name: existing.name,
      type: existing.type,
      location: { lat: existing.lat, lng: existing.lng },
      locationSource: existing.locationSource,
      place: existing.place,
      address: existing.address,
      notes: existing.notes,
      tags: existing.tags,
      rating: existing.rating ? String(existing.rating) : '',
      saleDate: saleDateInputValue(existing.saleDate),
    };
  }
  return {
    name: '',
    type: DEFAULT_SPOT_TYPE,
    location: tapped,
    // A tapped business pin is Google's coordinate, so it counts as a search result.
    locationSource: tappedPlaceId ? 'search' : tapped ? 'tap' : 'gps',
    place: tappedPlaceId ? { provider: 'google', id: tappedPlaceId, fetchedAt: Timestamp.now() } : null,
    address: '',
    notes: '',
    tags: [],
    rating: '',
    saleDate: '',
  };
}

interface FormProps {
  spaceId: string;
  existing?: Spot;
  tapped: LatLng | null;
  tappedPlaceId: string | null;
  knownTags: TagCount[];
}

function SpotForm({ spaceId, existing, tapped, tappedPlaceId, knownTags }: FormProps) {
  const navigate = useNavigate();
  const { state } = useAuth();
  const { db } = useSpaces();
  const [input, setInput] = useState<SpotFormInput>(() => initialInput(existing, tapped, tappedPlaceId));
  // Details of the place chosen in this edit, for the "Linked" line and closed warnings.
  const [picked, setPicked] = useState<(PlaceDetails & { id: string }) | null>(null);
  const linked =
    picked && picked.id === input.place?.id
      ? picked
      : input.place
        ? { name: input.place.name ?? input.name, address: input.place.address ?? input.address }
        : null;
  const [resolving, setResolving] = useState(false);
  const [focus, setFocus] = useState<MapFocus | null>(() => {
    const start = existing ? { lat: existing.lat, lng: existing.lng } : tapped;
    return start ? { ...start, zoom: 17 } : null;
  });
  const [typeTouched, setTypeTouched] = useState(Boolean(existing));
  const [locating, setLocating] = useState(false);
  const [coordText, setCoordText] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [locationNote, setLocationNote] = useState<string | null>(null);

  const set = <K extends keyof SpotFormInput>(key: K, value: SpotFormInput[K]) =>
    setInput((prev) => ({ ...prev, [key]: value }));

  function moveTo(location: LatLng, locationSource: SpotFormInput['locationSource'], zoom = 17) {
    setInput((prev) => ({ ...prev, location, locationSource }));
    setFocus({ ...location, zoom });
  }

  async function locateMe() {
    setLocating(true);
    setLocationNote(null);
    try {
      moveTo(await getCurrentPosition(), 'gps');
    } catch (err) {
      setLocationNote((err as Error).message);
    } finally {
      setLocating(false);
    }
  }

  // A new spot without a tapped pin starts at the device location: you are usually at the shop.
  const autoLocated = useRef(false);
  useEffect(() => {
    if (!existing && !tapped && !autoLocated.current) {
      autoLocated.current = true;
      void locateMe();
    }
  }, []);

  // Links a Google place and fills in the name, address and a guessed type.
  // Fields the user already typed are kept. Storing Google's name and address is a
  // deliberate trade-off against Google's Places policies; see docs/decisions.md #20.
  async function linkPlace(id: string, provider: 'osm' | 'google' = 'google') {
    setResolving(true);
    setLocationNote(null);
    try {
      const d = await placeSearch.choose(id);
      setInput((prev) => ({
        ...prev,
        location: d.position,
        locationSource: 'search',
        place: { provider, id, fetchedAt: Timestamp.now() },
        name: prev.name.trim() ? prev.name : d.name.slice(0, LIMITS.name),
        address: prev.address.trim() ? prev.address : d.address.slice(0, LIMITS.address),
        type: !typeTouchedRef.current ? (guessSpotType(d.name) ?? prev.type) : prev.type,
      }));
      setPicked({ ...d, id });
      setFocus({ ...d.position, zoom: 17 });
    } catch (err) {
      console.error('[patina] loading place details failed', err);
      setLocationNote('Could not load that place from Google. Try again, or tap the map.');
    } finally {
      setResolving(false);
    }
  }

  // linkPlace runs after an await, so read typeTouched through a ref.
  const typeTouchedRef = useRef(typeTouched);
  typeTouchedRef.current = typeTouched;

  // A business tapped on the home map arrives as ?placeId=. Fill it in once.
  const linkedFromMap = useRef(false);
  useEffect(() => {
    if (tappedPlaceId && !existing && !linkedFromMap.current) {
      linkedFromMap.current = true;
      void linkPlace(tappedPlaceId);
    }
  }, []);

  function unlinkPlace() {
    // Keeps the pin where it is, as the user's own coordinates.
    setInput((prev) => ({ ...prev, place: null, locationSource: prev.locationSource === 'search' ? 'tap' : prev.locationSource }));
    setPicked(null);
  }

  function setCoords(e: FormEvent) {
    e.preventDefault();
    const p = parseLatLng(coordText);
    if (!p) return setLocationNote('Enter coordinates as "latitude, longitude", for example 39.96, -83.00.');
    setLocationNote(null);
    moveTo(p, 'manual');
  }

  function save(e: FormEvent) {
    e.preventDefault();
    if (state.status !== 'signedIn') return;
    const result = validateSpot(input);
    if (!result.ok) return setError(result.error);
    setError(null);
    // Writes are queued locally, so don't wait for the server. Errors show in <SyncToasts>.
    if (existing) {
      record(updateSpot(db, spaceId, existing.id, result.value), `changes to "${result.value.name}"`);
      navigate(`/spaces/${spaceId}/spots/${existing.id}`, { replace: true });
    } else {
      const { id, done } = createSpot(db, spaceId, state.user.uid, result.value);
      record(done, `the spot "${result.value.name}"`);
      navigate(`/spaces/${spaceId}/spots/${id}`, { replace: true });
    }
  }

  function remove() {
    if (!existing) return;
    if (!confirm(`Delete "${existing.name}"? This cannot be undone.`)) return;
    record(deleteSpot(db, spaceId, existing.id), `the deletion of "${existing.name}"`);
    navigate('/', { replace: true });
  }

  const showSaleDate = input.type === 'estate-sale' || input.type === 'yard-sale' || Boolean(input.saleDate);

  return (
    <main className="screen stack">
      <Link to={existing ? `/spaces/${spaceId}/spots/${existing.id}` : '/'}>&larr; Cancel</Link>
      <h1>{existing ? 'Edit spot' : 'New spot'}</h1>

      <section className="stack" aria-label="Location">
        <h2>Location</h2>
        <PlaceSearchBox near={input.location} onPick={(s) => void linkPlace(s.id, s.provider)} />
        {resolving && <p className="muted">Loading place details...</p>}
        {picked?.id === input.place?.id && picked?.status && picked.status !== 'OPERATIONAL' && (
          <p className="error" role="alert">
            Google lists this place as {picked.status === 'CLOSED_PERMANENTLY' ? 'permanently closed' : 'temporarily closed'}.
          </p>
        )}
        {input.place && (
          <div className="linked-place">
            <span>
              {input.place.provider === 'google' ? 'On Google Maps: ' : 'Linked place: '}
              <strong>{linked?.name || 'Linked place'}</strong>
              {linked?.address && <span className="muted"> · {linked.address}</span>}
            </span>
            <button type="button" className="link" onClick={unlinkPlace}>
              Unlink
            </button>
          </div>
        )}
        <div className="row">
          <button type="button" onClick={() => void locateMe()} disabled={locating}>
            {locating ? 'Locating...' : 'Use my location'}
          </button>
        </div>
        <MapView
          className="map-picker"
          draft={input.location}
          focus={focus}
          onMapClick={(p, placeId) => {
            if (placeId) void linkPlace(placeId);
            else setInput((prev) => ({ ...prev, location: p, locationSource: 'tap' }));
          }}
          onDraftChange={(p) => setInput((prev) => ({ ...prev, location: p, locationSource: 'tap' }))}
        />
        <p className="muted">
          {input.location
            ? 'Drag the pin or tap the map to adjust. Tap a business on the map to link it.'
            : 'Search, use your location, or tap the map to place the pin.'}
        </p>
        {locationNote && (
          <p className="error" role="alert">
            {locationNote}
          </p>
        )}
        <details>
          <summary>Enter coordinates</summary>
          <form className="row" onSubmit={setCoords}>
            <input
              aria-label="Coordinates"
              value={coordText}
              onChange={(e) => setCoordText(e.target.value)}
              placeholder="39.96, -83.00"
              inputMode="decimal"
            />
            <button type="submit">Set</button>
          </form>
        </details>
      </section>

      <form className="stack" onSubmit={save}>
        <label htmlFor="spot-name">Name</label>
        <input
          id="spot-name"
          value={input.name}
          onChange={(e) => set('name', e.target.value)}
          maxLength={LIMITS.name}
          placeholder={resolving ? 'Loading...' : 'Rusty Barn Antiques'}
          required
        />

        <label htmlFor="spot-type">Type</label>
        <select
          id="spot-type"
          value={input.type}
          onChange={(e) => {
            setTypeTouched(true);
            set('type', e.target.value);
          }}
        >
          {SPOT_TYPES.map((t) => (
            <option key={t.value} value={t.value}>
              {t.label}
            </option>
          ))}
        </select>

        <label htmlFor="spot-address">Address (optional)</label>
        <input
          id="spot-address"
          value={input.address}
          onChange={(e) => set('address', e.target.value)}
          maxLength={LIMITS.address}
        />

        {showSaleDate && (
          <>
            <label htmlFor="spot-sale-date">Sale date (optional)</label>
            <input
              id="spot-sale-date"
              type="date"
              value={input.saleDate}
              onChange={(e) => set('saleDate', e.target.value)}
            />
          </>
        )}

        <label htmlFor="spot-rating">Rating (optional)</label>
        <select id="spot-rating" value={input.rating} onChange={(e) => set('rating', e.target.value)}>
          <option value="">No rating</option>
          {[1, 2, 3, 4, 5].map((n) => (
            <option key={n} value={String(n)}>
              {'★'.repeat(n)}
            </option>
          ))}
        </select>

        <label htmlFor="spot-tags">Tags</label>
        <TagInput id="spot-tags" value={input.tags} onChange={(tags) => set('tags', tags)} known={knownTags} />

        <label htmlFor="spot-notes">Notes</label>
        <textarea
          id="spot-notes"
          rows={5}
          value={input.notes}
          onChange={(e) => set('notes', e.target.value)}
          maxLength={LIMITS.notes}
          placeholder="Good booths, finds, prices"
        />

        {error && (
          <p className="error" role="alert">
            {error}
          </p>
        )}
        <button className="primary" type="submit" disabled={resolving}>
          {existing ? 'Save changes' : 'Save spot'}
        </button>
      </form>

      {existing && (
        <button className="danger" onClick={remove}>
          Delete spot
        </button>
      )}
    </main>
  );
}
