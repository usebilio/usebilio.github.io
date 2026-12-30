import { tr } from '../../../services/i18n.service.js';
import { getFriendByUid, resolveFriendByUidOrName } from '../../../services/cloud/friends.cloud.js';
import { showToast } from '../../ui/toast.js';
import { esc } from '../../../lib/utils/formatters.js';
import { getDeckCommanderInfo } from '../../../lib/decks/deck-style.service.js';
import { searchScryfallAutocomplete, fetchScryfallCardArt } from '../../../services/scryfall-autocomplete.service.js';
import { fetchCardPrintsFromScryfall } from '../../../services/scryfall-collection.service.js';
import {
  lcUiState,
  getLifeCounterState,
  setLifePlayerCount,
  setStartingLifeTotal,
  setLayoutMode,
  resetLifeGame,
  setMySeatIndex,
  setStartingPlayer,
  randomizeStartingPlayer,
  flipCoin,
  rollDie,
  renameLifePlayer,
  setLifePlayerFriend,
  setPlayerCommander,
  clearPlayerCommander,
  adjustPlayerLife,
  adjustPlayerPoison,
  adjustCommanderDamage,
  confirmPlayerDefeat,
  declinePlayerDefeat,
  toggleManualKO,
  togglePlayerConcede,
  setMonarchPlayer,
  setInitiativePlayer,
  toggleCityBlessing,
  cycleRingLevel,
  toggleSettingFlag,
  toggleDayNightState,
  cycleGameTimerMinutes,
  tickLifeTimers,
  passTurn,
  undoPassTurn,
  buildMatchDraftFromLifeCounter
} from './life-counter.service.js';

let lcTimerIntervalId = null;
let lcWakeLockSentinel = null;
let lcOrientationLocked = false;
let lcFullscreenRequested = false;
let lcLastTabActive = false;
let lcAnchorAngle = null;
let lcScreenListenersBound = false;
let lcCmdSearchTimer = null;
let lcCmdSearchSeq = 0;
let lcHoldListenersBound = false;
let lcHoldRenderFn = null;
let lcHoldDelayTimer = null;
let lcHoldRepeatTimer = null;
let lcHoldActivePid = null;
let lcHoldActiveSign = 0;
let lcSuppressClickUntil = 0;
let lcRouletteTimers = [];

function lcClearHoldTimers() {
  if (lcHoldDelayTimer) {
    clearTimeout(lcHoldDelayTimer);
    lcHoldDelayTimer = null;
  }
  if (lcHoldRepeatTimer) {
    clearInterval(lcHoldRepeatTimer);
    lcHoldRepeatTimer = null;
  }
  lcHoldActivePid = null;
  lcHoldActiveSign = 0;
}

function lcClearRouletteTimers() {
  lcRouletteTimers.forEach(id => clearTimeout(id));
  lcRouletteTimers = [];
  lcUiState.rouletteActive = false;
  lcUiState.rouletteSeat = -1;
}

function lcEnsureHoldListeners(render) {
  if (typeof render === 'function') lcHoldRenderFn = render;
  if (lcHoldListenersBound || typeof document === 'undefined') return;
  lcHoldListenersBound = true;

  const fireTen = () => {
    if (!lcHoldActivePid || !lcHoldActiveSign) return;
    lcSuppressClickUntil = Date.now() + 450;
    lcUiState.confirmReset = false;
    adjustPlayerLife(lcHoldActivePid, lcHoldActiveSign * 10, {
      onDeltaExpire: () => { if (lcHoldRenderFn) lcHoldRenderFn(); }
    });
    try {
      if (typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function') {
        navigator.vibrate(22);
      }
    } catch (_) {}
    if (lcHoldRenderFn) lcHoldRenderFn();
  };

  document.addEventListener('pointerdown', (ev) => {
    const btn = ev.target && ev.target.closest ? ev.target.closest('[data-lc-life-player]') : null;
    if (!btn) return;
    const rawDelta = Number(btn.dataset.lcLifeDelta);
    if (rawDelta !== 1 && rawDelta !== -1) return;
    lcClearHoldTimers();
    lcHoldActivePid = btn.dataset.lcLifePlayer;
    lcHoldActiveSign = rawDelta;
    lcHoldDelayTimer = setTimeout(() => {
      fireTen();
      lcHoldRepeatTimer = setInterval(() => {
        fireTen();
      }, 550);
    }, 420);
  });

  const stopHold = () => lcClearHoldTimers();
  document.addEventListener('pointerup', stopHold);
  document.addEventListener('pointercancel', stopHold);
  document.addEventListener('pointerleave', stopHold);
  document.addEventListener('contextmenu', (ev) => {
    if (ev.target && ev.target.closest && ev.target.closest('[data-lc-life-player]')) {
      ev.preventDefault();
    }
  });
}

function lcStartPlayerRoulette(render) {
  lcClearRouletteTimers();
  const lc = getLifeCounterState();
  const count = Math.max(2, lc.playerCount || 4);
  const winnerIdx = Math.floor(Math.random() * count);

  // Close overlays so the entire table watches the spotlight roulette
  lcUiState.hubOpen = false;
  lcUiState.hubSubView = 'main';
  lcUiState.activePlayerSheetId = null;
  lcUiState.rouletteActive = true;
  lcUiState.rouletteWinnerSeat = -1;

  // Build decelerating spotlight sequence ending on winnerIdx
  const totalSteps = count * 3 + ((winnerIdx + count) % count) + 1;
  let currentSeat = (winnerIdx - (totalSteps % count) + count * 10) % count;
  let elapsed = 0;

  for (let step = 0; step < totalSteps; step++) {
    const isLast = step === totalSteps - 1;
    const seatForStep = isLast ? winnerIdx : ((currentSeat + step) % count);
    const delay = Math.round(70 + Math.pow(step / Math.max(1, totalSteps - 1), 2.1) * 280);
    elapsed += step === 0 ? 0 : delay;

    const tid = setTimeout(() => {
      if (!isLast) {
        lcUiState.rouletteSeat = seatForStep;
        try {
          if (typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function') {
            navigator.vibrate(10);
          }
        } catch (_) {}
        render();
        return;
      }

      // Final lock-in on the starting player
      lcUiState.rouletteActive = false;
      lcUiState.rouletteSeat = -1;
      lcUiState.rouletteWinnerSeat = winnerIdx;
      const chosen = setStartingPlayer(winnerIdx, { syncActive: true });
      lcUiState.lastToolResult = {
        type: 'player',
        labelPt: 'Jogador Sorteado',
        labelEn: 'Random Player',
        value: chosen ? chosen.name : `Jogador ${winnerIdx + 1}`,
        playerIdx: winnerIdx
      };
      try {
        if (typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function') {
          navigator.vibrate([35, 45, 70]);
        }
      } catch (_) {}
      render();
      if (chosen) showToast(tr(`${chosen.name} começa jogando!`, `${chosen.name} goes first!`));

      const clearWinTid = setTimeout(() => {
        if (lcUiState.rouletteWinnerSeat === winnerIdx) {
          lcUiState.rouletteWinnerSeat = -1;
          render();
        }
      }, 2600);
      lcRouletteTimers.push(clearWinTid);
    }, elapsed);

    lcRouletteTimers.push(tid);
  }
}

function lcRenderSuggestionsDom(playerId) {
  const box = document.getElementById('lc-cmd-suggestions-box');
  if (!box) return;
  const list = Array.isArray(lcUiState.cmdSuggestions) ? lcUiState.cmdSuggestions : [];
  if (!list.length) {
    box.className = 'hidden';
    box.innerHTML = '';
    return;
  }
  box.className = 'space-y-1 max-h-36 overflow-y-auto scroll-thin';
  box.innerHTML = list.map(name => `
    <button type="button" data-lc-pick-card="${esc(name)}" data-lc-cmd-player="${esc(playerId)}"
      class="w-full text-left px-2.5 py-1.5 rounded-lg text-xs font-extrabold bg-[#FCF8F0] hover:bg-[#F1D27A] border border-[#4E3626]/40 cursor-pointer truncate">
      ${esc(name)}
    </button>
  `).join('');
}

async function lcApplyCardSelection(playerId, rawCardName, render) {
  const clean = String(rawCardName || '').trim();
  if (!clean || !playerId) return;
  const slot = lcUiState.cmdSearchTarget === 'partner' ? 'partner' : 'commander';
  lcUiState.cmdLoading = true;
  lcUiState.cmdSuggestions = [];
  render();

  const res = await fetchScryfallCardArt(clean);
  lcUiState.cmdLoading = false;
  lcUiState.cmdSearchQuery = '';
  const finalName = (res && res.name) ? res.name : clean;
  const artUrl = (res && res.artUrl) ? res.artUrl : '';

  if (slot === 'partner') {
    setPlayerCommander(playerId, { partner: finalName, partnerArt: artUrl });
  } else {
    setPlayerCommander(playerId, { commander: finalName, commanderArt: artUrl, deckKey: '' });
  }
  render();

  if (artUrl) {
    showToast(tr(`Arte de ${finalName} aplicada!`, `${finalName} art applied!`));
  } else {
    showToast(tr(`Comandante ${finalName} definido (sem arte offline).`, `Commander ${finalName} saved (no offline art).`));
  }
}

async function lcApplyBilioDeck(playerId, deckKey, render) {
  const info = getDeckCommanderInfo(deckKey);
  const c1 = (info && info.cmd1) ? info.cmd1 : deckKey;
  const c2 = (info && info.partner && info.cmd2) ? info.cmd2 : '';
  lcUiState.cmdLoading = true;
  lcUiState.cmdSuggestions = [];
  lcUiState.cmdSearchQuery = '';
  setPlayerCommander(playerId, {
    commander: c1,
    partner: c2,
    commanderArt: '',
    partnerArt: '',
    deckKey
  });
  render();

  const [r1, r2] = await Promise.all([
    fetchScryfallCardArt(c1),
    c2 ? fetchScryfallCardArt(c2) : Promise.resolve(null)
  ]);
  lcUiState.cmdLoading = false;
  setPlayerCommander(playerId, {
    commander: (r1 && r1.name) ? r1.name : c1,
    commanderArt: (r1 && r1.artUrl) ? r1.artUrl : '',
    partner: c2 ? ((r2 && r2.name) ? r2.name : c2) : '',
    partnerArt: (r2 && r2.artUrl) ? r2.artUrl : '',
    deckKey
  });
  render();
  showToast(tr(`Deck "${deckKey}" carregado na mesa!`, `Deck "${deckKey}" loaded on table!`));
}

async function lcApplyFriendDeck(playerId, cmd1, cmd2, label, render) {
  const c1 = String(cmd1 || '').trim();
  const c2 = String(cmd2 || '').trim();
  if (!c1 || !playerId) return;
  lcUiState.cmdLoading = true;
  lcUiState.cmdSuggestions = [];
  lcUiState.cmdSearchQuery = '';
  setPlayerCommander(playerId, {
    commander: c1,
    partner: c2,
    commanderArt: '',
    partnerArt: '',
    deckKey: ''
  });
  render();

  const [r1, r2] = await Promise.all([
    fetchScryfallCardArt(c1),
    c2 ? fetchScryfallCardArt(c2) : Promise.resolve(null)
  ]);
  lcUiState.cmdLoading = false;
  setPlayerCommander(playerId, {
    commander: (r1 && r1.name) ? r1.name : c1,
    commanderArt: (r1 && r1.artUrl) ? r1.artUrl : '',
    partner: c2 ? ((r2 && r2.name) ? r2.name : c2) : '',
    partnerArt: (r2 && r2.artUrl) ? r2.artUrl : '',
    deckKey: ''
  });
  render();
  showToast(tr(`Deck "${label || c1}" carregado na mesa!`, `Deck "${label || c1}" loaded on table!`));
}

function lcIsTouchDevice() {
  if (typeof window === 'undefined') return false;
  return Boolean(
    (window.matchMedia && window.matchMedia('(pointer: coarse)').matches) ||
    ('ontouchstart' in window) ||
    (navigator && navigator.maxTouchPoints > 0)
  );
}

function lcGetScreenAngle() {
  if (typeof screen !== 'undefined' && screen.orientation && typeof screen.orientation.angle === 'number') {
    return ((screen.orientation.angle % 360) + 360) % 360;
  }
  if (typeof window !== 'undefined' && typeof window.orientation === 'number') {
    return ((window.orientation % 360) + 360) % 360;
  }
  return 0;
}

function lcApplyCounterRotationDom() {
  const root = document.getElementById('lc-fullscreen-root');
  if (!root) return;
  const deg = lcUiState.counterRotateDeg || 0;
  root.classList.toggle('lc-counter-neg90', deg === -90);
  root.classList.toggle('lc-counter-90', deg === 90);
  root.classList.toggle('lc-counter-180', deg === 180);
}

function lcUpdateCounterRotation() {
  const lc = getLifeCounterState();
  if (!lcLastTabActive || !lc.lockRotation || lcAnchorAngle === null) {
    lcUiState.counterRotateDeg = 0;
    lcApplyCounterRotationDom();
    return;
  }
  const cur = lcGetScreenAngle();
  const delta = ((cur - lcAnchorAngle) % 360 + 360) % 360;
  if (delta === 90) lcUiState.counterRotateDeg = -90;
  else if (delta === 270) lcUiState.counterRotateDeg = 90;
  else if (delta === 180) lcUiState.counterRotateDeg = 180;
  else lcUiState.counterRotateDeg = 0;
  lcApplyCounterRotationDom();
}

async function lcApplyOrientationLock(shouldLock) {
  if (typeof document === 'undefined') return;
  try {
    if (shouldLock) {
      // Layer 1 (Native Android/PWA): enter true fullscreen on touch devices first so Chrome permits screen.orientation.lock()
      if (lcIsTouchDevice() && !document.fullscreenElement && document.documentElement && typeof document.documentElement.requestFullscreen === 'function') {
        try {
          await document.documentElement.requestFullscreen({ navigationUI: 'hide' });
          lcFullscreenRequested = true;
        } catch (_) {
          // Safe fallback to Layer 2 inverse-angle counter-rotation
        }
      }
      if (typeof screen !== 'undefined' && screen.orientation && typeof screen.orientation.lock === 'function') {
        const curType = screen.orientation.type || 'portrait-primary';
        const targetLock = curType.startsWith('landscape') ? curType : 'portrait-primary';
        if (!lcOrientationLocked) {
          await screen.orientation.lock(targetLock);
          lcOrientationLocked = true;
        }
      }
    } else {
      if (lcOrientationLocked && typeof screen !== 'undefined' && screen.orientation && typeof screen.orientation.unlock === 'function') {
        try { screen.orientation.unlock(); } catch (_) {}
        lcOrientationLocked = false;
      }
      if (lcFullscreenRequested && document.fullscreenElement && typeof document.exitFullscreen === 'function') {
        lcFullscreenRequested = false;
        try { await document.exitFullscreen(); } catch (_) {}
      }
    }
  } catch (_) {
    // Gracefully fall back to Layer 2 dynamic inverse-angle counter-rotation
    lcOrientationLocked = false;
  }
}

async function lcApplyWakeLock(shouldKeepAwake) {
  if (typeof navigator === 'undefined' || !navigator.wakeLock || typeof navigator.wakeLock.request !== 'function') return;
  try {
    if (shouldKeepAwake) {
      if (!lcWakeLockSentinel && document.visibilityState === 'visible') {
        const sentinel = await navigator.wakeLock.request('screen');
        lcWakeLockSentinel = sentinel;
        sentinel.addEventListener('release', () => {
          if (lcWakeLockSentinel === sentinel) lcWakeLockSentinel = null;
        });
      }
    } else if (lcWakeLockSentinel) {
      const prev = lcWakeLockSentinel;
      lcWakeLockSentinel = null;
      await prev.release();
    }
  } catch (_) {
    lcWakeLockSentinel = null;
  }
}

function lcSyncScreenLocks(isLifeTabActive) {
  const lc = getLifeCounterState();
  const active = Boolean(isLifeTabActive);
  const wantLock = Boolean(active && lc.lockRotation);

  if (wantLock && lcAnchorAngle === null) {
    lcAnchorAngle = lcGetScreenAngle();
  } else if (!wantLock) {
    lcAnchorAngle = null;
    lcUiState.counterRotateDeg = 0;
  }

  lcLastTabActive = active;
  lcUpdateCounterRotation();
  lcApplyOrientationLock(wantLock);
  lcApplyWakeLock(Boolean(active && lc.keepScreenAwake));

  if (!lcScreenListenersBound && typeof window !== 'undefined') {
    lcScreenListenersBound = true;
    const onOrient = () => lcUpdateCounterRotation();
    if (typeof screen !== 'undefined' && screen.orientation && typeof screen.orientation.addEventListener === 'function') {
      screen.orientation.addEventListener('change', onOrient);
    }
    window.addEventListener('orientationchange', onOrient);
    window.addEventListener('resize', onOrient, { passive: true });
    document.addEventListener('visibilitychange', () => {
      if (document.visibilityState === 'visible' && lcLastTabActive) {
        const cur = getLifeCounterState();
        lcUpdateCounterRotation();
        lcApplyOrientationLock(Boolean(cur.lockRotation));
        lcApplyWakeLock(Boolean(cur.keepScreenAwake));
      }
    });
  }
}

export function syncLifeCounterTimers(isLifeTabActive, render) {
  const lc = getLifeCounterState();
  lcSyncScreenLocks(isLifeTabActive);
  if (isLifeTabActive) lcEnsureHoldListeners(render);
  else lcClearHoldTimers();
  const shouldTick = Boolean(isLifeTabActive && !lc.timersPaused && (lc.turnTimerEnabled || lc.gameTimerEnabled));
  if (shouldTick && !lcTimerIntervalId) {
    lcTimerIntervalId = setInterval(() => {
      if (tickLifeTimers() && typeof render === 'function') {
        // Avoid interrupting active text typing inside the player sheet
        const activeEl = document.activeElement;
        if (activeEl && (activeEl.id === 'lc-sheet-name-input' || activeEl.id === 'lc-cmd-search-input')) return;
        render();
      }
    }, 1000);
  } else if (!shouldTick && lcTimerIntervalId) {
    clearInterval(lcTimerIntervalId);
    lcTimerIntervalId = null;
  }
}

export function closeLifeCounterOverlays() {
  let closed = false;
  if (lcUiState.pendingLossPlayerId) {
    lcUiState.pendingLossPlayerId = null;
    lcUiState.pendingLossReason = '';
    closed = true;
  }
  if (lcUiState.activePlayerSheetId) {
    lcUiState.activePlayerSheetId = null;
    closed = true;
  }
  if (lcUiState.hubOpen) {
    lcUiState.hubOpen = false;
    lcUiState.hubSubView = 'main';
    lcUiState.confirmReset = false;
    closed = true;
  }
  return closed;
}

export function handleLifeCounterClick(e, { render, onFinishLifeToReport, onExitLifeCounter }) {
  // "Você perdeu?" confirmation modal handlers
  const confirmLossBtn = e.target.closest('#btn-lc-confirm-loss');
  if (confirmLossBtn) {
    confirmPlayerDefeat(confirmLossBtn.dataset.lcConfirmLoss, confirmLossBtn.dataset.lcConfirmReason);
    lcUiState.activePlayerSheetId = null;
    render();
    return true;
  }

  const declineLossBtn = e.target.closest('#btn-lc-decline-loss');
  if (declineLossBtn) {
    const p = declinePlayerDefeat(declineLossBtn.dataset.lcDeclineLoss);
    render();
    if (p) showToast(tr(`${p.name} continua vivo no jogo!`, `${p.name} stays in the game!`));
    return true;
  }

  if (e.target.closest('#btn-lc-dismiss-victory') || e.target.id === 'lc-victory-backdrop') {
    lcUiState.victoryPromptDismissed = true;
    render();
    return true;
  }

  if (e.target.closest('#btn-lc-reopen-victory')) {
    lcUiState.victoryPromptDismissed = false;
    render();
    return true;
  }

  // Open / close Center Bilio Hub
  if (e.target.closest('#btn-lc-open-hub')) {
    lcUiState.hubOpen = true;
    lcUiState.hubSubView = 'main';
    lcUiState.activePlayerSheetId = null;
    lcUiState.confirmReset = false;
    render();
    return true;
  }

  if (e.target.closest('#btn-lc-close-hub') || e.target.id === 'lc-hub-backdrop') {
    lcUiState.hubOpen = false;
    lcUiState.hubSubView = 'main';
    lcUiState.confirmReset = false;
    render();
    return true;
  }

  if (e.target.closest('#btn-lc-exit-app')) {
    lcUiState.hubOpen = false;
    lcUiState.hubSubView = 'main';
    lcUiState.activePlayerSheetId = null;
    lcUiState.confirmReset = false;
    if (typeof onExitLifeCounter === 'function') onExitLifeCounter();
    return true;
  }

  const hubNav = e.target.closest('[data-lc-hub-view]');
  if (hubNav) {
    lcUiState.hubSubView = hubNav.dataset.lcHubView || 'main';
    lcUiState.confirmReset = false;
    render();
    return true;
  }

  // Open / close Player Sheet (Commander Damage, Poison, Rename, K.O., Commander Art)
  const openSheet = e.target.closest('[data-lc-open-sheet]');
  if (openSheet) {
    lcUiState.activePlayerSheetId = openSheet.dataset.lcOpenSheet;
    lcUiState.hubOpen = false;
    lcUiState.cmdSearchTarget = 'commander';
    lcUiState.cmdSearchQuery = '';
    lcUiState.cmdSuggestions = [];
    lcUiState.cmdLoading = false;
    render();
    return true;
  }

  if (e.target.closest('#btn-lc-close-sheet') || e.target.id === 'lc-player-sheet-backdrop') {
    lcUiState.activePlayerSheetId = null;
    lcUiState.cmdSuggestions = [];
    lcUiState.cmdSearchQuery = '';
    render();
    return true;
  }

  const cmdSlotBtn = e.target.closest('[data-lc-cmd-slot]');
  if (cmdSlotBtn) {
    lcUiState.cmdSearchTarget = cmdSlotBtn.dataset.lcCmdSlot === 'partner' ? 'partner' : 'commander';
    lcUiState.cmdSearchQuery = '';
    lcUiState.cmdSuggestions = [];
    render();
    requestAnimationFrame(() => document.getElementById('lc-cmd-search-input')?.focus());
    return true;
  }

  const pickCardBtn = e.target.closest('[data-lc-pick-card]');
  if (pickCardBtn) {
    lcApplyCardSelection(pickCardBtn.dataset.lcCmdPlayer, pickCardBtn.dataset.lcPickCard, render);
    return true;
  }

  const applyCmdBtn = e.target.closest('#btn-lc-cmd-apply');
  if (applyCmdBtn) {
    const inp = document.getElementById('lc-cmd-search-input');
    const q = inp ? inp.value : lcUiState.cmdSearchQuery;
    if (String(q || '').trim()) {
      lcApplyCardSelection(applyCmdBtn.dataset.lcCmdPlayer, q, render);
    }
    return true;
  }

  const pickDeckBtn = e.target.closest('[data-lc-pick-deck]');
  if (pickDeckBtn) {
    lcApplyBilioDeck(pickDeckBtn.dataset.lcCmdPlayer, pickDeckBtn.dataset.lcPickDeck, render);
    return true;
  }

  const pickFriendBtn = e.target.closest('[data-lc-pick-friend]');
  if (pickFriendBtn) {
    const pid = pickFriendBtn.dataset.lcPickFriend;
    const uid = pickFriendBtn.dataset.friendUid || '';
    const fObj = getFriendByUid(uid);
    const updated = setLifePlayerFriend(pid, uid, fObj ? fObj.displayName : '');
    render();
    if (updated && updated.friendUid && fObj) {
      showToast(tr(`${fObj.displayName} vinculado à mesa!`, `${fObj.displayName} linked to seat!`));
    }
    return true;
  }

  const pickFriendDeckBtn = e.target.closest('[data-lc-pick-friend-deck]');
  if (pickFriendDeckBtn) {
    const pid = pickFriendDeckBtn.dataset.lcPickFriendDeck;
    const fUid = pickFriendDeckBtn.dataset.friendUid || '';
    if (fUid) {
      const lc = getLifeCounterState();
      const seat = lc.players.find(p => p.id === pid);
      if (seat && seat.friendUid !== fUid) {
        const fObj = getFriendByUid(fUid);
        setLifePlayerFriend(pid, fUid, fObj ? fObj.displayName : '');
      }
    }
    lcApplyFriendDeck(
      pid,
      pickFriendDeckBtn.dataset.friendCmd,
      pickFriendDeckBtn.dataset.friendPartner,
      pickFriendDeckBtn.dataset.friendDeckName,
      render
    );
    return true;
  }

  const clearCmdBtn = e.target.closest('[data-lc-clear-cmd]');
  if (clearCmdBtn) {
    clearPlayerCommander(clearCmdBtn.dataset.lcClearCmd, clearCmdBtn.dataset.lcClearSlot || 'all');
    lcUiState.cmdSuggestions = [];
    lcUiState.cmdSearchQuery = '';
    lcUiState.cmdArtPickerOpen = false;
    lcUiState.cmdArtPickerPrints = [];
    render();
    showToast(tr('Comandante removido da mesa.', 'Commander cleared from seat.'));
    return true;
  }

  const openArtPickerBtn = e.target.closest('[data-lc-open-art-picker]');
  if (openArtPickerBtn) {
    const pid = openArtPickerBtn.dataset.lcOpenArtPicker;
    const lc = getLifeCounterState();
    const seat = lc.players.find(p => p.id === pid);
    if (!seat) return true;
    if (lcUiState.cmdArtPickerOpen) {
      lcUiState.cmdArtPickerOpen = false;
      render();
      return true;
    }
    const slot = (openArtPickerBtn.dataset.lcArtSlot === 'partner' && seat.partner) ? 'partner' : 'commander';
    const cardName = slot === 'partner' ? seat.partner : seat.commander;
    if (!cardName) return true;
    lcUiState.cmdArtPickerOpen = true;
    lcUiState.cmdArtPickerSlot = slot;
    lcUiState.cmdArtPickerLoading = true;
    lcUiState.cmdArtPickerError = '';
    lcUiState.cmdArtPickerPrints = [];
    lcUiState.cmdArtPickerNextPage = '';
    render();

    (async () => {
      try {
        // Resolve oracle name if cardName is a flavor_name so all prints (including Secret Lair) appear
        const artInfo = await fetchScryfallCardArt(cardName);
        const queryName = (artInfo && artInfo.oracleName) ? artInfo.oracleName : cardName;
        const res = await fetchCardPrintsFromScryfall(queryName);
        if (!lcUiState.cmdArtPickerOpen || lcUiState.activePlayerSheetId !== pid) return;
        lcUiState.cmdArtPickerPrints = Array.isArray(res.prints) ? res.prints : [];
        lcUiState.cmdArtPickerNextPage = res.nextPageUrl || '';
        lcUiState.cmdArtPickerLoading = false;
        render();
      } catch (_) {
        if (!lcUiState.cmdArtPickerOpen || lcUiState.activePlayerSheetId !== pid) return;
        lcUiState.cmdArtPickerLoading = false;
        lcUiState.cmdArtPickerError = tr('Não foi possível carregar as artes agora.', 'Could not load printings right now.');
        render();
      }
    })();
    return true;
  }

  if (e.target.closest('[data-lc-close-art-picker]')) {
    lcUiState.cmdArtPickerOpen = false;
    render();
    return true;
  }

  const pickCmdArtBtn = e.target.closest('[data-lc-pick-cmd-art]');
  if (pickCmdArtBtn) {
    const pid = pickCmdArtBtn.dataset.lcPickCmdArt;
    const idx = parseInt(pickCmdArtBtn.dataset.lcArtIdx || '-1', 10);
    const pr = (idx >= 0 && Array.isArray(lcUiState.cmdArtPickerPrints)) ? lcUiState.cmdArtPickerPrints[idx] : null;
    if (pid && pr) {
      const chosenArt = pr.artCrop || pr.imageNormal || pr.imageSmall || '';
      if (lcUiState.cmdArtPickerSlot === 'partner') {
        setPlayerCommander(pid, { partnerArt: chosenArt });
      } else {
        setPlayerCommander(pid, { commanderArt: chosenArt });
      }
      lcUiState.cmdArtPickerOpen = false;
      render();
      showToast(tr(`Arte aplicada (${String(pr.set || '').toUpperCase()} #${pr.collectorNumber || ''})!`, `Art applied (${String(pr.set || '').toUpperCase()} #${pr.collectorNumber || ''})!`));
    }
    return true;
  }

  const moreCmdArtBtn = e.target.closest('[data-lc-art-load-more]');
  if (moreCmdArtBtn && lcUiState.cmdArtPickerNextPage) {
    const pid = moreCmdArtBtn.dataset.lcArtLoadMore;
    const nextUrl = lcUiState.cmdArtPickerNextPage;
    lcUiState.cmdArtPickerNextPage = '';
    fetchCardPrintsFromScryfall('', { nextPageUrl: nextUrl })
      .then(res => {
        if (!lcUiState.cmdArtPickerOpen || lcUiState.activePlayerSheetId !== pid) return;
        const prev = Array.isArray(lcUiState.cmdArtPickerPrints) ? lcUiState.cmdArtPickerPrints : [];
        const seen = new Set(prev.map(p => `${p.set}:${p.collectorNumber}`));
        const extra = (res.prints || []).filter(p => !seen.has(`${p.set}:${p.collectorNumber}`));
        lcUiState.cmdArtPickerPrints = prev.concat(extra);
        lcUiState.cmdArtPickerNextPage = res.nextPageUrl || '';
        render();
      })
      .catch(() => render());
    return true;
  }

  const saveSheetName = e.target.closest('[data-lc-save-sheet-name]');
  if (saveSheetName) {
    const pid = saveSheetName.dataset.lcSaveSheetName;
    const inp = document.getElementById('lc-sheet-name-input');
    if (inp) {
      renameLifePlayer(pid, inp.value);
      const matched = resolveFriendByUidOrName('', inp.value);
      if (matched) setLifePlayerFriend(pid, matched.uid, matched.displayName);
    }
    render();
    showToast(tr('Nome atualizado!', 'Name updated!'));
    return true;
  }

  // Pass / Undo Turn
  if (e.target.closest('[data-lc-pass-turn]')) {
    lcUiState.confirmReset = false;
    const lc = passTurn();
    const active = lc.players[lc.activePlayerIndex];
    render();
    if (active) {
      showToast(tr(`Turno ${lc.turnNumber} · Vez de ${active.name}`, `Turn ${lc.turnNumber} · ${active.name}'s turn`));
    }
    return true;
  }

  if (e.target.closest('#btn-lc-undo-turn')) {
    if (undoPassTurn()) render();
    return true;
  }

  // Life adjustment (-1, +1, -5, +5; hold -1/+1 for -10/+10)
  const lifeBtn = e.target.closest('[data-lc-life-player]');
  if (lifeBtn) {
    lcEnsureHoldListeners(render);
    if (Date.now() < lcSuppressClickUntil) {
      lcSuppressClickUntil = 0;
      return true;
    }
    lcUiState.confirmReset = false;
    if (lcUiState.rouletteWinnerSeat >= 0) lcUiState.rouletteWinnerSeat = -1;
    adjustPlayerLife(lifeBtn.dataset.lcLifePlayer, Number(lifeBtn.dataset.lcLifeDelta), {
      onDeltaExpire: () => render()
    });
    render();
    return true;
  }

  // Manual / Auto K.O. (Derrotado / Reviver)
  const koBtn = e.target.closest('[data-lc-toggle-ko]');
  if (koBtn) {
    toggleManualKO(koBtn.dataset.lcToggleKo);
    render();
    return true;
  }

  // Concede ("Eu concedo" / Desfazer concessão)
  const concedeBtn = e.target.closest('[data-lc-toggle-concede]');
  if (concedeBtn) {
    const p = togglePlayerConcede(concedeBtn.dataset.lcToggleConcede);
    if (p && p.conceded && lcUiState.activePlayerSheetId === p.id) {
      lcUiState.activePlayerSheetId = null;
    }
    render();
    if (p) {
      showToast(p.conceded
        ? tr(`${p.name} concedeu a partida.`, `${p.name} conceded the game.`)
        : tr(`${p.name} voltou para a partida!`, `${p.name} rejoined the game!`));
    }
    return true;
  }

  // Individual Commander Damage
  const cmdBtn = e.target.closest('[data-lc-cmd-target]');
  if (cmdBtn) {
    adjustCommanderDamage(
      cmdBtn.dataset.lcCmdTarget,
      cmdBtn.dataset.lcCmdSource,
      Number(cmdBtn.dataset.lcCmdDelta),
      { onDeltaExpire: () => render() }
    );
    render();
    return true;
  }

  // Poison counter
  const poisonBtn = e.target.closest('[data-lc-poison-player]');
  if (poisonBtn) {
    adjustPlayerPoison(poisonBtn.dataset.lcPoisonPlayer, Number(poisonBtn.dataset.lcPoisonDelta));
    render();
    return true;
  }

  // Table setup: player count, starting life, starting player, orientation
  const countBtn = e.target.closest('[data-lc-set-count]');
  if (countBtn) {
    const n = Number(countBtn.dataset.lcSetCount);
    setLifePlayerCount(n);
    render();
    showToast(tr(`Mesa configurada para ${n} jogadores`, `Table set to ${n} players`));
    return true;
  }

  const initLifeBtn = e.target.closest('[data-lc-set-life]');
  if (initLifeBtn) {
    const v = Number(initLifeBtn.dataset.lcSetLife);
    setStartingLifeTotal(v);
    render();
    showToast(tr(`Vida inicial definida para ${v}`, `Starting life set to ${v}`));
    return true;
  }

  const mySeatBtn = e.target.closest('[data-lc-set-my-seat]');
  if (mySeatBtn) {
    const moved = setMySeatIndex(Number(mySeatBtn.dataset.lcSetMySeat));
    if (lcUiState.activePlayerSheetId && moved) {
      lcUiState.activePlayerSheetId = moved.id;
    }
    render();
    if (moved) showToast(tr(`Posição atualizada: você está em ${moved.name}!`, `Seat updated: you are at ${moved.name}!`));
    return true;
  }

  const starterBtn = e.target.closest('[data-lc-set-starter]');
  if (starterBtn) {
    const chosen = setStartingPlayer(Number(starterBtn.dataset.lcSetStarter), { syncActive: true });
    render();
    if (chosen) showToast(tr(`${chosen.name} começa jogando!`, `${chosen.name} goes first!`));
    return true;
  }

  const layoutBtn = e.target.closest('[data-lc-layout]');
  if (layoutBtn) {
    setLayoutMode(layoutBtn.dataset.lcLayout);
    render();
    return true;
  }

  // Coin / Dice / Random Player (Screenshot 2)
  if (e.target.closest('#btn-lc-flip-coin')) {
    flipCoin();
    render();
    return true;
  }

  if (e.target.closest('#btn-lc-random-player')) {
    lcStartPlayerRoulette(render);
    return true;
  }

  const dieBtn = e.target.closest('[data-lc-roll-die]');
  if (dieBtn) {
    rollDie(Number(dieBtn.dataset.lcRollDie));
    render();
    return true;
  }

  // Emblems / Tokens (Screenshot 3)
  const monarchBtn = e.target.closest('[data-lc-monarch]');
  if (monarchBtn) {
    setMonarchPlayer(monarchBtn.dataset.lcMonarch);
    render();
    return true;
  }

  const initBtn = e.target.closest('[data-lc-initiative]');
  if (initBtn) {
    setInitiativePlayer(initBtn.dataset.lcInitiative);
    render();
    return true;
  }

  const cityBtn = e.target.closest('[data-lc-city]');
  if (cityBtn) {
    toggleCityBlessing(cityBtn.dataset.lcCity);
    render();
    return true;
  }

  const ringBtn = e.target.closest('[data-lc-ring]');
  if (ringBtn) {
    cycleRingLevel(ringBtn.dataset.lcRing);
    render();
    return true;
  }

  // Settings Toggles & Day/Night & Timers (Screenshot 4)
  const flagBtn = e.target.closest('[data-lc-toggle-flag]');
  if (flagBtn) {
    toggleSettingFlag(flagBtn.dataset.lcToggleFlag);
    render();
    return true;
  }

  if (e.target.closest('#btn-lc-daynight')) {
    toggleDayNightState();
    render();
    return true;
  }

  if (e.target.closest('#btn-lc-cycle-game-mins')) {
    cycleGameTimerMinutes();
    render();
    return true;
  }

  // Reset Game (2-click safety)
  if (e.target.closest('#btn-lc-reset-ask')) {
    lcUiState.confirmReset = true;
    render();
    return true;
  }

  if (e.target.closest('#btn-lc-reset-confirm')) {
    resetLifeGame();
    lcUiState.hubOpen = false;
    lcUiState.hubSubView = 'main';
    render();
    showToast(tr('Partida reiniciada!', 'Game restarted!'));
    return true;
  }

  // Finish & Report in Bilio
  if (e.target.closest('#btn-lc-finish-report')) {
    const draft = buildMatchDraftFromLifeCounter();
    lcUiState.hubOpen = false;
    lcUiState.hubSubView = 'main';
    lcUiState.activePlayerSheetId = null;
    if (typeof onFinishLifeToReport === 'function') onFinishLifeToReport(draft);
    return true;
  }

  return false;
}

export function handleLifeCounterInput(e) {
  const inp = e.target && e.target.id === 'lc-cmd-search-input' ? e.target : null;
  if (!inp) return false;
  const pid = inp.dataset.lcCmdPlayer;
  const val = String(inp.value || '');
  lcUiState.cmdSearchQuery = val;
  clearTimeout(lcCmdSearchTimer);
  const trimmed = val.trim();
  if (trimmed.length < 2) {
    lcUiState.cmdSuggestions = [];
    lcRenderSuggestionsDom(pid);
    return true;
  }
  const seq = ++lcCmdSearchSeq;
  lcCmdSearchTimer = setTimeout(async () => {
    const list = await searchScryfallAutocomplete(trimmed, 7);
    if (seq !== lcCmdSearchSeq) return;
    lcUiState.cmdSuggestions = list;
    lcRenderSuggestionsDom(pid);
  }, 240);
  return true;
}

export function handleLifeCounterChange() {
  return false;
}

export function handleLifeCounterKeydown(e, { render }) {
  if (!e.target) return false;
  if (e.target.id === 'lc-sheet-name-input' && e.key === 'Enter') {
    e.preventDefault();
    renameLifePlayer(e.target.dataset.lcSheetName, e.target.value);
    render();
    showToast(tr('Nome atualizado!', 'Name updated!'));
    return true;
  }
  if (e.target.id === 'lc-cmd-search-input' && e.key === 'Enter') {
    e.preventDefault();
    const q = String(e.target.value || '').trim();
    if (q) lcApplyCardSelection(e.target.dataset.lcCmdPlayer, q, render);
    return true;
  }
  return false;
}
