import type { LatLng } from '../map/types';
import type { SpotType } from '../services/spotService';

// Provider-neutral place search. The app uses `placeSearch` from ./index, never a provider directly.

export interface PlaceResult {
  provider: 'osm' | 'google';
  id: string;
  name: string;
  address: string;
  position: LatLng;
  /** A best guess from the provider's category, if any. */
  suggestedType?: SpotType;
}

export interface PlaceSearch {
  /** Shown under results, as the data license requires. */
  attribution: string;
  search(query: string, near?: LatLng | null): Promise<PlaceResult[]>;
}
