import test from 'node:test';
import assert from 'node:assert/strict';
import { isValidFirebaseConfig, resolveFirebaseConfig } from './firebase-config';
import { buildFirestoreErrorInfo, OperationType } from './firebase-errors';

test('resolveFirebaseConfig falls back to demo mode when env and applet config are missing', () => {
  const result = resolveFirebaseConfig({}, null);
  assert.equal(result.isConfigured, false);
  assert.equal(result.source, 'demo');
  assert.equal(result.config, null);
});

test('resolveFirebaseConfig rejects placeholder env values and falls back to demo mode', () => {
  const result = resolveFirebaseConfig({
    VITE_FIREBASE_API_KEY: 'MY_FIREBASE_API_KEY',
    VITE_FIREBASE_AUTH_DOMAIN: 'my-project-id.firebaseapp.com',
    VITE_FIREBASE_PROJECT_ID: 'remixed-project-id',
    VITE_FIREBASE_STORAGE_BUCKET: 'my-project-id.firebasestorage.app',
    VITE_FIREBASE_MESSAGING_SENDER_ID: '000000000000',
    VITE_FIREBASE_APP_ID: '1:000000000000:web:000000000000',
  });

  assert.equal(result.isConfigured, false);
  assert.equal(result.source, 'demo');
  assert.equal(result.config, null);
});

test('resolveFirebaseConfig prefers valid VITE_FIREBASE_* env vars over applet config', () => {
  const result = resolveFirebaseConfig(
    {
      VITE_FIREBASE_API_KEY: 'test-env-api-key-1234567890',
      VITE_FIREBASE_AUTH_DOMAIN: 'campusmitra-prod.firebaseapp.com',
      VITE_FIREBASE_PROJECT_ID: 'campusmitra-prod',
      VITE_FIREBASE_APP_ID: '1:123456789:web:abcdef123456',
      VITE_FIREBASE_DATABASE_ID: 'campusmitra-db',
    },
    {
      apiKey: 'test-applet-fallback-key-999',
      authDomain: 'applet-project.firebaseapp.com',
      projectId: 'applet-project',
      appId: '1:999999999:web:ffffff999999',
    }
  );

  assert.equal(result.isConfigured, true);
  assert.equal(result.source, 'env');
  assert.deepEqual(result.config, {
    apiKey: 'test-env-api-key-1234567890',
    authDomain: 'campusmitra-prod.firebaseapp.com',
    projectId: 'campusmitra-prod',
    storageBucket: 'campusmitra-prod.firebasestorage.app',
    messagingSenderId: '',
    appId: '1:123456789:web:abcdef123456',
    firestoreDatabaseId: 'campusmitra-db',
  });
});

test('resolveFirebaseConfig reads VITE_FIREBASE_* env vars cleanly when applet config file is absent', () => {
  const result = resolveFirebaseConfig(
    {
      VITE_FIREBASE_API_KEY: 'test-ci-env-api-key-789012',
      VITE_FIREBASE_AUTH_DOMAIN: 'campusmitra-ci.firebaseapp.com',
      VITE_FIREBASE_PROJECT_ID: 'campusmitra-ci',
      VITE_FIREBASE_STORAGE_BUCKET: 'campusmitra-ci.firebasestorage.app',
      VITE_FIREBASE_MESSAGING_SENDER_ID: '555666777888',
      VITE_FIREBASE_APP_ID: '1:555666777888:web:112233445566',
    },
    undefined
  );

  assert.equal(result.isConfigured, true);
  assert.equal(result.source, 'env');
  assert.equal(result.config?.projectId, 'campusmitra-ci');
  assert.equal(result.config?.storageBucket, 'campusmitra-ci.firebasestorage.app');
  assert.equal(result.config?.messagingSenderId, '555666777888');
});

test('resolveFirebaseConfig rejects firebase-applet-config.example.json placeholders and falls back to demo mode', () => {
  const result = resolveFirebaseConfig(
    {},
    {
      projectId: 'YOUR_PROJECT_ID',
      appId: 'YOUR_APP_ID',
      apiKey: 'YOUR_FIREBASE_API_KEY',
      authDomain: 'YOUR_AUTH_DOMAIN',
      storageBucket: 'YOUR_STORAGE_BUCKET',
      messagingSenderId: 'YOUR_MESSAGING_SENDER_ID',
      firestoreDatabaseId: '',
    }
  );

  assert.equal(result.isConfigured, false);
  assert.equal(result.source, 'demo');
  assert.equal(result.config, null);
});

test('resolveFirebaseConfig falls back to provisioned applet config when env vars are absent', () => {
  const result = resolveFirebaseConfig(
    {},
    {
      apiKey: 'test-applet-fallback-key-999',
      authDomain: 'applet-project.firebaseapp.com',
      projectId: 'applet-project',
      storageBucket: 'applet-project.firebasestorage.app',
      messagingSenderId: '9876543210',
      appId: '1:9876543210:web:abc123def456',
      firestoreDatabaseId: 'ai-studio-campusmitra-db',
    }
  );

  assert.equal(result.isConfigured, true);
  assert.equal(result.source, 'applet');
  assert.equal(result.config?.projectId, 'applet-project');
  assert.equal(result.config?.firestoreDatabaseId, 'ai-studio-campusmitra-db');
});

test('resolveFirebaseConfig forces demo mode when VITE_FIREBASE_DEMO_MODE is true', () => {
  const result = resolveFirebaseConfig(
    {
      VITE_FIREBASE_DEMO_MODE: 'true',
      VITE_FIREBASE_API_KEY: 'test-env-api-key-1234567890',
      VITE_FIREBASE_AUTH_DOMAIN: 'campusmitra-prod.firebaseapp.com',
      VITE_FIREBASE_PROJECT_ID: 'campusmitra-prod',
      VITE_FIREBASE_APP_ID: '1:123456789:web:abcdef123456',
    },
    {
      apiKey: 'test-applet-fallback-key-999',
      authDomain: 'applet-project.firebaseapp.com',
      projectId: 'applet-project',
      appId: '1:999999999:web:ffffff999999',
    }
  );

  assert.equal(result.isConfigured, false);
  assert.equal(result.source, 'demo');
  assert.equal(result.config, null);
});

test('isValidFirebaseConfig requires apiKey, authDomain, projectId, and appId', () => {
  assert.equal(isValidFirebaseConfig(null), false);
  assert.equal(
    isValidFirebaseConfig({
      apiKey: 'test-valid-key-123',
      authDomain: 'campusmitra.firebaseapp.com',
      projectId: 'campusmitra',
    }),
    false
  );
  assert.equal(
    isValidFirebaseConfig({
      apiKey: 'test-valid-key-123',
      authDomain: 'campusmitra.firebaseapp.com',
      projectId: 'campusmitra',
      appId: '1:12345:web:abc',
    }),
    true
  );
});

test('buildFirestoreErrorInfo builds structured permission error diagnostics', () => {
  const info = buildFirestoreErrorInfo(
    new Error('Missing or insufficient permissions.'),
    OperationType.CREATE,
    'tickets/CM-9001',
    {
      uid: 'uid-student-42',
      email: 'student@campus.edu',
      emailVerified: true,
      isAnonymous: false,
      tenantId: null,
      providerData: [{ providerId: 'google.com', email: 'student@campus.edu' }],
    }
  );

  assert.equal(info.error, 'Missing or insufficient permissions.');
  assert.equal(info.operationType, OperationType.CREATE);
  assert.equal(info.path, 'tickets/CM-9001');
  assert.equal(info.authInfo.userId, 'uid-student-42');
  assert.equal(info.authInfo.email, 'student@campus.edu');
  assert.deepEqual(info.authInfo.providerInfo, [
    { providerId: 'google.com', email: 'student@campus.edu' },
  ]);
});
