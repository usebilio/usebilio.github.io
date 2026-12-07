import { isEn, tr } from '../../core/i18n/i18n.service.js';
import { esc } from '../../shared/utils/formatters.js';
import { daUiState } from './deck-analyzer.service.js';

function daIcon(name, size = 14) {
  const paths = {
    layers: '<polygon points="12 2 2 7 12 12 22 7 12 2"/><polyline points="2 17 12 22 22 17"/><polyline points="2 12 12 17 22 12"/>',
    bolt: '<polygon points="13 2 4.5 13.5 11.5 13.5 11 22 19.5 10.5 12.5 10.5 13 2"/>',
    spark: '<path d="M12 3.2l2.1 6.7 6.7 2.1-6.7 2.1L12 20.8l-2.1-6.7-6.7-2.1 6.7-2.1z"/>',
    shuffle: '<polyline points="16 3 21 3 21 8"/><line x1="4" y1="20" x2="21" y2="3"/><polyline points="21 16 21 21 16 21"/><line x1="15" y1="15" x2="21" y2="21"/><line x1="4" y1="4" x2="9" y2="9"/>',
    check: '<polyline points="20 6 9 17 4 12"/>',
    plus: '<line x1="12" y1="5" x2="12" y2="19"/><line x1="5" y1="12" x2="19" y2="12"/>'
  };
  return `<svg width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" style="display:inline-block;vertical-align:middle;flex-shrink:0;">${paths[name] || paths.layers}</svg>`;
}

function daRoleLabel(role) {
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

function daRenderGoldfishCard(analysis) {
  const gf = daUiState.goldfish;
  return `
    <div class="nb-folder">
      <div class="nb-folder-tab" style="background:#C8CF7A"></div>
      <div class="nb-folder-body p-4 space-y-3">
        <div class="flex items-center justify-between gap-2 flex-wrap">
          <div>
            <h4 class="text-sm font-black inline-flex items-center gap-1.5">
              ${daIcon('shuffle', 14)}
              <span>${esc(tr('Simulador de Mão Inicial (Goldfish)', 'Opening Hand Simulator (Goldfish)'))}</span>
            </h4>
            <p class="text-xs font-semibold text-muted">${esc(tr('Embaralha as 99 cartas reais para testar consistência, mulligan e compras iniciais.', 'Shuffles your real 99 cards to test hand keepability, mulligans, and early draws.'))}</p>
          </div>
          <div class="flex items-center gap-1.5 flex-wrap">
            <button type="button" id="btn-da-gf-deal" class="nb-btn nb-btn-yellow px-3 py-1.5 text-xs">
              ${esc(gf ? tr('Nova mão (7)', 'New Hand (7)') : tr('Puxar 7 cartas', 'Draw 7 cards'))}
            </button>
            ${gf ? `
              <button type="button" id="btn-da-gf-mulligan" class="nb-btn px-2.5 py-1.5 text-xs">${esc(tr('Mulligan', 'Mulligan'))}</button>
              <button type="button" id="btn-da-gf-draw" class="nb-btn nb-btn-green px-2.5 py-1.5 text-xs">${esc(tr('+ Comprar (Próx. Turno)', '+ Draw (Next Turn)'))}</button>
            ` : ''}
          </div>
        </div>

        ${gf ? `
          <div class="p-3 rounded-xl border-2 border-[#4E3626] ${gf.eval.tone === 'green' ? 'bg-[#C8CF7A]/35' : (gf.eval.tone === 'coral' ? 'bg-[#F6DFD7]/70' : 'bg-[#F1D27A]/40')} flex items-center justify-between gap-2 flex-wrap text-xs">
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

          <div class="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-2">
            ${gf.hand.map((card, i) => `
              <div class="p-2.5 rounded-xl bg-[#FCF8F0] border border-[#4E3626] space-y-1 text-xs">
                <div class="flex items-center justify-between gap-1">
                  <span class="text-[10px] font-black text-muted tabular-nums">#${i + 1}</span>
                  <span class="px-1.5 py-0.2 rounded badge-neutral text-[10px] font-black tabular-nums">${card.meta.isLand ? tr('Terreno', 'Land') : `MV ${card.cmc}`}</span>
                </div>
                <div class="font-black leading-snug truncate" title="${esc(card.name)}">${esc(card.name)}</div>
                <div class="flex items-center gap-1 flex-wrap">
                  ${card.meta.roles.map(r => `<span class="px-1.5 py-0.2 rounded text-[10px] font-bold bg-[#F3ECE0] border border-[#DCCBAE]">${esc(daRoleLabel(r))}</span>`).join('')}
                </div>
              </div>
            `).join('')}
          </div>
        ` : ''}
      </div>
    </div>
  `;
}

export function renderDeckAnalyzerSection(editableDecks = []) {
  const a = daUiState.analysis;
  const pct = v => `${Math.round((Number(v) || 0) * 100)}%`;

  return `
    <div class="space-y-4">
      <!-- Input / Import Card -->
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
              <p class="text-xs font-semibold text-muted mt-0.5">
                ${esc(tr(
                  'Cole sua lista de 100 cartas (Moxfield, Archidekt ou .txt) para calcular Poder (0–10), Bracket (B1–B5), probabilidades hipergeométricas, risco de Screw/Flood, arquétipo real e cruzar com seu histórico.',
                  'Paste your 100-card list (Moxfield, Archidekt, or .txt) to compute Power (0–10), Bracket (B1–B5), hypergeometric odds, Screw/Flood risk, true archetype, and cross-check with your match history.'
                ))}
              </p>
            </div>
            <button type="button" id="btn-da-load-sample" class="nb-btn px-3 py-1.5 text-xs shrink-0">
              ${esc(tr('Carregar lista exemplo (100 cartas)', 'Load 100-card sample'))}
            </button>
          </div>

          <div class="grid grid-cols-1 sm:grid-cols-12 gap-3 items-end">
            <div class="sm:col-span-7">
              <label for="da-deck-select" class="block text-xs font-black mb-1">${esc(tr('Vincular a um deck do seu Bilio (opcional — cruza com seu Win Rate real)', 'Link to a Bilio deck (optional — cross-checks real Win Rate)'))}</label>
              <select id="da-deck-select" class="w-full px-2.5 py-2 text-xs bg-[#FCF8F0]">
                <option value="">${esc(tr('Análise avulsa (sem vincular deck)', 'Standalone analysis (no linked deck)'))}</option>
                ${editableDecks.map(d => `
                  <option value="${esc(d.deck)}" ${daUiState.selectedDeckKey === d.deck ? 'selected' : ''}>${esc(d.displayName)} (${d.games}j)</option>
                `).join('')}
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
            <span class="text-[11px] font-semibold text-muted">${esc(tr('100% gratuito via Scryfall API · Nenhum dado enviado a IA paga.', '100% free via Scryfall API · Zero paid AI costs.'))}</span>
            <div class="flex items-center gap-2">
              ${daUiState.rawText ? `<button type="button" id="btn-da-clear" class="nb-btn px-3 py-2 text-xs">${esc(tr('Limpar', 'Clear'))}</button>` : ''}
              <button type="button" id="btn-analyze-decklist" ${daUiState.loading ? 'disabled' : ''}
                class="nb-btn nb-btn-yellow px-4 py-2 text-xs inline-flex items-center gap-1.5">
                ${daIcon('bolt', 13)}
                <span>${esc(daUiState.loading ? tr('Consultando Scryfall...', 'Fetching Scryfall...') : tr('Analisar Decklist →', 'Analyze Decklist →'))}</span>
              </button>
            </div>
          </div>
        </div>
      </section>

      ${a ? `
        <!-- 1. Power Scores (0-10) + Recommended Bracket + Detected True Archetype -->
        <section class="grid grid-cols-1 lg:grid-cols-12 gap-4">
          <div class="nb-folder lg:col-span-5">
            <div class="nb-folder-tab" style="background:#F1D27A"></div>
            <div class="nb-folder-body p-4 space-y-3">
              <div class="flex items-center justify-between gap-2 flex-wrap">
                <div>
                  <div class="text-[11px] font-black uppercase tracking-wider text-muted">${esc(tr('Bracket Recomendado', 'Recommended Bracket'))}</div>
                  <div class="text-xl font-black mt-0.5">${esc(a.bracket.label)}</div>
                </div>
                <div class="text-right">
                  <div class="text-[11px] font-black uppercase tracking-wider text-muted">${esc(tr('Poder Geral', 'Overall Power'))}</div>
                  <div class="text-xl font-black tabular-nums">${a.power.overall.toFixed(1)}<span class="text-xs text-muted">/10</span></div>
                </div>
              </div>

              <div class="grid grid-cols-2 gap-2 text-xs">
                ${[
                  { l: tr('Letalidade', 'Lethality'), v: a.power.lethality, bg: '#D7653A' },
                  { l: tr('Velocidade', 'Speed'), v: a.power.speed, bg: '#E2A64B' },
                  { l: tr('Consistência', 'Consistency'), v: a.power.consistency, bg: '#C8CF7A' },
                  { l: tr('Interação', 'Interaction'), v: a.power.interaction, bg: '#CBE0E6' }
                ].map(sc => `
                  <div class="nb-subtle p-2.5 space-y-1">
                    <div class="flex items-center justify-between font-black">
                      <span>${esc(sc.l)}</span>
                      <span class="tabular-nums">${sc.v.toFixed(1)}</span>
                    </div>
                    <div class="h-1.5 rounded-full bg-[#FCF8F0] border border-[#4E3626] overflow-hidden">
                      <div class="h-full rounded-full" style="width:${Math.round(sc.v * 10)}%;background:${sc.bg};"></div>
                    </div>
                  </div>
                `).join('')}
              </div>

              <div class="pt-2 border-t border-[#DCCBAE] space-y-1.5 text-xs">
                <div class="flex items-center justify-between">
                  <span class="font-bold text-muted">${esc(tr('Cartas analisadas', 'Cards analyzed'))}</span>
                  <span class="font-black tabular-nums">${a.totalCards} (${a.lands} ${esc(tr('terrenos', 'lands'))} · MV ${a.avgMv.toFixed(2)})</span>
                </div>
                <div class="flex items-center justify-between">
                  <span class="font-bold text-muted">Game Changers</span>
                  <span class="font-black tabular-nums ${a.bracket.gameChangers.length > 3 ? 'text-[#D7653A]' : ''}">${a.bracket.gameChangers.length} / 3</span>
                </div>
                ${a.bracket.gameChangers.length ? `
                  <div class="text-[11px] font-semibold text-muted">${esc(a.bracket.gameChangers.slice(0, 8).join(', '))}</div>
                ` : ''}
                ${a.bracket.combos.length ? `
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
                    <span class="px-2.5 py-0.5 rounded-md text-xs font-black border border-[#4E3626]" style="background:${a.detectedArchetype.def.bg};color:${a.detectedArchetype.def.fg};">
                      ${esc(isEn() ? a.detectedArchetype.def.en : a.detectedArchetype.def.pt)}
                    </span>
                    <span class="text-xs font-bold text-muted">${esc(a.detectedArchetype.reason)}</span>
                  </div>
                </div>
                ${daUiState.selectedDeckKey ? `
                  <button type="button" data-da-apply-archetype="${esc(a.detectedArchetype.key)}" class="nb-btn nb-btn-green px-3 py-1 text-xs inline-flex items-center gap-1 shrink-0">
                    ${daIcon('check', 12)}
                    <span>${esc(tr('Aplicar ao Coach', 'Apply to Coach'))}</span>
                  </button>
                ` : ''}
              </div>

              <!-- Landbase Intelligence Metrics -->
              <div class="grid grid-cols-2 sm:grid-cols-4 gap-2 pt-1">
                <div class="nb-subtle p-2.5 text-center">
                  <div class="text-[10px] font-black uppercase text-muted">${esc(tr('Cast na Curva', 'On-Curve Cast'))}</div>
                  <div class="text-lg font-black tabular-nums mt-0.5">${pct(a.landbase.onCurveProb)}</div>
                  <div class="text-[10px] font-bold text-muted">Threshold MV ${a.threshold}</div>
                </div>
                <div class="nb-subtle p-2.5 text-center">
                  <div class="text-[10px] font-black uppercase text-muted">Mana Screw</div>
                  <div class="text-lg font-black tabular-nums mt-0.5 ${a.landbase.manaScrewProb >= 0.12 ? 'text-[#D7653A]' : ''}">${pct(a.landbase.manaScrewProb)}</div>
                  <div class="text-[10px] font-bold text-muted">${esc(tr('<2 terrenos T3', '<2 lands by T3'))}</div>
                </div>
                <div class="nb-subtle p-2.5 text-center">
                  <div class="text-[10px] font-black uppercase text-muted">Mana Flood</div>
                  <div class="text-lg font-black tabular-nums mt-0.5 ${a.landbase.manaFloodProb >= 0.14 ? 'text-[#D7653A]' : ''}">${pct(a.landbase.manaFloodProb)}</div>
                  <div class="text-[10px] font-bold text-muted">${esc(tr('6+ terrenos T4', '6+ lands by T4'))}</div>
                </div>
                <div class="nb-subtle p-2.5 text-center">
                  <div class="text-[10px] font-black uppercase text-muted">${esc(tr('Ramp Travado', 'Ramp Brick'))}</div>
                  <div class="text-lg font-black tabular-nums mt-0.5">${pct(a.landbase.rampHotGarbage)}</div>
                  <div class="text-[10px] font-bold text-muted">${esc(tr('ramp s/ terreno', 'ramp w/ ≤1 land'))}</div>
                </div>
              </div>

              <!-- Color Pip vs Mana Source Balance -->
              ${a.landbase.colorBalance.length ? `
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
            </div>
          </div>
        </section>

        <!-- 2. Hypergeometric Packages + Mana Curve -->
        <section class="grid grid-cols-1 lg:grid-cols-12 gap-4">
          <div class="nb-folder lg:col-span-7">
            <div class="nb-folder-tab" style="background:#CBE0E6"></div>
            <div class="nb-folder-body p-4 space-y-3">
              <div>
                <h4 class="text-sm font-black">${esc(tr('Pacotes & Probabilidades Hipergeométricas', 'Packages & Hypergeometric Odds'))}</h4>
                <p class="text-xs font-semibold text-muted">${esc(tr('Chance matemática exata de comprar pelo menos 1 carta de cada função', 'Exact mathematical probability of drawing at least 1 card from each role'))}</p>
              </div>
              <div class="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                ${a.packages.map(p => {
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
                <p class="text-xs font-semibold text-muted">${esc(tr(`Média: ${a.avgMv.toFixed(2)} MV em ${a.nonLands} mágicas`, `Average: ${a.avgMv.toFixed(2)} MV across ${a.nonLands} spells`))}</p>
              </div>
              ${(() => {
                const maxBar = Math.max(1, ...a.curveCounts, ...a.recommendedCurve);
                return `
                  <div class="grid grid-cols-8 gap-1.5 items-end h-36 pt-4">
                    ${a.curveCounts.map((cnt, mv) => {
                      const rec = a.recommendedCurve[mv] || 0;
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

        <!-- 3. Cross-Reference Diagnosis (Decklist + Bilio Real History) -->
        ${a.crossInsights.length ? `
          <section class="grid grid-cols-1 md:grid-cols-2 gap-3">
            ${a.crossInsights.map(ci => `
              <div class="p-3.5 rounded-xl border-2 border-[#4E3626] ${ci.tone === 'green' ? 'bg-[#C8CF7A]/35' : (ci.tone === 'coral' ? 'bg-[#F6DFD7]/65' : 'bg-[#F1D27A]/35')} space-y-1">
                <div class="text-xs font-black">${esc(ci.title)}</div>
                <p class="text-xs font-semibold text-muted leading-relaxed">${esc(ci.body)}</p>
              </div>
            `).join('')}
          </section>
        ` : ''}

        <!-- 4. Interactive Goldfish Simulator -->
        ${daRenderGoldfishCard(a)}

        ${a.notFound && a.notFound.length ? `
          <div class="nb-subtle p-3 text-xs font-semibold text-muted">
            <strong>${esc(tr('Cartas não encontradas no Scryfall:', 'Cards not found on Scryfall:'))}</strong> ${esc(a.notFound.slice(0, 12).join(', '))}
          </div>
        ` : ''}
      ` : ''}
    </div>
  `;
}
