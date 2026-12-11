import { describe, expect, it } from 'vitest';
import { Timestamp } from 'firebase/firestore';
import type { Spot } from '../services/spotService';
import {
  MAX_TAGS,
  addTags,
  distanceMeters,
  formatDistance,
  isSpotType,
  matchesFilter,
  typeCounts,
  normalizeTag,
  normalizeTags,
  sortSpots,
  suggestTags,
  tagCounts,
} from './filters';

const spot = (over: Partial<Spot>): Spot => ({
  id: 'x',
  name: 'Spot',
  type: 'antique-shop',
  lat: 0,
  lng: 0,
  locationSource: 'gps',
  place: null,
  address: '',
  notes: '',
  rating: null,
  saleDate: null,
  tags: [],
  photoCount: 0,
  coverThumb: null,
  createdBy: 'u',
  createdAt: null,
  updatedAt: null,
  ...over,
});

describe('tags', () => {
  it('normalizes case, spacing and a leading #', () => {
    expect(normalizeTag('  #Mid  Century ')).toBe('mid century');
  });

  it('dedupes, drops empties and caps the count', () => {
    expect(normalizeTags(['Pyrex', 'pyrex', ' ', 'Books'])).toEqual(['pyrex', 'books']);
    const many = Array.from({ length: 40 }, (_, i) => `t${i}`);
    expect(normalizeTags(many)).toHaveLength(MAX_TAGS);
  });

  it('adds comma-separated tags', () => {
    expect(addTags(['pyrex'], 'Books, vinyl,,pyrex')).toEqual(['pyrex', 'books', 'vinyl']);
  });

  it('counts tags across spots, most used first', () => {
    const counts = tagCounts([spot({ tags: ['pyrex', 'books'] }), spot({ tags: ['pyrex'] })]);
    expect(counts).toEqual([
      { tag: 'pyrex', count: 2 },
      { tag: 'books', count: 1 },
    ]);
  });

  it('suggests prefix matches first and skips tags already added', () => {
    const all = [
      { tag: 'vinyl', count: 5 },
      { tag: 'silver', count: 3 },
      { tag: 'silverware', count: 1 },
    ];
    expect(suggestTags(all, 'sil', [])).toEqual(['silver', 'silverware']);
    expect(suggestTags(all, 'il', [])).toEqual(['silver', 'silverware']);
    expect(suggestTags(all, '', ['vinyl'])).toEqual(['silver', 'silverware']);
  });
});

describe('matchesFilter', () => {
  const s = spot({ name: 'Rusty Barn', address: '1 Main St, Sylacauga', notes: 'Great Pyrex booth', tags: ['pyrex', 'books'] });

  it('matches every word across name, address, notes, tags and type', () => {
    expect(matchesFilter(s, { q: 'barn sylacauga', tags: [] })).toBe(true);
    expect(matchesFilter(s, { q: 'pyrex booth', tags: [] })).toBe(true);
    expect(matchesFilter(s, { q: 'antique', tags: [] })).toBe(true);
    expect(matchesFilter(s, { q: 'barn vinyl', tags: [] })).toBe(false);
  });

  it('requires every selected tag', () => {
    expect(matchesFilter(s, { q: '', tags: ['pyrex', 'books'] })).toBe(true);
    expect(matchesFilter(s, { q: '', tags: ['pyrex', 'vinyl'] })).toBe(false);
  });

  it('filters by type when one is set, combined with the other filters', () => {
    expect(matchesFilter(s, { q: '', tags: [], type: 'antique-shop' })).toBe(true);
    expect(matchesFilter(s, { q: '', tags: [], type: 'estate-sale' })).toBe(false);
    expect(matchesFilter(s, { q: 'barn', tags: ['pyrex'], type: 'antique-shop' })).toBe(true);
    expect(matchesFilter(s, { q: '', tags: [], type: null })).toBe(true);
  });
});

describe('typeCounts', () => {
  it('lists used types in standard order with counts', () => {
    const counts = typeCounts([{ type: 'estate-sale' }, { type: 'antique-shop' }, { type: 'estate-sale' }]);
    expect(counts).toEqual([
      { type: 'antique-shop', label: 'Antique shop', count: 1 },
      { type: 'estate-sale', label: 'Estate sale', count: 2 },
    ]);
  });

  it('recognizes valid types', () => {
    expect(isSpotType('flea-market')).toBe(true);
    expect(isSpotType('casino')).toBe(false);
    expect(isSpotType(null)).toBe(false);
  });
});

describe('distance', () => {
  it('computes great-circle distance', () => {
    // One degree of latitude on a 6,371 km sphere is 111.19 km.
    expect(distanceMeters({ lat: 0, lng: 0 }, { lat: 1, lng: 0 })).toBeCloseTo(111195, -1);
    expect(distanceMeters({ lat: 33.16, lng: -86.27 }, { lat: 33.16, lng: -86.27 })).toBe(0);
  });

  it('formats feet and miles', () => {
    expect(formatDistance(50)).toBe('164 ft');
    expect(formatDistance(1609.344 * 2.34)).toBe('2.3 mi');
    expect(formatDistance(1609.344 * 42.6)).toBe('43 mi');
  });
});

describe('sortSpots', () => {
  const a = spot({ id: 'a', name: 'Alpha', lat: 10, lng: 10, updatedAt: Timestamp.fromMillis(1000) });
  const b = spot({ id: 'b', name: 'Bravo', lat: 0.1, lng: 0.1, updatedAt: Timestamp.fromMillis(3000) });
  const c = spot({ id: 'c', name: 'Charlie', lat: 1, lng: 1, updatedAt: Timestamp.fromMillis(2000) });
  const ids = (list: Spot[]) => list.map((s) => s.id);

  it('sorts by name, recent and distance', () => {
    expect(ids(sortSpots([c, a, b], 'name'))).toEqual(['a', 'b', 'c']);
    expect(ids(sortSpots([a, b, c], 'recent'))).toEqual(['b', 'c', 'a']);
    expect(ids(sortSpots([a, b, c], 'distance', { lat: 0, lng: 0 }))).toEqual(['b', 'c', 'a']);
  });

  it('sorts by rating, highest first, with unrated spots last and ties by name', () => {
    const r = (id: string, name: string, rating: number | null) => spot({ id, name, rating });
    const list = [r('u', 'Unrated', null), r('b', 'Bravo', 3), r('a', 'Alpha', 5), r('c', 'Charlie', 5)];
    expect(ids(sortSpots(list, 'rating'))).toEqual(['a', 'c', 'b', 'u']);
  });

  it('falls back to name when distance is requested without a location', () => {
    expect(ids(sortSpots([c, b, a], 'distance', null))).toEqual(['a', 'b', 'c']);
  });
});
