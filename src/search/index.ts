import { photonSearch } from './photon';
import type { PlaceSearch } from './types';

export type { PlaceResult, PlaceSearch } from './types';

/** The active place search provider. Swap here to change providers. */
export const placeSearch: PlaceSearch = photonSearch;
