import { getApps, initializeApp, type FirebaseApp } from 'firebase/app';
import { getAuth, GoogleAuthProvider, type Auth } from 'firebase/auth';
import { doc, getDocFromServer, getFirestore, type Firestore } from 'firebase/firestore';
import { getStorage, type FirebaseStorage } from 'firebase/storage';
import {
  resolveFirebaseConfig,
  type FirebaseAppletConfig,
  type FirebaseEnvSource,
} from './firebase-config';

// Optional provisioned applet config loaded via Vite glob so local builds work even without the file
let appletConfigModules: Record<string, { default?: FirebaseAppletConfig } & FirebaseAppletConfig> =
  {};
try {
  appletConfigModules = import.meta.glob<
    { default?: FirebaseAppletConfig } & FirebaseAppletConfig
  >('../../firebase-applet-config.json', { eager: true });
} catch {
  // Outside Vite (e.g. Node unit tests), import.meta.glob is not defined
}

const firstAppletModule = Object.values(appletConfigModules)[0];
const firstAppletConfig: FirebaseAppletConfig | null = firstAppletModule
  ? (firstAppletModule.default ?? firstAppletModule)
  : null;

const runtimeEnv: FirebaseEnvSource =
  typeof import.meta !== 'undefined' && import.meta.env
    ? (import.meta.env as unknown as FirebaseEnvSource)
    : {};

const resolution = resolveFirebaseConfig(runtimeEnv, firstAppletConfig);

/** Whether Firebase Auth, Firestore, and Storage are initialized with valid config. */
export const isFirebaseConfigured = resolution.isConfigured;

/** Active Firebase configuration source (`'env'`, `'applet'`, or `'demo'`). */
export const firebaseConfigSource = resolution.source;

/** Resolved client configuration (null when running in local demo fallback mode). */
export const firebaseConfig = resolution.config;

let app: FirebaseApp | null = null;
let auth: Auth | null = null;
let db: Firestore | null = null;
let storage: FirebaseStorage | null = null;
let googleProvider: GoogleAuthProvider | null = null;

if (resolution.isConfigured && resolution.config && typeof window !== 'undefined') {
  app =
    getApps().length > 0
      ? getApps()[0]
      : initializeApp({
          apiKey: resolution.config.apiKey,
          authDomain: resolution.config.authDomain,
          projectId: resolution.config.projectId,
          storageBucket: resolution.config.storageBucket,
          messagingSenderId: resolution.config.messagingSenderId,
          appId: resolution.config.appId,
        });

  auth = getAuth(app);
  db = resolution.config.firestoreDatabaseId
    ? getFirestore(app, resolution.config.firestoreDatabaseId)
    : getFirestore(app);
  storage = getStorage(app);
  googleProvider = new GoogleAuthProvider();
  googleProvider.setCustomParameters({ prompt: 'select_account' });

  console.info('[CampusMitra] Firebase initialized', {
    projectId: resolution.config.projectId,
    databaseId: resolution.config.firestoreDatabaseId ?? '(default)',
    source: resolution.source,
  });
}

/**
 * Verifies live Firestore connectivity at startup to detect offline state cleanly
 * without emitting uncaught console errors.
 */
async function testConnection(): Promise<void> {
  if (!db) return;
  try {
    await getDocFromServer(doc(db, 'meta', 'seed'));
  } catch (error) {
    if (error instanceof Error && error.message.includes('the client is offline')) {
      console.info('[CampusMitra] Firestore client is offline; using local session cache');
    }
  }
}

if (typeof window !== 'undefined' && db) {
  void testConnection();
}

export { app, auth, db, storage, googleProvider, testConnection };
