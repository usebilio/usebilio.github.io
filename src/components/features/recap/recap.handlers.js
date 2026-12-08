import { tr } from '../../../services/i18n.service.js';
import { showToast } from '../../ui/toast.js';
import { fetchScryfallCardArt } from '../../../services/scryfall-autocomplete.service.js';
import { RC_SLIDE_COUNT, rcUiState, buildRecapData, resolveRecapScope } from './recap.service.js';
import { renderRecapModal } from './recap.view.js';
import { shareOrDownloadRecapPoster } from './recap.canvas.js';

let rcArtSeq = 0;

async function rcLoadMvpArt() {
  const data = buildRecapData();
  const mvp = data.mvpDeck;
  if (!mvp || !mvp.searchName) {
    rcUiState.mvpArtUrl = '';
    rcUiState.mvpArtDeck = '';
    return;
  }
  if (rcUiState.mvpArtDeck === mvp.deck && rcUiState.mvpArtUrl) return;
  const seq = ++rcArtSeq;
  const res = await fetchScryfallCardArt(mvp.searchName);
  if (seq !== rcArtSeq || !rcUiState.open) return;
  rcUiState.mvpArtDeck = mvp.deck;
  rcUiState.mvpArtUrl = (res && res.artUrl) ? res.artUrl : '';
  renderRecapModal();
}

export function openRecapModal(scope = '') {
  rcUiState.scope = resolveRecapScope(scope);
  rcUiState.slideIndex = 0;
  rcUiState.open = true;
  rcUiState.exporting = false;
  renderRecapModal();
  rcLoadMvpArt();
}

export function isRecapModalOpen() {
  return Boolean(rcUiState.open);
}

export function closeRecapModal() {
  if (!rcUiState.open) return false;
  rcUiState.open = false;
  rcUiState.exporting = false;
  renderRecapModal();
  return true;
}

export function handleRecapClick(e) {
  const openBtn = e.target.closest('[data-open-recap]');
  if (openBtn) {
    openRecapModal(openBtn.dataset.openRecap || '');
    return true;
  }
  if (!rcUiState.open) return false;

  if (e.target.closest('#btn-rc-close') || e.target.id === 'recap-backdrop') {
    closeRecapModal();
    return true;
  }

  const scopeBtn = e.target.closest('[data-rc-scope]');
  if (scopeBtn) {
    rcUiState.scope = resolveRecapScope(scopeBtn.dataset.rcScope);
    rcUiState.slideIndex = 0;
    rcUiState.mvpArtUrl = '';
    rcUiState.mvpArtDeck = '';
    renderRecapModal();
    rcLoadMvpArt();
    return true;
  }

  const gotoBtn = e.target.closest('[data-rc-goto]');
  if (gotoBtn) {
    const target = Number(gotoBtn.dataset.rcGoto);
    if (Number.isInteger(target) && target >= 0 && target < RC_SLIDE_COUNT) {
      rcUiState.slideIndex = target;
      renderRecapModal();
    }
    return true;
  }

  if (e.target.closest('#btn-rc-prev')) {
    if (rcUiState.slideIndex > 0) {
      rcUiState.slideIndex -= 1;
      renderRecapModal();
    }
    return true;
  }

  if (e.target.closest('#btn-rc-next')) {
    if (rcUiState.slideIndex < RC_SLIDE_COUNT - 1) {
      rcUiState.slideIndex += 1;
      renderRecapModal();
    }
    return true;
  }

  if (e.target.closest('#btn-rc-restart')) {
    rcUiState.slideIndex = 0;
    renderRecapModal();
    return true;
  }

  if (e.target.closest('#btn-rc-share')) {
    if (rcUiState.exporting) return true;
    rcUiState.exporting = true;
    renderRecapModal();
    const data = buildRecapData();
    shareOrDownloadRecapPoster(data).then(res => {
      rcUiState.exporting = false;
      renderRecapModal();
      if (res && res.ok) {
        showToast(res.mode === 'share'
          ? tr('Recap compartilhado!', 'Recap shared!')
          : tr('Imagem do Bilio Recap baixada (PNG)!', 'Bilio Recap image downloaded (PNG)!'));
      } else if (!res || res.mode !== 'cancelled') {
        showToast(tr('Não foi possível gerar a imagem agora.', 'Could not generate image right now.'), 'error');
      }
    });
    return true;
  }

  return false;
}

export function handleRecapKeydown(e) {
  if (!rcUiState.open) return false;
  if (e.key === 'ArrowRight') {
    if (rcUiState.slideIndex < RC_SLIDE_COUNT - 1) {
      rcUiState.slideIndex += 1;
      renderRecapModal();
    }
    return true;
  }
  if (e.key === 'ArrowLeft') {
    if (rcUiState.slideIndex > 0) {
      rcUiState.slideIndex -= 1;
      renderRecapModal();
    }
    return true;
  }
  return false;
}
