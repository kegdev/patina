import { describe, expect, it } from 'vitest';
import { Timestamp } from 'firebase/firestore';
import {
  COORDINATE_MAX_AGE_MS,
  needsCoordinateRefresh,
  saleDateInputValue,
  validateSpot,
  type SpotFormInput,
} from './spotService';

describe('needsCoordinateRefresh', () => {
  const now = Date.now();
  const google = (ageMs: number) => ({
    provider: 'google' as const,
    id: 'ChIJ1',
    fetchedAt: Timestamp.fromMillis(now - ageMs),
  });

  it('refreshes Google search coordinates older than the limit', () => {
    expect(needsCoordinateRefresh({ locationSource: 'search', place: google(COORDINATE_MAX_AGE_MS + 1) }, now)).toBe(true);
    expect(needsCoordinateRefresh({ locationSource: 'search', place: google(1000) }, now)).toBe(false);
  });

  it('leaves the user’s own coordinates alone, even when linked to a Google place', () => {
    for (const source of ['gps', 'tap', 'manual'] as const) {
      expect(needsCoordinateRefresh({ locationSource: source, place: google(COORDINATE_MAX_AGE_MS * 2) }, now)).toBe(false);
    }
  });

  it('leaves OSM and unlinked spots alone', () => {
    const osm = { provider: 'osm' as const, id: 'N1', fetchedAt: Timestamp.fromMillis(0) };
    expect(needsCoordinateRefresh({ locationSource: 'search', place: osm }, now)).toBe(false);
    expect(needsCoordinateRefresh({ locationSource: 'search', place: null }, now)).toBe(false);
  });
});

const base: SpotFormInput = {
  name: ' Rusty Barn ',
  type: 'antique-shop',
  location: { lat: 39.96, lng: -83 },
  locationSource: 'gps',
  place: null,
  address: '',
  notes: '',
  tags: [],
  rating: '',
  saleDate: '',
};

describe('validateSpot', () => {
  it('trims text and fills nulls for empty optional fields', () => {
    const r = validateSpot(base);
    expect(r.ok).toBe(true);
    if (r.ok) {
      expect(r.value).toMatchObject({ name: 'Rusty Barn', lat: 39.96, lng: -83, rating: null, saleDate: null, place: null });
    }
  });

  it('requires a name, a known type and a location', () => {
    expect(validateSpot({ ...base, name: '  ' }).ok).toBe(false);
    expect(validateSpot({ ...base, type: 'casino' }).ok).toBe(false);
    expect(validateSpot({ ...base, location: null }).ok).toBe(false);
  });

  it('parses the rating', () => {
    const r = validateSpot({ ...base, rating: '4' });
    expect(r.ok && r.value.rating).toBe(4);
    expect(validateSpot({ ...base, rating: '7' }).ok).toBe(false);
  });

  it('stores the sale date at local noon and round-trips it', () => {
    const r = validateSpot({ ...base, saleDate: '2026-05-09' });
    expect(r.ok).toBe(true);
    if (r.ok) {
      expect(r.value.saleDate!.toDate().getHours()).toBe(12);
      expect(saleDateInputValue(r.value.saleDate)).toBe('2026-05-09');
    }
    expect(validateSpot({ ...base, saleDate: '05/09/2026' }).ok).toBe(false);
  });

  it('normalizes tags', () => {
    const r = validateSpot({ ...base, tags: ['Pyrex', ' pyrex ', '#Books'] });
    expect(r.ok && r.value.tags).toEqual(['pyrex', 'books']);
  });

  it('drops unset place fields, because Firestore rejects undefined', () => {
    const fetchedAt = Timestamp.now();
    const r = validateSpot({
      ...base,
      locationSource: 'search',
      place: { provider: 'osm', id: 'N1', name: undefined, address: '', fetchedAt },
    });
    expect(r.ok && r.value.place).toEqual({ provider: 'osm', id: 'N1', fetchedAt });
  });
});
