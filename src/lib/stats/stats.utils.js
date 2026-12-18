import { tr } from '../../services/i18n.service.js';
import { getMatches } from '../data/matches.repository.js';

export function calcStats(list) {
  let w = 0, l = 0, d = 0, expSum = 0;
  let curWin = 0, bestWin = 0, curLoss = 0, worstLoss = 0;
  for (const m of list) {
    expSum += 1 / m.pod;
    if (m.res === 'V') {
      w++; curWin++; curLoss = 0;
      if (curWin > bestWin) bestWin = curWin;
    } else if (m.res === 'D') {
      l++; curLoss++; curWin = 0;
      if (curLoss > worstLoss) worstLoss = curLoss;
    } else {
      d++; curWin = 0; curLoss = 0;
    }
  }
  const total = list.length;
  const wr = total ? w / total : 0;
  const expWr = total ? expSum / total : 0;
  let currentStreakLabel = '—';
  let currentStreakType = 'neutral';
  if (total) {
    const last = list[list.length - 1];
    let cnt = 0;
    for (let i = list.length - 1; i >= 0 && list[i].res === last.res; i--) cnt++;
    if (last.res === 'V') { currentStreakLabel = tr(`+${cnt}V seguidas`, `+${cnt}W streak`); currentStreakType = 'win'; }
    else if (last.res === 'D') { currentStreakLabel = tr(`${cnt}D seguidas`, `${cnt}L streak`); currentStreakType = 'loss'; }
    else { currentStreakLabel = tr('Empate recente', 'Recent draw'); currentStreakType = 'draw'; }
  }
  return { total, w, l, d, wr, expWr, delta: wr - expWr, bestWin, worstLoss, currentStreakLabel, currentStreakType };
}

export function calcTurnStats(list) {
  const valid = list.filter(m => Number(m.turns) > 0);
  if (!valid.length) {
    return { count: 0, avg: null, avgWin: null, avgLoss: null, winCount: 0, lossCount: 0, min: null, max: null };
  }
  const nums = valid.map(m => Number(m.turns));
  const wins = valid.filter(m => m.res === 'V').map(m => Number(m.turns));
  const losses = valid.filter(m => m.res === 'D').map(m => Number(m.turns));
  const avgOf = arr => arr.length ? arr.reduce((a, b) => a + b, 0) / arr.length : null;
  return {
    count: valid.length,
    avg: avgOf(nums),
    avgWin: avgOf(wins),
    avgLoss: avgOf(losses),
    winCount: wins.length,
    lossCount: losses.length,
    min: Math.min(...nums),
    max: Math.max(...nums)
  };
}

export function wilsonScore(w, n, z = 1.645) {
  if (!n) return 0;
  const p = w / n;
  const denom = 1 + (z * z) / n;
  const center = p + (z * z) / (2 * n);
  const margin = z * Math.sqrt((p * (1 - p) + (z * z) / (4 * n)) / n);
  return Math.max(0, (center - margin) / denom);
}

export function groupDecks(list) {
  const map = new Map();
  for (const m of list) {
    if (!map.has(m.deck)) {
      map.set(m.deck, { deck: m.deck, borrowed: m.borrowed, games: 0, w: 0, l: 0, d: 0, expSum: 0, matches: [] });
    }
    const g = map.get(m.deck);
    g.games++;
    g.expSum += 1 / m.pod;
    if (m.res === 'V') g.w++;
    else if (m.res === 'D') g.l++;
    else g.d++;
    g.matches.push(m);
  }
  return Array.from(map.values()).map(g => ({
    ...g,
    wr: g.games ? g.w / g.games : 0,
    expWr: g.games ? g.expSum / g.games : 0,
    wilson: wilsonScore(g.w, g.games),
    recent: g.matches.slice(-5).map(x => x.res)
  }));
}

export function getMatchConcededPlayers(match) {
  if (!match) return [];
  const out = [];
  const seen = new Set();
  const pushName = raw => {
    const clean = String(raw || '').trim();
    const key = clean.toLowerCase();
    if (!key || seen.has(key)) return;
    seen.add(key);
    out.push(clean);
  };
  if (Array.isArray(match.rawOpponents) && match.rawOpponents.length) {
    match.rawOpponents.forEach(o => {
      if (o && o.conceded) {
        pushName(o.player || o.cmd || 'Oponente');
      }
    });
    return out;
  }
  const oppStr = String(match.oppStr || '');
  if (/concedeu|conceded/i.test(oppStr)) {
    const regex = /\(([^)]*(?:concedeu|conceded)[^)]*)\)/gi;
    let m;
    while ((m = regex.exec(oppStr)) !== null) {
      const cleaned = m[1].replace(/\s*-?\s*(?:concedeu|conceded)/gi, '').trim();
      pushName(cleaned || 'Oponente');
    }
  }
  return out;
}

export function calcConcessionStats(list) {
  const arr = Array.isArray(list) ? list : [];
  let totalWins = 0;
  let totalLosses = 0;
  let winsWithConcede = 0;
  let matchesWithOppConcede = 0;
  let oppConcedeEvents = 0;
  let myConcedes = 0;
  const concedeWinTurns = [];
  const koWinTurns = [];

  for (const m of arr) {
    if (!m) continue;
    const concPlayers = getMatchConcededPlayers(m);
    const hasOppConcede = concPlayers.length > 0;
    if (hasOppConcede) {
      matchesWithOppConcede++;
      oppConcedeEvents += concPlayers.length;
    }
    if (m.res === 'V') {
      totalWins++;
      if (hasOppConcede) {
        winsWithConcede++;
        if (Number(m.turns) > 0) concedeWinTurns.push(Number(m.turns));
      } else if (Number(m.turns) > 0) {
        koWinTurns.push(Number(m.turns));
      }
    } else if (m.res === 'D') {
      totalLosses++;
      if (m.playerConceded) myConcedes++;
    }
  }

  const avgOf = nums => nums.length ? nums.reduce((a, b) => a + b, 0) / nums.length : null;
  const winsByKo = Math.max(0, totalWins - winsWithConcede);
  return {
    totalMatches: arr.length,
    totalWins,
    totalLosses,
    winsWithConcede,
    winsByKo,
    winsConcedeRate: totalWins > 0 ? winsWithConcede / totalWins : 0,
    matchesWithOppConcede,
    oppConcedeEvents,
    myConcedes,
    myConcedeLossRate: totalLosses > 0 ? myConcedes / totalLosses : 0,
    avgTurnsConcedeWin: avgOf(concedeWinTurns),
    avgTurnsKoWin: avgOf(koWinTurns),
    anyRecorded: oppConcedeEvents > 0 || myConcedes > 0
  };
}

export function groupPlayers(list) {
  const map = new Map();
  for (const m of list) {
    const concPlayersLow = new Set(getMatchConcededPlayers(m).map(x => x.toLowerCase()));
    for (const p of m.players) {
      if (!map.has(p)) {
        map.set(p, { player: p, games: 0, w: 0, l: 0, d: 0, oppWins: 0, concedes: 0, expSum: 0 });
      }
      const g = map.get(p);
      g.games++;
      g.expSum += 1 / m.pod;
      if (m.res === 'V') g.w++;
      else if (m.res === 'D') g.l++;
      else g.d++;
      if (m.winnerPlayer === p) g.oppWins++;
      if (concPlayersLow.has(String(p || '').trim().toLowerCase())) g.concedes++;
    }
  }
  return Array.from(map.values()).map(g => ({
    ...g,
    wr: g.games ? g.w / g.games : 0,
    expWr: g.games ? g.expSum / g.games : 0,
    concedeRate: g.games ? g.concedes / g.games : 0
  }));
}

export function groupEnemyCmds(list) {
  const map = new Map();
  for (const m of list) {
    const seen = new Set();
    for (const c of m.enemyCmds) {
      if (seen.has(c)) continue;
      seen.add(c);
      if (!map.has(c)) map.set(c, { cmd: c, games: 0, w: 0, l: 0, d: 0, players: new Set() });
      const g = map.get(c);
      g.games++;
      if (m.res === 'V') g.w++;
      else if (m.res === 'D') g.l++;
      else g.d++;
      m.players.forEach(p => g.players.add(p));
    }
  }
  return Array.from(map.values()).map(g => ({
    ...g,
    wr: g.games ? g.w / g.games : 0,
    playersList: Array.from(g.players)
  }));
}

export function getClassicDeckMap() {
  const matches = getMatches();
  const counts = new Map();
  const firstSeen = new Map();
  for (const m of matches) {
    if (m.borrowed) continue;
    counts.set(m.deck, (counts.get(m.deck) || 0) + 1);
    if (!firstSeen.has(m.deck)) firstSeen.set(m.deck, { n: m.n, id: m.id, month: m.month });
  }
  const qualified = Array.from(firstSeen.entries())
    .filter(([deck]) => (counts.get(deck) || 0) > 5)
    .sort((a, b) => a[1].n - b[1].n)
    .slice(0, 5);
  const result = new Map();
  qualified.forEach(([deck, info], idx) => {
    result.set(deck, { rank: idx + 1, id: info.id, month: info.month, totalGames: counts.get(deck) });
  });
  return result;
}

export function getDeckCurrentWinStreak(deckName, matchesList) {
  let streak = 0;
  for (let i = matchesList.length - 1; i >= 0; i--) {
    if (matchesList[i].deck !== deckName) continue;
    if (matchesList[i].res === 'V') streak++;
    else break;
  }
  return streak;
}

export function sortMatchesChronologically(list) {
  return list.slice().sort((a, b) => {
    const ka = a.date || `${a.year || '2026'}-${String(a.monthIdx + 1).padStart(2, '0')}-00`;
    const kb = b.date || `${b.year || '2026'}-${String(b.monthIdx + 1).padStart(2, '0')}-00`;
    if (ka !== kb) return ka.localeCompare(kb);
    return (a.n || 0) - (b.n || 0);
  });
}

/**
 * Finds the chronological split index for a decklist update date (YYYY-MM-DD)
 * inside a chronologically sorted MatchRecord array.
 * - Dated matches use exact `m.date >= updIso`.
 * - Undated historical matches inside the same `YYYY-MM` month are placed
 *   proportionally by day-of-month so e.g. Oct 23 sits ~71% into October
 *   instead of being pushed into November.
 */
export function resolveUpdateSplitIndex(ordered, updIso) {
  if (!updIso || !ordered.length) return { splitIdx: ordered.length, estimated: false };
  const updYM = updIso.slice(0, 7);
  const yearNum = parseInt(updIso.slice(0, 4), 10) || 2026;
  const monthNum = parseInt(updIso.slice(5, 7), 10) || 1;
  const dayNum = parseInt(updIso.slice(8, 10), 10) || 1;
  const daysInMonth = new Date(yearNum, monthNum, 0).getDate() || 30;

  const getYM = m => (m.date && m.date.length >= 7)
    ? m.date.slice(0, 7)
    : `${m.year || '2026'}-${String(m.monthIdx + 1).padStart(2, '0')}`;

  const sameMonthIndices = [];
  for (let i = 0; i < ordered.length; i++) {
    const ym = getYM(ordered[i]);
    if (ym === updYM) sameMonthIndices.push(i);
  }

  // Exact match via dated records in the same month
  if (sameMonthIndices.length > 0) {
    const firstDatedAfter = sameMonthIndices.find(i => ordered[i].date && ordered[i].date >= updIso);
    if (firstDatedAfter !== undefined) {
      return { splitIdx: firstDatedAfter, estimated: false };
    }
    const hasAnyDatedInMonth = sameMonthIndices.some(i => Boolean(ordered[i].date));
    if (hasAnyDatedInMonth) {
      // All dated records in this month are before updIso -> place after the last record of this month
      return { splitIdx: sameMonthIndices[sameMonthIndices.length - 1] + 1, estimated: false };
    }
    // Historical month-only records (no day saved): place proportionally by day-of-month
    const frac = Math.max(0, Math.min(1, (dayNum - 1) / daysInMonth));
    const offset = Math.round(frac * sameMonthIndices.length);
    return { splitIdx: sameMonthIndices[0] + offset, estimated: true };
  }

  // No matches in updYM: split at the first match in any later month
  const firstLater = ordered.findIndex(m => getYM(m) > updYM);
  return { splitIdx: firstLater === -1 ? ordered.length : firstLater, estimated: false };
}
