import { state, getActiveFormat } from '../../../lib/state/store.js';
import { tr } from '../../../services/i18n.service.js';
import { getDeckColorIdentity } from '../../../lib/decks/deck-style.service.js';
import { getCommanderTemplateBlueprint } from '../../../lib/deck-analysis/deck-grouping.js';
import {
  canCardBeCommander,
  canPairAsCommanders,
  validateCardAddition
} from '../../../lib/deck-analysis/deck-legality.js';
import { renderManaIdentityHtml } from '../../ui/mana-identity.view.js';
import { esc } from '../../../lib/utils/formatters.js';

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

export function ddRenderTemplateBlueprintBar(deckKey, cards, legalityReport, { commanders = [], formatKey = 'commander' } = {}) {
  const bp = getCommanderTemplateBlueprint(cards, {
    thresholdOverride: state.deckBuilderThreshold,
    commanders,
    deckKey,
    formatKey
  });
  const deckCount = legalityReport ? legalityReport.deckCount : bp.totalMain;
  const excess = Math.max(0, deckCount - 100);

  return `
    <section id="dl-template-blueprint" class="nb-folder">
      <div class="nb-folder-tab" style="background:#C8CF7A"></div>
      <div class="nb-folder-body p-4 space-y-3">
        <div class="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 pb-2.5 border-b-2 border-[#DCCBAE]">
          <div class="space-y-0.5">
            <div class="flex items-center gap-2 flex-wrap">
              <h3 class="text-sm font-black uppercase tracking-wide">${esc(tr('Modo Commander Template', 'Commander Template Mode'))}</h3>
              <span class="px-2 py-0.2 rounded-md text-[11px] badge-pop-yellow tabular-nums">${deckCount}/100</span>
              <span class="px-2 py-0.2 rounded-md text-[10px] font-black badge-pop-purple" data-tip="${esc(tr('Operational Threshold: quantidade de mana que seu deck precisa para começar a operar o plano de jogo (padrão = MV do comandante). Ajusta automaticamente as metas de Terrenos, Ramp e Draw.', 'Operational Threshold: mana needed for your deck to execute its gameplan (defaults to commander MV). Automatically adjusts Land, Ramp, and Draw targets.'))}" data-tip-fast="1">
                ${esc(tr(`Threshold MV ${bp.threshold}`, `Threshold MV ${bp.threshold}`))}
              </span>
            </div>
            <p class="text-[11px] font-semibold text-muted">
              ${esc(tr('Construa seu deck equilibrando Terrenos, Ramp, Card Draw, Interação e Tema (8×8) conforme o Operational Threshold.', 'Build your deck balancing Lands, Ramp, Card Draw, Interaction, and Theme (8×8) based on your Operational Threshold.'))}
            </p>
          </div>
          <div class="flex items-center gap-1.5 flex-wrap">
            <div class="inline-flex items-center gap-1 text-[11px]">
              <span class="font-extrabold text-muted mr-0.5">${esc(tr('MV:', 'MV:'))}</span>
              <button type="button" data-dl-template-threshold=""
                class="nb-pill px-2 py-0.5 text-[11px] ${bp.isAutoThreshold ? 'nb-pill-active' : ''}">${esc(tr('Auto', 'Auto'))}</button>
              ${[2, 3, 4, 5, 6].map(n => `
                <button type="button" data-dl-template-threshold="${n}"
                  class="nb-pill px-2 py-0.5 text-[11px] tabular-nums ${!bp.isAutoThreshold && bp.threshold === n ? 'nb-pill-active' : ''}">${n}</button>
              `).join('')}
            </div>
            <button type="button" data-dl-auto-basics="${esc(deckKey)}"
              data-tip="${esc(tr(`Calcula os símbolos de mana das suas mágicas e balanceia os terrenos básicos automaticamente para atingir a meta de ${bp.targetLands} terrenos.`, `Calculates your spells’ mana pips and automatically balances basic lands to hit the ${bp.targetLands}-land target.`))}"
              data-tip-fast="1"
              class="nb-btn nb-btn-green px-2.5 py-1 text-xs inline-flex items-center gap-1">
              ${sparklesSvg(12)}
              <span>${esc(tr('Auto Basics', 'Auto Basics'))}</span>
            </button>
            ${excess > 0 ? `
              <button type="button" data-dl-cut-to-100="${esc(deckKey)}"
                data-tip="${esc(tr(`Move ${excess} carta(s) excedente(s) do deck para a Wishlist sem perder nenhuma ideia.`, `Moves ${excess} excess card(s) to Wishlist without losing any card ideas.`))}"
                data-tip-fast="1"
                class="nb-btn nb-btn-yellow px-2.5 py-1 text-xs">
                ${esc(tr(`Cortar para 100 (−${excess})`, `Cut to 100 (−${excess})`))}
              </button>
            ` : ''}
          </div>
        </div>

        <div class="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-2">
          ${bp.slots.map(slot => {
            const pct = slot.target > 0 ? Math.min(100, Math.round((slot.count / slot.target) * 100)) : 100;
            const diff = slot.count - slot.target;
            const statusCls = Math.abs(diff) <= 1 ? 'badge-win' : (diff < -2 ? 'badge-loss' : 'badge-pop-yellow');
            const barColor = Math.abs(diff) <= 1 ? '#4A5530' : (diff < -2 ? '#D7653A' : '#E2A64B');
            return `
              <div class="rounded-xl p-2.5 bg-[#F3ECE0] border-[1.5px] border-[#4E3626] space-y-1.5">
                <div class="flex items-center justify-between gap-1">
                  <span class="text-[11px] font-black truncate">${esc(slot.label)}</span>
                  <span class="px-1.5 py-0.2 rounded text-[10px] font-black tabular-nums ${statusCls}">${slot.count}/${slot.target}</span>
                </div>
                <div class="h-1.5 rounded-full bg-[#FCF8F0] border border-[#4E3626]/30 overflow-hidden">
                  <div class="h-full transition-all" style="width:${pct}%;background:${barColor};"></div>
                </div>
                <div class="flex items-center justify-between gap-1">
                  <span class="text-[10px] font-bold text-muted">
                    ${diff === 0 ? esc(tr('Na meta', 'On target')) : (diff > 0 ? `+${diff}` : `${diff}`)}
                  </span>
                  ${slot.scryfallHint ? `
                    <button type="button" data-dl-template-search="${esc(slot.scryfallHint)}" data-deck-key="${esc(deckKey)}"
                      class="px-1.5 py-0.2 rounded text-[10px] font-black bg-[#FCF8F0] border border-[#4E3626]/60 hover:bg-[#F1D27A] cursor-pointer inline-flex items-center gap-0.5">
                      ${plusSvg(9)}<span>${esc(tr('Buscar', 'Find'))}</span>
                    </button>
                  ` : ''}
                </div>
              </div>
            `;
          }).join('')}
        </div>
      </div>
    </section>
  `;
}

export function ddRenderDeckBuilderPanel(deckKey, cards, legalityReport, { isCmdFormat = true, formatKey = 'commander', commanders = [] } = {}) {
  const activeFmt = getActiveFormat();
  const fmtLabel = tr(activeFmt.pt, activeFmt.en);
  const strict = state.deckBuilderStrictRules !== false;
  const results = Array.isArray(state.deckBuilderResults) ? state.deckBuilderResults : [];
  const allowedColors = (legalityReport && Array.isArray(legalityReport.allowedColors) && legalityReport.allowedColors.length)
    ? legalityReport.allowedColors
    : getDeckColorIdentity(deckKey);

  const quickPresets = isCmdFormat
    ? [
        { label: tr('Comandantes', 'Commanders'), q: 'is:commander' },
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
              <h3 class="text-sm font-black">${esc(tr('Construtor Interno · Buscar & Adicionar Cartas (Scryfall)', 'In-App Deck Builder · Search & Add Cards (Scryfall)'))}</h3>
              <span class="px-2 py-0.2 rounded text-[10px] badge-pop-purple">${esc(fmtLabel)}</span>
              ${isCmdFormat && allowedColors.length ? renderManaIdentityHtml(allowedColors, { size: 'sm' }) : ''}
            </div>
            <p class="text-[11px] font-semibold text-muted">
              ${esc(tr('Pesquise por nome ou sintaxe Scryfall (ex.: "Sol Ring", "t:goblin mv<=2") e adicione direto ao deck respeitando as regras do formato.', 'Search by card name or Scryfall syntax (e.g. "Sol Ring", "t:goblin mv<=2") and add directly while enforcing format rules.'))}
            </p>
          </div>
          <div class="flex items-center gap-1.5 flex-wrap">
            <button type="button" data-dl-toggle-strict="1"
              data-tip="${esc(tr('Quando ativo, filtra o Scryfall pela legalidade do formato e identidade de cor do comandante e impede adições ilegais.', 'When enabled, filters Scryfall by format legality and commander color identity and blocks illegal additions.'))}"
              class="nb-pill px-2.5 py-1 text-[11px] inline-flex items-center gap-1 ${strict ? 'nb-pill-active' : ''}">
              ${shieldSvg(11)}
              <span>${esc(strict ? tr('Regras do formato: ON', 'Format rules: ON') : tr('Regras do formato: OFF', 'Format rules: OFF'))}</span>
            </button>
            ${cards.length ? `
              <button type="button" data-dl-toggle-builder="1" class="nb-btn px-2.5 py-1 text-xs">
                ${esc(tr('Recolher', 'Collapse'))}
              </button>
            ` : ''}
          </div>
        </div>

        <div class="flex items-center gap-2 flex-wrap">
          <input id="dl-builder-search-input" type="search" maxlength="140"
            value="${esc(state.deckBuilderQuery || '')}"
            placeholder="${esc(tr('Buscar carta no Scryfall (ex.: Sol Ring, Goblin Matron, otag:ramp)...', 'Search Scryfall (e.g. Sol Ring, Goblin Matron, otag:ramp)...'))}"
            class="flex-1 min-w-[220px] px-3 py-2 text-xs font-bold bg-[#FCF8F0]" />
          <button type="button" id="btn-dl-builder-search" data-deck-key="${esc(deckKey)}" ${state.deckBuilderLoading ? 'disabled' : ''}
            class="nb-btn nb-btn-yellow px-3.5 py-2 text-xs inline-flex items-center gap-1.5 shrink-0">
            ${searchSvg(13)}
            <span>${esc(state.deckBuilderLoading ? tr('Buscando...', 'Searching...') : tr('Buscar no Scryfall', 'Search Scryfall'))}</span>
          </button>
        </div>

        <div class="flex items-center gap-1.5 flex-wrap">
          <span class="text-[10px] font-black uppercase tracking-wider text-muted">${esc(tr('Atalhos:', 'Presets:'))}</span>
          ${quickPresets.map(pr => `
            <button type="button" data-dl-template-search="${esc(pr.q)}" data-deck-key="${esc(deckKey)}"
              class="nb-pill px-2 py-0.5 text-[11px]">+ ${esc(pr.label)}</button>
          `).join('')}
        </div>

        ${state.deckBuilderError ? `
          <div class="p-2.5 rounded-lg bg-[#F6DFD7] border border-[#4E3626] text-xs font-extrabold text-[#4E3626]">
            ${esc(state.deckBuilderError)}
          </div>
        ` : ''}

        ${state.deckBuilderLoading ? `
          <div class="p-4 text-center text-xs font-bold text-muted">
            ${esc(tr('Consultando Scryfall com as regras do formato...', 'Querying Scryfall with format rules...'))}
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
                      <div class="text-xs font-black leading-tight truncate" title="${esc(c.name)}">${esc(c.name)}</div>
                      <div class="text-[10px] font-bold text-muted truncate">${esc(c.typeLine || '')}</div>
                      ${c.manaCost ? `<div class="text-[10px] font-mono font-bold text-muted">${esc(c.manaCost.replace(/[{}]/g, ''))}</div>` : ''}
                    </div>
                    <div class="flex items-center gap-1 flex-wrap">
                      <button type="button" data-dl-builder-add="${rIdx}" data-target-zone="main" data-deck-key="${esc(deckKey)}"
                        ${!checkMain.ok ? `data-tip="${esc(checkMain.error || '')}"` : ''}
                        class="px-2 py-0.5 rounded-md text-[10px] font-black border border-[#4E3626] cursor-pointer ${checkMain.ok ? 'bg-[#F1D27A] text-[#4E3626] hover:opacity-85' : 'bg-[#F6DFD7] text-[#745A46] opacity-70'}">
                        ${esc(checkMain.ok ? tr('+ Deck', '+ Deck') : tr('! Regra', '! Rule'))}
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
            ${esc(tr('Nenhuma carta encontrada para esta busca dentro das regras ativas. Tente outro termo ou ajuste os filtros.', 'No cards matched this search under active rules. Try another term or adjust filters.'))}
          </div>
        ` : ''))}
      </div>
    </section>
  `;
}
