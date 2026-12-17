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

const MC_APP_VERSION = '3.27.0';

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
  const decklistsMap = (d.decklists && typeof d.decklists === 'object') ? d.decklists : {};
  const ownerName = String((d.preferences && d.preferences.playerName) || '').trim().slice(0, 60);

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
    const bracket = (meta && meta.analysis && meta.analysis.bracket)
      ? String(meta.analysis.bracket).trim().slice(0, 24)
      : '';
    const hasDecklist = Boolean(typeof decklistsMap[cleanKey] === 'string' && decklistsMap[cleanKey].trim());

    const entry = {
      name: (customName || cleanKey).slice(0, 120),
      commander: cmd1.slice(0, 120),
      partner: partner.slice(0, 120),
      format: safeFmt,
      games: 0,
      wins: 0,
      losses: 0,
      draws: 0,
      colors: cols.slice(0, 5),
      bracket,
      hasDecklist,
      ownerUid: String(uid || ''),
      ownerName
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
    ownerName,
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

    // 3. Resolve public display names for each UID via `publicProfiles/{uid}` (get-only, zero PII/emails)
    const uids = Array.from(byUid.keys());
    const profileNames = new Map();
    const BATCH_SIZE = 15;
    for (let i = 0; i < uids.length; i += BATCH_SIZE) {
      const slice = uids.slice(i, i + BATCH_SIZE);
      const settled = await Promise.allSettled(
        slice.map(uid => fsMod.getDoc(fsMod.doc(db, 'publicProfiles', uid)))
      );
      settled.forEach((res, idx) => {
        const uid = slice[idx];
        if (res.status === 'fulfilled' && res.value && res.value.exists()) {
          const pd = res.value.data() || {};
          const dn = String(pd.displayName || '').trim().slice(0, 60);
          if (dn) profileNames.set(uid, dn);
        }
      });
    }

    for (const [uid, rec] of byUid.entries()) {
      const resolvedOwner = profileNames.get(uid)
        || String(rec.ownerName || '').trim()
        || `Jogador #${String(uid || '').slice(0, 6)}`;
      rec.ownerName = resolvedOwner;
      if (Array.isArray(rec.decks)) {
        rec.decks = rec.decks.map(dk => ({
          ...dk,
          ownerUid: String(uid || ''),
          ownerName: resolvedOwner
        }));
      }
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
  const deckEntries = [];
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

      const ownerName = String(
        dk.ownerName || u.ownerName || (u.uid ? `Jogador #${String(u.uid).slice(0, 6)}` : 'Jogador')
      ).trim();
      const fmtDef = getFormatDef(dkFmt);
      const formatLabel = isEn() ? fmtDef.en : fmtDef.pt;
      const dkColors = Array.isArray(dk.colors) ? dk.colors.slice(0, 5) : [];

      deckEntries.push({
        name: deckName,
        commander: String(dk.commander || deckName).trim(),
        partner: String(dk.partner || '').trim(),
        cmdLabel,
        ownerName,
        ownerUid: String(dk.ownerUid || u.uid || ''),
        format: dkFmt,
        formatLabel,
        games: g,
        wins: w,
        losses: l,
        draws: dr,
        wr: g > 0 ? w / g : 0,
        wrPct: g > 0 ? Math.round((w / g) * 100) : null,
        colors: dkColors,
        bracket: String(dk.bracket || '').trim(),
        hasDecklist: Boolean(dk.hasDecklist)
      });

      const normKey = cmdLabel.toLowerCase();
      const prev = commanderMap.get(normKey) || {
        key: normKey,
        name: cmdLabel,
        deckNames: new Set(),
        owners: new Set(),
        deckCount: 0,
        totalGames: 0,
        wins: 0,
        losses: 0,
        draws: 0,
        usersCount: 0,
        colors: dkColors,
        formats: new Set()
      };
      prev.deckCount += 1;
      prev.totalGames += g;
      prev.wins += w;
      prev.losses += l;
      prev.draws += dr;
      if (ownerName) prev.owners.add(ownerName);
      if (deckName && deckName.toLowerCase() !== cmdLabel.toLowerCase()) {
        prev.deckNames.add(deckName);
      }
      if (!prev.colors.length && dkColors.length) {
        prev.colors = dkColors;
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
      owners: Array.from(c.owners).sort((a, b) => a.localeCompare(b, 'pt-BR', { sensitivity: 'base' })),
      formats: Array.from(c.formats),
      wr: c.totalGames > 0 ? c.wins / c.totalGames : 0
    }));

  if (sortBy === 'wins') {
    commanders.sort((a, b) => (b.wins - a.wins) || (b.wr - a.wr) || (b.totalGames - a.totalGames));
    deckEntries.sort((a, b) => (b.wins - a.wins) || (b.wr - a.wr) || (b.games - a.games) || a.name.localeCompare(b.name, 'pt-BR'));
  } else if (sortBy === 'wr') {
    commanders.sort((a, b) => {
      const aQual = a.totalGames >= 2 ? 1 : 0;
      const bQual = b.totalGames >= 2 ? 1 : 0;
      if (aQual !== bQual) return bQual - aQual;
      return (b.wr - a.wr) || (b.wins - a.wins) || (b.totalGames - a.totalGames);
    });
    deckEntries.sort((a, b) => {
      const aTier = a.games >= 3 ? 2 : (a.games >= 1 ? 1 : 0);
      const bTier = b.games >= 3 ? 2 : (b.games >= 1 ? 1 : 0);
      if (aTier !== bTier) return bTier - aTier;
      return (b.wr - a.wr) || (b.wins - a.wins) || (b.games - a.games) || a.name.localeCompare(b.name, 'pt-BR');
    });
  } else if (sortBy === 'games') {
    commanders.sort((a, b) => (b.totalGames - a.totalGames) || (b.wins - a.wins) || (b.deckCount - a.deckCount));
    deckEntries.sort((a, b) => (b.games - a.games) || (b.wins - a.wins) || (b.wr - a.wr) || a.name.localeCompare(b.name, 'pt-BR'));
  } else {
    commanders.sort((a, b) => (b.deckCount - a.deckCount) || (b.totalGames - a.totalGames) || (b.wins - a.wins));
    deckEntries.sort((a, b) => (b.games - a.games) || (b.wins - a.wins) || a.name.localeCompare(b.name, 'pt-BR'));
  }

  const topWinners = commanders
    .filter(c => c.wins > 0)
    .slice()
    .sort((a, b) => (b.wins - a.wins) || (b.wr - a.wr))
    .slice(0, 3);

  const decksWith3Plus = deckEntries.filter(d => d.games >= 3);
  const highestWrMinGames = decksWith3Plus.length ? 3 : 1;
  const highestWrPool = decksWith3Plus.length ? decksWith3Plus : deckEntries.filter(d => d.games >= 1);
  const highestWrDeck = highestWrPool
    .slice()
    .sort((a, b) => (b.wr - a.wr) || (b.wins - a.wins) || (b.games - a.games))[0] || null;
  const mostPlayedDeck = deckEntries
    .filter(d => d.games > 0)
    .slice()
    .sort((a, b) => (b.games - a.games) || (b.wins - a.wins) || (b.wr - a.wr))[0] || null;
  const mostWinningDeck = deckEntries
    .filter(d => d.wins > 0)
    .slice()
    .sort((a, b) => (b.wins - a.wins) || (b.wr - a.wr) || (b.games - a.games))[0] || null;
  const mostPopularCommander = commanders
    .slice()
    .sort((a, b) => (b.deckCount - a.deckCount) || (b.totalGames - a.totalGames) || (b.wins - a.wins))[0] || null;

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

  const topColor = colorBars.find(b => b.games > 0) || null;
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
    deckEntries,
    topWinners,
    highlights: {
      highestWrMinGames,
      highestWrDeck,
      mostPlayedDeck,
      mostWinningDeck,
      mostPopularCommander,
      topColor
    },
    colorBars
  };
}

function csvEscapeCell(val) {
  const s = String(val == null ? '' : val).replace(/\r?\n/g, ' ');
  return /[",;\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
}

export function buildCommunityPromoSummaryText(agg, { formatFilter = 'all' } = {}) {
  const en = isEn();
  const fmtDef = formatFilter && formatFilter !== 'all' ? getFormatDef(formatFilter) : null;
  const fmtScope = fmtDef ? (en ? fmtDef.en : fmtDef.pt) : (en ? 'All Formats' : 'Todos os Formatos');
  const today = new Date().toISOString().slice(0, 10);
  const h = (agg && agg.highlights) || {};
  const lines = [];

  lines.push(en ? `BILIO — COMMUNITY STATS (${fmtScope} · ${today})` : `BILIO — MÉTRICAS DA COMUNIDADE (${fmtScope} · ${today})`);
  lines.push('================================================');
  lines.push(en ? `• ${agg.totalUsers} registered players (${agg.active30d} active in 30d)` : `• ${agg.totalUsers} jogadores registrados (${agg.active30d} ativos nos últimos 30 dias)`);
  lines.push(en ? `• ${agg.totalDecks} registered decks (${agg.uniqueCommanders} unique commanders)` : `• ${agg.totalDecks} decks registrados (${agg.uniqueCommanders} comandantes únicos)`);
  lines.push(en ? `• ${agg.totalMatches} matches logged (${agg.overallWr}% overall win rate)` : `• ${agg.totalMatches} partidas registradas (${agg.overallWr}% win rate médio)`);
  lines.push('');

  lines.push(en ? 'PLATFORM HIGHLIGHTS' : 'DESTAQUES DA PLATAFORMA');
  if (h.highestWrDeck) {
    const d = h.highestWrDeck;
    const rec = `${d.wins}${en ? 'W' : 'V'}–${d.losses}${en ? 'L' : 'D'}${d.draws ? `–${d.draws}${en ? 'D' : 'E'}` : ''}`;
    lines.push(en
      ? `• Highest Win Rate (min ${h.highestWrMinGames}g): ${d.name} (${d.wrPct}% WR · ${rec} in ${d.games}g) — Pilot: ${d.ownerName}`
      : `• Maior Win Rate da plataforma (mín. ${h.highestWrMinGames}j): ${d.name} (${d.wrPct}% WR · ${rec} em ${d.games} jogos) — Dono: ${d.ownerName}`);
  }
  if (h.mostWinningDeck) {
    const d = h.mostWinningDeck;
    lines.push(en
      ? `• Most Wins: ${d.name} (${d.wins}W in ${d.games}g · ${d.wrPct}% WR) — Pilot: ${d.ownerName}`
      : `• Deck com mais vitórias: ${d.name} (${d.wins}V em ${d.games} jogos · ${d.wrPct}% WR) — Dono: ${d.ownerName}`);
  }
  if (h.mostPlayedDeck) {
    const d = h.mostPlayedDeck;
    lines.push(en
      ? `• Most Played Deck: ${d.name} (${d.games} matches · ${d.wrPct}% WR) — Pilot: ${d.ownerName}`
      : `• Deck mais jogado: ${d.name} (${d.games} partidas · ${d.wrPct}% WR) — Dono: ${d.ownerName}`);
  }
  if (h.mostPopularCommander) {
    const c = h.mostPopularCommander;
    lines.push(en
      ? `• Most Popular Commander: ${c.name} (${c.deckCount} decks across ${c.usersCount} players)`
      : `• Comandante mais popular: ${c.name} (${c.deckCount} decks entre ${c.usersCount} jogadores)`);
  }
  if (h.topColor) {
    lines.push(en
      ? `• Most Played Color: ${h.topColor.label} (${h.topColor.pct}% share · ${h.topColor.wr}% WR)`
      : `• Cor mais jogada: ${h.topColor.label} (${h.topColor.pct}% das mesas · ${h.topColor.wr}% WR)`);
  }

  const topWrList = (agg.deckEntries || [])
    .filter(d => d.games >= h.highestWrMinGames)
    .slice()
    .sort((a, b) => (b.wr - a.wr) || (b.wins - a.wins) || (b.games - a.games))
    .slice(0, 5);
  if (topWrList.length) {
    lines.push('');
    lines.push(en ? `TOP 5 DECKS BY WIN RATE (MIN ${h.highestWrMinGames} GAMES)` : `TOP 5 DECKS POR WIN RATE (MÍN. ${h.highestWrMinGames} JOGOS)`);
    topWrList.forEach((d, idx) => {
      lines.push(`${idx + 1}. ${d.name} — ${d.wrPct}% WR (${d.wins}${en ? 'W' : 'V'}-${d.losses}${en ? 'L' : 'D'}, ${d.games}j) · ${en ? 'Owner' : 'Dono'}: ${d.ownerName}`);
    });
  }

  const topCmdList = (agg.commanders || [])
    .slice()
    .sort((a, b) => (b.deckCount - a.deckCount) || (b.totalGames - a.totalGames))
    .slice(0, 5);
  if (topCmdList.length) {
    lines.push('');
    lines.push(en ? 'TOP 5 MOST REGISTERED COMMANDERS' : 'TOP 5 COMANDANTES MAIS REGISTRADOS');
    topCmdList.forEach((c, idx) => {
      const wrStr = c.totalGames > 0 ? ` · ${Math.round(c.wr * 100)}% WR` : '';
      lines.push(`${idx + 1}. ${c.name} — ${c.deckCount} ${c.deckCount === 1 ? 'deck' : 'decks'} (${c.totalGames}j${wrStr})`);
    });
  }

  return lines.join('\n');
}

export function buildCommunityDecksCsv(agg) {
  const en = isEn();
  const headers = en
    ? ['Owner', 'Deck', 'Commander', 'Partner', 'Format', 'Colors', 'Games', 'Wins', 'Losses', 'Draws', 'WinRate (%)', 'Bracket', 'Has Decklist']
    : ['Dono', 'Deck', 'Comandante', 'Partner', 'Formato', 'Cores', 'Partidas', 'Vitórias', 'Derrotas', 'Empates', 'WinRate (%)', 'Bracket', 'Tem Decklist'];
  const rows = [headers.map(csvEscapeCell).join(',')];
  const list = Array.isArray(agg && agg.deckEntries) ? agg.deckEntries : [];
  for (const d of list) {
    rows.push([
      d.ownerName,
      d.name,
      d.commander,
      d.partner || '',
      d.formatLabel || d.format,
      (d.colors || []).join(''),
      d.games,
      d.wins,
      d.losses,
      d.draws,
      d.wrPct == null ? '' : d.wrPct,
      d.bracket || '',
      d.hasDecklist ? (en ? 'Yes' : 'Sim') : (en ? 'No' : 'Não')
    ].map(csvEscapeCell).join(','));
  }
  return `\uFEFF${rows.join('\r\n')}`;
}

export function buildCommunityMetricsJson(agg, { formatFilter = 'all' } = {}) {
  const payload = {
    exportedAt: new Date().toISOString(),
    app: 'bilio',
    appVersion: MC_APP_VERSION,
    formatFilter: formatFilter || 'all',
    summary: {
      totalUsers: agg.totalUsers,
      active7d: agg.active7d,
      active30d: agg.active30d,
      totalMatches: agg.totalMatches,
      totalWins: agg.totalWins,
      totalLosses: agg.totalLosses,
      totalDraws: agg.totalDraws,
      overallWrPct: agg.overallWr,
      totalDecks: agg.totalDecks,
      uniqueCommanders: agg.uniqueCommanders
    },
    highlights: agg.highlights,
    formats: agg.formats,
    colors: (agg.colorBars || []).map(({ code, label, games, wins, wr, pct }) => ({
      code, label, games, wins, wrPct: wr, sharePct: pct
    })),
    commanders: (agg.commanders || []).map(c => ({
      name: c.name,
      deckCount: c.deckCount,
      usersCount: c.usersCount,
      owners: c.owners || [],
      deckNames: c.deckNames || [],
      totalGames: c.totalGames,
      wins: c.wins,
      losses: c.losses,
      draws: c.draws,
      wrPct: c.totalGames > 0 ? Math.round(c.wr * 100) : null,
      colors: c.colors || [],
      formats: c.formats || []
    })),
    decks: (agg.deckEntries || []).map(d => ({
      owner: d.ownerName,
      deck: d.name,
      commander: d.commander,
      partner: d.partner || '',
      format: d.format,
      formatLabel: d.formatLabel,
      colors: d.colors || [],
      games: d.games,
      wins: d.wins,
      losses: d.losses,
      draws: d.draws,
      wrPct: d.wrPct,
      bracket: d.bracket || '',
      hasDecklist: Boolean(d.hasDecklist)
    }))
  };
  return JSON.stringify(payload, null, 2);
}
