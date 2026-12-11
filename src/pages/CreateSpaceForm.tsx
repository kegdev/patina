import { useState, type FormEvent } from 'react';
import { useAuth } from '../auth/AuthContext';
import { useSpaces } from '../spaces/SpacesContext';
import { createSpace, validateSpaceName } from '../services/spaceService';

export function CreateSpaceForm({ onCreated }: { onCreated?: (id: string) => void }) {
  const { state } = useAuth();
  const { db, setActiveId } = useSpaces();
  const [name, setName] = useState('');
  const [error, setError] = useState<string | null>(null);

  if (state.status !== 'signedIn') return null;
  const { user, email } = state;

  function submit(e: FormEvent) {
    e.preventDefault();
    const result = validateSpaceName(name);
    if (!result.ok) {
      setError(result.error);
      return;
    }
    // Don't await: the write is queued locally and confirmed when online.
    const { id, done } = createSpace(db, { uid: user.uid, email }, result.value);
    done.catch(() => setError('Could not save the space. Check your connection and try again.'));
    setActiveId(id);
    setName('');
    setError(null);
    onCreated?.(id);
  }

  return (
    <form onSubmit={submit} className="stack">
      <label htmlFor="space-name">Space name</label>
      <input
        id="space-name"
        value={name}
        onChange={(e) => setName(e.target.value)}
        placeholder="Our antiquing spots"
        maxLength={80}
      />
      <button className="primary" type="submit">
        Create space
      </button>
      {error && (
        <p className="error" role="alert">
          {error}
        </p>
      )}
    </form>
  );
}
