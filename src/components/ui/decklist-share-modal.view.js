import { state, getActiveFormat, setActiveFormat } from '../../lib/state/store.js';
import { getFormatDef } from '../../lib/config/formats.config.js';
import { getMatches } from '../../lib/data/matches.repository.js';
import { calcStats, calcTurnStats } from '../../lib/stats/stats.utils.js';
import { tr, fmtRecord } from '../../services/i18n.service.js';
import { MANA_ORDER } from '../../lib/constants/mana-identity.data.js';
import {
  deckMeta,
  saveDeckMeta,
  registerDeck,
  resolveUniqueNewDeckKey,
  deckDisplayName,
  getDeckCommanderInfo,
  getDeckColorIdentity
} from '../../lib/decks/deck-style.service.js';
import {
  getAllSavedDecklists,
  getSavedDecklistText,
  saveDecklistText,
  getDeckCardsCacheEntry,
  setDeckCardsCacheEntry,
  getDeckCardPrints,
  getDeckCompanionName,
  setDeckCompanionName
} from '../../services/decklist-storage.service.js';
import { parseDecklistText } from '../../lib/deck-analysis/decklist-parser.js';
import { fetchDeckCardsFromScryfall } from '../../services/scryfall-collection.service.js';
import { loadCommanderArtImages, loadCorsArtImage } from '../../services/scryfall-art.service.js';
import { renderBilioSpinner } from './bilio-loader.view.js';
import { isDeckCommanderCard, partitionDeckCardsForDisplay } from '../../lib/deck-analysis/deck-grouping.js';
import { evaluateDeckLegality } from '../../lib/deck-analysis/deck-legality.js';
import { analyzeResolvedDeck } from '../../lib/deck-analysis/deck-scoring.js';
import { getSavedDeckAnalysis, saveDeckAnalysisToMeta } from '../../lib/deck-analysis/deck-analysis-meta.js';
import {
  encodeSharedDeckPayload,
  decodeSharedDeckPayload,
  buildSharedDeckUrl,
  extractSharedDeckTokenFromLocation,
  clearSharedDeckFromLocation
} from '../../lib/share/decklist-share.codec.js';
import {
  getDeckPublicInfo,
  publishPublicDeck,
  unpublishPublicDeck,
  fetchPublicDeckById,
  extractPublicDeckIdFromLocation,
  clearPublicDeckFromLocation
} from '../../services/cloud/public-decks.cloud.js';
import { cloudState } from '../../services/cloud/firebase.service.js';
import { renderDeckShareCardCanvas } from '../../lib/share/deck-share-card.canvas.js';
import { renderManaIdentityHtml } from './mana-identity.view.js';
import { esc, scryfallCardUrl } from '../../lib/utils/formatters.js';
import { showToast, copyTextToClipboard } from './toast.js';

const dlsState = {
  open: false,
  mode: 'export', // 'export' | 'import' | 'spectator'
  exportTab: 'card', // 'card' | 'link'
  themeMode: 'midnight', // 'midnight' | 'light'
  qrTarget: 'bilio', // 'bilio' | 'external'
  deckKey: '',
  deckName: '',
  formatKey: 'commander',
  companion: '',
  externalUrl: '',
  rawText: '',
  shareUrl: '',
  isPublic: false,
  publicId: '',
  publicUrl: '',
  publicBusy: false,
  publicLoading: false,
  publicMeta: null,
  spectatorSearch: '',
  buildingLink: false,
  loadingCard: false,
  artImages: {},
  cardModel: null,
  cardDataUrl: '',
  cardBlob: null,
  reqToken: 0,
  loadingCards: false,
  cards: [],
  viewMode: 'visual', // 'visual' | 'text'
  error: ''
};

let dlsAppCtx = null;

function dlsIcon(name, size = 14) {
  const paths = {
    share: '<circle cx="18" cy="5" r="3"/><circle cx="6" cy="12" r="3"/><circle cx="18" cy="19" r="3"/><line x1="8.59" y1="13.51" x2="15.42" y2="17.49"/><line x1="15.41" y1="6.51" x2="8.59" y2="10.49"/>',
    link: '<path d="M10 13a5 5 0 0 0 7.54.54l3-3a5 5 0 0 0-7.07-7.07l-1.72 1.71"/><path d="M14 11a5 5 0 0 0-7.54-.54l-3 3a5 5 0 0 0 7.07 7.07l1.71-1.71"/>',
    copy: '<rect x="9" y="9" width="13" height="13" rx="2"/><path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1"/>',
    download: '<path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><polyline points="7 10 12 15 17 10"/><line x1="12" y1="15" x2="12" y2="3"/>',
    plus: '<line x1="12" y1="5" x2="12" y2="19"/><line x1="5" y1="12" x2="19" y2="12"/>',
    image: '<rect x="3" y="3" width="18" height="18" rx="2"/><circle cx="8.5" cy="8.5" r="1.5"/><polyline points="21 15 16 10 5 21"/>',
    globe: '<circle cx="12" cy="12" r="10"/><line x1="2" y1="12" x2="22" y2="12"/><path d="M12 2a15.3 15.3 0 0 1 4 10 15.3 15.3 0 0 1-4 10 15.3 15.3 0 0 1-4-10 15.3 15.3 0 0 1 4-10z"/>',
    lock: '<rect x="3" y="11" width="18" height="11" rx="2"/><path d="M7 11V7a5 5 0 0 1 10 0v4"/>',
    eye: '<path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z"/><circle cx="12" cy="12" r="3"/>',
    refresh: '<polyline points="23 4 23 10 17 10"/><polyline points="1 20 1 14 7 14"/><path d="M3.51 9a9 9 0 0 1 14.85-3.36L23 10M1 14l4.64 4.36A9 9 0 0 0 20.49 15"/>',
    close: '<line x1="6" y1="6" x2="18" y2="18"/><line x1="18" y1="6" x2="6" y2="18"/>',
    send: '<line x1="22" y1="2" x2="11" y2="13"/><polygon points="22 2 15 22 11 13 2 9 22 2"/>'
  };
  return `<svg width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" style="display:inline-block;vertical-align:middle;flex-shrink:0;">${paths[name] || paths.share}</svg>`;
}

function downloadTextFile(filename, content) {
  const blob = new Blob([String(content || '')], { type: 'text/plain;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

function slugFileName(name, ext = 'txt') {
  const clean = String(name || 'bilio-deck')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 60);
  return `${clean || 'bilio-deck'}.${ext}`;
}

function buildDeckShareModel(deckKey, rawText, formatKey) {
  const fmt = getFormatDef(formatKey);
  const dispName = deckDisplayName(deckKey).replace(/\s*\((?:emprestado|borrowed)\)/i, '').trim() || deckKey;
  const cmdInfo = getDeckCommanderInfo(deckKey);
  const colors = getDeckColorIdentity(deckKey);
  const meta = deckMeta[deckKey] || {};
  const companionName = getDeckCompanionName(deckKey) || '';

  const dm = getMatches().filter(m => m.deck === deckKey);
  const st = calcStats(dm);
  const ts = calcTurnStats(dm);

  const parsed = rawText ? parseDecklistText(rawText) : [];
  const parsedCount = parsed.filter(e => !e.isWishlist && !e.isSideboard).reduce((a, e) => a + e.qty, 0);

  const cache = getDeckCardsCacheEntry(deckKey);
  const liveCards = (cache && Array.isArray(cache.cards) && cache.cards.length) ? cache.cards : [];
  const savedAnalysis = getSavedDeckAnalysis(deckKey);
  const analysis = liveCards.length
    ? analyzeResolvedDeck(liveCards, {})
    : savedAnalysis;

  // Determine exact commanders (preferring live Command Zone if loaded!)
  let cmd1 = cmdInfo.cmd1 || dispName;
  let cmd2 = cmdInfo.partner ? cmdInfo.cmd2 : '';
  let resolvedColors = colors.slice();
  let isLegal = null;
  let curve = null;

  if (liveCards.length) {
    const hasExplicit = liveCards.some(c => !c.isWishlist && !c.isSideboard && Boolean(c.isCommander));
    const liveCmds = liveCards.filter(c => !c.isWishlist && !c.isSideboard && isDeckCommanderCard(c, deckKey, formatKey, hasExplicit));
    if (liveCmds.length >= 1) {
      cmd1 = liveCmds[0].name;
      cmd2 = liveCmds.length >= 2 ? liveCmds[1].name : '';
      if (!resolvedColors.length) {
        const set = new Set();
        liveCmds.forEach(c => (Array.isArray(c.colorIdentity) ? c.colorIdentity : []).forEach(col => set.add(col)));
        resolvedColors = MANA_ORDER.filter(c => set.has(c));
      }
    }
    const leg = evaluateDeckLegality(liveCards, {
      deckKey,
      formatKey,
      isCommanderFn: c => isDeckCommanderCard(c, deckKey, formatKey, hasExplicit)
    });
    isLegal = leg.isLegal;

    const buckets = [0, 0, 0, 0, 0, 0, 0];
    for (const c of liveCards) {
      if (c.isWishlist || c.isSideboard || c.isCompanion) continue;
      if (/\bland\b/i.test(String(c.typeLine || ''))) continue;
      const idx = Math.max(0, Math.min(6, Math.floor(Number(c.cmc) || 0)));
      buckets[idx] += Number(c.qty) || 1;
    }
    curve = buckets;
  } else if (analysis && Array.isArray(analysis.curve) && analysis.curve.length >= 7) {
    curve = analysis.curve.slice(0, 7).map(n => Number(n) || 0);
  }

  let ramp = null;
  let draw = null;
  let interaction = null;
  if (analysis && Array.isArray(analysis.packages)) {
    const byKey = Object.fromEntries(analysis.packages.map(p => [p.key, p.count]));
    if (byKey.ramp !== undefined) ramp = byKey.ramp;
    if (byKey.draw !== undefined) draw = byKey.draw;
    if (byKey.interaction !== undefined) interaction = byKey.interaction;
  }

  return {
    deckKey,
    deckName: dispName,
    cmd1,
    cmd2,
    companionName,
    colors: resolvedColors,
    formatKey,
    formatLabel: tr(fmt.pt, fmt.en),
    cardCount: parsedCount,
    hasListStats: Boolean(analysis && (analysis.lands !== undefined || ramp !== null)),
    lands: analysis ? analysis.lands : null,
    ramp,
    draw,
    interaction,
    avgMv: analysis ? analysis.avgMv : null,
    curve,
    bracketLabel: analysis && analysis.bracket ? analysis.bracket.label : '',
    bracketNum: analysis && analysis.bracket ? Number(analysis.bracket.num) || 0 : 0,
    overallPower: analysis && analysis.power ? Number(analysis.power.overall) || 0 : 0,
    archetypeLabel: meta.archetype || (analysis && analysis.detectedArchetype?.key) || '',
    isLegal,
    games: st.total,
    wr: st.wr,
    record: fmtRecord(st.w, st.l, st.d),
    avgTurns: ts.avg ? ts.avg.toFixed(1) : '',
    externalUrl: String(meta.url || '').trim(),
    shortUrlDisplay: 'usebilio.github.io'
  };
}

function rebuildDeckShareCanvas() {
  if (!dlsState.cardModel) return;
  const useExternal = dlsState.qrTarget === 'external' && Boolean(dlsState.externalUrl);
  const usePublic = !useExternal && dlsState.isPublic && Boolean(dlsState.publicUrl);
  const qrUrl = useExternal
    ? dlsState.externalUrl
    : (usePublic
      ? dlsState.publicUrl
      : (dlsState.shareUrl || 'https://usebilio.github.io/'));
  let shortDisp = 'usebilio.github.io';
  if (useExternal) {
    try { shortDisp = new URL(dlsState.externalUrl).hostname.replace(/^www\./, ''); } catch (_) {}
  } else if (usePublic && dlsState.publicId) {
    shortDisp = `usebilio.github.io/?d=${dlsState.publicId}`;
  }
  const qrLabel = useExternal
    ? tr('QR CODE · LINK EXTERNO', 'QR CODE · EXTERNAL LINK')
    : (usePublic
      ? tr('QR CODE · PÁGINA PÚBLICA', 'QR CODE · PUBLIC DECK PAGE')
      : (dlsState.rawText
        ? tr('QR CODE · DECKLIST INTERATIVA', 'QR CODE · INTERACTIVE DECKLIST')
        : tr('QR CODE · BILIO', 'QR CODE · BILIO')));

  try {
    const canvas = renderDeckShareCardCanvas(
      { ...dlsState.cardModel, shortUrlDisplay: shortDisp },
      {
        artImages: dlsState.artImages,
        themeMode: dlsState.themeMode,
        playerName: state.playerName || '',
        qrUrl,
        qrLabel
      }
    );
    try {
      dlsState.cardDataUrl = canvas.toDataURL('image/png');
    } catch (_) {
      dlsState.cardDataUrl = '';
    }
    try {
      canvas.toBlob(blob => {
        dlsState.cardBlob = blob || null;
      }, 'image/png');
    } catch (_) {
      dlsState.cardBlob = null;
    }
  } catch (_) {
    dlsState.cardDataUrl = '';
    dlsState.cardBlob = null;
  }
}

export function isDecklistShareModalOpen() {
  return Boolean(dlsState.open);
}

export function closeDecklistShareModal() {
  if (!dlsState.open) return false;
  const wasSpectator = dlsState.mode === 'spectator';
  dlsState.open = false;
  dlsState.error = '';
  dlsState.spectatorSearch = '';
  if (wasSpectator) clearPublicDeckFromLocation();
  renderDecklistShareModal();
  return true;
}

function dlsDeriveArtCropUrl(url) {
  const clean = String(url || '').trim();
  if (!clean) return '';
  if (clean.includes('/normal/')) return clean.replace('/normal/', '/art_crop/');
  if (clean.includes('/small/')) return clean.replace('/small/', '/art_crop/');
  return clean;
}

function dlsApplySelectedPrintsToRawText(rawText, cardPrints) {
  const text = String(rawText || '').trim();
  if (!text || !cardPrints || typeof cardPrints !== 'object' || !Object.keys(cardPrints).length) return text;
  return text.split(/\r?\n/).map(line => {
    const trimmed = line.trim();
    const m = trimmed.match(/^(\d+x?)\s+(.+?)(?:\s+\(([A-Za-z0-9]{2,6})\)(?:\s+([A-Za-z0-9★-]+))?)?(\s+\*[^*]+\*)*$/);
    if (!m) return line;
    const qtyPart = m[1];
    const namePart = m[2].trim();
    const existingSet = m[3];
    const flagsPart = m[5] || '';
    if (existingSet) return line;
    const pr = cardPrints[namePart.toLowerCase()];
    if (!pr || !pr.set) return line;
    const setTag = `(${String(pr.set).toUpperCase()})${pr.collectorNumber ? ` ${pr.collectorNumber}` : ''}`;
    return `${qtyPart} ${namePart} ${setTag}${flagsPart}`;
  }).join('\n');
}

async function dlsLoadDeckCommanderArtImages(deckKey, cmdNames) {
  const cleanKey = String(deckKey || '').trim();
  const names = (Array.isArray(cmdNames) ? cmdNames : []).map(n => String(n || '').trim()).filter(Boolean);
  if (!names.length) return {};

  const savedPrints = cleanKey ? getDeckCardPrints(cleanKey) : {};
  const cacheEntry = cleanKey ? getDeckCardsCacheEntry(cleanKey) : null;
  const cachedCards = (cacheEntry && Array.isArray(cacheEntry.cards)) ? cacheEntry.cards : [];

  const overrides = {};
  const needDefaultFetch = [];

  for (const cmdName of names) {
    const low = cmdName.toLowerCase();
    // 1) Check explicit user-selected print in deckMeta.cardPrints
    let printObj = savedPrints[low] || null;
    // 2) Also match via resolved deck cards (handles flavorName -> oracle name & custom art)
    const matchedCard = cachedCards.find(c => {
      const cName = String(c?.name || '').toLowerCase();
      const cFlavor = String(c?.flavorName || '').toLowerCase();
      return cName === low || cFlavor === low;
    });
    if (!printObj && matchedCard) {
      printObj = savedPrints[String(matchedCard.name || '').toLowerCase()]
        || (matchedCard.flavorName ? savedPrints[String(matchedCard.flavorName).toLowerCase()] : null)
        || null;
    }

    const customCropUrl = printObj
      ? (printObj.artCrop || dlsDeriveArtCropUrl(printObj.imageNormal || printObj.imageSmall))
      : (matchedCard && (matchedCard.isCustomArt || matchedCard.flavorName)
          ? (matchedCard.artCrop || dlsDeriveArtCropUrl(matchedCard.imageNormal || matchedCard.imageSmall))
          : '');

    if (customCropUrl) {
      overrides[low] = {
        name: cmdName,
        artCrop: customCropUrl,
        normal: (printObj && printObj.imageNormal) || (matchedCard && matchedCard.imageNormal) || customCropUrl
      };
    } else {
      needDefaultFetch.push(cmdName);
    }
  }

  const [fetchedMap, loadedOverrides] = await Promise.all([
    needDefaultFetch.length ? loadCommanderArtImages(needDefaultFetch).catch(() => ({})) : Promise.resolve({}),
    Promise.all(Object.entries(overrides).map(async ([low, meta]) => {
      const img = await loadCorsArtImage(meta.artCrop);
      return [low, img ? { ...meta, img } : null];
    }))
  ]);

  const finalMap = { ...(fetchedMap || {}) };
  for (const [low, entry] of loadedOverrides) {
    if (entry && entry.img) finalMap[low] = entry;
  }
  return finalMap;
}

export async function openDecklistShareModal(deckKey) {
  const cleanKey = String(deckKey || '').trim();
  if (!cleanKey) return;
  const savedPrints = getDeckCardPrints(cleanKey);
  const rawText = dlsApplySelectedPrintsToRawText(getSavedDecklistText(cleanKey).trim(), savedPrints);
  const formatKey = state.format || 'commander';
  const model = buildDeckShareModel(cleanKey, rawText, formatKey);
  const pub = getDeckPublicInfo(cleanKey);

  const req = ++dlsState.reqToken;
  dlsState.open = true;
  dlsState.mode = 'export';
  dlsState.exportTab = 'card';
  dlsState.themeMode = state.theme === 'midnight' ? 'midnight' : 'light';
  dlsState.qrTarget = (!rawText && !pub.isPublic && model.externalUrl) ? 'external' : 'bilio';
  dlsState.deckKey = cleanKey;
  dlsState.deckName = model.deckName;
  dlsState.formatKey = formatKey;
  dlsState.companion = model.companionName;
  dlsState.externalUrl = model.externalUrl;
  dlsState.rawText = rawText;
  dlsState.shareUrl = '';
  dlsState.isPublic = pub.isPublic;
  dlsState.publicId = pub.publicId;
  dlsState.publicUrl = pub.url;
  dlsState.publicBusy = false;
  dlsState.publicLoading = false;
  dlsState.publicMeta = null;
  dlsState.buildingLink = Boolean(rawText);
  dlsState.loadingCard = true;
  dlsState.artImages = {};
  dlsState.cardModel = model;
  dlsState.cardDataUrl = '';
  dlsState.cardBlob = null;
  dlsState.error = '';
  renderDecklistShareModal();

  // Parallel: encode shareable #deck= link + fetch commander art (preferring user's selected printing!)
  const linkPromise = rawText
    ? encodeSharedDeckPayload({
        name: model.deckName,
        format: formatKey,
        companion: model.companionName,
        text: rawText
      }).then(tok => (tok ? buildSharedDeckUrl(tok) : '')).catch(() => '')
    : Promise.resolve('');

  const cmdNames = [model.cmd1, model.cmd2].filter(Boolean);
  const artPromise = cmdNames.length
    ? Promise.race([
        dlsLoadDeckCommanderArtImages(cleanKey, cmdNames).catch(() => ({})),
        new Promise(resolve => setTimeout(() => resolve({}), 5000))
      ])
    : Promise.resolve({});

  try {
    // 1) Resolve share URL fast (<20ms) and show the card immediately while art finishes!
    const shareUrl = await linkPromise;
    if (req !== dlsState.reqToken || !dlsState.open) return;
    dlsState.shareUrl = shareUrl;
    dlsState.buildingLink = false;

    // Wait briefly (up to 650ms) so fast Scryfall art arrives without double-flash; otherwise render immediately and upgrade when art lands
    const quickArt = await Promise.race([
      artPromise.then(res => ({ done: true, res })),
      new Promise(resolve => setTimeout(() => resolve({ done: false, res: null }), 650))
    ]);
    if (req !== dlsState.reqToken || !dlsState.open) return;

    if (quickArt.done) {
      dlsState.artImages = quickArt.res || {};
      dlsState.loadingCard = false;
      rebuildDeckShareCanvas();
      renderDecklistShareModal();
      return;
    }

    // Show card immediately with gradient fallback + QR Code while Scryfall art finishes in background
    dlsState.loadingCard = false;
    rebuildDeckShareCanvas();
    renderDecklistShareModal();

    const lateArt = await artPromise;
    if (req !== dlsState.reqToken || !dlsState.open) return;
    if (lateArt && Object.keys(lateArt).length) {
      dlsState.artImages = lateArt;
      rebuildDeckShareCanvas();
      renderDecklistShareModal();
    }
  } catch (_) {
    if (req !== dlsState.reqToken || !dlsState.open) return;
    dlsState.buildingLink = false;
    dlsState.loadingCard = false;
    rebuildDeckShareCanvas();
    renderDecklistShareModal();
  }
}

export async function openSharedDeckFromToken(token) {
  const decoded = await decodeSharedDeckPayload(token);
  if (!decoded) {
    showToast(tr('Link de decklist inválido ou corrompido.', 'Invalid or corrupted decklist link.'), 'error');
    clearSharedDeckFromLocation();
    return false;
  }

  dlsState.open = true;
  dlsState.mode = 'import';
  dlsState.deckKey = decoded.name;
  dlsState.deckName = decoded.name;
  dlsState.formatKey = decoded.format || 'commander';
  dlsState.companion = decoded.companion || '';
  dlsState.rawText = decoded.text;
  dlsState.shareUrl = buildSharedDeckUrl(token);
  dlsState.cards = [];
  dlsState.viewMode = 'visual';
  dlsState.loadingCards = true;
  dlsState.error = '';
  clearSharedDeckFromLocation();
  renderDecklistShareModal();

  try {
    const entries = parseDecklistText(decoded.text);
    const { cards } = await fetchDeckCardsFromScryfall(entries, {});
    dlsState.cards = cards;
    dlsState.loadingCards = false;
  } catch (_) {
    dlsState.loadingCards = false;
    dlsState.error = tr('Não foi possível carregar as imagens do Scryfall agora, mas você ainda pode importar ou copiar a lista em texto.', 'Could not load Scryfall images right now, but you can still import or copy the text list.');
  }
  renderDecklistShareModal();
  return true;
}

export async function openPublicDeckSpectator(publicId, prefetchedDeck = null) {
  const cleanId = String(publicId || '').trim();
  if (!cleanId && !prefetchedDeck) return false;
  const req = ++dlsState.reqToken;

  dlsState.open = true;
  dlsState.mode = 'spectator';
  dlsState.publicId = cleanId || (prefetchedDeck && prefetchedDeck.id) || '';
  dlsState.publicUrl = (prefetchedDeck && prefetchedDeck.url) || '';
  dlsState.publicLoading = !prefetchedDeck;
  dlsState.publicMeta = prefetchedDeck || null;
  dlsState.deckName = (prefetchedDeck && prefetchedDeck.deckName) || tr('Carregando deck público...', 'Loading public deck...');
  dlsState.formatKey = (prefetchedDeck && prefetchedDeck.format) || 'commander';
  dlsState.companion = (prefetchedDeck && prefetchedDeck.companion) || '';
  dlsState.rawText = (prefetchedDeck && prefetchedDeck.rawText) || '';
  dlsState.shareUrl = dlsState.publicUrl;
  dlsState.cards = [];
  dlsState.loadingCards = false;
  dlsState.viewMode = 'visual';
  dlsState.spectatorSearch = '';
  dlsState.error = '';
  renderDecklistShareModal();

  let deckDoc = prefetchedDeck;
  if (!deckDoc) {
    const res = await fetchPublicDeckById(cleanId);
    if (req !== dlsState.reqToken || !dlsState.open) return false;
    if (!res.ok || !res.deck) {
      dlsState.publicLoading = false;
      dlsState.error = res.reason === 'not_found'
        ? tr('Esta página pública de deck não foi encontrada ou o dono tornou o deck privado.', 'This public deck page was not found or the owner made it private.')
        : tr('Não foi possível carregar esta página pública agora. Verifique sua conexão.', 'Could not load this public deck page right now. Check your connection.');
      renderDecklistShareModal();
      return false;
    }
    deckDoc = res.deck;
  }

  dlsState.publicLoading = false;
  dlsState.publicMeta = deckDoc;
  dlsState.deckName = deckDoc.deckName || tr('Deck Público', 'Public Deck');
  dlsState.formatKey = deckDoc.format || 'commander';
  dlsState.companion = deckDoc.companion || '';
  dlsState.rawText = deckDoc.rawText || '';
  dlsState.publicId = deckDoc.id || cleanId;
  dlsState.publicUrl = deckDoc.url || dlsState.publicUrl;
  dlsState.shareUrl = dlsState.publicUrl;

  if (dlsState.rawText) {
    dlsState.loadingCards = true;
    renderDecklistShareModal();
    try {
      const entries = parseDecklistText(dlsState.rawText);
      const { cards } = await fetchDeckCardsFromScryfall(entries, {});
      if (req !== dlsState.reqToken || !dlsState.open) return true;
      dlsState.cards = cards;
      dlsState.loadingCards = false;
    } catch (_) {
      if (req !== dlsState.reqToken || !dlsState.open) return true;
      dlsState.loadingCards = false;
      dlsState.error = tr('Não foi possível carregar as imagens do Scryfall agora, mas você pode copiar o link ou a lista em texto.', 'Could not load Scryfall images right now, but you can still copy the link or text list.');
    }
  }
  renderDecklistShareModal();
  return true;
}

export function initSharedDeckLinkListener(ctx) {
  dlsAppCtx = ctx || null;
  const checkNow = () => {
    const publicId = extractPublicDeckIdFromLocation();
    if (publicId) {
      openPublicDeckSpectator(publicId);
      return;
    }
    const token = extractSharedDeckTokenFromLocation();
    if (token) openSharedDeckFromToken(token);
  };
  checkNow();
  if (typeof window !== 'undefined') {
    window.addEventListener('hashchange', checkNow);
  }
}

function renderExportCardTab() {
  const isDark = dlsState.themeMode !== 'light';
  const hasBothLinks = Boolean(dlsState.rawText && dlsState.externalUrl);
  const usingExternal = dlsState.qrTarget === 'external' && Boolean(dlsState.externalUrl);
  const usingPublic = !usingExternal && dlsState.isPublic && Boolean(dlsState.publicUrl);
  const activeUrlLen = usingExternal
    ? dlsState.externalUrl.length
    : (usingPublic ? dlsState.publicUrl.length : (dlsState.shareUrl || '').length);
  const isDenseQr = !usingExternal && !usingPublic && activeUrlLen > 240;

  return `
    <div class="space-y-3.5">
      ${isDenseQr ? `
        <div class="p-2.5 rounded-xl bg-[#F6DFD7] border-2 border-[#4E3626] text-[11px] font-bold flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <span>${esc(tr(
            'Atenção: este deck ainda está Privado, então o QR Code carrega todas as 100 cartas e fica muito denso para câmeras de celular. Clique em "Tornar Público" acima para gerar um QR curto cristalino!',
            'Heads up: this deck is still Private, so the QR encodes all 100 cards and is too dense for phone cameras. Click "Make Public" above to get a crisp, instant-scan short QR!'
          ))}</span>
          <button type="button" data-dls-publish-public="1" ${dlsState.publicBusy ? 'disabled' : ''}
            class="nb-btn nb-btn-green px-3 py-1 text-[11px] shrink-0">
            ${esc(dlsState.publicBusy ? tr('Publicando...', 'Publishing...') : tr('Gerar QR Curto (Público)', 'Make Public (Short QR)'))}
          </button>
        </div>
      ` : ''}
      <div class="flex items-center justify-between gap-2 flex-wrap">
        <div class="inline-flex items-center gap-1 flex-wrap">
          <button type="button" data-dls-theme="midnight" class="nb-pill px-3 py-1 text-xs ${isDark ? 'nb-pill-active' : ''}">
            ${esc(tr('Escuro (Midnight)', 'Dark (Midnight)'))}
          </button>
          <button type="button" data-dls-theme="light" class="nb-pill px-3 py-1 text-xs ${!isDark ? 'nb-pill-active' : ''}">
            ${esc(tr('Claro (Bilio)', 'Light (Bilio)'))}
          </button>
          ${hasBothLinks ? `
            <span class="text-muted mx-0.5">·</span>
            <button type="button" data-dls-qr-target="bilio" class="nb-pill px-2.5 py-1 text-[11px] ${dlsState.qrTarget !== 'external' ? 'nb-pill-active' : ''}">
              ${esc(tr('QR: Bilio', 'QR: Bilio'))}
            </button>
            <button type="button" data-dls-qr-target="external" class="nb-pill px-2.5 py-1 text-[11px] ${dlsState.qrTarget === 'external' ? 'nb-pill-active' : ''}">
              ${esc(tr('QR: Link externo', 'QR: External'))}
            </button>
          ` : ''}
        </div>
        <span class="text-[11px] font-bold text-muted">1080 × 1350 · PNG + QR</span>
      </div>

      <div class="flex items-center justify-center rounded-xl bg-[#0D0F17]/30 p-2 border border-[#4E3626]/40">
        ${dlsState.loadingCard ? `
          <div class="py-14 px-4">
            ${renderBilioSpinner({
              size: 'lg',
              label: tr('Gerando Card do Deck & QR Code...', 'Rendering Deck Card & QR Code...'),
              sublabel: tr('Buscando arte oficial do comandante no Scryfall.', 'Fetching official commander artwork from Scryfall.')
            })}
          </div>
        ` : (dlsState.cardDataUrl ? `
          <img id="deck-share-preview-img" src="${dlsState.cardDataUrl}"
            alt="${esc(tr(`Card do deck ${dlsState.deckName}`, `${dlsState.deckName} deck card`))}"
            class="max-h-[54dvh] w-auto rounded-xl border-2 border-[#4E3626] shadow-md object-contain" />
        ` : `
          <div class="py-12 text-center text-xs font-bold text-muted">${esc(tr('Não foi possível gerar a prévia do card agora.', 'Could not generate card preview right now.'))}</div>
        `)}
      </div>

      <div class="grid grid-cols-1 sm:grid-cols-3 gap-2">
        <button type="button" id="btn-dls-share-card" ${dlsState.loadingCard ? 'disabled' : ''}
          class="nb-btn nb-btn-yellow py-2 px-3 text-xs inline-flex items-center justify-center gap-1.5">
          ${dlsIcon('share', 14)}
          <span>${esc(tr('Compartilhar Card', 'Share Card'))}</span>
        </button>
        <button type="button" id="btn-dls-download-png" ${dlsState.loadingCard ? 'disabled' : ''}
          class="nb-btn py-2 px-3 text-xs inline-flex items-center justify-center gap-1.5">
          ${dlsIcon('download', 14)}
          <span>${esc(tr('Baixar PNG', 'Download PNG'))}</span>
        </button>
        <button type="button" id="btn-dls-copy-image" ${dlsState.loadingCard ? 'disabled' : ''}
          class="nb-btn py-2 px-3 text-xs inline-flex items-center justify-center gap-1.5">
          ${dlsIcon('copy', 14)}
          <span>${esc(tr('Copiar imagem', 'Copy Image'))}</span>
        </button>
      </div>
    </div>
  `;
}

function renderExportLinkTab() {
  const fmt = getFormatDef(dlsState.formatKey);
  const parsed = parseDecklistText(dlsState.rawText);
  const cardTotal = parsed.filter(e => !e.isWishlist && !e.isSideboard).reduce((a, e) => a + e.qty, 0);
  const colors = getDeckColorIdentity(dlsState.deckKey);

  return `
    <div class="space-y-4">
      <div class="nb-subtle p-3.5 space-y-2">
        <div class="flex items-center justify-between gap-2 flex-wrap">
          <div class="flex items-center gap-2 flex-wrap min-w-0">
            <span class="text-sm font-black truncate">${esc(dlsState.deckName)}</span>
            ${colors.length ? renderManaIdentityHtml(colors, { size: 'sm' }) : ''}
          </div>
          <div class="flex items-center gap-1.5">
            <span class="px-2 py-0.5 rounded text-[10px] badge-pop-purple">${esc(tr(fmt.pt, fmt.en))}</span>
            <span class="px-2 py-0.5 rounded text-[10px] badge-pop-yellow tabular-nums">${cardTotal} ${esc(tr('cartas', 'cards'))}</span>
          </div>
        </div>
        <p class="text-[11px] font-semibold text-muted">
          ${esc(tr(
            'Envie o link interativo para qualquer pessoa abrir esta decklist visual no Bilio (com imagens do Scryfall e botão de importar), ou copie/baixe o texto.',
            'Send the interactive link so anyone can view this visual decklist in Bilio (with Scryfall art & 1-click import), or copy/download the text.'
          ))}
        </p>
      </div>

      <div class="space-y-2">
        <div class="text-[11px] font-black uppercase tracking-wider text-muted">${esc(tr('Link Interativo Bilio', 'Interactive Bilio Link'))}</div>
        <div class="flex items-center gap-2 flex-wrap sm:flex-nowrap">
          <input id="dls-share-url-input" type="text" readonly
            value="${esc(dlsState.buildingLink ? tr('Gerando link compacto...', 'Generating compact link...') : (dlsState.shareUrl || ''))}"
            class="w-full sm:flex-1 min-w-0 px-2.5 py-2 text-[11px] font-mono bg-[#FCF8F0]" />
          <button type="button" id="btn-dls-copy-link" ${dlsState.buildingLink || !dlsState.shareUrl ? 'disabled' : ''}
            class="nb-btn nb-btn-yellow px-3.5 py-2 text-xs inline-flex items-center gap-1.5 shrink-0">
            ${dlsIcon('link', 13)}
            <span>${esc(tr('Copiar Link', 'Copy Link'))}</span>
          </button>
        </div>
      </div>

      <div class="grid grid-cols-1 sm:grid-cols-3 gap-2">
        <button type="button" id="btn-dls-native-share" ${dlsState.buildingLink || !dlsState.shareUrl ? 'disabled' : ''}
          class="nb-btn nb-btn-green py-2 px-3 text-xs inline-flex items-center justify-center gap-1.5">
          ${dlsIcon('send', 13)}
          <span>${esc(tr('Compartilhar Link', 'Share Link'))}</span>
        </button>
        <button type="button" id="btn-dls-copy-text"
          class="nb-btn py-2 px-3 text-xs inline-flex items-center justify-center gap-1.5">
          ${dlsIcon('copy', 13)}
          <span>${esc(tr('Copiar Texto', 'Copy Text'))}</span>
        </button>
        <button type="button" id="btn-dls-download-txt"
          class="nb-btn py-2 px-3 text-xs inline-flex items-center justify-center gap-1.5">
          ${dlsIcon('download', 13)}
          <span>${esc(tr('Baixar .txt', 'Download .txt'))}</span>
        </button>
      </div>

      <div class="space-y-1">
        <div class="text-[10px] font-black uppercase tracking-wider text-muted">${esc(tr('Prévia em texto (Moxfield / Arena / MTGO)', 'Text preview (Moxfield / Arena / MTGO)'))}</div>
        <textarea readonly rows="7" class="w-full p-2.5 text-[11px] font-mono bg-[#F3ECE0] leading-relaxed">${esc(dlsState.rawText)}</textarea>
      </div>
    </div>
  `;
}

function renderPublicPageControlBar() {
  const signedIn = Boolean(cloudState.user && cloudState.user.uid);
  if (dlsState.isPublic && dlsState.publicUrl) {
    return `
      <div class="nb-subtle p-3 space-y-2 border-2 border-[#4E3626]">
        <div class="flex items-center justify-between gap-2 flex-wrap">
          <div class="flex items-center gap-1.5 flex-wrap">
            <span class="px-2 py-0.5 rounded text-[10px] badge-win inline-flex items-center gap-1">
              ${dlsIcon('globe', 11)}
              <span>${esc(tr('Página Pública Ativa', 'Public Page Live'))}</span>
            </span>
            <span class="text-[11px] font-bold text-muted">${esc(tr('Modo espectador (somente leitura) · QR Code curto ativo', 'Read-only spectator page · Short QR active'))}</span>
          </div>
        </div>
        <div class="flex items-center gap-1.5 flex-wrap sm:flex-nowrap">
          <input id="dls-public-url-input" type="text" readonly value="${esc(dlsState.publicUrl)}"
            class="w-full sm:flex-1 min-w-0 px-2.5 py-1.5 text-[11px] font-mono bg-[#FCF8F0]" />
          <button type="button" id="btn-dls-copy-public-link" class="nb-btn nb-btn-yellow px-3 py-1.5 text-xs inline-flex items-center gap-1 shrink-0">
            ${dlsIcon('link', 12)}
            <span>${esc(tr('Copiar Link', 'Copy Link'))}</span>
          </button>
        </div>
        <div class="flex items-center gap-1.5 flex-wrap">
          <button type="button" id="btn-dls-preview-public" class="nb-btn px-2.5 py-1 text-[11px] inline-flex items-center gap-1">
            ${dlsIcon('eye', 12)}
            <span>${esc(tr('Ver como espectador', 'Preview spectator page'))}</span>
          </button>
          <button type="button" id="btn-dls-publish-public" ${dlsState.publicBusy ? 'disabled' : ''}
            class="nb-btn px-2.5 py-1 text-[11px] inline-flex items-center gap-1">
            ${dlsIcon('refresh', 11)}
            <span>${esc(dlsState.publicBusy ? tr('Atualizando...', 'Updating...') : tr('Atualizar página', 'Sync changes'))}</span>
          </button>
          <button type="button" id="btn-dls-unpublish-public" ${dlsState.publicBusy ? 'disabled' : ''}
            class="nb-btn nb-btn-pink px-2.5 py-1 text-[11px] inline-flex items-center gap-1">
            ${dlsIcon('lock', 11)}
            <span>${esc(tr('Tornar Privado', 'Make Private'))}</span>
          </button>
        </div>
      </div>
    `;
  }

  return `
    <div class="nb-subtle p-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
      <div class="space-y-0.5 min-w-0">
        <div class="flex items-center gap-1.5 flex-wrap">
          <span class="px-2 py-0.5 rounded text-[10px] badge-neutral inline-flex items-center gap-1">
            ${dlsIcon('lock', 10)}
            <span>${esc(tr('Deck Privado', 'Private Deck'))}</span>
          </span>
          <span class="text-xs font-black">${esc(tr('Página Pública (Modo Espectador)', 'Public Deck Page (Spectator Mode)'))}</span>
        </div>
        <p class="text-[11px] font-semibold text-muted">
          ${esc(signedIn
            ? tr('Gere um link curto (?d=...) e QR Code limpo para qualquer pessoa ver a decklist como espectador (sem poder editar).', 'Create a short link (?d=...) & clean QR Code so anyone can view this deck read-only.')
            : tr('Entre com sua conta Google em Conta para ativar links curtos de página pública (ou use o card e link compactado normalmente).', 'Sign in with Google in Account to enable short public deck pages (or use the card & compact link normally).'))}
        </p>
      </div>
      <button type="button" id="btn-dls-publish-public" ${dlsState.publicBusy ? 'disabled' : ''}
        class="nb-btn nb-btn-green px-3 py-1.5 text-xs inline-flex items-center justify-center gap-1.5 shrink-0">
        ${dlsIcon('globe', 13)}
        <span>${esc(dlsState.publicBusy ? tr('Publicando...', 'Publishing...') : tr('Tornar Público', 'Make Public'))}</span>
      </button>
    </div>
  `;
}

function renderExportModalBody() {
  const hasList = Boolean(dlsState.rawText);
  const activeTab = (hasList && dlsState.exportTab === 'link') ? 'link' : 'card';

  return `
    <div class="space-y-3.5">
      ${renderPublicPageControlBar()}
      ${hasList ? `
        <div class="flex items-center gap-1.5 pb-2.5 border-b border-[#DCCBAE] flex-wrap">
          <button type="button" data-dls-export-tab="card"
            class="nb-pill px-3 py-1.5 text-xs inline-flex items-center gap-1.5 ${activeTab === 'card' ? 'nb-pill-active' : ''}">
            ${dlsIcon('image', 13)}
            <span>${esc(tr('Card Visual & QR (PNG)', 'Visual Card & QR (PNG)'))}</span>
          </button>
          <button type="button" data-dls-export-tab="link"
            class="nb-pill px-3 py-1.5 text-xs inline-flex items-center gap-1.5 ${activeTab === 'link' ? 'nb-pill-active' : ''}">
            ${dlsIcon('link', 13)}
            <span>${esc(tr('Link & Texto (.txt)', 'Link & Text (.txt)'))}</span>
          </button>
        </div>
      ` : ''}
      ${activeTab === 'link' ? renderExportLinkTab() : renderExportCardTab()}
    </div>
  `;
}

function renderImportModalBody() {
  const fmt = getFormatDef(dlsState.formatKey);
  const isCmdFormat = Boolean(fmt && fmt.cmdFormat);
  const parsed = parseDecklistText(dlsState.rawText);
  const rawCount = parsed.filter(e => !e.isWishlist && !e.isSideboard).reduce((a, e) => a + e.qty, 0);

  const cards = Array.isArray(dlsState.cards) ? dlsState.cards : [];
  const hasExplicit = cards.some(c => !c.isWishlist && !c.isSideboard && Boolean(c.isCommander));
  const legality = cards.length
    ? evaluateDeckLegality(cards, {
        deckKey: dlsState.deckName,
        formatKey: dlsState.formatKey,
        isCommanderFn: c => isDeckCommanderCard(c, dlsState.deckName, dlsState.formatKey, hasExplicit)
      })
    : null;
  const part = cards.length
    ? partitionDeckCardsForDisplay(cards, { groupBy: 'type', deckKey: dlsState.deckName, formatKey: dlsState.formatKey, isCmdFormat })
    : { commanders: [], companions: [], groups: [], sideboard: [], wishlist: [] };

  return `
    <div class="space-y-4">
      <div class="nb-subtle p-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div class="space-y-1 min-w-0">
          <div class="flex items-center gap-2 flex-wrap">
            <h3 class="text-base font-black truncate">${esc(dlsState.deckName)}</h3>
            <span class="px-2 py-0.5 rounded text-[10px] badge-pop-purple">${esc(tr(fmt.pt, fmt.en))}</span>
            <span class="px-2 py-0.5 rounded text-[10px] badge-pop-yellow tabular-nums">${rawCount} ${esc(tr('cartas', 'cards'))}</span>
            ${legality ? `<span class="px-2 py-0.5 rounded text-[10px] ${legality.isLegal ? 'badge-win' : 'badge-loss'}">${esc(legality.isLegal ? tr('✓ Deck Legal', '✓ Legal Deck') : `! ${legality.issues.length}`)}</span>` : ''}
          </div>
          ${legality && legality.allowedColors.length ? `<div class="pt-0.5">${renderManaIdentityHtml(legality.allowedColors, { size: 'sm' })}</div>` : ''}
        </div>
        <div class="flex items-center gap-1.5 flex-wrap shrink-0">
          <button type="button" id="btn-dls-import-deck" class="nb-btn nb-btn-yellow px-3.5 py-1.5 text-xs inline-flex items-center gap-1.5">
            ${dlsIcon('plus', 13)}
            <span>${esc(tr('Salvar na minha Garagem', 'Save to my Garage'))}</span>
          </button>
          <button type="button" id="btn-dls-copy-text" class="nb-btn px-2.5 py-1.5 text-xs inline-flex items-center gap-1">
            ${dlsIcon('copy', 12)}
            <span>${esc(tr('Copiar', 'Copy'))}</span>
          </button>
          <button type="button" id="btn-dls-download-txt" class="nb-btn px-2.5 py-1.5 text-xs inline-flex items-center gap-1">
            ${dlsIcon('download', 12)}
            <span>.txt</span>
          </button>
        </div>
      </div>

      ${dlsState.error ? `
        <div class="p-2.5 rounded-lg bg-[#F6DFD7] border border-[#4E3626] text-xs font-bold">${esc(dlsState.error)}</div>
      ` : ''}

      ${dlsState.loadingCards ? `
        <div class="p-8 text-center">
          ${renderBilioSpinner({
            size: 'md',
            label: tr(`Carregando ${rawCount} cartas do Scryfall...`, `Loading ${rawCount} cards from Scryfall...`)
          })}
        </div>
      ` : (cards.length ? `
        <div class="flex items-center justify-between gap-2">
          <span class="text-xs font-black uppercase tracking-wider text-muted">${esc(tr('Lista de Cartas', 'Card List'))}</span>
          <div class="inline-flex items-center gap-1">
            <button type="button" data-dls-view="visual" class="nb-pill px-2.5 py-1 text-xs ${dlsState.viewMode === 'visual' ? 'nb-pill-active' : ''}">${esc(tr('Imagens', 'Images'))}</button>
            <button type="button" data-dls-view="text" class="nb-pill px-2.5 py-1 text-xs ${dlsState.viewMode === 'text' ? 'nb-pill-active' : ''}">${esc(tr('Texto', 'Text'))}</button>
          </div>
        </div>

        ${part.commanders.length ? `
          <div class="nb-subtle p-3 space-y-2">
            <div class="text-[11px] font-black uppercase tracking-wider text-muted">${esc(tr('Zona de Comando', 'Command Zone'))}</div>
            <div class="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
              ${part.commanders.map(c => `
                <div class="space-y-1">
                  ${c.imageNormal ? `<img src="${esc(c.imageNormal)}" alt="${esc(c.name)}" loading="lazy" class="w-full rounded-xl border-2 border-[#4E3626] aspect-[488/680] object-cover" />` : ''}
                  <div class="text-[11px] font-black truncate">★ ${esc(c.name)}</div>
                </div>
              `).join('')}
            </div>
          </div>
        ` : ''}

        ${dlsState.viewMode === 'visual' ? `
          <div class="space-y-4">
            ${part.groups.map(g => `
              <div class="space-y-2">
                <div class="flex items-center gap-2 pb-1 border-b border-[#DCCBAE]">
                  <span class="text-xs font-black">${esc(g.label)}</span>
                  <span class="px-1.5 py-0.2 rounded text-[10px] badge-pop-yellow tabular-nums">${g.count}</span>
                </div>
                <div class="grid grid-cols-2 sm:grid-cols-4 gap-2">
                  ${g.cards.map(c => `
                    <div class="space-y-1">
                      <div class="relative">
                        ${c.imageNormal ? `<img src="${esc(c.imageNormal)}" alt="${esc(c.name)}" loading="lazy" class="w-full rounded-lg border border-[#4E3626] aspect-[488/680] object-cover bg-[#F3ECE0]" />` : `<div class="w-full rounded-lg border border-[#4E3626] aspect-[488/680] p-2 text-[10px] font-bold bg-[#FCF8F0]">${esc(c.name)}</div>`}
                        ${c.qty > 1 ? `<span class="absolute top-1 left-1 px-1 py-0.2 rounded bg-[#4E3626] text-[#F1D27A] text-[10px] font-black">×${c.qty}</span>` : ''}
                      </div>
                      <div class="text-[10px] font-extrabold truncate">${esc(c.name)}</div>
                    </div>
                  `).join('')}
                </div>
              </div>
            `).join('')}
          </div>
        ` : `
          <div class="grid grid-cols-1 sm:grid-cols-2 gap-3">
            ${part.groups.map(g => `
              <div class="nb-subtle p-3 space-y-1">
                <div class="flex items-center justify-between pb-1 border-b border-[#DCCBAE]">
                  <span class="text-xs font-black">${esc(g.label)}</span>
                  <span class="px-1.5 py-0.2 rounded text-[10px] badge-pop-yellow tabular-nums">${g.count}</span>
                </div>
                <div class="divide-y divide-[#DCCBAE] text-xs">
                  ${g.cards.map(c => `<div class="py-1 flex items-center justify-between gap-2"><span class="truncate"><strong class="text-muted mr-1">${c.qty}</strong>${esc(c.name)}</span><span class="text-[10px] font-mono text-muted shrink-0">${esc((c.manaCost || '').replace(/[{}]/g, ''))}</span></div>`).join('')}
                </div>
              </div>
            `).join('')}
          </div>
        `}
      ` : `
        <textarea readonly rows="10" class="w-full p-2.5 text-xs font-mono bg-[#F3ECE0] leading-relaxed">${esc(dlsState.rawText)}</textarea>
      `)}
    </div>
  `;
}

function renderSpectatorModalBody() {
  if (dlsState.publicLoading) {
    return `
      <div class="p-10 text-center">
        ${renderBilioSpinner({
          size: 'lg',
          label: tr('Carregando página pública do deck...', 'Loading public deck page...'),
          sublabel: tr('Buscando informações e cartas no Bilio e no Scryfall.', 'Fetching deck details and cards from Bilio & Scryfall.')
        })}
      </div>
    `;
  }

  const meta = dlsState.publicMeta || {};
  if (!meta.deckName && dlsState.error) {
    return `
      <div class="p-8 text-center space-y-3">
        <div class="inline-flex items-center gap-1.5 px-2.5 py-1 rounded text-xs badge-loss">
          ${dlsIcon('lock', 12)}
          <span>${esc(tr('Deck indisponível', 'Deck unavailable'))}</span>
        </div>
        <p class="text-sm font-bold max-w-md mx-auto">${esc(dlsState.error)}</p>
        <button type="button" id="btn-close-dls" class="nb-btn nb-btn-yellow px-4 py-2 text-xs">
          ${esc(tr('Abrir meu Bilio', 'Open my Bilio'))}
        </button>
      </div>
    `;
  }

  const fmt = getFormatDef(dlsState.formatKey || meta.format || 'commander');
  const isCmdFormat = Boolean(fmt && fmt.cmdFormat);
  const parsed = dlsState.rawText ? parseDecklistText(dlsState.rawText) : [];
  const rawCount = parsed.filter(e => !e.isWishlist && !e.isSideboard).reduce((a, e) => a + e.qty, 0) || meta.cardCount || 0;
  const colors = Array.isArray(meta.colors) ? meta.colors : [];
  const curve = Array.isArray(meta.curve) && meta.curve.length >= 7 ? meta.curve.slice(0, 7) : null;
  const hasStats = Boolean(meta.lands || meta.ramp || meta.draw || meta.interaction);

  const cards = Array.isArray(dlsState.cards) ? dlsState.cards : [];
  const hasExplicit = cards.some(c => !c.isWishlist && !c.isSideboard && Boolean(c.isCommander));
  const legality = cards.length
    ? evaluateDeckLegality(cards, {
        deckKey: dlsState.deckName,
        formatKey: dlsState.formatKey,
        isCommanderFn: c => isDeckCommanderCard(c, dlsState.deckName, dlsState.formatKey, hasExplicit)
      })
    : null;
  const part = cards.length
    ? partitionDeckCardsForDisplay(cards, {
        groupBy: 'type',
        deckKey: dlsState.deckName,
        formatKey: dlsState.formatKey,
        search: dlsState.spectatorSearch || '',
        isCmdFormat
      })
    : { commanders: [], companions: [], groups: [], sideboard: [], wishlist: [], shownCount: 0 };

  const cmdSubtitle = meta.cmd2 ? `${meta.cmd1} // ${meta.cmd2}` : (meta.cmd1 || '');

  return `
    <div class="space-y-4">
      <!-- Read-Only Spectator Banner & Actions -->
      <div class="nb-subtle p-4 space-y-3 border-2 border-[#4E3626]">
        <div class="flex flex-col sm:flex-row sm:items-start justify-between gap-3">
          <div class="space-y-1.5 min-w-0">
            <div class="flex items-center gap-1.5 flex-wrap">
              <span class="px-2 py-0.5 rounded text-[10px] badge-win inline-flex items-center gap-1">
                ${dlsIcon('eye', 11)}
                <span>${esc(tr('Modo Espectador · Somente leitura', 'Spectator Mode · Read-Only'))}</span>
              </span>
              <span class="px-2 py-0.5 rounded text-[10px] badge-pop-purple">${esc(tr(fmt.pt, fmt.en))}</span>
              ${rawCount ? `<span class="px-2 py-0.5 rounded text-[10px] badge-pop-yellow tabular-nums">${rawCount} ${esc(tr('cartas', 'cards'))}</span>` : ''}
              ${meta.bracketLabel ? `<span class="px-2 py-0.5 rounded text-[10px] badge-pop-yellow font-black">★ ${esc(meta.bracketLabel)}${meta.powerOverall ? ` · ${Number(meta.powerOverall).toFixed(1)}/10` : ''}</span>` : ''}
              ${legality ? `<span class="px-2 py-0.5 rounded text-[10px] ${legality.isLegal ? 'badge-win' : 'badge-loss'}">${esc(legality.isLegal ? tr('✓ Deck Legal', '✓ Legal Deck') : `! ${legality.issues.length}`)}</span>` : ''}
            </div>
            <h3 class="text-lg sm:text-xl font-black leading-tight break-words">${esc(dlsState.deckName)}</h3>
            <div class="flex items-center gap-2 flex-wrap text-xs font-semibold text-muted">
              ${meta.ownerName ? `<span>${esc(tr(`por ${meta.ownerName}`, `by ${meta.ownerName}`))}</span>` : ''}
              ${cmdSubtitle && cmdSubtitle.toLowerCase() !== dlsState.deckName.toLowerCase() ? `<span>· ★ ${esc(cmdSubtitle)}</span>` : ''}
              ${meta.companion ? `<span>· Companion: ${esc(meta.companion)}</span>` : ''}
            </div>
            ${colors.length ? `<div class="pt-0.5">${renderManaIdentityHtml(colors, { size: 'sm' })}</div>` : ''}
          </div>

          <div class="flex items-center gap-1.5 flex-wrap shrink-0">
            <button type="button" id="btn-dls-copy-public-link" class="nb-btn nb-btn-yellow px-3 py-1.5 text-xs inline-flex items-center gap-1.5">
              ${dlsIcon('link', 13)}
              <span>${esc(tr('Copiar Link do Deck', 'Copy Deck Link'))}</span>
            </button>
            ${dlsState.rawText ? `
              <button type="button" id="btn-dls-copy-text" class="nb-btn px-2.5 py-1.5 text-xs inline-flex items-center gap-1">
                ${dlsIcon('copy', 12)}
                <span>${esc(tr('Copiar Lista', 'Copy List'))}</span>
              </button>
              <button type="button" id="btn-dls-download-txt" class="nb-btn px-2.5 py-1.5 text-xs inline-flex items-center gap-1">
                ${dlsIcon('download', 12)}
                <span>.txt</span>
              </button>
              <button type="button" id="btn-dls-import-deck" class="nb-btn nb-btn-green px-2.5 py-1.5 text-xs inline-flex items-center gap-1">
                ${dlsIcon('plus', 12)}
                <span>${esc(tr('Salvar cópia', 'Save copy'))}</span>
              </button>
            ` : ''}
          </div>
        </div>

        ${(hasStats || (curve && curve.some(n => n > 0))) ? `
          <div class="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-2.5 border-t border-[#DCCBAE]">
            ${hasStats ? `
              <div class="grid grid-cols-4 gap-1.5 text-center">
                <div class="p-1.5 rounded-lg bg-[#FCF8F0] border border-[#DCCBAE]">
                  <div class="text-[9px] font-black uppercase text-muted">${esc(tr('Terrenos', 'Lands'))}</div>
                  <div class="text-sm font-black tabular-nums">${meta.lands || 0}</div>
                </div>
                <div class="p-1.5 rounded-lg bg-[#FCF8F0] border border-[#DCCBAE]">
                  <div class="text-[9px] font-black uppercase text-muted">Ramp</div>
                  <div class="text-sm font-black tabular-nums">${meta.ramp || 0}</div>
                </div>
                <div class="p-1.5 rounded-lg bg-[#FCF8F0] border border-[#DCCBAE]">
                  <div class="text-[9px] font-black uppercase text-muted">Draw</div>
                  <div class="text-sm font-black tabular-nums">${meta.draw || 0}</div>
                </div>
                <div class="p-1.5 rounded-lg bg-[#FCF8F0] border border-[#DCCBAE]">
                  <div class="text-[9px] font-black uppercase text-muted">${esc(tr('Interação', 'Interact'))}</div>
                  <div class="text-sm font-black tabular-nums">${meta.interaction || 0}</div>
                </div>
              </div>
            ` : ''}
            ${curve && curve.some(n => n > 0) ? (() => {
              const maxV = Math.max(1, ...curve);
              const labels = ['0', '1', '2', '3', '4', '5', '6+'];
              return `
                <div class="p-2 rounded-lg bg-[#FCF8F0] border border-[#DCCBAE] space-y-1">
                  <div class="flex items-center justify-between text-[10px] font-black uppercase text-muted">
                    <span>${esc(tr('Curva de Mana', 'Mana Curve'))}</span>
                    ${meta.avgMv ? `<span class="tabular-nums">AVG MV ${Number(meta.avgMv).toFixed(2)}</span>` : ''}
                  </div>
                  <div class="grid grid-cols-7 gap-1 items-end h-12 pt-1">
                    ${curve.map((v, i) => `
                      <div class="flex flex-col items-center gap-0.5">
                        <div class="w-full rounded-t border border-[#4E3626]" style="height:${v ? Math.max(5, Math.round((v / maxV) * 28)) : 2}px; background:${i <= 2 ? '#C8CF7A' : (i <= 4 ? '#F1D27A' : '#E06D53')};" title="MV ${labels[i]}: ${v}"></div>
                        <span class="text-[9px] font-black text-muted">${labels[i]}</span>
                      </div>
                    `).join('')}
                  </div>
                </div>
              `;
            })() : ''}
          </div>
        ` : ''}
      </div>

      ${dlsState.error ? `
        <div class="p-2.5 rounded-lg bg-[#F6DFD7] border border-[#4E3626] text-xs font-bold">${esc(dlsState.error)}</div>
      ` : ''}

      ${!dlsState.rawText ? `
        <div class="p-6 text-center nb-subtle text-xs font-bold text-muted">
          ${esc(tr('Este deck público ainda não tem uma lista de cartas anexada pelo autor.', 'This public deck does not have a card list attached by the author yet.'))}
        </div>
      ` : (dlsState.loadingCards ? `
        <div class="p-8 text-center">
          ${renderBilioSpinner({
            size: 'md',
            label: tr(`Carregando ${rawCount} cartas do Scryfall...`, `Loading ${rawCount} cards from Scryfall...`)
          })}
        </div>
      ` : (cards.length ? `
        <div class="flex items-center justify-between gap-2 flex-wrap">
          <div class="flex items-center gap-2 flex-wrap">
            <span class="text-xs font-black uppercase tracking-wider text-muted">${esc(tr('Decklist', 'Decklist'))}</span>
            <input id="dls-spectator-search" type="search" value="${esc(dlsState.spectatorSearch || '')}"
              placeholder="${esc(tr('Buscar carta nesta lista...', 'Search card in this list...'))}"
              class="px-2.5 py-1 text-xs w-52 bg-[#FCF8F0]" />
          </div>
          <div class="inline-flex items-center gap-1">
            <button type="button" data-dls-view="visual" class="nb-pill px-2.5 py-1 text-xs ${dlsState.viewMode === 'visual' ? 'nb-pill-active' : ''}">${esc(tr('Imagens', 'Images'))}</button>
            <button type="button" data-dls-view="text" class="nb-pill px-2.5 py-1 text-xs ${dlsState.viewMode === 'text' ? 'nb-pill-active' : ''}">${esc(tr('Texto', 'Text'))}</button>
          </div>
        </div>

        ${(part.commanders.length || part.companions.length) ? `
          <div class="nb-subtle p-3 space-y-2">
            <div class="text-[11px] font-black uppercase tracking-wider text-muted">${esc(tr('Zona de Comando', 'Command Zone'))}</div>
            <div class="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
              ${part.commanders.map(c => `
                <a href="${esc(scryfallCardUrl(c.name))}" target="_blank" rel="noopener noreferrer" class="space-y-1 block hover:opacity-90">
                  ${c.imageNormal ? `<img src="${esc(c.imageNormal)}" alt="${esc(c.name)}" loading="lazy" class="w-full rounded-xl border-2 border-[#4E3626] aspect-[488/680] object-cover" />` : ''}
                  <div class="text-[11px] font-black truncate">★ ${esc(c.name)}</div>
                </a>
              `).join('')}
              ${part.companions.map(c => `
                <a href="${esc(scryfallCardUrl(c.name))}" target="_blank" rel="noopener noreferrer" class="space-y-1 block hover:opacity-90">
                  ${c.imageNormal ? `<img src="${esc(c.imageNormal)}" alt="${esc(c.name)}" loading="lazy" class="w-full rounded-xl border-2 border-[#53589A] aspect-[488/680] object-cover" />` : ''}
                  <div class="text-[11px] font-black truncate">★ Companion · ${esc(c.name)}</div>
                </a>
              `).join('')}
            </div>
          </div>
        ` : ''}

        ${dlsState.viewMode === 'visual' ? `
          <div class="space-y-4">
            ${part.groups.map(g => `
              <div class="space-y-2">
                <div class="flex items-center gap-2 pb-1 border-b border-[#DCCBAE]">
                  <span class="text-xs font-black">${esc(g.label)}</span>
                  <span class="px-1.5 py-0.2 rounded text-[10px] badge-pop-yellow tabular-nums">${g.count}</span>
                </div>
                <div class="grid grid-cols-2 sm:grid-cols-4 gap-2">
                  ${g.cards.map(c => `
                    <a href="${esc(scryfallCardUrl(c.name))}" target="_blank" rel="noopener noreferrer" class="space-y-1 block hover:opacity-90">
                      <div class="relative">
                        ${c.imageNormal ? `<img src="${esc(c.imageNormal)}" alt="${esc(c.name)}" loading="lazy" class="w-full rounded-lg border border-[#4E3626] aspect-[488/680] object-cover bg-[#F3ECE0]" />` : `<div class="w-full rounded-lg border border-[#4E3626] aspect-[488/680] p-2 text-[10px] font-bold bg-[#FCF8F0]">${esc(c.name)}</div>`}
                        ${c.qty > 1 ? `<span class="absolute top-1 left-1 px-1 py-0.2 rounded bg-[#4E3626] text-[#F1D27A] text-[10px] font-black">×${c.qty}</span>` : ''}
                      </div>
                      <div class="text-[10px] font-extrabold truncate">${esc(c.name)}</div>
                    </a>
                  `).join('')}
                </div>
              </div>
            `).join('')}
          </div>
        ` : `
          <div class="grid grid-cols-1 sm:grid-cols-2 gap-3">
            ${part.groups.map(g => `
              <div class="nb-subtle p-3 space-y-1">
                <div class="flex items-center justify-between pb-1 border-b border-[#DCCBAE]">
                  <span class="text-xs font-black">${esc(g.label)}</span>
                  <span class="px-1.5 py-0.2 rounded text-[10px] badge-pop-yellow tabular-nums">${g.count}</span>
                </div>
                <div class="divide-y divide-[#DCCBAE] text-xs">
                  ${g.cards.map(c => `<a href="${esc(scryfallCardUrl(c.name))}" target="_blank" rel="noopener noreferrer" class="py-1 flex items-center justify-between gap-2 hover:underline"><span class="truncate"><strong class="text-muted mr-1">${c.qty}</strong>${esc(c.name)}</span><span class="text-[10px] font-mono text-muted shrink-0">${esc((c.manaCost || '').replace(/[{}]/g, ''))}</span></a>`).join('')}
                </div>
              </div>
            `).join('')}
          </div>
        `}

        ${part.sideboard && part.sideboard.length ? `
          <div class="nb-subtle p-3 space-y-1.5">
            <div class="text-xs font-black">Sideboard (${part.sideboard.reduce((a, c) => a + (Number(c.qty) || 1), 0)})</div>
            <div class="flex flex-wrap gap-1.5">
              ${part.sideboard.map(c => `<a href="${esc(scryfallCardUrl(c.name))}" target="_blank" rel="noopener noreferrer" class="px-2 py-0.5 rounded bg-[#FCF8F0] border border-[#4E3626] text-[11px] font-bold hover:bg-[#F1D27A]/50">${c.qty}× ${esc(c.name)}</a>`).join('')}
            </div>
          </div>
        ` : ''}
      ` : `
        <textarea readonly rows="10" class="w-full p-2.5 text-xs font-mono bg-[#F3ECE0] leading-relaxed">${esc(dlsState.rawText)}</textarea>
      `))}
    </div>
  `;
}

export function renderDecklistShareModal() {
  const host = document.getElementById('decklist-share-modal');
  if (!host) return;
  if (!dlsState.open) {
    host.classList.add('hidden');
    host.innerHTML = '';
    return;
  }

  const isImport = dlsState.mode === 'import';
  const isSpectator = dlsState.mode === 'spectator';
  const isWide = isImport || isSpectator;
  const title = isSpectator
    ? tr('Página Pública do Deck · Bilio', 'Public Deck Page · Bilio')
    : (isImport
      ? tr('Decklist Compartilhada · Bilio', 'Shared Decklist · Bilio')
      : tr('Compartilhar Deck', 'Share Deck Card'));

  host.classList.remove('hidden');
  host.innerHTML = `
    <div id="dls-backdrop" class="rc-backdrop flex items-center justify-center p-3 sm:p-5 overflow-y-auto">
      <div class="nb-card w-full ${isSpectator ? 'max-w-4xl' : (isWide ? 'max-w-3xl' : 'max-w-lg')} max-h-[92dvh] flex flex-col overflow-hidden" role="dialog" aria-modal="true" aria-label="${esc(title)}">
        <div class="px-4 sm:px-5 py-3.5 bg-[#F1D27A] border-b-2 border-[#4E3626] flex items-center justify-between gap-2">
          <div class="flex items-center gap-2 min-w-0">
            <span class="w-8 h-8 rounded-lg bg-[#FCF8F0] border-2 border-[#4E3626] inline-flex items-center justify-center text-[#4E3626] shrink-0">
              ${dlsIcon(isSpectator ? 'globe' : 'share', 15)}
            </span>
            <h2 class="text-sm sm:text-base font-black truncate">${esc(title)}</h2>
          </div>
          <button type="button" id="btn-close-dls" class="nb-btn px-2 py-1 text-xs inline-flex items-center justify-center" aria-label="${esc(tr('Fechar', 'Close'))}">
            ${dlsIcon('close', 14)}
          </button>
        </div>
        <div class="p-4 sm:p-5 overflow-y-auto scroll-thin flex-1">
          ${isSpectator ? renderSpectatorModalBody() : (isImport ? renderImportModalBody() : renderExportModalBody())}
        </div>
      </div>
    </div>
  `;
}

function triggerDeckPngDownload() {
  if (!dlsState.cardDataUrl) return;
  const a = document.createElement('a');
  a.href = dlsState.cardDataUrl;
  a.download = slugFileName(`bilio-${dlsState.deckName}`, 'png');
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  showToast(tr('Card PNG do deck baixado!', 'Deck Card PNG downloaded!'));
}

async function shareDeckCardNative() {
  if (!dlsState.cardDataUrl) return;
  try {
    let blob = dlsState.cardBlob;
    if (!blob) {
      const r = await fetch(dlsState.cardDataUrl);
      blob = await r.blob();
    }
    const file = new File([blob], slugFileName(`bilio-${dlsState.deckName}`, 'png'), { type: 'image/png' });
    const shareData = {
      title: `${dlsState.deckName} · Bilio`,
      text: tr(`Confira meu deck ${dlsState.deckName} no Bilio!`, `Check out my ${dlsState.deckName} deck on Bilio!`),
      files: [file]
    };
    if (navigator.canShare && navigator.canShare({ files: [file] })) {
      await navigator.share(shareData);
      return;
    }
  } catch (err) {
    if (err && err.name === 'AbortError') return;
  }
  triggerDeckPngDownload();
}

async function copyDeckCardImage() {
  if (!dlsState.cardDataUrl) return;
  try {
    if (navigator.clipboard && typeof window.ClipboardItem === 'function') {
      let blob = dlsState.cardBlob;
      if (!blob) {
        const r = await fetch(dlsState.cardDataUrl);
        blob = await r.blob();
      }
      await navigator.clipboard.write([new window.ClipboardItem({ 'image/png': blob })]);
      showToast(tr('Card copiado! Cole no WhatsApp ou Discord.', 'Card copied! Paste into WhatsApp or Discord.'));
      return;
    }
  } catch (_) {}
  triggerDeckPngDownload();
}

export function handleDecklistShareClick(e, ctx) {
  const shareBtn = e.target.closest('[data-dl-share-deck]');
  if (shareBtn) {
    const dk = shareBtn.dataset.dlShareDeck || state.selectedDeck || '';
    if (dk) openDecklistShareModal(dk);
    return true;
  }

  if (!dlsState.open) return false;

  if (e.target.closest('#btn-close-dls') || e.target.id === 'dls-backdrop') {
    closeDecklistShareModal();
    return true;
  }

  const expTabBtn = e.target.closest('[data-dls-export-tab]');
  if (expTabBtn) {
    dlsState.exportTab = expTabBtn.dataset.dlsExportTab === 'link' ? 'link' : 'card';
    renderDecklistShareModal();
    return true;
  }

  const themeBtn = e.target.closest('[data-dls-theme]');
  if (themeBtn) {
    const next = themeBtn.dataset.dlsTheme === 'light' ? 'light' : 'midnight';
    if (dlsState.themeMode !== next) {
      dlsState.themeMode = next;
      rebuildDeckShareCanvas();
      renderDecklistShareModal();
    }
    return true;
  }

  const qrTargetBtn = e.target.closest('[data-dls-qr-target]');
  if (qrTargetBtn) {
    const next = qrTargetBtn.dataset.dlsQrTarget === 'external' ? 'external' : 'bilio';
    if (dlsState.qrTarget !== next) {
      dlsState.qrTarget = next;
      rebuildDeckShareCanvas();
      renderDecklistShareModal();
    }
    return true;
  }

  if (e.target.closest('#btn-dls-share-card')) {
    shareDeckCardNative();
    return true;
  }

  if (e.target.closest('#btn-dls-download-png')) {
    triggerDeckPngDownload();
    return true;
  }

  if (e.target.closest('#btn-dls-copy-image')) {
    copyDeckCardImage();
    return true;
  }

  const viewBtn = e.target.closest('[data-dls-view]');
  if (viewBtn) {
    dlsState.viewMode = viewBtn.dataset.dlsView === 'text' ? 'text' : 'visual';
    renderDecklistShareModal();
    return true;
  }

  if (e.target.closest('#btn-dls-publish-public, [data-dls-publish-public]')) {
    if (!cloudState.user || !cloudState.user.uid) {
      showToast(tr('Entre com sua conta Google em Conta para publicar uma página pública de deck.', 'Sign in with Google in Account to publish a public deck page.'), 'error');
      return true;
    }
    if (dlsState.publicBusy || !dlsState.deckKey) return true;
    dlsState.publicBusy = true;
    renderDecklistShareModal();
    publishPublicDeck(dlsState.deckKey, dlsState.cardModel, dlsState.rawText, state.playerName || '').then(res => {
      dlsState.publicBusy = false;
      if (!res.ok) {
        const msg = res.reason === 'permission-denied'
          ? tr('Permissão negada no Firestore — verifique se as firestore.rules v3.16.0 foram publicadas no Firebase Console.', 'Firestore permission denied — verify firestore.rules v3.16.0 are published in Firebase Console.')
          : tr('Não foi possível publicar a página pública agora.', 'Could not publish public page right now.');
        showToast(msg, 'error');
        renderDecklistShareModal();
        return;
      }
      dlsState.isPublic = true;
      dlsState.publicId = res.publicId;
      dlsState.publicUrl = res.url;
      dlsState.qrTarget = 'bilio';
      rebuildDeckShareCanvas();
      renderDecklistShareModal();
      const appCtx = ctx || dlsAppCtx;
      if (appCtx && typeof appCtx.render === 'function') appCtx.render();
      showToast(tr('Página pública ativa! Link curto e QR Code atualizados.', 'Public deck page live! Short link & QR Code updated.'));
    });
    return true;
  }

  if (e.target.closest('#btn-dls-unpublish-public')) {
    if (dlsState.publicBusy || !dlsState.deckKey) return true;
    dlsState.publicBusy = true;
    renderDecklistShareModal();
    unpublishPublicDeck(dlsState.deckKey).then(res => {
      dlsState.publicBusy = false;
      if (!res.ok) {
        showToast(tr('Não foi possível tornar o deck privado agora.', 'Could not unpublish deck right now.'), 'error');
        renderDecklistShareModal();
        return;
      }
      dlsState.isPublic = false;
      dlsState.publicId = '';
      dlsState.publicUrl = '';
      rebuildDeckShareCanvas();
      renderDecklistShareModal();
      const appCtx = ctx || dlsAppCtx;
      if (appCtx && typeof appCtx.render === 'function') appCtx.render();
      showToast(tr('Deck voltou a ser privado (página pública removida).', 'Deck is now private (public page removed).'));
    });
    return true;
  }

  if (e.target.closest('#btn-dls-copy-public-link')) {
    const url = dlsState.publicUrl || dlsState.shareUrl;
    if (url) {
      copyTextToClipboard(url, tr('Link público do deck copiado! Qualquer pessoa pode visualizar como espectador.', 'Public deck link copied! Anyone can view it read-only.'));
    }
    return true;
  }

  if (e.target.closest('#btn-dls-preview-public')) {
    if (dlsState.publicId && dlsState.cardModel) {
      const m = dlsState.cardModel;
      openPublicDeckSpectator(dlsState.publicId, {
        id: dlsState.publicId,
        ownerUid: cloudState.user?.uid || '',
        ownerName: state.playerName || cloudState.user?.displayName || '',
        deckName: m.deckName,
        format: m.formatKey,
        cmd1: m.cmd1,
        cmd2: m.cmd2,
        companion: m.companionName,
        colors: m.colors || [],
        archetype: m.archetypeLabel || '',
        bracketLabel: m.bracketLabel || '',
        bracketNum: m.bracketNum || 0,
        powerOverall: m.overallPower || 0,
        lands: m.lands || 0,
        ramp: m.ramp || 0,
        draw: m.draw || 0,
        interaction: m.interaction || 0,
        avgMv: m.avgMv || 0,
        curve: m.curve || [],
        cardCount: m.cardCount || 0,
        externalUrl: m.externalUrl || '',
        rawText: dlsState.rawText,
        url: dlsState.publicUrl
      });
    }
    return true;
  }

  if (e.target.closest('#btn-dls-copy-link')) {
    if (dlsState.shareUrl) {
      copyTextToClipboard(dlsState.shareUrl, tr('Link da decklist copiado! Qualquer pessoa pode abrir no Bilio.', 'Decklist link copied! Anyone can open it in Bilio.'));
    }
    return true;
  }

  if (e.target.closest('#btn-dls-native-share')) {
    const url = dlsState.shareUrl;
    const title = `${dlsState.deckName} · Bilio`;
    const text = tr(`Confira minha decklist de ${dlsState.deckName} no Bilio:`, `Check out my ${dlsState.deckName} decklist on Bilio:`);
    if (typeof navigator !== 'undefined' && typeof navigator.share === 'function' && url) {
      navigator.share({ title, text, url }).catch(() => {
        copyTextToClipboard(url, tr('Link da decklist copiado!', 'Decklist link copied!'));
      });
    } else if (url) {
      copyTextToClipboard(url, tr('Link da decklist copiado!', 'Decklist link copied!'));
    }
    return true;
  }

  if (e.target.closest('#btn-dls-copy-text')) {
    copyTextToClipboard(dlsState.rawText, tr('Texto da decklist copiado!', 'Decklist text copied!'));
    return true;
  }

  if (e.target.closest('#btn-dls-download-txt')) {
    downloadTextFile(slugFileName(dlsState.deckName, 'txt'), dlsState.rawText);
    showToast(tr('Arquivo .txt da decklist baixado!', 'Decklist .txt downloaded!'));
    return true;
  }

  if (e.target.closest('#btn-dls-import-deck')) {
    const targetFmt = dlsState.formatKey || 'commander';
    const rawImportName = String(dlsState.deckName || '').trim() || 'Deck Compartilhado';
    if (state.format !== targetFmt) {
      setActiveFormat(targetFmt);
    }
    const existingKeys = [
      ...Object.keys(getAllSavedDecklists()),
      ...getMatches().map(m => m && m.deck).filter(Boolean)
    ];
    const uniqueRes = resolveUniqueNewDeckKey(rawImportName, existingKeys);
    const deckKey = uniqueRes.deckKey;
    registerDeck(deckKey, targetFmt);
    saveDecklistText(deckKey, dlsState.rawText);
    if (dlsState.companion) {
      setDeckCompanionName(deckKey, dlsState.companion);
    }

    const cards = Array.isArray(dlsState.cards) ? dlsState.cards : [];
    if (cards.length) {
      const hasExplicit = cards.some(c => !c.isWishlist && !c.isSideboard && Boolean(c.isCommander));
      const cmds = cards.filter(c => !c.isWishlist && !c.isSideboard && isDeckCommanderCard(c, deckKey, targetFmt, hasExplicit));
      const nextMeta = { customName: deckKey };
      if (cmds.length) {
        nextMeta.cmdCustom = true;
        nextMeta.cmd1 = cmds[0].name;
        nextMeta.partner = cmds.length >= 2;
        nextMeta.cmd2 = cmds.length >= 2 ? cmds[1].name : '';
        const colSet = new Set();
        cmds.forEach(c => (Array.isArray(c.colorIdentity) ? c.colorIdentity : []).forEach(col => colSet.add(col)));
        nextMeta.colorsCustom = true;
        nextMeta.colors = MANA_ORDER.filter(c => colSet.has(c));
      }
      deckMeta[deckKey] = nextMeta;
      saveDeckMeta();
      setDeckCardsCacheEntry(deckKey, dlsState.rawText, cards, []);
      const analysis = analyzeResolvedDeck(cards, {});
      saveDeckAnalysisToMeta(deckKey, analysis);
    }

    closeDecklistShareModal();
    state.tab = 'decks';
    state.selectedDeck = deckKey;
    state.deckDetailTab = 'decklist';
    state.deckMinGames = 0;
    state.deckXrayDecklistDraft = '';
    state.deckXrayDecklistDraftDeck = '';
    const appCtx = ctx || dlsAppCtx;
    if (appCtx && typeof appCtx.onDataChange === 'function') appCtx.onDataChange();
    else if (appCtx && typeof appCtx.render === 'function') appCtx.render();
    showToast(tr(`"${deckKey}" importado para a sua Garagem!`, `"${deckKey}" imported to your Garage!`));
    return true;
  }

  return false;
}

export function handleDecklistShareInput(e) {
  if (!dlsState.open || dlsState.mode !== 'spectator') return false;
  if (e.target && e.target.id === 'dls-spectator-search') {
    const val = e.target.value;
    const pos = e.target.selectionStart;
    dlsState.spectatorSearch = val;
    renderDecklistShareModal();
    const nextInp = document.getElementById('dls-spectator-search');
    if (nextInp) {
      nextInp.focus();
      if (pos !== null && nextInp.setSelectionRange) nextInp.setSelectionRange(pos, pos);
    }
    return true;
  }
  return false;
}
