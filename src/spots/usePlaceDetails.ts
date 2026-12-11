import { useEffect, useState } from 'react';
import { placeSearch, type PlaceDetails } from '../search';
import type { PlaceRef } from '../services/spotService';

/**
 * Live Google name and address for a linked place, fetched when online. Never stored.
 * OSM places from the phase 2 trial already carry their own name and address.
 */
export function usePlaceDetails(place: PlaceRef | null | undefined): PlaceDetails | null {
  const id = place?.provider === 'google' ? place.id : null;
  const [details, setDetails] = useState<{ id: string; value: PlaceDetails } | null>(null);

  useEffect(() => {
    if (!id || !navigator.onLine) return;
    let cancelled = false;
    placeSearch
      .details(id)
      .then((value) => !cancelled && setDetails({ id, value }))
      .catch((err) => console.error('[patina] place details failed', err));
    return () => {
      cancelled = true;
    };
  }, [id]);

  return id && details?.id === id ? details.value : null;
}
