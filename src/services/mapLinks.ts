import type { LatLng } from '../map/types';

const coord = (n: number) => n.toFixed(6);

/** With a Google place ID, the link opens the business listing rather than a bare pin. */
export function googleMapsUrl(p: LatLng, googlePlaceId?: string): string {
  const base = `https://www.google.com/maps/search/?api=1&query=${coord(p.lat)},${coord(p.lng)}`;
  return googlePlaceId ? `${base}&query_place_id=${encodeURIComponent(googlePlaceId)}` : base;
}

export function appleMapsUrl(p: LatLng, name?: string): string {
  const q = name ? `&q=${encodeURIComponent(name)}` : '';
  return `https://maps.apple.com/?ll=${coord(p.lat)},${coord(p.lng)}${q}`;
}

/** Apple devices list Apple Maps first. Both buttons are always shown. */
export function prefersAppleMaps(
  userAgent: string = navigator.userAgent,
  maxTouchPoints: number = navigator.maxTouchPoints ?? 0,
): boolean {
  if (/iPhone|iPad|iPod/.test(userAgent)) return true;
  // iPadOS reports itself as a Mac, but with touch.
  return /Macintosh/.test(userAgent) && maxTouchPoints > 1;
}
