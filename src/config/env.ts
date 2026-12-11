export interface FirebaseConfig {
  apiKey: string;
  authDomain: string;
  projectId: string;
  storageBucket: string;
  messagingSenderId: string;
  appId: string;
}

export interface AppConfig {
  firebase: FirebaseConfig;
  /** Browser key for Maps JavaScript API and Places API (New). */
  googleMapsApiKey: string;
  /** Map ID for vector maps and Advanced Markers. DEMO_MAP_ID works for development. */
  googleMapsMapId: string;
}

export type ConfigResult =
  | { ok: true; config: AppConfig }
  | { ok: false; missing: string[] };

const FIREBASE_VARS = {
  apiKey: 'VITE_FIREBASE_API_KEY',
  authDomain: 'VITE_FIREBASE_AUTH_DOMAIN',
  projectId: 'VITE_FIREBASE_PROJECT_ID',
  storageBucket: 'VITE_FIREBASE_STORAGE_BUCKET',
  messagingSenderId: 'VITE_FIREBASE_MESSAGING_SENDER_ID',
  appId: 'VITE_FIREBASE_APP_ID',
} as const;

const GOOGLE_KEY_VAR = 'VITE_GOOGLE_MAPS_API_KEY';
const DEFAULT_MAP_ID = 'DEMO_MAP_ID';

type Env = Record<string, string | undefined>;

/** A value is unset if it is empty or still the placeholder from .env.example. */
function clean(value: string | undefined): string | undefined {
  const v = value?.trim();
  if (!v || v.startsWith('your_') || v.startsWith('your-')) return undefined;
  return v;
}

export function readConfig(env: Env): ConfigResult {
  const firebase: Partial<FirebaseConfig> = {};
  const missing: string[] = [];

  for (const [field, name] of Object.entries(FIREBASE_VARS)) {
    const value = clean(env[name]);
    if (value) firebase[field as keyof FirebaseConfig] = value;
    else missing.push(name);
  }
  const googleMapsApiKey = clean(env[GOOGLE_KEY_VAR]);
  if (!googleMapsApiKey) missing.push(GOOGLE_KEY_VAR);

  if (missing.length > 0 || !googleMapsApiKey) return { ok: false, missing };

  return {
    ok: true,
    config: {
      firebase: firebase as FirebaseConfig,
      googleMapsApiKey,
      googleMapsMapId: clean(env.VITE_GOOGLE_MAPS_MAP_ID) ?? DEFAULT_MAP_ID,
    },
  };
}

export const configResult: ConfigResult = readConfig(import.meta.env as Env);
