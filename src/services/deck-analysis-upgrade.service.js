import { getFilteredMatches } from '../lib/data/matches.repository.js';
import { calcStats, calcTurnStats } from '../lib/stats/stats.utils.js';
import {
  daUiState,
  getSavedDeckAnalysis,
  saveDeckAnalysisToMeta
} from '../lib/deck-analysis/deck-analysis-meta.js';
import { analyzeResolvedDeck } from '../lib/deck-analysis/deck-scoring.js';
import {
  getAllSavedDecklists,
  getSavedDecklistText,
  getDeckOperationalThreshold
} from './decklist-storage.service.js';
import { loadDeckCardsForPage } from './scryfall-collection.service.js';

export const ANALYSIS_SCHEMA_VERSION = 5;

const inFlightDecks = new Set();
const attemptedDecks = new Set();
let queueRunning = false;
const pendingQueue = [];

export function needsDeckAnalysisUpgrade(deckKey) {
  const clean = String(deckKey || '').trim();
  if (!clean) return false;
  const raw = getSavedDecklistText(clean);
  if (!raw || !raw.trim()) return false;
  const saved = getSavedDeckAnalysis(clean);
  if (!saved) return true;
  return (Number(saved.version) || 0) < ANALYSIS_SCHEMA_VERSION;
}

export function isDeckAnalysisUpgrading(deckKey) {
  const clean = String(deckKey || '').trim();
  return Boolean(clean && inFlightDecks.has(clean));
}

function buildMatchStatsForDeck(deckKey) {
  const dm = getFilteredMatches().filter(m => m.deck === deckKey);
  if (!dm.length) return null;
  const st = calcStats(dm);
  const p4 = calcStats(dm.filter(m => m.pod >= 4));
  const ts = calcTurnStats(dm);
  return { games: st.total, wr: st.wr, p4, avgWinTurns: ts.winAvg };
}

export async function upgradeSingleDeckAnalysis(deckKey, { onDone = null } = {}) {
  const clean = String(deckKey || '').trim();
  if (!clean || inFlightDecks.has(clean) || !needsDeckAnalysisUpgrade(clean)) return null;

  inFlightDecks.add(clean);
  attemptedDecks.add(clean);
  try {
    const entry = await loadDeckCardsForPage(clean);
    if (!entry || !Array.isArray(entry.cards) || !entry.cards.length) return null;
    const deckMatchStats = buildMatchStatsForDeck(clean);
    const analysis = analyzeResolvedDeck(entry.cards, {
      thresholdOverride: getDeckOperationalThreshold(clean),
      deckMatchStats,
      notFound: entry.notFound || []
    });
    saveDeckAnalysisToMeta(clean, analysis);
    if (daUiState.selectedDeckKey === clean) {
      daUiState.analysis = analysis;
      daUiState.rawText = getSavedDecklistText(clean);
      daUiState.goldfish = null;
    }
    if (typeof onDone === 'function') onDone(analysis, clean);
    return analysis;
  } catch (_) {
    return null;
  } finally {
    inFlightDecks.delete(clean);
  }
}

async function drainUpgradeQueue(onEachDone, delayMs) {
  if (queueRunning) return;
  queueRunning = true;
  try {
    while (pendingQueue.length) {
      const dk = pendingQueue.shift();
      if (!dk || !needsDeckAnalysisUpgrade(dk)) continue;
      await upgradeSingleDeckAnalysis(dk, { onDone: onEachDone });
      if (pendingQueue.length && delayMs > 0) {
        await new Promise(resolve => setTimeout(resolve, delayMs));
      }
    }
  } finally {
    queueRunning = false;
  }
}

export function scheduleAllDecksAnalysisUpgrade({ onEachDone = null, delayMs = 350 } = {}) {
  const allLists = getAllSavedDecklists();
  const keys = Object.keys(allLists);
  for (const dk of keys) {
    if (!dk || attemptedDecks.has(dk) || inFlightDecks.has(dk)) continue;
    if (!needsDeckAnalysisUpgrade(dk)) continue;
    if (!pendingQueue.includes(dk)) pendingQueue.push(dk);
  }
  if (pendingQueue.length) {
    drainUpgradeQueue(onEachDone, delayMs);
  }
}
