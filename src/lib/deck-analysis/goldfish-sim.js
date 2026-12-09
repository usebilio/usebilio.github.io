import { tr } from '../../services/i18n.service.js';
import { daUiState } from './deck-analysis-meta.js';

// ============================================================================
// Interactive Goldfish Opening Hand Simulator (PVDDR Seat-Aware Mulligan)
// ============================================================================
function daShuffle(arr) {
  const out = arr.slice();
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    const tmp = out[i];
    out[i] = out[j];
    out[j] = tmp;
  }
  return out;
}

function daEvaluateOpeningHand(hand, seat = daUiState.goldfishSeat || 'early') {
  let hLands = 0, hRamp = 0, hLowRamp = 0, hDraw = 0, hInt = 0, hLowInt = 0, hEarlyPlay = 0;
  for (const c of hand) {
    const cmc = Number(c.cmc) || 0;
    if (c.meta.isLand || c.meta.isMdfcLand) {
      hLands++;
    } else {
      if (cmc <= 2) hEarlyPlay++;
    }
    if (c.meta.roles.includes('ramp')) {
      hRamp++;
      if (cmc <= 2) hLowRamp++;
    }
    if (c.meta.roles.includes('draw')) hDraw++;
    if (c.meta.roles.includes('interaction')) {
      hInt++;
      if (cmc <= 2 || c.meta.isFreeInteraction) hLowInt++;
    }
  }

  const isLateSeat = seat === 'late';
  let verdict = tr('Mão jogável (Keep)', 'Keepable hand');
  let seatNote = '';
  let tone = 'yellow';

  if (hLands <= 1) {
    verdict = tr('Risco de Mana Screw (Mulligan!)', 'Mana Screw risk (Mulligan!)');
    seatNote = tr('Com ≤1 terreno, quase nunca vale arriscar — use o Mulligan livre.', 'With ≤1 land, rarely worth the gamble — take the free mulligan.');
    tone = 'coral';
  } else if (hLands >= 5) {
    verdict = tr('Risco de Mana Flood (Mulligan!)', 'Mana Flood risk (Mulligan!)');
    seatNote = tr('Pouca ação para manter ritmo contra 3 oponentes.', 'Too little action to keep pace against 3 opponents.');
    tone = 'coral';
  } else if (isLateSeat && hLowRamp === 0 && hLowInt === 0 && hDraw === 0) {
    verdict = tr('Mulligan em 3º/4º (mão passiva!)', 'Mulligan in 3rd/4th seat (too passive!)');
    seatNote = tr('Em 1º/2º seria Keep, mas saindo em 3º/4º sem ramp ≤2 MV, compra ou resposta barata você fica atrás da mesa.', 'Keepable in seats 1–2, but from 3rd/4th without ≤2 MV ramp, draw, or cheap interaction you fall behind.');
    tone = 'coral';
  } else if (hLands >= 2 && hLands <= 4 && (hLowRamp >= 1 || (hRamp >= 1 && (hDraw >= 1 || hLowInt >= 1)) || (hDraw >= 1 && hEarlyPlay >= 1))) {
    verdict = isLateSeat
      ? tr('Keep forte p/ 3º/4º (acelera ou responde cedo!)', 'Strong 3rd/4th seat Keep (fast ramp or early answer!)')
      : tr('Mão excelente (Snap Keep!)', 'Great hand (Snap Keep!)');
    seatNote = isLateSeat
      ? tr('Boa curva para compensar o assento tardio (regra PVDDR/Reid Duke).', 'Good curve to overcome late-seat disadvantage (PVDDR/Reid Duke rule).')
      : tr('Curva ativa para ditar o ritmo desde o turno 1–2.', 'Active curve to set the pace from turns 1–2.');
    tone = 'green';
  } else {
    seatNote = isLateSeat
      ? tr('Keep apertado em 3º/4º — só mantenha se o seu comandante puxar valor cedo.', 'Borderline 3rd/4th keep — only keep if your commander generates early value.')
      : tr('Keep aceitável em 1º/2º pois você joga antes das ameaças da mesa.', 'Acceptable 1st/2nd keep since you act before table threats.');
  }

  return { hLands, hRamp, hLowRamp, hDraw, hInt, hLowInt, seat, verdict, seatNote, tone };
}

export function setGoldfishSeat(nextSeat) {
  daUiState.goldfishSeat = nextSeat === 'late' ? 'late' : 'early';
  if (daUiState.goldfish && Array.isArray(daUiState.goldfish.hand)) {
    daUiState.goldfish.eval = daEvaluateOpeningHand(daUiState.goldfish.hand, daUiState.goldfishSeat);
  }
  return daUiState.goldfishSeat;
}

export function startGoldfishSim(analysis, { isMulligan = false } = {}) {
  if (!analysis || !Array.isArray(analysis.classifiedCards)) return null;
  const deckPool = [];
  for (const c of analysis.classifiedCards) {
    if (c.isCommander || c.isCompanion || c.isSideboard || c.isWishlist) continue;
    for (let i = 0; i < c.qty; i++) deckPool.push(c);
  }
  const shuffled = daShuffle(deckPool);
  const hand = shuffled.slice(0, 7);
  const library = shuffled.slice(7);
  const prevMulls = isMulligan && daUiState.goldfish ? (daUiState.goldfish.mulligans + 1) : 0;
  daUiState.goldfish = {
    hand,
    library,
    turn: 1,
    mulligans: prevMulls,
    eval: daEvaluateOpeningHand(hand, daUiState.goldfishSeat)
  };
  return daUiState.goldfish;
}

export function drawGoldfishCard({ advanceTurn = false } = {}) {
  const gf = daUiState.goldfish;
  if (!gf || !gf.library.length) return gf;
  const next = gf.library.shift();
  gf.hand.push(next);
  if (advanceTurn) gf.turn += 1;
  gf.eval = daEvaluateOpeningHand(gf.hand, daUiState.goldfishSeat);
  return gf;
}
