import { state } from '../../../lib/state/store.js';
import { tr } from '../../../services/i18n.service.js';
import {
  getDeckOwnedMap,
  getDeckPrimer,
  getDeckChangelog
} from '../../../services/decklist-storage.service.js';
import { esc } from '../../../lib/utils/formatters.js';

const BASIC_LAND_DEFS = Object.freeze([
  { color: 'W', name: 'Plains', snow: 'Snow-Covered Plains', pt: 'Planície', bg: '#F7EBD0', fg: '#4E3626' },
  { color: 'U', name: 'Island', snow: 'Snow-Covered Island', pt: 'Ilha', bg: '#C6DCF0', fg: '#1F3A52' },
  { color: 'B', name: 'Swamp', snow: 'Snow-Covered Swamp', pt: 'Pântano', bg: '#D6CFC7', fg: '#2C2520' },
  { color: 'R', name: 'Mountain', snow: 'Snow-Covered Mountain', pt: 'Montanha', bg: '#F4C6B8', fg: '#5B2214' },
  { color: 'G', name: 'Forest', snow: 'Snow-Covered Forest', pt: 'Floresta', bg: '#C8CF7A', fg: '#263117' },
  { color: 'C', name: 'Wastes', snow: 'Snow-Covered Wastes', pt: 'Ermos', bg: '#E4DFD6', fg: '#4E3626' }
]);

function toolIcon(name, size = 12) {
  const paths = {
    dollar: '<line x1="12" y1="2" x2="12" y2="22"/><path d="M17 5H9.5a3.5 3.5 0 0 0 0 7h5a3.5 3.5 0 0 1 0 7H6"/>',
    checkSq: '<polyline points="9 11 12 14 22 4"/><path d="M21 12v7a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h11"/>',
    cart: '<circle cx="9" cy="21" r="1"/><circle cx="20" cy="21" r="1"/><path d="M1 1h4l2.68 13.39a2 2 0 0 0 2 1.61h9.72a2 2 0 0 0 2-1.61L23 6H6"/>',
    hand: '<path d="M18 11V6a2 2 0 0 0-4 0v4"/><path d="M14 10V4a2 2 0 0 0-4 0v6"/><path d="M10 10.5V6a2 2 0 0 0-4 0v8"/><path d="M18 8a2 2 0 1 1 4 0v6a8 8 0 0 1-8 8h-2a8 8 0 0 1-6.4-3.2L3.6 16a2 2 0 1 1 3.2-2.4L8 15"/>',
    book: '<path d="M4 19.5A2.5 2.5 0 0 1 6.5 17H20"/><path d="M6.5 2H20v20H6.5A2.5 2.5 0 0 1 4 19.5v-15A2.5 2.5 0 0 1 6.5 2z"/>',
    clock: '<circle cx="12" cy="12" r="9"/><polyline points="12 7 12 12 15 15"/>',
    shuffle: '<polyline points="16 3 21 3 21 8"/><line x1="4" y1="20" x2="21" y2="3"/><polyline points="21 16 21 21 16 21"/><line x1="15" y1="15" x2="21" y2="21"/><line x1="4" y1="4" x2="9" y2="9"/>',
    plus: '<line x1="12" y1="5" x2="12" y2="19"/><line x1="5" y1="12" x2="19" y2="12"/>'
  };
  return `<svg width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.3" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" style="display:inline-block;vertical-align:middle;flex-shrink:0;">${paths[name] || paths.plus}</svg>`;
}

/**
 * Pacote 1: Manual Basic Lands Selector (Plains, Island, Swamp, Mountain, Forest, Wastes + Snow-Covered)
 * Allows typing exact numbers (e.g. 32 Swamp) or using - / + / +5 buttons.
 */
export function ddRenderBasicLandsPanel(deckKey, cards = [], { allowedColors = [], isCmdFormat = true } = {}) {
  const useSnow = Boolean(state.decklistSnowBasics);
  const safeCards = Array.isArray(cards) ? cards : [];
  const qtyByName = new Map();
  for (const c of safeCards) {
    if (!c || c.isWishlist || c.isSideboard) continue;
    const low = String(c.name || '').trim().toLowerCase();
    qtyByName.set(low, (qtyByName.get(low) || 0) + (Number(c.qty) || 1));
  }

  const allowedSet = new Set(Array.isArray(allowedColors) ? allowedColors : []);
  const visibleDefs = (isCmdFormat && allowedSet.size > 0)
    ? BASIC_LAND_DEFS.filter(b => b.color === 'C' || allowedSet.has(b.color))
    : BASIC_LAND_DEFS;

  const totalBasics = visibleDefs.reduce((acc, b) => {
    const nm = useSnow ? b.snow : b.name;
    return acc + (qtyByName.get(nm.toLowerCase()) || 0);
  }, 0);

  return `
    <div id="dl-basic-lands-panel" class="rounded-xl p-2.5 bg-[#F3ECE0] border-[1.5px] border-[#4E3626] space-y-2">
      <div class="flex items-center justify-between gap-2 flex-wrap">
        <div class="flex items-center gap-2 flex-wrap">
          <span class="text-[11px] font-black uppercase tracking-wider">${esc(tr('Terrenos Básicos (Edição Manual)', 'Basic Lands (Manual Control)'))}</span>
          <span class="px-1.5 py-0.2 rounded text-[10px] font-black badge-neutral tabular-nums">${totalBasics} ${esc(tr('básicos', 'basics'))}</span>
        </div>
        <button type="button" data-dl-toggle-snow="1"
          class="nb-pill px-2 py-0.5 text-[10px] font-black ${useSnow ? 'nb-pill-active' : ''}">
          ${esc(useSnow ? tr('Modo: Nevados (Snow)', 'Mode: Snow-Covered') : tr('Usar Nevados (Snow)', 'Use Snow-Covered'))}
        </button>
      </div>
      <div class="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-1.5">
        ${visibleDefs.map(b => {
          const cardName = useSnow ? b.snow : b.name;
          const qty = qtyByName.get(cardName.toLowerCase()) || 0;
          return `
            <div class="rounded-lg p-2 bg-[#FCF8F0] border border-[#4E3626]/70 space-y-1.5">
              <div class="flex items-center justify-between gap-1">
                <span class="text-[11px] font-black truncate" title="${esc(cardName)}">${esc(useSnow ? `Snow ${b.name}` : b.name)}</span>
                <span class="px-1 py-0.2 rounded text-[9px] font-black border border-[#4E3626]/40 shrink-0" style="background:${b.bg};color:${b.fg};">${b.color}</span>
              </div>
              <div class="flex items-center gap-1">
                <button type="button" data-dl-basic-delta="-1" data-basic-name="${esc(cardName)}" data-deck-key="${esc(deckKey)}"
                  aria-label="${esc(tr(`Remover 1 ${cardName}`, `Remove 1 ${cardName}`))}"
                  class="w-6 h-6 rounded border border-[#4E3626] bg-[#F3ECE0] hover:bg-[#F6DFD7] text-xs font-black inline-flex items-center justify-center cursor-pointer">−</button>
                <input type="number" min="0" max="99" step="1" value="${qty}"
                  data-dl-basic-input="${esc(cardName)}" data-deck-key="${esc(deckKey)}"
                  aria-label="${esc(tr(`Quantidade de ${cardName}`, `Quantity of ${cardName}`))}"
                  class="w-11 h-6 px-1 text-center text-xs font-black tabular-nums bg-[#FCF8F0] border border-[#4E3626] rounded" />
                <button type="button" data-dl-basic-delta="1" data-basic-name="${esc(cardName)}" data-deck-key="${esc(deckKey)}"
                  aria-label="${esc(tr(`Adicionar 1 ${cardName}`, `Add 1 ${cardName}`))}"
                  class="w-6 h-6 rounded border border-[#4E3626] bg-[#F3ECE0] hover:bg-[#C8CF7A] text-xs font-black inline-flex items-center justify-center cursor-pointer">+</button>
                <button type="button" data-dl-basic-delta="5" data-basic-name="${esc(cardName)}" data-deck-key="${esc(deckKey)}"
                  title="${esc(tr(`Adicionar +5 ${cardName}`, `Add +5 ${cardName}`))}"
                  class="px-1.5 h-6 rounded border border-[#4E3626]/70 bg-[#F1D27A] hover:brightness-95 text-[10px] font-black inline-flex items-center justify-center cursor-pointer">+5</button>
              </div>
            </div>
          `;
        }).join('')}
      </div>
    </div>
  `;
}

/**
 * Pacote 2: Estimated Deck Value ($USD) + Owned / Shopping Checklist Summary Bar
 */
export function ddRenderDeckPriceAndOwnedBar(deckKey, cards = []) {
  const safeCards = Array.isArray(cards) ? cards.filter(c => c && !c.isWishlist) : [];
  if (!safeCards.length) return '';
  const ownedMap = getDeckOwnedMap(deckKey);
  const ownedMode = Boolean(state.decklistOwnedMode);

  let totalUsd = 0;
  let pricedCopies = 0;
  let totalCopies = 0;
  let ownedCopies = 0;
  let missingUsd = 0;
  let missingUnique = 0;

  for (const c of safeCards) {
    const qty = Math.max(1, Number(c.qty) || 1);
    const p = parseFloat(c.priceUsd || '');
    const validP = Number.isFinite(p) && p > 0 ? p : 0;
    totalCopies += qty;
    if (validP > 0) {
      totalUsd += validP * qty;
      pricedCopies += qty;
    }
    const isOwned = Boolean(ownedMap[String(c.name || '').toLowerCase()]);
    if (isOwned) {
      ownedCopies += qty;
    } else {
      missingUnique++;
      missingUsd += validP * qty;
    }
  }

  const ownedPct = totalCopies > 0 ? Math.round((ownedCopies / totalCopies) * 100) : 0;

  return `
    <div id="dl-economy-bar" class="rounded-xl p-2.5 bg-[#F3ECE0] border border-[#4E3626]/60 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs">
      <div class="flex items-center gap-2.5 flex-wrap">
        <span class="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-[#FCF8F0] border border-[#4E3626] font-black tabular-nums"
          data-tip="${esc(tr(`Soma estimada via Scryfall USD (${pricedCopies} de ${totalCopies} cartas com preço).`, `Estimated Scryfall USD total (${pricedCopies} of ${totalCopies} cards priced).`))}">
          ${toolIcon('dollar', 12)}
          <span>$${totalUsd.toFixed(2)} USD</span>
        </span>
        <span class="inline-flex items-center gap-1 font-extrabold tabular-nums">
          <span class="px-1.5 py-0.2 rounded ${ownedPct === 100 ? 'badge-win' : 'badge-neutral'} text-[10px] font-black">${ownedCopies}/${totalCopies} ${esc(tr('tenho', 'owned'))} (${ownedPct}%)</span>
          ${missingUnique > 0 && missingUsd > 0 ? `<span class="text-[11px] font-bold text-muted">· ${esc(tr('Faltam', 'Missing'))} ~$${missingUsd.toFixed(2)}</span>` : ''}
        </span>
      </div>
      <div class="flex items-center gap-1.5 flex-wrap">
        <button type="button" data-dl-toggle-owned-mode="1"
          class="nb-btn px-2.5 py-1 text-[11px] inline-flex items-center gap-1 ${ownedMode ? 'nb-btn-yellow' : ''}">
          ${toolIcon('checkSq', 11)}
          <span>${esc(ownedMode ? tr('Checklist: ON', 'Checklist: ON') : tr('Marcar Tenho/Comprar', 'Owned Checklist'))}</span>
        </button>
        ${ownedMode ? `
          <button type="button" data-dl-owned-all="${ownedPct === 100 ? '0' : '1'}" data-deck-key="${esc(deckKey)}"
            class="nb-pill px-2 py-0.5 text-[10px] font-black">
            ${esc(ownedPct === 100 ? tr('Desmarcar todas', 'Uncheck all') : tr('Marcar todas como tenho', 'Mark all owned'))}
          </button>
        ` : ''}
        ${missingUnique > 0 ? `
          <button type="button" data-dl-export-shopping="${esc(deckKey)}"
            data-tip="${esc(tr('Copia/exporta apenas as cartas que você ainda não marcou como "Tenho" (formato LigaMagic / loja).', 'Exports only cards not yet marked as "Owned" (shop / LigaMagic format).'))}"
            class="nb-btn nb-btn-green px-2.5 py-1 text-[11px] inline-flex items-center gap-1">
            ${toolIcon('cart', 11)}
            <span>${esc(tr(`Lista de Compras (${missingUnique})`, `Shopping List (${missingUnique})`))}</span>
          </button>
        ` : ''}
      </div>
    </div>
  `;
}

/**
 * Pacote 3: Interactive Sample Hand & London Mulligan Simulator
 */
export function ddRenderSampleHandWidget(deckKey, cards = []) {
  const mainCards = (Array.isArray(cards) ? cards : []).filter(c => c && !c.isWishlist && !c.isSideboard && !c.isCommander && !c.isCompanion);
  if (mainCards.length < 7) return '';
  const sh = (state.sampleHandState && state.sampleHandState.deckKey === deckKey) ? state.sampleHandState : null;
  const open = Boolean(state.decklistShowSampleHand || sh);

  if (!open) {
    return `
      <div class="nb-card-sm p-3 flex items-center justify-between gap-2 flex-wrap">
        <div class="flex items-center gap-2">
          <span class="w-7 h-7 rounded-lg bg-[#F1D27A] border border-[#4E3626] inline-flex items-center justify-center">${toolIcon('hand', 14)}</span>
          <div>
            <div class="text-xs font-black">${esc(tr('Simulador de Mão Inicial (Sample Hand & Mulligan London)', 'Sample Hand & London Mulligan Simulator'))}</div>
            <div class="text-[11px] font-semibold text-muted">${esc(tr('Teste aberturas reais com as artes das suas cartas, mulligan 7→6→5 e compra por turno.', 'Test real opening hands with your card art, London mulligans, and draw-1 per turn.'))}</div>
          </div>
        </div>
        <button type="button" data-sh-deal="${esc(deckKey)}" class="nb-btn nb-btn-yellow px-3 py-1.5 text-xs inline-flex items-center gap-1.5">
          ${toolIcon('shuffle', 12)}
          <span>${esc(tr('Sacar Mão (7)', 'Draw Hand (7)'))}</span>
        </button>
      </div>
    `;
  }

  const hand = sh ? sh.hand : [];
  const libCount = sh ? sh.library.length : 0;
  const mulligans = sh ? sh.mulligans : 0;
  const toBottom = sh ? sh.toBottom : 0;
  const landCount = hand.filter(c => /land/i.test(String(c.typeLine || ''))).length;
  const nonLands = hand.filter(c => !/land/i.test(String(c.typeLine || '')));
  const avgMv = nonLands.length ? (nonLands.reduce((a, c) => a + (Number(c.cmc) || 0), 0) / nonLands.length) : 0;

  return `
    <section id="dl-sample-hand-section" class="nb-folder">
      <div class="nb-folder-tab" style="background:#E2A64B"></div>
      <div class="nb-folder-body p-4 space-y-3">
        <div class="flex items-center justify-between gap-2 flex-wrap">
          <div class="flex items-center gap-2 flex-wrap">
            <h3 class="text-sm font-black inline-flex items-center gap-1.5">
              ${toolIcon('hand', 15)}
              <span>${esc(tr('Simulador de Mão Inicial (London Mulligan)', 'Sample Hand (London Mulligan)'))}</span>
            </h3>
            <span class="px-2 py-0.2 rounded text-[11px] font-black badge-pop-yellow tabular-nums">${hand.length} ${esc(tr('na mão', 'in hand'))}</span>
            <span class="px-2 py-0.2 rounded text-[11px] font-black badge-neutral tabular-nums">${landCount} ${esc(tr(landCount === 1 ? 'terreno' : 'terrenos', landCount === 1 ? 'land' : 'lands'))}</span>
            ${nonLands.length ? `<span class="px-2 py-0.2 rounded text-[11px] font-bold badge-neutral tabular-nums">MV ${avgMv.toFixed(1)}</span>` : ''}
            <span class="text-[11px] font-bold text-muted tabular-nums">${libCount} ${esc(tr('no grimório', 'in library'))}${mulligans > 0 ? ` · Mulligan #${mulligans}` : ''}</span>
          </div>
          <div class="flex items-center gap-1.5 flex-wrap">
            <button type="button" data-sh-deal="${esc(deckKey)}" class="nb-btn nb-btn-yellow px-2.5 py-1 text-xs inline-flex items-center gap-1">
              ${toolIcon('shuffle', 11)}<span>${esc(tr('Nova Mão (7)', 'New Hand (7)'))}</span>
            </button>
            <button type="button" data-sh-mulligan="${esc(deckKey)}" ${mulligans >= 5 ? 'disabled' : ''} class="nb-btn px-2.5 py-1 text-xs">
              ${esc(tr(`Mulligan (${Math.max(1, 7 - (mulligans + 1))})`, `Mulligan (${Math.max(1, 7 - (mulligans + 1))})`))}
            </button>
            <button type="button" data-sh-draw="${esc(deckKey)}" ${libCount <= 0 ? 'disabled' : ''} class="nb-btn nb-btn-green px-2.5 py-1 text-xs inline-flex items-center gap-1">
              ${toolIcon('plus', 11)}<span>${esc(tr('Comprar +1', 'Draw +1'))}</span>
            </button>
            <button type="button" data-sh-close="1" class="nb-btn px-2 py-1 text-xs">✕</button>
          </div>
        </div>

        ${toBottom > 0 ? `
          <div class="p-2 rounded-lg bg-[#F1D27A]/55 border border-[#4E3626] text-xs font-extrabold">
            ${esc(tr(
              `London Mulligan: clique em ${toBottom} carta${toBottom > 1 ? 's' : ''} abaixo para colocar no fundo do grimório.`,
              `London Mulligan: click ${toBottom} card${toBottom > 1 ? 's' : ''} below to put on the bottom of your library.`
            ))}
          </div>
        ` : ''}

        <div class="grid grid-cols-3 sm:grid-cols-4 md:grid-cols-7 gap-2">
          ${hand.map((c, idx) => `
            <div class="space-y-1 flex flex-col">
              <button type="button" ${toBottom > 0 ? `data-sh-bottom="${idx}"` : `data-dl-preview-card="${esc(c.name)}"`}
                title="${esc(toBottom > 0 ? tr(`Colocar ${c.name} no fundo`, `Bottom ${c.name}`) : c.name)}"
                class="block w-full p-0 bg-transparent border-0 cursor-pointer relative group">
                ${c.imageNormal
                  ? `<img src="${esc(c.imageNormal)}" alt="${esc(c.name)}" loading="lazy" class="w-full rounded-lg border-2 ${toBottom > 0 ? 'border-[#D7653A] hover:-translate-y-1' : 'border-[#4E3626]'} shadow-[2px_2px_0_#4E3626] aspect-[488/680] object-cover bg-[#F3ECE0] transition-transform" />`
                  : `<div class="w-full rounded-lg border-2 border-[#4E3626] bg-[#FCF8F0] aspect-[488/680] p-2 text-[10px] font-black">${esc(c.name)}</div>`}
                ${toBottom > 0 ? `<span class="absolute inset-x-1 bottom-1 px-1 py-0.5 rounded bg-[#D7653A] text-[#FCF8F0] text-[9px] font-black text-center">${esc(tr('Fundo ↓', 'Bottom ↓'))}</span>` : ''}
              </button>
              <div class="text-[10px] font-extrabold truncate text-center">${esc(c.name)}</div>
            </div>
          `).join('')}
        </div>
      </div>
    </section>
  `;
}

/**
 * Pacote 3: Deck Primer (Plano de Jogo) + Automatic Deck Changelog
 */
export function ddRenderPrimerAndChangelogSection(deckKey) {
  const primer = getDeckPrimer(deckKey);
  const changelog = getDeckChangelog(deckKey);
  const showPrimer = Boolean(state.decklistShowPrimer || state.decklistEditPrimer);
  const showLog = Boolean(state.decklistShowChangelog);

  return `
    <div class="grid grid-cols-1 lg:grid-cols-2 gap-4">
      <!-- Primer / Plano de Jogo -->
      <section class="nb-card-sm p-3.5 space-y-2.5">
        <div class="flex items-center justify-between gap-2 flex-wrap">
          <div class="flex items-center gap-1.5">
            ${toolIcon('book', 14)}
            <h4 class="text-xs font-black uppercase tracking-wider">${esc(tr('Primer / Plano de Jogo', 'Primer / Gameplan'))}</h4>
          </div>
          <div class="flex items-center gap-1.5">
            <button type="button" data-dl-edit-primer="1" class="nb-btn px-2.5 py-1 text-[11px]">
              ${esc(state.decklistEditPrimer ? tr('Cancelar', 'Cancel') : (primer ? tr('Editar Primer', 'Edit Primer') : tr('+ Escrever Primer', '+ Write Primer')))}
            </button>
            ${primer && !state.decklistEditPrimer ? `
              <button type="button" data-dl-toggle-primer="1" class="nb-pill px-2 py-0.5 text-[10px]">
                ${esc(showPrimer ? tr('Recolher', 'Collapse') : tr('Ler', 'Read'))}
              </button>
            ` : ''}
          </div>
        </div>
        ${state.decklistEditPrimer ? `
          <div class="space-y-2">
            <textarea id="dl-primer-textarea" rows="5"
              placeholder="${esc(tr('Descreva o plano de jogo, combos principais, mãos ideais de mulligan e sinergias do deck...', 'Describe the gameplan, key combos, ideal mulligans, and deck synergies...'))}"
              class="w-full p-2.5 text-xs bg-[#FCF8F0] leading-relaxed">${esc(primer)}</textarea>
            <div class="flex justify-end gap-1.5">
              <button type="button" data-dl-edit-primer="1" class="nb-btn px-2.5 py-1 text-xs">${esc(tr('Cancelar', 'Cancel'))}</button>
              <button type="button" data-dl-save-primer="${esc(deckKey)}" class="nb-btn nb-btn-yellow px-3 py-1 text-xs">${esc(tr('Salvar Primer', 'Save Primer'))}</button>
            </div>
          </div>
        ` : (primer ? (showPrimer ? `
          <div class="p-2.5 rounded-lg bg-[#FCF8F0] border border-[#DCCBAE] text-xs font-medium whitespace-pre-wrap leading-relaxed max-h-56 overflow-y-auto scroll-thin">${esc(primer)}</div>
        ` : `
          <p class="text-xs font-medium text-muted truncate">${esc(primer.slice(0, 140))}${primer.length > 140 ? '…' : ''}</p>
        `) : `
          <p class="text-[11px] font-semibold text-muted">${esc(tr('Anote seu plano de jogo, combos e estratégia de mulligan deste deck.', 'Document your gameplan, key combos, and mulligan guide for this deck.'))}</p>
        `)}
      </section>

      <!-- Changelog Automático do Deck -->
      <section class="nb-card-sm p-3.5 space-y-2.5">
        <div class="flex items-center justify-between gap-2 flex-wrap">
          <div class="flex items-center gap-1.5">
            ${toolIcon('clock', 14)}
            <h4 class="text-xs font-black uppercase tracking-wider">${esc(tr(`Changelog do Deck (${changelog.length})`, `Deck Changelog (${changelog.length})`))}</h4>
          </div>
          ${changelog.length ? `
            <button type="button" data-dl-toggle-changelog="1" class="nb-pill px-2 py-0.5 text-[10px]">
              ${esc(showLog ? tr('Recolher', 'Collapse') : tr('Ver histórico', 'View history'))}
            </button>
          ` : ''}
        </div>
        ${changelog.length ? (showLog ? `
          <div class="space-y-1.5 max-h-56 overflow-y-auto scroll-thin pr-1">
            ${changelog.map(entry => {
              const dt = entry.at ? new Date(entry.at) : null;
              const dateLabel = dt && !Number.isNaN(dt.getTime())
                ? `${String(dt.getDate()).padStart(2, '0')}/${String(dt.getMonth() + 1).padStart(2, '0')} ${String(dt.getHours()).padStart(2, '0')}:${String(dt.getMinutes()).padStart(2, '0')}`
                : '';
              return `
                <div class="p-2 rounded-lg bg-[#FCF8F0] border border-[#DCCBAE] text-[11px] space-y-1">
                  <div class="font-mono font-bold text-[10px] text-muted">${esc(dateLabel)}</div>
                  ${(entry.added || []).length ? `<div class="font-bold text-[#263117]">+ ${esc(entry.added.join(', '))}</div>` : ''}
                  ${(entry.removed || []).length ? `<div class="font-bold text-[#D7653A]">− ${esc(entry.removed.join(', '))}</div>` : ''}
                </div>
              `;
            }).join('')}
          </div>
        ` : `
          <div class="text-[11px] font-semibold text-muted">
            ${esc(tr(
              `Última revisão: +${(changelog[0].added || []).length} / −${(changelog[0].removed || []).length} cartas. Clique em "Ver histórico" para detalhes.`,
              `Latest edit: +${(changelog[0].added || []).length} / −${(changelog[0].removed || []).length} cards. Click "View history" for details.`
            ))}
          </div>
        `) : `
          <p class="text-[11px] font-semibold text-muted">${esc(tr('Toda vez que você adicionar, remover ou trocar cartas, o Bilio registra o histórico aqui automaticamente.', 'Every time you add, remove, or swap cards, Bilio records the diff here automatically.'))}</p>
        `}
      </section>
    </div>
  `;
}
