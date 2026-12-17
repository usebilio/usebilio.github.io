import { state } from '../../../lib/state/store.js';
import { tr } from '../../../services/i18n.service.js';
import { signInWithGoogle } from '../../../services/cloud/firebase.service.js';
import {
  friendsState,
  getFriendByUid,
  getTotalFriendsBadgeCount,
  buildFriendInviteUrl,
  openFriendInviteLinkCard,
  setShareDecksPref,
  sendFriendRequestByCode,
  sendFriendRequestByUid,
  acceptFriendRequest,
  removeOrDeclineFriendship,
  acceptMatchInvite,
  declineMatchInvite,
  dismissInviteLinkCard,
  refreshFriendProfiles
} from '../../../services/cloud/friends.cloud.js';
import { showToast, copyTextToClipboard } from '../../ui/toast.js';
import { renderFriendsModal } from './friends.view.js';

export function openFriendsModal(initialTab = '') {
  state.friendsOpen = true;
  state.friendsRemoveConfirmUid = '';
  if (initialTab) {
    state.friendsTab = initialTab;
  } else {
    state.friendsTab = getTotalFriendsBadgeCount() > 0 ? 'notifications' : 'friends';
  }
  renderFriendsModal();
}

export function closeFriendsModal() {
  let changed = false;
  if (state.friendsOpen) {
    state.friendsOpen = false;
    state.friendsRemoveConfirmUid = '';
    friendsState.lookupResult = null;
    changed = true;
  }
  if (friendsState.inviteCardCode) {
    dismissInviteLinkCard();
    changed = true;
  }
  if (changed) renderFriendsModal();
  return changed;
}

export function handleFriendsClick(e, { render, onDataChange }) {
  if (e.target.closest('#btn-friends')) {
    if (state.friendsOpen) closeFriendsModal();
    else openFriendsModal();
    return true;
  }

  if (e.target.closest('#btn-close-friends') || e.target.id === 'friends-backdrop') {
    closeFriendsModal();
    return true;
  }

  if (e.target.closest('[data-fr-dismiss-invite-card]') || e.target.id === 'friends-invite-backdrop') {
    dismissInviteLinkCard();
    return true;
  }

  if (e.target.closest('#btn-friends-google-signin')) {
    signInWithGoogle().then(res => {
      if (res && !res.ok && res.reason !== 'cancelled') {
        showToast(tr('Não foi possível entrar com Google agora.', 'Could not sign in with Google right now.'), 'error');
      }
    });
    return true;
  }

  const sendCardUidBtn = e.target.closest('[data-fr-send-invite-card-uid]');
  if (sendCardUidBtn) {
    const uid = sendCardUidBtn.dataset.frSendInviteCardUid;
    sendFriendRequestByUid(uid).then(res => {
      if (res.ok) {
        friendsState.inviteCardStatus = 'sent';
        showToast(tr('Pedido de amizade enviado!', 'Friend request sent!'));
        dismissInviteLinkCard();
      } else {
        showToast(tr('Não foi possível enviar o pedido agora.', 'Could not send request right now.'), 'error');
      }
    });
    return true;
  }

  const acceptCardBtn = e.target.closest('[data-fr-accept-invite-card-pair]');
  if (acceptCardBtn) {
    const pairId = acceptCardBtn.dataset.frAcceptInviteCardPair;
    const friendUid = acceptCardBtn.dataset.friendUid || '';
    acceptFriendRequest(pairId).then(res => {
      if (res.ok) {
        dismissInviteLinkCard();
        state.dataHubOpen = true;
        state.dataHubTab = 'friends';
        state.friendsTab = 'friends';
        if (friendUid) state.friendsExpandedUid = friendUid;
        render();
        showToast(tr('Amizade confirmada! Perfil e decks liberados.', 'Friend confirmed! Profile & decks unlocked.'));
      } else {
        showToast(tr('Erro ao aceitar pedido.', 'Could not accept request.'), 'error');
      }
    });
    return true;
  }

  const openProfileBtn = e.target.closest('[data-fr-open-profile-uid]');
  if (openProfileBtn) {
    const uid = openProfileBtn.dataset.frOpenProfileUid || '';
    dismissInviteLinkCard();
    state.dataHubOpen = true;
    state.dataHubTab = 'friends';
    state.friendsTab = 'friends';
    state.friendsExpandedUid = uid;
    render();
    return true;
  }

  if (e.target.closest('[data-fr-open-notifications]')) {
    dismissInviteLinkCard();
    state.dataHubOpen = true;
    state.dataHubTab = 'friends';
    state.friendsTab = 'notifications';
    render();
    return true;
  }

  const tabBtn = e.target.closest('[data-fr-tab]');
  if (tabBtn) {
    state.friendsTab = tabBtn.dataset.frTab || 'notifications';
    state.friendsRemoveConfirmUid = '';
    renderFriendsModal();
    return true;
  }

  if (e.target.closest('#btn-fr-copy-code')) {
    copyTextToClipboard(friendsState.myCode || '', tr('Código de amigo copiado!', 'Friend code copied!'));
    return true;
  }

  if (e.target.closest('#btn-fr-copy-link')) {
    const url = buildFriendInviteUrl(friendsState.myCode);
    copyTextToClipboard(url, tr('Link do seu perfil copiado! Mande para seus amigos.', 'Profile invite link copied! Share it with friends.'));
    return true;
  }

  if (e.target.closest('#btn-fr-share-link')) {
    const url = buildFriendInviteUrl(friendsState.myCode);
    const title = tr('Me adicione como amigo no Bilio!', 'Add me as a friend on Bilio!');
    const text = tr(`Acesse meu perfil no Bilio para conectarmos nossos decks e partidas: ${url}`, `Open my Bilio profile to connect our decks and matches: ${url}`);
    if (typeof navigator !== 'undefined' && typeof navigator.share === 'function') {
      navigator.share({ title, text, url }).catch(() => {
        copyTextToClipboard(url, tr('Link do seu perfil copiado!', 'Profile link copied!'));
      });
    } else {
      copyTextToClipboard(url, tr('Link do seu perfil copiado! Mande no WhatsApp.', 'Profile link copied! Share it with friends.'));
    }
    return true;
  }

  const copyFriendLinkBtn = e.target.closest('[data-fr-copy-friend-link]');
  if (copyFriendLinkBtn) {
    const fCode = copyFriendLinkBtn.dataset.frCopyFriendLink || '';
    const fName = copyFriendLinkBtn.dataset.friendName || tr('amigo', 'friend');
    const url = buildFriendInviteUrl(fCode);
    copyTextToClipboard(url, tr(`Link do perfil de ${fName} copiado!`, `${fName}’s profile link copied!`));
    return true;
  }

  if (e.target.closest('#btn-fr-preview-code')) {
    const raw = (state.friendsCodeInput || '').trim();
    if (!raw) {
      showToast(tr('Cole o código ou link do perfil do seu amigo.', 'Paste your friend’s code or profile link.'), 'error');
      return true;
    }
    openFriendInviteLinkCard(raw).then(opened => {
      if (!opened) {
        showToast(tr('Código ou link inválido. Confira e tente novamente.', 'Invalid code or link. Double-check and try again.'), 'error');
      }
    });
    return true;
  }

  if (e.target.closest('#btn-fr-toggle-share-decks')) {
    setShareDecksPref(!friendsState.shareDecks).then(() => {
      showToast(friendsState.shareDecks
        ? tr('Lista de decks compartilhada com amigos.', 'Deck list shared with friends.')
        : tr('Lista de decks definida como privada.', 'Deck list set to private.'));
    });
    return true;
  }

  if (e.target.closest('#btn-fr-send-code')) {
    const raw = (state.friendsCodeInput || '').trim();
    if (!raw) {
      showToast(tr('Digite o código do seu amigo.', 'Enter your friend’s code.'), 'error');
      return true;
    }
    sendFriendRequestByCode(raw).then(res => {
      if (res && res.status === 'sent') {
        state.friendsCodeInput = '';
        showToast(tr('Pedido de amizade enviado!', 'Friend request sent!'));
      }
      renderFriendsModal();
    });
    return true;
  }

  if (e.target.closest('#btn-fr-refresh-profiles')) {
    refreshFriendProfiles().then(() => {
      showToast(tr('Decks dos amigos atualizados!', 'Friends’ decks refreshed!'));
      render();
    });
    return true;
  }

  const sendMatchBtn = e.target.closest('[data-fr-send-match]');
  if (sendMatchBtn) {
    const uid = sendMatchBtn.dataset.frSendMatch || '';
    const deckCmd = sendMatchBtn.dataset.frDeck || '';
    const friend = getFriendByUid(uid);
    if (friend) {
      state.dataHubOpen = false;
      closeFriendsModal();
      state.tab = 'report';
      state.report.sendToFriends = true;
      const opps = Array.isArray(state.report.opponents) && state.report.opponents.length
        ? state.report.opponents
        : [{ cmd: '', player: '', winner: false, friendUid: '' }];
      const existingIdx = opps.findIndex(o => o.friendUid === friend.uid || o.player.trim().toLowerCase() === friend.displayName.trim().toLowerCase());
      if (existingIdx >= 0) {
        opps[existingIdx].friendUid = friend.uid;
        opps[existingIdx].player = friend.displayName;
        if (deckCmd) opps[existingIdx].cmd = deckCmd;
      } else {
        const emptyIdx = opps.findIndex(o => !o.friendUid && !o.player.trim() && !o.cmd.trim());
        const targetIdx = emptyIdx >= 0 ? emptyIdx : 0;
        opps[targetIdx] = { cmd: deckCmd || '', player: friend.displayName, winner: false, friendUid: friend.uid };
      }
      state.report.opponents = opps;
      render();
      showToast(deckCmd
        ? tr(`Pronto para mandar partida contra ${friend.displayName} (${deckCmd})!`, `Ready to send match vs ${friend.displayName} (${deckCmd})!`)
        : tr(`Pronto para mandar partida para ${friend.displayName}! Escolha os decks e salve.`, `Ready to send match to ${friend.displayName}! Pick decks and save.`));
    }
    return true;
  }

  const toggleDecksBtn = e.target.closest('[data-fr-toggle-decks]');
  if (toggleDecksBtn) {
    const uid = toggleDecksBtn.dataset.frToggleDecks;
    state.friendsExpandedUid = state.friendsExpandedUid === uid ? '' : uid;
    renderFriendsModal();
    return true;
  }

  const askRemoveBtn = e.target.closest('[data-fr-ask-remove]');
  if (askRemoveBtn) {
    state.friendsRemoveConfirmUid = askRemoveBtn.dataset.frAskRemove || '';
    renderFriendsModal();
    return true;
  }

  const acceptPairBtn = e.target.closest('[data-fr-accept-pair]');
  if (acceptPairBtn) {
    const pairId = acceptPairBtn.dataset.frAcceptPair;
    acceptFriendRequest(pairId).then(res => {
      if (res.ok) showToast(tr('Amizade confirmada! Agora vocês veem os decks um do outro.', 'Friend confirmed! You can now see each other’s decks.'));
      else showToast(tr('Erro ao aceitar pedido.', 'Could not accept request.'), 'error');
    });
    return true;
  }

  const removePairBtn = e.target.closest('[data-fr-remove-pair]');
  if (removePairBtn) {
    const pairId = removePairBtn.dataset.frRemovePair;
    state.friendsRemoveConfirmUid = '';
    removeOrDeclineFriendship(pairId).then(res => {
      if (res.ok) showToast(tr('Vínculo removido.', 'Connection removed.'));
      else showToast(tr('Não foi possível remover agora.', 'Could not remove right now.'), 'error');
    });
    return true;
  }

  const acceptInvBtn = e.target.closest('[data-fr-accept-invite]');
  if (acceptInvBtn) {
    const invId = acceptInvBtn.dataset.frAcceptInvite;
    const selEl = document.getElementById(`fr-inv-deck-${invId}`);
    const deckSelection = selEl
      ? String(selEl.value || '').trim()
      : String((friendsState.inviteDeckSelections && friendsState.inviteDeckSelections[invId]) || '').trim();
    acceptMatchInvite(invId, { onDataChange, deckSelection }).then(res => {
      if (res.ok) {
        showToast(res.mode === 'updated'
          ? tr(`Partida ${res.match.id} atualizada no seu histórico (${res.match.deck})!`, `Match ${res.match.id} updated in your history (${res.match.deck})!`)
          : tr(`Partida ${res.match.id} vinculada a "${res.match.deck}"!`, `Match ${res.match.id} saved under "${res.match.deck}"!`));
      } else if (res.reason === 'deck_selection_required') {
        showToast(tr('Escolha a qual dos seus decks vincular esta partida antes de aceitar.', 'Pick which of your decks to bind this match to before accepting.'), 'error');
        if (selEl) selEl.focus();
      } else {
        showToast(tr('Não foi possível aceitar a partida agora.', 'Could not accept match right now.'), 'error');
      }
    });
    return true;
  }

  const declineInvBtn = e.target.closest('[data-fr-decline-invite]');
  if (declineInvBtn) {
    const invId = declineInvBtn.dataset.frDeclineInvite;
    declineMatchInvite(invId).then(res => {
      if (res.ok) showToast(tr('Convite descartado.', 'Invite dismissed.'));
    });
    return true;
  }

  return false;
}

export function handleFriendsInput(e) {
  if (e.target.id === 'fr-add-code-input') {
    state.friendsCodeInput = e.target.value;
    return true;
  }
  return false;
}

export function handleFriendsChange(e) {
  const sel = e.target && e.target.closest ? e.target.closest('[data-fr-invite-deck]') : null;
  if (sel) {
    const invId = sel.dataset.frInviteDeck || '';
    if (invId) {
      if (!friendsState.inviteDeckSelections) friendsState.inviteDeckSelections = {};
      friendsState.inviteDeckSelections[invId] = String(sel.value || '').trim();
      renderFriendsModal();
    }
    return true;
  }
  return false;
}

export function handleFriendsKeydown(e) {
  if (e.target && e.target.id === 'fr-add-code-input' && e.key === 'Enter') {
    e.preventDefault();
    const btn = document.getElementById('btn-fr-send-code');
    if (btn) btn.click();
    return true;
  }
  return false;
}
