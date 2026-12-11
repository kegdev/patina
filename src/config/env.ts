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
  googleMapsApiKey?: string;
  tileUrl: string;
  tileAttribution: string;
}

export type ConfigResult =
  | { ok: true; config: AppConfig }
  | { ok: false; missing: string[] };

const REQUIRED = {
  apiKey: 'VITE_FIREBASE_API_KEY',
  authDomain: 'VITE_FIREBASE_AUTH_DOMAIN',
  projectId: 'VITE_FIREBASE_PROJECT_ID',
  storageBucket: 'VITE_FIREBASE_STORAGE_BUCKET',
  messagingSenderId: 'VITE_FIREBASE_MESSAGING_SENDER_ID',
  appId: 'VITE_FIREBASE_APP_ID',
} as const;

const DEFAULT_TILE_URL = 'https://tile.openstreetmap.org/{z}/{x}/{y}.png';
const DEFAULT_TILE_ATTRIBUTION =
  '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors';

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

  for (const [field, name] of Object.entries(REQUIRED)) {
    const value = clean(env[name]);
    if (value) firebase[field as keyof FirebaseConfig] = value;
    else missing.push(name);
  }

  if (missing.length > 0) return { ok: false, missing };

  return {
    ok: true,
    config: {
      firebase: firebase as FirebaseConfig,
      googleMapsApiKey: clean(env.VITE_GOOGLE_MAPS_API_KEY),
      tileUrl: clean(env.VITE_TILE_URL) ?? DEFAULT_TILE_URL,
      tileAttribution: clean(env.VITE_TILE_ATTRIBUTION) ?? DEFAULT_TILE_ATTRIBUTION,
    },
  };
}

export const configResult: ConfigResult = readConfig(import.meta.env as Env);
