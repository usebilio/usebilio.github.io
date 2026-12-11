// ============================================================================
// Stateless Shareable Decklist URL Codec (#deck=z.<base64url> or u.<base64url>)
// Uses native CompressionStream('deflate-raw') with transparent UTF-8 fallback.
// Zero backend required — works on GitHub Pages even without login.
// ============================================================================

function bytesToBase64Url(bytes) {
  let bin = '';
  const chunkSize = 0x8000;
  for (let i = 0; i < bytes.length; i += chunkSize) {
    bin += String.fromCharCode(...bytes.subarray(i, i + chunkSize));
  }
  return btoa(bin).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/g, '');
}

function base64UrlToBytes(str) {
  const clean = String(str || '').replace(/-/g, '+').replace(/_/g, '/');
  const pad = clean.length % 4 === 0 ? '' : '='.repeat(4 - (clean.length % 4));
  const bin = atob(clean + pad);
  const out = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
  return out;
}

async function streamTransformBytes(bytes, StreamCtor, format = 'deflate-raw') {
  const cs = new StreamCtor(format);
  const writer = cs.writable.getWriter();
  const reader = cs.readable.getReader();

  const writePromise = (async () => {
    await writer.write(bytes);
    await writer.close();
  })();

  const readPromise = (async () => {
    const chunks = [];
    let total = 0;
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      chunks.push(value);
      total += value.length;
      if (total > 48000) throw new Error('Shared deck payload too large');
    }
    const merged = new Uint8Array(total);
    let off = 0;
    for (const ch of chunks) {
      merged.set(ch, off);
      off += ch.length;
    }
    return merged;
  })();

  const [, merged] = await Promise.all([writePromise, readPromise]);
  return merged;
}

export async function encodeSharedDeckPayload({ name = '', format = 'commander', companion = '', text = '' } = {}) {
  const payload = {
    v: 1,
    n: String(name || 'Deck Bilio').trim().slice(0, 100),
    f: String(format || 'commander').trim().slice(0, 24),
    c: String(companion || '').trim().slice(0, 80),
    t: String(text || '').replace(/\r\n/g, '\n').trim().slice(0, 22000)
  };
  if (!payload.t) return '';
  const rawBytes = new TextEncoder().encode(JSON.stringify(payload));

  if (typeof CompressionStream === 'function') {
    try {
      const zipped = await streamTransformBytes(rawBytes, CompressionStream, 'deflate-raw');
      if (zipped.length < rawBytes.length) {
        return `z.${bytesToBase64Url(zipped)}`;
      }
    } catch (_) {}
  }
  return `u.${bytesToBase64Url(rawBytes)}`;
}

export async function decodeSharedDeckPayload(rawToken) {
  const token = String(rawToken || '').trim();
  if (!token || token.length < 6 || token.length > 36000) return null;
  try {
    let jsonStr = '';
    if (token.startsWith('z.')) {
      if (typeof DecompressionStream !== 'function') return null;
      const zipped = base64UrlToBytes(token.slice(2));
      const unzipped = await streamTransformBytes(zipped, DecompressionStream, 'deflate-raw');
      jsonStr = new TextDecoder().decode(unzipped);
    } else if (token.startsWith('u.')) {
      const bytes = base64UrlToBytes(token.slice(2));
      jsonStr = new TextDecoder().decode(bytes);
    } else {
      return null;
    }
    const obj = JSON.parse(jsonStr);
    if (!obj || typeof obj !== 'object' || typeof obj.t !== 'string' || !obj.t.trim()) return null;
    return {
      name: String(obj.n || 'Deck Compartilhado').trim().slice(0, 100),
      format: String(obj.f || 'commander').trim().slice(0, 24) || 'commander',
      companion: String(obj.c || '').trim().slice(0, 80),
      text: String(obj.t || '').replace(/\r\n/g, '\n').trim().slice(0, 22000)
    };
  } catch (_) {
    return null;
  }
}

export function buildSharedDeckUrl(token) {
  const clean = String(token || '').trim();
  if (!clean) return 'https://usebilio.github.io/';
  const base = (typeof window !== 'undefined' && /^https?:$/i.test(window.location.protocol) && !/^(localhost|127\.0\.0\.1)$/i.test(window.location.hostname))
    ? `${window.location.origin}${window.location.pathname.replace(/\/index\.html$/i, '')}`
    : (typeof window !== 'undefined' && /^https?:$/i.test(window.location.protocol)
      ? `${window.location.origin}${window.location.pathname}`
      : 'https://usebilio.github.io/');
  const sep = base.endsWith('/') || base.endsWith('.html') ? '' : '/';
  return `${base}${sep}#deck=${clean}`;
}

export function extractSharedDeckTokenFromLocation() {
  if (typeof window === 'undefined') return '';
  try {
    const hash = String(window.location.hash || '');
    const hm = hash.match(/^#deck=([A-Za-z0-9._-]+)$/);
    if (hm) return hm[1];
    const params = new URLSearchParams(window.location.search || '');
    const q = params.get('deck') || '';
    if (q && /^[zu]\.[A-Za-z0-9_-]+$/.test(q)) return q;
  } catch (_) {}
  return '';
}

export function clearSharedDeckFromLocation() {
  if (typeof window === 'undefined') return;
  try {
    const hash = String(window.location.hash || '');
    const params = new URLSearchParams(window.location.search || '');
    let changed = false;
    if (params.has('deck')) {
      params.delete('deck');
      changed = true;
    }
    const nextHash = /^#deck=/.test(hash) ? '' : hash;
    if (nextHash !== hash) changed = true;
    if (changed) {
      const nextQs = params.toString();
      const nextUrl = `${window.location.pathname}${nextQs ? `?${nextQs}` : ''}${nextHash}`;
      window.history.replaceState({}, '', nextUrl);
    }
  } catch (_) {}
}
