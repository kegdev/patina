import { describe, expect, it } from 'vitest';
import { appleMapsUrl, googleMapsUrl, prefersAppleMaps } from './mapLinks';

const p = { lat: 39.9612, lng: -82.998794 };

describe('map links', () => {
  it('builds a Google Maps search link', () => {
    expect(googleMapsUrl(p)).toBe('https://www.google.com/maps/search/?api=1&query=39.961200,-82.998794');
  });

  it('opens the business listing when a Google place ID is known', () => {
    expect(googleMapsUrl(p, 'ChIJ_a b')).toBe(
      'https://www.google.com/maps/search/?api=1&query=39.961200,-82.998794&query_place_id=ChIJ_a%20b',
    );
  });

  it('builds an Apple Maps link with an encoded name', () => {
    expect(appleMapsUrl(p, 'Barn & Co')).toBe('https://maps.apple.com/?ll=39.961200,-82.998794&q=Barn%20%26%20Co');
    expect(appleMapsUrl(p)).toBe('https://maps.apple.com/?ll=39.961200,-82.998794');
  });
});

describe('prefersAppleMaps', () => {
  it('is true on iPhone and on iPad reporting as a Mac', () => {
    expect(prefersAppleMaps('Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X)', 5)).toBe(true);
    expect(prefersAppleMaps('Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7)', 5)).toBe(true);
  });

  it('is false on desktop Mac, Windows and Android', () => {
    expect(prefersAppleMaps('Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7)', 0)).toBe(false);
    expect(prefersAppleMaps('Mozilla/5.0 (Windows NT 10.0; Win64; x64)', 0)).toBe(false);
    expect(prefersAppleMaps('Mozilla/5.0 (Linux; Android 15; Pixel 9)', 5)).toBe(false);
  });
});
