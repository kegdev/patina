import type { Firestore } from 'firebase/firestore';
import { placeSearch } from '../search';
import { needsCoordinateRefresh, refreshSpotCoordinates, type Spot } from '../services/spotService';

// Spots already handled in this session, so two listeners or re-renders don't double up.
const attempted = new Set<string>();

/** Refreshes Google-sourced coordinates older than the cache limit. Runs only online. */
export async function refreshStaleCoordinates(db: Firestore, spaceId: string, spots: Spot[]): Promise<void> {
  if (!navigator.onLine) return;
  for (const spot of spots) {
    if (!needsCoordinateRefresh(spot) || attempted.has(spot.id) || !spot.place) continue;
    attempted.add(spot.id);
    try {
      const position = await placeSearch.position(spot.place.id);
      await refreshSpotCoordinates(db, spaceId, spot.id, position);
    } catch (err) {
      console.error('[patina] refreshing coordinates failed for', spot.id, err);
    }
  }
}
