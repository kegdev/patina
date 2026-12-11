import { googleSearch } from './google';
import type { PlaceSearch } from './types';

export type { PlaceDetails, PlaceSearch, PlaceSuggestion } from './types';

/** The active place search provider. Swap here to change providers. */
export const placeSearch: PlaceSearch = googleSearch;
