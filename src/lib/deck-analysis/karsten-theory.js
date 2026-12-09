import { isEn, tr } from '../../services/i18n.service.js';
import { MANA_ORDER, MANA_DEFS } from '../constants/mana-identity.data.js';
import { daCountManaPips } from './card-classifier.js';

// ============================================================================
// MTG Strategy Literature Engines (Zero-Friction, Deterministic Math)
// 1. Frank Karsten (99-card Commander Land Formula & Color Sources by Turn)
// 2. Mike Flores ("Who's the Beatdown?" Role Profile)
// 3. Quadrant Theory (Limited Resources / Patrick Chapin — 4 Game States)
// ============================================================================
function daKarstenRequiredSources(pipsCount, turn) {
  // Exact 99-card Commander 90%-consistency source table (Frank Karsten)
  const t = Math.max(1, Math.min(4, Math.round(turn)));
  const p = Math.max(1, Math.min(3, Math.round(pipsCount)));
  const table = {
    1: { 1: 14, 2: 13, 3: 12, 4: 11 },
    2: { 1: 22, 2: 20, 3: 18, 4: 16 },
    3: { 1: 26, 2: 25, 3: 23, 4: 21 }
  };
  return (table[p] && table[p][t]) || 14;
}

export function daComputeKarstenMana(classified, { avgMv, effectiveLands, sources }) {
  let cheapEngines = 0;
  const toughestByColor = {};

  for (const c of classified) {
    if (c.meta.isLand || c.isCommander) continue;
    const cmc = Number(c.cmc) || 0;
    if (cmc <= 2 && (c.meta.roles.includes('ramp') || c.meta.roles.includes('draw'))) {
      cheapEngines += c.qty;
    }
    if (cmc >= 1 && cmc <= 4) {
      const p = daCountManaPips(c.manaCost);
      for (const col of MANA_ORDER) {
        if (p[col] <= 0) continue;
        const req = daKarstenRequiredSources(p[col], Math.max(1, Math.floor(cmc)));
        const prev = toughestByColor[col];
        if (!prev || req > prev.required || (req === prev.required && cmc < prev.turn)) {
          toughestByColor[col] = {
            code: col,
            pips: p[col],
            turn: Math.max(1, Math.floor(cmc)),
            required: req,
            have: Number(sources[col]) || 0,
            shortfall: Math.max(0, req - (Number(sources[col]) || 0)),
            card: c.name
          };
        }
      }
    }
  }

  // Frank Karsten's 99-card Commander formula: 31.42 + 3.13 * AvgMV - 0.28 * cheap draw/ramp
  const rawRec = 31.42 + 3.13 * avgMv - 0.28 * Math.min(20, cheapEngines);
  const recommendedLands = Math.max(29, Math.min(43, Math.round(rawRec)));
  const landDelta = effectiveLands - recommendedLands;

  const colorAlerts = Object.values(toughestByColor)
    .filter(a => a.shortfall >= 2)
    .sort((a, b) => b.shortfall - a.shortfall)
    .slice(0, 4);

  return {
    recommendedLands,
    effectiveLands,
    landDelta,
    cheapEngines,
    colorAlerts
  };
}

export function daComputeBeatdownRole({ speed, lethality, interactionScore, avgMv, draw, boardWipes, detectedArchetypeKey }) {
  // Mike Flores "Who's the Beatdown?": classifies natural table role from deck math
  let beatdownPts = 0;
  let controlPts = 0;

  if (avgMv <= 2.75) beatdownPts += 2.2;
  else if (avgMv <= 3.05) beatdownPts += 0.8;
  else if (avgMv >= 3.35) controlPts += 2.0;

  if (speed >= 7.4) beatdownPts += 1.8;
  if (lethality >= 7.4) beatdownPts += 1.2;
  if (interactionScore >= 7.2) controlPts += 2.2;
  if (boardWipes >= 3) controlPts += 1.4;
  if (draw >= 11) controlPts += 1.0;

  if (detectedArchetypeKey === 'aggro' || detectedArchetypeKey === 'voltron' || detectedArchetypeKey === 'combo') beatdownPts += 2.2;
  if (detectedArchetypeKey === 'control' || detectedArchetypeKey === 'ramp' || detectedArchetypeKey === 'graveyard') controlPts += 1.8;

  const diff = beatdownPts - controlPts;
  if (diff >= 1.6) {
    return { key: 'beatdown', confidence: Math.min(1, Math.round(Math.abs(diff) * 18) / 100) };
  }
  if (diff <= -1.6) {
    return { key: 'control', confidence: Math.min(1, Math.round(Math.abs(diff) * 18) / 100) };
  }
  return { key: 'pivot', confidence: 0.7 };
}

export function daComputeQuadrants(classified, { combos, finishers, gameChangers }) {
  // Quadrant Theory (Limited Resources / Patrick Chapin): Developing, Parity, Winning, Behind
  const devCards = [], parCards = [], winCards = [], behCards = [];
  let devCount = 0, parCount = 0, winCount = 0, behCount = 0;
  const pushCap = (arr, name) => { if (name && !arr.includes(name) && arr.length < 60) arr.push(name); };

  for (const c of classified) {
    if (c.meta.isLand || c.isCommander) continue;
    const q = c.qty;
    const cmc = Number(c.cmc) || 0;
    const txt = String(c.oracleText || '').toLowerCase();
    const tl = String(c.typeLine || '').toLowerCase();

    // 1. Developing (T1–T3 board / mana establishment)
    const isDev = (c.meta.roles.includes('ramp') && cmc <= 3)
      || (cmc <= 2 && /\bcreature\b|\bartifact\b|\benchantment\b/.test(tl) && !c.meta.isBoardWipe)
      || (cmc <= 2 && c.meta.roles.includes('draw'));
    if (isDev) {
      devCount += q;
      pushCap(devCards, c.name);
    }

    // 2. Parity (breaking board stalls via repeatable draw, tutors, recursion, engines)
    const isPar = c.meta.roles.includes('draw')
      || c.meta.roles.includes('tutor')
      || /whenever .+? (?:draw|create|return|put)|at the beginning of your upkeep|return target .* from your graveyard/.test(txt);
    if (isPar) {
      parCount += q;
      pushCap(parCards, c.name);
    }

    // 3. Winning (closing games when ahead — finishers, drain/pump payoffs, extra turns/combats)
    const isWin = c.meta.isFinisher
      || c.meta.isGameChanger
      || /each opponent loses|creatures you control get \+|double|extra turn|extra combat|you win the game|deals damage to each opponent/.test(txt);
    if (isWin) {
      winCount += q;
      pushCap(winCards, c.name);
    }

    // 4. Behind (catching up / stabilizing when behind — wipes, cheap instant removal, free interaction, stax, fog/lifelink)
    const isBeh = c.meta.isBoardWipe
      || c.meta.isFreeInteraction
      || c.meta.isStax
      || (c.meta.roles.includes('interaction') && cmc <= 2)
      || /prevent all combat damage|phase out|gain life equal|lifelink/.test(txt);
    if (isBeh) {
      behCount += q;
      pushCap(behCards, c.name);
    }
  }

  const clamp10 = v => Math.max(1.0, Math.min(10.0, Math.round(v * 10) / 10));
  const developing = { score: clamp10(1.5 + devCount * 0.36), count: devCount, cards: devCards };
  const parity = { score: clamp10(1.4 + parCount * 0.42), count: parCount, cards: parCards };
  const winning = { score: clamp10(1.6 + winCount * 0.58 + combos.length * 2.2), count: winCount, cards: winCards };
  const behind = { score: clamp10(1.2 + behCount * 0.62), count: behCount, cards: behCards };

  const entries = [
    ['developing', developing.score],
    ['parity', parity.score],
    ['winning', winning.score],
    ['behind', behind.score]
  ].sort((a, b) => b[1] - a[1]);

  return {
    developing,
    parity,
    winning,
    behind,
    strongestKey: entries[0][0],
    weakestKey: entries[entries.length - 1][0]
  };
}
