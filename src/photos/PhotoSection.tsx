import { useEffect, useRef, useState, type ChangeEvent } from 'react';
import type { Firestore } from 'firebase/firestore';
import { MAX_PHOTOS, addPhoto, deletePhoto, setCaption, watchPhotos, type Photo } from '../services/photoService';
import { compressPhoto } from './compress';
import { PhotoViewer } from './PhotoViewer';

interface Props {
  db: Firestore;
  spaceId: string;
  spotId: string;
  uid: string;
}

export function PhotoSection({ db, spaceId, spotId, uid }: Props) {
  const [photos, setPhotos] = useState<Photo[]>([]);
  const [loading, setLoading] = useState(true);
  const [progress, setProgress] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [viewing, setViewing] = useState<number | null>(null);
  const fileInput = useRef<HTMLInputElement>(null);

  useEffect(
    () =>
      watchPhotos(
        db,
        spaceId,
        spotId,
        (next) => {
          setPhotos(next);
          setLoading(false);
        },
        (err) => {
          setError(`Could not load photos: ${err.message}`);
          setLoading(false);
        },
      ),
    [db, spaceId, spotId],
  );

  const room = MAX_PHOTOS - photos.length;

  async function onFiles(e: ChangeEvent<HTMLInputElement>) {
    const files = [...(e.target.files ?? [])];
    e.target.value = ''; // allow picking the same file again
    if (files.length === 0) return;
    setError(null);
    const accepted = files.slice(0, room);
    const skipped = files.length - accepted.length;
    const failures: string[] = [];
    for (const [i, file] of accepted.entries()) {
      setProgress(`Adding photo ${i + 1} of ${accepted.length}...`);
      try {
        const compressed = await compressPhoto(file);
        // Not awaited: the write is queued locally and syncs when online.
        addPhoto(db, spaceId, spotId, uid, compressed).catch((err) => {
          console.error('[patina] saving photo failed', err);
          setError('A photo could not be saved. Check your connection and try again.');
        });
      } catch (err) {
        console.error('[patina] compressing photo failed', err);
        failures.push(`${file.name}: ${(err as Error).message}`);
      }
    }
    setProgress(null);
    const notes = [...failures];
    if (skipped > 0) notes.push(`${skipped} photo${skipped === 1 ? ' was' : 's were'} skipped. A spot can have ${MAX_PHOTOS} photos.`);
    if (notes.length) setError(notes.join(' '));
  }

  function remove(photo: Photo) {
    if (!confirm('Delete this photo?')) return;
    setViewing(null);
    deletePhoto(db, spaceId, spotId, photo.id).catch((err) => {
      console.error('[patina] deleting photo failed', err);
      setError('The photo could not be deleted. Try again.');
    });
  }

  function saveCaption(photo: Photo, caption: string) {
    setCaption(db, spaceId, spotId, photo.id, caption).catch((err) => {
      console.error('[patina] saving caption failed', err);
      setError('The caption could not be saved. Try again.');
    });
  }

  return (
    <section className="stack" aria-label="Photos">
      <div className="bar">
        <h2>Photos{photos.length > 0 ? ` (${photos.length})` : ''}</h2>
        {room > 0 && (
          <button type="button" onClick={() => fileInput.current?.click()} disabled={progress !== null}>
            {progress ? 'Adding...' : '+ Add photos'}
          </button>
        )}
      </div>
      <input ref={fileInput} type="file" accept="image/*" multiple hidden onChange={(e) => void onFiles(e)} aria-label="Choose photos" />
      {progress && <p className="muted">{progress}</p>}
      {error && (
        <p className="error" role="alert">
          {error}
        </p>
      )}
      {loading ? (
        <p className="muted">Loading photos...</p>
      ) : photos.length === 0 ? (
        <p className="muted">No photos yet.</p>
      ) : (
        <ul className="photo-grid">
          {photos.map((p, i) => (
            <li key={p.id}>
              <button type="button" onClick={() => setViewing(i)} aria-label={p.caption ? `Open photo: ${p.caption}` : `Open photo ${i + 1}`}>
                <img src={p.dataUrl} alt={p.caption} loading="lazy" width={p.width} height={p.height} />
              </button>
            </li>
          ))}
        </ul>
      )}
      {room <= 0 && <p className="muted">This spot has the maximum of {MAX_PHOTOS} photos.</p>}
      {viewing !== null && photos[viewing] && (
        <PhotoViewer
          photos={photos}
          index={viewing}
          onIndex={setViewing}
          onClose={() => setViewing(null)}
          onDelete={remove}
          onCaption={saveCaption}
        />
      )}
    </section>
  );
}
