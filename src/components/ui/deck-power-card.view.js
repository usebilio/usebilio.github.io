import { state } from '../../lib/state/store.js';
import { tr } from '../../services/i18n.service.js';
import { canAccessProFeatures } from '../../services/cloud/firebase.service.js';
import { esc } from '../../lib/utils/formatters.js';
import { getSavedDeckAnalysis } from '../../lib/deck-analysis/deck-analysis-meta.js';

function dpIcon(name, size = 13) {
  const paths = {
    refresh: '<polyline points="23 4 23 10 17 10"/><polyline points="1 20 1 14 7 14"/><path d="M3.51 9a9 9 0 0 1 14.85-3.36L23 10M1 14l4.64 4.36A9 9 0 0 0 20.49 15"/>',
    help: '<circle cx="12" cy="12" r="9.5"/><path d="M9.4 9.3a2.7 2.7 0 0 1 5.1 1.1c0 1.8-2.5 2.2-2.5 3.6"/><line x1="12" y1="17.2" x2="12.01" y2="17.2"/>',
    chevron: '<polyline points="6 9 12 15 18 9"/>'
  };
  return `<svg width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" style="display:inline-block;vertical-align:middle;flex-shrink:0;">${paths[name] || paths.refresh}</svg>`;
}

function dpPaceLabel(paceKey) {
  const map = {
    explosive: tr('Explosivo', 'Explosive'),
    fast: tr('Rápido', 'Fast'),
    balanced: tr('Equilibrado', 'Balanced'),
    measured: tr('Cadenciado', 'Measured')
  };
  return map[paceKey] || map.balanced;
}

function dpBracketBadgeStyle(num) {
  if (num >= 5) return 'background:#4E3626;color:#F1D27A;';
  if (num === 4) return 'background:#D7653A;color:#FCF8F0;';
  if (num === 3) return 'background:#F1D27A;color:#4E3626;';
  if (num === 2) return 'background:#C8CF7A;color:#263117;';
  return 'background:#CBE0E6;color:#1F3A44;';
}

function dpRenderCardChips(cards, emptyText) {
  if (!Array.isArray(cards) || !cards.length) {
    return `<span class="text-[11px] font-semibold text-muted">${esc(emptyText)}</span>`;
  }
  return `
    <div class="flex items-center gap-1 flex-wrap mt-1">
      ${cards.slice(0, 14).map(name => `
        <span class="px-1.5 py-0.2 rounded bg-[#FCF8F0] border border-[#DCCBAE] text-[10px] font-bold">${esc(name)}</span>
      `).join('')}
      ${cards.length > 14 ? `<span class="text-[10px] font-bold text-muted">+${cards.length - 14}</span>` : ''}
    </div>
  `;
}

function dpRenderPillarBreakdown(pillarKey, analysis) {
  const b = analysis.breakdowns || {};
  const pct = v => `${Math.round((Number(v) || 0) * 100)}%`;

  if (pillarKey === 'lethality') {
    const letB = b.lethality || {};
    const combos = Array.isArray(letB.combos) ? letB.combos : (analysis.bracket?.combos || []);
    const finishers = Array.isArray(letB.finishers) ? letB.finishers : [];
    const gcs = Array.isArray(letB.gameChangers) ? letB.gameChangers : (analysis.bracket?.gameChangers || []);
    return `
      <div class="p-2.5 rounded-lg bg-[#F3ECE0] border border-[#4E3626] space-y-2 text-[11px]">
        <div class="grid grid-cols-2 gap-1.5">
          <div class="flex items-center justify-between bg-[#FCF8F0] px-2 py-1 rounded border border-[#DCCBAE]">
            <span class="font-bold text-muted">${esc(tr('Comandante', 'Commander'))}</span>
            <span class="font-black tabular-nums">+${(Number(letB.commanderStrength) || 0.6).toFixed(1)}</span>
          </div>
          <div class="flex items-center justify-between bg-[#FCF8F0] px-2 py-1 rounded border border-[#DCCBAE]">
            <span class="font-bold text-muted">${esc(tr('Combos 2-cartas', '2-Card Combos'))}</span>
            <span class="font-black tabular-nums">${combos.length}</span>
          </div>
        </div>
        ${combos.length ? `
          <div>
            <div class="font-black text-[#4E3626]">${esc(tr('Linhas de Combo', 'Combo Lines'))}</div>
            ${dpRenderCardChips(combos, '—')}
          </div>
        ` : ''}
        <div>
          <div class="font-black text-[#4E3626]">${esc(tr(`Finalizadores (${finishers.length})`, `Finishers (${finishers.length})`))}</div>
          ${dpRenderCardChips(finishers, tr('Nenhum finalizador clássico listado — vitória por combate/valor.', 'No classic finisher staples listed — wins via combat/value.'))}
        </div>
        <div>
          <div class="font-black text-[#4E3626]">Game Changers (${gcs.length})</div>
          ${dpRenderCardChips(gcs, tr('Nenhum Game Changer na lista.', 'No Game Changers in list.'))}
        </div>
      </div>
    `;
  }

  if (pillarKey === 'speed') {
    const sp = b.speed || {};
    const avgMv = Number(sp.avgMv ?? analysis.avgMv) || 0;
    const lowCards = Array.isArray(sp.lowMvRampCards) ? sp.lowMvRampCards : [];
    const rampCards = Array.isArray(sp.rampCards) ? sp.rampCards : [];
    return `
      <div class="p-2.5 rounded-lg bg-[#F3ECE0] border border-[#4E3626] space-y-2 text-[11px]">
        <div class="grid grid-cols-2 gap-1.5">
          <div class="flex items-center justify-between bg-[#FCF8F0] px-2 py-1 rounded border border-[#DCCBAE]">
            <span class="font-bold text-muted">${esc(tr('MV Médio', 'Avg MV'))}</span>
            <span class="font-black tabular-nums">${avgMv.toFixed(2)}</span>
          </div>
          <div class="flex items-center justify-between bg-[#FCF8F0] px-2 py-1 rounded border border-[#DCCBAE]">
            <span class="font-bold text-muted">${esc(tr('Ritmo', 'Pace'))}</span>
            <span class="font-black">${esc(dpPaceLabel(sp.paceKey))}</span>
          </div>
        </div>
        <div>
          <div class="font-black text-[#4E3626]">${esc(tr(`Ramp Rápido ≤2 MV (${Number(sp.lowMvRampCount) || lowCards.length})`, `Low-MV Ramp ≤2 (${Number(sp.lowMvRampCount) || lowCards.length})`))}</div>
          ${dpRenderCardChips(lowCards, tr('Nenhuma aceleração de custo ≤2 detectada.', 'No ≤2 MV ramp detected.'))}
        </div>
        <div>
          <div class="font-black text-[#4E3626]">${esc(tr(`Ramp Total (${Number(sp.rampCount) || rampCards.length})`, `Total Ramp (${Number(sp.rampCount) || rampCards.length})`))}</div>
          ${dpRenderCardChips(rampCards, tr('Nenhuma carta de ramp detectada.', 'No ramp pieces detected.'))}
        </div>
      </div>
    `;
  }

  if (pillarKey === 'consistency') {
    const co = b.consistency || {};
    const tutors = Array.isArray(co.tutorCards) ? co.tutorCards : [];
    const draws = Array.isArray(co.drawCards) ? co.drawCards : [];
    return `
      <div class="p-2.5 rounded-lg bg-[#F3ECE0] border border-[#4E3626] space-y-2 text-[11px]">
        <div class="grid grid-cols-2 gap-1.5">
          <div class="flex items-center justify-between bg-[#FCF8F0] px-2 py-1 rounded border border-[#DCCBAE]">
            <span class="font-bold text-muted">${esc(tr('Cast na Curva', 'On-Curve Cast'))}</span>
            <span class="font-black tabular-nums">${pct(co.onCurveProb ?? analysis.landbase?.onCurveProb)}</span>
          </div>
          <div class="flex items-center justify-between bg-[#FCF8F0] px-2 py-1 rounded border border-[#DCCBAE]">
            <span class="font-bold text-muted">${esc(tr('Terrenos (Karsten)', 'Lands (Karsten)'))}</span>
            <span class="font-black tabular-nums">${analysis.lands || 0}${analysis.mdfcLands ? `+${analysis.mdfcLands}` : ''}${analysis.karsten ? ` / ${analysis.karsten.recommendedLands}` : ''}</span>
          </div>
        </div>
        <div>
          <div class="font-black text-[#4E3626]">${esc(tr(`Tutores (${Number(co.tutorCount) || tutors.length})`, `Tutors (${Number(co.tutorCount) || tutors.length})`))}</div>
          ${dpRenderCardChips(tutors, tr('Sem tutores fora de ramp de terreno.', 'No non-land tutors detected.'))}
        </div>
        <div>
          <div class="font-black text-[#4E3626]">${esc(tr(`Card Draw / Compras (${Number(co.drawCount) || draws.length})`, `Card Draw (${Number(co.drawCount) || draws.length})`))}</div>
          ${dpRenderCardChips(draws, tr('Nenhum motor de compra detectado.', 'No draw engines detected.'))}
        </div>
      </div>
    `;
  }

  if (pillarKey === 'interaction') {
    const ix = b.interaction || {};
    const allInt = Array.isArray(ix.interactionCards) ? ix.interactionCards : [];
    const wipes = Array.isArray(ix.boardWipeCards) ? ix.boardWipeCards : [];
    const freeInt = Array.isArray(ix.freeInteractionCards) ? ix.freeInteractionCards : [];
    const stax = Array.isArray(ix.staxCards) ? ix.staxCards : [];
    return `
      <div class="p-2.5 rounded-lg bg-[#F3ECE0] border border-[#4E3626] space-y-2 text-[11px]">
        <div class="grid grid-cols-3 gap-1.5 text-center">
          <div class="bg-[#FCF8F0] px-1.5 py-1 rounded border border-[#DCCBAE]">
            <div class="text-[10px] font-bold text-muted">Wipes</div>
            <div class="font-black tabular-nums">${Number(ix.boardWipesCount) || wipes.length}</div>
          </div>
          <div class="bg-[#FCF8F0] px-1.5 py-1 rounded border border-[#DCCBAE]">
            <div class="text-[10px] font-bold text-muted">${esc(tr('Grátis', 'Free'))}</div>
            <div class="font-black tabular-nums">${Number(ix.freeInteractionCount) || freeInt.length}</div>
          </div>
          <div class="bg-[#FCF8F0] px-1.5 py-1 rounded border border-[#DCCBAE]">
            <div class="text-[10px] font-bold text-muted">Stax</div>
            <div class="font-black tabular-nums">${Number(ix.staxCount) || stax.length}</div>
          </div>
        </div>
        ${freeInt.length ? `
          <div>
            <div class="font-black text-[#4E3626]">${esc(tr('Interação Gratuita', 'Free Interaction'))}</div>
            ${dpRenderCardChips(freeInt, '—')}
          </div>
        ` : ''}
        ${wipes.length ? `
          <div>
            <div class="font-black text-[#4E3626]">Board Wipes (${wipes.length})</div>
            ${dpRenderCardChips(wipes, '—')}
          </div>
        ` : ''}
        <div>
          <div class="font-black text-[#4E3626]">${esc(tr(`Todas as Interações (${Number(ix.interactionCount) || allInt.length})`, `All Interaction (${Number(ix.interactionCount) || allInt.length})`))}</div>
          ${dpRenderCardChips(allInt, tr('Nenhuma interação detectada.', 'No interaction pieces detected.'))}
        </div>
      </div>
    `;
  }
  return '';
}

/**
 * Compact Bracket pill for Deck Folder Cards and Table Rows (Pro/Admin only).
 */
export function renderDeckBracketPill(deckKey) {
  if (!canAccessProFeatures()) return '';
  const a = getSavedDeckAnalysis(deckKey);
  if (!a || !a.bracket || !a.power) return '';
  const tip = tr(
    `Análise da Decklist (${a.bracket.label} · Poder ${a.power.overall.toFixed(1)}/10)<br/>Letalidade ${a.power.lethality.toFixed(1)} · Velocidade ${a.power.speed.toFixed(1)} · Consistência ${a.power.consistency.toFixed(1)} · Interação ${a.power.interaction.toFixed(1)}`,
    `Decklist Analysis (${a.bracket.label} · Power ${a.power.overall.toFixed(1)}/10)<br/>Lethality ${a.power.lethality.toFixed(1)} · Speed ${a.power.speed.toFixed(1)} · Consistency ${a.power.consistency.toFixed(1)} · Interaction ${a.power.interaction.toFixed(1)}`
  );
  return `
    <span class="inline-flex items-center gap-1 px-1.5 py-0.2 rounded text-[10px] font-black border border-[#4E3626] tabular-nums shrink-0"
      style="${dpBracketBadgeStyle(a.bracket.num)}"
      data-tip="${esc(tip)}">
      <span>${esc(a.bracket.label)}</span>
      <span class="opacity-75">· ${a.power.overall.toFixed(1)}</span>
    </span>
  `;
}

/**
 * Commander Template-inspired Clickable 4-Pillar Power Card + Recommended Bracket.
 * Clicking any pillar score expands its exact card & metric breakdown inline!
 */
export function renderDeckPowerCard(analysis, {
  deckKey = '',
  scopeId = 'xray',
  showReanalyze = true,
  reanalyzeAttr = 'data-deck-reanalyze',
  showCompactLandbase = true
} = {}) {
  if (!canAccessProFeatures() || !analysis || !analysis.power || !analysis.bracket) return '';
  const expanded = state.expandedPowerPillar || '';
  const pct = v => `${Math.round((Number(v) || 0) * 100)}%`;

  const pillars = [
    {
      key: 'lethality',
      code: tr('LETALIDADE', 'LETHALITY'),
      score: Number(analysis.power.lethality) || 0,
      color: '#D7653A'
    },
    {
      key: 'speed',
      code: tr('VELOCIDADE', 'SPEED'),
      score: Number(analysis.power.speed) || 0,
      color: '#E2A64B'
    },
    {
      key: 'consistency',
      code: tr('CONSISTÊNCIA', 'CONSISTENCY'),
      score: Number(analysis.power.consistency) || 0,
      color: '#C8CF7A'
    },
    {
      key: 'interaction',
      code: tr('INTERAÇÃO', 'INTERACTION'),
      score: Number(analysis.power.interaction) || 0,
      color: '#CBE0E6'
    }
  ];

  const gcCount = Array.isArray(analysis.bracket.gameChangers) ? analysis.bracket.gameChangers.length : 0;
  const comboCount = Array.isArray(analysis.bracket.combos) ? analysis.bracket.combos.length : 0;
  const bracketTip = tr(
    `Calculado com base nos 4 pilares (${analysis.power.overall.toFixed(1)}/10), ${gcCount} Game Changer(s), ${comboCount} combo(s) de 2 cartas e MV médio ${Number(analysis.avgMv || 0).toFixed(2)}.`,
    `Computed from the 4 power pillars (${analysis.power.overall.toFixed(1)}/10), ${gcCount} Game Changer(s), ${comboCount} 2-card combo(s), and ${Number(analysis.avgMv || 0).toFixed(2)} avg MV.`
  );

  return `
    <div class="rounded-xl bg-[#FCF8F0] border-2 border-[#4E3626] p-3.5 space-y-3 shadow-[2px_2px_0_#4E3626]">
      <div class="flex items-center justify-between gap-2 pb-1.5 border-b border-[#DCCBAE]">
        <div class="text-[10px] font-black uppercase tracking-widest text-muted">
          ${esc(tr('PODER DA DECKLIST (CLIQUE NA NOTA)', 'DECKLIST POWER (CLICK A SCORE)'))}
        </div>
        <span class="text-xs font-black tabular-nums">${analysis.power.overall.toFixed(1)}<span class="text-[10px] text-muted">/10</span></span>
      </div>

      <!-- 4 Clickable Pillar Rows (Commander Template Style) -->
      <div class="space-y-1.5">
        ${pillars.map(p => {
          const isOpen = expanded === `${scopeId}:${p.key}`;
          const barW = Math.max(8, Math.min(100, Math.round(p.score * 10)));
          return `
            <div class="space-y-1.5">
              <button type="button" data-dp-toggle-pillar="${esc(`${scopeId}:${p.key}`)}"
                aria-expanded="${isOpen ? 'true' : 'false'}"
                class="w-full text-left px-2 py-1.5 rounded-lg border transition-colors cursor-pointer ${isOpen ? 'bg-[#F3ECE0] border-[#4E3626]' : 'bg-transparent border-transparent hover:bg-[#F3ECE0]/70 hover:border-[#DCCBAE]'}">
                <div class="flex items-center justify-between gap-2">
                  <span class="text-xs font-black tracking-wider font-mono text-[#4E3626] inline-flex items-center gap-1.5">
                    <span>${esc(p.code)}</span>
                    <span class="transition-transform ${isOpen ? 'rotate-180' : ''}" style="opacity:0.55;">${dpIcon('chevron', 11)}</span>
                  </span>
                  <span class="text-sm font-black font-mono tabular-nums underline decoration-2 underline-offset-2 text-[#4E3626]">${p.score.toFixed(1)}</span>
                </div>
                <div class="h-1.5 rounded-full bg-[#F3ECE0] border border-[#4E3626]/70 overflow-hidden mt-1">
                  <div class="h-full rounded-full" style="width:${barW}%;background:${p.color};"></div>
                </div>
              </button>
              ${isOpen ? dpRenderPillarBreakdown(p.key, analysis) : ''}
            </div>
          `;
        }).join('')}
      </div>

      <!-- Recommended Bracket Footer (Commander Template Style) -->
      <div class="pt-2.5 border-t-2 border-[#DCCBAE] flex items-center justify-between gap-2 flex-wrap">
        <div class="space-y-0.5">
          <div class="text-[10px] font-black uppercase tracking-widest text-muted">
            ${esc(tr('BRACKET RECOMENDADO', 'RECOMMENDED BRACKET'))}
          </div>
          <div class="flex items-center gap-1.5 flex-wrap">
            <span class="px-2 py-0.5 rounded-md text-xs font-black border border-[#4E3626]" style="${dpBracketBadgeStyle(analysis.bracket.num)}">
              ${esc(analysis.bracket.label)}
            </span>
            <span class="inline-flex items-center justify-center text-muted cursor-help" data-tip="${esc(bracketTip)}">
              ${dpIcon('help', 14)}
            </span>
            <span class="text-[10px] font-extrabold text-muted tabular-nums">
              GC ${gcCount}/3
            </span>
          </div>
        </div>
        ${showReanalyze ? `
          <button type="button" ${reanalyzeAttr}="${esc(deckKey)}"
            data-tip="${esc(tr('Reanalisar ou atualizar a decklist deste deck', 'Reanalyze or update this deck\'s decklist'))}"
            class="nb-btn px-2.5 py-1.5 text-xs inline-flex items-center gap-1 shrink-0">
            ${dpIcon('refresh', 12)}
            <span>${esc(tr('Atualizar', 'Refresh'))}</span>
          </button>
        ` : ''}
      </div>

      ${showCompactLandbase && analysis.landbase ? `
        <div class="grid grid-cols-4 gap-1.5 pt-2 border-t border-[#DCCBAE] text-center">
          <div class="px-1.5 py-1 rounded bg-[#F3ECE0] border border-[#DCCBAE] cursor-help"
            data-tip="${esc(tr(`Cast na Curva (${pct(analysis.landbase.onCurveProb)}): chance matemática de ter mana suficiente (terrenos + ramp barato) até o turno-chave (MV ${analysis.threshold || 4}).`, `On-Curve Cast (${pct(analysis.landbase.onCurveProb)}): mathematical chance of having enough mana (lands + cheap ramp) by your key turn (MV ${analysis.threshold || 4}).`))}">
            <div class="text-[9px] font-black uppercase text-muted">${esc(tr('Curva', 'Curve'))}</div>
            <div class="text-xs font-black tabular-nums">${pct(analysis.landbase.onCurveProb)}</div>
          </div>
          <div class="px-1.5 py-1 rounded bg-[#F3ECE0] border border-[#DCCBAE] cursor-help"
            data-tip="${esc(tr(`Mana Screw / Zicar de Mana (${pct(analysis.landbase.manaScrewProb)}): chance de ver menos de 2 terrenos até o Turno 3 (nas 9 primeiras cartas). Ideal manter abaixo de 12%.`, `Mana Screw (${pct(analysis.landbase.manaScrewProb)}): chance of seeing fewer than 2 lands by Turn 3 (first 9 cards). Ideally keep under 12%.`))}">
            <div class="text-[9px] font-black uppercase text-muted">Screw</div>
            <div class="text-xs font-black tabular-nums ${analysis.landbase.manaScrewProb >= 0.12 ? 'text-[#D7653A]' : ''}">${pct(analysis.landbase.manaScrewProb)}</div>
          </div>
          <div class="px-1.5 py-1 rounded bg-[#F3ECE0] border border-[#DCCBAE] cursor-help"
            data-tip="${esc(tr(`Mana Flood / Floodar de Mana (${pct(analysis.landbase.manaFloodProb)}): chance de comprar 6 ou mais terrenos já até o Turno 4 (nas 11 primeiras cartas). Em decks de curva pesada ou com muito compra, 14–18% costuma ser saudável.`, `Mana Flood (${pct(analysis.landbase.manaFloodProb)}): chance of drawing 6+ lands by Turn 4 (first 11 cards). In heavier curves or high-draw decks, 14–18% is often healthy.`))}">
            <div class="text-[9px] font-black uppercase text-muted">Flood</div>
            <div class="text-xs font-black tabular-nums ${analysis.landbase.manaFloodProb >= 0.14 ? 'text-[#D7653A]' : ''}">${pct(analysis.landbase.manaFloodProb)}</div>
          </div>
          <div class="px-1.5 py-1 rounded bg-[#F3ECE0] border border-[#DCCBAE] cursor-help"
            data-tip="${esc(tr(`Custo Médio de Mana (${Number(analysis.avgMv || 0).toFixed(2)}): média do valor de mana (CMC) das suas mágicas, sem contar os terrenos.`, `Average Mana Value (${Number(analysis.avgMv || 0).toFixed(2)}): average mana cost (CMC) of your non-land spells.`))}">
            <div class="text-[9px] font-black uppercase text-muted">Avg MV</div>
            <div class="text-xs font-black tabular-nums">${Number(analysis.avgMv || 0).toFixed(2)}</div>
          </div>
        </div>
      ` : ''}
    </div>
  `;
}
