import { state, getActiveFormat, setActiveFormat, setActiveTheme, toggleDarkModeTheme, saveLang, savePlayerName, resetProfileFilters } from '../../lib/state/store.js';
import { MTG_FORMAT_GROUPS, MTG_FORMATS } from '../../lib/config/formats.config.js';
import { MTG_THEMES, getThemeDef, isDarkTheme, hasExplicitThemeChoice } from '../../lib/config/themes.config.js';
import { isEn, tr, monthName } from '../../services/i18n.service.js';
import { getMatches, getFormatMatches, rebuildMatches } from '../../lib/data/matches.repository.js';
import { canAccessProFeatures } from '../../services/cloud/firebase.service.js';
import { renderManaIdentityHtml } from './mana-identity.view.js';
import { esc } from '../../lib/utils/formatters.js';
import { isSoundEnabled, toggleSoundEnabled, playBilioLogoBell } from '../../services/sound.service.js';
import { showToast } from './toast.js';

let bilioJingleAnimTimer = null;

export function triggerBilioLogoJingle() {
  playBilioLogoBell();
  const wrap = document.querySelector('.bilio-logo-wrap');
  if (!wrap) return;
  wrap.classList.remove('is-jingling');
  void wrap.offsetWidth;
  wrap.classList.add('is-jingling');
  if (bilioJingleAnimTimer) clearTimeout(bilioJingleAnimTimer);
  bilioJingleAnimTimer = setTimeout(() => {
    wrap.classList.remove('is-jingling');
    bilioJingleAnimTimer = null;
  }, 880);
}

function positionHeaderDropdown(dropEl, anchorBtn) {
  if (!dropEl || !anchorBtn || dropEl.classList.contains('hidden')) return;
  const vw = document.documentElement.clientWidth || window.innerWidth || 360;
  const vh = window.innerHeight || document.documentElement.clientHeight || 640;
  const pad = 12;
  const aRect = anchorBtn.getBoundingClientRect();
  const desiredW = dropEl.id === 'lang-dropdown' ? 196 : 296;
  const maxAvailW = Math.max(160, vw - pad * 2);
  const w = Math.min(desiredW, maxAvailW);
  const preferRight = (aRect.left + aRect.width / 2) > (vw / 2);
  let left = preferRight ? (aRect.right - w) : aRect.left;
  const maxLeft = Math.max(pad, vw - w - pad);
  if (left < pad) left = pad;
  if (left > maxLeft) left = maxLeft;

  const spaceBelow = vh - aRect.bottom - 16;
  const spaceAbove = aRect.top - 16;
  const openAbove = spaceBelow < 180 && spaceAbove > spaceBelow;
  const maxH = Math.max(150, Math.min(Math.round(vh * 0.72), Math.round(openAbove ? spaceAbove : spaceBelow)));

  dropEl.style.position = 'fixed';
  dropEl.style.zIndex = '95';
  dropEl.style.width = `${Math.round(w)}px`;
  dropEl.style.maxWidth = `${Math.round(maxAvailW)}px`;
  dropEl.style.left = `${Math.round(left)}px`;
  dropEl.style.right = 'auto';
  dropEl.style.marginTop = '0px';
  dropEl.style.maxHeight = `${maxH}px`;
  if (openAbove) {
    dropEl.style.top = 'auto';
    const clampedBottom = Math.max(pad, Math.min(vh - 160, Math.round(vh - aRect.top + 8)));
    dropEl.style.bottom = `${clampedBottom}px`;
  } else {
    const clampedTop = Math.max(pad, Math.min(vh - 160, Math.round(aRect.bottom + 8)));
    dropEl.style.top = `${clampedTop}px`;
    dropEl.style.bottom = 'auto';
  }
}

export function clampFloatingPopovers() {
  const vw = document.documentElement.clientWidth || window.innerWidth || 360;
  const pad = 12;
  const maxW = Math.max(160, vw - pad * 2);
  document.querySelectorAll('[data-deck-folder-card-popover], [data-dl-menu-box], #f-player-menu:not(.hidden)').forEach(el => {
    el.style.transform = '';
    el.style.maxWidth = `${Math.round(maxW)}px`;
    const rect = el.getBoundingClientRect();
    if (rect.width <= 0) return;
    let dx = 0;
    if (rect.right > vw - pad) dx -= (rect.right - (vw - pad));
    if (rect.left + dx < pad) dx += (pad - (rect.left + dx));
    if (dx !== 0) el.style.transform = `translateX(${Math.round(dx)}px)`;
  });
}

export function repositionOpenHeaderDropdowns() {
  if (state.formatMenuOpen) positionHeaderDropdown(document.getElementById('format-dropdown'), document.getElementById('btn-format-menu'));
  if (state.themeMenuOpen) positionHeaderDropdown(document.getElementById('theme-dropdown'), document.getElementById('btn-theme-menu'));
  if (state.langMenuOpen) positionHeaderDropdown(document.getElementById('lang-dropdown'), document.getElementById('btn-lang-menu'));
  clampFloatingPopovers();
}

export function syncHeaderAndI18n() {
  document.documentElement.lang = isEn() ? 'en' : 'pt-BR';
  const fmt = getActiveFormat();
  document.title = `Bilio — ${isEn() ? fmt.en : fmt.pt}`;

  const fmtBtn = document.getElementById('btn-format-menu');
  const fmtLbl = document.getElementById('format-label');
  const fmtChev = document.getElementById('format-chevron');
  const fmtDrop = document.getElementById('format-dropdown');
  if (fmtLbl) fmtLbl.textContent = fmt.badge;
  if (fmtBtn) {
    fmtBtn.setAttribute('aria-expanded', state.formatMenuOpen ? 'true' : 'false');
    fmtBtn.setAttribute('data-tip', tr(`Formato ativo: ${fmt.pt}. Clique para escolher outro formato de MTG.`, `Active format: ${fmt.en}. Click to switch MTG format.`));
  }
  if (fmtChev) fmtChev.style.transform = state.formatMenuOpen ? 'rotate(180deg)' : '';
  if (fmtDrop) {
    fmtDrop.classList.toggle('hidden', !state.formatMenuOpen);
    fmtDrop.innerHTML = MTG_FORMAT_GROUPS.map(g => `
      <div class="space-y-0.5">
        <div class="px-2 pt-1 pb-0.5 text-xs font-black uppercase tracking-wider text-muted">${esc(isEn() ? g.en : g.pt)}</div>
        ${g.items.map(item => {
          const active = item.key === state.format;
          const cnt = getFormatMatches(item.key).length;
          return `
            <button type="button" role="menuitem" data-set-format="${esc(item.key)}"
              class="w-full px-2.5 py-1.5 rounded-lg text-left flex items-center justify-between gap-2 cursor-pointer ${active ? 'bg-[#F1D27A] border-[1.5px] border-[#4E3626]' : 'hover:bg-[#F3ECE0]'}">
              <span class="min-w-0">
                <span class="block text-xs font-extrabold text-[#4E3626] leading-tight">${esc(isEn() ? item.en : item.pt)}</span>
                <span class="block text-xs font-medium text-muted leading-tight mt-0.5">${esc(isEn() ? item.descEn : item.descPt)}</span>
              </span>
              <span class="inline-flex items-center gap-1.5 shrink-0">
                ${cnt > 0 ? `<span class="px-1.5 py-0.2 rounded text-xs font-black tabular-nums ${active ? 'bg-[#FCF8F0] border border-[#4E3626] text-[#4E3626]' : 'badge-neutral'}">${cnt}</span>` : ''}
                <span class="font-black text-xs ${active ? 'text-[#4E3626]' : 'hidden'}">✓</span>
              </span>
            </button>
          `;
        }).join('')}
      </div>
    `).join('<div class="border-t border-[#DCCBAE]"></div>');
  }

  const playerWrap = document.getElementById('player-name-wrap');
  if (playerWrap) {
    const userSvg = '<svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2"/><circle cx="12" cy="7" r="4"/></svg>';
    if (state.editingPlayerName) {
      playerWrap.innerHTML = `
        <div class="inline-flex items-center gap-1">
          <input id="header-player-name-input" type="text" maxlength="40" value="${esc(state.playerName)}"
            placeholder="${esc(tr('Seu nome ou apelido...', 'Your name or nickname...'))}"
            class="px-2 py-0.5 text-xs w-36" />
          <button type="button" id="btn-save-header-player-name" class="nb-btn nb-btn-green px-2 py-0.5 text-xs" aria-label="${esc(tr('Salvar nome', 'Save name'))}">✓</button>
          <button type="button" id="btn-cancel-header-player-name" class="nb-btn px-2 py-0.5 text-xs" aria-label="${esc(tr('Cancelar', 'Cancel'))}">×</button>
        </div>
      `;
    } else if (state.playerName) {
      playerWrap.innerHTML = `
        <button type="button" id="btn-edit-player-name"
          data-tip="${esc(tr(`Jogador: ${state.playerName}. Clique para alterar seu nome no painel.`, `Player: ${state.playerName}. Click to edit your display name.`))}"
          class="px-2.5 py-0.5 rounded-md text-xs badge-pop-yellow inline-flex items-center gap-1.5 cursor-pointer hover:brightness-95 active:translate-y-px transition">
          ${userSvg}
          <span class="max-w-[140px] truncate">${esc(state.playerName)}</span>
        </button>
      `;
    } else {
      playerWrap.innerHTML = `
        <button type="button" id="btn-edit-player-name"
          data-tip="${esc(tr('Informe seu nome ou apelido para aparecer no topo do painel e nos prints.', 'Set your name or nickname to show in the dashboard header and screenshots.'))}"
          class="px-2.5 py-0.5 rounded-md text-xs badge-neutral inline-flex items-center gap-1 cursor-pointer hover:bg-[#F1D27A] transition">
          ${userSvg}
          <span>${esc(tr('+ Seu nome', '+ Your name'))}</span>
        </button>
      `;
    }
  }

  const setText = (id, text) => { const el = document.getElementById(id); if (el) el.textContent = text; };
  const homeLogoBtn = document.getElementById('btn-bilio-home');
  if (homeLogoBtn) {
    homeLogoBtn.setAttribute('aria-label', tr('Bilio — Voltar para a página inicial', 'Bilio — Back to home page'));
    homeLogoBtn.setAttribute('data-tip', tr('Voltar para a página inicial', 'Back to home page'));
  }
  setText('hero-tagline', tr('Seu legado em números.', 'The numbers of your legacy.'));
  setText('nav-lbl-overview', tr('Visão Geral', 'Overview'));
  setText('nav-lbl-decks', 'Decks');
  setText('nav-lbl-opponents', tr('Oponentes', 'Opponents'));
  setText('nav-lbl-performance', 'Performance');
  if (state.tab === 'coach') {
    state.tab = 'performance';
    state.perfTab = 'coach';
  }
  setText('nav-lbl-history', tr('Histórico', 'History'));
  setText('nav-lbl-life', tr('Vida', 'Life'));
  setText('nav-lbl-report', tr('Reportar', 'Report'));
  setText('lbl-fav-quick', tr('Favoritos', 'Favorites'));
  setText('lbl-filters-quick', tr('Filtros', 'Filters'));
  setText('lbl-f-month', tr('Mês', 'Month'));
  setText('lbl-f-deck', tr('Meu Deck', 'My Deck'));
  setText('lbl-f-player', tr('Oponentes (1 ou mais)', 'Opponents (1 or more)'));
  setText('lbl-f-pod', tr('Tamanho da Mesa', 'Pod Size'));
  setText('lbl-f-origin', tr('Origem do Deck', 'Deck Origin'));
  setText('pod-pill-all', tr('Todas', 'All'));
  setText('origin-pill-all', tr('Todos', 'All'));
  setText('origin-pill-own', tr('Próprios', 'Own'));
  setText('origin-pill-borrowed', tr('Emprest.', 'Borrowed'));
  setText('btn-reset-filters', tr('Limpar filtros ×', 'Clear filters ×'));
  setText('footer-feedback-lbl', tr(
    'Encontrou um problema ou tem uma sugestão? Enviar feedback',
    'Found an issue or have a suggestion? Send feedback'
  ));
  setText('footer-gratitude-quote', tr(
    '“Isso só é possível pois estou no ombro de gigantes.”',
    '“This is only possible because I stand on the shoulders of giants.”'
  ));
  const gratBody = document.getElementById('footer-gratitude-body');
  if (gratBody) {
    gratBody.innerHTML = tr(
      'Um agradecimento sincero à incrível biblioteca do <a href="https://scryfall.com" target="_blank" rel="noopener noreferrer" class="underline font-extrabold hover:opacity-80">Scryfall</a>, à <a href="https://www.youtube.com/@RebellLily" target="_blank" rel="noopener noreferrer" class="underline font-extrabold hover:opacity-80">Rebell Lily</a> — que me inspira a ser um jogador melhor — e a todos os membros da comunidade de Magic que compartilham conhecimento e mantêm esse jogo vivo.',
      'A heartfelt thank you to the incredible <a href="https://scryfall.com" target="_blank" rel="noopener noreferrer" class="underline font-extrabold hover:opacity-80">Scryfall</a> library, to <a href="https://www.youtube.com/@RebellLily" target="_blank" rel="noopener noreferrer" class="underline font-extrabold hover:opacity-80">Rebell Lily</a> — who inspires me to become a better player — and to every member of the Magic community who shares knowledge and keeps this game alive.'
    );
  }
  setText('footer-copyright', tr(
    '© 2026 Matheus Camargo · Bilio · Todos os direitos reservados.',
    '© 2026 Matheus Camargo · Bilio · All rights reserved.'
  ));
  setText('footer-fan-content', tr(
    'O Bilio é conteúdo não-oficial de fã permitido pela Política de Conteúdo de Fãs da Wizards of the Coast. Não aprovado nem endossado pela Wizards. Parte dos materiais utilizados pertence à Wizards of the Coast. ©Wizards of the Coast LLC.',
    'Bilio is unofficial Fan Content permitted under the Wizards of the Coast Fan Content Policy. Not approved/endorsed by Wizards. Portions of the materials used are property of Wizards of the Coast. ©Wizards of the Coast LLC.'
  ));

  const qs = document.getElementById('quick-search');
  if (qs) qs.placeholder = tr('Busca rápida: digite um deck, jogador, comandante ou CMD-001...', 'Quick search: type a deck, player, commander, or CMD-001...');
  const favBtn = document.getElementById('btn-toggle-fav-filter');
  if (favBtn) favBtn.setAttribute('data-tip', tr('Filtrar apenas decks favoritados', 'Filter favorite decks only'));
  const addBtn = document.getElementById('btn-add-quick');
  if (addBtn) {
    addBtn.setAttribute('data-tip', tr('Reportar nova partida', 'Report new match'));
    addBtn.setAttribute('aria-label', tr('Reportar nova partida', 'Report new match'));
  }

  const themeBtn = document.getElementById('btn-theme-menu');
  const themeDrop = document.getElementById('theme-dropdown');
  const activeTheme = getThemeDef(state.theme);
  const darkActive = isDarkTheme(state.theme);
  if (themeBtn) {
    themeBtn.setAttribute('aria-expanded', state.themeMenuOpen ? 'true' : 'false');
    themeBtn.setAttribute('data-tip', tr(`Tema ativo: ${activeTheme.pt} · Modo Noturno e paletas de cores`, `Active theme: ${activeTheme.en} · Dark Mode & color palettes`));
    themeBtn.classList.toggle('nb-btn-yellow', state.themeMenuOpen);
  }
  if (themeDrop) {
    themeDrop.classList.toggle('hidden', !state.themeMenuOpen);
    const baseItems = MTG_THEMES.filter(t => t.group === 'default' && t.key !== 'midnight');
    const guildItems = MTG_THEMES.filter(t => t.group === 'guild');
    const shardItems = MTG_THEMES.filter(t => t.group === 'shard');
    const wedgeItems = MTG_THEMES.filter(t => t.group === 'wedge');
    const isAutoTheme = !hasExplicitThemeChoice();
    const isLightExplicit = !isAutoTheme && state.theme === 'default';
    const isDarkExplicit = !isAutoTheme && darkActive;

    const appearanceBar = `
      <div class="px-2 pt-0.5 pb-1 text-xs font-black uppercase tracking-wider text-muted">${tr('Modo Noturno & Aparência', 'Dark Mode & Appearance')}</div>
      <div class="grid grid-cols-3 gap-1 px-1 pb-1.5">
        <button type="button" role="menuitem" data-set-theme="auto"
          class="nb-pill py-1.5 px-1.5 text-[11px] inline-flex items-center justify-center gap-1 ${isAutoTheme ? 'nb-pill-active' : ''}">
          <span>${esc(tr('Auto', 'Auto'))}</span>
        </button>
        <button type="button" role="menuitem" data-set-theme="default"
          class="nb-pill py-1.5 px-1.5 text-[11px] inline-flex items-center justify-center gap-1 ${isLightExplicit ? 'nb-pill-active' : ''}">
          <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="4.5"/><line x1="12" y1="2" x2="12" y2="5"/><line x1="12" y1="19" x2="12" y2="22"/><line x1="4.22" y1="4.22" x2="6.34" y2="6.34"/><line x1="17.66" y1="17.66" x2="19.78" y2="19.78"/><line x1="2" y1="12" x2="5" y2="12"/><line x1="19" y1="12" x2="22" y2="12"/></svg>
          <span>${esc(tr('Claro', 'Light'))}</span>
        </button>
        <button type="button" role="menuitem" data-set-theme="midnight"
          class="nb-pill py-1.5 px-1.5 text-[11px] inline-flex items-center justify-center gap-1 ${isDarkExplicit ? 'nb-pill-active' : ''}">
          <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79z"/></svg>
          <span>${esc(tr('Noturno', 'Dark'))}</span>
        </button>
      </div>
      <div class="border-t border-[#DCCBAE] my-1"></div>
    `;

    const renderThemeRow = t => {
      const active = !isAutoTheme && t.key === state.theme;
      const swatchHtml = t.colors.length
        ? renderManaIdentityHtml(t.colors, { size: 'sm' })
        : `<span class="inline-flex items-center gap-0.5 shrink-0">${t.swatches.map(c => `<span class="w-3.5 h-3.5 rounded-full border border-[#4E3626] inline-block" style="background:${c}"></span>`).join('')}</span>`;
      return `
        <button type="button" role="menuitem" data-set-theme="${esc(t.key)}"
          class="w-full px-2.5 py-1.5 rounded-lg text-left flex items-center justify-between gap-2 cursor-pointer ${active ? 'bg-[#F1D27A] border-[1.5px] border-[#4E3626]' : 'hover:bg-[#F3ECE0]'}">
          <span class="inline-flex items-center gap-2 min-w-0">
            ${swatchHtml}
            <span class="min-w-0">
              <span class="block text-xs font-extrabold leading-tight truncate">${esc(isEn() ? t.en : t.pt)}</span>
              <span class="block text-xs font-medium leading-tight truncate ${active ? 'opacity-85' : 'text-muted'}">${esc(isEn() ? t.descEn : t.descPt)}</span>
            </span>
          </span>
          <span class="font-black text-xs shrink-0 ${active ? '' : 'hidden'}">✓</span>
        </button>
      `;
    };
    themeDrop.innerHTML = `
      ${appearanceBar}
      <div class="px-2 pt-0.5 pb-0.5 text-xs font-black uppercase tracking-wider text-muted">${tr('Tema Clássico', 'Classic Theme')}</div>
      <div class="space-y-0.5">${baseItems.map(renderThemeRow).join('')}</div>
      <div class="border-t border-[#DCCBAE] my-1"></div>
      <div class="px-2 pt-0.5 pb-0.5 text-xs font-black uppercase tracking-wider text-muted">${tr('Guildas · 2 Cores (Ravnica)', '2-Color Guilds (Ravnica)')}</div>
      <div class="space-y-0.5">${guildItems.map(renderThemeRow).join('')}</div>
      <div class="border-t border-[#DCCBAE] my-1"></div>
      <div class="px-2 pt-0.5 pb-0.5 text-xs font-black uppercase tracking-wider text-muted">${tr('Estilhaços · 3 Cores (Alara)', '3-Color Shards (Alara)')}</div>
      <div class="space-y-0.5">${shardItems.map(renderThemeRow).join('')}</div>
      <div class="border-t border-[#DCCBAE] my-1"></div>
      <div class="px-2 pt-0.5 pb-0.5 text-xs font-black uppercase tracking-wider text-muted">${tr('Clãs · 3 Cores (Tarkir)', '3-Color Clans (Tarkir)')}</div>
      <div class="space-y-0.5">${wedgeItems.map(renderThemeRow).join('')}</div>
    `;
  }

  const langBtn = document.getElementById('btn-lang-menu');
  const langDrop = document.getElementById('lang-dropdown');
  if (langBtn) {
    langBtn.setAttribute('aria-expanded', state.langMenuOpen ? 'true' : 'false');
    langBtn.setAttribute('data-tip', tr('Alterar idioma (Português BR / English)', 'Switch language (Português BR / English)'));
    langBtn.classList.toggle('nb-btn-yellow', state.langMenuOpen);
  }
  if (langDrop) langDrop.classList.toggle('hidden', !state.langMenuOpen);
  document.querySelectorAll('[data-lang-check]').forEach(el => {
    el.classList.toggle('hidden', el.dataset.langCheck !== state.lang);
  });

  repositionOpenHeaderDropdowns();
  requestAnimationFrame(repositionOpenHeaderDropdowns);
}

export function updateHeaderScope(filtered) {
  const matches = getMatches();
  const activeFmt = getActiveFormat();
  const scopeEl = document.getElementById('header-scope');
  if (!scopeEl) return;
  if (matches.length === 0) {
    scopeEl.textContent = tr(
      `Perfil ${activeFmt.pt} · Nenhuma partida registrada ainda`,
      `${activeFmt.en} profile · No matches recorded yet`
    );
  } else if (filtered.length === matches.length) {
    const mIndices = matches.map(x => x.monthIdx).filter(Number.isFinite);
    const minM = Math.min(...mIndices);
    const maxM = Math.max(...mIndices);
    const yrs = Array.from(new Set(matches.map(x => x.year || '2026'))).sort();
    const yrLbl = yrs.length > 1 ? `${yrs[0]}–${yrs[yrs.length - 1]}` : (yrs[0] || '2026');
    const span = minM === maxM ? `${monthName(minM)} ${yrLbl}` : `${monthName(minM)} – ${monthName(maxM)} ${yrLbl}`;
    scopeEl.textContent = tr(
      `${span} · ${matches.length} ${matches.length === 1 ? 'partida registrada' : 'partidas registradas'}`,
      `${span} · ${matches.length} ${matches.length === 1 ? 'match recorded' : 'matches recorded'}`
    );
  } else {
    scopeEl.textContent = tr(
      `Exibindo ${filtered.length} de ${matches.length} partidas filtradas`,
      `Showing ${filtered.length} of ${matches.length} filtered matches`
    );
  }
}

function commitPlayerName(rawVal, { render }) {
  const saved = savePlayerName(rawVal);
  state.editingPlayerName = false;
  render();
  if (saved) {
    showToast(tr(`Bem-vindo(a), ${saved}! Seu nome já aparece no topo.`, `Welcome, ${saved}! Your name is now shown in the header.`));
  } else {
    showToast(tr('Nome do jogador removido.', 'Player name cleared.'));
  }
}

export function handleHeaderClick(e, { render, onDataChange }) {
  if (e.target.closest('[data-bilio-home]')) {
    state.formatMenuOpen = false;
    state.themeMenuOpen = false;
    state.langMenuOpen = false;
    state.editingPlayerName = false;
    state.selectedDeck = null;
    state.deckDetailTab = 'summary';
    state.selectedPlayer = null;
    state.tab = 'overview';
    render();
    triggerBilioLogoJingle();
    try { window.scrollTo({ top: 0, behavior: 'smooth' }); } catch (_) {}
    return true;
  }

  if (e.target.closest('#btn-sound-toggle')) {
    const on = toggleSoundEnabled();
    syncHeaderAndI18n();
    showToast(on
      ? tr('Som de teclado mecânico ativado!', 'Mechanical keyboard sound enabled!')
      : tr('Som de teclado mecânico desligado.', 'Mechanical keyboard sound muted.'));
    return true;
  }

  if (e.target.closest('#btn-dark-mode-toggle')) {
    const def = toggleDarkModeTheme();
    syncHeaderAndI18n();
    showToast(isDarkTheme(def.key)
      ? tr('Modo escuro (Midnight) ativado!', 'Dark mode (Midnight) enabled!')
      : tr(`Modo claro (${def.pt}) ativado!`, `Light mode (${def.en}) enabled!`));
    return true;
  }

  // Player name inline editor (header & welcome card)
  if (e.target.closest('#btn-edit-player-name')) {
    state.editingPlayerName = true;
    state.formatMenuOpen = false;
    state.langMenuOpen = false;
    syncHeaderAndI18n();
    requestAnimationFrame(() => {
      const inp = document.getElementById('header-player-name-input');
      if (inp) { inp.focus(); inp.select(); }
    });
    return true;
  }
  if (e.target.closest('#btn-save-header-player-name')) {
    const inp = document.getElementById('header-player-name-input');
    commitPlayerName(inp ? inp.value : '', { render });
    return true;
  }
  if (e.target.closest('#btn-cancel-header-player-name')) {
    state.editingPlayerName = false;
    syncHeaderAndI18n();
    return true;
  }
  if (e.target.closest('#btn-save-welcome-player-name')) {
    const inp = document.getElementById('welcome-player-name-input');
    commitPlayerName(inp ? inp.value : '', { render });
    return true;
  }

  // MTG Format dropdown toggle & selection
  const fmtBtn = e.target.closest('#btn-format-menu');
  if (fmtBtn) {
    state.formatMenuOpen = !state.formatMenuOpen;
    if (state.formatMenuOpen) { state.langMenuOpen = false; state.themeMenuOpen = false; }
    syncHeaderAndI18n();
    return true;
  }
  const setFmtBtn = e.target.closest('[data-set-format]');
  if (setFmtBtn) {
    const nextFmt = setFmtBtn.dataset.setFormat;
    if (MTG_FORMATS.some(f => f.key === nextFmt)) {
      const changed = nextFmt !== state.format;
      setActiveFormat(nextFmt);
      state.formatMenuOpen = false;
      if (changed) {
        resetProfileFilters();
        const chosen = getActiveFormat();
        const isRepBlank = !state.report.deck.trim() && state.report.opponents.every(o => !o.cmd.trim() && !o.player.trim());
        if (isRepBlank) {
          state.report.opponents = Array.from({ length: chosen.defaultOpps || 1 }, () => ({ cmd: '', player: '', winner: false }));
        }
        rebuildMatches();
        onDataChange();
        showToast(tr(`Perfil alterado para ${chosen.pt} (${getMatches().length} partidas)`, `Switched to ${chosen.en} profile (${getMatches().length} matches)`));
      } else {
        syncHeaderAndI18n();
      }
    } else {
      state.formatMenuOpen = false;
      syncHeaderAndI18n();
    }
    return true;
  }
  if (state.formatMenuOpen && !e.target.closest('#format-menu-wrap')) {
    state.formatMenuOpen = false;
    syncHeaderAndI18n();
  }

  // Theme dropdown toggle & selection
  const themeBtn = e.target.closest('#btn-theme-menu');
  if (themeBtn) {
    state.themeMenuOpen = !state.themeMenuOpen;
    if (state.themeMenuOpen) { state.formatMenuOpen = false; state.langMenuOpen = false; }
    syncHeaderAndI18n();
    return true;
  }
  const setThemeBtn = e.target.closest('[data-set-theme]');
  if (setThemeBtn) {
    const rawKey = setThemeBtn.dataset.setTheme;
    const def = setActiveTheme(rawKey);
    state.themeMenuOpen = false;
    syncHeaderAndI18n();
    showToast(rawKey === 'auto'
      ? tr(`Tema automático ativado (${def.pt})!`, `Auto theme enabled (${def.en})!`)
      : tr(`Tema alterado para ${def.pt}!`, `Theme switched to ${def.en}!`));
    return true;
  }
  if (state.themeMenuOpen && !e.target.closest('#theme-menu-wrap')) {
    state.themeMenuOpen = false;
    syncHeaderAndI18n();
  }

  // Language dropdown toggle & selection
  const langBtn = e.target.closest('#btn-lang-menu');
  if (langBtn) {
    state.langMenuOpen = !state.langMenuOpen;
    if (state.langMenuOpen) { state.formatMenuOpen = false; state.themeMenuOpen = false; }
    syncHeaderAndI18n();
    return true;
  }
  const setLangBtn = e.target.closest('[data-set-lang]');
  if (setLangBtn) {
    const nextLang = setLangBtn.dataset.setLang === 'en' ? 'en' : 'pt';
    state.lang = nextLang;
    state.langMenuOpen = false;
    saveLang(nextLang);
    onDataChange();
    showToast(nextLang === 'en' ? 'Language switched to English' : 'Idioma alterado para Português (BR)');
    return true;
  }
  if (state.langMenuOpen && !e.target.closest('#lang-menu-wrap')) {
    state.langMenuOpen = false;
    syncHeaderAndI18n();
  }

  // Tab switch
  const tabBtn = e.target.closest('[data-tab]');
  if (tabBtn) {
    const nextTab = tabBtn.dataset.tab;
    // Clicking the Decks nav button while inside a Deck Page or Folder returns cleanly up one level
    if (nextTab === 'decks' && state.tab === 'decks') {
      if (state.selectedDeck) {
        state.selectedDeck = null;
        state.deckDetailTab = 'summary';
      } else if (state.deckFolderFilter && state.deckFolderFilter !== 'all') {
        state.deckFolderFilter = 'all';
        state.deckFolderEditTarget = '';
      }
    }
    state.tab = nextTab;
    render();
    return true;
  }

  return false;
}

export function handleHeaderKeydown(e, { render }) {
  if (e.key !== 'Enter') return false;
  if (e.target.id === 'header-player-name-input') {
    e.preventDefault();
    commitPlayerName(e.target.value, { render });
    return true;
  }
  if (e.target.id === 'welcome-player-name-input') {
    e.preventDefault();
    commitPlayerName(e.target.value, { render });
    return true;
  }
  return false;
}
