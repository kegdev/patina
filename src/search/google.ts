import { configResult } from '../config/env';
import type { LatLng } from '../map/types';
import { guessSpotType } from './guessType';
import { formatHours } from './formatHours';
import type { PlaceDetails, PlaceSearch, PlaceSuggestion } from './types';

// Google Places API (New) over REST. It accepts the referrer-restricted browser key and
// returns CORS headers, so no Maps JavaScript library is needed for search.
// Billing: autocomplete requests in a session that ends with a Place Details call are free.
// position() asks only for `location` (Essentials). details() adds displayName (Pro).
const BASE = 'https://places.googleapis.com/v1';
const BIAS_RADIUS_M = 50000;

let sessionToken: string | null = null;
const session = () => (sessionToken ??= crypto.randomUUID());

const detailsCache = new Map<string, PlaceDetails>();

function key(): string {
  if (!configResult.ok) throw new Error('Google Maps is not configured.');
  return configResult.config.googleMapsApiKey;
}

async function request(url: string, fieldMask: string | null, body?: unknown): Promise<unknown> {
  const headers: Record<string, string> = { 'X-Goog-Api-Key': key() };
  if (fieldMask) headers['X-Goog-FieldMask'] = fieldMask;
  if (body) headers['Content-Type'] = 'application/json';
  const res = await fetch(url, {
    method: body ? 'POST' : 'GET',
    headers,
    body: body ? JSON.stringify(body) : undefined,
    signal: AbortSignal.timeout(10000),
  });
  if (!res.ok) {
    const detail = await res.text().catch(() => '');
    throw new Error(`Places request failed (HTTP ${res.status}). ${detail.slice(0, 200)}`);
  }
  return res.json();
}

interface AutocompleteResponse {
  suggestions?: {
    placePrediction?: {
      placeId?: string;
      text?: { text?: string };
      structuredFormat?: { mainText?: { text?: string }; secondaryText?: { text?: string } };
    };
  }[];
}

export function parseAutocomplete(json: unknown): PlaceSuggestion[] {
  const out: PlaceSuggestion[] = [];
  for (const s of (json as AutocompleteResponse)?.suggestions ?? []) {
    const p = s.placePrediction;
    if (!p?.placeId) continue;
    const primary = p.structuredFormat?.mainText?.text ?? p.text?.text ?? '';
    if (!primary) continue;
    out.push({
      provider: 'google',
      id: p.placeId,
      primary,
      secondary: p.structuredFormat?.secondaryText?.text ?? '',
      suggestedType: guessSpotType(primary),
    });
  }
  return out;
}

interface PlaceResponse {
  location?: { latitude?: number; longitude?: number };
  formattedAddress?: string;
  displayName?: { text?: string };
  regularOpeningHours?: { weekdayDescriptions?: string[] };
  businessStatus?: string;
}

const CHOOSE_FIELDS = 'displayName,formattedAddress,location,regularOpeningHours.weekdayDescriptions,businessStatus';

export function parseDetails(json: unknown): PlaceDetails {
  const p = json as PlaceResponse;
  const details: PlaceDetails = {
    name: p?.displayName?.text ?? '',
    address: p?.formattedAddress ?? '',
    position: parseLocation(p),
  };
  const hours = formatHours(p?.regularOpeningHours?.weekdayDescriptions);
  if (hours) details.hours = hours;
  if (p?.businessStatus) details.status = p.businessStatus;
  return details;
}

export function parseLocation(json: unknown): LatLng {
  const loc = (json as PlaceResponse)?.location;
  if (typeof loc?.latitude !== 'number' || typeof loc?.longitude !== 'number') {
    throw new Error('The place has no location.');
  }
  return { lat: loc.latitude, lng: loc.longitude };
}

const placeUrl = (id: string, token?: string) =>
  `${BASE}/places/${encodeURIComponent(id)}${token ? `?sessionToken=${encodeURIComponent(token)}` : ''}`;

export const googleSearch: PlaceSearch = {
  attribution: 'Results from Google Maps',

  async search(query: string, near?: LatLng | null): Promise<PlaceSuggestion[]> {
    const body: Record<string, unknown> = { input: query, sessionToken: session() };
    if (near) {
      body.locationBias = { circle: { center: { latitude: near.lat, longitude: near.lng }, radius: BIAS_RADIUS_M } };
    }
    return parseAutocomplete(await request(`${BASE}/places:autocomplete`, null, body));
  },

  // Opening hours put this call in the Enterprise SKU (1,000 free a month). It runs once per
  // spot added, so personal use stays well inside that.
  async choose(id: string): Promise<PlaceDetails> {
    const token = sessionToken ?? undefined;
    sessionToken = null;
    const json = await request(placeUrl(id, token), CHOOSE_FIELDS);
    const details = parseDetails(json);
    detailsCache.set(id, details);
    return details;
  },

  async position(id: string): Promise<LatLng> {
    return parseLocation(await request(placeUrl(id), 'location'));
  },

  async details(id: string): Promise<PlaceDetails> {
    const cached = detailsCache.get(id);
    if (cached) return cached;
    const details = parseDetails(await request(placeUrl(id), 'displayName,formattedAddress,location'));
    detailsCache.set(id, details);
    return details;
  },
};
