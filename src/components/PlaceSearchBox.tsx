import { useState, type FormEvent } from 'react';
import type { LatLng } from '../map/types';
import { placeSearch, type PlaceSuggestion } from '../search';

interface Props {
  near?: LatLng | null;
  onPick: (suggestion: PlaceSuggestion) => void;
}

export function PlaceSearchBox({ near, onPick }: Props) {
  const [query, setQuery] = useState('');
  const [results, setResults] = useState<PlaceSuggestion[] | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function submit(e: FormEvent) {
    e.preventDefault();
    e.stopPropagation();
    const q = query.trim();
    if (q.length < 3 || busy) return;
    if (!navigator.onLine) {
      setError('Search needs a connection. Use your location or tap the map instead.');
      return;
    }
    setBusy(true);
    setError(null);
    try {
      setResults(await placeSearch.search(q, near));
    } catch (err) {
      console.error('[patina] place search failed', err);
      setError('Search is not responding. Try again, or tap the map instead.');
      setResults(null);
    } finally {
      setBusy(false);
    }
  }

  function pick(s: PlaceSuggestion) {
    setResults(null);
    onPick(s);
  }

  return (
    <div className="stack">
      <form className="row" onSubmit={submit} role="search">
        <input
          aria-label="Search for a place or address"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Shop name or address"
          enterKeyHint="search"
        />
        <button type="submit" disabled={busy || query.trim().length < 3}>
          {busy ? 'Searching...' : 'Search'}
        </button>
      </form>
      {error && (
        <p className="error" role="alert">
          {error}
        </p>
      )}
      {results && (
        <div className="results">
          {results.length === 0 ? (
            <p className="muted">No matches. Try an address, or tap the map to drop a pin.</p>
          ) : (
            <ul>
              {results.map((r) => (
                <li key={r.id}>
                  <button type="button" className="result" onClick={() => pick(r)}>
                    <strong>{r.primary}</strong>
                    {r.secondary && <span className="muted">{r.secondary}</span>}
                  </button>
                </li>
              ))}
            </ul>
          )}
          <p className="attribution">{placeSearch.attribution}</p>
        </div>
      )}
    </div>
  );
}
