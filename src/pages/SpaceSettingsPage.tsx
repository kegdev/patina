import { useState, type FormEvent } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { useAuth } from '../auth/AuthContext';
import { useSpaces } from '../spaces/SpacesContext';
import { addMember, removeMember, renameSpace, setMembers, validateSpaceName } from '../services/spaceService';
import { deleteSpaceWithSpots } from '../services/spotService';
import { CreateSpaceForm } from './CreateSpaceForm';
import { record } from '../sync/syncStore';
import { InstallHelp } from '../pwa/InstallBanner';
import { ShareSettings } from '../components/ShareSettings';


export function SpaceSettingsPage() {
  const { spaceId } = useParams();
  const navigate = useNavigate();
  const { state, signOut } = useAuth();
  const { db, spaces, loading } = useSpaces();
  const space = spaces.find((s) => s.id === spaceId);

  const [name, setName] = useState<string | null>(null);
  const [newEmail, setNewEmail] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [deleting, setDeleting] = useState(false);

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
    record(renameSpace(db, space, result.value), 'the space name');
    setName(null);
  }

  function add(e: FormEvent) {
    e.preventDefault();
    if (!space) return;
    const result = addMember(space.memberEmails, newEmail);
    if (!result.ok) return setError(result.error);
    setError(null);
    record(setMembers(db, space.id, result.value), 'the new member');
    setNewEmail('');
  }

  function remove(email: string) {
    if (!space) return;
    if (!confirm(`Remove ${email} from ${space.name}?`)) return;
    const result = removeMember(space.memberEmails, email, ownerEmail);
    if (!result.ok) return setError(result.error);
    setError(null);
    record(setMembers(db, space.id, result.value), 'the member removal');
  }

  async function removeSpace() {
    if (!space) return;
    // Deleting needs the full list of spots and photos, which only the server has.
    if (!navigator.onLine) return setError('Deleting a space needs a connection.');
    const typed = prompt(`This deletes "${space.name}" and all its spots and photos for every member. Type the space name to confirm.`);
    if (typed === null) return;
    if (typed.trim() !== space.name) return setError('The name did not match. Nothing was deleted.');
    setError(null);
    setDeleting(true);
    try {
      await deleteSpaceWithSpots(db, space.id);
      navigate('/', { replace: true });
    } catch (err) {
      console.error('[patina] delete space failed', err);
      setError('Could not delete the space. Some spots may already be gone. Try again.');
      setDeleting(false);
    }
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

      <ShareSettings db={db} space={space} isOwner={isOwner} />

      <h2>Another space</h2>
      <CreateSpaceForm onCreated={() => navigate('/')} />

      <h2>App</h2>
      <InstallHelp />

      <h2>Account</h2>
      <p className="muted">Signed in as {state.email}</p>
      <button onClick={() => void signOut()}>Sign out</button>

      {isOwner && (
        <>
          <h2>Delete space</h2>
          <button className="danger" onClick={() => void removeSpace()} disabled={deleting}>
            {deleting ? 'Deleting...' : 'Delete this space'}
          </button>
        </>
      )}
    </main>
  );
}
