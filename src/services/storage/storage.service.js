/**
 * Centralized persistence adapter.
 * Currently backed by localStorage (plus optional File System Access auto-sync
 * via backup.service.js). Structured as a single module so future native app
 * targets (Capacitor SQLite / Supabase / GitHub API) can swap storage cleanly
 * without touching any feature module.
 */

export const STORAGE_KEYS = Object.freeze({
  LANG: 'cmt_lang_v1',
  THEME: 'cmt_theme_v1',
  THEME_EXPLICIT: 'cmt_theme_explicit_v1',
  PLAYER_NAME: 'cmt_player_name_v1',
  FORMAT: 'cmt_format_v1',
  HUB_MATCHES: 'cmt_hub_matches_v1',
  HUB_META: 'cmt_hub_meta_v1',
  PENDING_REPORTS: 'cmt_pending_reports_v1',
  FAVORITE_DECKS: 'cmt_favorite_decks_v1',
  DECK_STYLES: 'cmt_deck_styles_v1',
  DECK_META: 'cmt_deck_meta_v1',
  DECK_FOLDERS: 'cmt_deck_folders_v1',
  REGISTERED_DECKS: 'cmt_registered_decks_v1',
  DELETED_DECKS: 'cmt_deleted_decks_v1',
  DELETED_MATCHES: 'cmt_deleted_matches_v1',
  CLOUD_SYNC_DIRTY: 'cmt_cloud_sync_dirty_v1',
  LIFE_COUNTER: 'cmt_life_counter_v1',
  FRIENDS_PREFS: 'cmt_friends_prefs_v1',
  SOUND_ENABLED: 'cmt_sound_enabled_v1',
  DECKLISTS: 'cmt_decklists_v1',
  DECKLIST_SAFETY_BACKUP: 'cmt_decklist_safety_v1',
  WHATS_NEW_SEEN: 'cmt_whats_new_seen_v1'
});

const mutationListeners = new Set();
const memoryStore = new Map();
const localStorageFailedKeys = new Set();

export function onStorageMutated(fn) {
  if (typeof fn === 'function') mutationListeners.add(fn);
  return () => mutationListeners.delete(fn);
}

function notifyMutation(key) {
  if (
    key === STORAGE_KEYS.HUB_META
    || key === STORAGE_KEYS.LIFE_COUNTER
    || key === STORAGE_KEYS.SOUND_ENABLED
    || key === STORAGE_KEYS.THEME_EXPLICIT
    || key === STORAGE_KEYS.CLOUD_SYNC_DIRTY
    || key === STORAGE_KEYS.DECKLIST_SAFETY_BACKUP
    || key === STORAGE_KEYS.WHATS_NEW_SEEN
  ) return;
  mutationListeners.forEach(fn => {
    try { fn(key); } catch (_) {}
  });
}

export function isCloudSyncDirty() {
  const rec = readJson(STORAGE_KEYS.CLOUD_SYNC_DIRTY, null);
  return Boolean(rec && rec.dirty === true);
}

export function markCloudSyncDirty(reason = '') {
  writeJson(STORAGE_KEYS.CLOUD_SYNC_DIRTY, {
    dirty: true,
    at: new Date().toISOString(),
    reason: String(reason || '').slice(0, 64)
  }, { silent: true });
}

export function clearCloudSyncDirty() {
  removeKey(STORAGE_KEYS.CLOUD_SYNC_DIRTY);
}

export function readString(key, fallback = '') {
  if (!localStorageFailedKeys.has(key)) {
    try {
      const val = localStorage.getItem(key);
      if (val !== null) return val;
    } catch (_) {}
  }
  return memoryStore.has(key) ? memoryStore.get(key) : fallback;
}

export function writeString(key, value, { silent = false } = {}) {
  const str = String(value);
  memoryStore.set(key, str);
  try {
    localStorage.setItem(key, str);
    localStorageFailedKeys.delete(key);
  } catch (_) {
    localStorageFailedKeys.add(key);
  }
  if (!silent) notifyMutation(key);
}

export function readJson(key, fallback) {
  if (!localStorageFailedKeys.has(key)) {
    try {
      const raw = localStorage.getItem(key);
      if (raw !== null) return JSON.parse(raw);
    } catch (_) {}
  }
  if (memoryStore.has(key)) {
    try {
      return JSON.parse(memoryStore.get(key));
    } catch (_) {}
  }
  return fallback;
}

export function writeJson(key, value, { silent = false } = {}) {
  let str = '';
  try {
    str = JSON.stringify(value);
  } catch (_) {
    return;
  }
  memoryStore.set(key, str);
  try {
    localStorage.setItem(key, str);
    localStorageFailedKeys.delete(key);
  } catch (_) {
    localStorageFailedKeys.add(key);
  }
  if (!silent) notifyMutation(key);
}

export function removeKey(key) {
  memoryStore.delete(key);
  localStorageFailedKeys.delete(key);
  try {
    localStorage.removeItem(key);
  } catch (_) {}
}
