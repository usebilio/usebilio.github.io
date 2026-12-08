import { tr } from '../../../services/i18n.service.js';
import { esc } from '../../../lib/utils/formatters.js';
import {
  daUiState,
  ensureAnalyzerInitialState,
  getSavedDeckAnalysis
} from '../../../lib/deck-analysis/deck-analysis-meta.js';
import { renderDeckAnalysisResultsHtml } from '../../ui/deck-analysis-results.view.js';

function daIcon(name, size = 14) {
  const paths = {
    layers: '<polygon points="12 2 2 7 12 12 22 7 12 2"/><polyline points="2 17 12 22 22 17"/><polyline points="2 12 12 17 22 12"/>',
    bolt: '<polygon points="13 2 4.5 13.5 11.5 13.5 11 22 19.5 10.5 12.5 10.5 13 2"/>'
  };
  return `<svg width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" style="display:inline-block;vertical-align:middle;flex-shrink:0;">${paths[name] || paths.layers}</svg>`;
}

export function renderDeckAnalyzerSection(editableDecks = []) {
  ensureAnalyzerInitialState(editableDecks);
  const a = daUiState.analysis;
  const isCollapsed = Boolean(a && !daUiState.showEditor);

  return `
    <div class="space-y-4">
      <!-- Input / Import Card (Auto-collapses once deck is saved!) -->
      <section class="nb-folder">
        <div class="nb-folder-tab" style="background:#E2A64B"></div>
        <div class="nb-folder-body p-4 sm:p-5 space-y-3.5">
          <div class="flex items-start justify-between gap-2 flex-wrap pb-2.5 border-b-2 border-[#4E3626]">
            <div>
              <div class="flex items-center gap-2 flex-wrap">
                <h3 class="text-base font-black inline-flex items-center gap-1.5">
                  ${daIcon('layers', 16)}
                  <span>${esc(tr('Analisador de Decklist (Modo Inteligência)', 'Decklist Analyzer (Intelligence Mode)'))}</span>
                </h3>
                <span class="px-2 py-0.5 rounded-md text-[11px] badge-pop-purple">Scryfall + Hipergeométrica</span>
              </div>
              ${!isCollapsed ? `
                <p class="text-xs font-semibold text-muted mt-0.5">
                  ${esc(tr(
                    'Cole sua lista de 100 cartas uma única vez — ela fica salva no seu deck (e sincronizada na Nuvem Google) para consultar e testar mãos sempre que quiser.',
                    'Paste your 100-card list once — it stays saved on your deck (and synced to Google Cloud) so you never have to re-paste.'
                  ))}
                </p>
              ` : ''}
            </div>
            ${!isCollapsed ? `
              <div class="flex items-center gap-1.5 shrink-0">
                ${a ? `<button type="button" id="btn-da-toggle-editor" class="nb-btn px-2.5 py-1.5 text-xs">${esc(tr('Recolher', 'Collapse'))}</button>` : ''}
                <button type="button" id="btn-da-load-sample" class="nb-btn px-3 py-1.5 text-xs">
                  ${esc(tr('Lista exemplo (100)', 'Sample list (100)'))}
                </button>
              </div>
            ` : `
              <div class="flex items-center gap-1.5 shrink-0">
                <button type="button" id="btn-da-toggle-editor" class="nb-btn px-3 py-1.5 text-xs">
                  ${esc(tr('Editar lista', 'Edit list'))}
                </button>
                <button type="button" data-da-reanalyze="1" ${daUiState.loading ? 'disabled' : ''} class="nb-btn nb-btn-yellow px-3 py-1.5 text-xs">
                  ${esc(daUiState.loading ? tr('Atualizando...', 'Refreshing...') : tr('↻ Reanalisar', '↻ Reanalyze'))}
                </button>
              </div>
            `}
          </div>

          <div class="grid grid-cols-1 sm:grid-cols-12 gap-3 items-end">
            <div class="sm:col-span-7">
              <label for="da-deck-select" class="block text-xs font-black mb-1">${esc(tr('Deck vinculado (salvo no seu perfil e na Nuvem)', 'Linked deck (saved to your profile & Cloud)'))}</label>
              <select id="da-deck-select" class="w-full px-2.5 py-2 text-xs bg-[#FCF8F0]">
                <option value="">${esc(tr('Análise avulsa (rascunho local)', 'Standalone analysis (local draft)'))}</option>
                ${editableDecks.map(d => {
                  const hasSaved = Boolean(getSavedDeckAnalysis(d.deck));
                  return `
                    <option value="${esc(d.deck)}" ${daUiState.selectedDeckKey === d.deck ? 'selected' : ''}>${hasSaved ? '✓ ' : ''}${esc(d.displayName)} (${d.games}j)</option>
                  `;
                }).join('')}
              </select>
            </div>
            <div class="sm:col-span-5">
              <span class="block text-xs font-black mb-1">${esc(tr('Operational Threshold (Turno-Chave)', 'Operational Threshold (Flip Turn)'))}</span>
              <div class="flex items-center gap-1 flex-wrap">
                <button type="button" data-da-threshold="auto" class="nb-pill px-2 py-1 text-xs ${daUiState.thresholdOverride === null ? 'nb-pill-active' : ''}">${esc(tr('Auto', 'Auto'))}</button>
                ${[2, 3, 4, 5, 6].map(t => `
                  <button type="button" data-da-threshold="${t}" class="nb-pill px-2.5 py-1 text-xs tabular-nums ${daUiState.thresholdOverride === t ? 'nb-pill-active' : ''}">MV ${t}</button>
                `).join('')}
              </div>
            </div>
          </div>

          ${isCollapsed ? `
            <div class="flex items-center justify-between gap-2 flex-wrap px-3 py-2 rounded-xl bg-[#F3ECE0] border border-[#DCCBAE] text-xs">
              <span class="font-extrabold">
                ${esc(tr(`Lista salva (${a.totalCards} cartas · ${a.bracket.label} · MV ${Number(a.avgMv || 0).toFixed(2)})`, `Saved list (${a.totalCards} cards · ${a.bracket.label} · MV ${Number(a.avgMv || 0).toFixed(2)})`))}
              </span>
              <span class="text-[11px] font-semibold text-muted">${esc(tr('Só edite quando trocar cartas no deck físico.', 'Only edit when you swap cards in your physical deck.'))}</span>
            </div>
          ` : `
            <div>
              <label for="da-decklist-input" class="block text-xs font-black mb-1">${esc(tr('Cole sua Decklist (formato texto: "1 Sol Ring", "1 Arcane Signet"...)', 'Paste your Decklist (text format: "1 Sol Ring", "1 Arcane Signet"...)'))}</label>
              <textarea id="da-decklist-input" rows="6"
                placeholder="${esc(tr('Commander\n1 Edgar Markov\n\nDeck\n1 Sol Ring\n1 Arcane Signet\n...', 'Commander\n1 Edgar Markov\n\nDeck\n1 Sol Ring\n1 Arcane Signet\n...'))}"
                class="w-full p-3 text-xs font-mono bg-[#FCF8F0] leading-relaxed">${esc(daUiState.rawText || '')}</textarea>
            </div>

            ${daUiState.error ? `
              <div class="p-2.5 rounded-xl bg-[#F6DFD7] border border-[#4E3626] text-xs font-extrabold text-[#4E3626]">
                ${esc(daUiState.error)}
              </div>
            ` : ''}

            <div class="flex items-center justify-between gap-2 flex-wrap">
              <span class="text-[11px] font-semibold text-muted">${esc(tr('Salva automaticamente ao digitar · 100% gratuito via Scryfall API.', 'Auto-saved as you paste · 100% free via Scryfall API.'))}</span>
              <div class="flex items-center gap-2">
                ${daUiState.rawText ? `<button type="button" id="btn-da-clear" class="nb-btn px-3 py-2 text-xs">${esc(tr('Limpar', 'Clear'))}</button>` : ''}
                <button type="button" id="btn-analyze-decklist" ${daUiState.loading ? 'disabled' : ''}
                  class="nb-btn nb-btn-yellow px-4 py-2 text-xs inline-flex items-center gap-1.5">
                  ${daIcon('bolt', 13)}
                  <span>${esc(daUiState.loading ? tr('Consultando Scryfall...', 'Fetching Scryfall...') : tr('Analisar e Salvar →', 'Analyze & Save →'))}</span>
                </button>
              </div>
            </div>
          `}
        </div>
      </section>

      ${a ? renderDeckAnalysisResultsHtml(a, {
        deckKey: daUiState.selectedDeckKey,
        scopeId: 'coach-da',
        reanalyzeAttr: 'data-da-reanalyze',
        showApplyArchetype: true
      }) : ''}
    </div>
  `;
}
