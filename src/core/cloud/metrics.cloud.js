import { onStorageMutated } from '../storage/storage.service.js';
import { getFormatDef } from '../formats/formats.config.js';
import { isEn } from '../i18n/i18n.service.js';
import { getAllMatches, isDemoMode } from '../data/matches.repository.js';
import {
  registeredDecks,
  deckDisplayName,
  getDeckCommanderInfo,
  getDeckColorIdentity
} from '../../shared/utils/deck-style.service.js';
import { MANA_ORDER, MANA_DEFS, COLORLESS_DEF } from '../../shared/constants/mana-identity.data.js';
import { cloudState, getCloudRuntime, onCloudAuthChange, notifyCloudUi } from './firebase.service.js';

const MC_APP_VERSION = '2.7.0';

let mcInitialized = false;
let mcSyncTimer = null;

export const metricsState = {
  loading: false,
  loaded: false,
  error: '',
  lastFetchedAt: '',
  docs: []
};

function mcTimestampToMs(ts) {
  if (!ts) return 0;
  if (typeof ts.toDate === 'function') {
    try { return ts.toDate().getTime(); } catch (_) { return 0; }
  }
  if (typeof ts === 'string' || typeof ts === 'number') {
    const ms = new Date(ts).getTime();
    return Number.isFinite(ms) ? ms : 0;
  }
  return 0;
}

export function buildMyMetricsPayload(uid) {
  const realMatches = isDemoMode() ? [] : getAllMatches().filter(m => m && !m.isDemo);
  const matchesByFormat = {};
  const colors = { W: 0, U: 0, B: 0, R: 0, G: 0, C: 0 };
  const deckMap = new Map();

  const ensureDeck = (rawKey, fmtKey) => {
    const cleanKey = String(rawKey || '').trim();
    if (!cleanKey) return null;
    if (/\((?:emprestado|borrowed)\)/i.test(cleanKey)) return null;
    const safeFmt = String(fmtKey || 'commander').trim().slice(0, 32) || 'commander';
    const mapKey = `${safeFmt}::${cleanKey.toLowerCase()}`;
    if (deckMap.has(mapKey)) return deckMap.get(mapKey);

    const info = getDeckCommanderInfo(cleanKey);
    const cols = getDeckColorIdentity(cleanKey);
    const disp = deckDisplayName(cleanKey).replace(/\s*\((?:emprestado|borrowed)\)/i, '').trim();
    const entry = {
      name: disp.slice(0, 120),
      commander: String((info && info.cmd1) || disp).slice(0, 120),
      partner: String((info && info.partner && info.cmd2) ? info.cmd2 : '').slice(0, 120),
      format: safeFmt,
      games: 0,
      colors: Array.isArray(cols) ? cols.slice(0, 5) : []
    };
    deckMap.set(mapKey, entry);
    return entry;
  };

  for (const reg of registeredDecks) {
    if (reg && reg.deck) ensureDeck(reg.deck, reg.format || 'commander');
  }

  for (const m of realMatches) {
    const fmtKey = String(m.format || 'commander').trim().slice(0, 32) || 'commander';
    if (Object.keys(matchesByFormat).length < 20 || Object.prototype.hasOwnProperty.call(matchesByFormat, fmtKey)) {
      matchesByFormat[fmtKey] = (matchesByFormat[fmtKey] || 0) + 1;
    }

    if (m.deck) {
      const entry = !m.borrowed ? ensureDeck(m.deck, fmtKey) : null;
      if (entry) entry.games += 1;

      const cols = getDeckColorIdentity(m.deck);
      if (Array.isArray(cols) && cols.length) {
        for (const c of cols) {
          if (Object.prototype.hasOwnProperty.call(colors, c)) colors[c] += 1;
        }
      } else {
        colors.C += 1;
      }
    }
  }

  const allDecks = Array.from(deckMap.values());
  const decks = allDecks
    .sort((a, b) => (b.games - a.games) || a.name.localeCompare(b.name, 'pt-BR'))
    .slice(0, 80);

  return {
    uid: String(uid || ''),
    totalMatches: Math.max(0, Math.min(100000, Math.floor(realMatches.length))),
    deckCount: Math.max(0, Math.min(500, Math.floor(allDecks.length))),
    matchesByFormat,
    decks,
    colors,
    appVersion: MC_APP_VERSION
  };
}

async function mcPushMyMetricsNow(user) {
  if (!user || !user.uid || isDemoMode()) return false;
  const { db, loadSdk } = getCloudRuntime();
  if (!db) return false;
  try {
    const { fsMod } = await loadSdk();
    const payload = buildMyMetricsPayload(user.uid);
    await fsMod.setDoc(fsMod.doc(db, 'userMetrics', user.uid), {
      ...payload,
      lastActiveAt: fsMod.serverTimestamp()
    });
    return true;
  } catch (err) {
    console.warn('[Bilio Metrics] sync skipped:', err && err.code ? err.code : err);
    return false;
  }
}

export function scheduleMyMetricsSync() {
  if (!cloudState.user || isDemoMode()) return;
  clearTimeout(mcSyncTimer);
  mcSyncTimer = setTimeout(() => {
    if (cloudState.user) mcPushMyMetricsNow(cloudState.user);
  }, 1500);
}

export function initMetricsCloud() {
  if (mcInitialized) return;
  mcInitialized = true;

  onCloudAuthChange(user => {
    if (user && user.uid) {
      mcPushMyMetricsNow(user);
    } else {
      clearTimeout(mcSyncTimer);
      metricsState.loading = false;
      metricsState.loaded = false;
      metricsState.error = '';
      metricsState.lastFetchedAt = '';
      metricsState.docs = [];
    }
  });

  onStorageMutated(() => {
    if (cloudState.user) scheduleMyMetricsSync();
  });
}

export async function loadAdminMetrics({ force = false } = {}) {
  if (!cloudState.isAdmin || !cloudState.user) {
    return { ok: false, reason: 'unauthorized' };
  }
  if (metricsState.loading) return { ok: false, reason: 'busy' };
  if (metricsState.loaded && !force) return { ok: true };

  const { db, loadSdk } = getCloudRuntime();
  if (!db) return { ok: false, reason: 'no_db' };

  metricsState.loading = true;
  metricsState.error = '';
  notifyCloudUi();

  try {
    const { fsMod } = await loadSdk();
    const snap = await fsMod.getDocs(fsMod.collection(db, 'userMetrics'));
    const docs = [];
    snap.forEach(docSnap => {
      const d = docSnap.data() || {};
      docs.push({
        uid: docSnap.id,
        totalMatches: Number(d.totalMatches) || 0,
        deckCount: Number(d.deckCount) || 0,
        matchesByFormat: (d.matchesByFormat && typeof d.matchesByFormat === 'object') ? d.matchesByFormat : {},
        decks: Array.isArray(d.decks) ? d.decks : [],
        colors: (d.colors && typeof d.colors === 'object') ? d.colors : {},
        appVersion: String(d.appVersion || ''),
        lastActiveMs: mcTimestampToMs(d.lastActiveAt)
      });
    });
    metricsState.docs = docs;
    metricsState.loaded = true;
    metricsState.loading = false;
    metricsState.error = '';
    metricsState.lastFetchedAt = new Date().toISOString();
    notifyCloudUi();
    return { ok: true, count: docs.length };
  } catch (err) {
    metricsState.loading = false;
    metricsState.error = err && err.code ? String(err.code) : 'metrics_read_failed';
    notifyCloudUi();
    return { ok: false, reason: metricsState.error };
  }
}

export function aggregateCommunityMetrics(docs, { formatFilter = 'all', nowMs = Date.now() } = {}) {
  const list = Array.isArray(docs) ? docs : [];
  const DAY_MS = 86400000;
  const safeFmt = String(formatFilter || 'all');

  let totalUsers = list.length;
  let active7d = 0;
  let active30d = 0;
  let totalMatches = 0;
  let totalDecks = 0;

  const formatMap = new Map();
  const commanderMap = new Map();
  const colorTotals = { W: 0, U: 0, B: 0, R: 0, G: 0, C: 0 };

  for (const u of list) {
    if (u.lastActiveMs && (nowMs - u.lastActiveMs) <= 7 * DAY_MS) active7d++;
    if (u.lastActiveMs && (nowMs - u.lastActiveMs) <= 30 * DAY_MS) active30d++;

    const fmtObj = u.matchesByFormat || {};
    for (const [fk, cnt] of Object.entries(fmtObj)) {
      const n = Math.max(0, Number(cnt) || 0);
      if (n <= 0) continue;
      const prev = formatMap.get(fk) || { key: fk, matches: 0, users: 0 };
      prev.matches += n;
      prev.users += 1;
      formatMap.set(fk, prev);
    }

    if (safeFmt === 'all') {
      totalMatches += Math.max(0, Number(u.totalMatches) || 0);
      totalDecks += Math.max(0, Number(u.deckCount) || 0);
    } else {
      totalMatches += Math.max(0, Number(fmtObj[safeFmt]) || 0);
    }

    const uDecks = Array.isArray(u.decks) ? u.decks : [];
    const seenCmdForUser = new Set();
    for (const dk of uDecks) {
      if (!dk) continue;
      const dkFmt = String(dk.format || 'commander');
      if (safeFmt !== 'all' && dkFmt !== safeFmt) continue;
      if (safeFmt !== 'all') totalDecks += 1;

      const label = dk.partner
        ? `${String(dk.commander || dk.name || '').trim()} // ${String(dk.partner).trim()}`
        : String(dk.commander || dk.name || '').trim();
      if (!label) continue;

      const normKey = label.toLowerCase();
      const prev = commanderMap.get(normKey) || {
        key: normKey,
        name: label,
        deckCount: 0,
        totalGames: 0,
        usersCount: 0,
        colors: Array.isArray(dk.colors) ? dk.colors.slice(0, 5) : [],
        formats: new Set()
      };
      prev.deckCount += 1;
      prev.totalGames += Math.max(0, Number(dk.games) || 0);
      if (!prev.colors.length && Array.isArray(dk.colors) && dk.colors.length) {
        prev.colors = dk.colors.slice(0, 5);
      }
      prev.formats.add(dkFmt);
      if (!seenCmdForUser.has(normKey)) {
        seenCmdForUser.add(normKey);
        prev.usersCount += 1;
      }
      commanderMap.set(normKey, prev);
    }

    const uCols = u.colors || {};
    if (safeFmt === 'all') {
      for (const c of ['W', 'U', 'B', 'R', 'G', 'C']) {
        colorTotals[c] += Math.max(0, Number(uCols[c]) || 0);
      }
    } else {
      for (const dk of uDecks) {
        if (!dk || String(dk.format || 'commander') !== safeFmt) continue;
        const g = Math.max(0, Number(dk.games) || 0);
        if (!g) continue;
        const cols = Array.isArray(dk.colors) ? dk.colors : [];
        if (cols.length) {
          for (const c of cols) {
            if (Object.prototype.hasOwnProperty.call(colorTotals, c)) colorTotals[c] += g;
          }
        } else {
          colorTotals.C += g;
        }
      }
    }
  }

  const formats = Array.from(formatMap.values())
    .map(f => {
      const def = getFormatDef(f.key);
      return {
        ...f,
        label: isEn() ? def.en : def.pt
      };
    })
    .sort((a, b) => (b.matches - a.matches) || (b.users - a.users));

  const commanders = Array.from(commanderMap.values())
    .map(c => ({
      ...c,
      formats: Array.from(c.formats)
    }))
    .sort((a, b) => (b.deckCount - a.deckCount) || (b.totalGames - a.totalGames) || a.name.localeCompare(b.name, 'pt-BR'));

  const colorSum = Math.max(1, Object.values(colorTotals).reduce((acc, v) => acc + v, 0));
  const colorBars = [...MANA_ORDER, 'C']
    .map(code => {
      const def = code === 'C' ? COLORLESS_DEF : MANA_DEFS[code];
      const games = colorTotals[code] || 0;
      return {
        code,
        label: isEn() ? def.en : def.pt,
        games,
        pct: Math.round((games / colorSum) * 100),
        bg: def.bg,
        fg: def.fg,
        svg: def.svg
      };
    })
    .filter(x => x.code !== 'C' || x.games > 0)
    .sort((a, b) => b.games - a.games);

  return {
    totalUsers,
    active7d,
    active30d,
    totalMatches,
    totalDecks,
    uniqueCommanders: commanders.length,
    formats,
    commanders,
    colorBars
  };
}
