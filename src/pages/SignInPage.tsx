import { useAuth } from '../auth/AuthContext';

export function SignInPage() {
  const { signIn, error } = useAuth();
  return (
    <main className="screen center">
      <h1>Patina</h1>
      <p>Save antique malls, estate sales and flea markets, with notes and photos.</p>
      <button className="primary" onClick={() => void signIn()}>
        Sign in with Google
      </button>
      {error && (
        <p className="error" role="alert">
          {error}
        </p>
      )}
    </main>
  );
}
