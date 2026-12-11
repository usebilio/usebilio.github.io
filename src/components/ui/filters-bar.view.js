import { state, getSelectedOpponents, setSelectedOpponents, toggleSelectedOpponent } from '../../lib/state/store.js';
import { tr, monthName } from '../../services/i18n.service.js';
import { getMatches } from '../../lib/data/matches.repository.js';
import { favoriteDecks, deckDisplayName, toggleFavoriteDeck, getRegisteredDecks } from '../../lib/decks/deck-style.service.js';
import { groupDecks, groupPlayers } from '../../lib/stats/stats.utils.js';
import { esc } from '../../lib/utils/formatters.js';
import { syncHeaderAndI18n } from './header.view.js';
import { showToast } from './toast.js';

function renderMultiOpponentMenu(allPlayers) {
  const summaryEl = document.getElementById('f-player-summary');
  const toggleBtn = document.getElementById('btn-f-player-toggle');
  const menuEl = document.getElementById('f-player-menu');
  const selected = getSelectedOpponents();
  const selectedLow = new Set(selected.map(p => p.toLowerCase()));

  if (summaryEl) {
    if (!selected.length) {
      summaryEl.textContent = tr(`Todos os oponentes (${allPlayers.length})`, `All opponents (${allPlayers.length})`);
    } else if (selected.length === 1) {
      summaryEl.textContent = selected[0];
    } else if (selected.length === 2) {
      summaryEl.textContent = `${selected[0]} + ${selected[1]}`;
    } else {
      summaryEl.textContent = tr(`${selected[0]} + ${selected.length - 1} oponentes`, `${selected[0]} + ${selected.length - 1} opponents`);
    }
  }
  if (toggleBtn) {
    toggleBtn.setAttribute('aria-expanded', state.playerMenuOpen ? 'true' : 'false');
    toggleBtn.classList.toggle('bg-[#F1D27A]', selected.length > 0);
    toggleBtn.classList.toggle('bg-[#FCF8F0]', selected.length === 0);
  }
  if (!menuEl) return;
  menuEl.classList.toggle('hidden', !state.playerMenuOpen);
  if (!state.playerMenuOpen) return;

  const q = String(state.playerMenuSearch || '').trim().toLowerCase();
  const filteredPlayers = q
    ? allPlayers.filter(p => p.player.toLowerCase().includes(q))
    : allPlayers;

  menuEl.innerHTML = `
    <div class="space-y-1.5">
      <div class="flex items-center justify-between gap-2 pb-1 border-b border-[#DCCBAE]">
        <span class="text-[10px] font-black uppercase tracking-wider text-muted">
          ${esc(selected.length > 1
            ? tr(`Jogos juntos (${selected.length} selecionados)`, `Games together (${selected.length} selected)`)
            : tr('Selecione 1 ou mais', 'Select 1 or more'))}
        </span>
        ${selected.length ? `
          <button type="button" data-clear-all-opps="1" class="text-[10px] font-black underline text-[#D7653A] cursor-pointer">
            ${esc(tr('Limpar', 'Clear'))}
          </button>
        ` : ''}
      </div>
      ${allPlayers.length >= 6 ? `
        <input id="f-player-search" type="search" value="${esc(state.playerMenuSearch || '')}"
          placeholder="${esc(tr('Filtrar oponente...', 'Filter opponent...'))}"
          class="w-full px-2 py-1 text-xs bg-[#FCF8F0]" />
      ` : ''}
      <div class="space-y-0.5 max-h-48 overflow-y-auto scroll-thin">
        ${filteredPlayers.length ? filteredPlayers.map(p => {
          const checked = selectedLow.has(p.player.toLowerCase());
          return `
            <button type="button" role="option" aria-selected="${checked ? 'true' : 'false'}"
              data-toggle-opp-filter="${esc(p.player)}"
              class="w-full px-2 py-1.5 rounded-lg text-left text-xs font-extrabold flex items-center justify-between gap-2 cursor-pointer transition-colors ${checked ? 'bg-[#F1D27A] border border-[#4E3626]' : 'hover:bg-[#F3ECE0] border border-transparent'}">
              <span class="inline-flex items-center gap-2 min-w-0">
                <span class="w-4 h-4 rounded border-[1.5px] border-[#4E3626] inline-flex items-center justify-center text-[10px] font-black shrink-0 ${checked ? 'bg-[#4E3626] text-[#F1D27A]' : 'bg-[#FCF8F0]'}">${checked ? '✓' : ''}</span>
                <span class="truncate">${esc(p.player)}</span>
              </span>
              <span class="text-[10px] font-bold text-muted tabular-nums shrink-0">(${p.games})</span>
            </button>
          `;
        }).join('') : `
          <div class="px-2 py-2 text-[11px] font-semibold text-muted text-center">${esc(tr('Nenhum oponente encontrado.', 'No opponent found.'))}</div>
        `}
      </div>
    </div>
  `;
}

export function initFilterSelects() {
  const matches = getMatches();
  const hasDec = matches.some(x => x.monthIdx === 11);
  const visibleCount = hasDec ? 12 : 11;
  const monthEl = document.getElementById('f-month');
  if (monthEl) {
    monthEl.innerHTML = `<option value="all">${tr(`Todos os meses (Jan–${hasDec ? 'Dez' : 'Nov'})`, `All months (Jan–${hasDec ? 'Dec' : 'Nov'})`)}</option>` +
      Array.from({ length: visibleCount }, (_, i) => {
        const cnt = matches.filter(x => x.monthIdx === i).length;
        return `<option value="${i}">${esc(monthName(i))} (${cnt})</option>`;
      }).join('');
  }

  const allDecks = groupDecks(matches).sort((a, b) => b.games - a.games);
  const deckEl = document.getElementById('f-deck');
  if (deckEl) {
    deckEl.innerHTML = `<option value="all">${tr(`Todos os decks (${allDecks.length})`, `All decks (${allDecks.length})`)}</option>` +
      allDecks.map(d => `<option value="${esc(d.deck)}">${esc(deckDisplayName(d.deck))} (${d.games})</option>`).join('');
  }

  const allPlayers = groupPlayers(matches).sort((a, b) => b.games - a.games);
  renderMultiOpponentMenu(allPlayers);
}

export function syncFilterControls() {
  syncHeaderAndI18n();
  const matches = getMatches();
  const mEl = document.getElementById('f-month');
  const dEl = document.getElementById('f-deck');
  if (mEl) mEl.value = state.month;
  if (dEl) dEl.value = state.deck;
  const allPlayers = groupPlayers(matches).sort((a, b) => b.games - a.games);
  renderMultiOpponentMenu(allPlayers);
  const qs = document.getElementById('quick-search');
  if (qs && qs.value !== state.quickSearch) qs.value = state.quickSearch;

  document.querySelectorAll('.pod-pill').forEach(btn => {
    btn.classList.toggle('nb-pill-active', btn.dataset.pod === state.pod);
  });
  document.querySelectorAll('.origin-pill').forEach(btn => {
    btn.classList.toggle('nb-pill-active', btn.dataset.origin === state.origin);
  });
  document.querySelectorAll('nav [data-tab]').forEach(btn => {
    const active = btn.dataset.tab === state.tab;
    btn.setAttribute('aria-selected', active ? 'true' : 'false');
    if (btn.dataset.tab === 'report') {
      btn.classList.toggle('nb-btn-black', active);
      btn.classList.toggle('nb-btn-yellow', !active);
    } else {
      btn.classList.toggle('nb-btn-yellow', active);
    }
  });

  const favBtn = document.getElementById('btn-toggle-fav-filter');
  const favCount = document.getElementById('fav-count-badge');
  const profileDecks = new Set([...matches.map(m => m.deck), ...getRegisteredDecks(state.format)]);
  const favInProfile = Array.from(favoriteDecks).filter(d => profileDecks.has(d)).length;
  if (favCount) favCount.textContent = `(${favInProfile})`;
  if (favBtn) {
    favBtn.classList.toggle('bg-[#F1D27A]', state.onlyFavorites);
    favBtn.classList.toggle('bg-[#F3ECE0]', !state.onlyFavorites);
    favBtn.classList.toggle('shadow-[2px_2px_0_#4E3626]', state.onlyFavorites);
  }

  const chips = [];
  if (state.onlyFavorites) chips.push({ key: 'onlyFavorites', label: tr(`★ Apenas Favoritos (${favInProfile})`, `★ Favorites Only (${favInProfile})`) });
  if (state.quickSearch.trim()) chips.push({ key: 'quickSearch', label: tr(`Busca: "${state.quickSearch.trim()}"`, `Search: "${state.quickSearch.trim()}"`) });
  if (state.month !== 'all') chips.push({ key: 'month', label: `${tr('Mês', 'Month')}: ${monthName(Number(state.month))}` });
  if (state.deck !== 'all') chips.push({ key: 'deck', label: `Deck: ${deckDisplayName(state.deck)}` });
  const selectedOpps = getSelectedOpponents();
  selectedOpps.forEach(opp => {
    chips.push({ key: 'opp', value: opp, label: `${tr('Oponente', 'Opponent')}: ${opp}` });
  });
  if (state.pod !== 'all') chips.push({ key: 'pod', label: `${tr('Mesa', 'Pod')}: ${state.pod === '2' ? '1v1' : state.pod + 'P'}` });
  if (state.origin !== 'all') chips.push({ key: 'origin', label: `${tr('Origem', 'Origin')}: ${state.origin === 'own' ? tr('Próprios', 'Own') : tr('Emprestados', 'Borrowed')}` });
  if (state.enemyCmdFilter) chips.push({ key: 'enemyCmdFilter', label: `${tr('Contra', 'Vs.')}: ${state.enemyCmdFilter}` });

  const drawer = document.getElementById('filters-drawer');
  if (drawer) drawer.classList.toggle('hidden', !state.showFilters && chips.length === 0);

  const bar = document.getElementById('active-filters-bar');
  const container = document.getElementById('active-filter-chips');
  if (bar && container) {
    if (chips.length) {
      bar.classList.remove('hidden');
      container.innerHTML = `<span class="font-extrabold">${tr('Filtros ativos:', 'Active filters:')}</span>` +
        chips.map(c => c.key === 'opp'
          ? `
            <button data-clear-opp-filter="${esc(c.value)}" class="inline-flex items-center gap-1 px-2 py-0.5 rounded-md badge-pop-yellow cursor-pointer hover:opacity-85">
              <span>${esc(c.label)}</span><span aria-hidden="true">×</span>
            </button>
          `
          : `
            <button data-clear-filter="${esc(c.key)}" class="inline-flex items-center gap-1 px-2 py-0.5 rounded-md badge-pop-yellow cursor-pointer hover:opacity-85">
              <span>${esc(c.label)}</span><span aria-hidden="true">×</span>
            </button>
          `).join('');
    } else {
      bar.classList.add('hidden');
      container.innerHTML = '';
    }
  }
}

export function resetAllFilters(render) {
  state.month = 'all';
  state.deck = 'all';
  setSelectedOpponents([]);
  state.playerMenuOpen = false;
  state.playerMenuSearch = '';
  state.pod = 'all';
  state.origin = 'all';
  state.onlyFavorites = false;
  state.quickSearch = '';
  state.enemyCmdFilter = '';
  state.histSearch = '';
  state.histRes = 'all';
  state.deckSearch = '';
  state.deckFolderFilter = 'all';
  state.deckBracketFilter = 'all';
  state.oppSearch = '';
  render();
}

export function bindFilterInputs(render) {
  document.getElementById('f-month')?.addEventListener('change', e => { state.month = e.target.value; render(); });
  document.getElementById('f-deck')?.addEventListener('change', e => { state.deck = e.target.value; render(); });
  document.getElementById('f-player-picker')?.addEventListener('input', e => {
    if (e.target && e.target.id === 'f-player-search') {
      state.playerMenuSearch = e.target.value;
      render('f-player-search');
    }
  });
  document.getElementById('btn-reset-filters')?.addEventListener('click', () => resetAllFilters(render));
}

export function handleFilterClick(e, { render }) {
  // Multi-opponent picker toggle & item selection
  if (e.target.closest('#btn-f-player-toggle')) {
    state.playerMenuOpen = !state.playerMenuOpen;
    if (!state.playerMenuOpen) state.playerMenuSearch = '';
    render();
    return true;
  }

  const toggleOppBtn = e.target.closest('[data-toggle-opp-filter]');
  if (toggleOppBtn) {
    const opp = toggleOppBtn.dataset.toggleOppFilter;
    toggleSelectedOpponent(opp);
    render();
    return true;
  }

  if (e.target.closest('[data-clear-all-opps]')) {
    setSelectedOpponents([]);
    render();
    return true;
  }

  const clearOppChip = e.target.closest('[data-clear-opp-filter]');
  if (clearOppChip) {
    toggleSelectedOpponent(clearOppChip.dataset.clearOppFilter);
    render();
    return true;
  }

  // Close opponent dropdown if user clicks anywhere outside it
  if (state.playerMenuOpen && !e.target.closest('#f-player-picker')) {
    state.playerMenuOpen = false;
    state.playerMenuSearch = '';
    syncFilterControls();
  }

  // Favorite star toggle MUST be handled before card/row navigation
  const toggleFav = e.target.closest('[data-toggle-fav]');
  if (toggleFav) {
    const dk = toggleFav.dataset.toggleFav;
    const added = toggleFavoriteDeck(dk);
    showToast(added
      ? tr(`★ ${deckDisplayName(dk)} adicionado aos favoritos!`, `★ ${deckDisplayName(dk)} added to favorites!`)
      : tr(`${deckDisplayName(dk)} removido dos favoritos.`, `${deckDisplayName(dk)} removed from favorites.`));
    render();
    return true;
  }

  if (e.target.closest('#btn-toggle-fav-filter') || e.target.closest('[data-toggle-fav-filter]')) {
    state.onlyFavorites = !state.onlyFavorites;
    render();
    return true;
  }

  if (e.target.closest('#btn-toggle-filters')) {
    state.showFilters = !state.showFilters;
    render();
    return true;
  }

  if (e.target.id === 'btn-empty-reset') {
    resetAllFilters(render);
    return true;
  }

  const podPill = e.target.closest('.pod-pill');
  if (podPill) { state.pod = podPill.dataset.pod; render(); return true; }

  const originPill = e.target.closest('.origin-pill');
  if (originPill) { state.origin = originPill.dataset.origin; render(); return true; }

  const clearChip = e.target.closest('[data-clear-filter]');
  if (clearChip) {
    const k = clearChip.dataset.clearFilter;
    if (k === 'enemyCmdFilter' || k === 'quickSearch') state[k] = '';
    else if (k === 'onlyFavorites') state.onlyFavorites = false;
    else if (k === 'player') setSelectedOpponents([]);
    else state[k] = 'all';
    render();
    return true;
  }

  return false;
}
