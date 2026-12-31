import { state, getActiveFormat } from '../../../lib/state/store.js';
import { getAllMatches } from '../../../lib/data/matches.repository.js';
import { getFormatDef } from '../../../lib/config/formats.config.js';
import { tr, isEn, monthName, monthShort } from '../../../services/i18n.service.js';
import { MANA_ORDER, MANA_DEFS, COLORLESS_DEF } from '../../../lib/constants/mana-identity.data.js';
import {
  deckDisplayName,
  getDeckCommanderInfo,
  getDeckColorIdentity,
  getColorComboLabel
} from '../../../lib/decks/deck-style.service.js';
import { calcStats, calcTurnStats, groupDecks, groupPlayers, groupEnemyCmds } from '../../../lib/stats/stats.utils.js';

export const RC_SLIDE_COUNT = 8;

export const rcUiState = {
  open: false,
  scope: '', // 'all' or 4-digit year string (e.g. '2026')
  slideIndex: 0,
  mvpArtUrl: '',
  mvpArtDeck: '',
  exporting: false
};

export function getRecapAvailableYears() {
  const matches = getAllMatches();
  const years = new Set();
  for (const m of matches) {
    const yr = String((m && m.year) || '').trim();
    if (/^\d{4}$/.test(yr)) years.add(yr);
  }
  return Array.from(years).sort((a, b) => b.localeCompare(a));
}

export function resolveRecapScope(rawScope) {
  const years = getRecapAvailableYears();
  if (rawScope === 'all') return 'all';
  if (rawScope && years.includes(String(rawScope))) return String(rawScope);
  return years.length ? years[0] : 'all';
}

function rcComputeColorBreakdown(matches) {
  const counts = { W: 0, U: 0, B: 0, R: 0, G: 0, C: 0 };
  const wins = { W: 0, U: 0, B: 0, R: 0, G: 0, C: 0 };
  const comboMap = new Map();
  let classifiedGames = 0;

  for (const m of matches) {
    const cols = getDeckColorIdentity(m.deck);
    if (!Array.isArray(cols)) continue;
    classifiedGames++;
    if (cols.length === 0) {
      counts.C++;
      if (m.res === 'V') wins.C++;
      const prevC = comboMap.get('C') || { key: 'C', colors: [], games: 0, w: 0 };
      prevC.games++;
      if (m.res === 'V') prevC.w++;
      comboMap.set('C', prevC);
    } else {
      for (const c of cols) {
        if (Object.prototype.hasOwnProperty.call(counts, c)) {
          counts[c]++;
          if (m.res === 'V') wins[c]++;
        }
      }
      const key = MANA_ORDER.filter(c => cols.includes(c)).join('');
      const prev = comboMap.get(key) || { key, colors: MANA_ORDER.filter(c => cols.includes(c)), games: 0, w: 0 };
      prev.games++;
      if (m.res === 'V') prev.w++;
      comboMap.set(key, prev);
    }
  }

  const totalBase = Math.max(1, classifiedGames);
  const bars = ['W', 'U', 'B', 'R', 'G', 'C']
    .map(code => {
      const def = code === 'C' ? COLORLESS_DEF : MANA_DEFS[code];
      const games = counts[code];
      return {
        code,
        label: isEn() ? def.en : def.pt,
        bg: def.bg,
        fg: def.fg,
        svg: def.svg,
        games,
        w: wins[code],
        pct: Math.round((games / totalBase) * 100),
        wr: games ? wins[code] / games : 0
      };
    })
    .filter(x => x.code !== 'C' || x.games > 0)
    .sort((a, b) => (b.games - a.games) || (b.wr - a.wr));

  const combos = Array.from(comboMap.values())
    .sort((a, b) => (b.games - a.games) || (b.w - a.w));
  const topCombo = combos[0] || null;
  const topColors = bars.filter(x => x.code !== 'C' && x.games > 0).slice(0, 2).map(x => x.code);
  const top2Label = topColors.length ? getColorComboLabel(topColors) : tr('Incolor', 'Colorless');

  return {
    bars,
    topColor: bars[0] && bars[0].games > 0 ? bars[0] : null,
    topCombo: topCombo ? { ...topCombo, label: getColorComboLabel(topCombo.colors) } : null,
    top2Colors: topColors,
    top2Label,
    classifiedGames
  };
}

function rcComputeMonths(matches) {
  const buckets = Array.from({ length: 12 }, (_, idx) => ({
    idx,
    name: monthName(idx),
    short: monthShort(idx),
    total: 0,
    w: 0,
    l: 0,
    d: 0
  }));
  for (const m of matches) {
    if (Number.isInteger(m.monthIdx) && m.monthIdx >= 0 && m.monthIdx < 12) {
      const b = buckets[m.monthIdx];
      b.total++;
      if (m.res === 'V') b.w++;
      else if (m.res === 'D') b.l++;
      else b.d++;
    }
  }
  const active = buckets.filter(b => b.total > 0).map(b => ({
    ...b,
    wr: b.total ? b.w / b.total : 0
  }));
  const mostWinsMonth = active.slice().sort((a, b) => (b.w - a.w) || (b.wr - a.wr) || (b.total - a.total))[0] || null;
  let wrPool = active.filter(b => b.total >= 3);
  if (!wrPool.length) wrPool = active;
  const bestWrMonth = wrPool.slice().sort((a, b) => (b.wr - a.wr) || (b.w - a.w))[0] || null;
  const busiestMonth = active.slice().sort((a, b) => (b.total - a.total) || (b.w - a.w))[0] || null;

  return { buckets, active, mostWinsMonth, bestWrMonth, busiestMonth };
}

function rcComputeRivals(matches) {
  const players = groupPlayers(matches);
  const pickPool = (list, pred) => {
    const a = list.filter(p => p.games >= 3 && pred(p));
    if (a.length) return a;
    const b = list.filter(p => p.games >= 2 && pred(p));
    if (b.length) return b;
    return list.filter(pred);
  };

  // Carrasco ("contra quem mais tomou taca"): lowest WR (with min sample), tiebreak most losses
  const nemesisPool = pickPool(players, p => p.l > 0);
  const nemesis = nemesisPool.slice().sort((a, b) => (a.wr - b.wr) || (b.l - a.l) || (b.oppWins - a.oppWins))[0] || null;

  // Freguês (best matchup): highest WR (with min sample), tiebreak most wins
  const targetPool = pickPool(players, p => p.w > 0 && (!nemesis || p.player !== nemesis.player));
  const favoriteTarget = targetPool.slice().sort((a, b) => (b.wr - a.wr) || (b.w - a.w))[0] || null;

  const mostFaced = players.slice().sort((a, b) => b.games - a.games)[0] || null;

  // Most feared enemy commander
  const enemyCmds = groupEnemyCmds(matches);
  let fearedPool = enemyCmds.filter(c => c.games >= 2 && c.l > 0);
  if (!fearedPool.length) fearedPool = enemyCmds.filter(c => c.l > 0);
  const fearedCmd = fearedPool.slice().sort((a, b) => (a.wr - b.wr) || (b.l - a.l))[0] || null;

  return { totalRivals: players.length, nemesis, favoriteTarget, mostFaced, fearedCmd };
}

function rcComputeArchetype(stats, turnStats, uniqueDecks, colorInfo) {
  if (stats.total >= 8 && stats.delta >= 0.14) {
    return {
      icon: 'crown',
      title: tr('Ameaça da Mesa', 'Table Archenemy'),
      desc: tr(
        'Você venceu bem acima da probabilidade justa da mesa. Seus amigos provavelmente já seguram remoção pra você!',
        'You won well above fair pod odds. Your friends are probably holding removal just for you!'
      )
    };
  }
  if (stats.bestWin >= 5) {
    return {
      icon: 'flame',
      title: tr('Senhor das Sequências', 'Streak Sovereign'),
      desc: tr(
        `Engatou ${stats.bestWin} vitórias seguidas — quando seu deck embala, ninguém segura na mesa.`,
        `Strung together ${stats.bestWin} straight wins — once your deck gets rolling, nobody can stop you.`
      )
    };
  }
  if (uniqueDecks >= 8) {
    return {
      icon: 'spark',
      title: tr('Arquiteto de Decks', 'Deck Architect'),
      desc: tr(
        `${uniqueDecks} decks diferentes pilotados! Você adora variar estratégias e surpreender a mesa.`,
        `${uniqueDecks} different decks piloted! You love switching strategies and keeping the pod guessing.`
      )
    };
  }
  if (turnStats.count >= 3 && turnStats.avg !== null && turnStats.avg >= 9.5) {
    return {
      icon: 'hourglass',
      title: tr('Mestre do Late Game', 'Late Game Master'),
      desc: tr(
        `Média de ${turnStats.avg.toFixed(1)} turnos por partida — paciência, valor acumulado e viradas épicas.`,
        `Averaging ${turnStats.avg.toFixed(1)} turns per game — patience, value engines, and epic comebacks.`
      )
    };
  }
  if (turnStats.count >= 3 && turnStats.avg !== null && turnStats.avg <= 6.5) {
    return {
      icon: 'bolt',
      title: tr('Velocista da Mesa', 'Table Speedrunner'),
      desc: tr(
        `Média de ${turnStats.avg.toFixed(1)} turnos — jogos rápidos, explosivos e sem enrolação.`,
        `Averaging ${turnStats.avg.toFixed(1)} turns — fast, explosive, no-nonsense games.`
      )
    };
  }
  if (stats.delta >= 0) {
    return {
      icon: 'trophy',
      title: tr('Estrategista Consistente', 'Consistent Tactician'),
      desc: tr(
        colorInfo.topCombo
          ? `Acima da expectativa da mesa com alma ${colorInfo.topCombo.label}. Regularidade que impõe respeito.`
          : 'Acima da expectativa da mesa com consistência invejável.',
        colorInfo.topCombo
          ? `Beating pod expectations with a ${colorInfo.topCombo.label} soul. Consistency that commands respect.`
          : 'Consistently outperforming pod expectations.'
      )
    };
  }
  return {
    icon: 'heart',
    title: tr('Alma da Resenha', 'Heart of the Pod'),
    desc: tr(
      'Mais importante que o placar é estar na mesa jogando Magic, testando ideias e curtindo cada turno.',
      'More important than the scoreboard is shuffling up, trying bold plays, and enjoying every turn.'
    )
  };
}

function rcGroupDecksWithFormat(matches) {
  const byFmtDeck = new Map();
  for (const m of matches) {
    const fmtKey = String((m && m.format) || 'commander');
    const deckKey = String((m && m.deck) || '').trim();
    if (!deckKey) continue;
    const composite = `${fmtKey}::${deckKey}`;
    if (!byFmtDeck.has(composite)) {
      byFmtDeck.set(composite, { formatKey: fmtKey, deck: deckKey, list: [] });
    }
    byFmtDeck.get(composite).list.push(m);
  }
  const out = [];
  for (const item of byFmtDeck.values()) {
    const grouped = groupDecks(item.list)[0];
    if (!grouped) continue;
    const def = getFormatDef(item.formatKey);
    out.push({
      ...grouped,
      formatKey: item.formatKey,
      formatName: isEn() ? def.en : def.pt,
      formatShort: def.prefix || item.formatKey.toUpperCase()
    });
  }
  return out;
}

function rcComputeFormatsBreakdown(matches) {
  const byFmt = new Map();
  for (const m of matches) {
    const fmtKey = String((m && m.format) || 'commander');
    if (!byFmt.has(fmtKey)) byFmt.set(fmtKey, []);
    byFmt.get(fmtKey).push(m);
  }
  const grandTotal = Math.max(1, matches.length);
  const items = [];
  for (const [fmtKey, list] of byFmt.entries()) {
    const def = getFormatDef(fmtKey);
    const fStats = calcStats(list);
    const fTurns = calcTurnStats(list);
    const fDecks = groupDecks(list).sort((a, b) => (b.games - a.games) || (b.wr - a.wr));
    const topDeck = fDecks[0]
      ? {
          ...fDecks[0],
          displayName: deckDisplayName(fDecks[0].deck)
        }
      : null;
    const fRivals = rcComputeRivals(list);
    items.push({
      key: fmtKey,
      name: isEn() ? def.en : def.pt,
      short: def.prefix || fmtKey.toUpperCase(),
      badge: def.badge || fmtKey.toUpperCase(),
      cmdFormat: Boolean(def.cmdFormat),
      total: fStats.total,
      w: fStats.w,
      l: fStats.l,
      d: fStats.d,
      wr: fStats.wr,
      expWr: fStats.expWr,
      delta: fStats.delta,
      bestWin: fStats.bestWin,
      pctOfTotal: Math.round((fStats.total / grandTotal) * 100),
      uniqueDecks: fDecks.length,
      topDeck,
      turnStats: fTurns,
      nemesis: fRivals.nemesis
    });
  }
  return items.sort((a, b) => (b.total - a.total) || (b.wr - a.wr));
}

export function buildRecapData(requestedScope = '') {
  const allMatches = getAllMatches();
  const years = getRecapAvailableYears();
  const scope = resolveRecapScope(requestedScope || rcUiState.scope);
  const matches = scope === 'all'
    ? allMatches
    : allMatches.filter(m => String(m.year || '') === scope);

  const activeFmt = getActiveFormat();
  const formatsBreakdown = rcComputeFormatsBreakdown(matches);
  const formatName = formatsBreakdown.length > 1
    ? tr(`Todos os Formatos (${formatsBreakdown.length})`, `All Formats (${formatsBreakdown.length})`)
    : (formatsBreakdown.length === 1
        ? formatsBreakdown[0].name
        : (isEn() ? activeFmt.en : activeFmt.pt));

  const stats = calcStats(matches);
  const turnStats = calcTurnStats(matches);
  const decks = rcGroupDecksWithFormat(matches);
  const colorInfo = rcComputeColorBreakdown(matches);
  const months = rcComputeMonths(matches);
  const rivals = rcComputeRivals(matches);

  const mostPlayedDeck = decks.slice().sort((a, b) => (b.games - a.games) || (b.wr - a.wr))[0] || null;
  let deadliestPool = decks.filter(d => d.games >= 5);
  if (!deadliestPool.length) deadliestPool = decks.filter(d => d.games >= 3);
  if (!deadliestPool.length) deadliestPool = decks.filter(d => d.games >= 2);
  if (!deadliestPool.length) deadliestPool = decks;
  const deadliestDeck = deadliestPool.slice().sort((a, b) => (b.wr - a.wr) || (b.games - a.games))[0] || null;

  const mvpDeck = mostPlayedDeck || deadliestDeck;
  const mvpCmdInfo = mvpDeck ? getDeckCommanderInfo(mvpDeck.deck) : null;
  const mvpSearchName = mvpCmdInfo && mvpCmdInfo.cmd1 ? mvpCmdInfo.cmd1 : (mvpDeck ? mvpDeck.deck : '');

  const archetype = rcComputeArchetype(stats, turnStats, decks.length, colorInfo);

  return {
    scope,
    years,
    periodLabel: scope === 'all' ? tr('Geral', 'All-Time') : scope,
    formatName,
    formatsBreakdown,
    formatsCount: formatsBreakdown.length,
    playerName: state.playerName || tr('Planeswalker', 'Planeswalker'),
    total: stats.total,
    stats,
    turnStats,
    uniqueDecks: decks.length,
    colorInfo,
    months,
    mostPlayedDeck: mostPlayedDeck ? { ...mostPlayedDeck, displayName: deckDisplayName(mostPlayedDeck.deck) } : null,
    deadliestDeck: deadliestDeck ? { ...deadliestDeck, displayName: deckDisplayName(deadliestDeck.deck) } : null,
    mvpDeck: mvpDeck ? { ...mvpDeck, displayName: deckDisplayName(mvpDeck.deck), searchName: mvpSearchName } : null,
    rivals,
    archetype
  };
}
