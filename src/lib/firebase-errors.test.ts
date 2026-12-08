import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
  buildFirestoreErrorInfo,
  handleFirestoreError,
  OperationType,
} from './firebase-errors.ts';

describe('firebase-errors structured diagnostics', () => {
  it('builds structured metadata for Error instances and unauthenticated callers', () => {
    const info = buildFirestoreErrorInfo(
      new Error('Missing or insufficient permissions'),
      OperationType.LIST,
      'tickets',
      null
    );

    assert.equal(info.error, 'Missing or insufficient permissions');
    assert.equal(info.operationType, OperationType.LIST);
    assert.equal(info.path, 'tickets');
    assert.equal(info.authInfo.userId, null);
    assert.deepEqual(info.authInfo.providerInfo, []);
  });

  it('normalizes non-Error values and partial Firebase user provider snapshots', () => {
    const info = buildFirestoreErrorInfo(
      'network-offline',
      OperationType.UPDATE,
      'tickets/CM-1048',
      {
        uid: 'usr-123',
        email: 'student@campus.edu',
        emailVerified: true,
        isAnonymous: false,
        providerData: [{ providerId: 'google.com', email: 'student@campus.edu' }, {}],
      }
    );

    assert.equal(info.error, 'network-offline');
    assert.equal(info.authInfo.userId, 'usr-123');
    assert.equal(info.authInfo.emailVerified, true);
    assert.deepEqual(info.authInfo.providerInfo, [
      { providerId: 'google.com', email: 'student@campus.edu' },
      { providerId: null, email: null },
    ]);
  });

  it('logs and throws JSON-encoded diagnostics from handleFirestoreError', () => {
    const originalError = console.error;
    let loggedArgs: unknown[] = [];
    console.error = (...args: unknown[]) => {
      loggedArgs = args;
    };

    try {
      assert.throws(
        () =>
          handleFirestoreError(
            new Error('Permission denied'),
            OperationType.CREATE,
            'tickets/CM-9999',
            null
          ),
        (err: unknown) => {
          assert.ok(err instanceof Error);
          const parsed = JSON.parse(err.message) as {
            error: string;
            operationType: string;
            path: string;
          };
          assert.equal(parsed.error, 'Permission denied');
          assert.equal(parsed.operationType, 'create');
          assert.equal(parsed.path, 'tickets/CM-9999');
          return true;
        }
      );
      assert.equal(loggedArgs[0], 'Firestore Error: ');
    } finally {
      console.error = originalError;
    }
  });
});
