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

export async function searchScryfallAutocomplete(rawQuery, limit = 8) {
  const q = String(rawQuery || '').trim();
  if (q.length < 2) return [];
  const cacheKey = q.toLowerCase();
  if (sfSuggestCache.has(cacheKey)) {
    return sfSuggestCache.get(cacheKey).slice(0, limit);
  }
  if (typeof navigator !== 'undefined' && navigator.onLine === false) return [];
  try {
    const res = await fetch(`${SF_API_BASE}/cards/autocomplete?q=${encodeURIComponent(q)}`, {
      headers: { Accept: 'application/json' }
    });
    if (!res.ok) return [];
    const json = await res.json();
    const list = Array.isArray(json && json.data) ? json.data.filter(x => typeof x === 'string') : [];
    sfSuggestCache.set(cacheKey, list);
    return list.slice(0, limit);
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
  try {
    const res = await fetch(`${SF_API_BASE}/cards/named?fuzzy=${encodeURIComponent(clean)}`, {
      headers: { Accept: 'application/json' }
    });
    if (!res.ok) return { name: clean, artUrl: '', artist: '', notFound: true };
    const card = await res.json();
    const artUrl = sfExtractArtCrop(card);
    const out = {
      name: (card && typeof card.name === 'string' && card.name.trim()) ? card.name.trim() : clean,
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
