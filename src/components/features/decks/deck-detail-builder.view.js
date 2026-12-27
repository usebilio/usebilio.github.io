import { state, getActiveFormat } from '../../../lib/state/store.js';
import { isEn, tr } from '../../../services/i18n.service.js';
import { getDeckColorIdentity } from '../../../lib/decks/deck-style.service.js';
import { getDeckThemePackages, getDeckCardPackageMap, getDeckTargetBracket, getDeckOperationalThreshold } from '../../../services/decklist-storage.service.js';
import { getCommanderTemplateBlueprint } from '../../../lib/deck-analysis/deck-grouping.js';
import {
  BRACKET_DEFS,
  GC_CATEGORY_ORDER,
  GC_CATEGORY_DEFS,
  getGameChangerCategoryLabel,
  evaluateDeckGameChangersStatus
} from '../../../lib/deck-analysis/commander-brackets.data.js';
import {
  THEME_PACKAGE_CATALOG,
  getCommanderThemeSuggestions,
  resolveThemePackageAssignments,
  LANDBASE_SHORTCUTS,
  UTILITY_PACKAGE_QUERIES
} from '../../../lib/deck-analysis/theme-packages.data.js';
import {
  canPairAsCommanders,
  validateCardAddition
} from '../../../lib/deck-analysis/deck-legality.js';
import { renderManaIdentityHtml } from '../../ui/mana-identity.view.js';
import { esc } from '../../../lib/utils/formatters.js';
import { ddRenderBasicLandsPanel } from './deck-builder-tools.view.js';
import { renderBilioSpinner } from '../../ui/bilio-loader.view.js';

function plusSvg(size = 12) {
  return `<svg width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" style="display:inline-block;vertical-align:middle;flex-shrink:0;"><line x1="12" y1="5" x2="12" y2="19"/><line x1="5" y1="12" x2="19" y2="12"/></svg>`;
}

function searchSvg(size = 13) {
  return `<svg width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.3" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" style="display:inline-block;vertical-align:middle;flex-shrink:0;"><circle cx="11" cy="11" r="8"/><line x1="21" y1="21" x2="16.65" y2="16.65"/></svg>`;
}

function shieldSvg(size = 12) {
  return `<svg width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.3" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" style="display:inline-block;vertical-align:middle;flex-shrink:0;"><path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"/></svg>`;
}

function sparklesSvg(size = 12) {
  return `<svg width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" style="display:inline-block;vertical-align:middle;flex-shrink:0;"><path d="M12 3l1.9 5.6L19.5 10.5l-5.6 1.9L12 18l-1.9-5.6L4.5 10.5l5.6-1.9L12 3z"/></svg>`;
}

function undoSvg(size = 13) {
  return `<svg width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" style="display:inline-block;vertical-align:middle;flex-shrink:0;"><polyline points="9 14 4 9 9 4"/><path d="M20 20v-7a4 4 0 0 0-4-4H4"/></svg>`;
}

export function ddRenderTemplateBlueprintBar(deckKey, cards, legalityReport, { commanders = [], formatKey = 'commander', isEmptyDeck = false, cmdInfo = null, previewLoading = false } = {}) {
  const safeCards = Array.isArray(cards) ? cards : [];
  const savedThreshold = getDeckOperationalThreshold(deckKey);
  const bp = getCommanderTemplateBlueprint(safeCards, {
    thresholdOverride: savedThreshold !== null ? savedThreshold : state.deckBuilderThreshold,
    commanders,
    deckKey,
    formatKey
  });
  const deckCount = isEmptyDeck
    ? 0
    : (legalityReport && Number.isFinite(legalityReport.deckCount) ? legalityReport.deckCount : bp.totalMain);
  const excess = Math.max(0, deckCount - 100);

  const themePkgs = getDeckThemePackages(deckKey);
  const pkgMap = getDeckCardPackageMap(deckKey);
  const activePkgIds = new Set(themePkgs.map(p => p.id.toLowerCase()));
  const suggestions = getCommanderThemeSuggestions(commanders, 8, isEmptyDeck ? [] : safeCards);
  const suggestedIds = new Set(suggestions.map(s => s.id.toLowerCase()));
  const extraCatalog = state.deckShowAllThemeCatalog
    ? THEME_PACKAGE_CATALOG.filter(item => !suggestedIds.has(item.id.toLowerCase()))
    : [];
  const commanderNameSet = new Set((Array.isArray(commanders) ? commanders : []).map(c => String(c.name || '').toLowerCase()));
  const cmdDisplayLabel = commanders.length
    ? commanders.map(c => c.flavorName || c.name).join(' // ')
    : (cmdInfo && cmdInfo.cmd1 ? (cmdInfo.partner && cmdInfo.cmd2 ? `${cmdInfo.cmd1} // ${cmdInfo.cmd2}` : cmdInfo.cmd1) : '');

  // Resolve both manually assigned AND auto-detected existing deck cards for every Theme Package
  const { cardsByPkgId, uniqueThemeCardCount } = resolveThemePackageAssignments(safeCards, themePkgs, pkgMap, {
    commanderNames: commanderNameSet
  });
  const totalThemeCards = uniqueThemeCardCount;
  const totalThemeTarget = themePkgs.length
    ? themePkgs.reduce((acc, p) => acc + p.target, 0)
    : (bp.slots.find(s => s.key === 'theme')?.target || 28);

  const utilitySlots = bp.slots.filter(s => ['ramp', 'draw', 'interaction'].includes(s.key));
  const landSlot = bp.slots.find(s => s.key === 'land' || s.key === 'lands') || { count: 0, target: bp.targetLands || 38 };
  const landPct = landSlot.target > 0 ? Math.min(100, Math.round((landSlot.count / landSlot.target) * 100)) : 100;
  const landDiff = landSlot.count - landSlot.target;
  const landBarCol = Math.abs(landDiff) <= 1 ? '#4A5530' : (landDiff < -2 ? '#D7653A' : '#E2A64B');

  const targetBracket = getDeckTargetBracket(deckKey);
  const gcStatus = evaluateDeckGameChangersStatus(isEmptyDeck ? [] : safeCards, { targetBracket });
  const gcPct = Number.isFinite(gcStatus.maxGc) && gcStatus.maxGc > 0
    ? Math.min(100, Math.round((gcStatus.gcCount / gcStatus.maxGc) * 100))
    : (gcStatus.gcCount > 0 ? 100 : 0);
  const gcBarCol = gcStatus.isOverLimit ? '#D7653A' : (gcStatus.gcCount > 0 ? '#9B4D96' : '#4A5530');

  const undoSnap = (state.deckUndoSnapshot && state.deckUndoSnapshot.deckKey === deckKey) ? state.deckUndoSnapshot : null;
  const bpCollapsed = Boolean(state.deckBlueprintCollapsed);
  const activePillar = ['themes', 'utility', 'lands', 'gc'].includes(state.deckBlueprintActivePillar)
    ? state.deckBlueprintActivePillar
    : 'themes';
  const utilityTotal = utilitySlots.reduce((a, s) => a + (Number(s.count) || 0), 0);
  const utilityTargetTotal = utilitySlots.reduce((a, s) => a + (Number(s.target) || 0), 0);

  return `
    <section id="dl-template-blueprint" class="nb-folder space-y-0">
      <div class="nb-folder-tab" style="background:#C8CF7A"></div>
      <div class="nb-folder-body p-4 space-y-3.5">
        <!-- Compact Header: Title + 2 Compact Selects (MV & Bracket) + Collapse -->
        <div class="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 ${bpCollapsed ? '' : 'pb-3 border-b-2 border-[#DCCBAE]'}">
          <div class="flex items-center gap-2 flex-wrap">
            <h3 class="text-sm font-black uppercase tracking-wide">${esc(tr('Bancada de Construção 2.0', 'Deck Blueprint 2.0'))}</h3>
            <span class="px-2 py-0.2 rounded-md text-[11px] badge-pop-yellow tabular-nums">${deckCount}/100</span>
            ${excess > 0 ? `
              <button type="button" data-dl-cut-to-100="${esc(deckKey)}"
                class="nb-btn nb-btn-yellow px-2 py-0.5 text-[11px]">
                ${esc(tr(`Cortar (−${excess})`, `Cut (−${excess})`))}
              </button>
            ` : ''}
          </div>
          <div class="flex items-center gap-1.5 flex-wrap">
            <select id="dl-threshold-select" data-deck-key="${esc(deckKey)}"
              aria-label="${esc(tr('Threshold MV do deck', 'Deck MV threshold'))}"
              class="px-2 py-1 text-[11px] font-extrabold rounded-lg bg-[#F3ECE0] border border-[#4E3626] cursor-pointer">
              <option value="" ${bp.isAutoThreshold ? 'selected' : ''}>${esc(tr(`MV: Auto (${bp.threshold})`, `MV: Auto (${bp.threshold})`))}</option>
              ${[2, 3, 4, 5, 6].map(n => `<option value="${n}" ${!bp.isAutoThreshold && bp.threshold === n ? 'selected' : ''}>MV: ${n}</option>`).join('')}
            </select>
            <select id="dl-bracket-select" data-deck-key="${esc(deckKey)}"
              aria-label="${esc(tr('Bracket alvo', 'Target Bracket'))}"
              class="px-2 py-1 text-[11px] font-extrabold rounded-lg bg-[#F3ECE0] border border-[#4E3626] cursor-pointer">
              <option value="" ${!targetBracket ? 'selected' : ''}>${esc(tr('Bracket: Auto', 'Bracket: Auto'))}</option>
              ${[1, 2, 3, 4, 5].map(b => {
                const bd = BRACKET_DEFS[b];
                return `<option value="${b}" ${targetBracket === b ? 'selected' : ''}>B${b} · ${esc(isEn() ? bd.nameEn : bd.namePt)}</option>`;
              }).join('')}
            </select>
            <button type="button" data-open-deck-guide="1"
              data-tip="${esc(tr('Como usar a Bancada de Construção', 'How to use Deck Blueprint'))}"
              aria-label="${esc(tr('Guia da Bancada', 'Blueprint guide'))}"
              class="nb-btn px-2 py-1 text-[11px] font-black">?</button>
            <button type="button" data-dl-toggle-blueprint-collapse="1"
              class="nb-btn px-2.5 py-1 text-[11px]">
              ${esc(bpCollapsed ? tr('Expandir', 'Expand') : tr('Recolher', 'Collapse'))}
            </button>
          </div>
        </div>

        ${bpCollapsed ? '' : `
          <!-- 4-Pillar Interactive Summary Tabs (only active pillar expands below) -->
          <div class="grid grid-cols-2 lg:grid-cols-4 gap-2">
            <button type="button" data-dl-blueprint-pillar="themes"
              class="text-left p-2.5 rounded-xl border-2 border-[#4E3626] cursor-pointer transition-all ${activePillar === 'themes' ? 'bg-[#F1D27A] shadow-[2px_2px_0_#4E3626]' : 'bg-[#F3ECE0] hover:bg-[#F1D27A]/40'}">
              <div class="flex items-center justify-between gap-1">
                <span class="text-[11px] font-black truncate">${esc(tr('1. Temas (8×8)', '1. Themes (8×8)'))}</span>
                <span class="text-[10px] font-black tabular-nums px-1.5 rounded bg-[#FCF8F0] border border-[#4E3626]/50">${totalThemeCards}/${totalThemeTarget}</span>
              </div>
              <div class="text-[10px] font-semibold text-muted truncate mt-0.5">${esc(tr(`${themePkgs.length} pacote(s) ativo(s)`, `${themePkgs.length} active package(s)`))}</div>
            </button>
            <button type="button" data-dl-blueprint-pillar="utility"
              class="text-left p-2.5 rounded-xl border-2 border-[#4E3626] cursor-pointer transition-all ${activePillar === 'utility' ? 'bg-[#F1D27A] shadow-[2px_2px_0_#4E3626]' : 'bg-[#F3ECE0] hover:bg-[#F1D27A]/40'}">
              <div class="flex items-center justify-between gap-1">
                <span class="text-[11px] font-black truncate">${esc(tr('2. Utilidade', '2. Utility'))}</span>
                <span class="text-[10px] font-black tabular-nums px-1.5 rounded bg-[#FCF8F0] border border-[#4E3626]/50">${utilityTotal}/${utilityTargetTotal}</span>
              </div>
              <div class="text-[10px] font-semibold text-muted truncate mt-0.5">${esc(tr('Ramp · Draw · Interação', 'Ramp · Draw · Interaction'))}</div>
            </button>
            <button type="button" data-dl-blueprint-pillar="lands"
              class="text-left p-2.5 rounded-xl border-2 border-[#4E3626] cursor-pointer transition-all ${activePillar === 'lands' ? 'bg-[#F1D27A] shadow-[2px_2px_0_#4E3626]' : 'bg-[#F3ECE0] hover:bg-[#F1D27A]/40'}">
              <div class="flex items-center justify-between gap-1">
                <span class="text-[11px] font-black truncate">${esc(tr('3. Base de Mana', '3. Landbase'))}</span>
                <span class="text-[10px] font-black tabular-nums px-1.5 rounded bg-[#FCF8F0] border border-[#4E3626]/50">${landSlot.count}/${landSlot.target}</span>
              </div>
              <div class="text-[10px] font-semibold text-muted truncate mt-0.5">${esc(tr('Terrenos & Básicos', 'Lands & Basics'))}</div>
            </button>
            <button type="button" data-dl-blueprint-pillar="gc"
              class="text-left p-2.5 rounded-xl border-2 border-[#4E3626] cursor-pointer transition-all ${activePillar === 'gc' ? 'bg-[#F1D27A] shadow-[2px_2px_0_#4E3626]' : 'bg-[#F3ECE0] hover:bg-[#F1D27A]/40'}">
              <div class="flex items-center justify-between gap-1">
                <span class="text-[11px] font-black truncate">${esc(tr('4. Game Changers', '4. Game Changers'))}</span>
                <span class="text-[10px] font-black tabular-nums px-1.5 rounded ${gcStatus.isOverLimit ? 'bg-[#D7653A] text-[#FCF8F0]' : 'bg-[#FCF8F0]'} border border-[#4E3626]/50">${esc(gcStatus.counterText)}</span>
              </div>
              <div class="text-[10px] font-semibold text-muted truncate mt-0.5">B${gcStatus.effectiveBracket} · ${esc(isEn() ? gcStatus.bracketDef.nameEn : gcStatus.bracketDef.namePt)}</div>
            </button>
          </div>
        `}

        ${bpCollapsed ? '' : (isEmptyDeck && cmdDisplayLabel ? `
          <div class="p-3 rounded-xl bg-[#F3ECE0] border-[1.5px] border-[#4E3626] flex items-center justify-between gap-3 flex-wrap">
            <div class="flex items-center gap-2.5 min-w-0">
              ${commanders[0] && commanders[0].imageSmall
                ? `<img src="${esc(commanders[0].imageSmall)}" alt="${esc(cmdDisplayLabel)}" class="w-10 rounded-md border border-[#4E3626] shrink-0 aspect-[488/680] object-cover bg-[#FCF8F0]" />`
                : ''}
              <div class="min-w-0">
                <div class="text-xs font-black truncate">${esc(tr(`Construindo para: ${cmdDisplayLabel}`, `Building for: ${cmdDisplayLabel}`))}</div>
                <div class="text-[11px] font-semibold text-muted">
                  ${esc(previewLoading
                    ? tr('Lendo tipo e texto do comandante no Scryfall para sugerir temas...', 'Reading commander type & oracle text on Scryfall to suggest themes...')
                    : tr('Escolha os temas sugeridos abaixo, navegue pelas cartas ou adicione o comandante à Zona de Comando para começar.', 'Pick suggested themes below, browse cards, or seed your commander into the Command Zone to start.'))}
                </div>
              </div>
            </div>
            <button type="button" data-dl-seed-commander="${esc(deckKey)}"
              class="nb-btn nb-btn-yellow px-3 py-1.5 text-xs shrink-0">
              ${esc(tr('+ Iniciar com Comandante', '+ Start with Commander'))}
            </button>
          </div>
        ` : '')}

        <!-- SECTION 1: THEME PACKAGES (8×8) -->
        ${!bpCollapsed && activePillar === 'themes' ? `<div class="space-y-2.5">` : '<div class="hidden">'}
          <div class="flex items-center justify-between gap-2 flex-wrap">
            <div class="flex items-center gap-2">
              <span class="text-xs font-black uppercase tracking-wider">${esc(tr('1. Pacotes de Tema (8×8)', '1. Theme Packages (8×8)'))}</span>
              <span class="px-1.5 py-0.2 rounded text-[10px] badge-pop-yellow tabular-nums">${totalThemeCards}/${totalThemeTarget}</span>
            </div>
            <button type="button" data-dl-toggle-new-pkg="1"
              class="nb-btn ${state.deckShowNewPkgForm ? 'nb-btn-black' : 'nb-btn-yellow'} px-2.5 py-1 text-[11px] inline-flex items-center gap-1">
              ${plusSvg(11)}
              <span>${esc(state.deckShowNewPkgForm ? tr('Fechar', 'Close') : tr('Novo Pacote', 'Add Package'))}</span>
            </button>
          </div>

          <!-- Dynamic Commander-Driven Theme Suggestions -->
          <div class="p-2.5 rounded-xl bg-[#F3ECE0] border border-[#DCCBAE] space-y-2">
            <div class="flex items-center justify-between gap-2 flex-wrap">
              <div class="text-[10px] font-black uppercase tracking-wider text-muted">
                ${esc(cmdDisplayLabel
                  ? tr(`Sugestões para ${cmdDisplayLabel} (clique para ativar)`, `Theme suggestions for ${cmdDisplayLabel} (click to toggle)`)
                  : tr('Sugestões de temas (clique para adicionar / remover)', 'Theme suggestions (click to toggle package)'))}
              </div>
              <button type="button" data-dl-toggle-all-themes="1"
                class="text-[10px] font-black underline text-muted hover:text-[#4E3626] cursor-pointer">
                ${esc(state.deckShowAllThemeCatalog
                  ? tr('Ocultar catálogo completo', 'Hide full catalog')
                  : tr('+ Ver catálogo completo', '+ View full catalog'))}
              </button>
            </div>
            <div class="flex items-center gap-1.5 flex-wrap">
              ${suggestions.map(s => {
                const isActive = activePkgIds.has(s.id.toLowerCase());
                const lbl = isEn() ? s.labelEn : s.labelPt;
                const matchHint = !isActive && s.deckMatches > 0 ? ` (${s.deckMatches})` : '';
                return `
                  <button type="button"
                    data-dl-toggle-theme-pkg="${esc(s.id)}"
                    data-pkg-name="${esc(lbl)}"
                    data-pkg-query="${esc(s.query)}"
                    data-deck-key="${esc(deckKey)}"
                    class="nb-pill px-2.5 py-0.5 text-[11px] inline-flex items-center gap-1 transition-all ${isActive ? 'nb-pill-active !bg-[#C8CF7A] !text-[#263117]' : ''}">
                    <span>${isActive ? '✓' : '+'}</span>
                    <span>${esc(lbl)}${esc(matchHint)}</span>
                  </button>
                `;
              }).join('')}
            </div>
            ${extraCatalog.length ? `
              <div class="pt-2 border-t border-[#DCCBAE] space-y-1.5">
                <div class="text-[10px] font-black uppercase tracking-wider text-muted">
                  ${esc(tr('Outros temas do catálogo', 'More catalog themes'))}
                </div>
                <div class="flex items-center gap-1.5 flex-wrap">
                  ${extraCatalog.map(item => {
                    const isActive = activePkgIds.has(item.id.toLowerCase());
                    const lbl = isEn() ? item.labelEn : item.labelPt;
                    return `
                      <button type="button"
                        data-dl-toggle-theme-pkg="${esc(item.id)}"
                        data-pkg-name="${esc(lbl)}"
                        data-pkg-query="${esc(item.query)}"
                        data-deck-key="${esc(deckKey)}"
                        class="nb-pill px-2 py-0.5 text-[10px] inline-flex items-center gap-1 transition-all ${isActive ? 'nb-pill-active !bg-[#C8CF7A] !text-[#263117]' : 'opacity-85'}">
                        <span>${isActive ? '✓' : '+'}</span>
                        <span>${esc(lbl)}</span>
                      </button>
                    `;
                  }).join('')}
                </div>
              </div>
            ` : ''}
          </div>

          <!-- Custom Package Creator Form -->
          ${state.deckShowNewPkgForm ? `
            <div class="nb-subtle p-3 space-y-2 border-2 border-[#4E3626]">
              <div class="grid grid-cols-1 sm:grid-cols-6 gap-2">
                <div class="sm:col-span-2">
                  <label for="dl-new-pkg-name" class="block text-[10px] font-black uppercase text-muted mb-0.5">${esc(tr('Nome do Pacote', 'Package Name'))}</label>
                  <input id="dl-new-pkg-name" type="text" maxlength="40" value="${esc(state.deckNewPkgName || '')}"
                    placeholder="${esc(tr('Ex.: Proteção, Tesouros, Combos...', 'e.g. Protection, Treasures, Combos...'))}"
                    class="w-full px-2.5 py-1.5 text-xs bg-[#FCF8F0]" />
                </div>
                <div class="sm:col-span-1">
                  <label for="dl-new-pkg-target" class="block text-[10px] font-black uppercase text-muted mb-0.5">${esc(tr('Meta', 'Target'))}</label>
                  <input id="dl-new-pkg-target" type="number" min="1" max="40" value="${esc(state.deckNewPkgTarget || '8')}"
                    class="w-full px-2.5 py-1.5 text-xs bg-[#FCF8F0] tabular-nums" />
                </div>
                <div class="sm:col-span-3">
                  <label for="dl-new-pkg-query" class="block text-[10px] font-black uppercase text-muted mb-0.5">${esc(tr('Busca Scryfall (opcional)', 'Scryfall Query (optional)'))}</label>
                  <div class="flex items-center gap-1.5">
                    <input id="dl-new-pkg-query" type="text" maxlength="200" value="${esc(state.deckNewPkgQuery || '')}"
                      placeholder="${esc(tr('Ex.: o:"treasure token" ou otag:protection', 'e.g. o:"treasure token" or otag:protection'))}"
                      class="flex-1 min-w-0 px-2.5 py-1.5 text-xs font-mono bg-[#FCF8F0]" />
                    <button type="button" id="btn-dl-create-theme-pkg" data-deck-key="${esc(deckKey)}"
                      class="nb-btn nb-btn-yellow px-3 py-1.5 text-xs shrink-0">${esc(tr('Criar', 'Create'))}</button>
                  </div>
                </div>
              </div>
            </div>
          ` : ''}

          <!-- Active Theme Package Cards -->
          ${themePkgs.length ? `
            <div class="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-2.5">
              ${themePkgs.map(pkg => {
                const pkgEntries = cardsByPkgId.get(pkg.id.toLowerCase()) || [];
                const cnt = pkgEntries.reduce((a, e) => a + (Number(e.card.qty) || 1), 0);
                const autoCnt = pkgEntries.filter(e => e.auto).reduce((a, e) => a + (Number(e.card.qty) || 1), 0);
                const pct = pkg.target > 0 ? Math.min(100, Math.round((cnt / pkg.target) * 100)) : 100;
                const diff = cnt - pkg.target;
                const statusCls = Math.abs(diff) <= 1 ? 'badge-win' : (diff < -2 ? 'badge-loss' : 'badge-pop-yellow');
                const barCol = Math.abs(diff) <= 1 ? '#4A5530' : (diff < -2 ? '#D7653A' : '#E2A64B');
                const busy = state.deckAutofillBusyPkg === pkg.id;
                return `
                  <div class="rounded-xl p-3 bg-[#F3ECE0] border-[1.5px] border-[#4E3626] space-y-2">
                    <div class="flex items-center justify-between gap-1.5">
                      <div class="flex items-center gap-1.5 min-w-0 flex-wrap">
                        <span class="text-xs font-black truncate">${esc(pkg.name)}</span>
                        <span class="px-1.5 py-0.2 rounded text-[10px] font-black tabular-nums shrink-0 ${statusCls}">${cnt}/${pkg.target}</span>
                        ${autoCnt > 0 ? `<span class="px-1.5 py-0.2 rounded text-[9px] font-extrabold bg-[#FCF8F0] border border-[#4E3626]/40 text-muted shrink-0" data-tip="${esc(tr(`${autoCnt} carta(s) já existentes no seu deck foram detectadas automaticamente pelos dados do Scryfall.`, `${autoCnt} existing card(s) in your deck were auto-detected from Scryfall oracle/type data.`))}">Auto ${autoCnt}</span>` : ''}
                      </div>
                      <button type="button" data-dl-remove-theme-pkg="${esc(pkg.id)}" data-deck-key="${esc(deckKey)}"
                        data-tip="${esc(tr('Remover pacote (as cartas continuam no deck)', 'Remove package (cards stay in deck)'))}"
                        class="w-5 h-5 rounded hover:bg-[#F6DFD7] text-[#D7653A] inline-flex items-center justify-center text-xs font-black cursor-pointer shrink-0">×</button>
                    </div>
                    <div class="h-1.5 rounded-full bg-[#FCF8F0] border border-[#4E3626]/30 overflow-hidden">
                      <div class="h-full bilio-progress-fill" style="width:${pct}%;background:${barCol};"></div>
                    </div>
                    <div class="flex items-center gap-1.5 flex-wrap">
                      <button type="button" data-dl-open-browser-pkg="${esc(pkg.id)}" data-browser-title="${esc(pkg.name)}" data-browser-query="${esc(pkg.query)}" data-browser-target="${pkg.target}" data-deck-key="${esc(deckKey)}"
                        class="nb-btn nb-btn-yellow px-2.5 py-1 text-[11px] inline-flex items-center gap-1">
                        ${plusSvg(10)}<span>${esc(tr('Navegar páginas', 'Browse pages'))}</span>
                      </button>
                      <button type="button" data-dl-autofill-pkg="${esc(pkg.id)}" data-autofill-title="${esc(pkg.name)}" data-autofill-query="${esc(pkg.query)}" data-autofill-target="${pkg.target}" data-deck-key="${esc(deckKey)}" ${busy ? 'disabled' : ''}
                        data-tip="${esc(tr(`Preenche automaticamente até ${pkg.target} cartas populares no Scryfall (EDHREC) para este pacote — com botão Desfazer.`, `Auto-fills up to ${pkg.target} top EDHREC cards on Scryfall for this package — with 1-click Undo.`))}"
                        class="nb-btn nb-btn-black px-2.5 py-1 text-[11px] inline-flex items-center gap-1 ${busy ? 'opacity-70' : ''}">
                        ${sparklesSvg(11)}<span>${esc(busy ? tr('Preenchendo...', 'Filling...') : tr('Preencher', 'Auto-Fill'))}</span>
                      </button>
                    </div>
                    ${pkgEntries.length ? `
                      <div class="flex items-center gap-1 flex-wrap pt-1 border-t border-[#DCCBAE]">
                        ${pkgEntries.slice(0, 10).map(({ card: c }) => `
                          <button type="button" data-dl-preview-card="${esc(c.name)}"
                            class="px-1.5 py-0.2 rounded bg-[#FCF8F0] hover:bg-[#F1D27A] border border-[#4E3626]/40 text-[10px] font-bold truncate max-w-[140px] cursor-pointer">${esc(c.name)}</button>
                        `).join('')}
                        ${pkgEntries.length > 10 ? `<span class="text-[10px] font-bold text-muted" data-tip="${esc(pkgEntries.slice(10).map(e => e.card.name).join(', '))}">+${pkgEntries.length - 10}</span>` : ''}
                      </div>
                    ` : `
                      <div class="text-[10px] font-semibold text-muted">${esc(tr('Nenhuma carta do deck atual corresponde ainda — use "Navegar páginas" ou "Preencher".', 'No existing deck cards matched yet — use "Browse pages" or "Auto-Fill".'))}</div>
                    `}
                  </div>
                `;
              }).join('')}
            </div>
          ` : `
            <div class="px-3 py-2.5 rounded-xl bg-[#FCF8F0] border border-dashed border-[#4E3626]/50 text-xs font-semibold text-muted">
              ${esc(tr('Selecione uma sugestão acima (ex.: Legends Matter, Tokens, Goblins) ou clique em "+ Novo Pacote" para estruturar o tema 8×8 do seu deck.', 'Pick a suggestion above or click "+ Add Package" to structure your deck’s 8×8 theme packages.'))}
            </div>
          `}
        </div>

        <!-- SECTION 2: UTILITY PACKAGES (Ramp, Card Draw, Interaction) -->
        ${!bpCollapsed && activePillar === 'utility' ? '<div class="space-y-2">' : '<div class="hidden">'}
          <span class="text-xs font-black uppercase tracking-wider">${esc(tr('2. Utilidade (Motor do Deck)', '2. Utility (Deck Engine)'))}</span>
          <div class="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
            ${utilitySlots.map(slot => {
              const pct = slot.target > 0 ? Math.min(100, Math.round((slot.count / slot.target) * 100)) : 100;
              const diff = slot.count - slot.target;
              const statusCls = Math.abs(diff) <= 1 ? 'badge-win' : (diff < -2 ? 'badge-loss' : 'badge-pop-yellow');
              const barColor = Math.abs(diff) <= 1 ? '#4A5530' : (diff < -2 ? '#D7653A' : '#E2A64B');
              const q = UTILITY_PACKAGE_QUERIES[slot.key] || slot.scryfallHint || '';
              const busy = state.deckAutofillBusyPkg === slot.key;
              return `
                <div class="rounded-xl p-2.5 bg-[#F3ECE0] border-[1.5px] border-[#4E3626] space-y-2">
                  <div class="flex items-center justify-between gap-1">
                    <span class="text-xs font-black truncate">${esc(slot.label)}</span>
                    <span class="px-1.5 py-0.2 rounded text-[10px] font-black tabular-nums ${statusCls}">${slot.count}/${slot.target}</span>
                  </div>
                  <div class="h-1.5 rounded-full bg-[#FCF8F0] border border-[#4E3626]/30 overflow-hidden">
                    <div class="h-full bilio-progress-fill" style="width:${pct}%;background:${barColor};"></div>
                  </div>
                  <div class="flex items-center justify-between gap-1.5 flex-wrap">
                    <span class="text-[10px] font-bold text-muted">${diff === 0 ? esc(tr('Na meta', 'On target')) : (diff > 0 ? `+${diff}` : `${diff}`)}</span>
                    <div class="inline-flex items-center gap-1">
                      <button type="button" data-dl-open-browser-pkg="${esc(slot.key)}" data-browser-title="${esc(slot.label)}" data-browser-query="${esc(q)}" data-browser-target="${slot.target}" data-deck-key="${esc(deckKey)}"
                        class="px-2 py-0.5 rounded-md text-[10px] font-black bg-[#FCF8F0] border border-[#4E3626] hover:bg-[#F1D27A] cursor-pointer inline-flex items-center gap-0.5">
                        ${plusSvg(9)}<span>${esc(tr('Navegar', 'Browse'))}</span>
                      </button>
                      <button type="button" data-dl-autofill-pkg="${esc(slot.key)}" data-autofill-title="${esc(slot.label)}" data-autofill-query="${esc(q)}" data-autofill-target="${slot.target}" data-deck-key="${esc(deckKey)}" ${busy ? 'disabled' : ''}
                        class="px-2 py-0.5 rounded-md text-[10px] font-black bg-[#4E3626] text-[#F1D27A] hover:opacity-90 cursor-pointer inline-flex items-center gap-0.5 ${busy ? 'opacity-65' : ''}">
                        ${sparklesSvg(9)}<span>${esc(busy ? '...' : tr('Preencher', 'Fill'))}</span>
                      </button>
                    </div>
                  </div>
                </div>
              `;
            }).join('')}
          </div>
        </div>

        <!-- SECTION 3: LANDBASE (Auto Basics + Smart Land Shortcuts) -->
        ${!bpCollapsed && activePillar === 'lands' ? '<div class="space-y-2">' : '<div class="hidden">'}
          <div class="flex items-center justify-between gap-2 flex-wrap">
            <div class="flex items-center gap-2">
              <span class="text-xs font-black uppercase tracking-wider">${esc(tr('3. Base de Mana (Terrenos)', '3. Landbase'))}</span>
              <span class="px-1.5 py-0.2 rounded text-[10px] font-black tabular-nums ${Math.abs(landDiff) <= 1 ? 'badge-win' : (landDiff < -2 ? 'badge-loss' : 'badge-pop-yellow')}">${landSlot.count}/${landSlot.target}</span>
            </div>
            <div class="flex items-center gap-1.5 flex-wrap">
              <button type="button" data-dl-auto-basics="${esc(deckKey)}"
                data-tip="${esc(tr(`Balanceia terrenos básicos automaticamente pelos símbolos de mana das suas cartas até atingir ${landSlot.target} terrenos.`, `Balances basic lands automatically from your mana pips to reach ${landSlot.target} lands.`))}"
                class="nb-btn nb-btn-green px-2.5 py-1 text-[11px] inline-flex items-center gap-1">
                ${sparklesSvg(11)}
                <span>${esc(tr('Auto Basics', 'Auto Basics'))}</span>
              </button>
              <button type="button" data-dl-open-browser-pkg="lands" data-browser-title="${esc(tr('Terrenos', 'Lands'))}" data-browser-query="${esc(UTILITY_PACKAGE_QUERIES.lands)}" data-browser-target="${landSlot.target}" data-deck-key="${esc(deckKey)}"
                class="nb-btn nb-btn-yellow px-2.5 py-1 text-[11px] inline-flex items-center gap-1">
                ${plusSvg(10)}<span>${esc(tr('Navegar Terrenos', 'Browse Lands'))}</span>
              </button>
            </div>
          </div>
          <div class="h-1.5 rounded-full bg-[#FCF8F0] border border-[#4E3626]/30 overflow-hidden">
            <div class="h-full bilio-progress-fill" style="width:${landPct}%;background:${landBarCol};"></div>
          </div>
          ${ddRenderBasicLandsPanel(deckKey, safeCards, { allowedColors: getDeckColorIdentity(deckKey), isCmdFormat: true })}
          <div class="flex items-center gap-1.5 flex-wrap">
            <span class="text-[10px] font-black uppercase text-muted">${esc(tr('Atalhos de terrenos:', 'Land shortcuts:'))}</span>
            ${LANDBASE_SHORTCUTS.map(ls => `
              <button type="button" data-dl-open-browser-pkg="lands" data-browser-title="${esc(`${tr('Terrenos', 'Lands')} · ${isEn() ? ls.labelEn : ls.labelPt}`)}" data-browser-query="${esc(ls.query)}" data-browser-target="${landSlot.target}" data-deck-key="${esc(deckKey)}"
                class="nb-pill px-2.5 py-0.5 text-[11px]">
                ${esc(isEn() ? ls.labelEn : ls.labelPt)}
              </button>
            `).join('')}
          </div>
        </div>

        <!-- SECTION 4: GAME CHANGERS (Official Dec 2026 Brackets — 5 Categories) -->
        ${!bpCollapsed && activePillar === 'gc' ? '<div class="space-y-2">' : '<div class="hidden">'}
          <div class="flex items-center justify-between gap-2 flex-wrap">
            <div class="flex items-center gap-2 flex-wrap">
              <span class="text-xs font-black uppercase tracking-wider">${esc(tr('4. Game Changers (Brackets)', '4. Game Changers (Brackets)'))}</span>
              <span class="px-1.5 py-0.2 rounded text-[10px] font-black tabular-nums ${gcStatus.isOverLimit ? 'badge-loss' : (gcStatus.gcCount > 0 ? 'badge-pop-purple' : 'badge-neutral')}">${esc(gcStatus.counterText)}</span>
              <span class="px-1.5 py-0.2 rounded text-[10px] font-black border border-[#4E3626]/50 bg-[#F3ECE0] text-[#4E3626]">
                B${gcStatus.effectiveBracket} · ${esc(isEn() ? gcStatus.bracketDef.nameEn : gcStatus.bracketDef.namePt)}
              </span>
              ${(gcStatus.fastManaCount > 0 || gcStatus.effectiveBracket === 3 || gcStatus.effectiveBracket === 4) ? `
                <span class="px-1.5 py-0.2 rounded text-[10px] font-black tabular-nums ${gcStatus.fastManaExceeded ? 'badge-loss' : 'badge-pop-yellow'}"
                  data-tip="${esc(tr('Fast Mana Permanente: 0 em B1–B3 (Clash), máx. 3 em B4 (High-Power), sem limite em B5 (Unlimited).', 'Permanent Fast Mana: 0 in B1–B3 (Clash), max 3 in B4 (High-Power), unlimited in B5 (Unlimited).'))}" data-tip-fast="1">
                  Fast Mana ${esc(gcStatus.fastManaText)}
                </span>
              ` : ''}
            </div>
            <button type="button" data-dl-open-gc-browser="all" data-deck-key="${esc(deckKey)}"
              class="nb-btn nb-btn-yellow px-2.5 py-1 text-[11px] inline-flex items-center gap-1">
              ${plusSvg(10)}<span>${esc(tr('Navegar Game Changers', 'Browse Game Changers'))}</span>
            </button>
          </div>
          <div class="h-1.5 rounded-full bg-[#FCF8F0] border border-[#4E3626]/30 overflow-hidden">
            <div class="h-full bilio-progress-fill" style="width:${gcPct}%;background:${gcBarCol};"></div>
          </div>
          ${gcStatus.warnings.length ? `
            <div class="p-2 rounded-lg bg-[#F6DFD7] border border-[#D7653A] text-[10px] font-bold text-[#4E3626] space-y-0.5">
              ${gcStatus.warnings.map(w => `<div>! ${esc(w)}</div>`).join('')}
            </div>
          ` : ''}
          <div class="flex items-center gap-1.5 flex-wrap">
            <span class="text-[10px] font-black uppercase text-muted">${esc(tr('Categorias oficiais:', 'Official categories:'))}</span>
            <button type="button" data-dl-open-gc-browser="all" data-deck-key="${esc(deckKey)}"
              class="nb-pill px-2 py-0.5 text-[11px]">+ ${esc(tr('Todas (59)', 'All (59)'))}</button>
            ${GC_CATEGORY_ORDER.map(catKey => {
              const cnt = (gcStatus.byCategory[catKey] || []).length;
              const lbl = getGameChangerCategoryLabel(catKey, { short: true });
              return `
                <button type="button" data-dl-open-gc-browser="${esc(catKey)}" data-deck-key="${esc(deckKey)}"
                  class="nb-pill px-2 py-0.5 text-[11px] ${cnt > 0 ? 'nb-pill-active' : ''}">
                  ${cnt > 0 ? `✓ ${esc(lbl)} (${cnt})` : `+ ${esc(lbl)}`}
                </button>
              `;
            }).join('')}
          </div>
          ${gcStatus.gcCards.length ? `
            <div class="flex items-center gap-1 flex-wrap pt-1 border-t border-[#DCCBAE]">
              ${gcStatus.gcCards.map(c => {
                const cDef = GC_CATEGORY_DEFS[c.gcCategory];
                return `
                  <button type="button" data-dl-preview-card="${esc(c.name)}"
                    data-tip="${esc(`${c.name} · ${getGameChangerCategoryLabel(c.gcCategory)}`)}"
                    class="px-1.5 py-0.2 rounded bg-[#FCF8F0] hover:bg-[#F1D27A] border border-[#4E3626]/50 text-[10px] font-bold inline-flex items-center gap-1 cursor-pointer">
                    <span class="w-2 h-2 rounded-full shrink-0" style="background:${cDef ? cDef.bg : '#9B4D96'};"></span>
                    <span class="truncate max-w-[140px]">${esc(c.name)}</span>
                  </button>
                `;
              }).join('')}
            </div>
          ` : ''}
        </div>
      </div>
    </section>

    ${undoSnap ? `
      <div id="dl-undo-floating-bar"
        class="fixed bottom-4 left-1/2 -translate-x-1/2 z-40 inline-flex items-center gap-1.5 bilio-slide-up">
        <button type="button" id="btn-dl-undo-action"
          data-tip="${esc(undoSnap.label)}"
          class="nb-btn nb-btn-yellow px-3.5 py-1.5 text-xs inline-flex items-center gap-1.5 shadow-[3px_3px_0_#4E3626]">
          ${undoSvg(13)}<span>${esc(tr('Desfazer', 'Undo'))}</span>
        </button>
        <button type="button" id="btn-dl-dismiss-undo"
          class="nb-btn px-2 py-1.5 text-xs font-black" aria-label="${esc(tr('Fechar', 'Close'))}">×</button>
      </div>
    ` : ''}
  `;
}

export function ddRenderDeckBuilderPanel(deckKey, cards, legalityReport, { isCmdFormat = true, formatKey = 'commander', commanders = [] } = {}) {
  const activeFmt = getActiveFormat();
  const fmtLabel = tr(activeFmt.pt, activeFmt.en);
  const strict = state.deckBuilderStrictRules !== false;
  const results = Array.isArray(state.deckBuilderResults) ? state.deckBuilderResults : [];
  const replaceTarget = (state.decklistReplaceTarget && state.decklistReplaceDeck === deckKey) ? String(state.decklistReplaceTarget) : '';
  const allowedColors = (legalityReport && Array.isArray(legalityReport.allowedColors) && legalityReport.allowedColors.length)
    ? legalityReport.allowedColors
    : getDeckColorIdentity(deckKey);

  const quickPresets = isCmdFormat
    ? [
        { label: tr('Comandantes', 'Commanders'), q: 'is:commander' },
        { label: 'Game Changers', q: 'is:gamechanger', isGc: true },
        { label: 'Ramp', q: 'otag:ramp' },
        { label: 'Card Draw', q: 'otag:draw' },
        { label: tr('Remoção', 'Removal'), q: 'otag:removal' },
        { label: 'Board Wipe', q: 'otag:board-wipe' },
        { label: tr('Terrenos', 'Lands'), q: 't:land' },
        { label: tr('Tutores', 'Tutors'), q: 'otag:tutor' }
      ]
    : [
        { label: tr('Criaturas', 'Creatures'), q: 't:creature' },
        { label: tr('Remoção', 'Removal'), q: 'otag:removal' },
        { label: 'Draw', q: 'otag:draw' },
        { label: tr('Terrenos', 'Lands'), q: 't:land' }
      ];

  return `
    <section id="dl-deck-builder-panel" class="nb-folder">
      <div class="nb-folder-tab" style="background:#F1D27A"></div>
      <div class="nb-folder-body p-4 space-y-3">
        <div class="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-2.5 border-b-2 border-[#DCCBAE]">
          <div class="space-y-0.5">
            <div class="flex items-center gap-2 flex-wrap">
              <h3 class="text-sm font-black">${esc(tr('Busca Rápida de Cartas (Scryfall)', 'Quick Card Search (Scryfall)'))}</h3>
              <span class="px-2 py-0.2 rounded text-[10px] badge-pop-purple">${esc(fmtLabel)}</span>
              ${isCmdFormat && allowedColors.length ? renderManaIdentityHtml(allowedColors, { size: 'sm' }) : ''}
            </div>
            <p class="text-[11px] font-semibold text-muted">
              ${esc(tr('Pesquise por nome ou abra o Navegador Paginado completo para explorar centenas de cartas com paginação.', 'Search by card name or open the full Paginated Browser to explore hundreds of cards across pages.'))}
            </p>
          </div>
          <div class="flex items-center gap-1.5 flex-wrap">
            <button type="button" data-dl-open-browser-pkg="" data-browser-title="${esc(tr('Explorar Cartas no Scryfall', 'Explore Scryfall Cards'))}" data-browser-query="${esc(state.deckBuilderQuery || 't:creature')}" data-browser-target="0" data-deck-key="${esc(deckKey)}"
              class="nb-btn nb-btn-green px-2.5 py-1 text-[11px] inline-flex items-center gap-1">
              ${searchSvg(11)}<span>${esc(tr('Navegador Paginado', 'Paginated Browser'))}</span>
            </button>
            <button type="button" data-dl-toggle-strict="1"
              class="nb-pill px-2.5 py-1 text-[11px] inline-flex items-center gap-1 ${strict ? 'nb-pill-active' : ''}">
              ${shieldSvg(11)}
              <span>${esc(strict ? tr('Regras: ON', 'Rules: ON') : tr('Regras: OFF', 'Rules: OFF'))}</span>
            </button>
            ${cards.length ? `
              <button type="button" data-dl-toggle-builder="1" class="nb-btn px-2.5 py-1 text-xs">
                ${esc(tr('Recolher', 'Collapse'))}
              </button>
            ` : ''}
          </div>
        </div>

        ${replaceTarget ? `
          <div class="p-2.5 rounded-lg bg-[#F1D27A]/45 border-[1.5px] border-[#4E3626] flex items-center justify-between gap-2 flex-wrap">
            <div class="text-xs font-extrabold">
              ${esc(tr(`Substituindo linha não encontrada: "${replaceTarget}" — escolha a carta abaixo para substituir no mesmo lugar.`, `Replacing unresolved line: "${replaceTarget}" — pick a card below to replace it in place.`))}
            </div>
            <button type="button" data-dl-cancel-replace="1" class="nb-btn px-2 py-0.5 text-[11px] shrink-0">
              ${esc(tr('Cancelar', 'Cancel'))}
            </button>
          </div>
        ` : ''}

        <div class="flex items-center gap-2 flex-wrap">
          <input id="dl-builder-search-input" type="search" maxlength="140"
            value="${esc(state.deckBuilderQuery || '')}"
            placeholder="${esc(tr('Buscar carta no Scryfall (ex.: Sol Ring, Goblin Matron, otag:ramp)...', 'Search Scryfall (e.g. Sol Ring, Goblin Matron, otag:ramp)...'))}"
            class="w-full sm:flex-1 min-w-0 px-3 py-2 text-xs font-bold bg-[#FCF8F0]" />
          <button type="button" id="btn-dl-builder-search" data-deck-key="${esc(deckKey)}" ${state.deckBuilderLoading ? 'disabled' : ''}
            class="nb-btn nb-btn-yellow px-3.5 py-2 text-xs inline-flex items-center gap-1.5 shrink-0">
            ${searchSvg(13)}
            <span>${esc(state.deckBuilderLoading ? tr('Buscando...', 'Searching...') : tr('Buscar no Scryfall', 'Search Scryfall'))}</span>
          </button>
        </div>

        <div class="flex items-center gap-1.5 flex-wrap">
          <span class="text-[10px] font-black uppercase tracking-wider text-muted">${esc(tr('Atalhos:', 'Presets:'))}</span>
          ${quickPresets.map(pr => pr.isGc ? `
            <button type="button" data-dl-open-gc-browser="all" data-deck-key="${esc(deckKey)}"
              class="nb-pill px-2 py-0.5 text-[11px] font-black" style="border-color:#9B4D96;color:#7C3AED;">+ ${esc(pr.label)}</button>
          ` : `
            <button type="button" data-dl-open-browser-pkg="" data-browser-title="${esc(pr.label)}" data-browser-query="${esc(pr.q)}" data-browser-target="0" data-deck-key="${esc(deckKey)}"
              class="nb-pill px-2 py-0.5 text-[11px]">+ ${esc(pr.label)}</button>
          `).join('')}
        </div>

        ${state.deckBuilderError ? `
          <div class="p-2.5 rounded-lg bg-[#F6DFD7] border border-[#4E3626] text-xs font-extrabold text-[#4E3626]">
            ${esc(state.deckBuilderError)}
          </div>
        ` : ''}

        ${state.deckBuilderLoading ? `
          <div class="p-4 text-center">
            ${renderBilioSpinner({
              size: 'sm',
              compact: true,
              label: tr('Consultando Scryfall com as regras do formato...', 'Querying Scryfall with format rules...')
            })}
          </div>
        ` : (results.length ? `
          <div class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5 max-h-[420px] overflow-y-auto scroll-thin pr-1">
            ${results.map((c, rIdx) => {
              const checkMain = validateCardAddition(c, cards, { targetZone: 'main', deckKey, formatKey, strictRules: strict });
              const checkCmd = isCmdFormat
                ? validateCardAddition(c, cards, { targetZone: 'commander', deckKey, formatKey, strictRules: strict })
                : { ok: false };
              let cmdActionLabel = tr('Definir Cmd', 'Set Cmd');
              if (checkCmd.ok && commanders.length === 1) {
                const pair = canPairAsCommanders(commanders[0], c, formatKey);
                cmdActionLabel = pair.ok ? tr('+ 2º Cmd (Partner)', '+ 2nd Cmd (Partner)') : tr('Trocar Cmd', 'Replace Cmd');
              }
              const altZone = isCmdFormat ? 'wishlist' : 'sideboard';
              const altLabel = isCmdFormat ? tr('+ Wishlist', '+ Wishlist') : tr('+ Sideboard', '+ Sideboard');
              return `
                <div class="rounded-xl p-2 bg-[#F3ECE0] border-[1.5px] border-[#4E3626] flex gap-2 items-start">
                  ${c.imageSmall
                    ? `<img src="${esc(c.imageSmall)}" alt="${esc(c.name)}" loading="lazy" class="w-14 rounded-lg border border-[#4E3626] shrink-0 aspect-[488/680] object-cover bg-[#FCF8F0]" />`
                    : `<div class="w-14 rounded-lg border border-[#4E3626] shrink-0 aspect-[488/680] bg-[#FCF8F0]"></div>`}
                  <div class="min-w-0 flex-1 space-y-1.5">
                    <div>
                      <div class="text-xs font-black leading-tight truncate" title="${esc(c.flavorName || c.name)}">${esc(c.flavorName || c.name)}</div>
                      ${c.flavorName && c.flavorName.toLowerCase() !== String(c.name || '').toLowerCase() ? `
                        <div class="text-[10px] font-bold text-muted truncate">${esc(c.name)}</div>
                      ` : ''}
                      <div class="text-[10px] font-bold text-muted truncate">${esc(c.typeLine || '')}</div>
                      ${c.manaCost ? `<div class="text-[10px] font-mono font-bold text-muted">${esc(c.manaCost.replace(/[{}]/g, ''))}</div>` : ''}
                    </div>
                    <div class="flex items-center gap-1 flex-wrap">
                      <button type="button" data-dl-builder-add="${rIdx}" data-target-zone="main" data-deck-key="${esc(deckKey)}"
                        ${!checkMain.ok ? `data-tip="${esc(checkMain.error || '')}"` : ''}
                        class="px-2 py-0.5 rounded-md text-[10px] font-black border border-[#4E3626] cursor-pointer ${checkMain.ok ? 'bg-[#F1D27A] text-[#4E3626] hover:opacity-85' : 'bg-[#F6DFD7] text-[#745A46] opacity-70'}">
                        ${esc(checkMain.ok ? (replaceTarget ? tr('Substituir', 'Replace') : tr('+ Deck', '+ Deck')) : tr('! Regra', '! Rule'))}
                      </button>
                      ${checkCmd.ok ? `
                        <button type="button" data-dl-builder-add="${rIdx}" data-target-zone="commander" data-deck-key="${esc(deckKey)}"
                          class="px-2 py-0.5 rounded-md text-[10px] font-black border border-[#4E3626] bg-[#C8CF7A] text-[#263117] hover:opacity-85 cursor-pointer">
                          ★ ${esc(cmdActionLabel)}
                        </button>
                      ` : ''}
                      <button type="button" data-dl-builder-add="${rIdx}" data-target-zone="${altZone}" data-deck-key="${esc(deckKey)}"
                        class="px-1.5 py-0.5 rounded-md text-[10px] font-black border border-[#4E3626]/60 bg-[#FCF8F0] hover:bg-[#F1D27A]/50 cursor-pointer">
                        ${esc(altLabel)}
                      </button>
                    </div>
                  </div>
                </div>
              `;
            }).join('')}
          </div>
        ` : (state.deckBuilderQuery ? `
          <div class="text-xs font-bold text-muted py-1">
            ${esc(tr('Nenhuma carta encontrada para esta busca dentro das regras ativas.', 'No cards matched this search under active rules.'))}
          </div>
        ` : ''))}
      </div>
    </section>
  `;
}
