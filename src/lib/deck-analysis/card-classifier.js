import { MANA_ORDER } from '../constants/mana-identity.data.js';

// Official WotC Commander Brackets Game Changers baseline (lowercase names)
export const DA_GAME_CHANGERS = new Set([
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
export const DA_HIGH_THREAT_COMMANDERS = new Set([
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

export const DA_KNOWN_COMBO_PAIRS = [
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

export const DA_FINISHERS = new Set([
  'craterhoof behemoth', 'torment of hailfire', 'exsanguinate', 'finale of devastation',
  'aetherflux reservoir', 'akroma\'s will', 'triumph of the hordes', 'moonshaker cavalry',
  'insurrection', 'rise of the dark realms', 'approach of the second sun', 'gray merchant of asphodel',
  'bolas\'s citadel', 'tooth and nail', 'cyclonic rift', 'time stretch', 'expropriate',
  'overwhelming stampede', 'shared animosity', 'coat of arms', 'purphoros, god of the forge',
  'impact tremors', 'malakir bloodwitch', 'sanctum seeker', 'blood artist', 'cruel celebrant',
  'vito, thorn of the dusk rose', 'syr konrad, the grim', 'krenko, mob boss', 'etali, primal conqueror'
]);

export const DA_FREE_INTERACTION = new Set([
  'fierce guardianship', 'deflecting swat', 'deadly rollick', 'flawless maneuver', 'obscuring haze',
  'force of will', 'force of negation', 'force of vigor', 'pact of negation', 'mental misstep',
  'mindbreak trap', 'flare of denial', 'flare of malice', 'flare of fortitude', 'solitude',
  'subtlety', 'grief', 'fury', 'endurance', 'snuff out', 'daze', 'submerge', 'slaughter pact'
]);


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

export function daCountManaPips(manaCost) {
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
