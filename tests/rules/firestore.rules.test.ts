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
