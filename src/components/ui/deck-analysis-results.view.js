import { isEn, tr } from '../../services/i18n.service.js';
import { esc } from '../../lib/utils/formatters.js';
import { daUiState } from '../../lib/deck-analysis/deck-analysis-meta.js';
import { renderDeckPowerCard } from './deck-power-card.view.js';

function darIcon(name, size = 14) {
  const paths = {
    spark: '<path d="M12 3.2l2.1 6.7 6.7 2.1-6.7 2.1L12 20.8l-2.1-6.7-6.7-2.1 6.7-2.1z"/>',
    shuffle: '<polyline points="16 3 21 3 21 8"/><line x1="4" y1="20" x2="21" y2="3"/><polyline points="21 16 21 21 16 21"/><line x1="15" y1="15" x2="21" y2="21"/><line x1="4" y1="4" x2="9" y2="9"/>',
    check: '<polyline points="20 6 9 17 4 12"/>'
  };
  return `<svg width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" style="display:inline-block;vertical-align:middle;flex-shrink:0;">${paths[name] || paths.spark}</svg>`;
}

function darRoleLabel(role) {
  const map = {
    land: tr('Terreno', 'Land'),
    ramp: 'Ramp',
    draw: 'Draw',
    interaction: tr('Interação', 'Interaction'),
    tutor: 'Tutor',
    theme: tr('Tema', 'Theme')
  };
  return map[role] || role;
}

function darBeatdownMeta(roleKey) {
  const map = {
    beatdown: {
      label: tr('Agressor (Beatdown)', 'Aggressor (Beatdown)'),
      bg: '#D7653A',
      fg: '#FCF8F0',
      guide: tr(
        'Pela regra "Who’s the Beatdown?" (Mike Flores), seu deck vence impondo relógio cedo. Priorize pressão e fechamento antes dos turnos 8–10 — não troque tempo por valor lento contra decks de controle/ramp.',
        'By Mike Flores’ "Who’s the Beatdown?", your list wins by setting an early clock. Push pressure and close before turns 8–10 rather than trading tempo for slow value against control/ramp.'
      )
    },
    control: {
      label: tr('Controle / Inevitabilidade', 'Control / Inevitability'),
      bg: '#53589A',
      fg: '#F2F6FB',
      guide: tr(
        'Seu deck tem maior inevitabilidade no jogo longo. Seu papel inicial é sobreviver, proteger seus motores de valor e só assumir a ofensiva depois que os agressores gastarem gás.',
        'Your list owns late-game inevitability. Your early role is surviving, protecting value engines, and turning the corner only after beatdown decks run out of gas.'
      )
    },
    pivot: {
      label: tr('Pivô Midrange (Flexível)', 'Midrange Pivot (Flexible)'),
      bg: '#C8CF7A',
      fg: '#263117',
      guide: tr(
        'Deck versátil: avalie a mesa no Turno 1! Contra decks mais lentos (Ramp/Control) você é o Beatdown; contra Aggro/Combo rápido, assuma o papel de Controle e guarde interação.',
        'Versatile list: assess the pod on Turn 1! Against slower Ramp/Control pods you are the Beatdown; against fast Aggro/Combo, pivot into Control and hold up answers.'
      )
    }
  };
  return map[roleKey] || map.pivot;
}

function darQuadrantLabel(key) {
  const map = {
    developing: tr('Desenvolvimento (T1–3)', 'Developing (T1–3)'),
    parity: tr('Paridade (Mesa travada)', 'Parity (Board stall)'),
    winning: tr('Na Frente (Fechamento)', 'Winning (Closing)'),
    behind: tr('Atrás (Recuperação)', 'Behind (Catch-up)')
  };
  return map[key] || key;
}

function darRenderLiteratureCard(a) {
  if (!a || (!a.roleProfile && !a.quadrants)) return '';
  const role = darBeatdownMeta(a.roleProfile?.key || 'pivot');
  const q = a.quadrants;
  const qRows = q ? [
    { key: 'developing', color: '#E2A64B', data: q.developing },
    { key: 'parity', color: '#C8CF7A', data: q.parity },
    { key: 'winning', color: '#D7653A', data: q.winning },
    { key: 'behind', color: '#CBE0E6', data: q.behind }
  ] : [];

  return `
    <section class="nb-folder">
      <div class="nb-folder-tab" style="background:#53589A"></div>
      <div class="nb-folder-body p-4 sm:p-5 space-y-3.5">
        <div class="flex items-start justify-between gap-2 flex-wrap pb-2.5 border-b-2 border-[#4E3626]">
          <div>
            <div class="flex items-center gap-2 flex-wrap">
              <h4 class="text-sm font-black inline-flex items-center gap-1.5">
                ${darIcon('spark', 14)}
                <span>${esc(tr('Teoria Clássica de Magic (Papel & 4 Quadrantes)', 'Classic MTG Theory (Role & Quadrant Theory)'))}</span>
              </h4>
              <span class="px-2 py-0.2 rounded text-[10px] font-black badge-pop-purple">Mike Flores · Chapin / LR</span>
            </div>
            <p class="text-xs font-semibold text-muted mt-0.5">
              ${esc(tr('Traduz suas 99 cartas em postura de jogo real: quando pressionar, quando segurar e onde a lista precisa de cobertura.', 'Translates your 99 cards into real table posture: when to push, when to stabilize, and which game state needs coverage.'))}
            </p>
          </div>
        </div>

        <div class="grid grid-cols-1 lg:grid-cols-12 gap-4">
          <div class="lg:col-span-5 nb-subtle p-3.5 space-y-2.5">
            <div class="text-[10px] font-black uppercase tracking-wider text-muted">${esc(tr('Papel na Mesa ("Who’s the Beatdown?")', 'Table Role ("Who’s the Beatdown?")'))}</div>
            <div class="flex items-center gap-2 flex-wrap">
              <span class="px-2.5 py-1 rounded-md text-xs font-black border border-[#4E3626]" style="background:${role.bg};color:${role.fg};">
                ${esc(role.label)}
              </span>
            </div>
            <p class="text-xs font-semibold text-muted leading-relaxed">${esc(role.guide)}</p>
          </div>

          ${q ? `
            <div class="lg:col-span-7 space-y-2">
              <div class="flex items-center justify-between gap-2 flex-wrap">
                <span class="text-[10px] font-black uppercase tracking-wider text-muted">${esc(tr('Teoria dos 4 Quadrantes (0–10)', 'Quadrant Theory (0–10)'))}</span>
                <span class="text-[11px] font-extrabold text-muted">
                  ${esc(tr('Forte:', 'Strong:'))} <strong class="text-[#4E3626]">${esc(darQuadrantLabel(q.strongestKey))}</strong> · ${esc(tr('Atenção:', 'Watch:'))} <strong class="text-[#D7653A]">${esc(darQuadrantLabel(q.weakestKey))}</strong>
                </span>
              </div>
              <div class="grid grid-cols-1 sm:grid-cols-2 gap-2">
                ${qRows.map(row => {
                  const sc = Number(row.data?.score) || 0;
                  const cnt = Number(row.data?.count) || 0;
                  const isWeak = row.key === q.weakestKey && sc < 5.8;
                  return `
                    <div class="nb-subtle p-2.5 space-y-1 text-xs">
                      <div class="flex items-center justify-between gap-1">
                        <span class="font-black text-[11px]">${esc(darQuadrantLabel(row.key))}</span>
                        <span class="font-black font-mono tabular-nums ${isWeak ? 'text-[#D7653A]' : ''}">${sc.toFixed(1)} <span class="text-[10px] font-bold text-muted">(${cnt})</span></span>
                      </div>
                      <div class="h-1.5 rounded-full bg-[#FCF8F0] border border-[#4E3626]/70 overflow-hidden">
                        <div class="h-full rounded-full" style="width:${Math.max(8, Math.round(sc * 10))}%;background:${row.color};"></div>
                      </div>
                    </div>
                  `;
                }).join('')}
              </div>
            </div>
          ` : ''}
        </div>
      </div>
    </section>
  `;
}

function darRenderGoldfishCard() {
  const gf = daUiState.goldfish;
  const seat = daUiState.goldfishSeat || 'early';
  return `
    <div class="nb-folder">
      <div class="nb-folder-tab" style="background:#C8CF7A"></div>
      <div class="nb-folder-body p-4 space-y-3">
        <div class="flex items-center justify-between gap-2 flex-wrap">
          <div>
            <h4 class="text-sm font-black inline-flex items-center gap-1.5">
              ${darIcon('shuffle', 14)}
              <span>${esc(tr('Simulador de Mão Inicial (Goldfish · Mulligan por Assento)', 'Opening Hand Simulator (Goldfish · Seat-Aware Mulligan)'))}</span>
            </h4>
            <p class="text-xs font-semibold text-muted">${esc(tr('Embaralha as 99 cartas reais e avalia Keep/Mulligan pela ordem de jogada (regra PVDDR / Reid Duke).', 'Shuffles your real 99 cards and evaluates Keep/Mulligan by seat order (PVDDR / Reid Duke discipline).'))}</p>
          </div>
          <div class="flex items-center gap-1.5 flex-wrap">
            <div class="inline-flex items-center gap-1 mr-1">
              <button type="button" data-da-gf-seat="early" class="nb-pill px-2 py-1 text-[11px] ${seat === 'early' ? 'nb-pill-active' : ''}">${esc(tr('1º–2º a jogar', '1st–2nd seat'))}</button>
              <button type="button" data-da-gf-seat="late" class="nb-pill px-2 py-1 text-[11px] ${seat === 'late' ? 'nb-pill-active' : ''}">${esc(tr('3º–4º a jogar', '3rd–4th seat'))}</button>
            </div>
            <button type="button" id="btn-da-gf-deal" ${daUiState.goldfishLoading ? 'disabled' : ''} class="nb-btn nb-btn-yellow px-3 py-1.5 text-xs">
              ${esc(daUiState.goldfishLoading ? tr('Carregando 99 cartas...', 'Loading 99 cards...') : (gf ? tr('Nova mão (7)', 'New Hand (7)') : tr('Puxar 7 cartas', 'Draw 7 cards')))}
            </button>
            ${gf ? `
              <button type="button" id="btn-da-gf-mulligan" class="nb-btn px-2.5 py-1.5 text-xs">${esc(tr('Mulligan', 'Mulligan'))}</button>
              <button type="button" id="btn-da-gf-draw" class="nb-btn nb-btn-green px-2.5 py-1.5 text-xs">${esc(tr('+ Comprar (Próx. Turno)', '+ Draw (Next Turn)'))}</button>
            ` : ''}
          </div>
        </div>

        ${gf ? `
          <div class="p-3 rounded-xl border-2 border-[#4E3626] ${gf.eval.tone === 'green' ? 'bg-[#C8CF7A]/35' : (gf.eval.tone === 'coral' ? 'bg-[#F6DFD7]/70' : 'bg-[#F1D27A]/40')} space-y-1 text-xs">
            <div class="flex items-center justify-between gap-2 flex-wrap">
              <div class="font-black">
                ${esc(gf.eval.verdict)}
                <span class="font-bold text-muted ml-1.5">· ${esc(tr(`Turno ${gf.turn}`, `Turn ${gf.turn}`))}${gf.mulligans ? ` · ${gf.mulligans} mulligan${gf.mulligans === 1 ? '' : 's'}` : ''}</span>
              </div>
              <div class="flex items-center gap-2 font-black tabular-nums text-[11px]">
                <span>${gf.eval.hLands} ${esc(tr('Terrenos', 'Lands'))}</span>
                <span>·</span>
                <span>${gf.eval.hRamp} Ramp</span>
                <span>·</span>
                <span>${gf.eval.hDraw} Draw</span>
                <span>·</span>
                <span>${gf.eval.hInt} ${esc(tr('Interação', 'Interaction'))}</span>
              </div>
            </div>
            ${gf.eval.seatNote ? `<div class="text-[11px] font-semibold text-muted">${esc(gf.eval.seatNote)}</div>` : ''}
          </div>

          <div class="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-2">
            ${gf.hand.map((card, i) => `
              <div class="p-2.5 rounded-xl bg-[#FCF8F0] border border-[#4E3626] space-y-1 text-xs">
                <div class="flex items-center justify-between gap-1">
                  <span class="text-[10px] font-black text-muted tabular-nums">#${i + 1}</span>
                  <span class="px-1.5 py-0.2 rounded badge-neutral text-[10px] font-black tabular-nums">${card.meta.isLand ? tr('Terreno', 'Land') : `MV ${card.cmc}`}</span>
                </div>
                <div class="font-black leading-snug truncate" title="${esc(card.name)}">${esc(card.name)}</div>
                <div class="flex items-center gap-1 flex-wrap">
                  ${card.meta.roles.map(r => `<span class="px-1.5 py-0.2 rounded text-[10px] font-bold bg-[#F3ECE0] border border-[#DCCBAE]">${esc(darRoleLabel(r))}</span>`).join('')}
                </div>
              </div>
            `).join('')}
          </div>
        ` : ''}
      </div>
    </div>
  `;
}

/**
 * Shared Full Deck Analysis Results (Power Card + Landbase + Karsten + Beatdown/Quadrants + Packages + Curve + Goldfish).
 * Reused cleanly by BOTH Coach PRO and Dedicated Deck Page ("Análise & Goldfish" sub-tab).
 */
export function renderDeckAnalysisResultsHtml(a, {
  deckKey = '',
  scopeId = 'coach-da',
  reanalyzeAttr = 'data-da-reanalyze',
  showApplyArchetype = false
} = {}) {
  if (!a || !a.power || !a.bracket) return '';
  const pct = v => `${Math.round((Number(v) || 0) * 100)}%`;

  return `
    <!-- 1. Power Scores (0-10 Clickable) + Landbase + Frank Karsten -->
    <section class="grid grid-cols-1 lg:grid-cols-12 gap-4">
      <div class="nb-folder lg:col-span-5">
        <div class="nb-folder-tab" style="background:#F1D27A"></div>
        <div class="nb-folder-body p-4 space-y-3">
          ${renderDeckPowerCard(a, {
            deckKey,
            scopeId,
            showReanalyze: true,
            reanalyzeAttr,
            showCompactLandbase: false
          })}

          <div class="pt-1 space-y-1.5 text-xs">
            <div class="flex items-center justify-between">
              <span class="font-bold text-muted">${esc(tr('Cartas analisadas', 'Cards analyzed'))}</span>
              <span class="font-black tabular-nums">${a.totalCards} (${a.lands} ${esc(tr('terrenos', 'lands'))} · MV ${Number(a.avgMv || 0).toFixed(2)})</span>
            </div>
            ${a.bracket.combos && a.bracket.combos.length ? `
              <div class="p-2 rounded-lg bg-[#F1D27A]/50 border border-[#4E3626] text-[11px] font-black">
                ${esc(tr('Combos detectados:', 'Detected combos:'))} ${esc(a.bracket.combos.join(' · '))}
              </div>
            ` : ''}
          </div>
        </div>
      </div>

      <div class="nb-folder lg:col-span-7">
        <div class="nb-folder-tab" style="background:#C8CF7A"></div>
        <div class="nb-folder-body p-4 space-y-3">
          <div class="flex items-start justify-between gap-2 flex-wrap">
            <div>
              <div class="text-[11px] font-black uppercase tracking-wider text-muted">${esc(tr('Arquétipo Real Pelas 99 Cartas', 'True Archetype From 99 Cards'))}</div>
              <div class="flex items-center gap-2 mt-1 flex-wrap">
                ${a.detectedArchetype && a.detectedArchetype.def ? `
                  <span class="px-2.5 py-0.5 rounded-md text-xs font-black border border-[#4E3626]" style="background:${a.detectedArchetype.def.bg};color:${a.detectedArchetype.def.fg};">
                    ${esc(isEn() ? a.detectedArchetype.def.en : a.detectedArchetype.def.pt)}
                  </span>
                ` : ''}
                ${a.detectedArchetype?.reason ? `<span class="text-xs font-bold text-muted">${esc(a.detectedArchetype.reason)}</span>` : ''}
              </div>
            </div>
            ${showApplyArchetype && deckKey && a.detectedArchetype ? `
              <button type="button" data-da-apply-archetype="${esc(a.detectedArchetype.key)}" class="nb-btn nb-btn-green px-3 py-1 text-xs inline-flex items-center gap-1 shrink-0">
                ${darIcon('check', 12)}
                <span>${esc(tr('Aplicar ao Coach', 'Apply to Coach'))}</span>
              </button>
            ` : ''}
          </div>

          <!-- Landbase Intelligence Metrics -->
          ${a.landbase ? `
            <div class="grid grid-cols-2 sm:grid-cols-4 gap-2 pt-1">
              <div class="nb-subtle p-2.5 text-center cursor-help"
                data-tip="${esc(tr(`Chance matemática de ter mana suficiente (terrenos + ramp barato) até o turno-chave MV ${a.threshold}.`, `Mathematical probability of having enough mana (lands + cheap ramp) by key turn MV ${a.threshold}.`))}">
                <div class="text-[10px] font-black uppercase text-muted">${esc(tr('Cast na Curva', 'On-Curve Cast'))}</div>
                <div class="text-lg font-black tabular-nums mt-0.5">${pct(a.landbase.onCurveProb)}</div>
                <div class="text-[10px] font-bold text-muted">Threshold MV ${a.threshold}</div>
              </div>
              <div class="nb-subtle p-2.5 text-center cursor-help"
                data-tip="${esc(tr('Mana Screw (zicar de mana): chance de ver menos de 2 terrenos até o Turno 3 (9 cartas vistas). Ideal abaixo de 12%.', 'Mana Screw: probability of seeing fewer than 2 lands by Turn 3 (9 cards seen). Ideally under 12%.'))}">
                <div class="text-[10px] font-black uppercase text-muted">Mana Screw</div>
                <div class="text-lg font-black tabular-nums mt-0.5 ${a.landbase.manaScrewProb >= 0.12 ? 'text-[#D7653A]' : ''}">${pct(a.landbase.manaScrewProb)}</div>
                <div class="text-[10px] font-bold text-muted">${esc(tr('<2 terrenos T3', '<2 lands by T3'))}</div>
              </div>
              <div class="nb-subtle p-2.5 text-center cursor-help"
                data-tip="${esc(tr('Mana Flood (floodar de mana): chance de comprar 6 ou mais terrenos já até o Turno 4 (11 cartas vistas). Em decks de curva pesada ou com muito compra, 14–18% pode ser saudável.', 'Mana Flood: probability of drawing 6+ lands by Turn 4 (11 cards seen). In heavy-curve or high-draw lists, 14–18% can be healthy.'))}">
                <div class="text-[10px] font-black uppercase text-muted">Mana Flood</div>
                <div class="text-lg font-black tabular-nums mt-0.5 ${a.landbase.manaFloodProb >= 0.14 ? 'text-[#D7653A]' : ''}">${pct(a.landbase.manaFloodProb)}</div>
                <div class="text-[10px] font-bold text-muted">${esc(tr('6+ terrenos T4', '6+ lands by T4'))}</div>
              </div>
              <div class="nb-subtle p-2.5 text-center cursor-help"
                data-tip="${esc(tr('Ramp Travado: chance de abrir mão com ramp mas apenas 0 ou 1 terreno — você tem aceleração na mão, mas não consegue conjurá-la.', 'Ramp Brick: chance of opening a hand with ramp but only 0–1 lands, leaving ramp stuck in hand.'))}">
                <div class="text-[10px] font-black uppercase text-muted">${esc(tr('Ramp Travado', 'Ramp Brick'))}</div>
                <div class="text-lg font-black tabular-nums mt-0.5">${pct(a.landbase.rampHotGarbage)}</div>
                <div class="text-[10px] font-bold text-muted">${esc(tr('ramp s/ terreno', 'ramp w/ ≤1 land'))}</div>
              </div>
            </div>
          ` : ''}

          <!-- Color Pip vs Mana Source Balance -->
          ${a.landbase && Array.isArray(a.landbase.colorBalance) && a.landbase.colorBalance.length ? `
            <div class="space-y-1.5 pt-2 border-t border-[#DCCBAE]">
              <div class="text-[11px] font-black uppercase tracking-wider text-muted">${esc(tr('Equilíbrio de Cores (Fontes vs. Símbolos de Mana)', 'Color Balance (Mana Sources vs. Spell Pips)'))}</div>
              <div class="flex items-center gap-2 flex-wrap">
                ${a.landbase.colorBalance.map(cb => {
                  const stCls = cb.status === 'short' ? 'badge-loss' : (cb.status === 'extra' ? 'badge-win' : 'badge-neutral');
                  const stTxt = cb.status === 'short'
                    ? tr(`Faltam ~${Math.abs(cb.delta)}`, `Short ~${Math.abs(cb.delta)}`)
                    : (cb.status === 'extra' ? tr(`+${cb.delta} folga`, `+${cb.delta} extra`) : tr('Equilibrado', 'Balanced'));
                  return `
                    <div class="px-2.5 py-1.5 rounded-lg bg-[#FCF8F0] border border-[#4E3626] inline-flex items-center gap-2 text-xs">
                      <span class="w-4 h-4 rounded-full border border-[#4E3626] inline-flex items-center justify-center shrink-0" style="background:${cb.bg};color:${cb.fg};">${cb.svg}</span>
                      <span class="font-black">${esc(cb.label)}</span>
                      <span class="font-bold text-muted tabular-nums">${cb.sources}/${cb.pips} (${cb.pipPct}%)</span>
                      <span class="px-1.5 py-0.2 rounded text-[10px] font-black ${stCls}">${esc(stTxt)}</span>
                    </div>
                  `;
                }).join('')}
              </div>
            </div>
          ` : ''}

          <!-- Frank Karsten Mana Formula & Color-by-Turn Check -->
          ${a.karsten ? `
            <div class="pt-2 border-t border-[#DCCBAE] space-y-1.5 text-xs">
              <div class="flex items-center justify-between gap-2 flex-wrap">
                <span class="text-[11px] font-black uppercase tracking-wider text-muted">${esc(tr('Fórmula Frank Karsten (Terrenos & Cor por Turno)', 'Frank Karsten Math (Lands & Color by Turn)'))}</span>
                <span class="px-2 py-0.2 rounded text-[11px] font-black tabular-nums ${a.karsten.landDelta <= -2 ? 'badge-loss' : (a.karsten.landDelta >= 3 ? 'badge-pop-yellow' : 'badge-win')}">
                  ${esc(tr(`Alvo Karsten: ${a.karsten.recommendedLands} terrenos (${a.karsten.landDelta >= 0 ? '+' : ''}${a.karsten.landDelta})`, `Karsten Target: ${a.karsten.recommendedLands} lands (${a.karsten.landDelta >= 0 ? '+' : ''}${a.karsten.landDelta})`))}
                </span>
              </div>
              ${a.karsten.colorAlerts && a.karsten.colorAlerts.length ? `
                <div class="flex items-center gap-1.5 flex-wrap">
                  ${a.karsten.colorAlerts.slice(0, 3).map(al => `
                    <span class="px-2 py-0.5 rounded-md bg-[#F6DFD7]/70 border border-[#4E3626]/60 text-[11px] font-bold">
                      ${esc(tr(`${al.card} ({${al.code}}×${al.pips} no T${al.turn}): pede ${al.required} fontes, você tem ${al.have}`, `${al.card} ({${al.code}}×${al.pips} on T${al.turn}): needs ${al.required} sources, have ${al.have}`))}
                    </span>
                  `).join('')}
                </div>
              ` : `
                <div class="text-[11px] font-semibold text-muted">${esc(tr('Todas as exigências de mana colorida dos turnos 1–4 atingem o padrão de 90% de Frank Karsten.', 'All turn 1–4 colored mana requirements meet Frank Karsten’s 90% consistency benchmark.'))}</div>
              `}
            </div>
          ` : ''}
        </div>
      </div>
    </section>

    <!-- 2. Classic MTG Theory (Mike Flores Beatdown Role + Quadrant Theory) -->
    ${darRenderLiteratureCard(a)}

    <!-- 3. Hypergeometric Packages + Mana Curve -->
    ${(Array.isArray(a.packages) && a.packages.length) || (Array.isArray(a.curveCounts) && a.curveCounts.length) ? `
      <section class="grid grid-cols-1 lg:grid-cols-12 gap-4">
        <div class="nb-folder lg:col-span-7">
          <div class="nb-folder-tab" style="background:#CBE0E6"></div>
          <div class="nb-folder-body p-4 space-y-3">
            <div>
              <h4 class="text-sm font-black">${esc(tr('Pacotes & Probabilidades Hipergeométricas', 'Packages & Hypergeometric Odds'))}</h4>
              <p class="text-xs font-semibold text-muted">${esc(tr('Chance matemática exata de comprar pelo menos 1 carta de cada função', 'Exact mathematical probability of drawing at least 1 card from each role'))}</p>
            </div>
            <div class="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              ${(a.packages || []).map(p => {
                const stCls = p.status === 'good' ? 'badge-win' : (p.status === 'warn' ? 'badge-pop-yellow' : 'badge-loss');
                return `
                  <div class="nb-subtle p-3 space-y-1.5 text-xs">
                    <div class="flex items-center justify-between gap-2">
                      <span class="font-black">${esc(p.label)}</span>
                      <span class="px-1.5 py-0.2 rounded font-black tabular-nums ${stCls}">${p.count} / ${p.target}</span>
                    </div>
                    <div class="grid grid-cols-3 gap-1 text-center pt-1">
                      <div class="p-1.5 rounded bg-[#FCF8F0] border border-[#DCCBAE]">
                        <div class="text-[10px] font-bold text-muted">${esc(tr('Mão 7', 'Open 7'))}</div>
                        <div class="font-black tabular-nums">${pct(p.pOpen)}</div>
                      </div>
                      <div class="p-1.5 rounded bg-[#FCF8F0] border border-[#DCCBAE]">
                        <div class="text-[10px] font-bold text-muted">${esc(tr('Até T4', 'By T4'))}</div>
                        <div class="font-black tabular-nums">${pct(p.pTurn4)}</div>
                      </div>
                      <div class="p-1.5 rounded bg-[#FCF8F0] border border-[#DCCBAE]">
                        <div class="text-[10px] font-bold text-muted">${esc(tr('1 Mull.', '1 Mull.'))}</div>
                        <div class="font-black tabular-nums">${pct(p.pMull1)}</div>
                      </div>
                    </div>
                  </div>
                `;
              }).join('')}
            </div>
          </div>
        </div>

        <div class="nb-folder lg:col-span-5">
          <div class="nb-folder-tab" style="background:#F1D27A"></div>
          <div class="nb-folder-body p-4 space-y-3">
            <div>
              <h4 class="text-sm font-black">${esc(tr('Curva de Mana vs. Ideal (Threshold MV ' + a.threshold + ')', 'Mana Curve vs. Target (Threshold MV ' + a.threshold + ')'))}</h4>
              <p class="text-xs font-semibold text-muted">${esc(tr(`Média: ${Number(a.avgMv || 0).toFixed(2)} MV em ${a.nonLands} mágicas`, `Average: ${Number(a.avgMv || 0).toFixed(2)} MV across ${a.nonLands} spells`))}</p>
            </div>
            ${(() => {
              const cc = Array.isArray(a.curveCounts) ? a.curveCounts : [];
              const rc = Array.isArray(a.recommendedCurve) ? a.recommendedCurve : [];
              const maxBar = Math.max(1, ...cc, ...rc);
              return `
                <div class="grid grid-cols-8 gap-1.5 items-end h-36 pt-4">
                  ${cc.map((cnt, mv) => {
                    const rec = rc[mv] || 0;
                    const hPct = Math.max(6, Math.round((cnt / maxBar) * 100));
                    const recPct = Math.max(6, Math.round((rec / maxBar) * 100));
                    const isThresh = mv === a.threshold;
                    const diff = cnt - rec;
                    return `
                      <div class="flex flex-col items-center gap-1 h-full justify-end">
                        <span class="text-[10px] font-black tabular-nums ${Math.abs(diff) >= 4 ? 'text-[#D7653A]' : ''}">${cnt}</span>
                        <div class="w-full flex items-end gap-0.5 flex-1 min-h-[70px]">
                          <div class="flex-1 rounded-t border border-[#4E3626] ${isThresh ? 'bg-[#F1D27A]' : 'bg-[#E2A64B]'}" style="height:${hPct}%" title="${esc(tr(`Real: ${cnt}`, `Actual: ${cnt}`))}"></div>
                          <div class="w-1.5 rounded-t bg-[#4E3626]/25" style="height:${recPct}%" title="${esc(tr(`Alvo: ${rec}`, `Target: ${rec}`))}"></div>
                        </div>
                        <span class="text-[10px] font-black tabular-nums">${mv === 7 ? '7+' : mv}${isThresh ? '★' : ''}</span>
                      </div>
                    `;
                  }).join('')}
                </div>
              `;
            })()}
            <div class="flex items-center justify-between text-[10px] font-bold text-muted pt-1 border-t border-[#DCCBAE]">
              <span>■ ${esc(tr('Seu deck', 'Your deck'))} · ▮ ${esc(tr('Curva recomendada', 'Recommended curve'))}</span>
              <span>★ Operational Threshold</span>
            </div>
          </div>
        </div>
      </section>
    ` : ''}

    <!-- 4. Cross-Reference Diagnosis (Decklist + Bilio Real History) -->
    ${a.crossInsights && a.crossInsights.length ? `
      <section class="grid grid-cols-1 md:grid-cols-2 gap-3">
        ${a.crossInsights.map(ci => `
          <div class="p-3.5 rounded-xl border-2 border-[#4E3626] ${ci.tone === 'green' ? 'bg-[#C8CF7A]/35' : (ci.tone === 'coral' ? 'bg-[#F6DFD7]/65' : 'bg-[#F1D27A]/35')} space-y-1">
            <div class="text-xs font-black">${esc(ci.title)}</div>
            <p class="text-xs font-semibold text-muted leading-relaxed">${esc(ci.body)}</p>
          </div>
        `).join('')}
      </section>
    ` : ''}

    <!-- 5. Interactive Goldfish Simulator (PVDDR Seat-Aware) -->
    ${darRenderGoldfishCard()}

    ${a.notFound && a.notFound.length ? `
      <div class="nb-subtle p-3 text-xs font-semibold text-muted">
        <strong>${esc(tr('Cartas não encontradas no Scryfall:', 'Cards not found on Scryfall:'))}</strong> ${esc(a.notFound.slice(0, 12).join(', '))}
      </div>
    ` : ''}
  `;
}
