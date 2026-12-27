import { state, getActiveFormat } from '../../../lib/state/store.js';
import { isEn, tr, resCodeDisp, fmtRecord } from '../../../services/i18n.service.js';
import { MANA_ORDER, MANA_DEFS } from '../../../lib/constants/mana-identity.data.js';
import {
  favoriteDecks,
  isFavDeck,
  getDeckCommanderInfo,
  deckDisplayName,
  getColorComboLabel,
  getDeckFolders,
  getDeckFolder,
  findCollidingDeckKey,
  resolveUniqueNewDeckKey
} from '../../../lib/decks/deck-style.service.js';
import { getMatches } from '../../../lib/data/matches.repository.js';
import { getAllSavedDecklists } from '../../../services/decklist-storage.service.js';
import { canPairAsCommanders } from '../../../lib/deck-analysis/deck-legality.js';
import { getBracketDef } from '../../../lib/deck-analysis/commander-brackets.data.js';
import { esc, fmtPct, wrClass, wrBarColor } from '../../../lib/utils/formatters.js';
import { renderDeckBracketPill } from '../../ui/deck-power-card.view.js';
import { renderManaIdentityHtml } from '../../ui/mana-identity.view.js';
import { renderDeckFolderCard } from '../../ui/deck-folder-card.view.js';
import { wrapHScroll } from '../../ui/hscroll-table.js';
import { prepareDeckLists } from './decks.service.js';
import { renderDeckDetailPage } from './deck-detail.view.js';
import { renderDeckGuideModal, renderDeckGuideHintBanner } from './deck-guide-modal.view.js';

function decksIcon(name, size = 13) {
  const paths = {
    folder: '<path d="M22 19a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h5l2 3h9a2 2 0 0 1 2 2z"/>',
    search: '<circle cx="11" cy="11" r="8"/><line x1="21" y1="21" x2="16.65" y2="16.65"/>',
    plus: '<line x1="12" y1="5" x2="12" y2="19"/><line x1="5" y1="12" x2="19" y2="12"/>',
    sliders: '<line x1="4" y1="21" x2="4" y2="14"/><line x1="4" y1="10" x2="4" y2="3"/><line x1="12" y1="21" x2="12" y2="12"/><line x1="12" y1="8" x2="12" y2="3"/><line x1="20" y1="21" x2="20" y2="16"/><line x1="20" y1="12" x2="20" y2="3"/><line x1="1" y1="14" x2="7" y2="14"/><line x1="9" y1="8" x2="15" y2="8"/><line x1="17" y1="16" x2="23" y2="16"/>',
    list: '<line x1="8" y1="6" x2="21" y2="6"/><line x1="8" y1="12" x2="21" y2="12"/><line x1="8" y1="18" x2="21" y2="18"/><line x1="3" y1="6" x2="3.01" y2="6"/><line x1="3" y1="12" x2="3.01" y2="12"/><line x1="3" y1="18" x2="3.01" y2="18"/>',
    layers: '<polygon points="12 2 2 7 12 12 22 7 12 2"/><polyline points="2 17 12 22 22 17"/><polyline points="2 12 12 17 22 12"/>',
    trash: '<polyline points="3 6 5 6 21 6"/><path d="M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6"/><path d="M10 11v6"/><path d="M14 11v6"/>',
    edit: '<path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7"/><path d="M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z"/>',
    help: '<circle cx="12" cy="12" r="10"/><path d="M9.09 9a3 3 0 0 1 5.83 1c0 2-3 3-3 3"/><line x1="12" y1="17" x2="12.01" y2="17"/>'
  };
  return `<svg width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" style="display:inline-block;vertical-align:middle;flex-shrink:0;">${paths[name] || paths.folder}</svg>`;
}

function bracketFilterStyle(num, active) {
  if (!active) return '';
  if (num >= 5) return 'background:#4E3626;color:#F1D27A;border-color:#4E3626;';
  if (num === 4) return 'background:#D7653A;color:#FCF8F0;border-color:#4E3626;';
  if (num === 3) return 'background:#F1D27A;color:#4E3626;border-color:#4E3626;';
  if (num === 2) return 'background:#C8CF7A;color:#263117;border-color:#4E3626;';
  return 'background:#CBE0E6;color:#1F3A44;border-color:#4E3626;';
}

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

function renderNewCmdSearchDropdown(slot, draft) {
  if (!draft || draft.cmdSearchSlot !== slot) return '';
  const loading = Boolean(draft.cmdSearchLoading);
  const results = Array.isArray(draft.cmdSearchResults) ? draft.cmdSearchResults : [];
  const err = draft.cmdSearchError || '';
  if (!loading && !results.length && !err) return '';

  return `
    <div class="mt-1.5 rounded-xl border-2 border-[#4E3626] bg-[#FCF8F0] shadow-[3px_3px_0_#4E3626] p-1.5 max-h-64 overflow-y-auto scroll-thin space-y-1">
      ${loading ? `
        <div class="px-2.5 py-2 text-[11px] font-bold text-muted">${esc(tr('Buscando comandantes no Scryfall...', 'Searching commanders on Scryfall...'))}</div>
      ` : (err ? `
        <div class="px-2.5 py-2 text-[11px] font-bold text-[#D7653A]">${esc(err)}</div>
      ` : results.map((c, idx) => `
        <button type="button" data-pick-new-cmd="${esc(slot)}" data-pick-new-cmd-idx="${idx}"
          class="w-full text-left p-1.5 rounded-lg hover:bg-[#F1D27A]/55 flex items-center gap-2.5 cursor-pointer transition-colors">
          ${c.imageSmall
            ? `<img src="${esc(c.imageSmall)}" alt="${esc(c.flavorName || c.name)}" loading="lazy" class="w-9 h-12 rounded border border-[#4E3626] object-cover shrink-0 bg-[#F3ECE0]" />`
            : `<div class="w-9 h-12 rounded border border-[#4E3626] bg-[#F3ECE0] shrink-0"></div>`}
          <div class="min-w-0 flex-1">
            <div class="flex items-center justify-between gap-1.5">
              <span class="text-xs font-black truncate">${esc(c.flavorName || c.name)}</span>
              ${Array.isArray(c.colorIdentity) && c.colorIdentity.length ? renderManaIdentityHtml(c.colorIdentity, { size: 'xs' }) : ''}
            </div>
            ${c.flavorName ? `<div class="text-[10px] font-bold text-[#9A5B2A] truncate">${esc(c.name)}</div>` : ''}
            <div class="text-[10px] font-semibold text-muted truncate">${esc(c.typeLine || '')} ${c.manaCost ? `· ${esc(c.manaCost)}` : ''}</div>
          </div>
        </button>
      `).join(''))}
    </div>
  `;
}

function renderSelectedCmdChip(card, slot) {
  if (!card || !card.name) return '';
  const displayTitle = card.flavorName || card.name;
  return `
    <div class="mt-1.5 p-1.5 rounded-lg bg-[#F3ECE0] border border-[#4E3626] flex items-center gap-2">
      ${card.imageSmall
        ? `<img src="${esc(card.imageSmall)}" alt="${esc(displayTitle)}" class="w-7 h-10 rounded border border-[#4E3626] object-cover shrink-0" />`
        : ''}
      <div class="min-w-0 flex-1">
        <div class="text-[11px] font-black truncate">${esc(displayTitle)}</div>
        <div class="text-[10px] font-semibold text-muted truncate">${esc(card.flavorName ? `${card.name} · ${card.typeLine || 'Scryfall'}` : (card.typeLine || 'Scryfall'))}</div>
      </div>
      ${Array.isArray(card.colorIdentity) && card.colorIdentity.length ? renderManaIdentityHtml(card.colorIdentity, { size: 'xs' }) : ''}
      <button type="button" data-clear-new-cmd="${esc(slot)}" class="px-1.5 py-0.5 text-[10px] font-black rounded hover:bg-[#DCCBAE] cursor-pointer" aria-label="${esc(tr('Limpar comandante', 'Clear commander'))}">×</button>
    </div>
  `;
}

function renderNewDeckPanel() {
  if (!state.showNewDeckForm) return '';
  const activeFmt = getActiveFormat();
  const draft = state.newDeckDraft || {
    name: '', cmd1: '', cmd2: '', partner: false, colors: [], url: '', borrowed: false,
    folder: '', startMode: 'basic', decklistText: '', cmd1Card: null, cmd2Card: null,
    cmdSearchSlot: '', cmdSearchLoading: false, cmdSearchResults: [], cmdSearchError: ''
  };
  const startMode = draft.startMode || 'basic';
  const folders = getDeckFolders();
  const partnerCheck = (draft.partner && draft.cmd1Card && draft.cmd2Card)
    ? canPairAsCommanders(draft.cmd1Card, draft.cmd2Card)
    : null;

  const fallbackName = draft.cmd1
    ? (draft.partner && draft.cmd2 ? `${draft.cmd1} // ${draft.cmd2}` : draft.cmd1)
    : '';
  const candidateRawName = String(draft.name || '').trim() || String(fallbackName || '').trim();
  const candidateBorrowed = Boolean(draft.borrowed) || /\(emprestado\)/i.test(candidateRawName);
  const candidateBase = candidateRawName.replace(/\s*\((?:emprestado|borrowed)\)/gi, '').trim();
  const candidateKey = candidateBase ? (candidateBorrowed ? `${candidateBase} (emprestado)` : candidateBase) : '';
  const existingKeys = candidateKey
    ? [...Object.keys(getAllSavedDecklists()), ...getMatches().map(m => m && m.deck).filter(Boolean)]
    : [];
  const collidingKey = candidateKey ? findCollidingDeckKey(candidateKey, existingKeys) : '';
  const uniquePreview = collidingKey ? resolveUniqueNewDeckKey(candidateKey, existingKeys) : null;
  const collisionNoticeHtml = (collidingKey && uniquePreview && uniquePreview.renamed) ? `
    <div class="mt-1.5 px-2.5 py-1.5 rounded-lg bg-[#F1D27A]/55 border border-[#4E3626] text-[11px] font-bold leading-snug">
      ${esc(tr(
        `Você já tem um deck chamado "${collidingKey}". Seu deck original nunca será substituído — dê outro apelido ou o Bilio criará automaticamente como "${uniquePreview.deckKey}".`,
        `You already have a deck named "${collidingKey}". Your original deck will never be overwritten — pick another nickname or Bilio will create it as "${uniquePreview.deckKey}".`
      ))}
    </div>
  ` : '';

  const submitLabel = startMode === 'paste'
    ? tr('Salvar e Analisar Decklist →', 'Save & Analyze Decklist →')
    : (startMode === 'builder'
      ? tr('Criar e Abrir Bancada →', 'Create & Open Blueprint →')
      : tr('Salvar Deck →', 'Save Deck →'));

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
            <p class="text-xs font-medium text-muted mt-0.5">${tr('Busque seu comandante no Scryfall, escolha uma pasta e já cole sua decklist ou comece do 0 na Bancada de Construção.', 'Search your commander on Scryfall, pick a folder, and paste your decklist or start from scratch in the Deck Blueprint.')}</p>
          </div>
          <button type="button" data-close-new-deck="1" class="nb-btn px-2.5 py-1 text-xs shrink-0" aria-label="${esc(tr('Fechar', 'Close'))}">✕</button>
        </div>

        <div class="grid grid-cols-1 md:grid-cols-2 gap-3.5">
          <div>
            <div class="flex items-center justify-between gap-2 mb-1">
              <label for="new-deck-cmd1" class="text-xs font-extrabold">
                ${activeFmt.cmdFormat ? (draft.partner ? tr('Comandante 1 (busca Scryfall)', 'Commander 1 (Scryfall search)') : tr('Comandante (busca Scryfall)', 'Commander (Scryfall search)')) : tr('Carta-chave / Arquétipo', 'Key Card / Archetype')}
              </label>
              ${activeFmt.cmdFormat ? `
                <button type="button" data-new-deck-partner="1"
                  class="nb-pill px-2 py-0.5 text-xs ${draft.partner ? 'nb-pill-active' : ''}">
                  ${draft.partner ? '✓ Partner' : '+ Partner'}
                </button>
              ` : ''}
            </div>
            <div class="flex items-center gap-1.5">
              <input id="new-deck-cmd1" type="text" autocomplete="off" value="${esc(draft.cmd1)}"
                placeholder="${esc(activeFmt.cmdFormat ? tr('Digite p/ buscar no Scryfall (ex.: Atraxa, Zada, Urza...)', 'Type to search Scryfall (e.g. Atraxa, Zada, Urza...)') : tr('Ex.: Monastery Swiftspear...', 'e.g. Monastery Swiftspear...'))}"
                class="flex-1 min-w-0 px-3 py-2 text-xs" />
              <button type="button" data-search-new-cmd="cmd1"
                data-tip="${esc(tr('Buscar comandante no Scryfall', 'Search commander on Scryfall'))}"
                class="nb-btn px-2.5 py-2 text-xs inline-flex items-center gap-1 shrink-0">
                ${decksIcon('search', 13)}
                <span class="hidden sm:inline">${esc(tr('Buscar', 'Search'))}</span>
              </button>
            </div>
            ${renderSelectedCmdChip(draft.cmd1Card, 'cmd1')}
            ${renderNewCmdSearchDropdown('cmd1', draft)}
          </div>

          ${draft.partner && activeFmt.cmdFormat ? `
            <div>
              <label for="new-deck-cmd2" class="block text-xs font-extrabold mb-1">${tr('Comandante 2 (Partner · Scryfall)', 'Commander 2 (Partner · Scryfall)')}</label>
              <div class="flex items-center gap-1.5">
                <input id="new-deck-cmd2" type="text" autocomplete="off" value="${esc(draft.cmd2)}"
                  placeholder="${esc(tr('Digite p/ buscar o Partner no Scryfall...', 'Type to search Partner on Scryfall...'))}"
                  class="flex-1 min-w-0 px-3 py-2 text-xs" />
                <button type="button" data-search-new-cmd="cmd2"
                  class="nb-btn px-2.5 py-2 text-xs inline-flex items-center gap-1 shrink-0">
                  ${decksIcon('search', 13)}
                  <span class="hidden sm:inline">${esc(tr('Buscar', 'Search'))}</span>
                </button>
              </div>
              ${renderSelectedCmdChip(draft.cmd2Card, 'cmd2')}
              ${renderNewCmdSearchDropdown('cmd2', draft)}
              ${partnerCheck && !partnerCheck.ok ? `
                <div class="mt-1.5 px-2.5 py-1.5 rounded-lg bg-[#F6DFD7] border border-[#4E3626] text-[11px] font-bold">
                  ${esc(tr('Atenção: estes dois comandantes não parecem ter Partner / Background / Doctor\'s Companion compatível.', 'Warning: these two commanders do not appear to share a compatible Partner / Background / Doctor\'s Companion pairing.'))}
                </div>
              ` : ''}
            </div>
          ` : `
            <div>
              <div class="flex items-center justify-between gap-2 mb-1">
                <label for="new-deck-name" class="text-xs font-extrabold">${tr('Nome do Deck', 'Deck Name')} *</label>
                <label class="inline-flex items-center gap-1.5 text-xs font-bold cursor-pointer select-none">
                  <input id="new-deck-borrowed" type="checkbox" ${draft.borrowed ? 'checked' : ''} class="accent-[#4E3626]" />
                  ${tr('Emprestado', 'Borrowed')}
                </label>
              </div>
              <input id="new-deck-name" type="text" value="${esc(draft.name)}"
                placeholder="${esc(activeFmt.cmdFormat ? tr('Preenchido pelo comandante ou dê um apelido', 'Auto-filled from commander or enter a nickname') : tr('Ex.: Mono Red Burn, Dimir Tempo...', 'e.g. Mono Red Burn, Dimir Tempo...'))}"
                class="w-full px-3 py-2 text-xs" />
              ${collisionNoticeHtml}
            </div>
          `}

          ${draft.partner && activeFmt.cmdFormat ? `
            <div>
              <div class="flex items-center justify-between gap-2 mb-1">
                <label for="new-deck-name" class="text-xs font-extrabold">${tr('Nome do Deck', 'Deck Name')} *</label>
                <label class="inline-flex items-center gap-1.5 text-xs font-bold cursor-pointer select-none">
                  <input id="new-deck-borrowed" type="checkbox" ${draft.borrowed ? 'checked' : ''} class="accent-[#4E3626]" />
                  ${tr('Emprestado', 'Borrowed')}
                </label>
              </div>
              <input id="new-deck-name" type="text" value="${esc(draft.name)}"
                placeholder="${esc(tr('Preenchido pelos comandantes ou dê um apelido', 'Auto-filled from commanders or enter a nickname'))}"
                class="w-full px-3 py-2 text-xs" />
              ${collisionNoticeHtml}
            </div>
          ` : ''}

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

          <div class="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            <div>
              <label for="new-deck-folder" class="block text-xs font-extrabold mb-1">${tr('Pasta', 'Folder')} <span class="font-medium text-muted">(${tr('opcional', 'optional')})</span></label>
              <input id="new-deck-folder" type="text" list="bilio-folders-datalist" value="${esc(draft.folder || '')}"
                placeholder="${esc(tr('Ex.: Casuais, Favoritos, cEDH...', 'e.g. Casual, Favorites, cEDH...'))}"
                class="w-full px-3 py-2 text-xs" />
              <datalist id="bilio-folders-datalist">
                ${folders.map(f => `<option value="${esc(f)}"></option>`).join('')}
              </datalist>
            </div>
            <div>
              <label for="new-deck-url" class="block text-xs font-extrabold mb-1">${tr('Link externo', 'External URL')} <span class="font-medium text-muted">(${tr('opcional', 'optional')})</span></label>
              <input id="new-deck-url" type="url" value="${esc(draft.url)}" placeholder="https://moxfield.com/decks/..." class="w-full px-3 py-2 text-xs" />
            </div>
          </div>
        </div>

        <!-- How to start building this deck -->
        <div class="nb-subtle p-3.5 space-y-3">
          <div class="flex items-center justify-between gap-2 flex-wrap">
            <span class="text-xs font-black uppercase tracking-wider text-muted">${esc(tr('Como você quer começar este deck?', 'How would you like to start this deck?'))}</span>
          </div>
          <div class="grid grid-cols-1 sm:grid-cols-3 gap-2">
            <button type="button" data-new-deck-start="basic"
              class="text-left p-2.5 rounded-xl border-2 border-[#4E3626] cursor-pointer transition-all ${startMode === 'basic' ? 'bg-[#F1D27A] shadow-[2px_2px_0_#4E3626]' : 'bg-[#FCF8F0] hover:bg-[#F3ECE0]'}">
              <div class="text-xs font-black flex items-center gap-1.5">${decksIcon('plus', 13)} <span>${esc(tr('Apenas registrar', 'Register only'))}</span></div>
              <div class="text-[11px] font-semibold text-muted mt-0.5">${esc(tr('Cria na garagem pronto para reportar partidas.', 'Adds to your shelf ready to log matches.'))}</div>
            </button>
            <button type="button" data-new-deck-start="paste"
              class="text-left p-2.5 rounded-xl border-2 border-[#4E3626] cursor-pointer transition-all ${startMode === 'paste' ? 'bg-[#F1D27A] shadow-[2px_2px_0_#4E3626]' : 'bg-[#FCF8F0] hover:bg-[#F3ECE0]'}">
              <div class="text-xs font-black flex items-center gap-1.5">${decksIcon('list', 13)} <span>${esc(tr('Colar Decklist', 'Paste Decklist'))}</span></div>
              <div class="text-[11px] font-semibold text-muted mt-0.5">${esc(tr('Cole do Moxfield/Archidekt/MTGO e já calcule Bracket & Raio-X.', 'Paste from Moxfield/Archidekt/MTGO and compute Bracket & X-Ray.'))}</div>
            </button>
            <button type="button" data-new-deck-start="builder"
              class="text-left p-2.5 rounded-xl border-2 border-[#4E3626] cursor-pointer transition-all ${startMode === 'builder' ? 'bg-[#C8CF7A] shadow-[2px_2px_0_#4E3626]' : 'bg-[#FCF8F0] hover:bg-[#F3ECE0]'}">
              <div class="text-xs font-black flex items-center gap-1.5">${decksIcon('layers', 13)} <span>${esc(tr('Começar do 0 na Bancada', 'Build from 0 in Blueprint'))}</span></div>
              <div class="text-[11px] font-semibold text-muted mt-0.5">${esc(tr('Abre a Bancada de Construção (Terrenos, Ramp, Draw, Interação e 8×8) já com o comandante.', 'Opens Deck Blueprint (Lands, Ramp, Draw, Interaction & 8×8) with your commander ready.'))}</div>
            </button>
          </div>

          ${startMode === 'paste' ? `
            <div class="space-y-1.5 pt-1">
              <label for="new-deck-list-input" class="block text-xs font-extrabold">${esc(tr('Cole sua decklist (Moxfield, Archidekt, Arena ou MTGO)', 'Paste your decklist (Moxfield, Archidekt, Arena or MTGO)'))}</label>
              <textarea id="new-deck-list-input" rows="6"
                placeholder="${esc(tr('Ex.:\nCommander\n1 Zada, Hedron Grinder\n\nDeck\n1 Sol Ring\n1 Arcane Signet\n35 Mountain', 'e.g.:\nCommander\n1 Zada, Hedron Grinder\n\nDeck\n1 Sol Ring\n1 Arcane Signet\n35 Mountain'))}"
                class="w-full p-2.5 text-xs font-mono bg-[#FCF8F0] leading-relaxed">${esc(draft.decklistText || '')}</textarea>
            </div>
          ` : ''}

          ${startMode === 'builder' ? `
            <div class="p-2.5 rounded-lg bg-[#FCF8F0] border border-[#4E3626] text-[11px] font-semibold leading-relaxed">
              ${esc(tr(
                'Ao clicar em Criar, seu comandante já entra na Zona de Comando e a Bancada de Construção abre com busca no Scryfall filtrada pela identidade de cor e metas de Terrenos, Ramp, Card Draw, Interação e Tema (8×8).',
                'On Create, your commander starts in the Command Zone and Deck Blueprint opens with color-identity Scryfall search and Lands, Ramp, Card Draw, Interaction & Theme (8×8) targets.'
              ))}
            </div>
          ` : ''}
        </div>

        <div class="flex items-center justify-end gap-2 pt-2 border-t-2 border-[#DCCBAE]">
          <button type="button" data-close-new-deck="1" class="nb-btn px-3.5 py-2 text-xs">${tr('Cancelar', 'Cancel')}</button>
          <button type="button" id="btn-save-new-deck" class="nb-btn nb-btn-yellow px-4 py-2 text-xs">${esc(submitLabel)}</button>
        </div>
      </div>
    </div>
  `;
}

function renderFoldersAndBracketBar({ folderList, folderCounts, bracketCounts, hasAnyBracket, allProfileDecks }) {
  const activeFolder = state.deckFolderFilter || 'all';
  const activeBracket = state.deckBracketFilter || 'all';
  const isSpecificFolderActive = activeFolder !== 'all' && activeFolder !== '__none__' && activeFolder !== '__flat__';
  const editTarget = state.deckFolderEditTarget && folderList.some(f => f.toLowerCase() === state.deckFolderEditTarget.toLowerCase())
    ? folderList.find(f => f.toLowerCase() === state.deckFolderEditTarget.toLowerCase())
    : '';
  const sortedDecksForChecklist = editTarget
    ? (allProfileDecks || []).slice().sort((a, b) => deckDisplayName(a.deck).localeCompare(deckDisplayName(b.deck), 'pt-BR'))
    : [];

  return `
    <div class="nb-card-sm p-3 space-y-2.5">
      <!-- Folders Row -->
      <div class="flex items-center justify-between gap-2 flex-wrap">
        <div class="flex items-center gap-1.5 flex-wrap">
          <span class="text-xs font-black text-muted inline-flex items-center gap-1 mr-0.5">
            ${decksIcon('folder', 13)}
            <span>${esc(tr('Pastas:', 'Folders:'))}</span>
          </span>
          <button type="button" data-deck-folder-filter="all"
            class="nb-pill px-2.5 py-1 text-xs ${activeFolder === 'all' ? 'nb-pill-active' : ''}">
            ${folderList.length ? esc(tr(`Garagem (${folderList.length} ${folderList.length === 1 ? 'pasta' : 'pastas'})`, `Garage (${folderList.length} ${folderList.length === 1 ? 'folder' : 'folders'})`)) : esc(tr(`Todas (${folderCounts.__all__ || 0})`, `All (${folderCounts.__all__ || 0})`))}
          </button>
          ${folderList.map(f => `
            <button type="button" data-deck-folder-filter="${esc(f)}"
              class="nb-pill px-2.5 py-1 text-xs inline-flex items-center gap-1 ${activeFolder.toLowerCase() === f.toLowerCase() ? 'nb-pill-active' : ''}">
              ${decksIcon('folder', 11)}
              <span>${esc(f)}</span>
              <span class="opacity-75 tabular-nums">(${folderCounts[f] || 0})</span>
            </button>
          `).join('')}
          ${folderList.length ? `
            <button type="button" data-deck-folder-filter="__flat__"
              data-tip="${esc(tr('Ver todos os decks juntos (incluindo os que estão dentro de pastas)', 'Show all decks in a flat list (including decks inside folders)'))}"
              class="nb-pill px-2.5 py-1 text-xs ${activeFolder === '__flat__' ? 'nb-pill-active' : ''}">
              ${esc(tr('Ver todos', 'Show all'))} (${folderCounts.__all__ || 0})
            </button>
          ` : ''}
        </div>
        <div class="inline-flex items-center gap-1.5 flex-wrap shrink-0">
          ${isSpecificFolderActive ? `
            <button type="button" data-edit-folder-decks="${esc(activeFolder)}"
              class="nb-btn ${editTarget.toLowerCase() === activeFolder.toLowerCase() ? 'nb-btn-black' : 'nb-btn-yellow'} px-2.5 py-1 text-[11px] inline-flex items-center gap-1">
              ${decksIcon('plus', 12)}
              <span>${esc(tr('Adicionar / remover decks', 'Add / remove decks'))}</span>
            </button>
          ` : ''}
          <button type="button" data-toggle-folder-manager="1"
            class="nb-btn px-2.5 py-1 text-[11px] inline-flex items-center gap-1 ${state.showDeckFolderManager ? 'nb-btn-black' : ''}">
            ${decksIcon(state.showDeckFolderManager ? 'sliders' : 'plus', 12)}
            <span>${esc(folderList.length ? tr('Gerenciar pastas', 'Manage folders') : tr('Nova pasta', 'New folder'))}</span>
          </button>
        </div>
      </div>

      ${state.showDeckFolderManager ? `
        <div class="nb-subtle p-3 space-y-2.5">
          <div class="flex items-center gap-2 flex-wrap">
            <input id="deck-folder-new-input" type="text" value="${esc(state.deckFolderNewInput || '')}" maxlength="36"
              placeholder="${esc(tr('Nome da nova pasta (ex.: Casuais, Favoritos, cEDH, Em Teste...)', 'New folder name (e.g. Casual, Favorites, cEDH, Brewing...)'))}"
              class="w-full sm:flex-1 min-w-0 px-2.5 py-1.5 text-xs bg-[#FCF8F0]" />
            <button type="button" id="btn-create-deck-folder" class="nb-btn nb-btn-yellow px-3 py-1.5 text-xs inline-flex items-center gap-1 shrink-0">
              ${decksIcon('plus', 12)}
              <span>${esc(tr('Criar pasta', 'Create folder'))}</span>
            </button>
          </div>
          ${folderList.length ? `
            <div class="flex items-center gap-1.5 flex-wrap pt-1 border-t border-[#DCCBAE]">
              ${folderList.map(f => {
                const isEditing = editTarget.toLowerCase() === f.toLowerCase();
                return `
                  <div class="inline-flex items-center gap-1 px-2 py-1 rounded-lg ${isEditing ? 'bg-[#F1D27A]' : 'bg-[#FCF8F0]'} border border-[#4E3626] text-xs font-extrabold">
                    ${decksIcon('folder', 11)}
                    <span>${esc(f)}</span>
                    <span class="text-[10px] text-muted tabular-nums">(${folderCounts[f] || 0})</span>
                    <button type="button" data-edit-folder-decks="${esc(f)}"
                      data-tip="${esc(tr('Adicionar ou remover decks nesta pasta', 'Add or remove decks in this folder'))}"
                      class="ml-1 px-1.5 py-0.5 rounded bg-[#C8CF7A] text-[#263117] border border-[#4E3626] text-[10px] font-black hover:brightness-95 cursor-pointer">
                      ${esc(isEditing ? tr('Fechar', 'Close') : tr('Decks', 'Decks'))}
                    </button>
                    <button type="button" data-rename-deck-folder="${esc(f)}"
                      data-tip="${esc(tr('Renomear pasta', 'Rename folder'))}"
                      class="p-0.5 rounded hover:bg-[#F1D27A] cursor-pointer" aria-label="${esc(tr('Renomear pasta', 'Rename folder'))}">
                      ${decksIcon('edit', 11)}
                    </button>
                    <button type="button" data-delete-deck-folder="${esc(f)}"
                      data-tip="${esc(tr('Excluir pasta (os decks não são apagados)', 'Delete folder (decks are kept)'))}"
                      class="p-0.5 rounded hover:bg-[#F6DFD7] text-[#D7653A] cursor-pointer" aria-label="${esc(tr('Excluir pasta', 'Delete folder'))}">
                      ${decksIcon('trash', 11)}
                    </button>
                  </div>
                `;
              }).join('')}
            </div>
          ` : `
            <p class="text-[11px] font-semibold text-muted">${esc(tr('Crie pastas para organizar seus decks. Depois clique em "Decks" na pasta ou no ícone de pasta em qualquer deck para adicionar ou remover.', 'Create folders to group decks. Then click "Decks" on a folder or the folder icon on any deck card to add or remove decks.'))}</p>
          `}
        </div>
      ` : ''}

      ${editTarget ? `
        <div class="nb-subtle p-3 space-y-2.5 border-2 border-[#4E3626]">
          <div class="flex items-center justify-between gap-2 flex-wrap">
            <div class="flex items-center gap-1.5 flex-wrap">
              <span class="px-2 py-0.5 rounded text-[10px] badge-pop-yellow inline-flex items-center gap-1">${decksIcon('folder', 10)} ${esc(editTarget)}</span>
              <span class="text-xs font-black">${esc(tr('Clique nos decks abaixo para adicionar ou remover desta pasta', 'Click decks below to add or remove from this folder'))}</span>
            </div>
            <button type="button" data-close-folder-decks="1" class="nb-btn px-2 py-0.5 text-[11px]">${esc(tr('Concluir ✓', 'Done ✓'))}</button>
          </div>
          ${sortedDecksForChecklist.length ? `
            <div class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-1.5 max-h-60 overflow-y-auto scroll-thin pr-1">
              ${sortedDecksForChecklist.map(d => {
                const curF = getDeckFolder(d.deck);
                const inThis = curF.toLowerCase() === editTarget.toLowerCase();
                const inOther = curF && !inThis;
                return `
                  <button type="button" data-toggle-deck-in-folder="${esc(d.deck)}" data-target-folder="${esc(editTarget)}"
                    class="px-2.5 py-1.5 rounded-lg text-left text-xs font-extrabold border border-[#4E3626] flex items-center justify-between gap-2 cursor-pointer transition-colors ${inThis ? 'bg-[#C8CF7A] text-[#263117] shadow-[1px_1px_0_#4E3626]' : 'bg-[#FCF8F0] hover:bg-[#F1D27A]/50'}">
                    <span class="inline-flex items-center gap-2 min-w-0">
                      <span class="w-4 h-4 rounded border-[1.5px] border-[#4E3626] inline-flex items-center justify-center text-[10px] font-black shrink-0 ${inThis ? 'bg-[#4E3626] text-[#F1D27A]' : 'bg-[#FCF8F0]'}">${inThis ? '✓' : ''}</span>
                      <span class="truncate">${esc(deckDisplayName(d.deck))}</span>
                    </span>
                    ${inOther ? `<span class="text-[10px] font-bold text-muted shrink-0 truncate max-w-[85px]" title="${esc(curF)}">(${esc(curF)})</span>` : ''}
                  </button>
                `;
              }).join('')}
            </div>
          ` : `
            <p class="text-[11px] font-semibold text-muted">${esc(tr('Cadastre decks primeiro para organizá-los nesta pasta.', 'Register decks first to organize them into this folder.'))}</p>
          `}
        </div>
      ` : ''}

      <!-- Bracket Filter Row (auto-appears once at least 1 deck has an analyzed Bracket) -->
      ${hasAnyBracket ? `
        <div class="flex items-center gap-1.5 flex-wrap pt-2 border-t border-[#DCCBAE]">
          <span class="text-xs font-black text-muted mr-0.5">Bracket:</span>
          <button type="button" data-deck-bracket-filter="all"
            class="nb-pill px-2.5 py-1 text-xs ${activeBracket === 'all' ? 'nb-pill-active' : ''}">
            ${esc(tr('Todos', 'All'))}
          </button>
          ${[1, 2, 3, 4, 5].map(num => {
            const cnt = bracketCounts[num] || 0;
            const isActive = activeBracket === String(num);
            if (!cnt && !isActive) return '';
            const bd = getBracketDef(num);
            return `
              <button type="button" data-deck-bracket-filter="${num}"
                data-tip="${esc(`B${num} — ${isEn() ? bd.nameEn : bd.namePt}: ${isEn() ? bd.summaryEn : bd.summaryPt}`)}" data-tip-fast="1"
                class="nb-pill px-2.5 py-1 text-xs tabular-nums ${isActive ? 'nb-pill-active' : ''}"
                style="${bracketFilterStyle(num, isActive)}">
                B${num} · ${esc(isEn() ? bd.nameEn : bd.namePt)} (${cnt})
              </button>
            `;
          }).join('')}
          ${bracketCounts.none > 0 ? `
            <button type="button" data-deck-bracket-filter="none"
              class="nb-pill px-2.5 py-1 text-xs ${activeBracket === 'none' ? 'nb-pill-active' : ''}">
              ${esc(tr('Sem Bracket', 'No Bracket'))} (${bracketCounts.none})
            </button>
          ` : ''}
        </div>
      ` : ''}
    </div>
  `;
}

function renderVisualFolderGrid(folderSummaries) {
  if (!Array.isArray(folderSummaries) || !folderSummaries.length) return '';
  return `
    <section class="space-y-3">
      <div class="flex items-center justify-between gap-2 flex-wrap">
        <div class="flex items-center gap-2">
          <span class="px-2 py-0.5 rounded text-xs badge-pop-yellow inline-flex items-center gap-1">${decksIcon('folder', 11)} ${esc(tr('PASTAS', 'FOLDERS'))}</span>
          <h2 class="text-sm font-black">${esc(tr(`Minhas Pastas (${folderSummaries.length})`, `My Folders (${folderSummaries.length})`))}</h2>
        </div>
        <span class="text-xs font-semibold text-muted">${esc(tr('Clique em uma pasta para abrir os decks guardados nela', 'Click any folder to open the decks inside'))}</span>
      </div>
      <div class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
        ${folderSummaries.map(fs => {
          const tabColor = fs.games > 0 && fs.wr >= 0.55 ? '#C8CF7A' : '#E2A64B';
          const rem = Math.max(0, fs.deckCount - fs.previewDecks.length);
          return `
            <div data-open-deck-folder="${esc(fs.name)}" class="nb-folder nb-folder-clickable min-w-0">
              <div class="nb-folder-tab" style="background:${tabColor}"></div>
              <div class="nb-folder-body p-3.5 flex flex-col justify-between gap-3 overflow-hidden">
                <div class="flex items-start gap-3 min-w-0">
                  <div class="nb-icon-box" style="background:${tabColor}; color:#4E3626">${decksIcon('folder', 20)}</div>
                  <div class="min-w-0 flex-1">
                    <div class="flex items-center justify-between gap-1.5">
                      <span class="text-xs font-bold text-muted tabular-nums">${fs.deckCount} ${esc(tr(fs.deckCount === 1 ? 'deck' : 'decks', fs.deckCount === 1 ? 'deck' : 'decks'))}</span>
                      <button type="button" data-edit-folder-decks="${esc(fs.name)}"
                        data-tip="${esc(tr('Adicionar ou remover decks desta pasta', 'Add or remove decks in this folder'))}"
                        class="px-2 py-0.5 rounded text-[10px] font-black border border-[#4E3626] bg-[#F3ECE0] hover:bg-[#F1D27A] cursor-pointer shrink-0">
                        ${esc(tr('+ Decks', '+ Decks'))}
                      </button>
                    </div>
                    <div class="text-base font-black leading-snug truncate mt-0.5" title="${esc(fs.name)}">${esc(fs.name)}</div>
                    <div class="flex items-baseline gap-2 flex-wrap mt-0.5">
                      ${fs.games > 0 ? `
                        <span class="text-sm font-black tabular-nums ${wrClass(fs.wr)}">${fmtPct(fs.wr)}</span>
                        <span class="text-xs font-bold text-muted tabular-nums">${fmtRecord(fs.w, fs.l, fs.d)} · ${fs.games} ${esc(tr(fs.games === 1 ? 'jogo' : 'jogos', fs.games === 1 ? 'game' : 'games'))}</span>
                      ` : `
                        <span class="text-xs font-bold text-muted">${esc(tr('Sem partidas ainda', 'No matches yet'))}</span>
                      `}
                    </div>
                  </div>
                </div>

                ${fs.previewDecks.length ? `
                  <div class="flex items-center gap-1 flex-wrap">
                    ${fs.previewDecks.map(d => `
                      <span class="px-1.5 py-0.2 rounded text-[10px] font-bold bg-[#F3ECE0] border border-[#DCCBAE] truncate max-w-[140px]">${esc(deckDisplayName(d.deck))}</span>
                    `).join('')}
                    ${rem > 0 ? `<span class="text-[10px] font-black text-muted">+${rem}</span>` : ''}
                  </div>
                ` : `
                  <div class="text-[11px] font-semibold text-muted">${esc(tr('Pasta vazia · clique para adicionar decks', 'Empty folder · click to add decks'))}</div>
                `}

                <div class="flex items-center justify-between gap-2 pt-2 border-t-2 border-[#DCCBAE] text-xs font-extrabold">
                  <span>${esc(tr('Abrir pasta', 'Open folder'))}</span>
                  <span class="opacity-70">→</span>
                </div>
              </div>
            </div>
          `;
        }).join('')}
      </div>
    </section>
  `;
}

function renderOpenFolderBanner(openFolderSummary) {
  if (!openFolderSummary) return '';
  const fs = openFolderSummary;
  return `
    <div class="nb-card-sm p-3.5 bg-[#F6EDD6] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
      <div class="flex items-center gap-2.5 flex-wrap min-w-0">
        <button type="button" data-deck-folder-filter="all" class="nb-btn px-3 py-1.5 text-xs inline-flex items-center gap-1.5 shrink-0">
          <span>←</span>
          <span>${esc(tr('Voltar para Decks', 'Back to Decks'))}</span>
        </button>
        <div class="min-w-0">
          <div class="flex items-center gap-1.5 flex-wrap">
            <span class="inline-flex items-center gap-1 text-base font-black leading-tight">${decksIcon('folder', 15)} ${esc(fs.name)}</span>
            <span class="px-1.5 py-0.2 rounded text-[10px] badge-pop-yellow tabular-nums">${fs.deckCount} ${esc(tr(fs.deckCount === 1 ? 'deck' : 'decks', fs.deckCount === 1 ? 'deck' : 'decks'))}</span>
          </div>
          <div class="text-xs font-bold text-muted">
            ${fs.games > 0
              ? `${fs.games} ${esc(tr(fs.games === 1 ? 'partida' : 'partidas', fs.games === 1 ? 'match' : 'matches'))} · ${fmtRecord(fs.w, fs.l, fs.d)} · ${fmtPct(fs.wr)} WR`
              : esc(tr('Decks organizados nesta pasta', 'Decks organized in this folder'))}
          </div>
        </div>
      </div>
      <div class="flex items-center gap-1.5 flex-wrap shrink-0">
        <button type="button" data-edit-folder-decks="${esc(fs.name)}" class="nb-btn nb-btn-yellow px-2.5 py-1 text-xs inline-flex items-center gap-1">
          ${decksIcon('plus', 12)}
          <span>${esc(tr('Adicionar / remover decks', 'Add / remove decks'))}</span>
        </button>
        <button type="button" data-rename-deck-folder="${esc(fs.name)}" class="nb-btn px-2.5 py-1 text-xs inline-flex items-center gap-1">
          ${decksIcon('edit', 12)}
          <span>${esc(tr('Renomear', 'Rename'))}</span>
        </button>
        <button type="button" data-delete-deck-folder="${esc(fs.name)}" class="nb-btn px-2.5 py-1 text-xs text-[#D7653A] inline-flex items-center gap-1">
          ${decksIcon('trash', 12)}
          <span>${esc(tr('Excluir', 'Delete'))}</span>
        </button>
      </div>
    </div>
  `;
}

export function renderDecks(filtered) {
  const activeFmt = getActiveFormat();
  const {
    totalBeforeMin,
    totalUnfilteredDecks,
    allProfileDecks,
    visibleDecks,
    splitHonorable,
    mainDecks,
    honorableDecks,
    showWeighted,
    activeDeckObj,
    folderList,
    folderCounts,
    folderSummaries,
    isFolderRootView,
    isOpenFolderView,
    openFolderSummary,
    bracketCounts,
    hasAnyBracket
  } = prepareDeckLists(filtered);

  // Dedicated Deck Page view when a deck is opened!
  if (activeDeckObj) {
    return `${renderDeckDetailPage(activeDeckObj)}${renderDeckGuideModal()}`;
  }

  // Empty Deck Garage (only when user truly has 0 decks in this format)
  const hasDeckLevelFilter = Boolean(
    state.deckSearch.trim()
    || state.onlyFavorites
    || (state.deckFolderFilter && state.deckFolderFilter !== 'all')
    || (state.deckBracketFilter && state.deckBracketFilter !== 'all')
  );
  if (!totalUnfilteredDecks && !hasDeckLevelFilter) {
    return `
      ${renderDeckGuideHintBanner()}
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
      ${renderDeckGuideModal()}
    `;
  }

  // Scatter SVG (only decks with 1+ games; on folder root view include all profile decks so chart stays complete)
  const scatterSource = isFolderRootView ? allProfileDecks : visibleDecks;
  const playedDecks = scatterSource.filter(d => d.games > 0);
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
                          ${getDeckFolder(d.deck) ? `<span class="inline-flex items-center gap-0.5 px-1.5 py-0.2 rounded text-[10px] font-black border border-[#4E3626] bg-[#F3ECE0]">${decksIcon('folder', 10)} ${esc(getDeckFolder(d.deck))}</span>` : ''}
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

  const isAsc = state.deckSortDir === 'asc';
  const dirLabel = state.deckSort === 'name'
    ? (isAsc ? 'A → Z' : 'Z → A')
    : (isAsc ? tr('Crescente', 'Ascending') : tr('Decrescente', 'Descending'));
  const dirArrowSvg = isAsc
    ? '<svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><line x1="12" y1="19" x2="12" y2="5"/><polyline points="5 12 12 5 19 12"/></svg>'
    : '<svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><line x1="12" y1="5" x2="12" y2="19"/><polyline points="19 12 12 19 5 12"/></svg>';
  const activeFolderEmpty = isOpenFolderView;

  const activeGarageFiltersCount = (state.deckMinGames > 0 ? 1 : 0)
    + (state.onlyFavorites ? 1 : 0)
    + (state.deckBracketFilter && state.deckBracketFilter !== 'all' ? 1 : 0)
    + (state.deckFolderFilter && state.deckFolderFilter !== 'all' ? 1 : 0);
  const drawerOpen = Boolean(state.deckGarageFiltersOpen || state.showDeckFolderManager || state.deckFolderEditTarget);

  return `
    <!-- Clean 1-Row Primary Garage Bar (Rule 1-2-3: CTA + Search + Filters/Sort + Guide) -->
    <div class="nb-card-sm p-3.5 space-y-3">
      <div class="flex items-center justify-between gap-2 flex-wrap">
        <div class="flex items-center gap-2 flex-wrap flex-1 min-w-0">
          <button type="button" data-toggle-new-deck="1" class="nb-btn ${state.showNewDeckForm ? 'nb-btn-black' : 'nb-btn-yellow'} px-3.5 py-1.5 text-xs shrink-0">
            ${state.showNewDeckForm ? tr('Fechar ×', 'Close ×') : tr('+ Novo Deck', '+ New Deck')}
          </button>
          <input id="deck-search" type="search" value="${esc(state.deckSearch)}" placeholder="${esc(tr('Buscar deck ou comandante...', 'Search deck or commander...'))}" class="px-3 py-1.5 text-xs flex-1 min-w-[160px] sm:max-w-xs" />
        </div>
        <div class="flex items-center gap-1.5 shrink-0">
          <button type="button" data-toggle-garage-filters="1"
            aria-expanded="${drawerOpen ? 'true' : 'false'}"
            class="nb-btn ${(drawerOpen || activeGarageFiltersCount > 0) ? 'nb-btn-yellow' : ''} px-3 py-1.5 text-xs inline-flex items-center gap-1.5">
            ${decksIcon('sliders', 13)}
            <span>${esc(tr('Filtros & Ordem', 'Filters & Sort'))}</span>
            ${activeGarageFiltersCount > 0 ? `<span class="px-1.5 py-0.2 rounded-full text-[10px] font-black bg-[#4E3626] text-[#F1D27A] tabular-nums">${activeGarageFiltersCount}</span>` : ''}
          </button>
          <button type="button" data-open-deck-guide="0"
            data-tip="${esc(tr('Abrir guia rápido de como criar e montar decks no Bilio', 'Open quick guide on creating and building decks in Bilio'))}"
            class="nb-btn px-2.5 py-1.5 text-xs inline-flex items-center gap-1">
            ${decksIcon('help', 13)}
            <span class="hidden sm:inline">${esc(tr('Como usar', 'How to use'))}</span>
          </button>
        </div>
      </div>

      ${!drawerOpen && activeGarageFiltersCount > 0 ? `
        <div class="flex items-center justify-between gap-2 flex-wrap pt-2 border-t border-[#DCCBAE] text-[11px]">
          <div class="flex items-center gap-1.5 flex-wrap">
            <span class="font-black text-muted">${esc(tr('Filtros ativos:', 'Active filters:'))}</span>
            ${state.deckMinGames > 0 ? `<span class="px-2 py-0.5 rounded badge-pop-yellow font-black">${state.deckMinGames}+ ${esc(tr('jogos', 'games'))}</span>` : ''}
            ${state.onlyFavorites ? `<span class="px-2 py-0.5 rounded badge-pop-yellow font-black">★ ${esc(tr('Favoritos', 'Favorites'))}</span>` : ''}
            ${state.deckBracketFilter && state.deckBracketFilter !== 'all' ? `<span class="px-2 py-0.5 rounded badge-pop-purple font-black">${state.deckBracketFilter === 'none' ? esc(tr('Sem Bracket', 'No Bracket')) : `Bracket B${esc(state.deckBracketFilter)}`}</span>` : ''}
            ${state.deckFolderFilter && state.deckFolderFilter !== 'all' ? `<span class="px-2 py-0.5 rounded badge-neutral font-black">${state.deckFolderFilter === '__flat__' ? esc(tr('Lista completa', 'All flat')) : esc(state.deckFolderFilter)}</span>` : ''}
          </div>
          <button type="button" data-reset-deck-filters="1" class="text-xs font-black underline text-[#D7653A] cursor-pointer">${esc(tr('Limpar filtros', 'Clear filters'))}</button>
        </div>
      ` : ''}

      ${drawerOpen ? `
        <div class="pt-3 border-t-2 border-[#DCCBAE] space-y-3">
          <!-- Row A: View + Sort -->
          <div class="flex items-center justify-between gap-2.5 flex-wrap text-xs">
            <div class="flex items-center gap-1.5 flex-wrap">
              <span class="font-black text-muted">${esc(tr('Visualização:', 'View:'))}</span>
              <button data-deck-view="cards" class="nb-pill px-2.5 py-1 text-xs ${state.deckView === 'cards' ? 'nb-pill-active' : ''}">${tr('Cards', 'Cards')}</button>
              <button data-deck-view="table" class="nb-pill px-2.5 py-1 text-xs ${state.deckView === 'table' ? 'nb-pill-active' : ''}">${tr('Tabela', 'Table')}</button>
            </div>
            <div class="flex items-center gap-1.5 flex-wrap">
              <span class="font-black text-muted">${esc(tr('Ordenar:', 'Sort:'))}</span>
              <select id="deck-sort" class="px-2.5 py-1 text-xs" aria-label="${esc(tr('Ordenar decks por', 'Sort decks by'))}">
                <option value="games" ${state.deckSort === 'games' ? 'selected' : ''}>${tr('Volume de jogos', 'Match volume')}</option>
                <option value="wr" ${state.deckSort === 'wr' ? 'selected' : ''}>${tr('Winrate (Taxa de Vitória)', 'Winrate')}</option>
                <option value="name" ${state.deckSort === 'name' ? 'selected' : ''}>${tr('Ordem alfabética', 'Alphabetical')}</option>
                <option value="weighted" ${state.deckSort === 'weighted' ? 'selected' : ''}>${tr('Desempenho Ponderado (Wilson)', 'Weighted Performance (Wilson)')}</option>
                <option value="fav" ${state.deckSort === 'fav' ? 'selected' : ''}>${tr('★ Favoritos', '★ Favorites')}</option>
                <option value="wins" ${state.deckSort === 'wins' ? 'selected' : ''}>${tr('Mais vitórias', 'Most wins')}</option>
              </select>
              <button type="button" data-toggle-deck-sort-dir="1"
                data-tip="${esc(isAsc ? tr('Ordem crescente — clique para inverter para decrescente', 'Ascending order — click to switch to descending') : tr('Ordem decrescente — clique para inverter para crescente', 'Descending order — click to switch to ascending'))}"
                class="nb-btn px-2.5 py-1 text-xs inline-flex items-center gap-1 shrink-0">
                ${dirArrowSvg}
                <span>${esc(dirLabel)}</span>
              </button>
            </div>
          </div>

          <!-- Row B: Min Games + Favorites -->
          <div class="flex items-center justify-between gap-2 flex-wrap pt-2 border-t border-[#DCCBAE] text-xs">
            <div class="flex items-center gap-1 flex-wrap">
              <span class="font-black text-muted mr-1">${tr('Mín. jogos:', 'Min. games:')}</span>
              ${[0, 1, 3, 5, 10].map(n => `
                <button data-min-games="${n}" class="nb-pill px-2.5 py-1 text-xs ${state.deckMinGames === n ? 'nb-pill-active' : ''}">${n === 0 ? tr('Todos', 'All') : `${n}+`}</button>
              `).join('')}
            </div>
            <button data-toggle-fav-filter="1" class="nb-pill px-2.5 py-1 text-xs ${state.onlyFavorites ? 'nb-pill-active' : ''}">★ ${tr('Só Favoritos', 'Favorites Only')} (${favInVisible})</button>
          </div>

          <!-- Row C: Folders & Bracket Filters -->
          <div class="pt-2 border-t border-[#DCCBAE]">
            ${renderFoldersAndBracketBar({ folderList, folderCounts, bracketCounts, hasAnyBracket, allProfileDecks })}
          </div>
        </div>
      ` : ''}
    </div>

    ${renderNewDeckPanel()}

    ${isOpenFolderView ? renderOpenFolderBanner(openFolderSummary) : ''}

    ${isFolderRootView ? renderVisualFolderGrid(folderSummaries) : ''}

    ${showWeighted ? `
      <div class="nb-subtle px-4 py-2.5 text-xs font-medium flex items-start gap-2">
        <span class="px-1.5 py-0.2 rounded badge-pop-yellow shrink-0">WILSON 90%</span>
        <span>${tr('Ordenando pelo <strong>Desempenho Ponderado (Win Rate × Volume)</strong>: decks consistentes com mais jogos prevalecem sobre amostras pequenas como 1V–0D.', 'Sorting by <strong>Weighted Performance (Win Rate × Volume)</strong>: consistent high-volume decks outrank tiny samples like 1W–0L.')}</span>
      </div>
    ` : ''}

    ${!visibleDecks.length ? (isFolderRootView ? `
      <div class="nb-subtle px-4 py-3 text-xs font-bold text-muted flex items-center justify-between gap-2 flex-wrap">
        <span>${esc(tr('Todos os seus decks estão organizados dentro das pastas acima! Clique em qualquer pasta para abri-los.', 'All your decks are organized inside the folders above! Click any folder to open them.'))}</span>
        <button type="button" data-deck-folder-filter="__flat__" class="nb-pill px-2.5 py-1 text-[11px]">${esc(tr('Ver todos em lista única', 'View all flat'))}</button>
      </div>
    ` : `
      <div class="nb-card p-8 text-center space-y-3">
        <div class="text-base font-black">${activeFolderEmpty ? esc(tr(`Nenhum deck na pasta "${state.deckFolderFilter}" ainda`, `No decks in "${state.deckFolderFilter}" yet`)) : tr('Nenhum deck encontrado para este filtro', 'No decks match this filter')}</div>
        <p class="text-xs font-medium text-muted">${activeFolderEmpty ? esc(tr('Adicione decks existentes a esta pasta com 1 clique ou cadastre um novo deck.', 'Add existing decks to this folder in 1 click or register a new deck.')) : tr('Ajuste a pasta, o Bracket, o mínimo de jogos ou clique em "+ Novo Deck" para cadastrar um deck.', 'Adjust folder, Bracket, min games, or click "+ New Deck" to add a deck.')}</p>
        <div class="flex items-center justify-center gap-2 flex-wrap">
          ${activeFolderEmpty ? `
            <button type="button" data-edit-folder-decks="${esc(state.deckFolderFilter)}" class="nb-btn nb-btn-green px-4 py-2 text-xs">
              ${esc(tr(`+ Adicionar decks à pasta "${state.deckFolderFilter}"`, `+ Add decks to "${state.deckFolderFilter}"`))}
            </button>
          ` : ''}
          <button type="button" data-reset-deck-filters="1" class="nb-btn nb-btn-yellow px-4 py-2 text-xs">${tr('Voltar para Decks', 'Back to Decks')}</button>
        </div>
      </div>
    `) : `
      <div class="space-y-5 min-w-0">
        <div class="space-y-3 ${isFolderRootView ? 'pt-3 border-t-2 border-dashed border-[#4E3626]/40' : ''}">
          ${isFolderRootView ? `
            <div class="flex items-center justify-between gap-2 flex-wrap">
              <div class="flex items-center gap-2">
                <h2 class="text-sm font-black">${esc(tr(`Decks fora de pastas (${visibleDecks.length})`, `Unfiled Decks (${visibleDecks.length})`))}</h2>
              </div>
              <span class="text-xs font-semibold text-muted">${esc(tr('Use o ícone de pasta no deck para movê-lo para dentro de uma pasta', 'Use the folder icon on any deck to move it into a folder'))}</span>
            </div>
          ` : (splitHonorable ? `
            <div class="flex items-center justify-between gap-2 flex-wrap">
              <div class="flex items-center gap-2">
                <span class="px-2 py-0.5 rounded text-xs badge-win">${tr('5+ JOGOS', '5+ GAMES')}</span>
                <h2 class="text-sm font-black">${tr('Ranking Principal', 'Main Ranking')} (${mainDecks.length} decks)</h2>
              </div>
              <span class="text-xs font-semibold text-muted">${tr('Clique em qualquer deck para abrir a página do deck', 'Click any deck to open its deck page')}</span>
            </div>
          ` : `
            <div class="text-xs font-bold text-muted px-0.5">
              ${esc(tr(`${visibleDecks.length} deck(s) · Clique em qualquer deck para abrir Resumo, Decklist visual e Análise`, `${visibleDecks.length} deck(s) · Click any deck to open Summary, Visual Decklist & Analysis`))}
            </div>
          `)}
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
      </div>
    `}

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
    ${renderDeckGuideModal()}
  `;
}
