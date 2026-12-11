import type { LatLng } from '../map/types';
import type { SpotType } from '../services/spotService';

// Provider-neutral place search. The app uses `placeSearch` from ./index, never a provider directly.

export interface PlaceSuggestion {
  provider: 'osm' | 'google';
  id: string;
  /** Usually the business name. */
  primary: string;
  /** Usually the street and city. */
  secondary: string;
  /** A best guess from the name, if any. */
  suggestedType?: SpotType;
}

export interface PlaceDetails {
  name: string;
  address: string;
  position: LatLng;
}

export interface PlaceSearch {
  /** Shown with results, as the provider's terms require. */
  attribution: string;
  search(query: string, near?: LatLng | null): Promise<PlaceSuggestion[]>;
  /** The coordinates of a chosen suggestion. Ends the search session. */
  locate(id: string): Promise<LatLng>;
  /** Current coordinates of a saved place, outside any search session. */
  position(id: string): Promise<LatLng>;
  /** Current name, address and coordinates, for display. Not for storage (see docs/data-model.md). */
  details(id: string): Promise<PlaceDetails>;
}
