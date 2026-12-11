import { Link } from 'react-router-dom';
import type { LatLng } from '../map/types';
import { spotTypeLabel, type Spot } from '../services/spotService';
import { distanceMeters, formatDistance } from '../spots/filters';

interface Props {
  spots: Spot[];
  base: string;
  here?: LatLng | null;
  empty?: string;
}

/** Spots in the given order, with type, address, tags and distance when known. */
export function SpotList({ spots, base, here, empty = 'No spots yet.' }: Props) {
  if (spots.length === 0) return <p className="muted">{empty}</p>;
  return (
    <ul className="spot-list">
      {spots.map((s) => (
        <li key={s.id}>
          <Link to={`${base}/spots/${s.id}`}>
            <span className="bar">
              <strong>{s.name}</strong>
              {here && <span className="muted">{formatDistance(distanceMeters(here, s))}</span>}
            </span>
            <span className="muted">
              {spotTypeLabel(s.type)}
              {s.rating ? ` · ${'★'.repeat(s.rating)}` : ''}
              {s.address && ` · ${s.address}`}
            </span>
            {s.tags.length > 0 && (
              <span className="chips small">
                {s.tags.map((t) => (
                  <span key={t} className="chip">
                    {t}
                  </span>
                ))}
              </span>
            )}
          </Link>
        </li>
      ))}
    </ul>
  );
}
