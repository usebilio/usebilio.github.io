import { state } from '../../../lib/state/store.js';
import { isEn, tr, fmtRecord } from '../../../services/i18n.service.js';
import { canAccessProFeatures } from '../../../services/cloud/firebase.service.js';
import { ARCHETYPE_ORDER, ARCHETYPE_DEFS } from '../../../lib/constants/archetypes.data.js';
import { esc, fmtPct, fmtTurns } from '../../../lib/utils/formatters.js';
import { renderManaIdentityHtml } from '../../ui/mana-identity.view.js';
import { renderDeckBracketPill } from '../../ui/deck-power-card.view.js';
import { wrapHScroll } from '../../ui/hscroll-table.js';
import { renderEmptyState } from '../../ui/empty-state.view.js';
import { buildCoachReport, getArchetypeLabel } from './coach.service.js';
import { renderDeckAnalyzerSection } from './deck-analyzer.view.js';

function chIcon(name, size = 15) {
  const paths = {
    compass: '<circle cx="12" cy="12" r="9.5"/><polygon points="16.2 7.8 14.1 14.1 7.8 16.2 9.9 9.9 16.2 7.8"/>',
    target: '<circle cx="12" cy="12" r="9.5"/><circle cx="12" cy="12" r="5.5"/><circle cx="12" cy="12" r="1.8" fill="currentColor"/>',
    spark: '<path d="M12 3.2l2.1 6.7 6.7 2.1-6.7 2.1L12 20.8l-2.1-6.7-6.7-2.1 6.7-2.1z"/>',
    sliders: '<line x1="4" y1="21" x2="4" y2="14"/><line x1="4" y1="10" x2="4" y2="3"/><line x1="12" y1="21" x2="12" y2="12"/><line x1="12" y1="8" x2="12" y2="3"/><line x1="20" y1="21" x2="20" y2="16"/><line x1="20" y1="12" x2="20" y2="3"/><line x1="2" y1="14" x2="6" y2="14"/><line x1="10" y1="8" x2="14" y2="8"/><line x1="18" y1="16" x2="22" y2="16"/>',
    flame: '<path d="M12 3c2.5 3 5 5.6 5 9.2a5 5 0 1 1-10 0c0-2.1 1-3.9 2.3-5.4.2 1.3 1 2.2 2 2.4-.5-2.1 0-4.3.7-6.2z"/>',
    snow: '<line x1="12" y1="2" x2="12" y2="22"/><line x1="2" y1="12" x2="22" y2="12"/><line x1="4.93" y1="4.93" x2="19.07" y2="19.07"/><line x1="19.07" y1="4.93" x2="4.93" y2="19.07"/>',
    clock: '<circle cx="12" cy="12" r="9.5"/><polyline points="12 6.5 12 12 16 14"/>',
    shield: '<path d="M12 3.2L5 6.2v5.4c0 4.6 3 8.4 7 9.6 4-1.2 7-5 7-9.6V6.2L12 3.2z"/><polyline points="9.2 12.2 11.2 14.2 15.2 9.8"/>',
    crown: '<path d="M3.5 17.5L5.2 7.5L9.6 11.8L12 6.2L14.4 11.8L18.8 7.5L20.5 17.5H3.5z"/><line x1="4.5" y1="20" x2="19.5" y2="20"/>',
    swords: '<path d="M14.5 17.5L3 6V3h3l11.5 11.5"/><path d="M13 19l6-6"/><path d="M16 16l4 4"/><path d="M9.5 17.5L21 6V3h-3L6.5 14.5"/><path d="M11 19l-6-6"/><path d="M8 16l-4 4"/>'
  };
  return `<svg width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" style="display:inline-block;vertical-align:middle;flex-shrink:0;">${paths[name] || paths.compass}</svg>`;
}

function chArchPillHtml(archKey, { small = false } = {}) {
  const def = ARCHETYPE_DEFS[archKey] || ARCHETYPE_DEFS.midrange;
  const lbl = getArchetypeLabel(archKey, { short: small });
  return `<span class="inline-flex items-center px-2 ${small ? 'py-0.2 text-[10px]' : 'py-0.5 text-xs'} rounded-md font-black border border-[#4E3626]" style="background:${def.bg};color:${def.fg};">${esc(lbl)}</span>`;
}

function chDeltaChipHtml(delta) {
  const safe = Number.isFinite(Number(delta)) ? Number(delta) : 0;
  const sign = safe >= 0 ? '+' : '';
  const pp = (safe * 100).toFixed(1);
  const cls = safe >= 0.04 ? 'badge-win' : (safe <= -0.04 ? 'badge-loss' : 'badge-neutral');
  return `<span class="px-1.5 py-0.2 rounded text-[11px] font-black tabular-nums ${cls}">${sign}${pp} pp</span>`;
}

function chRenderArchetypeEditor(allEditableDecks) {
  if (!state.coachShowEditor) return '';
  return `
    <div class="nb-card p-4 sm:p-5 space-y-3 bg-[#FCF8F0]">
      <div class="flex items-start justify-between gap-2 flex-wrap pb-2.5 border-b-2 border-[#4E3626]">
        <div>
          <h3 class="text-sm font-black inline-flex items-center gap-1.5">
            ${chIcon('sliders', 14)}
            <span>${esc(tr('Classificar Arquétipos dos Meus Decks', 'Classify My Deck Archetypes'))}</span>
          </h3>
          <p class="text-xs font-semibold text-muted mt-0.5">
            ${esc(tr(
              'O Bilio já identifica automaticamente o estilo de cada comandante, mas você pode ajustar qualquer deck em 1 toque (salvo na sua nuvem).',
              'Bilio auto-detects each commander’s style, and you can override any deck in 1 tap (synced to your cloud).'
            ))}
          </p>
        </div>
        <button type="button" id="btn-coach-toggle-editor" class="nb-btn px-3 py-1 text-xs">${esc(tr('Fechar editor', 'Close editor'))}</button>
      </div>

      <div id="coach-arch-editor-list" data-scroll-key="coach-arch-editor" class="space-y-2 max-h-96 overflow-y-auto scroll-thin pr-1">
        ${allEditableDecks.map(d => `
          <div class="nb-subtle p-2.5 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
            <div class="min-w-0 flex items-center gap-2">
              <div class="min-w-0">
                <div class="flex items-center gap-1.5 flex-wrap">
                  <div class="text-xs font-black truncate">${esc(d.displayName)}</div>
                  ${renderDeckBracketPill(d.deck)}
                </div>
                <div class="flex items-center gap-1.5 text-[11px] font-bold text-muted">
                  <span class="tabular-nums">${d.games} ${esc(tr(d.games === 1 ? 'jogo' : 'jogos', d.games === 1 ? 'game' : 'games'))}</span>
                  <span>·</span>
                  <span>${d.archetypeSource === 'manual' ? esc(tr('Manual', 'Custom')) : (d.archetypeSource === 'decklist' ? esc(tr('Decklist (99)', 'Decklist (99)')) : esc(tr('Auto', 'Auto')))}</span>
                </div>
              </div>
              ${d.colors && d.colors.length ? renderManaIdentityHtml(d.colors, { size: 'sm' }) : ''}
            </div>
            <div class="flex items-center gap-1 flex-wrap shrink-0">
              ${ARCHETYPE_ORDER.map(ak => {
                const active = d.archetypeKey === ak;
                const def = ARCHETYPE_DEFS[ak];
                return `
                  <button type="button" data-coach-set-arch="${esc(d.deck)}" data-arch-key="${ak}"
                    class="px-2 py-0.5 rounded-md text-[11px] font-extrabold border border-[#4E3626] cursor-pointer transition-all ${active ? 'shadow-[1.5px_1.5px_0_#4E3626] scale-[1.03]' : 'bg-[#FCF8F0] text-[#4E3626] opacity-65 hover:opacity-100'}"
                    ${active ? `style="background:${def.bg};color:${def.fg};"` : ''}>
                    ${esc(isEn() ? def.shortEn : def.shortPt)}
                  </button>
                `;
              }).join('')}
              ${d.archetypeSource === 'manual' ? `
                <button type="button" data-coach-set-arch="${esc(d.deck)}" data-arch-key="auto"
                  class="px-1.5 py-0.5 rounded text-[10px] font-bold underline text-muted cursor-pointer">
                  ${esc(tr('Auto', 'Auto'))}
                </button>
              ` : ''}
            </div>
          </div>
        `).join('')}
      </div>
    </div>
  `;
}

function chRenderFusedPowerSection(report) {
  const fused = report.fusedDecks;
  if (!fused) return '';

  if (!fused.items.length) {
    return `
      <section class="nb-folder">
        <div class="nb-folder-tab" style="background:#E2A64B"></div>
        <div class="nb-folder-body p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div class="space-y-1">
            <div class="flex items-center gap-2 flex-wrap">
              <span class="px-2 py-0.5 rounded-md text-[10px] font-black badge-pop-purple">COMMANDER TEMPLATE × BILIO</span>
              <h3 class="text-sm font-black">${esc(tr('Poder da Lista × Resultado Real', 'Decklist Power × Real Results'))}</h3>
            </div>
            <p class="text-xs font-semibold text-muted max-w-2xl">
              ${esc(tr(
                'Cole sua primeira decklist (aqui no Coach ou direto no Raio-X de qualquer deck) para calcular Letalidade, Velocidade, Consistência, Interação, Bracket (B1–B5) e cruzar com seu Win Rate real!',
                'Paste your first decklist (here in Coach or right inside any Deck X-Ray) to compute Lethality, Speed, Consistency, Interaction, Bracket (B1–B5), and cross-check with your real Win Rate!'
              ))}
            </p>
          </div>
          <button type="button" data-coach-sec="decklist" class="nb-btn nb-btn-yellow px-3.5 py-2 text-xs shrink-0">
            ${esc(tr('+ Analisar 1ª Decklist →', '+ Analyze 1st Decklist →'))}
          </button>
        </div>
      </section>
    `;
  }

  const pct = v => `${Math.round((Number(v) || 0) * 100)}%`;
  const scorePill = (val, bg) =>
    `<span class="ch-score-pill inline-block px-1.5 py-0.2 rounded font-mono font-black text-[11px] tabular-nums border border-[#4E3626]/60" style="background:${bg};">${Number(val || 0).toFixed(1)}</span>`;

  return `
    <section class="nb-folder">
      <div class="nb-folder-tab" style="background:#E2A64B"></div>
      <div class="nb-folder-body p-4 sm:p-5 space-y-4">
        <div class="flex items-start justify-between gap-3 flex-wrap pb-3 border-b-2 border-[#4E3626]">
          <div>
            <div class="flex items-center gap-2 flex-wrap">
              <h3 class="text-base font-black inline-flex items-center gap-1.5">
                ${chIcon('target', 16)}
                <span>${esc(tr('Poder da Lista × Resultado Real', 'Decklist Power × Real Results'))}</span>
              </h3>
              <span class="px-2 py-0.5 rounded-md text-[11px] badge-pop-yellow tabular-nums">
                ${fused.analyzedCount}/${fused.totalOwnDecks} ${esc(tr('decks analisados', 'analyzed decks'))}
              </span>
            </div>
            <p class="text-xs font-semibold text-muted mt-0.5">
              ${esc(tr(
                'Cruza as 4 notas matemáticas da decklist (Letalidade, Velocidade, Consistência, Interação) e Bracket com o seu Win Rate real na mesa.',
                'Cross-checks the 4 mathematical decklist pillars (Lethality, Speed, Consistency, Interaction) and Bracket against your real table Win Rate.'
              ))}
            </p>
          </div>
          <button type="button" data-coach-sec="decklist" class="nb-btn nb-btn-yellow px-3 py-1.5 text-xs shrink-0">
            ${esc(tr('+ Analisar outro deck', '+ Analyze another deck'))}
          </button>
        </div>

        <!-- Average 4-Pillar Profile Strip -->
        <div class="grid grid-cols-2 sm:grid-cols-5 gap-2 text-center">
          <div class="nb-subtle p-2">
            <div class="text-[10px] font-black uppercase text-muted">${esc(tr('Poder Médio', 'Avg Power'))}</div>
            <div class="text-base font-black tabular-nums">${fused.avgScores.overall.toFixed(1)}<span class="text-[10px] text-muted">/10</span></div>
          </div>
          <div class="nb-subtle p-2">
            <div class="text-[10px] font-black uppercase text-muted">${esc(tr('Letalidade', 'Lethality'))}</div>
            <div class="text-base font-black tabular-nums">${fused.avgScores.lethality.toFixed(1)}</div>
          </div>
          <div class="nb-subtle p-2">
            <div class="text-[10px] font-black uppercase text-muted">${esc(tr('Velocidade', 'Speed'))}</div>
            <div class="text-base font-black tabular-nums">${fused.avgScores.speed.toFixed(1)}</div>
          </div>
          <div class="nb-subtle p-2">
            <div class="text-[10px] font-black uppercase text-muted">${esc(tr('Consistência', 'Consistency'))}</div>
            <div class="text-base font-black tabular-nums">${fused.avgScores.consistency.toFixed(1)}</div>
          </div>
          <div class="nb-subtle p-2 col-span-2 sm:col-span-1">
            <div class="text-[10px] font-black uppercase text-muted">${esc(tr('Interação', 'Interaction'))}</div>
            <div class="text-base font-black tabular-nums">${fused.avgScores.interaction.toFixed(1)}</div>
          </div>
        </div>

        <!-- Fused Comparison Table -->
        <div class="nb-card overflow-hidden">
          ${wrapHScroll(`
            <table class="w-full min-w-[760px] text-xs text-left border-collapse">
              <thead>
                <tr class="border-b-2 border-[#4E3626] bg-[#F1D27A]">
                  <th class="py-2 px-3 font-black whitespace-nowrap">Deck</th>
                  <th class="py-2 px-2.5 font-black whitespace-nowrap">Bracket</th>
                  <th class="py-2 px-2.5 font-black text-center whitespace-nowrap" data-tip="${esc(tr('Letalidade · Velocidade · Consistência · Interação (0–10)', 'Lethality · Speed · Consistency · Interaction (0–10)'))}">${esc(tr('Let · Vel · Con · Int', 'Let · Spd · Con · Int'))}</th>
                  <th class="py-2 px-2.5 font-black text-right whitespace-nowrap">Screw</th>
                  <th class="py-2 px-2.5 font-black text-right whitespace-nowrap">${esc(tr('WR Real', 'Real WR'))}</th>
                  <th class="py-2 px-3 font-black min-w-[210px]">${esc(tr('Veredito Coach', 'Coach Verdict'))}</th>
                </tr>
              </thead>
              <tbody class="divide-y divide-[#DCCBAE]">
                ${fused.items.map(it => {
                  const p = it.analysis.power;
                  const toneCls = it.tone === 'green' ? 'text-[#263117]' : (it.tone === 'coral' ? 'text-[#9A3412]' : 'text-[#4E3626]');
                  return `
                    <tr class="hover:bg-[#F3ECE0]/70">
                      <td class="py-2.5 px-3">
                        <button type="button" data-coach-jump-deck="${esc(it.deck)}" class="text-left group cursor-pointer space-y-0.5">
                          <div class="font-black group-hover:underline">${esc(it.displayName)}</div>
                          <div class="flex items-center gap-1 flex-wrap">
                            ${chArchPillHtml(it.archetypeKey, { small: true })}
                            ${it.roleKey ? `<span class="px-1.5 py-0.2 rounded text-[10px] font-black badge-neutral">${esc(it.roleKey === 'beatdown' ? tr('Beatdown', 'Beatdown') : (it.roleKey === 'control' ? tr('Controle', 'Control') : tr('Pivô', 'Pivot')))}</span>` : ''}
                            <span class="text-[10px] font-bold text-muted tabular-nums">${it.games}j · MV ${Number(it.analysis.avgMv || 0).toFixed(2)}</span>
                          </div>
                        </button>
                      </td>
                      <td class="py-2.5 px-2.5 whitespace-nowrap">
                        ${renderDeckBracketPill(it.deck)}
                      </td>
                      <td class="py-2.5 px-2.5 text-center whitespace-nowrap">
                        <div class="inline-flex items-center gap-1">
                          ${scorePill(p.lethality, '#F6DFD7')}
                          ${scorePill(p.speed, '#F1D27A')}
                          ${scorePill(p.consistency, '#E7EBC0')}
                          ${scorePill(p.interaction, '#CBE0E6')}
                        </div>
                      </td>
                      <td class="py-2.5 px-2.5 text-right font-black tabular-nums whitespace-nowrap ${it.screw >= 0.12 ? 'text-[#D7653A]' : ''}">
                        ${pct(it.screw)}
                      </td>
                      <td class="py-2.5 px-2.5 text-right whitespace-nowrap">
                        ${it.games > 0 ? `
                          <div class="font-black tabular-nums">${fmtPct(it.wr, 0)}</div>
                          <div>${chDeltaChipHtml(it.delta)}</div>
                        ` : `<span class="text-muted font-bold">—</span>`}
                      </td>
                      <td class="py-2.5 px-3 text-[11px] font-bold leading-snug ${toneCls}">
                        ${esc(it.verdict)}
                      </td>
                    </tr>
                  `;
                }).join('')}
              </tbody>
            </table>
          `)}
        </div>
      </div>
    </section>
  `;
}

function chRenderActionPlan(plan) {
  const toneStyles = {
    green: { tab: '#C8CF7A', badge: 'badge-win' },
    coral: { tab: '#D7653A', badge: 'badge-loss' },
    yellow: { tab: '#F1D27A', badge: 'badge-pop-yellow' },
    purple: { tab: '#E2A64B', badge: 'badge-pop-purple' }
  };
  return `
    <section class="space-y-2.5">
      <div class="flex items-center justify-between gap-2 flex-wrap">
        <h3 class="text-sm font-black inline-flex items-center gap-1.5">
          ${chIcon('target', 15)}
          <span>${esc(tr('Plano de Evolução Personalizado', 'Personalized Growth Plan'))}</span>
        </h3>
        <span class="text-xs font-semibold text-muted">${esc(tr('Gerado a partir dos seus jogos reais para destravar mais vitórias', 'Generated from your real matches to unlock more wins'))}</span>
      </div>
      <div class="grid grid-cols-1 md:grid-cols-2 gap-3.5">
        ${plan.map(item => {
          const st = toneStyles[item.tone] || toneStyles.yellow;
          return `
            <div class="nb-folder">
              <div class="nb-folder-tab" style="background:${st.tab}"></div>
              <div class="nb-folder-body p-4 space-y-2">
                <span class="px-2 py-0.5 rounded-md text-[11px] font-black ${st.badge}">${esc(item.tag)}</span>
                <h4 class="text-sm font-black leading-snug">${esc(item.title)}</h4>
                <p class="text-xs font-medium text-muted leading-relaxed">${esc(item.body)}</p>
              </div>
            </div>
          `;
        }).join('')}
      </div>
    </section>
  `;
}

function chRenderArchetypesSection(report) {
  const { list, best, growth } = report.archetypes;
  if (!list.length) return '';

  return `
    <section class="nb-folder">
      <div class="nb-folder-tab" style="background:#F1D27A"></div>
      <div class="nb-folder-body p-4 sm:p-5 space-y-4">
        <div class="flex items-start justify-between gap-3 flex-wrap pb-3 border-b-2 border-[#4E3626]">
          <div>
            <div class="flex items-center gap-2 flex-wrap">
              <h3 class="text-base font-black inline-flex items-center gap-1.5">
                ${chIcon('spark', 16)}
                <span>${esc(tr('DNA de Arquétipos — Onde Você Brilha', 'Archetype DNA — Where You Shine'))}</span>
              </h3>
              <span class="px-2 py-0.5 rounded-md text-[11px] badge-pop-purple">${list.length} ${esc(tr(list.length === 1 ? 'estilo' : 'estilos', list.length === 1 ? 'style' : 'styles'))}</span>
            </div>
            <p class="text-xs font-semibold text-muted mt-0.5">
              ${esc(tr(
                'Compara sua taxa de vitória real contra a probabilidade justa da mesa (1/N) em cada estilo de deck.',
                'Compares your actual win rate against fair pod odds (1/N) across each deck playstyle.'
              ))}
            </p>
          </div>
          <button type="button" id="btn-coach-toggle-editor" class="nb-btn px-3 py-1.5 text-xs inline-flex items-center gap-1.5">
            ${chIcon('sliders', 13)}
            <span>${esc(tr('Ajustar arquétipos dos decks', 'Adjust deck archetypes'))}</span>
          </button>
        </div>

        ${(best || growth) ? `
          <div class="grid grid-cols-1 md:grid-cols-2 gap-3">
            ${best ? `
              <div class="p-3.5 rounded-xl bg-[#C8CF7A]/35 border-2 border-[#4E3626] space-y-1.5">
                <div class="flex items-center justify-between gap-2 flex-wrap">
                  <span class="text-[11px] font-black uppercase tracking-wider text-[#263117]">${esc(tr('Melhor Performance', 'Best Performance'))}</span>
                  ${chDeltaChipHtml(best.delta)}
                </div>
                <div class="flex items-center gap-2 flex-wrap">
                  ${chArchPillHtml(best.key)}
                  <span class="text-lg font-black tabular-nums">${fmtPct(best.wr)}</span>
                  <span class="text-xs font-bold text-muted tabular-nums">(${fmtRecord(best.w, best.l, best.d)} · ${best.games}j)</span>
                </div>
                <p class="text-xs font-semibold leading-relaxed">
                  ${esc(tr(
                    `Com decks ${best.shortLabel.toLowerCase()} (${best.decks.slice(0, 3).map(d => d.displayName).join(', ') || '—'}), você performa consistentemente acima da mesa.`,
                    `With ${best.shortLabel.toLowerCase()} decks (${best.decks.slice(0, 3).map(d => d.displayName).join(', ') || '—'}), you consistently outperform pod odds.`
                  ))}
                </p>
              </div>
            ` : ''}
            ${growth ? `
              <div class="p-3.5 rounded-xl bg-[#F6DFD7]/60 border-2 border-[#4E3626] space-y-1.5">
                <div class="flex items-center justify-between gap-2 flex-wrap">
                  <span class="text-[11px] font-black uppercase tracking-wider text-[#4E3626]">${esc(tr('Maior Margem de Evolução', 'Biggest Room to Grow'))}</span>
                  ${chDeltaChipHtml(growth.delta)}
                </div>
                <div class="flex items-center gap-2 flex-wrap">
                  ${chArchPillHtml(growth.key)}
                  <span class="text-lg font-black tabular-nums">${fmtPct(growth.wr)}</span>
                  <span class="text-xs font-bold text-muted tabular-nums">(${fmtRecord(growth.w, growth.l, growth.d)} · ${growth.games}j)</span>
                </div>
                <p class="text-xs font-semibold leading-relaxed">
                  ${esc(isEn() ? growth.def.tipGrowEn : growth.def.tipGrowPt)}
                </p>
              </div>
            ` : ''}
          </div>
        ` : ''}

        <!-- Detailed Archetype Breakdown Cards -->
        <div class="grid grid-cols-1 md:grid-cols-2 gap-3">
          ${list.map(a => {
            const barW = Math.max(6, Math.min(100, Math.round(a.wr * 100)));
            return `
              <div class="nb-subtle p-3.5 space-y-2.5">
                <div class="flex items-start justify-between gap-2">
                  <div class="space-y-1 min-w-0">
                    ${chArchPillHtml(a.key)}
                    <div class="text-[11px] font-medium text-muted leading-snug">${esc(isEn() ? a.def.descEn : a.def.descPt)}</div>
                  </div>
                  <div class="text-right shrink-0">
                    <div class="text-lg font-black tabular-nums leading-none">${fmtPct(a.wr)}</div>
                    <div class="mt-1">${chDeltaChipHtml(a.delta)}</div>
                  </div>
                </div>

                <div class="h-2.5 rounded-full bg-[#FCF8F0] border border-[#4E3626] overflow-hidden">
                  <div class="h-full rounded-full" style="width:${barW}%;background:${a.def.bg};"></div>
                </div>

                <div class="flex items-center justify-between gap-2 flex-wrap text-[11px] font-bold text-muted tabular-nums">
                  <span>${fmtRecord(a.w, a.l, a.d)} (${a.games}j · exp. ${fmtPct(a.expWr, 0)})</span>
                  <div class="flex items-center gap-2">
                    ${a.p2.total ? `<span>1v1: <strong class="text-[#4E3626]">${fmtPct(a.p2.wr, 0)}</strong> (${a.p2.total}j)</span>` : ''}
                    ${a.p4.total ? `<span>4P: <strong class="text-[#4E3626]">${fmtPct(a.p4.wr, 0)}</strong> (${a.p4.total}j)</span>` : ''}
                    ${a.avgTurns ? `<span>~${fmtTurns(a.avgTurns)}</span>` : ''}
                  </div>
                </div>

                ${a.decks.length ? `
                  <div class="flex items-center gap-1 flex-wrap pt-1.5 border-t border-[#DCCBAE]">
                    ${a.decks.slice(0, 6).map(dk => `
                      <button type="button" data-coach-jump-deck="${esc(dk.deck)}"
                        class="px-2 py-0.5 rounded-md text-[11px] font-extrabold bg-[#FCF8F0] hover:bg-[#F1D27A] border border-[#4E3626]/60 cursor-pointer inline-flex items-center gap-1">
                        <span class="truncate max-w-[140px]">${esc(dk.displayName)}</span>
                        <span class="text-[10px] text-muted tabular-nums">${fmtPct(dk.wr, 0)}</span>
                      </button>
                    `).join('')}
                  </div>
                ` : ''}
              </div>
            `;
          }).join('')}
        </div>
      </div>
    </section>
  `;
}

function chRenderPodMatrix(report) {
  const { pod4Champions, duelSpecialists } = report.podMatrix;
  if (!pod4Champions.length && !duelSpecialists.length) return '';

  const renderRow = (d, statObj, fairWr) => {
    const delta = statObj.wr - fairWr;
    return `
      <button type="button" data-coach-jump-deck="${esc(d.deck)}"
        class="w-full text-left p-2.5 rounded-xl bg-[#FCF8F0] hover:bg-[#F1D27A]/50 border border-[#DCCBAE] flex items-center justify-between gap-2 cursor-pointer transition-colors">
        <div class="min-w-0 space-y-0.5">
          <div class="flex items-center gap-1.5 flex-wrap">
            <span class="text-xs font-black truncate max-w-[175px]">${esc(d.displayName)}</span>
            ${chArchPillHtml(d.archetypeKey, { small: true })}
          </div>
          <div class="text-[11px] font-semibold text-muted tabular-nums">
            ${fmtRecord(statObj.w, statObj.l, statObj.d)} · ${statObj.total} ${esc(tr(statObj.total === 1 ? 'jogo' : 'jogos', statObj.total === 1 ? 'game' : 'games'))}
          </div>
        </div>
        <div class="text-right shrink-0 space-y-0.5">
          <div class="text-sm font-black tabular-nums">${fmtPct(statObj.wr)}</div>
          ${chDeltaChipHtml(delta)}
        </div>
      </button>
    `;
  };

  return `
    <section class="grid grid-cols-1 lg:grid-cols-2 gap-4">
      <div class="nb-folder">
        <div class="nb-folder-tab" style="background:#C8CF7A"></div>
        <div class="nb-folder-body p-4 space-y-3">
          <div>
            <h3 class="text-sm font-black inline-flex items-center gap-1.5">
              ${chIcon('crown', 15)}
              <span>${esc(tr('Qual Deck Levar para o Mesão 4P?', 'Best Decks for 4P Pods'))}</span>
            </h3>
            <p class="text-xs font-semibold text-muted mt-0.5">${esc(tr('Ordenados por taxa de vitória real em mesas de 4+ jogadores (esperado: 25%)', 'Ranked by actual win rate in 4+ player pods (fair odds: 25%)'))}</p>
          </div>
          ${pod4Champions.length ? `
            <div class="space-y-1.5">${pod4Champions.map(d => renderRow(d, d.p4, 0.25)).join('')}</div>
          ` : `
            <div class="nb-subtle p-3 text-xs font-semibold text-muted">${esc(tr('Jogue pelo menos 2 mesas 4P com um deck para desbloquear esta recomendação.', 'Play at least 2 4P games with a deck to unlock this ranking.'))}</div>
          `}
        </div>
      </div>

      <div class="nb-folder">
        <div class="nb-folder-tab" style="background:#E2A64B"></div>
        <div class="nb-folder-body p-4 space-y-3">
          <div>
            <h3 class="text-sm font-black inline-flex items-center gap-1.5">
              ${chIcon('swords', 15)}
              <span>${esc(tr('Especialistas de Duelo (1v1)', '1v1 Duel Specialists'))}</span>
            </h3>
            <p class="text-xs font-semibold text-muted mt-0.5">${esc(tr('Decks com melhor desempenho em partidas 1v1 (esperado: 50%)', 'Decks with strongest performance in 1v1 duels (fair odds: 50%)'))}</p>
          </div>
          ${duelSpecialists.length ? `
            <div class="space-y-1.5">${duelSpecialists.map(d => renderRow(d, d.p2, 0.50)).join('')}</div>
          ` : `
            <div class="nb-subtle p-3 text-xs font-semibold text-muted">${esc(tr('Jogue pelo menos 3 partidas 1v1 com um deck para desbloquear esta lista.', 'Play at least 3 1v1 games with a deck to unlock this ranking.'))}</div>
          `}
        </div>
      </div>
    </section>
  `;
}

function chRenderTimingAndMomentum(report) {
  const { turnWindows, turnOrder, deckTrends } = report;
  const hasTrends = deckTrends.hotDecks.length || deckTrends.coldDecks.length;

  return `
    <section class="grid grid-cols-1 lg:grid-cols-2 gap-4">
      <!-- Turn Windows -->
      <div class="nb-folder">
        <div class="nb-folder-tab" style="background:#CBE0E6"></div>
        <div class="nb-folder-body p-4 space-y-3">
          <div>
            <h3 class="text-sm font-black inline-flex items-center gap-1.5">
              ${chIcon('clock', 15)}
              <span>${esc(tr('Janela de Vitória (Turnos)', 'Winning Turn Window'))}</span>
            </h3>
            <p class="text-xs font-semibold text-muted mt-0.5">${esc(tr('Em qual fase do jogo suas decisões e listas mais convertem vitórias', 'Which phase of the game converts your games into wins'))}</p>
          </div>
          ${turnWindows.totalWithTurns >= 3 ? `
            <div class="space-y-2">
              ${turnWindows.buckets.map(b => {
                const barW = b.total ? Math.max(6, Math.round(b.wr * 100)) : 0;
                const barCol = b.delta >= 0.04 ? '#C8CF7A' : (b.delta <= -0.04 ? '#D7653A' : '#E2A64B');
                return `
                  <div class="nb-subtle p-2.5 space-y-1">
                    <div class="flex items-center justify-between gap-2 text-xs">
                      <span class="font-black">${esc(b.label)}</span>
                      <span class="font-black tabular-nums">${b.total ? fmtPct(b.wr) : '—'} <span class="text-muted font-bold">(${b.total}j)</span></span>
                    </div>
                    <div class="h-2 rounded-full bg-[#FCF8F0] border border-[#4E3626] overflow-hidden">
                      <div class="h-full rounded-full" style="width:${barW}%;background:${barCol};"></div>
                    </div>
                  </div>
                `;
              }).join('')}
            </div>

            ${turnWindows.deckAlerts.length ? `
              <div class="space-y-1.5 pt-2 border-t border-[#DCCBAE]">
                <div class="text-[11px] font-black uppercase tracking-wider text-muted">${esc(tr('Alertas por Deck (Curto vs. Longo)', 'Per-Deck Tempo Alerts'))}</div>
                ${turnWindows.deckAlerts.map(al => `
                  <div class="p-2 rounded-lg bg-[#FCF8F0] border border-[#DCCBAE] text-xs">
                    <div class="font-black">${esc(al.displayName)}</div>
                    <div class="text-[11px] font-semibold text-muted mt-0.5">
                      ${esc(al.prefersEarly
                        ? tr(`Até 7 turnos: ${fmtPct(al.earlyWr, 0)} (${al.earlyGames}j) → 8+ turnos cai para ${fmtPct(al.lateWr, 0)} (${al.lateGames}j). Precisa fechar cedo ou ganhar mais gás.`, `≤7 turns: ${fmtPct(al.earlyWr, 0)} (${al.earlyGames}g) → drops to ${fmtPct(al.lateWr, 0)} (${al.lateGames}g) on turn 8+. Close faster or add draw.`)
                        : tr(`Até 7 turnos: ${fmtPct(al.earlyWr, 0)} (${al.earlyGames}j) → 8+ turnos sobe para ${fmtPct(al.lateWr, 0)} (${al.lateGames}j). Deck de valor que brilha se sobreviver ao early game.`, `≤7 turns: ${fmtPct(al.earlyWr, 0)} (${al.earlyGames}g) → climbs to ${fmtPct(al.lateWr, 0)} (${al.lateGames}g) on turn 8+. Thrives if you survive early.`))}
                    </div>
                  </div>
                `).join('')}
              </div>
            ` : ''}
          ` : `
            <div class="nb-subtle p-3 text-xs font-semibold text-muted">${esc(tr('Registre a duração em turnos em pelo menos 3 partidas para destravar sua curva de tempo.', 'Log turn counts in at least 3 matches to unlock your turn window curve.'))}</div>
          `}
        </div>
      </div>

      <!-- Turn Order + Momentum -->
      <div class="space-y-4">
        <div class="nb-folder">
          <div class="nb-folder-tab" style="background:#F1D27A"></div>
          <div class="nb-folder-body p-4 space-y-3">
            <div>
              <h3 class="text-sm font-black">${esc(tr('Efeito da Ordem de Jogada', 'Turn Order Impact'))}</h3>
              <p class="text-xs font-semibold text-muted mt-0.5">${esc(tr('Quanto começar na frente ou atrás afeta sua taxa de vitória', 'How seating order impacts your win rate'))}</p>
            </div>
            ${turnOrder.recorded >= 4 ? `
              <div class="grid grid-cols-2 sm:grid-cols-4 gap-2">
                ${turnOrder.slots.map(s => `
                  <div class="nb-subtle p-2.5 text-center space-y-0.5">
                    <div class="text-[11px] font-black text-muted">${esc(s.label)}</div>
                    <div class="text-base font-black tabular-nums">${s.total ? fmtPct(s.wr, 0) : '—'}</div>
                    <div class="text-[10px] font-bold text-muted tabular-nums">${s.total}j</div>
                  </div>
                `).join('')}
              </div>
              ${turnOrder.seatGap !== null ? `
                <div class="text-xs font-semibold text-muted">
                  ${esc(turnOrder.seatGap >= 0.12
                    ? tr(`Você cai ${(turnOrder.seatGap * 100).toFixed(0)} pp quando joga em 3º/4º. Nesses assentos, priorize mãos com ramp barato ou resposta turno 1–2.`, `You drop ${(turnOrder.seatGap * 100).toFixed(0)} pp in seats 3–4. Prioritize cheap ramp or early answers when going late.`)
                    : tr('Boa estabilidade independente da posição na mesa — você consegue jogar bem mesmo saindo atrás.', 'Good stability across seating order — you hold strong equity even when going later.'))}
                </div>
              ` : ''}
            ` : `
              <div class="nb-subtle p-3 text-xs font-semibold text-muted">${esc(tr('Preencha a Ordem de Jogada em 4+ partidas para medir o impacto do assento.', 'Log Turn Order in 4+ matches to measure seat impact.'))}</div>
            `}
          </div>
        </div>

        ${hasTrends ? `
          <div class="nb-folder">
            <div class="nb-folder-tab" style="background:#D7653A"></div>
            <div class="nb-folder-body p-4 space-y-2.5">
              <h3 class="text-sm font-black">${esc(tr('Detector de Fadiga & Evolução por Deck', 'Deck Momentum & Meta Adaptation'))}</h3>
              <div class="space-y-1.5">
                ${deckTrends.hotDecks.map(d => `
                  <div class="p-2.5 rounded-xl bg-[#C8CF7A]/35 border border-[#4E3626] flex items-center justify-between gap-2 text-xs">
                    <div class="min-w-0">
                      <div class="font-black inline-flex items-center gap-1 text-[#263117]">${chIcon('flame', 13)}<span class="truncate">${esc(d.displayName)}</span></div>
                      <div class="text-[11px] font-semibold text-muted">${esc(tr(`Em alta: subiu de ${fmtPct(d.trend.earlyWr, 0)} para ${fmtPct(d.trend.recentWr, 0)} nos últimos ${d.trend.recentGames} jogos`, `Heating up: climbed from ${fmtPct(d.trend.earlyWr, 0)} to ${fmtPct(d.trend.recentWr, 0)} over last ${d.trend.recentGames} games`))}</div>
                    </div>
                    <span class="px-1.5 py-0.5 rounded badge-win text-[11px] font-black tabular-nums shrink-0">+${Math.round(d.trend.diff * 100)} pp</span>
                  </div>
                `).join('')}
                ${deckTrends.coldDecks.map(d => `
                  <div class="p-2.5 rounded-xl bg-[#F6DFD7]/70 border border-[#4E3626] flex items-center justify-between gap-2 text-xs">
                    <div class="min-w-0">
                      <div class="font-black inline-flex items-center gap-1 text-[#4E3626]">${chIcon('snow', 13)}<span class="truncate">${esc(d.displayName)}</span></div>
                      <div class="text-[11px] font-semibold text-muted">${esc(tr(`Meta adaptado: caiu de ${fmtPct(d.trend.earlyWr, 0)} para ${fmtPct(d.trend.recentWr, 0)} recentemente`, `Meta adapted: dropped from ${fmtPct(d.trend.earlyWr, 0)} to ${fmtPct(d.trend.recentWr, 0)} recently`))}</div>
                    </div>
                    <span class="px-1.5 py-0.5 rounded badge-loss text-[11px] font-black tabular-nums shrink-0">${Math.round(d.trend.diff * 100)} pp</span>
                  </div>
                `).join('')}
              </div>
            </div>
          </div>
        ` : ''}
      </div>
    </section>
  `;
}

function chRenderKryptonite(report) {
  const { rows, toughestCmds } = report.kryptonite;
  if (!rows.length && !toughestCmds.length) return '';

  return `
    <section class="nb-folder">
      <div class="nb-folder-tab" style="background:#4E3626"></div>
      <div class="nb-folder-body p-4 sm:p-5 space-y-4">
        <div>
          <h3 class="text-sm font-black inline-flex items-center gap-1.5">
            ${chIcon('shield', 15)}
            <span>${esc(tr('Kryptonita de Cores & Matchups Mais Difíceis', 'Color Kryptonite & Toughest Matchups'))}</span>
          </h3>
          <p class="text-xs font-semibold text-muted mt-0.5">
            ${esc(tr('Sua taxa de vitória enfrentando comandantes de cada cor — da cor mais difícil para a mais favorável.', 'Your win rate when facing commanders of each mana color — from hardest to easiest.'))}
          </p>
        </div>

        <div class="grid grid-cols-1 lg:grid-cols-12 gap-4">
          <div class="lg:col-span-7 space-y-2">
            ${rows.map((r, idx) => {
              const barW = Math.max(6, Math.round(r.wr * 100));
              return `
                <div class="nb-subtle p-2.5 space-y-1">
                  <div class="flex items-center justify-between gap-2 text-xs">
                    <span class="inline-flex items-center gap-1.5 font-black">
                      <span class="w-5 h-5 rounded-full border border-[#4E3626] inline-flex items-center justify-center shrink-0" style="background:${r.bg};color:${r.fg};">${r.svg}</span>
                      <span>${esc(tr(`Contra ${r.label}`, `Vs. ${r.label}`))}</span>
                      ${idx === 0 ? `<span class="px-1.5 py-0.2 rounded badge-loss text-[10px]">${esc(tr('Mais difícil', 'Hardest'))}</span>` : ''}
                    </span>
                    <span class="font-black tabular-nums">${fmtPct(r.wr)} <span class="text-muted font-bold">(${r.w}V–${r.l}D · ${r.games}j)</span></span>
                  </div>
                  <div class="h-2 rounded-full bg-[#FCF8F0] border border-[#4E3626] overflow-hidden">
                    <div class="h-full rounded-full" style="width:${barW}%;background:${r.bg};"></div>
                  </div>
                </div>
              `;
            }).join('')}
          </div>

          <div class="lg:col-span-5 space-y-2">
            <div class="text-[11px] font-black uppercase tracking-wider text-muted">${esc(tr('Comandantes que mais te punem', 'Commanders That Beat You Most'))}</div>
            ${toughestCmds.length ? toughestCmds.map(c => `
              <div class="nb-subtle p-2.5 flex items-center justify-between gap-2 text-xs">
                <div class="min-w-0">
                  <div class="font-black truncate">${esc(c.cmd)}</div>
                  <div class="text-[11px] font-semibold text-muted tabular-nums">${c.w}V–${c.l}D · ${c.games} ${esc(tr('mesas', 'games'))}</div>
                </div>
                <span class="px-2 py-0.5 rounded badge-loss text-xs font-black tabular-nums shrink-0">${fmtPct(c.wr, 0)}</span>
              </div>
            `).join('') : `
              <div class="nb-subtle p-3 text-xs font-semibold text-muted">${esc(tr('Nenhum comandante adversário te venceu 2+ vezes em 3+ mesas ainda.', 'No enemy commander has beaten you 2+ times across 3+ games yet.'))}</div>
            `}
          </div>
        </div>
      </div>
    </section>
  `;
}

export function renderCoach(filtered) {
  if (!canAccessProFeatures()) {
    return renderEmptyState();
  }
  if (!filtered || !filtered.length) {
    return renderEmptyState();
  }

  const report = buildCoachReport(filtered);
  const sec = state.coachSection || 'all';

  return `
    <div class="space-y-5">
      <!-- Coach Pro Header Banner -->
      <section class="nb-card p-4 sm:p-5 bg-[#F1D27A] space-y-3">
        <div class="flex items-start justify-between gap-3 flex-wrap">
          <div class="space-y-1">
            <div class="flex items-center gap-2 flex-wrap">
              <span class="px-2 py-0.5 rounded-md text-[11px] font-black bg-[#4E3626] text-[#F1D27A] inline-flex items-center gap-1">
                ${chIcon('compass', 12)}
                <span>BILIO COACH · PRO BETA</span>
              </span>
              <span class="px-2 py-0.5 rounded-md text-[11px] font-black bg-[#FCF8F0] border border-[#4E3626] tabular-nums">
                ${report.total} ${esc(tr('partidas analisadas', 'matches analyzed'))}
              </span>
            </div>
            <h2 class="text-xl sm:text-2xl font-black tracking-tight">
              ${esc(tr('Seu laboratório para evoluir no Magic.', 'Your lab to level up your Magic game.'))}
            </h2>
            <p class="text-xs font-bold opacity-85 max-w-2xl">
              ${esc(tr(
                'Análise exclusiva de arquétipos de deck, transição 1v1 → 4P, janela de turnos, ordem de jogada e matchups para transformar dados em decisões melhores na mesa.',
                'Exclusive analysis of deck archetypes, 1v1 → 4P transition, turn windows, seat order, and matchups to turn data into sharper in-game decisions.'
              ))}
            </p>
          </div>
          <button type="button" id="btn-coach-toggle-editor" class="nb-btn px-3 py-2 text-xs inline-flex items-center gap-1.5 shrink-0">
            ${chIcon('sliders', 13)}
            <span>${esc(state.coachShowEditor ? tr('Fechar Classificador', 'Close Classifier') : tr('Classificar Meus Decks', 'Classify My Decks'))}</span>
          </button>
        </div>

        <div class="flex items-center gap-1.5 flex-wrap pt-1">
          ${[
            { k: 'all', l: tr('Tudo', 'All') },
            { k: 'archetypes', l: tr('Arquétipos', 'Archetypes') },
            { k: 'decklist', l: tr('Analisar Decklist', 'Decklist Analyzer') },
            { k: 'pods', l: tr('1v1 vs. 4P', '1v1 vs. 4P') },
            { k: 'timing', l: tr('Turnos & Ordem', 'Turns & Order') },
            { k: 'matchups', l: tr('Kryptonita', 'Kryptonite') }
          ].map(tab => `
            <button type="button" data-coach-sec="${tab.k}"
              class="nb-pill px-3 py-1 text-xs ${sec === tab.k ? 'nb-pill-active' : 'bg-[#FCF8F0]'}">
              ${esc(tab.l)}
            </button>
          `).join('')}
        </div>
      </section>

      ${chRenderArchetypeEditor(report.allEditableDecks)}

      ${sec === 'decklist' ? renderDeckAnalyzerSection(report.allEditableDecks) : ''}
      ${sec === 'all' ? chRenderActionPlan(report.actionPlan) : ''}
      ${sec === 'all' || sec === 'archetypes' ? chRenderFusedPowerSection(report) : ''}
      ${sec === 'all' || sec === 'archetypes' ? chRenderArchetypesSection(report) : ''}
      ${sec === 'all' || sec === 'pods' ? chRenderPodMatrix(report) : ''}
      ${sec === 'all' || sec === 'timing' ? chRenderTimingAndMomentum(report) : ''}
      ${sec === 'all' || sec === 'matchups' ? chRenderKryptonite(report) : ''}
    </div>
  `;
}
