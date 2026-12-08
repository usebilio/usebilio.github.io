import { state, getActiveFormat } from '../../../lib/state/store.js';
import { isEn, tr, resCodeDisp, fmtRecord } from '../../../services/i18n.service.js';
import { MANA_ORDER, MANA_DEFS } from '../../../lib/constants/mana-identity.data.js';
import {
  favoriteDecks,
  isFavDeck,
  getDeckCommanderInfo,
  deckDisplayName,
  getColorComboLabel
} from '../../../lib/decks/deck-style.service.js';
import { esc, fmtPct, wrClass, wrBarColor } from '../../../lib/utils/formatters.js';
import { renderDeckBracketPill } from '../../ui/deck-power-card.view.js';
import { renderDeckFolderCard } from '../../ui/deck-folder-card.view.js';
import { wrapHScroll } from '../../ui/hscroll-table.js';
import { prepareDeckLists } from './decks.service.js';
import { renderDeckDetailPage } from './deck-detail.view.js';

function deckBubbleMonogram(deckName, maxChars = 3) {
  const clean = String(deckName || '').replace(/\s*\((?:emprestado|borrowed)\)/gi, '').trim();
  if (!clean) return '?';
  if (clean.includes('//')) {
    const parts = clean.split('//').map(p => p.trim()).filter(Boolean);
    if (parts.length >= 2) {
      const a = (parts[0].replace(/[^A-Za-zÀ-ÿ0-9]/g, '')[0] || '').toUpperCase();
      const b = (parts[1].replace(/[^A-Za-zÀ-ÿ0-9]/g, '')[0] || '').toUpperCase();
      if (a && b) return `${a}/${b}`;
    }
  }
  const primary = clean.split(',')[0].trim();
  const words = primary.split(/\s+/).map(w => w.replace(/[^A-Za-zÀ-ÿ0-9]/g, '')).filter(Boolean);
  if (!words.length) return clean.slice(0, maxChars).toUpperCase();
  if (words.length === 1) {
    return words[0].slice(0, maxChars).toUpperCase();
  }
  const ignore = new Set(['the', 'of', 'a', 'an', 'de', 'da', 'do', 'dos', 'das', 'e', 'o', 'os', 'as']);
  const sig = words.filter(w => !ignore.has(w.toLowerCase()));
  const src = sig.length >= 2 ? sig : words;
  return src.slice(0, maxChars).map(w => w[0].toUpperCase()).join('');
}

function renderNewDeckPanel() {
  if (!state.showNewDeckForm) return '';
  const activeFmt = getActiveFormat();
  const draft = state.newDeckDraft || { name: '', cmd1: '', cmd2: '', partner: false, colors: [], url: '', borrowed: false };

  return `
    <div class="nb-folder">
      <div class="nb-folder-tab" style="background:#C8CF7A"></div>
      <div class="nb-folder-body p-4 sm:p-5 space-y-4">
        <div class="flex items-start justify-between gap-3 pb-3 border-b-2 border-[#4E3626]">
          <div>
            <div class="flex items-center gap-2 flex-wrap">
              <span class="px-2 py-0.5 rounded text-xs badge-pop-purple">${esc(isEn() ? activeFmt.en : activeFmt.pt)}</span>
              <h2 class="text-base font-black">${tr('Cadastrar Novo Deck', 'Register New Deck')}</h2>
            </div>
            <p class="text-xs font-medium text-muted mt-0.5">${tr('Monte sua garagem de decks: dê um nome, defina comandante(s), cores de mana e link da decklist — ele já aparece pronto na aba Reportar.', 'Build your deck shelf: name your deck, set commander(s), mana colors, and decklist link — ready to pick when logging matches.')}</p>
          </div>
          <button type="button" data-close-new-deck="1" class="nb-btn px-2.5 py-1 text-xs shrink-0" aria-label="${esc(tr('Fechar', 'Close'))}">✕</button>
        </div>

        <div class="grid grid-cols-1 md:grid-cols-2 gap-3.5">
          <div>
            <div class="flex items-center justify-between gap-2 mb-1">
              <label for="new-deck-name" class="text-xs font-extrabold">${tr('Nome do Deck', 'Deck Name')} *</label>
              <label class="inline-flex items-center gap-1.5 text-xs font-bold cursor-pointer select-none">
                <input id="new-deck-borrowed" type="checkbox" ${draft.borrowed ? 'checked' : ''} class="accent-[#4E3626]" />
                ${tr('Emprestado', 'Borrowed')}
              </label>
            </div>
            <input id="new-deck-name" type="text" value="${esc(draft.name)}"
              placeholder="${esc(activeFmt.cmdFormat ? tr('Ex.: Vampiros do Caos ou Edgar Markov', 'e.g. Chaos Vampires or Edgar Markov') : tr('Ex.: Mono Red Burn, Dimir Tempo...', 'e.g. Mono Red Burn, Dimir Tempo...'))}"
              class="w-full px-3 py-2 text-xs" />
          </div>

          <div>
            <label for="new-deck-url" class="block text-xs font-extrabold mb-1">${tr('Link da Decklist', 'Decklist URL')} <span class="font-medium text-muted">(${tr('opcional', 'optional')})</span></label>
            <input id="new-deck-url" type="url" value="${esc(draft.url)}" placeholder="https://moxfield.com/decks/..." class="w-full px-3 py-2 text-xs" />
          </div>

          <div>
            <div class="flex items-center justify-between gap-2 mb-1">
              <label for="new-deck-cmd1" class="text-xs font-extrabold">
                ${activeFmt.cmdFormat ? (draft.partner ? tr('Comandante 1', 'Commander 1') : tr('Comandante', 'Commander')) : tr('Carta-chave / Arquétipo', 'Key Card / Archetype')}
                <span class="font-medium text-muted">(${tr('opcional', 'optional')})</span>
              </label>
              ${activeFmt.cmdFormat ? `
                <button type="button" data-new-deck-partner="1"
                  class="nb-pill px-2 py-0.5 text-xs ${draft.partner ? 'nb-pill-active' : ''}">
                  ${draft.partner ? '✓ Partner' : '+ Partner'}
                </button>
              ` : ''}
            </div>
            <input id="new-deck-cmd1" type="text" value="${esc(draft.cmd1)}"
              placeholder="${esc(activeFmt.cmdFormat ? tr('Se deixar vazio, usa o nome do deck', 'Leave blank to use deck name') : tr('Ex.: Monastery Swiftspear...', 'e.g. Monastery Swiftspear...'))}"
              class="w-full px-3 py-2 text-xs" />
          </div>

          ${draft.partner && activeFmt.cmdFormat ? `
            <div>
              <label for="new-deck-cmd2" class="block text-xs font-extrabold mb-1">${tr('Comandante 2 (Partner)', 'Commander 2 (Partner)')}</label>
              <input id="new-deck-cmd2" type="text" value="${esc(draft.cmd2)}" placeholder="${esc(tr('Nome do segundo comandante...', 'Second commander name...'))}" class="w-full px-3 py-2 text-xs" />
            </div>
          ` : `
            <div>
              <span class="block text-xs font-extrabold mb-1.5">${tr('Identidade de Cor (Mana)', 'Color Identity (Mana)')}</span>
              <div class="flex items-center gap-1.5 flex-wrap">
                ${MANA_ORDER.map(code => {
                  const def = MANA_DEFS[code];
                  const active = (draft.colors || []).includes(code);
                  return `
                    <button type="button" data-new-deck-color="${code}"
                      data-tip="${esc(isEn() ? def.en : def.pt)}"
                      class="w-8 h-8 rounded-full border-2 border-[#4E3626] inline-flex items-center justify-center cursor-pointer transition-all ${active ? 'shadow-[2px_2px_0_#4E3626] scale-105' : 'opacity-35 hover:opacity-75'}"
                      style="background:${def.bg}; color:${def.fg};">
                      ${def.svg}
                    </button>
                  `;
                }).join('')}
                <span class="text-xs font-bold text-muted ml-1">${(draft.colors && draft.colors.length) ? esc(getColorComboLabel(draft.colors)) : tr('Incolor', 'Colorless')}</span>
              </div>
            </div>
          `}
        </div>

        ${draft.partner && activeFmt.cmdFormat ? `
          <div>
            <span class="block text-xs font-extrabold mb-1.5">${tr('Identidade de Cor (Mana)', 'Color Identity (Mana)')}</span>
            <div class="flex items-center gap-1.5 flex-wrap">
              ${MANA_ORDER.map(code => {
                const def = MANA_DEFS[code];
                const active = (draft.colors || []).includes(code);
                return `
                  <button type="button" data-new-deck-color="${code}"
                    data-tip="${esc(isEn() ? def.en : def.pt)}"
                    class="w-8 h-8 rounded-full border-2 border-[#4E3626] inline-flex items-center justify-center cursor-pointer transition-all ${active ? 'shadow-[2px_2px_0_#4E3626] scale-105' : 'opacity-35 hover:opacity-75'}"
                    style="background:${def.bg}; color:${def.fg};">
                    ${def.svg}
                  </button>
                `;
              }).join('')}
              <span class="text-xs font-bold text-muted ml-1">${(draft.colors && draft.colors.length) ? esc(getColorComboLabel(draft.colors)) : tr('Incolor', 'Colorless')}</span>
            </div>
          </div>
        ` : ''}

        <div class="flex items-center justify-end gap-2 pt-2 border-t-2 border-[#DCCBAE]">
          <button type="button" data-close-new-deck="1" class="nb-btn px-3.5 py-2 text-xs">${tr('Cancelar', 'Cancel')}</button>
          <button type="button" id="btn-save-new-deck" class="nb-btn nb-btn-yellow px-4 py-2 text-xs">${tr('Salvar Deck →', 'Save Deck →')}</button>
        </div>
      </div>
    </div>
  `;
}

export function renderDecks(filtered) {
  const activeFmt = getActiveFormat();
  const { totalBeforeMin, visibleDecks, splitHonorable, mainDecks, honorableDecks, showWeighted, activeDeckObj } = prepareDeckLists(filtered);

  // Dedicated Deck Page view when a deck is opened!
  if (activeDeckObj) {
    return renderDeckDetailPage(activeDeckObj);
  }

  // Empty Deck Garage
  if (!totalBeforeMin && !state.deckSearch.trim() && !state.onlyFavorites) {
    return `
      ${renderNewDeckPanel()}
      <div class="nb-card p-8 sm:p-10 text-center space-y-4 max-w-2xl mx-auto">
        <div class="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md text-xs badge-pop-purple">
          ${esc(activeFmt.badge)}
        </div>
        <div class="text-lg font-black">${esc(tr(`Sua garagem de decks em ${activeFmt.pt} está vazia`, `Your ${activeFmt.en} deck shelf is empty`))}</div>
        <p class="text-xs font-medium text-muted leading-relaxed max-w-md mx-auto">
          ${tr(
            'Cadastre seus decks agora com nome, comandante(s), cores de mana e decklist visual — eles já ficam prontos para selecionar na hora de registrar partidas!',
            'Register your decks now with custom names, commander(s), mana colors, and visual decklists — ready to pick whenever you log matches!'
          )}
        </p>
        <div class="flex items-center justify-center gap-2.5 flex-wrap pt-1">
          <button type="button" data-open-new-deck="1" class="nb-btn nb-btn-yellow px-4 py-2 text-xs">
            ${tr('+ Cadastrar 1º Deck', '+ Register 1st Deck')}
          </button>
          <button type="button" data-tab="report" class="nb-btn px-4 py-2 text-xs">
            ${tr('+ Registrar partida', '+ Log match')}
          </button>
        </div>
      </div>
    `;
  }

  // Scatter SVG (only decks with 1+ games)
  const playedDecks = visibleDecks.filter(d => d.games > 0);
  const SW = 680, SH = 230, spL = 42, spR = 24, spT = 18, spB = 34;
  const sPlotW = SW - spL - spR, sPlotH = SH - spT - spB;
  const maxG = Math.max(5, ...playedDecks.map(d => d.games));
  const xMax = Math.ceil((maxG + 2) / 5) * 5;
  const xTicks = [];
  for (let v = 0; v <= xMax; v += (xMax <= 10 ? 2 : 5)) xTicks.push(v);

  const orderedBubbles = playedDecks.slice().sort((a, b) => b.games - a.games);
  const bubbles = orderedBubbles.map(d => {
    const cx = spL + (d.games / xMax) * sPlotW;
    const cy = spT + sPlotH * (1 - d.wr);
    const r = Math.max(10, Math.min(18, 9 + Math.sqrt(d.games) * 1.75));
    const fill = wrBarColor(d.wr);
    const textInk = fill === '#D7653A' ? '#FCF8F0' : '#4E3626';
    const disp = deckDisplayName(d.deck);
    const sigla = deckBubbleMonogram(disp, r >= 13.5 ? 3 : 2);
    const fontSize = r >= 15 ? 9.5 : (r >= 12.5 ? 8.5 : 7.5);
    const tip = esc(tr(
      `<strong>${disp}</strong><br/>Jogos: ${d.games} (${fmtRecord(d.w, d.l, d.d)})<br/>Taxa de Vitória: <strong>${fmtPct(d.wr)}</strong> (prob. ${fmtPct(d.expWr)})`,
      `<strong>${disp}</strong><br/>Games: ${d.games} (${fmtRecord(d.w, d.l, d.d)})<br/>Win Rate: <strong>${fmtPct(d.wr)}</strong> (prob. ${fmtPct(d.expWr)})`
    ));
    return `
      <g class="cursor-pointer" data-select-deck="${esc(d.deck)}" data-tip="${tip}" data-tip-instant="1">
        <circle cx="${(cx + 2).toFixed(1)}" cy="${(cy + 2).toFixed(1)}" r="${r.toFixed(1)}" fill="#4E3626" />
        <circle cx="${cx.toFixed(1)}" cy="${cy.toFixed(1)}" r="${r.toFixed(1)}" fill="${fill}" stroke="#4E3626" stroke-width="2" />
        <text x="${cx.toFixed(1)}" y="${cy.toFixed(1)}" text-anchor="middle" dominant-baseline="central" fill="${textInk}" font-size="${fontSize}" font-weight="900" letter-spacing="-0.3" style="pointer-events:none; user-select:none;">${esc(sigla)}</text>
      </g>
    `;
  }).join('');

  const renderDeckTable = (list) => `
    <div class="nb-card overflow-hidden min-w-0">
      ${wrapHScroll(`
        <table class="w-full min-w-[640px] text-xs text-left border-collapse">
          <thead>
            <tr class="border-b-2 border-[#4E3626] bg-[#F1D27A]">
              <th class="py-2.5 px-3 sm:px-4 font-black whitespace-nowrap">Deck</th>
              <th class="py-2.5 px-3 font-black text-right whitespace-nowrap">${tr('Jogos', 'Games')}</th>
              <th class="py-2.5 px-3 font-black text-right whitespace-nowrap">${tr('V–D–E', 'W–L–D')}</th>
              <th class="py-2.5 px-3 sm:px-4 font-black min-w-[150px] whitespace-nowrap">${tr('Taxa de Vitória', 'Win Rate')}</th>
              ${showWeighted ? `<th class="py-2.5 px-3 font-black text-right whitespace-nowrap">Score</th>` : ''}
              <th class="py-2.5 px-3 font-black text-right whitespace-nowrap">${tr('Últimos 5', 'Last 5')}</th>
            </tr>
          </thead>
          <tbody class="divide-y divide-[#DCCBAE]">
            ${list.map(d => {
              const fav = isFavDeck(d.deck);
              const dispName = deckDisplayName(d.deck);
              const cInfo = getDeckCommanderInfo(d.deck);
              const cLbl = cInfo.partner && cInfo.cmd2 ? `${cInfo.cmd1} // ${cInfo.cmd2}` : cInfo.cmd1;
              const showSub = Boolean(cLbl && cLbl.toLowerCase() !== dispName.replace(/\s*\((?:emprestado|borrowed)\)/i, '').toLowerCase());
              return `
                <tr data-select-deck="${esc(d.deck)}" class="interactive-row cursor-pointer">
                  <td class="py-2.5 px-3 sm:px-4 font-bold">
                    <div class="flex items-center gap-2">
                      <button data-toggle-fav="${esc(d.deck)}" data-tip="${esc(fav ? tr('Remover dos favoritos', 'Remove from favorites') : tr('Favoritar deck', 'Favorite deck'))}"
                        class="w-6 h-6 rounded-md border-[1.5px] border-[#4E3626] inline-flex items-center justify-center text-xs font-black shrink-0 cursor-pointer ${fav ? 'bg-[#F1D27A] text-[#4E3626]' : 'bg-[#F3ECE0] text-[#745A46] hover:bg-[#F1D27A]'}">
                        ${fav ? '★' : '☆'}
                      </button>
                      <div>
                        <div class="flex items-center gap-1.5 flex-wrap">
                          <span>${esc(dispName)}</span>
                          ${renderDeckBracketPill(d.deck)}
                        </div>
                        ${showSub ? `<div class="text-xs font-medium text-muted">★ ${esc(cLbl)}</div>` : ''}
                      </div>
                    </div>
                  </td>
                  <td class="py-2.5 px-3 text-right tabular-nums font-black whitespace-nowrap">${d.games}</td>
                  <td class="py-2.5 px-3 text-right tabular-nums font-bold whitespace-nowrap">${d.games ? `${d.w}–${d.l}${d.d ? `–${d.d}` : ''}` : '—'}</td>
                  <td class="py-2.5 px-3 sm:px-4 whitespace-nowrap">
                    ${d.games ? `
                      <div class="flex items-center gap-2">
                        <div class="flex-1 min-w-[68px] h-2.5 rounded-full bg-[#F3ECE0] border border-[#4E3626] overflow-hidden">
                          <div class="h-full" style="width:${(d.wr * 100).toFixed(1)}%; background:${wrBarColor(d.wr)}"></div>
                        </div>
                        <span class="w-12 text-right font-black tabular-nums shrink-0 ${wrClass(d.wr)}">${fmtPct(d.wr)}</span>
                      </div>
                    ` : `<span class="text-xs font-bold text-muted">${tr('Novo (0 jogos)', 'New (0 games)')}</span>`}
                  </td>
                  ${showWeighted ? `<td class="py-2.5 px-3 text-right tabular-nums font-black whitespace-nowrap">${d.games ? fmtPct(d.wilson) : '—'}</td>` : ''}
                  <td class="py-2.5 px-3 text-right whitespace-nowrap">
                    <div class="inline-flex items-center gap-1 justify-end">
                      ${d.recent.length
                        ? d.recent.map(r => `<span class="inline-flex items-center justify-center w-5 h-5 rounded text-xs ${r === 'V' ? 'badge-win' : (r === 'D' ? 'badge-loss' : 'badge-draw')}">${resCodeDisp(r)}</span>`).join('')
                        : '<span class="text-muted">—</span>'}
                    </div>
                  </td>
                </tr>
              `;
            }).join('')}
          </tbody>
        </table>
      `)}
    </div>
  `;

  const renderDeckGroup = (list, honorable = false) =>
    state.deckView === 'cards'
      ? `<div class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">${list.map(d => renderDeckFolderCard(d, false, 'select', { showWeighted, honorable })).join('')}</div>`
      : renderDeckTable(list);

  const visibleDeckSet = new Set(visibleDecks.map(d => d.deck));
  const favInVisible = Array.from(favoriteDecks).filter(d => visibleDeckSet.has(d)).length;

  return `
    <div class="nb-card-sm p-3.5 flex flex-col md:flex-row md:items-center justify-between gap-3">
      <div class="flex items-center gap-2 flex-wrap">
        <button type="button" data-toggle-new-deck="1" class="nb-btn ${state.showNewDeckForm ? 'nb-btn-black' : 'nb-btn-yellow'} px-3 py-1.5 text-xs shrink-0">
          ${state.showNewDeckForm ? tr('Fechar ×', 'Close ×') : tr('+ Novo Deck', '+ New Deck')}
        </button>
        <input id="deck-search" type="search" value="${esc(state.deckSearch)}" placeholder="${esc(tr('Buscar deck ou comandante...', 'Search deck or commander...'))}" class="px-3 py-1.5 text-xs w-48" />
        <div class="flex items-center gap-1 text-xs">
          <span class="font-extrabold mr-1">${tr('Mín. jogos:', 'Min. games:')}</span>
          ${[0, 1, 3, 5, 10].map(n => `
            <button data-min-games="${n}" class="nb-pill px-2.5 py-1 text-xs ${state.deckMinGames === n ? 'nb-pill-active' : ''}">${n === 0 ? tr('Todos', 'All') : `${n}+`}</button>
          `).join('')}
        </div>
        <button data-toggle-fav-filter="1" class="nb-pill px-2.5 py-1 text-xs ${state.onlyFavorites ? 'nb-pill-active' : ''}">★ ${tr('Só Favoritos', 'Favorites Only')} (${favInVisible})</button>
      </div>
      <div class="flex items-center gap-2 flex-wrap text-xs">
        <div class="flex items-center gap-1">
          <button data-deck-view="cards" class="nb-pill px-2.5 py-1.5 text-xs ${state.deckView === 'cards' ? 'nb-pill-active' : ''}">${tr('Pastas', 'Folders')}</button>
          <button data-deck-view="table" class="nb-pill px-2.5 py-1.5 text-xs ${state.deckView === 'table' ? 'nb-pill-active' : ''}">${tr('Tabela', 'Table')}</button>
        </div>
        <select id="deck-sort" class="px-2.5 py-1.5 text-xs">
          <option value="games" ${state.deckSort === 'games' ? 'selected' : ''}>${tr('Mais jogados', 'Most played')}</option>
          <option value="wr" ${state.deckSort === 'wr' ? 'selected' : ''}>${tr('Maior Taxa de Vitória (5+ jogos)', 'Highest Win Rate (5+ games)')}</option>
          <option value="weighted" ${state.deckSort === 'weighted' ? 'selected' : ''}>${tr('Desempenho Ponderado (Wilson)', 'Weighted Performance (Wilson)')}</option>
          <option value="fav" ${state.deckSort === 'fav' ? 'selected' : ''}>${tr('★ Favoritos primeiro', '★ Favorites first')}</option>
          <option value="wins" ${state.deckSort === 'wins' ? 'selected' : ''}>${tr('Mais vitórias', 'Most wins')}</option>
          <option value="name" ${state.deckSort === 'name' ? 'selected' : ''}>${tr('Nome (A–Z)', 'Name (A–Z)')}</option>
        </select>
      </div>
    </div>

    ${renderNewDeckPanel()}

    ${showWeighted ? `
      <div class="nb-subtle px-4 py-2.5 text-xs font-medium flex items-start gap-2">
        <span class="px-1.5 py-0.2 rounded badge-pop-yellow shrink-0">WILSON 90%</span>
        <span>${tr('Ordenando pelo <strong>Desempenho Ponderado (Win Rate × Volume)</strong>: decks consistentes com mais jogos prevalecem sobre amostras pequenas como 1V–0D.', 'Sorting by <strong>Weighted Performance (Win Rate × Volume)</strong>: consistent high-volume decks outrank tiny samples like 1W–0L.')}</span>
      </div>
    ` : ''}

    ${!visibleDecks.length ? `
      <div class="nb-card p-8 text-center space-y-3">
        <div class="text-base font-black">${tr('Nenhum deck encontrado para este filtro', 'No decks match this filter')}</div>
        <p class="text-xs font-medium text-muted">${tr('Ajuste o mínimo de jogos, a busca ou clique em "+ Novo Deck" para cadastrar um deck.', 'Adjust the min games filter, search term, or click "+ New Deck" to add a deck.')}</p>
        <button type="button" data-min-games="0" class="nb-btn nb-btn-yellow px-4 py-2 text-xs">${tr('Mostrar todos os decks', 'Show all decks')}</button>
      </div>
    ` : `
      <div class="space-y-5 min-w-0">
        <div class="space-y-3">
          ${splitHonorable ? `
            <div class="flex items-center justify-between gap-2 flex-wrap">
              <div class="flex items-center gap-2">
                <span class="px-2 py-0.5 rounded text-xs badge-win">${tr('5+ JOGOS', '5+ GAMES')}</span>
                <h2 class="text-sm font-black">${tr('Ranking Principal', 'Main Ranking')} (${mainDecks.length} decks)</h2>
              </div>
              <span class="text-xs font-semibold text-muted">${tr('Clique em qualquer pasta para abrir a página do deck', 'Click any folder to open the deck page')}</span>
            </div>
          ` : `
            <div class="text-xs font-bold text-muted px-0.5">
              ${esc(tr(`${visibleDecks.length} deck(s) · Clique em qualquer deck para abrir Resumo, Decklist visual e Análise`, `${visibleDecks.length} deck(s) · Click any deck to open Summary, Visual Decklist & Analysis`))}
            </div>
          `}
          ${renderDeckGroup(mainDecks, false)}
        </div>

        ${honorableDecks.length ? `
          <div class="space-y-3 pt-3 border-t-2 border-dashed border-[#4E3626]">
            <div class="flex items-center justify-between gap-2 flex-wrap">
              <div class="flex items-center gap-2">
                <span class="px-2 py-0.5 rounded text-xs badge-pop-purple">${tr('MENÇÕES HONROSAS', 'HONORABLE MENTIONS')}</span>
                <h2 class="text-sm font-black">${tr(`Amostra Pequena · menos de 5 jogos (${honorableDecks.length} decks)`, `Small Sample · under 5 games (${honorableDecks.length} decks)`)}</h2>
              </div>
            </div>
            ${renderDeckGroup(honorableDecks, true)}
          </div>
        ` : ''}

        ${playedDecks.length ? `
          <div class="nb-card p-4">
            <div class="mb-2">
              <h2 class="text-sm font-black">${tr('Mapa de Desempenho: Volume × Taxa de Vitória', 'Performance Map: Volume × Win Rate')}</h2>
              <p class="text-xs font-medium text-muted">${tr('Passe o mouse na bolha para ver o nome completo · Clique para abrir a página do deck', 'Hover any bubble for the full deck name · Click to open its deck page')}</p>
            </div>
            <svg viewBox="0 0 ${SW} ${SH}" class="w-full h-auto overflow-visible">
              ${[0, 0.25, 0.5, 0.75, 1].map(f => {
                const y = spT + sPlotH * (1 - f);
                return `
                  <line x1="${spL}" y1="${y}" x2="${SW - spR}" y2="${y}" stroke="#4E3626" stroke-opacity="${f === 0.5 ? '0.6' : '0.12'}" stroke-width="${f === 0.5 ? '1.8' : '1'}" stroke-dasharray="${f === 0.5 ? '5,5' : '2,3'}" />
                  <text x="${spL - 6}" y="${y + 4}" text-anchor="end" fill="#745A46" font-size="11" font-weight="700">${Math.round(f * 100)}%</text>
                `;
              }).join('')}
              ${xTicks.map(v => {
                const x = spL + (v / xMax) * sPlotW;
                return `
                  <line x1="${x}" y1="${spT}" x2="${x}" y2="${spT + sPlotH}" stroke="#4E3626" stroke-opacity="0.1" stroke-dasharray="2,3" />
                  <text x="${x}" y="${SH - 12}" text-anchor="middle" fill="#745A46" font-size="11" font-weight="700">${v}</text>
                `;
              }).join('')}
              ${bubbles}
            </svg>
          </div>
        ` : ''}
      </div>
    `}
  `;
}
