import { describe, expect, it } from 'vitest';
import { parseLatLng } from './geolocation';

describe('parseLatLng', () => {
  it.each([
    ['39.96, -83.00', { lat: 39.96, lng: -83 }],
    ['39.96 -83', { lat: 39.96, lng: -83 }],
    ['  -33.8688,151.2093 ', { lat: -33.8688, lng: 151.2093 }],
  ])('parses %s', (text, expected) => {
    expect(parseLatLng(text)).toEqual(expected);
  });

  it.each(['', '39.96', 'abc, def', '91, 0', '0, 181', '1, 2, 3'])('rejects %s', (text) => {
    expect(parseLatLng(text)).toBeNull();
  });
});
