// ============================================================================
// Public Read-Only Spectator Deck Pages (Firestore `publicDecks/{deckId}`)
// Short URLs (`?d=<slug>`) readable by anyone without login; strictly owner-only
// create/update/delete validated by `firestore.rules` (v3.16.0).
// ============================================================================

import { cloudState, ensureCloudFirestore } from './firebase.service.js';
import { deckMeta, saveDeckMeta, pruneDeckMetaEntry } from '../../lib/decks/deck-style.service.js';
import { sanitizeDeckUrl } from '../../lib/utils/formatters.js';

const SLUG_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz23456789';
const ALLOWED_MANA = new Set(['W', 'U', 'B', 'R', 'G', 'C']);
const PUBLIC_ID_RE = /^[A-Za-z0-9_-]{8,24}$/;

export function isValidPublicDeckId(id) {
  return PUBLIC_ID_RE.test(String(id || '').trim());
}

export function generatePublicDeckSlug(len = 10) {
  let out = '';
  if (typeof crypto !== 'undefined' && typeof crypto.getRandomValues === 'function') {
    const buf = new Uint8Array(len);
    crypto.getRandomValues(buf);
    for (let i = 0; i < len; i++) {
      out += SLUG_ALPHABET[buf[i] % SLUG_ALPHABET.length];
    }
    return out;
  }
  for (let i = 0; i < len; i++) {
    out += SLUG_ALPHABET[Math.floor(Math.random() * SLUG_ALPHABET.length)];
  }
  return out;
}

export function getDeckPublicInfo(deckKey) {
  const m = deckMeta[deckKey];
  if (!m || !m.isPublic || !isValidPublicDeckId(m.publicId)) {
    return { isPublic: false, publicId: '', url: '' };
  }
  return {
    isPublic: true,
    publicId: m.publicId,
    url: buildPublicDeckUrl(m.publicId)
  };
}

export function buildPublicDeckUrl(publicId) {
  const clean = String(publicId || '').trim();
  if (!isValidPublicDeckId(clean)) return 'https://usebilio.github.io/';
  const base = (typeof window !== 'undefined' && /^https?:$/i.test(window.location.protocol) && !/^(localhost|127\.0\.0\.1)$/i.test(window.location.hostname))
    ? `${window.location.origin}${window.location.pathname.replace(/\/index\.html$/i, '')}`
    : (typeof window !== 'undefined' && /^https?:$/i.test(window.location.protocol)
      ? `${window.location.origin}${window.location.pathname}`
      : 'https://usebilio.github.io/');
  const sep = base.endsWith('/') || base.endsWith('.html') ? '' : '/';
  return `${base}${sep}?d=${clean}`;
}

export function extractPublicDeckIdFromLocation() {
  if (typeof window === 'undefined') return '';
  try {
    const params = new URLSearchParams(window.location.search || '');
    const q = (params.get('d') || params.get('deck') || '').trim();
    if (isValidPublicDeckId(q)) return q;
    const hash = String(window.location.hash || '');
    const hm = hash.match(/^#(?:d|p)=([A-Za-z0-9_-]{8,24})$/);
    if (hm && isValidPublicDeckId(hm[1])) return hm[1];
  } catch (_) {}
  return '';
}

export function clearPublicDeckFromLocation() {
  if (typeof window === 'undefined' || !window.history || !window.history.replaceState) return;
  try {
    const url = new URL(window.location.href);
    let changed = false;
    if (url.searchParams.has('d')) { url.searchParams.delete('d'); changed = true; }
    if (url.searchParams.has('deck')) { url.searchParams.delete('deck'); changed = true; }
    if (/^#(?:d|p)=/.test(url.hash || '')) { url.hash = ''; changed = true; }
    if (changed) {
      window.history.replaceState(null, '', `${url.pathname}${url.search}${url.hash}`);
    }
  } catch (_) {}
}

function clampNum(val, min, max, fallback = 0) {
  const n = Number(val);
  if (!Number.isFinite(n)) return fallback;
  return Math.max(min, Math.min(max, n));
}

/**
 * Builds the exact 23-field zero-PII payload matching `firestore.rules` v3.16.0.
 */
export function buildPublicDeckDocPayload(ownerUid, ownerName, model, rawText) {
  const cleanColors = (Array.isArray(model?.colors) ? model.colors : [])
    .map(c => String(c || '').toUpperCase())
    .filter(c => ALLOWED_MANA.has(c))
    .slice(0, 5);

  const rawCurve = Array.isArray(model?.curve) ? model.curve.slice(0, 7) : [];
  const cleanCurve = rawCurve.map(v => Math.round(clampNum(v, 0, 500, 0)));

  const cleanExtUrl = sanitizeDeckUrl(model?.externalUrl || '').slice(0, 400);
  const cleanRaw = String(rawText || '').replace(/\r\n/g, '\n').trim().slice(0, 22000);

  return {
    ownerUid: String(ownerUid || '').trim(),
    ownerName: String(ownerName || '').trim().slice(0, 60),
    deckName: (String(model?.deckName || model?.deckKey || 'Deck Bilio').trim().slice(0, 120)) || 'Deck Bilio',
    format: (String(model?.formatKey || 'commander').trim().slice(0, 32)) || 'commander',
    cmd1: String(model?.cmd1 || '').trim().slice(0, 140),
    cmd2: String(model?.cmd2 || '').trim().slice(0, 140),
    companion: String(model?.companionName || '').trim().slice(0, 120),
    colors: cleanColors,
    archetype: String(model?.archetypeLabel || '').trim().slice(0, 80),
    bracketLabel: String(model?.bracketLabel || '').trim().slice(0, 40),
    bracketNum: Math.round(clampNum(model?.bracketNum, 0, 5, 0)),
    powerOverall: Number(clampNum(model?.overallPower, 0, 10, 0).toFixed(2)),
    lands: Math.round(clampNum(model?.lands, 0, 250, 0)),
    ramp: Math.round(clampNum(model?.ramp, 0, 250, 0)),
    draw: Math.round(clampNum(model?.draw, 0, 250, 0)),
    interaction: Math.round(clampNum(model?.interaction, 0, 250, 0)),
    avgMv: Number(clampNum(model?.avgMv, 0, 30, 0).toFixed(2)),
    curve: cleanCurve,
    cardCount: Math.round(clampNum(model?.cardCount, 0, 500, 0)),
    externalUrl: cleanExtUrl,
    rawText: cleanRaw
  };
}

export async function publishPublicDeck(deckKey, model, rawText, playerName = '') {
  if (!cloudState.configured) return { ok: false, reason: 'unconfigured' };
  if (!cloudState.supportedEnv) return { ok: false, reason: 'requires_https' };
  if (!cloudState.user || !cloudState.user.uid) return { ok: false, reason: 'needs_login' };
  if (typeof navigator !== 'undefined' && navigator.onLine === false) return { ok: false, reason: 'offline' };

  const runtime = await ensureCloudFirestore();
  if (!runtime) return { ok: false, reason: 'unconfigured' };
  const { db, fsMod } = runtime;

  const ownerUid = cloudState.user.uid;
  const ownerName = String(playerName || cloudState.user.displayName || '').trim().slice(0, 60);
  const existingId = deckMeta[deckKey]?.publicId;
  const publicId = isValidPublicDeckId(existingId) ? existingId : generatePublicDeckSlug(10);
  const payload = buildPublicDeckDocPayload(ownerUid, ownerName, model, rawText);

  try {
    const docRef = fsMod.doc(db, 'publicDecks', publicId);
    const snap = await fsMod.getDoc(docRef);
    if (snap.exists()) {
      const existingData = snap.data() || {};
      if (existingData.ownerUid !== ownerUid) {
        // Rare slug collision — generate a fresh slug
        const freshId = generatePublicDeckSlug(12);
        const freshRef = fsMod.doc(db, 'publicDecks', freshId);
        await fsMod.setDoc(freshRef, {
          ...payload,
          createdAt: fsMod.serverTimestamp(),
          updatedAt: fsMod.serverTimestamp()
        });
        deckMeta[deckKey] = { ...(deckMeta[deckKey] || {}), isPublic: true, publicId: freshId };
        saveDeckMeta();
        return { ok: true, publicId: freshId, url: buildPublicDeckUrl(freshId) };
      }
      await fsMod.setDoc(docRef, {
        ...payload,
        createdAt: existingData.createdAt || fsMod.serverTimestamp(),
        updatedAt: fsMod.serverTimestamp()
      });
    } else {
      await fsMod.setDoc(docRef, {
        ...payload,
        createdAt: fsMod.serverTimestamp(),
        updatedAt: fsMod.serverTimestamp()
      });
    }

    deckMeta[deckKey] = { ...(deckMeta[deckKey] || {}), isPublic: true, publicId };
    saveDeckMeta();
    return { ok: true, publicId, url: buildPublicDeckUrl(publicId) };
  } catch (err) {
    console.error('[Bilio PublicDeck] publish failed:', err);
    return { ok: false, reason: (err && err.code) ? String(err.code) : 'publish_failed' };
  }
}

export async function unpublishPublicDeck(deckKey) {
  const existingId = deckMeta[deckKey]?.publicId;
  if (!isValidPublicDeckId(existingId)) {
    if (deckMeta[deckKey]) {
      delete deckMeta[deckKey].isPublic;
      delete deckMeta[deckKey].publicId;
      pruneDeckMetaEntry(deckKey);
      saveDeckMeta();
    }
    return { ok: true };
  }
  if (!cloudState.user || !cloudState.user.uid) return { ok: false, reason: 'needs_login' };

  try {
    const runtime = await ensureCloudFirestore();
    if (runtime) {
      const { db, fsMod } = runtime;
      await fsMod.deleteDoc(fsMod.doc(db, 'publicDecks', existingId));
    }
  } catch (err) {
    // If permission-denied (rules not published yet) report error cleanly
    if (err && err.code === 'permission-denied') {
      return { ok: false, reason: 'permission-denied' };
    }
  }

  if (deckMeta[deckKey]) {
    delete deckMeta[deckKey].isPublic;
    delete deckMeta[deckKey].publicId;
    pruneDeckMetaEntry(deckKey);
    saveDeckMeta();
  }
  return { ok: true };
}

export async function fetchPublicDeckById(deckId) {
  const cleanId = String(deckId || '').trim();
  if (!isValidPublicDeckId(cleanId)) return { ok: false, reason: 'invalid_id' };
  if (!cloudState.configured) return { ok: false, reason: 'unconfigured' };
  if (!cloudState.supportedEnv) return { ok: false, reason: 'requires_https' };

  try {
    const runtime = await ensureCloudFirestore();
    if (!runtime) return { ok: false, reason: 'unconfigured' };
    const { db, fsMod } = runtime;
    const snap = await fsMod.getDoc(fsMod.doc(db, 'publicDecks', cleanId));
    if (!snap.exists()) return { ok: false, reason: 'not_found' };
    const data = snap.data() || {};
    return {
      ok: true,
      id: cleanId,
      deck: {
        id: cleanId,
        ownerUid: String(data.ownerUid || ''),
        ownerName: String(data.ownerName || ''),
        deckName: String(data.deckName || 'Deck Público'),
        format: String(data.format || 'commander'),
        cmd1: String(data.cmd1 || ''),
        cmd2: String(data.cmd2 || ''),
        companion: String(data.companion || ''),
        colors: Array.isArray(data.colors) ? data.colors : [],
        archetype: String(data.archetype || ''),
        bracketLabel: String(data.bracketLabel || ''),
        bracketNum: Number(data.bracketNum) || 0,
        powerOverall: Number(data.powerOverall) || 0,
        lands: Number(data.lands) || 0,
        ramp: Number(data.ramp) || 0,
        draw: Number(data.draw) || 0,
        interaction: Number(data.interaction) || 0,
        avgMv: Number(data.avgMv) || 0,
        curve: Array.isArray(data.curve) ? data.curve : [],
        cardCount: Number(data.cardCount) || 0,
        externalUrl: String(data.externalUrl || ''),
        rawText: String(data.rawText || ''),
        url: buildPublicDeckUrl(cleanId)
      }
    };
  } catch (err) {
    console.error('[Bilio PublicDeck] fetch failed:', err);
    return { ok: false, reason: (err && err.code) ? String(err.code) : 'fetch_failed' };
  }
}
