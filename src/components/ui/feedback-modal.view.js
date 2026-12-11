import { state } from '../../lib/state/store.js';
import { tr } from '../../services/i18n.service.js';
import { cloudState, submitFeedbackToCloud } from '../../services/cloud/firebase.service.js';
import { esc } from '../../lib/utils/formatters.js';
import { renderWithScrollGuard } from '../../app/scroll-guard.js';
import { showToast, copyTextToClipboard } from './toast.js';

const FB_APP_VERSION = '3.15.2';
const FB_COOLDOWN_MS = 30000;

const fbModalState = {
  category: 'bug', // 'bug' | 'suggestion' | 'other'
  message: '',
  contact: '',
  includeContext: true,
  submitting: false,
  submitted: false,
  errorText: '',
  lastSentAt: 0
};

function fbIconSvg(name, size = 15) {
  const paths = {
    feedback: '<path d="M21 11.5a8.38 8.38 0 0 1-.9 3.8 8.5 8.5 0 0 1-7.6 4.7 8.38 8.38 0 0 1-3.8-.9L3 21l1.9-5.7a8.38 8.38 0 0 1-.9-3.8 8.5 8.5 0 0 1 4.7-7.6 8.38 8.38 0 0 1 3.8-.9h.5a8.48 8.48 0 0 1 8 8v.5z"/>',
    bug: '<path d="M8 6.5a4 4 0 0 1 8 0v1H8v-1z"/><rect x="7" y="7.5" width="10" height="11" rx="5"/><line x1="12" y1="7.5" x2="12" y2="18.5"/><line x1="4" y1="10" x2="7" y2="11"/><line x1="17" y1="11" x2="20" y2="10"/><line x1="3.5" y1="14" x2="7" y2="14"/><line x1="17" y1="14" x2="20.5" y2="14"/><line x1="4.5" y1="18" x2="7.5" y2="16.5"/><line x1="16.5" y1="16.5" x2="19.5" y2="18"/>',
    spark: '<path d="M12 3.2l2.1 6.7 6.7 2.1-6.7 2.1L12 20.8l-2.1-6.7-6.7-2.1 6.7-2.1z"/>',
    send: '<line x1="22" y1="2" x2="11" y2="13"/><polygon points="22 2 15 22 11 13 2 9 22 2"/>',
    check: '<polyline points="5 12.5 9.8 17.2 19.2 7.5"/>',
    copy: '<rect x="9" y="9" width="11" height="11" rx="2"/><path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1"/>',
    close: '<line x1="6" y1="6" x2="18" y2="18"/><line x1="18" y1="6" x2="6" y2="18"/>',
    alert: '<path d="M10.6 4.4L3.4 17.2a1.6 1.6 0 0 0 1.4 2.4h14.4a1.6 1.6 0 0 0 1.4-2.4L13.4 4.4a1.6 1.6 0 0 0-2.8 0z"/><line x1="12" y1="9.5" x2="12" y2="13.5"/><circle cx="12" cy="16.5" r="1.1" fill="currentColor" stroke="none"/>'
  };
  return `<svg width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" style="display:inline-block;vertical-align:middle;flex-shrink:0;">${paths[name] || paths.feedback}</svg>`;
}

function fbViewportString() {
  if (typeof window === 'undefined') return '';
  return `${window.innerWidth || 0}x${window.innerHeight || 0}`;
}

function fbPrefillContact() {
  if (fbModalState.contact.trim()) return;
  if (cloudState.user) {
    const parts = [cloudState.user.displayName, cloudState.user.email].filter(Boolean);
    if (parts.length) {
      fbModalState.contact = parts.join(' · ').slice(0, 100);
      return;
    }
  }
  if (state.playerName) {
    fbModalState.contact = state.playerName.slice(0, 100);
  }
}

export function openFeedbackModal() {
  state.feedbackOpen = true;
  state.dataHubOpen = false;
  state.langMenuOpen = false;
  state.formatMenuOpen = false;
  state.themeMenuOpen = false;
  fbModalState.errorText = '';
  fbPrefillContact();
  renderFeedbackModal();
  requestAnimationFrame(() => {
    const ta = document.getElementById('feedback-message-input');
    if (ta) ta.focus();
  });
}

export function closeFeedbackModal() {
  if (!state.feedbackOpen) return false;
  state.feedbackOpen = false;
  fbModalState.errorText = '';
  renderFeedbackModal();
  return true;
}

export function renderFeedbackModal() {
  const host = document.getElementById('feedback-modal');
  if (!host) return;

  const navBtn = document.getElementById('btn-feedback-modal');
  if (navBtn) {
    navBtn.classList.toggle('nb-btn-yellow', Boolean(state.feedbackOpen));
    navBtn.setAttribute('aria-expanded', state.feedbackOpen ? 'true' : 'false');
    navBtn.setAttribute('data-tip', tr('Enviar feedback ou reportar problema', 'Send feedback or report an issue'));
    navBtn.setAttribute('aria-label', tr('Enviar feedback ou reportar problema', 'Send feedback or report an issue'));
  }

  const hubSlot = document.getElementById('hub-feedback-slot');
  const embeddedMode = Boolean(hubSlot && state.dataHubOpen && state.dataHubTab === 'send-feedback');

  if (!state.feedbackOpen && !embeddedMode) {
    host.classList.add('hidden');
    host.innerHTML = '';
    return;
  }

  if (embeddedMode) fbPrefillContact();

  const vp = fbViewportString();
  const ctxSummary = `v${FB_APP_VERSION} · ${state.tab} · ${state.format} · ${state.theme} · ${vp}`;
  const msgLen = fbModalState.message.length;

  const cats = [
    { key: 'bug', icon: 'bug', pt: 'Bug / Problema', en: 'Bug / Issue' },
    { key: 'suggestion', icon: 'spark', pt: 'Sugestão', en: 'Suggestion' },
    { key: 'other', icon: 'feedback', pt: 'Outro', en: 'Other' }
  ];

  const innerBodyHtml = fbModalState.submitted ? `
    <div class="py-4 text-center space-y-3">
      <div class="w-12 h-12 mx-auto rounded-full bg-[#C8CF7A] border-2 border-[#4E3626] inline-flex items-center justify-center text-[#263117]">
        ${fbIconSvg('check', 24)}
      </div>
      <div class="space-y-1">
        <h3 class="text-lg font-black">${esc(tr('Feedback enviado!', 'Feedback sent!'))}</h3>
        <p class="text-xs font-semibold text-muted leading-relaxed">
          ${esc(tr('Obrigado por ajudar a melhorar o Bilio. Sua mensagem foi salva com segurança.', 'Thank you for helping improve Bilio. Your message has been safely recorded.'))}
        </p>
      </div>
      <div class="flex items-center justify-center gap-2 pt-2">
        <button type="button" id="btn-feedback-send-another" class="nb-btn nb-btn-yellow px-4 py-2 text-xs">
          ${esc(tr('Enviar outro', 'Send another'))}
        </button>
      </div>
    </div>
  ` : `
    <div class="space-y-3.5">
      <div class="space-y-1.5">
        <span class="block text-xs font-black uppercase tracking-wider text-muted">${esc(tr('Tipo de mensagem', 'Category'))}</span>
        <div class="grid grid-cols-3 gap-1.5">
          ${cats.map(c => `
            <button type="button" data-fb-cat="${c.key}"
              class="nb-btn ${fbModalState.category === c.key ? 'nb-btn-yellow' : ''} py-2 px-1.5 text-xs inline-flex items-center justify-center gap-1">
              ${fbIconSvg(c.icon, 13)}
              <span class="truncate">${esc(tr(c.pt, c.en))}</span>
            </button>
          `).join('')}
        </div>
      </div>

      <div class="space-y-1">
        <div class="flex items-center justify-between gap-2">
          <label for="feedback-message-input" class="text-xs font-black uppercase tracking-wider text-muted">${esc(tr('Mensagem *', 'Message *'))}</label>
          <span id="feedback-char-count" class="text-xs font-mono font-bold text-muted tabular-nums">${msgLen}/1200</span>
        </div>
        <textarea id="feedback-message-input" rows="4" maxlength="1200"
          placeholder="${esc(tr('Descreva o que aconteceu, em qual tela estava ou qual sugestão você gostaria de ver no Bilio...', 'Describe what happened, which screen you were on, or what feature you would like to see in Bilio...'))}"
          class="w-full px-3 py-2 text-xs font-semibold bg-[#FCF8F0] leading-relaxed resize-y">${esc(fbModalState.message)}</textarea>
      </div>

      <div class="space-y-1">
        <label for="feedback-contact-input" class="block text-xs font-black uppercase tracking-wider text-muted">${esc(tr('Seu nome ou contato (opcional)', 'Your name or contact (optional)'))}</label>
        <input id="feedback-contact-input" type="text" maxlength="100" value="${esc(fbModalState.contact)}"
          placeholder="${esc(tr('Ex.: João, @seuinsta ou e-mail (para retorno)', 'E.g., Alex, @handle, or email (for follow-up)'))}"
          class="w-full px-3 py-2 text-xs font-bold bg-[#FCF8F0]" />
      </div>

      <label class="nb-subtle p-2.5 flex items-start gap-2.5 cursor-pointer select-none">
        <input id="feedback-include-ctx" type="checkbox" ${fbModalState.includeContext ? 'checked' : ''} class="mt-0.5 accent-[#4E3626] w-4 h-4 shrink-0 cursor-pointer" />
        <span class="min-w-0 space-y-0.5">
          <span class="block text-xs font-extrabold leading-tight">${esc(tr('Anexar contexto técnico automaticamente', 'Attach technical context automatically'))}</span>
          <span class="block text-xs font-mono text-muted truncate">${esc(ctxSummary)}</span>
        </span>
      </label>

      ${fbModalState.errorText ? `
        <div class="p-2.5 rounded-xl bg-[#F6DFD7] border-[1.5px] border-[#4E3626] text-xs space-y-2">
          <div class="font-extrabold text-[#4E2216] inline-flex items-center gap-1.5">
            ${fbIconSvg('alert', 14)}
            <span>${esc(fbModalState.errorText)}</span>
          </div>
          <button type="button" id="btn-copy-feedback-fallback" class="nb-btn px-2.5 py-1 text-xs inline-flex items-center gap-1 bg-[#FCF8F0]">
            ${fbIconSvg('copy', 12)}
            <span>${esc(tr('Copiar mensagem para enviar manualmente', 'Copy message to send manually'))}</span>
          </button>
        </div>
      ` : ''}

      <div class="flex items-center justify-end gap-2 pt-1">
        ${!embeddedMode ? `<button type="button" id="btn-close-feedback" class="nb-btn px-3.5 py-2 text-xs">${esc(tr('Cancelar', 'Cancel'))}</button>` : ''}
        <button type="button" id="btn-submit-feedback" ${fbModalState.submitting ? 'disabled' : ''}
          class="nb-btn nb-btn-green px-4 py-2 text-xs inline-flex items-center gap-1.5 ${fbModalState.submitting ? 'opacity-60 cursor-wait' : ''}">
          ${fbIconSvg('send', 13)}
          <span>${esc(fbModalState.submitting ? tr('Enviando...', 'Sending...') : tr('Enviar Feedback', 'Send Feedback'))}</span>
        </button>
      </div>
    </div>
  `;

  if (embeddedMode && !state.feedbackOpen) {
    host.classList.add('hidden');
    host.innerHTML = '';
    renderWithScrollGuard(hubSlot, () => {
      hubSlot.innerHTML = innerBodyHtml;
    }, { contextKey: `fb-hub::${fbModalState.submitted ? 'done' : 'form'}` });
    return;
  }

  host.classList.remove('hidden');
  renderWithScrollGuard(host, () => {
    host.innerHTML = `
    <div id="feedback-backdrop" class="fixed inset-0 z-[88] bg-[#241610]/70 flex items-center justify-center p-3 sm:p-4 overflow-y-auto">
      <div class="nb-card w-full max-w-md max-h-[92dvh] overflow-y-auto scroll-thin p-4 sm:p-5 space-y-4" role="dialog" aria-modal="true" aria-labelledby="feedback-modal-title">
        <div class="flex items-center justify-between gap-2 pb-2.5 border-b-2 border-[#4E3626]">
          <div class="flex items-center gap-2 min-w-0">
            <span class="w-8 h-8 rounded-lg bg-[#F1D27A] border-2 border-[#4E3626] inline-flex items-center justify-center text-[#4E3626] shrink-0">
              ${fbIconSvg('feedback', 16)}
            </span>
            <div class="min-w-0">
              <h2 id="feedback-modal-title" class="text-sm sm:text-base font-black leading-tight truncate">${esc(tr('Feedback do Bilio', 'Bilio Feedback'))}</h2>
              <p class="text-xs font-semibold text-muted truncate">${esc(tr('Reporte um problema, bug ou ideia de melhoria', 'Report a bug, issue, or feature idea'))}</p>
            </div>
          </div>
          <button type="button" id="btn-close-feedback" class="nb-btn px-2 py-1 text-xs inline-flex items-center justify-center" aria-label="${esc(tr('Fechar', 'Close'))}">
            ${fbIconSvg('close', 14)}
          </button>
        </div>
        ${innerBodyHtml}
      </div>
    </div>
  `;
  }, { contextKey: `fb::${fbModalState.submitted ? 'done' : 'form'}` });
}

async function fbHandleSubmit() {
  if (fbModalState.submitting) return;
  const cleanMsg = fbModalState.message.trim();
  if (cleanMsg.length < 5) {
    fbModalState.errorText = tr('Escreva pelo menos 5 caracteres para enviar.', 'Please enter at least 5 characters.');
    renderFeedbackModal();
    return;
  }

  const now = Date.now();
  const waitMs = FB_COOLDOWN_MS - (now - fbModalState.lastSentAt);
  if (fbModalState.lastSentAt > 0 && waitMs > 0) {
    const secs = Math.ceil(waitMs / 1000);
    fbModalState.errorText = tr(`Aguarde ${secs}s antes de enviar outra mensagem.`, `Please wait ${secs}s before sending another message.`);
    renderFeedbackModal();
    return;
  }

  fbModalState.submitting = true;
  fbModalState.errorText = '';
  renderFeedbackModal();

  const res = await submitFeedbackToCloud({
    category: fbModalState.category,
    message: cleanMsg,
    contact: fbModalState.contact,
    includeContext: fbModalState.includeContext,
    appVersion: FB_APP_VERSION,
    tab: state.tab,
    format: state.format,
    theme: state.theme,
    lang: state.lang,
    viewport: fbViewportString(),
    userAgent: typeof navigator !== 'undefined' ? navigator.userAgent : ''
  });

  fbModalState.submitting = false;
  if (res && res.ok) {
    fbModalState.submitted = true;
    fbModalState.message = '';
    fbModalState.lastSentAt = Date.now();
    fbModalState.errorText = '';
    renderFeedbackModal();
    showToast(tr('Feedback enviado! Obrigado!', 'Feedback sent! Thank you!'));
  } else {
    const reason = res && res.reason ? res.reason : 'unknown';
    if (reason === 'offline') {
      fbModalState.errorText = tr('Sem conexão com a internet no momento.', 'No internet connection right now.');
    } else if (reason === 'requires_https') {
      fbModalState.errorText = tr('O envio direto requer o app aberto via HTTPS (ex.: GitHub Pages).', 'Direct submission requires opening the app over HTTPS.');
    } else if (reason === 'permission-denied') {
      fbModalState.errorText = tr('Envio bloqueado pelas regras do Firestore (publique o firestore.rules atualizado).', 'Blocked by Firestore rules (publish the updated firestore.rules).');
    } else {
      fbModalState.errorText = tr('Não foi possível enviar agora. Você pode copiar o texto abaixo.', 'Could not send right now. You can copy your message below.');
    }
    renderFeedbackModal();
  }
}

export function handleFeedbackClick(e) {
  if (e.target.closest('#btn-feedback-modal')) {
    if (state.feedbackOpen) closeFeedbackModal();
    else openFeedbackModal();
    return true;
  }
  const isActive = state.feedbackOpen || (state.dataHubOpen && state.dataHubTab === 'send-feedback');
  if (!isActive) return false;

  if (e.target.closest('#btn-close-feedback') || e.target.id === 'feedback-backdrop') {
    closeFeedbackModal();
    return true;
  }

  const catBtn = e.target.closest('[data-fb-cat]');
  if (catBtn) {
    fbModalState.category = catBtn.dataset.fbCat || 'bug';
    renderFeedbackModal();
    return true;
  }

  if (e.target.closest('#btn-feedback-send-another')) {
    fbModalState.submitted = false;
    fbModalState.errorText = '';
    renderFeedbackModal();
    requestAnimationFrame(() => {
      const ta = document.getElementById('feedback-message-input');
      if (ta) ta.focus();
    });
    return true;
  }

  if (e.target.closest('#btn-copy-feedback-fallback')) {
    const summary = `[Bilio Feedback · ${fbModalState.category}] ${fbModalState.message.trim()}${fbModalState.contact.trim() ? `\nContato: ${fbModalState.contact.trim()}` : ''}${fbModalState.includeContext ? `\nContexto: v${FB_APP_VERSION} · ${state.tab} · ${state.format} · ${fbViewportString()}` : ''}`;
    copyTextToClipboard(summary, tr('Mensagem copiada!', 'Message copied!'));
    return true;
  }

  if (e.target.closest('#btn-submit-feedback')) {
    fbHandleSubmit();
    return true;
  }

  return false;
}

export function handleFeedbackInput(e) {
  const isActive = state.feedbackOpen || (state.dataHubOpen && state.dataHubTab === 'send-feedback');
  if (!isActive) return false;
  if (e.target.id === 'feedback-message-input') {
    fbModalState.message = e.target.value;
    const counter = document.getElementById('feedback-char-count');
    if (counter) counter.textContent = `${fbModalState.message.length}/1200`;
    return true;
  }
  if (e.target.id === 'feedback-contact-input') {
    fbModalState.contact = e.target.value;
    return true;
  }
  return false;
}

export function handleFeedbackChange(e) {
  const isActive = state.feedbackOpen || (state.dataHubOpen && state.dataHubTab === 'send-feedback');
  if (!isActive) return false;
  if (e.target.id === 'feedback-include-ctx') {
    fbModalState.includeContext = Boolean(e.target.checked);
    return true;
  }
  return false;
}
