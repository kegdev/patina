import { useEffect, useState } from 'react';
import type { Firestore } from 'firebase/firestore';
import { watchSpots, type Spot } from '../services/spotService';

export function useSpots(db: Firestore, spaceId: string | undefined) {
  const [spots, setSpots] = useState<Spot[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [unsynced, setUnsynced] = useState(0);

  useEffect(() => {
    if (!spaceId) return;
    setLoading(true);
    return watchSpots(
      db,
      spaceId,
      (next, pendingCount) => {
        setSpots(next);
        setUnsynced(pendingCount);
        setLoading(false);
        setError(null);
      },
      (err) => {
        setError(err.message);
        setLoading(false);
      },
    );
  }, [db, spaceId]);

  return { spots, loading, error, unsynced };
}
