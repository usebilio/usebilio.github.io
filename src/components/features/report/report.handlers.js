import { state, getActiveFormat } from '../../../lib/state/store.js';
import { tr } from '../../../services/i18n.service.js';
import { getFormatPendingMatches, removePendingMatchById } from '../../../lib/data/matches.repository.js';
import { getFriendByUid, resolveFriendByUidOrName } from '../../../services/cloud/friends.cloud.js';
import { deckDisplayName } from '../../../lib/decks/deck-style.service.js';
import { todayIso } from '../../../lib/utils/formatters.js';
import { showToast, copyTextToClipboard } from '../../ui/toast.js';
import {
  buildReportText,
  buildReportTextFromMatch,
  buildSheetsTsv,
  parseTemplateText,
  submitReportToPanel,
  updateReportPreviewLive
} from './report.service.js';

export function handleReportClick(e, { render, onDataChange }) {
  const pickDeck = e.target.closest('[data-rep-pick-deck]');
  if (pickDeck) {
    const dk = pickDeck.dataset.repPickDeck;
    state.report.borrowed = /\(emprestado\)/i.test(dk);
    state.report.deck = deckDisplayName(dk).replace(/\s*\((?:emprestado|borrowed)\)/i, '').trim();
    render();
    return true;
  }

  const repRes = e.target.closest('[data-rep-res]');
  if (repRes) {
    state.report.res = repRes.dataset.repRes;
    if (state.report.res !== 'D') {
      state.report.playerConceded = false;
      state.report.opponents.forEach(o => { o.winner = false; });
    } else if (state.report.opponents.length === 1) {
      state.report.opponents[0].winner = true;
      state.report.opponents[0].conceded = false;
    }
    render();
    return true;
  }

  if (e.target.closest('[data-rep-player-conceded]') && state.report.res === 'D') {
    state.report.playerConceded = !state.report.playerConceded;
    render();
    return true;
  }

  const repOrdem = e.target.closest('[data-rep-ordem]');
  if (repOrdem) { state.report.ordem = repOrdem.dataset.repOrdem; render(); return true; }

  const repTurns = e.target.closest('[data-rep-turns]');
  if (repTurns) { state.report.turns = repTurns.dataset.repTurns; render(); return true; }

  if (e.target.id === 'btn-rep-date-today') {
    const iso = todayIso();
    state.report.date = iso;
    state.report.year = iso.slice(0, 4);
    state.report.monthIdx = parseInt(iso.slice(5, 7), 10) - 1;
    render();
    return true;
  }
  if (e.target.id === 'btn-rep-date-clear') {
    state.report.date = '';
    render();
    return true;
  }

  const repPreset = e.target.closest('[data-rep-preset]');
  if (repPreset) {
    const len = Number(repPreset.dataset.repPreset);
    while (state.report.opponents.length < len) state.report.opponents.push({ cmd: '', player: '', winner: false, conceded: false, friendUid: '' });
    if (state.report.opponents.length > len) state.report.opponents = state.report.opponents.slice(0, len);
    if (state.report.res === 'D' && state.report.opponents.length === 1) {
      state.report.opponents[0].winner = true;
      state.report.opponents[0].conceded = false;
    }
    render();
    return true;
  }

  const pickFriend = e.target.closest('[data-opp-pick-friend]');
  if (pickFriend) {
    const idx = Number(pickFriend.dataset.oppPickFriend);
    const uid = pickFriend.dataset.friendUid || '';
    const opp = state.report.opponents[idx];
    if (opp && uid) {
      if (opp.friendUid === uid) {
        opp.friendUid = '';
      } else {
        const friend = getFriendByUid(uid);
        state.report.opponents.forEach((other, i) => {
          if (i !== idx && other.friendUid === uid) other.friendUid = '';
        });
        opp.friendUid = uid;
        if (friend) opp.player = friend.displayName;
      }
      render();
      return true;
    }
  }

  const pickFriendDeck = e.target.closest('[data-opp-pick-friend-deck]');
  if (pickFriendDeck) {
    const idx = Number(pickFriendDeck.dataset.oppPickFriendDeck);
    const dk = pickFriendDeck.dataset.friendDeck || '';
    if (state.report.opponents[idx] && dk) {
      state.report.opponents[idx].cmd = dk;
      render();
      return true;
    }
  }

  const oppWin = e.target.closest('[data-opp-winner]');
  if (oppWin && state.report.res === 'D') {
    const idx = Number(oppWin.dataset.oppWinner);
    const already = state.report.opponents[idx].winner;
    state.report.opponents.forEach((o, i) => {
      o.winner = i === idx ? !already : false;
      if (o.winner) o.conceded = false;
    });
    render();
    return true;
  }

  const oppConceded = e.target.closest('[data-opp-conceded]');
  if (oppConceded) {
    const idx = Number(oppConceded.dataset.oppConceded);
    const opp = state.report.opponents[idx];
    if (opp) {
      opp.conceded = !opp.conceded;
      if (opp.conceded) opp.winner = false;
      render();
      return true;
    }
  }

  const oppRem = e.target.closest('[data-opp-remove]');
  if (oppRem && state.report.opponents.length > 1) {
    state.report.opponents.splice(Number(oppRem.dataset.oppRemove), 1);
    if (state.report.res === 'D' && state.report.opponents.length === 1) {
      state.report.opponents[0].winner = true;
      state.report.opponents[0].conceded = false;
    }
    render();
    return true;
  }

  if (e.target.id === 'btn-add-opp') {
    state.report.opponents.push({ cmd: '', player: '', winner: false, conceded: false, friendUid: '' });
    render();
    return true;
  }

  if (e.target.id === 'btn-toggle-paste') {
    state.report.showPasteBox = !state.report.showPasteBox;
    render();
    return true;
  }

  if (e.target.id === 'btn-parse-paste') {
    const parsed = parseTemplateText(state.report.pasteText || '');
    state.report = { ...state.report, ...parsed, showPasteBox: false, pasteText: '' };
    render();
    showToast(tr('Formulário preenchido!', 'Form filled!'));
    return true;
  }

  if (e.target.id === 'btn-clear-report') {
    state.report.deck = '';
    state.report.borrowed = false;
    state.report.res = 'V';
    state.report.playerConceded = false;
    state.report.ordem = '';
    state.report.turns = '';
    state.report.notes = '';
    const defaultCount = getActiveFormat().defaultOpps || 3;
    state.report.opponents = Array.from({ length: defaultCount }, () => ({ cmd: '', player: '', winner: false, conceded: false, friendUid: '' }));
    state.report.sendToFriends = true;
    render();
    return true;
  }

  if (e.target.id === 'btn-submit-report') {
    submitReportToPanel({ onDataChange });
    return true;
  }

  if (e.target.id === 'btn-copy-current-report' || e.target.id === 'btn-copy-preview') {
    copyTextToClipboard(buildReportText(state.report), tr('Resumo da partida copiado!', 'Match summary copied!'));
    return true;
  }

  if (e.target.id === 'btn-copy-tsv') {
    copyTextToClipboard(buildSheetsTsv(state.report), tr('Linha TSV copiada!', 'TSV row copied!'));
    return true;
  }

  if (e.target.id === 'btn-copy-all-pending') {
    const fmtPend = getFormatPendingMatches();
    copyTextToClipboard(fmtPend.map(buildReportTextFromMatch).join('\n\n---\n\n'), tr(`${fmtPend.length} report(s) copiado(s)!`, `${fmtPend.length} report(s) copied!`));
    return true;
  }

  const copyPend = e.target.closest('[data-copy-pending-id]');
  if (copyPend) {
    const pid = copyPend.dataset.copyPendingId;
    const m = getFormatPendingMatches().find(x => x.id === pid);
    if (m) copyTextToClipboard(buildReportTextFromMatch(m), tr(`Report da ${m.id} copiado!`, `Report for ${m.id} copied!`));
    return true;
  }

  const remPend = e.target.closest('[data-remove-pending-id]');
  if (remPend) {
    const removed = removePendingMatchById(remPend.dataset.removePendingId, state.format);
    if (removed) {
      onDataChange();
      showToast(tr(`${removed.id} removida do seu Hub.`, `${removed.id} removed from your Hub.`));
    }
    return true;
  }

  return false;
}

export function handleReportInput(e, { render } = {}) {
  if (e.target.id === 'rep-deck') { state.report.deck = e.target.value; updateReportPreviewLive(); return true; }
  if (e.target.id === 'rep-turns') {
    state.report.turns = e.target.value;
    document.querySelectorAll('[data-rep-turns]').forEach(btn => {
      btn.classList.toggle('nb-pill-active', btn.dataset.repTurns === String(state.report.turns).trim());
    });
    updateReportPreviewLive();
    return true;
  }
  if (e.target.id === 'rep-notes') { state.report.notes = e.target.value; updateReportPreviewLive(); return true; }
  if (e.target.id === 'rep-paste-area') { state.report.pasteText = e.target.value; return true; }
  if (e.target.dataset && e.target.dataset.oppField) {
    const idx = Number(e.target.dataset.oppIdx);
    const opp = state.report.opponents[idx];
    if (opp) {
      opp[e.target.dataset.oppField] = e.target.value;
      if (e.target.dataset.oppField === 'player') {
        const prevUid = opp.friendUid || '';
        const matched = resolveFriendByUidOrName('', e.target.value);
        opp.friendUid = matched ? matched.uid : '';
        if (opp.friendUid !== prevUid && typeof render === 'function') {
          render(`rep-opp-player-${idx}`);
          return true;
        }
      }
      updateReportPreviewLive();
      return true;
    }
  }
  return false;
}

export function handleReportChange(e, { render }) {
  if (e.target.id === 'rep-date') {
    const iso = e.target.value;
    state.report.date = iso;
    if (iso && /^\d{4}-\d{2}-\d{2}$/.test(iso)) {
      state.report.year = iso.slice(0, 4);
      state.report.monthIdx = parseInt(iso.slice(5, 7), 10) - 1;
    }
    render();
    return true;
  }
  if (e.target.id === 'rep-month') {
    state.report.monthIdx = Number(e.target.value);
    if (state.report.date && parseInt(state.report.date.slice(5, 7), 10) - 1 !== state.report.monthIdx) {
      state.report.date = '';
    }
    render();
    return true;
  }
  if (e.target.id === 'rep-borrowed') {
    state.report.borrowed = e.target.checked;
    updateReportPreviewLive();
    return true;
  }
  if (e.target.id === 'rep-send-friends') {
    state.report.sendToFriends = e.target.checked;
    return true;
  }
  return false;
}
