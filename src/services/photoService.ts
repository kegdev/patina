import {
  collection,
  doc,
  increment,
  onSnapshot,
  orderBy,
  query,
  serverTimestamp,
  updateDoc,
  writeBatch,
  type Firestore,
  type Timestamp,
} from 'firebase/firestore';
import type { CompressedPhoto } from '../photos/compress';

export const MAX_PHOTOS = 12;
export const MAX_CAPTION = 200;

export interface Photo {
  id: string;
  dataUrl: string;
  caption: string;
  width: number;
  height: number;
  createdBy: string;
  createdAt: Timestamp | null;
}

const spotRef = (db: Firestore, spaceId: string, spotId: string) => doc(db, 'spaces', spaceId, 'spots', spotId);
const photosCol = (db: Firestore, spaceId: string, spotId: string) => collection(spotRef(db, spaceId, spotId), 'photos');

export function watchPhotos(
  db: Firestore,
  spaceId: string,
  spotId: string,
  onChange: (photos: Photo[]) => void,
  onError: (error: Error) => void,
): () => void {
  return onSnapshot(
    query(photosCol(db, spaceId, spotId), orderBy('createdAt')),
    (snap) =>
      onChange(
        snap.docs.map((d) => {
          const x = d.data({ serverTimestamps: 'estimate' });
          return {
            id: d.id,
            dataUrl: x.dataUrl,
            caption: x.caption ?? '',
            width: x.width,
            height: x.height,
            createdBy: x.createdBy,
            createdAt: x.createdAt ?? null,
          } satisfies Photo;
        }),
      ),
    onError,
  );
}

/**
 * Adds a photo and bumps the spot's photoCount in one batch. The rules require the count to
 * change by exactly one, which also enforces the cap. Queued locally when offline.
 */
export function addPhoto(
  db: Firestore,
  spaceId: string,
  spotId: string,
  uid: string,
  photo: CompressedPhoto,
  caption = '',
): Promise<void> {
  const batch = writeBatch(db);
  const ref = doc(photosCol(db, spaceId, spotId));
  const data: Record<string, unknown> = {
    dataUrl: photo.dataUrl,
    width: photo.width,
    height: photo.height,
    createdBy: uid,
    createdAt: serverTimestamp(),
  };
  const trimmed = caption.trim().slice(0, MAX_CAPTION);
  if (trimmed) data.caption = trimmed;
  batch.set(ref, data);
  batch.update(spotRef(db, spaceId, spotId), { photoCount: increment(1), updatedAt: serverTimestamp() });
  return batch.commit();
}

export function setCaption(db: Firestore, spaceId: string, spotId: string, photoId: string, caption: string): Promise<void> {
  return updateDoc(doc(photosCol(db, spaceId, spotId), photoId), { caption: caption.trim().slice(0, MAX_CAPTION) });
}

export function deletePhoto(db: Firestore, spaceId: string, spotId: string, photoId: string): Promise<void> {
  const batch = writeBatch(db);
  batch.delete(doc(photosCol(db, spaceId, spotId), photoId));
  batch.update(spotRef(db, spaceId, spotId), { photoCount: increment(-1), updatedAt: serverTimestamp() });
  return batch.commit();
}
