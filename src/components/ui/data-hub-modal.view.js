import { state } from '../../lib/state/store.js';
import { tr } from '../../services/i18n.service.js';
import {
  getAllMatches,
  isDemoMode,
  loadDemoMatches,
  clearDemoMatches
} from '../../lib/data/matches.repository.js';
import {
  BACKUP_SCHEMA_VERSION,
  getHubMeta,
  supportsFileLink,
  getLinkedFileName,
  exportBackupJson,
  linkLocalBackupFile,
  unlinkLocalBackupFile,
  importBackupJsonText,
  factoryResetAllData
} from '../../services/storage/backup.service.js';
import {
  cloudState,
  signInWithGoogle,
  signOutFromCloud,
  pushHubToCloud,
  setFeedbackStatusInCloud,
  deleteFeedbackInCloud
} from '../../services/cloud/firebase.service.js';
import {
  metricsState,
  loadAdminMetrics,
  aggregateCommunityMetrics,
  buildCommunityPromoSummaryText,
  buildCommunityDecksCsv,
  buildCommunityMetricsJson
} from '../../services/cloud/metrics.cloud.js';
import { friendsState, getTotalFriendsBadgeCount, buildFriendInviteUrl } from '../../services/cloud/friends.cloud.js';
import { isSoundEnabled, toggleSoundEnabled } from '../../services/sound.service.js';
import { registeredDecks } from '../../lib/decks/deck-style.service.js';
import { esc, fmtDateDisp } from '../../lib/utils/formatters.js';
import { renderWithScrollGuard } from '../../app/scroll-guard.js';
import { renderManaIdentityHtml } from './mana-identity.view.js';
import { showToast } from './toast.js';

let hubConfirmDeleteFbId = null;

function hubIconSvg(name, size = 14) {
  const paths = {
    user: '<path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2"/><circle cx="12" cy="7" r="4"/>',
    db: '<ellipse cx="12" cy="5" rx="9" ry="3"/><path d="M21 12c0 1.66-4 3-9 3s-9-1.34-9-3"/><path d="M3 5v14c0 1.66 4 3 9 3s9-1.34 9-3V5"/>',
    inbox: '<polyline points="22 12 16 12 14 15 10 15 8 12 2 12"/><path d="M5.45 5.11L2 12v6a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2v-6l-3.45-6.89A2 2 0 0 0 16.76 4H7.24a2 2 0 0 0-1.79 1.11z"/>',
    bug: '<path d="M8 6.5a4 4 0 0 1 8 0v1H8v-1z"/><rect x="7" y="7.5" width="10" height="11" rx="5"/><line x1="12" y1="7.5" x2="12" y2="18.5"/><line x1="4" y1="10" x2="7" y2="11"/><line x1="17" y1="11" x2="20" y2="10"/><line x1="3.5" y1="14" x2="7" y2="14"/><line x1="17" y1="14" x2="20.5" y2="14"/>',
    spark: '<path d="M12 3.2l2.1 6.7 6.7 2.1-6.7 2.1L12 20.8l-2.1-6.7-6.7-2.1 6.7-2.1z"/>',
    msg: '<path d="M21 11.5a8.38 8.38 0 0 1-.9 3.8 8.5 8.5 0 0 1-7.6 4.7 8.38 8.38 0 0 1-3.8-.9L3 21l1.9-5.7a8.38 8.38 0 0 1-.9-3.8 8.5 8.5 0 0 1 4.7-7.6 8.38 8.38 0 0 1 3.8-.9h.5a8.48 8.48 0 0 1 8 8v.5z"/>',
    check: '<polyline points="5 12.5 9.8 17.2 19.2 7.5"/>',
    undo: '<polyline points="9 7 4 12 9 17"/><path d="M4 12h10.5a4.5 4.5 0 0 1 0 9H12"/>',
    trash: '<polyline points="3 6 5 6 21 6"/><path d="M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6"/><path d="M10 11v6M14 11v6"/><path d="M9 6V4a1 1 0 0 1 1-1h4a1 1 0 0 1 1 1v2"/>',
    chart: '<line x1="18" y1="20" x2="18" y2="10"/><line x1="12" y1="20" x2="12" y2="4"/><line x1="6" y1="20" x2="6" y2="14"/><line x1="3" y1="20" x2="21" y2="20"/>',
    refresh: '<polyline points="23 4 23 10 17 10"/><path d="M20.49 15a9 9 0 1 1-2.12-9.36L23 10"/>',
    shield: '<path d="M12 3.2L5 6.2v5.4c0 4.6 3 8.4 7 9.6 4-1.2 7-5 7-9.6V6.2L12 3.2z"/><polyline points="9.2 12.2 11.2 14.2 15.2 9.8"/>',
    users: '<path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M22 21v-2a4 4 0 0 0-3-3.87"/><path d="M16 3.13a4 4 0 0 1 0 7.75"/>',
    volumeOn: '<polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5"/><path d="M15.54 8.46a5 5 0 0 1 0 7.07"/><path d="M19.07 4.93a10 10 0 0 1 0 14.14"/>',
    volumeOff: '<polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5"/><line x1="23" y1="9" x2="17" y2="15"/><line x1="17" y1="9" x2="23" y2="15"/>',
    copy: '<rect x="9" y="9" width="13" height="13" rx="2"/><path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1"/>',
    download: '<path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><polyline points="7 10 12 15 17 10"/><line x1="12" y1="15" x2="12" y2="3"/>',
    close: '<line x1="6" y1="6" x2="18" y2="18"/><line x1="18" y1="6" x2="6" y2="18"/>'
  };
  return `<svg width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" style="display:inline-block;vertical-align:middle;flex-shrink:0;">${paths[name] || paths.msg}</svg>`;
}

function hubRenderAdminFeedbackTab() {
  const allItems = Array.isArray(cloudState.feedbackItems) ? cloudState.feedbackItems : [];
  const openItems = allItems.filter(x => x.status !== 'resolved');
  const resolvedItems = allItems.filter(x => x.status === 'resolved');
  const filter = state.dataHubFeedbackFilter || 'open';
  const visible = filter === 'open' ? openItems : (filter === 'resolved' ? resolvedItems : allItems);

  const catBadge = cat => {
    if (cat === 'bug') return `<span class="px-2 py-0.5 rounded-md text-xs font-black bg-[#D7653A] text-[#FCF8F0] border border-[#4E3626] inline-flex items-center gap-1">${hubIconSvg('bug', 11)}<span>${esc(tr('Bug', 'Bug'))}</span></span>`;
    if (cat === 'suggestion') return `<span class="px-2 py-0.5 rounded-md text-xs font-black bg-[#F1D27A] text-[#4E3626] border border-[#4E3626] inline-flex items-center gap-1">${hubIconSvg('spark', 11)}<span>${esc(tr('Sugestão', 'Suggestion'))}</span></span>`;
    return `<span class="px-2 py-0.5 rounded-md text-xs font-black bg-[#F3ECE0] text-[#4E3626] border border-[#4E3626] inline-flex items-center gap-1">${hubIconSvg('msg', 11)}<span>${esc(tr('Outro', 'Other'))}</span></span>`;
  };

  return `
    <div class="space-y-3">
      <div class="flex items-center justify-between gap-2 flex-wrap">
        <div class="inline-flex items-center gap-1.5 flex-wrap">
          <button type="button" data-hub-fb-filter="open" class="nb-pill px-2.5 py-1 text-xs ${filter === 'open' ? 'nb-pill-active' : ''}">
            ${esc(tr('Abertos', 'Open'))} (${openItems.length})
          </button>
          <button type="button" data-hub-fb-filter="resolved" class="nb-pill px-2.5 py-1 text-xs ${filter === 'resolved' ? 'nb-pill-active' : ''}">
            ${esc(tr('Resolvidos', 'Resolved'))} (${resolvedItems.length})
          </button>
          <button type="button" data-hub-fb-filter="all" class="nb-pill px-2.5 py-1 text-xs ${filter === 'all' ? 'nb-pill-active' : ''}">
            ${esc(tr('Todos', 'All'))} (${allItems.length})
          </button>
        </div>
        <span class="text-xs font-bold text-muted">${esc(tr('Sincronizado ao vivo', 'Live synced'))}</span>
      </div>

      ${cloudState.feedbackError ? `
        <div class="p-3 rounded-xl bg-[#F6DFD7] border border-[#4E3626] text-xs font-bold text-[#4E2216]">
          ${esc(tr('Erro ao ler feedbacks:', 'Failed to load feedbacks:'))} ${esc(cloudState.feedbackError)}
        </div>
      ` : ''}

      ${cloudState.feedbackLoading ? `
        <div class="nb-subtle p-6 text-center text-xs font-bold text-muted">
          ${esc(tr('Carregando mensagens do Firestore...', 'Loading messages from Firestore...'))}
        </div>
      ` : visible.length === 0 ? `
        <div class="nb-subtle p-6 text-center space-y-1.5">
          <div class="text-[#4E3626] opacity-70">${hubIconSvg('inbox', 24)}</div>
          <div class="text-xs font-black">${esc(filter === 'open' ? tr('Nenhum feedback pendente!', 'No open feedback!') : tr('Nenhuma mensagem nesta visualização.', 'No messages in this view.'))}</div>
          <p class="text-xs font-medium text-muted">${esc(tr('Quando seus amigos enviarem sugestões ou bugs pelo Bilio, eles aparecerão aqui em tempo real.', 'When your friends submit suggestions or bugs in Bilio, they will appear here in real time.'))}</p>
        </div>
      ` : `
        <div class="space-y-2.5">
          ${visible.map(item => {
            const isResolved = item.status === 'resolved';
            const confirmingDel = hubConfirmDeleteFbId === item.id;
            const ctxParts = [
              item.appVersion ? `v${item.appVersion}` : '',
              item.tab,
              item.format,
              item.theme,
              item.viewport
            ].filter(Boolean).join(' · ');
            return `
              <div class="nb-subtle p-3 space-y-2 ${isResolved ? 'opacity-75' : ''}">
                <div class="flex items-center justify-between gap-2 flex-wrap">
                  <div class="inline-flex items-center gap-1.5 flex-wrap">
                    ${catBadge(item.category)}
                    ${isResolved ? `<span class="px-2 py-0.5 rounded-md text-xs font-black bg-[#C8CF7A] text-[#263117] border border-[#4E3626]">${esc(tr('Resolvido', 'Resolved'))}</span>` : ''}
                  </div>
                  <span class="text-xs font-mono font-bold text-muted">${esc(item.createdAtIso ? formatBackupTimestamp(item.createdAtIso) : tr('Agora', 'Just now'))}</span>
                </div>
                <p class="text-xs font-semibold leading-relaxed whitespace-pre-wrap break-words">${esc(item.message)}</p>
                <div class="flex flex-wrap items-center gap-1.5 text-xs">
                  ${item.contact ? `<span class="px-2 py-0.5 rounded-md bg-[#FCF8F0] border border-[#4E3626]/50 font-extrabold inline-flex items-center gap-1">${hubIconSvg('user', 11)}<span>${esc(item.contact)}</span></span>` : ''}
                  ${ctxParts ? `<span class="px-2 py-0.5 rounded-md bg-[#FCF8F0] border border-[#4E3626]/30 font-mono text-muted">${esc(ctxParts)}</span>` : ''}
                </div>
                <div class="flex items-center justify-end gap-1.5 pt-1.5 border-t border-[#DCCBAE]">
                  ${isResolved ? `
                    <button type="button" data-hub-fb-status="${esc(item.id)}" data-hub-fb-next="open"
                      class="nb-btn px-2.5 py-1 text-xs inline-flex items-center gap-1">
                      ${hubIconSvg('undo', 12)}<span>${esc(tr('Reabrir', 'Reopen'))}</span>
                    </button>
                  ` : `
                    <button type="button" data-hub-fb-status="${esc(item.id)}" data-hub-fb-next="resolved"
                      class="nb-btn nb-btn-green px-2.5 py-1 text-xs inline-flex items-center gap-1">
                      ${hubIconSvg('check', 12)}<span>${esc(tr('Resolver', 'Resolve'))}</span>
                    </button>
                  `}
                  ${confirmingDel ? `
                    <button type="button" data-hub-fb-delete-confirm="${esc(item.id)}"
                      class="nb-btn nb-btn-pink px-2.5 py-1 text-xs">
                      ${esc(tr('Confirmar exclusão?', 'Confirm delete?'))}
                    </button>
                  ` : `
                    <button type="button" data-hub-fb-delete-ask="${esc(item.id)}"
                      class="nb-btn px-2 py-1 text-xs inline-flex items-center gap-1" title="${esc(tr('Excluir feedback', 'Delete feedback'))}">
                      ${hubIconSvg('trash', 12)}<span>${esc(tr('Excluir', 'Delete'))}</span>
                    </button>
                  `}
                </div>
              </div>
            `;
          }).join('')}
        </div>
      `}
    </div>
  `;
}

function downloadMetricsFile(filename, content, mimeType) {
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  setTimeout(() => {
    a.remove();
    URL.revokeObjectURL(url);
  }, 150);
}

function copyMetricsTextToClipboard(text) {
  if (navigator.clipboard && typeof navigator.clipboard.writeText === 'function') {
    return navigator.clipboard.writeText(text).then(() => true).catch(() => false);
  }
  try {
    const ta = document.createElement('textarea');
    ta.value = text;
    ta.style.position = 'fixed';
    ta.style.opacity = '0';
    document.body.appendChild(ta);
    ta.select();
    const ok = document.execCommand('copy');
    ta.remove();
    return Promise.resolve(Boolean(ok));
  } catch (_) {
    return Promise.resolve(false);
  }
}

function hubRenderAdminMetricsTab() {
  const fmtFilter = state.adminMetricsFormat || 'all';
  const sortBy = state.adminMetricsSort || 'wr';
  const viewMode = state.adminMetricsView === 'commanders' ? 'commanders' : 'decks';
  const query = String(state.adminMetricsSearch || '').trim().toLowerCase();
  const agg = aggregateCommunityMetrics(metricsState.docs, { formatFilter: fmtFilter, sortBy });
  const h = agg.highlights || {};

  const filteredCmds = query
    ? agg.commanders.filter(c =>
        c.name.toLowerCase().includes(query) ||
        (Array.isArray(c.deckNames) && c.deckNames.some(dn => dn.toLowerCase().includes(query))) ||
        (Array.isArray(c.owners) && c.owners.some(ow => ow.toLowerCase().includes(query)))
      )
    : agg.commanders;

  const allDeckEntries = Array.isArray(agg.deckEntries) ? agg.deckEntries : [];
  const filteredDecks = query
    ? allDeckEntries.filter(d =>
        d.name.toLowerCase().includes(query) ||
        d.commander.toLowerCase().includes(query) ||
        (d.partner && d.partner.toLowerCase().includes(query)) ||
        d.ownerName.toLowerCase().includes(query)
      )
    : allDeckEntries;

  const maxCmdVal = Math.max(1, ...filteredCmds.map(c => sortBy === 'wins' ? c.wins : (sortBy === 'games' ? c.totalGames : c.deckCount)));
  const maxDeckVal = Math.max(1, ...filteredDecks.map(d => sortBy === 'wins' ? d.wins : d.games));
  const maxColorGames = Math.max(1, ...agg.colorBars.map(b => b.games));

  return `
    <div class="space-y-3.5">
      <div class="flex items-center justify-between gap-2 flex-wrap">
        <div class="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-[#C8CF7A]/40 border border-[#4E3626] text-[11px] font-black text-[#263117]">
          ${hubIconSvg('shield', 12)}
          <span>${esc(tr('Admin · Somente leitura · Todas as contas', 'Admin · Read-only · All accounts'))}</span>
        </div>
        <button type="button" id="btn-admin-metrics-refresh" ${metricsState.loading ? 'disabled' : ''}
          class="nb-btn px-2.5 py-1 text-xs inline-flex items-center gap-1">
          ${hubIconSvg('refresh', 12)}
          <span>${esc(metricsState.loading ? tr('Atualizando...', 'Refreshing...') : tr('Atualizar', 'Refresh'))}</span>
        </button>
      </div>

      ${metricsState.error ? `
        <div class="nb-subtle p-3 text-xs font-bold text-[#D7653A]">
          ${esc(tr(`Erro ao carregar métricas (${metricsState.error}). Verifique se as regras do Firestore estão atualizadas.`, `Failed to load metrics (${metricsState.error}). Make sure Firestore rules are up to date.`))}
        </div>
      ` : ''}

      ${metricsState.loading && !metricsState.loaded ? `
        <div class="nb-subtle p-5 text-center text-xs font-bold text-muted">
          ${esc(tr('Carregando métricas, decks e donos de todas as contas...', 'Loading metrics, decks, and owners across all accounts...'))}
        </div>
      ` : `
        <!-- Export Bar for Divulgação -->
        <div class="nb-subtle p-3 space-y-2">
          <div class="flex items-center justify-between gap-2 flex-wrap">
            <div class="text-[11px] font-black uppercase tracking-wider text-muted">${esc(tr('Exportar para Divulgação & Relatórios', 'Export for Announcements & Reports'))}</div>
            <span class="text-[10px] font-bold text-muted tabular-nums">${agg.totalDecks} ${esc(tr('decks', 'decks'))} · ${agg.totalUsers} ${esc(tr('contas', 'accounts'))}</span>
          </div>
          <div class="flex items-center gap-1.5 flex-wrap">
            <button type="button" id="btn-admin-metrics-copy-summary" class="nb-btn nb-btn-yellow px-2.5 py-1.5 text-xs inline-flex items-center gap-1.5">
              ${hubIconSvg('copy', 12)}
              <span>${esc(tr('Copiar Resumo (Divulgação)', 'Copy Promo Summary'))}</span>
            </button>
            <button type="button" id="btn-admin-metrics-export-csv" class="nb-btn nb-btn-green px-2.5 py-1.5 text-xs inline-flex items-center gap-1.5">
              ${hubIconSvg('download', 12)}
              <span>${esc(tr('Exportar CSV (Decks & Donos)', 'Export CSV (Decks & Owners)'))}</span>
            </button>
            <button type="button" id="btn-admin-metrics-export-json" class="nb-btn px-2.5 py-1.5 text-xs inline-flex items-center gap-1.5">
              ${hubIconSvg('download', 12)}
              <span>${esc(tr('Exportar JSON', 'Export JSON'))}</span>
            </button>
          </div>
        </div>

        <!-- KPI Cards -->
        <div class="grid grid-cols-2 sm:grid-cols-4 gap-2 text-xs">
          <div class="nb-subtle p-2.5">
            <div class="text-[11px] font-bold text-muted">${esc(tr('Usuários', 'Users'))}</div>
            <div class="text-xl font-black tabular-nums mt-0.5">${agg.totalUsers}</div>
            <div class="text-[10px] font-bold text-muted tabular-nums">${agg.active7d} ${esc(tr('em 7d', 'in 7d'))} · ${agg.active30d} ${esc(tr('em 30d', 'in 30d'))}</div>
          </div>
          <div class="nb-subtle p-2.5">
            <div class="text-[11px] font-bold text-muted">${esc(tr('Partidas', 'Matches'))}</div>
            <div class="text-xl font-black tabular-nums mt-0.5">${agg.totalMatches}</div>
            <div class="text-[10px] font-bold text-muted tabular-nums">${agg.totalWins}V–${agg.totalLosses}D${agg.totalDraws ? `–${agg.totalDraws}E` : ''}</div>
          </div>
          <div class="nb-subtle p-2.5">
            <div class="text-[11px] font-bold text-muted">${esc(tr('Decks Registrados', 'Registered Decks'))}</div>
            <div class="text-xl font-black tabular-nums mt-0.5">${agg.totalDecks}</div>
            <div class="text-[10px] font-bold text-muted tabular-nums">${agg.uniqueCommanders} ${esc(tr('comandantes', 'commanders'))}</div>
          </div>
          <div class="nb-subtle p-2.5">
            <div class="text-[11px] font-bold text-muted">${esc(tr('Win Rate', 'Win Rate'))}</div>
            <div class="text-xl font-black tabular-nums mt-0.5">${agg.overallWr}%</div>
            <div class="text-[10px] font-bold text-muted">${esc(tr('média geral', 'overall avg'))}</div>
          </div>
        </div>

        <!-- Platform Highlights (Ready for Divulgação) -->
        ${(h.highestWrDeck || h.mostPlayedDeck || h.mostPopularCommander) ? `
          <div class="nb-subtle p-3 space-y-2">
            <div class="text-[11px] font-black uppercase tracking-wider text-muted">${esc(tr('Destaques da Plataforma', 'Platform Highlights'))}</div>
            <div class="grid grid-cols-1 sm:grid-cols-3 gap-2">
              ${h.highestWrDeck ? `
                <div class="p-2.5 rounded-lg bg-[#FCF8F0] border border-[#4E3626] space-y-1">
                  <div class="flex items-center justify-between gap-1">
                    <span class="px-1.5 py-0.2 rounded text-[10px] font-black badge-pop-yellow">${esc(tr(`Maior WR (${h.highestWrMinGames}+j)`, `Top WR (${h.highestWrMinGames}+g)`))}</span>
                    <span class="text-[11px] font-black tabular-nums text-[#263117]">${h.highestWrDeck.wrPct}%</span>
                  </div>
                  <div class="text-xs font-black truncate" title="${esc(h.highestWrDeck.name)}">${esc(h.highestWrDeck.name)}</div>
                  <div class="text-[10px] font-extrabold text-[#4E3626] truncate">${esc(tr('Dono:', 'Owner:'))} ${esc(h.highestWrDeck.ownerName)}</div>
                  <div class="text-[10px] font-bold text-muted tabular-nums">${h.highestWrDeck.wins}V–${h.highestWrDeck.losses}D · ${h.highestWrDeck.games}j</div>
                </div>
              ` : ''}
              ${h.mostPlayedDeck ? `
                <div class="p-2.5 rounded-lg bg-[#FCF8F0] border border-[#4E3626] space-y-1">
                  <div class="flex items-center justify-between gap-1">
                    <span class="px-1.5 py-0.2 rounded text-[10px] font-black badge-neutral">${esc(tr('Mais Jogado', 'Most Played'))}</span>
                    <span class="text-[11px] font-black tabular-nums">${h.mostPlayedDeck.games}j</span>
                  </div>
                  <div class="text-xs font-black truncate" title="${esc(h.mostPlayedDeck.name)}">${esc(h.mostPlayedDeck.name)}</div>
                  <div class="text-[10px] font-extrabold text-[#4E3626] truncate">${esc(tr('Dono:', 'Owner:'))} ${esc(h.mostPlayedDeck.ownerName)}</div>
                  <div class="text-[10px] font-bold text-muted tabular-nums">${h.mostPlayedDeck.wins}V–${h.mostPlayedDeck.losses}D · ${h.mostPlayedDeck.wrPct}% WR</div>
                </div>
              ` : ''}
              ${h.mostPopularCommander ? `
                <div class="p-2.5 rounded-lg bg-[#FCF8F0] border border-[#4E3626] space-y-1">
                  <div class="flex items-center justify-between gap-1">
                    <span class="px-1.5 py-0.2 rounded text-[10px] font-black badge-neutral">${esc(tr('Mais Popular', 'Most Popular'))}</span>
                    <span class="text-[11px] font-black tabular-nums">${h.mostPopularCommander.deckCount} ${esc(tr('decks', 'decks'))}</span>
                  </div>
                  <div class="text-xs font-black truncate" title="${esc(h.mostPopularCommander.name)}">${esc(h.mostPopularCommander.name)}</div>
                  <div class="text-[10px] font-extrabold text-[#4E3626] truncate">${h.mostPopularCommander.usersCount} ${esc(tr(h.mostPopularCommander.usersCount === 1 ? 'jogador' : 'jogadores', h.mostPopularCommander.usersCount === 1 ? 'player' : 'players'))}</div>
                  <div class="text-[10px] font-bold text-muted tabular-nums">${h.mostPopularCommander.totalGames}j${h.mostPopularCommander.totalGames > 0 ? ` · ${Math.round(h.mostPopularCommander.wr * 100)}% WR` : ''}</div>
                </div>
              ` : ''}
            </div>
          </div>
        ` : ''}

        <!-- Format Filter Pills -->
        ${agg.formats.length ? `
          <div class="nb-subtle p-3 space-y-2">
            <div class="text-[11px] font-black uppercase tracking-wider text-muted">${esc(tr('Partidas por Formato', 'Matches by Format'))}</div>
            <div class="flex items-center gap-1.5 flex-wrap">
              <button type="button" data-metrics-fmt="all" class="nb-pill px-2.5 py-1 text-xs ${fmtFilter === 'all' ? 'nb-pill-active' : ''}">
                ${esc(tr('Todos', 'All'))}
              </button>
              ${agg.formats.map(f => `
                <button type="button" data-metrics-fmt="${esc(f.key)}" class="nb-pill px-2.5 py-1 text-xs tabular-nums ${fmtFilter === f.key ? 'nb-pill-active' : ''}">
                  ${esc(f.label)} · ${f.matches}
                </button>
              `).join('')}
            </div>
          </div>
        ` : ''}

        <!-- Meta Colors + Color Win Rate -->
        ${agg.colorBars.some(b => b.games > 0) ? `
          <div class="nb-subtle p-3 space-y-2">
            <div class="text-[11px] font-black uppercase tracking-wider text-muted">${esc(tr('Cores mais jogadas & Taxa de Vitória', 'Most Played Colors & Win Rate'))}</div>
            <div class="space-y-1.5">
              ${agg.colorBars.map(b => {
                const wPct = b.games ? Math.max(6, Math.round((b.games / maxColorGames) * 100)) : 0;
                return `
                  <div class="space-y-0.5">
                    <div class="flex items-center justify-between text-xs gap-2">
                      <span class="inline-flex items-center gap-1.5 font-extrabold">
                        <span class="w-4 h-4 rounded-full border border-[#4E3626] inline-flex items-center justify-center shrink-0" style="background:${b.bg};color:${b.fg};">${b.svg}</span>
                        <span>${esc(b.label)}</span>
                      </span>
                      <span class="font-black tabular-nums">${b.pct}% <span class="text-muted font-bold">(${b.games}j${b.wins > 0 || b.games > 0 ? ` · ${b.wr}% WR` : ''})</span></span>
                    </div>
                    <div class="h-2 rounded-full bg-[#FCF8F0] border border-[#4E3626] overflow-hidden">
                      <div class="h-full rounded-full" style="width:${wPct}%;background:${b.bg};"></div>
                    </div>
                  </div>
                `;
              }).join('')}
            </div>
          </div>
        ` : ''}

        <!-- Decks & Owners / Commanders Searchable & Sortable Ranking -->
        <div class="nb-subtle p-3 space-y-2.5">
          <div class="flex items-center justify-between gap-2 flex-wrap">
            <div class="inline-flex items-center gap-1">
              <button type="button" data-metrics-view="decks"
                class="nb-pill px-2.5 py-1 text-[11px] font-black ${viewMode === 'decks' ? 'nb-pill-active' : ''}">
                ${esc(tr(`Decks & Donos (${filteredDecks.length})`, `Decks & Owners (${filteredDecks.length})`))}
              </button>
              <button type="button" data-metrics-view="commanders"
                class="nb-pill px-2.5 py-1 text-[11px] font-black ${viewMode === 'commanders' ? 'nb-pill-active' : ''}">
                ${esc(tr(`Comandantes (${filteredCmds.length})`, `Commanders (${filteredCmds.length})`))}
              </button>
            </div>
            <input id="admin-metrics-search" type="search" value="${esc(state.adminMetricsSearch || '')}"
              placeholder="${esc(tr('Buscar dono, deck ou comandante...', 'Search owner, deck, or commander...'))}"
              class="px-2.5 py-1 text-xs bg-[#FCF8F0] w-full sm:w-56" />
          </div>

          <div class="flex items-center gap-1 flex-wrap">
            ${[
              { k: 'wr', l: tr('Maior WR', 'Highest WR') },
              { k: 'wins', l: tr('Mais Vitórias', 'Most Wins') },
              { k: 'games', l: tr('Mais Jogos', 'Most Games') },
              ...(viewMode === 'commanders' ? [{ k: 'decks', l: tr('Mais Decks', 'Most Decks') }] : [])
            ].map(opt => `
              <button type="button" data-metrics-sort="${opt.k}" class="nb-pill px-2 py-0.5 text-[11px] ${sortBy === opt.k ? 'nb-pill-active' : ''}">${esc(opt.l)}</button>
            `).join('')}
          </div>

          ${viewMode === 'decks' ? (filteredDecks.length ? `
            <div class="space-y-1.5 max-h-72 overflow-y-auto scroll-thin pr-1">
              ${filteredDecks.slice(0, 150).map((d, idx) => {
                const metricVal = sortBy === 'wins' ? d.wins : d.games;
                const barW = sortBy === 'wr'
                  ? (d.wrPct != null ? Math.max(6, d.wrPct) : 4)
                  : Math.max(6, Math.round((metricVal / maxDeckVal) * 100));
                const showCmdSub = d.cmdLabel && d.cmdLabel.toLowerCase() !== d.name.toLowerCase();
                return `
                  <div class="p-2 rounded-lg bg-[#FCF8F0] border border-[#DCCBAE] space-y-1">
                    <div class="flex items-start justify-between gap-2">
                      <div class="min-w-0">
                        <div class="flex items-center gap-1.5 min-w-0 flex-wrap">
                          <span class="text-[10px] font-black text-muted tabular-nums w-5 shrink-0">#${idx + 1}</span>
                          <span class="text-xs font-extrabold truncate">${esc(d.name)}</span>
                          <span class="px-1.5 py-0.2 rounded bg-[#F3ECE0] border border-[#4E3626]/40 text-[10px] font-black inline-flex items-center gap-1 shrink-0">
                            ${hubIconSvg('user', 10)}
                            <span>${esc(d.ownerName)}</span>
                          </span>
                          ${d.bracket ? `<span class="px-1.5 py-0.2 rounded badge-neutral text-[9px] font-black shrink-0">${esc(d.bracket)}</span>` : ''}
                        </div>
                        ${showCmdSub ? `
                          <div class="text-[10px] font-semibold text-muted truncate pl-6">${esc(d.cmdLabel)} · ${esc(d.formatLabel)}</div>
                        ` : `
                          <div class="text-[10px] font-semibold text-muted truncate pl-6">${esc(d.formatLabel)}${d.hasDecklist ? ` · ${esc(tr('com decklist', 'with decklist'))}` : ''}</div>
                        `}
                      </div>
                      <div class="flex items-center gap-1.5 shrink-0 flex-wrap justify-end">
                        ${d.colors && d.colors.length ? renderManaIdentityHtml(d.colors, { size: 'sm' }) : ''}
                        <span class="text-[11px] font-black tabular-nums ${d.wrPct != null && d.wrPct >= 50 ? 'text-[#263117]' : 'text-muted'}">
                          ${d.games > 0 ? `${d.games}j · ${d.wins}V (${d.wrPct}%)` : esc(tr('0 jogos', '0 games'))}
                        </span>
                      </div>
                    </div>
                    <div class="h-1.5 rounded-full bg-[#F3ECE0] overflow-hidden">
                      <div class="h-full rounded-full ${sortBy === 'wins' || sortBy === 'wr' ? 'bg-[#C8CF7A]' : 'bg-[#E2A64B]'}" style="width:${barW}%;"></div>
                    </div>
                  </div>
                `;
              }).join('')}
              ${filteredDecks.length > 150 ? `
                <div class="text-[10px] font-bold text-muted text-center py-1">
                  ${esc(tr(`Exibindo 150 de ${filteredDecks.length} decks — use "Exportar CSV" para baixar todos.`, `Showing 150 of ${filteredDecks.length} decks — use "Export CSV" to download all.`))}
                </div>
              ` : ''}
            </div>
          ` : `
            <div class="text-xs font-semibold text-muted text-center py-3">
              ${esc(query ? tr('Nenhum deck ou dono encontrado.', 'No deck or owner matched.') : tr('Ainda sem decks sincronizados.', 'No synced decks yet.'))}
            </div>
          `) : (filteredCmds.length ? `
            <div class="space-y-1.5 max-h-72 overflow-y-auto scroll-thin pr-1">
              ${filteredCmds.slice(0, 80).map((c, idx) => {
                const metricVal = sortBy === 'wins' ? c.wins : (sortBy === 'games' ? c.totalGames : c.deckCount);
                const barW = sortBy === 'wr'
                  ? Math.max(6, Math.round(c.wr * 100))
                  : Math.max(8, Math.round((metricVal / maxCmdVal) * 100));
                const wrPct = c.totalGames > 0 ? Math.round(c.wr * 100) : null;
                return `
                  <div class="p-2 rounded-lg bg-[#FCF8F0] border border-[#DCCBAE] space-y-1">
                    <div class="flex items-center justify-between gap-2">
                      <div class="min-w-0">
                        <div class="flex items-center gap-1.5 min-w-0">
                          <span class="text-[10px] font-black text-muted tabular-nums w-5 shrink-0">#${idx + 1}</span>
                          <span class="text-xs font-extrabold truncate">${esc(c.name)}</span>
                        </div>
                        ${c.owners && c.owners.length ? `
                          <div class="text-[10px] font-bold text-[#4E3626] truncate pl-6">${esc(tr('Donos:', 'Owners:'))} ${esc(c.owners.slice(0, 6).join(', '))}${c.owners.length > 6 ? ` +${c.owners.length - 6}` : ''}</div>
                        ` : ''}
                        ${c.deckNames && c.deckNames.length ? `
                          <div class="text-[10px] font-semibold text-muted truncate pl-6">${esc(tr('Decks:', 'Decks:'))} ${esc(c.deckNames.join(', '))}</div>
                        ` : ''}
                      </div>
                      <div class="flex items-center gap-1.5 shrink-0 flex-wrap justify-end">
                        ${c.colors && c.colors.length ? renderManaIdentityHtml(c.colors, { size: 'sm' }) : ''}
                        <span class="px-1.5 py-0.2 rounded badge-pop-yellow text-[10px] font-black tabular-nums">${c.deckCount} ${esc(tr(c.deckCount === 1 ? 'deck' : 'decks', c.deckCount === 1 ? 'deck' : 'decks'))}</span>
                        <span class="text-[11px] font-bold text-muted tabular-nums">${c.totalGames}j${c.totalGames > 0 ? ` · ${c.wins}V (${wrPct}%)` : ''}</span>
                      </div>
                    </div>
                    <div class="h-1.5 rounded-full bg-[#F3ECE0] overflow-hidden">
                      <div class="h-full rounded-full ${sortBy === 'wins' || sortBy === 'wr' ? 'bg-[#C8CF7A]' : 'bg-[#E2A64B]'}" style="width:${barW}%;"></div>
                    </div>
                  </div>
                `;
              }).join('')}
            </div>
          ` : `
            <div class="text-xs font-semibold text-muted text-center py-3">
              ${esc(query ? tr('Nenhum comandante ou dono encontrado.', 'No commander or owner matched.') : tr('Ainda sem decks sincronizados.', 'No synced decks yet.'))}
            </div>
          `)}
        </div>

        <p class="text-[11px] font-medium text-muted leading-relaxed">
          ${esc(tr(
            'Painel exclusivo do Admin (somente leitura). Exibe nomes públicos de exibição e decks sincronizados — sem e-mails ou anotações privadas.',
            'Admin-only read-only dashboard. Shows public display names and synced decks — no emails or private notes.'
          ))}
        </p>
      `}
    </div>
  `;
}

function formatBackupTimestamp(iso) {
  if (!iso) return tr('Nenhum backup exportado ainda', 'No backup exported yet');
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  const dateIso = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  const hh = String(d.getHours()).padStart(2, '0');
  const mm = String(d.getMinutes()).padStart(2, '0');
  return `${fmtDateDisp(dateIso)} ${hh}:${mm}`;
}

export function renderDataHubModal() {
  const host = document.getElementById('data-hub-modal');
  if (!host) return;

  const btn = document.getElementById('btn-data-hub');
  const linkedName = getLinkedFileName();
  const openFeedbackCount = cloudState.isAdmin
    ? (cloudState.feedbackItems || []).filter(x => x.status !== 'resolved').length
    : 0;
  const friendsBadgeCount = getTotalFriendsBadgeCount();
  const totalNavBadge = friendsBadgeCount + openFeedbackCount;

  if (btn) {
    btn.classList.toggle('nb-btn-yellow', state.dataHubOpen);
    btn.setAttribute('aria-expanded', state.dataHubOpen ? 'true' : 'false');

    if (cloudState.user) {
      const dotColor = cloudState.status === 'synced' ? '#4A5530'
        : (cloudState.status === 'syncing' ? '#E2A64B' : '#D7653A');
      const statusLabel = cloudState.status === 'synced'
        ? tr('Nuvem sincronizada', 'Cloud synced')
        : (cloudState.status === 'syncing' ? tr('Sincronizando...', 'Syncing...') : tr('Offline / erro de sync', 'Offline / sync issue'));
      const initial = (cloudState.user.displayName || cloudState.user.email || 'B').trim()[0].toUpperCase();
      const notifTip = totalNavBadge > 0
        ? ` · ${totalNavBadge} ${tr(totalNavBadge === 1 ? 'notificação' : 'notificações', totalNavBadge === 1 ? 'notification' : 'notifications')}`
        : '';
      btn.classList.remove('px-2.5', 'py-2');
      btn.classList.add('px-2', 'py-1.5');
      btn.setAttribute('data-tip', `${tr('Conta, Amigos, Som e Feedback', 'Account, Friends, Sound & Feedback')} · ${cloudState.user.displayName || cloudState.user.email} · ${statusLabel}${notifTip}`);
      btn.setAttribute('aria-label', tr('Conta, Amigos, Som e Feedback', 'Account, Friends, Sound & Feedback'));
      btn.innerHTML = `
        ${cloudState.user.photoURL
          ? `<img src="${esc(cloudState.user.photoURL)}" alt="" referrerpolicy="no-referrer" class="w-5 h-5 rounded-full border border-[#4E3626] object-cover" />`
          : `<span class="w-5 h-5 rounded-full bg-[#F1D27A] border border-[#4E3626] inline-flex items-center justify-center text-xs font-black">${esc(initial)}</span>`}
        <span class="w-2 h-2 rounded-full border border-[#FCF8F0]" style="background:${dotColor}" aria-hidden="true"></span>
        ${totalNavBadge > 0 ? `<span class="px-1.5 py-0.2 rounded-full text-[10px] font-black leading-tight bg-[#D7653A] text-[#FCF8F0] border border-[#4E3626] tabular-nums absolute -top-1.5 -right-1.5">${totalNavBadge > 99 ? '99+' : totalNavBadge}</span>` : ''}
      `;
    } else {
      btn.classList.remove('px-2', 'py-1.5');
      btn.classList.add('px-2.5', 'py-2');
      const showSignInLabel = Boolean(cloudState.configured && cloudState.supportedEnv);
      btn.setAttribute('data-tip', linkedName
        ? tr(`Conta, Amigos, Som e Feedback (Auto-save: ${linkedName})`, `Account, Friends, Sound & Feedback (Auto-save: ${linkedName})`)
        : tr('Conta, Amigos, Som, Feedback e Login Google', 'Account, Friends, Sound, Feedback & Google Sign-In'));
      btn.setAttribute('aria-label', tr('Conta, Amigos, Som e Feedback', 'Account, Friends, Sound & Feedback'));
      btn.innerHTML = `
        ${hubIconSvg('user', 15)}
        ${showSignInLabel ? `<span>${cloudState.status === 'signing_in' ? esc(tr('Entrando...', 'Signing in...')) : esc(tr('Conta', 'Account'))}</span>` : ''}
        ${linkedName ? '<span class="w-2 h-2 rounded-full bg-[#4A5530] border border-[#FCF8F0] absolute -top-0.5 -right-0.5" aria-hidden="true"></span>' : ''}
      `;
    }
  }

  if (!state.dataHubOpen) {
    host.classList.add('hidden');
    host.innerHTML = '';
    return;
  }

  const allMatches = getAllMatches();
  const activeFormatsCount = new Set(allMatches.map(m => m.format || 'commander')).size;
  const meta = getHubMeta();
  const canLink = supportsFileLink();
  const demoActive = isDemoMode();
  const resetStep = state.resetConfirmStep || 0;
  const regCount = registeredDecks.length;

  const googleSvg = '<svg width="14" height="14" viewBox="0 0 24 24" aria-hidden="true"><path fill="#4285F4" d="M23.49 12.27c0-.79-.07-1.54-.19-2.27H12v4.51h6.47c-.29 1.48-1.14 2.73-2.4 3.58v3h3.86c2.26-2.09 3.56-5.17 3.56-8.82z"/><path fill="#34A853" d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.86-3c-1.08.72-2.45 1.16-4.07 1.16-3.13 0-5.78-2.11-6.73-4.96H1.29v3.09C3.26 21.3 7.31 24 12 24z"/><path fill="#FBBC05" d="M5.27 14.29c-.25-.72-.38-1.49-.38-2.29s.14-1.57.38-2.29V6.62H1.29A11.98 11.98 0 0 0 0 12c0 1.94.46 3.77 1.29 5.38l3.98-3.09z"/><path fill="#EA4335" d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.31 0 3.26 2.7 1.29 6.62l3.98 3.09c.95-2.85 3.6-4.96 6.73-4.96z"/></svg>';

  let cloudCardHtml = '';
  if (cloudState.user) {
    const stBadge = cloudState.status === 'synced'
      ? `<span class="px-2 py-0.5 rounded text-xs badge-win">● ${tr('Sincronizado na nuvem', 'Synced to cloud')}</span>`
      : (cloudState.status === 'syncing'
          ? `<span class="px-2 py-0.5 rounded text-xs badge-pop-yellow">↻ ${tr('Sincronizando...', 'Syncing...')}</span>`
          : `<span class="px-2 py-0.5 rounded text-xs badge-loss">⚠ ${tr('Offline / erro', 'Offline / error')}${cloudState.lastError ? ` (${esc(cloudState.lastError)})` : ''}</span>`);
    cloudCardHtml = `
      <div class="nb-subtle p-3.5 space-y-2.5">
        <div class="flex items-center justify-between gap-2 flex-wrap">
          <div class="flex items-center gap-2.5 min-w-0">
            ${cloudState.user.photoURL ? `<img src="${esc(cloudState.user.photoURL)}" alt="" referrerpolicy="no-referrer" class="w-9 h-9 rounded-full border-2 border-[#4E3626] object-cover shrink-0" />` : ''}
            <div class="min-w-0">
              <div class="text-xs font-black truncate">${esc(cloudState.user.displayName || cloudState.user.email)}</div>
              <div class="text-xs font-medium text-muted truncate">${esc(cloudState.user.email)}</div>
            </div>
          </div>
          ${stBadge}
        </div>
        <div class="flex items-center justify-between gap-2 flex-wrap pt-1 border-t border-[#DCCBAE]">
          <span class="text-xs font-medium text-muted">
            ${cloudState.lastSyncedAt ? `${tr('Último sync:', 'Last sync:')} ${esc(formatBackupTimestamp(cloudState.lastSyncedAt))}` : tr('Sincronização em tempo real ativa', 'Real-time sync active')}
          </span>
          <div class="flex items-center gap-1.5 flex-wrap">
            ${friendsState.myCode ? `
              <button type="button" id="btn-fr-copy-link" class="nb-btn nb-btn-yellow px-2.5 py-1 text-xs"
                data-tip="${esc(buildFriendInviteUrl(friendsState.myCode))}">
                ${esc(tr('Copiar link de amigo', 'Copy friend link'))}
              </button>
            ` : ''}
            <button type="button" id="btn-cloud-sync-now" class="nb-btn nb-btn-green px-2.5 py-1 text-xs">${tr('↻ Sincronizar', '↻ Sync now')}</button>
            <button type="button" id="btn-google-signout" class="nb-btn px-2.5 py-1 text-xs">${tr('Sair', 'Sign out')}</button>
          </div>
        </div>
      </div>
    `;
  } else if (cloudState.configured && cloudState.supportedEnv) {
    cloudCardHtml = `
      <div class="nb-subtle p-3.5 space-y-2.5">
        <div>
          <div class="flex items-center gap-2 flex-wrap">
            <span class="px-1.5 py-0.2 rounded text-xs badge-pop-yellow">FIREBASE CLOUD</span>
            <div class="text-xs font-black">${tr('Sincronização na Nuvem com Google', 'Google Cloud Sync')}</div>
          </div>
          <p class="text-xs font-medium text-muted mt-1 leading-relaxed">${tr('Entre com sua conta Google para salvar automaticamente partidas, decks, cores e temas na nuvem e acessar do celular ou PC em tempo real.', 'Sign in with Google to auto-sync your matches, decks, colors, and themes across phone and PC in real time.')}</p>
        </div>
        ${cloudState.lastError ? `<div class="text-xs font-bold wr-low">${tr('Erro ao conectar:', 'Sign-in error:')} ${esc(cloudState.lastError)}</div>` : ''}
        <button type="button" id="btn-google-signin" ${cloudState.status === 'signing_in' ? 'disabled' : ''} class="nb-btn nb-btn-yellow px-4 py-2 text-xs inline-flex items-center gap-2">
          ${googleSvg}
          <span>${cloudState.status === 'signing_in' ? tr('Conectando ao Google...', 'Connecting to Google...') : tr('Entrar com Google', 'Sign in with Google')}</span>
        </button>
      </div>
    `;
  } else {
    cloudCardHtml = `
      <div class="nb-subtle p-3.5 space-y-1.5">
        <div class="flex items-center justify-between gap-2 flex-wrap">
          <div class="text-xs font-black">${tr('Nuvem Google (Firebase Auth + Firestore)', 'Google Cloud (Firebase Auth + Firestore)')}</div>
          <span class="px-2 py-0.5 rounded text-xs badge-neutral">${!cloudState.supportedEnv ? tr('Requer HTTPS', 'HTTPS required') : tr('Aguardando config', 'Setup needed')}</span>
        </div>
        <p class="text-xs font-medium text-muted leading-relaxed">
          ${!cloudState.supportedEnv
            ? tr('O login com Google funciona quando aberto via HTTPS (GitHub Pages ou servidor local). No modo offline <code>file://</code>, use o Backup <code>.json</code> abaixo.', 'Google Sign-In works over HTTPS (GitHub Pages or localhost). In offline <code>file://</code> mode, use the <code>.json</code> Backup below.')
            : tr('Módulo Firebase pronto! Cole as chaves do seu projeto em <code>src/services/cloud/firebase.config.js</code> (siga o guia <code>FIREBASE_SETUP.md</code>) para ativar o login com Google.', 'Firebase module is ready! Paste your Firebase web config in <code>src/services/cloud/firebase.config.js</code> (see <code>FIREBASE_SETUP.md</code>) to enable Google Sign-In.')}
        </p>
      </div>
    `;
  }

  const soundOn = isSoundEnabled();
  const validPublicTabs = new Set(['account', 'friends', 'send-feedback']);
  const validAdminTabs = new Set(['feedback', 'metrics']);
  const reqTab = state.dataHubTab || 'account';
  const activeHubTab = validPublicTabs.has(reqTab)
    ? reqTab
    : (cloudState.isAdmin && validAdminTabs.has(reqTab) ? reqTab : 'account');

  host.classList.remove('hidden');
  renderWithScrollGuard(host, () => {
    host.innerHTML = `
    <div id="data-hub-backdrop" class="fixed inset-0 z-50 bg-[#4E3626]/50 flex items-center justify-center p-3 sm:p-4">
      <div role="dialog" aria-modal="true" aria-labelledby="data-hub-title"
        class="nb-card w-full max-w-xl max-h-[90vh] overflow-y-auto scroll-thin p-4 sm:p-5 space-y-4">
        <div class="flex items-start justify-between gap-3 pb-3 border-b-2 border-[#4E3626]">
          <div>
            <span class="px-2 py-0.5 rounded-md text-xs badge-pop-purple">${cloudState.isAdmin ? 'ADMIN · CENTRAL BILIO' : (cloudState.user ? 'CONTA GOOGLE · CENTRAL BILIO' : `CENTRAL DO JOGADOR · v${BACKUP_SCHEMA_VERSION}`)}</span>
            <h2 id="data-hub-title" class="text-lg font-black mt-1">${tr('Perfil, Amigos & Configurações', 'Profile, Friends & Settings')}</h2>
            <p class="text-xs font-medium text-muted mt-0.5">${tr('Login Google, amigos, som, feedback e backups em um só lugar.', 'Google Sign-In, friends, sound, feedback, and backups in one place.')}</p>
          </div>
          <button type="button" id="btn-close-data-hub" class="nb-btn px-2 py-1 text-xs shrink-0 inline-flex items-center justify-center" aria-label="${esc(tr('Fechar', 'Close'))}">${hubIconSvg('close', 14)}</button>
        </div>

        <div class="flex items-center gap-1.5 flex-wrap">
          <button type="button" data-hub-tab="account"
            class="nb-btn ${activeHubTab === 'account' ? 'nb-btn-yellow' : ''} py-1.5 px-3 text-xs inline-flex items-center justify-center gap-1.5">
            ${hubIconSvg('user', 13)}
            <span>${esc(tr('Conta & Som', 'Account & Sound'))}</span>
          </button>
          <button type="button" data-hub-tab="friends"
            class="nb-btn ${activeHubTab === 'friends' ? 'nb-btn-yellow' : ''} py-1.5 px-3 text-xs inline-flex items-center justify-center gap-1.5">
            ${hubIconSvg('users', 13)}
            <span>${esc(tr('Amigos', 'Friends'))}</span>
            ${friendsBadgeCount > 0 ? `<span class="px-1.5 py-0.2 rounded-full text-[10px] font-black bg-[#D7653A] text-[#FCF8F0] border border-[#4E3626] tabular-nums">${friendsBadgeCount}</span>` : ''}
          </button>
          <button type="button" data-hub-tab="send-feedback"
            class="nb-btn ${activeHubTab === 'send-feedback' ? 'nb-btn-yellow' : ''} py-1.5 px-3 text-xs inline-flex items-center justify-center gap-1.5">
            ${hubIconSvg('msg', 13)}
            <span>${esc(tr('Feedback', 'Feedback'))}</span>
          </button>
          ${cloudState.isAdmin ? `
            <button type="button" data-hub-tab="feedback"
              class="nb-btn ${activeHubTab === 'feedback' ? 'nb-btn-yellow' : ''} py-1.5 px-2.5 text-xs inline-flex items-center justify-center gap-1">
              ${hubIconSvg('inbox', 13)}
              <span>${esc(tr('Inbox', 'Inbox'))}</span>
              ${openFeedbackCount > 0 ? `<span class="px-1.5 py-0.2 rounded-full text-[10px] font-black bg-[#D7653A] text-[#FCF8F0] border border-[#4E3626] tabular-nums">${openFeedbackCount}</span>` : ''}
            </button>
            <button type="button" data-hub-tab="metrics"
              class="nb-btn ${activeHubTab === 'metrics' ? 'nb-btn-yellow' : ''} py-1.5 px-2.5 text-xs inline-flex items-center justify-center gap-1">
              ${hubIconSvg('chart', 13)}
              <span>${esc(tr('Métricas', 'Metrics'))}</span>
            </button>
          ` : ''}
        </div>

        ${activeHubTab === 'friends' ? `<div id="hub-friends-slot" class="space-y-3"></div>` : (activeHubTab === 'send-feedback' ? `<div id="hub-feedback-slot" class="space-y-3"></div>` : (activeHubTab === 'feedback' ? hubRenderAdminFeedbackTab() : (activeHubTab === 'metrics' ? hubRenderAdminMetricsTab() : `
        ${cloudCardHtml}

        <!-- Sound Preference Card -->
        <div class="nb-subtle p-3.5 flex items-center justify-between gap-3">
          <div class="min-w-0">
            <div class="text-xs font-black inline-flex items-center gap-1.5">
              ${hubIconSvg(soundOn ? 'volumeOn' : 'volumeOff', 14)}
              <span>${esc(tr('Som de Teclado Mecânico', 'Mechanical Keyboard Sound'))}</span>
            </div>
            <p class="text-[11px] font-medium text-muted mt-0.5">${esc(tr('Feedback tátil sonoro ao clicar em botões e contadores.', 'Tactile click sound feedback on buttons and counters.'))}</p>
          </div>
          <button type="button" id="btn-sound-toggle" aria-pressed="${soundOn ? 'true' : 'false'}"
            class="nb-btn ${soundOn ? 'nb-btn-yellow' : ''} px-3 py-1.5 text-xs shrink-0 inline-flex items-center gap-1.5">
            ${hubIconSvg(soundOn ? 'volumeOn' : 'volumeOff', 13)}
            <span>${esc(soundOn ? tr('Ligado', 'On') : tr('Desligado', 'Off'))}</span>
          </button>
        </div>

        <div class="grid grid-cols-2 gap-2.5 text-xs">
          <div class="nb-subtle p-3">
            <div class="font-bold text-muted">${tr('Registros no Hub', 'Matches in Hub')}</div>
            <div class="text-xl font-black tabular-nums mt-0.5">${allMatches.length}</div>
            <div class="font-semibold text-muted">
              ${demoActive
                ? tr('Modo Demonstração ativo', 'Demo Mode active')
                : `${activeFormatsCount} ${tr(activeFormatsCount === 1 ? 'formato ativo' : 'formatos ativos', activeFormatsCount === 1 ? 'active format' : 'active formats')}`}
            </div>
          </div>
          <div class="nb-subtle p-3">
            <div class="font-bold text-muted">${tr('Último Backup (.json)', 'Last Backup (.json)')}</div>
            <div class="text-xs font-black mt-1 leading-snug">${esc(formatBackupTimestamp(meta.lastBackupAt))}</div>
            <div class="font-semibold mt-1 ${linkedName ? 'wr-high' : 'text-muted'}">
              ${linkedName ? `● ${tr('Auto-save:', 'Auto-save:')} ${esc(linkedName)}` : tr('Salvo no navegador', 'Saved in browser')}
            </div>
          </div>
        </div>

        <div class="space-y-2.5">
          <div class="nb-subtle p-3.5 space-y-2">
            <div>
              <div class="text-xs font-black">${tr('1. Exportar / Importar Backup Completo (.json)', '1. Export / Import Full Backup (.json)')}</div>
              <p class="text-xs font-medium text-muted mt-0.5">${tr('Guarde uma cópia de segurança ou transfira seu histórico inteiro entre celular e computador em segundos.', 'Keep a safe backup copy or transfer your full history between phone and PC in seconds.')}</p>
            </div>
            <div class="flex items-center gap-2 flex-wrap pt-1">
              <button type="button" id="btn-export-backup-json" class="nb-btn nb-btn-yellow px-3.5 py-2 text-xs">
                ${tr('↓ Exportar Backup (.json)', '↓ Export Backup (.json)')}
              </button>
              <button type="button" id="btn-import-backup-json" class="nb-btn nb-btn-green px-3.5 py-2 text-xs">
                ${tr('↑ Importar Backup (.json)', '↑ Import Backup (.json)')}
              </button>
            </div>
          </div>

          <div class="nb-subtle p-3.5 space-y-2">
            <div class="text-xs font-black">${tr('2. Vincular Arquivo Local (Auto-Save no PC)', '2. Link Local File (Desktop Auto-Save)')}</div>
            ${canLink ? `
              <p class="text-xs font-medium text-muted leading-relaxed">
                ${tr('Escolha um arquivo <code>.json</code> na sua pasta do <strong>Google Drive, OneDrive ou Documentos</strong>: toda partida ou edição feita nesta sessão será gravada automaticamente nele.', 'Pick a <code>.json</code> file inside your <strong>Google Drive, OneDrive, or Documents</strong> folder: every match or edit in this session auto-saves straight to it.')}
              </p>
              <div class="flex items-center gap-2 flex-wrap pt-1">
                ${linkedName ? `
                  <span class="px-2.5 py-1 rounded-lg text-xs badge-win font-extrabold">● ${esc(linkedName)}</span>
                  <button type="button" id="btn-unlink-backup-file" class="nb-btn px-3 py-1.5 text-xs">${tr('Desvincular', 'Unlink')}</button>
                ` : `
                  <button type="button" id="btn-link-backup-file" class="nb-btn nb-btn-purple px-3.5 py-2 text-xs">${tr('Vincular arquivo .json →', 'Link .json file →')}</button>
                `}
              </div>
            ` : `
              <p class="text-xs font-medium text-muted leading-relaxed">
                ${tr('Disponível no Chrome/Edge para computador. No celular ou Safari, use os botões de <strong>Exportar / Importar Backup (.json)</strong> acima e adicione o app à <strong>Tela Inicial</strong>.', 'Available in desktop Chrome/Edge. On mobile or Safari, use <strong>Export / Import Backup (.json)</strong> above and add the app to your <strong>Home Screen</strong>.')}
              </p>
            `}
          </div>

          <div class="nb-subtle p-3 flex items-center justify-between gap-2 flex-wrap">
            <div class="min-w-0">
              <div class="text-xs font-extrabold">${tr('Modo Demonstração (10 partidas fictícias)', 'Demo Mode (10 sample matches)')}</div>
              <div class="text-xs text-muted font-medium">
                ${demoActive
                  ? tr('Você está explorando os dados de exemplo. Limpe em 1 clique quando quiser começar os seus registros.', 'You are currently exploring sample data. Clear in 1 click whenever you are ready to log your own games.')
                  : tr('Quer testar os gráficos e o Raio-X com dados prontos? Carregue 10 partidas fictícias.', 'Want to preview all charts and X-Rays first? Load 10 sample matches.')}
              </div>
            </div>
            ${demoActive ? `
              <button type="button" id="btn-clear-demo-matches" class="nb-btn nb-btn-pink px-2.5 py-1 text-xs shrink-0">${tr('Limpar exemplo', 'Clear demo')}</button>
            ` : `
              <button type="button" id="btn-load-demo-matches" class="nb-pill px-2.5 py-1 text-xs shrink-0">${tr('Carregar exemplo', 'Load demo')}</button>
            `}
          </div>

          <div class="nb-subtle p-3.5 space-y-2.5 ${resetStep > 0 ? 'border-[#D7653A] bg-[#F7EEEB]' : ''}">
            ${resetStep === 0 ? `
              <div class="flex items-center justify-between gap-2 flex-wrap">
                <div class="min-w-0">
                  <div class="text-xs font-extrabold">${tr('Reset Completo (Zerar Todos os Dados)', 'Full Reset (Wipe All Data)')}</div>
                  <div class="text-xs text-muted font-medium">
                    ${tr('Zera completamente todas as partidas, decks cadastrados, favoritos, cores e decklists deste navegador (2 etapas de confirmação).', 'Completely wipes all matches, registered decks, favorites, colors, and decklists in this browser (2-step confirmation).')}
                  </div>
                </div>
                <button type="button" id="btn-reset-step-1" class="nb-btn nb-btn-pink px-3 py-1.5 text-xs shrink-0">
                  ${tr('Resetar tudo', 'Reset all')}
                </button>
              </div>
            ` : resetStep === 1 ? `
              <div class="space-y-2">
                <div class="flex items-center gap-2 flex-wrap">
                  <span class="px-2 py-0.5 rounded text-xs badge-pop-pink">${tr('ETAPA 1 DE 2', 'STEP 1 OF 2')}</span>
                  <span class="text-xs font-black">${tr('Tem certeza que deseja zerar a planilha inteira?', 'Are you sure you want to wipe all data?')}</span>
                </div>
                <p class="text-xs font-medium text-muted leading-relaxed">
                  ${tr(
                    `Isso vai apagar <strong>${allMatches.length} partida(s)</strong>${regCount ? `, <strong>${regCount} deck(s) cadastrado(s)</strong>` : ''}, favoritos, apelidos, datas de mudança e links de decklist. Recomendamos exportar um <strong>Backup (.json)</strong> antes.`,
                    `This will erase <strong>${allMatches.length} match(es)</strong>${regCount ? `, <strong>${regCount} registered deck(s)</strong>` : ''}, favorites, nicknames, update dates, and decklist links. We recommend exporting a <strong>.json Backup</strong> first.`
                  )}
                </p>
                <div class="flex items-center justify-between gap-2 flex-wrap pt-1">
                  <button type="button" id="btn-export-backup-json" class="nb-btn nb-btn-yellow px-2.5 py-1 text-xs">
                    ${tr('↓ Exportar Backup antes', '↓ Export Backup first')}
                  </button>
                  <div class="flex items-center gap-1.5">
                    <button type="button" id="btn-cancel-reset-hub" class="nb-btn px-2.5 py-1 text-xs">${tr('Cancelar', 'Cancel')}</button>
                    <button type="button" id="btn-reset-step-2" class="nb-btn nb-btn-pink px-3 py-1 text-xs">${tr('Continuar →', 'Continue →')}</button>
                  </div>
                </div>
              </div>
            ` : `
              <div class="space-y-2">
                <div class="flex items-center gap-2 flex-wrap">
                  <span class="px-2 py-0.5 rounded text-xs badge-pop-pink">${tr('ETAPA 2 DE 2 · CONFIRMAÇÃO FINAL', 'STEP 2 OF 2 · FINAL CONFIRMATION')}</span>
                </div>
                <p class="text-xs font-bold leading-relaxed">
                  ${tr(
                    'Último aviso: esta ação vai zerar <strong>todos os registros permanentemente</strong> e deixar o app em branco (0 partidas). Deseja confirmar o reset total?',
                    'Final warning: this will permanently wipe <strong>all records</strong> and leave the app completely blank (0 matches). Confirm full reset?'
                  )}
                </p>
                <div class="flex items-center justify-end gap-2 pt-1 flex-wrap">
                  <button type="button" id="btn-cancel-reset-hub" class="nb-btn px-3 py-1.5 text-xs">${tr('Cancelar', 'Cancel')}</button>
                  <button type="button" id="btn-reset-confirm-final" class="nb-btn nb-btn-pink px-3.5 py-1.5 text-xs">${tr('Sim, zerar tudo agora', 'Yes, wipe everything now')}</button>
                </div>
              </div>
            `}
          </div>
        </div>
        `)))}
      </div>
    </div>
  `;
  }, { contextKey: `hub::${activeHubTab}` });
}

export function handleDataHubClick(e, { render, onDataChange }) {
  if (e.target.closest('#btn-data-hub') || e.target.closest('#btn-open-cloud-hub')) {
    state.dataHubOpen = !state.dataHubOpen;
    state.resetConfirmStep = 0;
    hubConfirmDeleteFbId = null;
    if (state.dataHubOpen) {
      if (!state.dataHubTab) {
        state.dataHubTab = getTotalFriendsBadgeCount() > 0 ? 'friends' : 'account';
      } else if (!cloudState.isAdmin && (state.dataHubTab === 'feedback' || state.dataHubTab === 'metrics')) {
        state.dataHubTab = 'account';
      }
    }
    state.formatMenuOpen = false;
    state.langMenuOpen = false;
    state.themeMenuOpen = false;
    render();
    return true;
  }

  if (e.target.closest('#btn-footer-feedback')) {
    state.dataHubOpen = true;
    state.dataHubTab = 'send-feedback';
    render();
    return true;
  }

  if (e.target.closest('#btn-sound-toggle')) {
    const next = toggleSoundEnabled();
    renderDataHubModal();
    showToast(next
      ? tr('Som de teclado mecânico ativado!', 'Mechanical keyboard sound enabled!')
      : tr('Som de teclado mecânico desativado.', 'Mechanical keyboard sound muted.'));
    return true;
  }

  const hubTabBtn = e.target.closest('[data-hub-tab]');
  if (hubTabBtn) {
    const reqTab = hubTabBtn.dataset.hubTab || 'account';
    const allowed = new Set(['account', 'friends', 'send-feedback']);
    if (cloudState.isAdmin) { allowed.add('feedback'); allowed.add('metrics'); }
    state.dataHubTab = allowed.has(reqTab) ? reqTab : 'account';
    hubConfirmDeleteFbId = null;
    render();
    if (state.dataHubTab === 'metrics') loadAdminMetrics();
    return true;
  }

  if (e.target.closest('#btn-admin-metrics-refresh')) {
    loadAdminMetrics({ force: true }).then(res => {
      if (res && res.ok) showToast(tr('Métricas atualizadas!', 'Metrics refreshed!'));
    });
    return true;
  }

  if (e.target.closest('#btn-admin-metrics-copy-summary')) {
    const fmtFilter = state.adminMetricsFormat || 'all';
    const sortBy = state.adminMetricsSort || 'wr';
    const agg = aggregateCommunityMetrics(metricsState.docs, { formatFilter: fmtFilter, sortBy });
    const text = buildCommunityPromoSummaryText(agg, { formatFilter: fmtFilter });
    copyMetricsTextToClipboard(text).then(ok => {
      showToast(ok
        ? tr('Resumo de divulgação copiado para a área de transferência!', 'Promo summary copied to clipboard!')
        : tr('Não foi possível copiar automaticamente. Use Exportar CSV ou JSON.', 'Could not copy automatically. Use Export CSV or JSON.'),
      ok ? 'success' : 'error');
    });
    return true;
  }

  if (e.target.closest('#btn-admin-metrics-export-csv')) {
    const fmtFilter = state.adminMetricsFormat || 'all';
    const sortBy = state.adminMetricsSort || 'wr';
    const agg = aggregateCommunityMetrics(metricsState.docs, { formatFilter: fmtFilter, sortBy });
    const csv = buildCommunityDecksCsv(agg);
    const dateStamp = new Date().toISOString().slice(0, 10);
    const fmtSuffix = fmtFilter && fmtFilter !== 'all' ? `-${fmtFilter}` : '';
    downloadMetricsFile(`bilio-metricas-decks${fmtSuffix}-${dateStamp}.csv`, csv, 'text/csv;charset=utf-8;');
    showToast(tr(`CSV exportado com ${agg.deckEntries.length} deck(s) e donos!`, `CSV exported with ${agg.deckEntries.length} deck(s) & owners!`));
    return true;
  }

  if (e.target.closest('#btn-admin-metrics-export-json')) {
    const fmtFilter = state.adminMetricsFormat || 'all';
    const sortBy = state.adminMetricsSort || 'wr';
    const agg = aggregateCommunityMetrics(metricsState.docs, { formatFilter: fmtFilter, sortBy });
    const json = buildCommunityMetricsJson(agg, { formatFilter: fmtFilter });
    const dateStamp = new Date().toISOString().slice(0, 10);
    const fmtSuffix = fmtFilter && fmtFilter !== 'all' ? `-${fmtFilter}` : '';
    downloadMetricsFile(`bilio-metricas${fmtSuffix}-${dateStamp}.json`, json, 'application/json;charset=utf-8;');
    showToast(tr('Relatório completo de métricas (.json) baixado!', 'Full metrics report (.json) downloaded!'));
    return true;
  }

  const metricsViewBtn = e.target.closest('[data-metrics-view]');
  if (metricsViewBtn) {
    state.adminMetricsView = metricsViewBtn.dataset.metricsView === 'commanders' ? 'commanders' : 'decks';
    if (state.adminMetricsView === 'decks' && state.adminMetricsSort === 'decks') {
      state.adminMetricsSort = 'wr';
    }
    renderDataHubModal();
    return true;
  }

  const metricsFmtBtn = e.target.closest('[data-metrics-fmt]');
  if (metricsFmtBtn) {
    state.adminMetricsFormat = metricsFmtBtn.dataset.metricsFmt || 'all';
    renderDataHubModal();
    return true;
  }

  const metricsSortBtn = e.target.closest('[data-metrics-sort]');
  if (metricsSortBtn) {
    state.adminMetricsSort = metricsSortBtn.dataset.metricsSort || 'decks';
    renderDataHubModal();
    return true;
  }

  const fbFilterBtn = e.target.closest('[data-hub-fb-filter]');
  if (fbFilterBtn) {
    state.dataHubFeedbackFilter = fbFilterBtn.dataset.hubFbFilter || 'open';
    hubConfirmDeleteFbId = null;
    renderDataHubModal();
    return true;
  }

  const fbStatusBtn = e.target.closest('[data-hub-fb-status]');
  if (fbStatusBtn) {
    const id = fbStatusBtn.dataset.hubFbStatus;
    const next = fbStatusBtn.dataset.hubFbNext || 'resolved';
    setFeedbackStatusInCloud(id, next).then(res => {
      if (res.ok) {
        showToast(next === 'resolved'
          ? tr('Feedback marcado como resolvido!', 'Feedback marked as resolved!')
          : tr('Feedback reaberto!', 'Feedback reopened!'));
      } else {
        showToast(tr('Não foi possível atualizar o status.', 'Could not update status.'), 'error');
      }
    });
    return true;
  }

  const fbDelAsk = e.target.closest('[data-hub-fb-delete-ask]');
  if (fbDelAsk) {
    hubConfirmDeleteFbId = fbDelAsk.dataset.hubFbDeleteAsk;
    renderDataHubModal();
    return true;
  }

  const fbDelConfirm = e.target.closest('[data-hub-fb-delete-confirm]');
  if (fbDelConfirm) {
    const id = fbDelConfirm.dataset.hubFbDeleteConfirm;
    hubConfirmDeleteFbId = null;
    deleteFeedbackInCloud(id).then(res => {
      if (res.ok) {
        showToast(tr('Feedback excluído.', 'Feedback deleted.'));
      } else {
        showToast(tr('Não foi possível excluir o feedback.', 'Could not delete feedback.'), 'error');
      }
    });
    return true;
  }

  if (e.target.closest('#btn-google-signin')) {
    signInWithGoogle().then(res => {
      if (res.ok && !res.redirected) {
        showToast(tr('Conectado com Google! Sincronizando seus dados...', 'Signed in with Google! Syncing your data...'));
      } else if (!res.ok && res.reason !== 'cancelled') {
        showToast(tr('Não foi possível entrar com o Google. Verifique os domínios autorizados no Firebase.', 'Google Sign-In failed. Check authorized domains in Firebase.'), 'error');
      }
    });
    return true;
  }

  if (e.target.closest('#btn-google-signout')) {
    signOutFromCloud().then(res => {
      if (res.ok) {
        renderDataHubModal();
        showToast(tr('Conta Google desconectada. Seus dados continuam salvos localmente.', 'Signed out of Google. Your data stays saved locally.'));
      }
    });
    return true;
  }

  if (e.target.closest('#btn-cloud-sync-now')) {
    pushHubToCloud({ immediate: true }).then(ok => {
      showToast(ok
        ? tr('Dados sincronizados na nuvem!', 'Data synced to cloud!')
        : tr('Falha ao sincronizar agora. Tente novamente.', 'Sync failed. Please try again.'), ok ? 'info' : 'error');
    });
    return true;
  }

  if (e.target.closest('#btn-close-data-hub') || e.target.id === 'data-hub-backdrop') {
    state.dataHubOpen = false;
    state.resetConfirmStep = 0;
    renderDataHubModal();
    return true;
  }

  if (e.target.closest('#btn-export-backup-json')) {
    const payload = exportBackupJson();
    renderDataHubModal();
    showToast(tr(`Backup exportado com ${payload.matches.length} partidas!`, `Backup exported with ${payload.matches.length} matches!`));
    return true;
  }

  if (e.target.closest('#btn-import-backup-json')) {
    document.getElementById('input-import-backup-json')?.click();
    return true;
  }

  if (e.target.closest('#btn-load-demo-matches')) {
    const count = loadDemoMatches();
    state.dataHubOpen = false;
    state.resetConfirmStep = 0;
    state.tab = 'overview';
    onDataChange();
    showToast(tr(`Modo Exemplo ativado (${count} partidas fictícias carregadas)!`, `Demo Mode active (${count} sample matches loaded)!`));
    return true;
  }

  if (e.target.closest('#btn-clear-demo-matches')) {
    clearDemoMatches();
    state.dataHubOpen = false;
    state.resetConfirmStep = 0;
    onDataChange();
    showToast(tr('Dados de exemplo removidos — pronto para seus jogos!', 'Sample data cleared — ready for your matches!'));
    return true;
  }

  if (e.target.closest('#btn-link-backup-file')) {
    linkLocalBackupFile().then(res => {
      if (res.ok) {
        renderDataHubModal();
        showToast(tr(`Auto-save ativado em "${res.name}"!`, `Auto-save active on "${res.name}"!`));
      } else if (res.reason !== 'cancelled') {
        showToast(tr('Não foi possível vincular o arquivo local.', 'Could not link local file.'), 'error');
      }
    });
    return true;
  }

  if (e.target.closest('#btn-unlink-backup-file')) {
    unlinkLocalBackupFile();
    renderDataHubModal();
    showToast(tr('Arquivo local desvinculado.', 'Local file unlinked.'));
    return true;
  }

  if (e.target.closest('#btn-reset-step-1')) {
    state.resetConfirmStep = 1;
    renderDataHubModal();
    return true;
  }

  if (e.target.closest('#btn-reset-step-2')) {
    state.resetConfirmStep = 2;
    renderDataHubModal();
    return true;
  }

  if (e.target.closest('#btn-cancel-reset-hub')) {
    state.resetConfirmStep = 0;
    renderDataHubModal();
    return true;
  }

  if (e.target.closest('#btn-reset-confirm-final')) {
    factoryResetAllData();
    state.resetConfirmStep = 0;
    state.dataHubOpen = false;
    onDataChange();
    showToast(tr('Reset concluído: todos os dados foram zerados.', 'Reset complete: all data has been wiped.'));
    return true;
  }

  return false;
}

export function handleDataHubInput(e) {
  if (e.target.id === 'admin-metrics-search') {
    const pos = e.target.selectionStart;
    state.adminMetricsSearch = e.target.value;
    renderDataHubModal();
    const el = document.getElementById('admin-metrics-search');
    if (el) {
      el.focus();
      if (typeof pos === 'number' && el.setSelectionRange) el.setSelectionRange(pos, pos);
    }
    return true;
  }
  return false;
}

export function handleDataHubChange(e, { onDataChange }) {
  if (e.target.id !== 'input-import-backup-json') return false;
  const file = e.target.files && e.target.files[0];
  if (!file) return true;
  const reader = new FileReader();
  reader.onload = () => {
    const res = importBackupJsonText(String(reader.result || ''));
    if (res.ok) {
      state.dataHubOpen = false;
      state.resetConfirmStep = 0;
      onDataChange();
      showToast(tr(`Backup restaurado: ${res.count} partidas carregadas!`, `Backup restored: ${res.count} matches loaded!`));
    } else {
      showToast(tr('Arquivo .json inválido. Use um backup exportado por este tracker.', 'Invalid .json file. Please select a backup exported from this tracker.'), 'error');
    }
  };
  reader.readAsText(file, 'utf-8');
  e.target.value = '';
  return true;
}
