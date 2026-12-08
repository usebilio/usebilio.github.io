import { isEn, tr } from '../../../services/i18n.service.js';
import { state } from '../../../lib/state/store.js';
import { calcStats, calcTurnStats, groupDecks, groupEnemyCmds } from '../../../lib/stats/stats.utils.js';
import {
  deckMeta,
  saveDeckMeta,
  deckDisplayName,
  getRegisteredDecks,
  getDeckCommanderInfo,
  getDeckColorIdentity,
  getEnemyCmdColorIdentity
} from '../../../lib/decks/deck-style.service.js';
import { MANA_ORDER, MANA_DEFS } from '../../../lib/constants/mana-identity.data.js';
import {
  ARCHETYPE_ORDER,
  ARCHETYPE_DEFS,
  COMMANDER_ARCHETYPE_MAP
} from '../../../lib/constants/archetypes.data.js';
import { getSavedDeckAnalysis } from '../../../lib/deck-analysis/deck-analysis-meta.js';

function chCleanDeckName(raw) {
  return String(raw || '')
    .replace(/\s*\((?:emprestado|borrowed)\)/i, '')
    .trim();
}

export function getArchetypeLabel(key, { short = false } = {}) {
  const def = ARCHETYPE_DEFS[key] || ARCHETYPE_DEFS.midrange;
  if (short) return isEn() ? def.shortEn : def.shortPt;
  return isEn() ? def.en : def.pt;
}

export function setDeckArchetypeOverride(deckKey, nextArch) {
  const clean = String(deckKey || '').trim();
  if (!clean) return false;
  if (!deckMeta[clean] || typeof deckMeta[clean] !== 'object') {
    deckMeta[clean] = {};
  }
  if (!nextArch || nextArch === 'auto' || !ARCHETYPE_DEFS[nextArch]) {
    delete deckMeta[clean].archetype;
  } else {
    deckMeta[clean].archetype = nextArch;
  }
  saveDeckMeta();
  return true;
}

export function resolveDeckArchetype(deckKey, deckMatches = []) {
  const rawKey = String(deckKey || '').trim();
  const baseKey = chCleanDeckName(rawKey);
  const meta = deckMeta[rawKey] || deckMeta[baseKey] || null;

  // 1. User manual override
  if (meta && meta.archetype && ARCHETYPE_DEFS[meta.archetype]) {
    return { key: meta.archetype, source: 'manual' };
  }

  // 2. True 99-card Decklist Archetype (from saved Commander Template analysis)
  const savedAnalysis = getSavedDeckAnalysis(rawKey);
  if (savedAnalysis && savedAnalysis.detectedArchetype && ARCHETYPE_DEFS[savedAnalysis.detectedArchetype.key]) {
    return { key: savedAnalysis.detectedArchetype.key, source: 'decklist' };
  }

  // 3. Curated commander -> archetype lookup
  const cmdInfo = getDeckCommanderInfo(rawKey);
  const candidates = [
    baseKey,
    cmdInfo && cmdInfo.cmd1 ? cmdInfo.cmd1 : '',
    cmdInfo && cmdInfo.partner && cmdInfo.cmd2 ? `${cmdInfo.cmd1} // ${cmdInfo.cmd2}` : '',
    chCleanDeckName(deckDisplayName(rawKey))
  ].filter(Boolean);

  for (const cand of candidates) {
    const low = cand.toLowerCase();
    if (Object.prototype.hasOwnProperty.call(COMMANDER_ARCHETYPE_MAP, low)) {
      return { key: COMMANDER_ARCHETYPE_MAP[low], source: 'curated' };
    }
  }

  // 3. Behavioral + Color fallback heuristic
  const winTurns = deckMatches
    .filter(m => m && m.res === 'V' && Number(m.turns) > 0)
    .map(m => Number(m.turns));
  const avgWinT = winTurns.length ? (winTurns.reduce((a, b) => a + b, 0) / winTurns.length) : null;
  const cols = getDeckColorIdentity(rawKey);
  const has = c => Array.isArray(cols) && cols.includes(c);

  if (avgWinT !== null && avgWinT <= 6.2) {
    if (has('R') || has('W')) return { key: 'aggro', source: 'auto' };
    if (has('U') || has('B')) return { key: 'combo', source: 'auto' };
  }
  if (avgWinT !== null && avgWinT >= 9.5) {
    if (has('U') && has('W')) return { key: 'control', source: 'auto' };
    if (has('G') && has('U')) return { key: 'ramp', source: 'auto' };
    if (has('B') && has('G')) return { key: 'graveyard', source: 'auto' };
  }
  if (has('R') && !has('U') && !has('G')) return { key: 'aggro', source: 'auto' };
  if (has('U') && has('W') && !has('R') && !has('G')) return { key: 'control', source: 'auto' };
  if (has('G') && has('U') && !has('B') && !has('R')) return { key: 'ramp', source: 'auto' };
  if (has('B') && has('G') && !has('U') && !has('W')) return { key: 'graveyard', source: 'auto' };
  return { key: 'midrange', source: 'auto' };
}

function chComputeDeckDetail(deckRow, allMatches) {
  const dm = allMatches.filter(m => m.deck === deckRow.deck);
  const arch = resolveDeckArchetype(deckRow.deck, dm);
  const colors = getDeckColorIdentity(deckRow.deck);
  const p2List = dm.filter(m => m.pod === 2);
  const p3List = dm.filter(m => m.pod === 3);
  const p4List = dm.filter(m => m.pod >= 4);
  const p2 = calcStats(p2List);
  const p3 = calcStats(p3List);
  const p4 = calcStats(p4List);
  const tStats = calcTurnStats(dm);

  // Early vs Late turn window for this deck
  const earlyT = calcStats(dm.filter(m => Number(m.turns) > 0 && Number(m.turns) <= 7));
  const lateT = calcStats(dm.filter(m => Number(m.turns) >= 8));

  // Momentum: first half vs recent window (for decks with >= 6 games)
  let trend = null;
  if (dm.length >= 6) {
    const recentLen = Math.min(8, Math.max(4, Math.floor(dm.length / 2)));
    const earlySlice = dm.slice(0, dm.length - recentLen);
    const recentSlice = dm.slice(dm.length - recentLen);
    if (earlySlice.length >= 3 && recentSlice.length >= 4) {
      const eSt = calcStats(earlySlice);
      const rSt = calcStats(recentSlice);
      const diff = rSt.wr - eSt.wr;
      trend = {
        earlyWr: eSt.wr,
        recentWr: rSt.wr,
        earlyGames: earlySlice.length,
        recentGames: recentSlice.length,
        diff,
        status: diff >= 0.12 ? 'hot' : (diff <= -0.12 ? 'cold' : 'steady')
      };
    }
  }

  return {
    deck: deckRow.deck,
    displayName: deckDisplayName(deckRow.deck),
    borrowed: Boolean(deckRow.borrowed),
    archetypeKey: arch.key,
    archetypeSource: arch.source,
    deckAnalysis: getSavedDeckAnalysis(deckRow.deck),
    colors,
    games: deckRow.games,
    w: deckRow.w,
    l: deckRow.l,
    d: deckRow.d,
    wr: deckRow.wr,
    expWr: deckRow.expWr,
    delta: Number.isFinite(deckRow.delta) ? deckRow.delta : ((Number(deckRow.wr) || 0) - (Number(deckRow.expWr) || 0)),
    avgTurns: tStats.avg,
    avgWinTurns: tStats.winAvg,
    avgLossTurns: tStats.lossAvg,
    p2,
    p3,
    p4,
    earlyT,
    lateT,
    trend
  };
}

function chBuildArchetypes(matches, deckDetails) {
  const deckArchMap = new Map(deckDetails.map(d => [d.deck, d.archetypeKey]));
  const buckets = new Map();

  for (const key of ARCHETYPE_ORDER) {
    buckets.set(key, {
      key,
      def: ARCHETYPE_DEFS[key],
      matches: [],
      decks: []
    });
  }

  for (const d of deckDetails) {
    if (d.borrowed) continue;
    const b = buckets.get(d.archetypeKey) || buckets.get('midrange');
    b.decks.push(d);
  }

  for (const m of matches) {
    const key = deckArchMap.get(m.deck) || resolveDeckArchetype(m.deck, [m]).key;
    const b = buckets.get(key) || buckets.get('midrange');
    b.matches.push(m);
  }

  const list = Array.from(buckets.values())
    .filter(b => b.matches.length > 0)
    .map(b => {
      const st = calcStats(b.matches);
      const tSt = calcTurnStats(b.matches);
      const p2 = calcStats(b.matches.filter(m => m.pod === 2));
      const p4 = calcStats(b.matches.filter(m => m.pod >= 4));
      return {
        key: b.key,
        def: b.def,
        label: getArchetypeLabel(b.key),
        shortLabel: getArchetypeLabel(b.key, { short: true }),
        games: st.total,
        w: st.w,
        l: st.l,
        d: st.d,
        wr: st.wr,
        expWr: st.expWr,
        delta: st.delta,
        avgTurns: tSt.avg,
        avgWinTurns: tSt.winAvg,
        p2,
        p4,
        decks: b.decks.slice().sort((a, b2) => (b2.games - a.games) || (b2.wr - a.wr))
      };
    })
    .sort((a, b) => (b.delta - a.delta) || (b.wr - a.wr) || (b.games - a.games));

  const qualified = list.filter(a => a.games >= 4);
  const pool = qualified.length >= 2 ? qualified : list.filter(a => a.games >= 2);
  const best = pool[0] || list[0] || null;
  const worstCandidate = pool.length >= 2 ? pool[pool.length - 1] : null;
  const growth = (worstCandidate && best && worstCandidate.key !== best.key) ? worstCandidate : null;

  return { list, best, growth };
}

function chBuildTurnWindows(matches, deckDetails) {
  const withTurns = matches.filter(m => Number(m.turns) > 0);
  const buckets = [
    {
      key: 'early',
      label: tr('Jogo Rápido (≤ 6 turnos)', 'Fast Game (≤ 6 turns)'),
      short: tr('≤ 6t', '≤ 6t'),
      matches: withTurns.filter(m => Number(m.turns) <= 6)
    },
    {
      key: 'mid',
      label: tr('Mid Game (7–9 turnos)', 'Mid Game (7–9 turns)'),
      short: tr('7–9t', '7–9t'),
      matches: withTurns.filter(m => Number(m.turns) >= 7 && Number(m.turns) <= 9)
    },
    {
      key: 'late',
      label: tr('Late Game (10+ turnos)', 'Late Game (10+ turns)'),
      short: tr('10+t', '10+t'),
      matches: withTurns.filter(m => Number(m.turns) >= 10)
    }
  ].map(b => {
    const st = calcStats(b.matches);
    return { ...b, ...st };
  });

  const deckAlerts = deckDetails
    .filter(d => !d.borrowed && d.earlyT.total >= 2 && d.lateT.total >= 2 && Math.abs(d.earlyT.wr - d.lateT.wr) >= 0.18)
    .map(d => ({
      deck: d.deck,
      displayName: d.displayName,
      archetypeKey: d.archetypeKey,
      earlyWr: d.earlyT.wr,
      earlyGames: d.earlyT.total,
      lateWr: d.lateT.wr,
      lateGames: d.lateT.total,
      prefersEarly: d.earlyT.wr > d.lateT.wr
    }))
    .sort((a, b) => Math.abs(b.earlyWr - b.lateWr) - Math.abs(a.earlyWr - a.lateWr))
    .slice(0, 4);

  return { totalWithTurns: withTurns.length, buckets, deckAlerts };
}

function chBuildTurnOrderImpact(matches) {
  const slots = ['1º a jogar', '2º a jogar', '3º a jogar', '4º a jogar'].map((key, idx) => {
    const sub = matches.filter(m => m.ordem === key);
    const st = calcStats(sub);
    return {
      key,
      pos: idx + 1,
      label: tr(`${idx + 1}º a jogar`, `${idx + 1}${idx === 0 ? 'st' : (idx === 1 ? 'nd' : (idx === 2 ? 'rd' : 'th'))} seat`),
      ...st
    };
  });

  const recorded = slots.reduce((acc, s) => acc + s.total, 0);
  const earlySeat = calcStats(matches.filter(m => m.ordem === '1º a jogar' || m.ordem === '2º a jogar'));
  const lateSeat = calcStats(matches.filter(m => m.ordem === '3º a jogar' || m.ordem === '4º a jogar'));
  const seatGap = (earlySeat.total >= 3 && lateSeat.total >= 3) ? (earlySeat.wr - lateSeat.wr) : null;

  return { recorded, slots, earlySeat, lateSeat, seatGap };
}

function chBuildColorKryptonite(matches) {
  const colorStats = {
    W: { code: 'W', games: 0, w: 0, l: 0, lossesToWinner: 0 },
    U: { code: 'U', games: 0, w: 0, l: 0, lossesToWinner: 0 },
    B: { code: 'B', games: 0, w: 0, l: 0, lossesToWinner: 0 },
    R: { code: 'R', games: 0, w: 0, l: 0, lossesToWinner: 0 },
    G: { code: 'G', games: 0, w: 0, l: 0, lossesToWinner: 0 }
  };

  for (const m of matches) {
    const seenCols = new Set();
    const enemyList = Array.isArray(m.enemyCmds) ? m.enemyCmds : [];
    for (const ec of enemyList) {
      const cols = getEnemyCmdColorIdentity(ec);
      if (Array.isArray(cols)) cols.forEach(c => seenCols.add(c));
    }
    seenCols.forEach(c => {
      if (!colorStats[c]) return;
      colorStats[c].games += 1;
      if (m.res === 'V') colorStats[c].w += 1;
      else if (m.res === 'D') colorStats[c].l += 1;
    });

    if (m.res === 'D' && Array.isArray(m.rawOpponents)) {
      const winOpp = m.rawOpponents.find(o => o && o.winner && o.cmd);
      if (winOpp) {
        const wCols = getEnemyCmdColorIdentity(winOpp.cmd);
        if (Array.isArray(wCols)) {
          wCols.forEach(c => {
            if (colorStats[c]) colorStats[c].lossesToWinner += 1;
          });
        }
      }
    }
  }

  const rows = MANA_ORDER.map(code => {
    const s = colorStats[code];
    const def = MANA_DEFS[code];
    return {
      code,
      label: isEn() ? def.en : def.pt,
      bg: def.bg,
      fg: def.fg,
      svg: def.svg,
      games: s.games,
      w: s.w,
      l: s.l,
      wr: s.games ? s.w / s.games : 0,
      lossesToWinner: s.lossesToWinner
    };
  })
    .filter(r => r.games > 0)
    .sort((a, b) => (a.wr - b.wr) || (b.l - a.l));

  const enemyCmds = groupEnemyCmds(matches);
  const toughestCmds = enemyCmds
    .filter(c => c.games >= 3 && c.l >= 2)
    .sort((a, b) => (a.wr - b.wr) || (b.l - a.l))
    .slice(0, 4);

  return {
    rows,
    hardestColor: rows[0] || null,
    easiestColor: rows.length >= 2 ? rows[rows.length - 1] : null,
    toughestCmds
  };
}

function chBuildFusedDeckInsights(allEditableDecks) {
  const analyzed = allEditableDecks.filter(d => d && !d.borrowed && d.deckAnalysis && d.deckAnalysis.power && d.deckAnalysis.bracket);
  const items = analyzed.map(d => {
    const a = d.deckAnalysis;
    const p = a.power;
    const screw = Number(a.landbase?.manaScrewProb) || 0;
    const drawCount = Number(a.breakdowns?.consistency?.drawCount) || 0;
    const intCount = Number(a.breakdowns?.interaction?.interactionCount) || 0;
    const karsten = a.karsten || null;
    const roleKey = a.roleProfile?.key || '';
    const quadrants = a.quadrants || null;
    const p4 = d.p4 || { total: 0, wr: 0 };
    const earlyT = d.earlyT || { total: 0, wr: 0 };
    const lateT = d.lateT || { total: 0, wr: 0 };

    let verdict = tr('Lista pronta — registre 3+ jogos para cruzar performance real.', 'List ready — log 3+ games to cross-check real performance.');
    let tone = 'neutral';
    let bottleneck = null;

    if (d.games >= 3) {
      if ((screw >= 0.12 || (karsten && karsten.landDelta <= -3)) && d.delta < 0.05) {
        verdict = karsten && karsten.landDelta <= -2
          ? tr(`Fórmula Karsten pede ${karsten.recommendedLands} terrenos (${karsten.landDelta}) — risco de Screw (${Math.round(screw * 100)}%) travando o WR.`, `Karsten math recommends ${karsten.recommendedLands} lands (${karsten.landDelta}) — Screw risk (${Math.round(screw * 100)}%) hurting WR.`)
          : tr(`Risco de Mana Screw (${Math.round(screw * 100)}%) travando o WR real — reforce terrenos.`, `Mana Screw risk (${Math.round(screw * 100)}%) dragging real WR — add lands.`);
        tone = 'coral';
        bottleneck = 'screw';
      } else if (quadrants && quadrants.behind && quadrants.behind.score <= 4.6 && p4.total >= 2 && p4.wr < 0.28) {
        verdict = tr(`Quadrante "Atrás" baixo (${quadrants.behind.score.toFixed(1)}/10 · ${quadrants.behind.count} cartas) — difícil virar mesas no 4P sem wipes/respostas baratas.`, `Low "Behind" quadrant (${quadrants.behind.score.toFixed(1)}/10 · ${quadrants.behind.count} cards) — hard to stabilize in 4P without wipes/cheap answers.`);
        tone = 'coral';
        bottleneck = 'behind';
      } else if (p.consistency <= 5.8 && (p4.total >= 2 ? p4.wr < 0.30 : d.delta < 0.06)) {
        verdict = tr(`Consistência baixa (${p.consistency.toFixed(1)} · ${drawCount} draw) limita o fôlego em mesas longas.`, `Low Consistency (${p.consistency.toFixed(1)} · ${drawCount} draw) limits late-game gas.`);
        tone = 'coral';
        bottleneck = 'consistency';
      } else if (p.interaction <= 5.8 && p4.total >= 2 && p4.wr < 0.25) {
        verdict = tr(`Pouca interação (${p.interaction.toFixed(1)} · ${intCount} cartas) explica queda no 4P.`, `Low Interaction (${p.interaction.toFixed(1)} · ${intCount} cards) explains 4P struggles.`);
        tone = 'coral';
        bottleneck = 'interaction';
      } else if (roleKey === 'beatdown' && earlyT.total >= 2 && lateT.total >= 2 && (earlyT.wr - lateT.wr) >= 0.20) {
        verdict = tr(`Agressor confirmado (Flores): ${Math.round(earlyT.wr * 100)}% WR até T7 → cai p/ ${Math.round(lateT.wr * 100)}% em 8+t. Pressione e feche cedo!`, `Confirmed Beatdown (Flores): ${Math.round(earlyT.wr * 100)}% WR by T7 → drops to ${Math.round(lateT.wr * 100)}% on T8+. Push early!`);
        tone = 'green';
        bottleneck = 'beatdown_confirmed';
      } else if (d.delta >= 0.10) {
        verdict = tr(`Pilotagem acima da lista (+${(d.delta * 100).toFixed(0)} pp vs. esperado) — você extrai máximo valor do ${a.bracket.label}.`, `Piloting outpaces list (+${(d.delta * 100).toFixed(0)} pp vs. fair odds) — maximizing ${a.bracket.label}.`);
        tone = 'green';
        bottleneck = 'overperforming';
      } else if (d.delta <= -0.08) {
        verdict = tr(`Abaixo do potencial da lista (${(d.delta * 100).toFixed(0)} pp) — revise mulligans e janelas de ameaça.`, `Below list ceiling (${(d.delta * 100).toFixed(0)} pp) — review mulligans & threat timing.`);
        tone = 'coral';
        bottleneck = 'underperforming';
      } else {
        verdict = tr(`Performance real alinhada ao ${a.bracket.label} (${Math.round(d.wr * 100)}% WR).`, `Real results aligned with ${a.bracket.label} (${Math.round(d.wr * 100)}% WR).`);
        tone = 'yellow';
      }
    } else if (karsten && karsten.colorAlerts && karsten.colorAlerts.length) {
      const al = karsten.colorAlerts[0];
      verdict = tr(`Alerta Karsten: ${al.card} ({${al.code}}×${al.pips} no T${al.turn}) pede ${al.required} fontes (você tem ${al.have}).`, `Karsten alert: ${al.card} ({${al.code}}×${al.pips} on T${al.turn}) needs ${al.required} sources (have ${al.have}).`);
      tone = 'coral';
    }

    return {
      deck: d.deck,
      displayName: d.displayName,
      archetypeKey: d.archetypeKey,
      roleKey,
      karsten,
      quadrants,
      games: d.games,
      w: d.w,
      l: d.l,
      d: d.d,
      wr: d.wr,
      expWr: d.expWr,
      delta: d.delta,
      p2: d.p2 || { total: 0, wr: 0 },
      p4,
      analysis: a,
      screw,
      verdict,
      tone,
      bottleneck
    };
  }).sort((a, b) => (b.analysis.power.overall - a.analysis.power.overall) || (b.games - a.games));

  const n = items.length;
  const avg = fn => n ? Math.round((items.reduce((acc, it) => acc + fn(it), 0) / n) * 10) / 10 : 0;

  const avgScores = {
    overall: avg(it => it.analysis.power.overall),
    lethality: avg(it => it.analysis.power.lethality),
    speed: avg(it => it.analysis.power.speed),
    consistency: avg(it => it.analysis.power.consistency),
    interaction: avg(it => it.analysis.power.interaction)
  };

  return {
    totalOwnDecks: allEditableDecks.filter(d => !d.borrowed).length,
    analyzedCount: n,
    avgScores,
    items
  };
}

function chBuildActionPlan({ overall, p2, p4, archetypes, turnWindows, turnOrder, deckTrends, kryptonite, fusedDecks }) {
  const plan = [];

  // 0. Fused Decklist Math × Real Performance Priority Diagnostics
  if (fusedDecks && fusedDecks.items.length) {
    const bottleneckItem = fusedDecks.items.find(it => it.bottleneck === 'screw' || it.bottleneck === 'behind' || it.bottleneck === 'consistency' || it.bottleneck === 'interaction');
    if (bottleneckItem) {
      const a = bottleneckItem.analysis;
      const p = a.power;
      plan.push({
        tag: tr('Decklist × Performance Real', 'Decklist × Real Performance'),
        tone: 'coral',
        title: tr(
          `${bottleneckItem.displayName} (${a.bracket.label}): gargalo estrutural detectado na lista`,
          `${bottleneckItem.displayName} (${a.bracket.label}): structural list bottleneck detected`
        ),
        body: tr(
          `Notas da lista: Let ${p.lethality.toFixed(1)} · Vel ${p.speed.toFixed(1)} · Con ${p.consistency.toFixed(1)} · Int ${p.interaction.toFixed(1)} (${Math.round(bottleneckItem.wr * 100)}% WR em ${bottleneckItem.games} jogos). ${bottleneckItem.verdict}`,
          `List scores: Leth ${p.lethality.toFixed(1)} · Spd ${p.speed.toFixed(1)} · Con ${p.consistency.toFixed(1)} · Int ${p.interaction.toFixed(1)} (${Math.round(bottleneckItem.wr * 100)}% WR across ${bottleneckItem.games} games). ${bottleneckItem.verdict}`
        )
      });
    }
    const overItem = fusedDecks.items.find(it => it.bottleneck === 'overperforming');
    if (overItem) {
      const a = overItem.analysis;
      plan.push({
        tag: tr('Pilotagem Elite × Bracket', 'Elite Piloting × Bracket'),
        tone: 'green',
        title: tr(
          `${overItem.displayName} (${a.bracket.label}) performa +${(overItem.delta * 100).toFixed(0)} pp acima da mesa`,
          `${overItem.displayName} (${a.bracket.label}) outperforms pod odds by +${(overItem.delta * 100).toFixed(0)} pp`
        ),
        body: tr(
          `Mesmo com Poder ${a.power.overall.toFixed(1)}/10 (MV médio ${Number(a.avgMv || 0).toFixed(2)}), você entrega ${Math.round(overItem.wr * 100)}% WR em ${overItem.games} jogos. Excelente leitura de tempo e tomada de decisão com esta lista!`,
          `Even at Power ${a.power.overall.toFixed(1)}/10 (avg MV ${Number(a.avgMv || 0).toFixed(2)}), you deliver ${Math.round(overItem.wr * 100)}% WR across ${overItem.games} games. Strong piloting and timing on this list!`
        )
      });
    }
  }

  // 1. Best Archetype superpower
  if (archetypes.best && archetypes.best.games >= 3) {
    const a = archetypes.best;
    const sampleDecks = a.decks.slice(0, 3).map(d => d.displayName).join(', ');
    const deltaSign = a.delta >= 0 ? '+' : '';
    plan.push({
      tag: tr('Seu Estilo Mais Forte', 'Your Strongest Style'),
      tone: 'green',
      title: tr(
        `Você performa melhor com decks ${a.label} (${Math.round(a.wr * 100)}% WR)`,
        `You perform best with ${a.label} decks (${Math.round(a.wr * 100)}% WR)`
      ),
      body: tr(
        `${sampleDecks ? `Seus decks como ${sampleDecks}` : 'Seus decks desse estilo'} somam ${a.w}V–${a.l}D em ${a.games} jogos (${deltaSign}${(a.delta * 100).toFixed(1)} pp vs. esperado). ${a.def.tipWinPt}`,
        `${sampleDecks ? `Decks like ${sampleDecks}` : 'Your decks in this style'} are ${a.w}W–${a.l}L across ${a.games} games (${deltaSign}${(a.delta * 100).toFixed(1)} pp vs. fair odds). ${a.def.tipWinEn}`
      )
    });
  }

  // 2. Archetype growth opportunity
  if (archetypes.growth && archetypes.growth.games >= 3) {
    const g = archetypes.growth;
    const sampleDecks = g.decks.slice(0, 3).map(d => d.displayName).join(', ');
    const deltaSign = g.delta >= 0 ? '+' : '';
    plan.push({
      tag: tr('Ponto de Evolução', 'Growth Opportunity'),
      tone: 'coral',
      title: tr(
        `Treine seu jogo com arquétipo ${g.label} (${Math.round(g.wr * 100)}% WR)`,
        `Sharpen your ${g.label} play (${Math.round(g.wr * 100)}% WR)`
      ),
      body: tr(
        `Em ${g.games} jogos${sampleDecks ? ` (${sampleDecks})` : ''}, você ficou em ${deltaSign}${(g.delta * 100).toFixed(1)} pp vs. esperado. ${g.def.tipGrowPt}`,
        `Across ${g.games} games${sampleDecks ? ` (${sampleDecks})` : ''}, you sit at ${deltaSign}${(g.delta * 100).toFixed(1)} pp vs. fair odds. ${g.def.tipGrowEn}`
      )
    });
  }

  // 3. 1v1 vs 4P gap coaching
  if (p2.total >= 6 && p4.total >= 6 && (p2.delta - p4.delta) >= 0.08) {
    plan.push({
      tag: tr('Transição 1v1 → Mesão 4P', '1v1 → 4P Transition'),
      tone: 'yellow',
      title: tr(
        `Converter seu domínio do 1v1 (${Math.round(p2.wr * 100)}%) para o Mesão 4P (${Math.round(p4.wr * 100)}%)`,
        `Translate your 1v1 edge (${Math.round(p2.wr * 100)}%) into 4P Pods (${Math.round(p4.wr * 100)}%)`
      ),
      body: tr(
        `No 1v1 você está +${(p2.delta * 100).toFixed(1)} pp acima da média, enquanto no 4P fica em ${(p4.delta >= 0 ? '+' : '') + (p4.delta * 100).toFixed(1)} pp. Em mesas de 4 jogadores, evite gastar recursos para se tornar a ameaça #1 no turno 4 — priorize motores contínuos de compra e feche a mesa quando os oponentes já gastaram remoções entre si.`,
        `In 1v1 you are +${(p2.delta * 100).toFixed(1)} pp over expected vs. ${(p4.delta >= 0 ? '+' : '') + (p4.delta * 100).toFixed(1)} pp in 4P. In 4-player pods, avoid becoming archenemy on turn 4 — lean on steady draw engines and push for the win after opponents trade removal.`
      )
    });
  }

  // 4. Turn window or Turn Order or Kryptonite
  const earlyB = turnWindows.buckets[0];
  const lateB = turnWindows.buckets[2];
  if (earlyB && lateB && earlyB.total >= 4 && lateB.total >= 4 && Math.abs(earlyB.wr - lateB.wr) >= 0.16) {
    const prefersFast = earlyB.wr > lateB.wr;
    plan.push({
      tag: tr('Ritmo & Janela de Turnos', 'Tempo & Turn Window'),
      tone: 'purple',
      title: prefersFast
        ? tr(`Sua taxa cai no Late Game (${Math.round(earlyB.wr * 100)}% em ≤6t → ${Math.round(lateB.wr * 100)}% em 10+t)`, `Win rate dips in Late Game (${Math.round(earlyB.wr * 100)}% in ≤6t → ${Math.round(lateB.wr * 100)}% in 10+t)`)
        : tr(`Você domina jogos longos (${Math.round(lateB.wr * 100)}% em 10+t vs. ${Math.round(earlyB.wr * 100)}% em ≤6t)`, `You thrive in long games (${Math.round(lateB.wr * 100)}% in 10+t vs. ${Math.round(earlyB.wr * 100)}% in ≤6t)`),
      body: prefersFast
        ? tr('Quando a partida passa do turno 9, seus decks tendem a perder gás. Adicionar 2–3 fontes de compra explosiva ou recursão ajuda a não ficar topdecking.', 'Past turn 9, your decks tend to lose steam. Adding 2–3 burst draw or recursion pieces prevents getting stuck topdecking.')
        : tr('Sua tomada de decisão brilha em mesas longas! Contra decks muito rápidos, priorize mulligans com interação de custo 1–2 para sobreviver aos primeiros turnos.', 'Your decision-making shines in longer games! Against fast pods, mulligan aggressively for cheap 1–2 CMC interaction to survive early turns.')
    });
  } else if (turnOrder.seatGap !== null && turnOrder.seatGap >= 0.14) {
    plan.push({
      tag: tr('Ordem de Jogada', 'Turn Order'),
      tone: 'purple',
      title: tr(
        `Queda de ${(turnOrder.seatGap * 100).toFixed(0)} pp quando não começa na frente`,
        `${(turnOrder.seatGap * 100).toFixed(0)} pp drop when seated late`
      ),
      body: tr(
        `Em 1º/2º você vence ${Math.round(turnOrder.earlySeat.wr * 100)}%, mas em 3º/4º cai para ${Math.round(turnOrder.lateSeat.wr * 100)}%. Em assentos tardios, seja mais exigente no mulligan por ramp de custo 1–2 e respostas instantâneas.`,
        `In seats 1–2 you win ${Math.round(turnOrder.earlySeat.wr * 100)}%, dropping to ${Math.round(turnOrder.lateSeat.wr * 100)}% in seats 3–4. From late seats, mulligan tighter for 1–2 CMC ramp and instant answers.`
      )
    });
  } else if (kryptonite.hardestColor && kryptonite.hardestColor.games >= 5) {
    const hc = kryptonite.hardestColor;
    plan.push({
      tag: tr('Kryptonita de Cor', 'Color Kryptonite'),
      tone: 'coral',
      title: tr(
        `Sua menor taxa de vitória é enfrentando decks com ${hc.label} (${Math.round(hc.wr * 100)}%)`,
        `Lowest win rate against ${hc.label} commanders (${Math.round(hc.wr * 100)}%)`
      ),
      body: tr(
        `Em ${hc.games} partidas enfrentando comandantes com ${hc.label}, seu placar foi ${hc.w}V–${hc.l}D. Observe quais cartas-chave dessa cor decidem a mesa contra você e ajuste sua interação.`,
        `Across ${hc.games} games facing ${hc.label} commanders, your record is ${hc.w}W–${hc.l}L. Review which staple cards from that color beat you most and tune your interaction.`
      )
    });
  }

  // Fallback if few games
  if (!plan.length && overall.total > 0) {
    plan.push({
      tag: tr('Primeiros Passos', 'Getting Started'),
      tone: 'yellow',
      title: tr('Continue registrando turnos e ordem de jogada', 'Keep logging turns and turn order'),
      body: tr(
        'Quanto mais partidas tiverem turnos e ordem preenchidos, mais cirúrgico fica o diagnóstico do Bilio Coach por arquétipo e janela de vitória.',
        'The more games include turns and seat order, the sharper Bilio Coach gets at pinpointing your archetype edge and winning turn windows.'
      )
    });
  }

  return plan.slice(0, 4);
}

export function buildCoachReport(matches) {
  const list = Array.isArray(matches) ? matches : [];
  const overall = calcStats(list);
  const p2 = calcStats(list.filter(m => m.pod === 2));
  const p3 = calcStats(list.filter(m => m.pod === 3));
  const p4 = calcStats(list.filter(m => m.pod >= 4));

  const grouped = groupDecks(list);
  const deckDetails = grouped.map(row => chComputeDeckDetail(row, list));

  // Include registered decks with 0 matches in the editor catalog
  const seenKeys = new Set(deckDetails.map(d => d.deck));
  const regDecks = getRegisteredDecks(state.format || 'commander');
  const allEditableDecks = deckDetails.filter(d => !d.borrowed).slice();
  for (const rk of regDecks) {
    if (seenKeys.has(rk)) continue;
    const arch = resolveDeckArchetype(rk, []);
    allEditableDecks.push({
      deck: rk,
      displayName: deckDisplayName(rk),
      borrowed: false,
      archetypeKey: arch.key,
      archetypeSource: arch.source,
      deckAnalysis: getSavedDeckAnalysis(rk),
      colors: getDeckColorIdentity(rk),
      games: 0,
      w: 0,
      l: 0,
      d: 0,
      wr: 0,
      expWr: 0.25,
      delta: 0
    });
  }
  allEditableDecks.sort((a, b) => (b.games - a.games) || a.displayName.localeCompare(b.displayName, 'pt-BR'));

  const archetypes = chBuildArchetypes(list, deckDetails);
  const turnWindows = chBuildTurnWindows(list, deckDetails);
  const turnOrder = chBuildTurnOrderImpact(list);
  const kryptonite = chBuildColorKryptonite(list);

  // Pod Matrix (1v1 vs 4P per deck)
  const ownDecks = deckDetails.filter(d => !d.borrowed);
  const pod4Champions = ownDecks
    .filter(d => d.p4.total >= 2)
    .sort((a, b) => (b.p4.wr - a.p4.wr) || (b.p4.total - a.p4.total))
    .slice(0, 6);
  const duelSpecialists = ownDecks
    .filter(d => d.p2.total >= 3)
    .sort((a, b) => (b.p2.wr - a.p2.wr) || (b.p2.total - a.p2.total))
    .slice(0, 6);

  // Momentum (Hot vs Cold decks)
  const hotDecks = ownDecks
    .filter(d => d.trend && d.trend.status === 'hot')
    .sort((a, b) => b.trend.diff - a.trend.diff)
    .slice(0, 4);
  const coldDecks = ownDecks
    .filter(d => d.trend && d.trend.status === 'cold')
    .sort((a, b) => a.trend.diff - b.trend.diff)
    .slice(0, 4);

  const fusedDecks = chBuildFusedDeckInsights(allEditableDecks);

  const actionPlan = chBuildActionPlan({
    overall,
    p2,
    p4,
    archetypes,
    turnWindows,
    turnOrder,
    deckTrends: { hotDecks, coldDecks },
    kryptonite,
    fusedDecks
  });

  return {
    total: list.length,
    overall,
    p2,
    p3,
    p4,
    deckDetails,
    allEditableDecks,
    archetypes,
    fusedDecks,
    podMatrix: { pod4Champions, duelSpecialists },
    turnWindows,
    turnOrder,
    deckTrends: { hotDecks, coldDecks },
    kryptonite,
    actionPlan
  };
}
