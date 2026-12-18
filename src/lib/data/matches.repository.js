import { DEMO_MATCHES } from './demo-dataset.js';
import { STORAGE_KEYS, readJson, writeJson, removeKey } from '../../services/storage/storage.service.js';
import { getFormatDef } from '../config/formats.config.js';
import { MONTHS } from '../../services/i18n.service.js';
import { state, activeFormatKey, setActiveFormat, resetProfileFilters, getSelectedOpponents } from '../state/store.js';
import { favoriteDecks } from '../decks/deck-style.service.js';
import { matchTombstoneKey, pruneTombstoneMap } from './cloud-merge.js';

/**
 * Default initial matches for a brand-new browser session.
 * Empty (`[]`) in the public GitHub Pages beta build; can be optionally populated
 * when building a personal standalone bundle via `scripts/build-standalone.py --seed <backup.json>`.
 */
const INITIAL_SEED_MATCHES = /*CMT_INITIAL_SEED_START*/[]/*CMT_INITIAL_SEED_END*/;

export function hasPersonalSeed() {
  return Array.isArray(INITIAL_SEED_MATCHES) && INITIAL_SEED_MATCHES.length > 0;
}

export function buildSeedMatches() {
  return Array.isArray(INITIAL_SEED_MATCHES) ? INITIAL_SEED_MATCHES.map(normalizeMatchRecord) : [];
}

function normalizeMatchRecord(m, idx) {
  const res = m.res === 'D' ? 'D' : (m.res === 'E' ? 'E' : 'V');
  const monthIdx = Number.isFinite(Number(m.monthIdx)) ? Math.max(0, Math.min(11, Number(m.monthIdx))) : 0;
  const deck = String(m.deck || '').trim();
  const pod = Math.max(2, Number(m.pod) || (Array.isArray(m.players) ? m.players.length + 1 : 2));
  return {
    n: Number(m.n) || (idx + 1),
    id: String(m.id || `CMD-${String(idx + 1).padStart(3, '0')}`),
    format: String(m.format || 'commander'),
    monthIdx,
    month: MONTHS[monthIdx] || String(m.month || 'Janeiro'),
    year: String(m.year || new Date().getFullYear()),
    deckIdx: Number.isFinite(Number(m.deckIdx)) ? Number(m.deckIdx) : -1,
    deck,
    borrowed: Boolean(m.borrowed || deck.toLowerCase().includes('(emprestado)') || deck.toLowerCase().includes('(borrowed)')),
    res,
    resLabel: res === 'V' ? 'Vitória' : (res === 'D' ? 'Derrota' : 'Empate'),
    pod,
    players: Array.isArray(m.players) ? m.players.filter(Boolean) : [],
    winnerPlayer: String(m.winnerPlayer || ''),
    enemyCmds: Array.isArray(m.enemyCmds) ? m.enemyCmds.filter(Boolean) : [],
    ordem: String(m.ordem || ''),
    oppStr: String(m.oppStr || ''),
    note: String(m.note || ''),
    turns: Number(m.turns) > 0 ? Number(m.turns) : null,
    date: String(m.date || ''),
    ...(m.sharedMatchId ? { sharedMatchId: String(m.sharedMatchId).slice(0, 64) } : {}),
    ...(Array.isArray(m.friendTags) && m.friendTags.length ? {
      friendTags: m.friendTags
        .filter(t => t && typeof t.uid === 'string' && t.uid.trim())
        .map(t => ({
          uid: String(t.uid).trim(),
          name: String(t.name || '').trim().slice(0, 60),
          cmd: String(t.cmd || '').trim().slice(0, 160)
        }))
    } : {}),
    ...(Array.isArray(m.rawOpponents) ? { rawOpponents: m.rawOpponents } : {}),
    ...(m.playerConceded ? { playerConceded: true } : {}),
    isDemo: Boolean(m.isDemo),
    pending: Boolean(m.pending)
  };
}

function loadHubMatches() {
  const stored = readJson(STORAGE_KEYS.HUB_MATCHES, null);
  if (Array.isArray(stored)) {
    return stored.map(normalizeMatchRecord);
  }
  const base = buildSeedMatches();
  const legacyPending = readJson(STORAGE_KEYS.PENDING_REPORTS, []);
  const seedIds = new Set(base.map(m => m.id));
  const extra = Array.isArray(legacyPending)
    ? legacyPending
        .map(m => ({ ...m, format: m.format || 'commander', pending: true }))
        .filter(m => !((m.format || 'commander') === 'commander' && seedIds.has(m.id)))
    : [];
  const merged = base.concat(extra).map(normalizeMatchRecord);
  if (merged.length > 0) {
    writeJson(STORAGE_KEYS.HUB_MATCHES, merged, { silent: true });
  }
  return merged;
}

let hubMatches = loadHubMatches();
let activeMatchesCache = [];
const deletedMatches = pruneTombstoneMap(readJson(STORAGE_KEYS.DELETED_MATCHES, {}), 250);

function saveDeletedMatches({ silent = true } = {}) {
  writeJson(STORAGE_KEYS.DELETED_MATCHES, deletedMatches, { silent });
}

export function getDeletedMatches() {
  return { ...deletedMatches };
}

export function replaceDeletedMatches(mapObj, { silent = true } = {}) {
  Object.keys(deletedMatches).forEach(k => delete deletedMatches[k]);
  Object.assign(deletedMatches, pruneTombstoneMap(mapObj, 250));
  saveDeletedMatches({ silent });
}

function persistHubMatches({ silent = false } = {}) {
  writeJson(STORAGE_KEYS.HUB_MATCHES, hubMatches, { silent });
}

export function rebuildMatches() {
  activeMatchesCache = hubMatches.filter(m => (m.format || 'commander') === activeFormatKey);
}

rebuildMatches();

export function getAllMatches() {
  return hubMatches;
}

export function getMatches() {
  return activeMatchesCache;
}

export function getFormatMatches(fmtKey) {
  return hubMatches.filter(m => (m.format || 'commander') === fmtKey);
}

export function getFormatPendingMatches(fmtKey = activeFormatKey) {
  return hubMatches.filter(m => (m.format || 'commander') === fmtKey && m.pending);
}

export function getPendingMatches() {
  return hubMatches.filter(m => m.pending);
}

export function isDemoMode() {
  return hubMatches.length > 0 && hubMatches.every(m => m.isDemo);
}

export function loadDemoMatches() {
  hubMatches = DEMO_MATCHES.map(normalizeMatchRecord);
  setActiveFormat('commander');
  resetProfileFilters();
  persistHubMatches();
  rebuildMatches();
  return hubMatches.length;
}

export function clearDemoMatches() {
  hubMatches = hubMatches.filter(m => !m.isDemo);
  resetProfileFilters();
  persistHubMatches();
  rebuildMatches();
}

export function addPendingMatch(match) {
  const rec = normalizeMatchRecord({ ...match, isDemo: false, pending: true }, hubMatches.length);
  const tKey = matchTombstoneKey(rec.id, rec.format);
  if (tKey && deletedMatches[tKey]) {
    delete deletedMatches[tKey];
    saveDeletedMatches({ silent: true });
  }
  hubMatches.push(rec);
  persistHubMatches();
  rebuildMatches();
  return rec;
}

export function removePendingMatchById(id, fmtKey = activeFormatKey) {
  return deleteMatchById(id, fmtKey);
}

export function deleteMatchById(id, fmtKey = activeFormatKey) {
  const idx = hubMatches.findIndex(x => x.id === id && (x.format || 'commander') === fmtKey);
  if (idx < 0) return null;
  const removed = hubMatches.splice(idx, 1)[0];
  if (removed && !removed.isDemo) {
    const tKey = matchTombstoneKey(removed.id, removed.format || fmtKey);
    if (tKey) {
      deletedMatches[tKey] = new Date().toISOString();
      saveDeletedMatches({ silent: true });
    }
  }
  persistHubMatches();
  rebuildMatches();
  return removed;
}

export function updateMatchById(id, patch, fmtKey = activeFormatKey) {
  const idx = hubMatches.findIndex(x => x.id === id && (x.format || 'commander') === fmtKey);
  if (idx < 0) return null;
  const cur = hubMatches[idx];
  const next = normalizeMatchRecord({ ...cur, ...patch, id: cur.id, format: cur.format }, idx);
  hubMatches[idx] = next;
  persistHubMatches();
  rebuildMatches();
  return next;
}

export function reassignDeckMatches(fromDeckKey, toDeckKey, fmtKey = activeFormatKey) {
  const src = String(fromDeckKey || '').trim();
  const dst = String(toDeckKey || '').trim();
  const safeFmt = String(fmtKey || activeFormatKey || 'commander');
  if (!src || !dst || src === dst) return { movedCount: 0 };
  const dstBorrowed = /\((?:emprestado|borrowed)\)/i.test(dst);
  let movedCount = 0;
  for (let i = 0; i < hubMatches.length; i++) {
    const m = hubMatches[i];
    if (!m || m.isDemo) continue;
    if ((m.format || 'commander') !== safeFmt) continue;
    if (String(m.deck || '').trim() !== src) continue;
    hubMatches[i] = normalizeMatchRecord({
      ...m,
      deck: dst,
      borrowed: dstBorrowed
    }, i);
    movedCount++;
  }
  if (movedCount > 0) {
    persistHubMatches();
    rebuildMatches();
  }
  return { movedCount };
}

export function upsertMatchBySharedId(sharedMatchId, matchData, fmtKey = activeFormatKey) {
  const safeShared = String(sharedMatchId || '').trim();
  const safeFmt = String(fmtKey || (matchData && matchData.format) || activeFormatKey || 'commander');
  if (safeShared) {
    const existingIdx = hubMatches.findIndex(
      x => x.sharedMatchId === safeShared && (x.format || 'commander') === safeFmt
    );
    if (existingIdx >= 0) {
      const cur = hubMatches[existingIdx];
      const merged = normalizeMatchRecord({
        ...cur,
        ...matchData,
        id: cur.id,
        n: cur.n,
        format: cur.format,
        ordem: cur.ordem || matchData.ordem || '',
        note: cur.note || matchData.note || '',
        sharedMatchId: safeShared,
        isDemo: false,
        pending: true
      }, existingIdx);
      hubMatches[existingIdx] = merged;
      persistHubMatches();
      rebuildMatches();
      return { mode: 'updated', match: merged };
    }
  }
  const newId = nextSuggestedId(safeFmt);
  const created = addPendingMatch({
    ...matchData,
    id: newId,
    format: safeFmt,
    sharedMatchId: safeShared || undefined
  });
  return { mode: 'created', match: created };
}

export function replaceAllMatches(matchesArray, { silent = false } = {}) {
  if (!Array.isArray(matchesArray)) return;
  hubMatches = matchesArray.map(normalizeMatchRecord);
  persistHubMatches({ silent });
  removeKey(STORAGE_KEYS.PENDING_REPORTS);
  rebuildMatches();
}

export function clearAllHubMatches() {
  hubMatches = [];
  resetProfileFilters();
  persistHubMatches();
  removeKey(STORAGE_KEYS.PENDING_REPORTS);
  rebuildMatches();
}

export function resetHubToSeed() {
  hubMatches = buildSeedMatches();
  resetProfileFilters();
  persistHubMatches();
  removeKey(STORAGE_KEYS.PENDING_REPORTS);
  rebuildMatches();
}

export function nextSuggestedId(fmtKey = activeFormatKey) {
  const def = getFormatDef(fmtKey);
  const list = getFormatMatches(fmtKey);
  const used = new Set(list.map(m => m.id));
  let n = list.length + 1;
  let candidate = `${def.prefix}-${String(n).padStart(3, '0')}`;
  while (used.has(candidate)) {
    n++;
    candidate = `${def.prefix}-${String(n).padStart(3, '0')}`;
  }
  return candidate;
}

export function getFilteredMatches() {
  const q = state.quickSearch.trim().toLowerCase();
  const selectedOpps = getSelectedOpponents().map(p => p.toLowerCase());
  return activeMatchesCache.filter(m => {
    if (state.month !== 'all' && m.monthIdx !== Number(state.month)) return false;
    if (state.deck !== 'all' && m.deck !== state.deck) return false;
    if (selectedOpps.length) {
      const mPlayersLow = m.players.map(p => String(p || '').toLowerCase());
      if (!selectedOpps.every(op => mPlayersLow.includes(op))) return false;
    }
    if (state.pod === '2' && m.pod !== 2) return false;
    if (state.pod === '3' && m.pod !== 3) return false;
    if (state.pod === '4+' && m.pod < 4) return false;
    if (state.origin === 'own' && m.borrowed) return false;
    if (state.origin === 'borrowed' && !m.borrowed) return false;
    if (state.onlyFavorites && !favoriteDecks.has(m.deck)) return false;
    if (state.enemyCmdFilter && !m.enemyCmds.includes(state.enemyCmdFilter)) return false;
    if (q) {
      const hay = `${m.id} ${m.month} ${m.deck} ${m.oppStr} ${m.note}`.toLowerCase();
      if (!hay.includes(q)) return false;
    }
    return true;
  });
}
