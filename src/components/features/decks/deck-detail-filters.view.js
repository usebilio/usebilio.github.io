import { state } from '../../../lib/state/store.js';
import { tr } from '../../../services/i18n.service.js';
import {
  buildDecklistFilterFacets,
  countActiveDecklistFilters
} from '../../../lib/deck-analysis/deck-grouping.js';
import { renderManaIdentityHtml } from '../../ui/mana-identity.view.js';
import { esc } from '../../../lib/utils/formatters.js';

const RARITY_DOT_COLORS = {
  common: '#2E2B29',
  uncommon: '#8AA1B1',
  rare: '#D4A843',
  mythic: '#D95B26'
};

function renderColorPip(code) {
  if (code === 'C') {
    return '<span class="inline-flex items-center justify-center w-3.5 h-3.5 rounded-full text-[9px] font-black border border-[#4E3626] bg-[#DDD5C7] text-[#4E3626] leading-none">◇</span>';
  }
  return renderManaIdentityHtml([code], { size: 'sm' });
}

function renderRarityDot(key) {
  const bg = RARITY_DOT_COLORS[key] || '#8AA1B1';
  return `<span class="inline-block w-2.5 h-2.5 rounded-full border border-[#4E3626]/70 shrink-0" style="background:${bg}"></span>`;
}

function buildActiveChips(facets, filters) {
  const f = filters || {};
  const chips = [];
  const addFrom = (axis, prefix, items) => {
    const selected = Array.isArray(f[axis]) ? f[axis] : [];
    if (!selected.length) return;
    const labelMap = new Map(items.map(i => [i.key, i.label]));
    for (const val of selected) {
      const label = labelMap.get(val) || (val === '__uncategorized__' ? tr('Sem categoria', 'Uncategorized') : val);
      chips.push({ axis, val, text: `${prefix}: ${label}` });
    }
  };
  addFrom('types', tr('Tipo', 'Type'), facets.types);
  addFrom('roles', tr('Função', 'Role'), facets.roles);
  addFrom('cmc', tr('Custo', 'MV'), facets.cmc);
  addFrom('colors', tr('Cor', 'Color'), facets.colors);
  addFrom('producedMana', tr('Gera Mana', 'Produces'), facets.producedMana);
  addFrom('rarities', tr('Raridade', 'Rarity'), facets.rarities);
  addFrom('subtypes', tr('Subtipo', 'Subtype'), facets.subtypes);
  addFrom('keywords', 'Keyword', facets.keywords);
  addFrom('customCats', tr('Categoria', 'Category'), facets.customCats);
  return chips;
}

export function ddRenderDecklistFiltersBar(deckKey, cards) {
  if (!Array.isArray(cards) || !cards.length) return '';

  const filters = state.decklistFilters || {};
  const facets = buildDecklistFilterFacets(cards, { deckKey, filters });
  const activeCount = countActiveDecklistFilters(filters);
  const hasSearch = Boolean(String(state.decklistSearch || '').trim());
  const chips = buildActiveChips(facets, filters);

  const renderRow = (axis, title, items, { isColor = false, isRarity = false } = {}) => {
    if (!items.length) return '';
    const selected = Array.isArray(filters[axis]) ? filters[axis] : [];
    return `
      <div class="flex flex-col sm:flex-row sm:items-center gap-1.5">
        <span class="text-[11px] font-black uppercase tracking-wider text-muted sm:w-32 shrink-0">${esc(title)}</span>
        <div class="flex items-center gap-1 flex-wrap">
          ${items.map(item => {
            const active = selected.includes(item.key);
            return `
              <button type="button"
                data-dl-filter-axis="${esc(axis)}"
                data-dl-filter-val="${esc(item.key)}"
                aria-pressed="${active ? 'true' : 'false'}"
                class="nb-pill px-2 py-1 text-[11px] inline-flex items-center gap-1 ${active ? 'nb-pill-active' : ''}">
                ${isColor ? renderColorPip(item.key) : ''}
                ${isRarity ? renderRarityDot(item.key) : ''}
                <span>${esc(item.label)}</span>
                <span class="text-[10px] tabular-nums opacity-75">${item.count}</span>
              </button>
            `;
          }).join('')}
        </div>
      </div>
    `;
  };

  const hasExtraScryfallRows = Boolean(
    facets.rarities.length || facets.producedMana.length || facets.subtypes.length || facets.keywords.length
  );

  const activeStrip = (chips.length || hasSearch) ? `
    <div class="pt-2.5 border-t border-[#DCCBAE] flex items-center justify-between gap-2 flex-wrap">
      <div class="flex items-center gap-1.5 flex-wrap">
        <span class="text-[11px] font-extrabold text-muted">${esc(tr('Ativos:', 'Active:'))}</span>
        ${hasSearch ? `
          <button type="button" data-dl-clear-search="1"
            class="inline-flex items-center gap-1 px-2 py-0.5 rounded-md badge-pop-yellow text-[11px] font-extrabold cursor-pointer hover:opacity-85">
            <span>${esc(tr('Busca', 'Search'))}: “${esc(state.decklistSearch.trim())}”</span>
            <span class="font-black">×</span>
          </button>
        ` : ''}
        ${chips.map(ch => `
          <button type="button"
            data-dl-filter-axis="${esc(ch.axis)}"
            data-dl-filter-val="${esc(ch.val)}"
            class="inline-flex items-center gap-1 px-2 py-0.5 rounded-md badge-pop-yellow text-[11px] font-extrabold cursor-pointer hover:opacity-85">
            <span>${esc(ch.text)}</span>
            <span class="font-black">×</span>
          </button>
        `).join('')}
      </div>
      <button type="button" data-dl-clear-filters="1" class="text-[11px] font-black underline cursor-pointer text-muted hover:opacity-80">
        ${esc(tr('Limpar filtros ×', 'Clear filters ×'))}
      </button>
    </div>
  ` : '';

  const panel = state.decklistFiltersOpen ? `
    <div id="dl-filters-panel" class="pt-3 border-t border-[#DCCBAE] space-y-2.5">
      <div class="flex items-center justify-between gap-2 flex-wrap">
        <span class="text-[11px] font-semibold text-muted">
          ${esc(tr(
            'Combine filtros para isolar seleções específicas (ex.: Criaturas + Ramp + MV 2).',
            'Combine filters to isolate specific card sets (e.g. Creatures + Ramp + MV 2).'
          ))}
        </span>
        ${activeCount > 0 ? `
          <button type="button" data-dl-clear-filters="1" class="nb-btn px-2.5 py-1 text-[11px]">
            ${esc(tr('Limpar tudo', 'Clear all'))}
          </button>
        ` : ''}
      </div>
      ${renderRow('types', tr('Tipo', 'Type'), facets.types)}
      ${renderRow('roles', tr('Função', 'Role'), facets.roles)}
      ${renderRow('cmc', tr('Valor de Mana', 'Mana Value'), facets.cmc)}
      ${renderRow('colors', tr('Cor', 'Color'), facets.colors, { isColor: true })}
      ${renderRow('customCats', tr('Categorias', 'Categories'), facets.customCats)}
      ${hasExtraScryfallRows ? `
        <div class="pt-2.5 border-t border-[#DCCBAE]/70 space-y-2.5">
          ${renderRow('rarities', tr('Raridade', 'Rarity'), facets.rarities, { isRarity: true })}
          ${renderRow('producedMana', tr('Mana Produzida', 'Produces Mana'), facets.producedMana, { isColor: true })}
          ${renderRow('subtypes', tr('Subtipos / Tribos', 'Subtypes / Tribes'), facets.subtypes)}
          ${renderRow('keywords', 'Keywords', facets.keywords)}
        </div>
      ` : ''}
      <div class="pt-2 border-t border-[#DCCBAE]/70 text-[11px] font-semibold text-muted flex items-center gap-1.5 flex-wrap">
        <span class="font-black uppercase tracking-wider">${esc(tr('Sintaxe Scryfall na busca:', 'Scryfall search syntax:'))}</span>
        <code class="px-1.5 py-0.5 rounded badge-neutral font-mono text-[10px]">t:vampire</code>
        <code class="px-1.5 py-0.5 rounded badge-neutral font-mono text-[10px]">mv&lt;=2</code>
        <code class="px-1.5 py-0.5 rounded badge-neutral font-mono text-[10px]">o:draw</code>
        <code class="px-1.5 py-0.5 rounded badge-neutral font-mono text-[10px]">r:mythic</code>
        <code class="px-1.5 py-0.5 rounded badge-neutral font-mono text-[10px]">kw:flying</code>
        <code class="px-1.5 py-0.5 rounded badge-neutral font-mono text-[10px]">p:g</code>
        <code class="px-1.5 py-0.5 rounded badge-neutral font-mono text-[10px]">-t:land</code>
      </div>
    </div>
  ` : '';

  return `${panel}${activeStrip}`;
}
