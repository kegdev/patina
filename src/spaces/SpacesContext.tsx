import { createContext, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import type { Firestore } from 'firebase/firestore';
import { watchMySpaces, type Space } from '../services/spaceService';

const ACTIVE_KEY = 'patina.activeSpaceId';

interface SpacesApi {
  db: Firestore;
  loading: boolean;
  error: string | null;
  spaces: Space[];
  active: Space | null;
  setActiveId: (id: string) => void;
}

const SpacesContext = createContext<SpacesApi | null>(null);

export function SpacesProvider({ db, email, children }: { db: Firestore; email: string; children: ReactNode }) {
  const [spaces, setSpaces] = useState<Space[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [activeId, setActiveIdState] = useState<string | null>(() => localStorage.getItem(ACTIVE_KEY));

  useEffect(() => {
    setLoading(true);
    return watchMySpaces(
      db,
      email,
      (next) => {
        setSpaces(next);
        setLoading(false);
        setError(null);
      },
      (err) => {
        setError(err.message);
        setLoading(false);
      },
    );
  }, [db, email]);

  const api = useMemo<SpacesApi>(() => {
    const active = spaces.find((s) => s.id === activeId) ?? spaces[0] ?? null;
    return {
      db,
      loading,
      error,
      spaces,
      active,
      setActiveId(id) {
        localStorage.setItem(ACTIVE_KEY, id);
        setActiveIdState(id);
      },
    };
  }, [db, loading, error, spaces, activeId]);

  return <SpacesContext.Provider value={api}>{children}</SpacesContext.Provider>;
}

export function useSpaces(): SpacesApi {
  const ctx = useContext(SpacesContext);
  if (!ctx) throw new Error('useSpaces must be used inside SpacesProvider');
  return ctx;
}
