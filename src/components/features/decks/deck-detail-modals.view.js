import { state } from '../../../lib/state/store.js';
import { tr } from '../../../services/i18n.service.js';
import { getDeckCardCategories, getDeckCardPrints, parseCardTagsValue } from '../../../services/decklist-storage.service.js';
import { esc, scryfallCardUrl } from '../../../lib/utils/formatters.js';
import { renderBilioSpinner } from '../../ui/bilio-loader.view.js';

export function ddIcon(name, size = 14) {
  const paths = {
    back: '<line x1="19" y1="12" x2="5" y2="12"/><polyline points="12 19 5 12 12 5"/>',
    grid: '<rect x="3" y="3" width="7" height="9" rx="1"/><rect x="14" y="3" width="7" height="9" rx="1"/><rect x="3" y="15" width="7" height="6" rx="1"/><rect x="14" y="15" width="7" height="6" rx="1"/>',
    list: '<line x1="8" y1="6" x2="21" y2="6"/><line x1="8" y1="12" x2="21" y2="12"/><line x1="8" y1="18" x2="21" y2="18"/><line x1="3" y1="6" x2="3.01" y2="6"/><line x1="3" y1="12" x2="3.01" y2="12"/><line x1="3" y1="18" x2="3.01" y2="18"/>',
    tag: '<path d="M20.59 13.41l-7.17 7.17a2 2 0 0 1-2.83 0L2 12V2h10l8.59 8.59a2 2 0 0 1 0 2.82z"/><line x1="7" y1="7" x2="7.01" y2="7"/>',
    layers: '<polygon points="12 2 2 7 12 12 22 7 12 2"/><polyline points="2 17 12 22 22 17"/><polyline points="2 12 12 17 22 12"/>',
    compass: '<circle cx="12" cy="12" r="9.5"/><polygon points="16.2 7.8 14.1 14.1 7.8 16.2 9.9 9.9 16.2 7.8"/>',
    chart: '<polyline points="22 7 13.5 15.5 8.5 10.5 2 17"/><polyline points="16 7 22 7 22 13"/>',
    refresh: '<polyline points="23 4 23 10 17 10"/><polyline points="1 20 1 14 7 14"/><path d="M3.51 9a9 9 0 0 1 14.85-3.36L23 10M1 14l4.64 4.36A9 9 0 0 0 20.49 15"/>',
    eye: '<path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z"/><circle cx="12" cy="12" r="3"/>',
    dots: '<circle cx="5" cy="12" r="1.8" fill="currentColor" stroke="none"/><circle cx="12" cy="12" r="1.8" fill="currentColor" stroke="none"/><circle cx="19" cy="12" r="1.8" fill="currentColor" stroke="none"/>',
    image: '<rect x="3" y="3" width="18" height="18" rx="2"/><circle cx="8.5" cy="8.5" r="1.5"/><polyline points="21 15 16 10 5 21"/>'
  };
  return `<svg width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" style="display:inline-block;vertical-align:middle;flex-shrink:0;">${paths[name] || paths.layers}</svg>`;
}

export function ddRenderCardCategoryPicker(deckKey, card, customCats, currentCustom) {
  const activeTags = parseCardTagsValue(currentCustom);
  const activeLow = new Set(activeTags.map(t => t.toLowerCase()));
  return `
    <div class="p-2 rounded-lg bg-[#F3ECE0] border border-[#4E3626] space-y-1.5 text-[11px]">
      <div class="flex items-center justify-between gap-1">
        <span class="font-black">${esc(tr('Tags / Categorias (múltiplas):', 'Tags / Categories (multi-tag):'))}</span>
        <button type="button" data-dl-close-assign="1" class="text-xs font-black cursor-pointer">×</button>
      </div>
      <div class="flex items-center gap-1 flex-wrap">
        <button type="button" data-dl-set-card-cat="${esc(card.name)}" data-cat-val=""
          class="px-1.5 py-0.5 rounded border border-[#4E3626] font-extrabold cursor-pointer ${activeTags.length === 0 ? 'bg-[#F1D27A]' : 'bg-[#FCF8F0]'}">
          ${esc(tr('Limpar (Auto)', 'Clear (Auto)'))}
        </button>
        ${customCats.map(cat => {
          const isOn = activeLow.has(cat.toLowerCase());
          return `
            <button type="button" data-dl-toggle-card-tag="${esc(card.name)}" data-tag-val="${esc(cat)}"
              class="px-1.5 py-0.5 rounded border border-[#4E3626] font-extrabold cursor-pointer ${isOn ? 'bg-[#C8CF7A] text-[#263117]' : 'bg-[#FCF8F0]'}">
              ${isOn ? '✓ ' : ''}${esc(cat)}
            </button>
          `;
        }).join('')}
      </div>
      <div class="flex items-center gap-1 pt-0.5">
        <input type="text" data-dl-inline-cat-input="${esc(card.name)}" maxlength="32"
          placeholder="${esc(tr('Nova tag / categoria...', 'New tag / category...'))}"
          class="flex-1 min-w-0 px-2 py-1 text-[11px] bg-[#FCF8F0]" />
        <button type="button" data-dl-create-and-assign="${esc(card.name)}" class="nb-btn nb-btn-yellow px-2 py-1 text-[10px] shrink-0">+</button>
      </div>
    </div>
  `;
}

export function ddRenderCardPreviewModal(deckKey, cards) {
  if (!state.decklistPreviewCard) return '';
  const target = (Array.isArray(cards) ? cards : []).find(c => c.name.toLowerCase() === state.decklistPreviewCard.toLowerCase());
  if (!target) return '';
  const { map, list } = getDeckCardCategories(deckKey);
  const currentCat = map[target.name.toLowerCase()] || '';
  const setBadge = target.set ? `${target.set.toUpperCase()}${target.collectorNumber ? ` #${target.collectorNumber}` : ''}${target.setName ? ` · ${target.setName}` : ''}` : '';
  return `
    <div data-dl-close-preview="backdrop" class="fixed inset-0 z-50 bg-[#0D0F17]/80 flex items-center justify-center p-4">
      <div class="nb-card max-w-2xl w-full p-4 sm:p-5 grid grid-cols-1 sm:grid-cols-12 gap-4 items-start max-h-[90dvh] overflow-y-auto scroll-thin">
        <div class="sm:col-span-5">
          ${target.imageNormal
            ? `<img src="${esc(target.imageNormal)}" alt="${esc(target.name)}" class="w-full rounded-xl border-2 border-[#4E3626] shadow-[3px_3px_0_#4E3626]" />`
            : `<div class="aspect-[488/680] rounded-xl bg-[#F3ECE0] border-2 border-[#4E3626] flex items-center justify-center p-4 text-center text-xs font-black">${esc(target.name)}</div>`}
        </div>
        <div class="sm:col-span-7 space-y-3">
          <div class="flex items-start justify-between gap-2">
            <div>
              <h4 class="text-base font-black leading-snug">${esc(target.name)}</h4>
              <div class="text-xs font-bold text-muted mt-0.5">${esc(target.typeLine || '')} · ${target.manaCost ? esc(target.manaCost) : `MV ${target.cmc}`}</div>
              ${setBadge ? `<div class="text-[11px] font-extrabold text-muted mt-0.5">${esc(setBadge)}${target.artist ? ` · ${esc(target.artist)}` : ''}</div>` : ''}
            </div>
            <button type="button" data-dl-close-preview="1" class="nb-btn px-2.5 py-1 text-xs shrink-0">✕</button>
          </div>
          ${target.oracleText ? `
            <div class="nb-subtle p-3 text-xs font-medium leading-relaxed whitespace-pre-line">${esc(target.oracleText)}</div>
          ` : ''}
          ${ddRenderCardCategoryPicker(deckKey, target, list, currentCat)}
          <div class="flex items-center justify-between gap-2 flex-wrap pt-1">
            <div class="flex items-center gap-1.5 flex-wrap">
              <button type="button" data-dl-open-art="${esc(target.name)}"
                class="nb-btn nb-btn-yellow px-3 py-1.5 text-xs inline-flex items-center gap-1.5">
                ${ddIcon('image', 13)}
                <span>${esc(tr('Trocar arte / edição', 'Change art / edition'))}</span>
              </button>
              <a href="${esc(target.scryfallUri || scryfallCardUrl(target.name))}" target="_blank" rel="noopener noreferrer"
                class="nb-btn px-3 py-1.5 text-xs no-underline inline-flex items-center gap-1">
                <span>${esc(tr('Scryfall ↗', 'Scryfall ↗'))}</span>
              </a>
            </div>
            <button type="button" data-dl-close-preview="1" class="nb-btn px-3 py-1.5 text-xs">${esc(tr('Fechar', 'Close'))}</button>
          </div>
        </div>
      </div>
    </div>
  `;
}

export function ddRenderArtPickerModal(deckKey, cards) {
  if (!state.decklistArtPickerCard) return '';
  const cardName = state.decklistArtPickerCard;
  const target = (Array.isArray(cards) ? cards : []).find(c => c.name.toLowerCase() === cardName.toLowerCase()) || { name: cardName };
  const printsMap = getDeckCardPrints(deckKey);
  const hasCustomPrint = Boolean(printsMap[cardName.toLowerCase()]);
  const prints = Array.isArray(state.decklistArtPickerPrints) ? state.decklistArtPickerPrints : [];
  const curSig = `${String(target.set || '').toLowerCase()}:${String(target.collectorNumber || '').toLowerCase()}`;
  const artQuery = String(state.decklistArtPickerQuery || '');
  const artFilter = String(state.decklistArtPickerFilter || '');
  const totalPrints = Number(state.decklistArtPickerTotal) || prints.length;
  const hasMore = Boolean(state.decklistArtPickerNextPage);
  const hasFilter = Boolean(artQuery.trim() || artFilter);
  const styleFilters = [
    { key: '', label: tr('Todas', 'All') },
    { key: 'fullart', label: 'Full Art' },
    { key: 'borderless', label: 'Borderless' },
    { key: 'retro', label: 'Retro' },
    { key: 'showcase', label: 'Showcase' },
    { key: 'sld', label: 'Secret Lair' }
  ];

  return `
    <div data-dl-close-art="backdrop" class="fixed inset-0 z-50 bg-[#0D0F17]/80 flex items-center justify-center p-4">
      <div class="nb-card max-w-4xl w-full p-4 sm:p-5 space-y-3.5 max-h-[92dvh] flex flex-col">
        <div class="flex items-start justify-between gap-2 flex-wrap">
          <div>
            <div class="flex items-center gap-2 flex-wrap">
              <h4 class="text-base font-black leading-snug inline-flex items-center gap-2">
                ${ddIcon('image', 16)}
                <span>${esc(tr(`Escolher arte — ${target.name}`, `Choose art — ${target.name}`))}</span>
              </h4>
              ${!state.decklistArtPickerLoading && totalPrints > 0 ? `
                <span class="px-2 py-0.5 rounded text-[11px] badge-pop-yellow tabular-nums">
                  ${esc(tr(`${prints.length} de ${totalPrints} impressões`, `${prints.length} of ${totalPrints} printings`))}
                </span>
              ` : ''}
            </div>
            <p class="text-xs font-semibold text-muted mt-0.5">
              ${esc(tr(
                'Filtre por coleção (ex.: NEO, SLD, Kamigawa), artista, número (#296) ou estilo oficial do Scryfall.',
                'Filter by set (e.g. NEO, SLD, Kamigawa), artist, collector number (#296), or Scryfall frame style.'
              ))}
            </p>
          </div>
          <div class="flex items-center gap-1.5">
            ${hasCustomPrint ? `
              <button type="button" data-dl-reset-art="${esc(target.name)}" class="nb-btn px-2.5 py-1 text-xs">
                ${esc(tr('Restaurar padrão', 'Reset default'))}
              </button>
            ` : ''}
            <button type="button" data-dl-close-art="1" class="nb-btn px-2.5 py-1 text-xs">✕</button>
          </div>
        </div>

        <!-- Scryfall Collection / Artist / Style Filter Bar -->
        <div class="nb-subtle p-2.5 space-y-2">
          <div class="flex items-center gap-1.5 flex-wrap">
            <input id="dl-art-picker-query" type="search" value="${esc(artQuery)}"
              placeholder="${esc(tr('Coleção (NEO, SLD, Kamigawa), artista (John Avon), #296 ou e:mh3...', 'Set (NEO, SLD, Kamigawa), artist (John Avon), #296 or e:mh3...'))}"
              class="flex-1 min-w-[180px] px-2.5 py-1.5 text-xs bg-[#FCF8F0]" />
            <button type="button" id="btn-dl-art-search" class="nb-btn nb-btn-yellow px-3 py-1.5 text-xs shrink-0">
              ${esc(tr('Buscar', 'Search'))}
            </button>
            ${hasFilter ? `
              <button type="button" data-dl-art-clear-filter="1" class="nb-btn px-2.5 py-1.5 text-xs shrink-0">
                ${esc(tr('Limpar', 'Clear'))}
              </button>
            ` : ''}
          </div>
          <div class="flex items-center gap-1.5 flex-wrap">
            ${styleFilters.map(sf => `
              <button type="button" data-dl-art-filter="${esc(sf.key)}"
                class="nb-pill px-2.5 py-0.5 text-[11px] ${artFilter === sf.key ? 'nb-pill-active' : ''}">
                ${esc(sf.label)}
              </button>
            `).join('')}
          </div>
        </div>

        <div class="overflow-y-auto scroll-thin pr-1 flex-1 space-y-4">
          ${state.decklistArtPickerLoading ? `
            <div class="py-12 text-center">
              ${renderBilioSpinner({
                size: 'md',
                label: tr(`Buscando artes de "${target.name}" no Scryfall...`, `Loading "${target.name}" printings from Scryfall...`),
                sublabel: tr('Carregando edições, showcase, borderless e promos.', 'Fetching sets, showcase, borderless, and promos.')
              })}
            </div>
          ` : (state.decklistArtPickerError ? `
            <div class="py-8 text-center space-y-2">
              <div class="text-sm font-black text-[#D7653A]">${esc(state.decklistArtPickerError)}</div>
              <button type="button" id="btn-dl-art-search" class="nb-btn nb-btn-yellow px-3 py-1.5 text-xs">${esc(tr('Tentar novamente', 'Retry'))}</button>
            </div>
          ` : (prints.length ? `
            <div class="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-3">
              ${prints.map((p, idx) => {
                const sig = `${String(p.set || '').toLowerCase()}:${String(p.collectorNumber || '').toLowerCase()}`;
                const isCurrent = sig === curSig || (p.imageNormal && target.imageNormal && p.imageNormal === target.imageNormal);
                return `
                  <button type="button" data-dl-pick-art="${esc(target.name)}" data-art-idx="${idx}"
                    class="text-left space-y-1.5 p-1.5 rounded-xl border-2 transition cursor-pointer ${isCurrent ? 'border-[#E2A64B] bg-[#F1D27A]/20' : 'border-transparent hover:border-[#53589A]'}">
                    <div class="relative">
                      <img src="${esc(p.imageNormal)}" alt="${esc(`${target.name} (${p.set.toUpperCase()} #${p.collectorNumber})`)}" loading="lazy"
                        class="w-full rounded-lg border border-[#4E3626] aspect-[488/680] object-cover bg-[#F3ECE0]" />
                      ${isCurrent ? `<span class="absolute top-1.5 left-1.5 px-1.5 py-0.5 rounded-md badge-pop-yellow text-[10px] font-black">${esc(tr('ATUAL', 'ACTIVE'))}</span>` : ''}
                    </div>
                    <div class="px-0.5">
                      <div class="text-[11px] font-black truncate">${esc(p.set.toUpperCase())} <span class="font-mono text-muted">#${esc(p.collectorNumber)}</span></div>
                      <div class="text-[10px] font-semibold text-muted truncate" title="${esc(p.setName)}">${esc(p.setName)}</div>
                      ${p.artist ? `<div class="text-[9px] font-semibold text-muted/80 truncate">${esc(p.artist)}</div>` : ''}
                    </div>
                  </button>
                `;
              }).join('')}
            </div>
            ${hasMore ? `
              <div class="pt-2 pb-1 text-center">
                <button type="button" data-dl-art-load-more="1" ${state.decklistArtPickerLoadingMore ? 'disabled' : ''}
                  class="nb-btn nb-btn-yellow px-4 py-2 text-xs">
                  ${esc(state.decklistArtPickerLoadingMore
                    ? tr('Carregando mais artes do Scryfall...', 'Loading more printings from Scryfall...')
                    : tr(`Carregar mais artes (${prints.length} de ${totalPrints})`, `Load more printings (${prints.length} of ${totalPrints})`))}
                </button>
              </div>
            ` : ''}
          ` : `
            <div class="py-8 text-center space-y-2">
              <div class="text-xs font-bold text-muted">${esc(hasFilter
                ? tr('Nenhuma impressão encontrada para esse filtro no Scryfall.', 'No printings found for this filter on Scryfall.')
                : tr('Nenhuma outra arte encontrada para esta carta.', 'No alternate printings found for this card.'))}</div>
              ${hasFilter ? `<button type="button" data-dl-art-clear-filter="1" class="nb-btn nb-btn-yellow px-3 py-1.5 text-xs">${esc(tr('Mostrar todas as artes', 'Show all printings'))}</button>` : ''}
            </div>
          `))}
        </div>
      </div>
    </div>
  `;
}
