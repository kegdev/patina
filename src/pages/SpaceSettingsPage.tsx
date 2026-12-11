import { useState, type FormEvent } from 'react';
import { Link, useParams } from 'react-router-dom';
import { useAuth } from '../auth/AuthContext';
import { useSpaces } from '../spaces/SpacesContext';
import { addMember, removeMember, renameSpace, setMembers, validateSpaceName } from '../services/spaceService';

const SAVE_FAILED = 'Could not save. Check your connection and try again.';

export function SpaceSettingsPage() {
  const { spaceId } = useParams();
  const { state } = useAuth();
  const { db, spaces, loading } = useSpaces();
  const space = spaces.find((s) => s.id === spaceId);

  const [name, setName] = useState<string | null>(null);
  const [newEmail, setNewEmail] = useState('');
  const [error, setError] = useState<string | null>(null);

  if (state.status !== 'signedIn') return null;
  if (loading) return <main className="screen">Loading...</main>;
  if (!space) {
    return (
      <main className="screen">
        <p>This space was not found, or you are not a member.</p>
        <Link to="/">Back</Link>
      </main>
    );
  }

  const isOwner = space.ownerUid === state.user.uid;
  const ownerEmail = isOwner ? state.email : '';

  function saveName(e: FormEvent) {
    e.preventDefault();
    if (!space) return;
    const result = validateSpaceName(name ?? space.name);
    if (!result.ok) return setError(result.error);
    setError(null);
    renameSpace(db, space.id, result.value).catch(() => setError(SAVE_FAILED));
    setName(null);
  }

  function add(e: FormEvent) {
    e.preventDefault();
    if (!space) return;
    const result = addMember(space.memberEmails, newEmail);
    if (!result.ok) return setError(result.error);
    setError(null);
    setMembers(db, space.id, result.value).catch(() => setError(SAVE_FAILED));
    setNewEmail('');
  }

  function remove(email: string) {
    if (!space) return;
    if (!confirm(`Remove ${email} from ${space.name}?`)) return;
    const result = removeMember(space.memberEmails, email, ownerEmail);
    if (!result.ok) return setError(result.error);
    setError(null);
    setMembers(db, space.id, result.value).catch(() => setError(SAVE_FAILED));
  }

  return (
    <main className="screen stack">
      <Link to="/">&larr; Back</Link>
      <h1>{space.name}</h1>

      {isOwner && (
        <form onSubmit={saveName} className="stack">
          <label htmlFor="rename">Name</label>
          <input id="rename" value={name ?? space.name} onChange={(e) => setName(e.target.value)} maxLength={80} />
          <button type="submit" disabled={name === null || name.trim() === space.name}>
            Save name
          </button>
        </form>
      )}

      <h2>Members</h2>
      <ul className="members">
        {space.memberEmails.map((m) => (
          <li key={m}>
            <span>
              {m}
              {m === ownerEmail && <span className="muted"> (owner)</span>}
            </span>
            {isOwner && m !== ownerEmail && (
              <button className="link danger" onClick={() => remove(m)} aria-label={`Remove ${m}`}>
                Remove
              </button>
            )}
          </li>
        ))}
      </ul>

      {isOwner ? (
        <form onSubmit={add} className="stack">
          <label htmlFor="new-member">Add someone by Google email</label>
          <input
            id="new-member"
            type="email"
            inputMode="email"
            autoComplete="off"
            value={newEmail}
            onChange={(e) => setNewEmail(e.target.value)}
            placeholder="name@gmail.com"
          />
          <button className="primary" type="submit">
            Add member
          </button>
        </form>
      ) : (
        <p className="muted">Only the owner can change members.</p>
      )}

      {error && (
        <p className="error" role="alert">
          {error}
        </p>
      )}
    </main>
  );
}
