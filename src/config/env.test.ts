import { describe, expect, it } from 'vitest';
import { readConfig } from './env';

const full = {
  VITE_FIREBASE_API_KEY: 'key',
  VITE_FIREBASE_AUTH_DOMAIN: 'p.firebaseapp.com',
  VITE_FIREBASE_PROJECT_ID: 'p',
  VITE_FIREBASE_STORAGE_BUCKET: 'p.firebasestorage.app',
  VITE_FIREBASE_MESSAGING_SENDER_ID: '123',
  VITE_FIREBASE_APP_ID: '1:123:web:abc',
};

describe('readConfig', () => {
  it('lists every missing Firebase variable', () => {
    const result = readConfig({});
    expect(result).toEqual({
      ok: false,
      missing: expect.arrayContaining(Object.keys(full)),
    });
  });

  it('treats .env.example placeholders as missing', () => {
    const result = readConfig({ ...full, VITE_FIREBASE_API_KEY: 'your_api_key_here' });
    expect(result).toEqual({ ok: false, missing: ['VITE_FIREBASE_API_KEY'] });
  });

  it('returns a config with defaults when all values are set', () => {
    const result = readConfig(full);
    expect(result.ok).toBe(true);
    if (result.ok) {
      expect(result.config.firebase.projectId).toBe('p');
      expect(result.config.googleMapsApiKey).toBeUndefined();
      expect(result.config.tileUrl).toContain('tile.openstreetmap.org');
    }
  });

  it('ignores the placeholder Google key and honours a real one', () => {
    const placeholder = readConfig({ ...full, VITE_GOOGLE_MAPS_API_KEY: 'your_google_maps_api_key' });
    const real = readConfig({ ...full, VITE_GOOGLE_MAPS_API_KEY: 'AIza123' });
    expect(placeholder.ok && placeholder.config.googleMapsApiKey).toBeUndefined();
    expect(real.ok && real.config.googleMapsApiKey).toBe('AIza123');
  });
});
