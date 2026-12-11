import {
  collection,
  doc,
  onSnapshot,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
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

export function renameSpace(db: Firestore, spaceId: string, name: string): Promise<void> {
  return updateDoc(doc(spacesCol(db), spaceId), { name, updatedAt: serverTimestamp() });
}

export function setMembers(db: Firestore, spaceId: string, memberEmails: string[]): Promise<void> {
  return updateDoc(doc(spacesCol(db), spaceId), { memberEmails, updatedAt: serverTimestamp() });
}
