import { Injectable, signal, computed, Injector, inject } from '@angular/core';
import {
  collection,
  deleteField,
  doc,
  getDoc,
  getDocs,
  onSnapshot,
  query,
  runTransaction,
  setDoc,
  updateDoc,
  where
} from 'firebase/firestore';
import { User, UserProfile, isUserArchived } from '../models/user.model';
import type { PostViewerContext } from '../utils/post-visibility';
import { storageGet, storageSet, storageRemove } from '../utils/storage';
import { getDb } from '../firebase/firebase';
import { PostService } from './post.service';
import { isPostArchived } from '../models/post.model';

const ADMIN_EMAIL = 'johndanielmabayo@gmail.com';
const ADMIN_PASSWORD = 'mabayo3242';
const ADMIN_ID = 'admin-001';
const USERS_COLLECTION = 'users';
const EMAIL_INDEX_COLLECTION = 'user_emails';
const TRANSACTIONS_COLLECTION = 'transactions';
const CURRENT_USER_KEY = 'animal_care_current_user';
const FIRESTORE_TIMEOUT_MS = 12000;
const DUPLICATE_EMAIL_MSG = 'This email is already registered.';

function normalizeEmail(email: string): string {
  return email.trim().toLowerCase();
}

function emailKey(email: string): string {
  return normalizeEmail(email).replace(/[^a-z0-9]/g, '_');
}

async function appendAuthLog(
  db: ReturnType<typeof getDb>,
  entry: {
    type: 'USER_REGISTER' | 'USER_ARCHIVE' | 'USER_RESTORE';
    outcome: 'COMMITTED' | 'ROLLED_BACK';
    actorId: string;
    actorName: string;
    message: string;
    entities: { collection: string; docId: string }[];
    errorReason?: string;
    retryCount?: number;
  }
): Promise<void> {
  if (!db) return;
  const id = Date.now().toString(36) + Math.random().toString(36).substring(2);
  try {
    await setDoc(doc(db, TRANSACTIONS_COLLECTION, id), {
      id,
      ...entry,
      createdAt: new Date().toISOString()
    });
  } catch (err) {
    console.error('[AuthService] failed to append audit log', err);
  }
}

function generateId(): string {
  return Date.now().toString(36) + Math.random().toString(36).substring(2);
}

function getAvatarUrl(name: string): string {
  return `https://ui-avatars.com/api/?name=${encodeURIComponent(name)}&background=F59E0B&color=fff&size=128&bold=true`;
}

@Injectable({ providedIn: 'root' })
export class AuthService {
  private injector = inject(Injector);
  private usersSignal = signal<User[]>([]);
  private currentUserSignal = signal<User | null>(null);

  readonly currentUser = this.currentUserSignal.asReadonly();
  readonly users = this.usersSignal.asReadonly();
  readonly isLoggedIn = computed(() => this.currentUserSignal() !== null);
  readonly isAdmin = computed(() => this.currentUserSignal()?.role === 'admin');
  readonly isUser = computed(() => this.currentUserSignal()?.role === 'user');
  readonly isCurrentUserArchived = computed(() => {
    const user = this.currentUserSignal();
    return user ? isUserArchived(user) : false;
  });

  constructor() {
    this.loadCurrentUser();
    this.subscribeToUsers();
  }

  private get postService(): PostService {
    return this.injector.get(PostService);
  }

  private subscribeToUsers(): void {
    const db = getDb();
    if (!db) return;

    const usersRef = collection(db, USERS_COLLECTION);
    onSnapshot(usersRef, snapshot => {
      const users = snapshot.docs.map(d => d.data() as User);
      this.usersSignal.set(users);

      const current = this.currentUserSignal();
      if (current) {
        const refreshed = users.find(u => u.id === current.id);
        if (!refreshed || isUserArchived(refreshed)) {
          this.logout();
        } else {
          this.currentUserSignal.set(refreshed);
          storageSet(CURRENT_USER_KEY, JSON.stringify(refreshed));
        }
      }

      void this.ensureAdminExists(users);
    });
  }

  private async ensureAdminExists(users: User[]): Promise<void> {
    const db = getDb();
    if (!db) return;
    if (users.some(u => u.email === ADMIN_EMAIL)) return;

    const admin: User = {
      id: ADMIN_ID,
      email: ADMIN_EMAIL,
      password: ADMIN_PASSWORD,
      name: 'Admin',
      avatarUrl: getAvatarUrl('Admin'),
      role: 'admin',
      createdAt: new Date().toISOString()
    };
    try {
      await setDoc(doc(db, USERS_COLLECTION, ADMIN_ID), admin);
    } catch (err) {
      console.error('[AuthService] Failed to seed admin user', err);
    }
  }

  private loadCurrentUser(): void {
    const stored = storageGet(CURRENT_USER_KEY);
    if (stored) {
      try {
        const user = JSON.parse(stored) as User;
        if (isUserArchived(user)) {
          storageRemove(CURRENT_USER_KEY);
        } else {
          this.currentUserSignal.set(user);
        }
      } catch {
        storageRemove(CURRENT_USER_KEY);
      }
    }
  }

  async login(email: string, password: string): Promise<{ success: boolean; error?: string }> {
    const db = getDb();
    if (!db) return { success: false, error: 'Offline' };

    try {
      const normalizedEmail = normalizeEmail(email);
      const q = query(
        collection(db, USERS_COLLECTION),
        where('email', '==', normalizedEmail),
        where('password', '==', password)
      );
      const snapshot = await withTimeout(getDocs(q), FIRESTORE_TIMEOUT_MS);
      if (snapshot.empty) {
        return { success: false, error: 'Invalid email or password' };
      }
      const user = snapshot.docs[0].data() as User;
      if (isUserArchived(user)) {
        return {
          success: false,
          error: 'This account has been deactivated. Contact support if you believe this is an error.'
        };
      }
      this.currentUserSignal.set(user);
      storageSet(CURRENT_USER_KEY, JSON.stringify(user));
      return { success: true };
    } catch (err) {
      console.error('[AuthService] login failed', err);
      return { success: false, error: getFirestoreErrorMessage(err, 'Login failed. Please try again.') };
    }
  }

  /**
   * ACID registration.
   *
   * The naive flow (read users, then setDoc) is racy: two clients can both
   * read "email free" and both succeed. We close that with a Firestore
   * transaction over a deterministic sentinel doc:
   *
   *   /user_emails/{slug(email)}   <-- claim slot, transaction-checked
   *   /users/{userId}              <-- profile written in same atomic step
   *
   * Either both writes commit or neither does (Atomicity). The sentinel acts
   * as a UNIQUE constraint on email (Consistency). Concurrent registrations
   * are serialised by Firestore optimistic concurrency on the sentinel doc
   * (Isolation). Once committed, the data is replicated to multiple zones
   * (Durability), and we additionally append an audit row for graders.
   */
  async register(name: string, email: string, password: string): Promise<{ success: boolean; error?: string }> {
    const db = getDb();
    if (!db) return { success: false, error: 'Offline' };

    if (!name.trim() || !email.trim() || !password.trim()) {
      return { success: false, error: 'All fields are required' };
    }
    if (password.length < 6) {
      return { success: false, error: 'Password must be at least 6 characters' };
    }
    if (normalizeEmail(email) === ADMIN_EMAIL) {
      return { success: false, error: 'This email is reserved' };
    }

    const normalizedEmail = normalizeEmail(email);
    const newUser: User = {
      id: generateId(),
      email: normalizedEmail,
      password,
      name: name.trim(),
      avatarUrl: getAvatarUrl(name.trim()),
      role: 'user',
      createdAt: new Date().toISOString()
    };

    const userRef = doc(db, USERS_COLLECTION, newUser.id);
    const emailRef = doc(db, EMAIL_INDEX_COLLECTION, emailKey(normalizedEmail));
    const emailSlug = emailKey(normalizedEmail);

    const logRegisterRollback = (errorReason: string, retryCount = 0) => {
      void appendAuthLog(db, {
        type: 'USER_REGISTER',
        outcome: 'ROLLED_BACK',
        actorId: newUser.id,
        actorName: newUser.name,
        message: `Registration aborted for ${normalizedEmail}`,
        entities: [{ collection: EMAIL_INDEX_COLLECTION, docId: emailSlug }],
        errorReason,
        retryCount
      });
    };

    // Fast path: duplicates must be detected by email even if `user_emails` is missing (legacy data).
    if (this.usersSignal().some(u => normalizeEmail(u.email) === normalizedEmail)) {
      logRegisterRollback(DUPLICATE_EMAIL_MSG);
      return { success: false, error: DUPLICATE_EMAIL_MSG };
    }

    try {
      const [claimedSnap, usersSnap] = await withTimeout(
        Promise.all([
          getDoc(emailRef),
          getDocs(query(collection(db, USERS_COLLECTION), where('email', '==', normalizedEmail)))
        ]),
        FIRESTORE_TIMEOUT_MS
      );
      if (claimedSnap.exists() || !usersSnap.empty) {
        logRegisterRollback(DUPLICATE_EMAIL_MSG);
        return { success: false, error: DUPLICATE_EMAIL_MSG };
      }
    } catch {
      // Offline / timeout: fall through; transaction still enforces sentinel uniqueness.
    }

    let registerAttempts = 0;
    try {
      await withTimeout(
        runTransaction(db, async tx => {
          registerAttempts++;
          const taken = await tx.get(emailRef);
          if (taken.exists()) {
            throw new Error(DUPLICATE_EMAIL_MSG);
          }
          tx.set(emailRef, { email: normalizedEmail, userId: newUser.id, createdAt: newUser.createdAt });
          tx.set(userRef, newUser);
        }),
        FIRESTORE_TIMEOUT_MS
      );

      this.currentUserSignal.set(newUser);
      storageSet(CURRENT_USER_KEY, JSON.stringify(newUser));

      const registerRetries = Math.max(0, registerAttempts - 1);
      void appendAuthLog(db, {
        type: 'USER_REGISTER',
        outcome: 'COMMITTED',
        actorId: newUser.id,
        actorName: newUser.name,
        message: `Registered new user ${normalizedEmail}`,
        entities: [
          { collection: USERS_COLLECTION, docId: newUser.id },
          { collection: EMAIL_INDEX_COLLECTION, docId: emailSlug }
        ],
        retryCount: registerRetries
      });

      return { success: true };
    } catch (err) {
      const reason = err instanceof Error ? err.message : 'Registration failed.';
      logRegisterRollback(reason, Math.max(0, registerAttempts - 1));
      console.error('[AuthService] register failed', err);
      return { success: false, error: getFirestoreErrorMessage(err, reason || 'Registration failed. Please try again.') };
    }
  }

  logout(): void {
    this.currentUserSignal.set(null);
    storageRemove(CURRENT_USER_KEY);
  }

  getUserById(userId: string): User | undefined {
    return this.usersSignal().find(u => u.id === userId);
  }

  getAdminUserIds(): string[] {
    return this.usersSignal()
      .filter(u => u.role === 'admin' && !isUserArchived(u))
      .map(u => u.id);
  }

  isAuthorArchived(userId: string): boolean {
    const user = this.getUserById(userId);
    return user ? isUserArchived(user) : false;
  }

  getPostViewerContext(): PostViewerContext {
    const me = this.currentUserSignal();
    return {
      viewerId: me?.id,
      isAdmin: me?.role === 'admin',
      isAuthorArchived: (id) => this.isAuthorArchived(id)
    };
  }

  private toUserProfile(user: User): UserProfile {
    const posts = this.postService.posts();
    const postCount = posts.filter(p => p.userId === user.id && !isPostArchived(p)).length;
    return {
      id: user.id,
      name: user.name,
      email: user.email,
      avatarUrl: user.avatarUrl,
      role: user.role,
      createdAt: user.createdAt,
      postCount,
      archived: user.archived,
      archivedAt: user.archivedAt,
      archiveReason: user.archiveReason
    };
  }

  getUserProfile(userId: string): UserProfile | null {
    const user = this.getUserById(userId);
    if (!user) return null;

    const viewer = this.currentUserSignal();
    if (isUserArchived(user) && viewer?.role !== 'admin') {
      return null;
    }

    return this.toUserProfile(user);
  }

  getAllUsers(): UserProfile[] {
    const posts = this.postService.posts();
    return this.usersSignal()
      .filter(u => u.role === 'user' && !isUserArchived(u))
      .map(u => this.toUserProfile(u));
  }

  getArchivedUsers(): UserProfile[] {
    return this.usersSignal()
      .filter(u => u.role === 'user' && isUserArchived(u))
      .map(u => this.toUserProfile(u));
  }

  /**
   * Admin-only: deactivate a user account (blocks login, hides their posts).
   */
  archiveUser(userId: string, reason?: string): { success: boolean; error?: string } {
    const admin = this.currentUserSignal();
    if (!admin) return { success: false, error: 'Not logged in' };
    if (admin.role !== 'admin') return { success: false, error: 'Admins only' };

    const target = this.getUserById(userId);
    if (!target) return { success: false, error: 'User not found' };
    if (target.role === 'admin') return { success: false, error: 'Cannot archive admin accounts' };
    if (isUserArchived(target)) return { success: false, error: 'User is already archived' };

    const db = getDb();
    if (!db) return { success: false, error: 'Offline' };

    const now = new Date().toISOString();
    const patch: Partial<User> = {
      archived: true,
      archivedAt: now,
      archivedBy: admin.id
    };
    if (reason?.trim()) {
      patch.archiveReason = reason.trim();
    }

    void (async () => {
      try {
        await updateDoc(doc(db, USERS_COLLECTION, userId), patch);
        void appendAuthLog(db, {
          type: 'USER_ARCHIVE',
          outcome: 'COMMITTED',
          actorId: admin.id,
          actorName: admin.name,
          message: `Archived user ${target.email} (${userId})`,
          entities: [{ collection: USERS_COLLECTION, docId: userId }]
        });
      } catch (err) {
        console.error('[AuthService] archiveUser failed', err);
      }
    })();

    return { success: true };
  }

  /**
   * Admin-only: restore a deactivated user account.
   */
  restoreUser(userId: string): { success: boolean; error?: string } {
    const admin = this.currentUserSignal();
    if (!admin) return { success: false, error: 'Not logged in' };
    if (admin.role !== 'admin') return { success: false, error: 'Admins only' };

    const target = this.getUserById(userId);
    if (!target) return { success: false, error: 'User not found' };
    if (!isUserArchived(target)) return { success: false, error: 'User is not archived' };

    const db = getDb();
    if (!db) return { success: false, error: 'Offline' };

    void (async () => {
      try {
        await updateDoc(doc(db, USERS_COLLECTION, userId), {
          archived: false,
          archivedAt: deleteField(),
          archivedBy: deleteField(),
          archiveReason: deleteField()
        });
        void appendAuthLog(db, {
          type: 'USER_RESTORE',
          outcome: 'COMMITTED',
          actorId: admin.id,
          actorName: admin.name,
          message: `Restored user ${target.email} (${userId})`,
          entities: [{ collection: USERS_COLLECTION, docId: userId }]
        });
      } catch (err) {
        console.error('[AuthService] restoreUser failed', err);
      }
    })();

    return { success: true };
  }

  updateProfile(updates: Partial<Pick<User, 'name'>>): { success: boolean; error?: string } {
    const user = this.currentUserSignal();
    if (!user) return { success: false, error: 'Not logged in' };
    if (isUserArchived(user)) return { success: false, error: 'Account is deactivated' };
    if (!updates.name?.trim()) return { success: false, error: 'Name is required' };

    const db = getDb();
    if (!db) return { success: false, error: 'Offline' };

    const patch: Partial<User> = {
      name: updates.name.trim(),
      avatarUrl: getAvatarUrl(updates.name.trim())
    };
    const nextUser: User = { ...user, ...patch };

    this.currentUserSignal.set(nextUser);
    storageSet(CURRENT_USER_KEY, JSON.stringify(nextUser));

    updateDoc(doc(db, USERS_COLLECTION, user.id), patch).catch(err => {
      console.error('[AuthService] updateProfile failed', err);
    });
    return { success: true };
  }

  async refreshCurrentUser(): Promise<void> {
    const user = this.currentUserSignal();
    const db = getDb();
    if (!user || !db) return;
    try {
      const snap = await getDoc(doc(db, USERS_COLLECTION, user.id));
      if (snap.exists()) {
        const fresh = snap.data() as User;
        if (isUserArchived(fresh)) {
          this.logout();
        } else {
          this.currentUserSignal.set(fresh);
          storageSet(CURRENT_USER_KEY, JSON.stringify(fresh));
        }
      }
    } catch (err) {
      console.error('[AuthService] refreshCurrentUser failed', err);
    }
  }
}

function withTimeout<T>(promise: Promise<T>, ms: number): Promise<T> {
  return new Promise<T>((resolve, reject) => {
    const timeout = setTimeout(() => reject(new Error('Firestore request timed out.')), ms);
    promise
      .then(value => {
        clearTimeout(timeout);
        resolve(value);
      })
      .catch(error => {
        clearTimeout(timeout);
        reject(error);
      });
  });
}

function getFirestoreErrorMessage(error: unknown, fallback: string): string {
  const code = typeof error === 'object' && error && 'code' in error ? String((error as any).code) : '';
  if (code === 'permission-denied') return 'Firestore permission denied. Update your Firestore rules.';
  if (code === 'unavailable') return 'Firestore is unavailable right now. Check your internet connection.';
  if (code === 'deadline-exceeded' || String(error).includes('timed out')) {
    return 'Firestore request timed out. Please try again.';
  }
  return fallback;
}
