import type { LatLng } from '../map/types';
import { SPOT_TYPES, spotTypeLabel, type Spot, type SpotType } from '../services/spotService';
import { normalizeTag } from './tags';

export { MAX_TAGS, MAX_TAG_LENGTH, addTags, normalizeTag, normalizeTags } from './tags';

export interface TagCount {
  tag: string;
  count: number;
}

/** Every tag used in the space, most used first. */
export function tagCounts(spots: Pick<Spot, 'tags'>[]): TagCount[] {
  const counts = new Map<string, number>();
  for (const s of spots) for (const t of s.tags) counts.set(t, (counts.get(t) ?? 0) + 1);
  return [...counts]
    .map(([tag, count]) => ({ tag, count }))
    .sort((a, b) => b.count - a.count || a.tag.localeCompare(b.tag));
}

/** Suggestions for the tag input: prefix matches first, then other matches. */
export function suggestTags(all: TagCount[], text: string, exclude: string[], limit = 6): string[] {
  const q = normalizeTag(text);
  const pool = all.map((t) => t.tag).filter((t) => !exclude.includes(t));
  if (!q) return pool.slice(0, limit);
  const prefix = pool.filter((t) => t.startsWith(q));
  const inner = pool.filter((t) => !t.startsWith(q) && t.includes(q));
  return [...prefix, ...inner].slice(0, limit);
}

export interface SpotFilter {
  q: string;
  tags: string[];
  /** One spot type, or null for all. The list view uses it. The map ignores it. */
  type?: SpotType | null;
}

export const isFilterActive = (f: SpotFilter) => f.q.trim() !== '' || f.tags.length > 0 || Boolean(f.type);

/**
 * Every word in the query must appear somewhere in the spot's name, address, notes, tags or
 * type. Every selected tag must be on the spot. If a type is set, the spot must be that type.
 */
export function matchesFilter(spot: Spot, f: SpotFilter): boolean {
  if (f.type && spot.type !== f.type) return false;
  if (f.tags.some((t) => !spot.tags.includes(t))) return false;
  const words = f.q.toLowerCase().split(/\s+/).filter(Boolean);
  if (words.length === 0) return true;
  const haystack = [spot.name, spot.address, spot.notes, spotTypeLabel(spot.type), ...spot.tags].join(' ').toLowerCase();
  return words.every((w) => haystack.includes(w));
}

export interface TypeCount {
  type: SpotType;
  label: string;
  count: number;
}

/** Types used in the space, in the standard type order, with counts. */
export function typeCounts(spots: Pick<Spot, 'type'>[]): TypeCount[] {
  return SPOT_TYPES.map((t) => ({
    type: t.value,
    label: t.label,
    count: spots.filter((s) => s.type === t.value).length,
  })).filter((t) => t.count > 0);
}

export function isSpotType(value: string | null | undefined): value is SpotType {
  return SPOT_TYPES.some((t) => t.value === value);
}

export type SortKey = 'recent' | 'name' | 'distance' | 'rating';

export function distanceMeters(a: LatLng, b: LatLng): number {
  const R = 6371000;
  const rad = (d: number) => (d * Math.PI) / 180;
  const dLat = rad(b.lat - a.lat);
  const dLng = rad(b.lng - a.lng);
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(rad(a.lat)) * Math.cos(rad(b.lat)) * Math.sin(dLng / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(h));
}

/** Miles, since the owner is in the US. */
export function formatDistance(meters: number): string {
  const miles = meters / 1609.344;
  if (miles < 0.1) return `${Math.round(meters * 3.28084)} ft`;
  return miles < 10 ? `${miles.toFixed(1)} mi` : `${Math.round(miles)} mi`;
}

const millis = (s: Spot) => s.updatedAt?.toMillis?.() ?? s.createdAt?.toMillis?.() ?? 0;

/** Returns a sorted copy. Distance sorting falls back to name when the location is unknown. */
export function sortSpots(spots: Spot[], sort: SortKey, here?: LatLng | null): Spot[] {
  const byName = (a: Spot, b: Spot) => a.name.localeCompare(b.name);
  const copy = [...spots];
  if (sort === 'recent') return copy.sort((a, b) => millis(b) - millis(a) || byName(a, b));
  // Highest rated first. Unrated spots go last.
  if (sort === 'rating') return copy.sort((a, b) => (b.rating ?? 0) - (a.rating ?? 0) || byName(a, b));
  if (sort === 'distance' && here) {
    return copy.sort((a, b) => distanceMeters(here, a) - distanceMeters(here, b) || byName(a, b));
  }
  return copy.sort(byName);
}
