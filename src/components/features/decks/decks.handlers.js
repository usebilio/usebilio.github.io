import { state, getActiveFormat, createEmptyDecklistFilters } from '../../../lib/state/store.js';
import { isEn, tr } from '../../../services/i18n.service.js';
import { getMatches, getFilteredMatches, reassignDeckMatches } from '../../../lib/data/matches.repository.js';
import { MANA_ORDER } from '../../../lib/constants/mana-identity.data.js';
import {
  favoriteDecks,
  saveFavoriteDecks,
  deckStyles,
  saveDeckStyles,
  deckMeta,
  saveDeckMeta,
  registerDeck,
  unregisterDeck,
  resolveUniqueNewDeckKey,
  getDeckCommanderInfo,
  getDeckColorIdentity,
  getEnemyCmdColorIdentity,
  deckDisplayName,
  pruneDeckMetaEntry,
  addDeckFolder,
  setDeckFolder,
  renameDeckFolder,
  deleteDeckFolder
} from '../../../lib/decks/deck-style.service.js';
import { calcStats, calcTurnStats } from '../../../lib/stats/stats.utils.js';
import {
  daUiState,
  saveDeckAnalysisToMeta,
  clearSavedDeckAnalysis,
  selectDeckForAnalyzer
} from '../../../lib/deck-analysis/deck-analysis-meta.js';
import {
  getAllSavedDecklists,
  getSavedDecklistText,
  saveDecklistText,
  getDeckCardsCacheEntry,
  setDeckCardsCacheEntry,
  addDeckCustomCategory,
  removeDeckCustomCategory,
  setDeckCardCategory,
  setDeckCardPrint,
  clearDeckCardPrint,
  getDeckCompanionName,
  setDeckCompanionName,
  getDeckThemePackages,
  addDeckThemePackage,
  removeDeckThemePackage,
  getDeckCardPackageMap,
  assignCardToPackage,
  replaceDeckCardPackageMap,
  getDeckTargetBracket,
  setDeckTargetBracket,
  getDeckOperationalThreshold,
  setDeckOperationalThreshold,
  toggleDeckCardTag,
  getDeckOwnedMap,
  toggleDeckCardOwned,
  setAllDeckCardsOwned,
  setDeckPrimer,
  recordDeckChangelogDiff,
  pushDeckHistorySnapshot,
  popDeckUndoSnapshot,
  popDeckRedoSnapshot,
  setDeckConstructedArchetype,
  saveDeckSideboardGuideEntry,
  deleteDeckSideboardGuideEntry
} from '../../../services/decklist-storage.service.js';
import {
  parseDecklistText,
  normalizeCardLookupName,
  appendCardToDecklistSection,
  removeCardFromDecklistZone,
  removeCardEntryFromDecklist,
  replaceCardEntryInDecklist,
  keepPreferredVariantInDecklist,
  setDeckCommandersInText,
  updateCardQtyInDecklist,
  moveCardZoneInDecklist,
  applyAutoBasicsToDecklist
} from '../../../lib/deck-analysis/decklist-parser.js';
import {
  fetchDeckCardsFromScryfall,
  fetchCardPrintsFromScryfall,
  loadDeckCardsForPage,
  searchScryfallCardsForBuilder,
  searchScryfallCardsPaginated,
  searchOfficialGameChangersPaginated,
  cacheScryfallSimpleCard,
  getCommanderPreviewCards,
  loadCommanderPreviewCards
} from '../../../services/scryfall-collection.service.js';
import {
  getGameChangerCategory,
  getGameChangerCategoryLabel,
  evaluateDeckGameChangersStatus,
  getBracketDef
} from '../../../lib/deck-analysis/commander-brackets.data.js';
import {
  isDeckCommanderCard,
  getCommanderTemplateBlueprint,
  computeAutoBasicsDistribution
} from '../../../lib/deck-analysis/deck-grouping.js';
import { THEME_PACKAGE_CATALOG, resolveThemeCatalogItem, resolveThemePackageAssignments } from '../../../lib/deck-analysis/theme-packages.data.js';
import {
  canCardBeCommander,
  canPairAsCommanders,
  getMaxCopiesForCard,
  validateCardAddition
} from '../../../lib/deck-analysis/deck-legality.js';
import { analyzeResolvedDeck } from '../../../lib/deck-analysis/deck-scoring.js';
import { todayIso, sanitizeDeckUrl } from '../../../lib/utils/formatters.js';
import { showToast } from '../../ui/toast.js';

function ensureEmptyDeckCommanderPreview(deckKey, render) {
  const cleanKey = String(deckKey || '').trim();
  if (!cleanKey || getSavedDecklistText(cleanKey)) return;
  const activeFmt = getActiveFormat();
  if (!activeFmt || !activeFmt.cmdFormat) return;
  const info = getDeckCommanderInfo(cleanKey);
  const cmdNames = [info.cmd1, info.partner ? info.cmd2 : ''].map(s => String(s || '').trim()).filter(Boolean);
  if (!cmdNames.length) return;
  loadCommanderPreviewCards(cleanKey, cmdNames).then(cards => {
    if (cards && cards.length) render();
  });
}

function ensureCommanderSeedInRaw(deckKey, curRaw) {
  const existing = String(curRaw || '');
  if (existing.trim()) return { baseRaw: existing, extraCmdCards: [] };
  const activeFmt = getActiveFormat();
  if (!activeFmt || !activeFmt.cmdFormat) return { baseRaw: '', extraCmdCards: [] };
  const info = getDeckCommanderInfo(deckKey);
  const cmdNames = [info.cmd1, info.partner ? info.cmd2 : ''].map(s => String(s || '').trim()).filter(Boolean);
  if (!cmdNames.length) return { baseRaw: '', extraCmdCards: [] };
  const lines = ['Commander', ...cmdNames.map(n => `1 ${n}`), ''];
  return {
    baseRaw: `${lines.join('\n')}\n`,
    extraCmdCards: getCommanderPreviewCards(deckKey)
  };
}

function rebuildLiveCardsFromRaw(deckKey, nextRawText, extraKnownCards = []) {
  const entries = parseDecklistText(nextRawText);
  const cache = getDeckCardsCacheEntry(deckKey);
  const byInput = new Map();
  const byFlavor = new Map();
  const byName = new Map();
  const indexCard = c => {
    if (!c || !c.name) return;
    const nLow = normalizeCardLookupName(c.name).toLowerCase();
    const fLow = normalizeCardLookupName(c.flavorName || '').toLowerCase();
    const iLow = normalizeCardLookupName(c.inputName || '').toLowerCase();
    if (iLow && !byInput.has(iLow)) byInput.set(iLow, c);
    if (fLow && !byFlavor.has(fLow)) byFlavor.set(fLow, c);
    if (nLow && !byName.has(nLow)) byName.set(nLow, c);
  };
  if (cache && Array.isArray(cache.cards)) {
    for (const c of cache.cards) indexCard(c);
  }
  for (const c of (Array.isArray(extraKnownCards) ? extraKnownCards : [])) {
    if (c && c.name) {
      cacheScryfallSimpleCard(c);
      indexCard(c);
    }
  }
  const prevNotFoundSet = new Set(
    (cache && Array.isArray(cache.notFound) ? cache.notFound : [])
      .map(n => normalizeCardLookupName(n).toLowerCase())
      .filter(Boolean)
  );
  const resolved = [];
  const stillNotFound = [];
  const stillNotFoundLow = new Set();
  let hasMissing = false;
  for (const e of entries) {
    const eLow = normalizeCardLookupName(e.name).toLowerCase();
    const known = byInput.get(eLow) || byFlavor.get(eLow) || byName.get(eLow) || null;
    if (known) {
      resolved.push({
        ...known,
        inputName: normalizeCardLookupName(e.name),
        qty: e.qty,
        isCommander: Boolean(e.isCommander),
        isCompanion: Boolean(e.isCompanion),
        isSideboard: Boolean(e.isSideboard),
        isWishlist: Boolean(e.isWishlist)
      });
    } else if (prevNotFoundSet.has(eLow)) {
      // Already known to be unresolved on Scryfall — preserve in notFound without re-fetching!
      if (!stillNotFoundLow.has(eLow)) {
        stillNotFoundLow.add(eLow);
        stillNotFound.push(e.name);
      }
    } else {
      hasMissing = true;
    }
  }
  return { resolved, hasMissing, stillNotFound };
}

function computeDecklistDiffSummary(prevRaw, nextRaw) {
  const toMap = raw => {
    const m = new Map();
    for (const e of parseDecklistText(raw || '')) {
      if (e.isWishlist) continue;
      const k = normalizeCardLookupName(e.name).toLowerCase();
      const prev = m.get(k);
      m.set(k, { name: e.name, qty: (prev ? prev.qty : 0) + (Number(e.qty) || 1) });
    }
    return m;
  };
  const a = toMap(prevRaw);
  const b = toMap(nextRaw);
  const added = [];
  const removed = [];
  for (const [k, bv] of b.entries()) {
    const av = a.get(k);
    const diff = bv.qty - (av ? av.qty : 0);
    if (diff > 0) added.push(diff > 1 ? `${diff}× ${bv.name}` : bv.name);
  }
  for (const [k, av] of a.entries()) {
    const bv = b.get(k);
    const diff = av.qty - (bv ? bv.qty : 0);
    if (diff > 0) removed.push(diff > 1 ? `${diff}× ${av.name}` : av.name);
  }
  return { added, removed };
}

function commitDecklistEdit(deckKey, nextRawText, render, { extraKnownCards = [], syncCommanderCards = null, skipHistory = false } = {}) {
  const cleanKey = String(deckKey || '').trim();
  if (!cleanKey) return;
  const prevRaw = getSavedDecklistText(cleanKey);
  if (prevRaw !== nextRawText) {
    if (!skipHistory) pushDeckHistorySnapshot(cleanKey, prevRaw);
    const { added, removed } = computeDecklistDiffSummary(prevRaw, nextRawText);
    if (added.length || removed.length) recordDeckChangelogDiff(cleanKey, added, removed);
  }
  saveDecklistText(cleanKey, nextRawText);
  state.deckXrayDecklistDraft = nextRawText;
  state.deckXrayDecklistDraftDeck = cleanKey;

  if (Array.isArray(syncCommanderCards)) {
    const cur = deckMeta[cleanKey] ? { ...deckMeta[cleanKey] } : {};
    if (syncCommanderCards.length >= 1) {
      cur.cmdCustom = true;
      cur.cmd1 = syncCommanderCards[0].name;
      cur.partner = syncCommanderCards.length >= 2;
      cur.cmd2 = syncCommanderCards.length >= 2 ? syncCommanderCards[1].name : '';
      const mergedCols = new Set();
      syncCommanderCards.forEach(c => (Array.isArray(c.colorIdentity) ? c.colorIdentity : []).forEach(col => mergedCols.add(col)));
      cur.colorsCustom = true;
      cur.colors = MANA_ORDER.filter(c => mergedCols.has(c));
    }
    deckMeta[cleanKey] = cur;
    saveDeckMeta();
  }

  const { resolved, hasMissing, stillNotFound } = rebuildLiveCardsFromRaw(cleanKey, nextRawText, extraKnownCards);
  if (!hasMissing) {
    setDeckCardsCacheEntry(cleanKey, nextRawText, resolved, stillNotFound);
    if (resolved.length) {
      const dm = getFilteredMatches().filter(m => m.deck === cleanKey);
      const st = calcStats(dm);
      const p4 = calcStats(dm.filter(m => m.pod >= 4));
      const ts = calcTurnStats(dm);
      const deckMatchStats = dm.length ? { games: st.total, wr: st.wr, p4, avgWinTurns: ts.winAvg } : null;
      const analysis = analyzeResolvedDeck(resolved, {
        thresholdOverride: getDeckOperationalThreshold(cleanKey),
        deckMatchStats
      });
      saveDeckAnalysisToMeta(cleanKey, analysis);
      if (daUiState.selectedDeckKey === cleanKey) {
        daUiState.rawText = nextRawText;
        daUiState.analysis = analysis;
        daUiState.goldfish = null;
      }
    }
    render();
  } else {
    if (resolved.length) setDeckCardsCacheEntry(cleanKey, nextRawText, resolved, stillNotFound);
    render();
    loadDeckCardsForPage(cleanKey, { force: true }).then(entry => {
      if (entry && Array.isArray(entry.cards) && entry.cards.length) {
        const analysis = analyzeResolvedDeck(entry.cards, {
          thresholdOverride: getDeckOperationalThreshold(cleanKey)
        });
        saveDeckAnalysisToMeta(cleanKey, analysis);
      }
      render();
    });
  }
}

async function runDeckBuilderSearch(deckKey, rawQuery, render) {
  const cleanKey = String(deckKey || '').trim();
  const q = String(rawQuery || '').trim();
  state.deckBuilderOpen = true;
  state.deckBuilderQuery = q;
  state.deckBuilderError = '';
  if (!q) {
    state.deckBuilderResults = [];
    render();
    return;
  }

  const formatKey = state.format || 'commander';
  const activeFmt = getActiveFormat();
  const isCmdFormat = Boolean(activeFmt && activeFmt.cmdFormat);
  const cache = getDeckCardsCacheEntry(cleanKey);
  const cards = (cache && Array.isArray(cache.cards)) ? cache.cards : [];
  const hasExplicit = cards.some(c => !c.isWishlist && !c.isSideboard && Boolean(c.isCommander));
  const cmds = cards.filter(c => !c.isWishlist && !c.isSideboard && isDeckCommanderCard(c, cleanKey, formatKey, hasExplicit));

  // When searching specifically for commanders (is:commander) and user wants to pick/replace, don't lock to old colors
  const searchingCommanders = /\bis:commander\b/i.test(q);
  let allowedColors = null;
  if (isCmdFormat && !searchingCommanders) {
    if (cmds.length) {
      const s = new Set();
      cmds.forEach(c => (Array.isArray(c.colorIdentity) ? c.colorIdentity : []).forEach(col => s.add(col)));
      allowedColors = MANA_ORDER.filter(c => s.has(c));
    } else {
      const metaCols = getDeckColorIdentity(cleanKey);
      if (metaCols.length) allowedColors = metaCols;
    }
  }

  state.deckBuilderLoading = true;
  render();
  try {
    const results = await searchScryfallCardsForBuilder(q, {
      allowedColors,
      formatKey,
      strictRules: state.deckBuilderStrictRules !== false,
      limit: 16
    });
    state.deckBuilderLoading = false;
    state.deckBuilderResults = results;
    render();
  } catch (_) {
    state.deckBuilderLoading = false;
    state.deckBuilderResults = [];
    state.deckBuilderError = tr('Não foi possível buscar no Scryfall agora. Verifique sua conexão.', 'Could not search Scryfall right now. Check your connection.');
    render();
  }
}

let deckBrowserReqSeq = 0;
let recentFlashTimer = null;

function resolveAllowedColorsForDeck(deckKey, rawQuery = '') {
  const formatKey = state.format || 'commander';
  const activeFmt = getActiveFormat();
  const isCmdFormat = Boolean(activeFmt && activeFmt.cmdFormat);
  if (!isCmdFormat || /\bis:commander\b/i.test(String(rawQuery || ''))) return null;
  const cache = getDeckCardsCacheEntry(deckKey);
  const cards = (cache && Array.isArray(cache.cards)) ? cache.cards : [];
  const hasExplicit = cards.some(c => !c.isWishlist && !c.isSideboard && Boolean(c.isCommander));
  const cmds = cards.filter(c => !c.isWishlist && !c.isSideboard && isDeckCommanderCard(c, deckKey, formatKey, hasExplicit));
  if (cmds.length) {
    const s = new Set();
    cmds.forEach(c => (Array.isArray(c.colorIdentity) ? c.colorIdentity : []).forEach(col => s.add(col)));
    return MANA_ORDER.filter(c => s.has(c));
  }
  const metaCols = getDeckColorIdentity(deckKey);
  return metaCols.length ? metaCols : null;
}

function buildBrowserExtraFilter() {
  const parts = [];
  if (state.deckBrowserMvFilter === '0-2') parts.push('mv<=2');
  else if (state.deckBrowserMvFilter === '3-4') parts.push('mv>=3 mv<=4');
  else if (state.deckBrowserMvFilter === '5+') parts.push('mv>=5');
  if (state.deckBrowserTypeFilter) parts.push(`t:${state.deckBrowserTypeFilter}`);
  return parts.join(' ');
}

function flashRecentlyAddedCards(names = []) {
  state.deckRecentlyAddedCards = (Array.isArray(names) ? names : []).filter(Boolean);
}

function resetBancada2TransientState() {
  state.deckBrowserOpen = false;
  state.deckBrowserDeckKey = '';
  state.deckBrowserPkgId = '';
  state.deckBrowserGcCategory = 'all';
  state.deckBrowserGcCounts = null;
  state.deckBrowserLoading = false;
  state.deckBrowserResults = [];
  state.deckBrowserError = '';
  state.deckShowNewPkgForm = false;
  state.deckNewPkgName = '';
  state.deckNewPkgTarget = '8';
  state.deckNewPkgQuery = '';
  state.deckAutofillBusyPkg = '';
  state.deckRecentlyAddedCards = [];
  state.deckUndoSnapshot = null;
  clearTimeout(recentFlashTimer);
}

async function fetchDeckCardBrowserPage(page, render) {
  const dk = state.deckBrowserDeckKey || state.selectedDeck || '';
  const isGcMode = String(state.deckBrowserPkgId || '').toLowerCase() === 'gamechangers';
  const q = String(state.deckBrowserQuery || '').trim();
  const reqId = ++deckBrowserReqSeq;
  state.deckBrowserError = '';
  if (!isGcMode && !q) {
    state.deckBrowserLoading = false;
    state.deckBrowserResults = [];
    state.deckBrowserTotalCards = 0;
    state.deckBrowserTotalPages = 1;
    state.deckBrowserPage = 1;
    state.deckBrowserStartIdx = 0;
    state.deckBrowserEndIdx = 0;
    state.deckBrowserScryfallUrl = '';
    render();
    return;
  }

  const formatKey = state.format || 'commander';
  const allowedColors = resolveAllowedColorsForDeck(dk, isGcMode ? '' : q);
  const extraFilter = buildBrowserExtraFilter();
  const targetPage = Math.max(1, Math.floor(Number(page) || 1));

  state.deckBrowserLoading = true;
  state.deckBrowserPage = targetPage;
  render();

  try {
    const res = isGcMode
      ? await searchOfficialGameChangersPaginated({
          allowedColors,
          strictRules: state.deckBuilderStrictRules !== false,
          gcCategory: state.deckBrowserGcCategory || 'all',
          query: q,
          mvFilter: state.deckBrowserMvFilter || '',
          typeFilter: state.deckBrowserTypeFilter || '',
          order: state.deckBrowserOrder || 'edhrec',
          page: targetPage,
          pageSize: 15
        })
      : await searchScryfallCardsPaginated(q, {
          allowedColors,
          formatKey,
          strictRules: state.deckBuilderStrictRules !== false,
          page: targetPage,
          pageSize: 15,
          order: state.deckBrowserOrder || 'edhrec',
          extraFilter
        });
    if (reqId !== deckBrowserReqSeq) return;
    state.deckBrowserLoading = false;
    state.deckBrowserResults = res.cards;
    state.deckBrowserPage = res.page;
    state.deckBrowserTotalCards = res.totalCards;
    state.deckBrowserTotalPages = res.totalPages;
    state.deckBrowserStartIdx = res.startIdx;
    state.deckBrowserEndIdx = res.endIdx;
    state.deckBrowserScryfallUrl = res.scryfallWebUrl || '';
    state.deckBrowserGcCounts = isGcMode ? (res.categoryCounts || null) : null;
    render();
  } catch (_) {
    if (reqId !== deckBrowserReqSeq) return;
    state.deckBrowserLoading = false;
    state.deckBrowserResults = [];
    state.deckBrowserError = tr(
      'Não foi possível buscar no Scryfall agora. Verifique sua conexão.',
      'Could not search Scryfall right now. Check your connection.'
    );
    render();
  }
}

function openDeckCardBrowser({ deckKey, pkgId = '', title = '', query = '', target = 0, gcCategory = 'all' }, render) {
  const cleanKey = String(deckKey || state.selectedDeck || '').trim();
  if (!cleanKey) return;
  state.deckBrowserOpen = true;
  state.deckBrowserDeckKey = cleanKey;
  state.deckBrowserPkgId = String(pkgId || '').trim();
  state.deckBrowserTitle = String(title || tr('Explorar Cartas no Scryfall', 'Explore Scryfall Cards')).trim();
  state.deckBrowserQuery = String(query || '').trim();
  state.deckBrowserTarget = Math.max(0, Number(target) || 0);
  state.deckBrowserGcCategory = String(gcCategory || 'all').trim() || 'all';
  state.deckBrowserGcCounts = null;
  state.deckBrowserMvFilter = '';
  state.deckBrowserTypeFilter = '';
  state.deckBrowserError = '';
  state.deckBrowserResults = [];
  fetchDeckCardBrowserPage(1, render);
}

async function runAutofillPackage({ deckKey, pkgId = '', title = '', query = '', target = 8 }, render) {
  const dk = String(deckKey || state.selectedDeck || '').trim();
  const q = String(query || '').trim();
  const safeTarget = Math.max(1, Number(target) || 8);
  if (!dk || !q) return;

  const formatKey = state.format || 'commander';
  const cache = getDeckCardsCacheEntry(dk);
  const existingCards = (cache && Array.isArray(cache.cards)) ? cache.cards : [];
  const hasExplicit = existingCards.some(c => !c.isWishlist && !c.isSideboard && Boolean(c.isCommander));
  const cmds = existingCards.filter(c => !c.isWishlist && !c.isSideboard && isDeckCommanderCard(c, dk, formatKey, hasExplicit));
  const isUtilitySlot = ['ramp', 'draw', 'interaction', 'lands'].includes(pkgId);

  let currentCount = 0;
  if (isUtilitySlot) {
    const bp = getCommanderTemplateBlueprint(existingCards, {
      thresholdOverride: getDeckOperationalThreshold(dk) ?? state.deckBuilderThreshold,
      commanders: cmds,
      deckKey: dk,
      formatKey
    });
    const slotKey = pkgId === 'lands' ? 'land' : pkgId;
    const slot = bp.slots.find(s => s.key === slotKey);
    currentCount = slot ? slot.count : 0;
  } else {
    const pkgMap = getDeckCardPackageMap(dk);
    const lowId = String(pkgId || '').toLowerCase();
    const themePkgs = getDeckThemePackages(dk);
    const pkgObj = themePkgs.find(p => String(p.id || '').toLowerCase() === lowId) || { id: pkgId, name: title, query: q };
    const cmdNames = new Set(cmds.map(c => String(c.name || '').toLowerCase()));
    const { cardsByPkgId } = resolveThemePackageAssignments(existingCards, [pkgObj], pkgMap, { commanderNames: cmdNames });
    const entries = cardsByPkgId.get(lowId) || [];
    currentCount = entries.reduce((sum, entry) => sum + (Number(entry.card.qty) || 1), 0);
  }

  const missing = Math.max(0, safeTarget - currentCount);
  if (missing <= 0) {
    showToast(tr(`"${title}" já atingiu a meta (${currentCount}/${safeTarget})!`, `"${title}" already reached its target (${currentCount}/${safeTarget})!`));
    return;
  }

  state.deckAutofillBusyPkg = pkgId || title;
  render();

  try {
    const allowedColors = resolveAllowedColorsForDeck(dk, q);
    const strict = state.deckBuilderStrictRules !== false;
    const res = await searchScryfallCardsPaginated(q, {
      allowedColors,
      formatKey,
      strictRules: strict,
      page: 1,
      pageSize: Math.min(30, Math.max(15, missing + 12)),
      order: 'edhrec'
    });

    const inDeckSet = new Set(
      existingCards
        .filter(c => !c.isWishlist && !c.isSideboard)
        .map(c => String(c.name || '').toLowerCase())
    );
    const picked = [];
    for (const card of (res.cards || [])) {
      if (picked.length >= missing) break;
      const low = String(card.name || '').toLowerCase();
      if (!low || inDeckSet.has(low)) continue;
      const check = validateCardAddition(card, existingCards, {
        targetZone: 'main',
        deckKey: dk,
        formatKey,
        isCommanderFn: c => isDeckCommanderCard(c, dk, formatKey, hasExplicit),
        strictRules: strict
      });
      if (!check.ok) continue;
      inDeckSet.add(low);
      picked.push(card);
    }

    state.deckAutofillBusyPkg = '';
    if (!picked.length) {
      render();
      showToast(tr(`Nenhuma carta nova encontrada no Scryfall para "${title}".`, `No new cards found on Scryfall for "${title}".`), 'error');
      return;
    }

    const prevRawText = getSavedDecklistText(dk);
    const prevPkgMap = getDeckCardPackageMap(dk);
    const { baseRaw, extraCmdCards } = ensureCommanderSeedInRaw(dk, prevRawText);
    let nextRaw = baseRaw;
    const isThemePkg = Boolean(pkgId) && !isUtilitySlot;
    for (const card of picked) {
      nextRaw = updateCardQtyInDecklist(nextRaw, card.name, 'main', 1, { set: card.set, collectorNumber: card.collectorNumber });
      if (isThemePkg) assignCardToPackage(dk, card.name, pkgId);
    }

    state.deckUndoSnapshot = {
      deckKey: dk,
      label: tr(`+${picked.length} carta(s) preenchidas em "${title}"`, `+${picked.length} card(s) auto-filled in "${title}"`),
      prevRawText,
      prevPkgMap
    };
    flashRecentlyAddedCards(picked.map(c => c.name), render);
    commitDecklistEdit(dk, nextRaw, render, { extraKnownCards: [...extraCmdCards, ...picked] });
    showToast(tr(`Preencher: +${picked.length} carta(s) adicionadas em "${title}"!`, `Auto-Fill: +${picked.length} card(s) added to "${title}"!`));
  } catch (_) {
    state.deckAutofillBusyPkg = '';
    render();
    showToast(tr('Não foi possível preencher via Scryfall agora.', 'Could not auto-fill from Scryfall right now.'), 'error');
  }
}

async function runDeckXrayAnalysis(deckKey, render, { fromSaved = false } = {}) {
  const cleanKey = String(deckKey || '').trim();
  if (!cleanKey) return;
  const sameDraft = state.deckXrayDecklistDraftDeck === cleanKey ? state.deckXrayDecklistDraft : '';
  const rawText = fromSaved
    ? (getSavedDecklistText(cleanKey) || sameDraft || '')
    : (document.getElementById('deck-xray-decklist-input')?.value ?? sameDraft ?? '');
  state.deckXrayDecklistDraft = rawText;
  state.deckXrayDecklistDraftDeck = cleanKey;

  const entries = parseDecklistText(rawText);
  if (!entries.length) {
    state.deckXrayError = tr('Cole uma decklist válida (ex.: "1 Sol Ring") antes de salvar.', 'Paste a valid decklist (e.g. "1 Sol Ring") before saving.');
    render();
    return;
  }

  state.deckXrayAnalyzing = true;
  state.deckXrayError = '';
  render();

  try {
    const { cards, notFound } = await fetchDeckCardsFromScryfall(entries, { deckKey: cleanKey });
    if (!cards.length) {
      state.deckXrayAnalyzing = false;
      state.deckXrayError = tr('Nenhuma carta encontrada no Scryfall. Verifique o formato da lista.', 'No cards matched on Scryfall. Check your decklist format.');
      render();
      return;
    }

    const dm = getFilteredMatches().filter(m => m.deck === cleanKey);
    const st = calcStats(dm);
    const p4 = calcStats(dm.filter(m => m.pod >= 4));
    const ts = calcTurnStats(dm);
    const deckMatchStats = dm.length
      ? { games: st.total, wr: st.wr, p4, avgWinTurns: ts.winAvg }
      : null;

    const analysis = analyzeResolvedDeck(cards, {
      thresholdOverride: getDeckOperationalThreshold(cleanKey),
      deckMatchStats,
      notFound
    });
    saveDecklistText(cleanKey, rawText);
    saveDeckAnalysisToMeta(cleanKey, analysis);
    setDeckCardsCacheEntry(cleanKey, rawText, cards, notFound);

    if (daUiState.selectedDeckKey === cleanKey) {
      daUiState.rawText = rawText;
      daUiState.analysis = analysis;
      daUiState.showEditor = false;
      daUiState.goldfish = null;
    }

    state.deckXrayAnalyzing = false;
    state.showDeckXrayAnalyzer = false;
    state.deckXrayDecklistDraft = '';
    state.deckXrayDecklistDraftDeck = '';
    state.deckXrayError = '';
    render();
    showToast(tr(
      `Decklist salva (${analysis.totalCards} cartas carregadas do Scryfall)!`,
      `Decklist saved (${analysis.totalCards} cards loaded from Scryfall)!`
    ));
  } catch (_) {
    state.deckXrayAnalyzing = false;
    state.deckXrayError = tr('Não foi possível consultar o Scryfall agora. Verifique sua conexão.', 'Could not reach Scryfall right now. Check your connection.');
    render();
  }
}

let newDeckCmdSearchTimer = null;
let newDeckCmdSearchSeq = 0;

function blankNewDeckDraft() {
  return {
    name: '',
    nameAutoFilled: false,
    cmd1: '',
    cmd2: '',
    cmd1Card: null,
    cmd2Card: null,
    partner: false,
    colors: [],
    colorsTouched: false,
    url: '',
    folder: (state.deckFolderFilter && state.deckFolderFilter !== 'all' && state.deckFolderFilter !== '__none__')
      ? state.deckFolderFilter
      : '',
    borrowed: false,
    startMode: 'basic', // 'basic' | 'paste' | 'builder'
    decklistText: '',
    cmdSearchSlot: '',
    cmdSearchLoading: false,
    cmdSearchResults: [],
    cmdSearchError: ''
  };
}

function syncNewDeckDraftFromDom() {
  if (!state.newDeckDraft) state.newDeckDraft = blankNewDeckDraft();
  const nEl = document.getElementById('new-deck-name');
  const c1El = document.getElementById('new-deck-cmd1');
  const c2El = document.getElementById('new-deck-cmd2');
  const uEl = document.getElementById('new-deck-url');
  const fEl = document.getElementById('new-deck-folder');
  const bEl = document.getElementById('new-deck-borrowed');
  const lEl = document.getElementById('new-deck-list-input');
  if (nEl) state.newDeckDraft.name = nEl.value;
  if (c1El) state.newDeckDraft.cmd1 = c1El.value;
  if (c2El) state.newDeckDraft.cmd2 = c2El.value;
  if (uEl) state.newDeckDraft.url = uEl.value;
  if (fEl) state.newDeckDraft.folder = fEl.value;
  if (bEl) state.newDeckDraft.borrowed = bEl.checked;
  if (lEl) state.newDeckDraft.decklistText = lEl.value;
}

function recalcNewDeckDraftColors(draft) {
  if (!draft) return;
  const merged = new Set();
  const addCols = (arr) => {
    if (Array.isArray(arr)) arr.forEach(c => merged.add(c));
  };
  if (draft.cmd1Card && Array.isArray(draft.cmd1Card.colorIdentity)) {
    addCols(draft.cmd1Card.colorIdentity);
  } else if (draft.cmd1) {
    addCols(getEnemyCmdColorIdentity(draft.cmd1));
  }
  if (draft.partner) {
    if (draft.cmd2Card && Array.isArray(draft.cmd2Card.colorIdentity)) {
      addCols(draft.cmd2Card.colorIdentity);
    } else if (draft.cmd2) {
      addCols(getEnemyCmdColorIdentity(draft.cmd2));
    }
  }
  draft.colors = MANA_ORDER.filter(c => merged.has(c));
}

async function runNewDeckCommanderSearch(slot, rawQuery, render, preserveInputId = '') {
  if (!state.newDeckDraft) return;
  const q = String(rawQuery || '').trim();
  const mySeq = ++newDeckCmdSearchSeq;
  if (q.length < 2) {
    state.newDeckDraft.cmdSearchSlot = '';
    state.newDeckDraft.cmdSearchLoading = false;
    state.newDeckDraft.cmdSearchResults = [];
    state.newDeckDraft.cmdSearchError = '';
    render(preserveInputId || undefined);
    return;
  }

  const activeFmt = getActiveFormat();
  const isCmdFmt = Boolean(activeFmt && activeFmt.cmdFormat);
  state.newDeckDraft.cmdSearchSlot = slot;
  state.newDeckDraft.cmdSearchLoading = true;
  state.newDeckDraft.cmdSearchError = '';
  render(preserveInputId || undefined);

  try {
    let results = await searchScryfallCardsForBuilder(isCmdFmt ? `${q} is:commander` : q, {
      formatKey: state.format || 'commander',
      strictRules: false,
      includeFlavorPrints: true,
      limit: 8
    });
    if (isCmdFmt && !results.length) {
      results = await searchScryfallCardsForBuilder(q, {
        formatKey: state.format || 'commander',
        strictRules: false,
        includeFlavorPrints: true,
        limit: 8
      });
    }
    if (mySeq !== newDeckCmdSearchSeq || !state.newDeckDraft) return;
    state.newDeckDraft.cmdSearchLoading = false;
    state.newDeckDraft.cmdSearchResults = results;
    state.newDeckDraft.cmdSearchError = results.length
      ? ''
      : tr('Nenhuma carta encontrada no Scryfall para esta busca.', 'No cards found on Scryfall for this query.');
    render(preserveInputId || undefined);
  } catch (_) {
    if (mySeq !== newDeckCmdSearchSeq || !state.newDeckDraft) return;
    state.newDeckDraft.cmdSearchLoading = false;
    state.newDeckDraft.cmdSearchResults = [];
    state.newDeckDraft.cmdSearchError = tr('Não foi possível consultar o Scryfall agora.', 'Could not reach Scryfall right now.');
    render(preserveInputId || undefined);
  }
}

export function handleDecksClick(e, { render, onDataChange, scrollToSection }) {
  // --- Interactive Deck Navigation Guide Modal ---
  const openGuideBtn = e.target.closest('[data-open-deck-guide]');
  if (openGuideBtn) {
    state.deckGuideOpen = true;
    state.deckGuideStep = Math.max(0, Math.min(4, Number(openGuideBtn.dataset.openDeckGuide) || 0));
    state.deckHeaderMenuOpen = false;
    state.decklistToolsMenuOpen = false;
    render();
    return true;
  }
  const guideStepBtn = e.target.closest('[data-deck-guide-step]');
  if (guideStepBtn) {
    state.deckGuideStep = Math.max(0, Math.min(4, Number(guideStepBtn.dataset.deckGuideStep) || 0));
    render();
    return true;
  }
  const closeGuideBtn = e.target.closest('[data-close-deck-guide]');
  if (closeGuideBtn && (closeGuideBtn.dataset.closeDeckGuide !== 'backdrop' || e.target === closeGuideBtn)) {
    state.deckGuideOpen = false;
    render();
    return true;
  }
  if (e.target.closest('[data-dismiss-deck-guide-hint]')) {
    state.deckGuideDismissedHint = true;
    render();
    return true;
  }

  // --- Progressive Disclosure UI Toggles (Garage Filters, Deck Header Menu, Decklist Tools, Blueprint Pillars) ---
  if (e.target.closest('[data-toggle-garage-filters]')) {
    state.deckGarageFiltersOpen = !state.deckGarageFiltersOpen;
    render();
    return true;
  }
  if (e.target.closest('[data-toggle-deck-header-menu]')) {
    state.deckHeaderMenuOpen = !state.deckHeaderMenuOpen;
    state.decklistToolsMenuOpen = false;
    render();
    return true;
  }
  if (e.target.closest('[data-toggle-dl-tools-menu]')) {
    state.decklistToolsMenuOpen = !state.decklistToolsMenuOpen;
    state.deckHeaderMenuOpen = false;
    render();
    return true;
  }
  if (e.target.closest('[data-dl-toggle-blueprint-collapse]')) {
    state.deckBlueprintCollapsed = !state.deckBlueprintCollapsed;
    render();
    return true;
  }
  const pillarBtn = e.target.closest('[data-dl-blueprint-pillar]');
  if (pillarBtn) {
    state.deckBlueprintActivePillar = pillarBtn.dataset.dlBlueprintPillar || 'themes';
    state.deckBlueprintCollapsed = false;
    render();
    return true;
  }
  const c60PillarBtn = e.target.closest('[data-c60-pillar]');
  if (c60PillarBtn) {
    state.c60ActivePillar = c60PillarBtn.dataset.c60Pillar || 'motor';
    state.deckBlueprintCollapsed = false;
    render();
    return true;
  }
  if (e.target.closest('[data-c60-toggle-sb-form]')) {
    state.c60ShowSbGuideForm = !state.c60ShowSbGuideForm;
    render();
    return true;
  }
  const saveSbGuideBtn = e.target.closest('#btn-c60-save-sb-guide');
  if (saveSbGuideBtn) {
    const dk = saveSbGuideBtn.dataset.deckKey || state.selectedDeck || '';
    const matchup = (document.getElementById('c60-sb-matchup')?.value ?? state.c60SbMatchup ?? '').trim();
    const inText = (document.getElementById('c60-sb-in')?.value ?? state.c60SbIn ?? '').trim();
    const outText = (document.getElementById('c60-sb-out')?.value ?? state.c60SbOut ?? '').trim();
    const notes = (document.getElementById('c60-sb-notes')?.value ?? state.c60SbNotes ?? '').trim();
    if (!matchup) {
      showToast(tr('Informe o nome do matchup / deck oponente.', 'Enter the opponent matchup / archetype name.'), 'error');
      return true;
    }
    if (dk && saveDeckSideboardGuideEntry(dk, { matchup, inText, outText, notes })) {
      state.c60ShowSbGuideForm = false;
      state.c60SbMatchup = '';
      state.c60SbIn = '';
      state.c60SbOut = '';
      state.c60SbNotes = '';
      render();
      showToast(tr(`Plano de Sideboard vs "${matchup}" salvo!`, `Sideboard plan vs "${matchup}" saved!`));
    }
    return true;
  }
  const delSbGuideBtn = e.target.closest('[data-c60-del-sb-guide]');
  if (delSbGuideBtn) {
    const dk = delSbGuideBtn.dataset.deckKey || state.selectedDeck || '';
    const id = delSbGuideBtn.dataset.c60DelSbGuide || '';
    if (dk && id && deleteDeckSideboardGuideEntry(dk, id)) {
      render();
      showToast(tr('Plano de Sideboard removido.', 'Sideboard plan removed.'));
    }
    return true;
  }
  const playsetBtn = e.target.closest('[data-dl-set-playset]');
  if (playsetBtn) {
    const dk = playsetBtn.dataset.deckKey || state.selectedDeck || '';
    const cname = playsetBtn.dataset.dlSetPlayset || '';
    const inputName = playsetBtn.dataset.inputName || cname;
    const zone = playsetBtn.dataset.cardZone || 'main';
    if (!dk || !cname) return true;
    const baseRaw = getSavedDecklistText(dk);
    const curEntries = parseDecklistText(baseRaw);
    const curEntry = curEntries.find(x => normalizeCardLookupName(x.name).toLowerCase() === normalizeCardLookupName(inputName).toLowerCase()
      && (zone === 'sideboard' ? x.isSideboard : (zone === 'wishlist' ? x.isWishlist : (!x.isSideboard && !x.isWishlist))));
    const curQty = curEntry ? (Number(curEntry.qty) || 1) : 0;
    const delta = 4 - curQty;
    if (delta !== 0) {
      const nextRaw = updateCardQtyInDecklist(baseRaw, inputName, zone, delta);
      commitDecklistEdit(dk, nextRaw, render);
      showToast(tr(`Playset 4× "${cname}" aplicado!`, `Playset 4× "${cname}" applied!`));
    }
    return true;
  }
  const openSampleHandBtn = e.target.closest('[data-dl-open-sample-hand]');
  if (openSampleHandBtn) {
    state.decklistShowSampleHand = true;
    state.decklistToolsMenuOpen = false;
    render();
    setTimeout(() => {
      const el = document.getElementById('dl-sample-hand-widget') || document.querySelector('[data-dl-draw-hand]');
      if (el) el.scrollIntoView({ behavior: 'smooth', block: 'center' });
    }, 60);
    return true;
  }

  const quickEditDeckBtn = e.target.closest('[data-deck-quick-edit-list]');
  if (quickEditDeckBtn) {
    const dk = quickEditDeckBtn.dataset.deckQuickEditList || state.selectedDeck || '';
    if (!dk) return true;
    const alreadyOpenHere = state.deckDetailTab === 'decklist' && state.showDeckXrayAnalyzer;
    state.deckDetailTab = 'decklist';
    state.showDeckXrayAnalyzer = !alreadyOpenHere;
    state.deckHeaderMenuOpen = false;
    state.decklistToolsMenuOpen = false;
    if (state.showDeckXrayAnalyzer) {
      state.deckXrayDecklistDraft = getSavedDecklistText(dk) || '';
      state.deckXrayDecklistDraftDeck = dk;
      state.deckXrayError = '';
    }
    render();
    if (state.showDeckXrayAnalyzer) {
      setTimeout(() => {
        const ta = document.getElementById('deck-xray-decklist-input');
        if (ta) {
          ta.scrollIntoView({ behavior: 'smooth', block: 'center' });
          ta.focus();
        }
      }, 60);
    }
    return true;
  }

  // Auto-close overflow menus when clicking an action inside them
  if (state.deckHeaderMenuOpen && !e.target.closest('[data-deck-header-menu-box]')) {
    state.deckHeaderMenuOpen = false;
  }
  if (state.decklistToolsMenuOpen && !e.target.closest('[data-dl-tools-menu-box]')) {
    state.decklistToolsMenuOpen = false;
  }

  // --- Bancada 2.0: Paginated Card Browser Modal ---
  if (e.target.closest('#btn-close-dcb') || e.target.id === 'dcb-backdrop') {
    state.deckBrowserOpen = false;
    render();
    return true;
  }

  if (e.target.closest('[data-dcb-toggle-zoom]')) {
    state.deckBrowserZoom = state.deckBrowserZoom === 'large' ? 'normal' : 'large';
    render();
    return true;
  }

  const dcbPageBtn = e.target.closest('[data-dcb-page]');
  if (dcbPageBtn) {
    const p = Number(dcbPageBtn.dataset.dcbPage);
    if (p >= 1 && p <= Math.max(1, Number(state.deckBrowserTotalPages) || 1)) {
      fetchDeckCardBrowserPage(p, render);
    }
    return true;
  }

  if (e.target.closest('#btn-dcb-search')) {
    const inp = document.getElementById('dcb-query-input');
    if (inp) state.deckBrowserQuery = inp.value;
    fetchDeckCardBrowserPage(1, render);
    return true;
  }

  const dcbGcCatBtn = e.target.closest('[data-dcb-gc-cat]');
  if (dcbGcCatBtn) {
    state.deckBrowserGcCategory = dcbGcCatBtn.dataset.dcbGcCat || 'all';
    fetchDeckCardBrowserPage(1, render);
    return true;
  }

  const dcbMvBtn = e.target.closest('[data-dcb-mv]');
  if (dcbMvBtn) {
    state.deckBrowserMvFilter = dcbMvBtn.dataset.dcbMv || '';
    fetchDeckCardBrowserPage(1, render);
    return true;
  }

  const dcbTypeBtn = e.target.closest('[data-dcb-type]');
  if (dcbTypeBtn) {
    state.deckBrowserTypeFilter = dcbTypeBtn.dataset.dcbType || '';
    fetchDeckCardBrowserPage(1, render);
    return true;
  }

  const getVisibleBrowserResults = dk => {
    const raw = Array.isArray(state.deckBrowserResults) ? state.deckBrowserResults : [];
    const cache = getDeckCardsCacheEntry(dk);
    const curCards = (cache && Array.isArray(cache.cards)) ? cache.cards : [];
    const inDeckSet = new Set(curCards.filter(c => !c.isWishlist && !c.isSideboard).map(c => String(c.name || '').toLowerCase()));
    const maxP = parseFloat(state.deckBrowserMaxPrice || '');
    return raw.filter(c => {
      if (!c) return false;
      if (state.deckBrowserHideInDeck && inDeckSet.has(String(c.name || '').toLowerCase())) return false;
      if (Number.isFinite(maxP) && maxP > 0) {
        const p = parseFloat(c.priceUsd || '');
        if (Number.isFinite(p) && p > maxP) return false;
      }
      return true;
    });
  };

  const dcbToggleBtn = e.target.closest('[data-dcb-toggle-card]');
  if (dcbToggleBtn) {
    const idx = Number(dcbToggleBtn.dataset.dcbToggleCard);
    const dk = state.deckBrowserDeckKey || state.selectedDeck || '';
    const card = getVisibleBrowserResults(dk)[idx] || null;
    if (!dk || !card) return true;

    const formatKey = state.format || 'commander';
    const cache = getDeckCardsCacheEntry(dk);
    const existingCards = (cache && Array.isArray(cache.cards)) ? cache.cards : [];
    const hasExplicit = existingCards.some(c => !c.isWishlist && !c.isSideboard && Boolean(c.isCommander));
    const existingMain = existingCards.find(c => !c.isWishlist && !c.isSideboard && String(c.name || '').toLowerCase() === String(card.name || '').toLowerCase());
    const curRaw = getSavedDecklistText(dk);

    if (existingMain) {
      const nextRaw = updateCardQtyInDecklist(curRaw, card.name, 'main', 0, { setExact: true });
      assignCardToPackage(dk, card.name, '');
      commitDecklistEdit(dk, nextRaw, render);
      showToast(tr(`"${card.name}" removida do deck.`, `"${card.name}" removed from deck.`));
      return true;
    }

    const check = validateCardAddition(card, existingCards, {
      targetZone: 'main',
      deckKey: dk,
      formatKey,
      isCommanderFn: c => isDeckCommanderCard(c, dk, formatKey, hasExplicit),
      strictRules: state.deckBuilderStrictRules !== false
    });
    if (!check.ok) {
      showToast(check.error || tr('Esta carta viola as regras do formato.', 'This card violates format rules.'), 'error');
      return true;
    }

    const { baseRaw, extraCmdCards } = ensureCommanderSeedInRaw(dk, curRaw);
    const nextRaw = updateCardQtyInDecklist(baseRaw, card.name, 'main', 1, { set: card.set, collectorNumber: card.collectorNumber });
    const activePkgId = String(state.deckBrowserPkgId || '').trim();
    if (activePkgId && !['ramp', 'draw', 'interaction', 'lands', 'gamechangers'].includes(activePkgId)) {
      assignCardToPackage(dk, card.name, activePkgId);
    }
    flashRecentlyAddedCards([card.name], render);
    commitDecklistEdit(dk, nextRaw, render, { extraKnownCards: [...extraCmdCards, card] });

    const addedGcCat = getGameChangerCategory(card);
    if (addedGcCat) {
      const updatedCache = getDeckCardsCacheEntry(dk);
      const nextCards = (updatedCache && Array.isArray(updatedCache.cards)) ? updatedCache.cards : [...existingCards, card];
      const gcSt = evaluateDeckGameChangersStatus(nextCards, { targetBracket: getDeckTargetBracket(dk) });
      if (gcSt.isOverLimit && gcSt.warnings.length) {
        showToast(tr(`+1 "${card.name}" (GC) adicionada! Atenção: ${gcSt.warnings[0]}`, `+1 "${card.name}" (GC) added! Note: ${gcSt.warnings[0]}`));
      } else {
        showToast(tr(
          `+1 "${card.name}" adicionada (GC ${gcSt.counterText} · ${getGameChangerCategoryLabel(addedGcCat, { short: true })})!`,
          `+1 "${card.name}" added (GC ${gcSt.counterText} · ${getGameChangerCategoryLabel(addedGcCat, { short: true })})!`
        ));
      }
    } else {
      showToast(tr(`+1 "${card.name}" adicionada ao deck!`, `+1 "${card.name}" added to deck!`));
    }
    return true;
  }

  const dcbZoneBtn = e.target.closest('[data-dcb-add-zone]');
  if (dcbZoneBtn) {
    const idx = Number(dcbZoneBtn.dataset.dcbAddZone);
    const targetZone = dcbZoneBtn.dataset.targetZone || 'wishlist';
    const dk = state.deckBrowserDeckKey || state.selectedDeck || '';
    const card = getVisibleBrowserResults(dk)[idx] || null;
    if (!dk || !card) return true;

    const formatKey = state.format || 'commander';
    const cache = getDeckCardsCacheEntry(dk);
    const existingCards = (cache && Array.isArray(cache.cards)) ? cache.cards : [];
    const hasExplicit = existingCards.some(c => !c.isWishlist && !c.isSideboard && Boolean(c.isCommander));
    const check = validateCardAddition(card, existingCards, {
      targetZone,
      deckKey: dk,
      formatKey,
      isCommanderFn: c => isDeckCommanderCard(c, dk, formatKey, hasExplicit),
      strictRules: state.deckBuilderStrictRules !== false
    });
    if (!check.ok) {
      showToast(check.error || tr('Esta carta viola as regras do formato.', 'This card violates format rules.'), 'error');
      return true;
    }

    const curRaw = getSavedDecklistText(dk);
    if (targetZone === 'commander') {
      const currentCmds = existingCards.filter(c => !c.isWishlist && !c.isSideboard && isDeckCommanderCard(c, dk, formatKey, hasExplicit));
      let nextCmdCards = [card];
      if (currentCmds.length === 1 && currentCmds[0].name.toLowerCase() !== card.name.toLowerCase()) {
        const pair = canPairAsCommanders(currentCmds[0], card, formatKey);
        if (pair.ok) nextCmdCards = [currentCmds[0], card];
      }
      const nextRaw = setDeckCommandersInText(curRaw, nextCmdCards.map(c => c.name));
      commitDecklistEdit(dk, nextRaw, render, { extraKnownCards: [card], syncCommanderCards: nextCmdCards });
      showToast(nextCmdCards.length === 2
        ? tr(`"${card.name}" adicionado como 2º Comandante (Partner)!`, `"${card.name}" added as 2nd Commander (Partner)!`)
        : tr(`"${card.name}" definido como Comandante do deck!`, `"${card.name}" set as deck Commander!`));
      return true;
    }

    const { baseRaw, extraCmdCards } = targetZone === 'main'
      ? ensureCommanderSeedInRaw(dk, curRaw)
      : { baseRaw: curRaw, extraCmdCards: [] };
    const nextRaw = updateCardQtyInDecklist(baseRaw, card.name, targetZone, 1, { set: card.set, collectorNumber: card.collectorNumber });
    commitDecklistEdit(dk, nextRaw, render, { extraKnownCards: [...extraCmdCards, card] });
    const zoneLabel = targetZone === 'wishlist' ? 'Wishlist' : 'Sideboard';
    showToast(tr(`+1 "${card.name}" adicionada em ${zoneLabel}!`, `+1 "${card.name}" added to ${zoneLabel}!`));
    return true;
  }

  // --- Game Changers Section & Browser (Official Dec 2026 Brackets) ---
  if (e.target.closest('[data-dl-toggle-gc-section]')) {
    state.decklistGcCollapsed = !state.decklistGcCollapsed;
    render();
    return true;
  }

  const openGcBtn = e.target.closest('[data-dl-open-gc-browser]');
  if (openGcBtn) {
    const dk = openGcBtn.dataset.deckKey || state.selectedDeck || '';
    const cat = openGcBtn.dataset.dlOpenGcBrowser || 'all';
    const catLbl = cat !== 'all' ? ` · ${getGameChangerCategoryLabel(cat)}` : '';
    openDeckCardBrowser({
      deckKey: dk,
      pkgId: 'gamechangers',
      title: `Game Changers${catLbl}`,
      query: '',
      target: 3,
      gcCategory: cat
    }, render);
    return true;
  }

  const targetBracketBtn = e.target.closest('[data-dl-target-bracket]');
  if (targetBracketBtn) {
    const dk = targetBracketBtn.dataset.deckKey || state.selectedDeck || '';
    const rawVal = targetBracketBtn.dataset.dlTargetBracket || '';
    const num = rawVal ? Number(rawVal) : null;
    if (dk) {
      setDeckTargetBracket(dk, num);
      if (num) {
        const bd = getBracketDef(num);
        showToast(tr(
          `Bracket alvo definido para B${num} (${bd.namePt})`,
          `Target Bracket set to B${num} (${bd.nameEn})`
        ));
      } else {
        showToast(tr('Bracket alvo em modo Automático.', 'Target Bracket set to Auto.'));
      }
      render();
    }
    return true;
  }

  // --- Bancada 2.0: Theme Packages (8×8), Open Paginated Browser, Auto-Fill & Undo ---
  const openBrowserPkgBtn = e.target.closest('[data-dl-open-browser-pkg]');
  if (openBrowserPkgBtn) {
    const dk = openBrowserPkgBtn.dataset.deckKey || state.selectedDeck || '';
    const pkgId = openBrowserPkgBtn.dataset.dlOpenBrowserPkg || '';
    const title = openBrowserPkgBtn.dataset.browserTitle || tr('Explorar Cartas', 'Browse Cards');
    const query = openBrowserPkgBtn.dataset.browserQuery || '';
    const target = Number(openBrowserPkgBtn.dataset.browserTarget) || 0;
    openDeckCardBrowser({ deckKey: dk, pkgId, title, query, target }, render);
    return true;
  }

  const seedCmdBtn = e.target.closest('[data-dl-seed-commander]');
  if (seedCmdBtn) {
    const dk = seedCmdBtn.dataset.dlSeedCommander || state.selectedDeck || '';
    if (!dk) return true;
    const { baseRaw, extraCmdCards } = ensureCommanderSeedInRaw(dk, getSavedDecklistText(dk));
    if (!baseRaw.trim()) return true;
    state.decklistGroupBy = 'template';
    commitDecklistEdit(dk, baseRaw, render, { extraKnownCards: extraCmdCards });
    showToast(tr('Comandante adicionado à Zona de Comando — Bancada pronta!', 'Commander added to Command Zone — Blueprint ready!'));
    return true;
  }

  if (e.target.closest('[data-dl-toggle-all-themes]')) {
    state.deckShowAllThemeCatalog = !state.deckShowAllThemeCatalog;
    render();
    return true;
  }

  const toggleThemePkgBtn = e.target.closest('[data-dl-toggle-theme-pkg]');
  if (toggleThemePkgBtn) {
    const pkgId = toggleThemePkgBtn.dataset.dlToggleThemePkg || '';
    const dk = toggleThemePkgBtn.dataset.deckKey || state.selectedDeck || '';
    if (!dk || !pkgId) return true;
    const active = getDeckThemePackages(dk);
    const exists = active.some(p => p.id.toLowerCase() === pkgId.toLowerCase());
    if (exists) {
      removeDeckThemePackage(dk, pkgId);
      render();
      showToast(tr('Pacote removido da Bancada (cartas mantidas no deck).', 'Package removed from Blueprint (cards kept in deck).'));
    } else {
      const cache = getDeckCardsCacheEntry(dk);
      const loadedCards = (cache && Array.isArray(cache.cards)) ? cache.cards : [];
      const hasExplicit = loadedCards.some(c => !c.isWishlist && !c.isSideboard && Boolean(c.isCommander));
      const cmds = loadedCards.length
        ? loadedCards.filter(c => !c.isWishlist && !c.isSideboard && isDeckCommanderCard(c, dk, state.format || 'commander', hasExplicit))
        : getCommanderPreviewCards(dk);
      const cat = resolveThemeCatalogItem(pkgId, cmds);
      const lbl = toggleThemePkgBtn.dataset.pkgName || (cat ? (isEn() ? cat.labelEn : cat.labelPt) : pkgId);
      const query = toggleThemePkgBtn.dataset.pkgQuery || (cat ? cat.query : '');
      if (lbl && query) {
        const pkgObj = { id: cat ? cat.id : pkgId, name: lbl, target: 8, query, isCustom: Boolean(!cat || cat.isDynamic) };
        addDeckThemePackage(dk, pkgObj);
        const pkgMap = getDeckCardPackageMap(dk);
        const cmdNames = new Set(cmds.map(c => String(c.name || '').toLowerCase()));
        const { cardsByPkgId } = resolveThemePackageAssignments(loadedCards, [pkgObj], pkgMap, { commanderNames: cmdNames });
        const matchedCnt = (cardsByPkgId.get(pkgObj.id.toLowerCase()) || []).reduce((s, x) => s + (Number(x.card.qty) || 1), 0);
        render();
        showToast(matchedCnt > 0
          ? tr(`Pacote "${lbl}" adicionado — ${matchedCnt} carta(s) da sua decklist já foram identificadas!`, `Package "${lbl}" added — ${matchedCnt} card(s) from your decklist auto-matched!`)
          : tr(`Pacote "${lbl}" adicionado (meta 8 cartas)!`, `Package "${lbl}" added (8-card target)!`));
      }
    }
    return true;
  }

  if (e.target.closest('[data-dl-toggle-new-pkg]')) {
    state.deckShowNewPkgForm = !state.deckShowNewPkgForm;
    if (state.deckShowNewPkgForm) {
      state.deckNewPkgName = '';
      state.deckNewPkgTarget = '8';
      state.deckNewPkgQuery = '';
    }
    render();
    return true;
  }

  const createThemePkgBtn = e.target.closest('#btn-dl-create-theme-pkg');
  if (createThemePkgBtn) {
    const dk = createThemePkgBtn.dataset.deckKey || state.selectedDeck || '';
    const nameEl = document.getElementById('dl-new-pkg-name');
    const targetEl = document.getElementById('dl-new-pkg-target');
    const queryEl = document.getElementById('dl-new-pkg-query');
    const name = (nameEl ? nameEl.value : state.deckNewPkgName || '').trim();
    const target = Math.max(1, Math.min(40, Number(targetEl ? targetEl.value : state.deckNewPkgTarget) || 8));
    const query = (queryEl ? queryEl.value : state.deckNewPkgQuery || '').trim() || name;
    if (!name) {
      showToast(tr('Digite um nome para o pacote (ex.: Tesouros, Proteção).', 'Enter a package name (e.g. Treasures, Protection).'), 'error');
      return true;
    }
    const created = addDeckThemePackage(dk, { name, target, query, isCustom: true });
    state.deckShowNewPkgForm = false;
    state.deckNewPkgName = '';
    state.deckNewPkgTarget = '8';
    state.deckNewPkgQuery = '';
    let matchedCnt = 0;
    if (created) {
      const cache = getDeckCardsCacheEntry(dk);
      const loadedCards = (cache && Array.isArray(cache.cards)) ? cache.cards : [];
      const pkgMap = getDeckCardPackageMap(dk);
      const hasExplicit = loadedCards.some(c => !c.isWishlist && !c.isSideboard && Boolean(c.isCommander));
      const cmds = loadedCards.filter(c => !c.isWishlist && !c.isSideboard && isDeckCommanderCard(c, dk, state.format || 'commander', hasExplicit));
      const cmdNames = new Set(cmds.map(c => String(c.name || '').toLowerCase()));
      const { cardsByPkgId } = resolveThemePackageAssignments(loadedCards, [created], pkgMap, { commanderNames: cmdNames });
      matchedCnt = (cardsByPkgId.get(created.id.toLowerCase()) || []).reduce((s, x) => s + (Number(x.card.qty) || 1), 0);
    }
    render();
    if (created) {
      showToast(matchedCnt > 0
        ? tr(`Pacote "${created.name}" criado — ${matchedCnt} carta(s) da sua decklist já foram encaixadas!`, `Package "${created.name}" created — ${matchedCnt} existing deck card(s) auto-matched!`)
        : tr(`Pacote "${created.name}" criado (meta ${created.target})!`, `Package "${created.name}" created (target ${created.target})!`));
    }
    return true;
  }

  const removeThemePkgBtn = e.target.closest('[data-dl-remove-theme-pkg]');
  if (removeThemePkgBtn) {
    const dk = removeThemePkgBtn.dataset.deckKey || state.selectedDeck || '';
    const pkgId = removeThemePkgBtn.dataset.dlRemoveThemePkg || '';
    if (dk && pkgId && removeDeckThemePackage(dk, pkgId)) {
      render();
      showToast(tr('Pacote removido da Bancada (suas cartas continuam no deck).', 'Package removed from Blueprint (your cards stay in deck).'));
    }
    return true;
  }

  const autofillPkgBtn = e.target.closest('[data-dl-autofill-pkg]');
  if (autofillPkgBtn) {
    const dk = autofillPkgBtn.dataset.deckKey || state.selectedDeck || '';
    const pkgId = autofillPkgBtn.dataset.dlAutofillPkg || '';
    const title = autofillPkgBtn.dataset.autofillTitle || pkgId;
    const query = autofillPkgBtn.dataset.autofillQuery || '';
    const target = Number(autofillPkgBtn.dataset.autofillTarget) || 8;
    runAutofillPackage({ deckKey: dk, pkgId, title, query, target }, render);
    return true;
  }

  if (e.target.closest('#btn-dl-undo-action')) {
    const snap = state.deckUndoSnapshot;
    if (snap && snap.deckKey) {
      state.deckUndoSnapshot = null;
      state.deckRecentlyAddedCards = [];
      replaceDeckCardPackageMap(snap.deckKey, snap.prevPkgMap || {});
      commitDecklistEdit(snap.deckKey, snap.prevRawText || '', render);
      showToast(tr('Alteração desfeita com sucesso!', 'Action undone cleanly!'));
    }
    return true;
  }

  if (e.target.closest('#btn-dl-dismiss-undo')) {
    state.deckUndoSnapshot = null;
    render();
    return true;
  }

  // Open "+ New Deck" from onboarding or empty state (switches to Decks tab if needed)
  if (e.target.closest('[data-open-new-deck]')) {
    state.tab = 'decks';
    state.showNewDeckForm = true;
    state.newDeckDraft = blankNewDeckDraft();
    render();
    return true;
  }

  if (e.target.closest('[data-toggle-new-deck]')) {
    state.showNewDeckForm = !state.showNewDeckForm;
    if (state.showNewDeckForm && !state.newDeckDraft) state.newDeckDraft = blankNewDeckDraft();
    render();
    return true;
  }

  if (e.target.closest('[data-close-new-deck]')) {
    state.showNewDeckForm = false;
    state.newDeckDraft = null;
    render();
    return true;
  }

  // Deck Folder & Bracket Filters + Folder Manager + Quick Deck Folder Assignment
  const toggleCardFolderBtn = e.target.closest('[data-toggle-deck-folder-menu]');
  if (toggleCardFolderBtn) {
    const dk = toggleCardFolderBtn.dataset.toggleDeckFolderMenu;
    state.deckFolderCardMenu = state.deckFolderCardMenu === dk ? '' : dk;
    render();
    return true;
  }

  const assignDeckFolderBtn = e.target.closest('[data-assign-deck-folder]');
  if (assignDeckFolderBtn) {
    const dk = assignDeckFolderBtn.dataset.assignDeckFolder;
    const targetFolder = assignDeckFolderBtn.dataset.folderName || '';
    const saved = setDeckFolder(dk, targetFolder);
    state.deckFolderCardMenu = '';
    render();
    showToast(saved
      ? tr(`"${deckDisplayName(dk)}" adicionado à pasta "${saved}".`, `"${deckDisplayName(dk)}" added to "${saved}".`)
      : tr(`"${deckDisplayName(dk)}" removido da pasta.`, `"${deckDisplayName(dk)}" removed from folder.`));
    return true;
  }

  const createFolderForDeckBtn = e.target.closest('[data-create-folder-for-deck]');
  if (createFolderForDeckBtn) {
    const dk = createFolderForDeckBtn.dataset.createFolderForDeck;
    const created = typeof window !== 'undefined'
      ? window.prompt(tr(`Nova pasta para "${deckDisplayName(dk)}":`, `New folder for "${deckDisplayName(dk)}":`), '')
      : '';
    state.deckFolderCardMenu = '';
    if (created && created.trim()) {
      const saved = setDeckFolder(dk, created.trim());
      render();
      showToast(tr(`"${deckDisplayName(dk)}" movido para a nova pasta "${saved}"!`, `"${deckDisplayName(dk)}" moved to new folder "${saved}"!`));
    } else {
      render();
    }
    return true;
  }

  // Click inside card folder popover should not open the deck page
  if (e.target.closest('[data-deck-folder-card-popover]')) {
    return true;
  }

  // Close open card folder popover when clicking outside it
  if (state.deckFolderCardMenu) {
    state.deckFolderCardMenu = '';
    render();
  }

  const editFolderDecksBtn = e.target.closest('[data-edit-folder-decks]');
  if (editFolderDecksBtn) {
    const f = editFolderDecksBtn.dataset.editFolderDecks || '';
    state.deckFolderEditTarget = (state.deckFolderEditTarget && state.deckFolderEditTarget.toLowerCase() === f.toLowerCase()) ? '' : f;
    render();
    return true;
  }

  if (e.target.closest('[data-close-folder-decks]')) {
    state.deckFolderEditTarget = '';
    render();
    return true;
  }

  const toggleDeckInFolderBtn = e.target.closest('[data-toggle-deck-in-folder]');
  if (toggleDeckInFolderBtn) {
    const dk = toggleDeckInFolderBtn.dataset.toggleDeckInFolder;
    const targetF = toggleDeckInFolderBtn.dataset.targetFolder || '';
    const curF = (deckMeta[dk] && deckMeta[dk].folder) ? String(deckMeta[dk].folder).trim() : '';
    const isAlreadyIn = curF.toLowerCase() === targetF.toLowerCase();
    if (isAlreadyIn) {
      setDeckFolder(dk, '');
    } else {
      setDeckFolder(dk, targetF);
    }
    render();
    return true;
  }

  if (e.target.closest('[data-toggle-deck-sort-dir]')) {
    state.deckSortDir = state.deckSortDir === 'asc' ? 'desc' : 'asc';
    render();
    return true;
  }

  const openFolderCard = e.target.closest('[data-open-deck-folder]');
  if (openFolderCard && !e.target.closest('[data-edit-folder-decks], [data-rename-deck-folder], [data-delete-deck-folder]')) {
    const targetFolder = openFolderCard.dataset.openDeckFolder || 'all';
    state.deckFolderFilter = targetFolder;
    state.deckFolderEditTarget = '';
    state.deckFolderCardMenu = '';
    render();
    return true;
  }

  const folderFilterBtn = e.target.closest('[data-deck-folder-filter]');
  if (folderFilterBtn) {
    state.deckFolderFilter = folderFilterBtn.dataset.deckFolderFilter || 'all';
    if (state.deckFolderFilter === 'all' || state.deckFolderFilter === '__none__' || state.deckFolderFilter === '__flat__') {
      state.deckFolderEditTarget = '';
    }
    state.deckFolderCardMenu = '';
    render();
    return true;
  }

  const bracketFilterBtn = e.target.closest('[data-deck-bracket-filter]');
  if (bracketFilterBtn) {
    state.deckBracketFilter = bracketFilterBtn.dataset.deckBracketFilter || 'all';
    render();
    return true;
  }

  if (e.target.closest('[data-reset-deck-filters]')) {
    state.deckMinGames = 0;
    state.deckFolderFilter = 'all';
    state.deckBracketFilter = 'all';
    state.deckSearch = '';
    state.onlyFavorites = false;
    render();
    return true;
  }

  if (e.target.closest('[data-toggle-folder-manager]')) {
    state.showDeckFolderManager = !state.showDeckFolderManager;
    render();
    return true;
  }

  if (e.target.closest('#btn-create-deck-folder')) {
    const inp = document.getElementById('deck-folder-new-input');
    const raw = (inp ? inp.value : state.deckFolderNewInput || '').trim();
    if (!raw) {
      showToast(tr('Digite um nome para a pasta.', 'Enter a folder name.'), 'error');
      return true;
    }
    const created = addDeckFolder(raw);
    state.deckFolderNewInput = '';
    state.deckFolderEditTarget = created;
    render();
    showToast(tr(`Pasta "${created}" criada! Selecione abaixo os decks para adicionar.`, `Folder "${created}" created! Pick decks below to add.`));
    return true;
  }

  const renameFolderBtn = e.target.closest('[data-rename-deck-folder]');
  if (renameFolderBtn) {
    const oldName = renameFolderBtn.dataset.renameDeckFolder;
    const next = typeof window !== 'undefined'
      ? window.prompt(tr(`Novo nome para a pasta "${oldName}":`, `New name for folder "${oldName}":`), oldName)
      : '';
    if (next && next.trim() && next.trim() !== oldName) {
      renameDeckFolder(oldName, next.trim());
      if (state.deckFolderFilter && state.deckFolderFilter.toLowerCase() === oldName.toLowerCase()) {
        state.deckFolderFilter = next.trim();
      }
      if (state.deckFolderEditTarget && state.deckFolderEditTarget.toLowerCase() === oldName.toLowerCase()) {
        state.deckFolderEditTarget = next.trim();
      }
      render();
      showToast(tr(`Pasta renomeada para "${next.trim()}"!`, `Folder renamed to "${next.trim()}"!`));
    }
    return true;
  }

  const deleteFolderBtn = e.target.closest('[data-delete-deck-folder]');
  if (deleteFolderBtn) {
    const target = deleteFolderBtn.dataset.deleteDeckFolder;
    deleteDeckFolder(target);
    if (state.deckFolderFilter && state.deckFolderFilter.toLowerCase() === target.toLowerCase()) {
      state.deckFolderFilter = 'all';
    }
    if (state.deckFolderEditTarget && state.deckFolderEditTarget.toLowerCase() === target.toLowerCase()) {
      state.deckFolderEditTarget = '';
    }
    render();
    showToast(tr(`Pasta "${target}" removida (seus decks foram mantidos).`, `Folder "${target}" deleted (your decks were kept).`));
    return true;
  }

  if (e.target.closest('[data-new-deck-partner]')) {
    syncNewDeckDraftFromDom();
    state.newDeckDraft.partner = !state.newDeckDraft.partner;
    if (!state.newDeckDraft.partner) {
      state.newDeckDraft.cmd2 = '';
      state.newDeckDraft.cmd2Card = null;
      if (!state.newDeckDraft.colorsTouched) recalcNewDeckDraftColors(state.newDeckDraft);
    }
    render();
    return true;
  }

  const searchNewCmdBtn = e.target.closest('[data-search-new-cmd]');
  if (searchNewCmdBtn) {
    syncNewDeckDraftFromDom();
    const slot = searchNewCmdBtn.dataset.searchNewCmd === 'cmd2' ? 'cmd2' : 'cmd1';
    const q = slot === 'cmd2' ? state.newDeckDraft.cmd2 : state.newDeckDraft.cmd1;
    if (String(q || '').trim().length < 2) {
      showToast(tr('Digite pelo menos 2 letras para buscar no Scryfall.', 'Type at least 2 letters to search Scryfall.'), 'error');
      return true;
    }
    runNewDeckCommanderSearch(slot, q, render, slot === 'cmd2' ? 'new-deck-cmd2' : 'new-deck-cmd1');
    return true;
  }

  const pickNewCmdBtn = e.target.closest('[data-pick-new-cmd]');
  if (pickNewCmdBtn && state.newDeckDraft) {
    syncNewDeckDraftFromDom();
    const slot = pickNewCmdBtn.dataset.pickNewCmd === 'cmd2' ? 'cmd2' : 'cmd1';
    const idx = Number(pickNewCmdBtn.dataset.pickNewCmdIdx);
    const results = Array.isArray(state.newDeckDraft.cmdSearchResults) ? state.newDeckDraft.cmdSearchResults : [];
    const card = results[idx];
    if (card && card.name) {
      cacheScryfallSimpleCard(card);
      const chosenTitle = (card.flavorName && card.flavorName.trim()) ? card.flavorName.trim() : card.name;
      if (slot === 'cmd2') {
        state.newDeckDraft.cmd2 = chosenTitle;
        state.newDeckDraft.cmd2Card = card;
      } else {
        state.newDeckDraft.cmd1 = chosenTitle;
        state.newDeckDraft.cmd1Card = card;
      }
      if (!state.newDeckDraft.name.trim() || state.newDeckDraft.nameAutoFilled) {
        const autoName = (state.newDeckDraft.partner && state.newDeckDraft.cmd1 && state.newDeckDraft.cmd2)
          ? `${state.newDeckDraft.cmd1} // ${state.newDeckDraft.cmd2}`
          : (state.newDeckDraft.cmd1 || state.newDeckDraft.cmd2 || '');
        if (autoName) {
          const existingKeys = [
            ...Object.keys(getAllSavedDecklists()),
            ...getMatches().map(m => m && m.deck).filter(Boolean)
          ];
          const uniqueAuto = resolveUniqueNewDeckKey(autoName, existingKeys);
          state.newDeckDraft.name = uniqueAuto.deckKey || autoName;
          state.newDeckDraft.nameAutoFilled = true;
        }
      }
      state.newDeckDraft.colorsTouched = false;
      recalcNewDeckDraftColors(state.newDeckDraft);
      state.newDeckDraft.cmdSearchSlot = '';
      state.newDeckDraft.cmdSearchResults = [];
      state.newDeckDraft.cmdSearchError = '';
      render();
    }
    return true;
  }

  const clearNewCmdBtn = e.target.closest('[data-clear-new-cmd]');
  if (clearNewCmdBtn && state.newDeckDraft) {
    syncNewDeckDraftFromDom();
    const slot = clearNewCmdBtn.dataset.clearNewCmd === 'cmd2' ? 'cmd2' : 'cmd1';
    if (slot === 'cmd2') {
      state.newDeckDraft.cmd2 = '';
      state.newDeckDraft.cmd2Card = null;
    } else {
      state.newDeckDraft.cmd1 = '';
      state.newDeckDraft.cmd1Card = null;
    }
    if (!state.newDeckDraft.colorsTouched) recalcNewDeckDraftColors(state.newDeckDraft);
    render();
    return true;
  }

  const startModeBtn = e.target.closest('[data-new-deck-start]');
  if (startModeBtn && state.newDeckDraft) {
    syncNewDeckDraftFromDom();
    state.newDeckDraft.startMode = startModeBtn.dataset.newDeckStart || 'basic';
    render();
    return true;
  }

  const newColorBtn = e.target.closest('[data-new-deck-color]');
  if (newColorBtn) {
    syncNewDeckDraftFromDom();
    const code = newColorBtn.dataset.newDeckColor;
    const cur = new Set(state.newDeckDraft.colors || []);
    if (cur.has(code)) cur.delete(code);
    else cur.add(code);
    state.newDeckDraft.colors = MANA_ORDER.filter(c => cur.has(c));
    state.newDeckDraft.colorsTouched = true;
    render();
    return true;
  }

  if (e.target.id === 'btn-save-new-deck') {
    syncNewDeckDraftFromDom();
    const d = state.newDeckDraft;
    const cmd1 = (d.cmd1 || '').trim();
    const partner = Boolean(d.partner);
    const cmd2 = partner ? (d.cmd2 || '').trim() : '';
    const fallbackName = cmd1 ? (partner && cmd2 ? `${cmd1} // ${cmd2}` : cmd1) : '';
    const rawName = (d.name || '').trim() || fallbackName;
    if (!rawName) {
      showToast(tr('Informe o nome do deck ou busque um comandante.', 'Please enter a deck name or search a commander.'), 'error');
      return true;
    }
    const rawUrl = (d.url || '').trim();
    const cleanUrl = sanitizeDeckUrl(rawUrl);
    if (rawUrl && !cleanUrl) {
      showToast(tr('Link inválido. Use um endereço como https://moxfield.com/...', 'Invalid URL. Use a link like https://moxfield.com/...'), 'error');
      return true;
    }

    const startMode = d.startMode || 'basic';
    const rawPasteList = String(d.decklistText || '').trim();
    if (startMode === 'paste' && !parseDecklistText(rawPasteList).length) {
      showToast(tr('Cole uma decklist válida (ex.: "1 Sol Ring") ou mude para "Apenas registrar" / "Começar do 0".', 'Paste a valid decklist (e.g. "1 Sol Ring") or switch to "Register only" / "Build from 0".'), 'error');
      return true;
    }

    const borrowed = Boolean(d.borrowed) || /\(emprestado\)/i.test(rawName);
    const baseName = rawName.replace(/\s*\((?:emprestado|borrowed)\)/gi, '').trim();
    const desiredDeckKey = borrowed ? `${baseName} (emprestado)` : baseName;
    const existingKeys = [
      ...Object.keys(getAllSavedDecklists()),
      ...getMatches().map(m => m && m.deck).filter(Boolean)
    ];
    const uniqueRes = resolveUniqueNewDeckKey(desiredDeckKey, existingKeys);
    const deckKey = uniqueRes.deckKey;
    const finalBaseName = deckKey.replace(/\s*\((?:emprestado|borrowed)\)/gi, '').trim();

    // Resolve colors: user-picked OR Scryfall commander card OR known lookup
    let colors = MANA_ORDER.filter(c => (d.colors || []).includes(c));
    if (!d.colorsTouched && !colors.length) {
      const merged = new Set();
      if (d.cmd1Card && Array.isArray(d.cmd1Card.colorIdentity)) {
        d.cmd1Card.colorIdentity.forEach(x => merged.add(x));
      } else {
        const c1 = getEnemyCmdColorIdentity(cmd1 || baseName);
        if (Array.isArray(c1)) c1.forEach(x => merged.add(x));
      }
      if (partner && cmd2) {
        if (d.cmd2Card && Array.isArray(d.cmd2Card.colorIdentity)) {
          d.cmd2Card.colorIdentity.forEach(x => merged.add(x));
        } else {
          const c2 = getEnemyCmdColorIdentity(cmd2);
          if (Array.isArray(c2)) c2.forEach(x => merged.add(x));
        }
      }
      colors = MANA_ORDER.filter(c => merged.has(c));
    }

    registerDeck(deckKey, state.format);

    // Always initialize fresh metadata for a new deck so an existing deck is never overwritten
    const nextMeta = { customName: finalBaseName };
    if (cmd1 || partner) {
      nextMeta.cmdCustom = true;
      nextMeta.partner = partner;
      nextMeta.cmd1 = cmd1 || baseName;
      nextMeta.cmd2 = cmd2;
    }
    if (d.colorsTouched || colors.length) {
      nextMeta.colorsCustom = true;
      nextMeta.colors = colors;
    }
    if (cleanUrl) nextMeta.url = cleanUrl;
    deckMeta[deckKey] = nextMeta;
    saveDeckMeta();

    const chosenFolder = String(d.folder || '').trim();
    if (chosenFolder) {
      setDeckFolder(deckKey, chosenFolder);
    }

    const activeFmt = getActiveFormat();
    const isCmdFmt = Boolean(activeFmt && activeFmt.cmdFormat);
    const pickedCmd1Card = d.cmd1Card || null;
    const pickedCmd2Card = partner ? (d.cmd2Card || null) : null;
    // Preserve selected flavor_name / alternate printing art for commanders right on creation
    if (pickedCmd1Card && pickedCmd1Card.imageNormal && (pickedCmd1Card.flavorName || pickedCmd1Card.set)) {
      setDeckCardPrint(deckKey, pickedCmd1Card.name, pickedCmd1Card);
      if (pickedCmd1Card.flavorName) setDeckCardPrint(deckKey, pickedCmd1Card.flavorName, pickedCmd1Card);
    }
    if (pickedCmd2Card && pickedCmd2Card.imageNormal && (pickedCmd2Card.flavorName || pickedCmd2Card.set)) {
      setDeckCardPrint(deckKey, pickedCmd2Card.name, pickedCmd2Card);
      if (pickedCmd2Card.flavorName) setDeckCardPrint(deckKey, pickedCmd2Card.flavorName, pickedCmd2Card);
    }

    state.selectedDeck = deckKey;
    state.deckMinGames = 0;
    state.showNewDeckForm = false;
    state.newDeckDraft = null;
    state.showDeckRenameEditor = false;
    state.showDeckCmdEditor = false;
    state.showDeckMetaEditor = false;
    state.showDeckXrayAnalyzer = false;
    state.deckXrayDecklistDraft = '';
    state.deckXrayDecklistDraftDeck = '';
    state.deckXrayError = '';

    const collisionSuffix = uniqueRes.renamed
      ? tr(` (salvo como "${finalBaseName}" para preservar seu deck original "${baseName}")`, ` (saved as "${finalBaseName}" to protect your original "${baseName}")`)
      : '';

    if (startMode === 'paste') {
      saveDecklistText(deckKey, rawPasteList);
      state.deckDetailTab = 'decklist';
      state.decklistGroupBy = 'template';
      state.deckBuilderOpen = false;
      onDataChange();
      if (uniqueRes.renamed) {
        showToast(tr(`Novo deck criado como "${finalBaseName}"! Seu deck original "${baseName}" foi mantido intacto.`, `New deck created as "${finalBaseName}"! Your original "${baseName}" was kept intact.`));
      }
      runDeckXrayAnalysis(deckKey, render, { fromSaved: true });
      return true;
    }

    if (startMode === 'builder') {
      state.deckDetailTab = 'decklist';
      state.decklistGroupBy = 'template';
      state.deckBuilderOpen = true;
      state.deckBuilderQuery = '';
      state.deckBuilderResults = [];
      state.deckBuilderError = '';
      const seedLines = [];
      const seedCards = [];
      if (isCmdFmt && cmd1) {
        seedLines.push('Commander');
        seedLines.push(`1 ${cmd1}`);
        if (pickedCmd1Card) seedCards.push({ ...pickedCmd1Card, qty: 1, isCommander: true });
        if (partner && cmd2) {
          seedLines.push(`1 ${cmd2}`);
          if (pickedCmd2Card) seedCards.push({ ...pickedCmd2Card, qty: 1, isCommander: true });
        }
      }
      const starterRaw = seedLines.join('\n');
      if (starterRaw) {
        saveDecklistText(deckKey, starterRaw);
        const expectedCmds = (partner && cmd2) ? 2 : 1;
        if (seedCards.length === expectedCmds) {
          setDeckCardsCacheEntry(deckKey, starterRaw, seedCards, []);
        } else {
          loadDeckCardsForPage(deckKey, { force: true }).then(() => render());
        }
      }
      onDataChange();
      showToast(tr(`Deck "${finalBaseName}" criado! Bancada de Construção pronta.${collisionSuffix}`, `Deck "${finalBaseName}" created! Deck Blueprint ready.${collisionSuffix}`));
      return true;
    }

    state.deckDetailTab = 'summary';
    state.deckBuilderOpen = false;
    onDataChange();
    showToast(tr(`Deck "${finalBaseName}" adicionado à sua garagem!${collisionSuffix}`, `Deck "${finalBaseName}" added to your shelf!${collisionSuffix}`));
    return true;
  }

  // Rename deck inline in Deck X-Ray
  if (e.target.closest('[data-toggle-deck-rename]')) {
    state.showDeckRenameEditor = !state.showDeckRenameEditor;
    if (state.showDeckRenameEditor) state.showDeckMergePanel = false;
    render();
    return true;
  }

  // Merge / Move matches from duplicate or ghost deck into another deck
  if (e.target.closest('[data-toggle-deck-merge]')) {
    state.showDeckMergePanel = !state.showDeckMergePanel;
    state.deckMergeTarget = '';
    if (state.showDeckMergePanel) state.showDeckRenameEditor = false;
    render();
    return true;
  }

  const confirmMergeBtn = e.target.closest('#btn-confirm-deck-merge');
  if (confirmMergeBtn) {
    const sourceKey = String(confirmMergeBtn.dataset.mergeSource || state.selectedDeck || '').trim();
    const selEl = document.getElementById('deck-merge-target-select');
    const rawTarget = String((selEl ? selEl.value : state.deckMergeTarget) || '').trim();
    if (!sourceKey) return true;
    if (!rawTarget) {
      showToast(tr('Escolha o deck de destino antes de mover as partidas.', 'Please choose the target deck before moving matches.'), 'error');
      selEl?.focus();
      return true;
    }
    const finalTarget = rawTarget === '__mark_borrowed__'
      ? `${sourceKey.replace(/\s*\((?:emprestado|borrowed)\)/i, '').trim()} (emprestado)`
      : rawTarget;
    if (finalTarget === sourceKey) {
      showToast(tr('Escolha um deck diferente do atual.', 'Choose a different target deck.'), 'error');
      return true;
    }
    const srcLabel = deckDisplayName(sourceKey);
    const { movedCount } = reassignDeckMatches(sourceKey, finalTarget, state.format);
    // Preserve saved decklist if source had one and target did not
    const srcList = getSavedDecklistText(sourceKey);
    const tgtList = getSavedDecklistText(finalTarget);
    if (srcList && !tgtList) {
      saveDecklistText(finalTarget, srcList);
    }
    if (srcList) {
      saveDecklistText(sourceKey, '');
    }
    // Unregister source deck (records 90-day cloud tombstone if registered) and clean metadata
    unregisterDeck(sourceKey, state.format);
    if (favoriteDecks.has(sourceKey)) { favoriteDecks.delete(sourceKey); saveFavoriteDecks(); }
    if (deckStyles[sourceKey]) { delete deckStyles[sourceKey]; saveDeckStyles(); }
    if (deckMeta[sourceKey]) { delete deckMeta[sourceKey]; saveDeckMeta(); }
    if (state.deck === sourceKey) state.deck = finalTarget;
    state.selectedDeck = finalTarget;
    state.showDeckMergePanel = false;
    state.deckMergeTarget = '';
    state.showDeckRenameEditor = false;
    onDataChange();
    const dstLabel = deckDisplayName(finalTarget);
    showToast(tr(
      `${movedCount} partida(s) movida(s) de "${srcLabel}" para "${dstLabel}". Registro duplicado removido.`,
      `${movedCount} match(es) moved from "${srcLabel}" to "${dstLabel}". Duplicate entry removed.`
    ));
    return true;
  }

  const saveRenameBtn = e.target.closest('[data-save-deck-rename]');
  if (saveRenameBtn) {
    const dk = saveRenameBtn.dataset.saveDeckRename;
    const nextName = (document.getElementById('deck-rename-input')?.value || '').trim();
    if (!nextName) {
      showToast(tr('Informe um nome para o deck.', 'Please enter a deck name.'), 'error');
      return true;
    }
    deckMeta[dk] = { ...(deckMeta[dk] || {}), customName: nextName };
    saveDeckMeta();
    state.showDeckRenameEditor = false;
    onDataChange();
    showToast(tr(`Deck renomeado para "${nextName}"!`, `Deck renamed to "${nextName}"!`));
    return true;
  }

  const resetRenameBtn = e.target.closest('[data-reset-deck-rename]');
  if (resetRenameBtn) {
    const dk = resetRenameBtn.dataset.resetDeckRename;
    if (deckMeta[dk]) {
      delete deckMeta[dk].customName;
      pruneDeckMetaEntry(dk);
      saveDeckMeta();
    }
    state.showDeckRenameEditor = false;
    onDataChange();
    showToast(tr('Nome padrão do deck restaurado.', 'Default deck name restored.'));
    return true;
  }

  // Quick action: "+ Log match with this deck" from Deck X-Ray
  const reportWithBtn = e.target.closest('[data-report-with-deck]');
  if (reportWithBtn) {
    const dk = reportWithBtn.dataset.reportWithDeck;
    const borrowed = /\(emprestado\)/i.test(dk);
    state.report.deck = dk.replace(/\s*\(emprestado\)/i, '').trim();
    state.report.borrowed = borrowed;
    state.tab = 'report';
    render();
    return true;
  }

  // Remove unused (0 games) registered deck
  const remDeckBtn = e.target.closest('[data-remove-registered-deck]');
  if (remDeckBtn) {
    const dk = remDeckBtn.dataset.removeRegisteredDeck;
    const disp = deckDisplayName(dk);
    if (unregisterDeck(dk, state.format)) {
      if (favoriteDecks.has(dk)) { favoriteDecks.delete(dk); saveFavoriteDecks(); }
      if (deckStyles[dk]) { delete deckStyles[dk]; saveDeckStyles(); }
      if (deckMeta[dk]) { delete deckMeta[dk]; saveDeckMeta(); }
      if (state.selectedDeck === dk) state.selectedDeck = null;
      onDataChange();
      showToast(tr(`Deck "${disp}" removido da garagem.`, `Deck "${disp}" removed from shelf.`));
    }
    return true;
  }

  // Back from Dedicated Deck Page -> Deck Garage
  if (e.target.closest('[data-close-deck-detail]')) {
    state.selectedDeck = null;
    state.deckDetailTab = 'summary';
    state.showDeckMetaEditor = false;
    state.showDeckCmdEditor = false;
    state.showDeckRenameEditor = false;
    state.showDeckMergePanel = false;
    state.deckMergeTarget = '';
    state.showDeckXrayAnalyzer = false;
    state.deckXrayDecklistDraft = '';
    state.deckXrayDecklistDraftDeck = '';
    state.decklistSearch = '';
    state.decklistFiltersOpen = false;
    state.decklistLegalityOpen = false;
    state.decklistFilters = createEmptyDecklistFilters();
    state.deckBuilderOpen = false;
    state.deckShowAllThemeCatalog = false;
    state.deckBuilderQuery = '';
    ensureEmptyDeckCommanderPreview(state.selectedDeck, render);
    state.deckBuilderResults = [];
    state.deckBuilderError = '';
    state.deckBuilderThreshold = null;
    resetBancada2TransientState();
    state.expandedQuadrant = '';
    state.decklistAssignCard = '';
    state.decklistMenuCard = '';
    state.decklistPreviewCard = '';
    state.decklistArtPickerCard = '';
    state.decklistArtPickerLoading = false;
    state.decklistArtPickerError = '';
    render();
    return true;
  }

  // Switch sub-tabs inside Dedicated Deck Page (Summary | Decklist & Cards | Analysis & Goldfish)
  const subTabBtn = e.target.closest('[data-deck-subtab]');
  if (subTabBtn) {
    const nextTab = subTabBtn.dataset.deckSubtab || 'summary';
    state.deckDetailTab = nextTab;
    state.decklistAssignCard = '';
    state.decklistMenuCard = '';
    state.decklistPreviewCard = '';
    state.decklistArtPickerCard = '';
    if (nextTab === 'decklist' && state.selectedDeck) {
      const dk = state.selectedDeck;
      if (getSavedDecklistText(dk)) {
        loadDeckCardsForPage(dk).then(() => render());
      } else {
        ensureEmptyDeckCommanderPreview(dk, render);
      }
    } else if (nextTab === 'analysis' && state.selectedDeck) {
      selectDeckForAnalyzer(state.selectedDeck);
    }
    render();
    return true;
  }

  const dlViewBtn = e.target.closest('[data-dl-view]');
  if (dlViewBtn) {
    state.decklistViewMode = dlViewBtn.dataset.dlView === 'text' ? 'text' : 'visual';
    render();
    return true;
  }

  const dlGroupBtn = e.target.closest('[data-dl-group]');
  if (dlGroupBtn) {
    state.decklistGroupBy = dlGroupBtn.dataset.dlGroup || 'type';
    render();
    return true;
  }

  const dlReloadBtn = e.target.closest('[data-dl-reload]');
  if (dlReloadBtn) {
    const dk = dlReloadBtn.dataset.dlReload || state.selectedDeck || '';
    if (dk) {
      loadDeckCardsForPage(dk, { force: true }).then(() => render());
      render();
    }
    return true;
  }

  // --- In-App Deck Builder & Commander Template Controls ---
  if (e.target.closest('[data-dl-toggle-builder]')) {
    state.deckBuilderOpen = !state.deckBuilderOpen;
    render();
    return true;
  }

  if (e.target.closest('[data-dl-toggle-strict]')) {
    state.deckBuilderStrictRules = state.deckBuilderStrictRules === false;
    render();
    return true;
  }

  const tmplThreshBtn = e.target.closest('[data-dl-template-threshold]');
  if (tmplThreshBtn) {
    const dk = tmplThreshBtn.dataset.deckKey || state.selectedDeck || '';
    const val = tmplThreshBtn.dataset.dlTemplateThreshold;
    const nextThresh = val ? Number(val) : null;
    state.deckBuilderThreshold = nextThresh;
    if (dk) {
      setDeckOperationalThreshold(dk, nextThresh);
      const applyThresholdAnalysis = (cardsList, notFoundList = []) => {
        if (!Array.isArray(cardsList) || !cardsList.length) return;
        const dm = getFilteredMatches().filter(m => m.deck === dk);
        const st = calcStats(dm);
        const p4 = calcStats(dm.filter(m => m.pod >= 4));
        const ts = calcTurnStats(dm);
        const deckMatchStats = dm.length ? { games: st.total, wr: st.wr, p4, avgWinTurns: ts.winAvg } : null;
        const nextAnalysis = analyzeResolvedDeck(cardsList, {
          thresholdOverride: nextThresh,
          deckMatchStats,
          notFound: notFoundList
        });
        saveDeckAnalysisToMeta(dk, nextAnalysis);
        if (daUiState.selectedDeckKey === dk) {
          daUiState.analysis = nextAnalysis;
          daUiState.goldfish = null;
        }
      };
      const cache = getDeckCardsCacheEntry(dk);
      const cachedCards = (cache && Array.isArray(cache.cards) && cache.cards.length)
        ? cache.cards
        : (daUiState.selectedDeckKey === dk && daUiState.analysis && Array.isArray(daUiState.analysis.classifiedCards)
          ? daUiState.analysis.classifiedCards
          : null);
      if (cachedCards && cachedCards.length) {
        applyThresholdAnalysis(cachedCards, (cache && cache.notFound) || []);
      } else if (getSavedDecklistText(dk)) {
        render();
        loadDeckCardsForPage(dk).then(entry => {
          if (entry && Array.isArray(entry.cards) && entry.cards.length) {
            applyThresholdAnalysis(entry.cards, entry.notFound || []);
            render();
          }
        });
        return true;
      }
    }
    render();
    return true;
  }

  const builderSearchBtn = e.target.closest('#btn-dl-builder-search');
  if (builderSearchBtn) {
    const dk = builderSearchBtn.dataset.deckKey || state.selectedDeck || '';
    const inp = document.getElementById('dl-builder-search-input');
    const q = (inp ? inp.value : state.deckBuilderQuery || '').trim();
    runDeckBuilderSearch(dk, q, render);
    return true;
  }

  const tmplSearchBtn = e.target.closest('[data-dl-template-search]');
  if (tmplSearchBtn) {
    const dk = tmplSearchBtn.dataset.deckKey || state.selectedDeck || '';
    const q = tmplSearchBtn.dataset.dlTemplateSearch || '';
    const title = /\bis:commander\b/i.test(q) ? tr('Comandantes Legais', 'Legal Commanders') : q;
    openDeckCardBrowser({ deckKey: dk, pkgId: '', title, query: q, target: 0 }, render);
    return true;
  }

  const builderAddBtn = e.target.closest('[data-dl-builder-add]');
  if (builderAddBtn) {
    const idx = Number(builderAddBtn.dataset.dlBuilderAdd);
    const targetZone = builderAddBtn.dataset.targetZone || 'main';
    const dk = builderAddBtn.dataset.deckKey || state.selectedDeck || '';
    const card = Array.isArray(state.deckBuilderResults) ? state.deckBuilderResults[idx] : null;
    if (!dk || !card) return true;

    const formatKey = state.format || 'commander';
    const cache = getDeckCardsCacheEntry(dk);
    const existingCards = (cache && Array.isArray(cache.cards)) ? cache.cards : [];
    const hasExplicit = existingCards.some(c => !c.isWishlist && !c.isSideboard && Boolean(c.isCommander));
    const check = validateCardAddition(card, existingCards, {
      targetZone,
      deckKey: dk,
      formatKey,
      isCommanderFn: c => isDeckCommanderCard(c, dk, formatKey, hasExplicit),
      strictRules: state.deckBuilderStrictRules !== false
    });
    if (!check.ok) {
      showToast(check.error || tr('Esta carta viola as regras do formato.', 'This card violates format rules.'), 'error');
      return true;
    }

    const curRaw = getSavedDecklistText(dk);
    if (targetZone === 'commander') {
      const currentCmds = existingCards.filter(c => !c.isWishlist && !c.isSideboard && isDeckCommanderCard(c, dk, formatKey, hasExplicit));
      let nextCmdCards = [card];
      if (currentCmds.length === 1 && currentCmds[0].name.toLowerCase() !== card.name.toLowerCase()) {
        const pair = canPairAsCommanders(currentCmds[0], card, formatKey);
        if (pair.ok) nextCmdCards = [currentCmds[0], card];
      }
      const nextRaw = setDeckCommandersInText(curRaw, nextCmdCards.map(c => c.name));
      commitDecklistEdit(dk, nextRaw, render, { extraKnownCards: [card], syncCommanderCards: nextCmdCards });
      showToast(nextCmdCards.length === 2
        ? tr(`"${card.name}" adicionado como 2º Comandante (Partner)!`, `"${card.name}" added as 2nd Commander (Partner)!`)
        : tr(`"${card.name}" definido como Comandante do deck!`, `"${card.name}" set as deck Commander!`));
      return true;
    }

    const replaceTarget = (state.decklistReplaceTarget && state.decklistReplaceDeck === dk && targetZone === 'main')
      ? String(state.decklistReplaceTarget)
      : '';
    if (replaceTarget) {
      const nextRaw = replaceCardEntryInDecklist(curRaw, replaceTarget, card.name, { set: card.set, collectorNumber: card.collectorNumber });
      state.decklistReplaceTarget = '';
      state.decklistReplaceDeck = '';
      commitDecklistEdit(dk, nextRaw, render, { extraKnownCards: [card] });
      showToast(tr(`"${replaceTarget}" substituída por "${card.flavorName || card.name}"!`, `"${replaceTarget}" replaced with "${card.flavorName || card.name}"!`));
      return true;
    }

    const { baseRaw, extraCmdCards } = targetZone === 'main'
      ? ensureCommanderSeedInRaw(dk, curRaw)
      : { baseRaw: curRaw, extraCmdCards: [] };
    const nextRaw = updateCardQtyInDecklist(baseRaw, card.name, targetZone, 1, { set: card.set, collectorNumber: card.collectorNumber });
    commitDecklistEdit(dk, nextRaw, render, { extraKnownCards: [...extraCmdCards, card] });
    const zoneLabel = targetZone === 'wishlist' ? 'Wishlist' : (targetZone === 'sideboard' ? 'Sideboard' : tr('Deck', 'Deck'));
    showToast(tr(`+1 "${card.flavorName || card.name}" adicionado em ${zoneLabel}!`, `+1 "${card.flavorName || card.name}" added to ${zoneLabel}!`));
    return true;
  }

  const removeNotFoundBtn = e.target.closest('[data-dl-remove-notfound]');
  if (removeNotFoundBtn) {
    const dk = removeNotFoundBtn.dataset.deckKey || state.selectedDeck || '';
    const rawName = removeNotFoundBtn.dataset.dlRemoveNotfound || '';
    if (!dk || !rawName) return true;
    const nextRaw = removeCardEntryFromDecklist(getSavedDecklistText(dk), rawName);
    if (state.decklistReplaceTarget === rawName && state.decklistReplaceDeck === dk) {
      state.decklistReplaceTarget = '';
      state.decklistReplaceDeck = '';
    }
    commitDecklistEdit(dk, nextRaw, render);
    showToast(tr(`Linha "${rawName}" removida da decklist.`, `Line "${rawName}" removed from decklist.`));
    return true;
  }

  const replaceNotFoundBtn = e.target.closest('[data-dl-replace-notfound]');
  if (replaceNotFoundBtn) {
    const dk = replaceNotFoundBtn.dataset.deckKey || state.selectedDeck || '';
    const rawName = replaceNotFoundBtn.dataset.dlReplaceNotfound || '';
    if (!dk || !rawName) return true;
    state.deckBuilderOpen = true;
    state.decklistReplaceTarget = rawName;
    state.decklistReplaceDeck = dk;
    runDeckBuilderSearch(dk, rawName, render);
    const panel = document.getElementById('dl-deck-builder-panel');
    if (panel) panel.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
    return true;
  }

  const cancelReplaceBtn = e.target.closest('[data-dl-cancel-replace]');
  if (cancelReplaceBtn) {
    state.decklistReplaceTarget = '';
    state.decklistReplaceDeck = '';
    render();
    return true;
  }

  const keepVariantBtn = e.target.closest('[data-dl-keep-variant]');
  if (keepVariantBtn) {
    const dk = keepVariantBtn.dataset.deckKey || state.selectedDeck || '';
    const keepName = keepVariantBtn.dataset.dlKeepVariant || '';
    const zone = keepVariantBtn.dataset.variantZone || 'main';
    const vSet = keepVariantBtn.dataset.variantSet || '';
    const vNum = keepVariantBtn.dataset.variantNum || '';
    let removeList = [];
    try {
      const parsed = JSON.parse(keepVariantBtn.dataset.removeVariants || '[]');
      if (Array.isArray(parsed)) removeList = parsed;
    } catch (_) {}
    if (!dk || !keepName || !removeList.length) return true;
    const nextRaw = keepPreferredVariantInDecklist(getSavedDecklistText(dk), keepName, removeList, { set: vSet, collectorNumber: vNum, zone });
    commitDecklistEdit(dk, nextRaw, render);
    showToast(tr(`Versão "${keepName}" mantida e duplicata removida!`, `Kept "${keepName}" and removed duplicate!`));
    return true;
  }

  const setCmdBtn = e.target.closest('[data-dl-set-commander]');
  if (setCmdBtn) {
    const dk = setCmdBtn.dataset.deckKey || state.selectedDeck || '';
    const cname = setCmdBtn.dataset.dlSetCommander || '';
    const mode = setCmdBtn.dataset.cmdMode || 'replace';
    const formatKey = state.format || 'commander';
    const cache = getDeckCardsCacheEntry(dk);
    const cards = (cache && Array.isArray(cache.cards)) ? cache.cards : [];
    const targetCard = cards.find(c => String(c.name || '').toLowerCase() === cname.toLowerCase());
    if (!dk || !targetCard) return true;

    const hasExplicit = cards.some(c => !c.isWishlist && !c.isSideboard && Boolean(c.isCommander));
    const currentCmds = cards.filter(c => !c.isWishlist && !c.isSideboard && isDeckCommanderCard(c, dk, formatKey, hasExplicit));
    const allowBg = currentCmds.length === 1 && /choose a background/i.test(String(currentCmds[0]?.oracleText || ''));
    const allowSig = formatKey === 'oathbreaker' && currentCmds.length === 1;

    if (!canCardBeCommander(targetCard, formatKey, { allowBackground: allowBg, allowSignatureSpell: allowSig })) {
      showToast(tr(`"${targetCard.name}" não pode ser comandante pelas regras do formato.`, `"${targetCard.name}" cannot legally be a commander in this format.`), 'error');
      return true;
    }

    let nextCmdCards = [targetCard];
    if (mode === 'pair' && currentCmds.length === 1) {
      const pair = canPairAsCommanders(currentCmds[0], targetCard, formatKey);
      if (!pair.ok) {
        showToast(pair.reason, 'error');
        return true;
      }
      nextCmdCards = [currentCmds[0], targetCard];
    }

    const nextRaw = setDeckCommandersInText(getSavedDecklistText(dk), nextCmdCards.map(c => c.name));
    state.decklistMenuCard = '';
    commitDecklistEdit(dk, nextRaw, render, { syncCommanderCards: nextCmdCards });
    showToast(nextCmdCards.length === 2
      ? tr(`Dupla de comandantes definida: ${nextCmdCards.map(c => c.name).join(' // ')}`, `Partner commanders set: ${nextCmdCards.map(c => c.name).join(' // ')}`)
      : tr(`Comandante definido: ${targetCard.name}`, `Commander set: ${targetCard.name}`));
    return true;
  }

  const remCmdBtn = e.target.closest('[data-dl-remove-commander]');
  if (remCmdBtn) {
    const dk = remCmdBtn.dataset.deckKey || state.selectedDeck || '';
    const cname = remCmdBtn.dataset.dlRemoveCommander || '';
    const formatKey = state.format || 'commander';
    const cache = getDeckCardsCacheEntry(dk);
    const cards = (cache && Array.isArray(cache.cards)) ? cache.cards : [];
    const hasExplicit = cards.some(c => !c.isWishlist && !c.isSideboard && Boolean(c.isCommander));
    const remainingCmds = cards.filter(c => !c.isWishlist && !c.isSideboard && isDeckCommanderCard(c, dk, formatKey, hasExplicit) && c.name.toLowerCase() !== cname.toLowerCase());
    const nextRaw = setDeckCommandersInText(getSavedDecklistText(dk), remainingCmds.map(c => c.name));
    state.decklistMenuCard = '';
    commitDecklistEdit(dk, nextRaw, render, { syncCommanderCards: remainingCmds.length ? remainingCmds : null });
    showToast(tr(`"${cname}" movido de volta para o deck principal.`, `"${cname}" moved back to the main deck.`));
    return true;
  }

  const cardQtyBtn = e.target.closest('[data-dl-card-qty]');
  if (cardQtyBtn) {
    const dk = cardQtyBtn.dataset.deckKey || state.selectedDeck || '';
    const cname = cardQtyBtn.dataset.dlCardQty || '';
    const inputName = cardQtyBtn.dataset.inputName || cname;
    const delta = Number(cardQtyBtn.dataset.qtyDelta) || 0;
    const zone = cardQtyBtn.dataset.cardZone || 'main';
    if (!dk || !cname || !delta) return true;

    const formatKey = state.format || 'commander';
    const cache = getDeckCardsCacheEntry(dk);
    const cards = (cache && Array.isArray(cache.cards)) ? cache.cards : [];
    const targetCard = cards.find(c => String(c.name || '').toLowerCase() === cname.toLowerCase());
    if (delta > 0 && targetCard && zone !== 'wishlist' && state.deckBuilderStrictRules !== false) {
      const check = validateCardAddition(targetCard, cards, { targetZone: zone, deckKey: dk, formatKey, strictRules: true });
      if (!check.ok) {
        showToast(check.error, 'error');
        return true;
      }
    }
    const nextRaw = updateCardQtyInDecklist(getSavedDecklistText(dk), inputName, zone, delta, { aliases: [cname, targetCard && targetCard.flavorName].filter(Boolean) });
    commitDecklistEdit(dk, nextRaw, render);
    return true;
  }

  // Pacote 1: Manual Basic Lands Panel (Snow toggle & -1/+1/+5 buttons)
  if (e.target.closest('[data-dl-toggle-snow]')) {
    state.decklistSnowBasics = !state.decklistSnowBasics;
    render();
    return true;
  }

  const basicDeltaBtn = e.target.closest('[data-dl-basic-delta]');
  if (basicDeltaBtn) {
    const dk = basicDeltaBtn.dataset.deckKey || state.selectedDeck || '';
    const bName = basicDeltaBtn.dataset.basicName || '';
    const delta = Number(basicDeltaBtn.dataset.dlBasicDelta) || 0;
    if (!dk || !bName || !delta) return true;
    const { baseRaw, extraCmdCards } = ensureCommanderSeedInRaw(dk, getSavedDecklistText(dk));
    const nextRaw = updateCardQtyInDecklist(baseRaw, bName, 'main', delta);
    commitDecklistEdit(dk, nextRaw, render, { extraKnownCards: extraCmdCards });
    return true;
  }

  // Pacote 1: Multi-Step Undo & Redo
  const undoStepBtn = e.target.closest('[data-dl-undo-step]');
  if (undoStepBtn) {
    const dk = undoStepBtn.dataset.dlUndoStep || state.selectedDeck || '';
    const prevRaw = popDeckUndoSnapshot(dk, getSavedDecklistText(dk));
    if (prevRaw !== null) {
      commitDecklistEdit(dk, prevRaw, render, { skipHistory: true });
      showToast(tr('Alteração desfeita (Undo).', 'Edit undone.'));
    }
    return true;
  }

  const redoStepBtn = e.target.closest('[data-dl-redo-step]');
  if (redoStepBtn) {
    const dk = redoStepBtn.dataset.dlRedoStep || state.selectedDeck || '';
    const nextRaw = popDeckRedoSnapshot(dk, getSavedDecklistText(dk));
    if (nextRaw !== null) {
      commitDecklistEdit(dk, nextRaw, render, { skipHistory: true });
      showToast(tr('Alteração refeita (Redo).', 'Edit redone.'));
    }
    return true;
  }

  // Pacote 1: Swap card (opens Quick Search pre-targeted to replace this card)
  const swapCardBtn = e.target.closest('[data-dl-swap-card]');
  if (swapCardBtn) {
    const dk = swapCardBtn.dataset.deckKey || state.selectedDeck || '';
    const targetName = swapCardBtn.dataset.dlSwapCard || '';
    if (dk && targetName) {
      state.decklistMenuCard = '';
      state.deckBuilderOpen = true;
      state.decklistReplaceTarget = targetName;
      state.decklistReplaceDeck = dk;
      state.deckBuilderQuery = '';
      state.deckBuilderResults = [];
      state.deckBuilderError = '';
      render();
      requestAnimationFrame(() => document.getElementById('dl-builder-search-input')?.focus());
      showToast(tr(`Busque a carta substituta para "${targetName}".`, `Search for a replacement card for "${targetName}".`));
    }
    return true;
  }

  // Pacote 3: Multi-Tag toggle on card
  const toggleTagBtn = e.target.closest('[data-dl-toggle-card-tag]');
  if (toggleTagBtn && state.selectedDeck) {
    const cardName = toggleTagBtn.dataset.dlToggleCardTag || '';
    const tagVal = toggleTagBtn.dataset.tagVal || '';
    if (cardName && tagVal) {
      toggleDeckCardTag(state.selectedDeck, cardName, tagVal);
      render();
    }
    return true;
  }

  // Pacote 2: Owned / Shopping Checklist Mode + Export Shopping List
  if (e.target.closest('[data-dl-toggle-owned-mode]')) {
    state.decklistOwnedMode = !state.decklistOwnedMode;
    render();
    return true;
  }

  const toggleOwnedBtn = e.target.closest('[data-dl-toggle-owned]');
  if (toggleOwnedBtn) {
    const dk = toggleOwnedBtn.dataset.deckKey || state.selectedDeck || '';
    const cname = toggleOwnedBtn.dataset.dlToggleOwned || '';
    if (dk && cname) {
      toggleDeckCardOwned(dk, cname);
      render();
    }
    return true;
  }

  const ownedAllBtn = e.target.closest('[data-dl-owned-all]');
  if (ownedAllBtn) {
    const dk = ownedAllBtn.dataset.deckKey || state.selectedDeck || '';
    const markOwned = ownedAllBtn.dataset.dlOwnedAll === '1';
    const cache = getDeckCardsCacheEntry(dk);
    const names = (cache && Array.isArray(cache.cards))
      ? cache.cards.filter(c => c && !c.isWishlist).map(c => c.name)
      : [];
    setAllDeckCardsOwned(dk, names, markOwned);
    render();
    showToast(markOwned
      ? tr('Todas as cartas marcadas como "Tenho"!', 'All cards marked as "Owned"!')
      : tr('Marcações "Tenho" limpas.', 'Cleared all "Owned" marks.'));
    return true;
  }

  const exportShopBtn = e.target.closest('[data-dl-export-shopping]');
  if (exportShopBtn) {
    const dk = exportShopBtn.dataset.dlExportShopping || state.selectedDeck || '';
    const cache = getDeckCardsCacheEntry(dk);
    const ownedMap = getDeckOwnedMap(dk);
    const missing = (cache && Array.isArray(cache.cards) ? cache.cards : [])
      .filter(c => c && !c.isWishlist && !ownedMap[String(c.name || '').toLowerCase()]);
    if (!missing.length) {
      showToast(tr('Você já marcou todas as cartas como "Tenho"!', 'All cards are already marked as "Owned"!'));
      return true;
    }
    const text = missing.map(c => `${Math.max(1, Number(c.qty) || 1)} ${c.name}`).join('\n');
    const blob = new Blob([text + '\n'], { type: 'text/plain;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `lista-compras-${dk.toLowerCase().replace(/[^a-z0-9]+/g, '-').slice(0, 40) || 'deck'}.txt`;
    document.body.appendChild(a);
    a.click();
    setTimeout(() => { a.remove(); URL.revokeObjectURL(url); }, 150);
    if (navigator.clipboard && typeof navigator.clipboard.writeText === 'function') {
      navigator.clipboard.writeText(text).catch(() => {});
    }
    showToast(tr(
      `Lista de compras (${missing.length} cartas) baixada e copiada!`,
      `Shopping list (${missing.length} cards) downloaded & copied!`
    ));
    return true;
  }

  // Pacote 2: Browser Filters (Hide in deck, Max Price USD) & Multi-copy Qty in Browser
  if (e.target.closest('[data-dcb-hide-indeck]')) {
    state.deckBrowserHideInDeck = !state.deckBrowserHideInDeck;
    render();
    return true;
  }

  const maxPriceBtn = e.target.closest('[data-dcb-max-price]');
  if (maxPriceBtn) {
    state.deckBrowserMaxPrice = maxPriceBtn.dataset.dcbMaxPrice || '';
    render();
    return true;
  }

  const dcbQtyDeltaBtn = e.target.closest('[data-dcb-qty-delta]');
  if (dcbQtyDeltaBtn) {
    const idx = Number(dcbQtyDeltaBtn.dataset.dcbQtyDelta);
    const delta = Number(dcbQtyDeltaBtn.dataset.qtyDelta) || 0;
    const dk = state.deckBrowserDeckKey || state.selectedDeck || '';
    const rawResults = Array.isArray(state.deckBrowserResults) ? state.deckBrowserResults : [];
    const cache = getDeckCardsCacheEntry(dk);
    const cards = (cache && Array.isArray(cache.cards)) ? cache.cards : [];
    const inDeckSet = new Set(cards.filter(c => !c.isWishlist && !c.isSideboard).map(c => String(c.name || '').toLowerCase()));
    const maxP = parseFloat(state.deckBrowserMaxPrice || '');
    const visibleResults = rawResults.filter(c => {
      if (!c) return false;
      if (state.deckBrowserHideInDeck && inDeckSet.has(String(c.name || '').toLowerCase())) return false;
      if (Number.isFinite(maxP) && maxP > 0) {
        const p = parseFloat(c.priceUsd || '');
        if (Number.isFinite(p) && p > maxP) return false;
      }
      return true;
    });
    const card = visibleResults[idx];
    if (dk && card && delta) {
      const { baseRaw, extraCmdCards } = ensureCommanderSeedInRaw(dk, getSavedDecklistText(dk));
      const nextRaw = updateCardQtyInDecklist(baseRaw, card.name, 'main', delta, { set: card.set, collectorNumber: card.collectorNumber });
      commitDecklistEdit(dk, nextRaw, render, { extraKnownCards: [card, ...extraCmdCards] });
    }
    return true;
  }

  // Pacote 3: Sample Hand & London Mulligan Simulator
  const shDealBtn = e.target.closest('[data-sh-deal], [data-sh-mulligan]');
  if (shDealBtn) {
    const isMull = Boolean(shDealBtn.dataset.shMulligan);
    const dk = shDealBtn.dataset.shDeal || shDealBtn.dataset.shMulligan || state.selectedDeck || '';
    const cache = getDeckCardsCacheEntry(dk);
    const pool = [];
    for (const c of (cache && Array.isArray(cache.cards) ? cache.cards : [])) {
      if (!c || c.isWishlist || c.isSideboard || c.isCommander || c.isCompanion) continue;
      const q = Math.max(1, Number(c.qty) || 1);
      for (let i = 0; i < q; i++) pool.push(c);
    }
    if (pool.length < 7) return true;
    for (let i = pool.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [pool[i], pool[j]] = [pool[j], pool[i]];
    }
    const prevMull = (isMull && state.sampleHandState && state.sampleHandState.deckKey === dk)
      ? (state.sampleHandState.mulligans || 0)
      : 0;
    const nextMull = isMull ? Math.min(5, prevMull + 1) : 0;
    state.decklistShowSampleHand = true;
    state.sampleHandState = {
      deckKey: dk,
      hand: pool.slice(0, 7),
      library: pool.slice(7),
      mulligans: nextMull,
      toBottom: nextMull
    };
    render();
    return true;
  }

  if (e.target.closest('[data-sh-draw]')) {
    const sh = state.sampleHandState;
    if (sh && sh.library.length > 0) {
      sh.hand.push(sh.library.shift());
      render();
    }
    return true;
  }

  const shBottomBtn = e.target.closest('[data-sh-bottom]');
  if (shBottomBtn) {
    const idx = Number(shBottomBtn.dataset.shBottom);
    const sh = state.sampleHandState;
    if (sh && sh.toBottom > 0 && idx >= 0 && idx < sh.hand.length) {
      const [moved] = sh.hand.splice(idx, 1);
      sh.library.push(moved);
      sh.toBottom = Math.max(0, sh.toBottom - 1);
      render();
    }
    return true;
  }

  if (e.target.closest('[data-sh-close]')) {
    state.decklistShowSampleHand = false;
    state.sampleHandState = null;
    render();
    return true;
  }

  // Pacote 3: Primer & Changelog toggles
  if (e.target.closest('[data-dl-toggle-primer]')) {
    state.decklistShowPrimer = !state.decklistShowPrimer;
    render();
    return true;
  }

  if (e.target.closest('[data-dl-edit-primer]')) {
    state.decklistEditPrimer = !state.decklistEditPrimer;
    if (state.decklistEditPrimer) state.decklistShowPrimer = true;
    render();
    return true;
  }

  const savePrimerBtn = e.target.closest('[data-dl-save-primer]');
  if (savePrimerBtn) {
    const dk = savePrimerBtn.dataset.dlSavePrimer || state.selectedDeck || '';
    const ta = document.getElementById('dl-primer-textarea');
    if (dk && ta) {
      setDeckPrimer(dk, ta.value);
      state.decklistEditPrimer = false;
      state.decklistShowPrimer = true;
      render();
      showToast(tr('Primer do deck salvo!', 'Deck Primer saved!'));
    }
    return true;
  }

  if (e.target.closest('[data-dl-toggle-changelog]')) {
    state.decklistShowChangelog = !state.decklistShowChangelog;
    render();
    return true;
  }

  const moveZoneBtn = e.target.closest('[data-dl-move-zone][data-to-zone]');
  if (moveZoneBtn) {
    const dk = moveZoneBtn.dataset.deckKey || state.selectedDeck || '';
    const fromZone = moveZoneBtn.dataset.dlMoveZone || 'main';
    const toZone = moveZoneBtn.dataset.toZone || 'wishlist';
    const cname = moveZoneBtn.dataset.cardName || '';
    const inputName = moveZoneBtn.dataset.inputName || cname;
    if (!dk || !cname) return true;

    if (toZone === 'sideboard' && state.deckBuilderStrictRules !== false) {
      const cache = getDeckCardsCacheEntry(dk);
      const sbCount = (cache && Array.isArray(cache.cards))
        ? cache.cards.filter(c => !c.isWishlist && c.isSideboard).reduce((a, c) => a + (Number(c.qty) || 1), 0)
        : 0;
      if (sbCount >= 15) {
        showToast(tr('Sideboard já está com 15 cartas (limite máximo).', 'Sideboard already has 15 cards (maximum limit).'), 'error');
        return true;
      }
    }
    const nextRaw = moveCardZoneInDecklist(getSavedDecklistText(dk), inputName, fromZone, toZone);
    state.decklistMenuCard = '';
    commitDecklistEdit(dk, nextRaw, render);
    showToast(toZone === 'wishlist'
      ? tr(`"${inputName}" movida para a Wishlist!`, `"${inputName}" moved to Wishlist!`)
      : tr(`"${inputName}" movida para o Sideboard!`, `"${inputName}" moved to Sideboard!`));
    return true;
  }

  const removeMainBtn = e.target.closest('[data-dl-remove-main]');
  if (removeMainBtn) {
    const dk = removeMainBtn.dataset.deckKey || state.selectedDeck || '';
    const cname = removeMainBtn.dataset.dlRemoveMain || '';
    const inputName = removeMainBtn.dataset.inputName || cname;
    if (!dk || !cname) return true;
    const nextRaw = updateCardQtyInDecklist(getSavedDecklistText(dk), inputName, 'main', 0, { setExact: true, aliases: [cname] });
    state.decklistMenuCard = '';
    commitDecklistEdit(dk, nextRaw, render);
    showToast(tr(`"${inputName}" removida do deck.`, `"${inputName}" removed from deck.`));
    return true;
  }

  const autoBasicsBtn = e.target.closest('[data-dl-auto-basics]');
  if (autoBasicsBtn) {
    const dk = autoBasicsBtn.dataset.dlAutoBasics || state.selectedDeck || '';
    const formatKey = state.format || 'commander';
    const cache = getDeckCardsCacheEntry(dk);
    const cards = (cache && Array.isArray(cache.cards)) ? cache.cards : [];
    if (!dk || !cards.length) return true;
    const hasExplicit = cards.some(c => !c.isWishlist && !c.isSideboard && Boolean(c.isCommander));
    const cmds = cards.filter(c => !c.isWishlist && !c.isSideboard && isDeckCommanderCard(c, dk, formatKey, hasExplicit));
    const bp = getCommanderTemplateBlueprint(cards, { thresholdOverride: getDeckOperationalThreshold(dk) ?? state.deckBuilderThreshold, commanders: cmds, deckKey: dk, formatKey });
    let allowedColors = [];
    if (cmds.length) {
      const s = new Set();
      cmds.forEach(c => (Array.isArray(c.colorIdentity) ? c.colorIdentity : []).forEach(col => s.add(col)));
      allowedColors = MANA_ORDER.filter(c => s.has(c));
    } else {
      allowedColors = getDeckColorIdentity(dk);
    }
    const prevRawText = getSavedDecklistText(dk);
    const prevPkgMap = getDeckCardPackageMap(dk);
    const dist = computeAutoBasicsDistribution(cards, { targetLands: bp.targetLands, allowedColors, deckKey: dk, formatKey });
    const nextRaw = applyAutoBasicsToDecklist(prevRawText, dist.counts);
    const summary = Object.entries(dist.counts).map(([k, v]) => `${v} ${k}`).join(', ') || tr('0 básicos necessários', '0 basics needed');
    state.deckUndoSnapshot = {
      deckKey: dk,
      label: tr(`Auto Basics aplicado (${summary})`, `Auto Basics applied (${summary})`),
      prevRawText,
      prevPkgMap
    };
    commitDecklistEdit(dk, nextRaw, render);
    showToast(tr(`Auto Basics aplicado (${summary}) · meta ${bp.targetLands} terrenos!`, `Auto Basics applied (${summary}) · ${bp.targetLands}-land target!`));
    return true;
  }

  const cutTo100Btn = e.target.closest('[data-dl-cut-to-100]');
  if (cutTo100Btn) {
    const dk = cutTo100Btn.dataset.dlCutTo100 || state.selectedDeck || '';
    const formatKey = state.format || 'commander';
    const cache = getDeckCardsCacheEntry(dk);
    const cards = (cache && Array.isArray(cache.cards)) ? cache.cards : [];
    if (!dk || !cards.length) return true;
    const hasExplicit = cards.some(c => !c.isWishlist && !c.isSideboard && Boolean(c.isCommander));
    const activeMain = cards.filter(c => !c.isWishlist && !c.isSideboard && !c.isCompanion);
    const total = activeMain.reduce((a, c) => a + (Number(c.qty) || 1), 0);
    const excess = total - 100;
    if (excess <= 0) return true;

    // Prioritize cutting high-MV non-land, non-commander, non-core-utility cards safely into Wishlist
    const candidates = activeMain
      .filter(c => !isDeckCommanderCard(c, dk, formatKey, hasExplicit) && !(c.meta && c.meta.isLand) && (Number(c.qty) || 1) === 1)
      .sort((a, b) => {
        const coreA = (a.meta && (a.meta.roles.includes('ramp') || a.meta.roles.includes('draw') || a.meta.roles.includes('interaction'))) ? 1 : 0;
        const coreB = (b.meta && (b.meta.roles.includes('ramp') || b.meta.roles.includes('draw') || b.meta.roles.includes('interaction'))) ? 1 : 0;
        if (coreA !== coreB) return coreA - coreB;
        return (Number(b.cmc) || 0) - (Number(a.cmc) || 0);
      });

    const prevRawText = getSavedDecklistText(dk);
    const prevPkgMap = getDeckCardPackageMap(dk);
    let nextRaw = prevRawText;
    const moved = [];
    for (const c of candidates) {
      if (moved.length >= excess) break;
      nextRaw = moveCardZoneInDecklist(nextRaw, c.name, 'main', 'wishlist');
      moved.push(c.name);
    }
    if (moved.length) {
      state.deckUndoSnapshot = {
        deckKey: dk,
        label: tr(`Cortar para 100: ${moved.length} carta(s) movida(s) para Wishlist`, `Cut to 100: ${moved.length} card(s) moved to Wishlist`),
        prevRawText,
        prevPkgMap
      };
      commitDecklistEdit(dk, nextRaw, render);
      showToast(tr(
        `Cortar para 100: ${moved.length} carta(s) movida(s) para a Wishlist (${moved.slice(0, 3).join(', ')}${moved.length > 3 ? '...' : ''}).`,
        `Cut to 100: ${moved.length} card(s) moved safely to Wishlist (${moved.slice(0, 3).join(', ')}${moved.length > 3 ? '...' : ''}).`
      ));
    }
    return true;
  }

  if (e.target.closest('[data-dl-toggle-legality]')) {
    state.decklistLegalityOpen = !state.decklistLegalityOpen;
    render();
    return true;
  }

  if (e.target.closest('[data-dl-filter-illegal]')) {
    if (!state.decklistFilters || typeof state.decklistFilters !== 'object') {
      state.decklistFilters = createEmptyDecklistFilters();
    }
    const cur = Array.isArray(state.decklistFilters.legality) ? state.decklistFilters.legality : [];
    state.decklistFilters.legality = cur.includes('illegal') ? [] : ['illegal'];
    render();
    return true;
  }

  const toggleCompBtn = e.target.closest('[data-dl-toggle-companion]');
  if (toggleCompBtn) {
    const dk = toggleCompBtn.dataset.deckKey || state.selectedDeck || '';
    const cname = toggleCompBtn.dataset.dlToggleCompanion || '';
    if (dk && cname) {
      const curComp = getDeckCompanionName(dk);
      const cache = getDeckCardsCacheEntry(dk);
      const liveCard = (cache && Array.isArray(cache.cards))
        ? cache.cards.find(c => String(c.name || '').toLowerCase() === cname.toLowerCase())
        : null;
      const isAlready = (curComp && curComp.toLowerCase() === cname.toLowerCase()) || (!curComp && Boolean(liveCard?.isCompanion));
      setDeckCompanionName(dk, isAlready ? '' : cname);
      state.decklistMenuCard = '';
      render();
      showToast(isAlready
        ? tr(`"${cname}" removido do slot de Companion.`, `"${cname}" removed from Companion slot.`)
        : tr(`"${cname}" definido como Companion (carta 101)!`, `"${cname}" set as Companion (card #101)!`));
    }
    return true;
  }

  const addWishlistBtn = e.target.closest('#btn-dl-add-wishlist');
  if (addWishlistBtn) {
    const dk = addWishlistBtn.dataset.deckKey || state.selectedDeck || '';
    const inp = document.getElementById('dl-wishlist-input');
    const val = (inp ? inp.value : '').trim();
    if (!val) {
      showToast(tr('Digite o nome da carta para adicionar à Wishlist.', 'Enter a card name to add to Wishlist.'), 'error');
      return true;
    }
    if (dk) {
      const nextRaw = appendCardToDecklistSection(getSavedDecklistText(dk), 'Wishlist', val);
      saveDecklistText(dk, nextRaw);
      state.deckXrayDecklistDraft = nextRaw;
      state.deckXrayDecklistDraftDeck = dk;
      loadDeckCardsForPage(dk, { force: true }).then(() => render());
      render();
      showToast(tr(`"${val}" adicionada à Wishlist!`, `"${val}" added to Wishlist!`));
    }
    return true;
  }

  const addSideboardBtn = e.target.closest('#btn-dl-add-sideboard');
  if (addSideboardBtn) {
    const dk = addSideboardBtn.dataset.deckKey || state.selectedDeck || '';
    const inp = document.getElementById('dl-sideboard-input');
    const val = (inp ? inp.value : '').trim();
    if (!val) {
      showToast(tr('Digite o nome da carta para adicionar ao Sideboard (ex.: "2 Negate").', 'Enter a card name to add to Sideboard (e.g. "2 Negate").'), 'error');
      return true;
    }
    if (dk) {
      const nextRaw = appendCardToDecklistSection(getSavedDecklistText(dk), 'Sideboard', val);
      saveDecklistText(dk, nextRaw);
      state.deckXrayDecklistDraft = nextRaw;
      state.deckXrayDecklistDraftDeck = dk;
      loadDeckCardsForPage(dk, { force: true }).then(() => render());
      render();
      showToast(tr(`"${val}" adicionada ao Sideboard!`, `"${val}" added to Sideboard!`));
    }
    return true;
  }

  const removeZoneBtn = e.target.closest('[data-dl-remove-zone][data-card-name]');
  if (removeZoneBtn) {
    const dk = removeZoneBtn.dataset.deckKey || state.selectedDeck || '';
    const zone = removeZoneBtn.dataset.dlRemoveZone || '';
    const cname = removeZoneBtn.dataset.cardName || '';
    if (dk && zone && cname) {
      const nextRaw = removeCardFromDecklistZone(getSavedDecklistText(dk), zone, cname);
      saveDecklistText(dk, nextRaw);
      state.deckXrayDecklistDraft = nextRaw;
      state.deckXrayDecklistDraftDeck = dk;
      loadDeckCardsForPage(dk, { force: true }).then(() => render());
      render();
      showToast(zone === 'sideboard'
        ? tr(`"${cname}" removida do Sideboard.`, `"${cname}" removed from Sideboard.`)
        : tr(`"${cname}" removida da Wishlist.`, `"${cname}" removed from Wishlist.`));
    }
    return true;
  }

  const promoteWishBtn = e.target.closest('[data-dl-promote-wishlist]');
  if (promoteWishBtn) {
    const dk = promoteWishBtn.dataset.deckKey || state.selectedDeck || '';
    const cname = promoteWishBtn.dataset.dlPromoteWishlist || '';
    if (dk && cname) {
      const removed = removeCardFromDecklistZone(getSavedDecklistText(dk), 'wishlist', cname);
      const nextRaw = appendCardToDecklistSection(removed, 'Deck', `1 ${cname}`);
      saveDecklistText(dk, nextRaw);
      state.deckXrayDecklistDraft = nextRaw;
      state.deckXrayDecklistDraftDeck = dk;
      loadDeckCardsForPage(dk, { force: true }).then(() => render());
      render();
      showToast(tr(`"${cname}" movida da Wishlist para o Deck principal!`, `"${cname}" moved from Wishlist to Main Deck!`));
    }
    return true;
  }

  if (e.target.closest('#btn-dl-toggle-filters')) {
    state.decklistFiltersOpen = !state.decklistFiltersOpen;
    render();
    return true;
  }

  const dlFilterBtn = e.target.closest('[data-dl-filter-axis][data-dl-filter-val]');
  if (dlFilterBtn) {
    const axis = dlFilterBtn.dataset.dlFilterAxis || '';
    const val = dlFilterBtn.dataset.dlFilterVal || '';
    if (!state.decklistFilters || typeof state.decklistFilters !== 'object') {
      state.decklistFilters = createEmptyDecklistFilters();
    }
    if (axis && val && Array.isArray(state.decklistFilters[axis])) {
      const cur = state.decklistFilters[axis];
      const idx = cur.indexOf(val);
      if (idx >= 0) cur.splice(idx, 1);
      else cur.push(val);
      render();
    }
    return true;
  }

  if (e.target.closest('[data-dl-clear-filters]')) {
    state.decklistFilters = createEmptyDecklistFilters();
    state.decklistSearch = '';
    render();
    return true;
  }

  if (e.target.closest('[data-dl-clear-search]')) {
    state.decklistSearch = '';
    render();
    return true;
  }

  // Custom Card Categories CRUD
  const addCatBtn = e.target.closest('#btn-dl-add-cat');
  if (addCatBtn) {
    const dk = addCatBtn.dataset.deckKey || state.selectedDeck || '';
    const inp = document.getElementById('dl-new-cat-input');
    const val = (inp ? inp.value : '').trim();
    if (!val) {
      showToast(tr('Digite um nome para a categoria.', 'Enter a category name.'), 'error');
      return true;
    }
    if (dk && addDeckCustomCategory(dk, val)) {
      render();
      showToast(tr(`Categoria "${val}" criada!`, `Category "${val}" created!`));
    }
    return true;
  }

  const delCatBtn = e.target.closest('[data-dl-del-cat]');
  if (delCatBtn) {
    const dk = delCatBtn.dataset.deckKey || state.selectedDeck || '';
    const cat = delCatBtn.dataset.dlDelCat || '';
    if (dk && cat && removeDeckCustomCategory(dk, cat)) {
      if (state.decklistFilters && Array.isArray(state.decklistFilters.customCats)) {
        state.decklistFilters.customCats = state.decklistFilters.customCats.filter(c => c !== cat);
      }
      render();
      showToast(tr(`Categoria "${cat}" removida.`, `Category "${cat}" removed.`));
    }
    return true;
  }

  const assignCardBtn = e.target.closest('[data-dl-assign-card]');
  if (assignCardBtn) {
    const cname = assignCardBtn.dataset.dlAssignCard || '';
    state.decklistMenuCard = '';
    state.decklistAssignCard = (state.decklistAssignCard === cname) ? '' : cname;
    render();
    return true;
  }

  const cardMenuBtn = e.target.closest('[data-dl-card-menu]');
  if (cardMenuBtn) {
    const cname = cardMenuBtn.dataset.dlCardMenu || '';
    state.decklistMenuCard = (state.decklistMenuCard === cname) ? '' : cname;
    render();
    return true;
  }

  const runArtPickerFetch = (cname, { append = false } = {}) => {
    if (!cname) return;
    if (append) {
      if (!state.decklistArtPickerNextPage || state.decklistArtPickerLoadingMore) return;
      state.decklistArtPickerLoadingMore = true;
      render();
      fetchCardPrintsFromScryfall(cname, { nextPageUrl: state.decklistArtPickerNextPage })
        .then(res => {
          if (state.decklistArtPickerCard !== cname) return;
          const prev = Array.isArray(state.decklistArtPickerPrints) ? state.decklistArtPickerPrints : [];
          const seen = new Set(prev.map(p => `${p.set}:${p.collectorNumber}`));
          const extra = (res.prints || []).filter(p => !seen.has(`${p.set}:${p.collectorNumber}`));
          state.decklistArtPickerPrints = prev.concat(extra);
          state.decklistArtPickerTotal = res.totalCards || state.decklistArtPickerPrints.length;
          state.decklistArtPickerNextPage = res.nextPageUrl || '';
          state.decklistArtPickerLoadingMore = false;
          render();
        })
        .catch(() => {
          if (state.decklistArtPickerCard !== cname) return;
          state.decklistArtPickerLoadingMore = false;
          showToast(tr('Não foi possível carregar mais artes agora.', 'Could not load more printings right now.'), 'error');
          render();
        });
      return;
    }

    state.decklistArtPickerLoading = true;
    state.decklistArtPickerLoadingMore = false;
    state.decklistArtPickerError = '';
    state.decklistArtPickerPrints = [];
    state.decklistArtPickerNextPage = '';
    render();

    fetchCardPrintsFromScryfall(cname, {
      query: state.decklistArtPickerQuery || '',
      styleFilter: state.decklistArtPickerFilter || ''
    })
      .then(res => {
        if (state.decklistArtPickerCard !== cname) return;
        state.decklistArtPickerPrints = Array.isArray(res.prints) ? res.prints : [];
        state.decklistArtPickerTotal = Number(res.totalCards) || state.decklistArtPickerPrints.length;
        state.decklistArtPickerNextPage = res.nextPageUrl || '';
        state.decklistArtPickerLoading = false;
        render();
      })
      .catch(() => {
        if (state.decklistArtPickerCard !== cname) return;
        state.decklistArtPickerLoading = false;
        state.decklistArtPickerError = tr(
          'Não foi possível carregar as artes no Scryfall agora.',
          'Could not load printings from Scryfall right now.'
        );
        render();
      });
  };

  const openArtBtn = e.target.closest('[data-dl-open-art]');
  if (openArtBtn) {
    const cname = openArtBtn.dataset.dlOpenArt || '';
    if (!cname) return true;
    state.decklistMenuCard = '';
    state.decklistPreviewCard = '';
    state.decklistArtPickerCard = cname;
    state.decklistArtPickerQuery = '';
    state.decklistArtPickerFilter = '';
    state.decklistArtPickerTotal = 0;
    runArtPickerFetch(cname, { append: false });
    return true;
  }

  if (e.target.closest('#btn-dl-art-search') && state.decklistArtPickerCard) {
    const inp = document.getElementById('dl-art-picker-query');
    if (inp) state.decklistArtPickerQuery = inp.value;
    runArtPickerFetch(state.decklistArtPickerCard, { append: false });
    return true;
  }

  const artFilterBtn = e.target.closest('[data-dl-art-filter]');
  if (artFilterBtn && state.decklistArtPickerCard) {
    const inp = document.getElementById('dl-art-picker-query');
    if (inp) state.decklistArtPickerQuery = inp.value;
    state.decklistArtPickerFilter = artFilterBtn.dataset.dlArtFilter || '';
    runArtPickerFetch(state.decklistArtPickerCard, { append: false });
    return true;
  }

  if (e.target.closest('[data-dl-art-clear-filter]') && state.decklistArtPickerCard) {
    state.decklistArtPickerQuery = '';
    state.decklistArtPickerFilter = '';
    runArtPickerFetch(state.decklistArtPickerCard, { append: false });
    return true;
  }

  if (e.target.closest('[data-dl-art-load-more]') && state.decklistArtPickerCard) {
    runArtPickerFetch(state.decklistArtPickerCard, { append: true });
    return true;
  }

  const pickArtBtn = e.target.closest('[data-dl-pick-art]');
  if (pickArtBtn) {
    const cname = pickArtBtn.dataset.dlPickArt || '';
    const idx = parseInt(pickArtBtn.dataset.artIdx || '-1', 10);
    const dk = state.selectedDeck || '';
    const print = (idx >= 0 && Array.isArray(state.decklistArtPickerPrints)) ? state.decklistArtPickerPrints[idx] : null;
    if (dk && cname && print && setDeckCardPrint(dk, cname, print)) {
      state.decklistArtPickerCard = '';
      state.decklistArtPickerLoading = false;
      state.decklistArtPickerError = '';
      render();
      showToast(tr(
        `Arte de "${cname}" atualizada (${print.set.toUpperCase()} #${print.collectorNumber})!`,
        `Art for "${cname}" updated (${print.set.toUpperCase()} #${print.collectorNumber})!`
      ));
    }
    return true;
  }

  const resetArtBtn = e.target.closest('[data-dl-reset-art]');
  if (resetArtBtn) {
    const cname = resetArtBtn.dataset.dlResetArt || '';
    const dk = state.selectedDeck || '';
    if (dk && cname && clearDeckCardPrint(dk, cname)) {
      state.decklistArtPickerCard = '';
      state.decklistArtPickerLoading = false;
      state.decklistArtPickerError = '';
      loadDeckCardsForPage(dk, { force: true }).then(() => render());
      render();
      showToast(tr(`Arte padrão restaurada para "${cname}".`, `Default art restored for "${cname}".`));
    }
    return true;
  }

  const closeArtBtn = e.target.closest('[data-dl-close-art]');
  if (closeArtBtn && (closeArtBtn.dataset.dlCloseArt !== 'backdrop' || e.target === closeArtBtn)) {
    state.decklistArtPickerCard = '';
    state.decklistArtPickerLoading = false;
    state.decklistArtPickerError = '';
    render();
    return true;
  }

  if (e.target.closest('[data-dl-close-assign]')) {
    state.decklistAssignCard = '';
    render();
    return true;
  }

  const setCardCatBtn = e.target.closest('[data-dl-set-card-cat]');
  if (setCardCatBtn) {
    const cname = setCardCatBtn.dataset.dlSetCardCat || '';
    const catVal = setCardCatBtn.dataset.catVal || '';
    const dk = state.selectedDeck || '';
    if (dk && cname && setDeckCardCategory(dk, cname, catVal)) {
      state.decklistAssignCard = '';
      render();
      showToast(catVal
        ? tr(`"${cname}" movida para "${catVal}"!`, `"${cname}" moved to "${catVal}"!`)
        : tr(`"${cname}" voltou para categoria automática.`, `"${cname}" reset to auto category.`));
    }
    return true;
  }

  const createAssignBtn = e.target.closest('[data-dl-create-and-assign]');
  if (createAssignBtn) {
    const cname = createAssignBtn.dataset.dlCreateAndAssign || '';
    const dk = state.selectedDeck || '';
    const inp = createAssignBtn.parentElement?.querySelector('[data-dl-inline-cat-input]');
    const newCat = (inp ? inp.value : '').trim();
    if (!newCat) {
      showToast(tr('Digite o nome da nova categoria.', 'Type a new category name.'), 'error');
      return true;
    }
    if (dk && cname && setDeckCardCategory(dk, cname, newCat)) {
      state.decklistAssignCard = '';
      render();
      showToast(tr(`Categoria "${newCat}" criada e aplicada a "${cname}"!`, `Category "${newCat}" created & assigned to "${cname}"!`));
    }
    return true;
  }

  const previewCardBtn = e.target.closest('[data-dl-preview-card]');
  if (previewCardBtn) {
    state.decklistMenuCard = '';
    state.decklistPreviewCard = previewCardBtn.dataset.dlPreviewCard || '';
    render();
    return true;
  }

  const closePreviewBtn = e.target.closest('[data-dl-close-preview]');
  if (closePreviewBtn && (closePreviewBtn.dataset.dlClosePreview !== 'backdrop' || e.target === closePreviewBtn)) {
    state.decklistPreviewCard = '';
    render();
    return true;
  }

  const reanalyzeFullBtn = e.target.closest('[data-deck-reanalyze-full]');
  if (reanalyzeFullBtn) {
    const dk = reanalyzeFullBtn.dataset.deckReanalyzeFull || state.selectedDeck || '';
    runDeckXrayAnalysis(dk, render, { fromSaved: true });
    return true;
  }

  const jumpDeck = e.target.closest('[data-jump-deck]');
  if (jumpDeck) {
    state.selectedDeck = jumpDeck.dataset.jumpDeck;
    state.deckDetailTab = 'summary';
    state.showDeckMetaEditor = false;
    state.showDeckCmdEditor = false;
    state.showDeckRenameEditor = false;
    state.showDeckMergePanel = false;
    state.deckMergeTarget = '';
    state.showDeckXrayAnalyzer = false;
    state.deckXrayDecklistDraft = '';
    state.deckXrayDecklistDraftDeck = '';
    state.decklistSearch = '';
    state.decklistFiltersOpen = false;
    state.decklistLegalityOpen = false;
    state.decklistFilters = createEmptyDecklistFilters();
    state.deckBuilderOpen = false;
    state.deckShowAllThemeCatalog = false;
    state.deckBuilderQuery = '';
    ensureEmptyDeckCommanderPreview(state.selectedDeck, render);
    state.deckBuilderResults = [];
    state.deckBuilderError = '';
    state.deckBuilderThreshold = null;
    resetBancada2TransientState();
    state.expandedQuadrant = '';
    state.decklistAssignCard = '';
    state.decklistPreviewCard = '';
    state.deckXrayError = '';
    state.cmdDraft = null;
    state.deckMinGames = 0;
    state.tab = 'decks';
    render();
    return true;
  }

  // Clickable 4-pillar power score breakdown toggle (shared between Deck X-Ray & Coach)
  const dpPillarBtn = e.target.closest('[data-dp-toggle-pillar]');
  if (dpPillarBtn) {
    const key = dpPillarBtn.dataset.dpTogglePillar || '';
    state.expandedPowerPillar = (state.expandedPowerPillar === key) ? '' : key;
    render();
    return true;
  }

  // Clickable 4-Quadrants breakdown toggle
  const daQuadBtn = e.target.closest('[data-da-toggle-quadrant]');
  if (daQuadBtn) {
    const key = daQuadBtn.dataset.daToggleQuadrant || '';
    state.expandedQuadrant = (state.expandedQuadrant === key) ? '' : key;
    render();
    return true;
  }

  const toggleXrayAnalyzerBtn = e.target.closest('[data-deck-toggle-analyzer]');
  if (toggleXrayAnalyzerBtn) {
    const dk = toggleXrayAnalyzerBtn.dataset.deckToggleAnalyzer || state.selectedDeck || '';
    state.showDeckXrayAnalyzer = !state.showDeckXrayAnalyzer;
    state.deckXrayError = '';
    if (state.showDeckXrayAnalyzer && dk) {
      state.deckXrayDecklistDraft = getSavedDecklistText(dk) || '';
      state.deckXrayDecklistDraftDeck = dk;
    } else {
      state.deckXrayDecklistDraft = '';
      state.deckXrayDecklistDraftDeck = '';
    }
    render();
    return true;
  }

  const runXrayBtn = e.target.closest('#btn-deck-xray-run-analysis');
  if (runXrayBtn) {
    const dk = runXrayBtn.dataset.deckKey || state.selectedDeck || '';
    runDeckXrayAnalysis(dk, render);
    return true;
  }

  const clearAnalysisBtn = e.target.closest('[data-deck-clear-analysis]');
  if (clearAnalysisBtn) {
    const dk = clearAnalysisBtn.dataset.deckClearAnalysis;
    if (dk && clearSavedDeckAnalysis(dk)) {
      state.showDeckXrayAnalyzer = false;
      render();
      showToast(tr('Análise da decklist removida deste deck.', 'Decklist analysis removed from this deck.'));
    }
    return true;
  }

  const openCoachAnalyzerBtn = e.target.closest('[data-deck-open-coach-analyzer]');
  if (openCoachAnalyzerBtn) {
    const dk = openCoachAnalyzerBtn.dataset.deckOpenCoachAnalyzer || state.selectedDeck || '';
    if (dk) {
      selectDeckForAnalyzer(dk);
      state.selectedDeck = dk;
      state.tab = 'decks';
      state.deckDetailTab = 'analysis';
      render();
    }
    return true;
  }

  const filterDeck = e.target.closest('[data-filter-deck]');
  if (filterDeck) { state.deck = filterDeck.dataset.filterDeck; render(); return true; }

  if (e.target.closest('[data-toggle-customizer]')) {
    state.showDeckCustomizer = !state.showDeckCustomizer;
    render();
    return true;
  }

  const toggleCmdBtn = e.target.closest('[data-toggle-cmd-editor]');
  if (toggleCmdBtn) {
    const dk = toggleCmdBtn.dataset.toggleCmdEditor;
    if (state.showDeckCmdEditor) {
      state.showDeckCmdEditor = false;
      state.cmdDraft = null;
    } else {
      const info = getDeckCommanderInfo(dk);
      const cols = getDeckColorIdentity(dk);
      state.showDeckCmdEditor = true;
      state.cmdDraft = { deck: dk, partner: info.partner, cmd1: info.cmd1, cmd2: info.cmd2, colors: cols.slice() };
    }
    render();
    return true;
  }

  const toggleCmdColorBtn = e.target.closest('[data-toggle-cmd-color]');
  if (toggleCmdColorBtn && state.cmdDraft) {
    const code = toggleCmdColorBtn.dataset.toggleCmdColor;
    state.cmdDraft.cmd1 = document.getElementById('deck-cmd-1')?.value ?? state.cmdDraft.cmd1;
    const inp2 = document.getElementById('deck-cmd-2');
    if (inp2) state.cmdDraft.cmd2 = inp2.value;
    const cur = new Set(state.cmdDraft.colors || []);
    if (cur.has(code)) cur.delete(code);
    else cur.add(code);
    state.cmdDraft.colors = MANA_ORDER.filter(c => cur.has(c));
    render();
    return true;
  }

  if (e.target.closest('[data-toggle-cmd-partner]')) {
    if (state.cmdDraft) {
      state.cmdDraft.cmd1 = document.getElementById('deck-cmd-1')?.value ?? state.cmdDraft.cmd1;
      const inp2 = document.getElementById('deck-cmd-2');
      if (inp2) state.cmdDraft.cmd2 = inp2.value;
      state.cmdDraft.partner = !state.cmdDraft.partner;
      render();
    }
    return true;
  }

  const saveCmdBtn = e.target.closest('[data-save-deck-cmd]');
  if (saveCmdBtn) {
    const dk = saveCmdBtn.dataset.saveDeckCmd;
    const partner = Boolean(state.cmdDraft && state.cmdDraft.partner);
    const cmd1 = (document.getElementById('deck-cmd-1')?.value || '').trim();
    const cmd2 = partner ? (document.getElementById('deck-cmd-2')?.value || '').trim() : '';
    if (!cmd1) {
      showToast(tr('Informe o nome do comandante.', 'Please enter the commander name.'), 'error');
      return true;
    }
    if (partner && !cmd2) {
      showToast(tr('Informe o nome do 2º comandante ou desligue a opção Partner.', 'Enter the 2nd commander name or turn off Partner.'), 'error');
      return true;
    }
    const colors = MANA_ORDER.filter(c => (state.cmdDraft?.colors || []).includes(c));
    deckMeta[dk] = { ...(deckMeta[dk] || {}), cmdCustom: true, partner, cmd1, cmd2, colorsCustom: true, colors };
    saveDeckMeta();
    state.showDeckCmdEditor = false;
    state.cmdDraft = null;
    onDataChange();
    showToast(partner ? tr('Comandantes Partner salvos!', 'Partner commanders saved!') : tr('Comandante atualizado!', 'Commander updated!'));
    return true;
  }

  const resetCmdBtn = e.target.closest('[data-reset-deck-cmd]');
  if (resetCmdBtn) {
    const dk = resetCmdBtn.dataset.resetDeckCmd;
    if (deckMeta[dk]) {
      delete deckMeta[dk].cmdCustom;
      delete deckMeta[dk].partner;
      delete deckMeta[dk].cmd1;
      delete deckMeta[dk].cmd2;
      delete deckMeta[dk].colorsCustom;
      delete deckMeta[dk].colors;
      pruneDeckMetaEntry(dk);
      saveDeckMeta();
    }
    state.showDeckCmdEditor = false;
    state.cmdDraft = null;
    onDataChange();
    showToast(tr('Comandante restaurado para o padrão.', 'Commander reset to default.'));
    return true;
  }

  if (e.target.closest('[data-toggle-deck-meta]')) {
    state.showDeckMetaEditor = !state.showDeckMetaEditor;
    render();
    return true;
  }

  if (e.target.closest('[data-deck-meta-today]')) {
    const inp = document.getElementById('deck-meta-date');
    if (inp) inp.value = todayIso();
    return true;
  }

  if (e.target.closest('[data-deck-meta-clear-date]')) {
    const inp = document.getElementById('deck-meta-date');
    if (inp) inp.value = '';
    return true;
  }

  const saveMetaBtn = e.target.closest('[data-save-deck-meta]');
  if (saveMetaBtn) {
    const dk = saveMetaBtn.dataset.saveDeckMeta;
    const rawUrl = (document.getElementById('deck-meta-url')?.value || '').trim();
    const url = sanitizeDeckUrl(rawUrl);
    if (rawUrl && !url) {
      showToast(tr('Link inválido. Use um endereço como https://moxfield.com/...', 'Invalid URL. Use a link like https://moxfield.com/...'), 'error');
      return true;
    }
    const lastUpdated = (document.getElementById('deck-meta-date')?.value || '').trim();
    const note = (document.getElementById('deck-meta-note')?.value || '').trim();
    deckMeta[dk] = { ...(deckMeta[dk] || {}), url, lastUpdated, note };
    pruneDeckMetaEntry(dk);
    saveDeckMeta();
    state.showDeckMetaEditor = false;
    render();
    showToast(tr('Decklist e data de mudança salvas!', 'Decklist and update date saved!'));
    return true;
  }

  const setIconBtn = e.target.closest('[data-set-deck-icon]');
  if (setIconBtn) {
    const dk = setIconBtn.dataset.styleDeck;
    const val = setIconBtn.dataset.setDeckIcon;
    if (!deckStyles[dk]) deckStyles[dk] = {};
    if (val === 'auto') delete deckStyles[dk].icon;
    else deckStyles[dk].icon = val;
    if (!deckStyles[dk].icon && !deckStyles[dk].color) delete deckStyles[dk];
    saveDeckStyles();
    render();
    return true;
  }

  const setColorBtn = e.target.closest('[data-set-deck-color]');
  if (setColorBtn) {
    const dk = setColorBtn.dataset.styleDeck;
    const val = setColorBtn.dataset.setDeckColor;
    if (!deckStyles[dk]) deckStyles[dk] = {};
    if (val === 'auto') delete deckStyles[dk].color;
    else deckStyles[dk].color = val;
    if (!deckStyles[dk].icon && !deckStyles[dk].color) delete deckStyles[dk];
    saveDeckStyles();
    render();
    return true;
  }

  const resetStyleBtn = e.target.closest('[data-reset-deck-style]');
  if (resetStyleBtn) {
    delete deckStyles[resetStyleBtn.dataset.resetDeckStyle];
    saveDeckStyles();
    render();
    showToast(tr('Estilo restaurado para o modo automático.', 'Style reset to automatic mode.'));
    return true;
  }

  const selDeck = e.target.closest('[data-select-deck]');
  if (selDeck) {
    state.selectedDeck = selDeck.dataset.selectDeck;
    state.deckDetailTab = 'summary';
    state.showDeckMetaEditor = false;
    state.showDeckCmdEditor = false;
    state.showDeckRenameEditor = false;
    state.showDeckMergePanel = false;
    state.deckMergeTarget = '';
    state.showDeckXrayAnalyzer = false;
    state.deckXrayDecklistDraft = '';
    state.deckXrayDecklistDraftDeck = '';
    state.decklistSearch = '';
    state.decklistFiltersOpen = false;
    state.decklistLegalityOpen = false;
    state.decklistFilters = createEmptyDecklistFilters();
    state.deckBuilderOpen = false;
    state.deckShowAllThemeCatalog = false;
    state.deckBuilderQuery = '';
    ensureEmptyDeckCommanderPreview(state.selectedDeck, render);
    state.deckBuilderResults = [];
    state.deckBuilderError = '';
    state.deckBuilderThreshold = null;
    resetBancada2TransientState();
    state.expandedQuadrant = '';
    state.decklistAssignCard = '';
    state.decklistMenuCard = '';
    state.decklistPreviewCard = '';
    state.decklistArtPickerCard = '';
    state.deckXrayError = '';
    state.cmdDraft = null;
    render();
    return true;
  }

  const deckViewBtn = e.target.closest('[data-deck-view]');
  if (deckViewBtn) { state.deckView = deckViewBtn.dataset.deckView; render(); return true; }

  const minG = e.target.closest('[data-min-games]');
  if (minG) { state.deckMinGames = Number(minG.dataset.minGames); render(); return true; }

  if (state.decklistMenuCard && !e.target.closest('[data-dl-menu-box]')) {
    state.decklistMenuCard = '';
    render();
  }

  return false;
}

export function handleDecksInput(e, { render }) {
  if (e.target.id === 'dcb-query-input') { state.deckBrowserQuery = e.target.value; return true; }
  if (e.target.id === 'dl-art-picker-query') { state.decklistArtPickerQuery = e.target.value; return true; }
  if (e.target.id === 'c60-sb-matchup') { state.c60SbMatchup = e.target.value; return true; }
  if (e.target.id === 'c60-sb-in') { state.c60SbIn = e.target.value; return true; }
  if (e.target.id === 'c60-sb-out') { state.c60SbOut = e.target.value; return true; }
  if (e.target.id === 'c60-sb-notes') { state.c60SbNotes = e.target.value; return true; }
  if (e.target.id === 'dl-new-pkg-name') { state.deckNewPkgName = e.target.value; return true; }
  if (e.target.id === 'dl-new-pkg-target') { state.deckNewPkgTarget = e.target.value; return true; }
  if (e.target.id === 'dl-new-pkg-query') { state.deckNewPkgQuery = e.target.value; return true; }
  if (e.target.id === 'deck-search') { state.deckSearch = e.target.value; render('deck-search'); return true; }
  if (e.target.id === 'dl-card-search') { state.decklistSearch = e.target.value; render('dl-card-search'); return true; }
  if (e.target.id === 'dl-builder-search-input') { state.deckBuilderQuery = e.target.value; return true; }
  if (e.target.id === 'deck-xray-decklist-input') {
    state.deckXrayDecklistDraft = e.target.value;
    state.deckXrayDecklistDraftDeck = state.selectedDeck || '';
    if (state.selectedDeck) saveDecklistText(state.selectedDeck, e.target.value, { silent: true });
    return true;
  }
  if (e.target.id === 'deck-cmd-1') { if (state.cmdDraft) state.cmdDraft.cmd1 = e.target.value; return true; }
  if (e.target.id === 'deck-cmd-2') { if (state.cmdDraft) state.cmdDraft.cmd2 = e.target.value; return true; }
  if (e.target.id === 'deck-folder-new-input') {
    state.deckFolderNewInput = e.target.value;
    return true;
  }
  if (e.target.id === 'new-deck-name' && state.newDeckDraft) {
    state.newDeckDraft.name = e.target.value;
    state.newDeckDraft.nameAutoFilled = false;
    if (!state.newDeckDraft.colorsTouched && !state.newDeckDraft.cmd1.trim()) {
      const auto = getEnemyCmdColorIdentity(e.target.value);
      if (Array.isArray(auto)) {
        state.newDeckDraft.colors = auto;
        render('new-deck-name');
      }
    }
    return true;
  }
  if (e.target.id === 'new-deck-cmd1' && state.newDeckDraft) {
    const val = e.target.value;
    state.newDeckDraft.cmd1 = val;
    if (state.newDeckDraft.cmd1Card && state.newDeckDraft.cmd1Card.name.toLowerCase() !== val.trim().toLowerCase()) {
      state.newDeckDraft.cmd1Card = null;
    }
    if (!state.newDeckDraft.colorsTouched) {
      recalcNewDeckDraftColors(state.newDeckDraft);
    }
    clearTimeout(newDeckCmdSearchTimer);
    if (val.trim().length >= 2) {
      newDeckCmdSearchTimer = setTimeout(() => {
        if (state.newDeckDraft && state.newDeckDraft.cmd1 === val) {
          runNewDeckCommanderSearch('cmd1', val, render, 'new-deck-cmd1');
        }
      }, 280);
    } else if (state.newDeckDraft.cmdSearchSlot === 'cmd1') {
      state.newDeckDraft.cmdSearchSlot = '';
      state.newDeckDraft.cmdSearchResults = [];
      state.newDeckDraft.cmdSearchError = '';
      render('new-deck-cmd1');
    }
    return true;
  }
  if (e.target.id === 'new-deck-cmd2' && state.newDeckDraft) {
    const val = e.target.value;
    state.newDeckDraft.cmd2 = val;
    if (state.newDeckDraft.cmd2Card && state.newDeckDraft.cmd2Card.name.toLowerCase() !== val.trim().toLowerCase()) {
      state.newDeckDraft.cmd2Card = null;
    }
    if (!state.newDeckDraft.colorsTouched) {
      recalcNewDeckDraftColors(state.newDeckDraft);
    }
    clearTimeout(newDeckCmdSearchTimer);
    if (val.trim().length >= 2) {
      newDeckCmdSearchTimer = setTimeout(() => {
        if (state.newDeckDraft && state.newDeckDraft.cmd2 === val) {
          runNewDeckCommanderSearch('cmd2', val, render, 'new-deck-cmd2');
        }
      }, 280);
    } else if (state.newDeckDraft.cmdSearchSlot === 'cmd2') {
      state.newDeckDraft.cmdSearchSlot = '';
      state.newDeckDraft.cmdSearchResults = [];
      state.newDeckDraft.cmdSearchError = '';
      render('new-deck-cmd2');
    }
    return true;
  }
  if (e.target.id === 'new-deck-url' && state.newDeckDraft) { state.newDeckDraft.url = e.target.value; return true; }
  if (e.target.id === 'new-deck-folder' && state.newDeckDraft) { state.newDeckDraft.folder = e.target.value; return true; }
  if (e.target.id === 'new-deck-list-input' && state.newDeckDraft) { state.newDeckDraft.decklistText = e.target.value; return true; }
  return false;
}

export function handleDecksChange(e, { render }) {
  // Pacote 1: Direct numeric quantity input on any card (Visual, Text, or Menu)
  if (e.target && e.target.dataset && e.target.dataset.dlQtyInput) {
    const dk = e.target.dataset.deckKey || state.selectedDeck || '';
    const cname = e.target.dataset.dlQtyInput || '';
    const inputName = e.target.dataset.inputName || cname;
    const zone = e.target.dataset.cardZone || 'main';
    const exactQty = Math.max(0, Math.min(99, Math.floor(Number(e.target.value) || 0)));
    if (!dk || !cname) return true;
    const cache = getDeckCardsCacheEntry(dk);
    const cards = (cache && Array.isArray(cache.cards)) ? cache.cards : [];
    const targetCard = cards.find(c => String(c.name || '').toLowerCase() === cname.toLowerCase());
    const maxAllowed = targetCard ? getMaxCopiesForCard(targetCard, state.format || 'commander') : 99;
    const finalQty = (zone !== 'wishlist' && state.deckBuilderStrictRules !== false && exactQty > maxAllowed) ? maxAllowed : exactQty;
    const nextRaw = updateCardQtyInDecklist(getSavedDecklistText(dk), inputName, zone, finalQty, { setExact: true, aliases: [cname, targetCard && targetCard.flavorName].filter(Boolean) });
    commitDecklistEdit(dk, nextRaw, render);
    return true;
  }
  // Pacote 1: Direct numeric quantity input in Basic Lands panel
  if (e.target && e.target.dataset && e.target.dataset.dlBasicInput) {
    const dk = e.target.dataset.deckKey || state.selectedDeck || '';
    const bName = e.target.dataset.dlBasicInput || '';
    const exactQty = Math.max(0, Math.min(99, Math.floor(Number(e.target.value) || 0)));
    if (!dk || !bName) return true;
    const { baseRaw, extraCmdCards } = ensureCommanderSeedInRaw(dk, getSavedDecklistText(dk));
    const nextRaw = updateCardQtyInDecklist(baseRaw, bName, 'main', exactQty, { setExact: true });
    commitDecklistEdit(dk, nextRaw, render, { extraKnownCards: extraCmdCards });
    return true;
  }
  // Pacote 1: Direct numeric quantity input in Card Browser
  if (e.target && e.target.dataset && e.target.dataset.dcbQtyInput !== undefined) {
    const idx = Number(e.target.dataset.dcbQtyInput);
    const dk = state.deckBrowserDeckKey || state.selectedDeck || '';
    const exactQty = Math.max(0, Math.min(99, Math.floor(Number(e.target.value) || 0)));
    const rawResults = Array.isArray(state.deckBrowserResults) ? state.deckBrowserResults : [];
    const cache = getDeckCardsCacheEntry(dk);
    const cards = (cache && Array.isArray(cache.cards)) ? cache.cards : [];
    const inDeckSet = new Set(cards.filter(c => !c.isWishlist && !c.isSideboard).map(c => String(c.name || '').toLowerCase()));
    const maxP = parseFloat(state.deckBrowserMaxPrice || '');
    const visibleResults = rawResults.filter(c => {
      if (!c) return false;
      if (state.deckBrowserHideInDeck && inDeckSet.has(String(c.name || '').toLowerCase())) return false;
      if (Number.isFinite(maxP) && maxP > 0) {
        const p = parseFloat(c.priceUsd || '');
        if (Number.isFinite(p) && p > maxP) return false;
      }
      return true;
    });
    const card = visibleResults[idx];
    if (dk && card) {
      const { baseRaw, extraCmdCards } = ensureCommanderSeedInRaw(dk, getSavedDecklistText(dk));
      const nextRaw = updateCardQtyInDecklist(baseRaw, card.name, 'main', exactQty, { setExact: true, set: card.set, collectorNumber: card.collectorNumber });
      commitDecklistEdit(dk, nextRaw, render, { extraKnownCards: [card, ...extraCmdCards] });
    }
    return true;
  }
  if (e.target.id === 'deck-merge-target-select') {
    state.deckMergeTarget = e.target.value || '';
    return true;
  }
  if (e.target.id === 'dcb-order-select') {
    state.deckBrowserOrder = e.target.value || 'edhrec';
    fetchDeckCardBrowserPage(1, render);
    return true;
  }
  if (e.target.id === 'deck-sort') {
    state.deckSort = e.target.value;
    state.deckSortDir = state.deckSort === 'name' ? 'asc' : 'desc';
    render();
    return true;
  }
  if (e.target.id === 'new-deck-borrowed' && state.newDeckDraft) { state.newDeckDraft.borrowed = e.target.checked; return true; }
  if (e.target && e.target.dataset && e.target.dataset.setDeckFolder) {
    const dk = e.target.dataset.setDeckFolder;
    let val = e.target.value;
    if (val === '__create_new__') {
      const created = typeof window !== 'undefined'
        ? window.prompt(tr('Nome da nova pasta para este deck:', 'New folder name for this deck:'), '')
        : '';
      if (!created || !created.trim()) {
        render();
        return true;
      }
      val = created.trim();
    }
    const saved = setDeckFolder(dk, val);
    render();
    showToast(saved
      ? tr(`Deck movido para a pasta "${saved}".`, `Deck moved to folder "${saved}".`)
      : tr('Deck removido da pasta.', 'Deck removed from folder.'));
    return true;
  }
  if (e.target && e.target.id === 'dl-group-select') {
    state.decklistGroupBy = e.target.value || 'template';
    render();
    return true;
  }
  if (e.target && e.target.id === 'dl-threshold-select') {
    const dk = e.target.dataset.deckKey || state.selectedDeck || '';
    const rawVal = String(e.target.value || '').trim();
    const nextVal = rawVal ? Number(rawVal) : null;
    state.deckBuilderThreshold = nextVal;
    if (dk) {
      setDeckOperationalThreshold(dk, nextVal);
      const cache = getDeckCardsCacheEntry(dk);
      if (cache && Array.isArray(cache.cards) && cache.cards.length) {
        const analysis = analyzeResolvedDeck(cache.cards, { thresholdOverride: nextVal });
        saveDeckAnalysisToMeta(dk, analysis);
      }
    }
    render();
    return true;
  }
  if (e.target && e.target.id === 'dl-bracket-select') {
    const dk = e.target.dataset.deckKey || state.selectedDeck || '';
    const rawVal = String(e.target.value || '').trim();
    const nextVal = rawVal ? Number(rawVal) : null;
    if (dk) setDeckTargetBracket(dk, nextVal);
    render();
    return true;
  }
  if (e.target && e.target.id === 'c60-archetype-select') {
    const dk = e.target.dataset.deckKey || state.selectedDeck || '';
    if (dk) setDeckConstructedArchetype(dk, e.target.value || 'auto');
    render();
    return true;
  }
  return false;
}

export function handleDecksKeydown(e, { render }) {
  // Pacote 1: Ctrl+Z / Ctrl+Y multi-step Undo/Redo when editing a decklist
  if ((e.ctrlKey || e.metaKey) && !e.altKey && state.selectedDeck && state.deckDetailTab === 'decklist') {
    const tag = e.target && e.target.tagName ? e.target.tagName.toUpperCase() : '';
    if (tag !== 'INPUT' && tag !== 'TEXTAREA' && tag !== 'SELECT') {
      const k = String(e.key || '').toLowerCase();
      if (k === 'z' && !e.shiftKey) {
        const prevRaw = popDeckUndoSnapshot(state.selectedDeck, getSavedDecklistText(state.selectedDeck));
        if (prevRaw !== null) {
          e.preventDefault();
          commitDecklistEdit(state.selectedDeck, prevRaw, render, { skipHistory: true });
          showToast(tr('Alteração desfeita (Ctrl+Z).', 'Edit undone (Ctrl+Z).'));
          return true;
        }
      } else if (k === 'y' || (k === 'z' && e.shiftKey)) {
        const nextRaw = popDeckRedoSnapshot(state.selectedDeck, getSavedDecklistText(state.selectedDeck));
        if (nextRaw !== null) {
          e.preventDefault();
          commitDecklistEdit(state.selectedDeck, nextRaw, render, { skipHistory: true });
          showToast(tr('Alteração refeita (Ctrl+Y).', 'Edit redone (Ctrl+Y).'));
          return true;
        }
      }
    }
  }
  if (e.key !== 'Enter') return false;
  if (e.target && e.target.dataset && (e.target.dataset.dlQtyInput || e.target.dataset.dlBasicInput || e.target.dataset.dcbQtyInput !== undefined)) {
    e.preventDefault();
    e.target.blur();
    return true;
  }
  if (e.target && e.target.id === 'dcb-query-input') {
    e.preventDefault();
    state.deckBrowserQuery = e.target.value;
    fetchDeckCardBrowserPage(1, render);
    return true;
  }
  if (e.target && e.target.id === 'dl-art-picker-query') {
    e.preventDefault();
    state.decklistArtPickerQuery = e.target.value;
    document.getElementById('btn-dl-art-search')?.click();
    return true;
  }
  if (e.target && (e.target.id === 'dl-new-pkg-name' || e.target.id === 'dl-new-pkg-target' || e.target.id === 'dl-new-pkg-query')) {
    e.preventDefault();
    document.getElementById('btn-dl-create-theme-pkg')?.click();
    return true;
  }
  if (e.target && e.target.id === 'deck-folder-new-input') {
    e.preventDefault();
    document.getElementById('btn-create-deck-folder')?.click();
    return true;
  }
  if (e.target && e.target.id === 'new-deck-cmd1' && state.newDeckDraft) {
    e.preventDefault();
    clearTimeout(newDeckCmdSearchTimer);
    runNewDeckCommanderSearch('cmd1', e.target.value, render, 'new-deck-cmd1');
    return true;
  }
  if (e.target && e.target.id === 'new-deck-cmd2' && state.newDeckDraft) {
    e.preventDefault();
    clearTimeout(newDeckCmdSearchTimer);
    runNewDeckCommanderSearch('cmd2', e.target.value, render, 'new-deck-cmd2');
    return true;
  }
  if (e.target && e.target.id === 'dl-builder-search-input') {
    e.preventDefault();
    const dk = state.selectedDeck || '';
    if (dk) runDeckBuilderSearch(dk, e.target.value, render);
    return true;
  }
  if (e.target && e.target.id === 'dl-wishlist-input') {
    e.preventDefault();
    document.getElementById('btn-dl-add-wishlist')?.click();
    return true;
  }
  if (e.target && e.target.id === 'dl-sideboard-input') {
    e.preventDefault();
    document.getElementById('btn-dl-add-sideboard')?.click();
    return true;
  }
  return false;
}
