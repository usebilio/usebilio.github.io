import { STORAGE_KEYS, readJson, writeJson } from '../../../services/storage/storage.service.js';
import { state, getActiveFormat } from '../../../lib/state/store.js';
import { resolveFriendByUidOrName } from '../../../services/cloud/friends.cloud.js';

export const LC_SEAT_ACCENTS = Object.freeze([
  { id: 'p1', bg: '#F7EBD0', header: '#F1D27A', badge: '#4E3626', badgeText: '#FCF8F0', dot: '#E2A64B', darkBg: '#1D1912', darkBorder: '#F1D27A' },
  { id: 'p2', bg: '#EAEFD9', header: '#C8CF7A', badge: '#2E3A19', badgeText: '#FCF8F0', dot: '#6B8F4E', darkBg: '#141B12', darkBorder: '#C8CF7A' },
  { id: 'p3', bg: '#F6E7D5', header: '#E2A64B', badge: '#4E3626', badgeText: '#FCF8F0', dot: '#EC8B33', darkBg: '#1E1710', darkBorder: '#E2A64B' },
  { id: 'p4', bg: '#F6DFD7', header: '#E89578', badge: '#4E2216', badgeText: '#FCF8F0', dot: '#D7653A', darkBg: '#201310', darkBorder: '#D7653A' }
]);

const LC_VALID_COUNTS = [2, 3, 4];
const LC_VALID_LIFE = [20, 30, 40];
const LC_VALID_DICE = [4, 6, 8, 10, 12, 20];
const LC_VALID_GAME_MINS = [45, 60, 90, 120, 0];

function lcDefaultLifeForActiveFormat() {
  const fmt = getActiveFormat();
  return fmt && fmt.isCommander ? 40 : 20;
}

function lcTimeStamp() {
  const d = new Date();
  return `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
}

function lcMakePlayers(count, startingLife, existing = []) {
  const safeCount = LC_VALID_COUNTS.includes(Number(count)) ? Number(count) : 4;
  const safeLife = LC_VALID_LIFE.includes(Number(startingLife)) ? Number(startingLife) : 40;
  const list = [];
  for (let i = 0; i < safeCount; i++) {
    const id = `p${i + 1}`;
    const prev = Array.isArray(existing) ? existing[i] : null;
    const defaultName = i === 0 && state.playerName
      ? state.playerName
      : `Jogador ${i + 1}`;
    const name = prev && typeof prev.name === 'string' && prev.name.trim()
      ? prev.name.trim().slice(0, 24)
      : defaultName;
    list.push({
      id,
      seat: i,
      name,
      life: safeLife,
      poison: 0,
      cmdDamage: {},
      manualKO: false,
      conceded: false,
      confirmedKO: false,
      confirmedReason: '',
      ignoreElimination: false,
      cityBlessing: false,
      ringLevel: 0,
      commander: prev && typeof prev.commander === 'string' ? prev.commander.trim().slice(0, 80) : '',
      partner: prev && typeof prev.partner === 'string' ? prev.partner.trim().slice(0, 80) : '',
      commanderArt: prev && typeof prev.commanderArt === 'string' && prev.commanderArt.startsWith('https://') ? prev.commanderArt : '',
      partnerArt: prev && typeof prev.partnerArt === 'string' && prev.partnerArt.startsWith('https://') ? prev.partnerArt : '',
      deckKey: prev && typeof prev.deckKey === 'string' ? prev.deckKey.trim().slice(0, 100) : '',
      friendUid: prev && typeof prev.friendUid === 'string' ? prev.friendUid.trim().slice(0, 128) : ''
    });
  }
  return list;
}

function lcNormalizeState(raw) {
  const baseLife = lcDefaultLifeForActiveFormat();
  const count = raw && LC_VALID_COUNTS.includes(Number(raw.playerCount)) ? Number(raw.playerCount) : 4;
  const startingLife = raw && LC_VALID_LIFE.includes(Number(raw.startingLife)) ? Number(raw.startingLife) : baseLife;
  const rawPlayers = Array.isArray(raw && raw.players) ? raw.players : [];
  const players = [];
  for (let i = 0; i < count; i++) {
    const id = `p${i + 1}`;
    const prev = rawPlayers[i];
    const fallbackName = i === 0 && state.playerName ? state.playerName : `Jogador ${i + 1}`;
    const cmdDamage = {};
    if (prev && prev.cmdDamage && typeof prev.cmdDamage === 'object') {
      Object.entries(prev.cmdDamage).forEach(([srcId, val]) => {
        const n = Math.max(0, Math.min(999, Math.floor(Number(val) || 0)));
        if (n > 0) cmdDamage[srcId] = n;
      });
    }
    players.push({
      id,
      seat: i,
      name: prev && typeof prev.name === 'string' && prev.name.trim() ? prev.name.trim().slice(0, 24) : fallbackName,
      life: prev && Number.isFinite(Number(prev.life)) ? Math.max(-999, Math.min(9999, Math.trunc(Number(prev.life)))) : startingLife,
      poison: prev && Number.isFinite(Number(prev.poison)) ? Math.max(0, Math.min(99, Math.floor(Number(prev.poison)))) : 0,
      cmdDamage,
      manualKO: Boolean(prev && prev.manualKO),
      conceded: Boolean(prev && prev.conceded),
      confirmedKO: Boolean(prev && prev.confirmedKO),
      confirmedReason: prev && typeof prev.confirmedReason === 'string' ? prev.confirmedReason : '',
      ignoreElimination: Boolean(prev && prev.ignoreElimination),
      cityBlessing: Boolean(prev && prev.cityBlessing),
      ringLevel: prev && Number.isFinite(Number(prev.ringLevel)) ? Math.max(0, Math.min(4, Math.floor(Number(prev.ringLevel)))) : 0,
      commander: prev && typeof prev.commander === 'string' ? prev.commander.trim().slice(0, 80) : '',
      partner: prev && typeof prev.partner === 'string' ? prev.partner.trim().slice(0, 80) : '',
      commanderArt: prev && typeof prev.commanderArt === 'string' && prev.commanderArt.startsWith('https://') ? prev.commanderArt : '',
      partnerArt: prev && typeof prev.partnerArt === 'string' && prev.partnerArt.startsWith('https://') ? prev.partnerArt : '',
      deckKey: prev && typeof prev.deckKey === 'string' ? prev.deckKey.trim().slice(0, 100) : '',
      friendUid: prev && typeof prev.friendUid === 'string' ? prev.friendUid.trim().slice(0, 128) : ''
    });
  }
  const startingPlayerIndex = raw && Number.isInteger(Number(raw.startingPlayerIndex))
    ? Math.max(0, Math.min(count - 1, Number(raw.startingPlayerIndex)))
    : 0;
  const mySeatIndex = raw && Number.isInteger(Number(raw.mySeatIndex))
    ? Math.max(0, Math.min(count - 1, Number(raw.mySeatIndex)))
    : 0;
  const activePlayerIndex = raw && Number.isInteger(Number(raw.activePlayerIndex))
    ? Math.max(0, Math.min(count - 1, Number(raw.activePlayerIndex)))
    : startingPlayerIndex;
  const turnNumber = raw && Number.isFinite(Number(raw.turnNumber))
    ? Math.max(1, Math.floor(Number(raw.turnNumber)))
    : 1;
  const layoutMode = raw && ['tabletop', 'face2face', 'flat'].includes(raw.layoutMode)
    ? raw.layoutMode
    : 'tabletop';
  const gameTimerMinutes = raw && LC_VALID_GAME_MINS.includes(Number(raw.gameTimerMinutes))
    ? Number(raw.gameTimerMinutes)
    : 90;

  return {
    playerCount: count,
    startingLife,
    mySeatIndex,
    startingPlayerIndex,
    activePlayerIndex,
    turnNumber,
    turnsTakenInCycle: raw && Number.isFinite(Number(raw.turnsTakenInCycle)) ? Math.max(0, Math.floor(Number(raw.turnsTakenInCycle))) : 0,
    layoutMode,
    // Game settings (Screenshot 4)
    commanderDamageEnabled: raw && typeof raw.commanderDamageEnabled === 'boolean' ? raw.commanderDamageEnabled : true,
    syncCmdToLife: raw && typeof raw.syncCmdToLife === 'boolean' ? raw.syncCmdToLife : true,
    poisonEnabled: Boolean(raw && raw.poisonEnabled),
    dayNightEnabled: Boolean(raw && raw.dayNightEnabled),
    dayNightState: raw && raw.dayNightState === 'night' ? 'night' : 'day',
    batterySaver: Boolean(raw && raw.batterySaver),
    lockRotation: raw && typeof raw.lockRotation === 'boolean' ? raw.lockRotation : true,
    keepScreenAwake: raw && typeof raw.keepScreenAwake === 'boolean' ? raw.keepScreenAwake : true,
    // Timers (Screenshot 4)
    turnTimerEnabled: Boolean(raw && raw.turnTimerEnabled),
    turnElapsedSec: raw && Number.isFinite(Number(raw.turnElapsedSec)) ? Math.max(0, Math.floor(Number(raw.turnElapsedSec))) : 0,
    gameTimerEnabled: Boolean(raw && raw.gameTimerEnabled),
    gameTimerMinutes,
    gameElapsedSec: raw && Number.isFinite(Number(raw.gameElapsedSec)) ? Math.max(0, Math.floor(Number(raw.gameElapsedSec))) : 0,
    timersPaused: Boolean(raw && raw.timersPaused),
    // Exclusive table emblems (Screenshot 3)
    monarchId: raw && typeof raw.monarchId === 'string' && players.some(p => p.id === raw.monarchId) ? raw.monarchId : '',
    initiativeId: raw && typeof raw.initiativeId === 'string' && players.some(p => p.id === raw.initiativeId) ? raw.initiativeId : '',
    players,
    turnHistory: Array.isArray(raw && raw.turnHistory) ? raw.turnHistory.slice(-24) : [],
    historyLog: Array.isArray(raw && raw.historyLog) ? raw.historyLog.slice(-60) : []
  };
}

let lcState = lcNormalizeState(readJson(STORAGE_KEYS.LIFE_COUNTER, null));

// Ephemeral UI state (overlays, last roll result, floating life deltas)
export const lcUiState = {
  hubOpen: false,
  hubSubView: 'main', // 'main' | 'setup' | 'dice' | 'tokens' | 'history'
  activePlayerSheetId: null, // opens centered Player Sheet (Cmd Damage, Poison, Rename, K.O., Set 1st)
  pendingLossPlayerId: null, // prompts "Você perdeu?" when a player hits 0 life / 21 cmd / 10 poison
  pendingLossReason: '',
  victoryPromptDismissed: false,
  confirmReset: false,
  counterRotateDeg: 0, // 0 | -90 | 90 | 180 — cancels OS auto-rotation when lockRotation is enabled
  cmdSearchTarget: 'commander', // 'commander' | 'partner'
  cmdSearchQuery: '',
  cmdSuggestions: [],
  cmdLoading: false,
  cmdArtPickerOpen: false,
  cmdArtPickerSlot: 'commander', // 'commander' | 'partner'
  cmdArtPickerLoading: false,
  cmdArtPickerPrints: [],
  cmdArtPickerError: '',
  cmdArtPickerNextPage: '',
  lastToolResult: null, // { type, labelPt, labelEn, value, playerIdx? }
  rouletteActive: false,
  rouletteSeat: -1,
  rouletteWinnerSeat: -1,
  deltas: {} // { [playerId]: { amount, timerId } }
};

function lcPersist() {
  writeJson(STORAGE_KEYS.LIFE_COUNTER, lcState, { silent: true });
}

function lcPushLog(pt, en, icon = 'spark') {
  lcState.historyLog.unshift({
    t: lcTimeStamp(),
    turn: lcState.turnNumber,
    icon,
    pt,
    en
  });
  if (lcState.historyLog.length > 60) lcState.historyLog.length = 60;
}

export function getLifeCounterState() {
  return lcState;
}

export function getMaxCommanderDamage(player) {
  if (!player || !player.cmdDamage) return 0;
  let max = 0;
  for (const val of Object.values(player.cmdDamage)) {
    const n = Number(val) || 0;
    if (n > max) max = n;
  }
  return max;
}

export function getCommanderDamageFrom(targetPlayer, sourceId) {
  if (!targetPlayer || !targetPlayer.cmdDamage) return 0;
  return Number(targetPlayer.cmdDamage[sourceId]) || 0;
}

export function getLethalCondition(player) {
  if (!player) return '';
  if (lcState.commanderDamageEnabled && getMaxCommanderDamage(player) >= 21) return 'cmd';
  if (lcState.poisonEnabled && player.poison >= 10) return 'poison';
  if (player.life <= 0) return 'life';
  return '';
}

export function getEliminationReason(player) {
  if (!player) return '';
  if (player.conceded) return 'conceded';
  if (player.manualKO) return 'manual';
  if (player.confirmedKO) return player.confirmedReason || getLethalCondition(player) || 'life';
  return '';
}

export function isPlayerEliminated(player) {
  return Boolean(getEliminationReason(player));
}

export function getAlivePlayers() {
  return lcState.players.filter(p => !isPlayerEliminated(p));
}

export function getSoleSurvivor() {
  if (lcState.playerCount < 2) return null;
  const alive = getAlivePlayers();
  return alive.length === 1 ? alive[0] : null;
}

function lcCheckLethalPrompt(player) {
  if (!player) return;
  const lethal = getLethalCondition(player);
  if (!lethal) {
    player.ignoreElimination = false;
    if (lcUiState.pendingLossPlayerId === player.id) {
      lcUiState.pendingLossPlayerId = null;
      lcUiState.pendingLossReason = '';
    }
    return;
  }
  if (!isPlayerEliminated(player) && !player.ignoreElimination) {
    lcUiState.pendingLossPlayerId = player.id;
    lcUiState.pendingLossReason = lethal;
  }
}

export function confirmPlayerDefeat(playerId, reason = '') {
  const p = lcState.players.find(x => x.id === playerId);
  if (!p) return null;
  p.confirmedKO = true;
  p.confirmedReason = reason || getLethalCondition(p) || 'life';
  p.ignoreElimination = false;
  if (lcUiState.pendingLossPlayerId === playerId) {
    lcUiState.pendingLossPlayerId = null;
    lcUiState.pendingLossReason = '';
  }
  lcPushLog(`${p.name} foi derrotado (K.O.)`, `${p.name} was defeated (K.O.)`, 'skull');
  if (getSoleSurvivor()) {
    lcUiState.victoryPromptDismissed = false;
  }
  lcPersist();
  return p;
}

export function declinePlayerDefeat(playerId) {
  const p = lcState.players.find(x => x.id === playerId);
  if (!p) return null;
  p.ignoreElimination = true;
  p.confirmedKO = false;
  p.confirmedReason = '';
  if (lcUiState.pendingLossPlayerId === playerId) {
    lcUiState.pendingLossPlayerId = null;
    lcUiState.pendingLossReason = '';
  }
  lcPushLog(`${p.name} continua no jogo (não perdeu)`, `${p.name} stayed in the game (did not lose)`, 'shield');
  lcPersist();
  return p;
}

export function getTurnOrderPosition(seatIndex) {
  const n = lcState.playerCount;
  return ((seatIndex - lcState.startingPlayerIndex + n) % n) + 1;
}

export function formatClockSeconds(totalSec) {
  const s = Math.max(0, Math.floor(Number(totalSec) || 0));
  const hrs = Math.floor(s / 3600);
  const mins = Math.floor((s % 3600) / 60);
  const secs = s % 60;
  if (hrs > 0) return `${hrs}:${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

export function setLifePlayerCount(nextCount) {
  const safeCount = LC_VALID_COUNTS.includes(Number(nextCount)) ? Number(nextCount) : 4;
  if (safeCount === lcState.playerCount) return lcState;
  lcState.playerCount = safeCount;
  lcState.players = lcMakePlayers(safeCount, lcState.startingLife, lcState.players);
  lcState.mySeatIndex = Math.min(lcState.mySeatIndex, safeCount - 1);
  lcState.startingPlayerIndex = Math.min(lcState.startingPlayerIndex, safeCount - 1);
  lcState.activePlayerIndex = lcState.startingPlayerIndex;
  lcState.turnNumber = 1;
  lcState.turnsTakenInCycle = 0;
  lcState.turnElapsedSec = 0;
  lcState.gameElapsedSec = 0;
  lcState.monarchId = '';
  lcState.initiativeId = '';
  lcState.turnHistory = [];
  lcState.historyLog = [];
  lcPushLog(`Mesa configurada para ${safeCount} jogadores (${lcState.startingLife} de vida)`, `Table set to ${safeCount} players (${lcState.startingLife} life)`, 'gear');
  lcUiState.activePlayerSheetId = null;
  lcUiState.pendingLossPlayerId = null;
  lcUiState.pendingLossReason = '';
  lcUiState.victoryPromptDismissed = false;
  lcUiState.confirmReset = false;
  lcPersist();
  return lcState;
}

export function setStartingLifeTotal(nextLife) {
  const safeLife = LC_VALID_LIFE.includes(Number(nextLife)) ? Number(nextLife) : 40;
  lcState.startingLife = safeLife;
  lcState.players = lcState.players.map(p => ({
    ...p,
    life: safeLife,
    poison: 0,
    cmdDamage: {},
    manualKO: false,
    conceded: false,
    confirmedKO: false,
    confirmedReason: '',
    ignoreElimination: false,
    cityBlessing: false,
    ringLevel: 0
  }));
  lcState.activePlayerIndex = lcState.startingPlayerIndex;
  lcState.turnNumber = 1;
  lcState.turnsTakenInCycle = 0;
  lcState.turnElapsedSec = 0;
  lcState.gameElapsedSec = 0;
  lcState.monarchId = '';
  lcState.initiativeId = '';
  lcState.turnHistory = [];
  lcState.historyLog = [];
  lcPushLog(`Vida inicial ajustada para ${safeLife}`, `Starting life set to ${safeLife}`, 'heart');
  lcUiState.activePlayerSheetId = null;
  lcUiState.pendingLossPlayerId = null;
  lcUiState.pendingLossReason = '';
  lcUiState.victoryPromptDismissed = false;
  lcUiState.confirmReset = false;
  lcPersist();
  return lcState;
}

export function setLayoutMode(mode) {
  if (!['tabletop', 'face2face', 'flat'].includes(mode)) return lcState;
  lcState.layoutMode = mode;
  lcPersist();
  return lcState;
}

export function resetLifeGame() {
  lcState.players = lcState.players.map(p => ({
    ...p,
    life: lcState.startingLife,
    poison: 0,
    cmdDamage: {},
    manualKO: false,
    conceded: false,
    confirmedKO: false,
    confirmedReason: '',
    ignoreElimination: false,
    cityBlessing: false,
    ringLevel: 0
  }));
  lcState.activePlayerIndex = lcState.startingPlayerIndex;
  lcState.turnNumber = 1;
  lcState.turnsTakenInCycle = 0;
  lcState.turnElapsedSec = 0;
  lcState.gameElapsedSec = 0;
  lcState.timersPaused = false;
  lcState.monarchId = '';
  lcState.initiativeId = '';
  lcState.dayNightState = 'day';
  lcState.turnHistory = [];
  lcState.historyLog = [];
  lcPushLog(`Nova partida iniciada (${lcState.playerCount}P · ${lcState.startingLife} vida)`, `New game started (${lcState.playerCount}P · ${lcState.startingLife} life)`, 'reset');
  lcUiState.activePlayerSheetId = null;
  lcUiState.pendingLossPlayerId = null;
  lcUiState.pendingLossReason = '';
  lcUiState.victoryPromptDismissed = false;
  lcUiState.confirmReset = false;
  lcUiState.lastToolResult = null;
  Object.values(lcUiState.deltas).forEach(entry => {
    if (entry && entry.timerId) clearTimeout(entry.timerId);
  });
  lcUiState.deltas = {};
  lcPersist();
  return lcState;
}

export function setMySeatIndex(index) {
  const safeIdx = Math.max(0, Math.min(lcState.playerCount - 1, Number(index) || 0));
  const prevIdx = Math.max(0, Math.min(lcState.playerCount - 1, Number(lcState.mySeatIndex) || 0));
  if (safeIdx === prevIdx) return lcState.players[safeIdx] || null;
  const prev = lcState.players[prevIdx];
  const next = lcState.players[safeIdx];
  const profileName = (state.playerName || '').trim().toLowerCase();
  const nextAlreadyProfile = Boolean(profileName && next && next.name.trim().toLowerCase() === profileName);
  if (prev && next && !nextAlreadyProfile) {
    const tmpName = prev.name;
    prev.name = next.name;
    next.name = tmpName;
    const fields = ['commander', 'partner', 'commanderArt', 'partnerArt', 'deckKey', 'friendUid'];
    for (const f of fields) {
      const tmp = prev[f];
      prev[f] = next[f];
      next[f] = tmp;
    }
  }
  lcState.mySeatIndex = safeIdx;
  if (next) {
    lcPushLog(`${next.name} movido para a posição ${safeIdx + 1} da mesa`, `${next.name} moved to table seat ${safeIdx + 1}`, 'user');
  }
  lcPersist();
  return next || null;
}

export function setStartingPlayer(index, { syncActive = true } = {}) {
  const safeIdx = Math.max(0, Math.min(lcState.playerCount - 1, Number(index) || 0));
  lcState.startingPlayerIndex = safeIdx;
  if (syncActive) {
    lcState.activePlayerIndex = safeIdx;
    lcState.turnNumber = 1;
    lcState.turnsTakenInCycle = 0;
    lcState.turnElapsedSec = 0;
    lcState.turnHistory = [];
  }
  const p = lcState.players[safeIdx];
  if (p) lcPushLog(`${p.name} definido como 1º a jogar`, `${p.name} set as starting player`, 'crown');
  lcPersist();
  return p;
}

export function randomizeStartingPlayer() {
  const idx = Math.floor(Math.random() * lcState.playerCount);
  const p = setStartingPlayer(idx, { syncActive: true });
  lcUiState.lastToolResult = {
    type: 'player',
    labelPt: 'Jogador Sorteado',
    labelEn: 'Random Player',
    value: p ? p.name : `Jogador ${idx + 1}`,
    playerIdx: idx
  };
  return p;
}

export function flipCoin() {
  const heads = Math.random() < 0.5;
  lcUiState.lastToolResult = {
    type: 'coin',
    labelPt: 'Cara ou Coroa',
    labelEn: 'Coin Toss',
    value: heads ? 'CARA' : 'COROA',
    valueEn: heads ? 'HEADS' : 'TAILS'
  };
  lcPushLog(`Moeda: ${heads ? 'Cara' : 'Coroa'}`, `Coin Toss: ${heads ? 'Heads' : 'Tails'}`, 'coin');
  lcPersist();
  return lcUiState.lastToolResult;
}

export function rollDie(sides) {
  const safeSides = LC_VALID_DICE.includes(Number(sides)) ? Number(sides) : 20;
  const val = Math.floor(Math.random() * safeSides) + 1;
  lcUiState.lastToolResult = {
    type: 'die',
    labelPt: `Dado d${safeSides}`,
    labelEn: `d${safeSides} Roll`,
    value: String(val),
    sides: safeSides
  };
  lcPushLog(`Rolou d${safeSides}: ${val}`, `Rolled d${safeSides}: ${val}`, 'dice');
  lcPersist();
  return lcUiState.lastToolResult;
}

export function renameLifePlayer(playerId, nextName) {
  const p = lcState.players.find(x => x.id === playerId);
  if (!p) return null;
  const clean = String(nextName || '').trim().slice(0, 24);
  p.name = clean || `Jogador ${p.seat + 1}`;
  lcPersist();
  return p;
}

export function getPlayerCommanderLabel(player) {
  if (!player) return '';
  const c1 = String(player.commander || '').trim();
  const c2 = String(player.partner || '').trim();
  if (c1 && c2) return `${c1} // ${c2}`;
  return c1 || c2 || '';
}

export function setPlayerCommander(playerId, { commander, partner, commanderArt, partnerArt, deckKey } = {}) {
  const p = lcState.players.find(x => x.id === playerId);
  if (!p) return null;
  if (typeof commander === 'string') p.commander = commander.trim().slice(0, 80);
  if (typeof partner === 'string') p.partner = partner.trim().slice(0, 80);
  if (typeof commanderArt === 'string') p.commanderArt = commanderArt.startsWith('https://') ? commanderArt : '';
  if (typeof partnerArt === 'string') p.partnerArt = partnerArt.startsWith('https://') ? partnerArt : '';
  if (typeof deckKey === 'string') p.deckKey = deckKey.trim().slice(0, 100);
  const lbl = getPlayerCommanderLabel(p);
  if (lbl) {
    lcPushLog(`${p.name}: comandante ${lbl}`, `${p.name}: commander ${lbl}`, 'card');
  }
  lcPersist();
  return p;
}

export function clearPlayerCommander(playerId, slot = 'all') {
  const p = lcState.players.find(x => x.id === playerId);
  if (!p) return null;
  if (slot === 'partner') {
    p.partner = '';
    p.partnerArt = '';
  } else {
    p.commander = '';
    p.commanderArt = '';
    p.partner = '';
    p.partnerArt = '';
    p.deckKey = '';
  }
  lcPersist();
  return p;
}

function lcRecordDelta(playerId, delta, onExpire) {
  const prev = lcUiState.deltas[playerId];
  if (prev && prev.timerId) clearTimeout(prev.timerId);
  const nextAmount = (prev ? prev.amount : 0) + delta;
  const timerId = setTimeout(() => {
    delete lcUiState.deltas[playerId];
    if (typeof onExpire === 'function') onExpire();
  }, 1900);
  lcUiState.deltas[playerId] = { amount: nextAmount, timerId };
}

export function adjustPlayerLife(playerId, delta, { onDeltaExpire } = {}) {
  const p = lcState.players.find(x => x.id === playerId);
  if (!p || !Number.isFinite(Number(delta))) return null;
  const step = Math.trunc(Number(delta));
  const before = p.life;
  p.life = Math.max(-999, Math.min(9999, p.life + step));
  lcRecordDelta(playerId, step, onDeltaExpire);
  lcPushLog(`${p.name}: ${step > 0 ? '+' : ''}${step} vida (${before} → ${p.life})`, `${p.name}: ${step > 0 ? '+' : ''}${step} life (${before} → ${p.life})`, step > 0 ? 'heart' : 'heartLoss');
  lcCheckLethalPrompt(p);
  lcPersist();
  return p;
}

export function adjustPlayerPoison(playerId, delta) {
  const p = lcState.players.find(x => x.id === playerId);
  if (!p || !Number.isFinite(Number(delta))) return null;
  const next = Math.max(0, Math.min(99, p.poison + Math.trunc(Number(delta))));
  if (next === p.poison) return p;
  p.poison = next;
  lcPushLog(`${p.name}: ${p.poison}/10 veneno`, `${p.name}: ${p.poison}/10 poison`, 'poison');
  lcCheckLethalPrompt(p);
  lcPersist();
  return p;
}

export function adjustCommanderDamage(targetId, sourceId, delta, { onDeltaExpire } = {}) {
  const target = lcState.players.find(x => x.id === targetId);
  const src = lcState.players.find(x => x.id === sourceId);
  if (!target || !sourceId || !Number.isFinite(Number(delta))) return null;
  const cur = Number(target.cmdDamage[sourceId]) || 0;
  const next = Math.max(0, Math.min(999, cur + Math.trunc(Number(delta))));
  const actualDelta = next - cur;
  if (actualDelta === 0) return target;

  if (next === 0) delete target.cmdDamage[sourceId];
  else target.cmdDamage[sourceId] = next;

  if (lcState.syncCmdToLife) {
    target.life = Math.max(-999, Math.min(9999, target.life - actualDelta));
    lcRecordDelta(targetId, -actualDelta, onDeltaExpire);
  }
  lcPushLog(
    `${target.name} sofreu ${actualDelta > 0 ? '+' : ''}${actualDelta} dano cmd de ${src ? src.name : sourceId} (${next}/21)`,
    `${target.name} took ${actualDelta > 0 ? '+' : ''}${actualDelta} cmd dmg from ${src ? src.name : sourceId} (${next}/21)`,
    'cmd'
  );
  lcCheckLethalPrompt(target);
  lcPersist();
  return target;
}

export function toggleManualKO(playerId) {
  const p = lcState.players.find(x => x.id === playerId);
  if (!p) return null;
  if (isPlayerEliminated(p)) {
    p.manualKO = false;
    p.conceded = false;
    p.confirmedKO = false;
    p.confirmedReason = '';
    p.ignoreElimination = Boolean(getLethalCondition(p));
    lcPushLog(`${p.name} voltou ao jogo`, `${p.name} revived`, 'spark');
  } else {
    p.manualKO = true;
    p.conceded = false;
    p.confirmedKO = false;
    p.confirmedReason = '';
    p.ignoreElimination = false;
    if (lcUiState.pendingLossPlayerId === playerId) {
      lcUiState.pendingLossPlayerId = null;
      lcUiState.pendingLossReason = '';
    }
    lcPushLog(`${p.name} marcado como DERROTADO (K.O.)`, `${p.name} marked as K.O. / Defeated`, 'skull');
    if (getSoleSurvivor()) {
      lcUiState.victoryPromptDismissed = false;
    }
  }
  lcPersist();
  return p;
}

export function togglePlayerConcede(playerId) {
  const p = lcState.players.find(x => x.id === playerId);
  if (!p) return null;
  if (p.conceded) {
    p.conceded = false;
    p.manualKO = false;
    p.confirmedKO = false;
    p.confirmedReason = '';
    p.ignoreElimination = Boolean(getLethalCondition(p));
    lcPushLog(`${p.name} voltou à partida (desfez concessão)`, `${p.name} rejoined (undid concede)`, 'spark');
  } else {
    p.conceded = true;
    p.manualKO = false;
    p.confirmedKO = false;
    p.confirmedReason = '';
    p.ignoreElimination = false;
    if (lcUiState.pendingLossPlayerId === playerId) {
      lcUiState.pendingLossPlayerId = null;
      lcUiState.pendingLossReason = '';
    }
    lcPushLog(`${p.name} concedeu a partida`, `${p.name} conceded the game`, 'flag');
    // If active player conceded and others are still playing, pass active seat to next alive player
    if (lcState.activePlayerIndex === p.seat) {
      const n = lcState.playerCount;
      for (let step = 1; step <= n; step++) {
        const cand = (p.seat + step) % n;
        if (!isPlayerEliminated(lcState.players[cand])) {
          lcState.activePlayerIndex = cand;
          lcState.turnElapsedSec = 0;
          break;
        }
      }
    }
    if (getSoleSurvivor()) {
      lcUiState.victoryPromptDismissed = false;
    }
  }
  lcPersist();
  return p;
}

export function toggleIgnoreElimination(playerId) {
  return toggleManualKO(playerId);
}

// Emblems & Tokens (Screenshot 3)
export function setMonarchPlayer(playerId) {
  lcState.monarchId = lcState.monarchId === playerId ? '' : playerId;
  const p = lcState.players.find(x => x.id === lcState.monarchId);
  if (p) lcPushLog(`${p.name} tornou-se O Monarca`, `${p.name} became The Monarch`, 'crown');
  lcPersist();
  return lcState.monarchId;
}

export function setInitiativePlayer(playerId) {
  lcState.initiativeId = lcState.initiativeId === playerId ? '' : playerId;
  const p = lcState.players.find(x => x.id === lcState.initiativeId);
  if (p) lcPushLog(`${p.name} tomou A Iniciativa`, `${p.name} took The Initiative`, 'initiative');
  lcPersist();
  return lcState.initiativeId;
}

export function toggleCityBlessing(playerId) {
  const p = lcState.players.find(x => x.id === playerId);
  if (!p) return false;
  p.cityBlessing = !p.cityBlessing;
  if (p.cityBlessing) lcPushLog(`${p.name} obteve Bênção da Cidade`, `${p.name} gained City's Blessing`, 'temple');
  lcPersist();
  return p.cityBlessing;
}

export function cycleRingLevel(playerId) {
  const p = lcState.players.find(x => x.id === playerId);
  if (!p) return 0;
  p.ringLevel = (p.ringLevel + 1) % 5;
  if (p.ringLevel > 0) lcPushLog(`${p.name}: O Anel (Nível ${p.ringLevel})`, `${p.name}: The Ring (Level ${p.ringLevel})`, 'ring');
  lcPersist();
  return p.ringLevel;
}

// Game & Battery Settings Toggles (Screenshot 4)
export function toggleSettingFlag(flag) {
  const allowed = [
    'commanderDamageEnabled',
    'syncCmdToLife',
    'poisonEnabled',
    'dayNightEnabled',
    'batterySaver',
    'lockRotation',
    'keepScreenAwake',
    'turnTimerEnabled',
    'gameTimerEnabled',
    'timersPaused'
  ];
  if (!allowed.includes(flag)) return false;
  lcState[flag] = !lcState[flag];
  lcPersist();
  return lcState[flag];
}

export function toggleDayNightState() {
  lcState.dayNightState = lcState.dayNightState === 'day' ? 'night' : 'day';
  lcPushLog(lcState.dayNightState === 'day' ? 'Mudou para DIA' : 'Mudou para NOITE', lcState.dayNightState === 'day' ? 'Switched to DAY' : 'Switched to NIGHT', lcState.dayNightState === 'day' ? 'sun' : 'moon');
  lcPersist();
  return lcState.dayNightState;
}

export function cycleGameTimerMinutes() {
  const idx = LC_VALID_GAME_MINS.indexOf(lcState.gameTimerMinutes);
  lcState.gameTimerMinutes = LC_VALID_GAME_MINS[(idx + 1) % LC_VALID_GAME_MINS.length];
  lcState.gameElapsedSec = 0;
  lcPersist();
  return lcState.gameTimerMinutes;
}

export function tickLifeTimers() {
  if (lcState.timersPaused) return false;
  let changed = false;
  if (lcState.turnTimerEnabled) {
    lcState.turnElapsedSec += 1;
    changed = true;
  }
  if (lcState.gameTimerEnabled) {
    lcState.gameElapsedSec += 1;
    changed = true;
  }
  if (changed && (lcState.turnElapsedSec % 10 === 0 || lcState.gameElapsedSec % 10 === 0)) {
    lcPersist();
  }
  return changed;
}

export function passTurn() {
  const n = lcState.playerCount;
  const aliveIndices = [];
  for (let i = 0; i < n; i++) {
    if (!isPlayerEliminated(lcState.players[i])) aliveIndices.push(i);
  }

  lcState.turnHistory.push({
    activePlayerIndex: lcState.activePlayerIndex,
    turnNumber: lcState.turnNumber,
    turnsTakenInCycle: lcState.turnsTakenInCycle,
    turnElapsedSec: lcState.turnElapsedSec
  });
  if (lcState.turnHistory.length > 24) lcState.turnHistory.shift();

  if (aliveIndices.length === 0) {
    const nextIdx = (lcState.activePlayerIndex + 1) % n;
    if (nextIdx === lcState.startingPlayerIndex) lcState.turnNumber += 1;
    lcState.activePlayerIndex = nextIdx;
    lcState.turnElapsedSec = 0;
    lcPersist();
    return lcState;
  }

  const prevOrder = getTurnOrderPosition(lcState.activePlayerIndex);
  let nextIdx = lcState.activePlayerIndex;
  for (let step = 1; step <= n; step++) {
    const candidate = (lcState.activePlayerIndex + step) % n;
    if (!isPlayerEliminated(lcState.players[candidate])) {
      nextIdx = candidate;
      break;
    }
  }
  const nextOrder = getTurnOrderPosition(nextIdx);
  if (nextOrder <= prevOrder) {
    lcState.turnNumber += 1;
  }
  lcState.activePlayerIndex = nextIdx;
  lcState.turnsTakenInCycle += 1;
  lcState.turnElapsedSec = 0;
  const active = lcState.players[nextIdx];
  if (active) lcPushLog(`Turno ${lcState.turnNumber} · Vez de ${active.name}`, `Turn ${lcState.turnNumber} · ${active.name}'s turn`, 'arrowRight');
  lcPersist();
  return lcState;
}

export function undoPassTurn() {
  if (!lcState.turnHistory.length) return false;
  const prev = lcState.turnHistory.pop();
  lcState.activePlayerIndex = Math.max(0, Math.min(lcState.playerCount - 1, prev.activePlayerIndex));
  lcState.turnNumber = Math.max(1, prev.turnNumber);
  lcState.turnsTakenInCycle = Math.max(0, prev.turnsTakenInCycle || 0);
  lcState.turnElapsedSec = Math.max(0, prev.turnElapsedSec || 0);
  lcPersist();
  return true;
}

export function setLifePlayerFriend(playerId, friendUid, friendName = '') {
  const p = lcState.players.find(x => x.id === playerId);
  if (!p) return null;
  const cleanUid = String(friendUid || '').trim().slice(0, 128);
  if (!cleanUid || p.friendUid === cleanUid) {
    p.friendUid = '';
    lcPersist();
    return p;
  }
  lcState.players.forEach(other => {
    if (other.id !== p.id && other.friendUid === cleanUid) other.friendUid = '';
  });
  p.friendUid = cleanUid;
  const cleanName = String(friendName || '').trim().slice(0, 24);
  if (cleanName) p.name = cleanName;
  lcPersist();
  return p;
}

export function buildMatchDraftFromLifeCounter() {
  const myIdx = Math.max(0, Math.min(lcState.playerCount - 1, Number(lcState.mySeatIndex) || 0));
  const mySeat = lcState.players[myIdx] || lcState.players[0];
  const others = lcState.players.filter((_, idx) => idx !== myIdx);
  const alive = lcState.players.filter(p => !isPlayerEliminated(p));
  const mySeatAlive = !isPlayerEliminated(mySeat);
  const soleWinner = alive.length === 1 ? alive[0] : null;
  const res = soleWinner
    ? (soleWinner.id === mySeat.id ? 'V' : 'D')
    : (mySeatAlive ? 'V' : 'D');
  const orderPos = getTurnOrderPosition(myIdx);
  const ordemMap = { 1: '1º a jogar', 2: '2º a jogar', 3: '3º a jogar', 4: '4º a jogar' };

  return {
    deck: mySeat.deckKey || getPlayerCommanderLabel(mySeat) || '',
    res,
    playerConceded: Boolean(mySeat && mySeat.conceded),
    ordem: ordemMap[orderPos] || '',
    turns: lcState.turnNumber > 1 ? String(lcState.turnNumber) : '',
    opponents: others.map(p => {
      const matchedFriend = resolveFriendByUidOrName(p.friendUid, p.name);
      const cleanName = /^Jogador \d+$|^Player \d+$/i.test(p.name) ? '' : p.name;
      return {
        cmd: getPlayerCommanderLabel(p) || '',
        player: matchedFriend ? matchedFriend.displayName : cleanName,
        winner: Boolean(soleWinner && soleWinner.id === p.id),
        conceded: Boolean(p.conceded),
        friendUid: matchedFriend ? matchedFriend.uid : (p.friendUid || '')
      };
    })
  };
}
