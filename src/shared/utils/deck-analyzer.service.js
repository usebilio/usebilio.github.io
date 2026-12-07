import { STORAGE_KEYS, readJson, writeJson } from '../../core/storage/storage.service.js';
import { isEn, tr } from '../../core/i18n/i18n.service.js';
import { MANA_ORDER, MANA_DEFS } from '../constants/mana-identity.data.js';
import { ARCHETYPE_DEFS } from '../constants/archetypes.data.js';
import { deckMeta, saveDeckMeta, pruneDeckMetaEntry } from './deck-style.service.js';

const DA_SCRYFALL_COLLECTION = 'https://api.scryfall.com/cards/collection';
const daCardCache = new Map();

// Official WotC Commander Brackets Game Changers baseline (lowercase names)
const DA_GAME_CHANGERS = new Set([
  'rhystic study', 'cyclonic rift', 'smothering tithe', 'demonic tutor', 'vampiric tutor',
  'imperial seal', 'fierce guardianship', 'deflecting swat', 'jeska\'s will', 'mana vault',
  'chrome mox', 'mox diamond', 'grim monolith', 'the one ring', 'ancient tomb', 'gaea\'s cradle',
  'serra\'s sanctum', 'force of will', 'bolas\'s citadel', 'trouble in pairs', 'teferi\'s protection',
  'drannith magistrate', 'underworld breach', 'thassa\'s oracle', 'expropriate', 'tergrid, god of fright',
  'armageddon', 'vorinclex, voice of hunger', 'jin-gitaxias, core augur', 'grand arbiter augustin iv',
  'glacial chasm', 'the tabernacle at pendrell vale', 'survival of the fittest', 'worldly tutor',
  'enlightened tutor', 'mystical tutor', 'ad nauseam', 'lion\'s eye diamond', 'intuition',
  'kinnan, bonder prodigy', 'urza, lord high artificer', 'winota, joiner of forces', 'yuriko, the tiger\'s shadow',
  'seedborn muse', 'smokestack', 'winter orb', 'stasis', 'humility', 'notion thief', 'opposition agent',
  'orcish bowmasters', 'esper sentinel', 'deadly rollick', 'flawless maneuver',
  'pact of negation', 'force of negation', 'food chain', 'necropotence', 'consecrated sphinx',
  'panoptic mirror', 'coalition victory', 'sway of the stars', 'braids, cabal minion', 'gifts ungiven'
]);

// High-impact commanders that naturally raise table lethality / threat profile
const DA_HIGH_THREAT_COMMANDERS = new Set([
  'edgar markov', 'urza, lord high artificer', 'kinnan, bonder prodigy', 'yuriko, the tiger\'s shadow',
  'winota, joiner of forces', 'atraxa, praetors\' voice', 'atraxa, grand unifier', 'korvold, fae-cursed king',
  'chulane, teller of tales', 'the ur-dragon', 'kaalia of the vast', 'krenko, mob boss',
  'jodah, the unifier', 'kenrith, the returned king', 'najeela, the blade-blossom', 'tymna the weaver',
  'thrasios, triton hero', 'kraum, ludevic\'s opus', 'sisay, weatherlight captain', 'rograkh, son of rohgahh',
  'tergrid, god of fright', 'toxrill, the corrosive', 'sheoldred, the apocalypse', 'k\'rrik, son of yawgmoth',
  'sliver overlord', 'the first sliver', 'miirym, sentinel wyrm', 'issin, two heavens as one',
  'isshin, two heavens as one', 'animar, soul of elements', 'meren of clan nel toth', 'muldrotha, the gravetide',
  'niv-mizzet, parun', 'vivi ornitier', 'vojac', 'voja, jaws of the conclave', 'sauron, the dark lord',
  'pantlaza, sun-favored', 'hakbal of the surging soul', 'zhulodok, void gorger', 'ulalek, fused atrocity'
]);

const DA_KNOWN_COMBO_PAIRS = [
  ['thassa\'s oracle', 'demonic consultation', 'Thassa\'s Oracle + Demonic Consultation'],
  ['thassa\'s oracle', 'tainted pact', 'Thassa\'s Oracle + Tainted Pact'],
  ['heliod, sun-crowned', 'walking ballista', 'Heliod + Walking Ballista'],
  ['exquisite blood', 'sanguine bond', 'Exquisite Blood + Sanguine Bond'],
  ['exquisite blood', 'vito, thorn of the dusk rose', 'Exquisite Blood + Vito'],
  ['isochron scepter', 'dramatic reversal', 'Isochron Scepter + Dramatic Reversal'],
  ['kiki-jiki, mirror breaker', 'zealous conscripts', 'Kiki-Jiki + Zealous Conscripts'],
  ['underworld breach', 'brain freeze', 'Underworld Breach + Brain Freeze'],
  ['underworld breach', 'lion\'s eye diamond', 'Underworld Breach + LED'],
  ['mikaeus, the unhallowed', 'walking ballista', 'Mikaeus + Walking Ballista'],
  ['mikaeus, the unhallowed', 'triskelion', 'Mikaeus + Triskelion'],
  ['niv-mizzet, parun', 'curiosity', 'Niv-Mizzet + Curiosity'],
  ['niv-mizzet, parun', 'ophidian eye', 'Niv-Mizzet + Ophidian Eye'],
  ['devoted druid', 'swift reconfiguration', 'Devoted Druid + Swift Reconfiguration'],
  ['ashnod\'s altar', 'nim deathmantle', 'Ashnod\'s Altar + Nim Deathmantle'],
  ['siona, captain of the pyleas', 'shielded by faith', 'Siona + Shielded by Faith'],
  ['painter\'s servant', 'grindstone', 'Painter\'s Servant + Grindstone'],
  ['basalt monolith', 'rings of brighthearth', 'Basalt Monolith + Rings of Brighthearth'],
  ['basalt monolith', 'kinnan, bonder prodigy', 'Basalt Monolith + Kinnan'],
  ['dina, soul steeper', 'exquisite blood', 'Dina + Exquisite Blood']
];

const DA_FINISHERS = new Set([
  'craterhoof behemoth', 'torment of hailfire', 'exsanguinate', 'finale of devastation',
  'aetherflux reservoir', 'akroma\'s will', 'triumph of the hordes', 'moonshaker cavalry',
  'insurrection', 'rise of the dark realms', 'approach of the second sun', 'gray merchant of asphodel',
  'bolas\'s citadel', 'tooth and nail', 'cyclonic rift', 'time stretch', 'expropriate',
  'overwhelming stampede', 'shared animosity', 'coat of arms', 'purphoros, god of the forge',
  'impact tremors', 'malakir bloodwitch', 'sanctum seeker', 'blood artist', 'cruel celebrant',
  'vito, thorn of the dusk rose', 'syr konrad, the grim', 'krenko, mob boss', 'etali, primal conqueror'
]);

const DA_FREE_INTERACTION = new Set([
  'fierce guardianship', 'deflecting swat', 'deadly rollick', 'flawless maneuver', 'obscuring haze',
  'force of will', 'force of negation', 'force of vigor', 'pact of negation', 'mental misstep',
  'mindbreak trap', 'flare of denial', 'flare of malice', 'flare of fortitude', 'solitude',
  'subtlety', 'grief', 'fury', 'endurance', 'snuff out', 'daze', 'submerge', 'slaughter pact'
]);

export const daUiState = {
  selectedDeckKey: '',
  rawText: '',
  thresholdOverride: null, // null = auto (commander CMC), or 2..6
  loading: false,
  error: '',
  analysis: null, // full analysis object
  goldfish: null // { library, hand, turn, mulligans, eval }
};

function daLoadSavedDecklists() {
  const raw = readJson(STORAGE_KEYS.DECKLISTS, {});
  return (raw && typeof raw === 'object') ? raw : {};
}

export function getSavedDecklistText(deckKey) {
  const clean = String(deckKey || '').trim();
  if (!clean) return '';
  const map = daLoadSavedDecklists();
  return typeof map[clean] === 'string' ? map[clean] : '';
}

export function saveDecklistText(deckKey, rawText) {
  const clean = String(deckKey || '').trim();
  if (!clean) return;
  const map = daLoadSavedDecklists();
  if (String(rawText || '').trim()) {
    map[clean] = String(rawText).slice(0, 24000);
  } else {
    delete map[clean];
  }
  writeJson(STORAGE_KEYS.DECKLISTS, map, { silent: true });
}

// ============================================================================
// Compact Deck Analysis Persistence on deckMeta[deckKey].deckAnalysis
// (Synced automatically to localStorage, .json Backup, and Firebase Cloud!)
// ============================================================================
export function summarizeDeckAnalysis(analysis) {
  if (!analysis || !analysis.power || !analysis.bracket) return null;
  const clip = (arr, max = 18) => (Array.isArray(arr) ? arr.slice(0, max).map(s => String(s || '')) : []);
  const b = analysis.breakdowns || {};
  const pkgs = Array.isArray(analysis.packages)
    ? analysis.packages.map(p => ({
        key: String(p.key || ''),
        count: Number(p.count) || 0,
        target: Number(p.target) || 0,
        pOpen: Number(p.pOpen) || 0,
        pTurn4: Number(p.pTurn4) || 0,
        pMull1: Number(p.pMull1) || 0,
        status: String(p.status || 'warn')
      }))
    : [];

  const colorBalance = (analysis.landbase && Array.isArray(analysis.landbase.colorBalance))
    ? analysis.landbase.colorBalance.map(cb => ({
        code: String(cb.code || ''),
        pips: Number(cb.pips) || 0,
        pipPct: Number(cb.pipPct) || 0,
        sources: Number(cb.sources) || 0,
        idealSources: Number(cb.idealSources) || 0,
        delta: Number(cb.delta) || 0,
        status: String(cb.status || 'balanced')
      }))
    : [];

  return {
    version: 2,
    analyzedAt: analysis.analyzedAt || new Date().toISOString(),
    totalCards: Number(analysis.totalCards) || 0,
    lands: Number(analysis.lands) || 0,
    mdfcLands: Number(analysis.mdfcLands) || 0,
    nonLands: Number(analysis.nonLands) || 0,
    avgMv: Math.round((Number(analysis.avgMv) || 0) * 100) / 100,
    threshold: Number(analysis.threshold) || 4,
    commanders: clip(analysis.commanders, 2),
    power: {
      overall: Number(analysis.power.overall) || 0,
      lethality: Number(analysis.power.lethality) || 0,
      speed: Number(analysis.power.speed) || 0,
      consistency: Number(analysis.power.consistency) || 0,
      interaction: Number(analysis.power.interaction) || 0
    },
    breakdowns: {
      lethality: {
        commanderStrength: Number(b.lethality?.commanderStrength) || 0,
        combos: clip(b.lethality?.combos, 8),
        finishers: clip(b.lethality?.finishers, 12),
        gameChangers: clip(b.lethality?.gameChangers, 14)
      },
      speed: {
        avgMv: Math.round((Number(b.speed?.avgMv ?? analysis.avgMv) || 0) * 100) / 100,
        paceKey: String(b.speed?.paceKey || 'balanced'),
        lowMvRampCount: Number(b.speed?.lowMvRampCount) || 0,
        lowMvRampCards: clip(b.speed?.lowMvRampCards, 16),
        rampCount: Number(b.speed?.rampCount) || 0,
        rampCards: clip(b.speed?.rampCards, 18)
      },
      consistency: {
        tutorCount: Number(b.consistency?.tutorCount) || 0,
        tutorCards: clip(b.consistency?.tutorCards, 12),
        drawCount: Number(b.consistency?.drawCount) || 0,
        drawCards: clip(b.consistency?.drawCards, 18),
        onCurveProb: Number(analysis.landbase?.onCurveProb) || 0
      },
      interaction: {
        interactionCount: Number(b.interaction?.interactionCount) || 0,
        interactionCards: clip(b.interaction?.interactionCards, 18),
        boardWipesCount: Number(b.interaction?.boardWipesCount) || 0,
        boardWipeCards: clip(b.interaction?.boardWipeCards, 10),
        freeInteractionCount: Number(b.interaction?.freeInteractionCount) || 0,
        freeInteractionCards: clip(b.interaction?.freeInteractionCards, 10),
        staxCount: Number(b.interaction?.staxCount) || 0,
        staxCards: clip(b.interaction?.staxCards, 10)
      }
    },
    bracket: {
      num: Number(analysis.bracket.num) || 2,
      subTier: String(analysis.bracket.subTier || 'Mid'),
      label: String(analysis.bracket.label || 'B2 — Mid'),
      gameChangers: clip(analysis.bracket.gameChangers, 14),
      combos: clip(analysis.bracket.combos, 8)
    },
    packages: pkgs,
    landbase: {
      onCurveProb: Number(analysis.landbase?.onCurveProb) || 0,
      manaScrewProb: Number(analysis.landbase?.manaScrewProb) || 0,
      manaFloodProb: Number(analysis.landbase?.manaFloodProb) || 0,
      rampHotGarbage: Number(analysis.landbase?.rampHotGarbage) || 0,
      colorBalance
    },
    curveCounts: Array.isArray(analysis.curveCounts) ? analysis.curveCounts.slice(0, 8).map(n => Number(n) || 0) : [],
    recommendedCurve: Array.isArray(analysis.recommendedCurve) ? analysis.recommendedCurve.slice(0, 8).map(n => Number(n) || 0) : [],
    detectedArchetype: analysis.detectedArchetype
      ? {
          key: String(analysis.detectedArchetype.key || 'midrange'),
          reason: String(analysis.detectedArchetype.reason || '')
        }
      : { key: 'midrange', reason: '' }
  };
}

export function saveDeckAnalysisToMeta(deckKey, analysis) {
  const clean = String(deckKey || '').trim();
  if (!clean || !analysis) return null;
  const compact = summarizeDeckAnalysis(analysis);
  if (!compact) return null;
  if (!deckMeta[clean] || typeof deckMeta[clean] !== 'object') {
    deckMeta[clean] = {};
  }
  deckMeta[clean].deckAnalysis = compact;
  saveDeckMeta();
  return compact;
}

export function getSavedDeckAnalysis(deckKey) {
  const clean = String(deckKey || '').trim();
  if (!clean) return null;
  const direct = deckMeta[clean] && deckMeta[clean].deckAnalysis ? deckMeta[clean].deckAnalysis : null;
  if (direct && direct.power && direct.bracket) return direct;
  const stripped = clean.replace(/\s*\((?:emprestado|borrowed)\)/i, '').trim();
  const fallback = deckMeta[stripped] && deckMeta[stripped].deckAnalysis ? deckMeta[stripped].deckAnalysis : null;
  return (fallback && fallback.power && fallback.bracket) ? fallback : null;
}

export function clearSavedDeckAnalysis(deckKey) {
  const clean = String(deckKey || '').trim();
  if (!clean || !deckMeta[clean]) return false;
  if (deckMeta[clean].deckAnalysis) {
    delete deckMeta[clean].deckAnalysis;
    pruneDeckMetaEntry(clean);
    saveDeckMeta();
    return true;
  }
  return false;
}

// ============================================================================
// Exact Hypergeometric Probability Math (Log-Factorial, zero overflow)
// ============================================================================
const DA_LOG_FACT = [0];
for (let i = 1; i <= 200; i++) {
  DA_LOG_FACT[i] = DA_LOG_FACT[i - 1] + Math.log(i);
}

function daLogChoose(n, k) {
  if (k < 0 || k > n || n < 0) return -Infinity;
  return DA_LOG_FACT[n] - DA_LOG_FACT[k] - DA_LOG_FACT[n - k];
}

export function hypergeomExact(N, K, n, k) {
  if (N <= 0 || n <= 0) return k === 0 ? 1 : 0;
  const safeN = Math.min(200, Math.floor(N));
  const safeK = Math.max(0, Math.min(safeN, Math.floor(K)));
  const safeDraw = Math.max(0, Math.min(safeN, Math.floor(n)));
  const minK = Math.max(0, safeDraw - (safeN - safeK));
  const maxK = Math.min(safeK, safeDraw);
  if (k < minK || k > maxK) return 0;
  const logP = daLogChoose(safeK, k) + daLogChoose(safeN - safeK, safeDraw - k) - daLogChoose(safeN, safeDraw);
  return Math.exp(logP);
}

export function hypergeomAtLeast(N, K, n, minHits) {
  if (minHits <= 0) return 1;
  let sum = 0;
  const maxK = Math.min(K, n);
  for (let k = minHits; k <= maxK; k++) {
    sum += hypergeomExact(N, K, n, k);
  }
  return Math.max(0, Math.min(1, sum));
}

export function hypergeomAtMost(N, K, n, maxHits) {
  let sum = 0;
  for (let k = 0; k <= Math.min(maxHits, K, n); k++) {
    sum += hypergeomExact(N, K, n, k);
  }
  return Math.max(0, Math.min(1, sum));
}

// ============================================================================
// Decklist Text Parser (Moxfield / Archidekt / MTGO / Arena / plain .txt)
// ============================================================================
export function parseDecklistText(rawText) {
  const lines = String(rawText || '').replace(/\r\n/g, '\n').split('\n');
  const entries = [];
  let section = 'main';
  let commanderName = '';

  for (const rawLine of lines) {
    const line = rawLine.trim();
    if (!line || line.startsWith('//')) continue;

    if (/^(?:sideboard|maybeboard|considering)\b/i.test(line)) {
      section = 'skip';
      continue;
    }
    if (/^commander\b/i.test(line)) {
      section = 'commander';
      const inline = line.replace(/^commander\s*:?\s*/i, '').trim();
      if (inline) {
        const cleanInline = inline.replace(/^\d+x?\s+/i, '').replace(/\s*\([A-Z0-9]{2,6}\).*$/i, '').trim();
        if (cleanInline) {
          commanderName = cleanInline;
          entries.push({ qty: 1, name: cleanInline, isCommander: true });
        }
      }
      continue;
    }
    if (/^(?:deck|mainboard|main\s*deck)\b/i.test(line)) {
      section = 'main';
      continue;
    }
    if (section === 'skip') continue;

    const qtyMatch = line.match(/^(\d+)\s*x?\s+(.+)$/i);
    const qty = qtyMatch ? Math.max(1, Math.min(99, parseInt(qtyMatch[1], 10))) : 1;
    let name = qtyMatch ? qtyMatch[2].trim() : line;
    const hasCmdTag = /\*CMDR\*|#commander|\bcommander\b/i.test(name);
    name = name
      .replace(/\*CMDR\*/gi, '')
      .replace(/\*[A-Z]+\*/g, '')
      .replace(/\s+#[^\s]+/g, '')
      .replace(/\s+\[[^\]]+\]/g, '')
      .replace(/\s+\([A-Z0-9]{2,6}\)\s*\d*[a-z★]*$/i, '')
      .replace(/\s+\([A-Z0-9]{2,6}\)$/i, '')
      .trim();

    if (!name || name.length < 2) continue;
    const isCmd = section === 'commander' || hasCmdTag;
    if (isCmd && !commanderName) commanderName = name;
    entries.push({ qty, name, isCommander: isCmd });
  }

  const merged = new Map();
  for (const e of entries) {
    const k = e.name.toLowerCase();
    const prev = merged.get(k);
    if (prev) {
      prev.qty += e.qty;
      if (e.isCommander) prev.isCommander = true;
    } else {
      merged.set(k, { ...e });
    }
  }
  return Array.from(merged.values());
}

// ============================================================================
// Scryfall Batch Collection Fetcher (up to 75 cards/request, cached)
// ============================================================================
function daSimplifyScryfallCard(sc) {
  const face0 = Array.isArray(sc.card_faces) && sc.card_faces[0] ? sc.card_faces[0] : null;
  const face1 = Array.isArray(sc.card_faces) && sc.card_faces[1] ? sc.card_faces[1] : null;
  const oracleText = [
    sc.oracle_text || '',
    face0 ? (face0.oracle_text || '') : '',
    face1 ? (face1.oracle_text || '') : ''
  ].filter(Boolean).join('\n');
  const manaCost = sc.mana_cost || (face0 ? (face0.mana_cost || '') : '');
  const typeLine = sc.type_line || (face0 ? (face0.type_line || '') : '');
  const backTypeLine = face1 ? (face1.type_line || '') : '';
  return {
    name: sc.name || '',
    cmc: Number.isFinite(Number(sc.cmc)) ? Number(sc.cmc) : 0,
    manaCost,
    typeLine,
    backTypeLine,
    oracleText,
    colorIdentity: Array.isArray(sc.color_identity) ? sc.color_identity : [],
    producedMana: Array.isArray(sc.produced_mana) ? sc.produced_mana : [],
    keywords: Array.isArray(sc.keywords) ? sc.keywords : []
  };
}

export async function fetchDeckCardsFromScryfall(entries) {
  const missing = [];
  for (const e of entries) {
    const key = e.name.toLowerCase();
    if (!daCardCache.has(key)) missing.push(e.name);
  }

  const notFound = [];
  for (let i = 0; i < missing.length; i += 75) {
    const chunk = missing.slice(i, i + 75);
    const resp = await fetch(DA_SCRYFALL_COLLECTION, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ identifiers: chunk.map(name => ({ name })) })
    });
    if (!resp.ok) {
      throw new Error(`Scryfall HTTP ${resp.status}`);
    }
    const json = await resp.json();
    const data = Array.isArray(json.data) ? json.data : [];
    for (const sc of data) {
      const simple = daSimplifyScryfallCard(sc);
      daCardCache.set(simple.name.toLowerCase(), simple);
      if (simple.name.includes(' // ')) {
        const front = simple.name.split(' // ')[0].trim().toLowerCase();
        if (!daCardCache.has(front)) daCardCache.set(front, simple);
      }
    }
    if (Array.isArray(json.not_found)) {
      json.not_found.forEach(nf => {
        if (nf && nf.name) notFound.push(nf.name);
      });
    }
  }

  const resolved = [];
  for (const e of entries) {
    const found = daCardCache.get(e.name.toLowerCase()) || null;
    if (found) {
      resolved.push({ ...found, qty: e.qty, isCommander: Boolean(e.isCommander) });
    } else {
      if (!notFound.includes(e.name)) notFound.push(e.name);
    }
  }
  return { cards: resolved, notFound };
}

// ============================================================================
// Card Role Classifier (Deterministic, Non-AI — Scryfall Oracle Rules)
// ============================================================================
export function classifyCardRoles(card) {
  const tl = String(card.typeLine || '').toLowerCase();
  const btl = String(card.backTypeLine || '').toLowerCase();
  const txt = String(card.oracleText || '').toLowerCase();
  const lowName = String(card.name || '').toLowerCase();
  const cmc = Number(card.cmc) || 0;

  const isLand = /\bland\b/.test(tl);
  const isMdfcLand = !isLand && /\bland\b/.test(btl);
  const roles = [];

  if (isLand) {
    roles.push('land');
    return {
      roles,
      isLand: true,
      isMdfcLand: false,
      isLowMvRamp: false,
      isGameChanger: DA_GAME_CHANGERS.has(lowName),
      isFreeInteraction: false,
      isBoardWipe: false,
      isStax: /enter tapped|can't untap|doesn't untap|costs? \{?\d+\}? more/.test(txt),
      isFinisher: false
    };
  }

  // Ramp
  const addsMana = /\badd\s+\{[wubrgc]|\badd\s+one mana|\badd\s+two mana|\badd\s+three mana|\badd\s+mana/.test(txt);
  const fetchesLand = /search your library for (?:a |up to two |up to three )?(?:basic )?(?:land|forest|plains|island|swamp|mountain)/.test(txt);
  const makesTreasure = /create (?:a |two |three |x |that many )?treasure token/.test(txt);
  const reducesCost = /spells? you cast cost \{?\d+\}? less/.test(txt);
  const isRamp = addsMana || fetchesLand || makesTreasure || reducesCost;
  if (isRamp) roles.push('ramp');

  // Card Draw / Advantage
  const isDraw = /\bdraw (?:a |two |three |four |x |\d+ )?cards?\b|\bdraw cards equal\b|whenever .+? draw a card|exile the top (?:card|two|three|x|\d+) .+? you may play|look at the top \d+ cards .+? put .+? into your hand/.test(txt);
  if (isDraw) roles.push('draw');

  // Board Wipes & Targeted Interaction / Removal / Counterspells / Protection
  const isBoardWipe = /(?:destroy|exile) all (?:creatures|nonland|artifacts|enchantments|permanents)|all creatures get -\d+\/-\d+|deals \d+ damage to each creature/.test(txt);
  const isCounter = /counter target (?:spell|noncreature|creature|instant|sorcery|artifact|enchantment|activated|triggered)/.test(txt);
  const isRemoval = /(?:destroy|exile) target (?:creature|artifact|enchantment|planeswalker|permanent|nonland|spell)|return target (?:creature|nonland|permanent|spell) to its owner's hand|deals (?:\d+|x) damage to (?:any target|target creature)|fights? target creature/.test(txt);
  const isProtection = /creatures? you control gain (?:hexproof|indestructible|protection|phase out)|target (?:creature|permanent) you control gains (?:hexproof|indestructible)|phasing|phase out/.test(txt);
  const isStax = /opponents? can't|players? can't|spells? your opponents? cast cost|artifacts? and creatures? enter tapped|creatures? enter tapped|can't search libraries|can't draw more than/.test(txt);
  const isFreeInteraction = DA_FREE_INTERACTION.has(lowName) || (/if you control a commander, you may cast this spell without paying/.test(txt) && (isCounter || isRemoval || isProtection));

  if (isBoardWipe || isCounter || isRemoval || isProtection || isStax || isFreeInteraction) {
    roles.push('interaction');
  }

  // Tutors (excluding pure land-ramp tutors)
  const isTutor = /search your library for (?:a |an |any |up to \w+ )?(?:card|creature|artifact|enchantment|instant|sorcery|planeswalker|legendary|equipment|aura)/.test(txt) && !fetchesLand;
  if (isTutor) roles.push('tutor');

  if (!roles.length) roles.push('theme');

  return {
    roles,
    isLand: false,
    isMdfcLand,
    isLowMvRamp: isRamp && cmc <= 2,
    isGameChanger: DA_GAME_CHANGERS.has(lowName),
    isFreeInteraction,
    isBoardWipe,
    isStax,
    isFinisher: DA_FINISHERS.has(lowName)
  };
}

function daCountManaPips(manaCost) {
  const counts = { W: 0, U: 0, B: 0, R: 0, G: 0 };
  const str = String(manaCost || '');
  const tokens = str.match(/\{[^}]+\}/g) || [];
  for (const tok of tokens) {
    for (const c of MANA_ORDER) {
      if (tok.includes(c)) counts[c] += 1;
    }
  }
  return counts;
}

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

function daComputeBracketSubTier(bracketNum, overallPower, gameChangersCount, combosCount) {
  if (bracketNum === 5) return 'cEDH';
  if (bracketNum === 4) {
    if (overallPower >= 8.4 || (gameChangersCount >= 6 && combosCount >= 1)) return 'High';
    if (overallPower >= 7.5 || gameChangersCount >= 5) return 'Mid';
    return 'Low';
  }
  if (bracketNum === 3) {
    if (overallPower >= 7.2 || (gameChangersCount >= 3 && combosCount >= 1)) return 'High';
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
  const classified = cards.map(c => ({ ...c, meta: classifyCardRoles(c) }));
  const totalCards = classified.reduce((acc, c) => acc + c.qty, 0);
  const commanders = classified.filter(c => c.isCommander);
  const mainCmd = commanders[0] || null;
  const cmdCmc = mainCmd ? Math.round(mainCmd.cmc) : 4;
  const threshold = Number.isFinite(Number(thresholdOverride))
    ? Math.max(2, Math.min(6, Number(thresholdOverride)))
    : Math.max(2, Math.min(6, cmdCmc || 4));

  const libraryCards = classified.filter(c => !c.isCommander);
  const libN = Math.max(40, libraryCards.reduce((acc, c) => acc + c.qty, 0));

  let lands = 0, mdfcLands = 0, nonLands = 0, ramp = 0, lowMvRamp = 0, draw = 0, interaction = 0;
  let tutors = 0, boardWipes = 0, stax = 0, freeInteraction = 0, finishers = 0, theme = 0;
  let totalMv = 0;
  const curveCounts = [0, 0, 0, 0, 0, 0, 0, 0];
  const pips = { W: 0, U: 0, B: 0, R: 0, G: 0 };
  const sources = { W: 0, U: 0, B: 0, R: 0, G: 0 };
  const deckColorsSet = new Set();
  const gameChangers = [];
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
    if (c.meta.isGameChanger) pushUnique(gameChangers, c.name);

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
    if (!c.isCommander) {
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

  // Dynamic targets scaled by Operational Threshold
  const targets = {
    lands: threshold <= 2 ? 34 : (threshold === 3 ? 36 : (threshold === 4 ? 37 : (threshold === 5 ? 38 : 39))),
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

  // Recommended Commander Bracket (1–5) + Sub-Tier (Low / Mid / High)
  let bracketNum = 2;
  let bracketTierName = tr('Core', 'Core');
  if (combos.length >= 2 && gameChangers.length >= 5 && avgMv <= 2.35 && tutors >= 4) {
    bracketNum = 5;
    bracketTierName = 'cEDH';
  } else if (gameChangers.length >= 4 || (combos.length >= 1 && tutors >= 3 && overallPower >= 7.2)) {
    bracketNum = 4;
    bracketTierName = tr('Otimizado', 'Optimized');
  } else if (gameChangers.length >= 1 || combos.length >= 1 || overallPower >= 6.0) {
    bracketNum = 3;
    bracketTierName = tr('Aprimorado', 'Upgraded');
  } else if (overallPower < 3.8 && ramp <= 6 && interaction <= 6) {
    bracketNum = 1;
    bracketTierName = tr('Exibição', 'Exhibition');
  }
  const subTier = daComputeBracketSubTier(bracketNum, overallPower, gameChangers.length, combos.length);
  const bracketLabel = bracketNum === 5 ? 'B5 — cEDH' : `B${bracketNum} — ${subTier}`;

  const detectedArchetype = daInferDeckArchetypeFromCards(classified, {
    ramp, draw, interaction, tutors, avgMv, combos
  });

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
      combos
    },
    detectedArchetype: {
      ...detectedArchetype,
      def: ARCHETYPE_DEFS[detectedArchetype.key] || ARCHETYPE_DEFS.midrange
    },
    crossInsights,
    notFound,
    classifiedCards: classified
  };
}

// ============================================================================
// Interactive Goldfish Opening Hand Simulator (Solitaire Mulligan & Draw)
// ============================================================================
function daShuffle(arr) {
  const out = arr.slice();
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    const tmp = out[i];
    out[i] = out[j];
    out[j] = tmp;
  }
  return out;
}

function daEvaluateOpeningHand(hand) {
  let hLands = 0, hRamp = 0, hDraw = 0, hInt = 0;
  for (const c of hand) {
    if (c.meta.isLand || c.meta.isMdfcLand) hLands++;
    if (c.meta.roles.includes('ramp')) hRamp++;
    if (c.meta.roles.includes('draw')) hDraw++;
    if (c.meta.roles.includes('interaction')) hInt++;
  }
  let verdict = tr('Mão jogável', 'Keepable hand');
  let tone = 'yellow';
  if (hLands >= 2 && hLands <= 4 && (hRamp >= 1 || hDraw >= 1)) {
    verdict = tr('Mão excelente (Keep!)', 'Great hand (Snap keep!)');
    tone = 'green';
  } else if (hLands <= 1) {
    verdict = tr('Risco de Mana Screw (Mulligan!)', 'Mana Screw risk (Mulligan!)');
    tone = 'coral';
  } else if (hLands >= 5) {
    verdict = tr('Risco de Mana Flood (Mulligan!)', 'Mana Flood risk (Mulligan!)');
    tone = 'coral';
  }
  return { hLands, hRamp, hDraw, hInt, verdict, tone };
}

export function startGoldfishSim(analysis, { isMulligan = false } = {}) {
  if (!analysis || !Array.isArray(analysis.classifiedCards)) return null;
  const deckPool = [];
  for (const c of analysis.classifiedCards) {
    if (c.isCommander) continue;
    for (let i = 0; i < c.qty; i++) deckPool.push(c);
  }
  const shuffled = daShuffle(deckPool);
  const hand = shuffled.slice(0, 7);
  const library = shuffled.slice(7);
  const prevMulls = isMulligan && daUiState.goldfish ? (daUiState.goldfish.mulligans + 1) : 0;
  daUiState.goldfish = {
    hand,
    library,
    turn: 1,
    mulligans: prevMulls,
    eval: daEvaluateOpeningHand(hand)
  };
  return daUiState.goldfish;
}

export function drawGoldfishCard({ advanceTurn = false } = {}) {
  const gf = daUiState.goldfish;
  if (!gf || !gf.library.length) return gf;
  const next = gf.library.shift();
  gf.hand.push(next);
  if (advanceTurn) gf.turn += 1;
  gf.eval = daEvaluateOpeningHand(gf.hand);
  return gf;
}

export const DA_SAMPLE_DECKLIST = `Commander
1 Edgar Markov

Deck
1 Sol Ring
1 Arcane Signet
1 Orzhov Signet
1 Boros Signet
1 Rakdos Signet
1 Talisman of Hierarchy
1 Talisman of Indulgence
1 Talisman of Conviction
1 Dark Ritual
1 Fellwar Stone
1 Mind Stone
1 Wayfarer's Bauble
1 Skullclamp
1 Necropotence
1 Phyrexian Arena
1 Esper Sentinel
1 Night's Whisper
1 Sign in Blood
1 Read the Bones
1 Village Rites
1 Deadly Dispute
1 Welcoming Vampire
1 Swords to Plowshares
1 Path to Exile
1 Anguished Unmaking
1 Generous Gift
1 Despark
1 Terminate
1 Boros Charm
1 Teferi's Protection
1 Blasphemous Act
1 Toxic Deluge
1 Demonic Tutor
1 Vampiric Tutor
1 Vampire Lacerator
1 Viscera Seer
1 Blood Artist
1 Cruel Celebrant
1 Cordial Vampire
1 Legion Lieutenant
1 Stromkirk Captain
1 Captivating Vampire
1 Indulgent Aristocrat
1 Falkenrath Pit Fighter
1 Knight of the Ebon Legion
1 Vampire of the Dire Moon
1 Gifted Aetherborn
1 Vampire Socialite
1 Drana, Liberator of Malakir
1 Vito, Thorn of the Dusk Rose
1 Elenda, the Dusk Rose
1 Twilight Prophet
1 Olivia's Wrath
1 Shared Animosity
1 Impact Tremors
1 Purphoros, God of the Forge
1 Sanctum Seeker
1 Malakir Bloodwitch
1 Champion of Dusk
1 Patron of the Vein
1 Butcher of Malakir
1 Anointed Procession
1 Command Tower
1 Path of Ancestry
1 Exotic Orchard
1 Godless Shrine
1 Blood Crypt
1 Sacred Foundry
1 Marsh Flats
1 Bloodstained Mire
1 Arid Mesa
1 Savai Triome
1 Vault of Champions
1 Spectator Seating
1 Luxury Suite
1 Isolated Chapel
1 Dragonskull Summit
1 Clifftop Retreat
1 Caves of Koilos
1 Sulfurous Springs
1 Battlefield Forge
1 Nomad Outpost
1 Bojuka Bog
1 Urborg, Tomb of Yawgmoth
7 Swamp
4 Plains
4 Mountain`;
