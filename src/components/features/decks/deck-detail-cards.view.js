import { state } from '../../../lib/state/store.js';
import { tr } from '../../../services/i18n.service.js';
import { parseDecklistText } from '../../../lib/deck-analysis/decklist-parser.js';
import { getSavedDecklistText, getDeckCardsCacheEntry, getDeckCardCategories } from '../../../services/decklist-storage.service.js';
import { partitionDeckCardsForDisplay, countActiveDecklistFilters } from '../../../lib/deck-analysis/deck-grouping.js';
import { esc } from '../../../lib/utils/formatters.js';
import {
  ddIcon,
  ddRenderCardCategoryPicker,
  ddRenderCardPreviewModal,
  ddRenderArtPickerModal
} from './deck-detail-modals.view.js';
import { ddRenderDecklistFiltersBar } from './deck-detail-filters.view.js';

function crownSvg(size = 14) {
  return `<svg width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" style="display:inline-block;vertical-align:middle;flex-shrink:0;"><path d="M3.5 17.5L5.2 7.5L9.6 11.8L12 6.2L14.4 11.8L18.8 7.5L20.5 17.5H3.5z"/><line x1="4.5" y1="20" x2="19.5" y2="20"/></svg>`;
}

function renderVisualCardTile(c, { deckKey, catMap, customCats, forceCommanderBadge = false }) {
  const customCat = catMap[c.name.toLowerCase()] || '';
  const isAssigning = state.decklistAssignCard === c.name;
  const isMenuOpen = state.decklistMenuCard === c.name;
  const showCmd = forceCommanderBadge || Boolean(c.isCommander);
  return `
    <div class="space-y-1.5 flex flex-col">
      <div class="relative group">
        <button type="button" data-dl-preview-card="${esc(c.name)}" class="block w-full text-left cursor-pointer bg-transparent border-0 p-0">
          ${c.imageNormal
            ? `<img src="${esc(c.imageNormal)}" alt="${esc(c.name)}" loading="lazy" class="w-full rounded-xl border-2 border-[#4E3626] shadow-[2px_2px_0_#4E3626] aspect-[488/680] object-cover bg-[#F3ECE0] transition-transform group-hover:-translate-y-0.5" />`
            : `<div class="w-full rounded-xl border-2 border-[#4E3626] bg-[#FCF8F0] aspect-[488/680] p-3 flex flex-col justify-between text-xs"><div class="font-black leading-snug">${esc(c.name)}</div><div class="text-[10px] font-bold text-muted">${esc(c.typeLine || '')}</div></div>`}
        </button>
        <div class="absolute top-1.5 left-1.5 flex items-center gap-1 pointer-events-none">
          ${c.qty > 1 ? `<span class="px-1.5 py-0.5 rounded-md bg-[#4E3626] text-[#F1D27A] text-[11px] font-black tabular-nums border border-[#FCF8F0]">×${c.qty}</span>` : ''}
          ${showCmd ? `<span class="px-1.5 py-0.5 rounded-md badge-pop-yellow text-[10px] font-black">★ CMD</span>` : ''}
        </div>
        <button type="button" data-dl-card-menu="${esc(c.name)}"
          aria-label="${esc(tr(`Opções e arte de ${c.name}`, `Art & options for ${c.name}`))}"
          data-tip="${esc(tr('Opções da carta (Trocar arte / Categorizar)', 'Card options (Change art / Categorize)'))}"
          class="absolute top-1.5 right-1.5 z-10 w-7 h-6 rounded-lg flex items-center justify-center cursor-pointer transition shadow-sm border ${isMenuOpen ? 'bg-[#F1D27A] text-[#4E3626] border-[#4E3626]' : 'bg-[#161823]/85 text-[#FCF8F0] border-[#FCF8F0]/40 hover:bg-[#53589A]'}">
          ${ddIcon('dots', 14)}
        </button>
        ${isMenuOpen ? `
          <div data-dl-menu-box="1" class="absolute top-9 right-1.5 z-30 w-44 nb-card-sm p-1.5 space-y-1 shadow-lg">
            <button type="button" data-dl-open-art="${esc(c.name)}"
              class="w-full px-2 py-1.5 rounded-md text-left text-[11px] font-extrabold inline-flex items-center gap-1.5 hover:bg-[#F1D27A]/40 cursor-pointer">
              ${ddIcon('image', 12)}
              <span>${esc(tr('Trocar arte / edição', 'Change art / edition'))}</span>
            </button>
            <button type="button" data-dl-assign-card="${esc(c.name)}"
              class="w-full px-2 py-1.5 rounded-md text-left text-[11px] font-extrabold inline-flex items-center gap-1.5 hover:bg-[#F1D27A]/40 cursor-pointer">
              ${ddIcon('tag', 12)}
              <span>${esc(tr('Categorizar carta', 'Categorize card'))}</span>
            </button>
            <button type="button" data-dl-preview-card="${esc(c.name)}"
              class="w-full px-2 py-1.5 rounded-md text-left text-[11px] font-extrabold inline-flex items-center gap-1.5 hover:bg-[#F1D27A]/40 cursor-pointer">
              ${ddIcon('eye', 12)}
              <span>${esc(tr('Ampliar carta', 'Zoom card'))}</span>
            </button>
          </div>
        ` : ''}
      </div>
      <div class="flex items-center justify-between gap-1 px-0.5">
        <span class="text-[11px] font-extrabold truncate" title="${esc(c.name)}${c.set ? ` (${c.set.toUpperCase()} #${c.collectorNumber})` : ''}">${esc(c.name)}</span>
        <button type="button" data-dl-assign-card="${esc(c.name)}"
          data-tip="${esc(tr('Categorizar esta carta', 'Assign category to this card'))}"
          class="px-1.5 py-0.2 rounded text-[10px] font-black border border-[#4E3626]/60 shrink-0 cursor-pointer ${customCat ? 'badge-pop-purple' : 'bg-[#FCF8F0] text-muted hover:bg-[#F1D27A]'}">
          ${customCat ? esc(customCat) : ddIcon('tag', 10)}
        </button>
      </div>
      ${isAssigning ? ddRenderCardCategoryPicker(deckKey, c, customCats, customCat) : ''}
    </div>
  `;
}

function renderTextCardRow(c, { deckKey, catMap, customCats, forceCommanderBadge = false }) {
  const customCat = catMap[c.name.toLowerCase()] || '';
  const isAssigning = state.decklistAssignCard === c.name;
  const showCmd = forceCommanderBadge || Boolean(c.isCommander);
  return `
    <div class="py-1.5 space-y-1.5">
      <div class="flex items-center justify-between gap-1.5 text-xs">
        <button type="button" data-dl-preview-card="${esc(c.name)}"
          class="min-w-0 flex-1 text-left inline-flex items-center gap-1.5 group cursor-pointer">
          <span class="font-black text-muted tabular-nums w-4 shrink-0">${c.qty}</span>
          ${showCmd ? `<span class="px-1.5 py-0.2 rounded text-[10px] badge-pop-yellow font-black shrink-0">★ CMD</span>` : ''}
          <span class="font-extrabold truncate group-hover:underline">${esc(c.name)}</span>
        </button>
        <div class="flex items-center gap-1 shrink-0">
          ${c.manaCost ? `<span class="text-[10px] font-mono font-bold text-muted">${esc(c.manaCost.replace(/[{}]/g, ''))}</span>` : ''}
          <button type="button" data-dl-assign-card="${esc(c.name)}"
            data-tip="${esc(tr('Categorizar esta carta', 'Assign category'))}"
            class="px-1.5 py-0.2 rounded text-[10px] font-black border border-[#4E3626]/50 cursor-pointer ${customCat ? 'badge-pop-purple' : 'bg-[#F3ECE0] text-muted hover:bg-[#F1D27A]'}">
            ${customCat ? esc(customCat) : ddIcon('tag', 10)}
          </button>
          <button type="button" data-dl-open-art="${esc(c.name)}"
            aria-label="${esc(tr(`Trocar arte de ${c.name}`, `Change art for ${c.name}`))}"
            data-tip="${esc(tr('Trocar arte / edição', 'Change art / edition'))}"
            class="px-1 py-0.2 rounded text-[10px] font-black border border-[#4E3626]/50 bg-[#F3ECE0] text-muted hover:bg-[#F1D27A] cursor-pointer">
            ${ddIcon('dots', 11)}
          </button>
        </div>
      </div>
      ${isAssigning ? ddRenderCardCategoryPicker(deckKey, c, customCats, customCat) : ''}
    </div>
  `;
}

function renderCommanderZone(commanders, commanderCount, { viewMode, deckKey, catMap, customCats }) {
  if (!Array.isArray(commanders) || !commanders.length) return '';
  const isPartner = commanders.length > 1;
  const heading = isPartner
    ? tr('Comandantes (Partner)', 'Commanders (Partner)')
    : tr('Comandante', 'Commander');

  return `
    <section id="dl-commander-zone" class="nb-folder">
      <div class="nb-folder-tab" style="background:#F1D27A"></div>
      <div class="nb-folder-body p-4 space-y-3">
        <div class="flex items-center justify-between gap-2 flex-wrap pb-2 border-b-2 border-[#DCCBAE]">
          <div class="flex items-center gap-2">
            <span class="w-7 h-7 rounded-lg bg-[#F1D27A] text-[#4E3626] border-[1.5px] border-[#4E3626] inline-flex items-center justify-center shrink-0">
              ${crownSvg(14)}
            </span>
            <div>
              <div class="flex items-center gap-2">
                <h3 class="text-sm font-black uppercase tracking-wide">${esc(heading)}</h3>
                <span class="px-2 py-0.2 rounded-md text-[11px] badge-pop-yellow tabular-nums">${commanderCount}</span>
              </div>
              <p class="text-[11px] font-semibold text-muted">${esc(tr('Zona de Comando · separado do restante da decklist', 'Command Zone · separated from the rest of the decklist'))}</p>
            </div>
          </div>
        </div>

        ${viewMode === 'visual' ? `
          <div class="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-3">
            ${commanders.map(c => renderVisualCardTile(c, { deckKey, catMap, customCats, forceCommanderBadge: true })).join('')}
          </div>
        ` : `
          <div class="divide-y divide-[#DCCBAE] max-w-2xl">
            ${commanders.map(c => renderTextCardRow(c, { deckKey, catMap, customCats, forceCommanderBadge: true })).join('')}
          </div>
        `}
      </div>
    </section>
  `;
}

export function ddRenderDecklistTab(deckKey) {
  const savedTxt = getSavedDecklistText(deckKey);
  const hasSaved = Boolean(savedTxt && savedTxt.trim());
  const cache = getDeckCardsCacheEntry(deckKey);
  const showEditor = !hasSaved || state.showDeckXrayAnalyzer;
  const viewMode = state.decklistViewMode || 'visual';
  const groupBy = state.decklistGroupBy || 'type';
  const { map: catMap, list: customCats } = getDeckCardCategories(deckKey);
  const parsedCount = hasSaved ? parseDecklistText(savedTxt).reduce((a, b) => a + b.qty, 0) : 0;

  const editorBox = showEditor ? `
    <div class="nb-folder">
      <div class="nb-folder-tab" style="background:#E2A64B"></div>
      <div class="nb-folder-body p-4 space-y-3">
        <div class="flex items-start justify-between gap-2 flex-wrap">
          <div>
            <h3 class="text-sm font-black">${esc(hasSaved ? tr('Editar Decklist deste Deck', 'Edit This Deck’s Decklist') : tr('Adicionar Decklist (Moxfield, Archidekt, LigaMagic ou .txt)', 'Add Decklist (Moxfield, Archidekt, or .txt)'))}</h3>
            <p class="text-xs font-semibold text-muted mt-0.5">
              ${esc(tr('Cole uma única vez — fica salva no deck e na Nuvem Google, com imagens oficiais do Scryfall e categorias personalizadas.', 'Paste once — stays saved on your deck and Google Cloud with official Scryfall images and custom categories.'))}
            </p>
          </div>
          ${hasSaved ? `<button type="button" data-deck-toggle-analyzer="${esc(deckKey)}" class="nb-btn px-2.5 py-1 text-xs">${esc(tr('Recolher', 'Collapse'))}</button>` : ''}
        </div>
        <textarea id="deck-xray-decklist-input" rows="8"
          placeholder="${esc(tr('Commander\n1 Nome do Comandante\n\nDeck\n1 Sol Ring\n1 Arcane Signet\n...', 'Commander\n1 Commander Name\n\nDeck\n1 Sol Ring\n1 Arcane Signet\n...'))}"
          class="w-full p-3 text-xs font-mono bg-[#FCF8F0] leading-relaxed">${esc(state.deckXrayDecklistDraft || savedTxt || '')}</textarea>
        ${state.deckXrayError ? `
          <div class="p-2.5 rounded-lg bg-[#F6DFD7] border border-[#4E3626] text-xs font-extrabold text-[#4E3626]">${esc(state.deckXrayError)}</div>
        ` : ''}
        <div class="flex items-center justify-between gap-2 flex-wrap">
          <span class="text-[11px] font-semibold text-muted">${esc(tr('Imagens carregam direto do Scryfall (grátis e leve).', 'Images stream directly from Scryfall (free & lightweight).'))}</span>
          <div class="flex items-center gap-2">
            ${hasSaved ? `<button type="button" data-deck-toggle-analyzer="${esc(deckKey)}" class="nb-btn px-3 py-1.5 text-xs">${esc(tr('Cancelar', 'Cancel'))}</button>` : ''}
            <button type="button" id="btn-deck-xray-run-analysis" data-deck-key="${esc(deckKey)}" ${state.deckXrayAnalyzing ? 'disabled' : ''}
              class="nb-btn nb-btn-yellow px-4 py-1.5 text-xs">
              ${esc(state.deckXrayAnalyzing ? tr('Carregando cartas do Scryfall...', 'Loading cards from Scryfall...') : tr('Salvar Decklist & Carregar Imagens →', 'Save Decklist & Load Images →'))}
            </button>
          </div>
        </div>
      </div>
    </div>
  ` : '';

  if (!hasSaved) {
    return `<div class="space-y-4">${editorBox}</div>`;
  }

  const isLoading = Boolean(cache && cache.loading);
  const cards = (cache && Array.isArray(cache.cards)) ? cache.cards : [];
  const activeFilterCount = countActiveDecklistFilters(state.decklistFilters);
  const hasAnyFilter = activeFilterCount > 0 || Boolean(String(state.decklistSearch || '').trim());
  const part = cards.length
    ? partitionDeckCardsForDisplay(cards, { groupBy, deckKey, search: state.decklistSearch, filters: state.decklistFilters })
    : { commanders: [], commanderCount: 0, groups: [], mainCount: 0, shownCount: 0 };
  const { commanders, commanderCount, groups, mainCount, shownCount } = part;
  const totalLoaded = cards.reduce((acc, c) => acc + (Number(c.qty) || 1), 0);

  return `
    <div class="space-y-4">
      ${editorBox}

      <!-- Decklist Controls Bar -->
      <div class="nb-card-sm p-3.5 space-y-3">
        <div class="flex flex-col lg:flex-row lg:items-center justify-between gap-2.5">
          <div class="flex items-center gap-1.5 flex-wrap">
            <!-- Visual vs Text toggle -->
            <div class="inline-flex items-center gap-1 mr-1">
              <button type="button" data-dl-view="visual" class="nb-pill px-2.5 py-1.5 text-xs inline-flex items-center gap-1 ${viewMode === 'visual' ? 'nb-pill-active' : ''}">
                ${ddIcon('grid', 13)}
                <span>${esc(tr('Imagens', 'Images'))}</span>
              </button>
              <button type="button" data-dl-view="text" class="nb-pill px-2.5 py-1.5 text-xs inline-flex items-center gap-1 ${viewMode === 'text' ? 'nb-pill-active' : ''}">
                ${ddIcon('list', 13)}
                <span>${esc(tr('Texto', 'Text'))}</span>
              </button>
            </div>

            <!-- Grouping mode -->
            <div class="inline-flex items-center gap-1 flex-wrap">
              <span class="text-[11px] font-extrabold text-muted mr-0.5">${esc(tr('Agrupar:', 'Group:'))}</span>
              <button type="button" data-dl-group="type" class="nb-pill px-2.5 py-1 text-xs ${groupBy === 'type' ? 'nb-pill-active' : ''}">${esc(tr('Tipo (Scryfall)', 'Type (Scryfall)'))}</button>
              <button type="button" data-dl-group="role" class="nb-pill px-2.5 py-1 text-xs ${groupBy === 'role' ? 'nb-pill-active' : ''}">${esc(tr('Função', 'Role'))}</button>
              <button type="button" data-dl-group="custom" class="nb-pill px-2.5 py-1 text-xs inline-flex items-center gap-1 ${groupBy === 'custom' ? 'nb-pill-active' : ''}">
                ${ddIcon('tag', 11)}
                <span>${esc(tr('Minhas Categorias', 'Custom Categories'))}${customCats.length ? ` (${customCats.length})` : ''}</span>
              </button>
            </div>
          </div>

          <div class="flex items-center gap-1.5 flex-wrap">
            <input id="dl-card-search" type="search" value="${esc(state.decklistSearch || '')}"
              placeholder="${esc(tr('Buscar ou t:vampire mv<=2 o:draw...', 'Search or t:vampire mv<=2 o:draw...'))}"
              class="px-2.5 py-1.5 text-xs w-48 sm:w-56" />
            <button type="button" id="btn-dl-toggle-filters"
              aria-expanded="${state.decklistFiltersOpen ? 'true' : 'false'}"
              data-tip="${esc(tr('Filtrar cartas por tipo, função, custo de mana, cor ou categoria', 'Filter cards by type, role, mana value, color, or category'))}"
              class="nb-btn px-2.5 py-1.5 text-xs inline-flex items-center gap-1.5 ${(state.decklistFiltersOpen || activeFilterCount > 0) ? 'nb-btn-yellow' : ''}">
              <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.3" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polygon points="22 3 2 3 10 12.46 10 19 14 21 14 12.46 22 3"/></svg>
              <span>${esc(tr('Filtros', 'Filters'))}</span>
              ${activeFilterCount > 0 ? `<span class="px-1.5 py-0.2 rounded-full text-[10px] font-black bg-[#4E3626] text-[#F1D27A] tabular-nums">${activeFilterCount}</span>` : ''}
            </button>
            <button type="button" data-deck-toggle-analyzer="${esc(deckKey)}" class="nb-btn px-2.5 py-1.5 text-xs">
              ${esc(state.showDeckXrayAnalyzer ? tr('Fechar editor', 'Close editor') : tr('Editar lista', 'Edit list'))}
            </button>
            <button type="button" data-dl-reload="${esc(deckKey)}" ${isLoading ? 'disabled' : ''}
              data-tip="${esc(tr('Recarregar cartas e imagens do Scryfall', 'Reload cards and images from Scryfall'))}"
              class="nb-btn px-2.5 py-1.5 text-xs inline-flex items-center gap-1">
              ${ddIcon('refresh', 12)}
            </button>
          </div>
        </div>

        ${ddRenderDecklistFiltersBar(deckKey, cards)}

        <!-- Custom Category Creator Bar (visible in Custom mode) -->
        ${groupBy === 'custom' ? `
          <div class="pt-2.5 border-t border-[#DCCBAE] space-y-2">
            <div class="flex items-center justify-between gap-2 flex-wrap">
              <div class="flex items-center gap-1.5 flex-wrap">
                <input id="dl-new-cat-input" type="text" maxlength="32"
                  placeholder="${esc(tr('Criar categoria (ex.: Combo, Proteção, Vampiros)...', 'New category (e.g. Combo, Protection, Synergy)...'))}"
                  class="px-2.5 py-1.5 text-xs w-64" />
                <button type="button" id="btn-dl-add-cat" data-deck-key="${esc(deckKey)}" class="nb-btn nb-btn-yellow px-3 py-1.5 text-xs">
                  ${esc(tr('+ Criar categoria', '+ Add category'))}
                </button>
              </div>
              <span class="text-[11px] font-semibold text-muted">${esc(tr('Clique na etiqueta de qualquer carta abaixo para movê-la.', 'Click the tag button on any card below to move it.'))}</span>
            </div>
            ${customCats.length ? `
              <div class="flex items-center gap-1.5 flex-wrap">
                ${customCats.map(cat => `
                  <span class="inline-flex items-center gap-1 px-2 py-0.5 rounded-md badge-pop-purple text-[11px]">
                    <span>${esc(cat)}</span>
                    <button type="button" data-dl-del-cat="${esc(cat)}" data-deck-key="${esc(deckKey)}"
                      aria-label="${esc(tr(`Remover categoria ${cat}`, `Remove category ${cat}`))}"
                      class="font-black hover:opacity-70 cursor-pointer ml-0.5">×</button>
                  </span>
                `).join('')}
              </div>
            ` : ''}
          </div>
        ` : ''}
      </div>

      ${isLoading ? `
        <div class="nb-card p-8 text-center space-y-2">
          <div class="text-sm font-black">${esc(tr(`Carregando ${parsedCount} cartas e imagens oficiais do Scryfall...`, `Loading ${parsedCount} cards & official Scryfall images...`))}</div>
          <p class="text-xs font-semibold text-muted">${esc(tr('A primeira carga leva ~1 segundo e fica em cache na sessão.', 'First load takes ~1 second and stays cached in memory.'))}</p>
        </div>
      ` : (cache && cache.error ? `
        <div class="nb-card p-6 text-center space-y-3">
          <div class="text-sm font-black text-[#D7653A]">${esc(cache.error)}</div>
          <button type="button" data-dl-reload="${esc(deckKey)}" class="nb-btn nb-btn-yellow px-4 py-1.5 text-xs">${esc(tr('Tentar novamente', 'Retry'))}</button>
        </div>
      ` : (shownCount > 0 ? `
        <div class="text-xs font-bold text-muted flex items-center justify-between gap-2 flex-wrap px-1">
          <span>${esc(tr(
            commanderCount > 0
              ? `Exibindo ${shownCount} de ${totalLoaded} cartas (${commanderCount} comandante${commanderCount > 1 ? 's' : ''} + ${mainCount} no deck)`
              : `Exibindo ${shownCount} de ${totalLoaded} cartas em ${groups.length} grupo(s)`,
            commanderCount > 0
              ? `Showing ${shownCount} of ${totalLoaded} cards (${commanderCount} commander${commanderCount > 1 ? 's' : ''} + ${mainCount} in deck)`
              : `Showing ${shownCount} of ${totalLoaded} cards across ${groups.length} group(s)`
          ))}</span>
          <span>${esc(tr('Clique em qualquer carta para ampliar ou categorizar', 'Click any card to zoom or categorize'))}</span>
        </div>

        ${renderCommanderZone(commanders, commanderCount, { viewMode, deckKey, catMap, customCats })}

        ${groups.length ? `
          ${commanderCount > 0 ? `
            <div class="flex items-center gap-2 pt-1">
              <span class="text-xs font-black uppercase tracking-wider text-muted">
                ${esc(tr(`Restante do Deck (${mainCount})`, `Main Deck (${mainCount})`))}
              </span>
              <div class="flex-1 border-t-2 border-[#DCCBAE]"></div>
            </div>
          ` : ''}

          ${viewMode === 'visual' ? `
            <!-- VISUAL SCRYFALL GALLERY -->
            <div id="dl-main-deck-cards" class="space-y-5">
              ${groups.map(g => `
                <section class="space-y-2.5">
                  <div class="flex items-center gap-2 pb-1.5 border-b-2 border-[#DCCBAE]">
                    <h3 class="text-sm font-black">${esc(g.label)}</h3>
                    <span class="px-2 py-0.2 rounded-md text-[11px] badge-pop-yellow tabular-nums">${g.count}</span>
                  </div>
                  <div class="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-3">
                    ${g.cards.map(c => renderVisualCardTile(c, { deckKey, catMap, customCats })).join('')}
                  </div>
                </section>
              `).join('')}
            </div>
          ` : `
            <!-- COMPACT TEXT MODE (Moxfield-style multi-column cards) -->
            <div id="dl-main-deck-cards" class="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4 items-start">
              ${groups.map(g => `
                <section class="nb-folder">
                  <div class="nb-folder-tab" style="background:#53589A"></div>
                  <div class="nb-folder-body p-3.5 space-y-2">
                    <div class="flex items-center justify-between gap-2 pb-1.5 border-b-2 border-[#DCCBAE]">
                      <h3 class="text-xs font-black uppercase tracking-wide">${esc(g.label)}</h3>
                      <span class="px-1.5 py-0.2 rounded text-[11px] badge-pop-yellow tabular-nums">${g.count}</span>
                    </div>
                    <div class="divide-y divide-[#DCCBAE]">
                      ${g.cards.map(c => renderTextCardRow(c, { deckKey, catMap, customCats })).join('')}
                    </div>
                  </div>
                </section>
              `).join('')}
            </div>
          `}
        ` : ''}
      ` : `
        <div class="nb-card p-6 text-center space-y-2.5">
          <div class="text-sm font-black">${esc(tr('Nenhuma carta corresponde aos filtros selecionados', 'No cards match your selected filters'))}</div>
          <p class="text-xs font-semibold text-muted">${esc(tr('Tente remover um critério ou limpar todos os filtros para ver o deck completo.', 'Try removing a criterion or clearing all filters to view the full deck.'))}</p>
          ${hasAnyFilter ? `<button type="button" data-dl-clear-filters="1" class="nb-btn nb-btn-yellow px-3.5 py-1.5 text-xs">${esc(tr('Limpar filtros', 'Clear filters'))}</button>` : ''}
        </div>
      `))}

      ${ddRenderCardPreviewModal(deckKey, cards)}
      ${ddRenderArtPickerModal(deckKey, cards)}
    </div>
  `;
}
