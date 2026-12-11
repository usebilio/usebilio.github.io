import { state, getActiveFormat } from '../../lib/state/store.js';
import { getMatches, getAllMatches } from '../../lib/data/matches.repository.js';
import { tr, resLabelOf } from '../../services/i18n.service.js';
import { loadCommanderArtImages } from '../../services/scryfall-art.service.js';
import { extractMatchShareModel, renderMatchShareCardCanvas } from '../../lib/share/match-share-card.canvas.js';
import { deckDisplayName } from '../../lib/decks/deck-style.service.js';
import { esc } from '../../lib/utils/formatters.js';
import { showToast } from './toast.js';
import { renderBilioSpinner } from './bilio-loader.view.js';

const msModalState = {
  open: false,
  match: null,
  themeMode: 'midnight', // 'midnight' | 'light'
  loading: false,
  artImages: {},
  dataUrl: '',
  blob: null,
  reqToken: 0
};

function msShareIconSvg(size = 14) {
  return `<svg width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.3" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" style="display:inline-block;vertical-align:middle;"><circle cx="18" cy="5" r="3"/><circle cx="6" cy="12" r="3"/><circle cx="18" cy="19" r="3"/><line x1="8.59" y1="13.51" x2="15.42" y2="17.49"/><line x1="15.41" y1="6.51" x2="8.59" y2="10.49"/></svg>`;
}

function msDownloadIconSvg(size = 14) {
  return `<svg width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.3" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" style="display:inline-block;vertical-align:middle;"><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><polyline points="7 10 12 15 17 10"/><line x1="12" y1="15" x2="12" y2="3"/></svg>`;
}

function msCopyIconSvg(size = 14) {
  return `<svg width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.3" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" style="display:inline-block;vertical-align:middle;"><rect x="9" y="9" width="13" height="13" rx="2"/><path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1"/></svg>`;
}

function msBuildPreviewCanvas() {
  if (!msModalState.match) return;
  const fmt = getActiveFormat();
  const formatLabel = fmt ? (state.lang === 'en' ? fmt.en : fmt.pt) : 'MTG COMMANDER';
  const canvas = renderMatchShareCardCanvas(msModalState.match, {
    artImages: msModalState.artImages,
    themeMode: msModalState.themeMode,
    playerName: state.playerName || '',
    formatLabel: `MTG ${formatLabel}`
  });
  try {
    msModalState.dataUrl = canvas.toDataURL('image/png');
  } catch (_) {
    msModalState.dataUrl = '';
  }
  canvas.toBlob(blob => {
    msModalState.blob = blob || null;
  }, 'image/png');
}

export function renderMatchShareModal() {
  const root = document.getElementById('match-share-modal');
  if (!root) return;
  if (!msModalState.open || !msModalState.match) {
    root.className = 'hidden';
    root.innerHTML = '';
    return;
  }

  const m = msModalState.match;
  const isDark = msModalState.themeMode !== 'light';
  root.className = 'fixed inset-0 z-50 bg-[#0D0F17]/80 flex items-center justify-center p-3 sm:p-4';
  root.setAttribute('data-ms-close', 'backdrop');

  root.innerHTML = `
    <div class="nb-card max-w-lg w-full p-4 sm:p-5 space-y-3.5 max-h-[92dvh] flex flex-col">
      <div class="flex items-start justify-between gap-2">
        <div>
          <h3 class="text-base font-black leading-snug inline-flex items-center gap-2">
            ${msShareIconSvg(16)}
            <span>${esc(tr('Compartilhar Partida', 'Share Match Card'))}</span>
            <span class="px-1.5 py-0.2 rounded text-[11px] badge-neutral font-mono">#${esc(m.id)}</span>
          </h3>
          <p class="text-xs font-semibold text-muted mt-0.5">
            ${esc(tr('Card em alta resolução com artes oficiais dos comandantes via Scryfall.', 'High-res match card with official Scryfall commander artwork.'))}
          </p>
        </div>
        <button type="button" data-ms-close="btn" class="nb-btn px-2.5 py-1 text-xs shrink-0">✕</button>
      </div>

      <!-- Theme Switcher -->
      <div class="flex items-center justify-between gap-2 flex-wrap">
        <div class="inline-flex items-center gap-1">
          <button type="button" data-ms-theme="midnight" class="nb-pill px-3 py-1 text-xs ${isDark ? 'nb-pill-active' : ''}">
            ${esc(tr('Escuro (Midnight)', 'Dark (Midnight)'))}
          </button>
          <button type="button" data-ms-theme="light" class="nb-pill px-3 py-1 text-xs ${!isDark ? 'nb-pill-active' : ''}">
            ${esc(tr('Claro (Bilio)', 'Light (Bilio)'))}
          </button>
        </div>
        <span class="text-[11px] font-bold text-muted">1080 × 1350 · PNG</span>
      </div>

      <!-- Card Preview -->
      <div class="flex-1 min-h-0 overflow-y-auto scroll-thin flex items-center justify-center rounded-xl bg-[#0D0F17]/30 p-2 border border-[#4E3626]/40">
        ${msModalState.loading ? `
          <div class="py-14 px-4">
            ${renderBilioSpinner({
              size: 'lg',
              label: tr('Buscando artes dos comandantes no Scryfall...', 'Fetching commander artworks from Scryfall...'),
              sublabel: tr('Montando o card da partida em alta definição.', 'Rendering your high-resolution match card.')
            })}
          </div>
        ` : (msModalState.dataUrl ? `
          <img id="match-share-preview-img" src="${msModalState.dataUrl}"
            alt="${esc(tr(`Card da partida ${m.id}`, `Match ${m.id} card`))}"
            class="max-h-[54dvh] w-auto rounded-xl border-2 border-[#4E3626] shadow-md object-contain" />
        ` : `
          <div class="py-12 text-center text-xs font-bold text-muted">${esc(tr('Não foi possível gerar a prévia agora.', 'Could not generate preview right now.'))}</div>
        `)}
      </div>

      <!-- Share / Download / Copy Actions -->
      <div class="grid grid-cols-1 sm:grid-cols-3 gap-2 pt-1">
        <button type="button" id="btn-ms-share" ${msModalState.loading ? 'disabled' : ''}
          class="nb-btn nb-btn-yellow px-3 py-2 text-xs inline-flex items-center justify-center gap-1.5">
          ${msShareIconSvg(14)}
          <span>${esc(tr('Compartilhar', 'Share'))}</span>
        </button>
        <button type="button" id="btn-ms-download" ${msModalState.loading ? 'disabled' : ''}
          class="nb-btn px-3 py-2 text-xs inline-flex items-center justify-center gap-1.5">
          ${msDownloadIconSvg(14)}
          <span>${esc(tr('Baixar PNG', 'Download PNG'))}</span>
        </button>
        <button type="button" id="btn-ms-copy" ${msModalState.loading ? 'disabled' : ''}
          class="nb-btn px-3 py-2 text-xs inline-flex items-center justify-center gap-1.5">
          ${msCopyIconSvg(14)}
          <span>${esc(tr('Copiar imagem', 'Copy Image'))}</span>
        </button>
      </div>
    </div>
  `;
}

export async function openMatchShareModal(matchId) {
  const idStr = String(matchId || '').trim();
  const match = getMatches().find(x => x.id === idStr) || getAllMatches().find(x => x.id === idStr);
  if (!match) return false;

  const token = ++msModalState.reqToken;
  msModalState.open = true;
  msModalState.match = match;
  msModalState.themeMode = (state.theme === 'midnight') ? 'midnight' : 'light';
  msModalState.loading = true;
  msModalState.artImages = {};
  msModalState.dataUrl = '';
  msModalState.blob = null;
  renderMatchShareModal();

  const { commanderNames } = extractMatchShareModel(match);
  try {
    const artImages = await loadCommanderArtImages(commanderNames);
    if (token !== msModalState.reqToken || !msModalState.open) return true;
    msModalState.artImages = artImages;
  } catch (_) {}

  if (token !== msModalState.reqToken || !msModalState.open) return true;
  msModalState.loading = false;
  msBuildPreviewCanvas();
  renderMatchShareModal();
  return true;
}

export function isMatchShareModalOpen() {
  return Boolean(msModalState.open);
}

export function closeMatchShareModal() {
  if (!msModalState.open) return false;
  msModalState.open = false;
  msModalState.match = null;
  msModalState.loading = false;
  renderMatchShareModal();
  return true;
}

function msTriggerDownload() {
  if (!msModalState.dataUrl || !msModalState.match) return;
  const a = document.createElement('a');
  a.href = msModalState.dataUrl;
  a.download = `bilio-${String(msModalState.match.id || 'partida').replace(/[^A-Za-z0-9_-]/g, '')}.png`;
  document.body.appendChild(a);
  a.click();
  a.remove();
  showToast(tr('Card da partida baixado em PNG!', 'Match card downloaded as PNG!'));
}

async function msShareNativeOrDownload() {
  const m = msModalState.match;
  if (!m) return;
  const fileName = `bilio-${String(m.id || 'partida').replace(/[^A-Za-z0-9_-]/g, '')}.png`;
  const text = `${resLabelOf(m.res)} — ${deckDisplayName(m.deck)} (${m.pod === 2 ? '1v1' : `${m.pod}P`}${m.turns ? ` · T${m.turns}` : ''}) · Bilio`;

  if (msModalState.blob && navigator.share && typeof File === 'function') {
    const file = new File([msModalState.blob], fileName, { type: 'image/png' });
    if (!navigator.canShare || navigator.canShare({ files: [file] })) {
      try {
        await navigator.share({ title: `Bilio · ${m.id}`, text, files: [file] });
        return;
      } catch (err) {
        if (err && err.name === 'AbortError') return;
      }
    }
  }
  msTriggerDownload();
}

async function msCopyImageToClipboard() {
  if (msModalState.blob && navigator.clipboard && typeof ClipboardItem === 'function') {
    try {
      await navigator.clipboard.write([new ClipboardItem({ 'image/png': msModalState.blob })]);
      showToast(tr('Imagem copiada! Agora é só colar no WhatsApp ou Discord.', 'Image copied! Paste it into WhatsApp or Discord.'));
      return;
    } catch (_) {}
  }
  msTriggerDownload();
}

export function handleMatchShareClick(e) {
  const shareTrigger = e.target.closest('[data-share-match]');
  if (shareTrigger) {
    openMatchShareModal(shareTrigger.dataset.shareMatch);
    return true;
  }

  if (!msModalState.open) return false;

  const closeEl = e.target.closest('[data-ms-close]');
  if (closeEl && (closeEl.dataset.msClose !== 'backdrop' || e.target === closeEl)) {
    closeMatchShareModal();
    return true;
  }

  const themeBtn = e.target.closest('[data-ms-theme]');
  if (themeBtn) {
    msModalState.themeMode = themeBtn.dataset.msTheme === 'light' ? 'light' : 'midnight';
    msBuildPreviewCanvas();
    renderMatchShareModal();
    return true;
  }

  if (e.target.closest('#btn-ms-share')) {
    msShareNativeOrDownload();
    return true;
  }

  if (e.target.closest('#btn-ms-download')) {
    msTriggerDownload();
    return true;
  }

  if (e.target.closest('#btn-ms-copy')) {
    msCopyImageToClipboard();
    return true;
  }

  return false;
}
