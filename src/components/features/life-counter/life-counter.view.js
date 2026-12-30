import { tr } from '../../../services/i18n.service.js';
import { state } from '../../../lib/state/store.js';
import { getMatches } from '../../../lib/data/matches.repository.js';
import { cloudState } from '../../../services/cloud/firebase.service.js';
import { getAcceptedFriends, resolveFriendByUidOrName, getFriendDecksForFormat } from '../../../services/cloud/friends.cloud.js';
import { getRegisteredDecks, deckDisplayName, getDeckColorIdentity, isDeckKnownColorless } from '../../../lib/decks/deck-style.service.js';
import { renderManaIdentityHtml } from '../../ui/mana-identity.view.js';
import { esc } from '../../../lib/utils/formatters.js';
import {
  LC_SEAT_ACCENTS,
  lcUiState,
  getLifeCounterState,
  getMaxCommanderDamage,
  getCommanderDamageFrom,
  getPlayerCommanderLabel,
  getLethalCondition,
  isPlayerEliminated,
  getEliminationReason,
  getSoleSurvivor,
  getTurnOrderPosition,
  formatClockSeconds
} from './life-counter.service.js';
import { lcIcon, lcDieSvg } from './life-counter.icons.js';

function lcGetUserDeckChoices() {
  const seen = new Map();
  for (const m of getMatches()) {
    if (m && m.deck && !m.borrowed) {
      const k = m.deck.trim();
      if (k && !seen.has(k.toLowerCase())) seen.set(k.toLowerCase(), k);
    }
  }
  for (const dk of getRegisteredDecks(state.format || 'commander')) {
    const k = String(dk || '').trim();
    if (k && !seen.has(k.toLowerCase())) seen.set(k.toLowerCase(), k);
  }
  return Array.from(seen.values()).sort((a, b) => deckDisplayName(a).localeCompare(deckDisplayName(b), 'pt-BR'));
}

function lcFormatGameTimerDisplay(lc) {
  if (lc.gameTimerMinutes <= 0) {
    return formatClockSeconds(lc.gameElapsedSec);
  }
  const totalLimit = lc.gameTimerMinutes * 60;
  const remaining = Math.max(0, totalLimit - lc.gameElapsedSec);
  return formatClockSeconds(remaining);
}

function lcDurationLabel(mins) {
  if (mins === 45) return '45min';
  if (mins === 60) return '1h';
  if (mins === 90) return '1h 30min';
  if (mins === 120) return '2h';
  return tr('Livre', 'Free');
}

function lcGetSeatSlots(lc) {
  // Returns ordered display slots [{ player, rotClass, spanClass }]
  // Matching physical tabletop seats clockwise around the phone!
  const p = lc.players;
  const mode = lc.layoutMode;
  if (lc.playerCount === 2) {
    return [
      { player: p[1], rotClass: mode === 'flat' ? '' : 'lc-rot-180', spanClass: '' },
      { player: p[0], rotClass: '', spanClass: '' }
    ];
  }
  if (lc.playerCount === 3) {
    const topL = mode === 'tabletop' ? 'lc-rot-90' : (mode === 'face2face' ? 'lc-rot-180' : '');
    const topR = mode === 'tabletop' ? 'lc-rot-neg90' : (mode === 'face2face' ? 'lc-rot-180' : '');
    return [
      { player: p[1], rotClass: topL, spanClass: '' },
      { player: p[2], rotClass: topR, spanClass: '' },
      { player: p[0], rotClass: '', spanClass: 'lc-span-2' }
    ];
  }
  // 4P: Exact Screenshot 1 4-player tabletop layout!
  // Left column faces left (+90deg), right column faces right (-90deg) in tabletop mode.
  const leftRot = mode === 'tabletop' ? 'lc-rot-90' : '';
  const rightRot = mode === 'tabletop' ? 'lc-rot-neg90' : '';
  const topF2F = mode === 'face2face' ? 'lc-rot-180' : '';
  return [
    { player: p[1], rotClass: mode === 'tabletop' ? leftRot : topF2F, spanClass: '' },
    { player: p[2], rotClass: mode === 'tabletop' ? rightRot : topF2F, spanClass: '' },
    { player: p[0], rotClass: mode === 'tabletop' ? leftRot : '', spanClass: '' },
    { player: p[3], rotClass: mode === 'tabletop' ? rightRot : '', spanClass: '' }
  ];
}

function lcRenderQuadrant(slot, lc) {
  const { player, rotClass, spanClass } = slot;
  const accent = LC_SEAT_ACCENTS[player.seat % LC_SEAT_ACCENTS.length];
  const isActive = lc.activePlayerIndex === player.seat;
  const isStarter = lc.startingPlayerIndex === player.seat;
  const isMe = lc.mySeatIndex === player.seat;
  const orderPos = getTurnOrderPosition(player.seat);
  const eliminated = isPlayerEliminated(player);
  const elimReason = getEliminationReason(player);
  const maxCmd = getMaxCommanderDamage(player);
  const deltaEntry = lcUiState.deltas[player.id];
  const deltaAmt = deltaEntry ? deltaEntry.amount : 0;
  const isBattery = lc.batterySaver;

  const tileBg = isBattery
    ? (eliminated ? '#111010' : accent.darkBg)
    : (eliminated ? '#DED7CB' : accent.bg);
  const artUrls = !isBattery && !eliminated
    ? [player.commanderArt, player.partnerArt].filter(Boolean)
    : [];
  const hasArt = artUrls.length > 0;
  const cmdLabel = getPlayerCommanderLabel(player);
  const textColor = (isBattery || hasArt) ? '#FCF8F0' : '#4E3626';
  const mutedColor = hasArt ? '#F7EBD0' : (isBattery ? '#B5AC9B' : '#745A46');

  const isConceded = elimReason === 'conceded';
  const elimLabel = isConceded
    ? tr(`Concedeu (${player.life} vida)`, `Conceded (${player.life} life)`)
    : (elimReason === 'cmd'
      ? tr('21+ Dano Cmd', '21+ Cmd Dmg')
      : (elimReason === 'poison'
        ? tr('10+ Veneno', '10+ Poison')
        : (elimReason === 'manual' ? tr('Derrotado (K.O.)', 'Defeated (K.O.)') : tr('0 de Vida', '0 Life'))));

  const emblemsHtml = [
    player.ignoreElimination && getLethalCondition(player) && !eliminated
      ? `<span class="px-1.5 py-0.5 rounded-md text-xs font-black bg-[#FCF8F0] text-[#4E3626] border border-[#4E3626] inline-flex items-center gap-1" title="${esc(tr('Imune à derrota (efeito de carta)', 'Cannot lose the game (card effect)'))}">${lcIcon('shield', 12)}<span>${esc(tr('Vivo', 'Alive'))}</span></span>`
      : '',
    lc.monarchId === player.id ? `<span class="px-1.5 py-0.5 rounded-md text-xs font-black bg-[#F1D27A] text-[#4E3626] border border-[#4E3626] inline-flex items-center justify-center" title="${esc(tr('O Monarca', 'The Monarch'))}">${lcIcon('crown', 12)}</span>` : '',
    lc.initiativeId === player.id ? `<span class="px-1.5 py-0.5 rounded-md text-xs font-black bg-[#E2A64B] text-[#4E3626] border border-[#4E3626] inline-flex items-center justify-center" title="${esc(tr('A Iniciativa', 'The Initiative'))}">${lcIcon('initiative', 12)}</span>` : '',
    player.cityBlessing ? `<span class="px-1.5 py-0.5 rounded-md text-xs font-black bg-[#C8CF7A] text-[#263117] border border-[#4E3626] inline-flex items-center justify-center" title="${esc(tr('Bênção da Cidade', "City's Blessing"))}">${lcIcon('temple', 12)}</span>` : '',
    player.ringLevel > 0 ? `<span class="px-1.5 py-0.5 rounded-md text-xs font-black bg-[#FCF8F0] text-[#4E3626] border border-[#4E3626] inline-flex items-center gap-0.5" title="${esc(tr('O Anel', 'The Ring'))}">${lcIcon('ring', 12)}<span>${player.ringLevel}</span></span>` : ''
  ].filter(Boolean).join('');

  const isRouletteSpot = Boolean(lcUiState.rouletteActive && lcUiState.rouletteSeat === player.seat);
  const isRouletteWinner = Boolean(!lcUiState.rouletteActive && lcUiState.rouletteWinnerSeat === player.seat);

  return `
    <div class="lc-quadrant ${spanClass} ${isActive && !eliminated ? 'lc-active-seat' : ''} ${hasArt ? 'lc-has-art' : ''} ${isRouletteSpot ? 'lc-roulette-highlight' : ''} ${isRouletteWinner ? 'lc-roulette-winner' : ''}"
      style="background:${tileBg};color:${textColor};">
      <div class="lc-inner ${rotClass} p-2.5 sm:p-3">
        ${hasArt ? `
          <div class="lc-art-layer" aria-hidden="true">
            ${artUrls.map(u => `<div class="lc-art-slice" style="background-image:url('${esc(u)}');"></div>`).join('')}
          </div>
          <div class="lc-art-scrim" aria-hidden="true"></div>
        ` : ''}
        <!-- Top Utility Row: +30% enlarged tabletop touch targets across 1v1, 3P & 4P -->
        <div class="flex items-center justify-between gap-2 z-20 relative ${rotClass === 'lc-rot-90' || rotClass === 'lc-rot-neg90' ? 'lc-rot-safe' : 'px-1'}">
          <div class="flex items-center gap-1.5 flex-wrap">
            ${lc.commanderDamageEnabled ? `
              <button type="button" data-lc-open-sheet="${esc(player.id)}"
                class="lc-util-btn px-3.5 sm:px-4 rounded-xl text-base sm:text-lg font-black inline-flex items-center gap-1.5 cursor-pointer border-2 border-[#4E3626] shadow-[2px_2px_0_#4E3626] active:scale-95 transition ${maxCmd >= 21 ? 'bg-[#D7653A] text-[#FCF8F0]' : (maxCmd >= 14 ? 'bg-[#F1D27A] text-[#4E3626]' : (isBattery ? 'bg-[#26221D] text-[#F1D27A]' : 'bg-[#FCF8F0]/95 text-[#4E3626]'))}"
                aria-label="${esc(tr(`Dano de comandante em ${player.name}`, `Commander damage on ${player.name}`))}">
                ${lcIcon('cmd', 22)}
                <span class="tabular-nums">${maxCmd}</span>
              </button>
            ` : ''}
            ${lc.poisonEnabled ? `
              <button type="button" data-lc-open-sheet="${esc(player.id)}"
                class="lc-util-btn px-3.5 sm:px-4 rounded-xl text-base sm:text-lg font-black inline-flex items-center gap-1.5 cursor-pointer border-2 border-[#4E3626] shadow-[2px_2px_0_#4E3626] active:scale-95 transition ${player.poison >= 10 ? 'bg-[#D7653A] text-[#FCF8F0]' : (isBattery ? 'bg-[#26221D] text-[#C8CF7A]' : 'bg-[#FCF8F0]/95 text-[#4E3626]')}">
                ${lcIcon('poison', 22)}
                <span class="tabular-nums">${player.poison}</span>
              </button>
            ` : ''}
            ${emblemsHtml}
          </div>

          <div class="flex items-center gap-1.5 shrink-0">
            ${isActive && !eliminated ? `
              <button type="button" data-lc-toggle-concede="${esc(player.id)}"
                title="${esc(tr('Eu concedo — sair da partida sem ser derrotado', 'I concede — leave the game without being defeated'))}"
                aria-label="${esc(tr(`Eu concedo (${player.name})`, `I concede (${player.name})`))}"
                class="lc-util-btn px-3 sm:px-3.5 rounded-xl text-sm sm:text-base font-black cursor-pointer border-2 border-[#4E3626]/80 shadow-[2px_2px_0_#4E3626] active:scale-95 transition ${isBattery ? 'bg-[#26221D] text-[#F29880]' : 'bg-[#FCF8F0]/90 text-[#D7653A]'} hover:bg-[#D7653A] hover:text-[#FCF8F0] inline-flex items-center justify-center gap-1">
                ${lcIcon('flag', 21)}
              </button>
              <button type="button" data-lc-pass-turn="1"
                class="lc-util-btn px-4 sm:px-5 rounded-xl text-sm sm:text-base font-black cursor-pointer border-2 border-[#4E3626] bg-[#F1D27A] text-[#4E3626] shadow-[2px_2px_0_#4E3626] active:scale-95 transition inline-flex items-center gap-1.5">
                <span>${lc.turnTimerEnabled ? formatClockSeconds(lc.turnElapsedSec) : `T${lc.turnNumber}`}</span>
                <span class="inline-flex items-center gap-1">${esc(tr('Passar', 'Pass'))}${lcIcon('arrowRight', 20)}</span>
              </button>
            ` : (!eliminated ? `
              <button type="button" data-lc-toggle-concede="${esc(player.id)}"
                title="${esc(tr('Eu concedo — sair da partida sem ser derrotado', 'I concede — leave the game without being defeated'))}"
                class="lc-util-btn px-3 sm:px-3.5 rounded-xl text-sm sm:text-base font-black cursor-pointer border-2 border-[#4E3626]/75 shadow-[2px_2px_0_#4E3626] active:scale-95 transition ${isBattery ? 'bg-[#26221D] text-[#F29880]' : 'bg-[#FCF8F0]/90 text-[#D7653A]'} hover:bg-[#D7653A] hover:text-[#FCF8F0] inline-flex items-center gap-1.5">
                ${lcIcon('flag', 20)}
                <span class="hidden sm:inline">${esc(tr('Conceder', 'Concede'))}</span>
              </button>
              <button type="button" data-lc-toggle-ko="${esc(player.id)}"
                title="${esc(tr('Marcar jogador como Derrotado (K.O.)', 'Mark player as Defeated (K.O.)'))}"
                class="lc-util-btn px-3.5 sm:px-4 rounded-xl text-sm sm:text-base font-black cursor-pointer border-2 border-[#4E3626]/75 shadow-[2px_2px_0_#4E3626] active:scale-95 transition ${isBattery ? 'bg-[#26221D] text-[#B5AC9B]' : 'bg-[#FCF8F0]/90 text-[#4E3626]'} hover:bg-[#D7653A] hover:text-[#FCF8F0]">
                K.O.
              </button>
            ` : '')}
          </div>
        </div>

        <!-- Center Tap Area: Left (-1 / hold -10 / -5) | Giant Life + Name | Right (+1 / hold +10 / +5) -->
        <div class="flex-1 grid grid-cols-3 items-center relative my-1">
          <!-- Left Minus Half -->
          <div class="h-full flex flex-col items-start justify-center gap-2 z-10">
            <button type="button" data-lc-life-player="${esc(player.id)}" data-lc-life-delta="-1"
              class="w-full flex-1 flex items-center justify-start pl-1 cursor-pointer bg-transparent border-0 select-none"
              aria-label="${esc(tr(`Tirar 1 de vida de ${player.name} (segure para -10)`, `Subtract 1 life from ${player.name} (hold for -10)`))}">
              <span class="lc-life-circle rounded-full border-2 border-[#4E3626] flex items-center justify-center font-black shadow-[3px_3px_0_#4E3626] active:scale-90 transition ${isBattery ? 'bg-[#26221D] text-[#F6F0E4]' : 'bg-[#FCF8F0]/95 text-[#4E3626]'}">−</span>
            </button>
            <button type="button" data-lc-life-player="${esc(player.id)}" data-lc-life-delta="-5"
              class="lc-life-five px-4 rounded-xl text-base sm:text-lg font-black border-2 border-[#4E3626]/75 shadow-[2px_2px_0_#4E3626] active:scale-95 transition cursor-pointer ${isBattery ? 'bg-[#26221D] text-[#B5AC9B]' : 'bg-[#FCF8F0]/90 text-[#4E3626]'}">
              −5
            </button>
          </div>

          <!-- Center Life Number + Name -->
          <div class="flex flex-col items-center justify-center text-center relative z-10 pointer-events-none">
            ${deltaAmt !== 0 ? `
              <span class="mb-0.5 px-2.5 py-0.5 rounded-full text-sm font-black border-2 border-[#4E3626] tabular-nums ${deltaAmt > 0 ? 'bg-[#C8CF7A] text-[#263117]' : 'bg-[#D7653A] text-[#FCF8F0]'}">
                ${deltaAmt > 0 ? `+${deltaAmt}` : deltaAmt}
              </span>
            ` : ''}
            <span class="lc-life-num" style="color:${player.life <= 0 ? '#D7653A' : textColor};">
              ${player.life}
            </span>
            <button type="button" data-lc-open-sheet="${esc(player.id)}"
              class="pointer-events-auto mt-1 px-2.5 py-1 rounded-lg text-xs sm:text-sm font-black inline-flex items-center gap-1 max-w-full cursor-pointer hover:underline ${hasArt ? 'bg-[#1D1510]/65 border border-[#FCF8F0]/30' : ''}"
              style="color:${mutedColor};">
              <span class="px-1 rounded text-xs font-black" style="background:${accent.badge};color:${accent.badgeText};font-size:10px;">${orderPos}º</span>
              ${isMe ? `<span class="px-1.5 py-0.2 rounded font-black inline-flex items-center gap-0.5 border border-[#4E3626] ${isBattery || hasArt ? 'bg-[#F1D27A] text-[#4E3626]' : 'bg-[#4E3626] text-[#F1D27A]'}" style="font-size:10px;">${lcIcon('user', 10)}<span>${esc(tr('Você', 'You'))}</span></span>` : ''}
              ${isStarter ? lcIcon('crown', 13) : ''}
              <span class="truncate max-w-[110px]">${esc(player.name)}</span>
            </button>
            <button type="button" data-lc-open-sheet="${esc(player.id)}"
              class="pointer-events-auto mt-0.5 px-2.5 py-1 rounded-lg font-bold inline-flex items-center gap-1 max-w-[180px] cursor-pointer ${cmdLabel ? (hasArt ? 'bg-[#1D1510]/70 text-[#F1D27A] border border-[#F1D27A]/40' : 'bg-[#FCF8F0]/85 text-[#4E3626] border border-[#4E3626]/40') : 'opacity-70 hover:opacity-100'}"
              style="font-size:11px;${!cmdLabel ? `color:${mutedColor};` : ''}"
              title="${esc(cmdLabel ? cmdLabel : tr('Definir comandante e arte da carta', 'Set commander & card art'))}">
              ${lcIcon('card', 12)}
              <span class="truncate">${esc(cmdLabel || tr('+ Comandante', '+ Commander'))}</span>
            </button>
          </div>

          <!-- Right Plus Half -->
          <div class="h-full flex flex-col items-end justify-center gap-2 z-10">
            <button type="button" data-lc-life-player="${esc(player.id)}" data-lc-life-delta="1"
              class="w-full flex-1 flex items-center justify-end pr-1 cursor-pointer bg-transparent border-0 select-none"
              aria-label="${esc(tr(`Somar 1 de vida em ${player.name} (segure para +10)`, `Add 1 life to ${player.name} (hold for +10)`))}">
              <span class="lc-life-circle rounded-full border-2 border-[#4E3626] flex items-center justify-center font-black shadow-[3px_3px_0_#4E3626] active:scale-90 transition ${isBattery ? 'bg-[#26221D] text-[#C8CF7A]' : 'bg-[#FCF8F0]/95 text-[#4E3626]'}">+</span>
            </button>
            <button type="button" data-lc-life-player="${esc(player.id)}" data-lc-life-delta="5"
              class="lc-life-five px-4 rounded-xl text-base sm:text-lg font-black border-2 border-[#4E3626]/75 shadow-[2px_2px_0_#4E3626] active:scale-95 transition cursor-pointer ${isBattery ? 'bg-[#26221D] text-[#B5AC9B]' : 'bg-[#FCF8F0]/90 text-[#4E3626]'}">
              +5
            </button>
          </div>
        </div>

        <!-- Subtle bottom spacer so rotated edge stays balanced -->
        <div class="h-1"></div>

        <!-- Starting Player Roulette Winner Spotlight Banner (oriented to THIS player!) -->
        ${isRouletteWinner && !eliminated ? `
          <div class="absolute inset-0 z-30 pointer-events-none flex items-center justify-center p-3">
            <div class="px-4 py-2.5 rounded-2xl bg-[#F1D27A] text-[#4E3626] border-2 border-[#4E3626] shadow-[4px_4px_0_#4E3626] text-center lc-roulette-badge">
              <div class="text-sm sm:text-base font-black tracking-wide inline-flex items-center justify-center gap-1.5">
                ${lcIcon('crown', 18)}
                <span>${esc(tr('COMEÇA JOGANDO!', 'GOES FIRST!'))}</span>
              </div>
              <div class="text-xs font-extrabold opacity-90 mt-0.5">${esc(player.name)}</div>
            </div>
          </div>
        ` : ''}

        <!-- Defeated / K.O. or Conceded Stamp Overlay -->
        ${eliminated ? `
          <div class="absolute inset-0 z-30 flex flex-col items-center justify-center gap-2 p-3 text-center"
            style="background:${isBattery ? 'rgba(10,10,10,0.82)' : 'rgba(78,54,38,0.72)'};backdrop-filter:blur(2px);">
            <div class="px-3.5 py-1.5 rounded-xl bg-[#D7653A] text-[#FCF8F0] border-2 border-[#FCF8F0] shadow-[4px_4px_0_#241610] -rotate-3">
              <div class="text-base sm:text-lg font-black tracking-wide leading-none inline-flex items-center justify-center gap-1.5">
                ${isConceded ? lcIcon('flag', 16) : lcIcon('skull', 16)}
                <span>${esc(isConceded ? tr('CONCEDEU', 'CONCEDED') : tr('DERROTADO · K.O.', 'DEFEATED · K.O.'))}</span>
              </div>
              <div class="text-xs font-bold opacity-95 mt-0.5">${esc(player.name)} · ${esc(elimLabel)}</div>
            </div>
            ${isConceded ? `
              <button type="button" data-lc-toggle-concede="${esc(player.id)}"
                class="nb-btn px-3 py-1 text-xs bg-[#FCF8F0] text-[#4E3626] inline-flex items-center gap-1">
                ${lcIcon('reset', 13)}<span>${esc(tr('Desfazer concessão', 'Undo concede'))}</span>
              </button>
            ` : `
              <button type="button" data-lc-toggle-ko="${esc(player.id)}"
                class="nb-btn px-3 py-1 text-xs bg-[#FCF8F0] text-[#4E3626] inline-flex items-center gap-1">
                ${lcIcon('reset', 13)}<span>${esc(tr('Reviver', 'Revive'))}</span>
              </button>
            `}
          </div>
        ` : ''}
      </div>
    </div>
  `;
}

function lcRenderPlayerSheet(lc, slots = []) {
  const pid = lcUiState.activePlayerSheetId;
  if (!pid) return '';
  const player = lc.players.find(p => p.id === pid);
  if (!player) return '';
  const accent = LC_SEAT_ACCENTS[player.seat % LC_SEAT_ACCENTS.length];
  const eliminated = isPlayerEliminated(player);
  const isStarter = lc.startingPlayerIndex === player.seat;
  const isMe = lc.mySeatIndex === player.seat;
  const opponents = lc.players.filter(o => o.id !== player.id);
  const cmdRows = opponents.concat([player]);

  const slot = slots.find(s => s && s.player && s.player.id === player.id);
  const rotClass = slot ? slot.rotClass : '';
  const sheetRotClass = rotClass === 'lc-rot-90'
    ? 'lc-sheet-rot-90'
    : (rotClass === 'lc-rot-neg90'
      ? 'lc-sheet-rot-neg90'
      : (rotClass === 'lc-rot-180' ? 'lc-sheet-rot-180' : ''));

  const cmdDamageSectionHtml = lc.commanderDamageEnabled ? `
    <div class="space-y-2">
      <div class="flex items-center justify-between gap-2 flex-wrap">
        <span class="text-xs font-black uppercase tracking-wide inline-flex items-center gap-1.5">${lcIcon('cmd', 15)}<span>${esc(tr('Dano de Comandante Individual', 'Individual Commander Damage'))}</span></span>
        <button type="button" data-lc-toggle-flag="syncCmdToLife"
          class="px-2.5 py-1 rounded-lg text-xs font-extrabold border-[1.5px] border-[#4E3626] cursor-pointer inline-flex items-center gap-1 ${lc.syncCmdToLife ? 'bg-[#C8CF7A] text-[#263117]' : 'bg-[#FCF8F0] text-muted'}">
          ${lc.syncCmdToLife ? `${lcIcon('check', 13)}<span>${esc(tr('Desconta vida', 'Links to life'))}</span>` : esc(tr('Só marcador', 'Tracker only'))}
        </button>
      </div>
      <div class="space-y-2">
        ${cmdRows.map(src => {
          const isSelf = src.id === player.id;
          const sAcc = LC_SEAT_ACCENTS[src.seat % LC_SEAT_ACCENTS.length];
          const dmg = getCommanderDamageFrom(player, src.id);
          const pct = Math.min(100, Math.round((dmg / 21) * 100));
          const lethal = dmg >= 21;
          const warn = dmg >= 14 && dmg < 21;
          const barCol = lethal ? '#D7653A' : (warn ? '#E2A64B' : '#4A5530');
          return `
            <div class="rounded-xl p-2.5 bg-[#F3ECE0] border-[1.5px] border-[#4E3626] ${isSelf ? 'opacity-85' : ''}">
              <div class="flex items-center justify-between gap-2">
                <div class="min-w-0 flex items-center gap-1.5">
                  <span class="w-3 h-3 rounded-full border border-[#4E3626] shrink-0" style="background:${sAcc.dot}"></span>
                  <span class="text-xs sm:text-sm font-extrabold truncate">${esc(isSelf ? tr(`${src.name} (Próprio)`, `${src.name} (Self)`) : src.name)}</span>
                </div>
                <div class="inline-flex items-center gap-1.5 shrink-0">
                  <button type="button" data-lc-cmd-target="${esc(player.id)}" data-lc-cmd-source="${esc(src.id)}" data-lc-cmd-delta="-1" class="nb-btn px-4 py-2.5 min-h-[50px] text-base font-black">−1</button>
                  <span class="min-w-[60px] text-center text-base font-black tabular-nums px-2.5 py-2 rounded-lg border-2 border-[#4E3626] ${lethal ? 'bg-[#D7653A] text-[#FCF8F0]' : (warn ? 'bg-[#F1D27A]' : 'bg-[#FCF8F0]')}">${dmg}/21</span>
                  <button type="button" data-lc-cmd-target="${esc(player.id)}" data-lc-cmd-source="${esc(src.id)}" data-lc-cmd-delta="1" class="nb-btn nb-btn-yellow px-4 py-2.5 min-h-[50px] text-base font-black">+1</button>
                  <button type="button" data-lc-cmd-target="${esc(player.id)}" data-lc-cmd-source="${esc(src.id)}" data-lc-cmd-delta="5" class="nb-btn px-3.5 py-2.5 min-h-[50px] text-base font-black">+5</button>
                </div>
              </div>
              <div class="mt-1.5 h-1.5 rounded-full bg-[#FCF8F0] overflow-hidden border border-[#4E3626]/30">
                <div class="h-full" style="width:${pct}%;background:${barCol};"></div>
              </div>
            </div>
          `;
        }).join('')}
      </div>
    </div>
  ` : '';

  const poisonSectionHtml = lc.poisonEnabled ? `
    <div class="nb-subtle p-3 flex items-center justify-between gap-2">
      <div>
        <div class="text-xs sm:text-sm font-black inline-flex items-center gap-1.5">${lcIcon('poison', 15)}<span>${esc(tr('Marcadores de Veneno', 'Poison Counters'))}</span></div>
        <div class="text-xs text-muted font-medium">${esc(tr('10+ veneno = Derrotado (K.O.)', '10+ poison = Defeated (K.O.)'))}</div>
      </div>
      <div class="inline-flex items-center gap-1.5">
        <button type="button" data-lc-poison-player="${esc(player.id)}" data-lc-poison-delta="-1" class="nb-btn px-4 py-2.5 min-h-[50px] text-base font-black">−1</button>
        <span class="min-w-[60px] text-center text-base font-black tabular-nums px-2.5 py-2 rounded-lg border-2 border-[#4E3626] ${player.poison >= 10 ? 'bg-[#D7653A] text-[#FCF8F0]' : 'bg-[#FCF8F0]'}">${player.poison}/10</span>
        <button type="button" data-lc-poison-player="${esc(player.id)}" data-lc-poison-delta="1" class="nb-btn nb-btn-yellow px-4 py-2.5 min-h-[50px] text-base font-black">+1</button>
      </div>
    </div>
  ` : '';

  return `
    <div id="lc-player-sheet-backdrop" data-scroll-key="lc-sheet-bg-${esc(player.id)}" class="lc-sheet-backdrop bg-[#241610]/70">
      <div id="lc-player-sheet-card" data-scroll-key="lc-sheet-${esc(player.id)}" class="nb-card w-full max-w-md max-h-[90dvh] overflow-y-auto scroll-thin p-4 sm:p-5 space-y-4 ${sheetRotClass}" data-lc-sheet-rot="${esc(rotClass || '0')}">
        <div class="flex items-center justify-between gap-2 pb-2.5 border-b-2 border-[#4E3626]">
          <div class="flex items-center gap-2 min-w-0">
            <span class="w-4 h-4 rounded-full border-2 border-[#4E3626] shrink-0" style="background:${accent.dot}"></span>
            <span class="text-base font-black truncate">${esc(player.name)}</span>
            <span class="px-2.5 py-0.5 rounded-md text-xs font-black bg-[#F1D27A] border border-[#4E3626] tabular-nums inline-flex items-center gap-1">${player.life} ${lcIcon('heart', 12)}</span>
          </div>
          <button type="button" id="btn-lc-close-sheet" class="nb-btn px-3.5 py-2 min-h-[48px] text-base inline-flex items-center justify-center" aria-label="${esc(tr('Fechar', 'Close'))}">${lcIcon('close', 20)}</button>
        </div>

        <!-- Commander Damage & Poison right at the top for fast tabletop tapping -->
        ${cmdDamageSectionHtml}
        ${poisonSectionHtml}

        <!-- Rename + Quick Actions (Starter & Manual K.O.) -->
        <div class="space-y-2.5">
          ${(() => {
            const lcFriends = (!isMe && cloudState.user) ? getAcceptedFriends() : [];
            if (!lcFriends.length) return '';
            const matchedFriend = resolveFriendByUidOrName(player.friendUid, player.name);
            const matchedUid = matchedFriend ? matchedFriend.uid : '';
            const fDecks = matchedFriend ? getFriendDecksForFormat(matchedFriend.uid, state.format || 'commander') : [];
            return `
              <div class="nb-subtle p-2.5 space-y-2">
                <div class="text-[10px] font-black uppercase tracking-wider text-muted">${esc(tr('Vincular Amigo do Bilio (carrega decks & envia convite)', 'Link Bilio Friend (loads decks & sends invite)'))}</div>
                <div class="flex items-center gap-1 flex-wrap">
                  ${lcFriends.map(f => `
                    <button type="button" data-lc-pick-friend="${esc(player.id)}" data-friend-uid="${esc(f.uid)}"
                      class="nb-pill px-2 py-0.5 text-xs inline-flex items-center gap-1 ${matchedUid === f.uid ? 'nb-pill-active' : ''}">
                      ${f.photoURL ? `<img src="${esc(f.photoURL)}" alt="" referrerpolicy="no-referrer" class="w-3.5 h-3.5 rounded-full border border-[#4E3626] object-cover" />` : ''}
                      <span>${esc(f.displayName)}</span>
                    </button>
                  `).join('')}
                </div>
                ${matchedFriend ? `
                  <div class="pt-2 border-t border-[#DCCBAE] space-y-1.5">
                    <div class="text-[10px] font-black uppercase tracking-wider text-muted">
                      ${esc(tr(`Decks de ${matchedFriend.displayName} (${fDecks.length})`, `${matchedFriend.displayName}'s Decks (${fDecks.length})`))}
                    </div>
                    ${fDecks.length ? `
                      <div class="flex flex-wrap gap-1 max-h-36 overflow-y-auto scroll-thin pr-0.5">
                        ${fDecks.map(dk => {
                          const c1 = dk.commander || dk.name;
                          const c2 = dk.partner || '';
                          const isSelected = Boolean(
                            player.commander && (
                              player.commander.trim().toLowerCase() === c1.trim().toLowerCase()
                              || player.commander.trim().toLowerCase() === dk.name.trim().toLowerCase()
                            )
                          );
                          return `
                            <button type="button"
                              data-lc-pick-friend-deck="${esc(player.id)}"
                              data-friend-uid="${esc(matchedFriend.uid)}"
                              data-friend-cmd="${esc(c1)}"
                              data-friend-partner="${esc(c2)}"
                              data-friend-deck-name="${esc(dk.name)}"
                              class="nb-pill px-2 py-0.5 text-[11px] inline-flex items-center gap-1 ${isSelected ? 'nb-pill-active' : ''}">
                              <span>${esc(dk.name)}</span>
                              ${Array.isArray(dk.colors) && dk.colors.length ? renderManaIdentityHtml(dk.colors, { size: 'sm' }) : ''}
                            </button>
                          `;
                        }).join('')}
                      </div>
                    ` : `
                      <div class="text-[11px] font-semibold text-muted">${esc(tr('Nenhum deck compartilhado neste formato.', 'No shared decks in this format.'))}</div>
                    `}
                  </div>
                ` : ''}
              </div>
            `;
          })()}
          <div class="flex items-center gap-1.5">
            <input id="lc-sheet-name-input" data-lc-sheet-name="${esc(player.id)}" type="text" maxlength="24" value="${esc(player.name)}"
              placeholder="${esc(tr('Nome do jogador...', 'Player name...'))}"
              class="flex-1 px-2.5 py-1.5 text-xs font-extrabold bg-[#FCF8F0]" />
            <button type="button" data-lc-save-sheet-name="${esc(player.id)}" class="nb-btn nb-btn-yellow px-3 py-1.5 text-xs">${esc(tr('Salvar', 'Save'))}</button>
          </div>
          <div class="grid grid-cols-2 gap-2">
            <button type="button" data-lc-set-starter="${player.seat}"
              class="nb-btn ${isStarter ? 'nb-btn-yellow' : ''} py-1.5 px-2.5 text-xs inline-flex items-center justify-center gap-1.5">
              ${lcIcon('crown', 13)}<span>${esc(isStarter ? tr('1º Jogador Ativo', 'Starting Player') : tr('Definir 1º a Jogar', 'Set Starting Player'))}</span>
            </button>
            <button type="button" data-lc-toggle-ko="${esc(player.id)}"
              class="nb-btn ${eliminated ? 'nb-btn-green' : 'nb-btn-pink'} py-1.5 px-2.5 text-xs inline-flex items-center justify-center gap-1.5">
              ${eliminated ? `${lcIcon('reset', 13)}<span>${esc(tr('Reviver Jogador', 'Revive Player'))}</span>` : `${lcIcon('skull', 13)}<span>${esc(tr('Marcar K.O.', 'Mark K.O.'))}</span>`}
            </button>
          </div>
          <button type="button" data-lc-toggle-concede="${esc(player.id)}"
            class="nb-btn ${player.conceded ? 'nb-btn-pink' : ''} w-full py-1.5 px-3 text-xs inline-flex items-center justify-center gap-1.5">
            ${lcIcon('flag', 13)}
            <span>${esc(player.conceded ? tr('Concedeu (Desfazer concessão)', 'Conceded (Undo concede)') : tr('Eu concedo (Sair sem ser derrotado)', 'I concede (Leave without K.O.)'))}</span>
          </button>
          ${isMe ? `
            <div class="px-3 py-1.5 rounded-xl bg-[#F1D27A]/60 border-[1.5px] border-[#4E3626] text-xs font-black inline-flex items-center justify-center gap-1.5 w-full">
              ${lcIcon('user', 13)}<span>${esc(tr('Você está sentado nesta posição', 'You are seated here'))}</span>
            </div>
          ` : `
            <button type="button" data-lc-set-my-seat="${player.seat}"
              class="nb-btn w-full py-1.5 px-3 text-xs inline-flex items-center justify-center gap-1.5">
              ${lcIcon('user', 13)}<span>${esc(tr('Estou sentado aqui (Mover minha posição)', 'I am seated here (Move my seat)'))}</span>
            </button>
          `}
        </div>

        <!-- Commander / Card Art Picker (Scryfall + Bilio Decks -> Auto-fills Report!) -->
        ${(() => {
          const targetSlot = lcUiState.cmdSearchTarget === 'partner' ? 'partner' : 'commander';
          const userDecks = lcGetUserDeckChoices();
          const hasAnyCmd = Boolean(player.commander || player.partner);
          const suggestions = Array.isArray(lcUiState.cmdSuggestions) ? lcUiState.cmdSuggestions : [];
          return `
            <div class="nb-subtle p-3 space-y-2.5">
              <div class="flex items-center justify-between gap-2 flex-wrap">
                <span class="text-xs font-black uppercase tracking-wide inline-flex items-center gap-1.5">
                  ${lcIcon('card', 14)}
                  <span>${esc(tr('Comandante & Arte (Scryfall)', 'Commander & Art (Scryfall)'))}</span>
                </span>
                ${hasAnyCmd ? `
                  <div class="inline-flex items-center gap-1.5">
                    <button type="button" data-lc-open-art-picker="${esc(player.id)}" data-lc-art-slot="${esc(targetSlot)}"
                      class="px-2 py-0.5 rounded text-xs font-extrabold border border-[#4E3626] ${lcUiState.cmdArtPickerOpen ? 'bg-[#4E3626] text-[#F1D27A]' : 'bg-[#F1D27A] text-[#4E3626] hover:brightness-95'} cursor-pointer">
                      ${esc(lcUiState.cmdArtPickerOpen ? tr('Fechar artes', 'Close arts') : tr('Trocar arte', 'Change art'))}
                    </button>
                    <button type="button" data-lc-clear-cmd="${esc(player.id)}" data-lc-clear-slot="all"
                      class="px-2 py-0.5 rounded text-xs font-extrabold border border-[#4E3626]/60 bg-[#FCF8F0] hover:bg-[#D7653A] hover:text-[#FCF8F0] cursor-pointer">
                      ${esc(tr('Limpar', 'Clear'))}
                    </button>
                  </div>
                ` : ''}
              </div>

              ${hasAnyCmd ? `
                <div class="flex items-center gap-2 p-2 rounded-xl bg-[#FCF8F0] border border-[#4E3626]/50">
                  ${(player.commanderArt || player.partnerArt) ? `
                    <div class="w-14 h-10 rounded-lg overflow-hidden border border-[#4E3626] shrink-0 flex">
                      ${[player.commanderArt, player.partnerArt].filter(Boolean).map(u => `<div class="flex-1 h-full bg-cover bg-center" style="background-image:url('${esc(u)}');"></div>`).join('')}
                    </div>
                  ` : ''}
                  <div class="min-w-0 flex-1">
                    <div class="text-xs font-black truncate">${esc(player.commander || '—')}</div>
                    ${player.partner ? `<div class="text-xs font-bold text-muted truncate">// ${esc(player.partner)}</div>` : ''}
                    <div class="text-[10px] font-bold text-muted">${esc(tr('Será preenchido automaticamente no Reportar Partida', 'Auto-fills Match Report when the game ends'))}</div>
                  </div>
                </div>
              ` : ''}

              ${lcUiState.cmdArtPickerOpen && hasAnyCmd ? `
                <div class="p-2.5 rounded-xl bg-[#FCF8F0] border-2 border-[#4E3626] space-y-2">
                  <div class="flex items-center justify-between gap-2">
                    <span class="text-[11px] font-black uppercase tracking-wider">
                      ${esc(tr(`Escolher arte — ${lcUiState.cmdArtPickerSlot === 'partner' && player.partner ? player.partner : player.commander}`, `Choose art — ${lcUiState.cmdArtPickerSlot === 'partner' && player.partner ? player.partner : player.commander}`))}
                    </span>
                    <button type="button" data-lc-close-art-picker="1" class="px-1.5 py-0.5 rounded text-xs font-black border border-[#4E3626]/50 cursor-pointer">✕</button>
                  </div>
                  ${lcUiState.cmdArtPickerLoading ? `
                    <div class="py-4 text-center text-xs font-bold text-muted">${esc(tr('Carregando artes no Scryfall...', 'Loading printings from Scryfall...'))}</div>
                  ` : (lcUiState.cmdArtPickerError ? `
                    <div class="py-3 text-center text-xs font-bold text-[#D7653A]">${esc(lcUiState.cmdArtPickerError)}</div>
                  ` : (Array.isArray(lcUiState.cmdArtPickerPrints) && lcUiState.cmdArtPickerPrints.length ? `
                    <div class="grid grid-cols-3 gap-1.5 max-h-52 overflow-y-auto scroll-thin pr-0.5">
                      ${lcUiState.cmdArtPickerPrints.map((pr, idx) => {
                        const activeUrl = lcUiState.cmdArtPickerSlot === 'partner' ? player.partnerArt : player.commanderArt;
                        const isCur = Boolean(activeUrl && (activeUrl === pr.artCrop || activeUrl === pr.imageNormal));
                        return `
                          <button type="button" data-lc-pick-cmd-art="${esc(player.id)}" data-lc-art-idx="${idx}"
                            class="text-left p-1 rounded-lg border-2 cursor-pointer transition ${isCur ? 'border-[#D7653A] bg-[#F1D27A]/40' : 'border-[#4E3626]/30 hover:border-[#4E3626]'}">
                            <div class="w-full h-14 rounded overflow-hidden border border-[#4E3626]/40 bg-cover bg-center" style="background-image:url('${esc(pr.artCrop || pr.imageSmall)}');"></div>
                            <div class="text-[10px] font-black truncate mt-0.5">${esc(String(pr.set || '').toUpperCase())} #${esc(pr.collectorNumber || '')}</div>
                          </button>
                        `;
                      }).join('')}
                    </div>
                    ${lcUiState.cmdArtPickerNextPage ? `
                      <button type="button" data-lc-art-load-more="${esc(player.id)}" class="nb-btn nb-btn-yellow w-full py-1 text-[11px]">
                        ${esc(tr('Carregar mais artes', 'Load more printings'))}
                      </button>
                    ` : ''}
                  ` : `
                    <div class="py-3 text-center text-xs font-bold text-muted">${esc(tr('Nenhuma outra arte encontrada.', 'No other printings found.'))}</div>
                  `))}
                </div>
              ` : ''}

              <div class="grid grid-cols-2 gap-1.5">
                <button type="button" data-lc-cmd-slot="commander"
                  class="nb-pill py-1 px-2 text-xs ${targetSlot === 'commander' ? 'nb-pill-active' : ''}">
                  ${esc(tr('1º Comandante', 'Main Commander'))}
                </button>
                <button type="button" data-lc-cmd-slot="partner"
                  class="nb-pill py-1 px-2 text-xs ${targetSlot === 'partner' ? 'nb-pill-active' : ''}">
                  ${esc(tr('+ Partner / Fundo', '+ Partner / Background'))}
                </button>
              </div>

              <div class="flex items-center gap-1.5">
                <input id="lc-cmd-search-input" data-lc-cmd-player="${esc(player.id)}" type="text" maxlength="80"
                  value="${esc(lcUiState.cmdSearchQuery)}"
                  placeholder="${esc(targetSlot === 'partner' ? tr('Buscar Partner no Scryfall...', 'Search Partner on Scryfall...') : tr('Buscar comandante ou carta (ex.: Atraxa, Frodo)...', 'Search commander or card (e.g. Atraxa, Frodo)...'))}"
                  class="flex-1 px-2.5 py-1.5 text-xs font-bold bg-[#FCF8F0]" autocomplete="off" />
                <button type="button" id="btn-lc-cmd-apply" data-lc-cmd-player="${esc(player.id)}" ${lcUiState.cmdLoading ? 'disabled' : ''}
                  class="nb-btn nb-btn-yellow px-2.5 py-1.5 text-xs inline-flex items-center gap-1 shrink-0">
                  ${lcIcon('search', 12)}
                  <span>${esc(lcUiState.cmdLoading ? tr('...', '...') : tr('Definir', 'Set'))}</span>
                </button>
              </div>

              <div id="lc-cmd-suggestions-box" class="${suggestions.length ? 'space-y-1 max-h-36 overflow-y-auto scroll-thin' : 'hidden'}">
                ${suggestions.map(name => `
                  <button type="button" data-lc-pick-card="${esc(name)}" data-lc-cmd-player="${esc(player.id)}"
                    class="w-full text-left px-2.5 py-1.5 rounded-lg text-xs font-extrabold bg-[#FCF8F0] hover:bg-[#F1D27A] border border-[#4E3626]/40 cursor-pointer truncate">
                    ${esc(name)}
                  </button>
                `).join('')}
              </div>

              ${isMe && userDecks.length ? `
                <div class="space-y-1 pt-1 border-t border-[#DCCBAE]">
                  <div class="text-[10px] font-black uppercase tracking-wider text-muted">${esc(tr(`Atalho: Meus Decks do Bilio (${userDecks.length})`, `Quick Pick: My Bilio Decks (${userDecks.length})`))}</div>
                  <div class="flex flex-wrap gap-1 max-h-36 overflow-y-auto scroll-thin pr-0.5">
                    ${userDecks.map(dk => {
                      const colors = getDeckColorIdentity(dk);
                      const showC = !colors.length && isDeckKnownColorless(dk);
                      const manaHtml = (colors.length || showC) ? renderManaIdentityHtml(colors, { size: 'sm', showColorless: showC }) : '';
                      return `
                        <button type="button" data-lc-pick-deck="${esc(dk)}" data-lc-cmd-player="${esc(player.id)}"
                          class="nb-pill px-2 py-0.5 text-xs inline-flex items-center gap-1 ${player.deckKey === dk ? 'nb-pill-active' : ''}">
                          <span>${esc(deckDisplayName(dk))}</span>
                          ${manaHtml}
                        </button>
                      `;
                    }).join('')}
                  </div>
                </div>
              ` : ''}
            </div>
          `;
        })()}

        <!-- (Commander Damage & Poison moved to top of sheet for instant tabletop access) -->
      </div>
    </div>
  `;
}

function lcRenderHubDiceView(lc) {
  const res = lcUiState.lastToolResult;
  return `
    <div class="space-y-4">
      <div class="flex items-center justify-between">
        <button type="button" data-lc-hub-view="main" class="nb-btn px-2.5 py-1 text-xs inline-flex items-center gap-1">${lcIcon('arrowLeft', 13)}<span>${esc(tr('Voltar', 'Back'))}</span></button>
        <span class="text-sm font-black inline-flex items-center gap-1.5">${lcIcon('dice', 15)}<span>${esc(tr('Moeda, Dados & Sorteio', 'Coin, Dice & Random'))}</span></span>
        <span class="w-12"></span>
      </div>

      ${res ? `
        <div class="nb-card-sm p-4 bg-[#F1D27A] text-center space-y-1.5">
          <div class="text-xs font-black uppercase tracking-wider opacity-80">${esc(tr(res.labelPt, res.labelEn))}</div>
          <div class="text-3xl font-black tracking-tight">${esc(res.type === 'coin' ? tr(res.value, res.valueEn) : res.value)}</div>
          ${res.type === 'player' ? `
            <div class="text-xs font-extrabold inline-flex items-center justify-center gap-1">${lcIcon('crown', 13)}<span>${esc(tr('Já definido como 1º a jogar!', 'Set as starting player!'))}</span></div>
          ` : ''}
        </div>
      ` : ''}

      <!-- Top Row: Coin Toss + Random Player -->
      <div class="grid grid-cols-2 gap-3">
        <button type="button" id="btn-lc-flip-coin" class="nb-btn p-4 flex flex-col items-center gap-2">
          <span class="w-14 h-14 rounded-full bg-[#F1D27A] border-2 border-[#4E3626] flex items-center justify-center text-[#4E3626]">${lcIcon('coin', 28)}</span>
          <span class="text-xs font-black">${esc(tr('Cara ou Coroa', 'Coin Toss'))}</span>
        </button>
        <button type="button" id="btn-lc-random-player" class="nb-btn p-4 flex flex-col items-center gap-2">
          <span class="w-14 h-14 rounded-full bg-[#C8CF7A] border-2 border-[#4E3626] flex items-center justify-center text-[#4E3626]">${lcIcon('user', 28)}</span>
          <span class="text-xs font-black">${esc(tr('Jogador Aleatório', 'Random Player'))}</span>
        </button>
      </div>

      <!-- 6 Polyhedral Dice Grid: d4, d6, d8, d10, d12, d20 -->
      <div class="grid grid-cols-3 gap-2.5">
        ${[4, 6, 8, 10, 12, 20].map(s => `
          <button type="button" data-lc-roll-die="${s}" class="nb-btn p-3 flex flex-col items-center gap-1">
            ${lcDieSvg(s)}
            <span class="text-xs font-black">d${s}</span>
          </button>
        `).join('')}
      </div>
    </div>
  `;
}

function lcRenderHubTokensView(lc) {
  return `
    <div class="space-y-4">
      <div class="flex items-center justify-between">
        <button type="button" data-lc-hub-view="main" class="nb-btn px-2.5 py-1 text-xs inline-flex items-center gap-1">${lcIcon('arrowLeft', 13)}<span>${esc(tr('Voltar', 'Back'))}</span></button>
        <span class="text-sm font-black inline-flex items-center gap-1.5">${lcIcon('token', 15)}<span>${esc(tr('Emblemas & Tokens da Mesa', 'Table Tokens & Emblems'))}</span></span>
        <span class="w-12"></span>
      </div>

      <!-- 2x2 Medallions Grid (The Monarch, The Initiative, City's Blessing, The Ring) -->
      <div class="grid grid-cols-1 sm:grid-cols-2 gap-3">
        <!-- The Monarch -->
        <div class="nb-subtle p-3 space-y-2">
          <div class="flex items-center gap-2">
            <span class="w-10 h-10 rounded-full bg-[#F1D27A] border-2 border-[#4E3626] flex items-center justify-center text-[#4E3626] shrink-0">${lcIcon('crown', 20)}</span>
            <div>
              <div class="text-xs font-black">${esc(tr('O Monarca', 'The Monarch'))}</div>
              <div class="text-xs text-muted font-medium">${esc(tr('Exclusivo (1 jogador)', 'Exclusive (1 player)'))}</div>
            </div>
          </div>
          <div class="flex flex-wrap gap-1">
            ${lc.players.map(p => `
              <button type="button" data-lc-monarch="${esc(p.id)}"
                class="nb-pill px-2 py-1 text-xs ${lc.monarchId === p.id ? 'nb-pill-active' : ''}">${esc(p.name)}</button>
            `).join('')}
          </div>
        </div>

        <!-- The Initiative -->
        <div class="nb-subtle p-3 space-y-2">
          <div class="flex items-center gap-2">
            <span class="w-10 h-10 rounded-full bg-[#E2A64B] border-2 border-[#4E3626] flex items-center justify-center text-[#4E3626] shrink-0">${lcIcon('initiative', 20)}</span>
            <div>
              <div class="text-xs font-black">${esc(tr('A Iniciativa', 'The Initiative'))}</div>
              <div class="text-xs text-muted font-medium">${esc(tr('Exclusivo (1 jogador)', 'Exclusive (1 player)'))}</div>
            </div>
          </div>
          <div class="flex flex-wrap gap-1">
            ${lc.players.map(p => `
              <button type="button" data-lc-initiative="${esc(p.id)}"
                class="nb-pill px-2 py-1 text-xs ${lc.initiativeId === p.id ? 'nb-pill-active' : ''}">${esc(p.name)}</button>
            `).join('')}
          </div>
        </div>

        <!-- City's Blessing -->
        <div class="nb-subtle p-3 space-y-2">
          <div class="flex items-center gap-2">
            <span class="w-10 h-10 rounded-full bg-[#C8CF7A] border-2 border-[#4E3626] flex items-center justify-center text-[#263117] shrink-0">${lcIcon('temple', 20)}</span>
            <div>
              <div class="text-xs font-black">${esc(tr('Bênção da Cidade', "City's Blessing"))}</div>
              <div class="text-xs text-muted font-medium">${esc(tr('Ascend · por jogador', 'Ascend · per player'))}</div>
            </div>
          </div>
          <div class="flex flex-wrap gap-1">
            ${lc.players.map(p => `
              <button type="button" data-lc-city="${esc(p.id)}"
                class="nb-pill px-2 py-1 text-xs ${p.cityBlessing ? 'nb-pill-active' : ''}">${esc(p.name)}</button>
            `).join('')}
          </div>
        </div>

        <!-- The Ring -->
        <div class="nb-subtle p-3 space-y-2">
          <div class="flex items-center gap-2">
            <span class="w-10 h-10 rounded-full bg-[#FCF8F0] border-2 border-[#4E3626] flex items-center justify-center text-[#4E3626] shrink-0">${lcIcon('ring', 20)}</span>
            <div>
              <div class="text-xs font-black">${esc(tr('O Anel (Ring Tempts)', 'The Ring'))}</div>
              <div class="text-xs text-muted font-medium">${esc(tr('Toque para subir nível (0–4)', 'Tap to cycle level (0–4)'))}</div>
            </div>
          </div>
          <div class="flex flex-wrap gap-1">
            ${lc.players.map(p => `
              <button type="button" data-lc-ring="${esc(p.id)}"
                class="nb-pill px-2 py-1 text-xs ${p.ringLevel > 0 ? 'nb-pill-active' : ''}">${esc(p.name)} · Nv.${p.ringLevel}</button>
            `).join('')}
          </div>
        </div>
      </div>
    </div>
  `;
}

function lcRenderHubSetupView(lc) {
  const seatSlots = lcGetSeatSlots(lc);
  const slotLabels = lc.playerCount === 2
    ? [tr('Topo', 'Top'), tr('Base', 'Bottom')]
    : (lc.playerCount === 3
      ? [tr('Sup. Esq.', 'Top Left'), tr('Sup. Dir.', 'Top Right'), tr('Base', 'Bottom')]
      : [tr('Sup. Esq.', 'Top Left'), tr('Sup. Dir.', 'Top Right'), tr('Inf. Esq.', 'Bottom Left'), tr('Inf. Dir.', 'Bottom Right')]);

  return `
    <div class="space-y-4">
      <div class="flex items-center justify-between">
        <button type="button" data-lc-hub-view="main" class="nb-btn px-2.5 py-1 text-xs inline-flex items-center gap-1">${lcIcon('arrowLeft', 13)}<span>${esc(tr('Voltar', 'Back'))}</span></button>
        <span class="text-sm font-black inline-flex items-center gap-1.5">${lcIcon('gear', 15)}<span>${esc(tr('Configurar Mesa', 'Table Setup'))}</span></span>
        <span class="w-12"></span>
      </div>

      <!-- Players: 2P, 3P, 4P -->
      <div class="nb-subtle p-3 space-y-2">
        <div class="text-xs font-black uppercase tracking-wider text-muted">${esc(tr('Número de Jogadores', 'Number of Players'))}</div>
        <div class="grid grid-cols-3 gap-2">
          ${[2, 3, 4].map(cnt => `
            <button type="button" data-lc-set-count="${cnt}"
              class="nb-btn ${lc.playerCount === cnt ? 'nb-btn-yellow' : ''} py-2 text-xs">${cnt} ${esc(tr('Jogadores', 'Players'))}</button>
          `).join('')}
        </div>
      </div>

      <!-- Starting Life: 20, 30, 40 -->
      <div class="nb-subtle p-3 space-y-2">
        <div class="text-xs font-black uppercase tracking-wider text-muted">${esc(tr('Vida Inicial', 'Starting Life'))}</div>
        <div class="grid grid-cols-3 gap-2">
          ${[20, 30, 40].map(val => `
            <button type="button" data-lc-set-life="${val}"
              class="nb-btn ${lc.startingLife === val ? 'nb-btn-yellow' : ''} py-2 text-sm tabular-nums inline-flex items-center justify-center gap-1">${val} ${lcIcon('heart', 13)}</button>
          `).join('')}
        </div>
      </div>

      <!-- Interactive Tabletop Seat Map (Move "You" to any physical quadrant!) -->
      <div class="nb-subtle p-3 space-y-2">
        <div class="flex items-center justify-between gap-2">
          <span class="text-xs font-black uppercase tracking-wider text-muted inline-flex items-center gap-1">${lcIcon('user', 13)}<span>${esc(tr('Minha Posição na Mesa', 'My Table Seat'))}</span></span>
          <span class="text-xs font-semibold text-muted">${esc(tr('Toque onde você está', 'Tap your seat'))}</span>
        </div>
        <div class="grid ${lc.playerCount === 2 ? 'grid-cols-1' : 'grid-cols-2'} gap-2">
          ${seatSlots.map((slot, i) => {
            const p = slot.player;
            const isMe = lc.mySeatIndex === p.seat;
            const spanCls = slot.spanClass === 'lc-span-2' ? 'col-span-2' : '';
            return `
              <button type="button" data-lc-set-my-seat="${p.seat}"
                class="nb-btn ${isMe ? 'nb-btn-yellow' : ''} ${spanCls} p-2 text-left flex items-center justify-between gap-1.5">
                <span class="min-w-0">
                  <span class="block text-[10px] font-black uppercase tracking-wider opacity-75">${esc(slotLabels[i] || '')}</span>
                  <span class="block text-xs font-black truncate">${esc(p.name)}</span>
                </span>
                ${isMe ? `<span class="px-1.5 py-0.5 rounded bg-[#4E3626] text-[#F1D27A] text-[10px] font-black shrink-0 inline-flex items-center gap-0.5">${lcIcon('user', 10)}<span>${esc(tr('Você', 'You'))}</span></span>` : ''}
              </button>
            `;
          }).join('')}
        </div>
      </div>

      <!-- Starting Player -->
      <div class="nb-subtle p-3 space-y-2">
        <div class="flex items-center justify-between gap-2">
          <span class="text-xs font-black uppercase tracking-wider text-muted inline-flex items-center gap-1">${lcIcon('crown', 13)}<span>${esc(tr('Jogador Inicial', 'Starting Player'))}</span></span>
          <button type="button" id="btn-lc-random-player" class="nb-btn px-2.5 py-1 text-xs inline-flex items-center gap-1">${lcIcon('dice', 13)}<span>${esc(tr('Sortear', 'Roll'))}</span></button>
        </div>
        <div class="flex flex-wrap gap-1.5">
          ${lc.players.map((p, idx) => `
            <button type="button" data-lc-set-starter="${idx}"
              class="nb-pill px-2.5 py-1 text-xs ${idx === lc.startingPlayerIndex ? 'nb-pill-active' : ''}">${esc(p.name)}</button>
          `).join('')}
        </div>
      </div>

      <!-- Seat Orientation -->
      <div class="nb-subtle p-3 space-y-2">
        <div class="text-xs font-black uppercase tracking-wider text-muted inline-flex items-center gap-1">${lcIcon('layout', 13)}<span>${esc(tr('Orientação dos Cards na Mesa', 'Tabletop Card Orientation'))}</span></div>
        <div class="grid grid-cols-3 gap-2">
          <button type="button" data-lc-layout="tabletop" class="nb-btn ${lc.layoutMode === 'tabletop' ? 'nb-btn-yellow' : ''} py-1.5 px-1 text-xs">${esc(tr('4 Lados (±90°)', '4-Side (±90°)'))}</button>
          <button type="button" data-lc-layout="face2face" class="nb-btn ${lc.layoutMode === 'face2face' ? 'nb-btn-yellow' : ''} py-1.5 px-1 text-xs">${esc(tr('Frente (180°)', 'Facing (180°)'))}</button>
          <button type="button" data-lc-layout="flat" class="nb-btn ${lc.layoutMode === 'flat' ? 'nb-btn-yellow' : ''} py-1.5 px-1 text-xs">${esc(tr('Normal (0°)', 'Normal (0°)'))}</button>
        </div>
      </div>
    </div>
  `;
}

function lcRenderHubHistoryView(lc) {
  return `
    <div class="space-y-3">
      <div class="flex items-center justify-between">
        <button type="button" data-lc-hub-view="main" class="nb-btn px-2.5 py-1 text-xs inline-flex items-center gap-1">${lcIcon('arrowLeft', 13)}<span>${esc(tr('Voltar', 'Back'))}</span></button>
        <span class="text-sm font-black inline-flex items-center gap-1.5">${lcIcon('history', 15)}<span>${esc(tr('Histórico da Partida', 'Game History'))}</span></span>
        <span class="text-xs font-bold text-muted">${lc.historyLog.length}</span>
      </div>
      ${lc.historyLog.length ? `
        <div class="max-h-72 overflow-y-auto scroll-thin space-y-1.5 pr-1">
          ${lc.historyLog.map(item => `
            <div class="px-2.5 py-1.5 rounded-lg bg-[#F3ECE0] border border-[#4E3626]/40 flex items-center justify-between gap-2 text-xs">
              <span class="font-bold inline-flex items-center gap-1.5 min-w-0">${lcIcon(item.icon, 13)}<span class="truncate">${esc(tr(item.pt, item.en))}</span></span>
              <span class="text-xs font-mono text-muted shrink-0">T${item.turn} · ${esc(item.t)}</span>
            </div>
          `).join('')}
        </div>
      ` : `
        <div class="nb-subtle p-5 text-center text-xs font-semibold text-muted">
          ${esc(tr('Nenhum evento registrado nesta partida ainda.', 'No events logged in this match yet.'))}
        </div>
      `}
    </div>
  `;
}

function lcRenderCenterHubModal(lc) {
  if (!lcUiState.hubOpen) return '';
  const view = lcUiState.hubSubView;
  const activePlayer = lc.players[lc.activePlayerIndex] || lc.players[0];

  const renderToggleRow = (flag, iconName, label, extraHtml = '') => {
    const on = Boolean(lc[flag]);
    return `
      <div class="px-3 py-2.5 rounded-xl bg-[#F3ECE0] border-[1.5px] border-[#4E3626] flex items-center justify-between gap-2">
        <span class="text-xs font-extrabold inline-flex items-center gap-1.5">${lcIcon(iconName, 14)}<span>${label}</span></span>
        <div class="inline-flex items-center gap-2 shrink-0">
          ${extraHtml}
          <button type="button" data-lc-toggle-flag="${flag}" role="switch" aria-checked="${on ? 'true' : 'false'}"
            class="lc-switch cursor-pointer ${on ? 'lc-on' : ''}"></button>
        </div>
      </div>
    `;
  };

  let bodyHtml = '';
  if (view === 'dice') bodyHtml = lcRenderHubDiceView(lc);
  else if (view === 'tokens') bodyHtml = lcRenderHubTokensView(lc);
  else if (view === 'setup') bodyHtml = lcRenderHubSetupView(lc);
  else if (view === 'history') bodyHtml = lcRenderHubHistoryView(lc);
  else {
    bodyHtml = `
      <!-- 4 Top Icon Actions -->
      <div class="grid grid-cols-4 gap-2">
        <button type="button" data-lc-hub-view="setup" class="nb-btn p-2.5 flex flex-col items-center gap-1 text-center">
          <span class="w-10 h-10 rounded-full bg-[#F1D27A] border-2 border-[#4E3626] flex items-center justify-center text-[#4E3626]">${lcIcon('gear', 19)}</span>
          <span class="text-xs font-black leading-tight">${esc(tr('Mesa', 'Setup'))}</span>
        </button>
        <button type="button" data-lc-hub-view="tokens" class="nb-btn p-2.5 flex flex-col items-center gap-1 text-center">
          <span class="w-10 h-10 rounded-full bg-[#E2A64B] border-2 border-[#4E3626] flex items-center justify-center text-[#4E3626]">${lcIcon('token', 19)}</span>
          <span class="text-xs font-black leading-tight">${esc(tr('Tokens', 'Tokens'))}</span>
        </button>
        <button type="button" data-lc-hub-view="dice" class="nb-btn p-2.5 flex flex-col items-center gap-1 text-center">
          <span class="w-10 h-10 rounded-full bg-[#C8CF7A] border-2 border-[#4E3626] flex items-center justify-center text-[#263117]">${lcIcon('dice', 19)}</span>
          <span class="text-xs font-black leading-tight">${esc(tr('Dados', 'Dice'))}</span>
        </button>
        <button type="button" data-lc-hub-view="history" class="nb-btn p-2.5 flex flex-col items-center gap-1 text-center">
          <span class="w-10 h-10 rounded-full bg-[#FCF8F0] border-2 border-[#4E3626] flex items-center justify-center text-[#4E3626]">${lcIcon('history', 19)}</span>
          <span class="text-xs font-black leading-tight">${esc(tr('Log', 'History'))}</span>
        </button>
      </div>

      <!-- Quick Turn Control Strip -->
      <div class="nb-subtle p-3 flex items-center justify-between gap-2 flex-wrap">
        <div class="text-xs font-black">
          <span class="px-2 py-0.5 rounded-md badge-pop-purple mr-1.5">T${lc.turnNumber}</span>
          <span>${esc(tr(`Vez de ${activePlayer.name}`, `${activePlayer.name}'s turn`))}</span>
        </div>
        <div class="inline-flex items-center gap-1.5">
          <button type="button" id="btn-lc-undo-turn" ${lc.turnHistory.length ? '' : 'disabled'}
            aria-label="${esc(tr('Desfazer turno', 'Undo turn'))}"
            class="nb-btn px-2 py-1 text-xs inline-flex items-center justify-center ${lc.turnHistory.length ? '' : 'opacity-40 cursor-not-allowed'}">${lcIcon('undo', 13)}</button>
          <button type="button" data-lc-pass-turn="1" class="nb-btn nb-btn-yellow px-3 py-1 text-xs inline-flex items-center gap-1"><span>${esc(tr('Passar Turno', 'Pass Turn'))}</span>${lcIcon('arrowRight', 13)}</button>
        </div>
      </div>

      <!-- Game Settings -->
      <div class="space-y-2">
        <div class="text-xs font-black uppercase tracking-wider text-muted">${esc(tr('Configurações da Partida', 'Game Settings'))}</div>
        ${renderToggleRow('commanderDamageEnabled', 'cmd', esc(tr('Dano de Comandante', 'Commander Damage')))}
        <div class="grid grid-cols-2 gap-2">
          ${renderToggleRow('poisonEnabled', 'poison', esc(tr('Veneno', 'Poison')))}
          ${renderToggleRow('dayNightEnabled', lc.dayNightState === 'night' ? 'moon' : 'sun', esc(tr('Dia / Noite', 'Day / Night')))}
        </div>
      </div>

      <!-- Screen & Battery Settings -->
      <div class="space-y-2">
        <div class="text-xs font-black uppercase tracking-wider text-muted">${esc(tr('Tela & Bateria', 'Screen & Battery'))}</div>
        ${renderToggleRow('lockRotation', 'screenLock', esc(tr('Travar Rotação da Tela', 'Lock Screen Rotation')))}
        ${renderToggleRow('keepScreenAwake', 'screenAwake', esc(tr('Manter Tela Acesa', 'Keep Screen Awake')))}
        ${renderToggleRow('batterySaver', 'battery', esc(tr('Modo Economia de Bateria (OLED)', 'Battery Saving Mode (OLED)')))}
      </div>

      <!-- Global Timer -->
      <div class="space-y-2">
        <div class="flex items-center justify-between">
          <span class="text-xs font-black uppercase tracking-wider text-muted">${esc(tr('Cronômetros', 'Global Timer'))}</span>
          ${(lc.turnTimerEnabled || lc.gameTimerEnabled) ? `
            <button type="button" data-lc-toggle-flag="timersPaused" class="px-2 py-0.5 rounded-md text-xs font-black border border-[#4E3626] bg-[#FCF8F0] cursor-pointer inline-flex items-center gap-1">
              ${lc.timersPaused ? `${lcIcon('play', 11)}<span>${esc(tr('Retomar', 'Resume'))}</span>` : `${lcIcon('pause', 11)}<span>${esc(tr('Pausar', 'Pause'))}</span>`}
            </button>
          ` : ''}
        </div>
        ${renderToggleRow('turnTimerEnabled', 'stopwatch', esc(tr('Cronômetro de Turno', 'Turn Timers')),
          lc.turnTimerEnabled ? `<span class="text-xs font-mono font-black px-2 py-0.5 rounded bg-[#FCF8F0] border border-[#4E3626]">${formatClockSeconds(lc.turnElapsedSec)}</span>` : '')}
        ${renderToggleRow('gameTimerEnabled', 'hourglass', esc(tr('Tempo da Partida', 'Game Timer')),
          `<button type="button" id="btn-lc-cycle-game-mins" class="px-2 py-0.5 rounded-md text-xs font-black bg-[#FCF8F0] border border-[#4E3626] cursor-pointer">${esc(lcDurationLabel(lc.gameTimerMinutes))}</button>`)}
      </div>

      <!-- Footer Actions (Report to Bilio + Restart + Exit back to Bilio!) -->
      <div class="pt-2 border-t-2 border-[#4E3626]/20 space-y-2">
        <button type="button" id="btn-lc-finish-report" class="nb-btn nb-btn-green w-full py-2 text-xs inline-flex items-center justify-center gap-1.5">
          ${lcIcon('check', 14)}<span>${esc(tr('Finalizar & Reportar Partida no Bilio', 'Finish & Report Match in Bilio'))}</span>
        </button>
        <div class="grid grid-cols-2 gap-2">
          ${lcUiState.confirmReset ? `
            <button type="button" id="btn-lc-reset-confirm" class="nb-btn nb-btn-pink py-2 text-xs">${esc(tr('Confirmar Reset?', 'Confirm Reset?'))}</button>
          ` : `
            <button type="button" id="btn-lc-reset-ask" class="nb-btn py-2 text-xs inline-flex items-center justify-center gap-1.5">${lcIcon('reset', 13)}<span>${esc(tr('Reiniciar Jogo', 'Restart Game'))}</span></button>
          `}
          <button type="button" id="btn-lc-exit-app" class="nb-btn nb-btn-yellow py-2 text-xs inline-flex items-center justify-center gap-1.5">${lcIcon('arrowLeft', 13)}<span>${esc(tr('Sair para o Bilio', 'Back to Bilio'))}</span></button>
        </div>
      </div>
    `;
  }

  return `
    <div id="lc-hub-backdrop" data-scroll-key="lc-hub-bg-${esc(view)}" class="absolute inset-0 z-[85] bg-[#241610]/75 flex items-center justify-center p-3 sm:p-4 overflow-y-auto">
      <div id="lc-hub-card" data-scroll-key="lc-hub-${esc(view)}" class="nb-card w-full max-w-md max-h-[92dvh] overflow-y-auto scroll-thin p-4 sm:p-5 space-y-4">
        <div class="flex items-center justify-between gap-2 pb-2.5 border-b-2 border-[#4E3626]">
          <button type="button" id="btn-lc-exit-app" class="nb-btn nb-btn-yellow px-2.5 py-1 text-xs inline-flex items-center gap-1">
            ${lcIcon('arrowLeft', 13)}
            <span>Bilio</span>
          </button>
          <span class="text-sm font-black tracking-tight">${esc(tr('Hub da Mesa', 'Table Hub'))} · ${lc.playerCount}P (${lc.startingLife})</span>
          <button type="button" id="btn-lc-close-hub" class="nb-btn px-2 py-1 text-xs inline-flex items-center justify-center" aria-label="${esc(tr('Fechar Hub', 'Close Hub'))}">${lcIcon('close', 14)}</button>
        </div>
        ${bodyHtml}
      </div>
    </div>
  `;
}

function lcRenderLossConfirmModal(lc, slots = []) {
  const pid = lcUiState.pendingLossPlayerId;
  if (!pid) return '';
  const player = lc.players.find(p => p.id === pid);
  if (!player || isPlayerEliminated(player)) return '';
  const reason = lcUiState.pendingLossReason || getLethalCondition(player) || 'life';
  const reasonText = reason === 'cmd'
    ? tr('Atingiu 21+ de dano de comandante', 'Reached 21+ commander damage')
    : (reason === 'poison'
      ? tr('Atingiu 10+ marcadores de veneno', 'Reached 10+ poison counters')
      : tr(`Está com ${player.life} de vida`, `Reached ${player.life} life`));

  const slot = slots.find(s => s && s.player && s.player.id === player.id);
  const rotClass = slot ? slot.rotClass : '';
  const modalRotClass = rotClass === 'lc-rot-90'
    ? 'lc-modal-rot-90'
    : (rotClass === 'lc-rot-neg90'
      ? 'lc-modal-rot-neg90'
      : (rotClass === 'lc-rot-180' ? 'lc-modal-rot-180' : ''));

  return `
    <div id="lc-loss-backdrop" class="lc-loss-backdrop bg-[#241610]/75">
      <div class="nb-card w-full max-w-sm p-5 text-center space-y-4 ${modalRotClass}" data-lc-loss-rot="${esc(rotClass || '0')}">
        <div class="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-black bg-[#F1D27A] border-2 border-[#4E3626]">
          ${lcIcon('alert', 14)}
          <span>${esc(reasonText)}</span>
        </div>
        <div class="space-y-1.5">
          <h3 class="text-xl font-black leading-tight">${esc(tr(`${player.name}, você perdeu?`, `${player.name}, did you lose?`))}</h3>
          <p class="text-xs font-semibold text-muted leading-relaxed">
            ${esc(tr(
              'Confirme se o jogador foi derrotado ou continue vivo caso alguma carta impeça a derrota (ex.: Platinum Angel, Phyrexian Unlife).',
              'Confirm if the player was defeated, or stay alive if a card prevents losing the game (e.g. Platinum Angel, Phyrexian Unlife).'
            ))}
          </p>
        </div>
        <div class="grid grid-cols-1 gap-2 pt-1">
          <button type="button" id="btn-lc-confirm-loss" data-lc-confirm-loss="${esc(player.id)}" data-lc-confirm-reason="${esc(reason)}"
            class="nb-btn nb-btn-pink py-2.5 px-4 text-sm inline-flex items-center justify-center gap-1.5">
            ${lcIcon('skull', 15)}<span>${esc(tr('Sim, Derrotado (K.O.)', 'Yes, Defeated (K.O.)'))}</span>
          </button>
          <button type="button" id="btn-lc-decline-loss" data-lc-decline-loss="${esc(player.id)}"
            class="nb-btn nb-btn-green py-2.5 px-4 text-sm inline-flex items-center justify-center gap-1.5">
            ${lcIcon('shield', 15)}<span>${esc(tr('Não, continuo vivo', 'No, still alive'))}</span>
          </button>
        </div>
      </div>
    </div>
  `;
}

function lcRenderVictoryReportModal(lc) {
  const winner = getSoleSurvivor();
  if (!winner || lcUiState.victoryPromptDismissed || lcUiState.hubOpen || lcUiState.pendingLossPlayerId) return '';
  const concededCount = lc.players.filter(p => p.id !== winner.id && p.conceded).length;
  return `
    <div id="lc-victory-backdrop" class="absolute inset-0 z-[92] bg-[#241610]/75 flex items-center justify-center p-4">
      <div class="nb-card w-full max-w-sm p-5 text-center space-y-4">
        <div class="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-black bg-[#C8CF7A] text-[#263117] border-2 border-[#4E3626]">
          ${lcIcon('trophy', 14)}
          <span>${esc(tr('FIM DE PARTIDA', 'MATCH COMPLETE'))}</span>
        </div>
        <div class="space-y-1">
          <h3 class="text-2xl font-black leading-tight">${esc(tr(`Vitória de ${winner.name}!`, `${winner.name} wins!`))}</h3>
          <p class="text-xs font-semibold text-muted">
            ${esc(concededCount > 0
              ? tr(
                `Todos os outros jogadores foram derrotados ou concederam no Turno ${lc.turnNumber}. Deseja reportar esta partida agora no Bilio?`,
                `All other players were defeated or conceded on Turn ${lc.turnNumber}. Would you like to log this match in Bilio now?`
              )
              : tr(
                `Todos os outros jogadores foram derrotados no Turno ${lc.turnNumber}. Deseja reportar esta partida agora no Bilio?`,
                `All other players were defeated on Turn ${lc.turnNumber}. Would you like to log this match in Bilio now?`
              ))}
          </p>
        </div>
        <div class="flex items-center justify-center gap-2 text-xs font-black flex-wrap">
          <span class="px-2.5 py-1 rounded-lg bg-[#F3ECE0] border border-[#4E3626] tabular-nums">Turno ${lc.turnNumber}</span>
          <span class="px-2.5 py-1 rounded-lg bg-[#F3ECE0] border border-[#4E3626] tabular-nums">${lc.playerCount}P</span>
          <span class="px-2.5 py-1 rounded-lg bg-[#F1D27A] border border-[#4E3626] tabular-nums inline-flex items-center gap-1">${winner.life} ${lcIcon('heart', 12)}</span>
          ${concededCount > 0 ? `<span class="px-2.5 py-1 rounded-lg bg-[#D7653A] text-[#FCF8F0] border border-[#4E3626] tabular-nums inline-flex items-center gap-1">${lcIcon('flag', 11)}<span>${concededCount} ${esc(tr(concededCount === 1 ? 'concedeu' : 'concederam', 'conceded'))}</span></span>` : ''}
        </div>
        <div class="space-y-2 pt-1">
          <button type="button" id="btn-lc-finish-report" class="nb-btn nb-btn-green w-full py-2.5 px-4 text-sm inline-flex items-center justify-center gap-1.5">
            ${lcIcon('check', 15)}<span>${esc(tr('Reportar Partida no Bilio', 'Report Match in Bilio'))}</span>
          </button>
          <div class="grid grid-cols-2 gap-2">
            <button type="button" id="btn-lc-reset-confirm" class="nb-btn nb-btn-yellow py-2 text-xs inline-flex items-center justify-center gap-1">
              ${lcIcon('reset', 13)}<span>${esc(tr('Nova Partida', 'New Game'))}</span>
            </button>
            <button type="button" id="btn-lc-dismiss-victory" class="nb-btn py-2 text-xs">
              ${esc(tr('Continuar na mesa', 'Stay on table'))}
            </button>
          </div>
        </div>
      </div>
    </div>
  `;
}

export function renderLifeCounter() {
  const lc = getLifeCounterState();
  const slots = lcGetSeatSlots(lc);
  const gridClass = lc.playerCount === 2 ? 'lc-grid-2' : (lc.playerCount === 3 ? 'lc-grid-3' : 'lc-grid-4');
  const soleWinner = getSoleSurvivor();
  const counterCls = lc.lockRotation
    ? (lcUiState.counterRotateDeg === -90
      ? 'lc-counter-neg90'
      : (lcUiState.counterRotateDeg === 90
        ? 'lc-counter-90'
        : (lcUiState.counterRotateDeg === 180 ? 'lc-counter-180' : '')))
    : '';

  return `
    <div id="lc-fullscreen-root" class="lc-fullscreen ${gridClass} ${lc.batterySaver ? 'lc-battery' : ''} ${counterCls}">
      ${slots.map(slot => lcRenderQuadrant(slot, lc)).join('')}

      <!-- Center Seam Floating Status Pills (Day/Night left of Hub, Game Timer / Report right of Hub — zero badge overlap!) -->
      ${lc.dayNightEnabled ? `
        <button type="button" id="btn-lc-daynight"
          style="position:absolute;top:50%;left:calc(50% - 74px);transform:translate(-50%,-50%);z-index:74;"
          class="px-2.5 py-1 rounded-full text-xs font-black border-2 border-[#4E3626] shadow-[2px_2px_0_#4E3626] cursor-pointer inline-flex items-center gap-1 ${lc.dayNightState === 'night' ? 'bg-[#2B2738] text-[#F1D27A]' : 'bg-[#F1D27A] text-[#4E3626]'}">
          ${lc.dayNightState === 'night' ? `${lcIcon('moon', 13)}<span>${esc(tr('Noite', 'Night'))}</span>` : `${lcIcon('sun', 13)}<span>${esc(tr('Dia', 'Day'))}</span>`}
        </button>
      ` : ''}
      ${soleWinner && lcUiState.victoryPromptDismissed ? `
        <button type="button" id="btn-lc-reopen-victory"
          style="position:absolute;top:50%;left:calc(50% + 92px);transform:translate(-50%,-50%);z-index:74;"
          class="px-3 py-1 rounded-full text-xs font-black border-2 border-[#4E3626] shadow-[2px_2px_0_#4E3626] bg-[#C8CF7A] text-[#263117] cursor-pointer inline-flex items-center gap-1">
          ${lcIcon('trophy', 13)}<span>${esc(tr('Reportar', 'Report'))}</span>
        </button>
      ` : (lc.gameTimerEnabled ? `
        <button type="button" id="btn-lc-open-hub"
          style="position:absolute;top:50%;left:calc(50% + 78px);transform:translate(-50%,-50%);z-index:74;"
          class="px-2.5 py-1 rounded-full text-xs font-mono font-black border-2 border-[#4E3626] shadow-[2px_2px_0_#4E3626] cursor-pointer inline-flex items-center gap-1 ${lc.batterySaver ? 'bg-[#1B1917] text-[#F1D27A]' : 'bg-[#FCF8F0] text-[#4E3626]'}">
          ${lcIcon('hourglass', 13)}<span>${lcFormatGameTimerDisplay(lc)}</span>
        </button>
      ` : '')}

      <!-- Center Floating Bilio Hub Button -->
      <button type="button" id="btn-lc-open-hub" class="lc-center-hub-btn"
        aria-label="${esc(tr('Abrir Hub do Bilio e Menu da Mesa', 'Open Bilio Hub & Table Menu'))}">
        <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.8" stroke-linecap="round">
          <line x1="4" y1="7" x2="20" y2="7"/>
          <line x1="4" y1="12" x2="20" y2="12"/>
          <line x1="4" y1="17" x2="20" y2="17"/>
        </svg>
        <span style="font-size:10px;font-weight:900;line-height:1;margin-top:1px;">T${lc.turnNumber}</span>
      </button>

      ${lcRenderCenterHubModal(lc)}
      ${lcRenderPlayerSheet(lc, slots)}
      ${lcRenderLossConfirmModal(lc, slots)}
      ${lcRenderVictoryReportModal(lc)}
    </div>
  `;
}
