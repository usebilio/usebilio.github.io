/**
 * Global Automatic Scroll Preservation Guard (`scroll-guard.js`)
 *
 * Permanent architectural safeguard for Bilio's innerHTML-based view updates:
 * whenever any view or modal re-renders within the same navigation context,
 * BOTH `window.scrollX/Y` AND every scrolled descendant container (by explicit
 * `data-scroll-key`, `#id`, or automatic DOM structural path) are captured
 * before DOM replacement and restored synchronously before paint — preventing
 * scroll-to-top jumps across all existing and future features automatically.
 */

const sgLastContextByRoot = new WeakMap();

function sgElementPath(el, root) {
  const parts = [];
  let cur = el;
  while (cur && cur !== root) {
    const parent = cur.parentElement;
    if (!parent) break;
    const idx = Array.prototype.indexOf.call(parent.children, cur);
    parts.push(`${cur.tagName}:${idx}`);
    cur = parent;
  }
  return parts.reverse().join('>');
}

function sgResolveByPath(root, path) {
  if (!root || !path) return null;
  const parts = path.split('>');
  let cur = root;
  for (const part of parts) {
    const sep = part.lastIndexOf(':');
    if (sep < 0) return null;
    const tag = part.slice(0, sep);
    const idx = Number(part.slice(sep + 1));
    if (!cur || !cur.children || !Number.isInteger(idx) || idx < 0 || idx >= cur.children.length) {
      return null;
    }
    const next = cur.children[idx];
    if (!next || next.tagName !== tag) return null;
    cur = next;
  }
  return cur;
}

function sgCaptureScrolledDescendants(root) {
  const byKey = new Map();
  const byId = new Map();
  const byPath = [];

  if (!root || typeof root.querySelectorAll !== 'function') {
    return { byKey, byId, byPath };
  }

  const all = root.querySelectorAll('*');
  for (let i = 0; i < all.length; i++) {
    const el = all[i];
    if (el.scrollTop <= 0 && el.scrollLeft <= 0) continue;
    const pos = { top: el.scrollTop, left: el.scrollLeft };
    const key = el.dataset && el.dataset.scrollKey ? el.dataset.scrollKey : '';
    if (key) {
      byKey.set(key, pos);
    } else if (el.id) {
      byId.set(el.id, pos);
    } else {
      const path = sgElementPath(el, root);
      if (path) byPath.push({ path, pos });
    }
  }
  return { byKey, byId, byPath };
}

function sgRestoreScrolledDescendants(root, snap) {
  if (!root || !snap) return;

  if (snap.byKey.size > 0) {
    root.querySelectorAll('[data-scroll-key]').forEach(el => {
      const pos = snap.byKey.get(el.dataset.scrollKey);
      if (pos) {
        el.scrollTop = pos.top;
        el.scrollLeft = pos.left;
      }
    });
  }

  if (snap.byId.size > 0) {
    snap.byId.forEach((pos, id) => {
      const el = document.getElementById(id);
      if (el && root.contains(el)) {
        el.scrollTop = pos.top;
        el.scrollLeft = pos.left;
      }
    });
  }

  for (let i = 0; i < snap.byPath.length; i++) {
    const item = snap.byPath[i];
    const target = sgResolveByPath(root, item.path);
    if (target) {
      target.scrollTop = item.pos.top;
      target.scrollLeft = item.pos.left;
    }
  }
}

/**
 * Wraps any container DOM update (`updateFn`) with automatic scroll preservation.
 *
 * @param {HTMLElement|null} root - The container whose innerHTML is replaced.
 * @param {Function} updateFn - Synchronous callback that writes the updated HTML.
 * @param {object} [opts]
 * @param {string} [opts.contextKey='default'] - When contextKey changes (e.g. tab switch),
 *   scroll resets cleanly instead of forcing the old tab's scroll offset onto the new view.
 * @param {boolean} [opts.preserveWindow=false] - Also preserve `window.scrollX/Y` on same context.
 */
export function renderWithScrollGuard(root, updateFn, {
  contextKey = 'default',
  preserveWindow = false,
  resetWindowOnContextChange = false
} = {}) {
  if (!root || typeof updateFn !== 'function') {
    if (typeof updateFn === 'function') updateFn();
    return;
  }

  const prevCtx = sgLastContextByRoot.get(root);
  const sameContext = prevCtx !== undefined && prevCtx === contextKey;

  const snap = sameContext ? sgCaptureScrolledDescendants(root) : null;
  const winX = (sameContext && preserveWindow && typeof window !== 'undefined') ? window.scrollX : null;
  const winY = (sameContext && preserveWindow && typeof window !== 'undefined') ? window.scrollY : null;

  updateFn();
  sgLastContextByRoot.set(root, contextKey);

  if (sameContext) {
    sgRestoreScrolledDescendants(root, snap);
    if (preserveWindow && winY !== null && typeof window !== 'undefined') {
      if (window.scrollX !== winX || window.scrollY !== winY) {
        window.scrollTo(winX, winY);
      }
    }
  } else if (prevCtx !== undefined && resetWindowOnContextChange && typeof window !== 'undefined') {
    if (window.scrollX !== 0 || window.scrollY !== 0) {
      window.scrollTo(0, 0);
    }
  }
}
