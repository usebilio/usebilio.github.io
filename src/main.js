import { state } from './core/state/store.js';
import { applyTheme } from './core/theme/themes.config.js';
import { tr } from './core/i18n/i18n.service.js';
import { initAutoFileSync } from './core/storage/backup.service.js';
import { initCloudSync } from './core/cloud/firebase.service.js';
import { initFriendsCloud } from './core/cloud/friends.cloud.js';
import { initMetricsCloud } from './core/cloud/metrics.cloud.js';
import { getMatches, getFilteredMatches, isDemoMode, rebuildMatches } from './core/data/matches.repository.js';
import { renderActiveTab } from './core/router/tabs.registry.js';
import { initTooltipSystem, normalizeNativeTitles } from './shared/components/tooltip.js';
import { initSoundSystem } from './shared/utils/sound.service.js';
import { initTableScrollbars } from './shared/components/hscroll-table.js';
import { syncHeaderAndI18n, handleHeaderClick, handleHeaderKeydown, repositionOpenHeaderDropdowns } from './shared/components/header.view.js';
import { initFilterSelects, syncFilterControls, bindFilterInputs, handleFilterClick } from './shared/components/filters-bar.view.js';
import { renderDataHubModal, handleDataHubClick, handleDataHubInput, handleDataHubChange } from './shared/components/data-hub-modal.view.js';
import {
  renderFeedbackModal,
  closeFeedbackModal,
  handleFeedbackClick,
  handleFeedbackInput,
  handleFeedbackChange
} from './shared/components/feedback-modal.view.js';
import { renderKPIs } from './features/overview/overview.view.js';
import { handleOverviewClick } from './features/overview/overview.handlers.js';
import { handleDecksClick, handleDecksInput, handleDecksChange } from './features/decks/decks.handlers.js';
import { handleOpponentsClick, handleOpponentsInput } from './features/opponents/opponents.handlers.js';
import { handleCoachClick, handleCoachInput, handleCoachChange } from './features/coach/coach.handlers.js';
import { handleHistoryClick, handleHistoryInput } from './features/history/history.handlers.js';
import {
  handleLifeCounterClick,
  handleLifeCounterInput,
  handleLifeCounterChange,
  handleLifeCounterKeydown,
  syncLifeCounterTimers,
  closeLifeCounterOverlays
} from './features/life-counter/life-counter.handlers.js';
import { handleReportClick, handleReportInput, handleReportChange } from './features/report/report.handlers.js';
import { renderRecapModal } from './features/recap/recap.view.js';
import { closeRecapModal, handleRecapClick, handleRecapKeydown } from './features/recap/recap.handlers.js';
import { renderFriendsModal } from './features/friends/friends.view.js';
import {
  closeFriendsModal,
  handleFriendsClick,
  handleFriendsInput,
  handleFriendsKeydown
} from './features/friends/friends.handlers.js';
import { showToast } from './shared/components/toast.js';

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
  const savedScrolls = new Map();
  if (root) {
    root.querySelectorAll('[data-scroll-key]').forEach(el => {
      const key = el.dataset.scrollKey;
      if (key && (el.scrollTop > 0 || el.scrollLeft > 0)) {
        savedScrolls.set(key, { top: el.scrollTop, left: el.scrollLeft });
      }
    });
    root.innerHTML = renderActiveTab(state.tab, filtered);
    if (savedScrolls.size > 0) {
      root.querySelectorAll('[data-scroll-key]').forEach(el => {
        const pos = savedScrolls.get(el.dataset.scrollKey);
        if (pos) {
          el.scrollTop = pos.top;
          el.scrollLeft = pos.left;
        }
      });
    }
  }
  renderDataHubModal();
  renderFeedbackModal();
  renderRecapModal();
  renderFriendsModal();

  normalizeNativeTitles(document);
  requestAnimationFrame(initTableScrollbars);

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
initSoundSystem();
initAutoFileSync();
initCloudSync(ctx);
initFriendsCloud();
initMetricsCloud();

initTooltipSystem({
  onEscape: () => {
    if (closeLifeCounterOverlays()) {
      render();
    }
    if (state.dataHubOpen) {
      state.dataHubOpen = false;
      state.resetConfirmStep = 0;
      renderDataHubModal();
    }
    closeFeedbackModal();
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
  if (handleCoachClick(e, ctx)) return;
  if (handleHistoryClick(e, ctx)) return;
  if (handleLifeCounterClick(e, ctx)) return;
  handleReportClick(e, ctx);
});

document.addEventListener('input', e => {
  if (handleFriendsInput(e)) return;
  if (handleDataHubInput(e)) return;
  if (handleFeedbackInput(e)) return;
  if (handleLifeCounterInput(e)) return;
  if (e.target.id === 'quick-search') { state.quickSearch = e.target.value; render('quick-search'); return; }
  if (handleDecksInput(e, ctx)) return;
  if (handleOpponentsInput(e, ctx)) return;
  if (handleCoachInput(e)) return;
  if (handleHistoryInput(e, ctx)) return;
  handleReportInput(e);
});

document.addEventListener('change', e => {
  if (handleFeedbackChange(e)) return;
  if (handleDataHubChange(e, ctx)) return;
  if (handleDecksChange(e, ctx)) return;
  if (handleCoachChange(e, ctx)) return;
  if (handleLifeCounterChange(e, ctx)) return;
  handleReportChange(e, ctx);
});

document.addEventListener('keydown', e => {
  if (handleRecapKeydown(e)) return;
  if (handleFriendsKeydown(e)) return;
  if (handleLifeCounterKeydown(e, ctx)) return;
  handleHeaderKeydown(e, ctx);
});

window.addEventListener('resize', () => {
  requestAnimationFrame(() => {
    initTableScrollbars();
    repositionOpenHeaderDropdowns();
  });
}, { passive: true });

rebuildMatches();
initFilterSelects();
render();
