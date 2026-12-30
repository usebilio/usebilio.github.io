import { state } from '../../../lib/state/store.js';
import { isEn, tr } from '../../../services/i18n.service.js';
import { getFormatDef } from '../../../lib/config/formats.config.js';
import {
  getDeckConstructedArchetype,
  getDeckSideboardGuide
} from '../../../services/decklist-storage.service.js';
import {
  CONSTRUCTED_60_ARCHETYPES,
  analyzeConstructed60Deck
} from '../../../lib/deck-analysis/constructed-60.analysis.js';
import { MANA_DEFS } from '../../../lib/constants/mana-identity.data.js';
import { esc } from '../../../lib/utils/formatters.js';
import { ddRenderBasicLandsPanel } from './deck-builder-tools.view.js';

function c60Icon(name, size = 13) {
  const paths = {
    plus: '<line x1="12" y1="5" x2="12" y2="19"/><line x1="5" y1="12" x2="19" y2="12"/>',
    sparkles: '<path d="M12 3l1.9 5.6L19.5 10.5l-5.6 1.9L12 18l-1.9-5.6L4.5 10.5l5.6-1.9L12 3z"/>',
    shield: '<path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"/>',
    trash: '<polyline points="3 6 5 6 21 6"/><path d="M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6"/>'
  };
  return `<svg width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.3" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" style="display:inline-block;vertical-align:middle;flex-shrink:0;">${paths[name] || paths.plus}</svg>`;
}

const C60_SHORTCUTS = Object.freeze({
  motor: [
    { labelPt: 'Remoção (MV 1–2)', labelEn: 'Removal (MV 1–2)', q: '(otag:removal or otag:spot-removal) mv<=2' },
    { labelPt: 'Counters', labelEn: 'Counters', q: 'otag:counterspell mv<=3' },
    { labelPt: 'Descarte (MV 1–2)', labelEn: 'Discard (MV 1–2)', q: 'o:"opponent reveals their hand" or o:"target opponent discards" mv<=2' },
    { labelPt: 'Cantrips / Draw', labelEn: 'Cantrips / Draw', q: 'otag:cantrip or (otag:card-advantage mv<=3)' },
    { labelPt: 'Criaturas MV 1–2', labelEn: 'Creatures MV 1–2', q: 't:creature mv<=2' }
  ],
  sideboard: [
    { labelPt: 'Hate de Cemitério', labelEn: 'Graveyard Hate', q: 'otag:graveyard-hate mv<=2' },
    { labelPt: 'Hate Artefato / Encant.', labelEn: 'Artifact / Enchant Hate', q: '(otag:artifact-removal or otag:enchantment-removal) mv<=3' },
    { labelPt: 'Sweepers / Anti-Aggro', labelEn: 'Sweepers / Anti-Aggro', q: 'otag:sweeper mv<=4' },
    { labelPt: 'Anti-Control / Counters', labelEn: 'Anti-Control', q: '(otag:counterspell or o:"can\'t be countered") mv<=3' },
    { labelPt: 'Ganho de Vida / Burn', labelEn: 'Lifegain vs Burn', q: 'o:"you gain" o:"life" mv<=3' }
  ]
});

function renderKarstenColorPills(colorReports) {
  if (!colorReports.length) {
    return `<div class="text-[11px] font-semibold text-muted">${esc(tr('Adicione cartas e terrenos para calcular as fontes de cor (Frank Karsten).', 'Add spells and lands to compute Frank Karsten color source consistency.'))}</div>`;
  }
  return `
    <div class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2">
      ${colorReports.map(cr => {
        const def = MANA_DEFS[cr.color] || { bg: '#F3ECE0', fg: '#4E3626', pt: cr.color, en: cr.color };
        const badgeCls = cr.status === 'ok' ? 'badge-win' : (cr.status === 'tight' ? 'badge-pop-yellow' : 'badge-loss');
        const statusTxt = cr.status === 'ok'
          ? tr('OK', 'OK')
          : (cr.status === 'tight' ? tr('Apertado', 'Tight') : tr(`Faltam ${Math.abs(cr.diff)}`, `Short ${Math.abs(cr.diff)}`));
        return `
          <div class="rounded-xl p-2.5 bg-[#F3ECE0] border-[1.5px] border-[#4E3626] space-y-1">
            <div class="flex items-center justify-between gap-1.5">
              <span class="inline-flex items-center gap-1.5 text-xs font-black">
                <span class="w-5 h-5 rounded-full border border-[#4E3626] inline-flex items-center justify-center text-[10px]" style="background:${def.bg};color:${def.fg};">${cr.color}</span>
                <span>${esc(isEn() ? def.en : def.pt)}</span>
              </span>
              <span class="px-1.5 py-0.2 rounded text-[10px] font-black tabular-nums ${badgeCls}">${esc(statusTxt)}</span>
            </div>
            <div class="text-[11px] font-extrabold tabular-nums">
              ${esc(tr(`${cr.have} fontes`, `${cr.have} sources`))}${cr.required > 0 ? ` · ${esc(tr(`meta: ${cr.required}`, `target: ${cr.required}`))}` : ''}
            </div>
            ${cr.reason ? `<div class="text-[10px] font-semibold text-muted truncate" title="${esc(cr.reason)}">${esc(cr.reason)}</div>` : ''}
          </div>
        `;
      }).join('')}
    </div>
  `;
}

function renderSideboardGuidePanel(deckKey) {
  const entries = getDeckSideboardGuide(deckKey);
  const showForm = Boolean(state.c60ShowSbGuideForm);
  return `
    <div class="space-y-2.5 pt-2 border-t border-[#DCCBAE]">
      <div class="flex items-center justify-between gap-2 flex-wrap">
        <div class="flex items-center gap-2">
          <span class="text-xs font-black uppercase tracking-wider">${esc(tr('Guia de Sideboard (In / Out por Matchup)', 'Sideboard Guide (In / Out per Matchup)'))}</span>
          <span class="px-1.5 py-0.2 rounded text-[10px] badge-neutral tabular-nums">${entries.length}</span>
        </div>
        <button type="button" data-c60-toggle-sb-form="1"
          class="nb-btn ${showForm ? 'nb-btn-black' : 'nb-btn-yellow'} px-2.5 py-1 text-[11px] inline-flex items-center gap-1">
          ${c60Icon('plus', 11)}
          <span>${esc(showForm ? tr('Fechar', 'Close') : tr('Novo Matchup', 'Add Matchup'))}</span>
        </button>
      </div>

      ${showForm ? `
        <div class="nb-subtle p-3 space-y-2 border-2 border-[#4E3626]">
          <div class="grid grid-cols-1 sm:grid-cols-3 gap-2">
            <div>
              <label for="c60-sb-matchup" class="block text-[10px] font-black uppercase text-muted mb-0.5">${esc(tr('Matchup / Deck Oponente', 'Opponent Archetype / Deck'))}</label>
              <input id="c60-sb-matchup" type="text" maxlength="60" value="${esc(state.c60SbMatchup || '')}"
                placeholder="${esc(tr('Ex.: Boros Energy, Mono Red, Affinity...', 'e.g. Boros Energy, Mono Red, Affinity...'))}"
                class="w-full px-2.5 py-1.5 text-xs bg-[#FCF8F0]" />
            </div>
            <div>
              <label for="c60-sb-in" class="block text-[10px] font-black uppercase text-muted mb-0.5">${esc(tr('Entra (+ In)', 'Bring In (+ In)'))}</label>
              <input id="c60-sb-in" type="text" maxlength="200" value="${esc(state.c60SbIn || '')}"
                placeholder="${esc(tr('Ex.: +3 Relic of Progenitus, +2 Pyroblast', 'e.g. +3 Relic of Progenitus, +2 Pyroblast'))}"
                class="w-full px-2.5 py-1.5 text-xs bg-[#FCF8F0]" />
            </div>
            <div>
              <label for="c60-sb-out" class="block text-[10px] font-black uppercase text-muted mb-0.5">${esc(tr('Sai (− Out)', 'Take Out (− Out)'))}</label>
              <input id="c60-sb-out" type="text" maxlength="200" value="${esc(state.c60SbOut || '')}"
                placeholder="${esc(tr('Ex.: -3 Galvanic Blast, -2 Ichor Wellspring', 'e.g. -3 Galvanic Blast, -2 Ichor Wellspring'))}"
                class="w-full px-2.5 py-1.5 text-xs bg-[#FCF8F0]" />
            </div>
          </div>
          <div class="flex items-center gap-2 flex-wrap">
            <input id="c60-sb-notes" type="text" maxlength="200" value="${esc(state.c60SbNotes || '')}"
              placeholder="${esc(tr('Nota tática opcional (ex.: manter remoção para turno 1, priorizar Play...)', 'Optional tactical note (e.g. keep T1 removal, prioritize Play...)'))}"
              class="flex-1 min-w-[200px] px-2.5 py-1.5 text-xs bg-[#FCF8F0]" />
            <button type="button" id="btn-c60-save-sb-guide" data-deck-key="${esc(deckKey)}"
              class="nb-btn nb-btn-yellow px-3.5 py-1.5 text-xs shrink-0">
              ${esc(tr('Salvar Plano', 'Save Plan'))}
            </button>
          </div>
        </div>
      ` : ''}

      ${entries.length ? `
        <div class="grid grid-cols-1 md:grid-cols-2 gap-2">
          ${entries.map(item => `
            <div class="rounded-xl p-2.5 bg-[#F3ECE0] border border-[#4E3626] space-y-1">
              <div class="flex items-center justify-between gap-2">
                <span class="text-xs font-black truncate">${esc(item.matchup)}</span>
                <button type="button" data-c60-del-sb-guide="${esc(item.id)}" data-deck-key="${esc(deckKey)}"
                  aria-label="${esc(tr('Remover matchup', 'Delete matchup'))}"
                  class="p-0.5 rounded hover:bg-[#F6DFD7] text-[#D7653A] cursor-pointer">${c60Icon('trash', 12)}</button>
              </div>
              ${item.inText ? `<div class="text-[11px] font-bold text-[#263117]"><span class="px-1 rounded bg-[#C8CF7A] mr-1 font-black">IN</span>${esc(item.inText)}</div>` : ''}
              ${item.outText ? `<div class="text-[11px] font-bold text-[#8A2E14]"><span class="px-1 rounded bg-[#F6DFD7] mr-1 font-black">OUT</span>${esc(item.outText)}</div>` : ''}
              ${item.notes ? `<div class="text-[10px] font-semibold text-muted">${esc(item.notes)}</div>` : ''}
            </div>
          `).join('')}
        </div>
      ` : `
        <div class="px-3 py-2 rounded-xl bg-[#FCF8F0] border border-dashed border-[#4E3626]/50 text-[11px] font-semibold text-muted">
          ${esc(tr('Salve seus planos de Sideboard (In / Out) contra os principais decks do meta para consultar entre os jogos da Melhor de 3.', 'Save your In/Out Sideboard plans against top meta matchups to reference between Bo3 games.'))}
        </div>
      `}
    </div>
  `;
}

export function ddRenderConstructed60BlueprintBar(deckKey, cards = [], legalityReport = null, { formatKey = 'modern' } = {}) {
  const fmtDef = getFormatDef(formatKey);
  const savedArch = getDeckConstructedArchetype(deckKey);
  const an = analyzeConstructed60Deck(cards, { formatKey, archetypeKey: savedArch || 'auto' });
  const collapsed = Boolean(state.deckBlueprintCollapsed);
  const pillar = ['motor', 'lands', 'sideboard'].includes(state.c60ActivePillar) ? state.c60ActivePillar : 'motor';
  const mainCls = an.mainCount === 60 ? 'badge-win' : (an.mainCount < 60 ? 'badge-pop-yellow' : 'badge-loss');
  const sbCls = an.sideboardCount === 15 ? 'badge-win' : (an.sideboardCount > 15 ? 'badge-loss' : 'badge-neutral');
  const scoreCls = an.consistencyScore >= 85 ? 'badge-win' : (an.consistencyScore >= 65 ? 'badge-pop-yellow' : 'badge-loss');

  return `
    <section id="dl-constructed-60-blueprint" class="nb-folder space-y-0">
      <div class="nb-folder-tab" style="background:#53589A"></div>
      <div class="nb-folder-body p-4 space-y-3.5">
        <div class="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 ${collapsed ? '' : 'pb-3 border-b-2 border-[#DCCBAE]'}">
          <div class="flex items-center gap-2 flex-wrap">
            <h3 class="text-sm font-black uppercase tracking-wide">${esc(tr(`Bancada 60 + 15 · ${fmtDef.pt}`, `60 + 15 Blueprint · ${fmtDef.en}`))}</h3>
            <span class="px-2 py-0.2 rounded-md text-[11px] font-black tabular-nums ${mainCls}">Main ${an.mainCount}/60</span>
            <span class="px-2 py-0.2 rounded-md text-[11px] font-black tabular-nums ${sbCls}">SB ${an.sideboardCount}/15</span>
            <span class="px-2 py-0.2 rounded-md text-[11px] font-black tabular-nums ${scoreCls}"
              data-tip="${esc(tr('Índice de consistência competitiva (tamanho 60, terrenos para o arquétipo, fontes Frank Karsten e Sideboard).', 'Competitive consistency score (60-card count, archetype lands, Frank Karsten color sources & Sideboard).'))}">
              ${esc(tr(`Consistência ${an.consistencyScore}%`, `Consistency ${an.consistencyScore}%`))}
            </span>
          </div>
          <div class="flex items-center gap-1.5 flex-wrap">
            <select id="c60-archetype-select" data-deck-key="${esc(deckKey)}"
              aria-label="${esc(tr('Arquétipo do deck 60 cartas', '60-card deck archetype'))}"
              class="px-2 py-1 text-[11px] font-extrabold rounded-lg bg-[#F3ECE0] border border-[#4E3626] cursor-pointer">
              <option value="auto" ${an.isAutoArchetype ? 'selected' : ''}>${esc(tr(`Arquétipo: Auto (${an.archetype.labelPt})`, `Archetype: Auto (${an.archetype.labelEn})`))}</option>
              ${Object.values(CONSTRUCTED_60_ARCHETYPES).map(a => `
                <option value="${a.key}" ${!an.isAutoArchetype && an.archetype.key === a.key ? 'selected' : ''}>${esc(isEn() ? a.labelEn : a.labelPt)}</option>
              `).join('')}
            </select>
            <button type="button" data-dl-toggle-blueprint-collapse="1" class="nb-btn px-2.5 py-1 text-[11px]">
              ${esc(collapsed ? tr('Expandir', 'Expand') : tr('Recolher', 'Collapse'))}
            </button>
          </div>
        </div>

        ${collapsed ? '' : `
          <!-- 3 Clean Competitive Pillars -->
          <div class="grid grid-cols-1 sm:grid-cols-3 gap-2">
            <button type="button" data-c60-pillar="motor"
              class="text-left p-2.5 rounded-xl border-2 border-[#4E3626] cursor-pointer transition-all ${pillar === 'motor' ? 'bg-[#F1D27A] shadow-[2px_2px_0_#4E3626]' : 'bg-[#F3ECE0] hover:bg-[#F1D27A]/40'}">
              <div class="flex items-center justify-between gap-1">
                <span class="text-[11px] font-black">${esc(tr('1. Curva & Motor', '1. Curve & Engine'))}</span>
                <span class="text-[10px] font-black tabular-nums px-1.5 rounded bg-[#FCF8F0] border border-[#4E3626]/50">MV ${an.avgMv.toFixed(2)}</span>
              </div>
              <div class="text-[10px] font-semibold text-muted truncate mt-0.5">${an.creatureCount} ${esc(tr('criat.', 'crea.'))} · ${an.interactionCount} ${esc(tr('inter.', 'inter.'))} · ${an.playsetCount}×4</div>
            </button>
            <button type="button" data-c60-pillar="lands"
              class="text-left p-2.5 rounded-xl border-2 border-[#4E3626] cursor-pointer transition-all ${pillar === 'lands' ? 'bg-[#F1D27A] shadow-[2px_2px_0_#4E3626]' : 'bg-[#F3ECE0] hover:bg-[#F1D27A]/40'}">
              <div class="flex items-center justify-between gap-1">
                <span class="text-[11px] font-black">${esc(tr('2. Mana (Karsten)', '2. Mana (Karsten)'))}</span>
                <span class="text-[10px] font-black tabular-nums px-1.5 rounded bg-[#FCF8F0] border border-[#4E3626]/50">${an.landCount}/${an.archetype.landTarget}</span>
              </div>
              <div class="text-[10px] font-semibold text-muted truncate mt-0.5">${esc(tr(`Meta ${an.archetype.labelPt}: ${an.archetype.landMin}–${an.archetype.landMax}`, `${an.archetype.labelEn} target: ${an.archetype.landMin}–${an.archetype.landMax}`))}</div>
            </button>
            <button type="button" data-c60-pillar="sideboard"
              class="text-left p-2.5 rounded-xl border-2 border-[#4E3626] cursor-pointer transition-all ${pillar === 'sideboard' ? 'bg-[#F1D27A] shadow-[2px_2px_0_#4E3626]' : 'bg-[#F3ECE0] hover:bg-[#F1D27A]/40'}">
              <div class="flex items-center justify-between gap-1">
                <span class="text-[11px] font-black">${esc(tr('3. Sideboard & Guia', '3. Sideboard & Guide'))}</span>
                <span class="text-[10px] font-black tabular-nums px-1.5 rounded bg-[#FCF8F0] border border-[#4E3626]/50">${an.sideboardCount}/15</span>
              </div>
              <div class="text-[10px] font-semibold text-muted truncate mt-0.5">${esc(tr('Hate do meta & In/Out', 'Meta hate & In/Out'))}</div>
            </button>
          </div>

          ${pillar === 'motor' ? `
            <div class="space-y-2.5">
              <div class="flex items-center gap-1.5 flex-wrap">
                <span class="text-[10px] font-black uppercase text-muted">${esc(tr(`Buscar no Scryfall (${fmtDef.pt}):`, `Browse Scryfall (${fmtDef.en}):`))}</span>
                ${C60_SHORTCUTS.motor.map(sc => `
                  <button type="button" data-dl-open-browser-pkg="c60-motor" data-browser-title="${esc(isEn() ? sc.labelEn : sc.labelPt)}" data-browser-query="${esc(sc.q)}" data-browser-target="4" data-deck-key="${esc(deckKey)}"
                    class="nb-pill px-2.5 py-0.5 text-[11px]">
                    + ${esc(isEn() ? sc.labelEn : sc.labelPt)}
                  </button>
                `).join('')}
              </div>
              ${an.tips.length ? `
                <div class="p-2.5 rounded-xl bg-[#F3ECE0] border border-[#4E3626]/60 text-[11px] font-bold space-y-1">
                  ${an.tips.map(t => `<div>• ${esc(t)}</div>`).join('')}
                </div>
              ` : ''}
            </div>
          ` : ''}

          ${pillar === 'lands' ? `
            <div class="space-y-2.5">
              <div class="flex items-center justify-between gap-2 flex-wrap">
                <span class="text-xs font-black">${esc(tr('Fontes de Cor por Turno (Frank Karsten · 60 cartas)', 'Colored Mana Sources on Curve (Frank Karsten · 60-card)'))}</span>
                <button type="button" data-dl-open-browser-pkg="lands" data-browser-title="${esc(tr(`Terrenos (${fmtDef.pt})`, `Lands (${fmtDef.en})`))}" data-browser-query="t:land -t:basic" data-browser-target="${an.archetype.landTarget}" data-deck-key="${esc(deckKey)}"
                  class="nb-btn nb-btn-yellow px-2.5 py-1 text-[11px] inline-flex items-center gap-1">
                  ${c60Icon('plus', 10)}<span>${esc(tr('Navegar Terrenos', 'Browse Lands'))}</span>
                </button>
              </div>
              ${renderKarstenColorPills(an.colorReports)}
              ${ddRenderBasicLandsPanel(deckKey, cards, { allowedColors: [], isCmdFormat: false })}
            </div>
          ` : ''}

          ${pillar === 'sideboard' ? `
            <div class="space-y-3">
              <div class="flex items-center gap-1.5 flex-wrap">
                <span class="text-[10px] font-black uppercase text-muted">${esc(tr(`Cartas de Sideboard (${fmtDef.pt}):`, `Sideboard Staples (${fmtDef.en}):`))}</span>
                ${C60_SHORTCUTS.sideboard.map(sc => `
                  <button type="button" data-dl-open-browser-pkg="c60-sb" data-browser-title="${esc(`Sideboard · ${isEn() ? sc.labelEn : sc.labelPt}`)}" data-browser-query="${esc(sc.q)}" data-browser-target="15" data-deck-key="${esc(deckKey)}"
                    class="nb-pill px-2.5 py-0.5 text-[11px]">
                    + ${esc(isEn() ? sc.labelEn : sc.labelPt)}
                  </button>
                `).join('')}
              </div>
              ${renderSideboardGuidePanel(deckKey)}
            </div>
          ` : ''}
        `}
      </div>
    </section>
  `;
}

export function ddRenderConstructed60AnalysisSection(deckKey, cards = [], { formatKey = 'modern' } = {}) {
  const fmtDef = getFormatDef(formatKey);
  const savedArch = getDeckConstructedArchetype(deckKey);
  const an = analyzeConstructed60Deck(cards, { formatKey, archetypeKey: savedArch || 'auto' });
  const maxCurve = Math.max(1, ...an.curve);
  const labels = ['0', '1', '2', '3', '4', '5+'];

  return `
    <div class="nb-card p-4 sm:p-5 space-y-4">
      <div class="flex items-center justify-between gap-2 flex-wrap pb-3 border-b-2 border-[#DCCBAE]">
        <div>
          <span class="px-2 py-0.5 rounded text-[10px] badge-pop-purple">${esc(fmtDef.badge)} · 60 + 15</span>
          <h3 class="text-base font-black mt-1">${esc(tr('Raio-X Competitivo 1v1 (Consistência & Mana)', '1v1 Competitive X-Ray (Consistency & Mana)'))}</h3>
        </div>
        <div class="text-right">
          <div class="text-[10px] font-black uppercase text-muted">${esc(tr('Consistência', 'Consistency'))}</div>
          <div class="text-2xl font-black tabular-nums">${an.consistencyScore}/100</div>
        </div>
      </div>

      <div class="grid grid-cols-2 sm:grid-cols-4 gap-2.5 text-center">
        <div class="nb-subtle p-2.5">
          <div class="text-[10px] font-black uppercase text-muted">Main / SB</div>
          <div class="text-base font-black tabular-nums">${an.mainCount} / ${an.sideboardCount}</div>
        </div>
        <div class="nb-subtle p-2.5">
          <div class="text-[10px] font-black uppercase text-muted">${esc(tr('Terrenos', 'Lands'))}</div>
          <div class="text-base font-black tabular-nums">${an.landCount} <span class="text-xs text-muted">/ ${an.archetype.landTarget}</span></div>
        </div>
        <div class="nb-subtle p-2.5">
          <div class="text-[10px] font-black uppercase text-muted">${esc(tr('MV Médio', 'Avg MV'))}</div>
          <div class="text-base font-black tabular-nums">${an.avgMv.toFixed(2)}</div>
        </div>
        <div class="nb-subtle p-2.5">
          <div class="text-[10px] font-black uppercase text-muted">${esc(tr('Playsets (×4)', 'Playsets (×4)'))}</div>
          <div class="text-base font-black tabular-nums">${an.playsetCount}</div>
        </div>
      </div>

      <!-- 60-card Mana Curve -->
      <div class="space-y-1.5">
        <div class="text-xs font-black uppercase tracking-wider text-muted">${esc(tr('Curva de Mana (Mágicas do Main Deck)', 'Mana Curve (Main Deck Spells)'))}</div>
        <div class="grid grid-cols-6 gap-2 items-end h-28 pt-3 px-2 rounded-xl bg-[#F3ECE0] border border-[#4E3626]/50">
          ${an.curve.map((cnt, i) => {
            const pct = Math.round((cnt / maxCurve) * 100);
            return `
              <div class="flex flex-col items-center justify-end h-full gap-1">
                <span class="text-[10px] font-black tabular-nums">${cnt}</span>
                <div class="w-full max-w-[34px] rounded-t-md bg-[#53589A] border border-[#4E3626]" style="height:${Math.max(4, Math.round(pct * 0.72))}px;"></div>
                <span class="text-[10px] font-black text-muted pb-1">MV ${labels[i]}</span>
              </div>
            `;
          }).join('')}
        </div>
      </div>

      <!-- Frank Karsten Colored Sources -->
      <div class="space-y-2">
        <div class="text-xs font-black uppercase tracking-wider text-muted">${esc(tr('Consistência de Fontes de Cor (Frank Karsten)', 'Colored Source Consistency (Frank Karsten)'))}</div>
        ${renderKarstenColorPills(an.colorReports)}
      </div>

      ${renderSideboardGuidePanel(deckKey)}
    </div>
  `;
}
