import { isEn, tr } from '../../services/i18n.service.js';
import { MANA_DEFS } from '../constants/mana-identity.data.js';
import { ARCHETYPE_DEFS } from '../constants/archetypes.data.js';
import { deckMeta, saveDeckMeta, pruneDeckMetaEntry } from '../decks/deck-style.service.js';
import { getSavedDecklistText } from '../../services/decklist-storage.service.js';
import {
  formatBracketBadgeLabel,
  getBracketTierName,
  getGameChangerCategory,
  isPermanentFastManaGC
} from './commander-brackets.data.js';

export const daUiState = {
  selectedDeckKey: '',
  rawText: '',
  thresholdOverride: null, // null = auto (commander CMC), or 2..6
  loading: false,
  goldfishLoading: false,
  showEditor: true,
  initialized: false,
  error: '',
  analysis: null, // full analysis object
  goldfishSeat: 'early', // 'early' (1st-2nd) | 'late' (3rd-4th) — PVDDR seat-aware mulligan
  goldfish: null // { library, hand, turn, mulligans, eval }
};


export function hydrateSavedAnalysisForView(deckKey) {
  const saved = getSavedDeckAnalysis(deckKey);
  if (!saved) return null;

  const pkgLabels = {
    lands: tr('Terrenos', 'Lands'),
    ramp: tr('Ramp (Aceleração)', 'Ramp'),
    draw: tr('Card Draw (Compras)', 'Card Draw'),
    interaction: tr('Interação & Remoção', 'Interaction'),
    tutors: tr('Tutores', 'Tutors'),
    theme: tr('Sinergia & Tema', 'Theme & Synergy')
  };

  const packages = Array.isArray(saved.packages)
    ? saved.packages.map(p => ({ ...p, label: pkgLabels[p.key] || p.key }))
    : [];

  const colorBalance = (saved.landbase && Array.isArray(saved.landbase.colorBalance))
    ? saved.landbase.colorBalance.map(cb => {
        const def = MANA_DEFS[cb.code] || MANA_DEFS.W;
        return {
          ...cb,
          label: isEn() ? def.en : def.pt,
          bg: def.bg,
          fg: def.fg,
          svg: def.svg
        };
      })
    : [];

  const archKey = saved.detectedArchetype?.key || 'midrange';
  const bNum = Number(saved.bracket?.num) || 2;
  const savedGcs = Array.isArray(saved.bracket?.gameChangers) ? saved.bracket.gameChangers : [];
  const hydratedFastMana = Array.isArray(saved.bracket?.permanentFastMana)
    ? saved.bracket.permanentFastMana
    : savedGcs.filter(name => isPermanentFastManaGC(name));
  const hydratedByCat = (saved.bracket && saved.bracket.gameChangersByCategory && typeof saved.bracket.gameChangersByCategory === 'object')
    ? saved.bracket.gameChangersByCategory
    : savedGcs.reduce((acc, name) => {
        const cat = getGameChangerCategory(name);
        if (cat && acc[cat]) acc[cat].push(name);
        return acc;
      }, { disruption: [], tutors: [], resource: [], fast_mana: [], combo: [] });

  return {
    ...saved,
    bracket: {
      ...(saved.bracket || {}),
      num: bNum,
      tierName: getBracketTierName(bNum),
      label: formatBracketBadgeLabel(bNum),
      gameChangers: savedGcs,
      gameChangersByCategory: hydratedByCat,
      permanentFastMana: hydratedFastMana,
      mldCards: Array.isArray(saved.bracket?.mldCards) ? saved.bracket.mldCards : [],
      extraTurnCards: Array.isArray(saved.bracket?.extraTurnCards) ? saved.bracket.extraTurnCards : [],
      reasons: Array.isArray(saved.bracket?.reasons) ? saved.bracket.reasons : []
    },
    packages,
    landbase: {
      ...(saved.landbase || {}),
      colorBalance
    },
    detectedArchetype: {
      key: archKey,
      reason: saved.detectedArchetype?.reason || '',
      def: ARCHETYPE_DEFS[archKey] || ARCHETYPE_DEFS.midrange
    },
    crossInsights: [],
    notFound: [],
    classifiedCards: null,
    isHydratedSnapshot: true
  };
}

export function selectDeckForAnalyzer(deckKey) {
  const clean = String(deckKey || '').trim();
  daUiState.selectedDeckKey = clean;
  daUiState.rawText = getSavedDecklistText(clean);
  daUiState.error = '';
  daUiState.goldfish = null;
  daUiState.initialized = true;
  if (clean) {
    const hydrated = hydrateSavedAnalysisForView(clean);
    daUiState.analysis = hydrated;
    daUiState.showEditor = !hydrated;
  } else {
    daUiState.analysis = null;
    daUiState.showEditor = true;
  }
  return daUiState.analysis;
}

export function ensureAnalyzerInitialState(editableDecks = []) {
  if (daUiState.initialized) return;
  daUiState.initialized = true;
  if (daUiState.selectedDeckKey) {
    if (!daUiState.analysis) {
      const hydrated = hydrateSavedAnalysisForView(daUiState.selectedDeckKey);
      if (hydrated) {
        daUiState.analysis = hydrated;
        daUiState.showEditor = false;
      }
    }
    if (!daUiState.rawText) daUiState.rawText = getSavedDecklistText(daUiState.selectedDeckKey);
    return;
  }
  // Auto-open the first deck that already has a saved analysis so user sees it immediately
  const firstAnalyzed = (Array.isArray(editableDecks) ? editableDecks : [])
    .find(d => d && d.deck && getSavedDeckAnalysis(d.deck));
  if (firstAnalyzed) {
    selectDeckForAnalyzer(firstAnalyzed.deck);
    return;
  }
  // Otherwise restore any unsaved standalone draft
  const draft = getSavedDecklistText(DA_DRAFT_KEY);
  if (draft) {
    daUiState.rawText = draft;
    daUiState.showEditor = true;
  }
}

// ============================================================================
// Compact Deck Analysis Persistence on deckMeta[deckKey].deckAnalysis
// (Synced automatically to localStorage, .json Backup, and Firebase Cloud!)
// ============================================================================
export function summarizeDeckAnalysis(analysis) {
  if (!analysis || !analysis.power || !analysis.bracket) return null;
  const clip = (arr, max = 18) => (Array.isArray(arr) ? arr.slice(0, max).map(s => String(s || '')) : []);
  const b = analysis.breakdowns || {};
  const pkgs = Array.isArray(analysis.packages)
    ? analysis.packages.map(p => ({
        key: String(p.key || ''),
        count: Number(p.count) || 0,
        target: Number(p.target) || 0,
        pOpen: Number(p.pOpen) || 0,
        pTurn4: Number(p.pTurn4) || 0,
        pMull1: Number(p.pMull1) || 0,
        status: String(p.status || 'warn')
      }))
    : [];

  const colorBalance = (analysis.landbase && Array.isArray(analysis.landbase.colorBalance))
    ? analysis.landbase.colorBalance.map(cb => ({
        code: String(cb.code || ''),
        pips: Number(cb.pips) || 0,
        pipPct: Number(cb.pipPct) || 0,
        sources: Number(cb.sources) || 0,
        idealSources: Number(cb.idealSources) || 0,
        delta: Number(cb.delta) || 0,
        status: String(cb.status || 'balanced')
      }))
    : [];

  const karsten = analysis.karsten
    ? {
        recommendedLands: Number(analysis.karsten.recommendedLands) || 37,
        effectiveLands: Number(analysis.karsten.effectiveLands) || Number(analysis.lands) || 0,
        landDelta: Number(analysis.karsten.landDelta) || 0,
        cheapEngines: Number(analysis.karsten.cheapEngines) || 0,
        colorAlerts: Array.isArray(analysis.karsten.colorAlerts)
          ? analysis.karsten.colorAlerts.slice(0, 4).map(a => ({
              code: String(a.code || ''),
              pips: Number(a.pips) || 1,
              turn: Number(a.turn) || 2,
              required: Number(a.required) || 14,
              have: Number(a.have) || 0,
              shortfall: Number(a.shortfall) || 0,
              card: String(a.card || '')
            }))
          : []
      }
    : null;

  const roleProfile = analysis.roleProfile
    ? {
        key: String(analysis.roleProfile.key || 'pivot'),
        confidence: Number(analysis.roleProfile.confidence) || 0
      }
    : null;

  const quadrants = analysis.quadrants
    ? {
        developing: { score: Number(analysis.quadrants.developing?.score) || 0, count: Number(analysis.quadrants.developing?.count) || 0, cards: clip(analysis.quadrants.developing?.cards, 40) },
        parity: { score: Number(analysis.quadrants.parity?.score) || 0, count: Number(analysis.quadrants.parity?.count) || 0, cards: clip(analysis.quadrants.parity?.cards, 40) },
        winning: { score: Number(analysis.quadrants.winning?.score) || 0, count: Number(analysis.quadrants.winning?.count) || 0, cards: clip(analysis.quadrants.winning?.cards, 40) },
        behind: { score: Number(analysis.quadrants.behind?.score) || 0, count: Number(analysis.quadrants.behind?.count) || 0, cards: clip(analysis.quadrants.behind?.cards, 40) },
        strongestKey: String(analysis.quadrants.strongestKey || 'developing'),
        weakestKey: String(analysis.quadrants.weakestKey || 'behind')
      }
    : null;

  return {
    version: 5,
    analyzedAt: analysis.analyzedAt || new Date().toISOString(),
    totalCards: Number(analysis.totalCards) || 0,
    lands: Number(analysis.lands) || 0,
    mdfcLands: Number(analysis.mdfcLands) || 0,
    nonLands: Number(analysis.nonLands) || 0,
    avgMv: Math.round((Number(analysis.avgMv) || 0) * 100) / 100,
    threshold: Number(analysis.threshold) || 4,
    commanders: clip(analysis.commanders, 2),
    power: {
      overall: Number(analysis.power.overall) || 0,
      lethality: Number(analysis.power.lethality) || 0,
      speed: Number(analysis.power.speed) || 0,
      consistency: Number(analysis.power.consistency) || 0,
      interaction: Number(analysis.power.interaction) || 0
    },
    breakdowns: {
      lethality: {
        commanderStrength: Number(b.lethality?.commanderStrength) || 0,
        combos: clip(b.lethality?.combos, 8),
        finishers: clip(b.lethality?.finishers, 12),
        gameChangers: clip(b.lethality?.gameChangers, 14)
      },
      speed: {
        avgMv: Math.round((Number(b.speed?.avgMv ?? analysis.avgMv) || 0) * 100) / 100,
        paceKey: String(b.speed?.paceKey || 'balanced'),
        lowMvRampCount: Number(b.speed?.lowMvRampCount) || 0,
        lowMvRampCards: clip(b.speed?.lowMvRampCards, 16),
        rampCount: Number(b.speed?.rampCount) || 0,
        rampCards: clip(b.speed?.rampCards, 18)
      },
      consistency: {
        tutorCount: Number(b.consistency?.tutorCount) || 0,
        tutorCards: clip(b.consistency?.tutorCards, 12),
        drawCount: Number(b.consistency?.drawCount) || 0,
        drawCards: clip(b.consistency?.drawCards, 18),
        onCurveProb: Number(analysis.landbase?.onCurveProb) || 0
      },
      interaction: {
        interactionCount: Number(b.interaction?.interactionCount) || 0,
        interactionCards: clip(b.interaction?.interactionCards, 18),
        boardWipesCount: Number(b.interaction?.boardWipesCount) || 0,
        boardWipeCards: clip(b.interaction?.boardWipeCards, 10),
        freeInteractionCount: Number(b.interaction?.freeInteractionCount) || 0,
        freeInteractionCards: clip(b.interaction?.freeInteractionCards, 10),
        staxCount: Number(b.interaction?.staxCount) || 0,
        staxCards: clip(b.interaction?.staxCards, 10)
      }
    },
    bracket: {
      num: Number(analysis.bracket.num) || 2,
      subTier: String(analysis.bracket.subTier || 'Mid'),
      tierName: String(analysis.bracket.tierName || getBracketTierName(analysis.bracket.num)),
      label: String(analysis.bracket.label || formatBracketBadgeLabel(analysis.bracket.num)),
      gameChangers: clip(analysis.bracket.gameChangers, 20),
      gameChangersByCategory: {
        disruption: clip(analysis.bracket.gameChangersByCategory?.disruption, 12),
        tutors: clip(analysis.bracket.gameChangersByCategory?.tutors, 12),
        resource: clip(analysis.bracket.gameChangersByCategory?.resource, 12),
        fast_mana: clip(analysis.bracket.gameChangersByCategory?.fast_mana, 12),
        combo: clip(analysis.bracket.gameChangersByCategory?.combo, 6)
      },
      permanentFastMana: clip(analysis.bracket.permanentFastMana, 12),
      mldCards: clip(analysis.bracket.mldCards, 8),
      extraTurnCards: clip(analysis.bracket.extraTurnCards, 8),
      combos: clip(analysis.bracket.combos, 8),
      reasons: clip(analysis.bracket.reasons, 6)
    },
    packages: pkgs,
    landbase: {
      onCurveProb: Number(analysis.landbase?.onCurveProb) || 0,
      manaScrewProb: Number(analysis.landbase?.manaScrewProb) || 0,
      manaFloodProb: Number(analysis.landbase?.manaFloodProb) || 0,
      rampHotGarbage: Number(analysis.landbase?.rampHotGarbage) || 0,
      colorBalance
    },
    curveCounts: Array.isArray(analysis.curveCounts) ? analysis.curveCounts.slice(0, 8).map(n => Number(n) || 0) : [],
    recommendedCurve: Array.isArray(analysis.recommendedCurve) ? analysis.recommendedCurve.slice(0, 8).map(n => Number(n) || 0) : [],
    detectedArchetype: analysis.detectedArchetype
      ? {
          key: String(analysis.detectedArchetype.key || 'midrange'),
          reason: String(analysis.detectedArchetype.reason || '')
        }
      : { key: 'midrange', reason: '' },
    karsten,
    roleProfile,
    quadrants
  };
}

export function saveDeckAnalysisToMeta(deckKey, analysis) {
  const clean = String(deckKey || '').trim();
  if (!clean || !analysis) return null;
  const compact = summarizeDeckAnalysis(analysis);
  if (!compact) return null;
  if (!deckMeta[clean] || typeof deckMeta[clean] !== 'object') {
    deckMeta[clean] = {};
  }
  deckMeta[clean].deckAnalysis = compact;
  saveDeckMeta();
  return compact;
}

export function getSavedDeckAnalysis(deckKey) {
  const clean = String(deckKey || '').trim();
  if (!clean) return null;
  const direct = deckMeta[clean] && deckMeta[clean].deckAnalysis ? deckMeta[clean].deckAnalysis : null;
  if (direct && direct.power && direct.bracket) return direct;
  const stripped = clean.replace(/\s*\((?:emprestado|borrowed)\)/i, '').trim();
  const fallback = deckMeta[stripped] && deckMeta[stripped].deckAnalysis ? deckMeta[stripped].deckAnalysis : null;
  return (fallback && fallback.power && fallback.bracket) ? fallback : null;
}

export function clearSavedDeckAnalysis(deckKey) {
  const clean = String(deckKey || '').trim();
  if (!clean || !deckMeta[clean]) return false;
  if (deckMeta[clean].deckAnalysis) {
    delete deckMeta[clean].deckAnalysis;
    pruneDeckMetaEntry(clean);
    saveDeckMeta();
    return true;
  }
  return false;
}

