import { STORAGE_KEYS, readString, writeString } from '../../services/storage/storage.service.js';
import { getFormatDef, loadFormat, saveFormat } from '../config/formats.config.js';
import { loadTheme, saveTheme, applyTheme, prefersSystemDark } from '../config/themes.config.js';

const DEFAULT_LANG = 'pt';

function loadLang() {
  const raw = readString(STORAGE_KEYS.LANG, DEFAULT_LANG);
  return (raw === 'en' || raw === 'pt') ? raw : DEFAULT_LANG;
}

export function saveLang(lang) {
  writeString(STORAGE_KEYS.LANG, lang);
}

function loadPlayerName() {
  return readString(STORAGE_KEYS.PLAYER_NAME, '').trim();
}

export function savePlayerName(name) {
  const clean = String(name || '').trim().slice(0, 40);
  state.playerName = clean;
  writeString(STORAGE_KEYS.PLAYER_NAME, clean);
  return clean;
}

function todayIsoLocal() {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

export let activeFormatKey = loadFormat();

export function getActiveFormat() {
  return getFormatDef(activeFormatKey);
}

export function setActiveFormat(nextKey) {
  activeFormatKey = nextKey;
  state.format = nextKey;
  saveFormat(nextKey);
}

let lastLightThemeKey = 'default';

export function setActiveTheme(nextKey, { explicit = true } = {}) {
  if (nextKey === 'auto') {
    saveTheme('auto');
    const resolved = prefersSystemDark() ? 'midnight' : 'default';
    const def = applyTheme(resolved);
    if (def.key !== 'midnight') lastLightThemeKey = def.key;
    state.theme = def.key;
    return def;
  }
  const def = applyTheme(nextKey);
  if (def.key !== 'midnight') lastLightThemeKey = def.key;
  state.theme = def.key;
  saveTheme(def.key, { explicit });
  return def;
}

export function toggleDarkModeTheme() {
  if (state.theme === 'midnight') {
    return setActiveTheme(lastLightThemeKey || 'default');
  }
  lastLightThemeKey = state.theme || 'default';
  return setActiveTheme('midnight');
}

export function createEmptyDecklistFilters() {
  return {
    types: [],
    roles: [],
    cmc: [],
    colors: [],
    producedMana: [],
    rarities: [],
    subtypes: [],
    keywords: [],
    customCats: [],
    legality: []
  };
}

export const state = {
  lang: loadLang(),
  langMenuOpen: false,
  theme: loadTheme(),
  themeMenuOpen: false,
  playerName: loadPlayerName(),
  editingPlayerName: false,
  format: activeFormatKey,
  formatMenuOpen: false,
  dataHubOpen: false,
  dataHubTab: 'account', // 'account' | 'feedback' | 'metrics' (admin-only tabs)
  dataHubFeedbackFilter: 'open', // 'open' | 'resolved' | 'all'
  adminMetricsSearch: '',
  adminMetricsFormat: 'all',
  adminMetricsSort: 'wr', // 'decks' | 'wins' | 'wr' | 'games'
  adminMetricsView: 'decks', // 'decks' | 'commanders'
  feedbackOpen: false,
  friendsOpen: false,
  friendsTab: 'notifications', // 'notifications' | 'friends' | 'code'
  friendsExpandedUid: '',
  friendsCodeInput: '',
  friendsRemoveConfirmUid: '',
  pendingInviteCode: '',
  resetConfirmStep: 0,
  tab: 'overview',
  showFilters: false,
  onlyFavorites: false,
  quickSearch: '',
  month: 'all',
  deck: 'all',
  player: 'all',
  players: [],
  playerMenuOpen: false,
  playerMenuSearch: '',
  pod: 'all',
  origin: 'all',
  enemyCmdFilter: '',
  // Overview tab controls
  monthlyChartMode: 'wr',
  // Decks tab controls
  deckView: 'cards',
  deckMinGames: 0,
  deckSort: 'games',
  deckSortDir: 'desc', // 'desc' | 'asc'
  deckSearch: '',
  deckFolderFilter: 'all', // 'all' | '__none__' | folder name
  deckBracketFilter: 'all', // 'all' | '1'..'5' | 'none'
  deckGarageFiltersOpen: false,
  deckHeaderMenuOpen: false,
  decklistToolsMenuOpen: false,
  deckBlueprintCollapsed: false,
  deckBlueprintActivePillar: 'themes', // 'themes' | 'utility' | 'lands' | 'gc'
  c60ActivePillar: 'motor', // 'motor' | 'lands' | 'sideboard'
  c60ShowSbGuideForm: false,
  c60SbMatchup: '',
  c60SbIn: '',
  c60SbOut: '',
  c60SbNotes: '',
  deckGuideOpen: false,
  deckGuideStep: 0,
  deckGuideDismissedHint: false,
  showDeckFolderManager: false,
  deckFolderEditTarget: '', // folder name open for bulk add/remove deck checklist
  deckFolderCardMenu: '', // deckKey whose inline card folder picker is open
  deckFolderNewInput: '',
  selectedDeck: null,
  showDeckMergePanel: false,
  deckMergeTarget: '',
  deckDetailTab: 'summary', // 'summary' | 'decklist' | 'analysis'
  decklistViewMode: 'visual', // 'visual' | 'text'
  decklistGroupBy: 'template', // 'template' | 'type' | 'role' | 'custom'
  decklistSearch: '',
  decklistFiltersOpen: false,
  decklistLegalityOpen: false,
  decklistGcCollapsed: false,
  decklistFilters: createEmptyDecklistFilters(),
  deckBuilderOpen: false,
  deckBuilderQuery: '',
  deckBuilderStrictRules: true,
  deckBuilderLoading: false,
  deckBuilderResults: [],
  deckBuilderError: '',
  deckBuilderThreshold: null,
  decklistReplaceTarget: '',
  decklistReplaceDeck: '',
  decklistSnowBasics: false,
  decklistOwnedMode: false,
  decklistShowPrimer: false,
  decklistEditPrimer: false,
  decklistShowChangelog: false,
  decklistShowSampleHand: false,
  sampleHandState: null, // { deckKey, library: [], hand: [], mulligans: 0, toBottom: 0 }
  // Bancada 2.0 (v3.17 preview): Theme Packages, Paginated Card Browser, Autofill & Undo
  deckBrowserOpen: false,
  deckBrowserDeckKey: '',
  deckBrowserPkgId: '',
  deckBrowserTitle: '',
  deckBrowserTarget: 0,
  deckBrowserQuery: '',
  deckBrowserOrder: 'edhrec', // 'edhrec' | 'cmc' | 'usd' | 'name'
  deckBrowserHideInDeck: false,
  deckBrowserMaxPrice: '', // '' | '1' | '5' | '10'
  deckBrowserMvFilter: '', // '' | '0-2' | '3-4' | '5+'
  deckBrowserTypeFilter: '', // '' | 'creature' | 'instant' | 'sorcery' | 'artifact' | 'enchantment' | 'land'
  deckBrowserGcCategory: 'all', // 'all' | 'disruption' | 'tutors' | 'resource' | 'fast_mana' | 'combo'
  deckBrowserGcCounts: null,
  deckBrowserPage: 1,
  deckBrowserTotalCards: 0,
  deckBrowserTotalPages: 1,
  deckBrowserStartIdx: 0,
  deckBrowserEndIdx: 0,
  deckBrowserScryfallUrl: '',
  deckBrowserZoom: 'normal', // 'normal' | 'large'
  deckBrowserLoading: false,
  deckBrowserResults: [],
  deckBrowserError: '',
  deckShowNewPkgForm: false,
  deckShowAllThemeCatalog: false,
  deckNewPkgName: '',
  deckNewPkgTarget: '8',
  deckNewPkgQuery: '',
  deckAutofillBusyPkg: '',
  deckRecentlyAddedCards: [],
  deckUndoSnapshot: null, // { deckKey, label, prevRawText, prevPkgMap }
  decklistAssignCard: '',
  decklistMenuCard: '',
  decklistPreviewCard: '',
  decklistArtPickerCard: '',
  decklistArtPickerLoading: false,
  decklistArtPickerError: '',
  decklistArtPickerPrints: [],
  decklistArtPickerQuery: '',
  decklistArtPickerFilter: '',
  decklistArtPickerTotal: 0,
  decklistArtPickerNextPage: '',
  decklistArtPickerLoadingMore: false,
  showDeckCustomizer: false,
  showDeckMetaEditor: false,
  showDeckCmdEditor: false,
  showDeckRenameEditor: false,
  showDeckXrayAnalyzer: false,
  deckXrayDecklistDraft: '',
  deckXrayDecklistDraftDeck: '',
  deckXrayAnalyzing: false,
  deckXrayError: '',
  expandedPowerPillar: '', // '' | 'lethality' | 'speed' | 'consistency' | 'interaction'
  expandedQuadrant: '', // '' | 'developing' | 'parity' | 'winning' | 'behind'
  cmdDraft: null,
  showNewDeckForm: false,
  newDeckDraft: null,
  // Opponents tab controls
  oppSubTab: 'players',
  oppSearch: '',
  selectedPlayer: null,
  // History tab controls
  histSearch: '',
  histRes: 'all',
  histOrder: 'desc',
  editingMatchId: null,
  confirmDeleteMatchId: null,
  // Performance & Coach tab controls (merged in v3.6.0, free for all users)
  perfTab: 'benchmarks', // 'benchmarks' | 'coach' | 'analyzer'
  coachSection: 'all', // 'all' | 'archetypes' | 'pods' | 'timing' | 'matchups'
  coachShowEditor: false,
  coachSelectedArch: 'all',
  // Report tab form state
  report: {
    date: todayIsoLocal(),
    monthIdx: new Date().getMonth(),
    year: String(new Date().getFullYear()),
    deck: '',
    borrowed: false,
    res: 'V',
    playerConceded: false,
    ordem: '',
    turns: '',
    opponents: Array.from({ length: getFormatDef(activeFormatKey).defaultOpps || 3 }, () => ({ cmd: '', player: '', winner: false, conceded: false, friendUid: '' })),
    sendToFriends: true,
    notes: '',
    showPasteBox: false,
    pasteText: ''
  }
};

export function getSelectedOpponents() {
  if (Array.isArray(state.players) && state.players.length) {
    return state.players.filter(Boolean);
  }
  if (state.player && state.player !== 'all') {
    return [state.player];
  }
  return [];
}

export function setSelectedOpponents(list) {
  const seen = new Set();
  const clean = [];
  for (const raw of (Array.isArray(list) ? list : [])) {
    const name = String(raw || '').trim();
    if (!name || name === 'all') continue;
    const low = name.toLowerCase();
    if (seen.has(low)) continue;
    seen.add(low);
    clean.push(name);
  }
  state.players = clean;
  state.player = clean.length === 1 ? clean[0] : (clean.length > 1 ? clean.join(', ') : 'all');
  return clean;
}

export function toggleSelectedOpponent(name) {
  const clean = String(name || '').trim();
  if (!clean || clean === 'all') return getSelectedOpponents();
  const cur = getSelectedOpponents();
  const idx = cur.findIndex(p => p.toLowerCase() === clean.toLowerCase());
  if (idx >= 0) cur.splice(idx, 1);
  else cur.push(clean);
  return setSelectedOpponents(cur);
}

export function resetProfileFilters() {
  state.month = 'all';
  state.deck = 'all';
  state.player = 'all';
  state.players = [];
  state.playerMenuOpen = false;
  state.playerMenuSearch = '';
  state.pod = 'all';
  state.origin = 'all';
  state.onlyFavorites = false;
  state.quickSearch = '';
  state.enemyCmdFilter = '';
  state.deckFolderFilter = 'all';
  state.deckBracketFilter = 'all';
  state.showDeckFolderManager = false;
  state.deckFolderEditTarget = '';
  state.deckFolderCardMenu = '';
  state.deckFolderNewInput = '';
  state.selectedDeck = null;
  state.deckDetailTab = 'summary';
  state.decklistSearch = '';
  state.decklistAssignCard = '';
  state.decklistPreviewCard = '';
  state.selectedPlayer = null;
  state.showDeckCustomizer = false;
  state.showDeckMetaEditor = false;
  state.showDeckCmdEditor = false;
  state.showDeckRenameEditor = false;
  state.showDeckXrayAnalyzer = false;
  state.deckXrayDecklistDraft = '';
  state.deckXrayDecklistDraftDeck = '';
  state.deckXrayAnalyzing = false;
  state.deckXrayError = '';
  state.expandedPowerPillar = '';
  state.expandedQuadrant = '';
  state.cmdDraft = null;
  state.showNewDeckForm = false;
  state.newDeckDraft = null;
  state.deckSearch = '';
  state.oppSearch = '';
  state.histSearch = '';
  state.histRes = 'all';
}
