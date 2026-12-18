import { isEn, tr } from '../../services/i18n.service.js';
import { MANA_ORDER, MANA_DEFS } from '../constants/mana-identity.data.js';
import { ARCHETYPE_DEFS } from '../constants/archetypes.data.js';
import { hypergeomAtLeast, hypergeomAtMost } from './hypergeom.js';
import {
  DA_HIGH_THREAT_COMMANDERS,
  DA_KNOWN_COMBO_PAIRS,
  classifyCardRoles,
  daCountManaPips
} from './card-classifier.js';
import {
  getBracketTierName,
  formatBracketBadgeLabel
} from './commander-brackets.data.js';
import {
  daComputeKarstenMana,
  daComputeBeatdownRole,
  daComputeQuadrants
} from './karsten-theory.js';

function daInferDeckArchetypeFromCards(classified, summary) {
  let creatures = 0, instantsSorceries = 0, aurasEquip = 0, graveyardCards = 0, tokenCards = 0, sacrificeCards = 0;
  for (const c of classified) {
    if (c.meta.isLand) continue;
    const q = c.qty;
    const tl = c.typeLine.toLowerCase();
    const txt = c.oracleText.toLowerCase();
    if (/\bcreature\b/.test(tl)) creatures += q;
    if (/\binstant\b|\bsorcery\b/.test(tl)) instantsSorceries += q;
    if (/\baura\b|\bequipment\b/.test(tl)) aurasEquip += q;
    if (/graveyard|mill |reanimate|return target creature card from your graveyard|flashback|delve/.test(txt)) graveyardCards += q;
    if (/create .+ token/.test(txt)) tokenCards += q;
    if (/sacrifice a creature|whenever a creature you control dies|each opponent loses \d+ life/.test(txt)) sacrificeCards += q;
  }

  if (summary.combos.length >= 1 && summary.tutors >= 3) {
    return { key: 'combo', reason: tr(`${summary.combos.length} linha(s) de combo e ${summary.tutors} tutores detectados na lista.`, `${summary.combos.length} combo line(s) and ${summary.tutors} tutors detected.`) };
  }
  if (aurasEquip >= 12) {
    return { key: 'voltron', reason: tr(`${aurasEquip} auras/equipamentos focados em fortalecer o comandante.`, `${aurasEquip} auras/equipment focused on suiting up the commander.`) };
  }
  if (graveyardCards >= 14 || sacrificeCards >= 10) {
    return { key: 'graveyard', reason: tr(`${graveyardCards} cartas de cemitério e ${sacrificeCards} motores de sacrifício/dreno.`, `${graveyardCards} graveyard cards and ${sacrificeCards} sacrifice/drain engines.`) };
  }
  if (summary.interaction >= 16 && instantsSorceries >= 24) {
    return { key: 'control', reason: tr(`Alta densidade de interação (${summary.interaction}) e mágicas instantâneas/feitiços (${instantsSorceries}).`, `High interaction density (${summary.interaction}) and instants/sorceries (${instantsSorceries}).`) };
  }
  if (summary.ramp >= 15 && summary.avgMv >= 3.2) {
    return { key: 'ramp', reason: tr(`${summary.ramp} peças de ramp impulsionando curva pesada (MV médio ${summary.avgMv.toFixed(2)}).`, `${summary.ramp} ramp pieces powering a heavy curve (avg MV ${summary.avgMv.toFixed(2)}).`) };
  }
  if (creatures >= 26 && summary.avgMv <= 2.95) {
    return { key: 'aggro', reason: tr(`Base densa de ${creatures} criaturas com curva rápida (MV médio ${summary.avgMv.toFixed(2)}).`, `Dense ${creatures}-creature base with fast curve (avg MV ${summary.avgMv.toFixed(2)}).`) };
  }
  if (tokenCards >= 14 && creatures >= 20) {
    return { key: 'tribal', reason: tr(`${tokenCards} geradores de fichas e ${creatures} criaturas em sinergia de mesa.`, `${tokenCards} token generators and ${creatures} synergistic creatures.`) };
  }
  return { key: 'midrange', reason: tr(`Distribuição equilibrada de ameaças (${creatures} criaturas), valor (${summary.draw} draw) e respostas (${summary.interaction}).`, `Balanced mix of threats (${creatures} creatures), value (${summary.draw} draw), and answers (${summary.interaction}).`) };
}

function daRecommendedCurveForThreshold(threshold, nonLandTotal) {
  const profiles = {
    2: [0.05, 0.22, 0.30, 0.20, 0.12, 0.06, 0.03, 0.02],
    3: [0.04, 0.16, 0.27, 0.24, 0.14, 0.08, 0.04, 0.03],
    4: [0.03, 0.13, 0.24, 0.22, 0.17, 0.10, 0.06, 0.05],
    5: [0.03, 0.11, 0.22, 0.20, 0.17, 0.13, 0.08, 0.06],
    6: [0.03, 0.10, 0.21, 0.19, 0.16, 0.13, 0.10, 0.08]
  };
  const base = profiles[Math.max(2, Math.min(6, threshold))] || profiles[4];
  return base.map(p => Math.round(p * Math.max(40, nonLandTotal)));
}

function daComputeBracketSubTier(bracketNum, overallPower, gameChangersCount, combosCount, fastManaCount = 0) {
  if (bracketNum === 5) return overallPower >= 8.8 ? 'cEDH' : 'Unlimited';
  if (bracketNum === 4) {
    if (overallPower >= 8.3 || (gameChangersCount >= 5 && (combosCount >= 1 || fastManaCount >= 2))) return 'High';
    if (overallPower >= 7.3 || gameChangersCount >= 4 || fastManaCount >= 2) return 'Mid';
    return 'Low';
  }
  if (bracketNum === 3) {
    if (overallPower >= 7.0 || gameChangersCount >= 3) return 'High';
    if (overallPower >= 6.1 || gameChangersCount >= 2) return 'Mid';
    return 'Low';
  }
  if (bracketNum === 2) {
    if (overallPower >= 5.3) return 'High';
    if (overallPower >= 4.4) return 'Mid';
    return 'Low';
  }
  // Bracket 1
  if (overallPower >= 3.4) return 'High';
  if (overallPower >= 2.6) return 'Mid';
  return 'Low';
}

// ============================================================================
// Core Deck Analyzer (Commander Template Intelligence Mode + Bilio Cross-Ref)
// ============================================================================
export function analyzeResolvedDeck(cards, { thresholdOverride = null, deckMatchStats = null, notFound = [] } = {}) {
  const mainOnly = (Array.isArray(cards) ? cards : []).filter(c => !c.isWishlist && !c.isSideboard);
  const classified = mainOnly.map(c => ({ ...c, meta: classifyCardRoles(c) }));
  const totalCards = classified.reduce((acc, c) => acc + c.qty, 0);
  const commanders = classified.filter(c => c.isCommander);
  const mainCmd = commanders[0] || null;
  const cmdCmc = mainCmd ? Math.round(mainCmd.cmc) : 4;
  const parsedOverride = (thresholdOverride === null || thresholdOverride === undefined || thresholdOverride === '')
    ? NaN
    : Number(thresholdOverride);
  const threshold = Number.isFinite(parsedOverride) && parsedOverride >= 2 && parsedOverride <= 6
    ? Math.round(parsedOverride)
    : Math.max(2, Math.min(6, cmdCmc || 4));

  const libraryCards = classified.filter(c => !c.isCommander && !c.isCompanion);
  const libN = Math.max(40, libraryCards.reduce((acc, c) => acc + c.qty, 0));

  let lands = 0, mdfcLands = 0, nonLands = 0, ramp = 0, lowMvRamp = 0, draw = 0, interaction = 0;
  let tutors = 0, boardWipes = 0, stax = 0, freeInteraction = 0, finishers = 0, theme = 0;
  let totalMv = 0;
  const curveCounts = [0, 0, 0, 0, 0, 0, 0, 0];
  const pips = { W: 0, U: 0, B: 0, R: 0, G: 0 };
  const sources = { W: 0, U: 0, B: 0, R: 0, G: 0 };
  const deckColorsSet = new Set();
  const gameChangers = [];
  const gameChangersByCategory = { disruption: [], tutors: [], resource: [], fast_mana: [], combo: [] };
  const permanentFastMana = [];
  const mldCards = [];
  const extraTurnCards = [];
  const finisherCards = [];
  const lowMvRampCards = [];
  const rampCards = [];
  const tutorCards = [];
  const drawCards = [];
  const interactionCards = [];
  const boardWipeCards = [];
  const freeInteractionCards = [];
  const staxCards = [];
  const cardNameSet = new Set();

  const pushUnique = (arr, name) => {
    if (name && !arr.includes(name)) arr.push(name);
  };

  for (const c of classified) {
    cardNameSet.add(c.name.toLowerCase());
    (c.colorIdentity || []).forEach(col => {
      if (MANA_ORDER.includes(col)) deckColorsSet.add(col);
    });
    if (c.meta.isGameChanger) {
      pushUnique(gameChangers, c.name);
      if (c.meta.gcCategory && gameChangersByCategory[c.meta.gcCategory]) {
        pushUnique(gameChangersByCategory[c.meta.gcCategory], c.name);
      }
      if (c.meta.isPermanentFastMana) pushUnique(permanentFastMana, c.name);
    }
    if (c.meta.isMassLandDenial) pushUnique(mldCards, c.name);
    if (c.meta.isExtraTurn) pushUnique(extraTurnCards, c.name);

    const q = c.qty;
    if (c.meta.isLand) {
      lands += q;
      const prod = Array.isArray(c.producedMana) ? c.producedMana : [];
      for (const col of MANA_ORDER) {
        if (prod.includes(col)) sources[col] += q;
      }
      if (!prod.length && /any color|search your library for a/.test(c.oracleText.toLowerCase())) {
        MANA_ORDER.forEach(col => { sources[col] += q; });
      }
      if (c.meta.isStax) pushUnique(staxCards, c.name);
      continue;
    }

    if (c.meta.isMdfcLand) mdfcLands += q;
    if (!c.isCommander && !c.isCompanion) {
      nonLands += q;
      totalMv += (Number(c.cmc) || 0) * q;
      const mvIdx = Math.max(0, Math.min(7, Math.floor(Number(c.cmc) || 0)));
      curveCounts[mvIdx] += q;
    }

    const p = daCountManaPips(c.manaCost);
    for (const col of MANA_ORDER) pips[col] += p[col] * q;

    if (c.meta.roles.includes('ramp')) {
      ramp += q;
      pushUnique(rampCards, c.name);
      if (c.meta.isLowMvRamp) {
        lowMvRamp += q;
        pushUnique(lowMvRampCards, c.name);
      }
      const prod = Array.isArray(c.producedMana) ? c.producedMana : [];
      for (const col of MANA_ORDER) {
        if (prod.includes(col)) sources[col] += Math.round(q * 0.5);
      }
    }
    if (c.meta.roles.includes('draw')) {
      draw += q;
      pushUnique(drawCards, c.name);
    }
    if (c.meta.roles.includes('interaction')) {
      interaction += q;
      pushUnique(interactionCards, c.name);
    }
    if (c.meta.roles.includes('tutor')) {
      tutors += q;
      pushUnique(tutorCards, c.name);
    }
    if (c.meta.roles.includes('theme') && !c.isCommander) theme += q;
    if (c.meta.isBoardWipe) {
      boardWipes += q;
      pushUnique(boardWipeCards, c.name);
    }
    if (c.meta.isStax) {
      stax += q;
      pushUnique(staxCards, c.name);
    }
    if (c.meta.isFreeInteraction) {
      freeInteraction += q;
      pushUnique(freeInteractionCards, c.name);
    }
    if (c.meta.isFinisher) {
      finishers += q;
      pushUnique(finisherCards, c.name);
    }
  }

  const effectiveLands = lands + Math.round(mdfcLands * 0.7);
  const avgMv = nonLands > 0 ? totalMv / nonLands : 0;

  // Detect known 2-card combos
  const combos = [];
  for (const [a, b, label] of DA_KNOWN_COMBO_PAIRS) {
    if (cardNameSet.has(a) && cardNameSet.has(b)) combos.push(label);
  }

  // Commander threat strength bonus
  const hasHighThreatCmd = commanders.some(c => DA_HIGH_THREAT_COMMANDERS.has(c.name.toLowerCase()));
  const commanderStrength = hasHighThreatCmd ? 1.4 : (commanders.length >= 2 ? 1.0 : 0.6);

  // Frank Karsten 99-card Commander Land & Color-by-Turn Math
  const karsten = daComputeKarstenMana(classified, { avgMv, effectiveLands, sources });

  // Dynamic targets scaled by Frank Karsten (lands) & Operational Threshold (ramp/draw/int)
  const targets = {
    lands: karsten.recommendedLands,
    ramp: threshold <= 2 ? 10 : (threshold === 3 ? 11 : (threshold === 4 ? 12 : 13)),
    draw: 10,
    interaction: 10
  };
  const recommendedCurve = daRecommendedCurveForThreshold(threshold, Math.max(55, 99 - targets.lands));

  // Per-package Hypergeometric Insights
  const makePkg = (key, label, count, target, extra = {}) => {
    const pOpen = hypergeomAtLeast(libN, count, 7, 1);
    const pTurn4 = hypergeomAtLeast(libN, count, 11, 1);
    const pMull1 = 1 - Math.pow(1 - pOpen, 2);
    const status = count >= target ? 'good' : (count >= target - 2 ? 'warn' : 'low');
    return { key, label, count, target, pOpen, pTurn4, pMull1, status, ...extra };
  };

  const rampHotGarbage = ramp > 0
    ? hypergeomAtLeast(libN, ramp, 7, 1) * hypergeomAtMost(Math.max(1, libN - ramp), effectiveLands, 6, 1)
    : 0;

  const packages = [
    makePkg('lands', tr('Terrenos', 'Lands'), lands, targets.lands, { mdfcLands }),
    makePkg('ramp', tr('Ramp (Aceleração)', 'Ramp'), ramp, targets.ramp, { lowMvRamp, hotGarbageProb: rampHotGarbage }),
    makePkg('draw', tr('Card Draw (Compras)', 'Card Draw'), draw, targets.draw),
    makePkg('interaction', tr('Interação & Remoção', 'Interaction'), interaction, targets.interaction, { boardWipes, freeInteraction, stax }),
    makePkg('tutors', tr('Tutores', 'Tutors'), tutors, 2),
    makePkg('theme', tr('Sinergia & Tema', 'Theme & Synergy'), theme, 28)
  ];

  // Landbase Intelligence
  const manaScrewProb = hypergeomAtMost(libN, effectiveLands, 9, 1);
  const manaFloodProb = hypergeomAtLeast(libN, effectiveLands, 11, 6);
  const onCurveSources = effectiveLands + Math.round(lowMvRamp * 0.65);
  const onCurveProb = hypergeomAtLeast(libN, onCurveSources, 7 + threshold - 1, threshold);

  // Color Pip vs Source Balance
  const totalPips = Math.max(1, MANA_ORDER.reduce((acc, c) => acc + pips[c], 0));
  const activeCols = MANA_ORDER.filter(c => deckColorsSet.has(c) || pips[c] > 0);
  const colorBalance = activeCols.map(code => {
    const def = MANA_DEFS[code];
    const pipShare = pips[code] / totalPips;
    const idealSources = Math.max(6, Math.round(effectiveLands * pipShare * 1.18));
    const delta = sources[code] - idealSources;
    const status = delta < -2 ? 'short' : (delta > 5 ? 'extra' : 'balanced');
    return {
      code,
      label: isEn() ? def.en : def.pt,
      bg: def.bg,
      fg: def.fg,
      svg: def.svg,
      pips: pips[code],
      pipPct: Math.round(pipShare * 100),
      sources: sources[code],
      idealSources,
      delta,
      status
    };
  });

  // 4 Power Sub-Scores (0.0 – 10.0)
  const clamp10 = v => Math.max(1.0, Math.min(10.0, Math.round(v * 10) / 10));
  const lethality = clamp10(2.4 + commanderStrength + combos.length * 2.5 + Math.min(2.4, finishers * 0.65) + Math.min(2.0, gameChangers.length * 0.52));
  const speed = clamp10(Math.max(1, (4.3 - avgMv) * 2.4) + Math.min(3.5, lowMvRamp * 0.48) + Math.min(2.0, ramp * 0.14));
  const consistency = clamp10(2.0 + Math.min(4.2, draw * 0.36) + Math.min(3.8, tutors * 0.95));
  const interactionScore = clamp10(1.5 + Math.min(4.8, interaction * 0.42) + Math.min(2.2, freeInteraction * 0.85) + Math.min(1.5, stax * 0.55));
  const overallPower = Math.round(((lethality + speed + consistency + interactionScore) / 4) * 10) / 10;

  const paceKey = avgMv <= 2.45 ? 'explosive' : (avgMv <= 2.95 ? 'fast' : (avgMv <= 3.45 ? 'balanced' : 'measured'));

  // Recommended Commander Bracket (1–5) — Official WotC / CFP Dec 14, 2026 Rules
  // B1 Exhibition | B2 Battlecruiser | B3 Clash (<=3 GC, 0 Fast Mana, 0 2-card combos, 0 MLD)
  // B4 High-Power (<=6 GC, <=3 Fast Mana, combos ok, 0 MLD) | B5 Unlimited (unrestricted / cEDH)
  let bracketNum = 2;
  const bracketReasons = [];
  const raiseBracket = (minB, reason) => {
    if (minB > bracketNum) bracketNum = minB;
    if (reason && !bracketReasons.includes(reason)) bracketReasons.push(reason);
  };

  if (mldCards.length > 0) {
    raiseBracket(5, tr(
      `Negação de terrenos em massa (MLD: ${mldCards.slice(0, 3).join(', ')}) → B5 Unlimited`,
      `Mass Land Denial (MLD: ${mldCards.slice(0, 3).join(', ')}) → B5 Unlimited`
    ));
  }
  if (gameChangers.length >= 7) {
    raiseBracket(5, tr(
      `${gameChangers.length} Game Changers (limite B4 é 6) → B5 Unlimited`,
      `${gameChangers.length} Game Changers (B4 cap is 6) → B5 Unlimited`
    ));
  } else if (gameChangers.length >= 4) {
    raiseBracket(4, tr(
      `${gameChangers.length} Game Changers (limite B3 é 3; B4 aceita até 6) → B4 High-Power`,
      `${gameChangers.length} Game Changers (B3 cap is 3; B4 allows up to 6) → B4 High-Power`
    ));
  } else if (gameChangers.length >= 1) {
    raiseBracket(3, tr(
      `${gameChangers.length}/3 Game Changer${gameChangers.length > 1 ? 's' : ''} → B3 Clash`,
      `${gameChangers.length}/3 Game Changer${gameChangers.length > 1 ? 's' : ''} → B3 Clash`
    ));
  }

  if (permanentFastMana.length >= 4) {
    raiseBracket(5, tr(
      `${permanentFastMana.length} Fast Mana Permanente (limite B4 é 3) → B5 Unlimited`,
      `${permanentFastMana.length} Permanent Fast Mana (B4 cap is 3) → B5 Unlimited`
    ));
  } else if (permanentFastMana.length >= 1) {
    raiseBracket(4, tr(
      `${permanentFastMana.length}/3 Fast Mana Permanente (${permanentFastMana.slice(0, 3).join(', ')}) — proibido no B3 → mínimo B4 High-Power`,
      `${permanentFastMana.length}/3 Permanent Fast Mana (${permanentFastMana.slice(0, 3).join(', ')}) — disallowed in B3 → B4 High-Power min`
    ));
  }

  if (combos.length >= 2 && gameChangers.length >= 5 && avgMv <= 2.4 && tutors >= 4) {
    raiseBracket(5, tr(
      `Perfil competitivo (${combos.length} combos, MV ${avgMv.toFixed(2)}, ${tutors} tutores) → B5 Unlimited`,
      `Competitive profile (${combos.length} combos, avg MV ${avgMv.toFixed(2)}, ${tutors} tutors) → B5 Unlimited`
    ));
  } else if (combos.length >= 1) {
    raiseBracket(4, tr(
      `${combos.length} combo${combos.length > 1 ? 's' : ''} de 2 cartas (${combos[0]}) — proibido no B3 → mínimo B4 High-Power`,
      `${combos.length} two-card combo${combos.length > 1 ? 's' : ''} (${combos[0]}) — disallowed in B3 → B4 High-Power min`
    ));
  }

  if (extraTurnCards.length >= 3) {
    raiseBracket(4, tr(
      `${extraTurnCards.length} cartas de turno extra (encadeamento) → mínimo B4 High-Power`,
      `${extraTurnCards.length} extra-turn spells (chaining) → B4 High-Power min`
    ));
  } else if (extraTurnCards.length === 2 && bracketNum < 3) {
    raiseBracket(3, tr(
      `2 cartas de turno extra (${extraTurnCards.join(', ')}) → atenção ao limite de turnos extras em B1–B3`,
      `2 extra-turn spells (${extraTurnCards.join(', ')}) — watch extra-turn intent in B1–B3`
    ));
  }

  if (bracketNum < 4 && tutors >= 4 && overallPower >= 7.5) {
    raiseBracket(4, tr(
      `Alta densidade de tutores (${tutors}) e poder ${overallPower.toFixed(1)}/10 → B4 High-Power`,
      `High tutor density (${tutors}) and ${overallPower.toFixed(1)}/10 power → B4 High-Power`
    ));
  } else if (bracketNum < 3 && overallPower >= 6.0) {
    raiseBracket(3, tr(
      `Poder geral ${overallPower.toFixed(1)}/10 acima do padrão Battlecruiser → B3 Clash`,
      `Overall power ${overallPower.toFixed(1)}/10 above Battlecruiser baseline → B3 Clash`
    ));
  } else if (bracketNum === 2 && !bracketReasons.length && overallPower < 3.8 && ramp <= 6 && interaction <= 6) {
    bracketNum = 1;
    bracketReasons.push(tr(
      'Lista temática leve sem Game Changers, combos ou aceleração pesada → B1 Exibição',
      'Light theme-first list with 0 Game Changers, combos, or heavy ramp → B1 Exhibition'
    ));
  } else if (bracketNum === 2 && !bracketReasons.length) {
    bracketReasons.push(tr(
      '0 Game Changers, 0 Fast Mana Permanente, sem combos de 2 cartas ou MLD → B2 Battlecruiser',
      '0 Game Changers, 0 Permanent Fast Mana, no 2-card combos or MLD → B2 Battlecruiser'
    ));
  }

  const bracketTierName = getBracketTierName(bracketNum);
  const subTier = daComputeBracketSubTier(bracketNum, overallPower, gameChangers.length, combos.length, permanentFastMana.length);
  const bracketLabel = formatBracketBadgeLabel(bracketNum);

  const detectedArchetype = daInferDeckArchetypeFromCards(classified, {
    ramp, draw, interaction, tutors, avgMv, combos
  });

  // Mike Flores "Who's the Beatdown?" + Limited Resources 4 Quadrants Theory
  const roleProfile = daComputeBeatdownRole({
    speed,
    lethality,
    interactionScore,
    avgMv,
    draw,
    boardWipes,
    detectedArchetypeKey: detectedArchetype.key
  });
  const quadrants = daComputeQuadrants(classified, { combos, finishers, gameChangers });

  // Cross-Reference with Bilio Real Match History
  const crossInsights = [];
  if (manaScrewProb >= 0.12) {
    crossInsights.push({
      tone: 'coral',
      title: tr(`Risco elevado de Mana Screw (${Math.round(manaScrewProb * 100)}%)`, `High Mana Screw risk (${Math.round(manaScrewProb * 100)}%)`),
      body: tr(
        `Com ${lands} terrenos${mdfcLands ? ` (+${mdfcLands} MDFC)` : ''} para Threshold ${threshold}, você pode travar de mana antes do turno 3. Meta sugerida: ${targets.lands} terrenos.`,
        `With ${lands} lands${mdfcLands ? ` (+${mdfcLands} MDFCs)` : ''} at Threshold ${threshold}, you risk missing early land drops. Suggested target: ${targets.lands} lands.`
      )
    });
  }
  if (draw < targets.draw - 1) {
    crossInsights.push({
      tone: 'yellow',
      title: tr(`Card Draw abaixo do ideal (${draw}/${targets.draw})`, `Card Draw below target (${draw}/${targets.draw})`),
      body: tr(
        `Você tem ${Math.round(packages[2].pTurn4 * 100)}% de chance de ver compra até o T4. Em mesas 4P, poucos motores de compra explicam quedas de Win Rate após o turno 8.`,
        `You have a ${Math.round(packages[2].pTurn4 * 100)}% chance of seeing draw by T4. In 4P pods, thin draw engines often explain late-game Win Rate drops.`
      )
    });
  }
  if (deckMatchStats && deckMatchStats.games >= 3) {
    const wrPct = Math.round(deckMatchStats.wr * 100);
    if (deckMatchStats.p4 && deckMatchStats.p4.total >= 2 && deckMatchStats.p4.wr < 0.25 && interaction < 9) {
      crossInsights.push({
        tone: 'coral',
        title: tr(`Cruzamento Bilio: 4P em ${Math.round(deckMatchStats.p4.wr * 100)}% + pouca interação (${interaction})`, `Bilio Cross-Check: 4P at ${Math.round(deckMatchStats.p4.wr * 100)}% + low interaction (${interaction})`),
        body: tr(
          `No histórico real deste deck, o mesão 4P está abaixo de 25% e a lista tem apenas ${interaction} interações (${boardWipes} wipes). Reforçar respostas instantâneas tende a virar jogos apertados.`,
          `In this deck’s real match history, 4P WR is under 25% while the list runs only ${interaction} interaction pieces (${boardWipes} wipes). Adding instant answers will flip close pods.`
        )
      });
    } else if (deckMatchStats.avgWinTurns && bracketNum >= 3 && deckMatchStats.avgWinTurns <= 7.5) {
      crossInsights.push({
        tone: 'green',
        title: tr(`Ritmo real confirma ${bracketLabel} (vitórias médias no T${deckMatchStats.avgWinTurns.toFixed(1)})`, `Real pace confirms ${bracketLabel} (avg wins on T${deckMatchStats.avgWinTurns.toFixed(1)})`),
        body: tr(
          `Seu histórico (${wrPct}% WR em ${deckMatchStats.games} jogos) bate com a velocidade matemática da lista (Velocidade ${speed.toFixed(1)}/10 · MV médio ${avgMv.toFixed(2)}).`,
          `Your real record (${wrPct}% WR across ${deckMatchStats.games} games) matches the list’s mathematical speed (Speed ${speed.toFixed(1)}/10 · avg MV ${avgMv.toFixed(2)}).`
        )
      });
    }
  }
  const shortColor = colorBalance.find(c => c.status === 'short');
  if (shortColor) {
    crossInsights.push({
      tone: 'yellow',
      title: tr(`Base de mana curta em ${shortColor.label} (${shortColor.sources} fontes para ${shortColor.pipPct}% dos símbolos)`, `Mana base short on ${shortColor.label} (${shortColor.sources} sources for ${shortColor.pipPct}% of pips)`),
      body: tr(
        `Considere adicionar ~${Math.abs(shortColor.delta)} terreno(s) ou duals que gerem ${shortColor.label} para conjurar mágicas na curva sem travar.`,
        `Consider adding ~${Math.abs(shortColor.delta)} more ${shortColor.label} source(s) to cast spells reliably on curve.`
      )
    });
  }

  return {
    analyzedAt: new Date().toISOString(),
    totalCards,
    commanders: commanders.map(c => c.name),
    threshold,
    avgMv,
    nonLands,
    lands,
    mdfcLands,
    targets,
    curveCounts,
    recommendedCurve,
    packages,
    landbase: {
      onCurveProb,
      manaScrewProb,
      manaFloodProb,
      rampHotGarbage,
      colorBalance
    },
    power: {
      overall: overallPower,
      lethality,
      speed,
      consistency,
      interaction: interactionScore
    },
    breakdowns: {
      lethality: {
        commanderStrength,
        combos,
        finishers: finisherCards,
        gameChangers
      },
      speed: {
        avgMv,
        paceKey,
        lowMvRampCount: lowMvRamp,
        lowMvRampCards,
        rampCount: ramp,
        rampCards
      },
      consistency: {
        tutorCount: tutors,
        tutorCards,
        drawCount: draw,
        drawCards,
        onCurveProb
      },
      interaction: {
        interactionCount: interaction,
        interactionCards,
        boardWipesCount: boardWipes,
        boardWipeCards,
        freeInteractionCount: freeInteraction,
        freeInteractionCards,
        staxCount: stax,
        staxCards
      }
    },
    bracket: {
      num: bracketNum,
      subTier,
      tierName: bracketTierName,
      label: bracketLabel,
      gameChangers,
      gameChangersByCategory,
      permanentFastMana,
      mldCards,
      extraTurnCards,
      combos,
      reasons: bracketReasons
    },
    detectedArchetype: {
      ...detectedArchetype,
      def: ARCHETYPE_DEFS[detectedArchetype.key] || ARCHETYPE_DEFS.midrange
    },
    karsten,
    roleProfile,
    quadrants,
    crossInsights,
    notFound,
    classifiedCards: classified
  };
}
