import { describe, expect, it } from 'vitest';
import { readConfig } from './env';

const full = {
  VITE_FIREBASE_API_KEY: 'key',
  VITE_FIREBASE_AUTH_DOMAIN: 'p.firebaseapp.com',
  VITE_FIREBASE_PROJECT_ID: 'p',
  VITE_FIREBASE_STORAGE_BUCKET: 'p.firebasestorage.app',
  VITE_FIREBASE_MESSAGING_SENDER_ID: '123',
  VITE_FIREBASE_APP_ID: '1:123:web:abc',
  VITE_GOOGLE_MAPS_API_KEY: 'AIza123',
};

describe('readConfig', () => {
  it('lists every missing required variable, including the Google key', () => {
    const result = readConfig({});
    expect(result).toEqual({
      ok: false,
      missing: expect.arrayContaining(Object.keys(full)),
    });
  });

  it('treats .env.example placeholders as missing', () => {
    expect(readConfig({ ...full, VITE_FIREBASE_API_KEY: 'your_api_key_here' })).toEqual({
      ok: false,
      missing: ['VITE_FIREBASE_API_KEY'],
    });
    expect(readConfig({ ...full, VITE_GOOGLE_MAPS_API_KEY: 'your_google_maps_api_key' })).toEqual({
      ok: false,
      missing: ['VITE_GOOGLE_MAPS_API_KEY'],
    });
  });

  it('returns a config with the demo map ID by default', () => {
    const result = readConfig(full);
    expect(result.ok).toBe(true);
    if (result.ok) {
      expect(result.config.firebase.projectId).toBe('p');
      expect(result.config.googleMapsApiKey).toBe('AIza123');
      expect(result.config.googleMapsMapId).toBe('DEMO_MAP_ID');
    }
  });

  it('uses a configured map ID', () => {
    const result = readConfig({ ...full, VITE_GOOGLE_MAPS_MAP_ID: 'abc123' });
    expect(result.ok && result.config.googleMapsMapId).toBe('abc123');
  });
});
