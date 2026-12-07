import { state } from '../../core/state/store.js';
import { tr } from '../../core/i18n/i18n.service.js';
import { getFilteredMatches } from '../../core/data/matches.repository.js';
import { showToast } from '../../shared/components/toast.js';
import { buildCoachReport, setDeckArchetypeOverride, getArchetypeLabel } from './coach.service.js';
import {
  daUiState,
  DA_SAMPLE_DECKLIST,
  getSavedDecklistText,
  saveDecklistText,
  saveDeckAnalysisToMeta,
  parseDecklistText,
  fetchDeckCardsFromScryfall,
  analyzeResolvedDeck,
  startGoldfishSim,
  drawGoldfishCard
} from '../../shared/utils/deck-analyzer.service.js';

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
    const { cards, notFound } = await fetchDeckCardsFromScryfall(entries);
    if (!cards.length) {
      daUiState.loading = false;
      daUiState.error = tr('Nenhuma carta encontrada no Scryfall. Verifique o formato da lista.', 'No cards matched on Scryfall. Check your decklist format.');
      render();
      return;
    }
    daUiState.analysis = analyzeResolvedDeck(cards, {
      thresholdOverride: daUiState.thresholdOverride,
      deckMatchStats: chGetLinkedDeckStats(),
      notFound
    });
    if (daUiState.selectedDeckKey) {
      saveDecklistText(daUiState.selectedDeckKey, daUiState.rawText);
      saveDeckAnalysisToMeta(daUiState.selectedDeckKey, daUiState.analysis);
    }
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

export function handleCoachClick(e, { render, scrollToSection }) {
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
      state.tab = 'decks';
      render();
      if (typeof scrollToSection === 'function') scrollToSection('deck-xray');
    }
    return true;
  }

  // Decklist Analyzer actions
  if (e.target.closest('#btn-da-load-sample')) {
    daUiState.rawText = DA_SAMPLE_DECKLIST;
    daUiState.error = '';
    render();
    showToast(tr('Lista de exemplo (100 cartas) carregada! Clique em Analisar Decklist.', '100-card sample list loaded! Click Analyze Decklist.'));
    return true;
  }

  if (e.target.closest('#btn-da-clear')) {
    daUiState.rawText = '';
    daUiState.analysis = null;
    daUiState.goldfish = null;
    daUiState.error = '';
    render();
    return true;
  }

  if (e.target.closest('#btn-analyze-decklist') || e.target.closest('[data-da-reanalyze]')) {
    chRunDecklistAnalysis(render);
    return true;
  }

  const coachAnalyzeDeckBtn = e.target.closest('[data-coach-analyze-deck]');
  if (coachAnalyzeDeckBtn) {
    const dk = coachAnalyzeDeckBtn.dataset.coachAnalyzeDeck || '';
    if (dk) {
      daUiState.selectedDeckKey = dk;
      const saved = getSavedDecklistText(dk);
      if (saved) daUiState.rawText = saved;
    }
    state.coachSection = 'decklist';
    render();
    return true;
  }

  const threshBtn = e.target.closest('[data-da-threshold]');
  if (threshBtn) {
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
    }
    render();
    return true;
  }

  const applyArchBtn = e.target.closest('[data-da-apply-archetype]');
  if (applyArchBtn && daUiState.selectedDeckKey) {
    const archKey = applyArchBtn.dataset.daApplyArchetype;
    if (setDeckArchetypeOverride(daUiState.selectedDeckKey, archKey)) {
      render();
      showToast(tr(`Arquétipo "${getArchetypeLabel(archKey)}" aplicado ao deck!`, `Archetype "${getArchetypeLabel(archKey)}" applied to deck!`));
    }
    return true;
  }

  // Goldfish Opening Hand Simulator
  if (e.target.closest('#btn-da-gf-deal') && daUiState.analysis) {
    startGoldfishSim(daUiState.analysis, { isMulligan: false });
    render();
    return true;
  }

  if (e.target.closest('#btn-da-gf-mulligan') && daUiState.analysis) {
    startGoldfishSim(daUiState.analysis, { isMulligan: true });
    render();
    return true;
  }

  if (e.target.closest('#btn-da-gf-draw') && daUiState.goldfish) {
    drawGoldfishCard({ advanceTurn: true });
    render();
    return true;
  }

  return false;
}

export function handleCoachInput(e) {
  if (e.target.id === 'da-decklist-input') {
    daUiState.rawText = e.target.value;
    return true;
  }
  return false;
}

export function handleCoachChange(e, { render }) {
  if (e.target.id === 'da-deck-select') {
    daUiState.selectedDeckKey = e.target.value || '';
    const saved = getSavedDecklistText(daUiState.selectedDeckKey);
    if (saved) daUiState.rawText = saved;
    if (daUiState.analysis && Array.isArray(daUiState.analysis.classifiedCards)) {
      daUiState.analysis = analyzeResolvedDeck(daUiState.analysis.classifiedCards, {
        thresholdOverride: daUiState.thresholdOverride,
        deckMatchStats: chGetLinkedDeckStats(),
        notFound: daUiState.analysis.notFound
      });
    }
    render();
    return true;
  }
  return false;
}
