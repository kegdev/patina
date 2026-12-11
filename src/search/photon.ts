import type { LatLng } from '../map/types';
import type { SpotType } from '../services/spotService';
import type { PlaceResult, PlaceSearch } from './types';

// Photon (komoot) over OpenStreetMap data. The public server is for "very occasional
// searches", so Patina only searches when the user presses Search.
// https://github.com/komoot/photon
const ENDPOINT = 'https://photon.komoot.io/api/';

interface PhotonProperties {
  osm_type?: string;
  osm_id?: number;
  osm_key?: string;
  osm_value?: string;
  name?: string;
  housenumber?: string;
  street?: string;
  city?: string;
  town?: string;
  village?: string;
  locality?: string;
  district?: string;
  county?: string;
  state?: string;
  postcode?: string;
}

interface PhotonFeature {
  geometry?: { coordinates?: [number, number] };
  properties?: PhotonProperties;
}

export function formatAddress(p: PhotonProperties): string {
  const line1 = [p.housenumber, p.street].filter(Boolean).join(' ');
  const place = p.city ?? p.town ?? p.village ?? p.locality ?? p.district ?? p.county;
  const region = [p.state, p.postcode].filter(Boolean).join(' ');
  return [line1, place, region].filter(Boolean).join(', ');
}

export function guessSpotType(p: PhotonProperties): SpotType | undefined {
  const name = p.name ?? '';
  if (p.osm_key === 'shop' && p.osm_value === 'antiques') {
    return /\bmall\b/i.test(name) ? 'antique-mall' : 'antique-shop';
  }
  if (p.osm_key === 'shop' && (p.osm_value === 'second_hand' || p.osm_value === 'charity')) return 'thrift';
  if (p.osm_key === 'amenity' && p.osm_value === 'marketplace') return 'flea-market';
  if (/\bantique mall\b/i.test(name)) return 'antique-mall';
  if (/\bflea market\b/i.test(name)) return 'flea-market';
  return undefined;
}

export function parsePhoton(json: unknown): PlaceResult[] {
  const features = (json as { features?: PhotonFeature[] })?.features ?? [];
  const results: PlaceResult[] = [];
  for (const f of features) {
    const p = f.properties ?? {};
    const c = f.geometry?.coordinates;
    if (!c || !p.osm_type || p.osm_id === undefined) continue;
    const address = formatAddress(p);
    results.push({
      provider: 'osm',
      id: `${p.osm_type}${p.osm_id}`,
      name: p.name ?? (address || 'Unnamed place'),
      address,
      position: { lat: c[1], lng: c[0] },
      suggestedType: guessSpotType(p),
    });
  }
  return results;
}

export const photonSearch: PlaceSearch = {
  attribution: 'Search by Photon. Data © OpenStreetMap contributors (ODbL).',
  async search(query: string, near?: LatLng | null): Promise<PlaceResult[]> {
    const params = new URLSearchParams({ q: query, limit: '8', lang: 'en' });
    if (near) {
      params.set('lat', near.lat.toFixed(4));
      params.set('lon', near.lng.toFixed(4));
    }
    const res = await fetch(`${ENDPOINT}?${params}`, { signal: AbortSignal.timeout(10000) });
    if (!res.ok) throw new Error(`Search failed (HTTP ${res.status}).`);
    return parsePhoton(await res.json());
  },
};
