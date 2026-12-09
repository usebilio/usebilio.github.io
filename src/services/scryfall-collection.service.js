import { tr } from './i18n.service.js';
import { parseDecklistText } from '../lib/deck-analysis/decklist-parser.js';
import {
  daDeckCardsCache,
  getSavedDecklistText,
  getDeckCardPrints,
  setDeckCardsCacheEntry
} from './decklist-storage.service.js';

const DA_SCRYFALL_COLLECTION = 'https://api.scryfall.com/cards/collection';
const daCardCache = new Map();

// ============================================================================
// Scryfall Batch Collection Fetcher (exact printing -> automatic default fallback)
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
  const imgs = sc.image_uris || (face0 && face0.image_uris) || null;
  return {
    name: sc.name || '',
    cmc: Number.isFinite(Number(sc.cmc)) ? Number(sc.cmc) : 0,
    manaCost,
    typeLine,
    backTypeLine,
    oracleText,
    colorIdentity: Array.isArray(sc.color_identity) ? sc.color_identity : [],
    producedMana: Array.isArray(sc.produced_mana) ? sc.produced_mana : [],
    keywords: Array.isArray(sc.keywords) ? sc.keywords : [],
    rarity: String(sc.rarity || '').toLowerCase(),
    legalities: (sc.legalities && typeof sc.legalities === 'object') ? { ...sc.legalities } : {},
    set: String(sc.set || '').toLowerCase(),
    setName: sc.set_name || '',
    collectorNumber: String(sc.collector_number || ''),
    artist: sc.artist || '',
    releasedAt: sc.released_at || '',
    printsSearchUri: sc.prints_search_uri || '',
    imageNormal: imgs ? (imgs.normal || imgs.small || '') : '',
    imageSmall: imgs ? (imgs.small || imgs.normal || '') : '',
    scryfallUri: sc.scryfall_uri || ''
  };
}

function daEntryCacheKey(e) {
  const lowName = String(e.name || '').toLowerCase();
  if (e.set && e.collectorNumber) return `print:${e.set.toLowerCase()}:${String(e.collectorNumber).toLowerCase()}`;
  if (e.set) return `set:${e.set.toLowerCase()}:${lowName}`;
  return lowName;
}

function daCacheScryfallCard(simple) {
  const lowName = simple.name.toLowerCase();
  if (simple.set && simple.collectorNumber) {
    daCardCache.set(`print:${simple.set}:${simple.collectorNumber.toLowerCase()}`, simple);
  }
  if (simple.set) {
    const setKey = `set:${simple.set}:${lowName}`;
    if (!daCardCache.has(setKey)) daCardCache.set(setKey, simple);
  }
  if (!daCardCache.has(lowName)) daCardCache.set(lowName, simple);
  if (simple.name.includes(' // ')) {
    const front = simple.name.split(' // ')[0].trim().toLowerCase();
    if (!daCardCache.has(front)) daCardCache.set(front, simple);
    if (simple.set) {
      const frontSetKey = `set:${simple.set}:${front}`;
      if (!daCardCache.has(frontSetKey)) daCardCache.set(frontSetKey, simple);
    }
  }
}

async function daFetchCollectionBatch(identifiers) {
  const resp = await fetch(DA_SCRYFALL_COLLECTION, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ identifiers })
  });
  if (!resp.ok) {
    throw new Error(`Scryfall HTTP ${resp.status}`);
  }
  const json = await resp.json();
  const data = Array.isArray(json.data) ? json.data : [];
  for (const sc of data) {
    daCacheScryfallCard(daSimplifyScryfallCard(sc));
  }
  return Array.isArray(json.not_found) ? json.not_found : [];
}

export async function fetchDeckCardsFromScryfall(entries, { deckKey = '' } = {}) {
  const customPrints = deckKey ? getDeckCardPrints(deckKey) : {};
  const primaryMissing = [];
  const seenReqKeys = new Set();

  for (const e of entries) {
    const lowName = e.name.toLowerCase();
    const manual = customPrints[lowName] || null;
    const effEntry = (manual && manual.set && manual.collectorNumber)
      ? { ...e, set: manual.set, collectorNumber: manual.collectorNumber }
      : e;
    const cacheKey = daEntryCacheKey(effEntry);
    if (!daCardCache.has(cacheKey) && !seenReqKeys.has(cacheKey)) {
      seenReqKeys.add(cacheKey);
      let ident;
      if (effEntry.set && effEntry.collectorNumber) {
        ident = { set: effEntry.set, collector_number: effEntry.collectorNumber };
      } else if (effEntry.set) {
        ident = { name: effEntry.name, set: effEntry.set };
      } else {
        ident = { name: effEntry.name };
      }
      primaryMissing.push({ entry: effEntry, ident });
    }
  }

  for (let i = 0; i < primaryMissing.length; i += 75) {
    const chunk = primaryMissing.slice(i, i + 75);
    await daFetchCollectionBatch(chunk.map(x => x.ident));
  }

  // Fallback: any entry whose specific (set, collector_number) wasn't found -> fetch default Scryfall printing by name!
  const fallbackNames = [];
  const seenFallback = new Set();
  for (const e of entries) {
    const lowName = e.name.toLowerCase();
    const manual = customPrints[lowName] || null;
    const effEntry = (manual && manual.set && manual.collectorNumber)
      ? { ...e, set: manual.set, collectorNumber: manual.collectorNumber }
      : e;
    const specificKey = daEntryCacheKey(effEntry);
    if (!daCardCache.has(specificKey) && !daCardCache.has(lowName) && !seenFallback.has(lowName)) {
      seenFallback.add(lowName);
      fallbackNames.push(e.name);
    }
  }

  for (let i = 0; i < fallbackNames.length; i += 75) {
    const chunk = fallbackNames.slice(i, i + 75);
    await daFetchCollectionBatch(chunk.map(name => ({ name })));
  }

  const notFound = [];
  const resolved = [];
  for (const e of entries) {
    const lowName = e.name.toLowerCase();
    const manual = customPrints[lowName] || null;
    const effEntry = (manual && manual.set && manual.collectorNumber)
      ? { ...e, set: manual.set, collectorNumber: manual.collectorNumber }
      : e;
    const found = daCardCache.get(daEntryCacheKey(effEntry)) || daCardCache.get(lowName) || null;
    if (found) {
      let cardObj = {
        ...found,
        qty: e.qty,
        isCommander: Boolean(e.isCommander),
        isCompanion: Boolean(e.isCompanion),
        isSideboard: Boolean(e.isSideboard),
        isWishlist: Boolean(e.isWishlist)
      };
      if (manual && manual.imageNormal) {
        cardObj = {
          ...cardObj,
          set: manual.set || cardObj.set,
          setName: manual.setName || cardObj.setName,
          collectorNumber: manual.collectorNumber || cardObj.collectorNumber,
          artist: manual.artist || cardObj.artist,
          imageNormal: manual.imageNormal,
          imageSmall: manual.imageSmall || manual.imageNormal,
          scryfallUri: manual.scryfallUri || cardObj.scryfallUri,
          isCustomArt: true
        };
      }
      resolved.push(cardObj);
    } else if (!notFound.includes(e.name)) {
      notFound.push(e.name);
    }
  }
  return { cards: resolved, notFound };
}

// ============================================================================
// Scryfall All-Prints Art Picker Fetcher (cached per card name)
// ============================================================================
const daPrintsCache = new Map();

export async function fetchCardPrintsFromScryfall(cardName, printsSearchUri = '') {
  const cleanName = String(cardName || '').trim();
  const key = cleanName.toLowerCase();
  if (!cleanName) return [];
  if (daPrintsCache.has(key)) return daPrintsCache.get(key);

  const url = printsSearchUri
    ? printsSearchUri
    : `https://api.scryfall.com/cards/search?order=released&q=${encodeURIComponent(`!"${cleanName}"`)}&unique=prints`;

  const resp = await fetch(url);
  if (!resp.ok) {
    throw new Error(`Scryfall Prints HTTP ${resp.status}`);
  }
  const json = await resp.json();
  const rawList = Array.isArray(json.data) ? json.data : [];

  const enOnly = rawList.filter(sc => sc && sc.lang === 'en');
  const source = enOnly.length ? enOnly : rawList;

  const prints = [];
  const seenSetNum = new Set();
  for (const sc of source) {
    const face0 = Array.isArray(sc.card_faces) && sc.card_faces[0] ? sc.card_faces[0] : null;
    const imgs = sc.image_uris || (face0 && face0.image_uris) || null;
    const imgNormal = imgs ? (imgs.normal || imgs.small || '') : '';
    if (!imgNormal) continue;
    const set = String(sc.set || '').toLowerCase();
    const num = String(sc.collector_number || '');
    const sig = `${set}:${num}`;
    if (seenSetNum.has(sig)) continue;
    seenSetNum.add(sig);
    prints.push({
      set,
      setName: sc.set_name || set.toUpperCase(),
      collectorNumber: num,
      artist: sc.artist || '',
      releasedAt: sc.released_at || '',
      imageNormal: imgNormal,
      imageSmall: imgs ? (imgs.small || imgs.normal || imgNormal) : imgNormal,
      scryfallUri: sc.scryfall_uri || ''
    });
    if (prints.length >= 60) break;
  }

  daPrintsCache.set(key, prints);
  return prints;
}

export async function loadDeckCardsForPage(deckKey, { force = false } = {}) {
  const clean = String(deckKey || '').trim();
  if (!clean) return null;
  const raw = getSavedDecklistText(clean);
  if (!raw.trim()) {
    daDeckCardsCache.delete(clean);
    return null;
  }
  const existing = daDeckCardsCache.get(clean);
  if (!force && existing && existing.rawHash === raw.trim() && (existing.loading || existing.cards.length)) {
    return existing;
  }

  const entries = parseDecklistText(raw);
  if (!entries.length) return null;

  const loadingEntry = { rawHash: raw.trim(), cards: existing ? existing.cards : [], notFound: [], loading: true, error: '' };
  daDeckCardsCache.set(clean, loadingEntry);

  try {
    const { cards, notFound } = await fetchDeckCardsFromScryfall(entries, { deckKey: clean });
    return setDeckCardsCacheEntry(clean, raw, cards, notFound);
  } catch (_) {
    const errEntry = {
      rawHash: raw.trim(),
      cards: existing ? existing.cards : [],
      notFound: [],
      loading: false,
      error: tr('Não foi possível carregar imagens/cartas do Scryfall agora.', 'Could not load cards/images from Scryfall right now.')
    };
    daDeckCardsCache.set(clean, errEntry);
    return errEntry;
  }
}

