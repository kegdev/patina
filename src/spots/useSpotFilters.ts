import { useCallback, useMemo } from 'react';
import { useSearchParams } from 'react-router-dom';
import { normalizeTag } from './tags';
import type { SortKey, SpotFilter } from './filters';

const SORTS: SortKey[] = ['recent', 'name', 'distance'];

/**
 * Filter state in the URL (?q=&tags=a,b&sort=), so it survives switching between the map
 * and the list, reloads and the back button.
 */
export function useSpotFilters() {
  const [params, setParams] = useSearchParams();

  const filter = useMemo<SpotFilter>(
    () => ({
      q: params.get('q') ?? '',
      tags: (params.get('tags') ?? '').split(',').map(normalizeTag).filter(Boolean),
    }),
    [params],
  );
  const sortParam = params.get('sort') as SortKey | null;
  const sort: SortKey = sortParam && SORTS.includes(sortParam) ? sortParam : 'recent';

  const update = useCallback(
    (change: (p: URLSearchParams) => void) =>
      setParams(
        (prev) => {
          const next = new URLSearchParams(prev);
          change(next);
          return next;
        },
        { replace: true },
      ),
    [setParams],
  );

  const setQuery = useCallback((q: string) => update((p) => (q ? p.set('q', q) : p.delete('q'))), [update]);

  const toggleTag = useCallback(
    (tag: string) =>
      update((p) => {
        const current = (p.get('tags') ?? '').split(',').filter(Boolean);
        const next = current.includes(tag) ? current.filter((t) => t !== tag) : [...current, tag];
        if (next.length) p.set('tags', next.join(','));
        else p.delete('tags');
      }),
    [update],
  );

  const setSort = useCallback((s: SortKey) => update((p) => (s === 'recent' ? p.delete('sort') : p.set('sort', s))), [update]);

  const clear = useCallback(
    () =>
      update((p) => {
        p.delete('q');
        p.delete('tags');
      }),
    [update],
  );

  return { filter, sort, setQuery, toggleTag, setSort, clear, search: params.toString() };
}
