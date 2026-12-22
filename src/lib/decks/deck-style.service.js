import { STORAGE_KEYS, readJson, writeJson } from '../../services/storage/storage.service.js';
import { isEn, tr } from '../../services/i18n.service.js';
import { deckTombstoneKey, pruneTombstoneMap } from '../data/cloud-merge.js';
import { ICONS, PALETTE_OPTIONS, LEGACY_PALETTE_MAP } from '../constants/icons.js';
import {
  MANA_ORDER,
  DECK_COLOR_IDENTITY,
  ENEMY_CMD_COLOR_IDENTITY,
  CMD_COLOR_LOWER_LOOKUP,
  COLOR_COMBO_NAMES
} from '../constants/mana-identity.data.js';

// Optional personal seed fallbacks (empty in public GitHub Pages beta; injected via build-standalone.py --seed)
const INITIAL_FAVS_SEED = /*CMT_INITIAL_FAVS_START*/[]/*CMT_INITIAL_FAVS_END*/;
const INITIAL_STYLES_SEED = /*CMT_INITIAL_STYLES_START*/{}/*CMT_INITIAL_STYLES_END*/;
const INITIAL_DECK_META_SEED = /*CMT_INITIAL_DECK_META_START*/{}/*CMT_INITIAL_DECK_META_END*/;
const INITIAL_REG_DECKS_SEED = /*CMT_INITIAL_REG_DECKS_START*/[]/*CMT_INITIAL_REG_DECKS_END*/;

// Favorites
const loadedFavs = readJson(STORAGE_KEYS.FAVORITE_DECKS, INITIAL_FAVS_SEED);
export const favoriteDecks = new Set(Array.isArray(loadedFavs) ? loadedFavs : []);

export function saveFavoriteDecks() {
  writeJson(STORAGE_KEYS.FAVORITE_DECKS, Array.from(favoriteDecks));
}

export function isFavDeck(name) {
  return favoriteDecks.has(name);
}

export function toggleFavoriteDeck(name) {
  if (favoriteDecks.has(name)) {
    favoriteDecks.delete(name);
    saveFavoriteDecks();
    return false;
  }
  favoriteDecks.add(name);
  saveFavoriteDecks();
  return true;
}

// Custom Deck Styles (Icon & Accent)
const loadedStyles = readJson(STORAGE_KEYS.DECK_STYLES, INITIAL_STYLES_SEED);
export const deckStyles = (loadedStyles && typeof loadedStyles === 'object') ? { ...loadedStyles } : {};

export function saveDeckStyles() {
  writeJson(STORAGE_KEYS.DECK_STYLES, deckStyles);
}

// Deck Metadata (Custom Name, Commander, Partner, Custom Colors, Decklist URL, Folder, Last Update)
const loadedMeta = readJson(STORAGE_KEYS.DECK_META, INITIAL_DECK_META_SEED);
export const deckMeta = (loadedMeta && typeof loadedMeta === 'object') ? { ...loadedMeta } : {};

export function saveDeckMeta() {
  writeJson(STORAGE_KEYS.DECK_META, deckMeta);
}

// Custom Deck Folders (Organize decks into named folders)
const loadedFolders = readJson(STORAGE_KEYS.DECK_FOLDERS, []);
export const deckFolders = Array.isArray(loadedFolders)
  ? loadedFolders.map(x => String(x || '').trim().slice(0, 36)).filter(Boolean)
  : [];

export function saveDeckFolders() {
  writeJson(STORAGE_KEYS.DECK_FOLDERS, deckFolders);
}

export function getDeckFolders() {
  const seen = new Set();
  const out = [];
  const push = (raw) => {
    const clean = String(raw || '').trim().slice(0, 36);
    if (!clean) return;
    const low = clean.toLowerCase();
    if (seen.has(low)) return;
    seen.add(low);
    out.push(clean);
  };
  deckFolders.forEach(push);
  Object.values(deckMeta).forEach(m => { if (m && m.folder) push(m.folder); });
  return out;
}

export function getDeckFolder(deckKey) {
  const m = deckMeta[deckKey];
  return (m && typeof m.folder === 'string') ? m.folder.trim() : '';
}

export function addDeckFolder(rawName) {
  const clean = String(rawName || '').trim().slice(0, 36);
  if (!clean) return '';
  const existing = deckFolders.find(f => f.toLowerCase() === clean.toLowerCase());
  if (existing) return existing;
  deckFolders.push(clean);
  saveDeckFolders();
  return clean;
}

export function setDeckFolder(deckKey, rawFolder) {
  const dk = String(deckKey || '').trim();
  if (!dk) return '';
  const clean = String(rawFolder || '').trim().slice(0, 36);
  if (!clean) {
    if (deckMeta[dk]) {
      delete deckMeta[dk].folder;
      pruneDeckMetaEntry(dk);
      saveDeckMeta();
    }
    return '';
  }
  const canonical = addDeckFolder(clean);
  deckMeta[dk] = { ...(deckMeta[dk] || {}), folder: canonical };
  saveDeckMeta();
  return canonical;
}

export function renameDeckFolder(oldName, rawNewName) {
  const oldClean = String(oldName || '').trim();
  const newClean = String(rawNewName || '').trim().slice(0, 36);
  if (!oldClean || !newClean) return false;
  if (oldClean.toLowerCase() === newClean.toLowerCase() && oldClean === newClean) return false;
  const oldLow = oldClean.toLowerCase();
  const newLow = newClean.toLowerCase();
  const nextList = [];
  const seen = new Set();
  for (const f of deckFolders) {
    const val = f.toLowerCase() === oldLow ? newClean : f;
    if (!seen.has(val.toLowerCase())) {
      seen.add(val.toLowerCase());
      nextList.push(val);
    }
  }
  if (!seen.has(newLow)) nextList.push(newClean);
  deckFolders.length = 0;
  deckFolders.push(...nextList);
  saveDeckFolders();

  let metaChanged = false;
  Object.keys(deckMeta).forEach(dk => {
    const f = deckMeta[dk]?.folder;
    if (typeof f === 'string' && f.trim().toLowerCase() === oldLow) {
      deckMeta[dk] = { ...deckMeta[dk], folder: newClean };
      metaChanged = true;
    }
  });
  if (metaChanged) saveDeckMeta();
  return true;
}

export function deleteDeckFolder(rawName) {
  const target = String(rawName || '').trim().toLowerCase();
  if (!target) return false;
  const before = deckFolders.length;
  for (let i = deckFolders.length - 1; i >= 0; i--) {
    if (deckFolders[i].toLowerCase() === target) deckFolders.splice(i, 1);
  }
  if (deckFolders.length !== before) saveDeckFolders();

  let metaChanged = false;
  Object.keys(deckMeta).forEach(dk => {
    const f = deckMeta[dk]?.folder;
    if (typeof f === 'string' && f.trim().toLowerCase() === target) {
      delete deckMeta[dk].folder;
      pruneDeckMetaEntry(dk);
      metaChanged = true;
    }
  });
  if (metaChanged) saveDeckMeta();
  return true;
}

export function replaceDeckFolders(arr) {
  deckFolders.length = 0;
  const seen = new Set();
  if (Array.isArray(arr)) {
    arr.forEach(x => {
      const clean = String(x || '').trim().slice(0, 36);
      if (clean && !seen.has(clean.toLowerCase())) {
        seen.add(clean.toLowerCase());
        deckFolders.push(clean);
      }
    });
  }
  saveDeckFolders();
}

// Manually Registered Decks (Deck Garage, isolated per MTG format)
const loadedRegistered = readJson(STORAGE_KEYS.REGISTERED_DECKS, INITIAL_REG_DECKS_SEED);
export const registeredDecks = Array.isArray(loadedRegistered)
  ? loadedRegistered.filter(x => x && typeof x.deck === 'string' && x.deck.trim()).map(x => ({
      deck: x.deck.trim(),
      format: String(x.format || 'commander'),
      ...(typeof x.addedAt === 'string' && x.addedAt ? { addedAt: x.addedAt } : {})
    }))
  : [];

const loadedDeletedDecks = readJson(STORAGE_KEYS.DELETED_DECKS, {});
const deletedDecks = pruneTombstoneMap(loadedDeletedDecks, 150);

function saveDeletedDecks({ silent = false } = {}) {
  writeJson(STORAGE_KEYS.DELETED_DECKS, deletedDecks, { silent });
}

export function getDeletedDecks() {
  return { ...deletedDecks };
}

export function replaceDeletedDecks(mapObj, { silent = true } = {}) {
  Object.keys(deletedDecks).forEach(k => delete deletedDecks[k]);
  Object.assign(deletedDecks, pruneTombstoneMap(mapObj, 150));
  saveDeletedDecks({ silent });
}

export function saveRegisteredDecks() {
  writeJson(STORAGE_KEYS.REGISTERED_DECKS, registeredDecks);
}

export function getRegisteredDecks(fmtKey = 'commander') {
  return registeredDecks
    .filter(x => (x.format || 'commander') === fmtKey)
    .map(x => x.deck);
}

export function isRegisteredDeck(deckKey, fmtKey = 'commander') {
  return registeredDecks.some(x => x.deck === deckKey && (x.format || 'commander') === fmtKey);
}

function buildOccupiedDeckKeyMap(extraExistingKeys = []) {
  const occupied = new Map(); // lower -> original key
  const add = (k) => {
    const clean = String(k || '').trim();
    if (!clean) return;
    const low = clean.toLowerCase();
    if (!occupied.has(low)) occupied.set(low, clean);
  };
  registeredDecks.forEach(x => add(x && x.deck));
  Object.keys(deckMeta).forEach(add);
  if (Array.isArray(extraExistingKeys)) extraExistingKeys.forEach(add);
  return occupied;
}

export function findCollidingDeckKey(candidateKey, extraExistingKeys = []) {
  const clean = String(candidateKey || '').trim();
  if (!clean) return '';
  const occupied = buildOccupiedDeckKeyMap(extraExistingKeys);
  return occupied.get(clean.toLowerCase()) || '';
}

export function resolveUniqueNewDeckKey(desiredKey, extraExistingKeys = []) {
  const clean = String(desiredKey || '').trim();
  if (!clean) return { deckKey: '', renamed: false, collidedWith: '' };
  const occupied = buildOccupiedDeckKeyMap(extraExistingKeys);
  const exactHit = occupied.get(clean.toLowerCase());
  if (!exactHit) {
    return { deckKey: clean, renamed: false, collidedWith: '' };
  }
  const hasBorrowedSuffix = /\s*\((?:emprestado|borrowed)\)\s*$/i.test(clean);
  const suffix = hasBorrowedSuffix ? ' (emprestado)' : '';
  const withoutBorrowed = clean.replace(/\s*\((?:emprestado|borrowed)\)\s*$/i, '').trim();
  const stem = withoutBorrowed.replace(/\s+#\d+$/i, '').trim() || withoutBorrowed;
  let n = 2;
  let candidate = `${stem} #${n}${suffix}`;
  while (occupied.has(candidate.toLowerCase()) && n < 999) {
    n += 1;
    candidate = `${stem} #${n}${suffix}`;
  }
  return { deckKey: candidate, renamed: true, collidedWith: exactHit };
}

export function registerDeck(deckKey, fmtKey = 'commander') {
  const clean = String(deckKey || '').trim();
  if (!clean) return false;
  const fmt = String(fmtKey || 'commander');
  const exists = registeredDecks.some(
    x => x.deck.toLowerCase() === clean.toLowerCase() && (x.format || 'commander') === fmt
  );
  if (exists) return false;
  const tKey = deckTombstoneKey(clean, fmt);
  if (tKey && deletedDecks[tKey]) {
    delete deletedDecks[tKey];
    saveDeletedDecks({ silent: true });
  }
  registeredDecks.push({ deck: clean, format: fmt, addedAt: new Date().toISOString() });
  saveRegisteredDecks();
  return true;
}

export function unregisterDeck(deckKey, fmtKey = 'commander') {
  const fmt = String(fmtKey || 'commander');
  const idx = registeredDecks.findIndex(
    x => x.deck === deckKey && (x.format || 'commander') === fmt
  );
  if (idx < 0) return false;
  registeredDecks.splice(idx, 1);
  const tKey = deckTombstoneKey(deckKey, fmt);
  if (tKey) {
    deletedDecks[tKey] = new Date().toISOString();
    saveDeletedDecks({ silent: true });
  }
  saveRegisteredDecks();
  return true;
}

export function replaceRegisteredDecks(arr) {
  registeredDecks.length = 0;
  if (Array.isArray(arr)) {
    arr.forEach(x => {
      if (x && typeof x.deck === 'string' && x.deck.trim()) {
        registeredDecks.push({
          deck: x.deck.trim(),
          format: String(x.format || 'commander'),
          ...(typeof x.addedAt === 'string' && x.addedAt ? { addedAt: x.addedAt } : {})
        });
      }
    });
  }
  saveRegisteredDecks();
}

export function clearAllDeckData() {
  favoriteDecks.clear();
  saveFavoriteDecks();
  Object.keys(deckStyles).forEach(k => delete deckStyles[k]);
  saveDeckStyles();
  Object.keys(deckMeta).forEach(k => delete deckMeta[k]);
  saveDeckMeta();
  deckFolders.length = 0;
  saveDeckFolders();
  registeredDecks.length = 0;
  saveRegisteredDecks();
  replaceDeletedDecks({}, { silent: true });
}

export function getDeckCommanderInfo(deckName) {
  const clean = String(deckName || '').replace(/\s*\(emprestado\)/i, '').trim();
  const autoParts = clean.split(/\s*\/\/\s*/).filter(Boolean);
  const autoPartner = autoParts.length >= 2;
  const autoCmd1 = autoParts[0] || clean;
  const autoCmd2 = autoPartner ? autoParts.slice(1).join(' // ') : '';
  const m = deckMeta[deckName];
  if (m && m.cmdCustom) {
    const partner = Boolean(m.partner);
    const cmd1 = (m.cmd1 || '').trim() || autoCmd1;
    const cmd2 = partner ? (m.cmd2 || '').trim() : '';
    return { partner, cmd1, cmd2, isCustom: true };
  }
  return { partner: autoPartner, cmd1: autoCmd1, cmd2: autoCmd2, isCustom: false };
}

export function pruneDeckMetaEntry(dk) {
  const m = deckMeta[dk];
  if (!m) return;
  const hasCats = (m.cardCategories && Object.keys(m.cardCategories).length > 0) || (Array.isArray(m.customCategoryList) && m.customCategoryList.length > 0);
  const hasPrints = m.cardPrints && Object.keys(m.cardPrints).length > 0;
  const hasPkgs = (Array.isArray(m.themePackages) && m.themePackages.length > 0) || (m.cardPackages && Object.keys(m.cardPackages).length > 0);
  if (!m.url && !m.lastUpdated && !m.note && !m.cmdCustom && !m.colorsCustom && !m.customName && !m.archetype && !m.deckAnalysis && !m.companion && !m.folder && !m.publicId && !m.isPublic && !hasCats && !hasPrints && !hasPkgs) {
    delete deckMeta[dk];
  }
}

export function deckDisplayName(name) {
  const raw = String(name || '');
  const borrowed = /\(emprestado\)/i.test(raw);
  const m = deckMeta[raw];
  if (m && m.customName && m.customName.trim()) {
    const customBase = m.customName.trim();
    if (!borrowed) return customBase;
    return `${customBase} ${isEn() ? '(borrowed)' : '(emprestado)'}`;
  }
  const info = getDeckCommanderInfo(raw);
  const base = info ? (info.partner && info.cmd2 ? `${info.cmd1} // ${info.cmd2}` : info.cmd1) : raw.replace(/\s*\(emprestado\)/i, '').trim();
  if (!borrowed) return base;
  return `${base} ${isEn() ? '(borrowed)' : '(emprestado)'}`;
}

/**
 * Resolves a user-entered deck string (which may be a deck's custom nickname)
 * back to its canonical stored deckKey when an exact match exists.
 */
export function resolveDeckKeyFromInput(rawInput, knownDeckKeys = []) {
  const clean = String(rawInput || '').trim();
  if (!clean) return '';
  const low = clean.toLowerCase();
  const exactKey = knownDeckKeys.find(k => k.toLowerCase() === low);
  if (exactKey) return exactKey;
  const byCustom = knownDeckKeys.find(k => deckDisplayName(k).toLowerCase() === low);
  if (byCustom) return byCustom;
  return clean;
}

export function getDeckColorIdentity(deckName) {
  const m = deckMeta[deckName];
  if (m && m.colorsCustom && Array.isArray(m.colors)) {
    return MANA_ORDER.filter(c => m.colors.includes(c));
  }
  const clean = String(deckName || '').replace(/\s*\((?:emprestado|borrowed)\)/gi, '').trim();
  const base = DECK_COLOR_IDENTITY[clean] || CMD_COLOR_LOWER_LOOKUP.get(clean.toLowerCase());
  if (Array.isArray(base)) {
    return MANA_ORDER.filter(c => base.includes(c));
  }
  if (m && m.cmdCustom && m.cmd1) {
    const merged = new Set();
    const c1 = getEnemyCmdColorIdentity(m.cmd1);
    if (Array.isArray(c1)) c1.forEach(x => merged.add(x));
    if (m.partner && m.cmd2) {
      const c2 = getEnemyCmdColorIdentity(m.cmd2);
      if (Array.isArray(c2)) c2.forEach(x => merged.add(x));
    }
    if (merged.size > 0) return MANA_ORDER.filter(c => merged.has(c));
  }
  if (clean.includes('//')) {
    const merged = new Set();
    clean.split(/\s*\/\/\s*/).forEach(part => {
      const c = getEnemyCmdColorIdentity(part);
      if (Array.isArray(c)) c.forEach(x => merged.add(x));
    });
    if (merged.size > 0) return MANA_ORDER.filter(c => merged.has(c));
  }
  const cb = m && m.deckAnalysis && m.deckAnalysis.landbase && Array.isArray(m.deckAnalysis.landbase.colorBalance)
    ? m.deckAnalysis.landbase.colorBalance
    : null;
  if (cb && cb.length > 0) {
    const fromAnalysis = MANA_ORDER.filter(code => cb.some(x => x && x.code === code));
    if (fromAnalysis.length > 0) return fromAnalysis;
  }
  return [];
}

export function isDeckKnownColorless(deckName) {
  const m = deckMeta[deckName];
  if (m && m.colorsCustom && Array.isArray(m.colors)) {
    return m.colors.length === 0;
  }
  const clean = String(deckName || '').replace(/\s*\((?:emprestado|borrowed)\)/gi, '').trim();
  const base = DECK_COLOR_IDENTITY[clean] || CMD_COLOR_LOWER_LOOKUP.get(clean.toLowerCase());
  return Array.isArray(base) && base.length === 0;
}

export function getEnemyCmdColorIdentity(cmdName) {
  const clean = String(cmdName || '').trim();
  if (!clean) return null;
  if (Object.prototype.hasOwnProperty.call(ENEMY_CMD_COLOR_IDENTITY, clean)) {
    return MANA_ORDER.filter(c => ENEMY_CMD_COLOR_IDENTITY[clean].includes(c));
  }
  if (Object.prototype.hasOwnProperty.call(DECK_COLOR_IDENTITY, clean)) {
    return MANA_ORDER.filter(c => DECK_COLOR_IDENTITY[clean].includes(c));
  }
  const low = clean.toLowerCase();
  if (CMD_COLOR_LOWER_LOOKUP.has(low)) {
    const arr = CMD_COLOR_LOWER_LOOKUP.get(low);
    return MANA_ORDER.filter(c => arr.includes(c));
  }
  return null;
}

export function getColorComboLabel(colors) {
  if (!Array.isArray(colors)) return '';
  if (!colors.length) return tr('Incolor', 'Colorless');
  const key = MANA_ORDER.filter(c => colors.includes(c)).join('');
  const entry = COLOR_COMBO_NAMES[key];
  return entry ? (isEn() ? entry[1] : entry[0]) : key;
}

export function autoDeckAccent(d) {
  if (d.borrowed) return { color: '#DCCBAE', ink: '#4E3626', iconKey: 'folder', icon: ICONS.folder };
  if (d.games === 0) return { color: '#F1D27A', ink: '#4E3626', iconKey: 'book', icon: ICONS.book };
  if (d.wr === 1 && d.games >= 3) return { color: '#4A5530', ink: '#F3ECE0', iconKey: 'crown', icon: ICONS.crown };
  if (d.wr >= 0.7) return { color: '#C8CF7A', ink: '#4E3626', iconKey: 'bolt', icon: ICONS.bolt };
  if (d.wr >= 0.55) return { color: '#F1D27A', ink: '#4E3626', iconKey: 'star', icon: ICONS.star };
  if (d.wr >= 0.45) return { color: '#E2A64B', ink: '#4E3626', iconKey: 'book', icon: ICONS.book };
  return { color: '#D7653A', ink: '#FCF8F0', iconKey: 'heart', icon: ICONS.heart };
}

export function deckAccent(d) {
  const base = autoDeckAccent(d);
  const custom = deckStyles[d.deck];
  if (!custom) return { ...base, customIcon: false, customColor: false };
  let color = base.color, ink = base.ink, customColor = false;
  if (custom.color) {
    const mappedKey = LEGACY_PALETTE_MAP[custom.color] || custom.color;
    const pal = PALETTE_OPTIONS.find(p => p.key === mappedKey);
    if (pal) { color = pal.color; ink = pal.ink; customColor = true; }
  }
  let icon = base.icon, iconKey = base.iconKey, customIcon = false;
  if (custom.icon && ICONS[custom.icon]) {
    icon = ICONS[custom.icon];
    iconKey = custom.icon;
    customIcon = true;
  }
  return { color, ink, icon, iconKey, customIcon, customColor };
}
