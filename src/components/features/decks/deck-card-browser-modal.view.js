import { state, getActiveFormat } from '../../../lib/state/store.js';
import { tr } from '../../../services/i18n.service.js';
import { getDeckColorIdentity } from '../../../lib/decks/deck-style.service.js';
import { getDeckCardsCacheEntry, getDeckCardPackageMap, getDeckThemePackages, getDeckTargetBracket, getDeckOperationalThreshold } from '../../../services/decklist-storage.service.js';
import { isDeckCommanderCard, getCommanderTemplateBlueprint } from '../../../lib/deck-analysis/deck-grouping.js';
import { resolveThemePackageAssignments } from '../../../lib/deck-analysis/theme-packages.data.js';
import {
  GC_CATEGORY_ORDER,
  GC_CATEGORY_DEFS,
  getGameChangerCategory,
  getGameChangerCategoryLabel,
  evaluateDeckGameChangersStatus
} from '../../../lib/deck-analysis/commander-brackets.data.js';
import { canPairAsCommanders, getMaxCopiesForCard, validateCardAddition } from '../../../lib/deck-analysis/deck-legality.js';
import { renderManaIdentityHtml } from '../../ui/mana-identity.view.js';
import { renderBilioSpinner } from '../../ui/bilio-loader.view.js';
import { esc } from '../../../lib/utils/formatters.js';

function cbIcon(name, size = 14) {
  const paths = {
    search: '<circle cx="11" cy="11" r="8"/><line x1="21" y1="21" x2="16.65" y2="16.65"/>',
    prev: '<polyline points="15 18 9 12 15 6"/>',
    next: '<polyline points="9 18 15 12 9 6"/>',
    zoom: '<circle cx="11" cy="11" r="8"/><line x1="21" y1="21" x2="16.65" y2="16.65"/><line x1="11" y1="8" x2="11" y2="14"/><line x1="8" y1="11" x2="14" y2="11"/>',
    ext: '<path d="M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6"/><polyline points="15 3 21 3 21 9"/><line x1="10" y1="14" x2="21" y2="3"/>',
    close: '<line x1="6" y1="6" x2="18" y2="18"/><line x1="18" y1="6" x2="6" y2="18"/>',
    check: '<polyline points="20 6 9 17 4 12"/>',
    plus: '<line x1="12" y1="5" x2="12" y2="19"/><line x1="5" y1="12" x2="19" y2="12"/>'
  };
  return `<svg width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.3" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" style="display:inline-block;vertical-align:middle;flex-shrink:0;">${paths[name] || paths.search}</svg>`;
}

function countCardsInActiveBrowserPkg(deckKey, cards, pkgId, commanders = [], formatKey = 'commander') {
  if (!pkgId) return 0;
  const lowId = pkgId.toLowerCase();
  if (['ramp', 'draw', 'interaction', 'lands', 'land'].includes(lowId)) {
    const savedThreshold = getDeckOperationalThreshold(deckKey);
    const bp = getCommanderTemplateBlueprint(cards, {
      thresholdOverride: savedThreshold !== null ? savedThreshold : state.deckBuilderThreshold,
      commanders,
      deckKey,
      formatKey
    });
    const key = lowId === 'lands' ? 'land' : lowId;
    const slot = bp.slots.find(s => s.key === key);
    return slot ? slot.count : 0;
  }
  const themePkgs = getDeckThemePackages(deckKey);
  const pkgObj = themePkgs.find(p => String(p.id || '').toLowerCase() === lowId)
    || { id: pkgId, name: state.deckBrowserTitle || pkgId, query: state.deckBrowserQuery || '' };
  const pkgMap = getDeckCardPackageMap(deckKey);
  const cmdNames = new Set((Array.isArray(commanders) ? commanders : []).map(c => String(c.name || '').toLowerCase()));
  const { cardsByPkgId } = resolveThemePackageAssignments(cards, [pkgObj], pkgMap, { commanderNames: cmdNames });
  const entries = cardsByPkgId.get(lowId) || [];
  return entries.reduce((sum, e) => sum + (Number(e.card.qty) || 1), 0);
}

// Track structural render signature so toggling cards updates ONLY the changed
// card badge/button in place — zero modal rebuild, zero image flicker, zero scroll jump.
let dcbLastRenderSig = '';
let dcbLastPageSig = '';

function patchBrowserCardsInPlace(host, { deckKey, cards, results, inDeckMap, pkgCount, pkgTarget, formatKey, strict, gcStatus = null }) {
  const counterEl = host.querySelector('#dcb-pkg-counter');
  if (counterEl) {
    if (gcStatus) {
      counterEl.textContent = `GC ${gcStatus.counterText}`;
      counterEl.className = `px-2 py-0.5 rounded text-xs font-black tabular-nums border border-[#4E3626] shrink-0 ${gcStatus.isOverLimit ? 'badge-loss' : 'bg-[#FCF8F0]'}`;
    } else if (pkgTarget > 0) {
      counterEl.textContent = `${pkgCount} / ${pkgTarget}`;
    }
  }
  const fastManaEl = host.querySelector('#dcb-gc-fastmana');
  if (fastManaEl && gcStatus) {
    fastManaEl.textContent = `Fast Mana ${gcStatus.fastManaText}`;
    fastManaEl.className = `px-2 py-0.5 rounded text-[11px] font-black tabular-nums border border-[#4E3626] shrink-0 ${gcStatus.fastManaExceeded ? 'badge-loss' : 'bg-[#FCF8F0]'}`;
  }

  for (let idx = 0; idx < results.length; idx++) {
    const c = results[idx];
    const cardWrap = host.querySelector(`[data-dcb-card-idx="${idx}"]`);
    if (!cardWrap) continue;
    const low = String(c.name || '').toLowerCase();
    const inDeckQty = inDeckMap.get(low) || 0;
    const checkMain = validateCardAddition(c, cards, { targetZone: 'main', deckKey, formatKey, strictRules: strict });

    const img = cardWrap.querySelector('img[data-dcb-card-img]');
    if (img) {
      img.classList.toggle('border-[#4A5530]', inDeckQty > 0);
      img.classList.toggle('ring-2', inDeckQty > 0);
      img.classList.toggle('ring-[#C8CF7A]', inDeckQty > 0);
      img.classList.toggle('border-[#4E3626]', inDeckQty === 0);
    }

    const badge = cardWrap.querySelector('[data-dcb-indeck-badge]');
    if (badge) {
      badge.classList.toggle('hidden', inDeckQty === 0);
      const lbl = badge.querySelector('[data-dcb-indeck-lbl]');
      if (lbl) lbl.textContent = inDeckQty > 1 ? `×${inDeckQty}` : tr('No deck', 'In deck');
    }

    const actionBtn = cardWrap.querySelector('button[data-dcb-action-btn]');
    if (actionBtn) {
      const wasPressing = actionBtn.classList.contains('bilio-key-press');
      const clsBase = 'flex-1 px-2 py-1 rounded-lg text-[10px] font-black border border-[#4E3626] cursor-pointer inline-flex items-center justify-center gap-1 bilio-key-btn';
      const clsTone = inDeckQty
        ? 'bg-[#C8CF7A] text-[#263117]'
        : (checkMain.ok ? 'bg-[#F1D27A] text-[#4E3626] hover:brightness-95' : 'bg-[#F6DFD7] text-[#745A46] opacity-75');
      actionBtn.className = `${clsBase} ${clsTone}${wasPressing ? ' bilio-key-press' : ''}`;
      actionBtn.innerHTML = `${inDeckQty ? cbIcon('check', 10) : cbIcon('plus', 10)}<span>${esc(inDeckQty ? tr('No deck (remover)', 'In deck (remove)') : (checkMain.ok ? tr('Adicionar', 'Add') : tr('! Regra', '! Rule')))}</span>`;
    }
  }
}

export function renderDeckCardBrowserModal() {
  const host = document.getElementById('deck-card-browser-modal');
  if (!host) return;
  if (!state.deckBrowserOpen || !state.deckBrowserDeckKey) {
    dcbLastRenderSig = '';
    dcbLastPageSig = '';
    host.classList.add('hidden');
    host.innerHTML = '';
    return;
  }

  const deckKey = state.deckBrowserDeckKey;
  const formatKey = state.format || 'commander';
  const activeFmt = getActiveFormat();
  const isCmdFormat = Boolean(activeFmt && activeFmt.cmdFormat);
  const strict = state.deckBuilderStrictRules !== false;
  const cache = getDeckCardsCacheEntry(deckKey);
  const cards = (cache && Array.isArray(cache.cards)) ? cache.cards : [];
  const hasExplicit = cards.some(c => !c.isWishlist && !c.isSideboard && Boolean(c.isCommander));
  const commanders = cards.filter(c => !c.isWishlist && !c.isSideboard && isDeckCommanderCard(c, deckKey, formatKey, hasExplicit));
  const allowedColors = getDeckColorIdentity(deckKey);
  const inDeckMap = new Map();
  cards.forEach(c => {
    if (!c.isWishlist && !c.isSideboard) {
      inDeckMap.set(String(c.name || '').toLowerCase(), Number(c.qty) || 1);
    }
  });

  const rawResults = Array.isArray(state.deckBrowserResults) ? state.deckBrowserResults : [];
  const maxPriceNum = parseFloat(state.deckBrowserMaxPrice || '');
  const hideInDeck = Boolean(state.deckBrowserHideInDeck);
  const results = rawResults.filter(c => {
    if (!c) return false;
    if (hideInDeck && (inDeckMap.get(String(c.name || '').toLowerCase()) || 0) > 0) return false;
    if (Number.isFinite(maxPriceNum) && maxPriceNum > 0) {
      const p = parseFloat(c.priceUsd || '');
      if (Number.isFinite(p) && p > maxPriceNum) return false;
    }
    return true;
  });
  const page = Math.max(1, Number(state.deckBrowserPage) || 1);
  const totalPages = Math.max(1, Number(state.deckBrowserTotalPages) || 1);
  const totalCards = Number(state.deckBrowserTotalCards) || 0;
  const startIdx = Number(state.deckBrowserStartIdx) || 0;
  const endIdx = Number(state.deckBrowserEndIdx) || 0;
  const isLarge = state.deckBrowserZoom === 'large';
  const gridCls = isLarge
    ? 'grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3.5'
    : 'grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3';

  const isGcMode = String(state.deckBrowserPkgId || '').toLowerCase() === 'gamechangers';
  const gcStatus = isGcMode
    ? evaluateDeckGameChangersStatus(cards, { targetBracket: getDeckTargetBracket(deckKey) })
    : null;
  const gcCounts = (isGcMode && state.deckBrowserGcCounts && typeof state.deckBrowserGcCounts === 'object')
    ? state.deckBrowserGcCounts
    : null;
  const pkgCount = isGcMode
    ? (gcStatus ? gcStatus.gcCount : 0)
    : countCardsInActiveBrowserPkg(deckKey, cards, state.deckBrowserPkgId, commanders, formatKey);
  const pkgTarget = isGcMode
    ? (gcStatus && Number.isFinite(gcStatus.maxGc) ? gcStatus.maxGc : 0)
    : (Number(state.deckBrowserTarget) || 0);

  const resultsSig = results.map(r => `${r.name}:${getMaxCopiesForCard(r, formatKey) > 1 ? (inDeckMap.get(String(r.name || '').toLowerCase()) || 0) : ''}`).join('|');
  const pageSig = `${deckKey}::${state.deckBrowserPkgId}::${state.deckBrowserGcCategory || 'all'}::${page}::${state.deckBrowserOrder}::${state.deckBrowserMvFilter}::${state.deckBrowserTypeFilter}::${hideInDeck ? 'H' : 'A'}::${state.deckBrowserMaxPrice || ''}::${state.deckBrowserQuery}`;
  const renderSig = `${pageSig}::${state.deckBrowserZoom}::${state.deckBrowserLoading ? 'L' : 'R'}::${state.deckBrowserError || ''}::${totalCards}::${resultsSig}`;

  // Fast path: modal already mounted with the exact same cards & layout — patch badges/buttons in place!
  if (!host.classList.contains('hidden') && renderSig === dcbLastRenderSig && host.querySelector('#dcb-scroll-body')) {
    patchBrowserCardsInPlace(host, { deckKey, cards, results, inDeckMap, pkgCount, pkgTarget, formatKey, strict, gcStatus });
    return;
  }

  // Preserve scroll position when only zoom/layout changes on the same page; reset on page change
  const prevScrollEl = host.querySelector('#dcb-scroll-body');
  const savedScrollTop = (prevScrollEl && pageSig === dcbLastPageSig) ? prevScrollEl.scrollTop : 0;
  dcbLastRenderSig = renderSig;
  dcbLastPageSig = pageSig;

  const mvOptions = [
    { val: '', label: tr('Qualquer MV', 'Any MV') },
    { val: '0-2', label: 'MV 0–2' },
    { val: '3-4', label: 'MV 3–4' },
    { val: '5+', label: 'MV 5+' }
  ];
  const typeOptions = [
    { val: '', label: tr('Todos os tipos', 'All types') },
    { val: 'creature', label: tr('Criaturas', 'Creatures') },
    { val: 'instant', label: tr('Instantâneas', 'Instants') },
    { val: 'sorcery', label: tr('Feitiços', 'Sorceries') },
    { val: 'artifact', label: tr('Artefatos', 'Artifacts') },
    { val: 'enchantment', label: tr('Encantamentos', 'Enchantments') },
    { val: 'land', label: tr('Terrenos', 'Lands') }
  ];

  host.classList.remove('hidden');
  host.innerHTML = `
    <div id="dcb-backdrop" class="rc-backdrop flex items-center justify-center p-2 sm:p-4 overflow-y-auto">
      <div class="nb-card w-full max-w-6xl max-h-[94dvh] flex flex-col overflow-hidden" role="dialog" aria-modal="true" aria-label="${esc(tr('Navegador de Cartas · Bancada', 'Card Browser · Blueprint'))}">
        <!-- Top Header Bar (Close × always visible top-right, controls wrap cleanly on narrow phones) -->
        <div class="px-3 sm:px-5 py-2.5 sm:py-3 bg-[#F1D27A] border-b-2 border-[#4E3626] space-y-2">
          <div class="flex items-start justify-between gap-2">
            <div class="flex items-center gap-1.5 sm:gap-2 flex-wrap min-w-0 flex-1">
              <span class="px-2 py-0.5 rounded text-[10px] badge-pop-purple font-black uppercase shrink-0">${esc(isGcMode ? 'Game Changers · dez/2026' : tr('Navegador de Cartas', 'Card Browser'))}</span>
              <h2 class="text-sm sm:text-base font-black truncate max-w-full">${esc(state.deckBrowserTitle || tr('Buscar no Scryfall', 'Search Scryfall'))}</h2>
              ${isGcMode && gcStatus ? `
                <span id="dcb-pkg-counter" class="px-2 py-0.5 rounded text-xs font-black tabular-nums border border-[#4E3626] shrink-0 ${gcStatus.isOverLimit ? 'badge-loss' : 'bg-[#FCF8F0]'}">GC ${esc(gcStatus.counterText)}</span>
                <span id="dcb-gc-fastmana" class="px-2 py-0.5 rounded text-[11px] font-black tabular-nums border border-[#4E3626] shrink-0 ${gcStatus.fastManaExceeded ? 'badge-loss' : 'bg-[#FCF8F0]'}"
                  data-tip="${esc(tr('Fast Mana Permanente: 0 em B1–B3 (Clash), máx. 3 em B4 (High-Power), sem limite em B5 (Unlimited).', 'Permanent Fast Mana: 0 in B1–B3 (Clash), max 3 in B4 (High-Power), unlimited in B5 (Unlimited).'))}" data-tip-fast="1">
                  Fast Mana ${esc(gcStatus.fastManaText)}
                </span>
              ` : (pkgTarget > 0 ? `
                <span id="dcb-pkg-counter" class="px-2 py-0.5 rounded text-xs font-black tabular-nums border border-[#4E3626] bg-[#FCF8F0] shrink-0">${pkgCount} / ${pkgTarget}</span>
              ` : '')}
              ${isCmdFormat && allowedColors.length ? renderManaIdentityHtml(allowedColors, { size: 'sm' }) : ''}
              ${totalCards > 0 ? `
                <span class="text-[11px] sm:text-xs font-extrabold opacity-80 tabular-nums">
                  ${esc(tr(`${startIdx}–${endIdx} de ${totalCards} cartas`, `${startIdx}–${endIdx} of ${totalCards} cards`))}
                </span>
              ` : ''}
            </div>
            <button type="button" id="btn-close-dcb" class="nb-btn bilio-key-btn px-2.5 py-1.5 text-xs inline-flex items-center justify-center shrink-0" aria-label="${esc(tr('Fechar navegador', 'Close browser'))}">
              ${cbIcon('close', 14)}
            </button>
          </div>
          <div class="flex items-center justify-between sm:justify-end gap-1.5 flex-wrap">
            <button type="button" data-dcb-toggle-zoom="1"
              class="nb-btn bilio-key-btn px-2.5 py-1 text-[11px] sm:text-xs inline-flex items-center gap-1">
              ${cbIcon('zoom', 13)}
              <span>${esc(isLarge ? tr('Grade 5×', '5× Grid') : tr('Ampliar 3×', 'Zoom 3×'))}</span>
            </button>
            <div class="inline-flex items-center gap-1 flex-wrap">
              <button type="button" data-dcb-page="${page - 1}" ${page <= 1 || state.deckBrowserLoading ? 'disabled' : ''}
                class="nb-btn bilio-key-btn px-2.5 py-1 text-[11px] sm:text-xs inline-flex items-center gap-0.5 ${page <= 1 ? 'opacity-45' : ''}">
                ${cbIcon('prev', 13)}<span>${esc(tr('Anterior', 'Prev'))}</span>
              </button>
              <span class="px-1.5 py-1 text-xs font-black tabular-nums">${page}/${totalPages}</span>
              <button type="button" data-dcb-page="${page + 1}" ${page >= totalPages || state.deckBrowserLoading ? 'disabled' : ''}
                class="nb-btn nb-btn-green bilio-key-btn px-2.5 py-1 text-[11px] sm:text-xs inline-flex items-center gap-0.5 ${page >= totalPages ? 'opacity-45' : ''}">
                <span>${esc(tr('Próxima', 'Next'))}</span>${cbIcon('next', 13)}
              </button>
            </div>
          </div>
        </div>

        <!-- Scrollable Body (Search/Filters + Results scroll smoothly together on narrow phones) -->
        <div id="dcb-scroll-body" class="overflow-y-auto scroll-thin flex-1 min-h-0">
          <!-- Search & Quick Filter Strip -->
          <div class="px-3 sm:px-5 py-2.5 bg-[#F3ECE0] border-b-2 border-[#DCCBAE] space-y-2">
            <div class="flex items-center gap-2 flex-wrap">
              <input id="dcb-query-input" type="search" value="${esc(state.deckBrowserQuery || '')}"
                placeholder="${esc(isGcMode ? tr('Filtrar nas 59 Game Changers (ex.: mox, tutor, draw)...', 'Filter 59 Game Changers (e.g. mox, tutor, draw)...') : tr('Sintaxe Scryfall (ex.: t:goblin, otag:ramp)...', 'Scryfall syntax (e.g. t:goblin, otag:ramp)...'))}"
                class="w-full sm:flex-1 min-w-0 px-3 py-1.5 text-xs font-mono font-bold bg-[#FCF8F0]" />
              <select id="dcb-order-select" class="flex-1 sm:flex-initial min-w-0 max-w-full px-2.5 py-1.5 text-xs bg-[#FCF8F0]" aria-label="${esc(tr('Ordenar resultados', 'Sort results'))}">
                <option value="edhrec" ${state.deckBrowserOrder === 'edhrec' ? 'selected' : ''}>${esc(tr('Popularidade (EDHREC)', 'EDHREC Rank'))}</option>
                <option value="cmc" ${state.deckBrowserOrder === 'cmc' ? 'selected' : ''}>${esc(tr('Menor Custo (MV)', 'Lowest MV'))}</option>
                <option value="usd" ${state.deckBrowserOrder === 'usd' ? 'selected' : ''}>${esc(tr('Menor Preço (USD)', 'Lowest Price'))}</option>
                <option value="name" ${state.deckBrowserOrder === 'name' ? 'selected' : ''}>${esc(tr('Nome (A–Z)', 'Name (A–Z)'))}</option>
              </select>
              <div class="inline-flex items-center gap-1.5 flex-wrap">
                <button type="button" id="btn-dcb-search" ${state.deckBrowserLoading ? 'disabled' : ''}
                  class="nb-btn nb-btn-yellow bilio-key-btn px-3 py-1.5 text-xs inline-flex items-center gap-1 shrink-0">
                  ${cbIcon('search', 13)}
                  <span>${esc(tr('Buscar', 'Search'))}</span>
                </button>
                ${state.deckBrowserScryfallUrl ? `
                  <a href="${esc(state.deckBrowserScryfallUrl)}" target="_blank" rel="noopener noreferrer"
                    class="nb-btn px-2.5 py-1.5 text-xs inline-flex items-center gap-1 shrink-0">
                    <span>Scryfall</span>${cbIcon('ext', 11)}
                  </a>
                ` : ''}
              </div>
            </div>
            ${isGcMode ? `
              <div class="flex items-center gap-1.5 flex-wrap pb-1 border-b border-[#DCCBAE]">
                <span class="text-[10px] font-black uppercase tracking-wider text-muted">${esc(tr('Categorias GC:', 'GC Categories:'))}</span>
                <button type="button" data-dcb-gc-cat="all"
                  class="nb-pill px-2.5 py-0.5 text-[11px] ${(state.deckBrowserGcCategory || 'all') === 'all' ? 'nb-pill-active' : ''}">
                  ${esc(tr('Todas', 'All'))}${gcCounts ? ` (${gcCounts.all})` : ''}
                </button>
                ${GC_CATEGORY_ORDER.map(catKey => {
                  const active = state.deckBrowserGcCategory === catKey;
                  const lbl = getGameChangerCategoryLabel(catKey);
                  const cnt = gcCounts ? gcCounts[catKey] : null;
                  return `
                    <button type="button" data-dcb-gc-cat="${esc(catKey)}"
                      class="nb-pill px-2.5 py-0.5 text-[11px] ${active ? 'nb-pill-active' : ''}">
                      ${esc(lbl)}${cnt !== null ? ` (${cnt})` : ''}
                    </button>
                  `;
                }).join('')}
              </div>
            ` : ''}
            <div class="flex items-center gap-1.5 flex-wrap">
              ${mvOptions.map(opt => `
                <button type="button" data-dcb-mv="${esc(opt.val)}"
                  class="nb-pill px-2 py-0.5 text-[11px] ${state.deckBrowserMvFilter === opt.val ? 'nb-pill-active' : ''}">
                  ${esc(opt.label)}
                </button>
              `).join('')}
              <span class="text-muted mx-0.5 hidden sm:inline">·</span>
              ${typeOptions.map(opt => `
                <button type="button" data-dcb-type="${esc(opt.val)}"
                  class="nb-pill px-2 py-0.5 text-[11px] ${state.deckBrowserTypeFilter === opt.val ? 'nb-pill-active' : ''}">
                  ${esc(opt.label)}
                </button>
              `).join('')}
              <span class="text-muted mx-0.5 hidden sm:inline">·</span>
              <button type="button" data-dcb-hide-indeck="1"
                class="nb-pill px-2 py-0.5 text-[11px] ${hideInDeck ? 'nb-pill-active' : ''}">
                ${esc(tr('Ocultar no deck', 'Hide in deck'))}
              </button>
              ${[
                { val: '', label: tr('Qualquer $', 'Any $') },
                { val: '1', label: '≤ $1' },
                { val: '5', label: '≤ $5' },
                { val: '10', label: '≤ $10' }
              ].map(opt => `
                <button type="button" data-dcb-max-price="${esc(opt.val)}"
                  class="nb-pill px-2 py-0.5 text-[11px] tabular-nums ${(state.deckBrowserMaxPrice || '') === opt.val ? 'nb-pill-active' : ''}">
                  ${esc(opt.label)}
                </button>
              `).join('')}
            </div>
          </div>

          <!-- Results Gallery -->
          <div class="p-3 sm:p-5">
          ${state.deckBrowserError ? `
            <div class="p-3 rounded-xl bg-[#F6DFD7] border-2 border-[#4E3626] text-xs font-extrabold">${esc(state.deckBrowserError)}</div>
          ` : (state.deckBrowserLoading ? `
            <div class="space-y-4">
              <div class="flex justify-center">
                ${renderBilioSpinner({
                  size: 'sm',
                  compact: true,
                  label: tr('Buscando cartas no Scryfall...', 'Fetching cards from Scryfall...'),
                  sublabel: tr('Organizando sugestões para o seu comandante.', 'Sorting suggestions for your commander.')
                })}
              </div>
              <div class="grid ${gridCls}">
                ${Array.from({ length: isLarge ? 6 : 15 }, () => `
                  <div class="space-y-2">
                    <div class="w-full aspect-[488/680] rounded-xl border-2 border-[#4E3626]/30 bilio-skeleton"></div>
                    <div class="h-3 w-3/4 rounded bilio-skeleton"></div>
                  </div>
                `).join('')}
              </div>
            </div>
          ` : (results.length ? `
            <div class="grid ${gridCls}">
              ${results.map((c, idx) => {
                const low = String(c.name || '').toLowerCase();
                const inDeckQty = inDeckMap.get(low) || 0;
                const checkMain = validateCardAddition(c, cards, { targetZone: 'main', deckKey, formatKey, strictRules: strict });
                const checkCmd = isCmdFormat
                  ? validateCardAddition(c, cards, { targetZone: 'commander', deckKey, formatKey, strictRules: strict })
                  : { ok: false };
                let cmdLbl = '★ Cmd';
                if (checkCmd.ok && commanders.length === 1) {
                  const pair = canPairAsCommanders(commanders[0], c, formatKey);
                  cmdLbl = pair.ok ? '★ Partner' : '★ Cmd';
                }
                const altZone = isCmdFormat ? 'wishlist' : 'sideboard';
                const altLbl = isCmdFormat ? '+ Wish' : '+ Side';
                const gcCat = c.gcCategory || getGameChangerCategory(c);
                const gcCatDef = gcCat ? GC_CATEGORY_DEFS[gcCat] : null;
                const gcCatShort = gcCat ? getGameChangerCategoryLabel(gcCat, { short: true }) : '';
                const isFastGc = gcCat === 'fast_mana';
                return `
                  <div data-dcb-card-idx="${idx}" class="bilio-browser-card flex flex-col gap-1.5">
                    <div class="relative group">
                      <button type="button" data-dcb-toggle-card="${idx}"
                        data-tip="${esc(inDeckQty ? tr(`${c.name} já está no deck — clique para remover`, `${c.name} is in your deck — click to remove`) : (checkMain.ok ? tr(`Clique para adicionar ${c.name} ao deck`, `Click to add ${c.name} to deck`) : (checkMain.error || '')))}"
                        class="block w-full text-left p-0 bg-transparent border-0 cursor-pointer">
                        ${c.imageNormal
                          ? `<img data-dcb-card-img="1" src="${esc(c.imageNormal)}" alt="${esc(c.name)}" loading="lazy" class="w-full rounded-xl border-2 ${inDeckQty ? 'border-[#4A5530] ring-2 ring-[#C8CF7A]' : 'border-[#4E3626]'} shadow-[2px_2px_0_#4E3626] aspect-[488/680] object-cover bg-[#F3ECE0]" />`
                          : `<div class="w-full rounded-xl border-2 border-[#4E3626] bg-[#FCF8F0] aspect-[488/680] p-3 flex flex-col justify-between text-xs"><div class="font-black">${esc(c.name)}</div><div class="text-[10px] text-muted font-bold">${esc(c.typeLine || '')}</div></div>`}
                      </button>
                      <span data-dcb-indeck-badge="1" class="${inDeckQty ? '' : 'hidden'} absolute top-1.5 left-1.5 px-2 py-0.5 rounded-md badge-win text-[10px] font-black inline-flex items-center gap-0.5 pointer-events-none">
                        ${cbIcon('check', 10)}<span data-dcb-indeck-lbl="1">${inDeckQty > 1 ? `×${inDeckQty}` : tr('No deck', 'In deck')}</span>
                      </span>
                      ${gcCat ? `
                        <span class="absolute bottom-1.5 left-1.5 px-1.5 py-0.5 rounded-md text-[10px] font-black border-[1.5px] border-[#4E3626] pointer-events-none"
                          style="background:${isFastGc ? '#D7653A' : '#FCF8F0'};color:${isFastGc ? '#FCF8F0' : '#7C3AED'};">GC</span>
                      ` : ''}
                      ${c.priceUsd ? `
                        <span class="absolute bottom-1.5 right-1.5 px-1.5 py-0.5 rounded bg-[#161823]/85 text-[#F1D27A] text-[10px] font-black tabular-nums pointer-events-none">$${esc(c.priceUsd)}</span>
                      ` : ''}
                    </div>
                    <div class="flex items-center justify-between gap-1">
                      <span class="text-[11px] font-extrabold truncate" title="${esc(c.name)}">${esc(c.name)}</span>
                      ${gcCatDef ? `<span class="px-1 py-0.2 rounded text-[9px] font-black uppercase shrink-0" style="background:${gcCatDef.bg};color:${gcCatDef.fg};">${esc(gcCatShort)}</span>` : ''}
                    </div>
                    <div class="flex items-center gap-1 flex-wrap">
                      ${inDeckQty > 0 && getMaxCopiesForCard(c, formatKey) > 1 ? `
                        <div class="flex-1 inline-flex items-center justify-between gap-1 px-1.5 py-0.5 rounded-lg bg-[#C8CF7A] border border-[#4E3626]">
                          <button type="button" data-dcb-qty-delta="${idx}" data-qty-delta="-1"
                            class="w-5 h-5 rounded bg-[#FCF8F0] border border-[#4E3626] text-xs font-black inline-flex items-center justify-center cursor-pointer">−</button>
                          <input type="number" min="0" max="99" step="1" value="${inDeckQty}" data-dcb-qty-input="${idx}"
                            class="w-10 h-5 text-center text-[11px] font-black tabular-nums bg-[#FCF8F0] border border-[#4E3626] rounded" />
                          <button type="button" data-dcb-qty-delta="${idx}" data-qty-delta="1"
                            class="w-5 h-5 rounded bg-[#FCF8F0] border border-[#4E3626] text-xs font-black inline-flex items-center justify-center cursor-pointer">+</button>
                        </div>
                      ` : `
                        <button type="button" data-dcb-toggle-card="${idx}" data-dcb-action-btn="1"
                          class="flex-1 px-2 py-1 rounded-lg text-[10px] font-black border border-[#4E3626] cursor-pointer inline-flex items-center justify-center gap-1 bilio-key-btn ${inDeckQty ? 'bg-[#C8CF7A] text-[#263117]' : (checkMain.ok ? 'bg-[#F1D27A] text-[#4E3626] hover:brightness-95' : 'bg-[#F6DFD7] text-[#745A46] opacity-75')}">
                          ${inDeckQty ? cbIcon('check', 10) : cbIcon('plus', 10)}
                          <span>${esc(inDeckQty ? tr('No deck (remover)', 'In deck (remove)') : (checkMain.ok ? tr('Adicionar', 'Add') : tr('! Regra', '! Rule')))}</span>
                        </button>
                      `}
                      ${checkCmd.ok ? `
                        <button type="button" data-dcb-add-zone="${idx}" data-target-zone="commander"
                          class="px-1.5 py-1 rounded-lg text-[10px] font-black border border-[#4E3626] bg-[#C8CF7A] text-[#263117] cursor-pointer bilio-key-btn">${esc(cmdLbl)}</button>
                      ` : ''}
                      <button type="button" data-dcb-add-zone="${idx}" data-target-zone="${altZone}"
                        class="px-1.5 py-1 rounded-lg text-[10px] font-black border border-[#4E3626]/60 bg-[#FCF8F0] hover:bg-[#F1D27A]/50 cursor-pointer bilio-key-btn">${esc(altLbl)}</button>
                    </div>
                  </div>
                `;
              }).join('')}
            </div>

            <!-- Bottom Pagination Bar -->
            ${totalPages > 1 ? `
              <div class="flex items-center justify-between gap-2 pt-5 mt-5 border-t-2 border-[#DCCBAE] flex-wrap">
                <span class="text-xs font-bold text-muted tabular-nums">
                  ${esc(tr(`Exibindo ${startIdx}–${endIdx} de ${totalCards} cartas`, `Showing ${startIdx}–${endIdx} of ${totalCards} cards`))}
                </span>
                <div class="flex items-center gap-1.5 flex-wrap">
                  <button type="button" data-dcb-page="${page - 1}" ${page <= 1 ? 'disabled' : ''}
                    class="nb-btn bilio-key-btn px-3 py-1.5 text-xs inline-flex items-center gap-1 ${page <= 1 ? 'opacity-45' : ''}">
                    ${cbIcon('prev', 13)}<span>${esc(tr('Página anterior', 'Previous page'))}</span>
                  </button>
                  <span class="px-2 py-1 text-xs font-black tabular-nums">${esc(tr(`Página ${page} de ${totalPages}`, `Page ${page} of ${totalPages}`))}</span>
                  <button type="button" data-dcb-page="${page + 1}" ${page >= totalPages ? 'disabled' : ''}
                    class="nb-btn nb-btn-yellow bilio-key-btn px-3 py-1.5 text-xs inline-flex items-center gap-1 ${page >= totalPages ? 'opacity-45' : ''}">
                    <span>${esc(tr('Próxima página', 'Next page'))}</span>${cbIcon('next', 13)}
                  </button>
                </div>
              </div>
            ` : ''}
          ` : `
            <div class="p-10 text-center space-y-2">
              <div class="text-sm font-black">${esc(tr('Nenhuma carta encontrada nesta busca', 'No cards matched this search'))}</div>
              <p class="text-xs font-semibold text-muted">${esc(tr('Tente ajustar o termo de busca, os filtros de MV/tipo ou desativar temporariamente as regras estritas.', 'Try adjusting your query, MV/type filters, or toggling strict rules.'))}</p>
            </div>
          `))}
          </div>
        </div>
      </div>
    </div>
  `;

  if (savedScrollTop > 0) {
    const nextScrollEl = host.querySelector('#dcb-scroll-body');
    if (nextScrollEl) nextScrollEl.scrollTop = savedScrollTop;
  }
}
