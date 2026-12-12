import {
  Timestamp,
  collection,
  doc,
  getDocs,
  onSnapshot,
  serverTimestamp,
  setDoc,
  updateDoc,
  writeBatch,
  type DocumentReference,
  type Firestore,
} from 'firebase/firestore';
import type { LatLng } from '../map/types';
import type { Result } from './spaceService';
import { MAX_TAGS, normalizeTags } from '../spots/tags';

export const SPOT_TYPES = [
  { value: 'antique-shop', label: 'Antique shop' },
  { value: 'antique-mall', label: 'Antique mall' },
  { value: 'estate-sale', label: 'Estate sale' },
  { value: 'thrift', label: 'Thrift store' },
  { value: 'flea-market', label: 'Flea market' },
  { value: 'yard-sale', label: 'Yard sale' },
  { value: 'other', label: 'Other' },
] as const;

export type SpotType = (typeof SPOT_TYPES)[number]['value'];
export const DEFAULT_SPOT_TYPE: SpotType = 'antique-shop';

export function spotTypeLabel(type: string): string {
  return SPOT_TYPES.find((t) => t.value === type)?.label ?? 'Other';
}

/** Where the pin's coordinates came from. Provider-sourced coordinates may need refreshing. */
export type LocationSource = 'gps' | 'tap' | 'search' | 'manual';

/**
 * The search result a spot is linked to. For Google, the place holds only provider, id
 * (the place ID) and fetchedAt. Google's name and address are copied into the
 * spot's own fields when it is created (docs/decisions.md #20). place.name and
 * place.address exist only on spots saved from OSM search during the phase 2 trial.
 */
export interface PlaceRef {
  provider: 'osm' | 'google';
  id: string;
  name?: string;
  address?: string;
  fetchedAt: Timestamp;
}

export const LIMITS = { name: 120, address: 300, notes: 5000 } as const;

/** Fields the spot form edits. */
export interface SpotFields {
  name: string;
  type: SpotType;
  lat: number;
  lng: number;
  locationSource: LocationSource;
  place: PlaceRef | null;
  address: string;
  notes: string;
  tags: string[];
  rating: number | null;
  saleDate: Timestamp | null;
}

export interface Spot extends SpotFields {
  id: string;
  photoCount: number;
  coverThumb: string | null;
  createdBy: string;
  createdAt: Timestamp | null;
  updatedAt: Timestamp | null;
}

/** Raw form values. */
export interface SpotFormInput {
  name: string;
  type: string;
  location: LatLng | null;
  locationSource: LocationSource;
  place: PlaceRef | null;
  address: string;
  notes: string;
  tags: string[];
  rating: string;
  /** yyyy-mm-dd from <input type="date">, or empty. */
  saleDate: string;
}

export function validateSpot(input: SpotFormInput): Result<SpotFields> {
  const name = input.name.trim();
  if (!name) return { ok: false, error: 'Enter a name.' };
  if (name.length > LIMITS.name) return { ok: false, error: `Keep the name to ${LIMITS.name} characters.` };
  if (!SPOT_TYPES.some((t) => t.value === input.type)) return { ok: false, error: 'Pick a type.' };
  if (!input.location) return { ok: false, error: 'Set a location: use your location, search, or tap the map.' };

  const address = input.address.trim();
  const notes = input.notes.trim();
  if (address.length > LIMITS.address) return { ok: false, error: 'The address is too long.' };
  if (notes.length > LIMITS.notes) return { ok: false, error: `Keep notes to ${LIMITS.notes} characters.` };
  if (input.tags.length > MAX_TAGS) return { ok: false, error: `A spot can have at most ${MAX_TAGS} tags.` };
  const tags = normalizeTags(input.tags);

  let rating: number | null = null;
  if (input.rating) {
    rating = Number(input.rating);
    if (!Number.isInteger(rating) || rating < 1 || rating > 5) return { ok: false, error: 'Rating must be 1 to 5.' };
  }

  let saleDate: Timestamp | null = null;
  if (input.saleDate) {
    const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(input.saleDate);
    if (!m) return { ok: false, error: 'Enter a valid sale date.' };
    // Noon local time, so the date does not shift across time zones.
    saleDate = Timestamp.fromDate(new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3]), 12));
  }

  return {
    ok: true,
    value: {
      name,
      type: input.type as SpotType,
      lat: input.location.lat,
      lng: input.location.lng,
      locationSource: input.locationSource,
      place: input.place ? cleanPlace(input.place) : null,
      address,
      notes,
      tags,
      rating,
      saleDate,
    },
  };
}

/** Firestore rejects undefined values, so drop optional keys that are not set. */
function cleanPlace(p: PlaceRef): PlaceRef {
  const out: PlaceRef = { provider: p.provider, id: p.id, fetchedAt: p.fetchedAt };
  if (p.name) out.name = p.name.slice(0, 300);
  if (p.address) out.address = p.address.slice(0, 500);
  return out;
}

export function saleDateInputValue(ts: Timestamp | null): string {
  if (!ts) return '';
  const d = ts.toDate();
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

const spotsCol = (db: Firestore, spaceId: string) => collection(db, 'spaces', spaceId, 'spots');

export function watchSpots(
  db: Firestore,
  spaceId: string,
  onChange: (spots: Spot[], unsynced: number) => void,
  onError: (error: Error) => void,
): () => void {
  return onSnapshot(
    spotsCol(db, spaceId),
    // Metadata changes too, so the unsynced count drops when queued writes reach the server.
    { includeMetadataChanges: true },
    (snap) => {
      const unsynced = snap.docs.filter((d) => d.metadata.hasPendingWrites).length;
      onChange(
        snap.docs.map((d) => {
          const x = d.data({ serverTimestamps: 'estimate' });
          return {
            id: d.id,
            name: x.name ?? '',
            type: x.type ?? 'other',
            lat: x.lat,
            lng: x.lng,
            locationSource: x.locationSource ?? 'manual',
            place: x.place ?? null,
            address: x.address ?? '',
            notes: x.notes ?? '',
            rating: x.rating ?? null,
            saleDate: x.saleDate ?? null,
            tags: x.tags ?? [],
            photoCount: x.photoCount ?? 0,
            coverThumb: x.coverThumb ?? null,
            createdBy: x.createdBy,
            createdAt: x.createdAt ?? null,
            updatedAt: x.updatedAt ?? null,
          } satisfies Spot;
        }),
        unsynced,
      );
    },
    onError,
  );
}

/** Queues the write locally (works offline) and returns the new id right away. */
export function createSpot(
  db: Firestore,
  spaceId: string,
  uid: string,
  fields: SpotFields,
): { id: string; done: Promise<void> } {
  const ref = doc(spotsCol(db, spaceId));
  const done = setDoc(ref, {
    ...fields,
    photoCount: 0,
    coverThumb: null,
    createdBy: uid,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });
  return { id: ref.id, done };
}

export function updateSpot(db: Firestore, spaceId: string, spotId: string, fields: SpotFields): Promise<void> {
  return updateDoc(doc(spotsCol(db, spaceId), spotId), { ...fields, updatedAt: serverTimestamp() });
}

/**
 * Google allows caching Places coordinates for 30 days. Refresh a little early. Only
 * coordinates that came from Google search need this. GPS, taps and typed coordinates are
 * the user's own.
 */
export const COORDINATE_MAX_AGE_MS = 25 * 24 * 60 * 60 * 1000;

export function needsCoordinateRefresh(spot: Pick<Spot, 'locationSource' | 'place'>, now = Date.now()): boolean {
  if (spot.locationSource !== 'search' || spot.place?.provider !== 'google') return false;
  const fetched = spot.place.fetchedAt?.toMillis?.();
  return typeof fetched !== 'number' || now - fetched > COORDINATE_MAX_AGE_MS;
}

/** Writes refreshed provider coordinates. */
export function refreshSpotCoordinates(db: Firestore, spaceId: string, spotId: string, position: LatLng): Promise<void> {
  return updateDoc(doc(spotsCol(db, spaceId), spotId), {
    lat: position.lat,
    lng: position.lng,
    'place.fetchedAt': Timestamp.now(),
    updatedAt: serverTimestamp(),
  });
}

const BATCH_LIMIT = 450;

async function deleteRefs(db: Firestore, refs: DocumentReference[]): Promise<void> {
  for (let i = 0; i < refs.length; i += BATCH_LIMIT) {
    const batch = writeBatch(db);
    refs.slice(i, i + BATCH_LIMIT).forEach((r) => batch.delete(r));
    await batch.commit();
  }
}

/** Deletes a spot and its photos. */
export async function deleteSpot(db: Firestore, spaceId: string, spotId: string): Promise<void> {
  const spotRef = doc(spotsCol(db, spaceId), spotId);
  const photos = await getDocs(collection(spotRef, 'photos'));
  await deleteRefs(db, [...photos.docs.map((d) => d.ref), spotRef]);
}

/**
 * Deletes a space with all its spots and photos. Firestore does not delete subcollections
 * on its own. The space goes last, because the spot rules check membership on it.
 */
export async function deleteSpaceWithSpots(db: Firestore, spaceId: string): Promise<void> {
  const spots = await getDocs(spotsCol(db, spaceId));
  // Each spot goes in the same batch as its photos: the photo rules allow a delete without a
  // photoCount change only when the spot is deleted in the same write.
  const groups: DocumentReference[][] = [];
  for (const s of spots.docs) {
    const photos = await getDocs(collection(s.ref, 'photos'));
    groups.push([...photos.docs.map((d) => d.ref), s.ref]);
  }
  let batch: DocumentReference[] = [];
  for (const group of groups) {
    if (batch.length + group.length > BATCH_LIMIT) {
      await deleteRefs(db, batch);
      batch = [];
    }
    batch.push(...group);
  }
  if (batch.length) await deleteRefs(db, batch);
  // The public record (if shared) goes before the space: its delete rule checks the owner
  // on the space document.
  await deleteRefs(db, [doc(db, 'publicSpaces', spaceId)]);
  await deleteRefs(db, [doc(db, 'spaces', spaceId)]);
}
