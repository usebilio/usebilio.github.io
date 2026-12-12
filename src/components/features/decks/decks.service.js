import { state, getSelectedOpponents } from '../../../lib/state/store.js';
import {
  isFavDeck,
  getRegisteredDecks,
  deckDisplayName,
  getDeckCommanderInfo,
  getDeckFolders,
  getDeckFolder
} from '../../../lib/decks/deck-style.service.js';
import { getSavedDeckAnalysis } from '../../../lib/deck-analysis/deck-analysis-meta.js';
import { groupDecks } from '../../../lib/stats/stats.utils.js';

export function prepareDeckLists(filtered) {
  let decks = groupDecks(filtered);

  // Merge manually registered decks (0 games) when no match-only filter excludes them
  const matchOnlyFilter = state.month !== 'all' || getSelectedOpponents().length > 0 || state.pod !== 'all' || Boolean(state.enemyCmdFilter);
  if (!matchOnlyFilter) {
    const existing = new Set(decks.map(d => d.deck));
    const regList = getRegisteredDecks(state.format);
    const qs = state.quickSearch.trim().toLowerCase();
    for (const dk of regList) {
      if (existing.has(dk)) continue;
      const borrowed = dk.toLowerCase().includes('(emprestado)');
      if (state.deck !== 'all' && dk !== state.deck) continue;
      if (state.origin === 'own' && borrowed) continue;
      if (state.origin === 'borrowed' && !borrowed) continue;
      if (state.onlyFavorites && !isFavDeck(dk)) continue;
      if (qs) {
        const info = getDeckCommanderInfo(dk);
        const hay = `${dk} ${deckDisplayName(dk)} ${info.cmd1} ${info.cmd2}`.toLowerCase();
        if (!hay.includes(qs)) continue;
      }
      decks.push({
        deck: dk,
        borrowed,
        games: 0,
        w: 0,
        l: 0,
        d: 0,
        wr: 0,
        expWr: 0,
        delta: 0,
        wilson: 0,
        recent: [],
        matches: [],
        isRegisteredOnly: true
      });
    }
  }

  // Keep reference to all profile decks before folder/bracket/search narrowing so opening a deck always resolves
  const allProfileDecks = decks.slice();

  // Compute folder & bracket counts + folder aggregate summaries before applying folder/bracket filter
  const folderList = getDeckFolders();
  const folderCounts = { __all__: decks.length, __none__: 0 };
  const folderBucketMap = new Map();
  folderList.forEach(f => {
    folderCounts[f] = 0;
    folderBucketMap.set(f.toLowerCase(), { name: f, decks: [], games: 0, w: 0, l: 0, d: 0 });
  });

  const bracketCounts = { __all__: decks.length, 1: 0, 2: 0, 3: 0, 4: 0, 5: 0, none: 0 };
  for (const d of decks) {
    const f = getDeckFolder(d.deck);
    if (f) {
      const canonical = folderList.find(x => x.toLowerCase() === f.toLowerCase()) || f;
      folderCounts[canonical] = (folderCounts[canonical] || 0) + 1;
      const bKey = canonical.toLowerCase();
      if (!folderBucketMap.has(bKey)) {
        folderBucketMap.set(bKey, { name: canonical, decks: [], games: 0, w: 0, l: 0, d: 0 });
      }
      const bucket = folderBucketMap.get(bKey);
      bucket.decks.push(d);
      bucket.games += d.games;
      bucket.w += d.w;
      bucket.l += d.l;
      bucket.d += d.d;
    } else {
      folderCounts.__none__ += 1;
    }
    const analysis = getSavedDeckAnalysis(d.deck);
    const bNum = analysis && analysis.bracket && Number.isFinite(Number(analysis.bracket.num))
      ? Math.max(1, Math.min(5, Math.round(Number(analysis.bracket.num))))
      : 0;
    if (bNum >= 1 && bNum <= 5) bracketCounts[bNum] += 1;
    else bracketCounts.none += 1;
  }
  const hasAnyBracket = (bracketCounts[1] + bracketCounts[2] + bracketCounts[3] + bracketCounts[4] + bracketCounts[5]) > 0;

  const folderSummaries = folderList.map(f => {
    const b = folderBucketMap.get(f.toLowerCase()) || { name: f, decks: [], games: 0, w: 0, l: 0, d: 0 };
    const previewDecks = b.decks
      .slice()
      .sort((a, x) => (x.games - a.games) || deckDisplayName(a.deck).localeCompare(deckDisplayName(x.deck), 'pt-BR'))
      .slice(0, 3);
    return {
      name: b.name,
      deckCount: b.decks.length,
      games: b.games,
      w: b.w,
      l: b.l,
      d: b.d,
      wr: b.games ? (b.w / b.games) : 0,
      previewDecks
    };
  });

  // Determine real-folder navigation mode:
  // - Root ('all') with folders & no narrowing filter: shows Folder Cards + ONLY unfiled decks!
  // - Open folder (specific name): shows ONLY decks inside that folder!
  // - '__flat__' (or searching/filtering by bracket/favs/minGames on root): searches across all decks!
  const folderFilter = state.deckFolderFilter || 'all';
  const hasNarrowingFilter = Boolean(
    state.deckSearch.trim()
    || state.onlyFavorites
    || state.deckMinGames > 0
    || (state.deckBracketFilter && state.deckBracketFilter !== 'all')
  );
  const isOpenFolderView = folderFilter !== 'all' && folderFilter !== '__none__' && folderFilter !== '__flat__';
  const isFolderRootView = folderFilter === 'all' && folderList.length > 0 && !hasNarrowingFilter;
  const openFolderSummary = isOpenFolderView
    ? (folderSummaries.find(fs => fs.name.toLowerCase() === folderFilter.toLowerCase()) || { name: folderFilter, deckCount: 0, games: 0, w: 0, l: 0, d: 0, wr: 0, previewDecks: [] })
    : null;

  // Apply folder filter
  if (isFolderRootView || folderFilter === '__none__') {
    decks = decks.filter(d => !getDeckFolder(d.deck));
  } else if (isOpenFolderView) {
    const targetLow = folderFilter.toLowerCase();
    decks = decks.filter(d => getDeckFolder(d.deck).toLowerCase() === targetLow);
  }

  // Apply bracket filter
  const bracketFilter = state.deckBracketFilter || 'all';
  if (bracketFilter !== 'all') {
    if (bracketFilter === 'none') {
      decks = decks.filter(d => {
        const a = getSavedDeckAnalysis(d.deck);
        return !(a && a.bracket && Number.isFinite(Number(a.bracket.num)));
      });
    } else {
      const targetNum = Number(bracketFilter);
      decks = decks.filter(d => {
        const a = getSavedDeckAnalysis(d.deck);
        return Boolean(a && a.bracket && Math.round(Number(a.bracket.num)) === targetNum);
      });
    }
  }

  if (state.deckSearch.trim()) {
    const q = state.deckSearch.trim().toLowerCase();
    decks = decks.filter(d => {
      const info = getDeckCommanderInfo(d.deck);
      const folder = getDeckFolder(d.deck);
      return d.deck.toLowerCase().includes(q)
        || deckDisplayName(d.deck).toLowerCase().includes(q)
        || info.cmd1.toLowerCase().includes(q)
        || info.cmd2.toLowerCase().includes(q)
        || folder.toLowerCase().includes(q);
    });
  }

  const totalBeforeMin = decks.length;
  const visibleDecks = decks.filter(d => d.games >= state.deckMinGames);
  const sortDir = state.deckSortDir === 'asc' ? 1 : -1;

  visibleDecks.sort((a, b) => {
    const cmpName = () => deckDisplayName(a.deck).localeCompare(deckDisplayName(b.deck), 'pt-BR');
    if (state.deckSort === 'name') {
      return sortDir * cmpName();
    }
    if (state.deckSort === 'weighted') {
      const ha = a.games > 0 ? 1 : 0;
      const hb = b.games > 0 ? 1 : 0;
      if (hb !== ha) return hb - ha;
      return (sortDir * (a.wilson - b.wilson)) || (sortDir * (a.games - b.games)) || cmpName();
    }
    if (state.deckSort === 'fav') {
      const fa = isFavDeck(a.deck) ? 1 : 0;
      const fb = isFavDeck(b.deck) ? 1 : 0;
      if (fa !== fb) return sortDir * (fa - fb);
      return (b.games - a.games) || (b.wr - a.wr) || cmpName();
    }
    if (state.deckSort === 'wr') {
      const ha = a.games > 0 ? 1 : 0;
      const hb = b.games > 0 ? 1 : 0;
      if (hb !== ha) return hb - ha;
      if (sortDir === -1) {
        const qa = a.games >= 5 ? 1 : 0;
        const qb = b.games >= 5 ? 1 : 0;
        if (qb !== qa) return qb - qa;
      }
      return (sortDir * (a.wr - b.wr)) || (b.games - a.games) || cmpName();
    }
    if (state.deckSort === 'wins') {
      return (sortDir * (a.w - b.w)) || (sortDir * (a.wr - b.wr)) || cmpName();
    }
    // Default: 'games' (Volume de jogos)
    return (sortDir * (a.games - b.games)) || (sortDir * (a.wr - b.wr)) || cmpName();
  });

  const splitHonorable = state.deckSort === 'wr' && sortDir === -1 && visibleDecks.some(d => d.games >= 5) && visibleDecks.some(d => d.games < 5);
  const mainDecks = splitHonorable ? visibleDecks.filter(d => d.games >= 5) : visibleDecks;
  const honorableDecks = splitHonorable ? visibleDecks.filter(d => d.games < 5) : [];
  const showWeighted = state.deckSort === 'weighted';
  const activeDeckObj = state.selectedDeck
    ? (visibleDecks.find(d => d.deck === state.selectedDeck) || allProfileDecks.find(d => d.deck === state.selectedDeck) || null)
    : null;

  return {
    totalBeforeMin,
    totalUnfilteredDecks: allProfileDecks.length,
    allProfileDecks,
    visibleDecks,
    splitHonorable,
    mainDecks,
    honorableDecks,
    showWeighted,
    activeDeckObj,
    folderList,
    folderCounts,
    folderSummaries,
    isFolderRootView,
    isOpenFolderView,
    openFolderSummary,
    bracketCounts,
    hasAnyBracket
  };
}
