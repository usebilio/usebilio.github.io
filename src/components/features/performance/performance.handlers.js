import { state, createEmptyDecklistFilters } from '../../../lib/state/store.js';
import { tr } from '../../../services/i18n.service.js';
import { getFilteredMatches } from '../../../lib/data/matches.repository.js';
import { showToast } from '../../ui/toast.js';
import { buildCoachReport, setDeckArchetypeOverride, getArchetypeLabel } from './performance-coach.service.js';
import {
  daUiState,
  saveDeckAnalysisToMeta,
  selectDeckForAnalyzer
} from '../../../lib/deck-analysis/deck-analysis-meta.js';
import { DA_SAMPLE_DECKLIST, parseDecklistText } from '../../../lib/deck-analysis/decklist-parser.js';
import { getSavedDecklistText, saveDecklistText, setDeckCardsCacheEntry, getDeckOperationalThreshold } from '../../../services/decklist-storage.service.js';
import { fetchDeckCardsFromScryfall } from '../../../services/scryfall-collection.service.js';
import { analyzeResolvedDeck } from '../../../lib/deck-analysis/deck-scoring.js';
import {
  setGoldfishSeat,
  startGoldfishSim,
  drawGoldfishCard
} from '../../../lib/deck-analysis/goldfish-sim.js';

function chGetLinkedDeckStats() {
  if (!daUiState.selectedDeckKey) return null;
  const rep = buildCoachReport(getFilteredMatches());
  return rep.deckDetails.find(d => d.deck === daUiState.selectedDeckKey) || null;
}

async function chRunDecklistAnalysis(render) {
  const entries = parseDecklistText(daUiState.rawText);
  if (!entries.length) {
    daUiState.error = tr('Cole uma decklist válida (ex.: "1 Sol Ring") antes de analisar.', 'Paste a valid decklist (e.g. "1 Sol Ring") before analyzing.');
    render();
    return;
  }

  daUiState.loading = true;
  daUiState.error = '';
  render();

  try {
    const { cards, notFound } = await fetchDeckCardsFromScryfall(entries, { deckKey: daUiState.selectedDeckKey });
    if (!cards.length) {
      daUiState.loading = false;
      daUiState.error = tr('Nenhuma carta encontrada no Scryfall. Verifique o formato da lista.', 'No cards matched on Scryfall. Check your decklist format.');
      render();
      return;
    }
    const deckThreshold = daUiState.selectedDeckKey ? getDeckOperationalThreshold(daUiState.selectedDeckKey) : null;
    daUiState.analysis = analyzeResolvedDeck(cards, {
      thresholdOverride: deckThreshold !== null ? deckThreshold : daUiState.thresholdOverride,
      deckMatchStats: chGetLinkedDeckStats(),
      notFound
    });
    if (daUiState.selectedDeckKey) {
      saveDecklistText(daUiState.selectedDeckKey, daUiState.rawText);
      saveDeckAnalysisToMeta(daUiState.selectedDeckKey, daUiState.analysis);
      setDeckCardsCacheEntry(daUiState.selectedDeckKey, daUiState.rawText, cards, notFound);
    } else {
      saveDecklistText('', daUiState.rawText, { silent: true });
    }
    daUiState.showEditor = false;
    daUiState.goldfish = null;
    daUiState.loading = false;
    render();
    showToast(tr(
      daUiState.selectedDeckKey
        ? `Decklist analisada e salva no deck (${daUiState.analysis.totalCards} cartas · ${daUiState.analysis.bracket.label})!`
        : `Decklist analisada (${daUiState.analysis.totalCards} cartas · ${daUiState.analysis.bracket.label})!`,
      daUiState.selectedDeckKey
        ? `Decklist analyzed & saved to deck (${daUiState.analysis.totalCards} cards · ${daUiState.analysis.bracket.label})!`
        : `Decklist analyzed (${daUiState.analysis.totalCards} cards · ${daUiState.analysis.bracket.label})!`
    ));
  } catch (err) {
    daUiState.loading = false;
    daUiState.error = tr('Não foi possível consultar o Scryfall agora. Verifique sua conexão.', 'Could not reach Scryfall right now. Check your connection.');
    render();
  }
}

async function chEnsureGoldfishCardsAndDeal(render, { isMulligan = false } = {}) {
  if (!daUiState.analysis) return;
  if (Array.isArray(daUiState.analysis.classifiedCards) && daUiState.analysis.classifiedCards.length) {
    startGoldfishSim(daUiState.analysis, { isMulligan });
    render();
    return;
  }
  const raw = daUiState.rawText || getSavedDecklistText(daUiState.selectedDeckKey);
  const entries = parseDecklistText(raw);
  if (!entries.length) {
    daUiState.showEditor = true;
    showToast(tr('Cole ou edite a decklist para simular mãos no Goldfish.', 'Paste or edit your decklist to simulate Goldfish hands.'), 'error');
    render();
    return;
  }
  daUiState.goldfishLoading = true;
  render();
  try {
    const { cards, notFound } = await fetchDeckCardsFromScryfall(entries, { deckKey: daUiState.selectedDeckKey });
    const deckThreshold = daUiState.selectedDeckKey ? getDeckOperationalThreshold(daUiState.selectedDeckKey) : null;
    daUiState.analysis = analyzeResolvedDeck(cards, {
      thresholdOverride: deckThreshold !== null ? deckThreshold : daUiState.thresholdOverride,
      deckMatchStats: chGetLinkedDeckStats(),
      notFound
    });
    if (daUiState.selectedDeckKey) {
      setDeckCardsCacheEntry(daUiState.selectedDeckKey, raw, daUiState.analysis.classifiedCards || cards, notFound);
    }
    startGoldfishSim(daUiState.analysis, { isMulligan });
  } catch (_) {
    showToast(tr('Sem conexão com Scryfall para embaralhar as 99 cartas.', 'Could not reach Scryfall to shuffle the 99 cards.'), 'error');
  } finally {
    daUiState.goldfishLoading = false;
    render();
  }
}

function chSyncActiveDeckContext() {
  if (state.tab === 'decks' && state.selectedDeck && daUiState.selectedDeckKey !== state.selectedDeck) {
    selectDeckForAnalyzer(state.selectedDeck);
  }
}

export function handlePerformanceClick(e, { render, scrollToSection }) {
  const perfTabBtn = e.target.closest('[data-perf-tab]');
  if (perfTabBtn) {
    state.perfTab = perfTabBtn.dataset.perfTab || 'benchmarks';
    render();
    return true;
  }

  const secBtn = e.target.closest('[data-coach-sec]');
  if (secBtn) {
    state.coachSection = secBtn.dataset.coachSec || 'all';
    render();
    return true;
  }

  if (e.target.closest('#btn-coach-toggle-editor')) {
    state.coachShowEditor = !state.coachShowEditor;
    render();
    return true;
  }

  const setArchBtn = e.target.closest('[data-coach-set-arch]');
  if (setArchBtn) {
    const deckKey = setArchBtn.dataset.coachSetArch;
    const archKey = setArchBtn.dataset.archKey || 'auto';
    if (deckKey && setDeckArchetypeOverride(deckKey, archKey)) {
      render();
      showToast(archKey === 'auto'
        ? tr('Arquétipo restaurado para detecção automática.', 'Archetype reset to auto-detect.')
        : tr(`Arquétipo definido: ${getArchetypeLabel(archKey)}!`, `Archetype set: ${getArchetypeLabel(archKey)}!`));
    }
    return true;
  }

  const jumpDeckBtn = e.target.closest('[data-coach-jump-deck]');
  if (jumpDeckBtn) {
    const dk = jumpDeckBtn.dataset.coachJumpDeck;
    if (dk) {
      state.selectedDeck = dk;
      state.deckDetailTab = 'summary';
      state.decklistSearch = '';
      state.decklistFiltersOpen = false;
      state.decklistFilters = createEmptyDecklistFilters();
      state.decklistMenuCard = '';
      state.decklistArtPickerCard = '';
      state.decklistPreviewCard = '';
      state.decklistAssignCard = '';
      state.tab = 'decks';
      render();
    }
    return true;
  }

  // Decklist Analyzer actions (inside Dedicated Deck Page)
  if (e.target.closest('#btn-da-toggle-editor')) {
    chSyncActiveDeckContext();
    daUiState.showEditor = !daUiState.showEditor;
    if (daUiState.showEditor && !daUiState.rawText && daUiState.selectedDeckKey) {
      daUiState.rawText = getSavedDecklistText(daUiState.selectedDeckKey);
    }
    render();
    return true;
  }

  if (e.target.closest('#btn-da-load-sample')) {
    chSyncActiveDeckContext();
    daUiState.rawText = DA_SAMPLE_DECKLIST;
    daUiState.showEditor = true;
    daUiState.error = '';
    saveDecklistText(daUiState.selectedDeckKey || '', daUiState.rawText, { silent: true });
    render();
    showToast(tr('Lista de exemplo (100 cartas) carregada! Clique em Analisar e Salvar.', '100-card sample list loaded! Click Analyze & Save.'));
    return true;
  }

  if (e.target.closest('#btn-da-clear')) {
    chSyncActiveDeckContext();
    daUiState.rawText = '';
    daUiState.analysis = null;
    daUiState.goldfish = null;
    daUiState.showEditor = true;
    daUiState.error = '';
    saveDecklistText(daUiState.selectedDeckKey || '', '', { silent: true });
    render();
    return true;
  }

  if (e.target.closest('#btn-analyze-decklist') || e.target.closest('[data-da-reanalyze]')) {
    chSyncActiveDeckContext();
    if (!daUiState.rawText && daUiState.selectedDeckKey) {
      daUiState.rawText = getSavedDecklistText(daUiState.selectedDeckKey);
    }
    chRunDecklistAnalysis(render);
    return true;
  }

  const coachAnalyzeDeckBtn = e.target.closest('[data-coach-analyze-deck]');
  if (coachAnalyzeDeckBtn) {
    const dk = coachAnalyzeDeckBtn.dataset.coachAnalyzeDeck || '';
    state.tab = 'decks';
    if (dk) {
      state.selectedDeck = dk;
      selectDeckForAnalyzer(dk);
      state.deckDetailTab = getSavedDecklistText(dk) ? 'analysis' : 'decklist';
    } else {
      state.selectedDeck = null;
    }
    render();
    return true;
  }

  const threshBtn = e.target.closest('[data-da-threshold]');
  if (threshBtn) {
    chSyncActiveDeckContext();
    const raw = threshBtn.dataset.daThreshold;
    daUiState.thresholdOverride = raw === 'auto' ? null : Number(raw);
    if (daUiState.analysis && Array.isArray(daUiState.analysis.classifiedCards)) {
      daUiState.analysis = analyzeResolvedDeck(daUiState.analysis.classifiedCards, {
        thresholdOverride: daUiState.thresholdOverride,
        deckMatchStats: chGetLinkedDeckStats(),
        notFound: daUiState.analysis.notFound
      });
      if (daUiState.selectedDeckKey) {
        saveDeckAnalysisToMeta(daUiState.selectedDeckKey, daUiState.analysis);
      }
      render();
    } else if (daUiState.rawText || (daUiState.selectedDeckKey && getSavedDecklistText(daUiState.selectedDeckKey))) {
      if (!daUiState.rawText) daUiState.rawText = getSavedDecklistText(daUiState.selectedDeckKey);
      chRunDecklistAnalysis(render);
    } else {
      render();
    }
    return true;
  }

  const applyArchBtn = e.target.closest('[data-da-apply-archetype]');
  if (applyArchBtn) {
    chSyncActiveDeckContext();
    if (!daUiState.selectedDeckKey) return true;
    const archKey = applyArchBtn.dataset.daApplyArchetype;
    if (setDeckArchetypeOverride(daUiState.selectedDeckKey, archKey)) {
      render();
      showToast(tr(`Arquétipo "${getArchetypeLabel(archKey)}" aplicado ao deck!`, `Archetype "${getArchetypeLabel(archKey)}" applied to deck!`));
    }
    return true;
  }

  // Goldfish Opening Hand Simulator (PVDDR Seat-Aware Mulligan)
  const seatBtn = e.target.closest('[data-da-gf-seat]');
  if (seatBtn) {
    chSyncActiveDeckContext();
    setGoldfishSeat(seatBtn.dataset.daGfSeat);
    render();
    return true;
  }

  if (e.target.closest('#btn-da-gf-deal')) {
    chSyncActiveDeckContext();
    if (daUiState.analysis) chEnsureGoldfishCardsAndDeal(render, { isMulligan: false });
    return true;
  }

  if (e.target.closest('#btn-da-gf-mulligan')) {
    chSyncActiveDeckContext();
    if (daUiState.analysis) chEnsureGoldfishCardsAndDeal(render, { isMulligan: true });
    return true;
  }

  if (e.target.closest('#btn-da-gf-draw')) {
    chSyncActiveDeckContext();
    if (daUiState.goldfish) {
      drawGoldfishCard({ advanceTurn: true });
      render();
    }
    return true;
  }

  return false;
}

export function handlePerformanceInput(e) {
  if (e.target.id === 'da-decklist-input') {
    daUiState.rawText = e.target.value;
    saveDecklistText(daUiState.selectedDeckKey || '', e.target.value, { silent: true });
    return true;
  }
  return false;
}

export function handlePerformanceChange(e, { render }) {
  if (e.target.id === 'da-deck-select') {
    selectDeckForAnalyzer(e.target.value || '');
    render();
    return true;
  }
  return false;
}
