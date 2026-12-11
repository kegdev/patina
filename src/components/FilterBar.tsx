import { isFilterActive, type SpotFilter, type TagCount } from '../spots/filters';

interface Props {
  filter: SpotFilter;
  tags: TagCount[];
  shown: number;
  total: number;
  onQuery: (q: string) => void;
  onToggleTag: (tag: string) => void;
  onClear: () => void;
}

export function FilterBar({ filter, tags, shown, total, onQuery, onToggleTag, onClear }: Props) {
  const active = isFilterActive(filter);
  // Selected tags that no spot uses any more still show, so they can be turned off.
  const all = [...tags.map((t) => t.tag), ...filter.tags.filter((t) => !tags.some((x) => x.tag === t))];

  return (
    <div className="filter-bar">
      <div className="row">
        <input
          type="search"
          aria-label="Search spots"
          placeholder="Search name, address, notes"
          value={filter.q}
          onChange={(e) => onQuery(e.target.value)}
        />
        {active && (
          <button type="button" className="link" onClick={onClear}>
            Clear
          </button>
        )}
      </div>
      {all.length > 0 && (
        <div className="chips scroll" aria-label="Filter by tag">
          {all.map((t) => {
            const on = filter.tags.includes(t);
            return (
              <button key={t} type="button" className={`chip ${on ? 'chip-on' : ''}`} aria-pressed={on} onClick={() => onToggleTag(t)}>
                {t}
              </button>
            );
          })}
        </div>
      )}
      {active && (
        <p className="muted count">
          {shown} of {total} spots
        </p>
      )}
    </div>
  );
}
