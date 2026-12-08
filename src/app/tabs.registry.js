import { renderOverview } from '../components/features/overview/overview.view.js';
import { renderDecks } from '../components/features/decks/decks.view.js';
import { renderOpponents } from '../components/features/opponents/opponents.view.js';
import { renderPerformance } from '../components/features/performance/performance.view.js';
import { renderCoach } from '../components/features/coach/coach.view.js';
import { renderHistory } from '../components/features/history/history.view.js';
import { renderLifeCounter } from '../components/features/life-counter/life-counter.view.js';
import { renderReport } from '../components/features/report/report.view.js';
import { canAccessProFeatures } from '../services/cloud/firebase.service.js';

/**
 * Canonical tab/route registry.
 * Any new tab MUST be registered here and documented in ARCHITECTURE.md.
 */
export const TABS_REGISTRY = Object.freeze([
  { id: 'overview', labelPt: 'Visão Geral', labelEn: 'Overview', featurePath: 'src/components/features/overview/', render: renderOverview },
  { id: 'decks', labelPt: 'Decks', labelEn: 'Decks', featurePath: 'src/components/features/decks/', render: renderDecks },
  { id: 'opponents', labelPt: 'Oponentes', labelEn: 'Opponents', featurePath: 'src/components/features/opponents/', render: renderOpponents },
  { id: 'performance', labelPt: 'Performance', labelEn: 'Performance', featurePath: 'src/components/features/performance/', render: renderPerformance },
  { id: 'coach', labelPt: 'Coach', labelEn: 'Coach', featurePath: 'src/components/features/coach/', render: renderCoach, proOnly: true },
  { id: 'history', labelPt: 'Histórico', labelEn: 'History', featurePath: 'src/components/features/history/', render: renderHistory },
  { id: 'life', labelPt: 'Vida', labelEn: 'Life', featurePath: 'src/components/features/life-counter/', render: renderLifeCounter },
  { id: 'report', labelPt: 'Reportar', labelEn: 'Report', featurePath: 'src/components/features/report/', render: renderReport }
]);

const TAB_RENDERERS = new Map(TABS_REGISTRY.map(t => [t.id, t.render]));

export function renderActiveTab(tabId, filtered) {
  if (tabId === 'coach' && !canAccessProFeatures()) {
    return renderOverview(filtered);
  }
  const fn = TAB_RENDERERS.get(tabId) || renderOverview;
  return fn(filtered);
}
