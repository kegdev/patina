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
  /** One line, for example "Mon–Sat 10:00AM – 5:00PM; Sun Closed". Only from choose(). */
  hours?: string;
  /** For example OPERATIONAL, CLOSED_TEMPORARILY or CLOSED_PERMANENTLY. Only from choose(). */
  status?: string;
}

export interface PlaceSearch {
  /** Shown with results, as the provider's terms require. */
  attribution: string;
  search(query: string, near?: LatLng | null): Promise<PlaceSuggestion[]>;
  /** Full details used to fill in a new spot, including hours. Ends the search session. */
  choose(id: string): Promise<PlaceDetails>;
  /** Current coordinates of a saved place, outside any search session. */
  position(id: string): Promise<LatLng>;
  /** Name, address and coordinates, for display. */
  details(id: string): Promise<PlaceDetails>;
}
