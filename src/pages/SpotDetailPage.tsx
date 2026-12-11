import { useMemo } from 'react';
import { Link, useParams } from 'react-router-dom';
import { useSpaces } from '../spaces/SpacesContext';
import { useSpots } from '../spots/useSpots';
import { MapView } from '../map/MapView';
import { spotTypeLabel } from '../services/spotService';
import { OpenInMaps } from '../components/OpenInMaps';
import { usePlaceDetails } from '../spots/usePlaceDetails';

export function SpotDetailPage() {
  const { spaceId, spotId } = useParams();
  const { db } = useSpaces();
  const { spots, loading } = useSpots(db, spaceId);
  const spot = spots.find((s) => s.id === spotId);
  const live = usePlaceDetails(spot?.place);

  const markers = useMemo(
    () => (spot ? [{ id: spot.id, position: { lat: spot.lat, lng: spot.lng }, label: spot.name }] : []),
    [spot],
  );
  const focus = useMemo(() => (spot ? { lat: spot.lat, lng: spot.lng, zoom: 16 } : null), [spot?.lat, spot?.lng]);

  if (loading) return <main className="screen">Loading...</main>;
  if (!spot) {
    return (
      <main className="screen">
        <p>This spot was not found. It may have been deleted.</p>
        <Link to="/">Back to the map</Link>
      </main>
    );
  }

  return (
    <main className="screen stack">
      <Link to="/">&larr; Map</Link>
      <h1>{spot.name}</h1>
      <p className="muted">
        {spotTypeLabel(spot.type)}
        {spot.rating ? ` · ${'★'.repeat(spot.rating)}` : ''}
      </p>

      <OpenInMaps position={spot} name={spot.name} />

      <MapView className="map-detail" markers={markers} selectedId={spot.id} focus={focus} />

      <dl className="fields">
        {spot.address && (
          <>
            <dt>Address</dt>
            <dd>{spot.address}</dd>
          </>
        )}
        {spot.hours && (
          <>
            <dt>Hours</dt>
            <dd>{spot.hours}</dd>
          </>
        )}
        {spot.saleDate && (
          <>
            <dt>Sale date</dt>
            <dd>{spot.saleDate.toDate().toLocaleDateString()}</dd>
          </>
        )}
        {spot.notes && (
          <>
            <dt>Notes</dt>
            <dd className="notes">{spot.notes}</dd>
          </>
        )}
      </dl>

      {spot.place?.provider === 'google' && (
        <p className="linked-place">
          {live ? (
            <span>
              On Google Maps: <strong>{live.name}</strong>
              {live.address && <span className="muted"> · {live.address}</span>}
            </span>
          ) : (
            <span className="muted">Linked to a place on Google Maps.</span>
          )}
        </p>
      )}
      {spot.place?.provider === 'osm' && <p className="attribution">Place data © OpenStreetMap contributors.</p>}

      <Link className="button" to={`/spaces/${spaceId}/spots/${spot.id}/edit`}>
        Edit
      </Link>
    </main>
  );
}
