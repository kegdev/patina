import {
  collection,
  doc,
  onSnapshot,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  writeBatch,
  type Firestore,
  type Timestamp,
} from 'firebase/firestore';

export const MAX_MEMBERS = 20;
export const MAX_SPACE_NAME = 80;

export interface Space {
  id: string;
  name: string;
  ownerUid: string;
  memberEmails: string[];
  /** Link sharing: anyone with the link can view, read-only. Off when missing. */
  shared: boolean;
  createdAt: Timestamp | null;
  updatedAt: Timestamp | null;
}

export type Result<T> = { ok: true; value: T } | { ok: false; error: string };

export function normalizeEmail(email: string): string {
  return email.trim().toLowerCase();
}

export function isValidEmail(email: string): boolean {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);
}

export function validateSpaceName(name: string): Result<string> {
  const trimmed = name.trim();
  if (!trimmed) return { ok: false, error: 'Enter a name.' };
  if (trimmed.length > MAX_SPACE_NAME) {
    return { ok: false, error: `Use ${MAX_SPACE_NAME} characters or fewer.` };
  }
  return { ok: true, value: trimmed };
}

export function addMember(members: string[], email: string): Result<string[]> {
  const normalized = normalizeEmail(email);
  if (!isValidEmail(normalized)) return { ok: false, error: 'Enter a valid email address.' };
  if (members.includes(normalized)) return { ok: false, error: 'That person is already a member.' };
  if (members.length >= MAX_MEMBERS) {
    return { ok: false, error: `A space can have at most ${MAX_MEMBERS} members.` };
  }
  return { ok: true, value: [...members, normalized] };
}

export function removeMember(members: string[], email: string, ownerEmail: string): Result<string[]> {
  const normalized = normalizeEmail(email);
  if (normalized === normalizeEmail(ownerEmail)) {
    return { ok: false, error: 'The owner cannot be removed.' };
  }
  return { ok: true, value: members.filter((m) => m !== normalized) };
}

const spacesCol = (db: Firestore) => collection(db, 'spaces');

/** Live list of spaces the user belongs to. Served from the local cache when offline. */
export function watchMySpaces(
  db: Firestore,
  email: string,
  onChange: (spaces: Space[]) => void,
  onError: (error: Error) => void,
): () => void {
  const q = query(spacesCol(db), where('memberEmails', 'array-contains', normalizeEmail(email)));
  return onSnapshot(
    q,
    (snap) => {
      const spaces = snap.docs.map((d) => {
        const data = d.data({ serverTimestamps: 'estimate' });
        return {
          id: d.id,
          name: data.name,
          ownerUid: data.ownerUid,
          memberEmails: data.memberEmails ?? [],
          shared: data.shared === true,
          createdAt: data.createdAt ?? null,
          updatedAt: data.updatedAt ?? null,
        } satisfies Space;
      });
      spaces.sort((a, b) => a.name.localeCompare(b.name));
      onChange(spaces);
    },
    onError,
  );
}

/**
 * Creates a space owned by the user. Returns the new id right away. The write is
 * queued locally, so this works offline. `done` settles when the server confirms.
 */
export function createSpace(
  db: Firestore,
  owner: { uid: string; email: string },
  name: string,
): { id: string; done: Promise<void> } {
  const ref = doc(spacesCol(db));
  const done = setDoc(ref, {
    name,
    ownerUid: owner.uid,
    memberEmails: [normalizeEmail(owner.email)],
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });
  return { id: ref.id, done };
}

const publicSpaceRef = (db: Firestore, spaceId: string) => doc(db, 'publicSpaces', spaceId);

/** Renames a space. A shared space's public name changes in the same batch. */
export function renameSpace(db: Firestore, space: Pick<Space, 'id' | 'shared'>, name: string): Promise<void> {
  const batch = writeBatch(db);
  batch.update(doc(spacesCol(db), space.id), { name, updatedAt: serverTimestamp() });
  if (space.shared) batch.set(publicSpaceRef(db, space.id), { name, updatedAt: serverTimestamp() });
  return batch.commit();
}

/**
 * Turns link sharing on or off. On: the space is marked shared and its name is published
 * in publicSpaces. Off: the public record is deleted, so the link stops working.
 */
export function setSharing(db: Firestore, space: Pick<Space, 'id' | 'name'>, shared: boolean): Promise<void> {
  const batch = writeBatch(db);
  batch.update(doc(spacesCol(db), space.id), { shared, updatedAt: serverTimestamp() });
  if (shared) batch.set(publicSpaceRef(db, space.id), { name: space.name, updatedAt: serverTimestamp() });
  else batch.delete(publicSpaceRef(db, space.id));
  return batch.commit();
}

/** The link that opens a shared space read-only. */
export function shareUrl(spaceId: string, origin = location.origin, base = import.meta.env.BASE_URL): string {
  return `${origin}${base.replace(/\/?$/, '/')}shared/${spaceId}`;
}

export type PublicSpace = { status: 'loading' } | { status: 'shared'; name: string } | { status: 'unavailable' };

/** Watches a shared space's public name. 'unavailable' covers both never shared and turned off. */
export function watchPublicSpace(db: Firestore, spaceId: string, onChange: (space: PublicSpace) => void): () => void {
  return onSnapshot(
    publicSpaceRef(db, spaceId),
    (snap) => onChange(snap.exists() ? { status: 'shared', name: snap.data().name } : { status: 'unavailable' }),
    () => onChange({ status: 'unavailable' }),
  );
}

export function setMembers(db: Firestore, spaceId: string, memberEmails: string[]): Promise<void> {
  return updateDoc(doc(spacesCol(db), spaceId), { memberEmails, updatedAt: serverTimestamp() });
}
