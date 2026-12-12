import { useEffect, useRef, useState, type FormEvent } from 'react';
import { MAX_CAPTION, type Photo } from '../services/photoService';

interface Props {
  photos: Photo[];
  index: number;
  onIndex: (index: number) => void;
  onClose: () => void;
  /** Omit both for a read-only viewer. */
  onDelete?: (photo: Photo) => void;
  onCaption?: (photo: Photo, caption: string) => void;
}

/** Full-screen photo viewer with previous/next, swipe, caption editing and delete. */
export function PhotoViewer({ photos, index, onIndex, onClose, onDelete, onCaption }: Props) {
  const photo = photos[index];
  const [editing, setEditing] = useState(false);
  const [caption, setCaptionText] = useState(photo.caption);
  const touchX = useRef<number | null>(null);
  const closeButton = useRef<HTMLButtonElement>(null);

  const prev = () => index > 0 && onIndex(index - 1);
  const next = () => index < photos.length - 1 && onIndex(index + 1);

  useEffect(() => {
    setEditing(false);
    setCaptionText(photo.caption);
  }, [photo.id, photo.caption]);

  // Focus Close once, when the viewer opens. (Doing it every render steals focus from the
  // caption input on each keystroke.)
  useEffect(() => {
    closeButton.current?.focus();
  }, []);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.target as HTMLElement)?.tagName === 'INPUT') return;
      if (e.key === 'Escape') onClose();
      else if (e.key === 'ArrowLeft') prev();
      else if (e.key === 'ArrowRight') next();
    };
    window.addEventListener('keydown', onKey);
    const overflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      window.removeEventListener('keydown', onKey);
      document.body.style.overflow = overflow;
    };
  });

  function save(e: FormEvent) {
    e.preventDefault();
    onCaption?.(photo, caption);
    setEditing(false);
  }

  return (
    <div className="viewer" role="dialog" aria-modal="true" aria-label="Photo viewer">
      <div className="viewer-top">
        <span>
          {index + 1} / {photos.length}
        </span>
        <button ref={closeButton} type="button" className="link" onClick={onClose}>
          Close
        </button>
      </div>
      <div
        className="viewer-image"
        onTouchStart={(e) => (touchX.current = e.touches[0].clientX)}
        onTouchEnd={(e) => {
          if (touchX.current === null) return;
          const dx = e.changedTouches[0].clientX - touchX.current;
          touchX.current = null;
          if (dx > 50) prev();
          else if (dx < -50) next();
        }}
      >
        <img src={photo.dataUrl} alt={photo.caption} />
        {index > 0 && (
          <button type="button" className="viewer-nav left" onClick={prev} aria-label="Previous photo">
            ‹
          </button>
        )}
        {index < photos.length - 1 && (
          <button type="button" className="viewer-nav right" onClick={next} aria-label="Next photo">
            ›
          </button>
        )}
      </div>
      <div className="viewer-bottom stack">
        {editing ? (
          <form className="row" onSubmit={save}>
            <input
              aria-label="Caption"
              value={caption}
              onChange={(e) => setCaptionText(e.target.value)}
              maxLength={MAX_CAPTION}
              placeholder="What’s in this photo?"
              autoFocus
            />
            <button type="submit" className="primary">
              Save
            </button>
            <button type="button" onClick={() => setEditing(false)}>
              Cancel
            </button>
          </form>
        ) : (
          <div className="bar">
            <p className="caption">
              {photo.caption || (onCaption ? <span className="muted">No caption</span> : null)}
            </p>
            {(onCaption || onDelete) && (
              <div className="row">
                {onCaption && (
                  <button type="button" onClick={() => setEditing(true)}>
                    {photo.caption ? 'Edit caption' : 'Add caption'}
                  </button>
                )}
                {onDelete && (
                  <button type="button" className="danger" onClick={() => onDelete(photo)}>
                    Delete
                  </button>
                )}
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
