import { isEn } from '../../services/i18n.service.js';
import { MANA_ORDER } from '../constants/mana-identity.data.js';

export const CONSTRUCTED_60_ARCHETYPES = Object.freeze({
  aggro: {
    key: 'aggro',
    labelPt: 'Aggro',
    labelEn: 'Aggro',
    landMin: 18,
    landTarget: 20,
    landMax: 22,
    avgMvTarget: 1.85,
    descPt: 'Curva ultrabaixa (MV 1–2), pressão desde o turno 1.',
    descEn: 'Ultra-low curve (MV 1–2), pressure from turn 1.'
  },
  tempo: {
    key: 'tempo',
    labelPt: 'Tempo',
    labelEn: 'Tempo',
    landMin: 19,
    landTarget: 21,
    landMax: 23,
    avgMvTarget: 2.1,
    descPt: 'Ameaças baratas protegidas por counters, cantrips e remoção eficiente.',
    descEn: 'Cheap threats backed by counters, cantrips, and efficient removal.'
  },
  midrange: {
    key: 'midrange',
    labelPt: 'Midrange',
    labelEn: 'Midrange',
    landMin: 22,
    landTarget: 24,
    landMax: 25,
    avgMvTarget: 2.6,
    descPt: 'Trocas eficientes, ameaças resilientes e flexibilidade pós-sideboard.',
    descEn: 'Efficient trades, resilient threats, and flexible post-board plans.'
  },
  control: {
    key: 'control',
    labelPt: 'Control',
    labelEn: 'Control',
    landMin: 24,
    landTarget: 26,
    landMax: 28,
    avgMvTarget: 2.95,
    descPt: 'Respostas, sweepers, card advantage e finalizadores inevitáveis.',
    descEn: 'Answers, sweepers, card advantage, and inevitable finishers.'
  },
  combo: {
    key: 'combo',
    labelPt: 'Combo',
    labelEn: 'Combo',
    landMin: 18,
    landTarget: 20,
    landMax: 23,
    avgMvTarget: 2.25,
    descPt: 'Tutores, cantrips e aceleração para fechar o jogo rapidamente.',
    descEn: 'Tutors, cantrips, and acceleration to assemble a fast win.'
  }
});

// Frank Karsten 60-card mana source thresholds (~90% consistency on curve)
function karstenSourcesRequired(pips, mv) {
  const safeMv = Math.max(1, Math.min(6, Math.round(Number(mv) || 1)));
  if (pips >= 3) {
    if (safeMv <= 3) return 22;
    if (safeMv === 4) return 20;
    return 18;
  }
  if (pips === 2) {
    if (safeMv <= 2) return 20;
    if (safeMv === 3) return 18;
    if (safeMv === 4) return 16;
    return 14;
  }
  if (safeMv === 1) return 14;
  if (safeMv === 2) return 13;
  if (safeMv === 3) return 11;
  return 10;
}

function countColorPipsInManaCost(manaCost) {
  const counts = { W: 0, U: 0, B: 0, R: 0, G: 0 };
  const matches = String(manaCost || '').match(/\{([^}]+)\}/g) || [];
  for (const token of matches) {
    const inner = token.slice(1, -1).toUpperCase();
    if (Object.prototype.hasOwnProperty.call(counts, inner)) {
      counts[inner] += 1;
    }
  }
  return counts;
}

function extractProducedColors(card) {
  const out = new Set();
  if (Array.isArray(card?.producedMana)) {
    card.producedMana.forEach(c => {
      const u = String(c || '').toUpperCase();
      if (MANA_ORDER.includes(u)) out.add(u);
    });
  }
  const tl = String(card?.typeLine || '').toLowerCase();
  const ox = String(card?.oracleText || '').toLowerCase();
  if (/\bplains\b/.test(tl)) out.add('W');
  if (/\bisland\b/.test(tl)) out.add('U');
  if (/\bswamp\b/.test(tl)) out.add('B');
  if (/\bmountain\b/.test(tl)) out.add('R');
  if (/\bforest\b/.test(tl)) out.add('G');
  if (/add one mana of any color|any one color|search your library for a basic land/.test(ox)) {
    MANA_ORDER.forEach(c => out.add(c));
  }
  return out;
}

export function analyzeConstructed60Deck(cards = [], { formatKey = 'modern', archetypeKey = 'auto' } = {}) {
  const safeCards = Array.isArray(cards) ? cards.filter(c => c && !c.isWishlist) : [];
  const mainCards = safeCards.filter(c => !c.isSideboard);
  const sideCards = safeCards.filter(c => c.isSideboard);

  let mainCount = 0;
  let sideboardCount = 0;
  let landCount = 0;
  let spellCount = 0;
  let creatureCount = 0;
  let interactionCount = 0;
  let cantripDrawCount = 0;
  let totalSpellMv = 0;
  let playsetCount = 0;
  const curve = [0, 0, 0, 0, 0, 0]; // 0, 1, 2, 3, 4, 5+

  const colorSources = { W: 0, U: 0, B: 0, R: 0, G: 0 };
  const colorDemand = {
    W: { required: 0, reason: '' },
    U: { required: 0, reason: '' },
    B: { required: 0, reason: '' },
    R: { required: 0, reason: '' },
    G: { required: 0, reason: '' }
  };

  for (const c of sideCards) {
    sideboardCount += Math.max(1, Number(c.qty) || 1);
  }

  for (const c of mainCards) {
    const qty = Math.max(1, Number(c.qty) || 1);
    mainCount += qty;
    if (qty >= 4) playsetCount += 1;

    const tl = String(c.typeLine || '').toLowerCase();
    const ox = String(c.oracleText || '').toLowerCase();
    const cmc = Number.isFinite(Number(c.cmc)) ? Math.max(0, Number(c.cmc)) : 0;
    const isLand = /\bland\b/.test(tl.split('//')[0]);

    if (isLand) {
      landCount += qty;
      const produced = extractProducedColors(c);
      produced.forEach(col => { colorSources[col] += qty; });
      continue;
    }

    spellCount += qty;
    totalSpellMv += cmc * qty;
    const bucket = Math.min(5, Math.floor(cmc));
    curve[bucket] += qty;

    if (/\bcreature\b/.test(tl)) creatureCount += qty;
    if (/\bcounter target\b|\bdestroy target\b|\bexile target\b|\bdeals \d+ damage to\b|\btarget opponent discards\b|\breturn target\b/.test(ox)) {
      interactionCount += qty;
    }
    if (/\bdraw a card\b|\bdraw two cards\b|\bscry\b|\bsurveil\b|\blook at the top\b/.test(ox)) {
      cantripDrawCount += qty;
    }

    // 0-1 mana dorks/rocks contribute ~0.5 colored source
    if (cmc <= 1 && (/\badd \{/.test(ox) || /mana of any color/.test(ox))) {
      const produced = extractProducedColors(c);
      produced.forEach(col => { colorSources[col] += qty * 0.5; });
    }

    // Track Frank Karsten pip demand
    const pips = countColorPipsInManaCost(c.manaCost);
    for (const col of MANA_ORDER) {
      if (pips[col] > 0) {
        const req = karstenSourcesRequired(pips[col], Math.max(1, cmc));
        if (req > colorDemand[col].required) {
          colorDemand[col] = {
            required: req,
            reason: `${col.repeat(pips[col])} T${Math.max(1, Math.round(cmc))} (${c.name})`
          };
        }
      }
    }
  }

  const avgMv = spellCount > 0 ? totalSpellMv / spellCount : 0;

  // Auto-detect archetype when not explicitly chosen
  let resolvedArchKey = CONSTRUCTED_60_ARCHETYPES[archetypeKey] ? archetypeKey : 'midrange';
  if (!CONSTRUCTED_60_ARCHETYPES[archetypeKey]) {
    if (avgMv > 0 && avgMv <= 1.95 && creatureCount >= 16) resolvedArchKey = 'aggro';
    else if (avgMv > 0 && avgMv <= 2.25 && interactionCount >= 12 && cantripDrawCount >= 8) resolvedArchKey = 'tempo';
    else if (landCount >= 24 && interactionCount >= 16 && creatureCount <= 10) resolvedArchKey = 'control';
    else if (cantripDrawCount >= 12 && creatureCount <= 10) resolvedArchKey = 'combo';
    else resolvedArchKey = 'midrange';
  }
  const arch = CONSTRUCTED_60_ARCHETYPES[resolvedArchKey];

  const colorReports = [];
  for (const col of MANA_ORDER) {
    const req = colorDemand[col].required;
    const have = Math.round(colorSources[col] * 10) / 10;
    if (req <= 0 && have <= 0) continue;
    const diff = have - req;
    const status = req === 0 ? 'ok' : (diff >= 0 ? 'ok' : (diff >= -2 ? 'tight' : 'short'));
    colorReports.push({
      color: col,
      have,
      required: req,
      diff: Math.round(diff * 10) / 10,
      status,
      reason: colorDemand[col].reason
    });
  }

  // Consistency score (0-100)
  let score = 100;
  if (mainCount < 60) score -= Math.min(35, (60 - mainCount) * 2);
  if (mainCount > 60) score -= Math.min(20, (mainCount - 60) * 3);
  if (landCount < arch.landMin) score -= Math.min(20, (arch.landMin - landCount) * 4);
  if (landCount > arch.landMax) score -= Math.min(15, (landCount - arch.landMax) * 3);
  for (const cr of colorReports) {
    if (cr.status === 'short') score -= 10;
    else if (cr.status === 'tight') score -= 4;
  }
  if (sideboardCount < 15 && mainCount >= 55) score -= 6;
  score = Math.max(0, Math.min(100, Math.round(score)));

  const tips = [];
  if (mainCount > 60) {
    tips.push(isEn()
      ? `Deck has ${mainCount} main cards — trimming to exactly 60 maximizes consistency.`
      : `Seu Main Deck tem ${mainCount} cartas — enxugar para exatamente 60 maximiza a consistência.`);
  }
  if (landCount > 0 && landCount < arch.landMin) {
    tips.push(isEn()
      ? `${landCount} lands is low for ${arch.labelEn} (recommended: ${arch.landMin}–${arch.landMax}).`
      : `${landCount} terrenos é pouco para ${arch.labelPt} (recomendado: ${arch.landMin}–${arch.landMax}).`);
  } else if (landCount > arch.landMax) {
    tips.push(isEn()
      ? `${landCount} lands is high for ${arch.labelEn} (recommended: ${arch.landMin}–${arch.landMax}).`
      : `${landCount} terrenos é alto para ${arch.labelPt} (recomendado: ${arch.landMin}–${arch.landMax}).`);
  }
  for (const cr of colorReports) {
    if (cr.status === 'short') {
      tips.push(isEn()
        ? `Color ${cr.color}: ${cr.have} sources vs ${cr.required} needed for ${cr.reason}.`
        : `Cor ${cr.color}: ${cr.have} fontes vs ${cr.required} recomendadas para ${cr.reason}.`);
    }
  }
  if (sideboardCount < 15) {
    tips.push(isEn()
      ? `Sideboard has ${sideboardCount}/15 cards — fill all 15 slots for Bo3 tournaments.`
      : `Sideboard com ${sideboardCount}/15 cartas — complete os 15 slots para jogos Melhor de 3.`);
  }

  return {
    formatKey,
    archetype: arch,
    isAutoArchetype: !CONSTRUCTED_60_ARCHETYPES[archetypeKey],
    mainCount,
    sideboardCount,
    landCount,
    spellCount,
    creatureCount,
    interactionCount,
    cantripDrawCount,
    playsetCount,
    avgMv,
    curve,
    colorReports,
    consistencyScore: score,
    tips
  };
}
