import type { LatLng } from '../map/types';
import { appleMapsUrl, googleMapsUrl, prefersAppleMaps } from '../services/mapLinks';

interface Props {
  position: LatLng;
  name: string;
  /** Opens the business listing in Google Maps. */
  googlePlaceId?: string;
}

export function OpenInMaps({ position, name, googlePlaceId }: Props) {
  const google = (
    <a key="g" className="button" href={googleMapsUrl(position, googlePlaceId)} target="_blank" rel="noopener noreferrer">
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
