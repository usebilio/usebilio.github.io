// ============================================================================
// Pure Non-Destructive Cloud Hub Merge Engine (CRDT-style LWW Set + Maps)
// Ensures registered decks, deck metadata, decklists, folders, styles,
// favorites, and matches created locally are NEVER wiped by an older cloud
// snapshot during login, reconnect, or multi-device sync, while still
// honoring explicit user deletions via timestamped tombstones.
// ============================================================================

const TOMBSTONE_MAX_AGE_MS = 90 * 24 * 60 * 60 * 1000; // 90 days
const MAX_DECK_TOMBSTONES = 150;
const MAX_MATCH_TOMBSTONES = 250;

export function deckTombstoneKey(deckName, formatKey = 'commander') {
  const cleanDeck = String(deckName || '').trim().toLowerCase();
  const cleanFmt = String(formatKey || 'commander').trim().toLowerCase() || 'commander';
  return cleanDeck ? `${cleanFmt}::${cleanDeck}` : '';
}

export function matchTombstoneKey(matchId, formatKey = 'commander') {
  const cleanId = String(matchId || '').trim();
  const cleanFmt = String(formatKey || 'commander').trim().toLowerCase() || 'commander';
  return cleanId ? `${cleanFmt}::${cleanId}` : '';
}

function isoToMs(iso) {
  if (!iso || typeof iso !== 'string') return 0;
  const ms = Date.parse(iso);
  return Number.isFinite(ms) ? ms : 0;
}

export function pruneTombstoneMap(mapObj, maxEntries = 150, nowMs = Date.now()) {
  if (!mapObj || typeof mapObj !== 'object') return {};
  const entries = [];
  for (const [k, v] of Object.entries(mapObj)) {
    if (!k || typeof v !== 'string') continue;
    const ts = isoToMs(v);
    if (!ts) continue;
    if (nowMs - ts > TOMBSTONE_MAX_AGE_MS) continue;
    entries.push([k, v, ts]);
  }
  entries.sort((a, b) => b[2] - a[2]);
  const out = {};
  for (const [k, v] of entries.slice(0, maxEntries)) {
    out[k] = v;
  }
  return out;
}

function mergeTombstoneMaps(remoteMap, localMap, maxEntries, nowMs) {
  const out = {};
  const addFrom = (src) => {
    if (!src || typeof src !== 'object') return;
    for (const [k, v] of Object.entries(src)) {
      if (!k || typeof v !== 'string') continue;
      const ts = isoToMs(v);
      if (!ts) continue;
      if (!out[k] || ts > isoToMs(out[k])) {
        out[k] = v;
      }
    }
  };
  addFrom(remoteMap);
  addFrom(localMap);
  return pruneTombstoneMap(out, maxEntries, nowMs);
}

function isDeletedByTombstone(tombstoneMap, key, itemTimestampIso) {
  if (!key || !tombstoneMap || !tombstoneMap[key]) return false;
  const delMs = isoToMs(tombstoneMap[key]);
  if (!delMs) return false;
  const itemMs = isoToMs(itemTimestampIso);
  // If item has an explicit timestamp newer than deletion, re-creation wins!
  if (itemMs && itemMs > delMs) return false;
  return true;
}

function mergeObjectShallowPerDeck(remoteObj, localObj, preferRemote) {
  const r = (remoteObj && typeof remoteObj === 'object') ? remoteObj : {};
  const l = (localObj && typeof localObj === 'object') ? localObj : {};
  const keys = new Set([...Object.keys(r), ...Object.keys(l)]);
  const out = {};
  let addedFromLocal = 0;

  for (const k of keys) {
    const rv = r[k];
    const lv = l[k];
    if (rv === undefined && lv !== undefined) {
      out[k] = lv;
      addedFromLocal++;
    } else if (lv === undefined && rv !== undefined) {
      out[k] = rv;
    } else if (rv && lv && typeof rv === 'object' && typeof lv === 'object' && !Array.isArray(rv) && !Array.isArray(lv)) {
      const mergedItem = preferRemote ? { ...lv, ...rv } : { ...rv, ...lv };
      // Preserve sub-maps (cardPrints, cardCategories, cardPackages) non-destructively
      for (const subKey of ['cardPrints', 'cardCategories', 'cardPackages']) {
        const rs = (rv[subKey] && typeof rv[subKey] === 'object') ? rv[subKey] : null;
        const ls = (lv[subKey] && typeof lv[subKey] === 'object') ? lv[subKey] : null;
        if (rs && ls) {
          mergedItem[subKey] = preferRemote ? { ...ls, ...rs } : { ...rs, ...ls };
        } else if (rs || ls) {
          mergedItem[subKey] = { ...(rs || ls) };
        }
      }
      out[k] = mergedItem;
    } else {
      out[k] = preferRemote ? rv : lv;
    }
  }
  return { merged: out, addedFromLocal };
}

export function mergeHubPayloads(remoteData, localData, { preferRemoteScalar = true, nowMs = Date.now() } = {}) {
  const remote = (remoteData && typeof remoteData === 'object') ? remoteData : {};
  const local = (localData && typeof localData === 'object') ? localData : {};

  // 1. Merge deletion tombstones
  const deletedDecks = mergeTombstoneMaps(remote.deletedDecks, local.deletedDecks, MAX_DECK_TOMBSTONES, nowMs);
  const deletedMatches = mergeTombstoneMaps(remote.deletedMatches, local.deletedMatches, MAX_MATCH_TOMBSTONES, nowMs);

  let needsCloudPush = false;
  let localRecoveredDecks = 0;
  let localRecoveredMatches = 0;

  // Check if local has newer tombstones that remote doesn't know yet
  const remoteDelDecks = (remote.deletedDecks && typeof remote.deletedDecks === 'object') ? remote.deletedDecks : {};
  const remoteDelMatches = (remote.deletedMatches && typeof remote.deletedMatches === 'object') ? remote.deletedMatches : {};
  for (const [k, v] of Object.entries(deletedDecks)) {
    if (!remoteDelDecks[k] || isoToMs(v) > isoToMs(remoteDelDecks[k])) needsCloudPush = true;
  }
  for (const [k, v] of Object.entries(deletedMatches)) {
    if (!remoteDelMatches[k] || isoToMs(v) > isoToMs(remoteDelMatches[k])) needsCloudPush = true;
  }

  // 2. Merge matches (union by format::id, ignoring demo matches and respecting tombstones)
  const remoteMatches = Array.isArray(remote.matches) ? remote.matches.filter(m => m && !m.isDemo) : [];
  const localMatches = Array.isArray(local.matches) ? local.matches.filter(m => m && !m.isDemo) : [];
  const matchMap = new Map();
  const remoteMatchKeys = new Set();

  for (const m of remoteMatches) {
    const k = matchTombstoneKey(m.id, m.format);
    if (!k) continue;
    remoteMatchKeys.add(k);
    if (isDeletedByTombstone(deletedMatches, k, m.updatedAt || m.createdAt || '')) continue;
    matchMap.set(k, m);
  }
  for (const m of localMatches) {
    const k = matchTombstoneKey(m.id, m.format);
    if (!k) continue;
    if (isDeletedByTombstone(deletedMatches, k, m.updatedAt || m.createdAt || '')) continue;
    if (!matchMap.has(k)) {
      matchMap.set(k, m);
      if (!remoteMatchKeys.has(k)) {
        localRecoveredMatches++;
        needsCloudPush = true;
      }
    } else if (!preferRemoteScalar) {
      matchMap.set(k, m);
      needsCloudPush = true;
    }
  }
  const mergedMatches = Array.from(matchMap.values());

  // 3. Merge registeredDecks (union by format::deckLower, honoring deletedDecks tombstones!)
  const remoteReg = Array.isArray(remote.registeredDecks) ? remote.registeredDecks : [];
  const localReg = Array.isArray(local.registeredDecks) ? local.registeredDecks : [];
  const regMap = new Map();
  const remoteRegKeys = new Set();

  const normalizeReg = (x) => {
    if (!x || typeof x.deck !== 'string' || !x.deck.trim()) return null;
    const item = {
      deck: x.deck.trim(),
      format: String(x.format || 'commander').trim() || 'commander'
    };
    if (typeof x.addedAt === 'string' && x.addedAt) item.addedAt = x.addedAt;
    return item;
  };

  for (const raw of remoteReg) {
    const item = normalizeReg(raw);
    if (!item) continue;
    const k = deckTombstoneKey(item.deck, item.format);
    remoteRegKeys.add(k);
    if (isDeletedByTombstone(deletedDecks, k, item.addedAt || '')) continue;
    regMap.set(k, item);
  }
  for (const raw of localReg) {
    const item = normalizeReg(raw);
    if (!item) continue;
    const k = deckTombstoneKey(item.deck, item.format);
    if (isDeletedByTombstone(deletedDecks, k, item.addedAt || '')) continue;
    if (!regMap.has(k)) {
      regMap.set(k, item);
      if (!remoteRegKeys.has(k)) {
        localRecoveredDecks++;
        needsCloudPush = true;
      }
    } else {
      const prev = regMap.get(k);
      if (isoToMs(item.addedAt) > isoToMs(prev.addedAt)) {
        regMap.set(k, item);
      }
    }
  }
  const mergedRegisteredDecks = Array.from(regMap.values());

  // 4. Merge deckMeta, deckStyles, decklists
  const metaRes = mergeObjectShallowPerDeck(remote.deckMeta, local.deckMeta, preferRemoteScalar);
  if (metaRes.addedFromLocal > 0) needsCloudPush = true;

  const stylesRes = mergeObjectShallowPerDeck(remote.deckStyles, local.deckStyles, preferRemoteScalar);
  if (stylesRes.addedFromLocal > 0) needsCloudPush = true;

  const remoteLists = (remote.decklists && typeof remote.decklists === 'object') ? remote.decklists : {};
  const localLists = (local.decklists && typeof local.decklists === 'object') ? local.decklists : {};
  const mergedDecklists = preferRemoteScalar ? { ...localLists, ...remoteLists } : { ...remoteLists, ...localLists };
  for (const [k, v] of Object.entries(localLists)) {
    if (typeof v === 'string' && v.trim() && (!remoteLists[k] || (!preferRemoteScalar && remoteLists[k] !== v))) {
      needsCloudPush = true;
    }
  }

  // 5. Merge favorites & deckFolders (union)
  const favSet = new Set();
  const remoteFavs = Array.isArray(remote.favorites) ? remote.favorites : [];
  const localFavs = Array.isArray(local.favorites) ? local.favorites : [];
  const remoteFavSet = new Set(remoteFavs.map(x => String(x || '').trim()).filter(Boolean));
  for (const f of remoteFavs) { if (f) favSet.add(String(f)); }
  for (const f of localFavs) {
    const clean = String(f || '').trim();
    if (clean && !favSet.has(clean)) {
      favSet.add(clean);
      if (!remoteFavSet.has(clean)) needsCloudPush = true;
    }
  }

  const folderOut = [];
  const folderSeen = new Set();
  const remoteFolderSeen = new Set();
  const addFolder = (raw, isRemote) => {
    const clean = String(raw || '').trim().slice(0, 36);
    if (!clean) return;
    const low = clean.toLowerCase();
    if (isRemote) remoteFolderSeen.add(low);
    if (!folderSeen.has(low)) {
      folderSeen.add(low);
      folderOut.push(clean);
      if (!isRemote && !remoteFolderSeen.has(low)) needsCloudPush = true;
    }
  };
  (Array.isArray(remote.deckFolders) ? remote.deckFolders : []).forEach(f => addFolder(f, true));
  (Array.isArray(local.deckFolders) ? local.deckFolders : []).forEach(f => addFolder(f, false));

  // 6. Preferences (prefer remote unless local has unsynced edits and remote is missing)
  const remotePrefs = (remote.preferences && typeof remote.preferences === 'object') ? remote.preferences : {};
  const localPrefs = (local.preferences && typeof local.preferences === 'object') ? local.preferences : {};
  const mergedPreferences = preferRemoteScalar
    ? { ...localPrefs, ...remotePrefs, playerName: remotePrefs.playerName || localPrefs.playerName || '' }
    : { ...remotePrefs, ...localPrefs, playerName: localPrefs.playerName || remotePrefs.playerName || '' };

  if (!preferRemoteScalar) needsCloudPush = true;

  const mergedPayload = {
    schemaVersion: Number(remote.schemaVersion) || Number(local.schemaVersion) || 1,
    app: 'bilio',
    exportedAt: new Date(nowMs).toISOString(),
    preferences: mergedPreferences,
    matches: mergedMatches,
    registeredDecks: mergedRegisteredDecks,
    favorites: Array.from(favSet),
    deckStyles: stylesRes.merged,
    deckMeta: metaRes.merged,
    deckFolders: folderOut,
    decklists: mergedDecklists,
    deletedDecks,
    deletedMatches
  };

  return {
    mergedPayload,
    needsCloudPush,
    localRecoveredDecks,
    localRecoveredMatches
  };
}
