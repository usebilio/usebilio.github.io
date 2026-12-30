import { state, getActiveFormat } from '../../../lib/state/store.js';
import { tr } from '../../../services/i18n.service.js';
import { canAccessProFeatures } from '../../../services/cloud/firebase.service.js';
import { daUiState, hydrateSavedAnalysisForView } from '../../../lib/deck-analysis/deck-analysis-meta.js';
import { getSavedDecklistText } from '../../../services/decklist-storage.service.js';
import { esc } from '../../../lib/utils/formatters.js';
import { getDeckCardsCacheEntry } from '../../../services/decklist-storage.service.js';
import { renderDeckAnalysisResultsHtml } from '../../ui/deck-analysis-results.view.js';
import { ddRenderSampleHandWidget } from './deck-builder-tools.view.js';
import { ddRenderConstructed60AnalysisSection } from './deck-constructed-60.view.js';

export function ddRenderAnalysisTab(deckKey) {
  if (!canAccessProFeatures()) return '';
  const activeFmt = getActiveFormat();
  const isCmdFormat = Boolean(activeFmt && activeFmt.cmdFormat);
  const formatKey = state.format || 'commander';
  const savedTxt = getSavedDecklistText(deckKey);
  const cache = getDeckCardsCacheEntry(deckKey);
  const resolvedCards = (cache && Array.isArray(cache.cards)) ? cache.cards : [];

  // Competitive 1v1 / 60-card formats (Modern, Pauper, Standard, Pioneer, Legacy, Vintage, Premodern)
  if (!isCmdFormat) {
    if (!savedTxt) {
      return `
        <div class="nb-card p-6 sm:p-8 text-center space-y-3 max-w-xl mx-auto">
          <span class="px-2 py-0.5 rounded-md text-[11px] font-black bg-[#53589A] text-[#FCF8F0]">${esc(activeFmt.badge)} · 60 + 15</span>
          <h3 class="text-base font-black">${esc(tr('Adicione cartas para destravar o Raio-X Competitivo 1v1', 'Add cards to unlock 1v1 Competitive X-Ray'))}</h3>
          <p class="text-xs font-semibold text-muted leading-relaxed">
            ${esc(tr(
              'Calcula consistência de 60 cartas, fontes coloridas por turno (Frank Karsten), curva MV 1–5+, Guia de Sideboard In/Out e Simulador de Mão Inicial.',
              'Computes 60-card consistency, Frank Karsten colored sources on curve, MV 1–5+ curve, In/Out Sideboard Guide, and Opening Hand Simulator.'
            ))}
          </p>
          <div class="pt-1">
            <button type="button" data-deck-subtab="decklist" class="nb-btn nb-btn-yellow px-4 py-2 text-xs">
              ${esc(tr('+ Ir para Decklist e Montar Deck →', '+ Go to Decklist & Build Deck →'))}
            </button>
          </div>
        </div>
      `;
    }
    return `
      <div class="space-y-4">
        ${ddRenderConstructed60AnalysisSection(deckKey, resolvedCards, { formatKey })}
        ${ddRenderSampleHandWidget(deckKey, resolvedCards)}
      </div>
    `;
  }

  const liveMatch = (daUiState.selectedDeckKey === deckKey && daUiState.analysis) ? daUiState.analysis : null;
  const analysis = liveMatch || hydrateSavedAnalysisForView(deckKey);

  if (!analysis) {
    return `
      <div class="nb-card p-6 sm:p-8 text-center space-y-3 max-w-xl mx-auto">
        <span class="px-2 py-0.5 rounded-md text-[11px] font-black bg-[#4E3626] text-[#F1D27A]">COMMANDER TEMPLATE + KARSTEN</span>
        <h3 class="text-base font-black">${esc(savedTxt ? tr('Pronto para gerar a Análise desta Decklist!', 'Ready to generate Analysis for this Decklist!') : tr('Cole a Decklist para destravar a Análise & Goldfish', 'Paste a Decklist to unlock Analysis & Goldfish'))}</h3>
        <p class="text-xs font-semibold text-muted leading-relaxed">
          ${esc(tr(
            'Calcula Letalidade, Velocidade, Consistência, Interação (0–10), Bracket (B1–B5), Fórmula Frank Karsten, Papel Beatdown, Teoria dos 4 Quadrantes e Simulador Goldfish por Assento.',
            'Computes Lethality, Speed, Consistency, Interaction (0–10), Bracket (B1–B5), Frank Karsten Math, Beatdown Role, Quadrant Theory, and Seat-Aware Goldfish.'
          ))}
        </p>
        <div class="pt-1 flex items-center justify-center gap-2 flex-wrap">
          ${savedTxt ? `
            <button type="button" data-deck-reanalyze-full="${esc(deckKey)}" ${state.deckXrayAnalyzing ? 'disabled' : ''} class="nb-btn nb-btn-yellow px-4 py-2 text-xs">
              ${esc(state.deckXrayAnalyzing ? tr('Analisando no Scryfall...', 'Analyzing via Scryfall...') : tr('Gerar Análise Agora →', 'Generate Analysis Now →'))}
            </button>
          ` : `
            <button type="button" data-deck-subtab="decklist" class="nb-btn nb-btn-yellow px-4 py-2 text-xs">
              ${esc(tr('+ Ir para Decklist e Colar Cartas →', '+ Go to Decklist & Paste Cards →'))}
            </button>
          `}
        </div>
      </div>
    `;
  }

  // Keep daUiState aligned so Goldfish & Reanalyze buttons operate on this deck seamlessly
  if (daUiState.selectedDeckKey !== deckKey) {
    daUiState.selectedDeckKey = deckKey;
    daUiState.rawText = savedTxt || '';
    daUiState.analysis = analysis;
    daUiState.goldfish = null;
  }

  return `
    <div class="space-y-4">
      ${ddRenderSampleHandWidget(deckKey, resolvedCards)}
      ${renderDeckAnalysisResultsHtml(analysis, {
        deckKey,
        scopeId: 'deck-an',
        reanalyzeAttr: 'data-deck-reanalyze-full',
        showApplyArchetype: false
      })}
    </div>
  `;
}
