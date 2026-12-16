import { state } from '../../lib/state/store.js';
import { tr } from '../../services/i18n.service.js';
import { canAccessProFeatures } from '../../services/cloud/firebase.service.js';
import { esc } from '../../lib/utils/formatters.js';
import { getSavedDeckAnalysis } from '../../lib/deck-analysis/deck-analysis-meta.js';
import { isDeckAnalysisUpgrading } from '../../services/deck-analysis-upgrade.service.js';
import {
  getBracketDef,
  formatBracketBadgeLabel,
  GC_CATEGORY_ORDER,
  GC_CATEGORY_DEFS,
  getGameChangerCategory,
  getGameChangerCategoryLabel
} from '../../lib/deck-analysis/commander-brackets.data.js';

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
          ${gcs.length ? `
            <div class="flex items-center gap-1 flex-wrap mt-1">
              ${gcs.slice(0, 18).map(name => {
                const cat = getGameChangerCategory(name);
                const def = cat ? GC_CATEGORY_DEFS[cat] : null;
                const shortCat = cat ? getGameChangerCategoryLabel(cat, { short: true }) : '';
                return `
                  <span class="px-1.5 py-0.2 rounded bg-[#FCF8F0] border border-[#DCCBAE] text-[10px] font-bold inline-flex items-center gap-1">
                    ${def ? `<span class="w-1.5 h-1.5 rounded-full shrink-0" style="background:${def.bg};"></span>` : ''}
                    <span>${esc(name)}</span>
                    ${shortCat ? `<span class="text-[9px] font-black opacity-70">(${esc(shortCat)})</span>` : ''}
                  </span>
                `;
              }).join('')}
              ${gcs.length > 18 ? `<span class="text-[10px] font-bold text-muted">+${gcs.length - 18}</span>` : ''}
            </div>
          ` : `<span class="text-[11px] font-semibold text-muted">${esc(tr('Nenhum Game Changer na lista.', 'No Game Changers in list.'))}</span>`}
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

function dpRenderBracketExplanation(analysis, bDef, bLabel) {
  const b = analysis.bracket || {};
  const gcs = Array.isArray(b.gameChangers) ? b.gameChangers : [];
  const fastMana = Array.isArray(b.permanentFastMana)
    ? b.permanentFastMana
    : gcs.filter(n => getGameChangerCategory(n) === 'fast_mana');
  const combos = Array.isArray(b.combos) ? b.combos : [];
  const mld = Array.isArray(b.mldCards) ? b.mldCards : [];
  const extraTurns = Array.isArray(b.extraTurnCards) ? b.extraTurnCards : [];
  const reasons = Array.isArray(b.reasons) ? b.reasons.filter(Boolean) : [];

  const gcByCat = { disruption: [], tutors: [], resource: [], fast_mana: [], combo: [] };
  for (const name of gcs) {
    const cat = getGameChangerCategory(name);
    if (cat && gcByCat[cat]) gcByCat[cat].push(name);
  }
  const activeCats = GC_CATEGORY_ORDER.filter(k => gcByCat[k].length > 0);
  const gcCap = Number.isFinite(bDef.maxGc) ? `${gcs.length}/${bDef.maxGc}` : `${gcs.length} · ∞`;
  const fmCap = Number.isFinite(bDef.maxFastMana) ? `${fastMana.length}/${bDef.maxFastMana}` : `${fastMana.length}`;

  return `
    <div id="dp-bracket-explanation" class="p-3 rounded-lg bg-[#F3ECE0] border-[1.5px] border-[#4E3626] space-y-2.5 text-[11px]">
      <div class="space-y-0.5">
        <div class="font-black text-[#4E3626]">${esc(tr(`Por que ${bLabel}?`, `Why ${bLabel}?`))}</div>
        <p class="text-[10px] font-semibold text-muted leading-snug">
          ${esc(tr(bDef.summaryPt, bDef.summaryEn))}
        </p>
      </div>

      <div class="grid grid-cols-2 sm:grid-cols-4 gap-1.5 text-center">
        <div class="px-1.5 py-1 rounded bg-[#FCF8F0] border border-[#DCCBAE]">
          <div class="text-[9px] font-bold uppercase text-muted">Game Changers</div>
          <div class="font-black tabular-nums">${esc(gcCap)}</div>
        </div>
        <div class="px-1.5 py-1 rounded bg-[#FCF8F0] border border-[#DCCBAE]">
          <div class="text-[9px] font-bold uppercase text-muted">Fast Mana</div>
          <div class="font-black tabular-nums ${fastMana.length > 0 ? 'text-[#D7653A]' : ''}">${esc(fmCap)}</div>
        </div>
        <div class="px-1.5 py-1 rounded bg-[#FCF8F0] border border-[#DCCBAE]">
          <div class="text-[9px] font-bold uppercase text-muted">${esc(tr('Combos 2c', '2c Combos'))}</div>
          <div class="font-black tabular-nums ${combos.length > 0 ? 'text-[#D7653A]' : ''}">${combos.length}</div>
        </div>
        <div class="px-1.5 py-1 rounded bg-[#FCF8F0] border border-[#DCCBAE]">
          <div class="text-[9px] font-bold uppercase text-muted">MLD / ${esc(tr('Turnos+', 'X-Turns'))}</div>
          <div class="font-black tabular-nums ${mld.length > 0 ? 'text-[#D7653A]' : ''}">${mld.length} / ${extraTurns.length}</div>
        </div>
      </div>

      ${reasons.length ? `
        <div class="space-y-1">
          <div class="text-[10px] font-black uppercase tracking-wider text-muted">${esc(tr('Fatores detectados na sua lista', 'Detected factors in your list'))}</div>
          <ul class="space-y-1">
            ${reasons.map(r => `
              <li class="px-2 py-1 rounded bg-[#FCF8F0] border border-[#DCCBAE] font-bold text-[#4E3626] leading-snug">• ${esc(r)}</li>
            `).join('')}
          </ul>
        </div>
      ` : ''}

      ${activeCats.length ? `
        <div class="space-y-1.5">
          <div class="text-[10px] font-black uppercase tracking-wider text-muted">${esc(tr('Game Changers por categoria oficial', 'Game Changers by official category'))}</div>
          ${activeCats.map(catKey => {
            const def = GC_CATEGORY_DEFS[catKey];
            const catLabel = getGameChangerCategoryLabel(catKey);
            return `
              <div class="flex items-center gap-1 flex-wrap">
                <span class="px-1.5 py-0.2 rounded text-[9px] font-black uppercase shrink-0" style="background:${def.bg};color:${def.fg};">${esc(catLabel)} (${gcByCat[catKey].length})</span>
                ${gcByCat[catKey].map(name => `
                  <span class="px-1.5 py-0.2 rounded bg-[#FCF8F0] border border-[#DCCBAE] text-[10px] font-bold">${esc(name)}</span>
                `).join('')}
              </div>
            `;
          }).join('')}
        </div>
      ` : ''}

      ${mld.length ? `
        <div class="space-y-1">
          <div class="text-[10px] font-black uppercase text-[#D7653A]">${esc(tr('Negação de Terrenos em Massa (MLD)', 'Mass Land Denial (MLD)'))}</div>
          ${dpRenderCardChips(mld, '—')}
        </div>
      ` : ''}

      ${extraTurns.length ? `
        <div class="space-y-1">
          <div class="text-[10px] font-black uppercase text-muted">${esc(tr(`Turnos Extras (${extraTurns.length})`, `Extra Turns (${extraTurns.length})`))}</div>
          ${dpRenderCardChips(extraTurns, '—')}
        </div>
      ` : ''}

      <div class="text-[10px] font-semibold text-muted pt-1 border-t border-[#DCCBAE]">
        ${esc(tr(
          'Toque em Letalidade, Velocidade, Consistência ou Interação acima para ver todas as cartas que compõem cada função.',
          'Tap Lethality, Speed, Consistency, or Interaction above to inspect every card counted in each role.'
        ))}
      </div>
    </div>
  `;
}

/**
 * Compact Bracket pill for Deck Folder Cards and Table Rows (Pro/Admin only).
 */
export function renderDeckBracketPill(deckKey) {
  if (!canAccessProFeatures()) return '';
  const a = getSavedDeckAnalysis(deckKey);
  if (!a || !a.bracket || !a.power) return '';
  const bLabel = formatBracketBadgeLabel(a.bracket.num);
  const tip = tr(
    `Análise da Decklist (${bLabel} · Poder ${a.power.overall.toFixed(1)}/10)<br/>Letalidade ${a.power.lethality.toFixed(1)} · Velocidade ${a.power.speed.toFixed(1)} · Consistência ${a.power.consistency.toFixed(1)} · Interação ${a.power.interaction.toFixed(1)}`,
    `Decklist Analysis (${bLabel} · Power ${a.power.overall.toFixed(1)}/10)<br/>Lethality ${a.power.lethality.toFixed(1)} · Speed ${a.power.speed.toFixed(1)} · Consistency ${a.power.consistency.toFixed(1)} · Interaction ${a.power.interaction.toFixed(1)}`
  );
  return `
    <span class="inline-flex items-center gap-1 px-1.5 py-0.2 rounded text-[10px] font-black border border-[#4E3626] tabular-nums shrink-0"
      style="${dpBracketBadgeStyle(a.bracket.num)}"
      data-tip="${esc(tip)}">
      <span>${esc(bLabel)}</span>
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
      color: '#D7653A',
      tip: tr(
        '<strong>Letalidade (0–10)</strong><br/>Mede a capacidade do deck de encerrar a partida: presença de combos de 2 cartas, finalizadores de alto impacto, Game Changers e pressão natural do comandante.<br/><span class="opacity-75">Toque para expandir as cartas detectadas.</span>',
        '<strong>Lethality (0–10)</strong><br/>Measures how decisively the deck closes games: 2-card combos, high-impact finishers, Game Changers, and natural commander threat.<br/><span class="opacity-75">Tap to expand detected cards.</span>'
      )
    },
    {
      key: 'speed',
      code: tr('VELOCIDADE', 'SPEED'),
      score: Number(analysis.power.speed) || 0,
      color: '#E2A64B',
      tip: tr(
        '<strong>Velocidade (0–10)</strong><br/>Mede o quão cedo o deck desenvolve o plano: custo médio de mana (Avg MV) das mágicas e volume de aceleração barata (ramp de custo ≤ 2 como Sol Ring, Signets e dorks).<br/><span class="opacity-75">Toque para ver o ramp detectado.</span>',
        '<strong>Speed (0–10)</strong><br/>Measures how fast the deck deploys its game plan: average mana value (Avg MV) and density of cheap ramp (≤ 2 MV rocks, dorks, and land ramp).<br/><span class="opacity-75">Tap to view detected ramp.</span>'
      )
    },
    {
      key: 'consistency',
      code: tr('CONSISTÊNCIA', 'CONSISTENCY'),
      score: Number(analysis.power.consistency) || 0,
      color: '#C8CF7A',
      tip: tr(
        '<strong>Consistência (0–10)</strong><br/>Mede a confiabilidade da lista jogo após jogo: probabilidade de jogar na curva, base de terrenos vs. fórmula de Frank Karsten, tutores e motores de compra (Card Draw).<br/><span class="opacity-75">Toque para ver tutores e compras.</span>',
        '<strong>Consistency (0–10)</strong><br/>Measures game-to-game reliability: on-curve cast probability, land count vs. Frank Karsten math, tutors, and card draw engines.<br/><span class="opacity-75">Tap to view tutors & draw.</span>'
      )
    },
    {
      key: 'interaction',
      code: tr('INTERAÇÃO', 'INTERACTION'),
      score: Number(analysis.power.interaction) || 0,
      color: '#CBE0E6',
      tip: tr(
        '<strong>Interação (0–10)</strong><br/>Mede o quanto o deck responde e controla a mesa: remoções pontuais, anulações, proteções, remoções globais (Board Wipes), interações gratuitas e peças de Stax.<br/><span class="opacity-75">Toque para ver as cartas de interação.</span>',
        '<strong>Interaction (0–10)</strong><br/>Measures how well the deck disrupts and protects: spot removal, counterspells, protection, board wipes, free interaction, and Stax pieces.<br/><span class="opacity-75">Tap to view interaction cards.</span>'
      )
    }
  ];

  const bDef = getBracketDef(analysis.bracket.num);
  const bLabel = formatBracketBadgeLabel(analysis.bracket.num);
  const gcCount = Array.isArray(analysis.bracket.gameChangers) ? analysis.bracket.gameChangers.length : 0;
  const fastManaCount = Array.isArray(analysis.bracket.permanentFastMana)
    ? analysis.bracket.permanentFastMana.length
    : (Array.isArray(analysis.bracket.gameChangers)
      ? analysis.bracket.gameChangers.filter(n => getGameChangerCategory(n) === 'fast_mana').length
      : 0);
  const mldCount = Array.isArray(analysis.bracket.mldCards) ? analysis.bracket.mldCards.length : 0;
  const comboCount = Array.isArray(analysis.bracket.combos) ? analysis.bracket.combos.length : 0;
  const bracketReasons = Array.isArray(analysis.bracket.reasons) ? analysis.bracket.reasons.filter(Boolean) : [];
  const gcCapText = Number.isFinite(bDef.maxGc) ? `${gcCount}/${bDef.maxGc}` : `${gcCount} · ∞`;
  const fastManaCapText = Number.isFinite(bDef.maxFastMana) ? `${fastManaCount}/${bDef.maxFastMana}` : `${fastManaCount}`;
  const overallTip = tr(
    '<strong>Poder da Decklist (0–10)</strong><br/>Nota composta pelos 4 pilares (Letalidade, Velocidade, Consistência e Interação) calculada sobre as 99 cartas reais + comandante. Clique em qualquer nota abaixo para ver as cartas que compõem o cálculo.',
    '<strong>Decklist Power (0–10)</strong><br/>Composite score from all 4 pillars (Lethality, Speed, Consistency, Interaction) calculated from your actual 99 cards + commander. Click any pillar below to inspect the exact cards.'
  );
  const bracketTip = tr(
    `<strong>Bracket Recomendado (Regras Oficiais dez/2026)</strong><br/>B1 Exibição (0 GC) · B2 Battlecruiser (0 GC) · B3 Clash (≤3 GC, 0 Fast Mana, 0 combos) · B4 High-Power (≤6 GC, ≤3 Fast Mana) · B5 Unlimited (sem limites / cEDH).<br/>Este deck: ${analysis.power.overall.toFixed(1)}/10, ${gcCount} Game Changer(s), ${fastManaCount} Fast Mana Permanente, ${comboCount} combo(s) de 2 cartas${mldCount ? `, ${mldCount} MLD` : ''} e MV médio ${Number(analysis.avgMv || 0).toFixed(2)}.`,
    `<strong>Recommended Bracket (Official Dec 2026 Rules)</strong><br/>B1 Exhibition (0 GC) · B2 Battlecruiser (0 GC) · B3 Clash (≤3 GC, 0 Fast Mana, 0 combos) · B4 High-Power (≤6 GC, ≤3 Fast Mana) · B5 Unlimited (unrestricted / cEDH).<br/>This list: ${analysis.power.overall.toFixed(1)}/10, ${gcCount} Game Changer(s), ${fastManaCount} Permanent Fast Mana, ${comboCount} 2-card combo(s)${mldCount ? `, ${mldCount} MLD` : ''}, and ${Number(analysis.avgMv || 0).toFixed(2)} avg MV.`
  );
  const gcTip = tr(
    `<strong>Game Changers (GC ${gcCapText})</strong><br/>Lista oficial de 59 cartas divididas em 5 categorias (Disruption, Tutores, Vantagem de Recursos, Fast Mana Permanente e Peças de Combo).<br/>B1–B2: 0 · B3 Clash: até 3 (0 Fast Mana) · B4 High-Power: até 6 (máx. 3 Fast Mana) · B5 Unlimited: sem limite.`,
    `<strong>Game Changers (GC ${gcCapText})</strong><br/>Official 59-card list across 5 categories (Disruption, Tutors, Resource Advantage, Permanent Fast Mana, Combo Pieces).<br/>B1–B2: 0 · B3 Clash: up to 3 (0 Fast Mana) · B4 High-Power: up to 6 (max 3 Fast Mana) · B5 Unlimited: no limit.`
  );

  return `
    <div class="rounded-xl bg-[#FCF8F0] border-2 border-[#4E3626] p-3.5 space-y-3 shadow-[2px_2px_0_#4E3626]">
      <div class="flex items-center justify-between gap-2 pb-1.5 border-b border-[#DCCBAE] cursor-help tip-pressable"
        data-tip="${esc(overallTip)}" data-tip-fast="1">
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
                data-tip="${esc(p.tip)}" data-tip-fast="1"
                aria-expanded="${isOpen ? 'true' : 'false'}"
                class="w-full text-left px-2 py-1.5 rounded-lg border transition-colors cursor-pointer tip-pressable ${isOpen ? 'bg-[#F3ECE0] border-[#4E3626]' : 'bg-transparent border-transparent hover:bg-[#F3ECE0]/70 hover:border-[#DCCBAE]'}">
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
      <div class="pt-2.5 border-t-2 border-[#DCCBAE] space-y-2">
        <div class="flex items-center justify-between gap-2 flex-wrap">
          <div class="space-y-0.5 min-w-0">
            <div class="flex items-center gap-1.5 flex-wrap">
              <div class="text-[10px] font-black uppercase tracking-widest text-muted cursor-help tip-pressable"
                data-tip="${esc(bracketTip)}" data-tip-fast="1">
                ${esc(tr('BRACKET RECOMENDADO', 'RECOMMENDED BRACKET'))}
              </div>
              ${isDeckAnalysisUpgrading(deckKey) ? `
                <span class="px-1.5 py-0.2 rounded text-[9px] font-black badge-pop-yellow">${esc(tr('Atualizando regras dez/2026...', 'Updating Dec 2026 rules...'))}</span>
              ` : ''}
            </div>
            <div class="flex items-center gap-1.5 flex-wrap">
              <button type="button" data-dp-toggle-pillar="${esc(`${scopeId}:bracket`)}"
                aria-expanded="${expanded === `${scopeId}:bracket` ? 'true' : 'false'}"
                style="${dpBracketBadgeStyle(analysis.bracket.num)}"
                data-tip="${esc(bracketTip)}" data-tip-fast="1"
                class="px-2 py-0.5 rounded-md text-xs font-black border border-[#4E3626] cursor-pointer inline-flex items-center gap-1 hover:opacity-90 tip-pressable">
                <span>${esc(bLabel)}</span>
                <span class="transition-transform ${expanded === `${scopeId}:bracket` ? 'rotate-180' : ''}" style="opacity:0.8;">${dpIcon('chevron', 11)}</span>
              </button>
              <span class="text-[10px] font-extrabold text-muted tabular-nums cursor-help tip-pressable underline decoration-dotted underline-offset-2"
                data-tip="${esc(gcTip)}" data-tip-fast="1">
                GC ${esc(gcCapText)}
              </span>
              ${(fastManaCount > 0 || analysis.bracket.num === 4) ? `
                <span class="text-[10px] font-extrabold text-muted tabular-nums cursor-help tip-pressable"
                  data-tip="${esc(tr('Fast Mana Permanente: 0 em B1–B3, máx. 3 em B4 (High-Power), sem limite em B5 (Unlimited).', 'Permanent Fast Mana: 0 in B1–B3, max 3 in B4 (High-Power), unlimited in B5 (Unlimited).'))}" data-tip-fast="1">
                  · FM ${esc(fastManaCapText)}
                </span>
              ` : ''}
              <button type="button" data-dp-toggle-pillar="${esc(`${scopeId}:bracket`)}"
                class="text-[10px] font-black underline text-muted hover:text-[#4E3626] cursor-pointer">
                ${esc(expanded === `${scopeId}:bracket`
                  ? tr('Ocultar motivos', 'Hide why')
                  : tr('Por quê?', 'Why?'))}
              </button>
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

        ${expanded === `${scopeId}:bracket`
          ? dpRenderBracketExplanation(analysis, bDef, bLabel)
          : (bracketReasons.length ? `
              <div class="space-y-0.5 text-[10px] font-semibold text-muted leading-snug">
                ${bracketReasons.slice(0, 2).map(r => `<div>• ${esc(r)}</div>`).join('')}
                ${bracketReasons.length > 2 ? `
                  <button type="button" data-dp-toggle-pillar="${esc(`${scopeId}:bracket`)}"
                    class="text-[10px] font-black underline text-[#4E3626] cursor-pointer">
                    +${bracketReasons.length - 2} ${esc(tr('motivo(s) — ver detalhe completo', 'more factor(s) — view full breakdown'))}
                  </button>
                ` : ''}
              </div>
            ` : '')}
      </div>

      ${showCompactLandbase && analysis.landbase ? `
        <div class="grid grid-cols-4 gap-1.5 pt-2 border-t border-[#DCCBAE] text-center">
          <div class="px-1.5 py-1 rounded bg-[#F3ECE0] border border-[#DCCBAE] cursor-help tip-pressable"
            data-tip="${esc(tr(`<strong>Cast na Curva (${pct(analysis.landbase.onCurveProb)})</strong><br/>Chance matemática de ter mana suficiente (terrenos + ramp barato) até o turno-chave (MV ${analysis.threshold || 4}).`, `<strong>On-Curve Cast (${pct(analysis.landbase.onCurveProb)})</strong><br/>Mathematical chance of having enough mana (lands + cheap ramp) by your key turn (MV ${analysis.threshold || 4}).`))}"
            data-tip-fast="1">
            <div class="text-[9px] font-black uppercase text-muted">${esc(tr('Curva', 'Curve'))}</div>
            <div class="text-xs font-black tabular-nums">${pct(analysis.landbase.onCurveProb)}</div>
          </div>
          <div class="px-1.5 py-1 rounded bg-[#F3ECE0] border border-[#DCCBAE] cursor-help tip-pressable"
            data-tip="${esc(tr(`<strong>Mana Screw / Zicar de Mana (${pct(analysis.landbase.manaScrewProb)})</strong><br/>Chance de ver menos de 2 terrenos até o Turno 3 (nas 9 primeiras cartas). Ideal manter abaixo de 12%.`, `<strong>Mana Screw (${pct(analysis.landbase.manaScrewProb)})</strong><br/>Chance of seeing fewer than 2 lands by Turn 3 (first 9 cards). Ideally keep under 12%.`))}"
            data-tip-fast="1">
            <div class="text-[9px] font-black uppercase text-muted">Screw</div>
            <div class="text-xs font-black tabular-nums ${analysis.landbase.manaScrewProb >= 0.12 ? 'text-[#D7653A]' : ''}">${pct(analysis.landbase.manaScrewProb)}</div>
          </div>
          <div class="px-1.5 py-1 rounded bg-[#F3ECE0] border border-[#DCCBAE] cursor-help tip-pressable"
            data-tip="${esc(tr(`<strong>Mana Flood / Floodar de Mana (${pct(analysis.landbase.manaFloodProb)})</strong><br/>Chance de comprar 6 ou mais terrenos já até o Turno 4 (nas 11 primeiras cartas). Em decks de curva pesada ou com muita compra, 14–18% costuma ser saudável.`, `<strong>Mana Flood (${pct(analysis.landbase.manaFloodProb)})</strong><br/>Chance of drawing 6+ lands by Turn 4 (first 11 cards). In heavier curves or high-draw decks, 14–18% is often healthy.`))}"
            data-tip-fast="1">
            <div class="text-[9px] font-black uppercase text-muted">Flood</div>
            <div class="text-xs font-black tabular-nums ${analysis.landbase.manaFloodProb >= 0.14 ? 'text-[#D7653A]' : ''}">${pct(analysis.landbase.manaFloodProb)}</div>
          </div>
          <div class="px-1.5 py-1 rounded bg-[#F3ECE0] border border-[#DCCBAE] cursor-help tip-pressable"
            data-tip="${esc(tr(`<strong>Custo Médio de Mana (${Number(analysis.avgMv || 0).toFixed(2)})</strong><br/>Média do valor de mana (CMC) das suas mágicas, sem contar os terrenos. Quanto menor, mais rápido o deck tende a rodar.`, `<strong>Average Mana Value (${Number(analysis.avgMv || 0).toFixed(2)})</strong><br/>Average mana cost (CMC) of your non-land spells. Lower averages usually mean faster, smoother turns.`))}"
            data-tip-fast="1">
            <div class="text-[9px] font-black uppercase text-muted">Avg MV</div>
            <div class="text-xs font-black tabular-nums">${Number(analysis.avgMv || 0).toFixed(2)}</div>
          </div>
        </div>
      ` : ''}
    </div>
  `;
}
