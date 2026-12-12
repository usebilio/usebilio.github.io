import { STORAGE_KEYS, readString, writeString } from './storage/storage.service.js';

let sndCtx = null;
let sndNoiseBuf = null;
let sndInitialized = false;
let sndLastClickAt = 0;
let sndJingleActiveStoppers = [];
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
  '[data-open-deck-folder]',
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

function sndTypewriterBell(delay = 0.032, { gain = 0.032, dur = 0.16, shimmer = false } = {}) {
  const ctx = sndEnsureContext();
  if (!ctx) return;
  try {
    const now = ctx.currentTime + delay;
    const osc = ctx.createOscillator();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(1760, now);
    const amp = ctx.createGain();
    amp.gain.setValueAtTime(0.0001, now);
    amp.gain.linearRampToValueAtTime(gain, now + 0.004);
    amp.gain.exponentialRampToValueAtTime(0.0001, now + dur);
    osc.connect(amp);
    amp.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + dur + 0.02);
    if (shimmer) {
      const hi = ctx.createOscillator();
      hi.type = 'sine';
      hi.frequency.setValueAtTime(3520, now);
      const hiAmp = ctx.createGain();
      hiAmp.gain.setValueAtTime(0.0001, now);
      hiAmp.gain.linearRampToValueAtTime(gain * 0.28, now + 0.003);
      hiAmp.gain.exponentialRampToValueAtTime(0.0001, now + Math.min(0.18, dur * 0.55));
      hi.connect(hiAmp);
      hiAmp.connect(ctx.destination);
      hi.start(now);
      hi.stop(now + dur + 0.02);
    }
  } catch (_) {}
}

/**
 * Plays only the signature crisp Bilio vintage bell (1760Hz + harmonic shimmer)
 * for the interactive Home Logo button.
 */
export function playBilioLogoBell() {
  const ctx = sndEnsureContext();
  if (!ctx) return;
  while (sndJingleActiveStoppers.length) {
    const fn = sndJingleActiveStoppers.pop();
    try { fn(); } catch (_) {}
  }
  try {
    const now = ctx.currentTime + 0.015;
    const master = ctx.createGain();
    master.gain.setValueAtTime(1, now);
    master.connect(ctx.destination);
    sndJingleActiveStoppers.push(() => {
      try {
        master.gain.cancelScheduledValues(ctx.currentTime);
        master.gain.setTargetAtTime(0.0001, ctx.currentTime, 0.012);
      } catch (_) {}
    });

    // Primary 1760 Hz vintage typewriter/service bell
    const osc = ctx.createOscillator();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(1760, now);
    const amp = ctx.createGain();
    amp.gain.setValueAtTime(0.0001, now);
    amp.gain.linearRampToValueAtTime(0.095, now + 0.004);
    amp.gain.exponentialRampToValueAtTime(0.0001, now + 0.46);
    osc.connect(amp);
    amp.connect(master);
    osc.start(now);
    osc.stop(now + 0.48);

    // Subtle 3520 Hz bright metallic shimmer overtone
    const hi = ctx.createOscillator();
    hi.type = 'sine';
    hi.frequency.setValueAtTime(3520, now);
    const hiAmp = ctx.createGain();
    hiAmp.gain.setValueAtTime(0.0001, now);
    hiAmp.gain.linearRampToValueAtTime(0.028, now + 0.003);
    hiAmp.gain.exponentialRampToValueAtTime(0.0001, now + 0.22);
    hi.connect(hiAmp);
    hiAmp.connect(master);
    hi.start(now);
    hi.stop(now + 0.24);
  } catch (_) {}
}

/**
 * Plays the official Bilio Laguna Rhodes + Enter & Sino (1760Hz) jingle.
 * Exact cues synced with the Bilio brand vinheta:
 *   - 0.04s: C5 (523.25 Hz) + warm Fmaj9 root
 *   - 0.25s: D5 (587.33 Hz)
 *   - 0.46s: F5 (698.46 Hz)
 *   - 0.72s: A5 (880.00 Hz) sparkle top note
 *   - 1.62s: Firm Bilio Enter mechanical key click
 *   - 1.65s: Vintage 1760 Hz typewriter bell shimmer
 */
export function playBilioJingle() {
  const ctx = sndEnsureContext();
  if (!ctx) return;
  // Cleanly stop any previous jingle instance if user taps the logo rapidly
  while (sndJingleActiveStoppers.length) {
    const fn = sndJingleActiveStoppers.pop();
    try { fn(); } catch (_) {}
  }

  try {
    const t0 = ctx.currentTime + 0.015;
    const master = ctx.createGain();
    master.gain.setValueAtTime(0.88, t0);

    const warmth = ctx.createBiquadFilter();
    warmth.type = 'lowpass';
    warmth.frequency.setValueAtTime(4400, t0);
    warmth.Q.setValueAtTime(0.7, t0);
    master.connect(warmth);
    warmth.connect(ctx.destination);

    sndJingleActiveStoppers.push(() => {
      try {
        master.gain.cancelScheduledValues(ctx.currentTime);
        master.gain.setTargetAtTime(0.0001, ctx.currentTime, 0.015);
      } catch (_) {}
    });

    const playRhodesNote = (freq, startOff, dur, peakGain, { sparkle = false } = {}) => {
      const start = t0 + startOff;
      // Fundamental warm Rhodes body
      const osc1 = ctx.createOscillator();
      osc1.type = 'sine';
      osc1.frequency.setValueAtTime(freq, start);

      // Gentle 2nd harmonic warmth
      const osc2 = ctx.createOscillator();
      osc2.type = 'triangle';
      osc2.frequency.setValueAtTime(freq * 2, start);

      // Soft tine bell attack (3rd harmonic transient)
      const tine = ctx.createOscillator();
      tine.type = 'sine';
      tine.frequency.setValueAtTime(freq * (sparkle ? 4 : 3), start);

      const g1 = ctx.createGain();
      g1.gain.setValueAtTime(0.0001, start);
      g1.gain.linearRampToValueAtTime(peakGain, start + 0.009);
      g1.gain.exponentialRampToValueAtTime(peakGain * 0.42, start + Math.min(0.24, dur * 0.35));
      g1.gain.exponentialRampToValueAtTime(0.0001, start + dur);

      const g2 = ctx.createGain();
      g2.gain.setValueAtTime(0.0001, start);
      g2.gain.linearRampToValueAtTime(peakGain * 0.22, start + 0.008);
      g2.gain.exponentialRampToValueAtTime(0.0001, start + Math.min(0.45, dur * 0.55));

      const gTine = ctx.createGain();
      gTine.gain.setValueAtTime(0.0001, start);
      gTine.gain.linearRampToValueAtTime(peakGain * (sparkle ? 0.24 : 0.13), start + 0.004);
      gTine.gain.exponentialRampToValueAtTime(0.0001, start + (sparkle ? 0.18 : 0.09));

      osc1.connect(g1); g1.connect(master);
      osc2.connect(g2); g2.connect(master);
      tine.connect(gTine); gTine.connect(master);

      osc1.start(start); osc1.stop(start + dur + 0.04);
      osc2.start(start); osc2.stop(start + dur + 0.04);
      tine.start(start); tine.stop(start + 0.24);
    };

    // Soft Fmaj9 electric piano pad bed
    playRhodesNote(174.61, 0.04, 1.85, 0.055); // F3
    playRhodesNote(220.00, 0.25, 1.65, 0.042); // A3
    playRhodesNote(261.63, 0.46, 1.48, 0.042); // C4
    playRhodesNote(329.63, 0.46, 1.48, 0.036); // E4
    playRhodesNote(392.00, 0.72, 1.35, 0.038); // G4

    // Signature 4-note Laguna Rhodes arpeggio: C5 -> D5 -> F5 -> A5
    playRhodesNote(523.25, 0.04, 1.15, 0.155); // C5
    playRhodesNote(587.33, 0.25, 1.10, 0.160); // D5
    playRhodesNote(698.46, 0.46, 1.18, 0.168); // F5
    playRhodesNote(880.00, 0.72, 1.45, 0.185, { sparkle: true }); // A5 ✦

    // Exact Bilio Enter mechanical click at 1.620s + 1760Hz vintage typewriter bell at 1.650s
    const enterTimer = setTimeout(() => {
      sndMechKey({
        delay: 0,
        clickFreq: 3100,
        clickGain: 0.17,
        clickDur: 0.010,
        thockStart: 185,
        thockEnd: 70,
        thockGain: 0.17,
        thockDur: 0.038,
        bodyFreq: 780,
        bodyGain: 0.10
      });
      sndTypewriterBell(0.03, { gain: 0.068, dur: 0.42, shimmer: true });
    }, 1620);
    sndJingleActiveStoppers.push(() => clearTimeout(enterTimer));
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
    if (el.id === 'btn-sound-toggle' || el.id === 'btn-bilio-home' || el.closest('#btn-bilio-home, [data-bilio-home]')) return;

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
