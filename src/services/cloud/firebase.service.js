import { FIREBASE_CONFIG, isFirebaseConfigured } from './firebase.config.js';
import {
  STORAGE_KEYS,
  onStorageMutated,
  isCloudSyncDirty,
  markCloudSyncDirty,
  clearCloudSyncDirty
} from '../storage/storage.service.js';
import { buildBackupPayload, importBackupJsonText } from '../storage/backup.service.js';
import { state, savePlayerName } from '../../lib/state/store.js';
import { isDemoMode } from '../../lib/data/matches.repository.js';
import { mergeHubPayloads } from '../../lib/data/cloud-merge.js';

const FIREBASE_SDK_VERSION = '10.14.1';
const FIREBASE_CDN_BASE = `https://www.gstatic.com/firebasejs/${FIREBASE_SDK_VERSION}`;
const CLIENT_SESSION_ID = `cli_${Math.random().toString(36).slice(2, 10)}_${Date.now().toString(36)}`;

let sdkPromise = null;
let fbApp = null;
let fbAuth = null;
let fbDb = null;
let unsubSnapshot = null;
let unsubFeedback = null;
let pushTimer = null;
let isApplyingRemote = false;
let cloudSyncInitialized = false;
let uiCallbacks = { render: () => {}, onDataChange: () => {} };
const cloudAuthListeners = new Set();

export const cloudState = {
  configured: isFirebaseConfigured(),
  supportedEnv: typeof window !== 'undefined' && (window.location.protocol === 'https:' || window.location.protocol === 'http:'),
  ready: false,
  user: null, // { uid, displayName, email, photoURL }
  isAdmin: false,
  isPro: false,
  feedbackItems: [],
  feedbackLoading: false,
  feedbackError: '',
  status: isFirebaseConfigured() ? 'idle' : 'unconfigured', // 'unconfigured' | 'idle' | 'signing_in' | 'syncing' | 'synced' | 'offline' | 'error'
  lastSyncedAt: '',
  lastError: '',
  hasPendingSync: isCloudSyncDirty(),
  payloadBytes: 0
};

function notifyUi() {
  if (typeof uiCallbacks.render === 'function') uiCallbacks.render();
}

export function notifyCloudUi() {
  notifyUi();
}

export function canAccessProFeatures() {
  return true;
}

export function getCloudRuntime() {
  return { db: fbDb, auth: fbAuth, loadSdk: loadFirebaseSdk };
}

export async function ensureCloudFirestore() {
  if (!isFirebaseConfigured() || !cloudState.supportedEnv) return null;
  const { appMod, authMod, fsMod } = await loadFirebaseSdk();
  if (!fbApp) fbApp = appMod.getApps().length ? appMod.getApp() : appMod.initializeApp(FIREBASE_CONFIG);
  if (!fbAuth) fbAuth = authMod.getAuth(fbApp);
  if (!fbDb) fbDb = fsMod.getFirestore(fbApp);
  return { db: fbDb, auth: fbAuth, fsMod };
}

export function onCloudAuthChange(listener) {
  if (typeof listener !== 'function') return () => {};
  cloudAuthListeners.add(listener);
  if (cloudState.ready) {
    try { listener(cloudState.user); } catch (_) {}
  }
  return () => cloudAuthListeners.delete(listener);
}

function emitCloudAuthChange(user) {
  cloudAuthListeners.forEach(fn => {
    try { fn(user); } catch (_) {}
  });
}

async function loadFirebaseSdk() {
  if (sdkPromise) return sdkPromise;
  const appUrl = `${FIREBASE_CDN_BASE}/firebase-app.js`;
  const authUrl = `${FIREBASE_CDN_BASE}/firebase-auth.js`;
  const fsUrl = `${FIREBASE_CDN_BASE}/firebase-firestore.js`;
  sdkPromise = Promise.all([import(appUrl), import(authUrl), import(fsUrl)]).then(
    ([appMod, authMod, fsMod]) => ({ appMod, authMod, fsMod })
  );
  return sdkPromise;
}

function sanitizeForFirestore(val) {
  if (val === undefined) return undefined;
  if (val === null) return null;
  if (typeof val === 'number') return Number.isFinite(val) ? val : null;
  if (typeof val === 'string' || typeof val === 'boolean') return val;
  if (Array.isArray(val)) {
    const out = [];
    for (const item of val) {
      if (item === undefined) continue;
      // Firestore does not allow direct nested arrays (array inside array)
      const cleaned = sanitizeForFirestore(item);
      if (cleaned !== undefined) {
        out.push(Array.isArray(cleaned) ? cleaned.join(', ') : cleaned);
      }
    }
    return out;
  }
  if (typeof val === 'object') {
    const out = {};
    for (const [k, v] of Object.entries(val)) {
      if (!k || v === undefined) continue; // Firestore forbids empty keys and undefined values
      const cleaned = sanitizeForFirestore(v);
      if (cleaned !== undefined) out[k] = cleaned;
    }
    return out;
  }
  return String(val);
}

function getUserHubDocRef(fsMod, uid) {
  return fsMod.doc(fbDb, 'users', uid, 'hub', 'state');
}

const CRITICAL_SYNC_KEYS = new Set([
  STORAGE_KEYS.REGISTERED_DECKS,
  STORAGE_KEYS.HUB_MATCHES,
  STORAGE_KEYS.DECKLISTS,
  STORAGE_KEYS.DELETED_DECKS,
  STORAGE_KEYS.DELETED_MATCHES,
  STORAGE_KEYS.DECK_META,
  STORAGE_KEYS.DECK_FOLDERS
]);

const FIRESTORE_SAFE_DOC_BYTES = 980000; // Firestore hard doc limit is 1,048,576 bytes

function estimatePayloadBytes(obj) {
  try {
    const str = JSON.stringify(obj);
    return typeof Blob !== 'undefined' ? new Blob([str]).size : str.length;
  } catch (_) {
    return 0;
  }
}

export async function pushHubToCloud({ immediate = false, fast = false } = {}) {
  if (!cloudState.user || !fbDb || isApplyingRemote) return false;
  if (isDemoMode()) return false; // Never overwrite real cloud data with temporary 10-match Demo Mode

  if (!immediate) {
    clearTimeout(pushTimer);
    const delay = fast ? 220 : 650;
    pushTimer = setTimeout(() => {
      pushTimer = null;
      pushHubToCloud({ immediate: true });
    }, delay);
    return true;
  }

  clearTimeout(pushTimer);
  pushTimer = null;

  try {
    const { fsMod } = await loadFirebaseSdk();
    cloudState.status = 'syncing';
    cloudState.lastError = '';
    notifyUi();

    const payload = sanitizeForFirestore(buildBackupPayload());
    const approxBytes = estimatePayloadBytes(payload);
    cloudState.payloadBytes = approxBytes;
    if (approxBytes > FIRESTORE_SAFE_DOC_BYTES) {
      cloudState.status = 'error';
      cloudState.lastError = 'doc_size_limit';
      cloudState.hasPendingSync = true;
      markCloudSyncDirty('doc_size_limit');
      notifyUi();
      return false;
    }

    const docRef = getUserHubDocRef(fsMod, cloudState.user.uid);
    await fsMod.setDoc(docRef, {
      ...payload,
      updatedByClient: CLIENT_SESSION_ID,
      updatedAt: fsMod.serverTimestamp()
    });

    clearCloudSyncDirty();
    cloudState.hasPendingSync = false;
    cloudState.status = 'synced';
    cloudState.lastSyncedAt = payload.exportedAt;
    cloudState.lastError = '';
    notifyUi();
    return true;
  } catch (err) {
    console.error('[MTG Cloud Sync] push failed:', err);
    markCloudSyncDirty('push_failed');
    cloudState.hasPendingSync = true;
    cloudState.status = navigator.onLine === false ? 'offline' : 'error';
    cloudState.lastError = err && err.code ? String(err.code) : 'sync_failed';
    notifyUi();
    return false;
  }
}

function applyRemoteSnapshot(remoteData) {
  if (!remoteData || !Array.isArray(remoteData.matches)) return;
  isApplyingRemote = true;
  try {
    importBackupJsonText(JSON.stringify(remoteData));
    cloudState.status = 'synced';
    cloudState.lastSyncedAt = remoteData.exportedAt || new Date().toISOString();
    cloudState.lastError = '';
    if (typeof uiCallbacks.onDataChange === 'function') uiCallbacks.onDataChange();
  } finally {
    isApplyingRemote = false;
  }
}

/**
 * Safe bi-directional reconciliation: fetches latest cloud snapshot FIRST,
 * non-destructively merges registeredDecks, deckMeta, deckStyles, decklists,
 * folders, favorites, matches & tombstones, applies locally, and pushes ONLY
 * when local changes need to be persisted to Firestore.
 */
export async function reconcileHubWithCloud({ user = cloudState.user } = {}) {
  if (!user || !user.uid || !fbDb) return false;
  if (isDemoMode()) return false;
  try {
    const { fsMod } = await loadFirebaseSdk();
    const docRef = getUserHubDocRef(fsMod, user.uid);
    cloudState.status = 'syncing';
    cloudState.lastError = '';
    notifyUi();

    const snap = await fsMod.getDoc(docRef);
    const localDirty = isCloudSyncDirty();
    const localPayload = buildBackupPayload();

    if (snap.exists()) {
      const remoteData = snap.data();
      const { mergedPayload, needsCloudPush } = mergeHubPayloads(remoteData, localPayload, {
        preferRemoteScalar: !localDirty
      });
      applyRemoteSnapshot(mergedPayload);
      if (needsCloudPush || localDirty) {
        return await pushHubToCloud({ immediate: true });
      }
      clearCloudSyncDirty();
      cloudState.hasPendingSync = false;
      cloudState.status = 'synced';
      notifyUi();
      return true;
    }

    // Brand-new cloud account: seed cloud with current local state (or clean blank hub)
    if (!state.playerName && user.displayName) {
      savePlayerName(user.displayName.split(' ')[0]);
    }
    return await pushHubToCloud({ immediate: true });
  } catch (err) {
    console.error('[MTG Cloud Sync] reconcile failed:', err);
    cloudState.status = navigator.onLine === false ? 'offline' : 'error';
    cloudState.lastError = err && err.code ? String(err.code) : 'hydrate_failed';
    notifyUi();
    return false;
  }
}

async function hydrateAndSubscribeUser(user) {
  const { fsMod } = await loadFirebaseSdk();
  const docRef = getUserHubDocRef(fsMod, user.uid);

  if (unsubSnapshot) {
    try { unsubSnapshot(); } catch (_) {}
    unsubSnapshot = null;
  }

  await reconcileHubWithCloud({ user });

  try {
    // Real-time multi-device sync listener (non-destructive if local unsynced changes exist!)
    unsubSnapshot = fsMod.onSnapshot(
      docRef,
      nextSnap => {
        if (!nextSnap.exists()) return;
        if (nextSnap.metadata && nextSnap.metadata.hasPendingWrites) return;
        const data = nextSnap.data();
        if (data && data.updatedByClient === CLIENT_SESSION_ID) return;
        if (isCloudSyncDirty() && !isDemoMode()) {
          const { mergedPayload, needsCloudPush } = mergeHubPayloads(data, buildBackupPayload(), {
            preferRemoteScalar: false
          });
          applyRemoteSnapshot(mergedPayload);
          if (needsCloudPush) pushHubToCloud({ immediate: true });
        } else {
          applyRemoteSnapshot(data);
        }
      },
      err => {
        cloudState.status = navigator.onLine === false ? 'offline' : 'error';
        cloudState.lastError = err && err.code ? String(err.code) : 'listener_error';
        notifyUi();
      }
    );
  } catch (err) {
    cloudState.status = navigator.onLine === false ? 'offline' : 'error';
    cloudState.lastError = err && err.code ? String(err.code) : 'listener_error';
    notifyUi();
  }
}

function clearAdminFeedbackState() {
  if (unsubFeedback) {
    try { unsubFeedback(); } catch (_) {}
    unsubFeedback = null;
  }
  cloudState.isAdmin = false;
  cloudState.isPro = false;
  cloudState.feedbackItems = [];
  cloudState.feedbackLoading = false;
  cloudState.feedbackError = '';
}

async function checkAdminAndSubscribeFeedback(uid) {
  clearAdminFeedbackState();
  if (!uid || !fbDb) return;
  try {
    const { fsMod } = await loadFirebaseSdk();
    const [adminSnap, proSnap] = await Promise.all([
      fsMod.getDoc(fsMod.doc(fbDb, 'admins', uid)).catch(() => null),
      fsMod.getDoc(fsMod.doc(fbDb, 'proUsers', uid)).catch(() => null)
    ]);
    const isAdmin = Boolean(adminSnap && adminSnap.exists());
    const isPro = Boolean(isAdmin || (proSnap && proSnap.exists()));
    cloudState.isAdmin = isAdmin;
    cloudState.isPro = isPro;
    if (isPro) notifyUi();
    if (!isAdmin) {
      return;
    }
    cloudState.feedbackLoading = true;
    cloudState.feedbackError = '';
    notifyUi();

    const q = fsMod.query(
      fsMod.collection(fbDb, 'feedback'),
      fsMod.orderBy('createdAt', 'desc'),
      fsMod.limit(60)
    );
    unsubFeedback = fsMod.onSnapshot(
      q,
      snap => {
        const items = [];
        snap.forEach(docSnap => {
          const d = docSnap.data() || {};
          let createdAtIso = '';
          if (d.createdAt && typeof d.createdAt.toDate === 'function') {
            createdAtIso = d.createdAt.toDate().toISOString();
          } else if (typeof d.createdAt === 'string') {
            createdAtIso = d.createdAt;
          }
          items.push({
            id: docSnap.id,
            category: d.category || 'other',
            message: d.message || '',
            contact: d.contact || '',
            includeContext: Boolean(d.includeContext),
            appVersion: d.appVersion || '',
            tab: d.tab || '',
            format: d.format || '',
            theme: d.theme || '',
            lang: d.lang || 'pt',
            viewport: d.viewport || '',
            userAgent: d.userAgent || '',
            uid: d.uid || null,
            status: d.status === 'resolved' ? 'resolved' : 'open',
            createdAtIso
          });
        });
        cloudState.feedbackItems = items;
        cloudState.feedbackLoading = false;
        cloudState.feedbackError = '';
        notifyUi();
      },
      err => {
        cloudState.feedbackLoading = false;
        cloudState.feedbackError = err && err.code ? String(err.code) : 'feedback_read_error';
        notifyUi();
      }
    );
  } catch (_) {
    // Non-admin user or offline: silently stay non-admin
    clearAdminFeedbackState();
  }
}

export async function setFeedbackStatusInCloud(feedbackId, nextStatus) {
  if (!cloudState.isAdmin || !fbDb || !feedbackId) return { ok: false, reason: 'unauthorized' };
  const safeStatus = nextStatus === 'resolved' ? 'resolved' : 'open';
  try {
    const { fsMod } = await loadFirebaseSdk();
    const docRef = fsMod.doc(fbDb, 'feedback', feedbackId);
    await fsMod.updateDoc(docRef, {
      status: safeStatus,
      resolvedAt: safeStatus === 'resolved' ? fsMod.serverTimestamp() : null
    });
    return { ok: true };
  } catch (err) {
    console.error('[Bilio Feedback] status update failed:', err);
    return { ok: false, reason: err && err.code ? String(err.code) : 'update_failed' };
  }
}

export async function deleteFeedbackInCloud(feedbackId) {
  if (!cloudState.isAdmin || !fbDb || !feedbackId) return { ok: false, reason: 'unauthorized' };
  try {
    const { fsMod } = await loadFirebaseSdk();
    await fsMod.deleteDoc(fsMod.doc(fbDb, 'feedback', feedbackId));
    return { ok: true };
  } catch (err) {
    console.error('[Bilio Feedback] delete failed:', err);
    return { ok: false, reason: err && err.code ? String(err.code) : 'delete_failed' };
  }
}

export async function initCloudSync({ render, onDataChange } = {}) {
  if (render) uiCallbacks.render = render;
  if (onDataChange) uiCallbacks.onDataChange = onDataChange;
  if (cloudSyncInitialized) return;
  cloudSyncInitialized = true;

  cloudState.configured = isFirebaseConfigured();
  if (!cloudState.configured) {
    cloudState.status = 'unconfigured';
    return;
  }
  if (!cloudState.supportedEnv) {
    cloudState.status = 'offline';
    cloudState.lastError = 'requires_https';
    return;
  }

  // Track and push any local Hub mutations automatically to Firestore (even during early boot!)
  onStorageMutated(key => {
    if (isApplyingRemote || isDemoMode()) return;
    markCloudSyncDirty(key);
    cloudState.hasPendingSync = true;
    if (!cloudState.user) return;
    pushHubToCloud({ immediate: false, fast: CRITICAL_SYNC_KEYS.has(key) });
  });

  // Safe reconnect: ALWAYS fetch & merge before pushing so an old tab never overwrites newer cloud data!
  window.addEventListener('online', () => {
    if (cloudState.user) reconcileHubWithCloud();
  });
  window.addEventListener('offline', () => {
    if (cloudState.user) {
      cloudState.status = 'offline';
      notifyUi();
    }
  });

  // Flush pending cloud writes immediately when the user switches apps or closes the tab
  const flushPendingSync = () => {
    if (!cloudState.user || isApplyingRemote || isDemoMode()) return;
    if (pushTimer || isCloudSyncDirty()) {
      pushHubToCloud({ immediate: true });
    }
  };
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'hidden') flushPendingSync();
  });
  window.addEventListener('pagehide', flushPendingSync);

  try {
    const { appMod, authMod, fsMod } = await loadFirebaseSdk();
    fbApp = appMod.getApps().length ? appMod.getApp() : appMod.initializeApp(FIREBASE_CONFIG);
    fbAuth = authMod.getAuth(fbApp);
    fbDb = fsMod.getFirestore(fbApp);
    cloudState.ready = true;

    // Handle redirect sign-in result (used as fallback on mobile browsers)
    try { await authMod.getRedirectResult(fbAuth); } catch (_) {}

    authMod.onAuthStateChanged(fbAuth, async fbUser => {
      if (fbUser) {
        cloudState.user = {
          uid: fbUser.uid,
          displayName: fbUser.displayName || '',
          email: fbUser.email || '',
          photoURL: fbUser.photoURL || ''
        };
        if (!state.playerName && fbUser.displayName) {
          savePlayerName(fbUser.displayName.split(' ')[0]);
        }
        notifyUi();
        await hydrateAndSubscribeUser(cloudState.user);
        checkAdminAndSubscribeFeedback(cloudState.user.uid);
        emitCloudAuthChange(cloudState.user);
      } else {
        if (unsubSnapshot) {
          try { unsubSnapshot(); } catch (_) {}
          unsubSnapshot = null;
        }
        clearAdminFeedbackState();
        cloudState.user = null;
        cloudState.status = 'idle';
        cloudState.lastError = '';
        emitCloudAuthChange(null);
        notifyUi();
      }
    });
  } catch (err) {
    cloudState.status = 'error';
    cloudState.lastError = err && err.code ? String(err.code) : 'init_failed';
    notifyUi();
  }
}

export async function signInWithGoogle() {
  if (!isFirebaseConfigured()) return { ok: false, reason: 'unconfigured' };
  if (!cloudState.supportedEnv) return { ok: false, reason: 'requires_https' };
  try {
    const { appMod, authMod, fsMod } = await loadFirebaseSdk();
    if (!fbApp) fbApp = appMod.getApps().length ? appMod.getApp() : appMod.initializeApp(FIREBASE_CONFIG);
    if (!fbAuth) fbAuth = authMod.getAuth(fbApp);
    if (!fbDb) fbDb = fsMod.getFirestore(fbApp);

    cloudState.status = 'signing_in';
    cloudState.lastError = '';
    notifyUi();

    const provider = new authMod.GoogleAuthProvider();
    provider.setCustomParameters({ prompt: 'select_account' });

    try {
      await authMod.signInWithPopup(fbAuth, provider);
      return { ok: true };
    } catch (popupErr) {
      const code = popupErr && popupErr.code ? String(popupErr.code) : '';
      if (code === 'auth/popup-blocked' || code === 'auth/operation-not-supported-in-this-environment') {
        await authMod.signInWithRedirect(fbAuth, provider);
        return { ok: true, redirected: true };
      }
      if (code === 'auth/popup-closed-by-user' || code === 'auth/cancelled-popup-request') {
        cloudState.status = 'idle';
        notifyUi();
        return { ok: false, reason: 'cancelled' };
      }
      throw popupErr;
    }
  } catch (err) {
    cloudState.status = 'error';
    cloudState.lastError = err && err.code ? String(err.code) : 'auth_failed';
    notifyUi();
    return { ok: false, reason: cloudState.lastError };
  }
}

export async function signOutFromCloud() {
  if (!fbAuth) return { ok: false };
  try {
    // Flush any pending unsynced changes before signing out so nothing is lost
    if (cloudState.user && !isDemoMode() && (pushTimer || isCloudSyncDirty())) {
      await pushHubToCloud({ immediate: true });
    }
    const { authMod } = await loadFirebaseSdk();
    if (unsubSnapshot) {
      try { unsubSnapshot(); } catch (_) {}
      unsubSnapshot = null;
    }
    clearAdminFeedbackState();
    await authMod.signOut(fbAuth);
    cloudState.user = null;
    cloudState.status = 'idle';
    cloudState.lastSyncedAt = '';
    cloudState.lastError = '';
    notifyUi();
    return { ok: true };
  } catch (_) {
    return { ok: false };
  }
}

export async function submitFeedbackToCloud(payload) {
  if (!isFirebaseConfigured()) return { ok: false, reason: 'unconfigured' };
  if (!cloudState.supportedEnv) return { ok: false, reason: 'requires_https' };
  if (typeof navigator !== 'undefined' && navigator.onLine === false) {
    return { ok: false, reason: 'offline' };
  }
  try {
    const { appMod, authMod, fsMod } = await loadFirebaseSdk();
    if (!fbApp) fbApp = appMod.getApps().length ? appMod.getApp() : appMod.initializeApp(FIREBASE_CONFIG);
    if (!fbAuth) fbAuth = authMod.getAuth(fbApp);
    if (!fbDb) fbDb = fsMod.getFirestore(fbApp);

    const currentUid = fbAuth && fbAuth.currentUser ? fbAuth.currentUser.uid : null;
    const allowedCats = ['bug', 'suggestion', 'other'];
    const category = allowedCats.includes(payload && payload.category) ? payload.category : 'other';
    const message = String((payload && payload.message) || '').trim().slice(0, 1200);
    if (message.length < 5) return { ok: false, reason: 'too_short' };

    const includeContext = Boolean(payload && payload.includeContext);
    const docData = {
      category,
      message,
      contact: String((payload && payload.contact) || '').trim().slice(0, 100),
      includeContext,
      appVersion: String((payload && payload.appVersion) || '2.3.2').trim().slice(0, 24) || '2.3.2',
      tab: includeContext ? String((payload && payload.tab) || '').trim().slice(0, 32) : '',
      format: includeContext ? String((payload && payload.format) || '').trim().slice(0, 32) : '',
      theme: includeContext ? String((payload && payload.theme) || '').trim().slice(0, 32) : '',
      lang: (payload && payload.lang === 'en') ? 'en' : 'pt',
      viewport: includeContext ? String((payload && payload.viewport) || '').trim().slice(0, 32) : '',
      userAgent: includeContext ? String((payload && payload.userAgent) || '').trim().slice(0, 220) : '',
      uid: currentUid,
      createdAt: fsMod.serverTimestamp()
    };

    const colRef = fsMod.collection(fbDb, 'feedback');
    const created = await fsMod.addDoc(colRef, docData);
    return { ok: true, id: created.id };
  } catch (err) {
    console.error('[Bilio Feedback] submit failed:', err);
    const code = err && err.code ? String(err.code) : 'submit_failed';
    return { ok: false, reason: code };
  }
}
