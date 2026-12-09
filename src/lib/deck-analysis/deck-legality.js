import { tr } from '../../services/i18n.service.js';
import { MANA_ORDER } from '../constants/mana-identity.data.js';
import { getFormatDef } from '../config/formats.config.js';
import { getDeckColorIdentity } from '../decks/deck-style.service.js';
import { getDeckCompanionName } from '../../services/decklist-storage.service.js';

const SCRYFALL_LEGALITY_MAP = {
  commander: 'commander',
  cedh: 'commander',
  planechase: 'commander',
  duel: 'duel',
  pdh: 'paupercommander',
  brawl: 'brawl',
  oathbreaker: 'oathbreaker',
  standard: 'standard',
  pioneer: 'pioneer',
  modern: 'modern',
  legacy: 'legacy',
  vintage: 'vintage',
  pauper: 'pauper',
  historic: 'historic',
  timeless: 'timeless',
  alchemy: 'alchemy',
  premodern: 'premodern'
};

const SINGLETON_FORMATS = new Set(['commander', 'cedh', 'duel', 'pdh', 'brawl', 'oathbreaker', 'planechase']);
const COLOR_IDENTITY_FORMATS = new Set(['commander', 'cedh', 'duel', 'pdh', 'brawl', 'oathbreaker', 'planechase']);
const CONSTRUCTED_60_FORMATS = new Set(['standard', 'pioneer', 'modern', 'legacy', 'vintage', 'pauper', 'historic', 'timeless', 'alchemy', 'premodern']);
const LIMITED_40_FORMATS = new Set(['draft', 'sealed', 'cube', 'jumpstart']);
const KAHEERA_TYPES = ['cat', 'elemental', 'nightmare', 'dinosaur', 'beast'];

export function cardHasCompanionAbility(card) {
  if (!card) return false;
  if (Array.isArray(card.keywords) && card.keywords.some(k => String(k || '').toLowerCase() === 'companion')) {
    return true;
  }
  return /\bcompanion\s+[—-]/i.test(String(card.oracleText || ''));
}

export function isDeckCompanionCard(card, deckKey = '') {
  if (!card) return false;
  const savedComp = deckKey ? getDeckCompanionName(deckKey) : '';
  if (savedComp) {
    return String(card.name || '').toLowerCase() === savedComp.toLowerCase();
  }
  return Boolean(card.isCompanion);
}

function getAllowedCopiesForCard(card, isSingleton) {
  const tl = String(card.typeLine || '').toLowerCase();
  if (/\bbasic\b/.test(tl) && /\bland\b/.test(tl)) return Infinity;
  const txt = String(card.oracleText || '').toLowerCase();
  if (/a deck can have any number of cards named/.test(txt)) return Infinity;
  if (/a deck can have up to seven cards named/.test(txt)) return 7;
  if (/a deck can have up to nine cards named/.test(txt)) return 9;
  return isSingleton ? 1 : 4;
}

function checkCompanionRestriction(companionCard, deckCards, formatKey) {
  const low = String(companionCard.name || '').toLowerCase();
  const violations = [];
  const isCmd100 = ['commander', 'cedh', 'duel', 'pdh', 'planechase'].includes(formatKey);

  if (low.includes('kaheera')) {
    for (const c of deckCards) {
      const tl = `${String(c.typeLine || '')} ${String(c.backTypeLine || '')}`.toLowerCase();
      if (!/\bcreature\b/.test(tl)) continue;
      const txt = String(c.oracleText || '').toLowerCase();
      const isChangeling = txt.includes('is every creature type') || (Array.isArray(c.keywords) && c.keywords.some(k => String(k).toLowerCase() === 'changeling'));
      const okType = isChangeling || KAHEERA_TYPES.some(t => new RegExp(`\\b${t}\\b`, 'i').test(tl));
      if (!okType) {
        violations.push({
          card: c.name,
          reason: tr('Kaheera exige que toda criatura seja Cat, Elemental, Nightmare, Dinosaur ou Beast.', 'Kaheera requires every creature card to be a Cat, Elemental, Nightmare, Dinosaur, or Beast.')
        });
      }
    }
    return violations;
  }

  if (low.includes('lurrus')) {
    for (const c of deckCards) {
      const tl = String(c.typeLine || '').toLowerCase();
      const isPerm = /\b(?:creature|artifact|enchantment|planeswalker|battle)\b/.test(tl);
      if (isPerm && (Number(c.cmc) || 0) > 2) {
        violations.push({
          card: c.name,
          reason: tr(`Lurrus exige permanentes com MV ≤ 2 (${c.name} tem MV ${c.cmc}).`, `Lurrus requires permanent cards with MV ≤ 2 (${c.name} is MV ${c.cmc}).`)
        });
      }
    }
    return violations;
  }

  if (low.includes('gyruda')) {
    for (const c of deckCards) {
      if ((Math.floor(Number(c.cmc) || 0) % 2) !== 0) {
        violations.push({
          card: c.name,
          reason: tr(`Gyruda exige MV par em todas as cartas (${c.name} tem MV ${c.cmc}).`, `Gyruda requires even mana values (${c.name} is MV ${c.cmc}).`)
        });
      }
    }
    return violations;
  }

  if (low.includes('obosh')) {
    for (const c of deckCards) {
      const tl = String(c.typeLine || '').toLowerCase();
      if (/\bland\b/.test(tl)) continue;
      if ((Math.floor(Number(c.cmc) || 0) % 2) === 0) {
        violations.push({
          card: c.name,
          reason: tr(`Obosh exige MV ímpar em todas as cartas não-terreno (${c.name} tem MV ${c.cmc}).`, `Obosh requires odd mana values on non-lands (${c.name} is MV ${c.cmc}).`)
        });
      }
    }
    return violations;
  }

  if (low.includes('jegantha')) {
    for (const c of deckCards) {
      const syms = (String(c.manaCost || '').match(/\{[^}]+\}/g) || []);
      const seen = new Set();
      let dup = '';
      for (const s of syms) {
        if (seen.has(s)) { dup = s; break; }
        seen.add(s);
      }
      if (dup) {
        violations.push({
          card: c.name,
          reason: tr(`Jegantha não permite símbolo de mana repetido (${dup} repetido em ${c.name}).`, `Jegantha forbids repeated mana symbols (${dup} repeated on ${c.name}).`)
        });
      }
    }
    return violations;
  }

  if (low.includes('keruga')) {
    for (const c of deckCards) {
      const tl = String(c.typeLine || '').toLowerCase();
      if (/\bland\b/.test(tl)) continue;
      if ((Number(c.cmc) || 0) < 3) {
        violations.push({
          card: c.name,
          reason: tr(`Keruga exige apenas terrenos ou mágicas com MV ≥ 3 (${c.name} tem MV ${c.cmc}).`, `Keruga requires only lands or cards with MV ≥ 3 (${c.name} is MV ${c.cmc}).`)
        });
      }
    }
    return violations;
  }

  if (low.includes('umori')) {
    const types = ['creature', 'artifact', 'enchantment', 'instant', 'sorcery', 'planeswalker', 'battle'];
    const nonLands = deckCards.filter(c => !/\bland\b/i.test(String(c.typeLine || '')));
    if (nonLands.length) {
      const shared = types.some(t => nonLands.every(c => new RegExp(`\\b${t}\\b`, 'i').test(String(c.typeLine || ''))));
      if (!shared) {
        violations.push({
          card: companionCard.name,
          reason: tr('Umori exige que todas as cartas não-terreno compartilhem pelo menos um tipo de carta.', 'Umori requires all non-land cards to share at least one card type.')
        });
      }
    }
    return violations;
  }

  if (low.includes('zirda')) {
    for (const c of deckCards) {
      const tl = String(c.typeLine || '').toLowerCase();
      const isPerm = /\b(?:creature|artifact|enchantment|planeswalker|battle)\b/.test(tl);
      if (!isPerm) continue;
      const txt = String(c.oracleText || '');
      if (!txt.includes(':')) {
        violations.push({
          card: c.name,
          reason: tr(`Zirda exige que toda permanente tenha habilidade ativada (${c.name} não possui ":").`, `Zirda requires every permanent to have an activated ability (${c.name} has none).`)
        });
      }
    }
    return violations;
  }

  if (low.includes('yorion') && isCmd100) {
    violations.push({
      card: companionCard.name,
      reason: tr('Yorion exige +20 cartas além do mínimo, sendo incompatível como Companion em Commander (exatamente 100 cartas).', 'Yorion requires 20 extra cards, which is illegal as a Companion in 100-card Commander.')
    });
    return violations;
  }

  return violations;
}

export function evaluateDeckLegality(cards, { deckKey = '', formatKey = 'commander', isCommanderFn = null } = {}) {
  const list = Array.isArray(cards) ? cards : [];
  const fmtDef = getFormatDef(formatKey);
  const isCmdFormat = Boolean(fmtDef && fmtDef.cmdFormat);
  const scryFmt = SCRYFALL_LEGALITY_MAP[formatKey] || '';
  const isSingleton = SINGLETON_FORMATS.has(formatKey);
  const checkColors = COLOR_IDENTITY_FORMATS.has(formatKey);
  const isCmdCheck = typeof isCommanderFn === 'function' ? isCommanderFn : (c => Boolean(c.isCommander));

  // Separate zones: in Commander formats, any Wishlist/Sideboard entry is treated as Wishlist (excluded from legality)
  const wishlistCards = list.filter(c => c.isWishlist || (isCmdFormat && c.isSideboard));
  const sideboardCards = isCmdFormat ? [] : list.filter(c => !c.isWishlist && c.isSideboard);
  const activePool = list.filter(c => !c.isWishlist && !c.isSideboard);

  const commanders = activePool.filter(c => isCmdCheck(c));
  const companions = activePool.filter(c => !isCmdCheck(c) && isDeckCompanionCard(c, deckKey));
  const deckCards = activePool.filter(c => !isDeckCompanionCard(c, deckKey) || isCmdCheck(c));

  const commanderCount = commanders.reduce((a, c) => a + (Number(c.qty) || 1), 0);
  const companionCount = companions.reduce((a, c) => a + (Number(c.qty) || 1), 0);
  const deckCount = deckCards.reduce((a, c) => a + (Number(c.qty) || 1), 0);
  const sideboardCount = sideboardCards.reduce((a, c) => a + (Number(c.qty) || 1), 0);
  const wishlistCount = wishlistCards.reduce((a, c) => a + (Number(c.qty) || 1), 0);

  // Cards subject to format legality (Main Deck + Companion + Sideboard; never Wishlist!)
  const legalCheckPool = [...activePool, ...sideboardCards];

  const issues = [];
  const cardIssuesMap = new Map(); // lowName -> [{ type, label, detail }]
  const tagCard = (cardName, type, label, detail) => {
    const k = String(cardName || '').toLowerCase();
    if (!k) return;
    if (!cardIssuesMap.has(k)) cardIssuesMap.set(k, []);
    const arr = cardIssuesMap.get(k);
    if (!arr.some(x => x.type === type && x.detail === detail)) {
      arr.push({ type, label, detail });
    }
  };

  // 1. Deck size & Sideboard size checks
  let expectedDeckSize = 60;
  if (['commander', 'cedh', 'duel', 'pdh', 'planechase'].includes(formatKey)) {
    expectedDeckSize = 100;
    if (deckCount !== 100) {
      issues.push({
        type: 'deck_size',
        title: tr(`Tamanho do deck: ${deckCount}/100 cartas`, `Deck size: ${deckCount}/100 cards`),
        detail: companionCount > 0
          ? tr(`Commander exige exatamente 100 cartas no deck principal (seu Companion é a carta 101 e não conta nas 100).`, `Commander requires exactly 100 cards in the main deck (your Companion is card #101 outside the 100).`)
          : tr(`Commander exige exatamente 100 cartas (incluindo o comandante).`, `Commander requires exactly 100 cards (including commander).`),
        cards: []
      });
    }
  } else if (formatKey === 'brawl') {
    expectedDeckSize = deckCount > 70 ? 100 : 60;
    if (deckCount !== 60 && deckCount !== 100) {
      issues.push({
        type: 'deck_size',
        title: tr(`Tamanho do deck: ${deckCount} cartas (esperado 60 ou 100)`, `Deck size: ${deckCount} cards (expected 60 or 100)`),
        detail: tr('Brawl exige exatamente 60 ou 100 cartas (além de 1 Companion opcional).', 'Brawl requires exactly 60 or 100 cards (plus 1 optional Companion).'),
        cards: []
      });
    }
  } else if (formatKey === 'oathbreaker') {
    expectedDeckSize = 60;
    if (deckCount !== 60) {
      issues.push({
        type: 'deck_size',
        title: tr(`Tamanho do deck: ${deckCount}/60 cartas`, `Deck size: ${deckCount}/60 cards`),
        detail: tr('Oathbreaker exige exatamente 60 cartas (Planeswalker + Feitiço Assinatura + 58 cartas).', 'Oathbreaker requires exactly 60 cards (Planeswalker + Signature Spell + 58 cards).'),
        cards: []
      });
    }
  } else if (CONSTRUCTED_60_FORMATS.has(formatKey)) {
    expectedDeckSize = 60;
    if (deckCount < 60) {
      issues.push({
        type: 'deck_size',
        title: tr(`Tamanho do deck: ${deckCount}/60+ cartas`, `Deck size: ${deckCount}/60+ cards`),
        detail: tr('Formatos construídos exigem no mínimo 60 cartas no deck principal.', 'Constructed formats require at least 60 cards in the main deck.'),
        cards: []
      });
    }
    if (sideboardCount > 15) {
      issues.push({
        type: 'deck_size',
        title: tr(`Sideboard acima do limite: ${sideboardCount}/15 cartas`, `Sideboard over limit: ${sideboardCount}/15 cards`),
        detail: tr('Formatos construídos permitem no máximo 15 cartas no Sideboard.', 'Constructed formats allow at most 15 cards in the Sideboard.'),
        cards: []
      });
    }
  } else if (LIMITED_40_FORMATS.has(formatKey)) {
    expectedDeckSize = 40;
    if (deckCount < 40) {
      issues.push({
        type: 'deck_size',
        title: tr(`Tamanho do deck: ${deckCount}/40+ cartas`, `Deck size: ${deckCount}/40+ cards`),
        detail: tr('Formatos Limitados (Draft / Selado) exigem no mínimo 40 cartas.', 'Limited formats (Draft / Sealed) require at least 40 cards.'),
        cards: []
      });
    }
  }

  if (companionCount > 1) {
    issues.push({
      type: 'companion_rule',
      title: tr(`Múltiplos Companions (${companionCount})`, `Multiple Companions (${companionCount})`),
      detail: tr('Cada deck pode ter no máximo 1 Companion.', 'A deck may have at most 1 Companion.'),
      cards: companions.map(c => c.name)
    });
    companions.forEach(c => tagCard(c.name, 'companion_rule', tr('Companion', 'Companion'), tr('Máximo de 1 Companion por deck.', 'Max 1 Companion per deck.')));
  }

  // 2. Color Identity check (Commander / Brawl / PDH / Oathbreaker)
  let allowedColors = [];
  if (checkColors) {
    if (commanders.length) {
      const set = new Set();
      for (const cmd of commanders) {
        (Array.isArray(cmd.colorIdentity) ? cmd.colorIdentity : []).forEach(col => set.add(col));
      }
      allowedColors = MANA_ORDER.filter(c => set.has(c));
    } else if (deckKey) {
      allowedColors = getDeckColorIdentity(deckKey);
    }

    const canVerifyColor = commanders.length > 0 || allowedColors.length > 0;
    if (canVerifyColor) {
      const offColorCards = [];
      for (const c of activePool) {
        if (isCmdCheck(c)) continue;
        const ci = Array.isArray(c.colorIdentity) ? c.colorIdentity : [];
        const extras = ci.filter(col => !allowedColors.includes(col));
        if (extras.length) {
          offColorCards.push(`${c.name} ({${extras.join('}{')}})`);
          tagCard(
            c.name,
            'color_identity',
            tr('Fora de cor', 'Off-color'),
            tr(`Identidade de cor ilegal: possui {${extras.join('}{')}} fora da identidade do comandante.`, `Illegal color identity: has {${extras.join('}{')}} outside commander's identity.`)
          );
        }
      }
      if (offColorCards.length) {
        issues.push({
          type: 'color_identity',
          title: tr(`Identidade de cor (${offColorCards.length} carta${offColorCards.length > 1 ? 's' : ''})`, `Color identity (${offColorCards.length} card${offColorCards.length > 1 ? 's' : ''})`),
          detail: tr('Cartas com símbolos de mana fora das cores do(s) comandante(s):', 'Cards with mana symbols outside your commander’s color identity:'),
          cards: offColorCards
        });
      }
    }
  }

  // 3. Duplicate cards check (combined across Main Deck + Sideboard; ignores Basic Lands & "any number" cards!)
  const combinedByCard = new Map();
  for (const c of legalCheckPool) {
    const k = String(c.name || '').toLowerCase();
    const prev = combinedByCard.get(k);
    if (prev) {
      prev.qty += Number(c.qty) || 1;
    } else {
      combinedByCard.set(k, { card: c, qty: Number(c.qty) || 1 });
    }
  }
  const dupCards = [];
  for (const { card: c, qty } of combinedByCard.values()) {
    const scryLeg = (scryFmt && c.legalities && typeof c.legalities === 'object') ? c.legalities[scryFmt] : '';
    const isRestricted = scryLeg === 'restricted';
    const maxAllowed = isRestricted ? 1 : getAllowedCopiesForCard(c, isSingleton);
    if (qty > maxAllowed) {
      dupCards.push(`${c.name} (×${qty})`);
      tagCard(
        c.name,
        'duplicate',
        isRestricted ? tr('Restrita', 'Restricted') : tr('Duplicada', 'Duplicate'),
        isRestricted
          ? tr(`Carta restrita em ${fmtDef.pt}: máximo de 1 cópia (você tem ×${qty}).`, `Restricted in ${fmtDef.en}: max 1 copy (you have ×${qty}).`)
          : (isSingleton
            ? tr(`Carta duplicada (×${qty}) em formato Singleton (apenas terrenos básicos podem repetir).`, `Duplicate card (×${qty}) in a Singleton format (only basic lands may repeat).`)
            : tr(`Excede o limite de ${maxAllowed} cópias somando Deck + Sideboard (×${qty}).`, `Exceeds the ${maxAllowed}-copy limit across Main + Sideboard (×${qty}).`))
      );
    }
  }
  if (dupCards.length) {
    issues.push({
      type: 'duplicate',
      title: tr(`Cartas duplicadas (${dupCards.length})`, `Duplicate cards (${dupCards.length})`),
      detail: isSingleton
        ? tr('Cartas não-básicas repetidas em formato Singleton:', 'Repeated non-basic cards in a Singleton format:')
        : tr('Cartas acima do limite de cópias permitido (somando Deck + Sideboard):', 'Cards exceeding the allowed copy limit (Main + Sideboard combined):'),
      cards: dupCards
    });
  }

  // 4. Scryfall Banlist / Format legality check (Main + Companion + Sideboard)
  if (scryFmt) {
    const bannedCards = [];
    for (const { card: c } of combinedByCard.values()) {
      const leg = c.legalities && typeof c.legalities === 'object' ? c.legalities[scryFmt] : '';
      if (leg === 'banned' || leg === 'not_legal') {
        const tag = leg === 'banned' ? tr('Banida', 'Banned') : tr('Ilegal', 'Not legal');
        bannedCards.push(`${c.name} (${tag})`);
        tagCard(
          c.name,
          'banned',
          tag,
          leg === 'banned'
            ? tr(`Carta banida em ${fmtDef.pt} segundo o Scryfall.`, `Banned in ${fmtDef.en} per Scryfall.`)
            : tr(`Carta não legal em ${fmtDef.pt} segundo o Scryfall.`, `Not legal in ${fmtDef.en} per Scryfall.`)
        );
      }
    }
    if (bannedCards.length) {
      issues.push({
        type: 'banned',
        title: tr(`Banidas / Ilegais em ${fmtDef.pt} (${bannedCards.length})`, `Banned / Illegal in ${fmtDef.en} (${bannedCards.length})`),
        detail: tr('Verificação automática pela banlist oficial do Scryfall:', 'Checked automatically via Scryfall’s official legality data:'),
        cards: bannedCards
      });
    }
  }

  // 5. Companion restriction check (e.g. Kaheera tribes, Lurrus MV<=2, Obosh odd, etc.)
  if (companions.length === 1) {
    const comp = companions[0];
    const violations = checkCompanionRestriction(comp, deckCards, formatKey);
    if (violations.length) {
      issues.push({
        type: 'companion_rule',
        title: tr(`Restrição do Companion ${comp.name} (${violations.length})`, `Companion ${comp.name} restriction (${violations.length})`),
        detail: violations[0].reason,
        cards: violations.map(v => v.card)
      });
      for (const v of violations) {
        tagCard(v.card, 'companion_rule', tr('Companion', 'Companion'), v.reason);
      }
    }
  }

  return {
    isLegal: issues.length === 0,
    isCmdFormat,
    formatKey,
    formatLabel: tr(fmtDef.pt, fmtDef.en),
    expectedDeckSize,
    deckCount,
    commanderCount,
    companionCount,
    sideboardCount,
    wishlistCount,
    allowedColors,
    issues,
    cardIssuesMap,
    illegalCardCount: cardIssuesMap.size
  };
}
