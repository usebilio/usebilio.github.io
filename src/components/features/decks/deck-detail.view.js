import { state, getActiveFormat } from '../../../lib/state/store.js';
import { isEn, tr, resLabelOf, resCodeDisp, fmtRecord, oppDisplayStr } from '../../../services/i18n.service.js';
import { canAccessProFeatures } from '../../../services/cloud/firebase.service.js';
import { ICONS, ICON_CATALOG, PALETTE_OPTIONS } from '../../../lib/constants/icons.js';
import { MANA_ORDER, MANA_DEFS } from '../../../lib/constants/mana-identity.data.js';
import {
  isFavDeck,
  deckStyles,
  deckMeta,
  isRegisteredDeck,
  getRegisteredDecks,
  getDeckCommanderInfo,
  deckDisplayName,
  getDeckColorIdentity,
  getColorComboLabel,
  getDeckFolders,
  getDeckFolder,
  deckAccent
} from '../../../lib/decks/deck-style.service.js';
import { getAllMatches } from '../../../lib/data/matches.repository.js';
import { getSavedDeckAnalysis } from '../../../lib/deck-analysis/deck-analysis-meta.js';
import { getSavedDecklistText, getDeckCardsCacheEntry } from '../../../services/decklist-storage.service.js';
import { getDeckPublicInfo } from '../../../services/cloud/public-decks.cloud.js';
import { parseDecklistText } from '../../../lib/deck-analysis/decklist-parser.js';
import { calcStats, calcTurnStats, calcConcessionStats, groupPlayers } from '../../../lib/stats/stats.utils.js';
import { esc, fmtPct, fmtTurns, wrClass, fmtDateDisp, matchDateLabel, scryfallCardUrl } from '../../../lib/utils/formatters.js';
import { renderManaIdentityHtml } from '../../ui/mana-identity.view.js';
import { getDeckBadges, renderBadgesHtml } from '../../ui/badges.view.js';
import { renderDeckPowerCard, renderDeckBracketPill } from '../../ui/deck-power-card.view.js';
import { renderDeckTrajectoryChart } from './deck-trajectory.view.js';
import { ddIcon } from './deck-detail-modals.view.js';
import { ddRenderDecklistTab } from './deck-detail-cards.view.js';
import { ddRenderAnalysisTab } from './deck-detail-analysis.view.js';

export function renderDeckDetailPage(activeDeckObj) {
  const activeFmt = getActiveFormat();
  const deckKey = activeDeckObj.deck;
  const dm = activeDeckObj.matches || [];
  const ds = calcStats(dm);
  const acc = deckAccent(activeDeckObj);
  const activeBadges = getDeckBadges(activeDeckObj, { honorable: activeDeckObj.games > 0 && activeDeckObj.games < 5 });
  const dPlayers = groupPlayers(dm).sort((a, b) => b.games - a.games).slice(0, 8);
  const dPods = [
    { label: '1v1', list: dm.filter(x => x.pod === 2) },
    { label: '3P', list: dm.filter(x => x.pod === 3) },
    { label: '4+P', list: dm.filter(x => x.pod >= 4) }
  ];
  const customStyle = deckStyles[deckKey] || {};
  const dMeta = deckMeta[deckKey] || {};
  const cmdInfo = getDeckCommanderInfo(deckKey);
  const deckColors = getDeckColorIdentity(deckKey);
  const colorCombo = getColorComboLabel(deckColors);
  const currentFolder = getDeckFolder(deckKey);
  const allFolders = getDeckFolders();
  const publicInfo = getDeckPublicInfo(deckKey);
  const cmdDraft = (state.showDeckCmdEditor && state.cmdDraft && state.cmdDraft.deck === deckKey)
    ? state.cmdDraft
    : { deck: deckKey, partner: cmdInfo.partner, cmd1: cmdInfo.cmd1, cmd2: cmdInfo.cmd2, colors: deckColors.slice() };
  const deckTrajHtml = dm.length ? renderDeckTrajectoryChart(dm, dMeta, acc) : '';
  const dt = calcTurnStats(dm);
  const dc = calcConcessionStats(dm);
  const canDeleteUnused = activeDeckObj.games === 0 && isRegisteredDeck(deckKey, state.format);
  const cleanDisplayName = deckDisplayName(deckKey).replace(/\s*\((?:emprestado|borrowed)\)/i, '');

  // Candidate target decks for "Mesclar / Mover jogos" (all other decks in this format)
  const mergeTargetSet = new Set();
  getRegisteredDecks(state.format).forEach(dk => {
    const c = String(dk || '').trim();
    if (c && c !== deckKey) mergeTargetSet.add(c);
  });
  getAllMatches().forEach(m => {
    if (!m || m.isDemo) return;
    if ((m.format || 'commander') !== state.format) return;
    const c = String(m.deck || '').trim();
    if (c && c !== deckKey) mergeTargetSet.add(c);
  });
  const mergeTargets = Array.from(mergeTargetSet).sort((a, b) =>
    deckDisplayName(a).localeCompare(deckDisplayName(b), isEn() ? 'en' : 'pt-BR', { sensitivity: 'base' })
  );
  const canMergeOrMove = activeDeckObj.games > 0 && (mergeTargets.length > 0 || !activeDeckObj.borrowed);

  const isPro = canAccessProFeatures();
  let subTab = state.deckDetailTab || 'summary';
  if (subTab === 'analysis' && !isPro) subTab = 'summary';

  const savedTxt = getSavedDecklistText(deckKey);
  const deckCache = savedTxt ? getDeckCardsCacheEntry(deckKey) : null;
  const parsedEntries = savedTxt ? parseDecklistText(savedTxt) : [];
  const parsedMainCount = parsedEntries
    .filter(e => !e.isWishlist && !e.isSideboard)
    .reduce((a, b) => a + b.qty, 0);
  const cacheNotFoundCount = (deckCache && !deckCache.loading && Array.isArray(deckCache.notFound)) ? deckCache.notFound.length : 0;
  const resolvedMainCount = (deckCache && !deckCache.loading && Array.isArray(deckCache.cards) && deckCache.cards.length)
    ? deckCache.cards.filter(c => !c.isWishlist && !c.isSideboard).reduce((a, b) => a + (Number(b.qty) || 1), 0)
    : parsedMainCount;
  const savedCardCount = resolvedMainCount;
  const savedAnalysis = isPro ? getSavedDeckAnalysis(deckKey) : null;

  return `
    <div id="deck-xray" class="space-y-4">
      <!-- Top Dedicated Deck Header -->
      <section class="nb-folder">
        <div class="nb-folder-tab" style="background:${acc.color}"></div>
        <div class="nb-folder-body p-4 sm:p-5 space-y-4">
          <!-- Back bar + clean 1-2-3 actions + overflow menu -->
          <div class="flex items-center justify-between gap-2 flex-wrap pb-3 border-b-2 border-[#DCCBAE]">
            <button type="button" data-close-deck-detail="1" class="nb-btn px-3 py-1.5 text-xs inline-flex items-center gap-1.5">
              ${ddIcon('back', 14)}
              <span>${esc(tr('Voltar para Decks', 'Back to Decks'))}</span>
            </button>
            <div class="flex items-center gap-1.5 flex-wrap relative">
              <button type="button" data-report-with-deck="${esc(deckKey)}" class="nb-btn nb-btn-yellow px-3 py-1.5 text-xs">
                ${esc(tr('+ Registrar partida', '+ Log match'))}
              </button>
              <button type="button" data-dl-share-deck="${esc(deckKey)}"
                data-tip="${esc(tr('Gerar Card visual (PNG + QR Code) ou compartilhar decklist por link/.txt', 'Generate visual Deck Card (PNG + QR Code) or share decklist via link/.txt'))}"
                class="nb-btn nb-btn-green px-2.5 py-1.5 text-xs inline-flex items-center gap-1">
                <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.3" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="18" cy="5" r="3"/><circle cx="6" cy="12" r="3"/><circle cx="18" cy="19" r="3"/><line x1="8.59" y1="13.51" x2="15.42" y2="17.49"/><line x1="15.41" y1="6.51" x2="8.59" y2="10.49"/></svg>
                <span>${esc(tr('Compartilhar', 'Share'))}</span>
              </button>
              <button type="button" data-open-deck-guide="1"
                data-tip="${esc(tr('Abrir guia rápido de como montar e usar decks', 'Open quick guide on building and using decks'))}"
                aria-label="${esc(tr('Guia de ajuda', 'Help guide'))}"
                class="nb-btn px-2.5 py-1.5 text-xs inline-flex items-center justify-center">
                <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="10"/><path d="M9.09 9a3 3 0 0 1 5.83 1c0 2-3 3-3 3"/><line x1="12" y1="17" x2="12.01" y2="17"/></svg>
              </button>
              <div class="relative" data-deck-header-menu-box="1">
                <button type="button" data-toggle-deck-header-menu="1"
                  aria-expanded="${state.deckHeaderMenuOpen ? 'true' : 'false'}"
                  aria-label="${esc(tr('Mais ações do deck', 'More deck actions'))}"
                  class="nb-btn ${state.deckHeaderMenuOpen ? 'nb-btn-black' : ''} px-2.5 py-1.5 text-xs inline-flex items-center gap-1">
                  <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="1.3"/><circle cx="19" cy="12" r="1.3"/><circle cx="5" cy="12" r="1.3"/></svg>
                </button>
                ${state.deckHeaderMenuOpen ? `
                  <div class="absolute right-0 top-full mt-1.5 z-40 w-60 rounded-xl bg-[#FCF8F0] border-2 border-[#4E3626] shadow-[4px_4px_0_#4E3626] p-2 space-y-1">
                    <button type="button" data-toggle-fav="${esc(deckKey)}"
                      class="w-full text-left px-2.5 py-1.5 rounded-lg hover:bg-[#F1D27A]/60 text-xs font-extrabold flex items-center justify-between gap-2 cursor-pointer">
                      <span>${esc(isFavDeck(deckKey) ? tr('Remover dos favoritos', 'Remove favorite') : tr('Favoritar deck', 'Favorite deck'))}</span>
                      <span>${isFavDeck(deckKey) ? '★' : '☆'}</span>
                    </button>
                    <button type="button" data-toggle-deck-rename="1"
                      class="w-full text-left px-2.5 py-1.5 rounded-lg hover:bg-[#F1D27A]/60 text-xs font-extrabold cursor-pointer">
                      ${esc(tr('Renomear / apelido do deck', 'Rename / nickname deck'))}
                    </button>
                    <button type="button" data-toggle-customizer="1"
                      class="w-full text-left px-2.5 py-1.5 rounded-lg hover:bg-[#F1D27A]/60 text-xs font-extrabold cursor-pointer">
                      ${esc(tr('Personalizar ícone e cor', 'Customize icon & color'))}
                    </button>
                    <div class="px-2.5 py-1.5 space-y-1 border-t border-b border-[#DCCBAE] my-1">
                      <label class="block text-[10px] font-black uppercase tracking-wider text-muted">${esc(tr('Pasta do deck', 'Deck folder'))}</label>
                      <select data-set-deck-folder="${esc(deckKey)}" aria-label="${esc(tr('Pasta do deck', 'Deck folder'))}"
                        class="w-full px-2 py-1 text-xs font-extrabold rounded-md bg-[#F3ECE0] border border-[#4E3626] cursor-pointer">
                        <option value="" ${!currentFolder ? 'selected' : ''}>${esc(tr('Sem pasta', 'No folder'))}</option>
                        ${allFolders.map(f => `<option value="${esc(f)}" ${currentFolder.toLowerCase() === f.toLowerCase() ? 'selected' : ''}>${esc(f)}</option>`).join('')}
                        <option value="__create_new__">${esc(tr('+ Criar nova pasta...', '+ Create new folder...'))}</option>
                      </select>
                    </div>
                    ${activeDeckObj.games > 0 ? `
                      <button type="button" data-filter-deck="${esc(deckKey)}"
                        class="w-full text-left px-2.5 py-1.5 rounded-lg hover:bg-[#F1D27A]/60 text-xs font-extrabold cursor-pointer">
                        ${esc(tr('Filtrar painel por este deck', 'Filter dashboard to this deck'))}
                      </button>
                    ` : ''}
                    ${canMergeOrMove ? `
                      <button type="button" data-toggle-deck-merge="1"
                        class="w-full text-left px-2.5 py-1.5 rounded-lg hover:bg-[#F1D27A]/60 text-xs font-extrabold cursor-pointer">
                        ${esc(tr('Mesclar / Mover partidas', 'Merge / Move matches'))}
                      </button>
                    ` : ''}
                    ${canDeleteUnused ? `
                      <button type="button" data-remove-registered-deck="${esc(deckKey)}"
                        class="w-full text-left px-2.5 py-1.5 rounded-lg hover:bg-[#F6DFD7] text-[#D7653A] text-xs font-black cursor-pointer border-t border-[#DCCBAE] mt-1 pt-2">
                        ${esc(tr('Remover deck da garagem', 'Remove deck from garage'))}
                      </button>
                    ` : ''}
                  </div>
                ` : ''}
              </div>
            </div>
          </div>

          <!-- Deck Identity + KPI Strip -->
          <div class="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
            <div class="flex items-start gap-3 min-w-0">
              <button type="button" data-toggle-customizer="1"
                data-tip="${esc(tr('Personalizar ícone e cor da pasta deste deck.', 'Customize folder icon and color.'))}"
                class="nb-icon-box !w-12 !h-12 cursor-pointer hover:scale-105 transition-transform shadow-[2px_2px_0_#4E3626]"
                style="background:${acc.color}; color:${acc.ink || '#4E3626'}">
                ${acc.icon}
              </button>
              <div class="min-w-0 space-y-1">
                <div class="flex items-center gap-2 flex-wrap">
                  <h2 class="text-xl sm:text-2xl font-black leading-tight break-words">${esc(deckDisplayName(deckKey))}</h2>
                  ${isFavDeck(deckKey) ? `<span class="text-sm font-black text-[#E2A64B]" title="${esc(tr('Favorito', 'Favorite'))}">★</span>` : ''}
                  ${renderDeckBracketPill(deckKey)}
                  ${currentFolder ? `<span class="inline-flex items-center gap-1 px-2 py-0.5 rounded text-[10px] font-black bg-[#F3ECE0] border border-[#4E3626]/60">${esc(currentFolder)}</span>` : ''}
                  ${publicInfo.isPublic ? `
                    <button type="button" data-dl-share-deck="${esc(deckKey)}"
                      data-tip="${esc(tr('Página pública ativa! Clique para copiar o link curto ou gerenciar.', 'Public page active! Click to copy the short link or manage.'))}"
                      class="inline-flex items-center gap-1 px-2 py-0.5 rounded text-[10px] badge-win cursor-pointer hover:opacity-90">
                      <svg width="10" height="10" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="10"/><line x1="2" y1="12" x2="22" y2="12"/><path d="M12 2a15.3 15.3 0 0 1 4 10 15.3 15.3 0 0 1-4 10 15.3 15.3 0 0 1-4-10 15.3 15.3 0 0 1 4-10z"/></svg>
                      <span>${esc(tr('Público', 'Public'))}</span>
                    </button>
                  ` : ''}
                </div>
                <div class="flex items-center gap-2 flex-wrap text-xs">
                  ${deckColors.length ? `<span class="inline-flex items-center gap-1">${renderManaIdentityHtml(deckColors)}${colorCombo ? `<span class="font-bold text-muted">${esc(colorCombo)}</span>` : ''}</span>` : ''}
                  ${activeBadges.length ? `<span class="inline-flex items-center gap-1 flex-wrap">${renderBadgesHtml(activeBadges)}</span>` : ''}
                </div>
              </div>
            </div>

            <div class="grid grid-cols-3 gap-2 text-center shrink-0 lg:min-w-[290px]">
              <div class="nb-subtle px-3 py-2">
                <div class="text-[11px] font-bold text-muted">${esc(tr('Taxa de Vitória', 'Win Rate'))}</div>
                <div class="text-lg font-black tabular-nums ${ds.total ? wrClass(ds.wr) : 'text-muted'}">${ds.total ? fmtPct(ds.wr) : '—'}</div>
              </div>
              <div class="nb-subtle px-3 py-2">
                <div class="text-[11px] font-bold text-muted">${esc(tr('Placar', 'Record'))}</div>
                <div class="text-lg font-black tabular-nums">${ds.total ? `${ds.w}–${ds.l}${ds.d ? `–${ds.d}` : ''}` : '0–0'}</div>
              </div>
              <div class="nb-subtle px-3 py-2">
                <div class="text-[11px] font-bold text-muted">Streak</div>
                <div class="text-lg font-black tabular-nums">${ds.total ? `${ds.bestWin}${resCodeDisp('V')}` : '—'}</div>
              </div>
            </div>
          </div>

          ${state.showDeckRenameEditor ? `
            <div class="nb-subtle p-3 space-y-2 max-w-md">
              <label for="deck-rename-input" class="block text-xs font-extrabold">${tr('Nome / Apelido do Deck', 'Deck Name / Nickname')}</label>
              <input id="deck-rename-input" type="text" value="${esc(dMeta.customName || cleanDisplayName)}"
                placeholder="${esc(tr('Ex.: Vampiros do Caos, Storm da Zada...', 'e.g. Chaos Vampires, Zada Storm...'))}"
                class="w-full px-2.5 py-1.5 text-xs" />
              <div class="flex items-center justify-between gap-2 flex-wrap">
                ${dMeta.customName ? `<button type="button" data-reset-deck-rename="${esc(deckKey)}" class="text-xs font-extrabold underline cursor-pointer">${tr('Usar nome padrão', 'Use default name')}</button>` : '<span></span>'}
                <div class="flex items-center gap-1.5">
                  <button type="button" data-toggle-deck-rename="1" class="nb-btn px-2.5 py-1 text-xs">${tr('Cancelar', 'Cancel')}</button>
                  <button type="button" data-save-deck-rename="${esc(deckKey)}" class="nb-btn nb-btn-yellow px-3 py-1 text-xs">${tr('Salvar nome', 'Save name')}</button>
                </div>
              </div>
            </div>
          ` : ''}

          ${state.showDeckMergePanel && canMergeOrMove ? `
            <div id="deck-merge-panel" class="nb-subtle p-3.5 space-y-2.5 max-w-xl" style="border-color: var(--accent-ink, #4E3626);">
              <div class="flex items-start justify-between gap-2">
                <div class="space-y-0.5">
                  <div class="text-xs font-black uppercase tracking-wider flex items-center gap-1.5">
                    <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M16 3h5v5"/><path d="M4 20L21 3"/><path d="M21 16v5h-5"/><path d="M15 15l6 6"/><path d="M4 4l5 5"/></svg>
                    <span>${esc(tr('Mesclar / Mover partidas deste deck', 'Merge / Move matches from this deck'))}</span>
                  </div>
                  <p class="text-[11px] font-semibold text-muted leading-snug">
                    ${esc(tr(
                      `Todas as ${activeDeckObj.games} partida(s) de "${deckDisplayName(deckKey)}" serão transferidas para o deck escolhido abaixo e este registro duplicado será removido da sua garagem.`,
                      `All ${activeDeckObj.games} match(es) from "${deckDisplayName(deckKey)}" will be transferred to the deck selected below and this duplicate entry will be removed from your shelf.`
                    ))}
                  </p>
                </div>
                <button type="button" data-toggle-deck-merge="1" class="nb-btn px-2 py-0.5 text-[11px] shrink-0" aria-label="${esc(tr('Fechar', 'Close'))}">✕</button>
              </div>
              <div class="space-y-1.5">
                <label for="deck-merge-target-select" class="block text-[11px] font-extrabold">
                  ${esc(tr('Mover partidas para:', 'Move matches to:'))}
                </label>
                <select id="deck-merge-target-select" class="w-full px-2.5 py-2 text-xs font-bold">
                  <option value="">${esc(tr('Selecione o deck de destino...', 'Select target deck...'))}</option>
                  ${mergeTargets.map(dk => {
                    const disp = deckDisplayName(dk);
                    const label = disp.toLowerCase() !== dk.toLowerCase() ? `${disp} (${dk})` : disp;
                    return `<option value="${esc(dk)}" ${state.deckMergeTarget === dk ? 'selected' : ''}>${esc(label)}</option>`;
                  }).join('')}
                  ${!activeDeckObj.borrowed ? `
                    <option value="__mark_borrowed__" ${state.deckMergeTarget === '__mark_borrowed__' ? 'selected' : ''}>
                      ${esc(tr(`Marcar como emprestado: ${cleanDisplayName} (emprestado)`, `Mark as borrowed: ${cleanDisplayName} (borrowed)`))}
                    </option>
                  ` : ''}
                </select>
              </div>
              <div class="flex items-center justify-end gap-2 pt-1">
                <button type="button" data-toggle-deck-merge="1" class="nb-btn px-3 py-1.5 text-xs">${esc(tr('Cancelar', 'Cancel'))}</button>
                <button type="button" id="btn-confirm-deck-merge" data-merge-source="${esc(deckKey)}" class="nb-btn nb-btn-yellow px-3.5 py-1.5 text-xs font-black">
                  ${esc(tr('Confirmar e mover partidas →', 'Confirm & move matches →'))}
                </button>
              </div>
            </div>
          ` : ''}

          <!-- 3 Clean Sub-Tabs Inside Deck Page -->
          <div class="flex items-center gap-2 flex-wrap pt-2 border-t-2 border-[#DCCBAE]" role="tablist">
            <button type="button" role="tab" aria-selected="${subTab === 'summary' ? 'true' : 'false'}"
              data-deck-subtab="summary"
              class="nb-btn px-3.5 py-2 text-xs inline-flex items-center gap-1.5 ${subTab === 'summary' ? 'nb-btn-yellow' : ''}">
              ${ddIcon('chart', 14)}
              <span>${esc(tr('Resumo', 'Summary'))}</span>
            </button>
            <button type="button" role="tab" aria-selected="${subTab === 'decklist' ? 'true' : 'false'}"
              data-deck-subtab="decklist"
              class="nb-btn px-3.5 py-2 text-xs inline-flex items-center gap-1.5 ${subTab === 'decklist' ? 'nb-btn-yellow' : ''}">
              ${ddIcon('layers', 14)}
              <span>${esc(tr('Decklist & Cartas', 'Decklist & Cards'))}</span>
              ${savedCardCount ? `<span class="px-1.5 py-0.2 rounded text-[10px] font-black badge-neutral tabular-nums">${savedCardCount}</span>` : ''}
              ${cacheNotFoundCount > 0 ? `<span class="px-1.5 py-0.2 rounded text-[10px] font-black badge-loss tabular-nums" data-tip="${esc(tr(`${cacheNotFoundCount} carta(s) da lista não encontrada(s) no Scryfall`, `${cacheNotFoundCount} card(s) from decklist not found on Scryfall`))}">! ${cacheNotFoundCount}</span>` : ''}
            </button>
            ${isPro ? `
              <button type="button" role="tab" aria-selected="${subTab === 'analysis' ? 'true' : 'false'}"
                data-deck-subtab="analysis"
                class="nb-btn px-3.5 py-2 text-xs inline-flex items-center gap-1.5 ${subTab === 'analysis' ? 'nb-btn-yellow' : ''}">
                ${ddIcon('compass', 14)}
                <span>${esc(tr('Análise & Goldfish', 'Analysis & Goldfish'))}</span>
              </button>
            ` : ''}
            <button type="button" data-deck-quick-edit-list="${esc(deckKey)}"
              data-tip="${esc(tr('Abrir editor para colar ou editar sua decklist em texto', 'Open editor to paste or edit your decklist text'))}"
              class="nb-btn px-4 py-2 text-xs font-black inline-flex items-center gap-1.5 sm:ml-auto"
              style="background:#D7653A;color:#FCF8F0;border-color:#4E3626;">
              <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7"/><path d="M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z"/></svg>
              <span>${esc(state.showDeckXrayAnalyzer && subTab === 'decklist' ? tr('Fechar Edição', 'Close Editor') : tr('Editar Deck', 'Edit Deck'))}</span>
            </button>
          </div>
        </div>
      </section>

      <!-- SUB-TAB BODY -->
      ${subTab === 'decklist' ? ddRenderDecklistTab(deckKey) : ''}
      ${subTab === 'analysis' ? ddRenderAnalysisTab(deckKey) : ''}

      ${subTab === 'summary' ? `
        <div class="grid grid-cols-1 lg:grid-cols-12 gap-4 items-start">
          <!-- Left Main Stats Column -->
          <div class="lg:col-span-7 space-y-4">
            ${dm.length ? `
              ${deckTrajHtml ? `<div class="nb-card p-4">${deckTrajHtml}</div>` : ''}

              <div class="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div class="nb-card p-4 space-y-2">
                  <div class="text-xs font-extrabold">${tr('Por Tamanho de Mesa', 'By Pod Size')}</div>
                  <div class="grid grid-cols-3 gap-2">
                    ${dPods.map(p => {
                      const pw = p.list.filter(x => x.res === 'V').length;
                      const pwr = p.list.length ? pw / p.list.length : null;
                      return `
                        <div class="nb-subtle px-2.5 py-2 text-xs text-center">
                          <div class="font-bold text-muted">${p.label}</div>
                          <div class="font-black text-base tabular-nums mt-0.5 ${pwr !== null ? wrClass(pwr) : ''}">${pwr !== null ? fmtPct(pwr, 0) : '—'}</div>
                          <div class="text-muted font-semibold tabular-nums text-[11px]">${p.list.length ? `${pw}${resCodeDisp('V')}/${p.list.length}${tr('j', 'g')}` : `0${tr('j', 'g')}`}</div>
                        </div>
                      `;
                    }).join('')}
                  </div>
                </div>

                <div class="nb-card p-4 space-y-2">
                  <div class="text-xs font-extrabold">${tr('Ritmo do Deck (Turnos)', 'Deck Pace (Turns)')}</div>
                  ${!dt.count
                    ? `<div class="nb-subtle px-3 py-3 text-xs text-muted font-medium">${tr('Sem registro de turnos ainda neste deck.', 'No turn counts recorded yet.')}</div>`
                    : `
                      <div class="grid grid-cols-3 gap-2 text-center">
                        <div class="nb-subtle px-2 py-2 text-xs">
                          <div class="font-bold text-muted">${tr('Média', 'Avg')}</div>
                          <div class="font-black text-base tabular-nums mt-0.5">${fmtTurns(dt.avg)}</div>
                          <div class="text-muted font-semibold tabular-nums text-[11px]">${dt.count}${tr('j', 'g')}</div>
                        </div>
                        <div class="nb-subtle px-2 py-2 text-xs">
                          <div class="font-bold text-muted">${tr('Vitórias', 'Wins')}</div>
                          <div class="font-black text-base tabular-nums mt-0.5 ${dt.avgWin !== null ? 'wr-high' : ''}">${fmtTurns(dt.avgWin)}</div>
                          <div class="text-muted font-semibold tabular-nums text-[11px]">${dt.winCount}${resCodeDisp('V')}</div>
                        </div>
                        <div class="nb-subtle px-2 py-2 text-xs">
                          <div class="font-bold text-muted">${tr('Derrotas', 'Losses')}</div>
                          <div class="font-black text-base tabular-nums mt-0.5 ${dt.avgLoss !== null ? 'wr-low' : ''}">${fmtTurns(dt.avgLoss)}</div>
                          <div class="text-muted font-semibold tabular-nums text-[11px]">${dt.lossCount}${resCodeDisp('D')}</div>
                        </div>
                      </div>
                    `}
                </div>
              </div>

              <div class="nb-card p-4 space-y-2.5">
                <div class="flex items-center justify-between gap-2 flex-wrap">
                  <div class="text-xs font-extrabold inline-flex items-center gap-1.5">
                    <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="#D7653A" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 3.5v17"/><path d="M5 4.5h11.5l-2.4 4.2 2.4 4.3H5"/></svg>
                    <span>${esc(tr('Pressão & Concessões', 'Pressure & Concessions'))}</span>
                  </div>
                  <span class="text-[11px] font-bold text-muted tabular-nums">
                    ${dc.oppConcedeEvents > 0
                      ? esc(tr(`${dc.oppConcedeEvents} concessão(ões) de oponentes`, `${dc.oppConcedeEvents} opponent concession(s)`))
                      : esc(tr('Sem concessões registradas ainda', 'No concessions logged yet'))}
                  </span>
                </div>
                <div class="grid grid-cols-3 gap-2 text-center">
                  <div class="nb-subtle px-2 py-2 text-xs">
                    <div class="font-bold text-muted">${esc(tr('Vitórias K.O.', 'K.O. Wins'))}</div>
                    <div class="font-black text-base tabular-nums mt-0.5 wr-high">${dc.winsByKo}</div>
                    <div class="text-muted font-semibold tabular-nums text-[11px]">${dc.totalWins ? fmtPct(dc.winsByKo / dc.totalWins, 0) : '—'}</div>
                  </div>
                  <div class="nb-subtle px-2 py-2 text-xs">
                    <div class="font-bold text-muted">${esc(tr('Vit. c/ Concessão', 'Concede Wins'))}</div>
                    <div class="font-black text-base tabular-nums mt-0.5 ${dc.winsWithConcede > 0 ? 'text-[#D7653A]' : 'text-muted'}">${dc.winsWithConcede}</div>
                    <div class="text-muted font-semibold tabular-nums text-[11px]">${dc.totalWins ? fmtPct(dc.winsConcedeRate, 0) : '—'}</div>
                  </div>
                  <div class="nb-subtle px-2 py-2 text-xs">
                    <div class="font-bold text-muted">${esc(tr('Suas Concessões', 'Your Concedes'))}</div>
                    <div class="font-black text-base tabular-nums mt-0.5 ${dc.myConcedes > 0 ? 'text-[#D7653A]' : 'text-muted'}">${dc.myConcedes}</div>
                    <div class="text-muted font-semibold tabular-nums text-[11px]">${dc.totalLosses ? fmtPct(dc.myConcedeLossRate, 0) : '—'}</div>
                  </div>
                </div>
              </div>

              <div class="nb-card p-4 space-y-2">
                <div class="flex items-center justify-between gap-2 flex-wrap">
                  <div class="text-xs font-extrabold">${tr(`Últimas ${Math.min(10, dm.length)} Partidas`, `Last ${Math.min(10, dm.length)} Matches`)}</div>
                  <button type="button" data-share-match="${esc(dm[dm.length - 1].id)}"
                    data-tip="${esc(tr('Gerar card da última partida deste deck', 'Generate share card for the latest match'))}"
                    class="nb-btn px-2.5 py-1 text-[11px] inline-flex items-center gap-1.5">
                    <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="18" cy="5" r="3"/><circle cx="6" cy="12" r="3"/><circle cx="18" cy="19" r="3"/><line x1="8.59" y1="13.51" x2="15.42" y2="17.49"/><line x1="15.41" y1="6.51" x2="8.59" y2="10.49"/></svg>
                    <span>${esc(tr('Compartilhar última', 'Share latest'))}</span>
                  </button>
                </div>
                <div class="flex items-center gap-1.5 flex-wrap">
                  ${dm.slice(-10).map(m => {
                    const cls = m.res === 'V' ? 'badge-win' : (m.res === 'D' ? 'badge-loss' : 'badge-draw');
                    const tip = esc(`<strong>${m.id}</strong> (${matchDateLabel(m)})<br/>${tr('Mesa', 'Pod')} ${m.pod}P${m.turns ? ` · ${m.turns} ${tr('turnos', 'turns')}` : ''} · <strong>${resLabelOf(m.res)}</strong><br/>vs. ${oppDisplayStr(m.oppStr)}<br/><em>${tr('Clique para compartilhar card', 'Click to share match card')}</em>`);
                    return `<button type="button" data-share-match="${esc(m.id)}" class="inline-flex items-center justify-center w-7 h-7 rounded-md text-xs cursor-pointer hover:brightness-95 transition ${cls}" data-tip="${tip}">${resCodeDisp(m.res)}</button>`;
                  }).join('')}
                </div>
              </div>
            ` : `
              <div class="nb-card p-6 space-y-2 text-xs font-medium text-muted leading-relaxed">
                <div class="text-sm font-black text-[#4E3626]">${esc(tr('Pronto para estrear na mesa!', 'Ready for its first game!'))}</div>
                <p>${tr('Assim que você registrar a 1ª partida com este deck, a trajetória, aproveitamento por mesa, ritmo em turnos e rivais aparecerão aqui. Enquanto isso, você já pode montar e visualizar sua lista na aba "Decklist & Cartas"!', 'As soon as you log the 1st match with this deck, trajectory, pod stats, pace, and rivals will appear here. Meanwhile, you can add and browse your list in "Decklist & Cards"!')}</p>
              </div>
            `}
          </div>

          <!-- Right Column: Power Snapshot + Commander & Decklist Meta + Rivals + Folder Style -->
          <div class="lg:col-span-5 space-y-4">
            ${isPro ? (savedAnalysis ? `
              <div class="space-y-2">
                ${renderDeckPowerCard(savedAnalysis, {
                  deckKey,
                  scopeId: 'xray',
                  showReanalyze: true,
                  reanalyzeAttr: 'data-deck-reanalyze-full',
                  showCompactLandbase: true
                })}
                <button type="button" data-deck-subtab="analysis" class="w-full nb-btn nb-btn-yellow py-2 text-xs">
                  ${esc(tr('Abrir Análise Completa (Karsten · Quadrantes · Goldfish) →', 'Open Full Analysis (Karsten · Quadrants · Goldfish) →'))}
                </button>
              </div>
            ` : `
              <div class="nb-card p-4 flex items-center justify-between gap-2 flex-wrap">
                <div>
                  <div class="flex items-center gap-1.5">
                    <span class="text-xs font-black">${esc(tr('Notas da Decklist & Bracket', 'Decklist Scores & Bracket'))}</span>
                  </div>
                  <p class="text-[11px] font-semibold text-muted mt-0.5">${esc(tr('Adicione a lista na aba Decklist para calcular as 4 notas e o Bracket.', 'Add your list in the Decklist tab to score the 4 pillars and Bracket.'))}</p>
                </div>
                <button type="button" data-deck-subtab="${savedTxt ? 'analysis' : 'decklist'}" class="nb-btn nb-btn-yellow px-3 py-1.5 text-xs shrink-0">
                  ${esc(savedTxt ? tr('Analisar →', 'Analyze →') : tr('+ Decklist', '+ Decklist'))}
                </button>
              </div>
            `) : ''}

            <!-- Commander & Colors Card -->
            <div class="nb-card p-4 space-y-2.5">
              <div class="flex items-center justify-between gap-2 flex-wrap">
                <div class="flex items-center gap-1.5 flex-wrap">
                  <span class="text-xs font-extrabold uppercase tracking-wide text-muted">${activeFmt.cmdFormat ? (cmdInfo.partner ? tr('Comandantes', 'Commanders') : tr('Comandante', 'Commander')) : tr('Carta-chave / Cores', 'Key Card / Colors')}</span>
                  ${cmdInfo.partner ? `<span class="px-1.5 py-0.2 rounded text-xs badge-pop-purple">PARTNER</span>` : ''}
                </div>
                <button type="button" data-toggle-cmd-editor="${esc(deckKey)}" class="text-xs font-extrabold underline cursor-pointer">
                  ${state.showDeckCmdEditor ? tr('Fechar', 'Close') : tr('Editar', 'Edit')}
                </button>
              </div>

              ${!state.showDeckCmdEditor ? `
                <div class="space-y-1.5">
                  <a href="${esc(scryfallCardUrl(cmdInfo.cmd1))}" target="_blank" rel="noopener noreferrer"
                    class="group flex items-center justify-between gap-2 text-xs bg-[#FCF8F0] hover:bg-[#F3ECE0] border-[1.5px] border-[#4E3626] rounded-lg px-2.5 py-1.5 no-underline text-[#4E3626] transition-colors">
                    <span class="flex items-center gap-2 min-w-0">
                      <span class="w-5 h-5 rounded-md badge-pop-yellow inline-flex items-center justify-center font-black shrink-0">${cmdInfo.partner ? '1' : '★'}</span>
                      <span class="font-extrabold truncate group-hover:underline">${esc(cmdInfo.cmd1)}</span>
                    </span>
                    <span class="text-xs font-bold text-muted shrink-0">Scryfall ↗</span>
                  </a>
                  ${cmdInfo.partner && cmdInfo.cmd2 ? `
                    <a href="${esc(scryfallCardUrl(cmdInfo.cmd2))}" target="_blank" rel="noopener noreferrer"
                      class="group flex items-center justify-between gap-2 text-xs bg-[#FCF8F0] hover:bg-[#F3ECE0] border-[1.5px] border-[#4E3626] rounded-lg px-2.5 py-1.5 no-underline text-[#4E3626] transition-colors">
                      <span class="flex items-center gap-2 min-w-0">
                        <span class="w-5 h-5 rounded-md badge-pop-purple inline-flex items-center justify-center font-black shrink-0">2</span>
                        <span class="font-extrabold truncate group-hover:underline">${esc(cmdInfo.cmd2)}</span>
                      </span>
                      <span class="text-xs font-bold text-muted shrink-0">Scryfall ↗</span>
                    </a>
                  ` : ''}
                </div>
              ` : `
                <div class="space-y-2.5 pt-1">
                  <div class="flex items-center justify-between gap-2 bg-[#FCF8F0] border-[1.5px] border-[#4E3626] rounded-lg px-2.5 py-2">
                    <div class="text-xs font-extrabold">${tr('Habilidade Partner (2 comandantes)', 'Partner Ability (2 commanders)')}</div>
                    <button type="button" role="switch" aria-checked="${cmdDraft.partner ? 'true' : 'false'}" data-toggle-cmd-partner="1"
                      class="relative inline-flex items-center w-12 h-6 rounded-full border-2 border-[#4E3626] transition-colors shrink-0 cursor-pointer ${cmdDraft.partner ? 'bg-[#C8CF7A]' : 'bg-[#F3ECE0]'}">
                      <span class="inline-block w-4 h-4 rounded-full bg-[#4E3626] transition-transform ${cmdDraft.partner ? 'translate-x-6' : 'translate-x-1'}"></span>
                    </button>
                  </div>
                  <div>
                    <label for="deck-cmd-1" class="block text-xs font-extrabold mb-1">${cmdDraft.partner ? tr('Comandante 1', 'Commander 1') : tr('Comandante', 'Commander')}</label>
                    <input id="deck-cmd-1" type="text" value="${esc(cmdDraft.cmd1)}" class="w-full px-2.5 py-1.5 text-xs" />
                  </div>
                  ${cmdDraft.partner ? `
                    <div>
                      <label for="deck-cmd-2" class="block text-xs font-extrabold mb-1">${tr('Comandante 2 (Partner)', 'Commander 2 (Partner)')}</label>
                      <input id="deck-cmd-2" type="text" value="${esc(cmdDraft.cmd2)}" class="w-full px-2.5 py-1.5 text-xs" />
                    </div>
                  ` : ''}
                  <div>
                    <span class="block text-xs font-extrabold mb-1.5">${tr('Identidade de Cor (Mana)', 'Color Identity (Mana)')}</span>
                    <div class="flex items-center gap-1.5 flex-wrap">
                      ${MANA_ORDER.map(code => {
                        const def = MANA_DEFS[code];
                        const active = (cmdDraft.colors || []).includes(code);
                        return `
                          <button type="button" data-toggle-cmd-color="${code}"
                            class="w-8 h-8 rounded-full border-2 border-[#4E3626] inline-flex items-center justify-center cursor-pointer transition-all ${active ? 'shadow-[2px_2px_0_#4E3626] scale-105' : 'opacity-35 hover:opacity-75'}"
                            style="background:${def.bg}; color:${def.fg};">${def.svg}</button>
                        `;
                      }).join('')}
                    </div>
                  </div>
                  <div class="flex items-center justify-between gap-2 pt-0.5 flex-wrap">
                    ${(cmdInfo.isCustom || dMeta.colorsCustom) ? `<button type="button" data-reset-deck-cmd="${esc(deckKey)}" class="text-xs font-extrabold underline cursor-pointer">${tr('Restaurar padrão', 'Reset default')}</button>` : '<span></span>'}
                    <div class="flex items-center gap-1.5">
                      <button type="button" data-toggle-cmd-editor="${esc(deckKey)}" class="nb-btn px-2.5 py-1 text-xs">${tr('Cancelar', 'Cancel')}</button>
                      <button type="button" data-save-deck-cmd="${esc(deckKey)}" class="nb-btn nb-btn-yellow px-3 py-1 text-xs">${tr('Salvar', 'Save')}</button>
                    </div>
                  </div>
                </div>
              `}

              <!-- External Link & Update Date -->
              <div class="pt-2 border-t border-[#DCCBAE] space-y-2">
                <div class="flex items-center justify-between gap-2 flex-wrap">
                  <div class="flex items-center gap-1.5 flex-wrap">
                    ${dMeta.url ? `
                      <a href="${esc(dMeta.url)}" target="_blank" rel="noopener noreferrer" class="nb-btn nb-btn-green px-3 py-1 text-xs no-underline">${tr('Abrir Link Externo ↗', 'Open External Link ↗')}</a>
                    ` : `
                      <button type="button" data-toggle-deck-meta="1" class="nb-btn px-2.5 py-1 text-xs">${tr('+ Link Externo', '+ External Link')}</button>
                    `}
                    <button type="button" data-toggle-deck-meta="1" class="nb-pill px-2.5 py-1 text-xs ${state.showDeckMetaEditor ? 'nb-pill-active' : ''}">
                      ${dMeta.lastUpdated ? `${tr('Mudança', 'Updated')}: ${fmtDateDisp(dMeta.lastUpdated)}` : tr('+ Data de mudança', '+ Update Date')}
                    </button>
                  </div>
                  ${dMeta.url ? `<button type="button" data-toggle-deck-meta="1" class="text-xs font-extrabold underline cursor-pointer">${state.showDeckMetaEditor ? tr('Fechar', 'Close') : tr('Editar', 'Edit')}</button>` : ''}
                </div>
                ${dMeta.note && !state.showDeckMetaEditor ? `
                  <div class="text-xs font-medium text-muted bg-[#F3ECE0] border border-[#DCCBAE] rounded-lg px-2.5 py-1.5">
                    <strong>${tr('Último ajuste:', 'Latest tweak:')}</strong> ${esc(dMeta.note)}
                  </div>
                ` : ''}
                ${state.showDeckMetaEditor ? `
                  <div class="nb-subtle p-3 space-y-2.5">
                    <div>
                      <label for="deck-meta-url" class="block text-xs font-extrabold mb-1">${tr('Link da Decklist (Moxfield, Archidekt...)', 'Decklist Link (Moxfield, Archidekt...)')}</label>
                      <input id="deck-meta-url" type="url" value="${esc(dMeta.url || '')}" placeholder="https://moxfield.com/decks/..." class="w-full px-2.5 py-1.5 text-xs" />
                    </div>
                    <div>
                      <div class="flex items-center justify-between gap-2 mb-1">
                        <label for="deck-meta-date" class="text-xs font-extrabold">${tr('Última mudança na decklist', 'Last decklist update')}</label>
                        <div class="flex items-center gap-1.5">
                          <button type="button" data-deck-meta-today="1" class="text-xs font-extrabold underline cursor-pointer">${tr('Hoje', 'Today')}</button>
                          <button type="button" data-deck-meta-clear-date="1" class="text-xs font-bold text-muted underline cursor-pointer">${tr('Limpar', 'Clear')}</button>
                        </div>
                      </div>
                      <input id="deck-meta-date" type="date" value="${esc(dMeta.lastUpdated || '')}" class="w-full px-2.5 py-1.5 text-xs" />
                    </div>
                    <div>
                      <label for="deck-meta-note" class="block text-xs font-extrabold mb-1">${tr('Nota da mudança', 'Update note')}</label>
                      <input id="deck-meta-note" type="text" value="${esc(dMeta.note || '')}" placeholder="${esc(tr('Ex.: Entrou Rhystic Study...', 'e.g. Added Rhystic Study...'))}" class="w-full px-2.5 py-1.5 text-xs" />
                    </div>
                    <div class="flex items-center justify-end gap-2">
                      <button type="button" data-toggle-deck-meta="1" class="nb-btn px-2.5 py-1 text-xs">${tr('Cancelar', 'Cancel')}</button>
                      <button type="button" data-save-deck-meta="${esc(deckKey)}" class="nb-btn nb-btn-yellow px-3 py-1 text-xs">${tr('Salvar', 'Save')}</button>
                    </div>
                  </div>
                ` : ''}
              </div>

              <!-- Folder Style Customizer -->
              <div class="pt-2 border-t border-[#DCCBAE] space-y-2">
                <button type="button" data-toggle-customizer="1" class="w-full nb-pill px-3 py-1.5 text-xs flex items-center justify-between ${state.showDeckCustomizer ? 'nb-pill-active' : ''}">
                  <span>${tr('Personalizar ícone e cor da pasta', 'Customize folder icon & color')}</span>
                  <span>${state.showDeckCustomizer ? '▲' : '▼'}</span>
                </button>
                ${state.showDeckCustomizer ? `
                  <div class="nb-subtle p-3 space-y-3">
                    <div class="space-y-1.5">
                      <div class="flex items-center justify-between text-xs">
                        <span class="font-extrabold">${tr('Cor da pasta', 'Folder color')}</span>
                        ${(customStyle.color || customStyle.icon) ? `<button type="button" data-reset-deck-style="${esc(deckKey)}" class="text-xs font-extrabold underline cursor-pointer">${tr('Restaurar auto', 'Reset auto')}</button>` : ''}
                      </div>
                      <div class="flex items-center gap-1.5 flex-wrap">
                        <button type="button" data-set-deck-color="auto" data-style-deck="${esc(deckKey)}" class="nb-pill px-2 py-1 text-xs ${!customStyle.color ? 'nb-pill-active' : ''}">Auto</button>
                        ${PALETTE_OPTIONS.map(p => `
                          <button type="button" data-set-deck-color="${p.key}" data-style-deck="${esc(deckKey)}"
                            class="w-7 h-7 rounded-lg border-2 border-[#4E3626] cursor-pointer ${customStyle.color === p.key ? 'ring-2 ring-[#4E3626] ring-offset-1' : ''}"
                            style="background:${p.color};"></button>
                        `).join('')}
                      </div>
                    </div>
                    <div class="space-y-1.5">
                      <div class="flex items-center justify-between text-xs">
                        <span class="font-extrabold">${tr('Ícone do deck', 'Deck icon')}</span>
                        <button type="button" data-set-deck-icon="auto" data-style-deck="${esc(deckKey)}" class="nb-pill px-2 py-0.5 text-xs ${!customStyle.icon ? 'nb-pill-active' : ''}">Auto</button>
                      </div>
                      <div class="grid grid-cols-8 gap-1.5">
                        ${ICON_CATALOG.map(ic => `
                          <button type="button" data-set-deck-icon="${ic.key}" data-style-deck="${esc(deckKey)}"
                            class="h-8 rounded-lg border-2 border-[#4E3626] inline-flex items-center justify-center cursor-pointer ${customStyle.icon === ic.key ? 'bg-[#F1D27A]' : 'bg-[#FCF8F0] hover:bg-[#F1D27A]'}">
                            ${ICONS[ic.key]}
                          </button>
                        `).join('')}
                      </div>
                    </div>
                  </div>
                ` : ''}
              </div>
            </div>

            ${dm.length ? `
              <div class="nb-card p-4 space-y-1.5">
                <div class="text-xs font-extrabold">${tr('Principais Oponentes', 'Top Opponents')}</div>
                ${dPlayers.length ? dPlayers.map(p => `
                  <button type="button" data-jump-rival="${esc(p.player)}" class="w-full flex items-center justify-between text-xs py-1.5 border-b border-[#DCCBAE] last:border-0 hover:bg-[#F3ECE0] rounded px-1.5 cursor-pointer text-left">
                    <span class="font-bold">${esc(p.player)}</span>
                    <span class="tabular-nums"><strong class="${wrClass(p.wr)}">${fmtPct(p.wr, 0)}</strong> <span class="text-muted font-semibold">(${fmtRecord(p.w, p.l, 0)})</span></span>
                  </button>
                `).join('') : `<p class="text-xs text-muted">${tr('Sem oponentes nomeados.', 'No named opponents.')}</p>`}
              </div>
            ` : ''}
          </div>
        </div>
      ` : ''}
    </div>
  `;
}
