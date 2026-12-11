import { state } from '../../lib/state/store.js';
import { tr, fmtRecord, resCodeDisp } from '../../services/i18n.service.js';
import { deckAccent, isFavDeck, deckDisplayName, getDeckCommanderInfo, getDeckFolder, getDeckFolders } from '../../lib/decks/deck-style.service.js';
import { getDeckBadges, renderBadgesHtml } from './badges.view.js';
import { renderDeckBracketPill } from './deck-power-card.view.js';
import { esc, fmtPct, wrClass } from '../../lib/utils/formatters.js';

export function renderDeckFolderCard(d, isSelected = false, mode = 'select', opts = {}) {
  const acc = deckAccent(d);
  const fav = isFavDeck(d.deck);
  const badges = getDeckBadges(d, opts);
  const bracketPill = renderDeckBracketPill(d.deck);
  const folderName = getDeckFolder(d.deck);
  const folderMenuOpen = mode === 'select' && state.deckFolderCardMenu === d.deck;
  const allFolders = folderMenuOpen ? getDeckFolders() : [];
  const folderPill = folderName
    ? `<span class="inline-flex items-center gap-1 px-1.5 py-0.2 rounded text-[10px] font-black border border-[#4E3626] bg-[#F3ECE0] text-[#4E3626] max-w-full min-w-0">
        <svg width="10" height="10" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" class="shrink-0" aria-hidden="true"><path d="M22 19a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h5l2 3h9a2 2 0 0 1 2 2z"/></svg>
        <span class="truncate">${esc(folderName)}</span>
      </span>`
    : '';
  const attr = mode === 'jump' ? `data-jump-deck="${esc(d.deck)}"` : `data-select-deck="${esc(d.deck)}"`;
  const displayName = deckDisplayName(d.deck).replace(/\s*\((?:emprestado|borrowed)\)/i, '');
  const cmdInfo = getDeckCommanderInfo(d.deck);
  const cmdLabel = cmdInfo.partner && cmdInfo.cmd2 ? `${cmdInfo.cmd1} // ${cmdInfo.cmd2}` : cmdInfo.cmd1;
  const showCmdSub = Boolean(cmdLabel && cmdLabel.toLowerCase() !== displayName.toLowerCase());

  const footerRight = d.games === 0
    ? `<span class="text-xs font-bold text-muted">${tr('Sem partidas ainda', 'No matches yet')}</span>`
    : (opts.showWeighted
        ? `<span class="px-1.5 py-0.2 rounded text-xs badge-pop-yellow tabular-nums" data-tip="${esc(tr(`Score Ponderado (Wilson 90%): ${fmtPct(d.wilson)}. Estima o limite inferior confiável do win rate combinando ${fmtPct(d.wr)} com o volume de ${d.games} jogo(s).`, `Weighted Score (Wilson 90%): ${fmtPct(d.wilson)}. Estimates the reliable win-rate floor combining ${fmtPct(d.wr)} across ${d.games} game(s).`))}">Score ${fmtPct(d.wilson)}</span>`
        : `<span class="text-xs font-bold text-muted tabular-nums" data-tip="${esc(tr(`Probabilidade de vitória base (${fmtPct(d.expWr)}) calculada pelo tamanho das mesas jogadas com este deck.`, `Base win probability (${fmtPct(d.expWr)}) based on the pod sizes played with this deck.`))}">${tr('Prob.', 'Prob.')} ${fmtPct(d.expWr, 0)}</span>`);
  const favLabel = fav ? tr('Remover dos favoritos', 'Remove from favorites') : tr('Favoritar deck', 'Favorite deck');
  const folderBtnTip = folderName
    ? tr(`Pasta: ${folderName} — clique para mover ou remover da pasta`, `Folder: ${folderName} — click to move or remove`)
    : tr('Adicionar este deck a uma pasta', 'Add this deck to a folder');

  return `
    <div ${attr} class="nb-folder nb-folder-clickable">
      <div class="nb-folder-tab" style="background:${acc.color}"></div>
      <div class="nb-folder-body p-3.5 flex flex-col justify-between gap-2.5 ${isSelected ? 'ring-2 ring-[#F1D27A] bg-[#F6EDD6]' : ''}">
        <div class="flex items-start gap-3">
          <div class="nb-icon-box" style="background:${acc.color}; color:${acc.ink || '#4E3626'}">${acc.icon}</div>
          <div class="min-w-0 flex-1">
            <div class="flex items-center justify-between gap-1.5 relative">
              <span class="text-xs font-bold text-muted tabular-nums">${d.games} ${tr(d.games === 1 ? 'jogo' : 'jogos', d.games === 1 ? 'game' : 'games')}</span>
              <div class="inline-flex items-center gap-1 shrink-0">
                ${mode === 'select' ? `
                  <button type="button" data-toggle-deck-folder-menu="${esc(d.deck)}" data-tip="${esc(folderBtnTip)}" aria-label="${esc(folderBtnTip)}"
                    class="w-6 h-6 rounded-md border-[1.5px] border-[#4E3626] inline-flex items-center justify-center shrink-0 cursor-pointer transition-transform hover:scale-105 ${folderName || folderMenuOpen ? 'bg-[#C8CF7A] text-[#263117] shadow-[1px_1px_0_#4E3626]' : 'bg-[#F3ECE0] text-[#745A46] hover:bg-[#C8CF7A] hover:text-[#263117]'}">
                    <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M22 19a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h5l2 3h9a2 2 0 0 1 2 2z"/></svg>
                  </button>
                ` : ''}
                <button type="button" data-toggle-fav="${esc(d.deck)}" data-tip="${esc(favLabel)}" aria-label="${esc(favLabel)}"
                  class="w-6 h-6 rounded-md border-[1.5px] border-[#4E3626] inline-flex items-center justify-center text-xs font-black shrink-0 cursor-pointer transition-transform hover:scale-105 ${fav ? 'bg-[#F1D27A] text-[#4E3626] shadow-[1px_1px_0_#4E3626]' : 'bg-[#F3ECE0] text-[#745A46] hover:bg-[#F1D27A] hover:text-[#4E3626]'}">
                  ${fav ? '★' : '☆'}
                </button>
              </div>
              ${folderMenuOpen ? `
                <div data-deck-folder-card-popover="1" class="absolute right-0 top-7 z-30 w-52 max-w-[calc(100vw-32px)] nb-card-sm p-1.5 space-y-1 shadow-lg">
                  <div class="px-2 py-0.5 text-[10px] font-black uppercase tracking-wider text-muted border-b border-[#DCCBAE]">
                    ${esc(tr('Mover para pasta', 'Move to folder'))}
                  </div>
                  ${allFolders.length ? allFolders.map(f => {
                    const active = folderName.toLowerCase() === f.toLowerCase();
                    return `
                      <button type="button" data-assign-deck-folder="${esc(d.deck)}" data-folder-name="${esc(active ? '' : f)}"
                        class="w-full px-2 py-1 rounded-md text-left text-xs font-extrabold flex items-center justify-between gap-2 cursor-pointer ${active ? 'bg-[#F1D27A] border border-[#4E3626]' : 'hover:bg-[#F3ECE0]'}">
                        <span class="truncate">${esc(f)}</span>
                        <span class="text-[11px] font-black shrink-0">${active ? '✓' : '+'}</span>
                      </button>
                    `;
                  }).join('') : `
                    <div class="px-2 py-1 text-[11px] font-semibold text-muted">${esc(tr('Nenhuma pasta criada ainda.', 'No folders yet.'))}</div>
                  `}
                  ${folderName ? `
                    <button type="button" data-assign-deck-folder="${esc(d.deck)}" data-folder-name=""
                      class="w-full px-2 py-1 rounded-md text-left text-[11px] font-extrabold text-[#D7653A] hover:bg-[#F6DFD7] border-t border-[#DCCBAE] cursor-pointer">
                      × ${esc(tr('Remover da pasta', 'Remove from folder'))}
                    </button>
                  ` : ''}
                  <button type="button" data-create-folder-for-deck="${esc(d.deck)}"
                    class="w-full px-2 py-1 rounded-md text-left text-[11px] font-black hover:bg-[#C8CF7A]/60 border-t border-[#DCCBAE] cursor-pointer">
                    + ${esc(tr('Criar nova pasta...', 'Create new folder...'))}
                  </button>
                </div>
              ` : ''}
            </div>
            <div class="flex items-baseline gap-2 flex-wrap mt-0.5">
              ${d.games > 0 ? `
                <span class="text-lg font-black tabular-nums ${wrClass(d.wr)}">${fmtPct(d.wr)}</span>
                <span class="text-xs font-bold text-muted tabular-nums">${fmtRecord(d.w, d.l, d.d)}</span>
              ` : `
                <span class="text-lg font-black tabular-nums text-muted">—</span>
                <span class="text-xs font-bold text-muted">${tr('Pronto p/ estrear', 'Ready to play')}</span>
              `}
            </div>
          </div>
        </div>

        ${(badges.length || bracketPill || folderPill) ? `<div class="flex items-center gap-1 flex-wrap">${folderPill}${bracketPill}${badges.length ? renderBadgesHtml(badges) : ''}</div>` : ''}

        <div class="space-y-2">
          <div>
            <div class="font-extrabold text-sm leading-snug" title="${esc(displayName)}">
              ${esc(displayName)}
            </div>
            ${showCmdSub ? `<div class="text-xs font-semibold text-muted truncate mt-0.5">★ ${esc(cmdLabel)}</div>` : ''}
          </div>
          <div class="flex items-center justify-between gap-2 flex-wrap pt-2 border-t-2 border-[#DCCBAE]">
            <div class="flex items-center gap-1 flex-wrap">
              ${d.recent.length
                ? d.recent.map(r => `<span class="inline-flex items-center justify-center w-5 h-5 rounded text-xs ${r === 'V' ? 'badge-win' : (r === 'D' ? 'badge-loss' : 'badge-draw')}">${resCodeDisp(r)}</span>`).join('')
                : `<span class="text-xs font-semibold text-muted">${tr('0 partidas', '0 games')}</span>`}
            </div>
            ${footerRight}
          </div>
        </div>
      </div>
    </div>
  `;
}
