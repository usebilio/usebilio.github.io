import { state } from '../../../lib/state/store.js';

export function handleOverviewClick(e, { render, scrollToSection }) {
  const kpiBtn = e.target.closest('[data-kpi-action]');
  if (kpiBtn) {
    const action = kpiBtn.dataset.kpiAction;
    if (action === 'history') {
      state.tab = 'history';
      state.histRes = 'all';
      state.histOrder = 'desc';
      render();
      return true;
    }
    if (action === 'performance') {
      state.tab = 'performance';
      render();
      return true;
    }
    if (action === 'streaks') {
      if (state.tab !== 'overview') {
        state.tab = 'overview';
        render();
      }
      if (typeof scrollToSection === 'function') scrollToSection('overview-recent-form');
      return true;
    }
    if (action === 'decks' || action === 'opponents') {
      state.tab = action;
      render();
      return true;
    }
  }

  const gotoTab = e.target.closest('[data-goto-tab]');
  if (gotoTab) {
    state.tab = gotoTab.dataset.gotoTab;
    render();
    return true;
  }

  const clickMonth = e.target.closest('[data-click-month]');
  if (clickMonth) {
    const idx = clickMonth.dataset.clickMonth;
    state.month = (state.month === idx) ? 'all' : idx;
    render();
    return true;
  }

  const chartModeBtn = e.target.closest('[data-monthly-chart]');
  if (chartModeBtn) {
    state.monthlyChartMode = chartModeBtn.dataset.monthlyChart === 'volume' ? 'volume' : 'wr';
    render();
    return true;
  }

  const clickPod = e.target.closest('[data-click-pod]');
  if (clickPod) {
    const k = clickPod.dataset.clickPod;
    state.pod = (state.pod === k) ? 'all' : k;
    render();
    return true;
  }

  return false;
}
