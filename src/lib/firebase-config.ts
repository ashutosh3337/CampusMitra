/**
 * Pure, Node-testable Firebase configuration resolution for CampusMitra.
 * Supports `VITE_FIREBASE_*` environment variables, optional provisioned applet config,
 * and a safe fallback demo mode when credentials are absent or placeholder values.
 */

export interface FirebaseResolvedConfig {
  apiKey: string;
  authDomain: string;
  projectId: string;
  storageBucket: string;
  messagingSenderId: string;
  appId: string;
  firestoreDatabaseId?: string;
}

export interface FirebaseEnvSource {
  VITE_FIREBASE_API_KEY?: string;
  VITE_FIREBASE_AUTH_DOMAIN?: string;
  VITE_FIREBASE_PROJECT_ID?: string;
  VITE_FIREBASE_STORAGE_BUCKET?: string;
  VITE_FIREBASE_MESSAGING_SENDER_ID?: string;
  VITE_FIREBASE_APP_ID?: string;
  VITE_FIREBASE_DATABASE_ID?: string;
  VITE_FIREBASE_DEMO_MODE?: string;
}

export interface FirebaseAppletConfig {
  apiKey?: string;
  authDomain?: string;
  projectId?: string;
  storageBucket?: string;
  messagingSenderId?: string;
  appId?: string;
  firestoreDatabaseId?: string;
}

export interface FirebaseConfigResolution {
  isConfigured: boolean;
  source: 'env' | 'applet' | 'demo';
  config: FirebaseResolvedConfig | null;
}

const PLACEHOLDER_PATTERNS = [
  /^MY_/i,
  /^my-project/i,
  /^remixed-project-id$/i,
  /^0+$/,
  /^1:0+:web:0+$/,
  /^your[-_]/i,
  /^placeholder/i,
];

function cleanValue(value: string | undefined): string {
  if (typeof value !== 'string') return '';
  const trimmed = value.trim();
  if (!trimmed) return '';
  if (PLACEHOLDER_PATTERNS.some((pattern) => pattern.test(trimmed))) {
    return '';
  }
  return trimmed;
}

/**
 * Validates that all required Firebase Web SDK fields are populated and non-placeholder.
 */
export function isValidFirebaseConfig(
  candidate: Partial<FirebaseResolvedConfig> | null | undefined
): candidate is FirebaseResolvedConfig {
  if (!candidate) return false;
  return Boolean(
    cleanValue(candidate.apiKey) &&
      cleanValue(candidate.authDomain) &&
      cleanValue(candidate.projectId) &&
      cleanValue(candidate.appId)
  );
}

/**
 * Resolves Firebase configuration with strict precedence:
 * 1. Explicit demo override (`VITE_FIREBASE_DEMO_MODE === "true"`) -> demo mode
 * 2. Complete `VITE_FIREBASE_*` environment variables -> env mode (primary path in GitHub/CI builds)
 * 3. Optional local gitignored `firebase-applet-config.json` (when present & non-placeholder) -> applet mode
 * 4. Otherwise -> safe local demo mode (`isConfigured: false`)
 */
export function resolveFirebaseConfig(
  env: FirebaseEnvSource = {},
  appletConfig?: FirebaseAppletConfig | null
): FirebaseConfigResolution {
  if (cleanValue(env.VITE_FIREBASE_DEMO_MODE).toLowerCase() === 'true') {
    return { isConfigured: false, source: 'demo', config: null };
  }

  const fromEnv: Partial<FirebaseResolvedConfig> = {
    apiKey: cleanValue(env.VITE_FIREBASE_API_KEY),
    authDomain: cleanValue(env.VITE_FIREBASE_AUTH_DOMAIN),
    projectId: cleanValue(env.VITE_FIREBASE_PROJECT_ID),
    storageBucket: cleanValue(env.VITE_FIREBASE_STORAGE_BUCKET),
    messagingSenderId: cleanValue(env.VITE_FIREBASE_MESSAGING_SENDER_ID),
    appId: cleanValue(env.VITE_FIREBASE_APP_ID),
    firestoreDatabaseId: cleanValue(env.VITE_FIREBASE_DATABASE_ID) || undefined,
  };

  if (isValidFirebaseConfig(fromEnv)) {
    return {
      isConfigured: true,
      source: 'env',
      config: {
        apiKey: fromEnv.apiKey,
        authDomain: fromEnv.authDomain,
        projectId: fromEnv.projectId,
        storageBucket: fromEnv.storageBucket || `${fromEnv.projectId}.firebasestorage.app`,
        messagingSenderId: fromEnv.messagingSenderId || '',
        appId: fromEnv.appId,
        firestoreDatabaseId: fromEnv.firestoreDatabaseId,
      },
    };
  }

  if (appletConfig) {
    const fromApplet: Partial<FirebaseResolvedConfig> = {
      apiKey: cleanValue(appletConfig.apiKey),
      authDomain: cleanValue(appletConfig.authDomain),
      projectId: cleanValue(appletConfig.projectId),
      storageBucket: cleanValue(appletConfig.storageBucket),
      messagingSenderId: cleanValue(appletConfig.messagingSenderId),
      appId: cleanValue(appletConfig.appId),
      firestoreDatabaseId: cleanValue(appletConfig.firestoreDatabaseId) || undefined,
    };

    if (isValidFirebaseConfig(fromApplet)) {
      return {
        isConfigured: true,
        source: 'applet',
        config: {
          apiKey: fromApplet.apiKey,
          authDomain: fromApplet.authDomain,
          projectId: fromApplet.projectId,
          storageBucket: fromApplet.storageBucket || `${fromApplet.projectId}.firebasestorage.app`,
          messagingSenderId: fromApplet.messagingSenderId || '',
          appId: fromApplet.appId,
          firestoreDatabaseId: fromApplet.firestoreDatabaseId,
        },
      };
    }
  }

  return { isConfigured: false, source: 'demo', config: null };
}
