import { state } from '../../../lib/state/store.js';
import { isEn, tr, resLabelOf, oppDisplayStr } from '../../../services/i18n.service.js';
import { getFormatDef } from '../../../lib/config/formats.config.js';
import { cloudState } from '../../../services/cloud/firebase.service.js';
import {
  friendsState,
  getAcceptedFriends,
  getPendingFriendRequests,
  getPendingMatchInvites,
  getTotalFriendsBadgeCount,
  buildFriendInviteUrl,
  resolveInviteDeckMatch
} from '../../../services/cloud/friends.cloud.js';
import { esc, fmtShortDateBr } from '../../../lib/utils/formatters.js';
import { renderWithScrollGuard } from '../../../app/scroll-guard.js';
import { renderManaIdentityHtml } from '../../ui/mana-identity.view.js';

function frIcon(name, size = 14) {
  const paths = {
    users: '<path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M22 21v-2a4 4 0 0 0-3-3.87"/><path d="M16 3.13a4 4 0 0 1 0 7.75"/>',
    userPlus: '<path d="M16 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2"/><circle cx="8.5" cy="7" r="4"/><line x1="20" y1="8" x2="20" y2="14"/><line x1="23" y1="11" x2="17" y2="11"/>',
    bell: '<path d="M18 8A6 6 0 0 0 6 8c0 7-3 9-3 9h18s-3-2-3-9"/><path d="M13.73 21a2 2 0 0 1-3.46 0"/>',
    copy: '<rect x="9" y="9" width="13" height="13" rx="2"/><path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1"/>',
    link: '<path d="M10 13a5 5 0 0 0 7.54.54l3-3a5 5 0 0 0-7.07-7.07l-1.72 1.71"/><path d="M14 11a5 5 0 0 0-7.54-.54l-3 3a5 5 0 0 0 7.07 7.07l1.71-1.71"/>',
    check: '<polyline points="20 6 9 17 4 12"/>',
    close: '<line x1="6" y1="6" x2="18" y2="18"/><line x1="18" y1="6" x2="6" y2="18"/>',
    folder: '<path d="M22 19a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h5l2 3h9a2 2 0 0 1 2 2z"/>',
    trash: '<polyline points="3 6 5 6 21 6"/><path d="M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6"/><path d="M10 11v6M14 11v6"/><path d="M9 6V4a1 1 0 0 1 1-1h4a1 1 0 0 1 1 1v2"/>',
    refresh: '<polyline points="23 4 23 10 17 10"/><path d="M20.49 15a9 9 0 1 1-2.12-9.36L23 10"/>',
    shield: '<path d="M12 3.2L5 6.2v5.4c0 4.6 3 8.4 7 9.6 4-1.2 7-5 7-9.6V6.2L12 3.2z"/><polyline points="9.2 12.2 11.2 14.2 15.2 9.8"/>',
    spark: '<path d="M12 3.2l2.1 6.7 6.7 2.1-6.7 2.1L12 20.8l-2.1-6.7-6.7-2.1 6.7-2.1z"/>',
    send: '<line x1="22" y1="2" x2="11" y2="13"/><polygon points="22 2 15 22 11 13 2 9 22 2"/>'
  };
  return `<svg width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" style="display:inline-block;vertical-align:middle;flex-shrink:0;">${paths[name] || paths.users}</svg>`;
}

function frAvatarHtml(name, photoURL, sizeCls = 'w-9 h-9') {
  const initial = (String(name || 'B').trim()[0] || 'B').toUpperCase();
  if (photoURL) {
    return `<img src="${esc(photoURL)}" alt="" referrerpolicy="no-referrer" class="${sizeCls} rounded-full border-2 border-[#4E3626] object-cover shrink-0 bg-[#FCF8F0]" />`;
  }
  return `<span class="${sizeCls} rounded-full border-2 border-[#4E3626] bg-[#F1D27A] text-[#4E3626] inline-flex items-center justify-center text-xs font-black shrink-0">${esc(initial)}</span>`;
}

function frRenderGoogleGate() {
  const googleSvg = '<svg width="14" height="14" viewBox="0 0 24 24" aria-hidden="true"><path fill="#4285F4" d="M23.49 12.27c0-.79-.07-1.54-.19-2.27H12v4.51h6.47c-.29 1.48-1.14 2.73-2.4 3.58v3h3.86c2.26-2.09 3.56-5.17 3.56-8.82z"/><path fill="#34A853" d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.86-3c-1.08.72-2.45 1.16-4.07 1.16-3.13 0-5.78-2.11-6.73-4.96H1.29v3.09C3.26 21.3 7.31 24 12 24z"/><path fill="#FBBC05" d="M5.27 14.29c-.25-.72-.38-1.49-.38-2.29s.14-1.57.38-2.29V6.62H1.29A11.98 11.98 0 0 0 0 12c0 1.94.46 3.77 1.29 5.38l3.98-3.09z"/><path fill="#EA4335" d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.31 0 3.26 2.7 1.29 6.62l3.98 3.09c.95-2.85 3.6-4.96 6.73-4.96z"/></svg>';
  return `
    <div class="nb-subtle p-5 text-center space-y-3.5">
      <div class="w-12 h-12 mx-auto rounded-2xl bg-[#F1D27A] border-2 border-[#4E3626] shadow-[3px_3px_0_#4E3626] inline-flex items-center justify-center text-[#4E3626]">
        ${frIcon('users', 22)}
      </div>
      <div class="space-y-1">
        <h3 class="text-base font-black">${esc(tr('Conecte-se com seus amigos do playgroup', 'Connect with your playgroup friends'))}</h3>
        <p class="text-xs font-semibold text-muted max-w-md mx-auto leading-relaxed">
          ${esc(tr(
            'Entre com sua conta Google para ganhar seu código de amigo, ver os decks dos seus amigos na hora da partida e enviar convites para eles aceitarem no histórico deles.',
            'Sign in with Google to get your friend code, pick your friends’ real decks during games, and send match invites for them to accept into their history.'
          ))}
        </p>
      </div>
      <div class="grid grid-cols-1 sm:grid-cols-3 gap-2 text-left text-xs">
        <div class="p-2.5 rounded-xl bg-[#FCF8F0] border border-[#4E3626]/40">
          <div class="font-black">${esc(tr('Código & Link', 'Code & Link'))}</div>
          <div class="text-muted font-medium mt-0.5">${esc(tr('Adicione via código curto ou link no WhatsApp.', 'Add via short code or WhatsApp link.'))}</div>
        </div>
        <div class="p-2.5 rounded-xl bg-[#FCF8F0] border border-[#4E3626]/40">
          <div class="font-black">${esc(tr('Decks reais', 'Real decks'))}</div>
          <div class="text-muted font-medium mt-0.5">${esc(tr('Selecione os decks do amigo no Contador e Report.', 'Pick friend decks in Life Counter & Report.'))}</div>
        </div>
        <div class="p-2.5 rounded-xl bg-[#FCF8F0] border border-[#4E3626]/40">
          <div class="font-black">${esc(tr('100% Privado', '100% Private'))}</div>
          <div class="text-muted font-medium mt-0.5">${esc(tr('Ninguém altera seu histórico sem seu clique em Aceitar.', 'Nobody edits your history without your approval.'))}</div>
        </div>
      </div>
      <div class="pt-1">
        <button type="button" id="btn-friends-google-signin" class="nb-btn nb-btn-yellow px-4 py-2 text-xs inline-flex items-center gap-2">
          ${googleSvg}
          <span>${esc(tr('Entrar com Google para usar Amigos', 'Sign in with Google to use Friends'))}</span>
        </button>
      </div>
    </div>
  `;
}

function frRenderNotificationsTab() {
  const invites = getPendingMatchInvites();
  const { incoming, outgoing } = getPendingFriendRequests();

  if (!invites.length && !incoming.length && !outgoing.length) {
    return `
      <div class="nb-subtle p-6 text-center space-y-2">
        <div class="w-10 h-10 mx-auto rounded-xl bg-[#FCF8F0] border-2 border-[#4E3626] inline-flex items-center justify-center text-[#4E3626]">
          ${frIcon('bell', 18)}
        </div>
        <div class="text-sm font-black">${esc(tr('Tudo em dia por aqui!', 'All caught up!'))}</div>
        <p class="text-xs font-semibold text-muted max-w-sm mx-auto">
          ${esc(tr(
            'Quando um amigo enviar um pedido de amizade ou lançar uma partida com você, o aviso aparece aqui em tempo real.',
            'When a friend sends a friend request or logs a match with you, the notification appears here in real time.'
          ))}
        </p>
      </div>
    `;
  }

  return `
    <div class="space-y-4">
      ${invites.length ? `
        <div class="space-y-2.5">
          <div class="text-xs font-black uppercase tracking-wider text-muted">
            ${esc(tr(`Partidas pendentes (${invites.length})`, `Pending matches (${invites.length})`))}
          </div>
          ${invites.map(inv => {
            const m = inv.match || {};
            const fmt = getFormatDef(inv.format || m.format || 'commander');
            const resCls = m.res === 'V' ? 'badge-win' : (m.res === 'D' ? 'badge-loss' : 'badge-draw');
            const isUpdate = inv.kind === 'update';
            const matchInfo = resolveInviteDeckMatch(inv);
            const hasExplicitChoice = Boolean(friendsState.inviteDeckSelections && Object.prototype.hasOwnProperty.call(friendsState.inviteDeckSelections, inv.id));
            const selectedVal = hasExplicitChoice
              ? String(friendsState.inviteDeckSelections[inv.id] || '')
              : (matchInfo.matchedDeckKey || (matchInfo.ownDecks.length === 0 ? '__new__' : ''));
            const needsChoice = !selectedVal && matchInfo.ownDecks.length > 0;
            const isExactOrExisting = !hasExplicitChoice && (matchInfo.confidence === 'exact' || matchInfo.confidence === 'existing');
            const isFuzzy = !hasExplicitChoice && matchInfo.confidence === 'fuzzy';
            const showMismatchAlert = needsChoice || selectedVal === '__new__';
            return `
              <div class="p-3.5 rounded-xl bg-[#FCF8F0] border-2 border-[#4E3626] shadow-[3px_3px_0_#4E3626] space-y-2.5">
                <div class="flex items-start justify-between gap-2 flex-wrap">
                  <div class="flex items-center gap-2 min-w-0">
                    ${frAvatarHtml(inv.fromName, inv.fromPhoto, 'w-8 h-8')}
                    <div class="min-w-0">
                      <div class="text-xs font-black truncate">
                        ${esc(isUpdate
                          ? tr(`${inv.fromName} enviou uma correção`, `${inv.fromName} sent an update`)
                          : tr(`${inv.fromName} lançou uma partida com você`, `${inv.fromName} logged a match with you`))}
                      </div>
                      <div class="flex items-center gap-1.5 flex-wrap mt-0.5 text-[11px] font-bold text-muted">
                        <span class="px-1.5 py-0.2 rounded badge-pop-purple">${esc(isEn() ? fmt.en : fmt.pt)}</span>
                        ${isUpdate ? `<span class="px-1.5 py-0.2 rounded badge-pop-yellow">${esc(tr('ATUALIZAÇÃO', 'UPDATE'))}</span>` : ''}
                        ${m.date ? `<span class="tabular-nums">${esc(fmtShortDateBr(m.date))}</span>` : ''}
                        ${m.pod ? `<span>· ${m.pod === 2 ? '1v1' : `${m.pod}P`}</span>` : ''}
                        ${m.turns ? `<span class="tabular-nums">· ${m.turns} ${esc(tr('turnos', 'turns'))}</span>` : ''}
                      </div>
                    </div>
                  </div>
                  <span class="px-2 py-0.5 rounded-md text-xs ${resCls}">${esc(resLabelOf(m.res || 'D'))}</span>
                </div>

                <div class="p-2.5 rounded-lg bg-[#F3ECE0] border border-[#DCCBAE] space-y-2 text-xs">
                  <div class="space-y-1.5">
                    <div class="flex items-center justify-between gap-2 flex-wrap">
                      <label for="fr-inv-deck-${esc(inv.id)}" class="font-black text-[#4E3626]">
                        ${esc(tr('Vincular ao meu deck:', 'Bind to my deck:'))}
                      </label>
                      ${isExactOrExisting ? `
                        <span class="px-1.5 py-0.2 rounded text-[10px] font-black badge-win">✓ ${esc(tr('Deck reconhecido', 'Deck matched'))}</span>
                      ` : (isFuzzy ? `
                        <span class="px-1.5 py-0.2 rounded text-[10px] font-black badge-pop-yellow">${esc(tr('Sugestão — confira abaixo', 'Suggested — please confirm'))}</span>
                      ` : (needsChoice ? `
                        <span class="px-1.5 py-0.2 rounded text-[10px] font-black badge-loss">! ${esc(tr('Escolha seu deck', 'Pick your deck'))}</span>
                      ` : ''))}
                    </div>
                    <div class="text-[11px] font-semibold text-muted">
                      ${esc(tr(`${inv.fromName} informou:`, `${inv.fromName} wrote:`))}
                      <strong class="text-[#4E3626]">${esc(matchInfo.cleanSuggested)}</strong>
                    </div>
                    <select id="fr-inv-deck-${esc(inv.id)}" data-fr-invite-deck="${esc(inv.id)}"
                      class="w-full px-2.5 py-1.5 text-xs font-bold bg-[#FCF8F0] ${needsChoice ? 'border-2 border-[#D7653A]' : ''}">
                      ${matchInfo.ownDecks.length ? `
                        ${needsChoice ? `<option value="" selected>${esc(tr('— Escolha qual dos seus decks jogou esta partida —', '— Pick which of your decks played this match —'))}</option>` : ''}
                        <optgroup label="${esc(tr('Meus Decks cadastrados', 'My registered decks'))}">
                          ${matchInfo.ownDecks.map(d => {
                            const extraCmd = d.cmd1 && d.cmd1.toLowerCase() !== d.displayName.toLowerCase() ? ` (${d.cmd1})` : '';
                            return `<option value="${esc(d.deckKey)}" ${selectedVal === d.deckKey ? 'selected' : ''}>${esc(d.displayName + extraCmd)}</option>`;
                          }).join('')}
                        </optgroup>
                      ` : ''}
                      <optgroup label="${esc(tr('Outras opções', 'Other options'))}">
                        <option value="__borrowed__" ${selectedVal === '__borrowed__' ? 'selected' : ''}>${esc(tr(`Joguei com deck emprestado (${matchInfo.cleanSuggested})`, `Played a borrowed deck (${matchInfo.cleanSuggested})`))}</option>
                        <option value="__new__" ${selectedVal === '__new__' ? 'selected' : ''}>${esc(tr(`Criar novo deck na minha conta: "${matchInfo.cleanSuggested}"`, `Create a new deck on my account: "${matchInfo.cleanSuggested}"`))}</option>
                      </optgroup>
                    </select>
                    ${showMismatchAlert ? `
                      <div class="p-2 rounded bg-[#F6DFD7] border border-[#D7653A] text-[10px] font-bold text-[#4E3626] leading-snug">
                        ${esc(needsChoice
                          ? tr('Este nome não corresponde a nenhum deck seu. Escolha um dos seus decks acima (ou marque como emprestado) para não criar um deck fantasma na sua garagem.', 'This name does not match any of your decks. Pick one of your decks above (or mark as borrowed) so no ghost deck is created on your shelf.')
                          : tr('Atenção: escolher "Criar novo deck" adicionará este nome como um novo deck na sua aba Decks.', 'Note: choosing "Create a new deck" will add this name as a new deck on your Decks tab.'))}
                      </div>
                    ` : ''}
                  </div>
                  ${m.oppStr ? `
                    <div class="pt-1 border-t border-[#DCCBAE]">
                      <span class="font-bold text-muted">${esc(tr('Oponentes:', 'Opponents:'))}</span>
                      <span class="font-semibold ml-1">${esc(oppDisplayStr(m.oppStr))}</span>
                    </div>
                  ` : ''}
                  ${inv.summary ? `
                    <div class="text-[11px] font-bold text-[#4E3626] pt-1 border-t border-[#DCCBAE]">
                      ${esc(inv.summary)}
                    </div>
                  ` : ''}
                </div>

                <div class="flex items-center justify-end gap-2 flex-wrap">
                  <button type="button" data-fr-decline-invite="${esc(inv.id)}" class="nb-btn px-3 py-1.5 text-xs">
                    ${esc(isUpdate ? tr('Manter como está', 'Keep mine') : tr('Recusar', 'Decline'))}
                  </button>
                  <button type="button" data-fr-accept-invite="${esc(inv.id)}" class="nb-btn nb-btn-green px-3.5 py-1.5 text-xs inline-flex items-center gap-1.5">
                    ${frIcon('check', 13)}
                    <span>${esc(isUpdate ? tr('Atualizar minha cópia', 'Update my copy') : tr('Aceitar no meu histórico', 'Accept into my history'))}</span>
                  </button>
                </div>
              </div>
            `;
          }).join('')}
        </div>
      ` : ''}

      ${incoming.length ? `
        <div class="space-y-2">
          <div class="text-xs font-black uppercase tracking-wider text-muted">
            ${esc(tr(`Pedidos de amizade recebidos (${incoming.length})`, `Incoming friend requests (${incoming.length})`))}
          </div>
          ${incoming.map(req => `
            <div class="p-3 rounded-xl bg-[#FCF8F0] border-2 border-[#4E3626] flex items-center justify-between gap-3 flex-wrap">
              <div class="flex items-center gap-2.5 min-w-0">
                ${frAvatarHtml(req.displayName, req.photoURL, 'w-9 h-9')}
                <div class="min-w-0">
                  <div class="text-xs font-black truncate">${esc(req.displayName)}</div>
                  <div class="text-[11px] font-bold text-muted font-mono">${esc(req.friendCode || 'BILIO')}</div>
                </div>
              </div>
              <div class="flex items-center gap-1.5 shrink-0">
                <button type="button" data-fr-remove-pair="${esc(req.pairId)}" class="nb-btn px-2.5 py-1.5 text-xs">
                  ${esc(tr('Recusar', 'Decline'))}
                </button>
                <button type="button" data-fr-accept-pair="${esc(req.pairId)}" class="nb-btn nb-btn-green px-3 py-1.5 text-xs inline-flex items-center gap-1">
                  ${frIcon('check', 12)}
                  <span>${esc(tr('Aceitar amigo', 'Accept friend'))}</span>
                </button>
              </div>
            </div>
          `).join('')}
        </div>
      ` : ''}

      ${outgoing.length ? `
        <div class="space-y-2">
          <div class="text-xs font-black uppercase tracking-wider text-muted">
            ${esc(tr(`Pedidos enviados (${outgoing.length})`, `Sent requests (${outgoing.length})`))}
          </div>
          ${outgoing.map(req => `
            <div class="p-2.5 rounded-xl bg-[#F3ECE0] border border-[#DCCBAE] flex items-center justify-between gap-2 flex-wrap">
              <div class="flex items-center gap-2 min-w-0">
                ${frAvatarHtml(req.displayName, req.photoURL, 'w-8 h-8')}
                <div class="min-w-0">
                  <div class="text-xs font-black truncate">${esc(req.displayName)}</div>
                  <div class="text-[11px] font-bold text-muted">${esc(tr('Aguardando confirmação...', 'Waiting for confirmation...'))}</div>
                </div>
              </div>
              <button type="button" data-fr-remove-pair="${esc(req.pairId)}" class="text-xs font-extrabold underline text-muted hover:text-[#D7653A] cursor-pointer">
                ${esc(tr('Cancelar pedido', 'Cancel request'))}
              </button>
            </div>
          `).join('')}
        </div>
      ` : ''}
    </div>
  `;
}

function frRenderFriendsListTab() {
  const friends = getAcceptedFriends();
  if (!friends.length) {
    return `
      <div class="nb-subtle p-6 text-center space-y-2.5">
        <div class="w-10 h-10 mx-auto rounded-xl bg-[#F1D27A] border-2 border-[#4E3626] inline-flex items-center justify-center text-[#4E3626]">
          ${frIcon('userPlus', 18)}
        </div>
        <div class="text-sm font-black">${esc(tr('Nenhum amigo conectado ainda', 'No friends connected yet'))}</div>
        <p class="text-xs font-semibold text-muted max-w-sm mx-auto">
          ${esc(tr(
            'Compartilhe seu link de convite no grupo de Magic ou digite o código de um amigo na aba "Meu Código".',
            'Share your invite link in your Magic group chat or enter a friend’s code in the "My Code" tab.'
          ))}
        </p>
        <button type="button" data-fr-tab="code" class="nb-btn nb-btn-yellow px-3.5 py-1.5 text-xs">
          ${esc(tr('Ir para Meu Código →', 'Go to My Code →'))}
        </button>
      </div>
    `;
  }

  return `
    <div class="space-y-3">
      <div class="flex items-center justify-between gap-2">
        <span class="text-xs font-black uppercase tracking-wider text-muted">
          ${esc(tr(`Amigos conectados (${friends.length})`, `Connected friends (${friends.length})`))}
        </span>
        <button type="button" id="btn-fr-refresh-profiles" class="nb-btn px-2.5 py-1 text-xs inline-flex items-center gap-1">
          ${frIcon('refresh', 12)}
          <span>${esc(tr('Atualizar decks', 'Refresh decks'))}</span>
        </button>
      </div>

      <div class="space-y-2.5">
        ${friends.map(f => {
          const fmtDecks = f.shareDecks
            ? (f.decks || [])
                .filter(d => (d.format || 'commander') === state.format)
                .slice()
                .sort((a, b) => String(a.name || '').localeCompare(String(b.name || ''), 'pt-BR'))
            : [];
          const totalDecks = f.shareDecks ? (f.decks || []).length : 0;
          const expanded = state.friendsExpandedUid === f.uid;
          const confirmingRemove = state.friendsRemoveConfirmUid === f.uid;
          return `
            <div class="p-3 rounded-xl bg-[#FCF8F0] border-2 border-[#4E3626] space-y-2.5">
              <div class="flex items-center justify-between gap-2.5 flex-wrap">
                <div class="flex items-center gap-2.5 min-w-0">
                  ${frAvatarHtml(f.displayName, f.photoURL, 'w-9 h-9')}
                  <div class="min-w-0">
                    <div class="text-xs font-black truncate">${esc(f.displayName)}</div>
                    <div class="flex items-center gap-1.5 text-[11px] font-bold text-muted">
                      ${f.friendCode ? `<span class="font-mono">${esc(f.friendCode)}</span><span>·</span>` : ''}
                      <span>${f.shareDecks
                        ? esc(tr(`${fmtDecks.length} deck(s) neste formato (${totalDecks} total)`, `${fmtDecks.length} deck(s) in format (${totalDecks} total)`))
                        : esc(tr('Lista de decks privada', 'Deck list private'))}</span>
                    </div>
                  </div>
                </div>
                <div class="flex items-center gap-1.5 flex-wrap shrink-0">
                  <button type="button" data-fr-send-match="${esc(f.uid)}"
                    data-tip="${esc(tr(`Abrir Reportar Partida já vinculado a ${f.displayName} para mandar o convite`, `Open Report Match linked to ${f.displayName} to send an invite`))}"
                    class="nb-btn nb-btn-yellow px-2.5 py-1 text-xs inline-flex items-center gap-1">
                    ${frIcon('send', 11)}
                    <span>${esc(tr('Mandar partida', 'Send match'))}</span>
                  </button>
                  ${f.shareDecks && totalDecks > 0 ? `
                    <button type="button" data-fr-toggle-decks="${esc(f.uid)}" class="nb-btn px-2.5 py-1 text-xs inline-flex items-center gap-1">
                      ${frIcon('folder', 12)}
                      <span>${esc(expanded ? tr('Ocultar', 'Hide') : tr('Decks', 'Decks'))}</span>
                    </button>
                  ` : ''}
                  ${f.friendCode ? `
                    <button type="button" data-fr-copy-friend-link="${esc(f.friendCode)}" data-friend-name="${esc(f.displayName)}"
                      class="nb-btn px-2 py-1 text-xs inline-flex items-center justify-center"
                      data-tip="${esc(tr(`Copiar link do perfil de ${f.displayName}`, `Copy ${f.displayName}’s profile link`))}"
                      aria-label="${esc(tr(`Copiar link do perfil de ${f.displayName}`, `Copy ${f.displayName}’s profile link`))}">
                      ${frIcon('link', 12)}
                    </button>
                  ` : ''}
                  ${confirmingRemove ? `
                    <button type="button" data-fr-remove-pair="${esc(f.pairId)}" class="nb-btn nb-btn-pink px-2.5 py-1 text-xs">
                      ${esc(tr('Confirmar?', 'Confirm?'))}
                    </button>
                  ` : `
                    <button type="button" data-fr-ask-remove="${esc(f.uid)}" class="nb-btn px-2 py-1 text-xs inline-flex items-center justify-center" data-tip="${esc(tr('Remover amigo', 'Remove friend'))}" aria-label="${esc(tr('Remover amigo', 'Remove friend'))}">
                      ${frIcon('trash', 12)}
                    </button>
                  `}
                </div>
              </div>

              ${expanded ? `
                <div class="pt-2 border-t border-[#DCCBAE] space-y-1.5 max-h-56 overflow-y-auto scroll-thin pr-0.5">
                  ${fmtDecks.length ? fmtDecks.map(dk => {
                    const cmdLabel = dk.partner ? `${dk.commander} // ${dk.partner}` : (dk.commander || dk.name);
                    return `
                      <div class="flex items-center justify-between gap-2 px-2.5 py-1.5 rounded-lg bg-[#F3ECE0] border border-[#DCCBAE]">
                        <div class="min-w-0 flex-1">
                          <div class="text-xs font-extrabold truncate">${esc(dk.name)}</div>
                          ${dk.partner ? `<div class="text-[11px] font-semibold text-muted truncate">${esc(dk.commander)} // ${esc(dk.partner)}</div>` : ''}
                        </div>
                        <div class="flex items-center gap-1.5 shrink-0">
                          ${Array.isArray(dk.colors) && dk.colors.length ? renderManaIdentityHtml(dk.colors, { size: 'sm' }) : ''}
                          <button type="button" data-fr-send-match="${esc(f.uid)}" data-fr-deck="${esc(cmdLabel)}"
                            data-tip="${esc(tr(`Mandar partida contra ${f.displayName} usando ${dk.name}`, `Send match vs ${f.displayName} using ${dk.name}`))}"
                            class="nb-pill px-2 py-0.5 text-[10px] inline-flex items-center gap-1 hover:bg-[#F1D27A]">
                            ${frIcon('send', 10)}
                            <span>${esc(tr('Partida', 'Match'))}</span>
                          </button>
                        </div>
                      </div>
                    `;
                  }).join('') : `
                    <div class="text-xs font-semibold text-muted">${esc(tr('Nenhum deck cadastrado neste formato.', 'No decks registered in this format.'))}</div>
                  `}
                </div>
              ` : ''}
            </div>
          `;
        }).join('')}
      </div>
    </div>
  `;
}

function frRenderCodeTab() {
  const code = friendsState.myCode || '...';
  const inviteUrl = buildFriendInviteUrl(code);
  const lk = friendsState.lookupResult;

  let feedbackHtml = '';
  if (lk) {
    if (lk.status === 'sent' && lk.profile) {
      feedbackHtml = `<div class="p-2.5 rounded-xl bg-[#C8CF7A]/50 border-[1.5px] border-[#4E3626] text-xs font-extrabold text-[#263117]">${esc(tr(`Pedido de amizade enviado para ${lk.profile.displayName}!`, `Friend request sent to ${lk.profile.displayName}!`))}</div>`;
    } else if (lk.status === 'already_friend' && lk.profile) {
      feedbackHtml = `<div class="p-2.5 rounded-xl bg-[#F1D27A]/60 border-[1.5px] border-[#4E3626] text-xs font-extrabold">${esc(tr(`Você e ${lk.profile.displayName} já são amigos no Bilio!`, `You and ${lk.profile.displayName} are already friends on Bilio!`))}</div>`;
    } else if (lk.status === 'pending' && lk.profile) {
      feedbackHtml = `<div class="p-2.5 rounded-xl bg-[#F1D27A]/60 border-[1.5px] border-[#4E3626] text-xs font-extrabold">${esc(tr(`Já existe um pedido pendente com ${lk.profile.displayName}. Veja na aba Notificações.`, `There is already a pending request with ${lk.profile.displayName}. Check the Notifications tab.`))}</div>`;
    } else if (lk.status === 'self') {
      feedbackHtml = `<div class="p-2.5 rounded-xl bg-[#F3ECE0] border border-[#4E3626] text-xs font-extrabold">${esc(tr('Esse é o seu próprio código de amigo!', 'That is your own friend code!'))}</div>`;
    } else if (lk.status === 'not_found') {
      feedbackHtml = `<div class="p-2.5 rounded-xl bg-[#F6DFD7] border-[1.5px] border-[#4E3626] text-xs font-extrabold">${esc(tr(`Nenhum jogador encontrado com o código "${lk.code}". Confira as letras e o hífen.`, `No player found for code "${lk.code}". Double-check the letters and hyphen.`))}</div>`;
    } else if (lk.status === 'error') {
      feedbackHtml = `<div class="p-2.5 rounded-xl bg-[#F6DFD7] border-[1.5px] border-[#4E3626] text-xs font-extrabold">${esc(tr('Não foi possível consultar o código agora. Verifique sua conexão.', 'Could not look up that code right now. Check your connection.'))}</div>`;
    }
  }

  return `
    <div class="space-y-4">
      <div class="p-4 rounded-xl bg-[#F1D27A] border-2 border-[#4E3626] shadow-[3px_3px_0_#4E3626] space-y-3">
        <div>
          <div class="text-[11px] font-black uppercase tracking-wider opacity-80">${esc(tr('Seu Código de Amigo Bilio', 'Your Bilio Friend Code'))}</div>
          <div class="text-2xl sm:text-3xl font-black font-mono tracking-wider mt-0.5">${esc(code)}</div>
          <div class="text-[11px] font-bold opacity-85 truncate mt-0.5">${esc(inviteUrl)}</div>
        </div>
        <div class="flex items-center gap-2 flex-wrap">
          <button type="button" id="btn-fr-copy-code" class="nb-btn px-3 py-1.5 text-xs inline-flex items-center gap-1.5">
            ${frIcon('copy', 13)}
            <span>${esc(tr('Copiar código', 'Copy code'))}</span>
          </button>
          <button type="button" id="btn-fr-copy-link" class="nb-btn px-3 py-1.5 text-xs inline-flex items-center gap-1.5">
            ${frIcon('link', 13)}
            <span>${esc(tr('Copiar link do meu perfil', 'Copy my profile link'))}</span>
          </button>
          <button type="button" id="btn-fr-share-link" class="nb-btn nb-btn-green px-3 py-1.5 text-xs inline-flex items-center gap-1.5">
            ${frIcon('send', 12)}
            <span>${esc(tr('Compartilhar', 'Share'))}</span>
          </button>
        </div>
      </div>

      <div class="nb-subtle p-3 flex items-center justify-between gap-3">
        <div class="min-w-0">
          <div class="text-xs font-black inline-flex items-center gap-1.5">
            ${frIcon('shield', 13)}
            <span>${esc(tr('Compartilhar lista dos meus decks', 'Share my deck list with friends'))}</span>
          </div>
          <div class="text-[11px] font-medium text-muted mt-0.5">
            ${esc(tr('Mostra só nome, comandante e cores para seus amigos selecionarem nas partidas. Seu histórico continua privado.', 'Shows only deck name, commander, and colors so friends can pick them in matches. Your history stays private.'))}
          </div>
        </div>
        <button type="button" id="btn-fr-toggle-share-decks" role="switch" aria-checked="${friendsState.shareDecks ? 'true' : 'false'}"
          class="lc-switch ${friendsState.shareDecks ? 'lc-on' : ''} cursor-pointer"></button>
      </div>

      <div class="nb-subtle p-3.5 space-y-2.5">
        <label for="fr-add-code-input" class="block text-xs font-black">
          ${esc(tr('Adicionar amigo por código ou link do perfil', 'Add friend by code or profile link'))}
        </label>
        <div class="flex items-center gap-2 flex-wrap sm:flex-nowrap">
          <input id="fr-add-code-input" type="text" maxlength="140" value="${esc(state.friendsCodeInput || '')}"
            placeholder="${esc(tr('Ex.: JAO-9132 ou https://usebilio.github.io/?add=...', 'e.g. JAO-9132 or https://usebilio.github.io/?add=...'))}"
            class="flex-1 min-w-[180px] px-3 py-2 text-xs font-mono font-black bg-[#FCF8F0]" autocomplete="off" />
          <div class="flex items-center gap-1.5 shrink-0">
            <button type="button" id="btn-fr-preview-code" ${friendsState.busyAction === 'lookup' ? 'disabled' : ''}
              class="nb-btn px-3 py-2 text-xs inline-flex items-center gap-1">
              ${frIcon('users', 12)}
              <span>${esc(tr('Ver perfil', 'View profile'))}</span>
            </button>
            <button type="button" id="btn-fr-send-code" ${friendsState.busyAction === 'lookup' ? 'disabled' : ''}
              class="nb-btn nb-btn-yellow px-3.5 py-2 text-xs inline-flex items-center gap-1.5">
              ${frIcon('userPlus', 13)}
              <span>${esc(friendsState.busyAction === 'lookup' ? tr('Buscando...', 'Searching...') : tr('Convidar', 'Invite'))}</span>
            </button>
          </div>
        </div>
        ${feedbackHtml}
      </div>
    </div>
  `;
}

export function renderFriendsHeaderButton() {
  const btn = document.getElementById('btn-friends');
  if (!btn) return;
  const count = getTotalFriendsBadgeCount();
  btn.classList.toggle('nb-btn-yellow', Boolean(state.friendsOpen));
  btn.setAttribute('aria-expanded', state.friendsOpen ? 'true' : 'false');
  btn.setAttribute('data-tip', count > 0
    ? tr(`Amigos & Notificações (${count} pendente${count === 1 ? '' : 's'})`, `Friends & Notifications (${count} pending)`)
    : tr('Amigos, Decks compartilhados e Convites de Partida', 'Friends, Shared Decks & Match Invites'));
  btn.setAttribute('aria-label', tr('Amigos e Notificações', 'Friends and Notifications'));
  btn.innerHTML = `
    ${frIcon('users', 15)}
    ${count > 0 ? `<span class="px-1.5 py-0.2 rounded-full text-[10px] font-black leading-tight bg-[#D7653A] text-[#FCF8F0] border border-[#4E3626] tabular-nums absolute -top-1.5 -right-1.5">${count > 99 ? '99+' : count}</span>` : ''}
  `;
}

function renderInviteLinkCardModal() {
  const host = document.getElementById('friends-invite-modal');
  if (!host) return;

  if (!friendsState.inviteCardCode) {
    host.classList.add('hidden');
    host.innerHTML = '';
    return;
  }

  const st = friendsState.inviteCardStatus;
  const prof = friendsState.inviteCardProfile;
  const sharedDecks = (prof && prof.shareDecks && Array.isArray(prof.decks))
    ? prof.decks.slice().sort((a, b) => String(a.name || '').localeCompare(String(b.name || ''), 'pt-BR'))
    : [];
  const deckCount = sharedDecks.length;

  const renderProfileDecksPreview = () => {
    if (!prof) return '';
    if (!prof.shareDecks) {
      return `<div class="p-2.5 rounded-xl bg-[#F3ECE0] border border-[#DCCBAE] text-[11px] font-semibold text-muted text-center">${esc(tr('Lista de decks deste perfil está privada.', 'This profile’s deck list is set to private.'))}</div>`;
    }
    if (!sharedDecks.length) {
      return `<div class="p-2.5 rounded-xl bg-[#F3ECE0] border border-[#DCCBAE] text-[11px] font-semibold text-muted text-center">${esc(tr('Nenhum deck público cadastrado ainda.', 'No public decks registered yet.'))}</div>`;
    }
    return `
      <div class="text-left space-y-1.5 pt-2 border-t border-[#DCCBAE]">
        <div class="text-[10px] font-black uppercase tracking-wider text-muted">
          ${esc(tr(`Decks de ${prof.displayName} (${deckCount})`, `${prof.displayName}’s Decks (${deckCount})`))}
        </div>
        <div class="flex flex-wrap gap-1 max-h-36 overflow-y-auto scroll-thin pr-0.5">
          ${sharedDecks.map(dk => `
            <span class="px-2 py-0.5 rounded-full text-[11px] font-extrabold bg-[#F3ECE0] border border-[#4E3626]/60 inline-flex items-center gap-1">
              <span>${esc(dk.name)}</span>
              ${Array.isArray(dk.colors) && dk.colors.length ? renderManaIdentityHtml(dk.colors, { size: 'sm' }) : ''}
            </span>
          `).join('')}
        </div>
      </div>
    `;
  };

  let bodyHtml = '';
  if (st === 'needs_login') {
    bodyHtml = `
      <div class="text-center space-y-3">
        <div class="w-12 h-12 mx-auto rounded-2xl bg-[#F1D27A] border-2 border-[#4E3626] inline-flex items-center justify-center">${frIcon('userPlus', 22)}</div>
        <div class="space-y-1">
          <div class="text-base font-black">${esc(tr('Perfil de Amigo no Bilio', 'Bilio Friend Profile'))}</div>
          <div class="text-xs font-mono font-black px-2 py-0.5 rounded bg-[#F3ECE0] border border-[#4E3626] inline-block">${esc(friendsState.inviteCardCode)}</div>
          <p class="text-xs font-semibold text-muted pt-1">
            ${esc(tr('Entre com sua conta Google para abrir o perfil do seu amigo, ver os decks dele e enviar o pedido de amizade.', 'Sign in with Google to open your friend’s profile, view their decks, and send a friend request.'))}
          </p>
        </div>
        <div class="flex items-center justify-center gap-2 pt-1 flex-wrap">
          <button type="button" data-fr-dismiss-invite-card="1" class="nb-btn px-3 py-1.5 text-xs">${esc(tr('Agora não', 'Not now'))}</button>
          <button type="button" id="btn-friends-google-signin" class="nb-btn nb-btn-yellow px-3.5 py-1.5 text-xs">${esc(tr('Entrar com Google e abrir perfil', 'Sign in with Google & open profile'))}</button>
        </div>
      </div>
    `;
  } else if (st === 'loading') {
    bodyHtml = `<div class="py-6 text-center text-xs font-black text-muted">${esc(tr('Carregando perfil do amigo...', 'Loading friend profile...'))}</div>`;
  } else if (prof && (st === 'ready' || st === 'incoming_pending' || st === 'already_friend' || st === 'sent' || st === 'self')) {
    const statusBadge = st === 'already_friend'
      ? `<span class="px-2 py-0.5 rounded-md text-[10px] font-black badge-win">${esc(tr('✓ Já são amigos', '✓ Already friends'))}</span>`
      : (st === 'incoming_pending'
        ? `<span class="px-2 py-0.5 rounded-md text-[10px] font-black badge-pop-yellow">${esc(tr('Te enviou convite!', 'Sent you a request!'))}</span>`
        : (st === 'sent'
          ? `<span class="px-2 py-0.5 rounded-md text-[10px] font-black badge-pop-purple">${esc(tr('Pedido enviado', 'Request sent'))}</span>`
          : (st === 'self'
            ? `<span class="px-2 py-0.5 rounded-md text-[10px] font-black badge-pop-yellow">${esc(tr('Seu perfil', 'Your profile'))}</span>`
            : '')));

    let actionsHtml = '';
    if (st === 'ready') {
      actionsHtml = `
        <button type="button" data-fr-dismiss-invite-card="1" class="nb-btn px-3 py-1.5 text-xs">${esc(tr('Fechar', 'Close'))}</button>
        <button type="button" data-fr-send-invite-card-uid="${esc(prof.uid)}" class="nb-btn nb-btn-yellow px-3.5 py-1.5 text-xs inline-flex items-center gap-1.5">
          ${frIcon('userPlus', 13)}
          <span>${esc(tr('Adicionar amigo', 'Add friend'))}</span>
        </button>
      `;
    } else if (st === 'incoming_pending' && friendsState.inviteCardPairId) {
      actionsHtml = `
        <button type="button" data-fr-dismiss-invite-card="1" class="nb-btn px-3 py-1.5 text-xs">${esc(tr('Depois', 'Later'))}</button>
        <button type="button" data-fr-accept-invite-card-pair="${esc(friendsState.inviteCardPairId)}" data-friend-uid="${esc(prof.uid)}" class="nb-btn nb-btn-green px-3.5 py-1.5 text-xs inline-flex items-center gap-1.5">
          ${frIcon('check', 13)}
          <span>${esc(tr('Aceitar pedido de amizade', 'Accept friend request'))}</span>
        </button>
      `;
    } else if (st === 'already_friend') {
      actionsHtml = `
        <button type="button" data-fr-open-profile-uid="${esc(prof.uid)}" class="nb-btn px-3 py-1.5 text-xs inline-flex items-center gap-1.5">
          ${frIcon('users', 12)}
          <span>${esc(tr('Abrir nos Amigos', 'Open in Friends'))}</span>
        </button>
        <button type="button" data-fr-send-match="${esc(prof.uid)}" class="nb-btn nb-btn-yellow px-3.5 py-1.5 text-xs inline-flex items-center gap-1.5">
          ${frIcon('send', 12)}
          <span>${esc(tr('Mandar partida', 'Send match'))}</span>
        </button>
      `;
    } else if (st === 'sent') {
      actionsHtml = `
        <button type="button" data-fr-open-notifications="1" class="nb-btn px-3 py-1.5 text-xs">${esc(tr('Ver em Notificações', 'View in Notifications'))}</button>
        <button type="button" data-fr-dismiss-invite-card="1" class="nb-btn nb-btn-yellow px-3.5 py-1.5 text-xs">${esc(tr('Entendi', 'Got it'))}</button>
      `;
    } else if (st === 'self') {
      actionsHtml = `
        <button type="button" id="btn-fr-copy-link" class="nb-btn nb-btn-yellow px-3 py-1.5 text-xs inline-flex items-center gap-1.5">${frIcon('link', 12)}<span>${esc(tr('Copiar meu link', 'Copy my link'))}</span></button>
        <button type="button" data-fr-dismiss-invite-card="1" class="nb-btn px-3 py-1.5 text-xs">${esc(tr('Fechar', 'Close'))}</button>
      `;
    }

    bodyHtml = `
      <div class="text-center space-y-3">
        <div class="flex justify-center">${frAvatarHtml(prof.displayName, prof.photoURL, 'w-16 h-16')}</div>
        <div class="space-y-1">
          <div class="flex items-center justify-center gap-1.5 flex-wrap">
            <div class="text-base font-black">${esc(prof.displayName)}</div>
            ${statusBadge}
          </div>
          <div class="text-xs font-bold text-muted font-mono">
            ${esc(prof.friendCode)}${deckCount ? ` · ${deckCount} ${esc(tr(deckCount === 1 ? 'deck' : 'decks', deckCount === 1 ? 'deck' : 'decks'))}` : ''}
          </div>
          ${st === 'ready' ? `
            <p class="text-xs font-semibold text-muted pt-0.5">
              ${esc(tr(`Conecte-se com ${prof.displayName} para selecionar os decks dele nas mesas e compartilhar partidas.`, `Connect with ${prof.displayName} to pick their decks in games and share match reports.`))}
            </p>
          ` : ''}
        </div>
        ${renderProfileDecksPreview()}
        <div class="flex items-center justify-center gap-2 pt-1 flex-wrap">
          ${actionsHtml}
        </div>
      </div>
    `;
  } else {
    const msg = st === 'not_found'
      ? tr(`Código "${friendsState.inviteCardCode}" não encontrado.`, `Code "${friendsState.inviteCardCode}" not found.`)
      : tr('Não foi possível carregar o perfil deste link agora. Verifique sua conexão.', 'Could not load this profile link right now. Check your connection.');
    bodyHtml = `
      <div class="text-center space-y-3">
        <div class="text-sm font-black">${esc(msg)}</div>
        <button type="button" data-fr-dismiss-invite-card="1" class="nb-btn nb-btn-yellow px-4 py-1.5 text-xs">${esc(tr('Entendi', 'Got it'))}</button>
      </div>
    `;
  }

  host.classList.remove('hidden');
  host.innerHTML = `
    <div id="friends-invite-backdrop" class="rc-backdrop flex items-center justify-center p-4">
      <div class="nb-card w-full max-w-md p-5 space-y-3 max-h-[90dvh] overflow-y-auto scroll-thin" role="dialog" aria-modal="true" aria-label="${esc(tr('Perfil de amigo', 'Friend profile'))}">
        <div class="flex items-center justify-between gap-2 pb-2 border-b-2 border-[#4E3626]">
          <span class="text-xs font-black uppercase tracking-wider inline-flex items-center gap-1.5">
            ${frIcon('spark', 13)}
            <span>${esc(tr('Perfil de Amigo · Bilio', 'Bilio Friend Profile'))}</span>
          </span>
          <button type="button" data-fr-dismiss-invite-card="1" class="nb-btn px-2 py-1 text-xs inline-flex items-center justify-center" aria-label="${esc(tr('Fechar', 'Close'))}">
            ${frIcon('close', 13)}
          </button>
        </div>
        ${bodyHtml}
      </div>
    </div>
  `;
}

export function renderFriendsModal() {
  renderFriendsHeaderButton();
  renderInviteLinkCardModal();

  const host = document.getElementById('friends-modal');
  if (!host) return;

  const isSignedIn = Boolean(cloudState.user);
  const badgeCount = getTotalFriendsBadgeCount();
  const friendsCount = getAcceptedFriends().length;
  const activeTab = state.friendsTab || 'notifications';

  const hubSlot = document.getElementById('hub-friends-slot');
  const embeddedMode = Boolean(hubSlot && state.dataHubOpen && state.dataHubTab === 'friends');

  if (!state.friendsOpen && !embeddedMode) {
    host.classList.add('hidden');
    host.innerHTML = '';
    return;
  }

  let contentHtml = '';
  if (!isSignedIn) {
    contentHtml = frRenderGoogleGate();
  } else if (activeTab === 'friends') {
    contentHtml = frRenderFriendsListTab();
  } else if (activeTab === 'code') {
    contentHtml = frRenderCodeTab();
  } else {
    contentHtml = frRenderNotificationsTab();
  }

  const subTabsHtml = isSignedIn ? `
    <div class="flex items-center gap-1.5 flex-wrap pb-2.5 border-b border-[#DCCBAE]">
      <button type="button" data-fr-tab="notifications"
        class="nb-pill px-3 py-1.5 text-xs inline-flex items-center gap-1.5 ${activeTab === 'notifications' ? 'nb-pill-active' : ''}">
        ${frIcon('bell', 12)}
        <span>${esc(tr('Notificações', 'Notifications'))}</span>
        ${badgeCount > 0 ? `<span class="px-1.5 py-0.2 rounded-full text-[10px] font-black bg-[#D7653A] text-[#FCF8F0] tabular-nums">${badgeCount}</span>` : ''}
      </button>
      <button type="button" data-fr-tab="friends"
        class="nb-pill px-3 py-1.5 text-xs inline-flex items-center gap-1.5 ${activeTab === 'friends' ? 'nb-pill-active' : ''}">
        ${frIcon('users', 12)}
        <span>${esc(tr('Meus Amigos', 'My Friends'))} (${friendsCount})</span>
      </button>
      <button type="button" data-fr-tab="code"
        class="nb-pill px-3 py-1.5 text-xs inline-flex items-center gap-1.5 ${activeTab === 'code' ? 'nb-pill-active' : ''}">
        ${frIcon('userPlus', 12)}
        <span>${esc(tr('Meu Código / +Add', 'My Code / +Add'))}</span>
      </button>
    </div>
  ` : '';

  if (embeddedMode && !state.friendsOpen) {
    host.classList.add('hidden');
    host.innerHTML = '';
    renderWithScrollGuard(hubSlot, () => {
      hubSlot.innerHTML = `<div class="space-y-3">${subTabsHtml}${contentHtml}</div>`;
    }, { contextKey: `friends-hub::${activeTab}` });
    return;
  }

  host.classList.remove('hidden');
  renderWithScrollGuard(host, () => {
    host.innerHTML = `
    <div id="friends-backdrop" class="rc-backdrop flex items-center justify-center p-3 sm:p-5 overflow-y-auto">
      <div class="nb-card w-full max-w-xl max-h-[90dvh] flex flex-col overflow-hidden" role="dialog" aria-modal="true" aria-label="${esc(tr('Central de Amigos', 'Friends Hub'))}">
        <!-- Modal Header -->
        <div class="px-4 sm:px-5 py-3.5 bg-[#F1D27A] border-b-2 border-[#4E3626] flex items-center justify-between gap-2">
          <div class="flex items-center gap-2 min-w-0">
            <span class="w-8 h-8 rounded-lg bg-[#FCF8F0] border-2 border-[#4E3626] inline-flex items-center justify-center text-[#4E3626] shrink-0">
              ${frIcon('users', 16)}
            </span>
            <div class="min-w-0">
              <h2 class="text-sm sm:text-base font-black leading-tight truncate">${esc(tr('Central de Amigos', 'Friends Hub'))}</h2>
              <p class="text-[11px] font-bold opacity-80 truncate">${esc(tr('Decks compartilhados e convites de partida', 'Shared decks & match invites'))}</p>
            </div>
          </div>
          <button type="button" id="btn-close-friends" class="nb-btn px-2 py-1 text-xs inline-flex items-center justify-center" aria-label="${esc(tr('Fechar', 'Close'))}">
            ${frIcon('close', 14)}
          </button>
        </div>

        ${isSignedIn ? `
          <div class="px-4 sm:px-5 pt-3 pb-2 bg-[#F3ECE0] border-b-2 border-[#DCCBAE] flex items-center gap-1.5 flex-wrap">
            <button type="button" data-fr-tab="notifications"
              class="nb-pill px-3 py-1.5 text-xs inline-flex items-center gap-1.5 ${activeTab === 'notifications' ? 'nb-pill-active' : ''}">
              ${frIcon('bell', 12)}
              <span>${esc(tr('Notificações', 'Notifications'))}</span>
              ${badgeCount > 0 ? `<span class="px-1.5 py-0.2 rounded-full text-[10px] font-black bg-[#D7653A] text-[#FCF8F0] tabular-nums">${badgeCount}</span>` : ''}
            </button>
            <button type="button" data-fr-tab="friends"
              class="nb-pill px-3 py-1.5 text-xs inline-flex items-center gap-1.5 ${activeTab === 'friends' ? 'nb-pill-active' : ''}">
              ${frIcon('users', 12)}
              <span>${esc(tr('Meus Amigos', 'My Friends'))} (${friendsCount})</span>
            </button>
            <button type="button" data-fr-tab="code"
              class="nb-pill px-3 py-1.5 text-xs inline-flex items-center gap-1.5 ${activeTab === 'code' ? 'nb-pill-active' : ''}">
              ${frIcon('userPlus', 12)}
              <span>${esc(tr('Meu Código / +Add', 'My Code / +Add'))}</span>
            </button>
          </div>
        ` : ''}

        <!-- Modal Body -->
        <div class="p-4 sm:p-5 overflow-y-auto scroll-thin flex-1">
          ${contentHtml}
        </div>
      </div>
    </div>
  `;
  }, { contextKey: `friends::${activeTab}` });
}
