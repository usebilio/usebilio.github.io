import { state } from '../../lib/state/store.js';
import { tr } from '../../services/i18n.service.js';
import { STORAGE_KEYS, readString, writeString } from '../../services/storage/storage.service.js';
import { esc } from '../../lib/utils/formatters.js';

export const WHATS_NEW_ANNOUNCEMENT_ID = 'v3.25.0-brackets-dec2026';

// Active through the end of December 21, 2026 (23:59:59.999 local time)
const WHATS_NEW_EXPIRES_AT = new Date(2026, 11, 21, 23, 59, 59, 999);

let whatsNewOpen = false;

function wnIcon(name, size = 15) {
  const paths = {
    spark: '<path d="M12 3l1.9 5.6L19.5 10.5l-5.6 1.9L12 18l-1.9-5.6L4.5 10.5l5.6-1.9L12 3z"/>',
    shield: '<path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"/><polyline points="9 12 11 14 15 10"/>',
    bolt: '<polygon points="13 2 3 14 12 14 11 22 21 10 12 10 13 2"/>',
    layers: '<polygon points="12 2 2 7 12 12 22 7 12 2"/><polyline points="2 17 12 22 22 17"/><polyline points="2 12 12 17 22 12"/>',
    close: '<line x1="6" y1="6" x2="18" y2="18"/><line x1="18" y1="6" x2="6" y2="18"/>',
    arrow: '<line x1="5" y1="12" x2="19" y2="12"/><polyline points="12 5 19 12 12 19"/>'
  };
  return `<svg width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.3" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" style="display:inline-block;vertical-align:middle;flex-shrink:0;">${paths[name] || paths.spark}</svg>`;
}

function hasSpecialLinkQuery() {
  try {
    const p = new URLSearchParams(window.location.search || '');
    return Boolean(p.get('d') || p.get('deck') || p.get('invite') || p.get('friend'));
  } catch (_) {
    return false;
  }
}

export function isWhatsNewActive(now = new Date()) {
  return now.getTime() <= WHATS_NEW_EXPIRES_AT.getTime();
}

export function isWhatsNewModalOpen() {
  return whatsNewOpen;
}

export function initWhatsNewAnnouncement() {
  if (!isWhatsNewActive()) {
    whatsNewOpen = false;
    return false;
  }
  if (hasSpecialLinkQuery()) {
    whatsNewOpen = false;
    return false;
  }
  const seenId = readString(STORAGE_KEYS.WHATS_NEW_SEEN, '').trim();
  if (seenId === WHATS_NEW_ANNOUNCEMENT_ID) {
    whatsNewOpen = false;
    return false;
  }
  whatsNewOpen = true;
  return true;
}

export function closeWhatsNewModal({ markSeen = true } = {}) {
  if (!whatsNewOpen) return false;
  whatsNewOpen = false;
  if (markSeen) {
    writeString(STORAGE_KEYS.WHATS_NEW_SEEN, WHATS_NEW_ANNOUNCEMENT_ID);
  }
  renderWhatsNewModal();
  return true;
}

export function renderWhatsNewModal() {
  const host = document.getElementById('whats-new-modal');
  if (!host) return;
  if (!whatsNewOpen || !isWhatsNewActive()) {
    host.classList.add('hidden');
    host.innerHTML = '';
    return;
  }

  host.classList.remove('hidden');
  host.innerHTML = `
    <div data-wn-close="backdrop" class="rc-backdrop flex items-center justify-center p-3 sm:p-5 overflow-y-auto" style="z-index:80;">
      <div class="nb-folder w-full max-w-lg my-auto" role="dialog" aria-modal="true" aria-labelledby="wn-modal-title">
        <div class="nb-folder-tab" style="background:#9B4D96;"></div>
        <div class="nb-folder-body p-4 sm:p-6 space-y-4">
          <!-- Header -->
          <div class="flex items-start justify-between gap-3 pb-3 border-b-2 border-[#4E3626]">
            <div class="space-y-1 min-w-0">
              <div class="flex items-center gap-1.5 flex-wrap">
                <span class="px-2 py-0.5 rounded text-[10px] font-black uppercase inline-flex items-center gap-1" style="background:#9B4D96;color:#FCF8F0;">
                  ${wnIcon('spark', 11)}
                  <span>${esc(tr('Novidade · v3.25', 'Update · v3.25'))}</span>
                </span>
                <span class="px-2 py-0.5 rounded text-[10px] font-black badge-pop-yellow uppercase">
                  ${esc(tr('Brackets dez/2026', 'Dec 2026 Brackets'))}
                </span>
              </div>
              <h2 id="wn-modal-title" class="text-base sm:text-lg font-black leading-snug">
                ${esc(tr('O Bilio foi atualizado com os novos Brackets e análises de Commander!', 'Bilio is updated with the new Commander Brackets & Deck Analysis!'))}
              </h2>
              <p class="text-xs font-semibold text-muted leading-relaxed">
                ${esc(tr(
                  'Seus decks que já têm decklist salva estão sendo reanalisados automaticamente com as regras oficiais de dezembro/2026 da Wizards of the Coast e do Commander Format Panel.',
                  'Your decks with saved decklists are automatically being re-analyzed under the official December 2026 Wizards of the Coast & Commander Format Panel rules.'
                ))}
              </p>
            </div>
            <button type="button" data-wn-close="btn" aria-label="${esc(tr('Fechar aviso', 'Close notice'))}"
              class="nb-btn w-8 h-8 p-0 inline-flex items-center justify-center shrink-0">
              ${wnIcon('close', 14)}
            </button>
          </div>

          <!-- 3 Feature Highlights -->
          <div class="space-y-2.5">
            <div class="p-3 rounded-xl bg-[#F3ECE0] border-[1.5px] border-[#4E3626] flex items-start gap-2.5">
              <span class="w-7 h-7 rounded-lg bg-[#F1D27A] text-[#4E3626] border border-[#4E3626] inline-flex items-center justify-center shrink-0 mt-0.5">
                ${wnIcon('shield', 14)}
              </span>
              <div class="min-w-0 space-y-0.5">
                <div class="text-xs font-black">
                  ${esc(tr('Novos Brackets B1–B5 + Explicação "Por quê?"', 'New Brackets B1–B5 + "Why?" Breakdown'))}
                </div>
                <p class="text-[11px] font-semibold text-muted leading-snug">
                  ${esc(tr(
                    'Exibição, Battlecruiser, Clash (até 3 GC, 0 Fast Mana e 0 combos de 2 cartas), High-Power (até 6 GC / 3 Fast Mana) e Unlimited — clique no Bracket do deck para ver exatamente todos os fatores detectados.',
                    'Exhibition, Battlecruiser, Clash (up to 3 GC, 0 Fast Mana & 0 two-card combos), High-Power (up to 6 GC / 3 Fast Mana), and Unlimited — click your deck’s Bracket to see every detected factor.'
                  ))}
                </p>
              </div>
            </div>

            <div class="p-3 rounded-xl bg-[#F3ECE0] border-[1.5px] border-[#4E3626] flex items-start gap-2.5">
              <span class="w-7 h-7 rounded-lg border border-[#4E3626] inline-flex items-center justify-center shrink-0 mt-0.5" style="background:#9B4D96;color:#FCF8F0;">
                ${wnIcon('bolt', 14)}
              </span>
              <div class="min-w-0 space-y-0.5">
                <div class="text-xs font-black">
                  ${esc(tr('59 Game Changers em 5 categorias + Aba dedicada no Deck', '59 Game Changers in 5 Categories + Dedicated Deck Section'))}
                </div>
                <p class="text-[11px] font-semibold text-muted leading-snug">
                  ${esc(tr(
                    'Nova seção recolhível Game Changers logo abaixo da Zona de Comando, selo GC nas cartas e suporte aos desbanimentos Griselbrand e Sylvan Primordial.',
                    'New collapsible Game Changers section right below your Command Zone, GC corner badges on cards, and support for newly unbanned Griselbrand & Sylvan Primordial.'
                  ))}
                </p>
              </div>
            </div>

            <div class="p-3 rounded-xl bg-[#F3ECE0] border-[1.5px] border-[#4E3626] flex items-start gap-2.5">
              <span class="w-7 h-7 rounded-lg bg-[#C8CF7A] text-[#263117] border border-[#4E3626] inline-flex items-center justify-center shrink-0 mt-0.5">
                ${wnIcon('layers', 14)}
              </span>
              <div class="min-w-0 space-y-0.5">
                <div class="text-xs font-black">
                  ${esc(tr('Selecione Game Changers direto na Bancada de Construção', 'Pick Game Changers Right Inside Deck Blueprint'))}
                </div>
                <p class="text-[11px] font-semibold text-muted leading-snug">
                  ${esc(tr(
                    'Defina seu Bracket alvo (B1–B5) e navegue pelas 59 Game Changers filtradas pelas cores do comandante — igualzinho aos pacotes de tema.',
                    'Set your target Bracket (B1–B5) and browse all 59 Game Changers filtered to your commander’s color identity — just like theme packages.'
                  ))}
                </p>
              </div>
            </div>
          </div>

          <!-- Actions -->
          <div class="pt-2 border-t border-[#DCCBAE] flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-2">
            <span class="text-[10px] font-bold text-muted">
              ${esc(tr('Aviso ativo até 21/12/2026 · exibido apenas uma vez.', 'Active until Dec 21, 2026 · shown only once.'))}
            </span>
            <div class="flex items-center justify-end gap-2 flex-wrap">
              <button type="button" data-wn-close="btn" class="nb-btn px-3 py-1.5 text-xs">
                ${esc(tr('Entendi', 'Got it'))}
              </button>
              <button type="button" data-wn-go-decks="1" class="nb-btn nb-btn-yellow px-3.5 py-1.5 text-xs inline-flex items-center gap-1.5">
                <span>${esc(tr('Ver meus Decks', 'View my Decks'))}</span>
                ${wnIcon('arrow', 12)}
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  `;
}

export function handleWhatsNewClick(e, { render } = {}) {
  if (!whatsNewOpen) return false;
  const backdrop = e.target.closest('[data-wn-close="backdrop"]');
  if (backdrop && e.target === backdrop) {
    closeWhatsNewModal({ markSeen: true });
    return true;
  }
  if (e.target.closest('[data-wn-close="btn"]')) {
    closeWhatsNewModal({ markSeen: true });
    return true;
  }
  if (e.target.closest('[data-wn-go-decks]')) {
    closeWhatsNewModal({ markSeen: true });
    state.tab = 'decks';
    state.selectedDeck = null;
    if (typeof render === 'function') render();
    return true;
  }
  return false;
}

export function handleWhatsNewKeydown(e) {
  if (!whatsNewOpen) return false;
  if (e.key === 'Escape') {
    closeWhatsNewModal({ markSeen: true });
    return true;
  }
  return false;
}
