import type { LatLng } from '../map/types';

let lastKnown: LatLng | null = null;

/** The most recent position from getCurrentPosition in this session, if any. */
export const lastKnownPosition = (): LatLng | null => lastKnown;

export function getCurrentPosition(): Promise<LatLng> {
  return new Promise((resolve, reject) => {
    if (!('geolocation' in navigator)) {
      reject(new Error('Location is not available on this device.'));
      return;
    }
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        lastKnown = { lat: pos.coords.latitude, lng: pos.coords.longitude };
        resolve(lastKnown);
      },
      (err) => {
        if (err.code === err.PERMISSION_DENIED) {
          reject(new Error('Location permission is off. Allow it in your browser settings.'));
        } else if (err.code === err.TIMEOUT) {
          reject(new Error('Finding your location took too long. Try again.'));
        } else {
          reject(new Error('Could not find your location.'));
        }
      },
      { enableHighAccuracy: true, timeout: 15000, maximumAge: 30000 },
    );
  });
}

/** Parses "39.96, -83.00" (comma or space separated). Returns null when invalid. */
export function parseLatLng(text: string): LatLng | null {
  const parts = text.trim().split(/[\s,]+/).filter(Boolean);
  if (parts.length !== 2) return null;
  const [lat, lng] = parts.map(Number);
  if (!Number.isFinite(lat) || !Number.isFinite(lng)) return null;
  if (lat < -90 || lat > 90 || lng < -180 || lng > 180) return null;
  return { lat, lng };
}
