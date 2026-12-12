import { state } from '../lib/state/store.js';

const EDGE_START_MAX_PX = 34;
const EDGE_TRIGGER_DX = 68;
const EDGE_MAX_VERTICAL_RATIO = 0.72;

let navDeps = null;
let historySupported = false;
let historyDepth = 0;
let lastSnap = null;
let lastKey = '';
let isApplyingPopstate = false;
let lastPopstateAt = 0;

function readOverlayFlags() {
  return {
    decklistArtPickerCard: state.decklistArtPickerCard || '',
    decklistPreviewCard: state.decklistPreviewCard || '',
    decklistMenuCard: state.decklistMenuCard || '',
    matchShareOpen: Boolean(navDeps?.isMatchShareOpen?.()),
    recapOpen: Boolean(navDeps?.isRecapOpen?.()),
    dataHubOpen: Boolean(state.dataHubOpen),
    showNewDeckForm: Boolean(state.showNewDeckForm)
  };
}

function hasAnyOverlay(ov) {
  return Boolean(
    ov.decklistArtPickerCard
    || ov.decklistPreviewCard
    || ov.decklistMenuCard
    || ov.matchShareOpen
    || ov.recapOpen
    || ov.dataHubOpen
    || ov.showNewDeckForm
  );
}

function captureBaseSnap() {
  return {
    tab: state.tab || 'overview',
    deckFolderFilter: state.tab === 'decks' ? (state.deckFolderFilter || 'all') : 'all',
    selectedDeck: state.tab === 'decks' ? (state.selectedDeck || null) : null,
    deckDetailTab: (state.tab === 'decks' && state.selectedDeck) ? (state.deckDetailTab || 'summary') : 'summary',
    selectedPlayer: state.tab === 'opponents' ? (state.selectedPlayer || null) : null,
    oppSubTab: state.tab === 'opponents' ? (state.oppSubTab || 'players') : 'players',
    perfTab: state.tab === 'performance' ? (state.perfTab || 'benchmarks') : 'benchmarks'
  };
}

function captureNavSnap() {
  const base = captureBaseSnap();
  const ov = readOverlayFlags();
  return {
    ...base,
    overlay: hasAnyOverlay(ov)
      ? (ov.decklistArtPickerCard ? `art:${ov.decklistArtPickerCard}`
        : ov.decklistPreviewCard ? `preview:${ov.decklistPreviewCard}`
          : ov.decklistMenuCard ? `menu:${ov.decklistMenuCard}`
            : ov.matchShareOpen ? 'matchShare'
              : ov.recapOpen ? 'recap'
                : ov.dataHubOpen ? 'dataHub'
                  : 'newDeck')
      : ''
  };
}

function baseSnapKey(snap) {
  if (!snap) return '';
  return JSON.stringify({
    tab: snap.tab || 'overview',
    deckFolderFilter: snap.deckFolderFilter || 'all',
    selectedDeck: snap.selectedDeck || null,
    deckDetailTab: snap.deckDetailTab || 'summary',
    selectedPlayer: snap.selectedPlayer || null,
    oppSubTab: snap.oppSubTab || 'players',
    perfTab: snap.perfTab || 'benchmarks'
  });
}

function fullSnapKey(snap) {
  return snap ? JSON.stringify(snap) : '';
}

function safeReplaceState(payload) {
  try {
    window.history.replaceState(payload, '');
    return true;
  } catch (_) {
    return false;
  }
}

function safePushState(payload) {
  try {
    window.history.pushState(payload, '');
    return true;
  } catch (_) {
    return false;
  }
}

function closeTopOverlayOnly() {
  if (state.decklistArtPickerCard) {
    state.decklistArtPickerCard = '';
    state.decklistArtPickerLoading = false;
    state.decklistArtPickerError = '';
    return true;
  }
  if (state.decklistPreviewCard) {
    state.decklistPreviewCard = '';
    return true;
  }
  if (state.decklistMenuCard) {
    state.decklistMenuCard = '';
    return true;
  }
  if (navDeps?.closeMatchShare?.()) return true;
  if (navDeps?.closeRecap?.()) return true;
  if (navDeps?.closeLifeOverlays?.()) return true;
  if (state.dataHubOpen) {
    state.dataHubOpen = false;
    state.resetConfirmStep = 0;
    return true;
  }
  if (state.showNewDeckForm) {
    state.showNewDeckForm = false;
    state.newDeckDraft = null;
    return true;
  }
  if (state.langMenuOpen || state.formatMenuOpen || state.themeMenuOpen || state.editingPlayerName) {
    state.langMenuOpen = false;
    state.formatMenuOpen = false;
    state.themeMenuOpen = false;
    state.editingPlayerName = false;
    return true;
  }
  return false;
}

function closeAllOverlays() {
  state.decklistArtPickerCard = '';
  state.decklistArtPickerLoading = false;
  state.decklistArtPickerError = '';
  state.decklistPreviewCard = '';
  state.decklistMenuCard = '';
  state.dataHubOpen = false;
  state.resetConfirmStep = 0;
  state.showNewDeckForm = false;
  state.newDeckDraft = null;
  state.langMenuOpen = false;
  state.formatMenuOpen = false;
  state.themeMenuOpen = false;
  state.editingPlayerName = false;
  navDeps?.closeMatchShare?.();
  navDeps?.closeRecap?.();
  navDeps?.closeFeedback?.();
  navDeps?.closeFriends?.();
  navDeps?.closeLifeOverlays?.();
}

function applyBaseSnap(snap) {
  if (!snap) return;
  state.tab = snap.tab || 'overview';
  if (state.tab === 'decks') state.deckFolderFilter = snap.deckFolderFilter || 'all';
  state.selectedDeck = state.tab === 'decks' ? (snap.selectedDeck || null) : null;
  state.deckDetailTab = (state.tab === 'decks' && state.selectedDeck) ? (snap.deckDetailTab || 'summary') : 'summary';
  state.selectedPlayer = state.tab === 'opponents' ? (snap.selectedPlayer || null) : null;
  if (state.tab === 'opponents' && snap.oppSubTab) state.oppSubTab = snap.oppSubTab;
  if (state.tab === 'performance' && snap.perfTab) state.perfTab = snap.perfTab;
}

export function canGoBackInApp() {
  if (historyDepth > 0) return true;
  const ov = readOverlayFlags();
  if (hasAnyOverlay(ov)) return true;
  if (state.langMenuOpen || state.formatMenuOpen || state.themeMenuOpen || state.editingPlayerName) return true;
  if (state.tab === 'decks' && (state.selectedDeck || (state.deckFolderFilter && state.deckFolderFilter !== 'all'))) return true;
  if (state.tab === 'opponents' && state.selectedPlayer) return true;
  if (state.tab === 'performance' && state.perfTab && state.perfTab !== 'benchmarks') return true;
  return state.tab !== 'overview';
}

function stepBackHierarchically() {
  if (closeTopOverlayOnly()) {
    navDeps?.render?.();
    return true;
  }
  if (state.tab === 'decks' && state.selectedDeck) {
    if (state.deckDetailTab && state.deckDetailTab !== 'summary') {
      state.deckDetailTab = 'summary';
    } else {
      state.selectedDeck = null;
      state.deckDetailTab = 'summary';
    }
    navDeps?.render?.();
    return true;
  }
  if (state.tab === 'decks' && state.deckFolderFilter && state.deckFolderFilter !== 'all') {
    state.deckFolderFilter = 'all';
    state.deckFolderEditTarget = '';
    navDeps?.render?.();
    return true;
  }
  if (state.tab === 'opponents' && state.selectedPlayer) {
    state.selectedPlayer = null;
    navDeps?.render?.();
    return true;
  }
  if (state.tab === 'performance' && state.perfTab && state.perfTab !== 'benchmarks') {
    state.perfTab = 'benchmarks';
    navDeps?.render?.();
    return true;
  }
  if (state.tab !== 'overview') {
    state.tab = 'overview';
    navDeps?.render?.();
    return true;
  }
  return false;
}

export function syncHistoryNav() {
  if (!navDeps || isApplyingPopstate) return;
  const snap = captureNavSnap();
  const nextKey = fullSnapKey(snap);
  if (nextKey === lastKey) return;

  const prev = lastSnap;
  const sameBase = prev && baseSnapKey(prev) === baseSnapKey(snap);
  const closedOverlayOnSameScreen = sameBase && Boolean(prev.overlay) && !snap.overlay;

  lastSnap = snap;
  lastKey = nextKey;

  if (!historySupported) return;

  if (closedOverlayOnSameScreen) {
    safeReplaceState({ bilioNav: true, depth: historyDepth, snap });
  } else {
    historyDepth += 1;
    safePushState({ bilioNav: true, depth: historyDepth, snap });
  }
}

function handlePopstate(e) {
  lastPopstateAt = Date.now();
  const payload = e.state && e.state.bilioNav ? e.state : null;
  const targetDepth = payload && Number.isFinite(payload.depth) ? payload.depth : 0;
  const targetSnap = payload ? payload.snap : null;

  const currentSnap = captureNavSnap();

  // If any overlay/modal is open right now, back closes the overlay first
  if (closeTopOverlayOnly()) {
    isApplyingPopstate = true;
    historyDepth = targetDepth;
    navDeps?.render?.();
    lastSnap = captureNavSnap();
    lastKey = fullSnapKey(lastSnap);
    if (historySupported) {
      safeReplaceState({ bilioNav: true, depth: historyDepth, snap: lastSnap });
    }
    isApplyingPopstate = false;
    return;
  }

  if (!targetSnap) {
    // Reached initial history entry; if still away from overview, step back cleanly
    if (canGoBackInApp()) {
      isApplyingPopstate = true;
      historyDepth = 0;
      stepBackHierarchically();
      lastSnap = captureNavSnap();
      lastKey = fullSnapKey(lastSnap);
      isApplyingPopstate = false;
    }
    return;
  }

  // If the popped entry has the exact same base screen (because user closed a modal via X earlier),
  // skip this duplicate slot automatically so one back gesture always moves back one real screen.
  if (baseSnapKey(targetSnap) === baseSnapKey(currentSnap) && targetDepth > 0 && historySupported) {
    historyDepth = targetDepth;
    try {
      window.history.back();
      return;
    } catch (_) {}
  }

  isApplyingPopstate = true;
  closeAllOverlays();
  applyBaseSnap(targetSnap);
  historyDepth = targetDepth;
  navDeps?.render?.();
  lastSnap = captureNavSnap();
  lastKey = fullSnapKey(lastSnap);
  isApplyingPopstate = false;
}

function hasScrolledHorizontalAncestor(el) {
  let node = el;
  while (node && node !== document.body && node !== document.documentElement) {
    if (node.scrollWidth > node.clientWidth + 4 && node.scrollLeft > 2) return true;
    node = node.parentElement;
  }
  return false;
}

function initEdgeSwipeGesture() {
  let indicator = document.getElementById('bilio-edge-back-indicator');
  if (!indicator) {
    indicator = document.createElement('div');
    indicator.id = 'bilio-edge-back-indicator';
    indicator.className = 'bilio-edge-back-indicator';
    indicator.setAttribute('aria-hidden', 'true');
    indicator.innerHTML = '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"><line x1="19" y1="12" x2="5" y2="12"/><polyline points="11 6 5 12 11 18"/></svg>';
    document.body.appendChild(indicator);
  }

  let tracking = false;
  let startX = 0;
  let startY = 0;
  let lastDx = 0;
  let ready = false;

  const resetVisual = () => {
    tracking = false;
    lastDx = 0;
    ready = false;
    indicator.classList.remove('is-visible', 'is-ready');
    indicator.style.transform = 'translate3d(-56px, -50%, 0)';
  };

  window.addEventListener('touchstart', e => {
    if (!e.touches || e.touches.length !== 1) { resetVisual(); return; }
    const t = e.touches[0];
    if (t.clientX > EDGE_START_MAX_PX) { resetVisual(); return; }
    if (!canGoBackInApp()) { resetVisual(); return; }
    if (hasScrolledHorizontalAncestor(e.target)) { resetVisual(); return; }
    tracking = true;
    startX = t.clientX;
    startY = t.clientY;
    lastDx = 0;
    ready = false;
    indicator.style.top = `${Math.max(72, Math.min(window.innerHeight - 72, Math.round(t.clientY)))}px`;
  }, { passive: true });

  window.addEventListener('touchmove', e => {
    if (!tracking || !e.touches || e.touches.length !== 1) return;
    const t = e.touches[0];
    const dx = t.clientX - startX;
    const dy = t.clientY - startY;
    if (dx < 8) return;
    if (Math.abs(dy) > Math.abs(dx) * EDGE_MAX_VERTICAL_RATIO && dx < 36) {
      resetVisual();
      return;
    }
    lastDx = dx;
    const clamped = Math.min(dx, 104);
    const offset = Math.round(-44 + clamped * 0.56);
    ready = dx >= EDGE_TRIGGER_DX;
    indicator.classList.add('is-visible');
    indicator.classList.toggle('is-ready', ready);
    indicator.style.transform = `translate3d(${offset}px, -50%, 0)`;
  }, { passive: true });

  const finishGesture = () => {
    if (!tracking) return;
    const shouldGoBack = ready && lastDx >= EDGE_TRIGGER_DX;
    resetVisual();
    if (!shouldGoBack) return;
    // If OS/browser native swipe already fired popstate, do not double-back!
    if (Date.now() - lastPopstateAt < 380) return;
    if (historySupported && historyDepth > 0) {
      try {
        window.history.back();
        return;
      } catch (_) {}
    }
    isApplyingPopstate = true;
    stepBackHierarchically();
    lastSnap = captureNavSnap();
    lastKey = fullSnapKey(lastSnap);
    isApplyingPopstate = false;
  };

  window.addEventListener('touchend', finishGesture, { passive: true });
  window.addEventListener('touchcancel', resetVisual, { passive: true });
}

export function initHistoryNavigation(deps) {
  navDeps = deps;
  lastSnap = captureNavSnap();
  lastKey = fullSnapKey(lastSnap);
  historyDepth = 0;
  historySupported = safeReplaceState({ bilioNav: true, depth: 0, snap: lastSnap });
  window.addEventListener('popstate', handlePopstate);
  initEdgeSwipeGesture();
}
