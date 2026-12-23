/**
 * Scryfall Commander Art Crop Fetcher & CORS Image Loader.
 * Resolves exact card names in batch (/cards/collection), falls back to fuzzy
 * lookup (/cards/named?fuzzy=) for partial/short commander names, and loads
 * CORS-safe HTMLImageElements for HTML5 Canvas PNG export.
 */

const SF_ART_COLLECTION_URL = 'https://api.scryfall.com/cards/collection';
const SF_ART_NAMED_URL = 'https://api.scryfall.com/cards/named?fuzzy=';

const sfArtMetaCache = new Map(); // normalized name -> { name, artCrop, normal, colors } | null
const sfCorsImgCache = new Map(); // imageUrl -> HTMLImageElement | null

function sfNormalizeCmdName(raw) {
  return String(raw || '')
    .replace(/\s*\((?:emprestado|borrowed|vencedor|winner)[^)]*\)/gi, '')
    .replace(/\*CMDR\*/gi, '')
    .trim();
}

function sfExtractArtMeta(sc) {
  if (!sc || typeof sc !== 'object') return null;
  const face0 = Array.isArray(sc.card_faces) && sc.card_faces[0] ? sc.card_faces[0] : null;
  const imgs = sc.image_uris || (face0 && face0.image_uris) || null;
  const artCrop = imgs ? (imgs.art_crop || imgs.normal || imgs.small || '') : '';
  const normal = imgs ? (imgs.normal || imgs.art_crop || imgs.small || '') : '';
  if (!artCrop) return null;
  return {
    name: sc.name || '',
    artCrop,
    normal,
    colors: Array.isArray(sc.color_identity) ? sc.color_identity : []
  };
}

function sfCacheArtMeta(keyName, meta) {
  if (!meta) return;
  const lowKey = String(keyName || '').toLowerCase();
  const lowName = String(meta.name || '').toLowerCase();
  if (lowKey) sfArtMetaCache.set(lowKey, meta);
  if (lowName) sfArtMetaCache.set(lowName, meta);
  if (meta.name.includes(' // ')) {
    const front = meta.name.split(' // ')[0].trim().toLowerCase();
    if (front && !sfArtMetaCache.has(front)) sfArtMetaCache.set(front, meta);
  }
}

export async function fetchCommanderArtCrops(rawNames) {
  const unique = [];
  const seen = new Set();
  for (const r of (Array.isArray(rawNames) ? rawNames : [])) {
    const clean = sfNormalizeCmdName(r);
    const low = clean.toLowerCase();
    if (!clean || clean.length < 2 || seen.has(low)) continue;
    seen.add(low);
    unique.push(clean);
  }

  const missing = unique.filter(n => !sfArtMetaCache.has(n.toLowerCase()));
  if (missing.length) {
    try {
      const resp = await fetch(SF_ART_COLLECTION_URL, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ identifiers: missing.slice(0, 20).map(name => ({ name })) })
      });
      if (resp.ok) {
        const json = await resp.json();
        for (const sc of (Array.isArray(json.data) ? json.data : [])) {
          const meta = sfExtractArtMeta(sc);
          if (meta) sfCacheArtMeta(meta.name, meta);
        }
      }
    } catch (_) {}
  }

  // Flavor-name & Fuzzy fallback (handles Secret Lair / UB titles like "Miku, ..." / "Skeletor, ..." & short names)
  const stillMissing = unique.filter(n => !sfArtMetaCache.has(n.toLowerCase())).slice(0, 6);
  if (stillMissing.length) {
    await Promise.all(stillMissing.map(async name => {
      try {
        const safeQ = name.replace(/"/g, '\\"');
        const flResp = await fetch(`https://api.scryfall.com/cards/search?unique=prints&q=${encodeURIComponent(`is:flavorname "${safeQ}"`)}`);
        if (flResp.ok) {
          const flJson = await flResp.json();
          const flList = Array.isArray(flJson && flJson.data) ? flJson.data : [];
          const picked = flList.find(sc => {
            const fl = (sc.flavor_name || (sc.card_faces && sc.card_faces[0] && sc.card_faces[0].flavor_name) || '').toLowerCase();
            return fl && (fl === name.toLowerCase() || fl.includes(name.toLowerCase()));
          }) || flList[0];
          if (picked) {
            const meta = sfExtractArtMeta(picked);
            if (meta) {
              sfArtMetaCache.set(name.toLowerCase(), meta);
              return;
            }
          }
        }
      } catch (_) {}
      try {
        const resp = await fetch(`${SF_ART_NAMED_URL}${encodeURIComponent(name)}`);
        if (!resp.ok) {
          sfArtMetaCache.set(name.toLowerCase(), null);
          return;
        }
        const sc = await resp.json();
        const meta = sfExtractArtMeta(sc);
        sfArtMetaCache.set(name.toLowerCase(), meta);
        if (meta) sfCacheArtMeta(name, meta);
      } catch (_) {
        sfArtMetaCache.set(name.toLowerCase(), null);
      }
    }));
  }

  const result = {};
  for (const name of unique) {
    const meta = sfArtMetaCache.get(name.toLowerCase()) || null;
    if (meta) result[name.toLowerCase()] = meta;
  }
  return result;
}

export function loadCorsArtImage(url, timeoutMs = 6000) {
  const clean = String(url || '').trim();
  if (!clean) return Promise.resolve(null);
  if (sfCorsImgCache.has(clean)) return Promise.resolve(sfCorsImgCache.get(clean));

  return new Promise(resolve => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    let settled = false;
    const finish = val => {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      if (val) sfCorsImgCache.set(clean, val);
      resolve(val);
    };
    const timer = setTimeout(() => finish(null), timeoutMs);
    img.onload = () => finish(img);
    img.onerror = () => finish(null);
    img.src = clean;
  });
}

export async function loadCommanderArtImages(rawNames) {
  const metaMap = await fetchCommanderArtCrops(rawNames);
  const imgMap = {};
  await Promise.all(Object.entries(metaMap).map(async ([low, meta]) => {
    const img = await loadCorsArtImage(meta.artCrop);
    imgMap[low] = { ...meta, img };
  }));
  return imgMap;
}
