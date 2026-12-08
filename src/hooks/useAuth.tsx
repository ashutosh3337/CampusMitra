import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import {
  createUserWithEmailAndPassword,
  onAuthStateChanged,
  signInWithEmailAndPassword,
  signInWithPopup,
  signOut,
  updateProfile,
  type User as FirebaseUser,
} from 'firebase/auth';
import { doc, getDoc, serverTimestamp, setDoc, Timestamp } from 'firebase/firestore';
import type { SignupFormValues, User, UserRole } from '../types';
import { DEMO_USERS } from '../lib/seed-data';
import { sanitizeText } from '../lib/sanitize';
import { auth, db, googleProvider, isFirebaseConfigured } from '../lib/firebase';
import { buildFirestoreErrorInfo, OperationType } from '../lib/firebase-errors';

export interface AuthActionResult {
  ok: boolean;
  user?: User;
  error?: string;
}

/** Context contract for role-aware authentication and workspace persona switching. */
export interface AuthContextValue {
  user: User;
  isAuthenticated: boolean;
  authReady: boolean;
  isFirebaseUser: boolean;
  firebaseEnabled: boolean;
  loginWithEmail: (
    email: string,
    password?: string,
    roleHint?: UserRole
  ) => Promise<AuthActionResult>;
  loginWithGoogle: () => Promise<AuthActionResult>;
  loginAsDemo: (role: UserRole) => User;
  signup: (values: SignupFormValues) => Promise<AuthActionResult>;
  switchRole: (role: UserRole) => void;
  logout: () => Promise<void>;
}

const STORAGE_KEY = 'campusmitra-user';
const BOOTSTRAPPED_ADMIN_EMAIL = 'ashutoshmathpati5@gmail.com';

const AuthContext = createContext<AuthContextValue | null>(null);

function loadStoredUser(): { user: User; isAuthenticated: boolean } {
  if (typeof window === 'undefined') {
    return { user: DEMO_USERS.student, isAuthenticated: true };
  }
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as User;
      if (parsed && parsed.email && parsed.role) {
        return { user: parsed, isAuthenticated: true };
      }
    }
  } catch {
    // Fallback to default student demo profile
  }
  return { user: DEMO_USERS.student, isAuthenticated: true };
}

function toIsoDate(value: unknown): string {
  if (value instanceof Timestamp) return value.toDate().toISOString();
  if (typeof value === 'string' && value.trim()) return value;
  return new Date().toISOString();
}

function formatFirebaseAuthError(error: unknown): string {
  const code =
    typeof error === 'object' && error !== null && 'code' in error
      ? String((error as { code?: unknown }).code)
      : '';
  switch (code) {
    case 'auth/invalid-credential':
    case 'auth/wrong-password':
    case 'auth/user-not-found':
      return 'Invalid email or password. Please check your credentials and try again.';
    case 'auth/email-already-in-use':
      return 'An account with this email already exists. Try signing in instead.';
    case 'auth/weak-password':
      return 'Password is too weak. Use at least 8 characters with letters and numbers.';
    case 'auth/popup-closed-by-user':
      return 'Google sign-in popup was closed before completing authentication.';
    case 'auth/popup-blocked':
      return 'Sign-in popup was blocked by your browser. Please allow popups and try again.';
    case 'auth/too-many-requests':
      return 'Too many attempts. Please wait a moment and try again.';
    default:
      return 'Authentication could not be completed. Please try again or use quick role preview.';
  }
}

function isProviderDisabledError(error: unknown): boolean {
  const code =
    typeof error === 'object' && error !== null && 'code' in error
      ? String((error as { code?: unknown }).code)
      : '';
  return (
    code === 'auth/operation-not-allowed' ||
    code === 'auth/configuration-not-found' ||
    code === 'auth/admin-restricted-operation'
  );
}

/**
 * Resolves a Firebase Auth user into a role-aware CampusMitra {@link User} profile,
 * reading `/users/{uid}` and `/admins/{uid}` from Cloud Firestore with strict RBAC defaults.
 */
async function syncFirebaseUserProfile(
  fbUser: FirebaseUser,
  signupFallback?: Pick<SignupFormValues, 'fullName' | 'campusId'>
): Promise<User> {
  const safeEmail = sanitizeText(fbUser.email ?? '', 120).toLowerCase() || 'student@campus.edu';
  const defaultName =
    sanitizeText(signupFallback?.fullName ?? fbUser.displayName ?? '', 80) ||
    sanitizeText(
      safeEmail
        .split('@')[0]
        .replace(/[._-]+/g, ' ')
        .replace(/\b\w/g, (ch) => ch.toUpperCase()),
      80
    ) ||
    'Campus Member';
  const defaultCampusId =
    sanitizeText(signupFallback?.campusId ?? '', 24).toUpperCase() ||
    `CM-${fbUser.uid.slice(0, 6).toUpperCase()}`;

  const isBootstrappedAdmin =
    fbUser.emailVerified && safeEmail === BOOTSTRAPPED_ADMIN_EMAIL;

  if (!db) {
    return {
      id: fbUser.uid,
      fullName: defaultName,
      email: safeEmail,
      campusId: defaultCampusId,
      role: isBootstrappedAdmin ? 'admin' : 'student',
      department: isBootstrappedAdmin ? 'Campus Facilities & Operations' : 'Engineering & Sciences',
      hostelOrOffice: isBootstrappedAdmin
        ? 'Operations Center, Admin Block'
        : 'Campus Residential Wing',
      createdAt: new Date().toISOString(),
    };
  }

  let hasAdminGrant = isBootstrappedAdmin;
  if (!hasAdminGrant) {
    try {
      const adminSnap = await getDoc(doc(db, 'admins', fbUser.uid));
      hasAdminGrant = adminSnap.exists();
    } catch {
      // Non-admin read denial or offline state is expected; fall back to profile role
    }
  }

  const profileRef = doc(db, 'users', fbUser.uid);
  try {
    const snap = await getDoc(profileRef);
    if (snap.exists()) {
      const data = snap.data();
      const storedRole = data.role as UserRole | undefined;
      const role: UserRole = hasAdminGrant
        ? 'admin'
        : storedRole === 'staff' || storedRole === 'admin'
        ? storedRole
        : 'student';

      return {
        id: fbUser.uid,
        fullName: sanitizeText(String(data.fullName ?? defaultName), 80),
        email: sanitizeText(String(data.email ?? safeEmail), 120).toLowerCase(),
        campusId: sanitizeText(String(data.campusId ?? defaultCampusId), 24).toUpperCase(),
        role,
        departmentId: typeof data.departmentId === 'string' ? data.departmentId : undefined,
        department:
          typeof data.department === 'string'
            ? data.department
            : role === 'admin'
            ? 'Campus Facilities & Operations'
            : 'Engineering & Sciences',
        hostelOrOffice:
          typeof data.hostelOrOffice === 'string'
            ? data.hostelOrOffice
            : 'Campus Residential Wing',
        createdAt: toIsoDate(data.createdAt),
      };
    }

    const assignedRole: UserRole = hasAdminGrant ? 'admin' : 'student';
    const profilePayload: Record<string, unknown> = {
      id: fbUser.uid,
      fullName: defaultName,
      email: safeEmail,
      campusId: defaultCampusId,
      role: assignedRole,
      department:
        assignedRole === 'admin' ? 'Campus Facilities & Operations' : 'Engineering & Sciences',
      hostelOrOffice:
        assignedRole === 'admin' ? 'Operations Center, Admin Block' : 'Campus Residential Wing',
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    };

    if (fbUser.emailVerified) {
      await setDoc(profileRef, profilePayload);
    }

    return {
      id: fbUser.uid,
      fullName: defaultName,
      email: safeEmail,
      campusId: defaultCampusId,
      role: assignedRole,
      department: String(profilePayload.department),
      hostelOrOffice: String(profilePayload.hostelOrOffice),
      createdAt: new Date().toISOString(),
    };
  } catch (error) {
    console.error(
      'Firestore Error: ',
      JSON.stringify(buildFirestoreErrorInfo(error, OperationType.GET, `users/${fbUser.uid}`, fbUser))
    );
    return {
      id: fbUser.uid,
      fullName: defaultName,
      email: safeEmail,
      campusId: defaultCampusId,
      role: hasAdminGrant ? 'admin' : 'student',
      department: hasAdminGrant ? 'Campus Facilities & Operations' : 'Engineering & Sciences',
      hostelOrOffice: hasAdminGrant ? 'Operations Center, Admin Block' : 'Campus Residential Wing',
      createdAt: new Date().toISOString(),
    };
  }
}

/**
 * Manages the active campus user profile and role persona (`student`, `staff`, `admin`)
 * backed by Firebase Authentication & Cloud Firestore when configured, with seamless
 * local demo fallback for previews and automated tests.
 */
export function AuthProvider({ children }: { children: React.ReactNode }) {
  const initial = loadStoredUser();
  const [user, setUser] = useState<User>(initial.user);
  const [isAuthenticated, setIsAuthenticated] = useState<boolean>(initial.isAuthenticated);
  const [isFirebaseUser, setIsFirebaseUser] = useState<boolean>(false);
  const [authReady, setAuthReady] = useState<boolean>(!isFirebaseConfigured);

  const persist = useCallback((nextUser: User | null) => {
    try {
      if (nextUser) {
        window.localStorage.setItem(STORAGE_KEY, JSON.stringify(nextUser));
      } else {
        window.localStorage.removeItem(STORAGE_KEY);
      }
    } catch {
      // Ignore storage errors
    }
  }, []);

  useEffect(() => {
    if (!auth) {
      setAuthReady(true);
      return;
    }

    const unsubscribe = onAuthStateChanged(auth, async (fbUser) => {
      if (fbUser) {
        const hydrated = await syncFirebaseUserProfile(fbUser);
        setUser(hydrated);
        setIsAuthenticated(true);
        setIsFirebaseUser(true);
        persist(hydrated);
      } else {
        setIsFirebaseUser(false);
      }
      setAuthReady(true);
    });

    return unsubscribe;
  }, [persist]);

  const buildLocalEmailUser = useCallback((email: string, roleHint?: UserRole): User => {
    const normalized = sanitizeText(email, 120).toLowerCase();
    let resolvedRole: UserRole = roleHint ?? 'student';
    if (!roleHint) {
      if (normalized.includes('admin') || normalized.includes('facilities')) {
        resolvedRole = 'admin';
      } else if (normalized.includes('staff') || normalized.includes('tech')) {
        resolvedRole = 'staff';
      }
    }

    const base = DEMO_USERS[resolvedRole];
    const nameFromEmail = sanitizeText(
      normalized
        .split('@')[0]
        .replace(/[._-]+/g, ' ')
        .replace(/\b\w/g, (ch) => ch.toUpperCase()),
      80
    );

    return {
      ...base,
      email: normalized,
      fullName: normalized === base.email ? base.fullName : nameFromEmail || base.fullName,
    };
  }, []);

  const loginWithEmail = useCallback(
    async (
      email: string,
      password?: string,
      roleHint?: UserRole
    ): Promise<AuthActionResult> => {
      const normalized = sanitizeText(email, 120).toLowerCase();

      if (auth && password) {
        try {
          const credential = await signInWithEmailAndPassword(auth, normalized, password);
          const hydrated = await syncFirebaseUserProfile(credential.user);
          setUser(hydrated);
          setIsAuthenticated(true);
          setIsFirebaseUser(true);
          persist(hydrated);
          return { ok: true, user: hydrated };
        } catch (error) {
          if (!isProviderDisabledError(error)) {
            return { ok: false, error: formatFirebaseAuthError(error) };
          }
          // Email/Password provider is not enabled yet in Firebase Console — fall back cleanly
        }
      }

      const signedInUser = buildLocalEmailUser(normalized, roleHint);
      setUser(signedInUser);
      setIsAuthenticated(true);
      setIsFirebaseUser(false);
      persist(signedInUser);
      return { ok: true, user: signedInUser };
    },
    [buildLocalEmailUser, persist]
  );

  const loginWithGoogle = useCallback(async (): Promise<AuthActionResult> => {
    if (!auth || !googleProvider) {
      const demo = DEMO_USERS.student;
      setUser(demo);
      setIsAuthenticated(true);
      setIsFirebaseUser(false);
      persist(demo);
      return { ok: true, user: demo };
    }

    try {
      const credential = await signInWithPopup(auth, googleProvider);
      const hydrated = await syncFirebaseUserProfile(credential.user);
      setUser(hydrated);
      setIsAuthenticated(true);
      setIsFirebaseUser(true);
      persist(hydrated);
      return { ok: true, user: hydrated };
    } catch (error) {
      return { ok: false, error: formatFirebaseAuthError(error) };
    }
  }, [persist]);

  const loginAsDemo = useCallback(
    (role: UserRole): User => {
      const demo = DEMO_USERS[role];
      setUser(demo);
      setIsAuthenticated(true);
      setIsFirebaseUser(false);
      persist(demo);
      console.info('[CampusMitra] Role switched', {
        role: demo.role,
        userId: demo.id,
        name: demo.fullName,
        department: demo.department,
      });
      return demo;
    },
    [persist]
  );

  const signup = useCallback(
    async (values: SignupFormValues): Promise<AuthActionResult> => {
      const cleanName = sanitizeText(values.fullName, 80);
      const cleanEmail = sanitizeText(values.email, 120).toLowerCase();
      const cleanCampusId = sanitizeText(values.campusId, 24).toUpperCase();

      if (auth && values.password) {
        try {
          const credential = await createUserWithEmailAndPassword(auth, cleanEmail, values.password);
          if (cleanName) {
            await updateProfile(credential.user, { displayName: cleanName });
          }
          const hydrated = await syncFirebaseUserProfile(credential.user, {
            fullName: cleanName,
            campusId: cleanCampusId,
          });
          setUser(hydrated);
          setIsAuthenticated(true);
          setIsFirebaseUser(true);
          persist(hydrated);
          return { ok: true, user: hydrated };
        } catch (error) {
          if (!isProviderDisabledError(error)) {
            return { ok: false, error: formatFirebaseAuthError(error) };
          }
        }
      }

      const newUser: User = {
        id: `usr-${Date.now()}`,
        fullName: cleanName,
        email: cleanEmail,
        campusId: cleanCampusId,
        role: values.role,
        departmentId: values.role === 'staff' ? 'dept-it' : undefined,
        department:
          values.role === 'admin'
            ? 'Campus Facilities & Operations'
            : values.role === 'staff'
            ? 'IT & Network Operations'
            : 'Engineering & Sciences',
        hostelOrOffice:
          values.role === 'student'
            ? 'Campus Residential Wing'
            : values.role === 'staff'
            ? 'Department Operations Desk'
            : 'Operations Center, Admin Block',
        createdAt: new Date().toISOString(),
      };
      setUser(newUser);
      setIsAuthenticated(true);
      setIsFirebaseUser(false);
      persist(newUser);
      return { ok: true, user: newUser };
    },
    [persist]
  );

  const switchRole = useCallback(
    (role: UserRole) => {
      const target = DEMO_USERS[role];
      setUser(target);
      setIsAuthenticated(true);
      setIsFirebaseUser(false);
      persist(target);
      console.info('[CampusMitra] Role switched', {
        role: target.role,
        userId: target.id,
        name: target.fullName,
        department: target.department,
      });
    },
    [persist]
  );

  const logout = useCallback(async () => {
    if (auth?.currentUser) {
      try {
        await signOut(auth);
      } catch {
        // Proceed with local session reset even if network signOut fails
      }
    }
    setIsAuthenticated(true);
    setIsFirebaseUser(false);
    setUser(DEMO_USERS.student);
    persist(DEMO_USERS.student);
  }, [persist]);

  return (
    <AuthContext.Provider
      value={{
        user,
        isAuthenticated,
        authReady,
        isFirebaseUser,
        firebaseEnabled: isFirebaseConfigured,
        loginWithEmail,
        loginWithGoogle,
        loginAsDemo,
        signup,
        switchRole,
        logout,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

/**
 * Returns the active campus user session, Firebase auth status, and role-switching helpers.
 */
export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error('useAuth must be used within AuthProvider');
  }
  return ctx;
}
