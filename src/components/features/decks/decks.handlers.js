import { state, createEmptyDecklistFilters } from '../../../lib/state/store.js';
import { tr } from '../../../services/i18n.service.js';
import { getFilteredMatches } from '../../../lib/data/matches.repository.js';
import { MANA_ORDER } from '../../../lib/constants/mana-identity.data.js';
import {
  favoriteDecks,
  saveFavoriteDecks,
  deckStyles,
  saveDeckStyles,
  deckMeta,
  saveDeckMeta,
  registerDeck,
  unregisterDeck,
  getDeckCommanderInfo,
  getDeckColorIdentity,
  getEnemyCmdColorIdentity,
  deckDisplayName,
  pruneDeckMetaEntry
} from '../../../lib/decks/deck-style.service.js';
import { calcStats, calcTurnStats } from '../../../lib/stats/stats.utils.js';
import {
  daUiState,
  saveDeckAnalysisToMeta,
  clearSavedDeckAnalysis,
  selectDeckForAnalyzer
} from '../../../lib/deck-analysis/deck-analysis-meta.js';
import {
  getSavedDecklistText,
  saveDecklistText,
  getDeckCardsCacheEntry,
  setDeckCardsCacheEntry,
  addDeckCustomCategory,
  removeDeckCustomCategory,
  setDeckCardCategory,
  setDeckCardPrint,
  clearDeckCardPrint,
  getDeckCompanionName,
  setDeckCompanionName
} from '../../../services/decklist-storage.service.js';
import {
  parseDecklistText,
  appendCardToDecklistSection,
  removeCardFromDecklistZone
} from '../../../lib/deck-analysis/decklist-parser.js';
import {
  fetchDeckCardsFromScryfall,
  fetchCardPrintsFromScryfall,
  loadDeckCardsForPage
} from '../../../services/scryfall-collection.service.js';
import { analyzeResolvedDeck } from '../../../lib/deck-analysis/deck-scoring.js';
import { todayIso, sanitizeDeckUrl } from '../../../lib/utils/formatters.js';
import { showToast } from '../../ui/toast.js';

async function runDeckXrayAnalysis(deckKey, render, { fromSaved = false } = {}) {
  const cleanKey = String(deckKey || '').trim();
  if (!cleanKey) return;
  const rawText = fromSaved
    ? (getSavedDecklistText(cleanKey) || state.deckXrayDecklistDraft || '')
    : (document.getElementById('deck-xray-decklist-input')?.value ?? state.deckXrayDecklistDraft ?? '');
  state.deckXrayDecklistDraft = rawText;

  const entries = parseDecklistText(rawText);
  if (!entries.length) {
    state.deckXrayError = tr('Cole uma decklist válida (ex.: "1 Sol Ring") antes de salvar.', 'Paste a valid decklist (e.g. "1 Sol Ring") before saving.');
    render();
    return;
  }

  state.deckXrayAnalyzing = true;
  state.deckXrayError = '';
  render();

  try {
    const { cards, notFound } = await fetchDeckCardsFromScryfall(entries, { deckKey: cleanKey });
    if (!cards.length) {
      state.deckXrayAnalyzing = false;
      state.deckXrayError = tr('Nenhuma carta encontrada no Scryfall. Verifique o formato da lista.', 'No cards matched on Scryfall. Check your decklist format.');
      render();
      return;
    }

    const dm = getFilteredMatches().filter(m => m.deck === cleanKey);
    const st = calcStats(dm);
    const p4 = calcStats(dm.filter(m => m.pod >= 4));
    const ts = calcTurnStats(dm);
    const deckMatchStats = dm.length
      ? { games: st.total, wr: st.wr, p4, avgWinTurns: ts.winAvg }
      : null;

    const analysis = analyzeResolvedDeck(cards, { deckMatchStats, notFound });
    saveDecklistText(cleanKey, rawText);
    saveDeckAnalysisToMeta(cleanKey, analysis);
    setDeckCardsCacheEntry(cleanKey, rawText, cards, notFound);

    if (daUiState.selectedDeckKey === cleanKey) {
      daUiState.rawText = rawText;
      daUiState.analysis = analysis;
      daUiState.showEditor = false;
      daUiState.goldfish = null;
    }

    state.deckXrayAnalyzing = false;
    state.showDeckXrayAnalyzer = false;
    state.deckXrayError = '';
    render();
    showToast(tr(
      `Decklist salva (${analysis.totalCards} cartas carregadas do Scryfall)!`,
      `Decklist saved (${analysis.totalCards} cards loaded from Scryfall)!`
    ));
  } catch (_) {
    state.deckXrayAnalyzing = false;
    state.deckXrayError = tr('Não foi possível consultar o Scryfall agora. Verifique sua conexão.', 'Could not reach Scryfall right now. Check your connection.');
    render();
  }
}

function blankNewDeckDraft() {
  return { name: '', cmd1: '', cmd2: '', partner: false, colors: [], colorsTouched: false, url: '', borrowed: false };
}

function syncNewDeckDraftFromDom() {
  if (!state.newDeckDraft) state.newDeckDraft = blankNewDeckDraft();
  const nEl = document.getElementById('new-deck-name');
  const c1El = document.getElementById('new-deck-cmd1');
  const c2El = document.getElementById('new-deck-cmd2');
  const uEl = document.getElementById('new-deck-url');
  const bEl = document.getElementById('new-deck-borrowed');
  if (nEl) state.newDeckDraft.name = nEl.value;
  if (c1El) state.newDeckDraft.cmd1 = c1El.value;
  if (c2El) state.newDeckDraft.cmd2 = c2El.value;
  if (uEl) state.newDeckDraft.url = uEl.value;
  if (bEl) state.newDeckDraft.borrowed = bEl.checked;
}

export function handleDecksClick(e, { render, onDataChange, scrollToSection }) {
  // Open "+ New Deck" from onboarding or empty state (switches to Decks tab if needed)
  if (e.target.closest('[data-open-new-deck]')) {
    state.tab = 'decks';
    state.showNewDeckForm = true;
    state.newDeckDraft = blankNewDeckDraft();
    render();
    return true;
  }

  if (e.target.closest('[data-toggle-new-deck]')) {
    state.showNewDeckForm = !state.showNewDeckForm;
    if (state.showNewDeckForm && !state.newDeckDraft) state.newDeckDraft = blankNewDeckDraft();
    render();
    return true;
  }

  if (e.target.closest('[data-close-new-deck]')) {
    state.showNewDeckForm = false;
    state.newDeckDraft = null;
    render();
    return true;
  }

  if (e.target.closest('[data-new-deck-partner]')) {
    syncNewDeckDraftFromDom();
    state.newDeckDraft.partner = !state.newDeckDraft.partner;
    render();
    return true;
  }

  const newColorBtn = e.target.closest('[data-new-deck-color]');
  if (newColorBtn) {
    syncNewDeckDraftFromDom();
    const code = newColorBtn.dataset.newDeckColor;
    const cur = new Set(state.newDeckDraft.colors || []);
    if (cur.has(code)) cur.delete(code);
    else cur.add(code);
    state.newDeckDraft.colors = MANA_ORDER.filter(c => cur.has(c));
    state.newDeckDraft.colorsTouched = true;
    render();
    return true;
  }

  if (e.target.id === 'btn-save-new-deck') {
    syncNewDeckDraftFromDom();
    const d = state.newDeckDraft;
    const rawName = (d.name || '').trim();
    if (!rawName) {
      showToast(tr('Informe o nome do deck.', 'Please enter the deck name.'), 'error');
      return true;
    }
    const rawUrl = (d.url || '').trim();
    const cleanUrl = sanitizeDeckUrl(rawUrl);
    if (rawUrl && !cleanUrl) {
      showToast(tr('Link inválido. Use um endereço como https://moxfield.com/...', 'Invalid URL. Use a link like https://moxfield.com/...'), 'error');
      return true;
    }

    const borrowed = Boolean(d.borrowed) || /\(emprestado\)/i.test(rawName);
    const baseName = rawName.replace(/\s*\((?:emprestado|borrowed)\)/gi, '').trim();
    const deckKey = borrowed ? `${baseName} (emprestado)` : baseName;

    const cmd1 = (d.cmd1 || '').trim();
    const partner = Boolean(d.partner);
    const cmd2 = partner ? (d.cmd2 || '').trim() : '';

    // Resolve colors: user-picked OR auto-detected from commander / deck name
    let colors = MANA_ORDER.filter(c => (d.colors || []).includes(c));
    if (!d.colorsTouched && !colors.length) {
      const merged = new Set();
      const c1 = getEnemyCmdColorIdentity(cmd1 || baseName);
      if (Array.isArray(c1)) c1.forEach(x => merged.add(x));
      if (partner && cmd2) {
        const c2 = getEnemyCmdColorIdentity(cmd2);
        if (Array.isArray(c2)) c2.forEach(x => merged.add(x));
      }
      colors = MANA_ORDER.filter(c => merged.has(c));
    }

    registerDeck(deckKey, state.format);

    const nextMeta = { ...(deckMeta[deckKey] || {}), customName: baseName };
    if (cmd1 || partner) {
      nextMeta.cmdCustom = true;
      nextMeta.partner = partner;
      nextMeta.cmd1 = cmd1 || baseName;
      nextMeta.cmd2 = cmd2;
    }
    if (d.colorsTouched || colors.length) {
      nextMeta.colorsCustom = true;
      nextMeta.colors = colors;
    }
    if (cleanUrl) nextMeta.url = cleanUrl;
    deckMeta[deckKey] = nextMeta;
    saveDeckMeta();

    state.selectedDeck = deckKey;
    state.deckMinGames = 0;
    state.showNewDeckForm = false;
    state.newDeckDraft = null;
    state.showDeckRenameEditor = false;
    state.showDeckCmdEditor = false;
    state.showDeckMetaEditor = false;
    onDataChange();
    showToast(tr(`Deck "${baseName}" adicionado à sua garagem!`, `Deck "${baseName}" added to your shelf!`));
    return true;
  }

  // Rename deck inline in Deck X-Ray
  if (e.target.closest('[data-toggle-deck-rename]')) {
    state.showDeckRenameEditor = !state.showDeckRenameEditor;
    render();
    return true;
  }

  const saveRenameBtn = e.target.closest('[data-save-deck-rename]');
  if (saveRenameBtn) {
    const dk = saveRenameBtn.dataset.saveDeckRename;
    const nextName = (document.getElementById('deck-rename-input')?.value || '').trim();
    if (!nextName) {
      showToast(tr('Informe um nome para o deck.', 'Please enter a deck name.'), 'error');
      return true;
    }
    deckMeta[dk] = { ...(deckMeta[dk] || {}), customName: nextName };
    saveDeckMeta();
    state.showDeckRenameEditor = false;
    onDataChange();
    showToast(tr(`Deck renomeado para "${nextName}"!`, `Deck renamed to "${nextName}"!`));
    return true;
  }

  const resetRenameBtn = e.target.closest('[data-reset-deck-rename]');
  if (resetRenameBtn) {
    const dk = resetRenameBtn.dataset.resetDeckRename;
    if (deckMeta[dk]) {
      delete deckMeta[dk].customName;
      pruneDeckMetaEntry(dk);
      saveDeckMeta();
    }
    state.showDeckRenameEditor = false;
    onDataChange();
    showToast(tr('Nome padrão do deck restaurado.', 'Default deck name restored.'));
    return true;
  }

  // Quick action: "+ Log match with this deck" from Deck X-Ray
  const reportWithBtn = e.target.closest('[data-report-with-deck]');
  if (reportWithBtn) {
    const dk = reportWithBtn.dataset.reportWithDeck;
    const borrowed = /\(emprestado\)/i.test(dk);
    state.report.deck = dk.replace(/\s*\(emprestado\)/i, '').trim();
    state.report.borrowed = borrowed;
    state.tab = 'report';
    render();
    return true;
  }

  // Remove unused (0 games) registered deck
  const remDeckBtn = e.target.closest('[data-remove-registered-deck]');
  if (remDeckBtn) {
    const dk = remDeckBtn.dataset.removeRegisteredDeck;
    const disp = deckDisplayName(dk);
    if (unregisterDeck(dk, state.format)) {
      if (favoriteDecks.has(dk)) { favoriteDecks.delete(dk); saveFavoriteDecks(); }
      if (deckStyles[dk]) { delete deckStyles[dk]; saveDeckStyles(); }
      if (deckMeta[dk]) { delete deckMeta[dk]; saveDeckMeta(); }
      if (state.selectedDeck === dk) state.selectedDeck = null;
      onDataChange();
      showToast(tr(`Deck "${disp}" removido da garagem.`, `Deck "${disp}" removed from shelf.`));
    }
    return true;
  }

  // Back from Dedicated Deck Page -> Deck Garage
  if (e.target.closest('[data-close-deck-detail]')) {
    state.selectedDeck = null;
    state.deckDetailTab = 'summary';
    state.showDeckMetaEditor = false;
    state.showDeckCmdEditor = false;
    state.showDeckRenameEditor = false;
    state.showDeckXrayAnalyzer = false;
    state.decklistSearch = '';
    state.decklistFiltersOpen = false;
    state.decklistLegalityOpen = false;
    state.decklistFilters = createEmptyDecklistFilters();
    state.decklistAssignCard = '';
    state.decklistMenuCard = '';
    state.decklistPreviewCard = '';
    state.decklistArtPickerCard = '';
    state.decklistArtPickerLoading = false;
    state.decklistArtPickerError = '';
    render();
    return true;
  }

  // Switch sub-tabs inside Dedicated Deck Page (Summary | Decklist & Cards | Analysis & Goldfish)
  const subTabBtn = e.target.closest('[data-deck-subtab]');
  if (subTabBtn) {
    const nextTab = subTabBtn.dataset.deckSubtab || 'summary';
    state.deckDetailTab = nextTab;
    state.decklistAssignCard = '';
    state.decklistMenuCard = '';
    state.decklistPreviewCard = '';
    state.decklistArtPickerCard = '';
    if (nextTab === 'decklist' && state.selectedDeck) {
      const dk = state.selectedDeck;
      if (getSavedDecklistText(dk)) {
        loadDeckCardsForPage(dk).then(() => render());
      }
    } else if (nextTab === 'analysis' && state.selectedDeck) {
      selectDeckForAnalyzer(state.selectedDeck);
    }
    render();
    return true;
  }

  const dlViewBtn = e.target.closest('[data-dl-view]');
  if (dlViewBtn) {
    state.decklistViewMode = dlViewBtn.dataset.dlView === 'text' ? 'text' : 'visual';
    render();
    return true;
  }

  const dlGroupBtn = e.target.closest('[data-dl-group]');
  if (dlGroupBtn) {
    state.decklistGroupBy = dlGroupBtn.dataset.dlGroup || 'type';
    render();
    return true;
  }

  const dlReloadBtn = e.target.closest('[data-dl-reload]');
  if (dlReloadBtn) {
    const dk = dlReloadBtn.dataset.dlReload || state.selectedDeck || '';
    if (dk) {
      loadDeckCardsForPage(dk, { force: true }).then(() => render());
      render();
    }
    return true;
  }

  if (e.target.closest('[data-dl-toggle-legality]')) {
    state.decklistLegalityOpen = !state.decklistLegalityOpen;
    render();
    return true;
  }

  if (e.target.closest('[data-dl-filter-illegal]')) {
    if (!state.decklistFilters || typeof state.decklistFilters !== 'object') {
      state.decklistFilters = createEmptyDecklistFilters();
    }
    const cur = Array.isArray(state.decklistFilters.legality) ? state.decklistFilters.legality : [];
    state.decklistFilters.legality = cur.includes('illegal') ? [] : ['illegal'];
    render();
    return true;
  }

  const toggleCompBtn = e.target.closest('[data-dl-toggle-companion]');
  if (toggleCompBtn) {
    const dk = toggleCompBtn.dataset.deckKey || state.selectedDeck || '';
    const cname = toggleCompBtn.dataset.dlToggleCompanion || '';
    if (dk && cname) {
      const curComp = getDeckCompanionName(dk);
      const cache = getDeckCardsCacheEntry(dk);
      const liveCard = (cache && Array.isArray(cache.cards))
        ? cache.cards.find(c => String(c.name || '').toLowerCase() === cname.toLowerCase())
        : null;
      const isAlready = (curComp && curComp.toLowerCase() === cname.toLowerCase()) || (!curComp && Boolean(liveCard?.isCompanion));
      setDeckCompanionName(dk, isAlready ? '' : cname);
      state.decklistMenuCard = '';
      render();
      showToast(isAlready
        ? tr(`"${cname}" removido do slot de Companion.`, `"${cname}" removed from Companion slot.`)
        : tr(`"${cname}" definido como Companion (carta 101)!`, `"${cname}" set as Companion (card #101)!`));
    }
    return true;
  }

  const addWishlistBtn = e.target.closest('#btn-dl-add-wishlist');
  if (addWishlistBtn) {
    const dk = addWishlistBtn.dataset.deckKey || state.selectedDeck || '';
    const inp = document.getElementById('dl-wishlist-input');
    const val = (inp ? inp.value : '').trim();
    if (!val) {
      showToast(tr('Digite o nome da carta para adicionar à Wishlist.', 'Enter a card name to add to Wishlist.'), 'error');
      return true;
    }
    if (dk) {
      const nextRaw = appendCardToDecklistSection(getSavedDecklistText(dk), 'Wishlist', val);
      saveDecklistText(dk, nextRaw);
      state.deckXrayDecklistDraft = nextRaw;
      loadDeckCardsForPage(dk, { force: true }).then(() => render());
      render();
      showToast(tr(`"${val}" adicionada à Wishlist!`, `"${val}" added to Wishlist!`));
    }
    return true;
  }

  const addSideboardBtn = e.target.closest('#btn-dl-add-sideboard');
  if (addSideboardBtn) {
    const dk = addSideboardBtn.dataset.deckKey || state.selectedDeck || '';
    const inp = document.getElementById('dl-sideboard-input');
    const val = (inp ? inp.value : '').trim();
    if (!val) {
      showToast(tr('Digite o nome da carta para adicionar ao Sideboard (ex.: "2 Negate").', 'Enter a card name to add to Sideboard (e.g. "2 Negate").'), 'error');
      return true;
    }
    if (dk) {
      const nextRaw = appendCardToDecklistSection(getSavedDecklistText(dk), 'Sideboard', val);
      saveDecklistText(dk, nextRaw);
      state.deckXrayDecklistDraft = nextRaw;
      loadDeckCardsForPage(dk, { force: true }).then(() => render());
      render();
      showToast(tr(`"${val}" adicionada ao Sideboard!`, `"${val}" added to Sideboard!`));
    }
    return true;
  }

  const removeZoneBtn = e.target.closest('[data-dl-remove-zone][data-card-name]');
  if (removeZoneBtn) {
    const dk = removeZoneBtn.dataset.deckKey || state.selectedDeck || '';
    const zone = removeZoneBtn.dataset.dlRemoveZone || '';
    const cname = removeZoneBtn.dataset.cardName || '';
    if (dk && zone && cname) {
      const nextRaw = removeCardFromDecklistZone(getSavedDecklistText(dk), zone, cname);
      saveDecklistText(dk, nextRaw);
      state.deckXrayDecklistDraft = nextRaw;
      loadDeckCardsForPage(dk, { force: true }).then(() => render());
      render();
      showToast(zone === 'sideboard'
        ? tr(`"${cname}" removida do Sideboard.`, `"${cname}" removed from Sideboard.`)
        : tr(`"${cname}" removida da Wishlist.`, `"${cname}" removed from Wishlist.`));
    }
    return true;
  }

  const promoteWishBtn = e.target.closest('[data-dl-promote-wishlist]');
  if (promoteWishBtn) {
    const dk = promoteWishBtn.dataset.deckKey || state.selectedDeck || '';
    const cname = promoteWishBtn.dataset.dlPromoteWishlist || '';
    if (dk && cname) {
      const removed = removeCardFromDecklistZone(getSavedDecklistText(dk), 'wishlist', cname);
      const nextRaw = appendCardToDecklistSection(removed, 'Deck', `1 ${cname}`);
      saveDecklistText(dk, nextRaw);
      state.deckXrayDecklistDraft = nextRaw;
      loadDeckCardsForPage(dk, { force: true }).then(() => render());
      render();
      showToast(tr(`"${cname}" movida da Wishlist para o Deck principal!`, `"${cname}" moved from Wishlist to Main Deck!`));
    }
    return true;
  }

  if (e.target.closest('#btn-dl-toggle-filters')) {
    state.decklistFiltersOpen = !state.decklistFiltersOpen;
    render();
    return true;
  }

  const dlFilterBtn = e.target.closest('[data-dl-filter-axis][data-dl-filter-val]');
  if (dlFilterBtn) {
    const axis = dlFilterBtn.dataset.dlFilterAxis || '';
    const val = dlFilterBtn.dataset.dlFilterVal || '';
    if (!state.decklistFilters || typeof state.decklistFilters !== 'object') {
      state.decklistFilters = createEmptyDecklistFilters();
    }
    if (axis && val && Array.isArray(state.decklistFilters[axis])) {
      const cur = state.decklistFilters[axis];
      const idx = cur.indexOf(val);
      if (idx >= 0) cur.splice(idx, 1);
      else cur.push(val);
      render();
    }
    return true;
  }

  if (e.target.closest('[data-dl-clear-filters]')) {
    state.decklistFilters = createEmptyDecklistFilters();
    state.decklistSearch = '';
    render();
    return true;
  }

  if (e.target.closest('[data-dl-clear-search]')) {
    state.decklistSearch = '';
    render();
    return true;
  }

  // Custom Card Categories CRUD
  const addCatBtn = e.target.closest('#btn-dl-add-cat');
  if (addCatBtn) {
    const dk = addCatBtn.dataset.deckKey || state.selectedDeck || '';
    const inp = document.getElementById('dl-new-cat-input');
    const val = (inp ? inp.value : '').trim();
    if (!val) {
      showToast(tr('Digite um nome para a categoria.', 'Enter a category name.'), 'error');
      return true;
    }
    if (dk && addDeckCustomCategory(dk, val)) {
      render();
      showToast(tr(`Categoria "${val}" criada!`, `Category "${val}" created!`));
    }
    return true;
  }

  const delCatBtn = e.target.closest('[data-dl-del-cat]');
  if (delCatBtn) {
    const dk = delCatBtn.dataset.deckKey || state.selectedDeck || '';
    const cat = delCatBtn.dataset.dlDelCat || '';
    if (dk && cat && removeDeckCustomCategory(dk, cat)) {
      if (state.decklistFilters && Array.isArray(state.decklistFilters.customCats)) {
        state.decklistFilters.customCats = state.decklistFilters.customCats.filter(c => c !== cat);
      }
      render();
      showToast(tr(`Categoria "${cat}" removida.`, `Category "${cat}" removed.`));
    }
    return true;
  }

  const assignCardBtn = e.target.closest('[data-dl-assign-card]');
  if (assignCardBtn) {
    const cname = assignCardBtn.dataset.dlAssignCard || '';
    state.decklistMenuCard = '';
    state.decklistAssignCard = (state.decklistAssignCard === cname) ? '' : cname;
    render();
    return true;
  }

  const cardMenuBtn = e.target.closest('[data-dl-card-menu]');
  if (cardMenuBtn) {
    const cname = cardMenuBtn.dataset.dlCardMenu || '';
    state.decklistMenuCard = (state.decklistMenuCard === cname) ? '' : cname;
    render();
    return true;
  }

  const openArtBtn = e.target.closest('[data-dl-open-art]');
  if (openArtBtn) {
    const cname = openArtBtn.dataset.dlOpenArt || '';
    const dk = state.selectedDeck || '';
    if (!cname) return true;
    state.decklistMenuCard = '';
    state.decklistPreviewCard = '';
    state.decklistArtPickerCard = cname;
    state.decklistArtPickerLoading = true;
    state.decklistArtPickerError = '';
    state.decklistArtPickerPrints = [];
    render();

    const cache = dk ? getDeckCardsCacheEntry(dk) : null;
    const cardObj = (cache && Array.isArray(cache.cards))
      ? cache.cards.find(c => String(c.name || '').toLowerCase() === cname.toLowerCase())
      : null;

    fetchCardPrintsFromScryfall(cname, cardObj?.printsSearchUri || '')
      .then(prints => {
        if (state.decklistArtPickerCard !== cname) return;
        state.decklistArtPickerPrints = prints;
        state.decklistArtPickerLoading = false;
        render();
      })
      .catch(() => {
        if (state.decklistArtPickerCard !== cname) return;
        state.decklistArtPickerLoading = false;
        state.decklistArtPickerError = tr(
          'Não foi possível carregar as artes no Scryfall agora.',
          'Could not load printings from Scryfall right now.'
        );
        render();
      });
    return true;
  }

  const pickArtBtn = e.target.closest('[data-dl-pick-art]');
  if (pickArtBtn) {
    const cname = pickArtBtn.dataset.dlPickArt || '';
    const idx = parseInt(pickArtBtn.dataset.artIdx || '-1', 10);
    const dk = state.selectedDeck || '';
    const print = (idx >= 0 && Array.isArray(state.decklistArtPickerPrints)) ? state.decklistArtPickerPrints[idx] : null;
    if (dk && cname && print && setDeckCardPrint(dk, cname, print)) {
      state.decklistArtPickerCard = '';
      state.decklistArtPickerLoading = false;
      state.decklistArtPickerError = '';
      render();
      showToast(tr(
        `Arte de "${cname}" atualizada (${print.set.toUpperCase()} #${print.collectorNumber})!`,
        `Art for "${cname}" updated (${print.set.toUpperCase()} #${print.collectorNumber})!`
      ));
    }
    return true;
  }

  const resetArtBtn = e.target.closest('[data-dl-reset-art]');
  if (resetArtBtn) {
    const cname = resetArtBtn.dataset.dlResetArt || '';
    const dk = state.selectedDeck || '';
    if (dk && cname && clearDeckCardPrint(dk, cname)) {
      state.decklistArtPickerCard = '';
      state.decklistArtPickerLoading = false;
      state.decklistArtPickerError = '';
      loadDeckCardsForPage(dk, { force: true }).then(() => render());
      render();
      showToast(tr(`Arte padrão restaurada para "${cname}".`, `Default art restored for "${cname}".`));
    }
    return true;
  }

  const closeArtBtn = e.target.closest('[data-dl-close-art]');
  if (closeArtBtn && (closeArtBtn.dataset.dlCloseArt !== 'backdrop' || e.target === closeArtBtn)) {
    state.decklistArtPickerCard = '';
    state.decklistArtPickerLoading = false;
    state.decklistArtPickerError = '';
    render();
    return true;
  }

  if (e.target.closest('[data-dl-close-assign]')) {
    state.decklistAssignCard = '';
    render();
    return true;
  }

  const setCardCatBtn = e.target.closest('[data-dl-set-card-cat]');
  if (setCardCatBtn) {
    const cname = setCardCatBtn.dataset.dlSetCardCat || '';
    const catVal = setCardCatBtn.dataset.catVal || '';
    const dk = state.selectedDeck || '';
    if (dk && cname && setDeckCardCategory(dk, cname, catVal)) {
      state.decklistAssignCard = '';
      render();
      showToast(catVal
        ? tr(`"${cname}" movida para "${catVal}"!`, `"${cname}" moved to "${catVal}"!`)
        : tr(`"${cname}" voltou para categoria automática.`, `"${cname}" reset to auto category.`));
    }
    return true;
  }

  const createAssignBtn = e.target.closest('[data-dl-create-and-assign]');
  if (createAssignBtn) {
    const cname = createAssignBtn.dataset.dlCreateAndAssign || '';
    const dk = state.selectedDeck || '';
    const inp = createAssignBtn.parentElement?.querySelector('[data-dl-inline-cat-input]');
    const newCat = (inp ? inp.value : '').trim();
    if (!newCat) {
      showToast(tr('Digite o nome da nova categoria.', 'Type a new category name.'), 'error');
      return true;
    }
    if (dk && cname && setDeckCardCategory(dk, cname, newCat)) {
      state.decklistAssignCard = '';
      render();
      showToast(tr(`Categoria "${newCat}" criada e aplicada a "${cname}"!`, `Category "${newCat}" created & assigned to "${cname}"!`));
    }
    return true;
  }

  const previewCardBtn = e.target.closest('[data-dl-preview-card]');
  if (previewCardBtn) {
    state.decklistMenuCard = '';
    state.decklistPreviewCard = previewCardBtn.dataset.dlPreviewCard || '';
    render();
    return true;
  }

  const closePreviewBtn = e.target.closest('[data-dl-close-preview]');
  if (closePreviewBtn && (closePreviewBtn.dataset.dlClosePreview !== 'backdrop' || e.target === closePreviewBtn)) {
    state.decklistPreviewCard = '';
    render();
    return true;
  }

  const reanalyzeFullBtn = e.target.closest('[data-deck-reanalyze-full]');
  if (reanalyzeFullBtn) {
    const dk = reanalyzeFullBtn.dataset.deckReanalyzeFull || state.selectedDeck || '';
    runDeckXrayAnalysis(dk, render, { fromSaved: true });
    return true;
  }

  const jumpDeck = e.target.closest('[data-jump-deck]');
  if (jumpDeck) {
    state.selectedDeck = jumpDeck.dataset.jumpDeck;
    state.deckDetailTab = 'summary';
    state.showDeckMetaEditor = false;
    state.showDeckCmdEditor = false;
    state.showDeckRenameEditor = false;
    state.showDeckXrayAnalyzer = false;
    state.decklistSearch = '';
    state.decklistFiltersOpen = false;
    state.decklistLegalityOpen = false;
    state.decklistFilters = createEmptyDecklistFilters();
    state.decklistAssignCard = '';
    state.decklistPreviewCard = '';
    state.deckXrayError = '';
    state.cmdDraft = null;
    state.deckMinGames = 0;
    state.tab = 'decks';
    render();
    return true;
  }

  // Clickable 4-pillar power score breakdown toggle (shared between Deck X-Ray & Coach)
  const dpPillarBtn = e.target.closest('[data-dp-toggle-pillar]');
  if (dpPillarBtn) {
    const key = dpPillarBtn.dataset.dpTogglePillar || '';
    state.expandedPowerPillar = (state.expandedPowerPillar === key) ? '' : key;
    render();
    return true;
  }

  const toggleXrayAnalyzerBtn = e.target.closest('[data-deck-toggle-analyzer]');
  if (toggleXrayAnalyzerBtn) {
    const dk = toggleXrayAnalyzerBtn.dataset.deckToggleAnalyzer || state.selectedDeck || '';
    state.showDeckXrayAnalyzer = !state.showDeckXrayAnalyzer;
    state.deckXrayError = '';
    if (state.showDeckXrayAnalyzer && dk) {
      state.deckXrayDecklistDraft = getSavedDecklistText(dk) || '';
    }
    render();
    return true;
  }

  const runXrayBtn = e.target.closest('#btn-deck-xray-run-analysis');
  if (runXrayBtn) {
    const dk = runXrayBtn.dataset.deckKey || state.selectedDeck || '';
    runDeckXrayAnalysis(dk, render);
    return true;
  }

  const clearAnalysisBtn = e.target.closest('[data-deck-clear-analysis]');
  if (clearAnalysisBtn) {
    const dk = clearAnalysisBtn.dataset.deckClearAnalysis;
    if (dk && clearSavedDeckAnalysis(dk)) {
      state.showDeckXrayAnalyzer = false;
      render();
      showToast(tr('Análise da decklist removida deste deck.', 'Decklist analysis removed from this deck.'));
    }
    return true;
  }

  const openCoachAnalyzerBtn = e.target.closest('[data-deck-open-coach-analyzer]');
  if (openCoachAnalyzerBtn) {
    const dk = openCoachAnalyzerBtn.dataset.deckOpenCoachAnalyzer || state.selectedDeck || '';
    if (dk) {
      selectDeckForAnalyzer(dk);
      state.selectedDeck = dk;
      state.tab = 'decks';
      state.deckDetailTab = 'analysis';
      render();
    }
    return true;
  }

  const filterDeck = e.target.closest('[data-filter-deck]');
  if (filterDeck) { state.deck = filterDeck.dataset.filterDeck; render(); return true; }

  if (e.target.closest('[data-toggle-customizer]')) {
    state.showDeckCustomizer = !state.showDeckCustomizer;
    render();
    return true;
  }

  const toggleCmdBtn = e.target.closest('[data-toggle-cmd-editor]');
  if (toggleCmdBtn) {
    const dk = toggleCmdBtn.dataset.toggleCmdEditor;
    if (state.showDeckCmdEditor) {
      state.showDeckCmdEditor = false;
      state.cmdDraft = null;
    } else {
      const info = getDeckCommanderInfo(dk);
      const cols = getDeckColorIdentity(dk);
      state.showDeckCmdEditor = true;
      state.cmdDraft = { deck: dk, partner: info.partner, cmd1: info.cmd1, cmd2: info.cmd2, colors: cols.slice() };
    }
    render();
    return true;
  }

  const toggleCmdColorBtn = e.target.closest('[data-toggle-cmd-color]');
  if (toggleCmdColorBtn && state.cmdDraft) {
    const code = toggleCmdColorBtn.dataset.toggleCmdColor;
    state.cmdDraft.cmd1 = document.getElementById('deck-cmd-1')?.value ?? state.cmdDraft.cmd1;
    const inp2 = document.getElementById('deck-cmd-2');
    if (inp2) state.cmdDraft.cmd2 = inp2.value;
    const cur = new Set(state.cmdDraft.colors || []);
    if (cur.has(code)) cur.delete(code);
    else cur.add(code);
    state.cmdDraft.colors = MANA_ORDER.filter(c => cur.has(c));
    render();
    return true;
  }

  if (e.target.closest('[data-toggle-cmd-partner]')) {
    if (state.cmdDraft) {
      state.cmdDraft.cmd1 = document.getElementById('deck-cmd-1')?.value ?? state.cmdDraft.cmd1;
      const inp2 = document.getElementById('deck-cmd-2');
      if (inp2) state.cmdDraft.cmd2 = inp2.value;
      state.cmdDraft.partner = !state.cmdDraft.partner;
      render();
    }
    return true;
  }

  const saveCmdBtn = e.target.closest('[data-save-deck-cmd]');
  if (saveCmdBtn) {
    const dk = saveCmdBtn.dataset.saveDeckCmd;
    const partner = Boolean(state.cmdDraft && state.cmdDraft.partner);
    const cmd1 = (document.getElementById('deck-cmd-1')?.value || '').trim();
    const cmd2 = partner ? (document.getElementById('deck-cmd-2')?.value || '').trim() : '';
    if (!cmd1) {
      showToast(tr('Informe o nome do comandante.', 'Please enter the commander name.'), 'error');
      return true;
    }
    if (partner && !cmd2) {
      showToast(tr('Informe o nome do 2º comandante ou desligue a opção Partner.', 'Enter the 2nd commander name or turn off Partner.'), 'error');
      return true;
    }
    const colors = MANA_ORDER.filter(c => (state.cmdDraft?.colors || []).includes(c));
    deckMeta[dk] = { ...(deckMeta[dk] || {}), cmdCustom: true, partner, cmd1, cmd2, colorsCustom: true, colors };
    saveDeckMeta();
    state.showDeckCmdEditor = false;
    state.cmdDraft = null;
    onDataChange();
    showToast(partner ? tr('Comandantes Partner salvos!', 'Partner commanders saved!') : tr('Comandante atualizado!', 'Commander updated!'));
    return true;
  }

  const resetCmdBtn = e.target.closest('[data-reset-deck-cmd]');
  if (resetCmdBtn) {
    const dk = resetCmdBtn.dataset.resetDeckCmd;
    if (deckMeta[dk]) {
      delete deckMeta[dk].cmdCustom;
      delete deckMeta[dk].partner;
      delete deckMeta[dk].cmd1;
      delete deckMeta[dk].cmd2;
      delete deckMeta[dk].colorsCustom;
      delete deckMeta[dk].colors;
      pruneDeckMetaEntry(dk);
      saveDeckMeta();
    }
    state.showDeckCmdEditor = false;
    state.cmdDraft = null;
    onDataChange();
    showToast(tr('Comandante restaurado para o padrão.', 'Commander reset to default.'));
    return true;
  }

  if (e.target.closest('[data-toggle-deck-meta]')) {
    state.showDeckMetaEditor = !state.showDeckMetaEditor;
    render();
    return true;
  }

  if (e.target.closest('[data-deck-meta-today]')) {
    const inp = document.getElementById('deck-meta-date');
    if (inp) inp.value = todayIso();
    return true;
  }

  if (e.target.closest('[data-deck-meta-clear-date]')) {
    const inp = document.getElementById('deck-meta-date');
    if (inp) inp.value = '';
    return true;
  }

  const saveMetaBtn = e.target.closest('[data-save-deck-meta]');
  if (saveMetaBtn) {
    const dk = saveMetaBtn.dataset.saveDeckMeta;
    const rawUrl = (document.getElementById('deck-meta-url')?.value || '').trim();
    const url = sanitizeDeckUrl(rawUrl);
    if (rawUrl && !url) {
      showToast(tr('Link inválido. Use um endereço como https://moxfield.com/...', 'Invalid URL. Use a link like https://moxfield.com/...'), 'error');
      return true;
    }
    const lastUpdated = (document.getElementById('deck-meta-date')?.value || '').trim();
    const note = (document.getElementById('deck-meta-note')?.value || '').trim();
    deckMeta[dk] = { ...(deckMeta[dk] || {}), url, lastUpdated, note };
    pruneDeckMetaEntry(dk);
    saveDeckMeta();
    state.showDeckMetaEditor = false;
    render();
    showToast(tr('Decklist e data de mudança salvas!', 'Decklist and update date saved!'));
    return true;
  }

  const setIconBtn = e.target.closest('[data-set-deck-icon]');
  if (setIconBtn) {
    const dk = setIconBtn.dataset.styleDeck;
    const val = setIconBtn.dataset.setDeckIcon;
    if (!deckStyles[dk]) deckStyles[dk] = {};
    if (val === 'auto') delete deckStyles[dk].icon;
    else deckStyles[dk].icon = val;
    if (!deckStyles[dk].icon && !deckStyles[dk].color) delete deckStyles[dk];
    saveDeckStyles();
    render();
    return true;
  }

  const setColorBtn = e.target.closest('[data-set-deck-color]');
  if (setColorBtn) {
    const dk = setColorBtn.dataset.styleDeck;
    const val = setColorBtn.dataset.setDeckColor;
    if (!deckStyles[dk]) deckStyles[dk] = {};
    if (val === 'auto') delete deckStyles[dk].color;
    else deckStyles[dk].color = val;
    if (!deckStyles[dk].icon && !deckStyles[dk].color) delete deckStyles[dk];
    saveDeckStyles();
    render();
    return true;
  }

  const resetStyleBtn = e.target.closest('[data-reset-deck-style]');
  if (resetStyleBtn) {
    delete deckStyles[resetStyleBtn.dataset.resetDeckStyle];
    saveDeckStyles();
    render();
    showToast(tr('Estilo restaurado para o modo automático.', 'Style reset to automatic mode.'));
    return true;
  }

  const selDeck = e.target.closest('[data-select-deck]');
  if (selDeck) {
    state.selectedDeck = selDeck.dataset.selectDeck;
    state.deckDetailTab = 'summary';
    state.showDeckMetaEditor = false;
    state.showDeckCmdEditor = false;
    state.showDeckRenameEditor = false;
    state.showDeckXrayAnalyzer = false;
    state.decklistSearch = '';
    state.decklistFiltersOpen = false;
    state.decklistLegalityOpen = false;
    state.decklistFilters = createEmptyDecklistFilters();
    state.decklistAssignCard = '';
    state.decklistMenuCard = '';
    state.decklistPreviewCard = '';
    state.decklistArtPickerCard = '';
    state.deckXrayError = '';
    state.cmdDraft = null;
    render();
    return true;
  }

  const deckViewBtn = e.target.closest('[data-deck-view]');
  if (deckViewBtn) { state.deckView = deckViewBtn.dataset.deckView; render(); return true; }

  const minG = e.target.closest('[data-min-games]');
  if (minG) { state.deckMinGames = Number(minG.dataset.minGames); render(); return true; }

  if (state.decklistMenuCard && !e.target.closest('[data-dl-menu-box]')) {
    state.decklistMenuCard = '';
    render();
  }

  return false;
}

export function handleDecksInput(e, { render }) {
  if (e.target.id === 'deck-search') { state.deckSearch = e.target.value; render('deck-search'); return true; }
  if (e.target.id === 'dl-card-search') { state.decklistSearch = e.target.value; render('dl-card-search'); return true; }
  if (e.target.id === 'deck-xray-decklist-input') {
    state.deckXrayDecklistDraft = e.target.value;
    if (state.selectedDeck) saveDecklistText(state.selectedDeck, e.target.value, { silent: true });
    return true;
  }
  if (e.target.id === 'deck-cmd-1') { if (state.cmdDraft) state.cmdDraft.cmd1 = e.target.value; return true; }
  if (e.target.id === 'deck-cmd-2') { if (state.cmdDraft) state.cmdDraft.cmd2 = e.target.value; return true; }
  if (e.target.id === 'new-deck-name' && state.newDeckDraft) {
    state.newDeckDraft.name = e.target.value;
    if (!state.newDeckDraft.colorsTouched && !state.newDeckDraft.cmd1.trim()) {
      const auto = getEnemyCmdColorIdentity(e.target.value);
      if (Array.isArray(auto)) {
        state.newDeckDraft.colors = auto;
        render('new-deck-name');
      }
    }
    return true;
  }
  if (e.target.id === 'new-deck-cmd1' && state.newDeckDraft) {
    state.newDeckDraft.cmd1 = e.target.value;
    if (!state.newDeckDraft.colorsTouched) {
      const auto = getEnemyCmdColorIdentity(e.target.value);
      if (Array.isArray(auto)) {
        state.newDeckDraft.colors = auto;
        render('new-deck-cmd1');
      }
    }
    return true;
  }
  if (e.target.id === 'new-deck-cmd2' && state.newDeckDraft) { state.newDeckDraft.cmd2 = e.target.value; return true; }
  if (e.target.id === 'new-deck-url' && state.newDeckDraft) { state.newDeckDraft.url = e.target.value; return true; }
  return false;
}

export function handleDecksChange(e, { render }) {
  if (e.target.id === 'deck-sort') { state.deckSort = e.target.value; render(); return true; }
  if (e.target.id === 'new-deck-borrowed' && state.newDeckDraft) { state.newDeckDraft.borrowed = e.target.checked; return true; }
  return false;
}
