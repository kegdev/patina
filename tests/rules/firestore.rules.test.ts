import { readFileSync } from 'node:fs';
import { afterAll, beforeAll, beforeEach, describe, it } from 'vitest';
import {
  assertFails,
  assertSucceeds,
  initializeTestEnvironment,
  type RulesTestEnvironment,
} from '@firebase/rules-unit-testing';
import {
  Timestamp,
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  writeBatch,
  increment,
  type Firestore,
} from 'firebase/firestore';

let env: RulesTestEnvironment;

const KEVIN = { uid: 'kevin', email: 'kevin@example.com' };
const SAM = { uid: 'sam', email: 'sam@example.com' };
const EVE = { uid: 'eve', email: 'eve@example.com' };

function as(user: { uid: string; email: string }, verified = true): Firestore {
  return env
    .authenticatedContext(user.uid, { email: user.email, email_verified: verified })
    .firestore() as unknown as Firestore;
}

const newSpace = (ownerUid = KEVIN.uid, memberEmails = [KEVIN.email]) => ({
  name: 'Our finds',
  ownerUid,
  memberEmails,
  createdAt: serverTimestamp(),
  updatedAt: serverTimestamp(),
});

/** Seeds a space owned by Kevin with Sam as a member, bypassing rules. */
async function seedSpace() {
  await env.withSecurityRulesDisabled(async (ctx) => {
    const db = ctx.firestore() as unknown as Firestore;
    await setDoc(doc(db, 'spaces/s1'), {
      name: 'Our finds',
      ownerUid: KEVIN.uid,
      memberEmails: [KEVIN.email, SAM.email],
      createdAt: new Date(),
      updatedAt: new Date(),
    });
    await setDoc(doc(db, 'spaces/s1/spots/p1'), { name: 'Barn', createdBy: KEVIN.uid });
  });
}

beforeAll(async () => {
  env = await initializeTestEnvironment({
    projectId: 'demo-patina',
    firestore: { rules: readFileSync('firestore.rules', 'utf8'), host: '127.0.0.1', port: 8080 },
  });
});
afterAll(() => env.cleanup());
beforeEach(() => env.clearFirestore());

describe('creating a space', () => {
  it('allows a signed-in user to create a space they own and belong to', async () => {
    await assertSucceeds(setDoc(doc(as(KEVIN), 'spaces/a'), newSpace()));
  });

  it('rejects unauthenticated users', async () => {
    const db = env.unauthenticatedContext().firestore() as unknown as Firestore;
    await assertFails(setDoc(doc(db, 'spaces/a'), newSpace()));
  });

  it('rejects unverified emails', async () => {
    await assertFails(setDoc(doc(as(KEVIN, false), 'spaces/a'), newSpace()));
  });

  it('rejects a space owned by someone else', async () => {
    await assertFails(setDoc(doc(as(KEVIN), 'spaces/a'), newSpace(SAM.uid)));
  });

  it('rejects a space the creator is not a member of', async () => {
    await assertFails(setDoc(doc(as(KEVIN), 'spaces/a'), newSpace(KEVIN.uid, [SAM.email])));
  });

  it('rejects unknown fields and bad names', async () => {
    await assertFails(setDoc(doc(as(KEVIN), 'spaces/a'), { ...newSpace(), extra: true }));
    await assertFails(setDoc(doc(as(KEVIN), 'spaces/b'), { ...newSpace(), name: '' }));
    await assertFails(setDoc(doc(as(KEVIN), 'spaces/c'), { ...newSpace(), name: 'x'.repeat(81) }));
  });

  it('rejects more than 20 members', async () => {
    const many = [KEVIN.email, ...Array.from({ length: 20 }, (_, i) => `u${i}@x.com`)];
    await assertFails(setDoc(doc(as(KEVIN), 'spaces/a'), newSpace(KEVIN.uid, many)));
  });
});

describe('reading spaces', () => {
  beforeEach(seedSpace);

  it('lets members read and query their spaces', async () => {
    await assertSucceeds(getDoc(doc(as(SAM), 'spaces/s1')));
    await assertSucceeds(
      getDocs(query(collection(as(SAM), 'spaces'), where('memberEmails', 'array-contains', SAM.email))),
    );
  });

  it('blocks non-members', async () => {
    await assertFails(getDoc(doc(as(EVE), 'spaces/s1')));
    await assertFails(getDocs(collection(as(EVE), 'spaces')));
  });

  it('matches email case-insensitively', async () => {
    await assertSucceeds(getDoc(doc(as({ uid: 'sam', email: 'Sam@Example.com' }), 'spaces/s1')));
  });
});

describe('changing a space', () => {
  beforeEach(seedSpace);

  it('lets the owner rename and add members', async () => {
    await assertSucceeds(
      updateDoc(doc(as(KEVIN), 'spaces/s1'), {
        name: 'Renamed',
        memberEmails: [KEVIN.email, SAM.email, EVE.email],
        updatedAt: serverTimestamp(),
      }),
    );
  });

  it('blocks a non-owner member from changing members', async () => {
    await assertFails(
      updateDoc(doc(as(SAM), 'spaces/s1'), {
        memberEmails: [KEVIN.email, SAM.email, EVE.email],
        updatedAt: serverTimestamp(),
      }),
    );
  });

  it('blocks the owner from transferring ownership or removing themselves', async () => {
    await assertFails(updateDoc(doc(as(KEVIN), 'spaces/s1'), { ownerUid: SAM.uid, updatedAt: serverTimestamp() }));
    await assertFails(
      updateDoc(doc(as(KEVIN), 'spaces/s1'), { memberEmails: [SAM.email], updatedAt: serverTimestamp() }),
    );
  });

  it('only lets the owner delete', async () => {
    await assertFails(deleteDoc(doc(as(SAM), 'spaces/s1')));
    await assertSucceeds(deleteDoc(doc(as(KEVIN), 'spaces/s1')));
  });
});

/** A spot as the app writes it (see createSpot in src/services/spotService.ts). */
const newSpot = (createdBy: string, overrides: Record<string, unknown> = {}) => ({
  name: 'Rusty Barn',
  type: 'antique-shop',
  lat: 39.96,
  lng: -83.0,
  locationSource: 'search',
  place: { provider: 'osm', id: 'N123', name: 'Rusty Barn', address: '1 Main St', fetchedAt: Timestamp.now() },
  address: '1 Main St',
  notes: '',
  hours: '',
  rating: null,
  saleDate: null,
  tags: [],
  photoCount: 0,
  coverThumb: null,
  createdBy,
  createdAt: serverTimestamp(),
  updatedAt: serverTimestamp(),
  ...overrides,
});

describe('spots', () => {
  beforeEach(seedSpace);

  it('lets any member read and create spots', async () => {
    await assertSucceeds(getDoc(doc(as(SAM), 'spaces/s1/spots/p1')));
    await assertSucceeds(setDoc(doc(as(SAM), 'spaces/s1/spots/p2'), newSpot(SAM.uid)));
  });

  it('accepts a spot with tags', async () => {
    await assertSucceeds(setDoc(doc(as(SAM), 'spaces/s1/spots/p2'), newSpot(SAM.uid, { tags: ['pyrex', 'mid century'] })));
  });

  it('accepts a minimal pin-drop spot with no place', async () => {
    await assertSucceeds(
      setDoc(doc(as(SAM), 'spaces/s1/spots/p2'), newSpot(SAM.uid, { place: null, locationSource: 'gps', address: '' })),
    );
  });

  it('accepts a Google-linked spot that stores only the place ID', async () => {
    await assertSucceeds(
      setDoc(
        doc(as(SAM), 'spaces/s1/spots/p2'),
        newSpot(SAM.uid, { place: { provider: 'google', id: 'ChIJabc', fetchedAt: Timestamp.now() }, address: '' }),
      ),
    );
  });

  it('blocks non-members', async () => {
    await assertFails(getDoc(doc(as(EVE), 'spaces/s1/spots/p1')));
    await assertFails(setDoc(doc(as(EVE), 'spaces/s1/spots/p2'), newSpot(EVE.uid)));
  });

  it('rejects a spot attributed to someone else', async () => {
    await assertFails(setDoc(doc(as(SAM), 'spaces/s1/spots/p2'), newSpot(KEVIN.uid)));
  });

  it.each([
    ['an empty name', { name: '' }],
    ['an unknown type', { type: 'casino' }],
    ['an out-of-range latitude', { lat: 91 }],
    ['a string longitude', { lng: '-83' }],
    ['an unknown location source', { locationSource: 'guess' }],
    ['a rating of 6', { rating: 6 }],
    ['a fractional rating', { rating: 2.5 }],
    ['over-long notes', { notes: 'x'.repeat(5001) }],
    ['an unknown field', { secret: true }],
    ['too many tags', { tags: Array.from({ length: 31 }, (_, i) => `t${i}`) }],
    ['duplicate tags', { tags: ['pyrex', 'pyrex'] }],
    ['tags that are not a list', { tags: 'pyrex' }],
    ['a place from an unknown provider', { place: { provider: 'bing', id: 'x', fetchedAt: Timestamp.now() } }],
    ['a place without an id', { place: { provider: 'osm', fetchedAt: Timestamp.now() } }],
    ['a client-set createdAt', { createdAt: Timestamp.now() }],
  ])('rejects %s', async (_label, overrides) => {
    await assertFails(setDoc(doc(as(SAM), 'spaces/s1/spots/p2'), newSpot(SAM.uid, overrides)));
  });

  it('lets any member edit a spot but not change who created it', async () => {
    await assertSucceeds(setDoc(doc(as(KEVIN), 'spaces/s1/spots/p2'), newSpot(KEVIN.uid)));
    await assertSucceeds(
      updateDoc(doc(as(SAM), 'spaces/s1/spots/p2'), { notes: 'Great booths', rating: 4, updatedAt: serverTimestamp() }),
    );
    await assertFails(
      updateDoc(doc(as(SAM), 'spaces/s1/spots/p2'), { createdBy: SAM.uid, updatedAt: serverTimestamp() }),
    );
  });

  it('lets a member delete a spot', async () => {
    await assertSucceeds(deleteDoc(doc(as(SAM), 'spaces/s1/spots/p1')));
  });

  it('cuts off a removed member', async () => {
    await assertSucceeds(
      updateDoc(doc(as(KEVIN), 'spaces/s1'), { memberEmails: [KEVIN.email], updatedAt: serverTimestamp() }),
    );
    await assertFails(getDoc(doc(as(SAM), 'spaces/s1/spots/p1')));
  });
});

describe('photos', () => {
  const SPOT = 'spaces/s1/spots/v1';
  const jpeg = (chars = 100) => 'data:image/jpeg;base64,' + 'A'.repeat(chars);
  const photo = (createdBy: string, over: Record<string, unknown> = {}) => ({
    dataUrl: jpeg(),
    width: 1280,
    height: 960,
    createdBy,
    createdAt: serverTimestamp(),
    ...over,
  });

  /** Seeds a valid spot with `count` photos, bypassing rules. */
  async function seedPhotos(count: number) {
    await seedSpace();
    await env.withSecurityRulesDisabled(async (ctx) => {
      const db = ctx.firestore() as unknown as Firestore;
      await setDoc(doc(db, SPOT), {
        ...newSpot(KEVIN.uid),
        photoCount: count,
        createdAt: Timestamp.now(),
        updatedAt: Timestamp.now(),
      });
      for (let i = 0; i < count; i++) {
        await setDoc(doc(db, `${SPOT}/photos/ph${i}`), { ...photo(KEVIN.uid), createdAt: Timestamp.now() });
      }
    });
  }

  function addPhoto(db: Firestore, id: string, data: Record<string, unknown>, countChange: number | null = 1) {
    const batch = writeBatch(db);
    batch.set(doc(db, `${SPOT}/photos/${id}`), data);
    if (countChange !== null) batch.update(doc(db, SPOT), { photoCount: increment(countChange), updatedAt: serverTimestamp() });
    return batch.commit();
  }

  function removePhoto(db: Firestore, id: string, countChange: number | null = -1) {
    const batch = writeBatch(db);
    batch.delete(doc(db, `${SPOT}/photos/${id}`));
    if (countChange !== null) batch.update(doc(db, SPOT), { photoCount: increment(countChange), updatedAt: serverTimestamp() });
    return batch.commit();
  }

  it('lets a member add a photo that bumps the count by one', async () => {
    await seedPhotos(0);
    await assertSucceeds(addPhoto(as(SAM), 'new', photo(SAM.uid, { caption: 'Pyrex booth' })));
  });

  it('accepts a full-size photo (the size real compression produces)', async () => {
    await seedPhotos(0);
    // About what a 12 MP photo compresses to (see src/photos/compress.ts), with real base64 characters.
    const body = 'AbC+/9xyz'.repeat(42000);
    await assertSucceeds(addPhoto(as(SAM), 'big', photo(SAM.uid, { dataUrl: `data:image/jpeg;base64,${body}==` })));
  });

  it('rejects a photo without the count change, or with the wrong change', async () => {
    await seedPhotos(0);
    await assertFails(addPhoto(as(SAM), 'a', photo(SAM.uid), null));
    await assertFails(addPhoto(as(SAM), 'b', photo(SAM.uid), 2));
  });

  it('enforces the 12-photo cap', async () => {
    await seedPhotos(11);
    await assertSucceeds(addPhoto(as(SAM), 'twelfth', photo(SAM.uid)));
    await assertFails(addPhoto(as(SAM), 'thirteenth', photo(SAM.uid)));
  });

  it('blocks non-members', async () => {
    await seedPhotos(1);
    await assertFails(getDoc(doc(as(EVE), `${SPOT}/photos/ph0`)));
    await assertFails(addPhoto(as(EVE), 'x', photo(EVE.uid)));
  });

  it.each([
    ['a PNG', { dataUrl: 'data:image/png;base64,AAAA' }],
    ['a non-image', { dataUrl: '<script>alert(1)</script>' }],
    ['an oversized photo', { dataUrl: jpeg(400_000) }],
    ['a long caption', { caption: 'x'.repeat(201) }],
    ['a fractional width', { width: 10.5 }],
    ['an unknown field', { thumb: 'x' }],
    ['someone else as author', { createdBy: KEVIN.uid }],
  ])('rejects %s', async (_label, over) => {
    await seedPhotos(0);
    await assertFails(addPhoto(as(SAM), 'x', photo(SAM.uid, over)));
  });

  it('allows caption edits only', async () => {
    await seedPhotos(1);
    await assertSucceeds(updateDoc(doc(as(SAM), `${SPOT}/photos/ph0`), { caption: 'Great find' }));
    await assertFails(updateDoc(doc(as(SAM), `${SPOT}/photos/ph0`), { dataUrl: jpeg(50) }));
  });

  it('requires the count to drop when a photo is deleted', async () => {
    await seedPhotos(2);
    await assertFails(removePhoto(as(SAM), 'ph0', null));
    await assertSucceeds(removePhoto(as(SAM), 'ph0'));
  });

  it('allows deleting a spot with 12 photos in one batch', async () => {
    await seedPhotos(12);
    const db = as(SAM);
    const batch = writeBatch(db);
    for (let i = 0; i < 12; i++) batch.delete(doc(db, `${SPOT}/photos/ph${i}`));
    batch.delete(doc(db, SPOT));
    await assertSucceeds(batch.commit());
  });
});
