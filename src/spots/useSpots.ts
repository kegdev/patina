import { useEffect, useState } from 'react';
import type { Firestore } from 'firebase/firestore';
import { watchSpots, type Spot } from '../services/spotService';

export function useSpots(db: Firestore, spaceId: string | undefined) {
  const [spots, setSpots] = useState<Spot[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!spaceId) return;
    setLoading(true);
    return watchSpots(
      db,
      spaceId,
      (next) => {
        setSpots(next);
        setLoading(false);
        setError(null);
      },
      (err) => {
        setError(err.message);
        setLoading(false);
      },
    );
  }, [db, spaceId]);

  return { spots, loading, error };
}
