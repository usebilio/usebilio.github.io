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
  deckDisplayName,
  getDeckCommanderInfo,
  getDeckColorIdentity
} from '../../lib/decks/deck-style.service.js';
import {
  getSavedDecklistText,
  saveDecklistText,
  getDeckCardsCacheEntry,
  setDeckCardsCacheEntry,
  getDeckCompanionName,
  setDeckCompanionName
} from '../../services/decklist-storage.service.js';
import { parseDecklistText } from '../../lib/deck-analysis/decklist-parser.js';
import { fetchDeckCardsFromScryfall } from '../../services/scryfall-collection.service.js';
import { loadCommanderArtImages } from '../../services/scryfall-art.service.js';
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
import { renderDeckShareCardCanvas } from '../../lib/share/deck-share-card.canvas.js';
import { renderManaIdentityHtml } from './mana-identity.view.js';
import { esc } from '../../lib/utils/formatters.js';
import { showToast, copyTextToClipboard } from './toast.js';

const dlsState = {
  open: false,
  mode: 'export', // 'export' | 'import'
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
  const qrUrl = useExternal
    ? dlsState.externalUrl
    : (dlsState.shareUrl || 'https://usebilio.github.io/');
  let shortDisp = 'usebilio.github.io';
  if (useExternal) {
    try { shortDisp = new URL(dlsState.externalUrl).hostname.replace(/^www\./, ''); } catch (_) {}
  }
  const qrLabel = useExternal
    ? tr('QR CODE · LINK EXTERNO', 'QR CODE · EXTERNAL LINK')
    : (dlsState.rawText
      ? tr('QR CODE · DECKLIST INTERATIVA', 'QR CODE · INTERACTIVE DECKLIST')
      : tr('QR CODE · BILIO', 'QR CODE · BILIO'));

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
  dlsState.open = false;
  dlsState.error = '';
  renderDecklistShareModal();
  return true;
}

export async function openDecklistShareModal(deckKey) {
  const cleanKey = String(deckKey || '').trim();
  if (!cleanKey) return;
  const rawText = getSavedDecklistText(cleanKey).trim();
  const formatKey = state.format || 'commander';
  const model = buildDeckShareModel(cleanKey, rawText, formatKey);

  const req = ++dlsState.reqToken;
  dlsState.open = true;
  dlsState.mode = 'export';
  dlsState.exportTab = 'card';
  dlsState.themeMode = state.theme === 'midnight' ? 'midnight' : 'light';
  dlsState.qrTarget = (!rawText && model.externalUrl) ? 'external' : 'bilio';
  dlsState.deckKey = cleanKey;
  dlsState.deckName = model.deckName;
  dlsState.formatKey = formatKey;
  dlsState.companion = model.companionName;
  dlsState.externalUrl = model.externalUrl;
  dlsState.rawText = rawText;
  dlsState.shareUrl = '';
  dlsState.buildingLink = Boolean(rawText);
  dlsState.loadingCard = true;
  dlsState.artImages = {};
  dlsState.cardModel = model;
  dlsState.cardDataUrl = '';
  dlsState.cardBlob = null;
  dlsState.error = '';
  renderDecklistShareModal();

  // Parallel: encode shareable #deck= link + fetch Scryfall art_crop for commander(s)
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
        loadCommanderArtImages(cmdNames).catch(() => ({})),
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

export function initSharedDeckLinkListener(ctx) {
  dlsAppCtx = ctx || null;
  const checkNow = () => {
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

  return `
    <div class="space-y-3.5">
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
          <div class="py-16 text-center space-y-2">
            <div class="text-sm font-black">${esc(tr('Gerando Card do Deck & QR Code...', 'Rendering Deck Card & QR Code...'))}</div>
            <p class="text-xs font-semibold text-muted">${esc(tr('Buscando arte oficial do comandante no Scryfall.', 'Fetching official commander artwork from Scryfall.'))}</p>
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
            class="flex-1 min-w-[180px] px-2.5 py-2 text-[11px] font-mono bg-[#FCF8F0]" />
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

function renderExportModalBody() {
  const hasList = Boolean(dlsState.rawText);
  const activeTab = (hasList && dlsState.exportTab === 'link') ? 'link' : 'card';

  return `
    <div class="space-y-3.5">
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
        <div class="p-8 text-center text-xs font-black text-muted">
          ${esc(tr(`Carregando ${rawCount} cartas do Scryfall...`, `Loading ${rawCount} cards from Scryfall...`))}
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

export function renderDecklistShareModal() {
  const host = document.getElementById('decklist-share-modal');
  if (!host) return;
  if (!dlsState.open) {
    host.classList.add('hidden');
    host.innerHTML = '';
    return;
  }

  const isImport = dlsState.mode === 'import';
  const title = isImport
    ? tr('Decklist Compartilhada · Bilio', 'Shared Decklist · Bilio')
    : tr('Compartilhar Deck', 'Share Deck Card');

  host.classList.remove('hidden');
  host.innerHTML = `
    <div id="dls-backdrop" class="rc-backdrop flex items-center justify-center p-3 sm:p-5 overflow-y-auto">
      <div class="nb-card w-full ${isImport ? 'max-w-3xl' : 'max-w-lg'} max-h-[92dvh] flex flex-col overflow-hidden" role="dialog" aria-modal="true" aria-label="${esc(title)}">
        <div class="px-4 sm:px-5 py-3.5 bg-[#F1D27A] border-b-2 border-[#4E3626] flex items-center justify-between gap-2">
          <div class="flex items-center gap-2 min-w-0">
            <span class="w-8 h-8 rounded-lg bg-[#FCF8F0] border-2 border-[#4E3626] inline-flex items-center justify-center text-[#4E3626] shrink-0">
              ${dlsIcon('share', 15)}
            </span>
            <h2 class="text-sm sm:text-base font-black truncate">${esc(title)}</h2>
          </div>
          <button type="button" id="btn-close-dls" class="nb-btn px-2 py-1 text-xs inline-flex items-center justify-center" aria-label="${esc(tr('Fechar', 'Close'))}">
            ${dlsIcon('close', 14)}
          </button>
        </div>
        <div class="p-4 sm:p-5 overflow-y-auto scroll-thin flex-1">
          ${isImport ? renderImportModalBody() : renderExportModalBody()}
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
    const deckKey = dlsState.deckName || 'Deck Compartilhado';
    if (state.format !== targetFmt) {
      setActiveFormat(targetFmt);
    }
    registerDeck(deckKey, targetFmt);
    saveDecklistText(deckKey, dlsState.rawText);
    if (dlsState.companion) {
      setDeckCompanionName(deckKey, dlsState.companion);
    }

    const cards = Array.isArray(dlsState.cards) ? dlsState.cards : [];
    if (cards.length) {
      const hasExplicit = cards.some(c => !c.isWishlist && !c.isSideboard && Boolean(c.isCommander));
      const cmds = cards.filter(c => !c.isWishlist && !c.isSideboard && isDeckCommanderCard(c, deckKey, targetFmt, hasExplicit));
      const nextMeta = { ...(deckMeta[deckKey] || {}), customName: deckKey };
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
