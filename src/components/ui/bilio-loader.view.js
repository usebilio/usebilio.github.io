import { esc } from '../../lib/utils/formatters.js';
import { tr } from '../../services/i18n.service.js';

const LOADER_SIZES = {
  sm: 36,
  md: 52,
  lg: 64
};

function bilioLogoSvg(px) {
  return `
    <svg width="${px}" height="${px}" viewBox="0 0 56 56" fill="none" stroke="#4E3626" stroke-linecap="square" stroke-linejoin="miter" aria-hidden="true">
      <rect class="logo-bg" x="0" y="0" width="56" height="56" rx="0" fill="#F1D27A" stroke="none"/>
      <path class="logo-b" d="M14.5 12.2H29.5C35.2 12.2 39.0 15.2 39.0 20.0C39.0 23.4 36.8 26.0 33.5 27.0C37.8 28.0 41.0 31.0 41.0 35.5C41.0 40.6 36.8 43.8 30.6 43.8H14.5V12.2Z" fill="#FCF8F0" stroke-width="2.5"/>
      <path class="logo-spark" d="M26.8 15.6L28.1 18.8L31.3 20.1L28.1 21.4L26.8 24.6L25.5 21.4L22.3 20.1L25.5 18.8Z" fill="#D7653A" stroke-width="1.7"/>
      <rect class="logo-pill" x="22.4" y="31.5" width="11.4" height="6.2" rx="0" fill="#E2A64B" stroke-width="2.0"/>
    </svg>
  `;
}

export function renderBilioSpinner({ size = 'md', label = '', sublabel = '', compact = false } = {}) {
  const px = LOADER_SIZES[size] || LOADER_SIZES.md;
  const tile = `
    <div class="bilio-spin-loader" style="width:${px}px;height:${px}px;" role="status" aria-label="${esc(label || tr('Carregando...', 'Loading...'))}">
      <span class="bilio-spin-loader-halo" aria-hidden="true"></span>
      <span class="bilio-spin-loader-tile bilio-brand-logo" style="width:${px}px;height:${px}px;">
        ${bilioLogoSvg(px - 4)}
      </span>
    </div>
  `;

  if (compact) {
    return `
      <div class="inline-flex items-center justify-center gap-3 py-2">
        ${tile}
        ${(label || sublabel) ? `
          <div class="text-left space-y-0.5 min-w-0">
            ${label ? `<div class="text-xs font-black">${esc(label)}</div>` : ''}
            ${sublabel ? `<div class="text-[11px] font-semibold text-muted">${esc(sublabel)}</div>` : ''}
          </div>
        ` : ''}
      </div>
    `;
  }

  return `
    <div class="flex flex-col items-center justify-center text-center gap-3.5">
      ${tile}
      ${(label || sublabel) ? `
        <div class="space-y-1 max-w-sm">
          ${label ? `<div class="text-sm font-black">${esc(label)}</div>` : ''}
          ${sublabel ? `<p class="text-xs font-semibold text-muted">${esc(sublabel)}</p>` : ''}
        </div>
      ` : ''}
    </div>
  `;
}

let slowLoaderTimer = null;
let slowLoaderShown = false;
let slowLoaderLastSig = '';

function showOverlay(label, sublabel) {
  const host = document.getElementById('bilio-loading-overlay');
  if (!host) return;
  const sig = `${label}::${sublabel}`;
  if (slowLoaderShown && sig === slowLoaderLastSig) return;
  slowLoaderShown = true;
  slowLoaderLastSig = sig;
  host.className = 'fixed inset-0 z-[98] bg-[#4E3626]/20 backdrop-blur-[1px] flex items-center justify-center p-4 pointer-events-none';
  host.innerHTML = `
    <div class="nb-card px-6 py-5 max-w-xs w-full bg-[#FCF8F0] text-center">
      ${renderBilioSpinner({
        size: 'lg',
        label: label || tr('Carregando...', 'Loading...'),
        sublabel: sublabel || tr('Aguarde um instante enquanto preparamos tudo.', 'Hang tight while we prepare everything.')
      })}
    </div>
  `;
}

function hideOverlay() {
  if (slowLoaderTimer) {
    clearTimeout(slowLoaderTimer);
    slowLoaderTimer = null;
  }
  if (!slowLoaderShown) return;
  slowLoaderShown = false;
  slowLoaderLastSig = '';
  const host = document.getElementById('bilio-loading-overlay');
  if (!host) return;
  host.className = 'hidden';
  host.innerHTML = '';
}

/**
 * Shows the looping spinning Bilio logo overlay automatically if an operation
 * stays busy longer than `delayMs` (default 1100ms), without flashing on fast loads.
 */
export function syncBilioSlowLoader({ busy = false, label = '', sublabel = '', delayMs = 1100 } = {}) {
  if (!busy) {
    hideOverlay();
    return;
  }
  if (slowLoaderShown) {
    showOverlay(label, sublabel);
    return;
  }
  if (slowLoaderTimer) return;
  slowLoaderTimer = setTimeout(() => {
    slowLoaderTimer = null;
    showOverlay(label, sublabel);
  }, Math.max(0, Number(delayMs) || 0));
}

export function previewBilioSlowLoader(durationMs = 3800) {
  showOverlay(
    tr('Carregando cartas no Scryfall...', 'Loading cards from Scryfall...'),
    tr('Prévia da animação em loop com o logo do Bilio girando.', 'Preview of the looping spinning Bilio logo animation.')
  );
  if (slowLoaderTimer) clearTimeout(slowLoaderTimer);
  slowLoaderTimer = setTimeout(() => {
    slowLoaderTimer = null;
    hideOverlay();
  }, durationMs);
}
