import { onStorageMutated } from '../storage/storage.service.js';
import { getFormatDef } from '../../lib/config/formats.config.js';
import { isEn } from '../i18n.service.js';
import { getAllMatches, isDemoMode } from '../../lib/data/matches.repository.js';
import {
  registeredDecks,
  deckDisplayName,
  getDeckCommanderInfo,
  getDeckColorIdentity,
  getEnemyCmdColorIdentity
} from '../../lib/decks/deck-style.service.js';
import { MANA_ORDER, MANA_DEFS, COLORLESS_DEF } from '../../lib/constants/mana-identity.data.js';
import { cloudState, getCloudRuntime, onCloudAuthChange, notifyCloudUi } from './firebase.service.js';

const MC_APP_VERSION = '2.7.1';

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

function mcExtractRecordFromRawHub(uid, hubData) {
  const d = hubData && typeof hubData === 'object' ? hubData : {};
  const rawMatches = Array.isArray(d.matches) ? d.matches.filter(m => m && !m.isDemo) : [];
  const rawRegDecks = Array.isArray(d.registeredDecks) ? d.registeredDecks : [];
  const metaMap = (d.deckMeta && typeof d.deckMeta === 'object') ? d.deckMeta : {};

  const matchesByFormat = {};
  const colors = { W: 0, U: 0, B: 0, R: 0, G: 0, C: 0 };
  const colorWins = { W: 0, U: 0, B: 0, R: 0, G: 0, C: 0 };
  const deckMap = new Map();
  let totalWins = 0;
  let totalLosses = 0;
  let totalDraws = 0;

  const resolveColorsForRemoteDeck = (rawKey, meta) => {
    if (meta && Array.isArray(meta.colors) && meta.colors.length) {
      return MANA_ORDER.filter(c => meta.colors.includes(c));
    }
    if (meta && meta.cmd1) {
      const merged = new Set();
      const c1 = getEnemyCmdColorIdentity(meta.cmd1);
      if (Array.isArray(c1)) c1.forEach(x => merged.add(x));
      if (meta.partner && meta.cmd2) {
        const c2 = getEnemyCmdColorIdentity(meta.cmd2);
        if (Array.isArray(c2)) c2.forEach(x => merged.add(x));
      }
      if (merged.size > 0) return MANA_ORDER.filter(c => merged.has(c));
    }
    const direct = getEnemyCmdColorIdentity(rawKey);
    return Array.isArray(direct) ? direct : [];
  };

  const ensureDeck = (rawKey, fmtKey) => {
    const cleanKey = String(rawKey || '').trim();
    if (!cleanKey) return null;
    if (/\((?:emprestado|borrowed)\)/i.test(cleanKey)) return null;
    const safeFmt = String(fmtKey || 'commander').trim().slice(0, 32) || 'commander';
    const mapKey = `${safeFmt}::${cleanKey.toLowerCase()}`;
    if (deckMap.has(mapKey)) return deckMap.get(mapKey);

    const meta = metaMap[cleanKey] && typeof metaMap[cleanKey] === 'object' ? metaMap[cleanKey] : null;
    const customName = meta && meta.customName ? String(meta.customName).trim() : '';
    const cmd1 = meta && meta.cmd1 ? String(meta.cmd1).trim() : cleanKey;
    const partner = meta && meta.partner && meta.cmd2 ? String(meta.cmd2).trim() : '';
    const cols = resolveColorsForRemoteDeck(cleanKey, meta);

    const entry = {
      name: (customName || cleanKey).slice(0, 120),
      commander: cmd1.slice(0, 120),
      partner: partner.slice(0, 120),
      format: safeFmt,
      games: 0,
      wins: 0,
      losses: 0,
      draws: 0,
      colors: cols.slice(0, 5)
    };
    deckMap.set(mapKey, entry);
    return entry;
  };

  for (const reg of rawRegDecks) {
    if (reg && typeof reg.deck === 'string' && reg.deck.trim()) {
      ensureDeck(reg.deck, reg.format || 'commander');
    }
  }

  for (const m of rawMatches) {
    const fmtKey = String(m.format || 'commander').trim().slice(0, 32) || 'commander';
    if (Object.keys(matchesByFormat).length < 20 || Object.prototype.hasOwnProperty.call(matchesByFormat, fmtKey)) {
      matchesByFormat[fmtKey] = (matchesByFormat[fmtKey] || 0) + 1;
    }

    const res = m.res === 'V' ? 'V' : (m.res === 'E' ? 'E' : 'D');
    if (res === 'V') totalWins++;
    else if (res === 'E') totalDraws++;
    else totalLosses++;

    if (m.deck) {
      const entry = !m.borrowed ? ensureDeck(m.deck, fmtKey) : null;
      if (entry) {
        entry.games += 1;
        if (res === 'V') entry.wins += 1;
        else if (res === 'E') entry.draws += 1;
        else entry.losses += 1;
      }

      const meta = metaMap[m.deck] && typeof metaMap[m.deck] === 'object' ? metaMap[m.deck] : null;
      const cols = resolveColorsForRemoteDeck(m.deck, meta);
      if (cols.length) {
        for (const c of cols) {
          if (Object.prototype.hasOwnProperty.call(colors, c)) {
            colors[c] += 1;
            if (res === 'V') colorWins[c] += 1;
          }
        }
      } else {
        colors.C += 1;
        if (res === 'V') colorWins.C += 1;
      }
    }
  }

  const allDecks = Array.from(deckMap.values());
  const lastActiveMs = Math.max(
    mcTimestampToMs(d.updatedAt),
    mcTimestampToMs(d.exportedAt)
  );

  return {
    uid: String(uid || ''),
    source: 'hub',
    totalMatches: rawMatches.length,
    totalWins,
    totalLosses,
    totalDraws,
    deckCount: allDecks.length,
    matchesByFormat,
    decks: allDecks,
    colors,
    colorWins,
    lastActiveMs
  };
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
      wins: 0,
      losses: 0,
      draws: 0,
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

    const res = m.res === 'V' ? 'V' : (m.res === 'E' ? 'E' : 'D');
    if (m.deck) {
      const entry = !m.borrowed ? ensureDeck(m.deck, fmtKey) : null;
      if (entry) {
        entry.games += 1;
        if (res === 'V') entry.wins += 1;
        else if (res === 'E') entry.draws += 1;
        else entry.losses += 1;
      }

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
    const byUid = new Map();

    // 1. Read-only scan of all historical + current user hubs (`users/{uid}/hub/state`)
    try {
      const hubSnap = await fsMod.getDocs(fsMod.collectionGroup(db, 'hub'));
      hubSnap.forEach(docSnap => {
        const parentUserRef = docSnap.ref && docSnap.ref.parent ? docSnap.ref.parent.parent : null;
        const uid = parentUserRef && parentUserRef.id ? parentUserRef.id : docSnap.id;
        if (!uid) return;
        const rec = mcExtractRecordFromRawHub(uid, docSnap.data());
        byUid.set(uid, rec);
      });
    } catch (hubErr) {
      console.warn('[Bilio Metrics] collectionGroup(hub) fallback:', hubErr && hubErr.code ? hubErr.code : hubErr);
    }

    // 2. Merge with `userMetrics` (captures users who signed in on v2.7+ even before logging matches)
    try {
      const mSnap = await fsMod.getDocs(fsMod.collection(db, 'userMetrics'));
      mSnap.forEach(docSnap => {
        const d = docSnap.data() || {};
        const uid = docSnap.id;
        const metricActiveMs = mcTimestampToMs(d.lastActiveAt);
        if (byUid.has(uid)) {
          const cur = byUid.get(uid);
          if (metricActiveMs > cur.lastActiveMs) cur.lastActiveMs = metricActiveMs;
          return;
        }
        const uDecks = Array.isArray(d.decks) ? d.decks : [];
        let w = 0, l = 0, dr = 0;
        uDecks.forEach(dk => {
          w += Math.max(0, Number(dk && dk.wins) || 0);
          l += Math.max(0, Number(dk && dk.losses) || 0);
          dr += Math.max(0, Number(dk && dk.draws) || 0);
        });
        byUid.set(uid, {
          uid,
          source: 'metrics',
          totalMatches: Number(d.totalMatches) || 0,
          totalWins: w,
          totalLosses: l,
          totalDraws: dr,
          deckCount: Number(d.deckCount) || uDecks.length,
          matchesByFormat: (d.matchesByFormat && typeof d.matchesByFormat === 'object') ? d.matchesByFormat : {},
          decks: uDecks,
          colors: (d.colors && typeof d.colors === 'object') ? d.colors : {},
          colorWins: {},
          lastActiveMs: metricActiveMs
        });
      });
    } catch (mErr) {
      if (byUid.size === 0) throw mErr;
    }

    metricsState.docs = Array.from(byUid.values());
    metricsState.loaded = true;
    metricsState.loading = false;
    metricsState.error = '';
    metricsState.lastFetchedAt = new Date().toISOString();
    notifyCloudUi();
    return { ok: true, count: metricsState.docs.length };
  } catch (err) {
    metricsState.loading = false;
    metricsState.error = err && err.code ? String(err.code) : 'metrics_read_failed';
    notifyCloudUi();
    return { ok: false, reason: metricsState.error };
  }
}

export function aggregateCommunityMetrics(docs, { formatFilter = 'all', sortBy = 'decks', nowMs = Date.now() } = {}) {
  const list = Array.isArray(docs) ? docs : [];
  const DAY_MS = 86400000;
  const safeFmt = String(formatFilter || 'all');

  const totalUsers = list.length;
  let active7d = 0;
  let active30d = 0;
  let totalMatches = 0;
  let totalWins = 0;
  let totalLosses = 0;
  let totalDraws = 0;
  let totalDecks = 0;

  const formatMap = new Map();
  const commanderMap = new Map();
  const colorTotals = { W: 0, U: 0, B: 0, R: 0, G: 0, C: 0 };
  const colorWins = { W: 0, U: 0, B: 0, R: 0, G: 0, C: 0 };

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
      totalWins += Math.max(0, Number(u.totalWins) || 0);
      totalLosses += Math.max(0, Number(u.totalLosses) || 0);
      totalDraws += Math.max(0, Number(u.totalDraws) || 0);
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

      const g = Math.max(0, Number(dk.games) || 0);
      const w = Math.max(0, Number(dk.wins) || 0);
      const l = Math.max(0, Number(dk.losses) || 0);
      const dr = Math.max(0, Number(dk.draws) || 0);

      if (safeFmt !== 'all') {
        totalDecks += 1;
        totalWins += w;
        totalLosses += l;
        totalDraws += dr;
      }

      const cmdLabel = dk.partner
        ? `${String(dk.commander || dk.name || '').trim()} // ${String(dk.partner).trim()}`
        : String(dk.commander || dk.name || '').trim();
      const deckName = String(dk.name || cmdLabel || '').trim();
      if (!cmdLabel) continue;

      const normKey = cmdLabel.toLowerCase();
      const prev = commanderMap.get(normKey) || {
        key: normKey,
        name: cmdLabel,
        deckNames: new Set(),
        deckCount: 0,
        totalGames: 0,
        wins: 0,
        losses: 0,
        draws: 0,
        usersCount: 0,
        colors: Array.isArray(dk.colors) ? dk.colors.slice(0, 5) : [],
        formats: new Set()
      };
      prev.deckCount += 1;
      prev.totalGames += g;
      prev.wins += w;
      prev.losses += l;
      prev.draws += dr;
      if (deckName && deckName.toLowerCase() !== cmdLabel.toLowerCase()) {
        prev.deckNames.add(deckName);
      }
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
    const uColWins = u.colorWins || {};
    if (safeFmt === 'all') {
      for (const c of ['W', 'U', 'B', 'R', 'G', 'C']) {
        colorTotals[c] += Math.max(0, Number(uCols[c]) || 0);
        colorWins[c] += Math.max(0, Number(uColWins[c]) || 0);
      }
    } else {
      for (const dk of uDecks) {
        if (!dk || String(dk.format || 'commander') !== safeFmt) continue;
        const g = Math.max(0, Number(dk.games) || 0);
        const w = Math.max(0, Number(dk.wins) || 0);
        if (!g) continue;
        const cols = Array.isArray(dk.colors) ? dk.colors : [];
        if (cols.length) {
          for (const c of cols) {
            if (Object.prototype.hasOwnProperty.call(colorTotals, c)) {
              colorTotals[c] += g;
              colorWins[c] += w;
            }
          }
        } else {
          colorTotals.C += g;
          colorWins.C += w;
        }
      }
    }
  }

  const formats = Array.from(formatMap.values())
    .map(f => {
      const def = getFormatDef(f.key);
      return { ...f, label: isEn() ? def.en : def.pt };
    })
    .sort((a, b) => (b.matches - a.matches) || (b.users - a.users));

  const commanders = Array.from(commanderMap.values())
    .map(c => ({
      ...c,
      deckNames: Array.from(c.deckNames).slice(0, 6),
      formats: Array.from(c.formats),
      wr: c.totalGames > 0 ? c.wins / c.totalGames : 0
    }));

  if (sortBy === 'wins') {
    commanders.sort((a, b) => (b.wins - a.wins) || (b.wr - a.wr) || (b.totalGames - a.totalGames));
  } else if (sortBy === 'wr') {
    commanders.sort((a, b) => {
      const aQual = a.totalGames >= 2 ? 1 : 0;
      const bQual = b.totalGames >= 2 ? 1 : 0;
      if (aQual !== bQual) return bQual - aQual;
      return (b.wr - a.wr) || (b.wins - a.wins) || (b.totalGames - a.totalGames);
    });
  } else if (sortBy === 'games') {
    commanders.sort((a, b) => (b.totalGames - a.totalGames) || (b.wins - a.wins) || (b.deckCount - a.deckCount));
  } else {
    commanders.sort((a, b) => (b.deckCount - a.deckCount) || (b.totalGames - a.totalGames) || (b.wins - a.wins));
  }

  const topWinners = commanders
    .filter(c => c.wins > 0)
    .slice()
    .sort((a, b) => (b.wins - a.wins) || (b.wr - a.wr))
    .slice(0, 3);

  const colorSum = Math.max(1, Object.values(colorTotals).reduce((acc, v) => acc + v, 0));
  const colorBars = [...MANA_ORDER, 'C']
    .map(code => {
      const def = code === 'C' ? COLORLESS_DEF : MANA_DEFS[code];
      const games = colorTotals[code] || 0;
      const wins = colorWins[code] || 0;
      return {
        code,
        label: isEn() ? def.en : def.pt,
        games,
        wins,
        wr: games > 0 ? Math.round((wins / games) * 100) : 0,
        pct: Math.round((games / colorSum) * 100),
        bg: def.bg,
        fg: def.fg,
        svg: def.svg
      };
    })
    .filter(x => x.code !== 'C' || x.games > 0)
    .sort((a, b) => b.games - a.games);

  const outcomeTotal = totalWins + totalLosses + totalDraws;
  const overallWr = outcomeTotal > 0 ? Math.round((totalWins / outcomeTotal) * 100) : 0;

  return {
    totalUsers,
    active7d,
    active30d,
    totalMatches,
    totalWins,
    totalLosses,
    totalDraws,
    overallWr,
    totalDecks,
    uniqueCommanders: commanders.length,
    formats,
    commanders,
    topWinners,
    colorBars
  };
}
