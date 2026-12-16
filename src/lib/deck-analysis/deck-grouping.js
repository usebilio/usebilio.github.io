import { tr } from '../../services/i18n.service.js';
import { MANA_ORDER } from '../constants/mana-identity.data.js';
import { getDeckCommanderInfo } from '../decks/deck-style.service.js';
import { classifyCardRoles, daCountManaPips } from './card-classifier.js';
import { getDeckCardCategories } from '../../services/decklist-storage.service.js';
import { isDeckCompanionCard, canCardBeCommander } from './deck-legality.js';

const PRODUCED_MANA_ORDER = [...MANA_ORDER, 'C'];
const RARITY_ALIASES = { c: 'common', u: 'uncommon', r: 'rare', m: 'mythic', s: 'special', b: 'bonus' };

function normCmdName(s) {
  return String(s || '')
    .toLowerCase()
    .replace(/[’‘\u0060]/g, "'")
    .replace(/\s+/g, ' ')
    .trim();
}

function resolveDeckCommanderTargets(deckKey) {
  if (!deckKey) return [];
  const info = getDeckCommanderInfo(deckKey);
  if (!info) return [];
  const rawParts = [];
  if (info.cmd1) rawParts.push(info.cmd1);
  if (info.partner && info.cmd2) rawParts.push(info.cmd2);

  const targets = [];
  for (const raw of rawParts) {
    for (const piece of String(raw).split(/\s*(?:\/\/|&|\+|\/)\s*/)) {
      const clean = normCmdName(piece);
      if (clean && !targets.includes(clean)) targets.push(clean);
    }
  }
  return targets;
}

export function isDeckCommanderCard(card, deckKey = '', formatKey = 'commander', hasExplicitCommander = false) {
  if (!card) return false;
  if (card.isCommander) return true;
  if (hasExplicitCommander) return false;
  if (!deckKey) return false;
  if (!canCardBeCommander(card, formatKey, { allowBackground: true, allowSignatureSpell: formatKey === 'oathbreaker' })) {
    return false;
  }
  const targets = resolveDeckCommanderTargets(deckKey);
  if (!targets.length) return false;

  const full = normCmdName(card.name);
  const front = full.includes(' // ') ? normCmdName(full.split(' // ')[0]) : full;
  const isLegendary = /\blegendary\b/i.test(String(card.typeLine || ''));

  for (const t of targets) {
    if (full === t || front === t) return true;
    if (isLegendary && t.length >= 4 && (full.startsWith(`${t},`) || full.startsWith(`${t} `) || front.startsWith(`${t},`) || front.startsWith(`${t} `))) {
      return true;
    }
  }
  return false;
}

const TEMPLATE_TARGETS_BY_THRESHOLD = {
  2: { land: 35, ramp: 10, draw: 10, interaction: 10 },
  3: { land: 36, ramp: 11, draw: 10, interaction: 10 },
  4: { land: 38, ramp: 12, draw: 11, interaction: 10 },
  5: { land: 39, ramp: 13, draw: 12, interaction: 11 },
  6: { land: 40, ramp: 14, draw: 12, interaction: 11 }
};

export function getCommanderTemplateBlueprint(cards, { thresholdOverride = null, commanders = [], deckKey = '', formatKey = 'commander' } = {}) {
  const list = Array.isArray(cards) ? cards : [];
  const mainOnly = list.filter(c => !c.isWishlist && !c.isSideboard);
  const hasExplicit = mainOnly.some(c => Boolean(c.isCommander));
  const cmds = commanders.length ? commanders : mainOnly.filter(c => isDeckCommanderCard(c, deckKey, formatKey, hasExplicit));
  const cmdMv = cmds.length ? Math.max(...cmds.map(c => Number(c.cmc) || 0)) : 4;
  const threshold = Number.isFinite(Number(thresholdOverride)) && Number(thresholdOverride) >= 2 && Number(thresholdOverride) <= 6
    ? Math.round(Number(thresholdOverride))
    : Math.max(2, Math.min(6, Math.round(cmdMv || 4)));

  const base = TEMPLATE_TARGETS_BY_THRESHOLD[threshold] || TEMPLATE_TARGETS_BY_THRESHOLD[4];
  const cmdSlots = Math.max(1, cmds.reduce((a, c) => a + (Number(c.qty) || 1), 0));
  const themeTarget = Math.max(18, (100 - cmdSlots) - base.land - base.ramp - base.draw - base.interaction);

  const counts = { land: 0, ramp: 0, draw: 0, interaction: 0, tutor: 0, theme: 0 };
  const nonCmdMain = mainOnly.filter(c => !isDeckCommanderCard(c, deckKey, formatKey, hasExplicit) && !isDeckCompanionCard(c, deckKey));
  for (const c of nonCmdMain) {
    const q = Number(c.qty) || 1;
    const m = c.meta || classifyCardRoles(c);
    if (m.isLand) { counts.land += q; continue; }
    if (m.roles.includes('ramp')) { counts.ramp += q; continue; }
    if (m.roles.includes('draw')) { counts.draw += q; continue; }
    if (m.roles.includes('interaction')) { counts.interaction += q; continue; }
    if (m.roles.includes('tutor')) { counts.tutor += q; continue; }
    counts.theme += q;
  }

  const slots = [
    { key: 'land', label: tr('Terrenos', 'Lands'), count: counts.land, target: base.land, scryfallHint: 't:land' },
    { key: 'ramp', label: tr('Ramp', 'Ramp'), count: counts.ramp, target: base.ramp, scryfallHint: 'otag:ramp' },
    { key: 'draw', label: tr('Card Draw', 'Card Draw'), count: counts.draw, target: base.draw, scryfallHint: 'otag:draw' },
    { key: 'interaction', label: tr('Interação', 'Interaction'), count: counts.interaction, target: base.interaction, scryfallHint: 'otag:removal' },
    { key: 'theme', label: tr('Tema (8×8)', 'Theme (8×8)'), count: counts.theme + counts.tutor, target: themeTarget, scryfallHint: '' }
  ];

  const totalMain = cmdSlots + nonCmdMain.reduce((a, c) => a + (Number(c.qty) || 1), 0);
  return {
    threshold,
    isAutoThreshold: !(Number.isFinite(Number(thresholdOverride)) && Number(thresholdOverride) >= 2 && Number(thresholdOverride) <= 6),
    targetLands: base.land,
    totalMain,
    slots
  };
}

/**
 * Commander Template "Auto Basics": balances Basic Lands proportionally to colored mana pips
 * across all non-land spells in the deck to reach `targetLands` total lands.
 */
export function computeAutoBasicsDistribution(cards, { targetLands = 37, allowedColors = [], deckKey = '', formatKey = 'commander' } = {}) {
  const BASIC_LAND_BY_COLOR = { W: 'Plains', U: 'Island', B: 'Swamp', R: 'Mountain', G: 'Forest' };
  const list = (Array.isArray(cards) ? cards : []).filter(c => !c.isWishlist && !c.isSideboard);
  const hasExplicit = list.some(c => Boolean(c.isCommander));
  let nonBasicLands = 0;
  const pips = { W: 0, U: 0, B: 0, R: 0, G: 0 };

  for (const c of list) {
    if (isDeckCompanionCard(c, deckKey)) continue;
    const q = Number(c.qty) || 1;
    const tl = String(c.typeLine || '').toLowerCase();
    const isBasic = /\bbasic\b/.test(tl) && /\bland\b/.test(tl);
    const isLand = /\bland\b/.test(tl) && !isDeckCommanderCard(c, deckKey, formatKey, hasExplicit);
    if (isLand) {
      if (!isBasic) nonBasicLands += q;
      continue;
    }
    const cp = daCountManaPips(c.manaCost);
    for (const col of MANA_ORDER) {
      pips[col] += (cp[col] || 0) * q;
    }
  }

  const basicsNeeded = Math.max(0, Math.round(targetLands) - nonBasicLands);
  const activeColors = MANA_ORDER.filter(col => (allowedColors.length ? allowedColors.includes(col) : true) && (pips[col] > 0 || allowedColors.includes(col)));

  if (!basicsNeeded) {
    return { basicsNeeded: 0, nonBasicLands, targetLands, counts: {} };
  }
  if (!activeColors.length) {
    return { basicsNeeded, nonBasicLands, targetLands, counts: { Wastes: basicsNeeded } };
  }
  if (activeColors.length === 1) {
    return { basicsNeeded, nonBasicLands, targetLands, counts: { [BASIC_LAND_BY_COLOR[activeColors[0]]]: basicsNeeded } };
  }

  // Weighted proportional allocation using Hamilton's largest-remainder method
  const weights = {};
  let totalW = 0;
  for (const col of activeColors) {
    const w = Math.max(1, pips[col] || 0);
    weights[col] = w;
    totalW += w;
  }
  const exact = activeColors.map(col => {
    const raw = (weights[col] / totalW) * basicsNeeded;
    const floor = Math.floor(raw);
    return { col, floor, rem: raw - floor };
  });
  let allocated = exact.reduce((a, x) => a + x.floor, 0);
  exact.sort((a, b) => b.rem - a.rem);
  for (let i = 0; allocated < basicsNeeded && i < exact.length; i++) {
    exact[i].floor += 1;
    allocated += 1;
  }
  const counts = {};
  for (const col of MANA_ORDER) {
    const item = exact.find(x => x.col === col);
    if (item && item.floor > 0) counts[BASIC_LAND_BY_COLOR[col]] = item.floor;
  }
  return { basicsNeeded, nonBasicLands, targetLands, counts };
}

function daScryfallTypeGroupKey(card, deckKey = '') {
  if (isDeckCommanderCard(card, deckKey)) return 'commander';
  const tl = String(card.typeLine || '').toLowerCase();
  if (/\bland\b/.test(tl)) return 'land';
  if (/\bcreature\b/.test(tl)) return 'creature';
  if (/\bplaneswalker\b/.test(tl)) return 'planeswalker';
  if (/\binstant\b/.test(tl)) return 'instant';
  if (/\bsorcery\b/.test(tl)) return 'sorcery';
  if (/\bartifact\b/.test(tl)) return 'artifact';
  if (/\benchantment\b/.test(tl)) return 'enchantment';
  if (/\bbattle\b/.test(tl)) return 'battle';
  return 'other';
}

export function getCardTypeFilterKeys(card, deckKey = '') {
  const keys = [];
  if (isDeckCommanderCard(card, deckKey)) keys.push('commander');
  else if (isDeckCompanionCard(card, deckKey)) keys.push('companion');
  const tl = `${String(card.typeLine || '')} ${String(card.backTypeLine || '')}`.toLowerCase();
  if (/\bcreature\b/.test(tl)) keys.push('creature');
  if (/\bplaneswalker\b/.test(tl)) keys.push('planeswalker');
  if (/\binstant\b/.test(tl)) keys.push('instant');
  if (/\bsorcery\b/.test(tl)) keys.push('sorcery');
  if (/\bartifact\b/.test(tl)) keys.push('artifact');
  if (/\benchantment\b/.test(tl)) keys.push('enchantment');
  if (/\bbattle\b/.test(tl)) keys.push('battle');
  if (/\bland\b/.test(tl)) keys.push('land');
  if (!keys.length) keys.push('other');
  return keys;
}

function daPrimaryRoleGroupKey(card, deckKey = '') {
  if (isDeckCommanderCard(card, deckKey)) return 'commander';
  const m = card.meta || classifyCardRoles(card);
  if (m.isLand) return 'land';
  if (m.roles.includes('tutor')) return 'tutor';
  if (m.roles.includes('ramp')) return 'ramp';
  if (m.roles.includes('draw')) return 'draw';
  if (m.roles.includes('interaction')) return 'interaction';
  if (m.isFinisher) return 'finisher';
  return 'theme';
}

export function getCardRoleFilterKeys(card) {
  const m = card.meta || classifyCardRoles(card);
  const keys = [];
  if (m.isLand || m.isMdfcLand) keys.push('land');
  if (m.roles.includes('ramp')) keys.push('ramp');
  if (m.roles.includes('draw')) keys.push('draw');
  if (m.roles.includes('interaction')) keys.push('interaction');
  if (m.isBoardWipe) keys.push('wipe');
  if (m.roles.includes('tutor')) keys.push('tutor');
  if (m.isFinisher) keys.push('finisher');
  if (m.isFreeInteraction) keys.push('free');
  if (m.isGameChanger) keys.push('gamechanger');
  if (!m.isLand && !m.roles.includes('ramp') && !m.roles.includes('draw') && !m.roles.includes('interaction') && !m.roles.includes('tutor') && !m.isFinisher) {
    keys.push('theme');
  }
  return keys;
}

export function getCardCmcBucket(card) {
  const n = Math.max(0, Math.floor(Number(card.cmc) || 0));
  return n >= 6 ? '6+' : String(n);
}

export function getCardColorFilterKeys(card) {
  const ci = Array.isArray(card.colorIdentity) ? card.colorIdentity.filter(c => MANA_ORDER.includes(c)) : [];
  return ci.length ? ci : ['C'];
}

export function getCardProducedManaKeys(card) {
  const raw = Array.isArray(card.producedMana) ? card.producedMana : [];
  const out = [];
  for (const sym of raw) {
    const up = String(sym || '').toUpperCase();
    if (PRODUCED_MANA_ORDER.includes(up) && !out.includes(up)) out.push(up);
  }
  return out;
}

export function getCardRarityKey(card) {
  const r = String(card.rarity || '').toLowerCase().trim();
  return ['common', 'uncommon', 'rare', 'mythic'].includes(r) ? r : '';
}

export function getCardSubtypes(card) {
  const lines = [String(card.typeLine || ''), String(card.backTypeLine || '')];
  const seen = new Set();
  for (const line of lines) {
    if (!line) continue;
    for (const face of line.split('//')) {
      const parts = face.split(/—|--/);
      if (parts.length < 2) continue;
      const right = parts.slice(1).join(' ').trim();
      for (const word of right.split(/\s+/)) {
        const clean = word.replace(/[^A-Za-zÀ-ÿ'-]/g, '').trim();
        if (clean.length >= 2) seen.add(clean);
      }
    }
  }
  return Array.from(seen);
}

export function getCardKeywords(card) {
  const raw = Array.isArray(card.keywords) ? card.keywords : [];
  const seen = new Set();
  for (const kw of raw) {
    const clean = String(kw || '').trim();
    if (clean) seen.add(clean);
  }
  return Array.from(seen);
}

export function countActiveDecklistFilters(filters) {
  if (!filters) return 0;
  return (filters.types?.length || 0)
    + (filters.roles?.length || 0)
    + (filters.cmc?.length || 0)
    + (filters.colors?.length || 0)
    + (filters.producedMana?.length || 0)
    + (filters.rarities?.length || 0)
    + (filters.subtypes?.length || 0)
    + (filters.keywords?.length || 0)
    + (filters.customCats?.length || 0)
    + (filters.legality?.length || 0);
}

export function getDecklistFilterSpecs() {
  return {
    types: [
      ['commander', tr('Comandante', 'Commander')],
      ['companion', 'Companion'],
      ['creature', tr('Criaturas', 'Creatures')],
      ['planeswalker', 'Planeswalkers'],
      ['instant', tr('Instantâneas', 'Instants')],
      ['sorcery', tr('Feitiços', 'Sorceries')],
      ['artifact', tr('Artefatos', 'Artifacts')],
      ['enchantment', tr('Encantamentos', 'Enchantments')],
      ['battle', tr('Batalhas', 'Battles')],
      ['land', tr('Terrenos', 'Lands')],
      ['other', tr('Outros', 'Other')]
    ],
    roles: [
      ['ramp', tr('Ramp', 'Ramp')],
      ['draw', tr('Card Draw', 'Card Draw')],
      ['interaction', tr('Interação', 'Interaction')],
      ['wipe', tr('Remoção Global', 'Board Wipe')],
      ['tutor', tr('Tutores', 'Tutors')],
      ['finisher', tr('Finalizadores', 'Finishers')],
      ['free', tr('Interação Grátis', 'Free Spells')],
      ['gamechanger', 'Game Changers'],
      ['theme', tr('Sinergia & Tema', 'Theme & Synergy')],
      ['land', tr('Terrenos / MDFC', 'Lands / MDFC')]
    ],
    cmc: [
      ['0', 'MV 0'],
      ['1', 'MV 1'],
      ['2', 'MV 2'],
      ['3', 'MV 3'],
      ['4', 'MV 4'],
      ['5', 'MV 5'],
      ['6+', 'MV 6+']
    ],
    colors: [
      ['W', tr('Branco', 'White')],
      ['U', tr('Azul', 'Blue')],
      ['B', tr('Preto', 'Black')],
      ['R', tr('Vermelho', 'Red')],
      ['G', tr('Verde', 'Green')],
      ['C', tr('Incolor', 'Colorless')]
    ],
    rarities: [
      ['common', tr('Comum', 'Common')],
      ['uncommon', tr('Incomum', 'Uncommon')],
      ['rare', tr('Rara', 'Rare')],
      ['mythic', tr('Mítica', 'Mythic')]
    ]
  };
}

function buildTopDynamicFacets(countMap, selectedList = [], maxItems = 14) {
  const selectedSet = new Set(selectedList || []);
  const entries = Array.from(countMap.entries())
    .map(([key, count]) => ({ key, label: key, count }))
    .sort((a, b) => (b.count - a.count) || a.label.localeCompare(b.label));

  const repeated = entries.filter(x => x.count >= 2 || selectedSet.has(x.key));
  const picked = (repeated.length >= 4 ? repeated : entries).slice(0, maxItems);
  for (const sel of selectedSet) {
    if (!picked.some(p => p.key === sel)) {
      const found = entries.find(e => e.key === sel);
      if (found) picked.push(found);
    }
  }
  return picked;
}

export function buildDecklistFilterFacets(cards, { deckKey = '', filters = null, legalityReport = null } = {}) {
  const list = Array.isArray(cards) ? cards : [];
  const specs = getDecklistFilterSpecs();
  const { map: catMap, list: customList } = getDeckCardCategories(deckKey);

  const typeCounts = new Map();
  const roleCounts = new Map();
  const cmcCounts = new Map();
  const colorCounts = new Map();
  const producedCounts = new Map();
  const rarityCounts = new Map();
  const subtypeCounts = new Map();
  const keywordCounts = new Map();
  const customCounts = new Map();
  const legalityCounts = new Map();

  const inc = (m, key, qty) => m.set(key, (m.get(key) || 0) + qty);
  const cardIssues = legalityReport && legalityReport.cardIssuesMap ? legalityReport.cardIssuesMap : null;

  for (const c of list) {
    const qty = Number(c.qty) || 1;
    for (const tk of getCardTypeFilterKeys(c, deckKey)) inc(typeCounts, tk, qty);
    for (const rk of getCardRoleFilterKeys(c)) inc(roleCounts, rk, qty);
    inc(cmcCounts, getCardCmcBucket(c), qty);
    for (const ck of getCardColorFilterKeys(c)) inc(colorCounts, ck, qty);
    for (const pk of getCardProducedManaKeys(c)) inc(producedCounts, pk, qty);
    const rar = getCardRarityKey(c);
    if (rar) inc(rarityCounts, rar, qty);
    for (const st of getCardSubtypes(c)) inc(subtypeCounts, st, qty);
    for (const kw of getCardKeywords(c)) inc(keywordCounts, kw, qty);
    if (customList.length) {
      const cat = catMap[String(c.name || '').toLowerCase()] || '__uncategorized__';
      inc(customCounts, cat, qty);
    }
    if (cardIssues) {
      const iss = cardIssues.get(String(c.name || '').toLowerCase());
      if (iss && iss.length) {
        inc(legalityCounts, 'illegal', 1);
        const seenTypes = new Set();
        for (const it of iss) {
          if (!seenTypes.has(it.type)) {
            seenTypes.add(it.type);
            inc(legalityCounts, it.type, 1);
          }
        }
      }
    }
  }

  const customItems = [];
  if (customList.length) {
    for (const cat of customList) {
      customItems.push({ key: cat, label: cat, count: customCounts.get(cat) || 0 });
    }
    const uncat = customCounts.get('__uncategorized__') || 0;
    if (uncat > 0) {
      customItems.push({ key: '__uncategorized__', label: tr('Sem categoria', 'Uncategorized'), count: uncat });
    }
  }

  const legalitySpecs = [
    ['illegal', tr('Todas com problema', 'All illegal cards')],
    ['color_identity', tr('Fora de cor', 'Off-color')],
    ['duplicate', tr('Duplicadas', 'Duplicates')],
    ['banned', tr('Banidas / Ilegais', 'Banned / Illegal')],
    ['companion_rule', tr('Regra Companion', 'Companion Rule')]
  ];

  return {
    types: specs.types.map(([key, label]) => ({ key, label, count: typeCounts.get(key) || 0 })).filter(x => x.count > 0),
    roles: specs.roles.map(([key, label]) => ({ key, label, count: roleCounts.get(key) || 0 })).filter(x => x.count > 0),
    cmc: specs.cmc.map(([key, label]) => ({ key, label, count: cmcCounts.get(key) || 0 })).filter(x => x.count > 0),
    colors: specs.colors.map(([key, label]) => ({ key, label, count: colorCounts.get(key) || 0 })).filter(x => x.count > 0),
    producedMana: specs.colors.map(([key, label]) => ({ key, label, count: producedCounts.get(key) || 0 })).filter(x => x.count > 0),
    rarities: specs.rarities.map(([key, label]) => ({ key, label, count: rarityCounts.get(key) || 0 })).filter(x => x.count > 0),
    subtypes: buildTopDynamicFacets(subtypeCounts, filters?.subtypes, 14),
    keywords: buildTopDynamicFacets(keywordCounts, filters?.keywords, 14),
    customCats: customItems,
    legality: legalitySpecs.map(([key, label]) => ({ key, label, count: legalityCounts.get(key) || 0 })).filter(x => x.count > 0)
  };
}

function tokenizeScryfallSearch(raw) {
  const tokens = [];
  const re = /(-?[a-z]+(?:<=|>=|<|>|=|:)"[^"]*"|-?[a-z]+(?:<=|>=|<|>|=|:)\S+|-?"[^"]+"|\S+)/gi;
  let m;
  while ((m = re.exec(String(raw || ''))) !== null) {
    tokens.push(m[1]);
  }
  return tokens;
}

function evalScryfallToken(card, rawToken) {
  const neg = rawToken.startsWith('-') && rawToken.length > 1;
  const tok = neg ? rawToken.slice(1) : rawToken;
  const stripQ = s => s.replace(/^"(.*)"$/, '$1').trim().toLowerCase();

  let matched = false;
  const cmpMatch = tok.match(/^(mv|cmc)(<=|>=|<|>|=|:)(\d+(?:\.\d+)?)$/i);
  if (cmpMatch) {
    const op = cmpMatch[2];
    const num = Number(cmpMatch[3]);
    const val = Number(card.cmc) || 0;
    if (op === ':' || op === '=') matched = val === num;
    else if (op === '<=') matched = val <= num;
    else if (op === '>=') matched = val >= num;
    else if (op === '<') matched = val < num;
    else if (op === '>') matched = val > num;
    return neg ? !matched : matched;
  }

  const kvMatch = tok.match(/^([a-z]+):(.+)$/i);
  if (kvMatch) {
    const key = kvMatch[1].toLowerCase();
    const val = stripQ(kvMatch[2]);
    if (key === 't' || key === 'type') {
      const tl = `${String(card.typeLine || '')} ${String(card.backTypeLine || '')}`.toLowerCase();
      matched = tl.includes(val);
    } else if (key === 'o' || key === 'oracle') {
      matched = String(card.oracleText || '').toLowerCase().includes(val);
    } else if (key === 'kw' || key === 'keyword') {
      matched = getCardKeywords(card).some(k => k.toLowerCase().includes(val));
    } else if (key === 'r' || key === 'rarity') {
      const target = RARITY_ALIASES[val] || val;
      matched = getCardRarityKey(card) === target;
    } else if (key === 'c' || key === 'ci' || key === 'id' || key === 'color') {
      const cardCols = getCardColorFilterKeys(card);
      const want = val.toUpperCase().split('').filter(ch => PRODUCED_MANA_ORDER.includes(ch));
      matched = want.length ? want.every(ch => cardCols.includes(ch)) : true;
    } else if (key === 'p' || key === 'produces') {
      const prod = getCardProducedManaKeys(card);
      const want = val.toUpperCase().split('').filter(ch => PRODUCED_MANA_ORDER.includes(ch));
      matched = want.length ? want.every(ch => prod.includes(ch)) : true;
    } else if (key === 's' || key === 'e' || key === 'set') {
      matched = String(card.set || '').toLowerCase() === val;
    } else if (key === 'is') {
      const m = card.meta || classifyCardRoles(card);
      if (val === 'gamechanger' || val === 'gc') matched = Boolean(m.isGameChanger);
      else if (val === 'fastmana' || val === 'fast-mana') matched = Boolean(m.isPermanentFastMana);
      else if (val === 'mld') matched = Boolean(m.isMassLandDenial);
      else if (val === 'extraturn' || val === 'extra-turn') matched = Boolean(m.isExtraTurn);
      else matched = false;
    } else {
      const full = stripQ(tok);
      matched = String(card.name || '').toLowerCase().includes(full)
        || String(card.oracleText || '').toLowerCase().includes(full);
    }
    return neg ? !matched : matched;
  }

  const q = stripQ(tok);
  const kwStr = getCardKeywords(card).join(' ').toLowerCase();
  matched = String(card.name || '').toLowerCase().includes(q)
    || String(card.typeLine || '').toLowerCase().includes(q)
    || String(card.backTypeLine || '').toLowerCase().includes(q)
    || String(card.oracleText || '').toLowerCase().includes(q)
    || kwStr.includes(q)
    || String(card.set || '').toLowerCase() === q;
  return neg ? !matched : matched;
}

export function filterDeckCards(cards, { deckKey = '', search = '', filters = null, legalityReport = null } = {}) {
  const tokens = tokenizeScryfallSearch(search);
  const f = filters || {};
  const fTypes = Array.isArray(f.types) ? f.types : [];
  const fRoles = Array.isArray(f.roles) ? f.roles : [];
  const fCmc = Array.isArray(f.cmc) ? f.cmc : [];
  const fColors = Array.isArray(f.colors) ? f.colors : [];
  const fProduced = Array.isArray(f.producedMana) ? f.producedMana : [];
  const fRarities = Array.isArray(f.rarities) ? f.rarities : [];
  const fSubtypes = Array.isArray(f.subtypes) ? f.subtypes : [];
  const fKeywords = Array.isArray(f.keywords) ? f.keywords : [];
  const fCats = Array.isArray(f.customCats) ? f.customCats : [];
  const fLegality = Array.isArray(f.legality) ? f.legality : [];
  const catMap = fCats.length ? getDeckCardCategories(deckKey).map : null;
  const cardIssues = legalityReport && legalityReport.cardIssuesMap ? legalityReport.cardIssuesMap : null;

  return (Array.isArray(cards) ? cards : []).filter(c => {
    if (tokens.length && !tokens.every(t => evalScryfallToken(c, t))) return false;
    if (fTypes.length) {
      const keys = getCardTypeFilterKeys(c, deckKey);
      if (!fTypes.some(t => keys.includes(t))) return false;
    }
    if (fRoles.length) {
      const keys = getCardRoleFilterKeys(c);
      if (!fRoles.some(r => keys.includes(r))) return false;
    }
    if (fCmc.length && !fCmc.includes(getCardCmcBucket(c))) return false;
    if (fColors.length) {
      const keys = getCardColorFilterKeys(c);
      if (!fColors.some(col => keys.includes(col))) return false;
    }
    if (fProduced.length) {
      const keys = getCardProducedManaKeys(c);
      if (!fProduced.some(p => keys.includes(p))) return false;
    }
    if (fRarities.length && !fRarities.includes(getCardRarityKey(c))) return false;
    if (fSubtypes.length) {
      const sts = getCardSubtypes(c);
      if (!fSubtypes.some(st => sts.includes(st))) return false;
    }
    if (fKeywords.length) {
      const kws = getCardKeywords(c);
      if (!fKeywords.some(kw => kws.includes(kw))) return false;
    }
    if (fCats.length && catMap) {
      const assigned = catMap[String(c.name || '').toLowerCase()] || '__uncategorized__';
      if (!fCats.includes(assigned)) return false;
    }
    if (fLegality.length) {
      const iss = cardIssues ? cardIssues.get(String(c.name || '').toLowerCase()) : null;
      if (!iss || !iss.length) return false;
      if (!fLegality.includes('illegal') && !fLegality.some(lt => iss.some(x => x.type === lt))) {
        return false;
      }
    }
    return true;
  });
}

export function groupDeckCardsForDisplay(cards, { groupBy = 'type', deckKey = '', search = '', filters = null, excludeCommanders = false } = {}) {
  const filtered = filterDeckCards(cards, { deckKey, search, filters })
    .filter(c => !excludeCommanders || !isDeckCommanderCard(c, deckKey));

  const typeOrder = [
    ['commander', tr('Comandante', 'Commander')],
    ['creature', tr('Criaturas', 'Creatures')],
    ['planeswalker', 'Planeswalkers'],
    ['instant', tr('Mágicas Instantâneas', 'Instants')],
    ['sorcery', tr('Feitiços', 'Sorceries')],
    ['artifact', tr('Artefatos', 'Artifacts')],
    ['enchantment', tr('Encantamentos', 'Enchantments')],
    ['battle', tr('Batalhas', 'Battles')],
    ['land', tr('Terrenos', 'Lands')],
    ['other', tr('Outros', 'Other')]
  ];
  const roleOrder = [
    ['commander', tr('Comandante', 'Commander')],
    ['ramp', tr('Ramp (Aceleração)', 'Ramp')],
    ['draw', tr('Card Draw (Compras)', 'Card Draw')],
    ['interaction', tr('Interação & Remoção', 'Interaction & Removal')],
    ['tutor', tr('Tutores', 'Tutors')],
    ['finisher', tr('Finalizadores', 'Finishers')],
    ['theme', tr('Sinergia & Tema', 'Theme & Synergy')],
    ['land', tr('Terrenos', 'Lands')]
  ];

  const templateOrder = [
    ['land', tr('Terrenos (Landbase)', 'Lands (Landbase)')],
    ['ramp', tr('Ramp (Aceleração)', 'Ramp')],
    ['draw', tr('Card Draw (Compras)', 'Card Draw')],
    ['interaction', tr('Interação & Remoção', 'Interaction & Removal')],
    ['tutor', tr('Tutores', 'Tutors')],
    ['theme', tr('Tema & Sinergia (8×8)', 'Theme & Synergy (8×8)')]
  ];

  const buckets = new Map();
  const pushTo = (key, label, card) => {
    if (!buckets.has(key)) buckets.set(key, { key, label, count: 0, cards: [] });
    const b = buckets.get(key);
    b.cards.push(card);
    b.count += Number(card.qty) || 1;
  };

  if (groupBy === 'template') {
    const tmplMap = Object.fromEntries(templateOrder);
    for (const c of filtered) {
      const m = c.meta || classifyCardRoles(c);
      let k = 'theme';
      if (m.isLand) k = 'land';
      else if (m.roles.includes('ramp')) k = 'ramp';
      else if (m.roles.includes('draw')) k = 'draw';
      else if (m.roles.includes('interaction')) k = 'interaction';
      else if (m.roles.includes('tutor')) k = 'tutor';
      pushTo(k, tmplMap[k] || k, c);
    }
    const ordered = templateOrder.map(([k, lbl]) => buckets.get(k) || { key: k, label: lbl, count: 0, cards: [] });
    ordered.forEach(g => g.cards.sort((a, b) => (a.cmc - b.cmc) || a.name.localeCompare(b.name)));
    return ordered;
  }

  if (groupBy === 'custom') {
    const { map, list } = getDeckCardCategories(deckKey);
    for (const c of filtered) {
      if (isDeckCommanderCard(c, deckKey)) {
        pushTo('__commander__', tr('Comandante', 'Commander'), c);
        continue;
      }
      const customCat = map[String(c.name || '').toLowerCase()];
      if (customCat) {
        pushTo(`custom:${customCat}`, customCat, c);
      } else {
        const tk = daScryfallTypeGroupKey(c, deckKey);
        const lbl = (typeOrder.find(x => x[0] === tk) || [tk, tk])[1];
        pushTo(`auto:${tk}`, `${lbl} (${tr('Auto', 'Auto')})`, c);
      }
    }
    const ordered = [];
    if (buckets.has('__commander__')) ordered.push(buckets.get('__commander__'));
    for (const cat of list) {
      const k = `custom:${cat}`;
      if (buckets.has(k)) ordered.push(buckets.get(k));
    }
    for (const [tk] of typeOrder) {
      const k = `auto:${tk}`;
      if (buckets.has(k)) ordered.push(buckets.get(k));
    }
    ordered.forEach(g => g.cards.sort((a, b) => (a.cmc - b.cmc) || a.name.localeCompare(b.name)));
    return ordered;
  }

  const orderSpec = groupBy === 'role' ? roleOrder : typeOrder;
  const labelMap = Object.fromEntries(orderSpec);
  for (const c of filtered) {
    const k = groupBy === 'role' ? daPrimaryRoleGroupKey(c, deckKey) : daScryfallTypeGroupKey(c, deckKey);
    pushTo(k, labelMap[k] || k, c);
  }
  const ordered = orderSpec
    .filter(([k]) => buckets.has(k))
    .map(([k]) => buckets.get(k));
  ordered.forEach(g => g.cards.sort((a, b) => (a.cmc - b.cmc) || a.name.localeCompare(b.name)));
  return ordered;
}

export function partitionDeckCardsForDisplay(cards, { groupBy = 'type', deckKey = '', formatKey = 'commander', search = '', filters = null, legalityReport = null, isCmdFormat = true } = {}) {
  const allList = Array.isArray(cards) ? cards : [];
  const hasExplicitCmd = allList.some(c => !c.isWishlist && !c.isSideboard && Boolean(c.isCommander));
  const filtered = filterDeckCards(allList, { deckKey, search, filters, legalityReport });
  const wishlist = filtered
    .filter(c => c.isWishlist || (isCmdFormat && c.isSideboard))
    .sort((a, b) => (a.cmc - b.cmc) || a.name.localeCompare(b.name));
  const sideboard = isCmdFormat
    ? []
    : filtered
        .filter(c => !c.isWishlist && c.isSideboard)
        .sort((a, b) => (a.cmc - b.cmc) || a.name.localeCompare(b.name));
  const activeFiltered = filtered.filter(c => !c.isWishlist && !c.isSideboard);

  const commanders = activeFiltered
    .filter(c => isDeckCommanderCard(c, deckKey, formatKey, hasExplicitCmd))
    .sort((a, b) => (a.cmc - b.cmc) || a.name.localeCompare(b.name));
  const companions = activeFiltered
    .filter(c => !isDeckCommanderCard(c, deckKey, formatKey, hasExplicitCmd) && isDeckCompanionCard(c, deckKey))
    .sort((a, b) => (a.cmc - b.cmc) || a.name.localeCompare(b.name));
  const mainOnly = activeFiltered.filter(c => !isDeckCommanderCard(c, deckKey, formatKey, hasExplicitCmd) && !isDeckCompanionCard(c, deckKey));
  const groups = groupDeckCardsForDisplay(mainOnly, {
    groupBy,
    deckKey,
    search: '',
    filters: null,
    excludeCommanders: false
  });
  const commanderCount = commanders.reduce((acc, c) => acc + (Number(c.qty) || 1), 0);
  const companionCount = companions.reduce((acc, c) => acc + (Number(c.qty) || 1), 0);
  const mainCount = groups.reduce((acc, g) => acc + g.count, 0);
  const sideboardCount = sideboard.reduce((acc, c) => acc + (Number(c.qty) || 1), 0);
  const wishlistCount = wishlist.reduce((acc, c) => acc + (Number(c.qty) || 1), 0);
  return {
    hasExplicitCmd,
    commanders,
    commanderCount,
    companions,
    companionCount,
    groups,
    mainCount,
    sideboard,
    sideboardCount,
    wishlist,
    wishlistCount,
    shownCount: commanderCount + companionCount + mainCount + sideboardCount + wishlistCount
  };
}
