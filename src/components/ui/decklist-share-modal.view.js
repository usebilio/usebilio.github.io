import { state, getActiveFormat, setActiveFormat } from '../../lib/state/store.js';
import { getFormatDef } from '../../lib/config/formats.config.js';
import { tr } from '../../services/i18n.service.js';
import { MANA_ORDER } from '../../lib/constants/mana-identity.data.js';
import {
  deckMeta,
  saveDeckMeta,
  registerDeck,
  deckDisplayName,
  getDeckColorIdentity
} from '../../lib/decks/deck-style.service.js';
import {
  getSavedDecklistText,
  saveDecklistText,
  setDeckCardsCacheEntry,
  getDeckCompanionName,
  setDeckCompanionName
} from '../../services/decklist-storage.service.js';
import { parseDecklistText } from '../../lib/deck-analysis/decklist-parser.js';
import { fetchDeckCardsFromScryfall } from '../../services/scryfall-collection.service.js';
import { isDeckCommanderCard, partitionDeckCardsForDisplay } from '../../lib/deck-analysis/deck-grouping.js';
import { evaluateDeckLegality } from '../../lib/deck-analysis/deck-legality.js';
import { analyzeResolvedDeck } from '../../lib/deck-analysis/deck-scoring.js';
import { saveDeckAnalysisToMeta } from '../../lib/deck-analysis/deck-analysis-meta.js';
import {
  encodeSharedDeckPayload,
  decodeSharedDeckPayload,
  buildSharedDeckUrl,
  extractSharedDeckTokenFromLocation,
  clearSharedDeckFromLocation
} from '../../lib/share/decklist-share.codec.js';
import { renderManaIdentityHtml } from './mana-identity.view.js';
import { esc } from '../../lib/utils/formatters.js';
import { showToast, copyTextToClipboard } from './toast.js';

const dlsState = {
  open: false,
  mode: 'export', // 'export' | 'import'
  deckKey: '',
  deckName: '',
  formatKey: 'commander',
  companion: '',
  rawText: '',
  shareUrl: '',
  buildingLink: false,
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

function slugFileName(name) {
  const clean = String(name || 'bilio-decklist')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 60);
  return `${clean || 'bilio-decklist'}.txt`;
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
  const rawText = getSavedDecklistText(cleanKey);
  if (!cleanKey || !rawText.trim()) {
    showToast(tr('Salve uma decklist antes de compartilhar.', 'Save a decklist before sharing.'), 'error');
    return;
  }
  const dispName = deckDisplayName(cleanKey).replace(/\s*\((?:emprestado|borrowed)\)/i, '').trim() || cleanKey;
  const comp = getDeckCompanionName(cleanKey);

  dlsState.open = true;
  dlsState.mode = 'export';
  dlsState.deckKey = cleanKey;
  dlsState.deckName = dispName;
  dlsState.formatKey = state.format || 'commander';
  dlsState.companion = comp || '';
  dlsState.rawText = rawText.trim();
  dlsState.shareUrl = '';
  dlsState.buildingLink = true;
  dlsState.error = '';
  renderDecklistShareModal();

  try {
    const token = await encodeSharedDeckPayload({
      name: dispName,
      format: dlsState.formatKey,
      companion: dlsState.companion,
      text: dlsState.rawText
    });
    dlsState.shareUrl = token ? buildSharedDeckUrl(token) : '';
  } catch (_) {
    dlsState.shareUrl = '';
  }
  dlsState.buildingLink = false;
  renderDecklistShareModal();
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

function renderExportModalBody() {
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
          <span>${esc(tr('Compartilhar', 'Share'))}</span>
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
    : tr('Compartilhar Decklist', 'Share Decklist');

  host.classList.remove('hidden');
  host.innerHTML = `
    <div id="dls-backdrop" class="rc-backdrop flex items-center justify-center p-3 sm:p-5 overflow-y-auto">
      <div class="nb-card w-full ${isImport ? 'max-w-3xl' : 'max-w-xl'} max-h-[90dvh] flex flex-col overflow-hidden" role="dialog" aria-modal="true" aria-label="${esc(title)}">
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
    downloadTextFile(slugFileName(dlsState.deckName), dlsState.rawText);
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
