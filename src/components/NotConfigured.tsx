interface Props {
  missing: string[];
}

const SETUP_URL = 'https://github.com/kegdev/patina/blob/main/docs/setup.md';

export function NotConfigured({ missing }: Props) {
  return (
    <main className="screen">
      <h1>Patina is not configured</h1>
      <p>These environment variables are missing or still hold placeholder values:</p>
      <ul>
        {missing.map((name) => (
          <li key={name}>
            <code>{name}</code>
          </li>
        ))}
      </ul>
      <p>
        Copy <code>.env.example</code> to <code>.env</code>, fill in your Firebase project values,
        and restart the dev server. See the <a href={SETUP_URL}>setup guide</a>.
      </p>
    </main>
  );
}
