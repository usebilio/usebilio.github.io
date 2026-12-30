import { STORAGE_KEYS, readJson, writeJson } from './storage/storage.service.js';
import { deckMeta, saveDeckMeta, pruneDeckMetaEntry } from '../lib/decks/deck-style.service.js';
import { classifyCardRoles } from '../lib/deck-analysis/card-classifier.js';

const DA_DRAFT_KEY = '__draft__';

function daLoadSavedDecklists() {
  const raw = readJson(STORAGE_KEYS.DECKLISTS, {});
  return (raw && typeof raw === 'object') ? raw : {};
}

export function getAllSavedDecklists() {
  const map = daLoadSavedDecklists();
  const out = {};
  for (const [k, v] of Object.entries(map)) {
    if (!k || k === DA_DRAFT_KEY || typeof v !== 'string' || !v.trim()) continue;
    out[k] = v.slice(0, 24000);
  }
  return out;
}

export function replaceAllSavedDecklists(nextMap, { merge = true } = {}) {
  const cur = merge ? daLoadSavedDecklists() : {};
  if (nextMap && typeof nextMap === 'object') {
    for (const [k, v] of Object.entries(nextMap)) {
      if (!k || k === DA_DRAFT_KEY || typeof v !== 'string' || !v.trim()) continue;
      cur[k] = v.slice(0, 24000);
    }
  }
  writeJson(STORAGE_KEYS.DECKLISTS, cur, { silent: true });
}

export function clearAllSavedDecklists() {
  writeJson(STORAGE_KEYS.DECKLISTS, {}, { silent: true });
}

export function getSavedDecklistText(deckKey) {
  const clean = String(deckKey || '').trim() || DA_DRAFT_KEY;
  const map = daLoadSavedDecklists();
  return typeof map[clean] === 'string' ? map[clean] : '';
}

const DECKLIST_SAFETY_MAX = 8;

function pushDecklistSafetyBackup(deckKey, prevText) {
  const prev = String(prevText || '').trim();
  if (!deckKey || deckKey === DA_DRAFT_KEY || !prev) return;
  const prevLines = prev.split(/\r?\n/).filter(l => l.trim()).length;
  if (prevLines < 3) return;
  const list = readJson(STORAGE_KEYS.DECKLIST_SAFETY_BACKUP, []);
  const arr = Array.isArray(list) ? list.slice() : [];
  if (arr.length && arr[0].deckKey === deckKey && arr[0].rawText === prev) return;
  arr.unshift({
    deckKey,
    savedAt: new Date().toISOString(),
    lineCount: prevLines,
    rawText: prev.slice(0, 24000)
  });
  writeJson(STORAGE_KEYS.DECKLIST_SAFETY_BACKUP, arr.slice(0, DECKLIST_SAFETY_MAX), { silent: true });
}

export function getDecklistSafetyBackups(deckKey = '') {
  const list = readJson(STORAGE_KEYS.DECKLIST_SAFETY_BACKUP, []);
  const arr = Array.isArray(list) ? list : [];
  const clean = String(deckKey || '').trim().toLowerCase();
  return clean ? arr.filter(x => String(x?.deckKey || '').toLowerCase() === clean) : arr;
}

export function saveDecklistText(deckKey, rawText, { silent = false } = {}) {
  const clean = String(deckKey || '').trim() || DA_DRAFT_KEY;
  const map = daLoadSavedDecklists();
  const prevRaw = typeof map[clean] === 'string' ? map[clean].trim() : '';
  const nextRaw = String(rawText || '').trim();
  if (clean !== DA_DRAFT_KEY && prevRaw && prevRaw !== nextRaw) {
    const prevLines = prevRaw.split(/\r?\n/).filter(l => l.trim()).length;
    const nextLines = nextRaw ? nextRaw.split(/\r?\n/).filter(l => l.trim()).length : 0;
    // Automatically snapshot before any major wipe/replacement so a decklist is never silently lost
    if (prevLines >= 3 && (nextLines === 0 || nextLines <= Math.floor(prevLines * 0.6))) {
      pushDecklistSafetyBackup(clean, prevRaw);
    }
  }
  if (nextRaw) {
    map[clean] = String(rawText).slice(0, 24000);
  } else {
    delete map[clean];
  }
  writeJson(STORAGE_KEYS.DECKLISTS, map, { silent: silent || clean === DA_DRAFT_KEY });
}


// ============================================================================
// Dedicated Deck Page — Resolved Card Cache & Custom Card Categories
// ============================================================================
export const daDeckCardsCache = new Map(); // deckKey -> { rawHash, cards (with meta), notFound, loading, error }

export function getDeckCardsCacheEntry(deckKey) {
  const clean = String(deckKey || '').trim();
  if (!clean) return null;
  return daDeckCardsCache.get(clean) || null;
}

export function setDeckCardsCacheEntry(deckKey, rawText, cards, notFound = []) {
  const clean = String(deckKey || '').trim();
  if (!clean) return null;
  const classified = (Array.isArray(cards) ? cards : []).map(c => (c.meta ? c : { ...c, meta: classifyCardRoles(c) }));
  const entry = {
    rawHash: String(rawText || '').trim(),
    cards: classified,
    notFound: Array.isArray(notFound) ? notFound : [],
    loading: false,
    error: ''
  };
  daDeckCardsCache.set(clean, entry);
  return entry;
}

export function invalidateDeckCardsCache(deckKey) {
  const clean = String(deckKey || '').trim();
  if (clean) daDeckCardsCache.delete(clean);
}


export function getDeckCardPrints(deckKey) {
  const clean = String(deckKey || '').trim();
  const meta = clean && deckMeta[clean] ? deckMeta[clean] : null;
  return (meta && meta.cardPrints && typeof meta.cardPrints === 'object') ? { ...meta.cardPrints } : {};
}

export function setDeckCardPrint(deckKey, cardName, printObj) {
  const clean = String(deckKey || '').trim();
  const cKey = String(cardName || '').trim().toLowerCase();
  if (!clean || !cKey || !printObj || !printObj.imageNormal) return false;
  if (!deckMeta[clean] || typeof deckMeta[clean] !== 'object') deckMeta[clean] = {};
  if (!deckMeta[clean].cardPrints || typeof deckMeta[clean].cardPrints !== 'object') {
    deckMeta[clean].cardPrints = {};
  }
  const imgNorm = String(printObj.imageNormal);
  const derivedArtCrop = String(printObj.artCrop || (imgNorm.includes('/normal/') ? imgNorm.replace('/normal/', '/art_crop/') : imgNorm));
  const saved = {
    set: String(printObj.set || '').toLowerCase(),
    setName: String(printObj.setName || '').slice(0, 64),
    collectorNumber: String(printObj.collectorNumber || '').slice(0, 20),
    artist: String(printObj.artist || '').slice(0, 64),
    imageNormal: imgNorm,
    imageSmall: String(printObj.imageSmall || imgNorm),
    artCrop: derivedArtCrop,
    scryfallUri: String(printObj.scryfallUri || '')
  };
  deckMeta[clean].cardPrints[cKey] = saved;
  saveDeckMeta();

  // Immediately patch live deck card cache so the new artwork renders in 0ms
  const cacheEntry = daDeckCardsCache.get(clean);
  if (cacheEntry && Array.isArray(cacheEntry.cards)) {
    cacheEntry.cards = cacheEntry.cards.map(c => {
      if (String(c.name || '').toLowerCase() !== cKey) return c;
      return {
        ...c,
        set: saved.set || c.set,
        setName: saved.setName || c.setName,
        collectorNumber: saved.collectorNumber || c.collectorNumber,
        artist: saved.artist || c.artist,
        imageNormal: saved.imageNormal,
        imageSmall: saved.imageSmall,
        scryfallUri: saved.scryfallUri || c.scryfallUri,
        isCustomArt: true
      };
    });
  }
  return true;
}

export function clearDeckCardPrint(deckKey, cardName) {
  const clean = String(deckKey || '').trim();
  const cKey = String(cardName || '').trim().toLowerCase();
  if (!clean || !cKey || !deckMeta[clean] || !deckMeta[clean].cardPrints) return false;
  if (!deckMeta[clean].cardPrints[cKey]) return false;
  delete deckMeta[clean].cardPrints[cKey];
  if (!Object.keys(deckMeta[clean].cardPrints).length) delete deckMeta[clean].cardPrints;
  pruneDeckMetaEntry(clean);
  saveDeckMeta();
  return true;
}

export function getDeckCardCategories(deckKey) {
  const clean = String(deckKey || '').trim();
  const meta = clean && deckMeta[clean] ? deckMeta[clean] : null;
  const map = (meta && meta.cardCategories && typeof meta.cardCategories === 'object') ? { ...meta.cardCategories } : {};
  const listSet = new Set(Array.isArray(meta?.customCategoryList) ? meta.customCategoryList.filter(Boolean) : []);
  Object.values(map).forEach(cat => { if (cat) listSet.add(cat); });
  return { map, list: Array.from(listSet) };
}

export function addDeckCustomCategory(deckKey, categoryName) {
  const clean = String(deckKey || '').trim();
  const cat = String(categoryName || '').trim().slice(0, 32);
  if (!clean || !cat) return false;
  if (!deckMeta[clean] || typeof deckMeta[clean] !== 'object') deckMeta[clean] = {};
  const cur = Array.isArray(deckMeta[clean].customCategoryList) ? deckMeta[clean].customCategoryList.slice() : [];
  if (!cur.some(x => x.toLowerCase() === cat.toLowerCase())) {
    cur.push(cat);
    deckMeta[clean].customCategoryList = cur;
    saveDeckMeta();
  }
  return true;
}

export function removeDeckCustomCategory(deckKey, categoryName) {
  const clean = String(deckKey || '').trim();
  const cat = String(categoryName || '').trim();
  if (!clean || !cat || !deckMeta[clean]) return false;
  if (Array.isArray(deckMeta[clean].customCategoryList)) {
    deckMeta[clean].customCategoryList = deckMeta[clean].customCategoryList.filter(x => x !== cat);
    if (!deckMeta[clean].customCategoryList.length) delete deckMeta[clean].customCategoryList;
  }
  if (deckMeta[clean].cardCategories && typeof deckMeta[clean].cardCategories === 'object') {
    for (const [cardKey, val] of Object.entries(deckMeta[clean].cardCategories)) {
      if (val === cat) delete deckMeta[clean].cardCategories[cardKey];
    }
    if (!Object.keys(deckMeta[clean].cardCategories).length) delete deckMeta[clean].cardCategories;
  }
  pruneDeckMetaEntry(clean);
  saveDeckMeta();
  return true;
}

export function setDeckCardCategory(deckKey, cardName, categoryName) {
  const clean = String(deckKey || '').trim();
  const cKey = String(cardName || '').trim().toLowerCase();
  const cat = String(categoryName || '').trim().slice(0, 32);
  if (!clean || !cKey) return false;
  if (!deckMeta[clean] || typeof deckMeta[clean] !== 'object') deckMeta[clean] = {};
  if (!deckMeta[clean].cardCategories || typeof deckMeta[clean].cardCategories !== 'object') {
    deckMeta[clean].cardCategories = {};
  }
  if (!cat) {
    delete deckMeta[clean].cardCategories[cKey];
    if (!Object.keys(deckMeta[clean].cardCategories).length) delete deckMeta[clean].cardCategories;
  } else {
    deckMeta[clean].cardCategories[cKey] = cat;
    const curList = Array.isArray(deckMeta[clean].customCategoryList) ? deckMeta[clean].customCategoryList : [];
    if (!curList.some(x => x.toLowerCase() === cat.toLowerCase())) {
      deckMeta[clean].customCategoryList = [...curList, cat];
    }
  }
  pruneDeckMetaEntry(clean);
  saveDeckMeta();
  return true;
}

export function getDeckCompanionName(deckKey) {
  const clean = String(deckKey || '').trim();
  const meta = clean && deckMeta[clean] ? deckMeta[clean] : null;
  return (meta && typeof meta.companion === 'string') ? meta.companion.trim() : '';
}

export function setDeckCompanionName(deckKey, cardName) {
  const clean = String(deckKey || '').trim();
  const next = String(cardName || '').trim();
  if (!clean) return false;
  if (!deckMeta[clean] || typeof deckMeta[clean] !== 'object') deckMeta[clean] = {};
  if (!next) {
    delete deckMeta[clean].companion;
  } else {
    deckMeta[clean].companion = next;
  }
  pruneDeckMetaEntry(clean);
  saveDeckMeta();

  // Keep live cache synced immediately
  const cacheEntry = daDeckCardsCache.get(clean);
  if (cacheEntry && Array.isArray(cacheEntry.cards)) {
    const lowNext = next.toLowerCase();
    cacheEntry.cards = cacheEntry.cards.map(c => ({
      ...c,
      isCompanion: lowNext ? String(c.name || '').toLowerCase() === lowNext : false
    }));
  }
  return true;
}


// ============================================================================
// Bancada 2.0: Custom Theme Packages (8×8) & Card-to-Package Assignments
// ============================================================================

const LEGACY_THEME_QUERY_MIGRATIONS = {
  'otag:lifegain-payoff': 'otag:lifegain-matters or o:"whenever you gain life" or o:"you gain" o:"life"',
  'otag:token-generator': 'otag:repeatable-token-generator or o:"create a" o:"token" or o:"tokens you control"'
};

export function getDeckThemePackages(deckKey) {
  const clean = String(deckKey || '').trim();
  const list = clean && deckMeta[clean] && Array.isArray(deckMeta[clean].themePackages)
    ? deckMeta[clean].themePackages
    : [];
  return list
    .filter(p => p && typeof p.id === 'string' && p.id.trim() && typeof p.name === 'string' && p.name.trim())
    .map(p => {
      const rawQ = String(p.query || '').trim().slice(0, 220);
      const migratedQ = LEGACY_THEME_QUERY_MIGRATIONS[rawQ.toLowerCase()] || rawQ;
      return {
        id: p.id.trim(),
        name: p.name.trim().slice(0, 40),
        target: Math.max(1, Math.min(40, Math.round(Number(p.target) || 8))),
        query: migratedQ,
        isCustom: Boolean(p.isCustom)
      };
    });
}

export function addDeckThemePackage(deckKey, { id = '', name = '', target = 8, query = '', isCustom = false } = {}) {
  const clean = String(deckKey || '').trim();
  const cleanName = String(name || '').trim().slice(0, 40);
  if (!clean || !cleanName) return null;
  if (!deckMeta[clean] || typeof deckMeta[clean] !== 'object') deckMeta[clean] = {};
  const cur = getDeckThemePackages(clean);
  const slugId = (String(id || '').trim() || cleanName.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '') || `pkg-${Date.now().toString(36)}`).slice(0, 36);
  const existing = cur.find(p => p.id.toLowerCase() === slugId.toLowerCase() || p.name.toLowerCase() === cleanName.toLowerCase());
  if (existing) return existing;
  const item = {
    id: slugId,
    name: cleanName,
    target: Math.max(1, Math.min(40, Math.round(Number(target) || 8))),
    query: String(query || '').trim().slice(0, 220) || cleanName,
    isCustom: Boolean(isCustom)
  };
  deckMeta[clean].themePackages = [...cur, item];
  saveDeckMeta();
  return item;
}

export function removeDeckThemePackage(deckKey, pkgId) {
  const clean = String(deckKey || '').trim();
  const targetId = String(pkgId || '').trim().toLowerCase();
  if (!clean || !targetId || !deckMeta[clean]) return false;
  const cur = getDeckThemePackages(clean);
  const next = cur.filter(p => p.id.toLowerCase() !== targetId);
  if (next.length === cur.length) return false;
  if (next.length) deckMeta[clean].themePackages = next;
  else delete deckMeta[clean].themePackages;
  if (deckMeta[clean].cardPackages && typeof deckMeta[clean].cardPackages === 'object') {
    Object.keys(deckMeta[clean].cardPackages).forEach(cKey => {
      if (String(deckMeta[clean].cardPackages[cKey] || '').toLowerCase() === targetId) {
        delete deckMeta[clean].cardPackages[cKey];
      }
    });
    if (!Object.keys(deckMeta[clean].cardPackages).length) delete deckMeta[clean].cardPackages;
  }
  pruneDeckMetaEntry(clean);
  saveDeckMeta();
  return true;
}

export function getDeckCardPackageMap(deckKey) {
  const clean = String(deckKey || '').trim();
  const m = clean && deckMeta[clean] && deckMeta[clean].cardPackages && typeof deckMeta[clean].cardPackages === 'object'
    ? deckMeta[clean].cardPackages
    : {};
  return { ...m };
}

export function assignCardToPackage(deckKey, cardName, pkgId) {
  const clean = String(deckKey || '').trim();
  const cKey = String(cardName || '').trim().toLowerCase();
  const pId = String(pkgId || '').trim();
  if (!clean || !cKey) return false;
  if (!deckMeta[clean] || typeof deckMeta[clean] !== 'object') deckMeta[clean] = {};
  if (!deckMeta[clean].cardPackages || typeof deckMeta[clean].cardPackages !== 'object') {
    deckMeta[clean].cardPackages = {};
  }
  if (!pId) {
    delete deckMeta[clean].cardPackages[cKey];
    if (!Object.keys(deckMeta[clean].cardPackages).length) delete deckMeta[clean].cardPackages;
  } else {
    deckMeta[clean].cardPackages[cKey] = pId;
  }
  pruneDeckMetaEntry(clean);
  saveDeckMeta();
  return true;
}

export function getDeckTargetBracket(deckKey) {
  const clean = String(deckKey || '').trim();
  const raw = clean && deckMeta[clean] ? deckMeta[clean].targetBracket : null;
  const n = Number(raw);
  return Number.isFinite(n) && n >= 1 && n <= 5 ? Math.round(n) : null;
}

export function setDeckTargetBracket(deckKey, bracketNum) {
  const clean = String(deckKey || '').trim();
  if (!clean) return false;
  if (!deckMeta[clean] || typeof deckMeta[clean] !== 'object') deckMeta[clean] = {};
  const n = Number(bracketNum);
  if (Number.isFinite(n) && n >= 1 && n <= 5) {
    deckMeta[clean].targetBracket = Math.round(n);
  } else {
    delete deckMeta[clean].targetBracket;
  }
  pruneDeckMetaEntry(clean);
  saveDeckMeta();
  return true;
}

export function getDeckOperationalThreshold(deckKey) {
  const clean = String(deckKey || '').trim();
  const raw = clean && deckMeta[clean] ? deckMeta[clean].operationalThreshold : null;
  if (raw === null || raw === undefined || raw === '') return null;
  const n = Number(raw);
  return Number.isFinite(n) && n >= 2 && n <= 6 ? Math.round(n) : null;
}

export function setDeckOperationalThreshold(deckKey, thresholdNum) {
  const clean = String(deckKey || '').trim();
  if (!clean) return false;
  if (!deckMeta[clean] || typeof deckMeta[clean] !== 'object') deckMeta[clean] = {};
  const raw = (thresholdNum === null || thresholdNum === undefined || thresholdNum === '') ? NaN : Number(thresholdNum);
  if (Number.isFinite(raw) && raw >= 2 && raw <= 6) {
    deckMeta[clean].operationalThreshold = Math.round(raw);
  } else {
    delete deckMeta[clean].operationalThreshold;
  }
  pruneDeckMetaEntry(clean);
  saveDeckMeta();
  return true;
}

export function replaceDeckCardPackageMap(deckKey, nextMap) {
  const clean = String(deckKey || '').trim();
  if (!clean) return false;
  if (!deckMeta[clean] || typeof deckMeta[clean] !== 'object') deckMeta[clean] = {};
  if (nextMap && typeof nextMap === 'object' && Object.keys(nextMap).length) {
    deckMeta[clean].cardPackages = { ...nextMap };
  } else {
    delete deckMeta[clean].cardPackages;
  }
  pruneDeckMetaEntry(clean);
  saveDeckMeta();
  return true;
}

// ============================================================================
// Multi-Tag Helpers (backward-compatible with single-string cardCategories)
// ============================================================================
export function parseCardTagsValue(raw) {
  if (Array.isArray(raw)) {
    return raw.map(x => String(x || '').trim()).filter(Boolean);
  }
  const s = String(raw || '').trim();
  if (!s) return [];
  return s.split(/\s*,\s*/).map(x => x.trim()).filter(Boolean);
}

export function getDeckCardTags(deckKey, cardName) {
  const clean = String(deckKey || '').trim();
  const cKey = String(cardName || '').trim().toLowerCase();
  if (!clean || !cKey || !deckMeta[clean] || !deckMeta[clean].cardCategories) return [];
  return parseCardTagsValue(deckMeta[clean].cardCategories[cKey]);
}

export function toggleDeckCardTag(deckKey, cardName, tag) {
  const clean = String(deckKey || '').trim();
  const cKey = String(cardName || '').trim().toLowerCase();
  const cleanTag = String(tag || '').trim().slice(0, 32);
  if (!clean || !cKey || !cleanTag) return [];
  if (!deckMeta[clean] || typeof deckMeta[clean] !== 'object') deckMeta[clean] = {};
  if (!deckMeta[clean].cardCategories || typeof deckMeta[clean].cardCategories !== 'object') {
    deckMeta[clean].cardCategories = {};
  }
  const cur = parseCardTagsValue(deckMeta[clean].cardCategories[cKey]);
  const existsIdx = cur.findIndex(t => t.toLowerCase() === cleanTag.toLowerCase());
  const next = existsIdx >= 0
    ? cur.filter((_, i) => i !== existsIdx)
    : [...cur, cleanTag].slice(0, 6);
  if (next.length) {
    deckMeta[clean].cardCategories[cKey] = next.join(', ');
  } else {
    delete deckMeta[clean].cardCategories[cKey];
    if (!Object.keys(deckMeta[clean].cardCategories).length) delete deckMeta[clean].cardCategories;
  }
  pruneDeckMetaEntry(clean);
  saveDeckMeta();
  return next;
}

// ============================================================================
// Owned / Shopping Checklist Helpers (Pacote 2)
// ============================================================================
export function getDeckOwnedMap(deckKey) {
  const clean = String(deckKey || '').trim();
  const m = clean && deckMeta[clean] && deckMeta[clean].ownedCards && typeof deckMeta[clean].ownedCards === 'object'
    ? deckMeta[clean].ownedCards
    : {};
  return { ...m };
}

export function toggleDeckCardOwned(deckKey, cardName) {
  const clean = String(deckKey || '').trim();
  const cKey = String(cardName || '').trim().toLowerCase();
  if (!clean || !cKey) return false;
  if (!deckMeta[clean] || typeof deckMeta[clean] !== 'object') deckMeta[clean] = {};
  if (!deckMeta[clean].ownedCards || typeof deckMeta[clean].ownedCards !== 'object') {
    deckMeta[clean].ownedCards = {};
  }
  const nextVal = !deckMeta[clean].ownedCards[cKey];
  if (nextVal) {
    deckMeta[clean].ownedCards[cKey] = true;
  } else {
    delete deckMeta[clean].ownedCards[cKey];
    if (!Object.keys(deckMeta[clean].ownedCards).length) delete deckMeta[clean].ownedCards;
  }
  pruneDeckMetaEntry(clean);
  saveDeckMeta();
  return nextVal;
}

export function setAllDeckCardsOwned(deckKey, cardNames = [], owned = true) {
  const clean = String(deckKey || '').trim();
  if (!clean) return false;
  if (!deckMeta[clean] || typeof deckMeta[clean] !== 'object') deckMeta[clean] = {};
  if (!owned) {
    delete deckMeta[clean].ownedCards;
  } else {
    const next = {};
    for (const nm of (Array.isArray(cardNames) ? cardNames : [])) {
      const k = String(nm || '').trim().toLowerCase();
      if (k) next[k] = true;
    }
    if (Object.keys(next).length) deckMeta[clean].ownedCards = next;
  }
  pruneDeckMetaEntry(clean);
  saveDeckMeta();
  return true;
}

// ============================================================================
// Deck Primer & Automatic Changelog Helpers (Pacote 3)
// ============================================================================
export function getDeckPrimer(deckKey) {
  const clean = String(deckKey || '').trim();
  return (clean && deckMeta[clean] && typeof deckMeta[clean].primer === 'string')
    ? deckMeta[clean].primer
    : '';
}

export function setDeckPrimer(deckKey, rawText) {
  const clean = String(deckKey || '').trim();
  if (!clean) return false;
  if (!deckMeta[clean] || typeof deckMeta[clean] !== 'object') deckMeta[clean] = {};
  const val = String(rawText || '').trim().slice(0, 4000);
  if (val) deckMeta[clean].primer = val;
  else delete deckMeta[clean].primer;
  pruneDeckMetaEntry(clean);
  saveDeckMeta();
  return true;
}

export function getDeckChangelog(deckKey) {
  const clean = String(deckKey || '').trim();
  const list = clean && deckMeta[clean] && Array.isArray(deckMeta[clean].changelog)
    ? deckMeta[clean].changelog
    : [];
  return list.slice(0, 20);
}

export function recordDeckChangelogDiff(deckKey, addedList = [], removedList = []) {
  const clean = String(deckKey || '').trim();
  const added = (Array.isArray(addedList) ? addedList : []).filter(Boolean).slice(0, 30);
  const removed = (Array.isArray(removedList) ? removedList : []).filter(Boolean).slice(0, 30);
  if (!clean || (!added.length && !removed.length)) return false;
  if (!deckMeta[clean] || typeof deckMeta[clean] !== 'object') deckMeta[clean] = {};
  const cur = Array.isArray(deckMeta[clean].changelog) ? deckMeta[clean].changelog.slice(0, 19) : [];
  const nowIso = new Date().toISOString();
  // Merge into latest entry if within 3 minutes to avoid noisy 1-by-1 spam
  const top = cur[0];
  if (top && top.at && (Date.now() - Date.parse(top.at)) < 180000) {
    const mergedAdd = Array.from(new Set([...(top.added || []), ...added])).slice(0, 30);
    const mergedRem = Array.from(new Set([...(top.removed || []), ...removed])).slice(0, 30);
    cur[0] = { at: nowIso, added: mergedAdd, removed: mergedRem };
  } else {
    cur.unshift({ at: nowIso, added, removed });
  }
  deckMeta[clean].changelog = cur.slice(0, 20);
  saveDeckMeta();
  return true;
}

// ============================================================================
// Multi-Step In-Memory Undo / Redo Stack per Deck (Pacote 1)
// ============================================================================
const deckHistoryStacks = new Map(); // deckKey -> { undo: string[], redo: string[] }

function ensureHistoryBucket(deckKey) {
  const k = String(deckKey || '').trim();
  if (!deckHistoryStacks.has(k)) deckHistoryStacks.set(k, { undo: [], redo: [] });
  return deckHistoryStacks.get(k);
}

export function pushDeckHistorySnapshot(deckKey, prevRawText) {
  const clean = String(deckKey || '').trim();
  if (!clean) return;
  const b = ensureHistoryBucket(clean);
  const snap = String(prevRawText || '');
  if (b.undo.length && b.undo[b.undo.length - 1] === snap) return;
  b.undo.push(snap);
  if (b.undo.length > 25) b.undo.shift();
  b.redo.length = 0;
}

export function popDeckUndoSnapshot(deckKey, currentRawText) {
  const clean = String(deckKey || '').trim();
  if (!clean) return null;
  const b = ensureHistoryBucket(clean);
  if (!b.undo.length) return null;
  const prev = b.undo.pop();
  b.redo.push(String(currentRawText || ''));
  if (b.redo.length > 25) b.redo.shift();
  return prev;
}

export function popDeckRedoSnapshot(deckKey, currentRawText) {
  const clean = String(deckKey || '').trim();
  if (!clean) return null;
  const b = ensureHistoryBucket(clean);
  if (!b.redo.length) return null;
  const next = b.redo.pop();
  b.undo.push(String(currentRawText || ''));
  if (b.undo.length > 25) b.undo.shift();
  return next;
}

export function getDeckUndoRedoCounts(deckKey) {
  const b = deckHistoryStacks.get(String(deckKey || '').trim());
  return { undo: b ? b.undo.length : 0, redo: b ? b.redo.length : 0 };
}

export function getDeckConstructedArchetype(deckKey) {
  const clean = String(deckKey || '').trim();
  const meta = clean && deckMeta[clean] ? deckMeta[clean] : null;
  return (meta && typeof meta.constructedArchetype === 'string') ? meta.constructedArchetype : 'auto';
}

export function setDeckConstructedArchetype(deckKey, archKey) {
  const clean = String(deckKey || '').trim();
  if (!clean) return false;
  if (!deckMeta[clean] || typeof deckMeta[clean] !== 'object') deckMeta[clean] = {};
  const val = String(archKey || 'auto').trim().toLowerCase();
  if (!val || val === 'auto') delete deckMeta[clean].constructedArchetype;
  else deckMeta[clean].constructedArchetype = val;
  pruneDeckMetaEntry(clean);
  saveDeckMeta();
  return true;
}

export function getDeckSideboardGuide(deckKey) {
  const clean = String(deckKey || '').trim();
  const meta = clean && deckMeta[clean] ? deckMeta[clean] : null;
  return (meta && Array.isArray(meta.sideboardGuide)) ? meta.sideboardGuide.slice() : [];
}

export function saveDeckSideboardGuideEntry(deckKey, entry) {
  const clean = String(deckKey || '').trim();
  const matchup = String(entry && entry.matchup || '').trim().slice(0, 60);
  if (!clean || !matchup) return false;
  if (!deckMeta[clean] || typeof deckMeta[clean] !== 'object') deckMeta[clean] = {};
  const list = Array.isArray(deckMeta[clean].sideboardGuide) ? deckMeta[clean].sideboardGuide.slice() : [];
  const rec = {
    id: `sb_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`,
    matchup,
    inText: String(entry && entry.inText || '').trim().slice(0, 200),
    outText: String(entry && entry.outText || '').trim().slice(0, 200),
    notes: String(entry && entry.notes || '').trim().slice(0, 200)
  };
  list.unshift(rec);
  deckMeta[clean].sideboardGuide = list.slice(0, 20);
  saveDeckMeta();
  return true;
}

export function deleteDeckSideboardGuideEntry(deckKey, entryId) {
  const clean = String(deckKey || '').trim();
  if (!clean || !entryId || !deckMeta[clean] || !Array.isArray(deckMeta[clean].sideboardGuide)) return false;
  deckMeta[clean].sideboardGuide = deckMeta[clean].sideboardGuide.filter(x => x && x.id !== entryId);
  if (!deckMeta[clean].sideboardGuide.length) delete deckMeta[clean].sideboardGuide;
  pruneDeckMetaEntry(clean);
  saveDeckMeta();
  return true;
}
