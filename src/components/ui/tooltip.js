import { esc } from '../../lib/utils/formatters.js';

const TIP_HOVER_DELAY_MS = 1500;
const TIP_FAST_HOVER_DELAY_MS = 260;
const TIP_LONG_PRESS_MS = 420;
const TIP_INTERACTIVE_SEL = 'button, a, input, select, [data-jump-deck], [data-jump-rival], [data-click-month], [data-click-pod], [data-filter-ecmd], [data-heatmap-deck], [data-select-deck], [data-select-player]';

let tooltipEl = null;
let tipTarget = null;
let tipTimer = null;
let tipVisible = false;
let tipLastPos = { x: 0, y: 0 };
let touchTimer = null;
let touchStartPos = null;
let lastTouchTime = 0;
let suppressNextClick = false;
let initialized = false;

function positionTooltipAt(x, y, { isTouch = false } = {}) {
  if (!tooltipEl) return;
  const pad = 12;
  const rect = tooltipEl.getBoundingClientRect();
  let left;
  let top;
  if (isTouch) {
    // Center near finger horizontally and place ABOVE finger so the thumb never covers the explanation
    left = x - rect.width / 2;
    top = y - rect.height - 24;
    if (top < 10) top = y + 24;
    const maxLeft = Math.max(8, window.innerWidth - rect.width - 8);
    left = Math.max(8, Math.min(maxLeft, left));
    const maxTop = Math.max(8, window.innerHeight - rect.height - 8);
    top = Math.max(8, Math.min(maxTop, top));
  } else {
    left = x + pad;
    top = y + pad;
    if (left + rect.width > window.innerWidth - 8) left = x - rect.width - pad;
    if (top + rect.height > window.innerHeight - 8) top = y - rect.height - pad;
    left = Math.max(8, left);
    top = Math.max(8, top);
  }
  tooltipEl.style.left = Math.round(left) + 'px';
  tooltipEl.style.top = Math.round(top) + 'px';
}

function showTooltipAt(x, y, html, opts = {}) {
  if (!tooltipEl) return;
  tooltipEl.innerHTML = html;
  tooltipEl.classList.remove('hidden');
  tipVisible = true;
  positionTooltipAt(x, y, opts);
}

export function hideTooltip() {
  clearTimeout(tipTimer);
  clearTimeout(touchTimer);
  tipTimer = null;
  touchTimer = null;
  tipTarget = null;
  tipVisible = false;
  if (tooltipEl) tooltipEl.classList.add('hidden');
}

export function normalizeNativeTitles(rootEl = document) {
  rootEl.querySelectorAll('[title]').forEach(el => {
    const t = el.getAttribute('title');
    el.removeAttribute('title');
    if (t && !el.hasAttribute('data-tip')) {
      el.setAttribute('data-tip', esc(t));
    }
  });
}

function resolveTipTarget(node) {
  if (!node || !node.closest) return null;
  const el = node.closest('[data-tip], [title]');
  if (!el) return null;
  if (el.hasAttribute('title')) {
    const t = el.getAttribute('title');
    el.removeAttribute('title');
    if (t && !el.hasAttribute('data-tip')) el.setAttribute('data-tip', esc(t));
  }
  return el.hasAttribute('data-tip') ? el : null;
}

export function initTooltipSystem({ onEscape } = {}) {
  if (initialized) return;
  initialized = true;
  tooltipEl = document.getElementById('tooltip');

  document.addEventListener('mousemove', e => {
    if (Date.now() - lastTouchTime < 800) return;
    const target = resolveTipTarget(e.target);
    if (!target) {
      if (tipTarget || tipVisible) hideTooltip();
      return;
    }
    tipLastPos = { x: e.clientX, y: e.clientY };
    if (target !== tipTarget) {
      clearTimeout(tipTimer);
      if (tooltipEl) tooltipEl.classList.add('hidden');
      tipVisible = false;
      tipTarget = target;
      if (target.hasAttribute('data-tip-instant')) {
        showTooltipAt(tipLastPos.x, tipLastPos.y, target.getAttribute('data-tip'));
      } else {
        const delay = target.hasAttribute('data-tip-fast') ? TIP_FAST_HOVER_DELAY_MS : TIP_HOVER_DELAY_MS;
        tipTimer = setTimeout(() => {
          if (tipTarget === target && document.contains(target)) {
            showTooltipAt(tipLastPos.x, tipLastPos.y, target.getAttribute('data-tip'));
          }
        }, delay);
      }
    } else if (tipVisible) {
      positionTooltipAt(e.clientX, e.clientY);
    }
  });

  document.addEventListener('mouseleave', hideTooltip);
  document.addEventListener('mousedown', hideTooltip);
  window.addEventListener('scroll', hideTooltip, true);
  document.addEventListener('keydown', e => {
    if (e.key === 'Escape') {
      hideTooltip();
      if (typeof onEscape === 'function') onEscape();
    }
  });

  document.addEventListener('contextmenu', e => {
    if (Date.now() - lastTouchTime < 900 && resolveTipTarget(e.target)) {
      e.preventDefault();
    }
  });

  document.addEventListener('touchstart', e => {
    lastTouchTime = Date.now();
    clearTimeout(touchTimer);
    const t = e.touches[0];
    if (!t) return;
    touchStartPos = { x: t.clientX, y: t.clientY };
    const target = resolveTipTarget(e.target);
    if (!target) {
      if (tipVisible) hideTooltip();
      return;
    }
    const isInteractive = Boolean(target.closest(TIP_INTERACTIVE_SEL));
    if (!isInteractive) {
      if (tipVisible && tipTarget === target) {
        hideTooltip();
      } else {
        hideTooltip();
        tipTarget = target;
        showTooltipAt(t.clientX, t.clientY, target.getAttribute('data-tip'), { isTouch: true });
      }
    } else {
      touchTimer = setTimeout(() => {
        if (!document.contains(target)) return;
        tipTarget = target;
        suppressNextClick = true;
        showTooltipAt(touchStartPos.x, touchStartPos.y, target.getAttribute('data-tip'), { isTouch: true });
      }, TIP_LONG_PRESS_MS);
    }
  }, { passive: true });

  document.addEventListener('touchmove', e => {
    if (!touchStartPos || !e.touches[0]) return;
    const t = e.touches[0];
    if (Math.hypot(t.clientX - touchStartPos.x, t.clientY - touchStartPos.y) > 10) {
      clearTimeout(touchTimer);
      touchTimer = null;
    }
  }, { passive: true });

  document.addEventListener('touchend', () => {
    lastTouchTime = Date.now();
    clearTimeout(touchTimer);
    touchTimer = null;
  }, { passive: true });

  document.addEventListener('click', e => {
    if (suppressNextClick) {
      suppressNextClick = false;
      e.preventDefault();
      e.stopPropagation();
    }
  }, true);
}
