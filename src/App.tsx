import { configResult } from './config/env';
import { NotConfigured } from './components/NotConfigured';

export function App() {
  if (!configResult.ok) {
    return <NotConfigured missing={configResult.missing} />;
  }

  return (
    <main className="screen">
      <h1>Patina</h1>
      <p>Setup is complete. The map and spots arrive in the next phases.</p>
    </main>
  );
}
