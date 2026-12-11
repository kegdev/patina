import { initializeApp, type FirebaseApp } from 'firebase/app';
import { getAuth, type Auth } from 'firebase/auth';
import {
  initializeFirestore,
  persistentLocalCache,
  persistentMultipleTabManager,
  type Firestore,
} from 'firebase/firestore';
import type { FirebaseConfig } from '../config/env';

export interface FirebaseServices {
  app: FirebaseApp;
  auth: Auth;
  db: Firestore;
}

let services: FirebaseServices | undefined;

/** Initializes Firebase once. Firestore keeps a persistent local cache so reads and writes work offline. */
export function getFirebase(config: FirebaseConfig): FirebaseServices {
  if (!services) {
    const app = initializeApp(config);
    const auth = getAuth(app);
    const db = initializeFirestore(app, {
      localCache: persistentLocalCache({ tabManager: persistentMultipleTabManager() }),
    });
    services = { app, auth, db };
  }
  return services;
}
