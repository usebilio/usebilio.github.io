import { STORAGE_KEYS, readString, writeString } from './storage/storage.service.js';

let sndCtx = null;
let sndNoiseBuf = null;
let sndInitialized = false;
let sndLastClickAt = 0;
// Off by default — users can opt in via the header speaker toggle
let sndEnabled = readString(STORAGE_KEYS.SOUND_ENABLED, '0') === '1';

const INTERACTIVE_SOUND_SELECTOR = [
  'button',
  'a[href]',
  'summary',
  'select',
  'input[type="checkbox"]',
  'input[type="radio"]',
  '[role="button"]',
  '[role="tab"]',
  '[role="menuitem"]',
  '[role="switch"]',
  '[role="option"]',
  '.nb-btn',
  '.nb-pill',
  '.lc-switch',
  '.nb-folder-clickable',
  '.interactive-row',
  '[data-select-deck]',
  '[data-jump-deck]',
  '[data-select-player]',
  '[data-filter-ecmd]',
  '[data-click-month]'
].join(', ');

function sndEnsureContext() {
  if (typeof window === 'undefined') return null;
  const AudioCtx = window.AudioContext || window.webkitAudioContext;
  if (!AudioCtx) return null;
  if (!sndCtx) {
    try {
      sndCtx = new AudioCtx();
    } catch (_) {
      return null;
    }
  }
  if (sndCtx.state === 'suspended') {
    try { sndCtx.resume(); } catch (_) {}
  }
  return sndCtx;
}

function sndGetNoiseBuffer(ctx) {
  if (sndNoiseBuf && sndNoiseBuf.sampleRate === ctx.sampleRate) return sndNoiseBuf;
  const len = Math.floor(ctx.sampleRate * 0.08);
  const buf = ctx.createBuffer(1, len, ctx.sampleRate);
  const data = buf.getChannelData(0);
  for (let i = 0; i < len; i++) {
    // Exponentially shaped crisp impulse noise for realistic switch/keycap transient
    data[i] = (Math.random() * 2 - 1);
  }
  sndNoiseBuf = buf;
  return buf;
}

function sndJitter(base, spread = 0.06) {
  return base * (1 + (Math.random() * 2 - 1) * spread);
}

/**
 * Synthesizes an authentic vintage mechanical keyboard keystroke:
 *   1. Crisp switch leaf click (short high bandpass noise transient)
 *   2. Warm keycap bottom-out "thock" (low-mid woody body pulse + filtered impact)
 */
function sndMechKey({
  delay = 0,
  clickFreq = 3600,
  clickGain = 0.14,
  clickDur = 0.009,
  thockStart = 215,
  thockEnd = 82,
  thockGain = 0.12,
  thockDur = 0.028,
  bodyFreq = 950,
  bodyGain = 0.075
} = {}) {
  const ctx = sndEnsureContext();
  if (!ctx) return;
  try {
    const now = ctx.currentTime + delay;
    const noiseBuf = sndGetNoiseBuffer(ctx);

    // Layer 1: Tactile switch leaf click (crisp high-mid snap)
    const clickSrc = ctx.createBufferSource();
    clickSrc.buffer = noiseBuf;
    const clickFilter = ctx.createBiquadFilter();
    clickFilter.type = 'bandpass';
    clickFilter.frequency.setValueAtTime(sndJitter(clickFreq, 0.07), now);
    clickFilter.Q.setValueAtTime(2.1, now);
    const clickAmp = ctx.createGain();
    clickAmp.gain.setValueAtTime(0.0001, now);
    clickAmp.gain.linearRampToValueAtTime(clickGain, now + 0.0012);
    clickAmp.gain.exponentialRampToValueAtTime(0.0001, now + clickDur);
    clickSrc.connect(clickFilter);
    clickFilter.connect(clickAmp);
    clickAmp.connect(ctx.destination);
    clickSrc.start(now);
    clickSrc.stop(now + clickDur + 0.005);

    // Layer 2: Keycap plastic/woody body impact (mid-low bandpass noise)
    const bodySrc = ctx.createBufferSource();
    bodySrc.buffer = noiseBuf;
    const bodyFilter = ctx.createBiquadFilter();
    bodyFilter.type = 'bandpass';
    bodyFilter.frequency.setValueAtTime(sndJitter(bodyFreq, 0.06), now + 0.003);
    bodyFilter.Q.setValueAtTime(1.4, now + 0.003);
    const bodyAmp = ctx.createGain();
    bodyAmp.gain.setValueAtTime(0.0001, now + 0.002);
    bodyAmp.gain.linearRampToValueAtTime(bodyGain, now + 0.005);
    bodyAmp.gain.exponentialRampToValueAtTime(0.0001, now + thockDur);
    bodySrc.connect(bodyFilter);
    bodyFilter.connect(bodyAmp);
    bodyAmp.connect(ctx.destination);
    bodySrc.start(now + 0.002);
    bodySrc.stop(now + thockDur + 0.006);

    // Layer 3: Plate bottom-out "thock" (damped low-frequency resonance)
    const osc = ctx.createOscillator();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(sndJitter(thockStart, 0.05), now + 0.002);
    osc.frequency.exponentialRampToValueAtTime(Math.max(45, sndJitter(thockEnd, 0.05)), now + thockDur);
    const thockAmp = ctx.createGain();
    thockAmp.gain.setValueAtTime(0.0001, now + 0.002);
    thockAmp.gain.linearRampToValueAtTime(thockGain, now + 0.0045);
    thockAmp.gain.exponentialRampToValueAtTime(0.0001, now + thockDur);
    osc.connect(thockAmp);
    thockAmp.connect(ctx.destination);
    osc.start(now + 0.002);
    osc.stop(now + thockDur + 0.008);
  } catch (_) {}
}

function sndTypewriterBell(delay = 0.032) {
  const ctx = sndEnsureContext();
  if (!ctx) return;
  try {
    const now = ctx.currentTime + delay;
    const osc = ctx.createOscillator();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(1760, now);
    const amp = ctx.createGain();
    amp.gain.setValueAtTime(0.0001, now);
    amp.gain.linearRampToValueAtTime(0.032, now + 0.004);
    amp.gain.exponentialRampToValueAtTime(0.0001, now + 0.16);
    osc.connect(amp);
    amp.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.17);
  } catch (_) {}
}

export function isSoundEnabled() {
  return sndEnabled;
}

export function setSoundEnabled(nextVal) {
  sndEnabled = Boolean(nextVal);
  writeString(STORAGE_KEYS.SOUND_ENABLED, sndEnabled ? '1' : '0', { silent: true });
  if (sndEnabled) playUiSound('success');
  return sndEnabled;
}

export function toggleSoundEnabled() {
  return setSoundEnabled(!sndEnabled);
}

export function playUiSound(kind = 'click') {
  if (!sndEnabled) return;

  if (kind === 'key') {
    // Crisp vintage typewriter/mechanical typing keystroke
    sndMechKey({ clickFreq: 3900, clickGain: 0.11, clickDur: 0.008, thockStart: 230, thockEnd: 92, thockGain: 0.09, thockDur: 0.022, bodyFreq: 1050, bodyGain: 0.06 });
    return;
  }
  if (kind === 'soft') {
    // Lighter mechanical tap for pills and +1/-1 counters
    sndMechKey({ clickFreq: 4200, clickGain: 0.10, clickDur: 0.007, thockStart: 250, thockEnd: 105, thockGain: 0.08, thockDur: 0.020, bodyFreq: 1180, bodyGain: 0.055 });
    return;
  }
  if (kind === 'turn') {
    // Deep stabilized Spacebar thock for Pass Turn
    sndMechKey({ clickFreq: 2700, clickGain: 0.13, clickDur: 0.011, thockStart: 165, thockEnd: 62, thockGain: 0.16, thockDur: 0.042, bodyFreq: 680, bodyGain: 0.10 });
    return;
  }
  if (kind === 'dice') {
    // 3-key rapid mechanical clack cascade
    sndMechKey({ delay: 0, clickFreq: 3500, clickGain: 0.11, thockStart: 210, thockEnd: 88, thockGain: 0.09 });
    sndMechKey({ delay: 0.048, clickFreq: 3900, clickGain: 0.12, thockStart: 235, thockEnd: 96, thockGain: 0.10 });
    sndMechKey({ delay: 0.098, clickFreq: 3200, clickGain: 0.14, thockStart: 190, thockEnd: 74, thockGain: 0.13 });
    return;
  }
  if (kind === 'success') {
    // Firm Enter key clack + subtle vintage typewriter carriage bell
    sndMechKey({ clickFreq: 3100, clickGain: 0.14, clickDur: 0.010, thockStart: 185, thockEnd: 70, thockGain: 0.14, thockDur: 0.036, bodyFreq: 780, bodyGain: 0.09 });
    sndTypewriterBell(0.03);
    return;
  }
  if (kind === 'warn') {
    // Muted heavy Backspace thud
    sndMechKey({ clickFreq: 2200, clickGain: 0.09, clickDur: 0.010, thockStart: 155, thockEnd: 58, thockGain: 0.14, thockDur: 0.038, bodyFreq: 560, bodyGain: 0.08 });
    return;
  }

  // Default: authentic tactile mechanical switch click + warm thock
  sndMechKey();
}

export function initSoundSystem() {
  if (sndInitialized || typeof document === 'undefined') return;
  sndInitialized = true;

  document.addEventListener('click', e => {
    if (!sndEnabled) return;
    const el = e.target && e.target.closest ? e.target.closest(INTERACTIVE_SOUND_SELECTOR) : null;
    if (!el || el.disabled || el.getAttribute('aria-disabled') === 'true') return;
    if (el.id === 'btn-sound-toggle') return;

    const nowMs = Date.now();
    if (nowMs - sndLastClickAt < 35) return;
    sndLastClickAt = nowMs;

    if (el.closest('[data-lc-roll-die], #btn-lc-flip-coin, #btn-lc-random-player')) {
      playUiSound('dice');
    } else if (el.closest('[data-lc-pass-turn]')) {
      playUiSound('turn');
    } else if (
      el.id === 'btn-submit-report'
      || el.id === 'btn-save-new-deck'
      || el.id === 'btn-deck-xray-run-analysis'
      || el.id === 'btn-dls-import-deck'
      || el.closest('[data-fr-accept-invite], [data-fr-accept-pair], [data-fr-accept-invite-card-pair], #btn-analyze-decklist')
    ) {
      playUiSound('success');
    } else if (el.closest('[data-lc-toggle-ko], [data-hist-confirm-del], #btn-reset-confirm-final, [data-remove-registered-deck], [data-dl-remove-main]')) {
      playUiSound('warn');
    } else if (
      el.matches('a[href], input[type="checkbox"], input[type="radio"], select')
      || el.closest('[data-lc-life-player], [data-lc-cmd-target], [data-lc-poison-player], [data-click-month], [data-filter-ecmd], .nb-pill')
    ) {
      playUiSound('soft');
    } else {
      playUiSound('click');
    }
  }, true);

  // Subtle sound when changing a <select> value
  document.addEventListener('change', e => {
    if (!sndEnabled) return;
    if (e.target && e.target.tagName === 'SELECT') {
      const nowMs = Date.now();
      if (nowMs - sndLastClickAt < 35) return;
      sndLastClickAt = nowMs;
      playUiSound('soft');
    }
  }, true);

  // Mechanical keystroke sound while typing in inputs/textareas when sound is enabled
  document.addEventListener('keydown', e => {
    if (!sndEnabled || e.repeat) return;
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    const tag = e.target && e.target.tagName ? e.target.tagName.toUpperCase() : '';
    if (tag !== 'INPUT' && tag !== 'TEXTAREA') return;
    if (e.key === ' ') playUiSound('turn');
    else if (e.key === 'Enter') playUiSound('success');
    else if (e.key === 'Backspace' || e.key === 'Delete') playUiSound('warn');
    else if (e.key && e.key.length === 1) playUiSound('key');
  }, true);
}
