import { Link } from 'react-router-dom';
import { spotTypeLabel, type Spot } from '../services/spotService';
import { OpenInMaps } from './OpenInMaps';

/** The card that slides up when a pin is tapped. `detailsLink` opens the spot's page. */
export function SpotSheet({ spot, detailsLink, onClose }: { spot: Spot; detailsLink: string; onClose: () => void }) {
  return (
    <section className="sheet" aria-label={spot.name}>
      <div className="bar">
        <h2>
          <Link className="sheet-title" to={detailsLink}>
            {spot.name}
          </Link>
        </h2>
        <button className="link" onClick={onClose} aria-label="Close">
          Close
        </button>
      </div>
      <p className="muted">
        {spotTypeLabel(spot.type)}
        {spot.rating ? ` · ${'★'.repeat(spot.rating)}` : ''}
        {spot.address && ` · ${spot.address}`}
      </p>
      {spot.tags.length > 0 && (
        <div className="chips small">
          {spot.tags.map((t) => (
            <span key={t} className="chip">
              {t}
            </span>
          ))}
        </div>
      )}
      <OpenInMaps
        position={spot}
        name={spot.name}
        googlePlaceId={spot.place?.provider === 'google' ? spot.place.id : undefined}
      />
      {/* Full width at the bottom of the card, where either thumb reaches it. */}
      <Link className="button primary sheet-primary" to={detailsLink}>
        View details
      </Link>
    </section>
  );
}
