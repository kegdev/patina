import { Link } from 'react-router-dom';
import { useAuth } from '../auth/AuthContext';
import { useSpaces } from '../spaces/SpacesContext';
import { CreateSpaceForm } from './CreateSpaceForm';

export function HomePage() {
  const { state, signOut } = useAuth();
  const { loading, error, spaces, active, setActiveId } = useSpaces();
  const email = state.status === 'signedIn' ? state.email : '';

  return (
    <main className="screen">
      <header className="bar">
        <h1>Patina</h1>
        <button className="link" onClick={() => void signOut()}>
          Sign out
        </button>
      </header>
      <p className="muted">Signed in as {email}</p>

      {error && (
        <p className="error" role="alert">
          Could not load your spaces: {error}
        </p>
      )}

      {loading ? (
        <p>Loading spaces...</p>
      ) : !active ? (
        <section>
          <h2>Create your first space</h2>
          <p>A space is a shared set of spots. Add other people by their Google email.</p>
          <CreateSpaceForm />
        </section>
      ) : (
        <section className="stack">
          {spaces.length > 1 && (
            <>
              <label htmlFor="space-picker">Space</label>
              <select id="space-picker" value={active.id} onChange={(e) => setActiveId(e.target.value)}>
                {spaces.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.name}
                  </option>
                ))}
              </select>
            </>
          )}
          <h2>{active.name}</h2>
          <p className="muted">
            {active.memberEmails.length} {active.memberEmails.length === 1 ? 'member' : 'members'}
          </p>
          <Link to={`/spaces/${active.id}`}>Space settings and members</Link>
          <p className="placeholder">The map and spots arrive in phase 2.</p>
          <details>
            <summary>New space</summary>
            <CreateSpaceForm />
          </details>
        </section>
      )}
    </main>
  );
}
