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

  // Compute folder & bracket counts on profile decks before applying folder/bracket filter
  const folderList = getDeckFolders();
  const folderCounts = { __all__: decks.length, __none__: 0 };
  folderList.forEach(f => { folderCounts[f] = 0; });

  const bracketCounts = { __all__: decks.length, 1: 0, 2: 0, 3: 0, 4: 0, 5: 0, none: 0 };
  for (const d of decks) {
    const f = getDeckFolder(d.deck);
    if (f) {
      const canonical = folderList.find(x => x.toLowerCase() === f.toLowerCase()) || f;
      folderCounts[canonical] = (folderCounts[canonical] || 0) + 1;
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

  // Apply folder filter
  const folderFilter = state.deckFolderFilter || 'all';
  if (folderFilter !== 'all') {
    if (folderFilter === '__none__') {
      decks = decks.filter(d => !getDeckFolder(d.deck));
    } else {
      const targetLow = folderFilter.toLowerCase();
      decks = decks.filter(d => getDeckFolder(d.deck).toLowerCase() === targetLow);
    }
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

  visibleDecks.sort((a, b) => {
    if (state.deckSort === 'weighted') return (b.wilson - a.wilson) || (b.games - a.games);
    if (state.deckSort === 'fav') {
      const fa = isFavDeck(a.deck) ? 1 : 0;
      const fb = isFavDeck(b.deck) ? 1 : 0;
      if (fb !== fa) return fb - fa;
      return (b.games - a.games) || (b.wr - a.wr) || deckDisplayName(a.deck).localeCompare(deckDisplayName(b.deck), 'pt-BR');
    }
    if (state.deckSort === 'wr') {
      const qa = a.games >= 5 ? 1 : 0;
      const qb = b.games >= 5 ? 1 : 0;
      if (qb !== qa) return qb - qa;
      const ha = a.games > 0 ? 1 : 0;
      const hb = b.games > 0 ? 1 : 0;
      if (hb !== ha) return hb - ha;
      return (b.wr - a.wr) || (b.games - a.games);
    }
    if (state.deckSort === 'wins') return (b.w - a.w) || (b.wr - a.wr);
    if (state.deckSort === 'name') return deckDisplayName(a.deck).localeCompare(deckDisplayName(b.deck), 'pt-BR');
    return (b.games - a.games) || (b.wr - a.wr) || deckDisplayName(a.deck).localeCompare(deckDisplayName(b.deck), 'pt-BR');
  });

  const splitHonorable = state.deckSort === 'wr' && visibleDecks.some(d => d.games >= 5) && visibleDecks.some(d => d.games < 5);
  const mainDecks = splitHonorable ? visibleDecks.filter(d => d.games >= 5) : visibleDecks;
  const honorableDecks = splitHonorable ? visibleDecks.filter(d => d.games < 5) : [];
  const showWeighted = state.deckSort === 'weighted';
  const activeDeckObj = state.selectedDeck
    ? (visibleDecks.find(d => d.deck === state.selectedDeck) || allProfileDecks.find(d => d.deck === state.selectedDeck) || null)
    : null;

  return {
    totalBeforeMin,
    totalUnfilteredDecks: allProfileDecks.length,
    visibleDecks,
    splitHonorable,
    mainDecks,
    honorableDecks,
    showWeighted,
    activeDeckObj,
    folderList,
    folderCounts,
    bracketCounts,
    hasAnyBracket
  };
}
