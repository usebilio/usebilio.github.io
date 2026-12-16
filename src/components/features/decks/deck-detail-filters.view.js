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
  addFrom('legality', tr('Legalidade', 'Legality'), facets.legality || []);
  return chips;
}

export function ddRenderDeckLegalityBanner(legalityReport) {
  if (!legalityReport) return '';
  const { isLegal, isCmdFormat, formatLabel, deckCount, companionCount, sideboardCount, wishlistCount, issues, illegalCardCount } = legalityReport;
  const isOpen = Boolean(state.decklistLegalityOpen);
  const activeLeg = Array.isArray(state.decklistFilters?.legality) ? state.decklistFilters.legality : [];
  const filteringIllegal = activeLeg.includes('illegal');

  const parts = [];
  if (companionCount > 0) {
    parts.push(`${deckCount} + ${companionCount} Companion (${deckCount + companionCount})`);
  } else if (!isCmdFormat && sideboardCount > 0) {
    parts.push(`${deckCount} + ${sideboardCount} Sideboard`);
  } else {
    parts.push(tr(`${deckCount} cartas`, `${deckCount} cards`));
  }
  if (wishlistCount > 0) {
    parts.push(`${wishlistCount} Wishlist`);
  }
  const countText = parts.join(' · ');

  const shieldOkSvg = '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 3.2L5 6.2v5.4c0 4.6 3 8.4 7 9.6 4-1.2 7-5 7-9.6V6.2L12 3.2z"/><polyline points="9.2 12.2 11.2 14.2 15.2 9.8"/></svg>';
  const alertSvg = '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M10.29 3.86L1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0z"/><line x1="12" y1="9" x2="12" y2="13"/><line x1="12" y1="17" x2="12.01" y2="17"/></svg>';

  if (isLegal) {
    return `
      <div id="dl-legality-bar" class="nb-card-sm px-3.5 py-2.5 space-y-2">
        <div class="flex items-center justify-between gap-2 flex-wrap">
          <button type="button" data-dl-toggle-legality="1"
            class="inline-flex items-center gap-2 text-xs font-black cursor-pointer text-left">
            <span class="px-2 py-0.5 rounded-md badge-win inline-flex items-center gap-1.5">
              ${shieldOkSvg}
              <span>${esc(tr('Deck Legal', 'Legal Deck'))}</span>
            </span>
            <span class="font-bold text-muted">${esc(formatLabel)} · ${esc(countText)}</span>
          </button>
          <button type="button" data-dl-toggle-legality="1" class="text-[11px] font-extrabold underline text-muted cursor-pointer">
            ${esc(isOpen ? tr('Ocultar detalhes', 'Hide details') : tr('Ver checagens', 'View checks'))}
          </button>
        </div>
        ${isOpen ? `
          <div class="pt-2 border-t border-[#DCCBAE] text-[11px] font-semibold text-muted flex items-center gap-3 flex-wrap">
            <span>✓ ${esc(tr('Quantidade válida', 'Valid card count'))} (${esc(countText)})</span>
            ${isCmdFormat ? `<span>✓ ${esc(tr('Identidade de cor ok', 'Color identity ok'))}</span>` : ''}
            <span>✓ ${esc(tr('Sem duplicatas ilegais', 'No illegal duplicates'))}</span>
            <span>✓ ${esc(tr('Banlist Scryfall ok', 'Scryfall banlist ok'))}</span>
            ${!isCmdFormat && sideboardCount > 0 ? `<span>✓ ${esc(tr(`Sideboard ok (${sideboardCount}/15)`, `Sideboard ok (${sideboardCount}/15)`))}</span>` : ''}
            ${companionCount > 0 ? `<span>✓ ${esc(tr('Restrição de Companion cumprida', 'Companion restriction met'))}</span>` : ''}
          </div>
        ` : ''}
      </div>
    `;
  }

  return `
    <div id="dl-legality-bar" class="nb-card-sm px-3.5 py-2.5 space-y-2.5 border-[#D7653A]">
      <div class="flex items-center justify-between gap-2 flex-wrap">
        <button type="button" data-dl-toggle-legality="1"
          class="inline-flex items-center gap-2 text-xs font-black cursor-pointer text-left">
          <span class="px-2 py-0.5 rounded-md badge-loss inline-flex items-center gap-1.5">
            ${alertSvg}
            <span>${esc(tr(`${issues.length} problema${issues.length > 1 ? 's' : ''} de legalidade`, `${issues.length} legality issue${issues.length > 1 ? 's' : ''}`))}</span>
          </span>
          <span class="font-bold text-muted">${esc(formatLabel)} · ${esc(countText)}</span>
        </button>
        <div class="flex items-center gap-1.5 flex-wrap">
          ${illegalCardCount > 0 ? `
            <button type="button" data-dl-filter-illegal="1"
              class="nb-pill px-2.5 py-1 text-[11px] ${filteringIllegal ? 'nb-pill-active' : ''}">
              ${esc(filteringIllegal ? tr('Mostrando só ilegais ×', 'Showing illegal only ×') : tr(`Ver só cartas ilegais (${illegalCardCount})`, `Show illegal cards (${illegalCardCount})`))}
            </button>
          ` : ''}
          <button type="button" data-dl-toggle-legality="1" class="nb-btn px-2.5 py-1 text-[11px]">
            ${esc(isOpen ? tr('Recolher', 'Collapse') : tr('Detalhes', 'Details'))}
          </button>
        </div>
      </div>
      ${isOpen ? `
        <div class="pt-2 border-t border-[#DCCBAE] space-y-2">
          ${issues.map(iss => `
            <div class="nb-subtle p-2.5 space-y-1 text-xs">
              <div class="font-black text-[#D7653A]">${esc(iss.title)}</div>
              <p class="text-[11px] font-semibold text-muted">${esc(iss.detail)}</p>
              ${iss.cards && iss.cards.length ? `
                <div class="flex items-center gap-1 flex-wrap pt-0.5">
                  ${iss.cards.slice(0, 16).map(cn => `<span class="px-1.5 py-0.2 rounded badge-loss text-[10px] font-black">${esc(cn)}</span>`).join('')}
                  ${iss.cards.length > 16 ? `<span class="text-[10px] font-bold text-muted">+${iss.cards.length - 16}</span>` : ''}
                </div>
              ` : ''}
            </div>
          `).join('')}
        </div>
      ` : ''}
    </div>
  `;
}

export function ddRenderDecklistFiltersBar(deckKey, cards, legalityReport = null) {
  if (!Array.isArray(cards) || !cards.length) return '';

  const filters = state.decklistFilters || {};
  const facets = buildDecklistFilterFacets(cards, { deckKey, filters, legalityReport });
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
      ${renderRow('legality', tr('Legalidade', 'Legality'), facets.legality || [])}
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
        <code class="px-1.5 py-0.5 rounded badge-neutral font-mono text-[10px]">is:gamechanger</code>
        <code class="px-1.5 py-0.5 rounded badge-neutral font-mono text-[10px]">is:fastmana</code>
        <code class="px-1.5 py-0.5 rounded badge-neutral font-mono text-[10px]">-t:land</code>
      </div>
    </div>
  ` : '';

  return `${panel}${activeStrip}`;
}
