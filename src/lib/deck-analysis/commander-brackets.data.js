import { isEn, tr } from '../../services/i18n.service.js';

// ============================================================================
// Official Commander Brackets & Game Changers (WotC / CFP Update — Dec 14, 2026)
// 59 Game Changers across 5 official operational categories + Bracket 1–5 rules
// ============================================================================

export const GC_CATEGORY_ORDER = ['disruption', 'tutors', 'resource', 'fast_mana', 'combo'];

export const GC_CATEGORY_DEFS = {
  disruption: {
    key: 'disruption',
    labelPt: 'Disruption',
    labelEn: 'Disruption',
    shortPt: 'Disruption',
    shortEn: 'Disruption',
    bg: '#53589A',
    fg: '#F2F6FB'
  },
  tutors: {
    key: 'tutors',
    labelPt: 'Tutores',
    labelEn: 'Tutors',
    shortPt: 'Tutor',
    shortEn: 'Tutor',
    bg: '#4E3626',
    fg: '#F1D27A'
  },
  resource: {
    key: 'resource',
    labelPt: 'Vantagem de Recursos',
    labelEn: 'Resource Advantage',
    shortPt: 'Recursos',
    shortEn: 'Resource',
    bg: '#4A5530',
    fg: '#FCF8F0'
  },
  fast_mana: {
    key: 'fast_mana',
    labelPt: 'Fast Mana Permanente',
    labelEn: 'Permanent Fast Mana',
    shortPt: 'Fast Mana',
    shortEn: 'Fast Mana',
    bg: '#D7653A',
    fg: '#FCF8F0'
  },
  combo: {
    key: 'combo',
    labelPt: 'Peças de Combo',
    labelEn: 'Combo Pieces',
    shortPt: 'Combo',
    shortEn: 'Combo',
    bg: '#9B4D96',
    fg: '#FCF8F0'
  }
};

export const OFFICIAL_GAME_CHANGERS_LIST = [
  // 1. Disruption (17)
  { name: 'Aura Shards', category: 'disruption' },
  { name: 'Braids, Cabal Minion', category: 'disruption' },
  { name: 'Cyclonic Rift', category: 'disruption' },
  { name: 'Drannith Magistrate', category: 'disruption' },
  { name: 'Farewell', category: 'disruption' },
  { name: 'Fierce Guardianship', category: 'disruption' },
  { name: 'Force of Will', category: 'disruption' },
  { name: 'Glacial Chasm', category: 'disruption' },
  { name: 'Grand Arbiter Augustin IV', category: 'disruption' },
  { name: 'Humility', category: 'disruption' },
  { name: 'Narset, Parter of Veils', category: 'disruption' },
  { name: 'Notion Thief', category: 'disruption' },
  { name: 'Opposition Agent', category: 'disruption' },
  { name: 'Orcish Bowmasters', category: 'disruption' },
  { name: "Teferi's Protection", category: 'disruption' },
  { name: "Tergrid, God of Fright // Tergrid's Lantern", category: 'disruption' },
  { name: 'The Tabernacle at Pendrell Vale', category: 'disruption' },

  // 2. Tutors (15)
  { name: 'Crop Rotation', category: 'tutors' },
  { name: 'Demonic Consultation', category: 'tutors' },
  { name: 'Demonic Tutor', category: 'tutors' },
  { name: 'Enlightened Tutor', category: 'tutors' },
  { name: 'Entomb', category: 'tutors' },
  { name: 'Gamble', category: 'tutors' },
  { name: 'Gifts Ungiven', category: 'tutors' },
  { name: 'Imperial Seal', category: 'tutors' },
  { name: 'Intuition', category: 'tutors' },
  { name: 'Mystical Tutor', category: 'tutors' },
  { name: 'Natural Order', category: 'tutors' },
  { name: 'Survival of the Fittest', category: 'tutors' },
  { name: 'Tainted Pact', category: 'tutors' },
  { name: 'Vampiric Tutor', category: 'tutors' },
  { name: 'Worldly Tutor', category: 'tutors' },

  // 3. Resource Advantage (11)
  { name: "Bolas's Citadel", category: 'resource' },
  { name: 'Field of the Dead', category: 'resource' },
  { name: 'Griselbrand', category: 'resource' },
  { name: "Jeska's Will", category: 'resource' },
  { name: 'Mana Drain', category: 'resource' },
  { name: 'Necropotence', category: 'resource' },
  { name: 'Rhystic Study', category: 'resource' },
  { name: 'Seedborn Muse', category: 'resource' },
  { name: 'Smothering Tithe', category: 'resource' },
  { name: 'Sylvan Primordial', category: 'resource' },
  { name: 'The One Ring', category: 'resource' },

  // 4. Permanent Fast Mana (12) — Banned in B3, capped at 3 in B4, unlimited in B5
  { name: 'Ancient Tomb', category: 'fast_mana' },
  { name: 'Chrome Mox', category: 'fast_mana' },
  { name: "Gaea's Cradle", category: 'fast_mana' },
  { name: 'Gemstone Caverns', category: 'fast_mana' },
  { name: 'Grim Monolith', category: 'fast_mana' },
  { name: "Lion's Eye Diamond", category: 'fast_mana' },
  { name: 'Mana Vault', category: 'fast_mana' },
  { name: "Mishra's Workshop", category: 'fast_mana' },
  { name: 'Mox Amber', category: 'fast_mana' },
  { name: 'Mox Diamond', category: 'fast_mana' },
  { name: 'Mox Opal', category: 'fast_mana' },
  { name: "Serra's Sanctum", category: 'fast_mana' },

  // 5. Combo Pieces (4)
  { name: 'Ad Nauseam', category: 'combo' },
  { name: 'Displacer Kitten', category: 'combo' },
  { name: "Thassa's Oracle", category: 'combo' },
  { name: 'Underworld Breach', category: 'combo' }
];

function normGcKey(raw) {
  return String(raw || '')
    .toLowerCase()
    .replace(/[\u2018\u2019\u0060]/g, "'")
    .replace(/\s+/g, ' ')
    .trim();
}

const GC_CATEGORY_BY_NAME = new Map();
export const DA_GAME_CHANGERS = new Set();

for (const entry of OFFICIAL_GAME_CHANGERS_LIST) {
  const full = normGcKey(entry.name);
  GC_CATEGORY_BY_NAME.set(full, entry.category);
  DA_GAME_CHANGERS.add(full);
  if (full.includes(' // ')) {
    const front = normGcKey(full.split(' // ')[0]);
    GC_CATEGORY_BY_NAME.set(front, entry.category);
    DA_GAME_CHANGERS.add(front);
  }
}

// Dec 14, 2026 unbans ("straight to Game Changers") — prevents false "Banned" alerts while Scryfall caches catch up
export const COMMANDER_RECENT_UNBANS = new Set([
  'griselbrand',
  'sylvan primordial'
]);

// Mass Land Denial (MLD) — excluded from Brackets 1–4, pushes deck to Bracket 5 (Unlimited)
export const DA_MASS_LAND_DENIAL = new Set([
  'armageddon', 'ravages of war', 'ruination', 'winter orb', 'stasis', 'static orb',
  'blood moon', 'magus of the moon', 'back to basics', 'jokulhaups', 'obliterate',
  'decree of annihilation', 'catastrophe', 'cataclysm', 'sunder', 'wake of destruction',
  'impending disaster', 'keldon firebombers', 'global ruin', 'boil', 'boiling seas',
  'choke', 'tsunami', 'acid rain', 'flashfires', 'contamination', 'infernal darkness',
  'nether void', 'vorinclex, voice of hunger', 'hokori, dust drinker', 'rising waters',
  'desolation', 'devastation', 'worldfire', 'apocalypse', 'sway of the stars',
  'fall of the thran', 'epicenter', 'thoughts of ruin', 'wildfire', 'burning of xinye',
  'destructive force', 'tectonic break', 'death cloud', 'harbinger of the seas',
  'winter moon', 'price of glory', 'tectonic instability', 'ward of bones'
]);

export const BRACKET_DEFS = {
  1: {
    num: 1,
    namePt: 'Exibição',
    nameEn: 'Exhibition',
    shortLabel: 'Exhibition',
    maxGc: 0,
    maxFastMana: 0,
    allows2CardCombos: false,
    allowsMld: false,
    maxExtraTurns: 1,
    expectedTurns: '9+',
    summaryPt: 'Decks temáticos e casuais focados em expressão criativa (~9+ turnos, 0 Game Changers, sem combos de 2 cartas ou MLD).',
    summaryEn: 'Theme-first casual decks focused on creative expression (~9+ turns, 0 Game Changers, no 2-card combos or MLD).'
  },
  2: {
    num: 2,
    namePt: 'Battlecruiser',
    nameEn: 'Battlecruiser',
    shortLabel: 'Battlecruiser',
    maxGc: 0,
    maxFastMana: 0,
    allows2CardCombos: false,
    allowsMld: false,
    maxExtraTurns: 1,
    expectedTurns: '8+',
    summaryPt: 'Decks focados de Magic justo, nível Precon moderno (~8 turnos, 0 Game Changers, sem combos de 2 cartas ou MLD).',
    summaryEn: 'Focused fair Magic around modern precon level (~8 turns, 0 Game Changers, no 2-card combos or MLD).'
  },
  3: {
    num: 3,
    namePt: 'Clash',
    nameEn: 'Clash',
    shortLabel: 'Clash',
    maxGc: 3,
    maxFastMana: 0,
    allows2CardCombos: false,
    allowsMld: false,
    maxExtraTurns: 1,
    expectedTurns: '7+',
    summaryPt: 'Decks casuais bem afinados (~7 turnos, até 3 Game Changers, 0 Fast Mana Permanente, sem combos de 2 cartas ou MLD).',
    summaryEn: 'Tuned casual decks (~7 turns, up to 3 Game Changers, 0 Permanent Fast Mana, no 2-card combos or MLD).'
  },
  4: {
    num: 4,
    namePt: 'High-Power',
    nameEn: 'High-Power',
    shortLabel: 'High-Power',
    maxGc: 6,
    maxFastMana: 3,
    allows2CardCombos: true,
    allowsMld: false,
    maxExtraTurns: 99,
    expectedTurns: '5+',
    summaryPt: 'Alto poder logo abaixo do ilimitado (~5 turnos, até 6 Game Changers com no máximo 3 Fast Mana Permanente, combos liberados, sem MLD).',
    summaryEn: 'High-power tier below Unlimited (~5 turns, up to 6 Game Changers with max 3 Permanent Fast Mana, combos allowed, no MLD).'
  },
  5: {
    num: 5,
    namePt: 'Unlimited',
    nameEn: 'Unlimited',
    shortLabel: 'Unlimited',
    maxGc: Infinity,
    maxFastMana: Infinity,
    allows2CardCombos: true,
    allowsMld: true,
    maxExtraTurns: 99,
    expectedTurns: '1–5',
    summaryPt: 'Sem limites de Game Changers, Fast Mana, combos, turnos extras ou MLD (inclui mesas otimizadas e cEDH).',
    summaryEn: 'Unrestricted Game Changers, Fast Mana, combos, extra turns, and MLD (includes optimized high-power & cEDH).'
  }
};

export function getBracketDef(num) {
  const n = Math.max(1, Math.min(5, Math.round(Number(num) || 2)));
  return BRACKET_DEFS[n] || BRACKET_DEFS[2];
}

export function getBracketTierName(num) {
  const def = getBracketDef(num);
  return isEn() ? def.nameEn : def.namePt;
}

export function formatBracketBadgeLabel(num) {
  const def = getBracketDef(num);
  return `B${def.num} — ${isEn() ? def.nameEn : def.namePt}`;
}

export function getGameChangerCategory(cardOrName) {
  const raw = typeof cardOrName === 'string' ? cardOrName : (cardOrName && cardOrName.name);
  const key = normGcKey(raw);
  if (!key) return '';
  if (GC_CATEGORY_BY_NAME.has(key)) return GC_CATEGORY_BY_NAME.get(key);
  if (key.includes(' // ')) {
    const front = normGcKey(key.split(' // ')[0]);
    if (GC_CATEGORY_BY_NAME.has(front)) return GC_CATEGORY_BY_NAME.get(front);
  }
  return '';
}

export function isOfficialGameChanger(cardOrName) {
  return Boolean(getGameChangerCategory(cardOrName));
}

export function isPermanentFastManaGC(cardOrName) {
  return getGameChangerCategory(cardOrName) === 'fast_mana';
}

export function getGameChangerCategoryLabel(catKey, { short = false } = {}) {
  const def = GC_CATEGORY_DEFS[catKey];
  if (!def) return '';
  if (short) return isEn() ? def.shortEn : def.shortPt;
  return isEn() ? def.labelEn : def.labelPt;
}

export function isMassLandDenialCard(cardOrName) {
  const raw = typeof cardOrName === 'string' ? cardOrName : (cardOrName && cardOrName.name);
  const key = normGcKey(raw);
  if (!key) return false;
  if (DA_MASS_LAND_DENIAL.has(key)) return true;
  if (key.includes(' // ')) {
    const front = normGcKey(key.split(' // ')[0]);
    if (DA_MASS_LAND_DENIAL.has(front)) return true;
  }
  if (cardOrName && typeof cardOrName === 'object') {
    const txt = String(cardOrName.oracleText || '').toLowerCase();
    if (/(?:destroy|exile|sacrifice)\s+all\s+lands\b/.test(txt)) return true;
    if (/lands?\s+don't\s+untap\s+during\s+their\s+controllers'?\s+untap\s+steps/.test(txt)) return true;
  }
  return false;
}

export function isExtraTurnCard(card) {
  if (!card || typeof card !== 'object') return false;
  const txt = String(card.oracleText || '').toLowerCase();
  return /\btakes?\s+an\s+extra\s+turn\s+after\s+this\s+one\b|\btake\s+two\s+extra\s+turns\b/.test(txt);
}

/**
 * Evaluates a deck's Game Changer counts against a target (or auto-inferred) Bracket.
 * Returns clean counter display data + non-blocking warnings when limits are exceeded.
 */
export function evaluateDeckGameChangersStatus(cards, { targetBracket = null } = {}) {
  const mainOnly = (Array.isArray(cards) ? cards : []).filter(c => c && !c.isWishlist && !c.isSideboard);
  const gcCards = [];
  const fastManaCards = [];
  const byCategory = { disruption: [], tutors: [], resource: [], fast_mana: [], combo: [] };
  const seen = new Set();

  for (const c of mainOnly) {
    const cat = getGameChangerCategory(c);
    if (!cat) continue;
    const low = normGcKey(c.name);
    if (seen.has(low)) continue;
    seen.add(low);
    const enriched = { ...c, gcCategory: cat, isFastManaGc: cat === 'fast_mana' };
    gcCards.push(enriched);
    if (byCategory[cat]) byCategory[cat].push(enriched);
    if (cat === 'fast_mana') fastManaCards.push(enriched);
  }

  const gcCount = gcCards.length;
  const fastManaCount = fastManaCards.length;

  // Determine effective Bracket ceiling for counter display (e.g. 3/3 in B3, 4/6 in B4, 7 in B5)
  const explicitTarget = Number.isFinite(Number(targetBracket)) && Number(targetBracket) >= 1 && Number(targetBracket) <= 5
    ? Math.round(Number(targetBracket))
    : null;
  let effectiveBracket = explicitTarget;
  if (!effectiveBracket) {
    if (gcCount >= 7 || fastManaCount >= 4) effectiveBracket = 5;
    else if (gcCount >= 4 || fastManaCount >= 1) effectiveBracket = 4;
    else effectiveBracket = 3; // Default Clash reference (X/3) so builders see the standard 3-slot cap like Commander Template
  }

  const def = getBracketDef(effectiveBracket);
  const maxGc = def.maxGc;
  const maxFastMana = def.maxFastMana;
  const gcExceeded = Number.isFinite(maxGc) && gcCount > maxGc;
  const fastManaExceeded = Number.isFinite(maxFastMana) && fastManaCount > maxFastMana;
  const isOverLimit = gcExceeded || fastManaExceeded;

  const counterText = Number.isFinite(maxGc) ? `${gcCount}/${maxGc}` : `${gcCount} · ∞`;
  const fastManaText = Number.isFinite(maxFastMana) ? `${fastManaCount}/${maxFastMana}` : `${fastManaCount}`;

  const warnings = [];
  if (gcExceeded) {
    warnings.push(tr(
      `Você tem ${gcCount} Game Changers (limite de ${maxGc} para B${effectiveBracket} — ${def.namePt}).`,
      `You have ${gcCount} Game Changers (cap is ${maxGc} for B${effectiveBracket} — ${def.nameEn}).`
    ));
  }
  if (fastManaExceeded) {
    warnings.push(
      maxFastMana === 0
        ? tr(
            `B${effectiveBracket} (${def.namePt}) não permite Fast Mana Permanente (${fastManaCount} no deck: ${fastManaCards.map(c => c.name).join(', ')}) — isso sobe o deck para mínimo B4 (High-Power).`,
            `B${effectiveBracket} (${def.nameEn}) allows 0 Permanent Fast Mana (${fastManaCount} in deck: ${fastManaCards.map(c => c.name).join(', ')}) — pushes deck to B4 (High-Power) minimum.`
          )
        : tr(
            `B${effectiveBracket} (${def.namePt}) permite no máximo ${maxFastMana} Fast Mana Permanente (você tem ${fastManaCount}) — isso sobe o deck para B5 (Unlimited).`,
            `B${effectiveBracket} (${def.nameEn}) caps Permanent Fast Mana at ${maxFastMana} (you have ${fastManaCount}) — pushes deck to B5 (Unlimited).`
          )
    );
  }

  return {
    gcCards,
    fastManaCards,
    byCategory,
    gcCount,
    fastManaCount,
    targetBracket: explicitTarget,
    effectiveBracket,
    bracketDef: def,
    maxGc,
    maxFastMana,
    gcExceeded,
    fastManaExceeded,
    isOverLimit,
    counterText,
    fastManaText,
    warnings
  };
}
