import { tr } from './i18n.service.js';
import { parseDecklistText, normalizeCardLookupName } from '../lib/deck-analysis/decklist-parser.js';
import {
  OFFICIAL_GAME_CHANGERS_LIST,
  getGameChangerCategory
} from '../lib/deck-analysis/commander-brackets.data.js';
import {
  daDeckCardsCache,
  getSavedDecklistText,
  getDeckCardPrints,
  setDeckCardsCacheEntry
} from './decklist-storage.service.js';

const DA_SCRYFALL_COLLECTION = 'https://api.scryfall.com/cards/collection';
const daCardCache = new Map();
const daCanonicalChecked = new Set();

function daNormKey(name) {
  return normalizeCardLookupName(name).toLowerCase();
}

function daAlphaKey(name) {
  return daNormKey(name).replace(/[^a-z0-9]/g, '');
}

// ============================================================================
// Scryfall Batch Collection Fetcher (exact printing -> name -> flavor_name/fuzzy)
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
  const power = sc.power ?? (face0 ? face0.power : undefined);
  const toughness = sc.toughness ?? (face0 ? face0.toughness : undefined);
  const imgs = sc.image_uris || (face0 && face0.image_uris) || null;
  const flavorName = sc.flavor_name
    || (face0 && face0.flavor_name ? (face1 && face1.flavor_name ? `${face0.flavor_name} // ${face1.flavor_name}` : face0.flavor_name) : '')
    || '';
  const printedName = sc.printed_name
    || (face0 && face0.printed_name ? face0.printed_name : '')
    || '';
  return {
    name: sc.name || '',
    flavorName: normalizeCardLookupName(flavorName),
    printedName: normalizeCardLookupName(printedName),
    cmc: Number.isFinite(Number(sc.cmc)) ? Number(sc.cmc) : 0,
    manaCost,
    typeLine,
    backTypeLine,
    power: power !== undefined && power !== null ? String(power) : '',
    toughness: toughness !== undefined && toughness !== null ? String(toughness) : '',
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
    artCrop: imgs ? (imgs.art_crop || imgs.normal || imgs.small || '') : '',
    priceUsd: sc && sc.prices ? String(sc.prices.usd || sc.prices.usd_foil || '') : '',
    edhrecRank: Number.isFinite(Number(sc.edhrec_rank)) ? Number(sc.edhrec_rank) : 999999,
    scryfallUri: sc.scryfall_uri || ''
  };
}

function daEntryCacheKey(e) {
  const lowName = daNormKey(e.name);
  if (e.set && e.collectorNumber) return `print:${e.set.toLowerCase()}:${String(e.collectorNumber).toLowerCase()}`;
  if (e.set) return `set:${e.set.toLowerCase()}:${lowName}`;
  return lowName;
}

function daCacheScryfallCard(simple, extraLookupNames = []) {
  const lowName = daNormKey(simple.name);
  const lowFlavor = daNormKey(simple.flavorName);
  const lowPrinted = daNormKey(simple.printedName);

  if (simple.set && simple.collectorNumber) {
    daCardCache.set(`print:${simple.set}:${simple.collectorNumber.toLowerCase()}`, simple);
  }
  if (simple.set && lowName) {
    const setKey = `set:${simple.set}:${lowName}`;
    if (!daCardCache.has(setKey)) daCardCache.set(setKey, simple);
  }
  if (lowName) {
    const prevCanon = daCardCache.get(lowName);
    // Prefer canonical non-flavor printing for generic canonical name lookups
    if (!prevCanon || (!simple.flavorName && prevCanon.flavorName)) {
      daCardCache.set(lowName, simple);
    }
    if (!simple.flavorName) {
      daCardCache.set(`canon:${lowName}`, simple);
    }
  }
  if (simple.name && simple.name.includes(' // ')) {
    const front = daNormKey(simple.name.split(' // ')[0]);
    if (front) {
      const prevFront = daCardCache.get(front);
      if (!prevFront || (!simple.flavorName && prevFront.flavorName)) {
        daCardCache.set(front, simple);
      }
    }
    if (simple.set && front) {
      const frontSetKey = `set:${simple.set}:${front}`;
      if (!daCardCache.has(frontSetKey)) daCardCache.set(frontSetKey, simple);
    }
  }
  if (lowFlavor) {
    const prevFlavor = daCardCache.get(`flavor:${lowFlavor}`);
    if (!prevFlavor || !prevFlavor.flavorName) {
      daCardCache.set(`flavor:${lowFlavor}`, simple);
    }
    const prevDirect = daCardCache.get(lowFlavor);
    if (!prevDirect || !prevDirect.flavorName) {
      daCardCache.set(lowFlavor, simple);
    }
    if (simple.set) {
      daCardCache.set(`set:${simple.set}:${lowFlavor}`, simple);
    }
    if (simple.flavorName.includes(' // ')) {
      const frontFl = daNormKey(simple.flavorName.split(' // ')[0]);
      if (frontFl) {
        if (!daCardCache.has(`flavor:${frontFl}`)) daCardCache.set(`flavor:${frontFl}`, simple);
        if (!daCardCache.has(frontFl)) daCardCache.set(frontFl, simple);
      }
    }
  }
  if (lowPrinted && lowPrinted !== lowName && !daCardCache.has(lowPrinted)) {
    daCardCache.set(lowPrinted, simple);
  }
  for (const extra of (Array.isArray(extraLookupNames) ? extraLookupNames : [])) {
    const ek = daNormKey(extra);
    if (!ek) continue;
    if (!daCardCache.has(ek)) daCardCache.set(ek, simple);
    if (simple.flavorName && ek === lowFlavor) {
      daCardCache.set(`flavor:${ek}`, simple);
    }
  }
}

async function daResolveMissingEntryFallback(entry) {
  const normName = normalizeCardLookupName(entry && entry.name);
  if (!normName || normName.length < 2) return null;
  const targetLow = normName.toLowerCase();
  const targetAlpha = daAlphaKey(normName);
  const safeQ = normName.replace(/"/g, '\\"');
  const wantedSet = String((entry && entry.set) || '').toLowerCase();

  // 1) Universes Beyond / Secret Lair / Godzilla / Marvel / LOTR flavor_name lookup (preserves alternate-art print!)
  try {
    const flUrl = `https://api.scryfall.com/cards/search?unique=prints&q=${encodeURIComponent(`is:flavorname "${safeQ}"`)}`;
    const resp = await fetch(flUrl);
    if (resp.ok) {
      const json = await resp.json();
      const list = Array.isArray(json.data) ? json.data : [];
      const exactMatches = list.filter(sc => {
        const face0 = Array.isArray(sc.card_faces) && sc.card_faces[0] ? sc.card_faces[0] : null;
        const fls = [sc.flavor_name, face0 && face0.flavor_name].filter(Boolean);
        return fls.some(f => daNormKey(f) === targetLow || daAlphaKey(f) === targetAlpha);
      });
      const pool = exactMatches.length ? exactMatches : (list.length === 1 ? list : []);
      if (pool.length) {
        const picked = (wantedSet && pool.find(sc => String(sc.set || '').toLowerCase() === wantedSet))
          || pool.find(sc => sc.lang === 'en')
          || pool[0];
        if (picked) {
          const simple = daSimplifyScryfallCard(picked);
          daCacheScryfallCard(simple, [normName]);
          if (simple.flavorName) {
            daCardCache.set(`flavor:${targetLow}`, simple);
            daCardCache.set(targetLow, simple);
          }
          return simple;
        }
      }
    }
  } catch (_) {}

  // 2) Fuzzy canonical lookup (handles slight punctuation/apostrophe/DFC front-face variations)
  try {
    const fuzzyUrl = `https://api.scryfall.com/cards/named?fuzzy=${encodeURIComponent(normName)}${wantedSet ? `&set=${encodeURIComponent(wantedSet)}` : ''}`;
    const resp = await fetch(fuzzyUrl);
    if (resp.ok) {
      const sc = await resp.json();
      if (sc && sc.object === 'card' && sc.name) {
        const simple = daSimplifyScryfallCard(sc);
        daCacheScryfallCard(simple, [normName]);
        return simple;
      }
    }
  } catch (_) {}

  // 3) Localized / printed_name exact lookup (e.g. Portuguese card names from LigaMagic)
  try {
    const locUrl = `https://api.scryfall.com/cards/search?unique=prints&q=${encodeURIComponent(`!"${safeQ}" lang:any`)}`;
    const resp = await fetch(locUrl);
    if (resp.ok) {
      const json = await resp.json();
      const list = Array.isArray(json.data) ? json.data : [];
      const exactLoc = list.find(sc => {
        const face0 = Array.isArray(sc.card_faces) && sc.card_faces[0] ? sc.card_faces[0] : null;
        const candidates = [sc.printed_name, sc.flavor_name, sc.name, face0 && face0.printed_name, face0 && face0.flavor_name, face0 && face0.name].filter(Boolean);
        return candidates.some(c => daNormKey(c) === targetLow || daAlphaKey(c) === targetAlpha);
      });
      if (exactLoc) {
        const simple = daSimplifyScryfallCard(exactLoc);
        daCacheScryfallCard(simple, [normName]);
        return simple;
      }
    }
  } catch (_) {}

  return null;
}

async function daResolveCanonicalNonFlavorPrint(cardName) {
  const normName = normalizeCardLookupName(cardName);
  const lowName = normName.toLowerCase();
  if (!lowName || daCanonicalChecked.has(lowName)) return daCardCache.get(`canon:${lowName}`) || null;
  daCanonicalChecked.add(lowName);
  const safeQ = normName.replace(/"/g, '\\"');
  try {
    const url = `https://api.scryfall.com/cards/search?order=released&unique=prints&q=${encodeURIComponent(`!"${safeQ}" -is:flavorname`)}`;
    const resp = await fetch(url);
    if (resp.ok) {
      const json = await resp.json();
      const list = Array.isArray(json.data) ? json.data : [];
      const nonFlavor = list.filter(sc => !sc.flavor_name);
      const picked = nonFlavor.find(sc => sc.lang === 'en') || nonFlavor[0] || null;
      if (picked) {
        const simple = daSimplifyScryfallCard(picked);
        daCacheScryfallCard(simple);
        return simple;
      }
    }
  } catch (_) {}
  return null;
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
    const lowName = daNormKey(e.name);
    const manual = customPrints[lowName] || null;
    const effEntry = (manual && manual.set && manual.collectorNumber)
      ? { ...e, set: manual.set, collectorNumber: manual.collectorNumber }
      : e;
    const cacheKey = daEntryCacheKey(effEntry);
    if (!daCardCache.has(cacheKey) && !daCardCache.has(`flavor:${lowName}`) && !seenReqKeys.has(cacheKey)) {
      seenReqKeys.add(cacheKey);
      let ident;
      if (effEntry.set && effEntry.collectorNumber) {
        ident = { set: effEntry.set, collector_number: effEntry.collectorNumber };
      } else if (effEntry.set) {
        ident = { name: normalizeCardLookupName(effEntry.name), set: effEntry.set };
      } else {
        ident = { name: normalizeCardLookupName(effEntry.name) };
      }
      primaryMissing.push({ entry: effEntry, ident });
    }
  }

  for (let i = 0; i < primaryMissing.length; i += 75) {
    const chunk = primaryMissing.slice(i, i + 75);
    await daFetchCollectionBatch(chunk.map(x => x.ident));
  }

  // Fallback 1: any entry whose specific (set, collector_number) wasn't found -> fetch default Scryfall printing by canonical name
  const fallbackNames = [];
  const seenFallback = new Set();
  for (const e of entries) {
    const lowName = daNormKey(e.name);
    const manual = customPrints[lowName] || null;
    const effEntry = (manual && manual.set && manual.collectorNumber)
      ? { ...e, set: manual.set, collectorNumber: manual.collectorNumber }
      : e;
    const specificKey = daEntryCacheKey(effEntry);
    if (!daCardCache.has(specificKey) && !daCardCache.has(`flavor:${lowName}`) && !daCardCache.has(lowName) && !seenFallback.has(lowName)) {
      seenFallback.add(lowName);
      fallbackNames.push(normalizeCardLookupName(e.name));
    }
  }

  for (let i = 0; i < fallbackNames.length; i += 75) {
    const chunk = fallbackNames.slice(i, i + 75);
    await daFetchCollectionBatch(chunk.map(name => ({ name })));
  }

  // Fallback 2: Universes Beyond flavor_name (Marvel, LOTR, Godzilla, Secret Lair), fuzzy punctuation & localized names
  const deepMissing = [];
  const seenDeep = new Set();
  for (const e of entries) {
    const lowName = daNormKey(e.name);
    const manual = customPrints[lowName] || null;
    const effEntry = (manual && manual.set && manual.collectorNumber)
      ? { ...e, set: manual.set, collectorNumber: manual.collectorNumber }
      : e;
    const specificKey = daEntryCacheKey(effEntry);
    if (!daCardCache.has(specificKey) && !daCardCache.has(`flavor:${lowName}`) && !daCardCache.has(lowName) && !seenDeep.has(lowName)) {
      seenDeep.add(lowName);
      deepMissing.push(effEntry);
    }
  }

  const MAX_DEEP_LOOKUPS = 30;
  const deepSlice = deepMissing.slice(0, MAX_DEEP_LOOKUPS);
  for (let i = 0; i < deepSlice.length; i += 3) {
    const batch = deepSlice.slice(i, i + 3);
    await Promise.all(batch.map(item => daResolveMissingEntryFallback(item)));
    if (i + 3 < deepSlice.length) {
      await new Promise(resolve => setTimeout(resolve, 65));
    }
  }

  // Fallback 3: If player typed a canonical card name (no set/collector_number) and Scryfall's
  // newest default printing happened to be a Universes Beyond flavor_name reskin (e.g. Marvel),
  // fetch the canonical non-flavor Magic printing so "Containment Construct" shows Kamigawa art
  // while "Awesome Android" keeps its Marvel art!
  const canonicalUpgradeNames = [];
  const seenCanonUpgrade = new Set();
  for (const e of entries) {
    const lowName = daNormKey(e.name);
    const manual = customPrints[lowName] || null;
    if ((e.set && e.collectorNumber) || (manual && manual.set && manual.collectorNumber)) continue;
    const cached = daCardCache.get(lowName);
    if (cached && cached.flavorName && daNormKey(cached.name) === lowName && !daCanonicalChecked.has(lowName) && !seenCanonUpgrade.has(lowName)) {
      seenCanonUpgrade.add(lowName);
      canonicalUpgradeNames.push(cached.name);
    }
  }
  for (let i = 0; i < canonicalUpgradeNames.length; i += 3) {
    const batch = canonicalUpgradeNames.slice(i, i + 3);
    await Promise.all(batch.map(name => daResolveCanonicalNonFlavorPrint(name)));
    if (i + 3 < canonicalUpgradeNames.length) {
      await new Promise(resolve => setTimeout(resolve, 65));
    }
  }

  const notFound = [];
  const resolved = [];
  for (const e of entries) {
    const lowName = daNormKey(e.name);
    const manual = customPrints[lowName] || null;
    const effEntry = (manual && manual.set && manual.collectorNumber)
      ? { ...e, set: manual.set, collectorNumber: manual.collectorNumber }
      : e;
    const hasExactPrint = Boolean(effEntry.set && effEntry.collectorNumber);
    const found = (hasExactPrint ? daCardCache.get(daEntryCacheKey(effEntry)) : null)
      || daCardCache.get(`flavor:${lowName}`)
      || (!effEntry.set ? daCardCache.get(`canon:${lowName}`) : null)
      || daCardCache.get(daEntryCacheKey(effEntry))
      || daCardCache.get(lowName)
      || null;
    if (found) {
      const manualCanon = manual || customPrints[daNormKey(found.name)] || null;
      let cardObj = {
        ...found,
        inputName: normalizeCardLookupName(e.name),
        qty: e.qty,
        isCommander: Boolean(e.isCommander),
        isCompanion: Boolean(e.isCompanion),
        isSideboard: Boolean(e.isSideboard),
        isWishlist: Boolean(e.isWishlist)
      };
      if (manualCanon && manualCanon.imageNormal) {
        cardObj = {
          ...cardObj,
          set: manualCanon.set || cardObj.set,
          setName: manualCanon.setName || cardObj.setName,
          collectorNumber: manualCanon.collectorNumber || cardObj.collectorNumber,
          artist: manualCanon.artist || cardObj.artist,
          imageNormal: manualCanon.imageNormal,
          imageSmall: manualCanon.imageSmall || manualCanon.imageNormal,
          scryfallUri: manualCanon.scryfallUri || cardObj.scryfallUri,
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
// Scryfall All-Prints Art Picker Fetcher (with Scryfall filters + pagination!)
// ============================================================================
const daPrintsCache = new Map();
let daScryfallSetsCache = null;
let daScryfallSetsPromise = null;

async function ensureScryfallSetsLookup() {
  if (Array.isArray(daScryfallSetsCache)) return daScryfallSetsCache;
  if (daScryfallSetsPromise) return daScryfallSetsPromise;
  daScryfallSetsPromise = fetch('https://api.scryfall.com/sets')
    .then(r => (r.ok ? r.json() : null))
    .then(j => {
      const list = Array.isArray(j && j.data) ? j.data : [];
      daScryfallSetsCache = list.map(s => ({
        code: String(s.code || '').toLowerCase(),
        name: String(s.name || '').toLowerCase()
      })).filter(s => s.code && s.name);
      daScryfallSetsPromise = null;
      return daScryfallSetsCache;
    })
    .catch(() => {
      daScryfallSetsPromise = null;
      return [];
    });
  return daScryfallSetsPromise;
}

const ART_STYLE_FILTER_MAP = Object.freeze({
  fullart: 'is:fullart',
  borderless: 'is:borderless',
  retro: 'frame:old',
  showcase: 'is:showcase',
  sld: 'e:sld'
});

async function buildPrintsFilterClause(rawQuery) {
  const q = String(rawQuery || '').trim();
  if (!q) return '';
  // Raw Scryfall syntax (e.g. e:neo, s:sld, a:"John Avon", year:2024, is:fullart, cn:296)
  if (q.includes(':')) return q;
  // Collector number (e.g. #296 or 296)
  const cnMatch = q.match(/^#?(\d+[a-z]?)$/i);
  if (cnMatch) return `cn:${cnMatch[1]}`;
  // Lookup against official Scryfall sets (exact set code OR partial set name like "Kamigawa", "Unstable", "Secret Lair")
  const low = q.toLowerCase();
  const sets = await ensureScryfallSetsLookup();
  const exactCode = sets.find(s => s.code === low);
  if (exactCode) return `e:${exactCode.code}`;
  if (/^[a-z0-9]{3,5}$/i.test(q) && !sets.length) {
    return `e:${low}`;
  }
  const nameMatches = sets.filter(s => s.name.includes(low)).slice(0, 12);
  if (nameMatches.length === 1) return `e:${nameMatches[0].code}`;
  if (nameMatches.length > 1) return `(${nameMatches.map(s => `e:${s.code}`).join(' or ')})`;
  // Fallback: artist search (e.g. "John Avon", "Rebecca Guay")
  const safe = q.replace(/"/g, '\\"');
  return `a:"${safe}"`;
}

function simplifyPrintList(rawList) {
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
      artCrop: imgs ? (imgs.art_crop || imgNormal) : imgNormal,
      scryfallUri: sc.scryfall_uri || ''
    });
  }
  return prints;
}

export async function fetchCardPrintsFromScryfall(cardName, opts = {}) {
  const cleanName = String(cardName || '').trim();
  const options = typeof opts === 'string' ? { printsSearchUri: opts } : (opts || {});
  const rawQuery = String(options.query || '').trim();
  const styleKey = String(options.styleFilter || '').trim().toLowerCase();
  const nextPageUrl = String(options.nextPageUrl || '').trim();
  if (!cleanName && !nextPageUrl) {
    return { prints: [], totalCards: 0, hasMore: false, nextPageUrl: '' };
  }

  let url = nextPageUrl;
  let cacheKey = '';
  if (!url) {
    const parts = [`!"${cleanName.replace(/"/g, '\\"')}"`];
    if (styleKey && ART_STYLE_FILTER_MAP[styleKey]) {
      parts.push(ART_STYLE_FILTER_MAP[styleKey]);
    }
    if (rawQuery) {
      const clause = await buildPrintsFilterClause(rawQuery);
      if (clause) parts.push(clause);
    }
    const fullQ = parts.join(' ');
    cacheKey = fullQ.toLowerCase();
    if (daPrintsCache.has(cacheKey)) {
      return daPrintsCache.get(cacheKey);
    }
    url = `https://api.scryfall.com/cards/search?order=released&unique=prints&q=${encodeURIComponent(fullQ)}`;
  }

  const resp = await fetch(url);
  if (resp.status === 404) {
    const empty = { prints: [], totalCards: 0, hasMore: false, nextPageUrl: '' };
    if (cacheKey) daPrintsCache.set(cacheKey, empty);
    return empty;
  }
  if (!resp.ok) {
    throw new Error(`Scryfall Prints HTTP ${resp.status}`);
  }
  const json = await resp.json();
  const rawList = Array.isArray(json.data) ? json.data : [];
  const prints = simplifyPrintList(rawList);
  const result = {
    prints,
    totalCards: Number(json.total_cards) || prints.length,
    hasMore: Boolean(json.has_more && json.next_page),
    nextPageUrl: (json.has_more && typeof json.next_page === 'string') ? json.next_page : ''
  };
  if (cacheKey) daPrintsCache.set(cacheKey, result);
  return result;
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

  const prevCards = existing && Array.isArray(existing.cards) ? existing.cards : [];
  const prevNotFound = existing && Array.isArray(existing.notFound) ? existing.notFound : [];
  const loadingEntry = { rawHash: raw.trim(), cards: prevCards, notFound: prevNotFound, loading: true, error: '' };
  daDeckCardsCache.set(clean, loadingEntry);

  try {
    const { cards, notFound } = await fetchDeckCardsFromScryfall(entries, { deckKey: clean });
    return setDeckCardsCacheEntry(clean, raw, cards, notFound);
  } catch (_) {
    const errEntry = {
      rawHash: raw.trim(),
      cards: prevCards,
      notFound: prevNotFound,
      loading: false,
      // Never lock out already-loaded card images on a transient Scryfall error
      error: prevCards.length ? '' : tr('Não foi possível carregar imagens/cartas do Scryfall agora.', 'Could not load cards/images from Scryfall right now.')
    };
    daDeckCardsCache.set(clean, errEntry);
    return errEntry;
  }
}

const SCRYFALL_BUILDER_FORMAT_MAP = {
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

export function cacheScryfallSimpleCard(simple) {
  if (simple && simple.name) daCacheScryfallCard(simple);
}

/**
 * Searches Scryfall for the in-app Deck Builder, optionally enforcing format
 * legality and commander color identity directly in the Scryfall query.
 */
export async function searchScryfallCardsForBuilder(rawQuery, { allowedColors = null, formatKey = 'commander', strictRules = true, limit = 16, includeFlavorPrints = false } = {}) {
  const q = String(rawQuery || '').trim();
  if (!q) return [];

  const wrappedQ = /\bor\b/i.test(q) ? `(${q})` : q;
  const parts = [wrappedQ];
  if (strictRules) {
    const scryFmt = SCRYFALL_BUILDER_FORMAT_MAP[formatKey] || '';
    if (scryFmt && !/\b(?:f|format|legal):/i.test(q)) {
      parts.push(`f:${scryFmt}`);
    }
    if (Array.isArray(allowedColors) && !/\b(?:id|ci|identity)[<:=]/i.test(q)) {
      const ciStr = allowedColors.length ? allowedColors.join('').toLowerCase() : 'c';
      parts.push(`id<=${ciStr}`);
    }
  }
  const fullQ = parts.join(' ');
  const url = `https://api.scryfall.com/cards/search?order=edhrec&q=${encodeURIComponent(fullQ)}`;

  const fetchList = async (targetUrl) => {
    const r = await fetch(targetUrl);
    if (r.status === 404) return [];
    if (!r.ok) throw new Error(`Scryfall Search HTTP ${r.status}`);
    const j = await r.json();
    return Array.isArray(j.data) ? j.data : [];
  };

  let flavorList = [];
  let mainList = [];
  if (includeFlavorPrints) {
    const cleanFlavorQ = q.replace(/\bis:commander\b/gi, '').trim();
    const isCmd = /\bis:commander\b/i.test(q);
    const flQuery = cleanFlavorQ ? `is:flavorname ${isCmd ? 'is:commander ' : ''}${cleanFlavorQ}` : '';
    const [flRes, mnRes] = await Promise.all([
      flQuery ? fetchList(`https://api.scryfall.com/cards/search?unique=prints&q=${encodeURIComponent(flQuery)}`).catch(() => []) : Promise.resolve([]),
      fetchList(url).catch(() => [])
    ]);
    flavorList = flRes;
    mainList = mnRes;
  } else {
    mainList = await fetchList(url);
  }

  const results = [];
  const seenKeys = new Set();
  const pushCard = (sc) => {
    const simple = daSimplifyScryfallCard(sc);
    if (!simple.name) return;
    const dedupeKey = simple.flavorName
      ? `fl:${simple.flavorName.toLowerCase()}`
      : `nm:${simple.name.toLowerCase()}`;
    if (seenKeys.has(dedupeKey)) return;
    seenKeys.add(dedupeKey);
    daCacheScryfallCard(simple);
    results.push(simple);
  };

  for (const sc of flavorList) {
    if (results.length >= limit) break;
    const simple = daSimplifyScryfallCard(sc);
    if (!simple.name || !simple.flavorName) continue;
    const dedupeKey = `fl:${simple.flavorName.toLowerCase()}`;
    if (seenKeys.has(dedupeKey)) continue;
    seenKeys.add(dedupeKey);
    daCacheScryfallCard(simple);
    results.push(simple);
  }
  for (const sc of mainList) {
    if (results.length >= limit) break;
    pushCard(sc);
  }
  return results;
}

const daPaginatedSearchCache = new Map(); // fullQ + order + scryPage -> { cards, totalCards, hasMore }

/**
 * Paginated Scryfall search for the Bancada Card Browser (15 cards per UI page,
 * fetching Scryfall's 175-card API pages lazily & caching them for instant Prev/Next).
 */
export async function searchScryfallCardsPaginated(rawQuery, {
  allowedColors = null,
  formatKey = 'commander',
  strictRules = true,
  page = 1,
  pageSize = 15,
  order = 'edhrec',
  extraFilter = ''
} = {}) {
  const q = String(rawQuery || '').trim();
  if (!q) {
    return { cards: [], totalCards: 0, page: 1, totalPages: 1, startIdx: 0, endIdx: 0, hasPrev: false, hasNext: false, fullQuery: '', scryfallWebUrl: '' };
  }

  const wrappedQ = /\bor\b/i.test(q) ? `(${q})` : q;
  const parts = [wrappedQ];
  if (extraFilter && String(extraFilter).trim()) parts.push(String(extraFilter).trim());
  if (strictRules) {
    const scryFmt = SCRYFALL_BUILDER_FORMAT_MAP[formatKey] || '';
    if (scryFmt && !/\b(?:f|format|legal):/i.test(q)) {
      parts.push(`f:${scryFmt}`);
    }
    if (Array.isArray(allowedColors) && !/\b(?:id|ci|identity)[<:=]/i.test(q)) {
      const ciStr = allowedColors.length ? allowedColors.join('').toLowerCase() : 'c';
      parts.push(`id<=${ciStr}`);
    }
  }
  const fullQ = parts.join(' ');
  const safeOrder = ['edhrec', 'cmc', 'usd', 'name', 'released'].includes(order) ? order : 'edhrec';
  const safePage = Math.max(1, Math.floor(Number(page) || 1));
  const safeSize = Math.max(6, Math.min(30, Math.floor(Number(pageSize) || 15)));
  const globalStart = (safePage - 1) * safeSize;
  const scryPage = Math.floor(globalStart / 175) + 1;
  const localStart = globalStart % 175;
  const cacheKey = `${safeOrder}::${scryPage}::${fullQ.toLowerCase()}`;

  let pageData = daPaginatedSearchCache.get(cacheKey);
  if (!pageData) {
    const url = `https://api.scryfall.com/cards/search?order=${encodeURIComponent(safeOrder)}&page=${scryPage}&q=${encodeURIComponent(fullQ)}`;
    const resp = await fetch(url);
    if (resp.status === 404) {
      pageData = { cards: [], totalCards: 0, hasMore: false };
    } else if (!resp.ok) {
      throw new Error(`Scryfall Search HTTP ${resp.status}`);
    } else {
      const json = await resp.json();
      const rawList = Array.isArray(json.data) ? json.data : [];
      const simplified = [];
      for (const sc of rawList) {
        const simple = daSimplifyScryfallCard(sc);
        if (!simple.name) continue;
        daCacheScryfallCard(simple);
        simplified.push(simple);
      }
      pageData = {
        cards: simplified,
        totalCards: Number(json.total_cards) || simplified.length,
        hasMore: Boolean(json.has_more)
      };
    }
    daPaginatedSearchCache.set(cacheKey, pageData);
  }

  // If slice straddles Scryfall API page boundary (rare), fetch next API page too
  let slice = pageData.cards.slice(localStart, localStart + safeSize);
  if (slice.length < safeSize && pageData.hasMore && localStart + safeSize > pageData.cards.length) {
    const nextKey = `${safeOrder}::${scryPage + 1}::${fullQ.toLowerCase()}`;
    let nextData = daPaginatedSearchCache.get(nextKey);
    if (!nextData) {
      try {
        const resp2 = await fetch(`https://api.scryfall.com/cards/search?order=${encodeURIComponent(safeOrder)}&page=${scryPage + 1}&q=${encodeURIComponent(fullQ)}`);
        if (resp2.ok) {
          const json2 = await resp2.json();
          const raw2 = Array.isArray(json2.data) ? json2.data : [];
          const simp2 = [];
          for (const sc of raw2) {
            const simple = daSimplifyScryfallCard(sc);
            if (!simple.name) continue;
            daCacheScryfallCard(simple);
            simp2.push(simple);
          }
          nextData = { cards: simp2, totalCards: Number(json2.total_cards) || pageData.totalCards, hasMore: Boolean(json2.has_more) };
          daPaginatedSearchCache.set(nextKey, nextData);
        }
      } catch (_) {}
    }
    if (nextData && nextData.cards.length) {
      slice = slice.concat(nextData.cards.slice(0, safeSize - slice.length));
    }
  }

  const totalCards = pageData.totalCards || 0;
  const totalPages = Math.max(1, Math.ceil(totalCards / safeSize));
  const clampedPage = Math.min(safePage, totalPages);
  const startIdx = totalCards ? (globalStart + 1) : 0;
  const endIdx = totalCards ? Math.min(totalCards, globalStart + slice.length) : 0;

  return {
    cards: slice,
    totalCards,
    page: clampedPage,
    totalPages,
    startIdx,
    endIdx,
    hasPrev: clampedPage > 1,
    hasNext: clampedPage < totalPages,
    fullQuery: fullQ,
    scryfallWebUrl: `https://scryfall.com/search?q=${encodeURIComponent(fullQ)}&order=${encodeURIComponent(safeOrder)}`
  };
}

// ============================================================================
// Commander Preview Fetcher (for existing Commander decks without a decklist)
// Loads commander Scryfall data (typeLine, oracleText, keywords, cmc, art) so
// Bancada 2.0 immediately suggests dynamic commander-specific themes!
// ============================================================================
const daCommanderPreviewCache = new Map(); // deckKey -> { sig, cards, loading }

export function getCommanderPreviewCards(deckKey) {
  const clean = String(deckKey || '').trim();
  const entry = clean ? daCommanderPreviewCache.get(clean) : null;
  return (entry && Array.isArray(entry.cards)) ? entry.cards : [];
}

export function isCommanderPreviewLoading(deckKey) {
  const clean = String(deckKey || '').trim();
  const entry = clean ? daCommanderPreviewCache.get(clean) : null;
  return Boolean(entry && entry.loading);
}

export async function loadCommanderPreviewCards(deckKey, cmdNames = []) {
  const clean = String(deckKey || '').trim();
  const names = (Array.isArray(cmdNames) ? cmdNames : [])
    .map(n => normalizeCardLookupName(n))
    .filter(n => n.length >= 2);
  if (!clean || !names.length) return [];

  const sig = names.map(n => n.toLowerCase()).join('::');
  const existing = daCommanderPreviewCache.get(clean);
  if (existing && existing.sig === sig && (existing.loading || existing.cards.length)) {
    return existing.cards;
  }

  daCommanderPreviewCache.set(clean, { sig, cards: existing ? existing.cards : [], loading: true });
  try {
    const entries = names.map(name => ({
      qty: 1,
      name,
      set: '',
      collectorNumber: '',
      isCommander: true,
      isCompanion: false,
      isSideboard: false,
      isWishlist: false
    }));
    const { cards } = await fetchDeckCardsFromScryfall(entries, { deckKey: clean });
    const resolved = (Array.isArray(cards) ? cards : []).map(c => ({ ...c, isCommander: true, qty: 1 }));
    daCommanderPreviewCache.set(clean, { sig, cards: resolved, loading: false });
    return resolved;
  } catch (_) {
    daCommanderPreviewCache.set(clean, { sig, cards: [], loading: false });
    return [];
  }
}

// ============================================================================
// Official 59 Game Changers Catalog Fetcher (1 single batch POST /cards/collection)
// Filters instantly (0ms) by commander color identity, category, MV, type & sort!
// ============================================================================
let daOfficialGcCardsCache = null;
let daOfficialGcFetchPromise = null;

async function ensureOfficialGameChangersCatalog() {
  if (Array.isArray(daOfficialGcCardsCache) && daOfficialGcCardsCache.length >= Math.floor(OFFICIAL_GAME_CHANGERS_LIST.length * 0.8)) {
    return daOfficialGcCardsCache;
  }
  if (daOfficialGcFetchPromise) return daOfficialGcFetchPromise;

  daOfficialGcFetchPromise = (async () => {
    const missingIdents = [];
    for (const entry of OFFICIAL_GAME_CHANGERS_LIST) {
      const fullKey = daNormKey(entry.name);
      const frontName = entry.name.includes(' // ') ? entry.name.split(' // ')[0].trim() : entry.name;
      const frontKey = daNormKey(frontName);
      if (!daCardCache.has(fullKey) && !daCardCache.has(frontKey)) {
        missingIdents.push({ name: frontName });
      }
    }

    // daFetchCollectionBatch populates daCardCache directly (and returns not_found!)
    for (let i = 0; i < missingIdents.length; i += 75) {
      await daFetchCollectionBatch(missingIdents.slice(i, i + 75));
    }

    const ordered = [];
    for (const entry of OFFICIAL_GAME_CHANGERS_LIST) {
      const fullKey = daNormKey(entry.name);
      const frontKey = entry.name.includes(' // ') ? daNormKey(entry.name.split(' // ')[0]) : fullKey;
      let found = daCardCache.get(`canon:${fullKey}`) || daCardCache.get(fullKey) || daCardCache.get(`canon:${frontKey}`) || daCardCache.get(frontKey) || null;
      if (!found) {
        try {
          const fb = await daResolveMissingEntryFallback({ name: entry.name });
          if (fb && fb.name) found = fb;
        } catch (_) {}
      }
      if (found) {
        ordered.push({ ...found, gcCategory: entry.category });
      }
    }

    if (ordered.length >= Math.floor(OFFICIAL_GAME_CHANGERS_LIST.length * 0.8)) {
      daOfficialGcCardsCache = ordered;
    }
    daOfficialGcFetchPromise = null;
    return ordered;
  })().catch(err => {
    daOfficialGcFetchPromise = null;
    throw err;
  });

  return daOfficialGcFetchPromise;
}

export async function searchOfficialGameChangersPaginated({
  allowedColors = null,
  strictRules = true,
  gcCategory = 'all',
  query = '',
  mvFilter = '',
  typeFilter = '',
  order = 'edhrec',
  page = 1,
  pageSize = 15
} = {}) {
  const catalog = await ensureOfficialGameChangersCatalog();
  const safePage = Math.max(1, Math.floor(Number(page) || 1));
  const safeSize = Math.max(6, Math.min(30, Math.floor(Number(pageSize) || 15)));
  const colorAllowed = (strictRules && Array.isArray(allowedColors))
    ? new Set(allowedColors.map(c => String(c || '').toUpperCase()))
    : null;

  const colorLegal = colorAllowed
    ? catalog.filter(c => {
        const ci = Array.isArray(c.colorIdentity) ? c.colorIdentity : [];
        return ci.every(col => colorAllowed.has(String(col || '').toUpperCase()));
      })
    : catalog.slice();

  const categoryCounts = { all: colorLegal.length, disruption: 0, tutors: 0, resource: 0, fast_mana: 0, combo: 0 };
  for (const c of colorLegal) {
    if (c.gcCategory && Object.prototype.hasOwnProperty.call(categoryCounts, c.gcCategory)) {
      categoryCounts[c.gcCategory] += 1;
    }
  }

  let filtered = (gcCategory && gcCategory !== 'all')
    ? colorLegal.filter(c => c.gcCategory === gcCategory)
    : colorLegal.slice();

  if (mvFilter === '0-2') filtered = filtered.filter(c => (Number(c.cmc) || 0) <= 2);
  else if (mvFilter === '3-4') filtered = filtered.filter(c => (Number(c.cmc) || 0) >= 3 && (Number(c.cmc) || 0) <= 4);
  else if (mvFilter === '5+') filtered = filtered.filter(c => (Number(c.cmc) || 0) >= 5);

  if (typeFilter) {
    const tf = String(typeFilter).toLowerCase();
    filtered = filtered.filter(c => `${c.typeLine || ''} ${c.backTypeLine || ''}`.toLowerCase().includes(tf));
  }

  const cleanedQ = String(query || '')
    .replace(/\bis:(?:gamechanger|gc)\b/gi, '')
    .trim()
    .toLowerCase();
  if (cleanedQ) {
    const terms = cleanedQ.split(/\s+/).filter(Boolean);
    filtered = filtered.filter(c => {
      const hay = `${c.name || ''} ${c.typeLine || ''} ${c.oracleText || ''} ${c.gcCategory || ''}`.toLowerCase();
      return terms.every(t => hay.includes(t));
    });
  }

  const safeOrder = ['edhrec', 'cmc', 'usd', 'name'].includes(order) ? order : 'edhrec';
  filtered.sort((a, b) => {
    if (safeOrder === 'cmc') return (Number(a.cmc) - Number(b.cmc)) || a.name.localeCompare(b.name);
    if (safeOrder === 'usd') {
      const pa = Number(a.priceUsd) || 999999;
      const pb = Number(b.priceUsd) || 999999;
      return (pa - pb) || a.name.localeCompare(b.name);
    }
    if (safeOrder === 'name') return a.name.localeCompare(b.name);
    return (Number(a.edhrecRank || 999999) - Number(b.edhrecRank || 999999)) || a.name.localeCompare(b.name);
  });

  const totalCards = filtered.length;
  const totalPages = Math.max(1, Math.ceil(totalCards / safeSize));
  const clampedPage = Math.min(safePage, totalPages);
  const startOffset = (clampedPage - 1) * safeSize;
  const slice = filtered.slice(startOffset, startOffset + safeSize);
  const startIdx = totalCards ? (startOffset + 1) : 0;
  const endIdx = totalCards ? Math.min(totalCards, startOffset + slice.length) : 0;
  const scryQ = `is:gamechanger f:commander${colorAllowed ? ` id<=${colorAllowed.size ? Array.from(colorAllowed).join('') : 'c'}` : ''}`;

  return {
    cards: slice,
    totalCards,
    page: clampedPage,
    totalPages,
    startIdx,
    endIdx,
    hasPrev: clampedPage > 1,
    hasNext: clampedPage < totalPages,
    categoryCounts,
    fullQuery: scryQ,
    scryfallWebUrl: `https://scryfall.com/search?q=${encodeURIComponent(scryQ)}&order=${encodeURIComponent(safeOrder)}`
  };
}



