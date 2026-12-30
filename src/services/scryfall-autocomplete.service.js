/**
 * Lightweight client-side Scryfall API client for Bilio.
 * Fetches autocomplete card suggestions and high-resolution `art_crop` artwork
 * with in-memory caching and safe offline fallbacks.
 */

const SF_API_BASE = 'https://api.scryfall.com';
const sfArtCache = new Map();
const sfSuggestCache = new Map();

function sfExtractArtCrop(cardObj) {
  if (!cardObj || typeof cardObj !== 'object') return '';
  if (cardObj.image_uris && typeof cardObj.image_uris.art_crop === 'string') {
    return cardObj.image_uris.art_crop;
  }
  if (Array.isArray(cardObj.card_faces)) {
    for (const face of cardObj.card_faces) {
      if (face && face.image_uris && typeof face.image_uris.art_crop === 'string') {
        return face.image_uris.art_crop;
      }
    }
  }
  return '';
}

function sfExtractFlavorName(cardObj) {
  if (!cardObj || typeof cardObj !== 'object') return '';
  if (typeof cardObj.flavor_name === 'string' && cardObj.flavor_name.trim()) {
    return cardObj.flavor_name.trim();
  }
  if (Array.isArray(cardObj.card_faces)) {
    const f0 = cardObj.card_faces[0];
    const f1 = cardObj.card_faces[1];
    if (f0 && typeof f0.flavor_name === 'string' && f0.flavor_name.trim()) {
      return (f1 && typeof f1.flavor_name === 'string' && f1.flavor_name.trim())
        ? `${f0.flavor_name.trim()} // ${f1.flavor_name.trim()}`
        : f0.flavor_name.trim();
    }
  }
  return '';
}

function sfNormAlpha(str) {
  return String(str || '').toLowerCase().replace(/[^a-z0-9]/g, '');
}

async function sfSearchFlavorNames(q, limit = 6) {
  const safeQ = String(q || '').replace(/["',]+/g, ' ').replace(/\s+/g, ' ').trim();
  if (safeQ.length < 3) return [];
  try {
    const res = await fetch(`${SF_API_BASE}/cards/search?unique=prints&q=${encodeURIComponent(`is:flavorname ${safeQ}`)}`, {
      headers: { Accept: 'application/json' }
    });
    if (!res.ok) return [];
    const json = await res.json();
    const data = Array.isArray(json && json.data) ? json.data : [];
    const out = [];
    const seen = new Set();
    const lowQ = safeQ.toLowerCase();
    for (const card of data) {
      const fl = sfExtractFlavorName(card);
      if (!fl) continue;
      const lowFl = fl.toLowerCase();
      if (!lowFl.includes(lowQ) && !sfNormAlpha(fl).includes(sfNormAlpha(safeQ))) continue;
      if (seen.has(lowFl)) continue;
      seen.add(lowFl);
      out.push(fl);
      if (out.length >= limit) break;
    }
    return out;
  } catch (_) {
    return [];
  }
}

export async function searchScryfallAutocomplete(rawQuery, limit = 8) {
  const q = String(rawQuery || '').trim();
  if (q.length < 2) return [];
  const cacheKey = q.toLowerCase();
  if (sfSuggestCache.has(cacheKey)) {
    return sfSuggestCache.get(cacheKey).slice(0, limit);
  }
  if (typeof navigator !== 'undefined' && navigator.onLine === false) return [];
  try {
    const [autoList, flavorList] = await Promise.all([
      fetch(`${SF_API_BASE}/cards/autocomplete?q=${encodeURIComponent(q)}`, {
        headers: { Accept: 'application/json' }
      }).then(r => (r.ok ? r.json() : null)).then(j => (Array.isArray(j && j.data) ? j.data.filter(x => typeof x === 'string') : [])).catch(() => []),
      sfSearchFlavorNames(q, Math.min(6, limit))
    ]);
    const merged = [];
    const seen = new Set();
    for (const item of [...flavorList, ...autoList]) {
      const low = item.toLowerCase();
      if (seen.has(low)) continue;
      seen.add(low);
      merged.push(item);
    }
    sfSuggestCache.set(cacheKey, merged);
    return merged.slice(0, limit);
  } catch (_) {
    return [];
  }
}

export async function fetchScryfallCardArt(rawCardName) {
  const clean = String(rawCardName || '').trim();
  if (!clean) return null;
  const cacheKey = clean.toLowerCase();
  if (sfArtCache.has(cacheKey)) {
    return sfArtCache.get(cacheKey);
  }
  if (typeof navigator !== 'undefined' && navigator.onLine === false) {
    return { name: clean, artUrl: '', artist: '', offline: true };
  }

  // 1) Check Universes Beyond / Secret Lair flavor_name printings ONLY when flavor_name actually matches!
  //    (Never fallback to flList[0], or canonical names like "Edgar Markov" would match "Dracula the Voyager"!)
  try {
    const safeQ = clean.replace(/"/g, '\\"');
    const flRes = await fetch(`${SF_API_BASE}/cards/search?unique=prints&q=${encodeURIComponent(`is:flavorname "${safeQ}"`)}`, {
      headers: { Accept: 'application/json' }
    });
    if (flRes.ok) {
      const flJson = await flRes.json();
      const flList = Array.isArray(flJson && flJson.data) ? flJson.data : [];
      const targetAlpha = sfNormAlpha(clean);
      const picked = flList.find(c => {
        const fl = sfExtractFlavorName(c);
        return fl && (fl.toLowerCase() === cacheKey || sfNormAlpha(fl) === targetAlpha);
      }) || flList.find(c => {
        const fl = sfExtractFlavorName(c);
        return fl && fl.toLowerCase().includes(cacheKey);
      }) || null;
      if (picked) {
        const flavorTitle = sfExtractFlavorName(picked) || clean;
        const out = {
          name: flavorTitle,
          oracleName: (picked.name || '').trim(),
          artUrl: sfExtractArtCrop(picked),
          artist: (typeof picked.artist === 'string') ? picked.artist : ''
        };
        sfArtCache.set(cacheKey, out);
        sfArtCache.set(flavorTitle.toLowerCase(), out);
        return out;
      }
    }
  } catch (_) {}

  // 2) Exact canonical lookup first (guarantees "Edgar Markov" never fuzzy-matches another card), then fuzzy fallback
  try {
    let res = await fetch(`${SF_API_BASE}/cards/named?exact=${encodeURIComponent(clean)}`, {
      headers: { Accept: 'application/json' }
    });
    if (!res.ok) {
      res = await fetch(`${SF_API_BASE}/cards/named?fuzzy=${encodeURIComponent(clean)}`, {
        headers: { Accept: 'application/json' }
      });
    }
    if (!res.ok) return { name: clean, artUrl: '', artist: '', notFound: true };
    const card = await res.json();
    const artUrl = sfExtractArtCrop(card);
    const fl = sfExtractFlavorName(card);
    const preferFlavor = fl && (sfNormAlpha(fl) === sfNormAlpha(clean) || fl.toLowerCase().includes(cacheKey));
    const resolvedName = preferFlavor
      ? fl
      : ((card && typeof card.name === 'string' && card.name.trim()) ? card.name.trim() : clean);
    const out = {
      name: resolvedName,
      oracleName: (card && typeof card.name === 'string') ? card.name.trim() : resolvedName,
      artUrl,
      artist: (card && typeof card.artist === 'string') ? card.artist : ''
    };
    sfArtCache.set(cacheKey, out);
    sfArtCache.set(out.name.toLowerCase(), out);
    return out;
  } catch (_) {
    return { name: clean, artUrl: '', artist: '', offline: true };
  }
}
