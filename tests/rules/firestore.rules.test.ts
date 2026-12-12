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

const OWNER = { uid: 'owner', email: 'owner@example.com' };
const MEMBER = { uid: 'member', email: 'member@example.com' };
const OUTSIDER = { uid: 'outsider', email: 'outsider@example.com' };

function as(user: { uid: string; email: string }, verified = true): Firestore {
  return env
    .authenticatedContext(user.uid, { email: user.email, email_verified: verified })
    .firestore() as unknown as Firestore;
}

const newSpace = (ownerUid = OWNER.uid, memberEmails = [OWNER.email]) => ({
  name: 'Our finds',
  ownerUid,
  memberEmails,
  createdAt: serverTimestamp(),
  updatedAt: serverTimestamp(),
});

/** Seeds a space owned by OWNER with MEMBER as a member, bypassing rules. */
async function seedSpace() {
  await env.withSecurityRulesDisabled(async (ctx) => {
    const db = ctx.firestore() as unknown as Firestore;
    await setDoc(doc(db, 'spaces/s1'), {
      name: 'Our finds',
      ownerUid: OWNER.uid,
      memberEmails: [OWNER.email, MEMBER.email],
      createdAt: new Date(),
      updatedAt: new Date(),
    });
    await setDoc(doc(db, 'spaces/s1/spots/p1'), { name: 'Barn', createdBy: OWNER.uid });
  });
}

beforeAll(async () => {
  env = await initializeTestEnvironment({
    projectId: 'demo-patina',
    firestore: { rules: readFileSync('firestore.rules', 'utf8'), host: '127.0.0.1', port: 8080 },
  });
});
afterAll(() => env.cleanup());
/** Adds each user to the allowlist (allowed/<lowercase email>), bypassing rules. */
async function allow(...users: { email: string }[]) {
  await env.withSecurityRulesDisabled(async (ctx) => {
    const db = ctx.firestore() as unknown as Firestore;
    for (const u of users) await setDoc(doc(db, 'allowed', u.email.toLowerCase()), {});
  });
}
beforeEach(async () => {
  await env.clearFirestore();
  // Everything below tests membership, so these three start on the allowlist.
  // The allowlist itself is tested in its own block.
  await allow(OWNER, MEMBER, OUTSIDER);
});

describe('the allowlist', () => {
  const STRANGER = { uid: 'stranger', email: 'stranger@example.com' };
  it('lets an allowlisted user create a space', async () => {
    await assertSucceeds(setDoc(doc(as(OWNER), 'spaces/s1'), newSpace()));
  });
  it('blocks a signed-in user who is not allowlisted from creating a space', async () => {
    await assertFails(
      setDoc(doc(as(STRANGER), 'spaces/s1'), newSpace(STRANGER.uid, [STRANGER.email])),
    );
  });
  it('blocks a non-allowlisted user even if a space lists their email', async () => {
    await env.withSecurityRulesDisabled(async (ctx) => {
      const db = ctx.firestore() as unknown as Firestore;
      await setDoc(doc(db, 'spaces/s1'), {
        name: 'Our finds',
        ownerUid: OWNER.uid,
        memberEmails: [OWNER.email, STRANGER.email],
        createdAt: new Date(),
        updatedAt: new Date(),
      });
      await setDoc(doc(db, 'spaces/s1/spots/p1'), { name: 'Barn', createdBy: OWNER.uid });
    });
    await assertFails(getDoc(doc(as(STRANGER), 'spaces/s1')));
    await assertFails(getDoc(doc(as(STRANGER), 'spaces/s1/spots/p1')));
    await assertFails(
      getDocs(query(collection(as(STRANGER), 'spaces'), where('memberEmails', 'array-contains', STRANGER.email))),
    );
  });
  it('matches the allowlist ignoring the case of the sign-in email', async () => {
    await assertSucceeds(
      setDoc(doc(as({ uid: OWNER.uid, email: 'Owner@Example.com' }), 'spaces/s1'), newSpace()),
    );
  });
  it('does not let clients read or write the allowlist', async () => {
    await assertFails(getDoc(doc(as(OWNER), 'allowed', OWNER.email)));
    await assertFails(setDoc(doc(as(STRANGER), 'allowed', STRANGER.email), {}));
    await assertFails(setDoc(doc(as(OWNER), 'allowed', 'someone@example.com'), {}));
  });
});
describe('creating a space', () => {
  it('allows a signed-in user to create a space they own and belong to', async () => {
    await assertSucceeds(setDoc(doc(as(OWNER), 'spaces/a'), newSpace()));
  });

  it('rejects unauthenticated users', async () => {
    const db = env.unauthenticatedContext().firestore() as unknown as Firestore;
    await assertFails(setDoc(doc(db, 'spaces/a'), newSpace()));
  });

  it('rejects unverified emails', async () => {
    await assertFails(setDoc(doc(as(OWNER, false), 'spaces/a'), newSpace()));
  });

  it('rejects a space owned by someone else', async () => {
    await assertFails(setDoc(doc(as(OWNER), 'spaces/a'), newSpace(MEMBER.uid)));
  });

  it('rejects a space the creator is not a member of', async () => {
    await assertFails(setDoc(doc(as(OWNER), 'spaces/a'), newSpace(OWNER.uid, [MEMBER.email])));
  });

  it('rejects unknown fields and bad names', async () => {
    await assertFails(setDoc(doc(as(OWNER), 'spaces/a'), { ...newSpace(), extra: true }));
    await assertFails(setDoc(doc(as(OWNER), 'spaces/b'), { ...newSpace(), name: '' }));
    await assertFails(setDoc(doc(as(OWNER), 'spaces/c'), { ...newSpace(), name: 'x'.repeat(81) }));
  });

  it('rejects more than 20 members', async () => {
    const many = [OWNER.email, ...Array.from({ length: 20 }, (_, i) => `u${i}@x.com`)];
    await assertFails(setDoc(doc(as(OWNER), 'spaces/a'), newSpace(OWNER.uid, many)));
  });
});

describe('reading spaces', () => {
  beforeEach(seedSpace);

  it('lets members read and query their spaces', async () => {
    await assertSucceeds(getDoc(doc(as(MEMBER), 'spaces/s1')));
    await assertSucceeds(
      getDocs(query(collection(as(MEMBER), 'spaces'), where('memberEmails', 'array-contains', MEMBER.email))),
    );
  });

  it('blocks non-members', async () => {
    await assertFails(getDoc(doc(as(OUTSIDER), 'spaces/s1')));
    await assertFails(getDocs(collection(as(OUTSIDER), 'spaces')));
  });

  it('matches email case-insensitively', async () => {
    await assertSucceeds(getDoc(doc(as({ uid: 'member', email: 'Member@Example.com' }), 'spaces/s1')));
  });
});

describe('changing a space', () => {
  beforeEach(seedSpace);

  it('lets the owner rename and add members', async () => {
    await assertSucceeds(
      updateDoc(doc(as(OWNER), 'spaces/s1'), {
        name: 'Renamed',
        memberEmails: [OWNER.email, MEMBER.email, OUTSIDER.email],
        updatedAt: serverTimestamp(),
      }),
    );
  });

  it('blocks a non-owner member from changing members', async () => {
    await assertFails(
      updateDoc(doc(as(MEMBER), 'spaces/s1'), {
        memberEmails: [OWNER.email, MEMBER.email, OUTSIDER.email],
        updatedAt: serverTimestamp(),
      }),
    );
  });

  it('blocks the owner from transferring ownership or removing themselves', async () => {
    await assertFails(updateDoc(doc(as(OWNER), 'spaces/s1'), { ownerUid: MEMBER.uid, updatedAt: serverTimestamp() }));
    await assertFails(
      updateDoc(doc(as(OWNER), 'spaces/s1'), { memberEmails: [MEMBER.email], updatedAt: serverTimestamp() }),
    );
  });

  it('only lets the owner delete', async () => {
    await assertFails(deleteDoc(doc(as(MEMBER), 'spaces/s1')));
    await assertSucceeds(deleteDoc(doc(as(OWNER), 'spaces/s1')));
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
    await assertSucceeds(getDoc(doc(as(MEMBER), 'spaces/s1/spots/p1')));
    await assertSucceeds(setDoc(doc(as(MEMBER), 'spaces/s1/spots/p2'), newSpot(MEMBER.uid)));
  });

  it('accepts a spot with tags', async () => {
    await assertSucceeds(setDoc(doc(as(MEMBER), 'spaces/s1/spots/p2'), newSpot(MEMBER.uid, { tags: ['pyrex', 'mid century'] })));
  });

  it('accepts a minimal pin-drop spot with no place', async () => {
    await assertSucceeds(
      setDoc(doc(as(MEMBER), 'spaces/s1/spots/p2'), newSpot(MEMBER.uid, { place: null, locationSource: 'gps', address: '' })),
    );
  });

  it('accepts a Google-linked spot that stores only the place ID', async () => {
    await assertSucceeds(
      setDoc(
        doc(as(MEMBER), 'spaces/s1/spots/p2'),
        newSpot(MEMBER.uid, { place: { provider: 'google', id: 'ChIJabc', fetchedAt: Timestamp.now() }, address: '' }),
      ),
    );
  });

  it('blocks non-members', async () => {
    await assertFails(getDoc(doc(as(OUTSIDER), 'spaces/s1/spots/p1')));
    await assertFails(setDoc(doc(as(OUTSIDER), 'spaces/s1/spots/p2'), newSpot(OUTSIDER.uid)));
  });

  it('rejects a spot attributed to someone else', async () => {
    await assertFails(setDoc(doc(as(MEMBER), 'spaces/s1/spots/p2'), newSpot(OWNER.uid)));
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
    await assertFails(setDoc(doc(as(MEMBER), 'spaces/s1/spots/p2'), newSpot(MEMBER.uid, overrides)));
  });

  it('lets any member edit a spot but not change who created it', async () => {
    await assertSucceeds(setDoc(doc(as(OWNER), 'spaces/s1/spots/p2'), newSpot(OWNER.uid)));
    await assertSucceeds(
      updateDoc(doc(as(MEMBER), 'spaces/s1/spots/p2'), { notes: 'Great booths', rating: 4, updatedAt: serverTimestamp() }),
    );
    await assertFails(
      updateDoc(doc(as(MEMBER), 'spaces/s1/spots/p2'), { createdBy: MEMBER.uid, updatedAt: serverTimestamp() }),
    );
  });

  it('lets a member delete a spot', async () => {
    await assertSucceeds(deleteDoc(doc(as(MEMBER), 'spaces/s1/spots/p1')));
  });

  it('cuts off a removed member', async () => {
    await assertSucceeds(
      updateDoc(doc(as(OWNER), 'spaces/s1'), { memberEmails: [OWNER.email], updatedAt: serverTimestamp() }),
    );
    await assertFails(getDoc(doc(as(MEMBER), 'spaces/s1/spots/p1')));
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
        ...newSpot(OWNER.uid),
        photoCount: count,
        createdAt: Timestamp.now(),
        updatedAt: Timestamp.now(),
      });
      for (let i = 0; i < count; i++) {
        await setDoc(doc(db, `${SPOT}/photos/ph${i}`), { ...photo(OWNER.uid), createdAt: Timestamp.now() });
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
    await assertSucceeds(addPhoto(as(MEMBER), 'new', photo(MEMBER.uid, { caption: 'Pyrex booth' })));
  });

  it('accepts a full-size photo (the size real compression produces)', async () => {
    await seedPhotos(0);
    // About what a 12 MP photo compresses to (see src/photos/compress.ts), with real base64 characters.
    const body = 'AbC+/9xyz'.repeat(42000);
    await assertSucceeds(addPhoto(as(MEMBER), 'big', photo(MEMBER.uid, { dataUrl: `data:image/jpeg;base64,${body}==` })));
  });

  it('rejects a photo without the count change, or with the wrong change', async () => {
    await seedPhotos(0);
    await assertFails(addPhoto(as(MEMBER), 'a', photo(MEMBER.uid), null));
    await assertFails(addPhoto(as(MEMBER), 'b', photo(MEMBER.uid), 2));
  });

  it('enforces the 12-photo cap', async () => {
    await seedPhotos(11);
    await assertSucceeds(addPhoto(as(MEMBER), 'twelfth', photo(MEMBER.uid)));
    await assertFails(addPhoto(as(MEMBER), 'thirteenth', photo(MEMBER.uid)));
  });

  it('blocks non-members', async () => {
    await seedPhotos(1);
    await assertFails(getDoc(doc(as(OUTSIDER), `${SPOT}/photos/ph0`)));
    await assertFails(addPhoto(as(OUTSIDER), 'x', photo(OUTSIDER.uid)));
  });

  it.each([
    ['a PNG', { dataUrl: 'data:image/png;base64,AAAA' }],
    ['a non-image', { dataUrl: '<script>alert(1)</script>' }],
    ['an oversized photo', { dataUrl: jpeg(400_000) }],
    ['a long caption', { caption: 'x'.repeat(201) }],
    ['a fractional width', { width: 10.5 }],
    ['an unknown field', { thumb: 'x' }],
    ['someone else as author', { createdBy: OWNER.uid }],
  ])('rejects %s', async (_label, over) => {
    await seedPhotos(0);
    await assertFails(addPhoto(as(MEMBER), 'x', photo(MEMBER.uid, over)));
  });

  it('allows caption edits only', async () => {
    await seedPhotos(1);
    await assertSucceeds(updateDoc(doc(as(MEMBER), `${SPOT}/photos/ph0`), { caption: 'Great find' }));
    await assertFails(updateDoc(doc(as(MEMBER), `${SPOT}/photos/ph0`), { dataUrl: jpeg(50) }));
  });

  it('requires the count to drop when a photo is deleted', async () => {
    await seedPhotos(2);
    await assertFails(removePhoto(as(MEMBER), 'ph0', null));
    await assertSucceeds(removePhoto(as(MEMBER), 'ph0'));
  });

  it('allows deleting a spot with 12 photos in one batch', async () => {
    await seedPhotos(12);
    const db = as(MEMBER);
    const batch = writeBatch(db);
    for (let i = 0; i < 12; i++) batch.delete(doc(db, `${SPOT}/photos/ph${i}`));
    batch.delete(doc(db, SPOT));
    await assertSucceeds(batch.commit());
  });
});

describe('link sharing', () => {
  const anon = () => env.unauthenticatedContext().firestore() as unknown as Firestore;

  /** Seeds the space with one spot and one photo, shared or not, bypassing rules. */
  async function seedShared(shared: boolean | undefined) {
    await env.withSecurityRulesDisabled(async (ctx) => {
      const db = ctx.firestore() as unknown as Firestore;
      const space: Record<string, unknown> = {
        name: 'Our finds',
        ownerUid: OWNER.uid,
        memberEmails: [OWNER.email, MEMBER.email],
        createdAt: new Date(),
        updatedAt: new Date(),
      };
      if (shared !== undefined) space.shared = shared;
      await setDoc(doc(db, 'spaces/s1'), space);
      await setDoc(doc(db, 'spaces/s1/spots/p1'), { ...newSpot(OWNER.uid), createdAt: Timestamp.now(), updatedAt: Timestamp.now() });
      await setDoc(doc(db, 'spaces/s1/spots/p1/photos/ph1'), {
        dataUrl: 'data:image/jpeg;base64,AAAA', width: 10, height: 10, createdBy: OWNER.uid, createdAt: Timestamp.now(),
      });
      if (shared) await setDoc(doc(db, 'publicSpaces/s1'), { name: 'Our finds', updatedAt: Timestamp.now() });
    });
  }

  function share(db: Firestore, on: boolean, name = 'Our finds') {
    const batch = writeBatch(db);
    batch.update(doc(db, 'spaces/s1'), { shared: on, updatedAt: serverTimestamp() });
    if (on) batch.set(doc(db, 'publicSpaces/s1'), { name, updatedAt: serverTimestamp() });
    else batch.delete(doc(db, 'publicSpaces/s1'));
    return batch.commit();
  }

  it('lets anyone, even signed out, read spots, photos and the public name of a shared space', async () => {
    await seedShared(true);
    await assertSucceeds(getDocs(collection(anon(), 'spaces/s1/spots')));
    await assertSucceeds(getDoc(doc(anon(), 'spaces/s1/spots/p1/photos/ph1')));
    await assertSucceeds(getDoc(doc(anon(), 'publicSpaces/s1')));
    await assertSucceeds(getDocs(collection(as(OUTSIDER), 'spaces/s1/spots')));
  });

  it('keeps an unshared space private, including spaces made before sharing existed', async () => {
    for (const shared of [false, undefined]) {
      await env.clearFirestore();
      await seedShared(shared);
      await assertFails(getDocs(collection(anon(), 'spaces/s1/spots')));
      await assertFails(getDoc(doc(anon(), 'spaces/s1/spots/p1/photos/ph1')));
      await assertFails(getDoc(doc(anon(), 'publicSpaces/s1')));
    }
  });

  it('never shows non-members the space document with its member emails', async () => {
    await seedShared(true);
    await assertFails(getDoc(doc(anon(), 'spaces/s1')));
    await assertFails(getDoc(doc(as(OUTSIDER), 'spaces/s1')));
  });

  it('never lets viewers write anything', async () => {
    await seedShared(true);
    for (const db of [anon(), as(OUTSIDER)]) {
      await assertFails(setDoc(doc(db, 'spaces/s1/spots/p2'), newSpot(OUTSIDER.uid)));
      await assertFails(updateDoc(doc(db, 'spaces/s1/spots/p1'), { notes: 'x', updatedAt: serverTimestamp() }));
      await assertFails(deleteDoc(doc(db, 'spaces/s1/spots/p1')));
      await assertFails(updateDoc(doc(db, 'spaces/s1/spots/p1/photos/ph1'), { caption: 'x' }));
      await assertFails(deleteDoc(doc(db, 'spaces/s1/spots/p1/photos/ph1')));
      await assertFails(setDoc(doc(db, 'publicSpaces/s1'), { name: 'Hijacked', updatedAt: serverTimestamp() }));
      await assertFails(deleteDoc(doc(db, 'publicSpaces/s1')));
    }
  });

  it('does not let anyone list shared spaces', async () => {
    await seedShared(true);
    await assertFails(getDocs(collection(anon(), 'publicSpaces')));
    await assertFails(getDocs(collection(as(MEMBER), 'publicSpaces')));
  });

  it('lets only the owner turn sharing on and off', async () => {
    await seedShared(false);
    await assertFails(share(as(MEMBER), true));
    await assertSucceeds(share(as(OWNER), true));
    await assertSucceeds(getDocs(collection(anon(), 'spaces/s1/spots')));
    await assertFails(share(as(MEMBER), false));
    await assertSucceeds(share(as(OWNER), false));
    await assertFails(getDocs(collection(anon(), 'spaces/s1/spots')));
    await assertFails(getDoc(doc(anon(), 'publicSpaces/s1')));
  });

  it('requires the public name to match the space name, and sharing to be on', async () => {
    await seedShared(false);
    await assertFails(share(as(OWNER), true, 'A different name'));
    await assertFails(setDoc(doc(as(OWNER), 'publicSpaces/s1'), { name: 'Our finds', updatedAt: serverTimestamp() }));
  });

  it('rejects a non-boolean shared value', async () => {
    await seedShared(false);
    await assertFails(updateDoc(doc(as(OWNER), 'spaces/s1'), { shared: 'yes', updatedAt: serverTimestamp() }));
  });
});
