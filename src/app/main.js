import { state } from '../lib/state/store.js';
import { applyTheme, initSystemThemeListener } from '../lib/config/themes.config.js';
import { tr } from '../services/i18n.service.js';
import { initAutoFileSync } from '../services/storage/backup.service.js';
import { initCloudSync, cloudState } from '../services/cloud/firebase.service.js';
import { initFriendsCloud, friendsState } from '../services/cloud/friends.cloud.js';
import { initMetricsCloud, metricsState } from '../services/cloud/metrics.cloud.js';
import { daUiState } from '../lib/deck-analysis/deck-analysis-meta.js';
import { syncBilioSlowLoader } from '../components/ui/bilio-loader.view.js';
import { getMatches, getFilteredMatches, isDemoMode, rebuildMatches } from '../lib/data/matches.repository.js';
import { renderActiveTab } from './tabs.registry.js';
import { initTooltipSystem, normalizeNativeTitles } from '../components/ui/tooltip.js';
import { initSoundSystem } from '../services/sound.service.js';
import { renderWithScrollGuard } from './scroll-guard.js';
import { initHistoryNavigation, syncHistoryNav } from './history-nav.js';
import { initTableScrollbars } from '../components/ui/hscroll-table.js';
import { syncHeaderAndI18n, handleHeaderClick, handleHeaderKeydown, repositionOpenHeaderDropdowns } from '../components/ui/header.view.js';
import { initFilterSelects, syncFilterControls, bindFilterInputs, handleFilterClick } from '../components/ui/filters-bar.view.js';
import { renderDataHubModal, handleDataHubClick, handleDataHubInput, handleDataHubChange } from '../components/ui/data-hub-modal.view.js';
import {
  renderFeedbackModal,
  closeFeedbackModal,
  handleFeedbackClick,
  handleFeedbackInput,
  handleFeedbackChange
} from '../components/ui/feedback-modal.view.js';
import {
  isMatchShareModalOpen,
  closeMatchShareModal,
  handleMatchShareClick
} from '../components/ui/match-share-modal.view.js';
import {
  isDecklistShareModalOpen,
  closeDecklistShareModal,
  handleDecklistShareClick,
  handleDecklistShareInput,
  initSharedDeckLinkListener
} from '../components/ui/decklist-share-modal.view.js';
import { renderKPIs } from '../components/features/overview/overview.view.js';
import { handleOverviewClick } from '../components/features/overview/overview.handlers.js';
import { handleDecksClick, handleDecksInput, handleDecksChange, handleDecksKeydown } from '../components/features/decks/decks.handlers.js';
import { renderDeckCardBrowserModal } from '../components/features/decks/deck-card-browser-modal.view.js';
import { handleOpponentsClick, handleOpponentsInput } from '../components/features/opponents/opponents.handlers.js';
import { handlePerformanceClick, handlePerformanceInput, handlePerformanceChange } from '../components/features/performance/performance.handlers.js';
import { handleHistoryClick, handleHistoryInput } from '../components/features/history/history.handlers.js';
import {
  handleLifeCounterClick,
  handleLifeCounterInput,
  handleLifeCounterChange,
  handleLifeCounterKeydown,
  syncLifeCounterTimers,
  closeLifeCounterOverlays
} from '../components/features/life-counter/life-counter.handlers.js';
import { handleReportClick, handleReportInput, handleReportChange } from '../components/features/report/report.handlers.js';
import { renderRecapModal } from '../components/features/recap/recap.view.js';
import { isRecapModalOpen, closeRecapModal, handleRecapClick, handleRecapKeydown } from '../components/features/recap/recap.handlers.js';
import { renderFriendsModal } from '../components/features/friends/friends.view.js';
import {
  closeFriendsModal,
  handleFriendsClick,
  handleFriendsInput,
  handleFriendsKeydown
} from '../components/features/friends/friends.handlers.js';
import { showToast } from '../components/ui/toast.js';

function scrollToSection(id) {
  requestAnimationFrame(() => {
    const el = document.getElementById(id);
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const fullyVisible = rect.top >= 12 && rect.top <= window.innerHeight * 0.55;
    if (!fullyVisible) {
      el.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
    const card = el.querySelector('.nb-folder-body') || el;
    card.classList.remove('xray-flash');
    void card.offsetWidth;
    card.classList.add('xray-flash');
  });
}

function render(preserveFocusId = null) {
  let selStart = null;
  let selEnd = null;
  if (preserveFocusId) {
    const el = document.getElementById(preserveFocusId);
    if (el) {
      selStart = el.selectionStart;
      selEnd = el.selectionEnd;
    }
  }

  syncFilterControls();
  const matches = getMatches();
  const filtered = getFilteredMatches();
  renderKPIs(filtered);

  const kpiStrip = document.getElementById('kpi-strip');
  if (kpiStrip) kpiStrip.classList.toggle('hidden', state.tab !== 'overview' || matches.length === 0);

  const filterBar = document.getElementById('global-filter-bar');
  if (filterBar) filterBar.classList.toggle('hidden', state.tab === 'report' || state.tab === 'life' || matches.length === 0);

  const pBadge = document.getElementById('pending-tab-badge');
  if (pBadge) pBadge.classList.add('hidden');

  const demoBanner = document.getElementById('demo-banner');
  if (demoBanner) {
    if (isDemoMode()) {
      demoBanner.classList.remove('hidden');
      demoBanner.innerHTML = `
        <div class="nb-card-sm bg-[#F1D27A] px-3.5 py-2.5 flex items-center justify-between gap-3 flex-wrap text-xs">
          <div class="flex items-center gap-2 flex-wrap">
            <span class="px-2 py-0.5 rounded-md badge-pop-purple">DEMO</span>
            <span class="font-extrabold">${tr('Modo Demonstração (10 partidas fictícias) — explore todos os gráficos, Raio-X e Performance à vontade!', 'Demo Mode (10 sample matches) — explore all charts, X-Ray, and Performance freely!')}</span>
          </div>
          <button type="button" id="btn-clear-demo-matches" class="nb-btn px-3 py-1 text-xs shrink-0">
            ${tr('Limpar exemplo e começar do zero ×', 'Clear demo & start fresh ×')}
          </button>
        </div>
      `;
    } else {
      demoBanner.classList.add('hidden');
      demoBanner.innerHTML = '';
    }
  }

  if (state.tab !== 'life') lastNonLifeTab = state.tab;
  syncLifeCounterTimers(state.tab === 'life', render);

  const root = document.getElementById('view-root');
  if (root) {
    renderWithScrollGuard(
      root,
      () => { root.innerHTML = renderActiveTab(state.tab, filtered); },
      {
        contextKey: `${state.tab}::${state.format}::${state.tab === 'decks' ? (state.selectedDeck || '__garage__') : (state.tab === 'performance' ? (state.perfTab || 'benchmarks') : '')}::${state.tab === 'decks' ? (state.deckDetailTab || 'summary') : ''}`,
        preserveWindow: true,
        resetWindowOnContextChange: true
      }
    );
  }
  renderDataHubModal();
  renderFeedbackModal();
  renderRecapModal();
  renderFriendsModal();
  renderDeckCardBrowserModal();

  // Global watchdog: if any background/on-page load takes > 1.1s, display looping spinning Bilio logo
  let slowBusy = false;
  let slowLabel = '';
  let slowSub = '';
  if (state.deckXrayAnalyzing || daUiState.loading) {
    slowBusy = true;
    slowLabel = tr('Analisando deck no Scryfall...', 'Analyzing deck via Scryfall...');
    slowSub = tr('Calculando curva, sinergia, Karsten e 4 Quadrantes.', 'Computing curve, synergy, Karsten, and 4 Quadrants.');
  } else if (daUiState.goldfishLoading) {
    slowBusy = true;
    slowLabel = tr('Rodando simulação Goldfish...', 'Running Goldfish simulation...');
    slowSub = tr('Testando milhares de mãos iniciais e curvas de mana.', 'Testing thousands of opening hands and mana curves.');
  } else if (cloudState.feedbackLoading || friendsState.loading || metricsState.loading) {
    slowBusy = true;
    slowLabel = tr('Sincronizando com o Bilio Cloud...', 'Syncing with Bilio Cloud...');
    slowSub = tr('Carregando dados atualizados da sua conta.', 'Fetching up-to-date account data.');
  }
  syncBilioSlowLoader({ busy: slowBusy, label: slowLabel, sublabel: slowSub, delayMs: 1100 });

  normalizeNativeTitles(document);
  requestAnimationFrame(() => {
    initTableScrollbars();
    repositionOpenHeaderDropdowns();
  });
  syncHistoryNav();

  if (preserveFocusId) {
    const el = document.getElementById(preserveFocusId);
    if (el) {
      el.focus();
      if (selStart !== null && el.setSelectionRange) el.setSelectionRange(selStart, selEnd);
    }
  }
}

function onDataChange() {
  initFilterSelects();
  render();
}

let lastNonLifeTab = 'overview';

function onExitLifeCounter() {
  state.tab = lastNonLifeTab && lastNonLifeTab !== 'life' ? lastNonLifeTab : 'overview';
  render();
}

function onFinishLifeToReport(draft) {
  let hasDeck = false;
  if (draft && typeof draft === 'object') {
    if (draft.deck) {
      state.report.deck = draft.deck;
      hasDeck = true;
    }
    state.report.res = draft.res || 'V';
    state.report.ordem = draft.ordem || '';
    state.report.turns = draft.turns || '';
    if (Array.isArray(draft.opponents) && draft.opponents.length) {
      state.report.opponents = draft.opponents;
      state.report.sendToFriends = true;
    }
  }
  state.tab = 'report';
  render();
  showToast(hasDeck
    ? tr('Mesa, seu deck e comandantes preenchidos em + Reportar! Confira e salve.', 'Table, your deck, and commanders pre-filled in + Report! Review and save.')
    : tr('Dados da mesa preenchidos em + Reportar! Escolha seu deck e salve.', 'Table data pre-filled in + Report! Pick your deck and save.'));
}

const ctx = { render, onDataChange, scrollToSection, onFinishLifeToReport, onExitLifeCounter };

applyTheme(state.theme);
initSystemThemeListener(nextKey => {
  state.theme = nextKey;
  applyTheme(nextKey);
  syncHeaderAndI18n();
});
initSoundSystem();
initAutoFileSync();
initCloudSync(ctx);
initFriendsCloud();
initMetricsCloud();

initTooltipSystem({
  onEscape: () => {
    if (state.deckBrowserOpen) {
      state.deckBrowserOpen = false;
      render();
    }
    if (state.decklistArtPickerCard || state.decklistPreviewCard || state.decklistMenuCard) {
      state.decklistArtPickerCard = '';
      state.decklistArtPickerLoading = false;
      state.decklistArtPickerError = '';
      state.decklistPreviewCard = '';
      state.decklistMenuCard = '';
      render();
    }
    if (closeLifeCounterOverlays()) {
      render();
    }
    if (state.dataHubOpen) {
      state.dataHubOpen = false;
      state.resetConfirmStep = 0;
      renderDataHubModal();
    }
    closeFeedbackModal();
    closeMatchShareModal();
    closeDecklistShareModal();
    closeRecapModal();
    closeFriendsModal();
    if (state.langMenuOpen || state.formatMenuOpen || state.themeMenuOpen || state.editingPlayerName) {
      state.langMenuOpen = false;
      state.formatMenuOpen = false;
      state.themeMenuOpen = false;
      state.editingPlayerName = false;
      syncHeaderAndI18n();
    }
  }
});

bindFilterInputs(render);

document.addEventListener('click', e => {
  const keyBtn = e.target.closest('.bilio-key-btn, .nb-btn-yellow, .nb-btn-green, .nb-btn-black, .nb-btn-purple, [data-close-deck-detail], [data-close-player-detail]');
  if (keyBtn && !keyBtn.disabled) {
    keyBtn.classList.remove('bilio-key-press');
    void keyBtn.offsetWidth;
    keyBtn.classList.add('bilio-key-press');
    setTimeout(() => keyBtn.classList.remove('bilio-key-press'), 210);
  }
  try {
    if (handleDecklistShareClick(e, ctx)) return;
    if (handleMatchShareClick(e)) return;
    if (handleRecapClick(e)) return;
    if (handleFriendsClick(e, ctx)) return;
    if (handleFeedbackClick(e)) return;
    if (handleDataHubClick(e, ctx)) return;
    if (handleHeaderClick(e, ctx)) return;
    if (e.target.closest('a[href]')) return;
    if (handleFilterClick(e, ctx)) return;
    if (handleOverviewClick(e, ctx)) return;
    if (handleDecksClick(e, ctx)) return;
    if (handleOpponentsClick(e, ctx)) return;
    if (handlePerformanceClick(e, ctx)) return;
    if (handleHistoryClick(e, ctx)) return;
    if (handleLifeCounterClick(e, ctx)) return;
    handleReportClick(e, ctx);
  } finally {
    queueMicrotask(syncHistoryNav);
  }
});

document.addEventListener('input', e => {
  if (handleDecklistShareInput(e)) return;
  if (handleFriendsInput(e)) return;
  if (handleDataHubInput(e)) return;
  if (handleFeedbackInput(e)) return;
  if (handleLifeCounterInput(e)) return;
  if (e.target.id === 'quick-search') { state.quickSearch = e.target.value; render('quick-search'); return; }
  if (handleDecksInput(e, ctx)) return;
  if (handleOpponentsInput(e, ctx)) return;
  if (handlePerformanceInput(e)) return;
  if (handleHistoryInput(e, ctx)) return;
  handleReportInput(e, ctx);
});

document.addEventListener('change', e => {
  if (handleFeedbackChange(e)) return;
  if (handleDataHubChange(e, ctx)) return;
  if (handleDecksChange(e, ctx)) return;
  if (handlePerformanceChange(e, ctx)) return;
  if (handleLifeCounterChange(e, ctx)) return;
  handleReportChange(e, ctx);
});

document.addEventListener('keydown', e => {
  if (handleRecapKeydown(e)) return;
  if (handleFriendsKeydown(e)) return;
  if (handleLifeCounterKeydown(e, ctx)) return;
  if (handleDecksKeydown(e, ctx)) return;
  handleHeaderKeydown(e, ctx);
});

window.addEventListener('resize', () => {
  requestAnimationFrame(() => {
    initTableScrollbars();
    repositionOpenHeaderDropdowns();
  });
}, { passive: true });

window.addEventListener('scroll', () => {
  if (state.formatMenuOpen || state.themeMenuOpen || state.langMenuOpen) {
    requestAnimationFrame(repositionOpenHeaderDropdowns);
  }
}, { passive: true });

rebuildMatches();
initFilterSelects();
render();
initSharedDeckLinkListener(ctx);
initHistoryNavigation({
  render,
  isMatchShareOpen: () => isMatchShareModalOpen() || isDecklistShareModalOpen() || Boolean(state.deckBrowserOpen),
  closeMatchShare: () => {
    if (state.deckBrowserOpen) {
      state.deckBrowserOpen = false;
      render();
      return true;
    }
    return closeDecklistShareModal() || closeMatchShareModal();
  },
  isRecapOpen: isRecapModalOpen,
  closeRecap: closeRecapModal,
  closeFeedback: closeFeedbackModal,
  closeFriends: closeFriendsModal,
  closeLifeOverlays: closeLifeCounterOverlays
});
