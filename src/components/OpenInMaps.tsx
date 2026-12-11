import type { LatLng } from '../map/types';
import { appleMapsUrl, googleMapsUrl, prefersAppleMaps } from '../services/mapLinks';

export function OpenInMaps({ position, name }: { position: LatLng; name: string }) {
  const google = (
    <a key="g" className="button" href={googleMapsUrl(position)} target="_blank" rel="noopener noreferrer">
      Google Maps
    </a>
  );
  const apple = (
    <a key="a" className="button" href={appleMapsUrl(position, name)} target="_blank" rel="noopener noreferrer">
      Apple Maps
    </a>
  );
  return <div className="row">{prefersAppleMaps() ? [apple, google] : [google, apple]}</div>;
}
