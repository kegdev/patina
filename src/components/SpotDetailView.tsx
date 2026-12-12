import { useMemo } from 'react';
import { Link } from 'react-router-dom';
import type { Firestore } from 'firebase/firestore';
import { MapView } from '../map/MapView';
import { spotTypeLabel, type Spot } from '../services/spotService';
import { OpenInMaps } from './OpenInMaps';
import { PhotoSection } from '../photos/PhotoSection';

interface Props {
  db: Firestore;
  spaceId: string;
  spot: Spot;
  backTo: string;
  /** Where a tapped tag goes, usually the list filtered by that tag. */
  tagLink: (tag: string) => string;
  /** Members get an Edit button and can add photos. Omitted on a shared, read-only view. */
  edit?: { link: string; uid: string };
}

/** Everything about one spot. Used by the member page and the shared read-only page. */
export function SpotDetailView({ db, spaceId, spot, backTo, tagLink, edit }: Props) {
  const markers = useMemo(
    () => [{ id: spot.id, position: { lat: spot.lat, lng: spot.lng }, label: spot.name }],
    [spot.id, spot.lat, spot.lng, spot.name],
  );
  const focus = useMemo(() => ({ lat: spot.lat, lng: spot.lng, zoom: 16 }), [spot.lat, spot.lng]);

  return (
    <main className="screen stack">
      <Link to={backTo}>&larr; Back</Link>
      <h1>{spot.name}</h1>
      <p className="muted">
        {spotTypeLabel(spot.type)}
        {spot.rating ? ` · ${'★'.repeat(spot.rating)}` : ''}
      </p>

      {spot.tags.length > 0 && (
        <div className="chips" aria-label="Tags">
          {spot.tags.map((t) => (
            <Link key={t} className="chip" to={tagLink(t)}>
              {t}
            </Link>
          ))}
        </div>
      )}

      <OpenInMaps
        position={spot}
        name={spot.name}
        googlePlaceId={spot.place?.provider === 'google' ? spot.place.id : undefined}
      />

      <MapView className="map-detail" markers={markers} selectedId={spot.id} focus={focus} />

      <dl className="fields">
        {spot.address && (
          <>
            <dt>Address</dt>
            <dd>{spot.address}</dd>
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

      <PhotoSection db={db} spaceId={spaceId} spotId={spot.id} uid={edit?.uid} />

      {spot.place?.provider === 'google' && <p className="attribution">Place details from Google Maps.</p>}
      {spot.place?.provider === 'osm' && <p className="attribution">Place data © OpenStreetMap contributors.</p>}

      {edit && (
        <Link className="button" to={edit.link}>
          Edit
        </Link>
      )}
    </main>
  );
}
