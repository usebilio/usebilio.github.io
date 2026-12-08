# Bilio — Project Rules & Engineering Guidelines

Before making any code change in this repository, ALWAYS read `CHANGELOG.md` and `ARCHITECTURE.md` first so you preserve existing product decisions, architecture boundaries, and regression fixes.

## 1. Architecture Rules (Caminho 1 — Zero-Build GitHub Pages)
- Keep configuration and static assets at the root (`index.html`, `manifest.webmanifest`, `firestore.rules`, `ARCHITECTURE.md`, `CHANGELOG.md`, `README.md`, `scripts/`).
- Place ALL application JS code strictly inside `/src` following Separation of Concerns:
  - `src/app/` — thin entry, tab registry, scroll guard (no business logic)
  - `src/components/ui/` — generic reusable UI components and modals
  - `src/components/features/<feature>/` — domain views, handlers, and feature helpers (**ZERO cross-feature imports**)
  - `src/services/` — Firebase/Cloud, storage/backup, Scryfall APIs, i18n, sound
  - `src/lib/` — pure calculations, state, repositories, constants, config, canvas renderers (no DOM/HTML)
  - `src/styles/` — `tokens.css`, `components.css` (never use `:root` selectors — keep theme tokens scoped properly)
- Use strict `kebab-case` for all folders and files under `src/`.
- Never leave loose `.js` files at the root or directly inside `src/`.
- Keep new and refactored modules short and single-purpose (target `<= 200` lines).

## 2. Product & Security Invariants
- **Privacy:** NEVER commit personal match data, player names, or local backup files into this public repository (`index.html` must start blank-first for new users).
- **Feature Access (`canAccessProFeatures()`, updated in `v3.6.0`):**
  - Free for all users: every player feature is unlocked (`canAccessProFeatures()` returns `true`), including Dedicated Deck Page (`Resumo`, `Decklist & Cartas` with Scryfall filters/syntax & art picker, `Análise & Goldfish`), `Sua Performance`, `Sala de Treinamento`, and Match Share Card PNG (`1080x1350`).
  - Strictly Admin (`cloudState.isAdmin`): Feedback Inbox and Admin Metrics inside the unified Account Hub modal.
- **UI & Events:**
  - Zero emojis in UI (use minimalist inline Bilio SVGs).
  - Never use `onclick="event.stopPropagation()"` on modal or popover wrappers (it blocks delegated `document` click handlers); use `data-*-close="backdrop"` with `e.target === el`.
  - Always route persistence through `src/services/storage/storage.service.js` (which provides the `memoryStore` fallback when `localStorage` is blocked).
  - Always wrap root/modal innerHTML re-renders in `renderWithScrollGuard`.
  - Delegate any `firestore.rules` authoring/modification to the `firestore-rules-author` specialist subagent.

## 3. Mandatory Verification & Release Checklist
1. Bump cache-bust query strings (`?v=X.Y.Z`) in `index.html` and `FB_APP_VERSION` in `src/components/ui/feedback-modal.view.js`.
2. Run `python scripts/validate-arch.py` — MUST pass with `0` errors (verifies folder rules, `kebab-case`, zero cross-feature imports, zero circular imports, zero duplicate top-level symbols, and zero missing ES module imports).
3. Test native ES Modules over HTTP (GitHub Pages mode) — do NOT rely solely on the IIFE standalone bundle, because missing imports only throw `ReferenceError` in native ES Modules.
4. Update `CHANGELOG.md` with every shipped change.

## 4. End-of-Session Rule: `"Chega por hoje"`
Whenever the user says **"Chega por hoje"** (or asks to wrap up for the day):
1. Update `CHANGELOG.md` with a dated summary of everything completed today / since the last update (features, bug fixes, key decisions, and any open next steps — keeping zero personal data).
2. Run `python scripts/validate-arch.py` to confirm the repo ends the day in a clean `0`-error state.
3. Confirm sync status across the public repo, standalone HTML bundle, and live GitHub Pages (`usebilio.github.io`), and reply with a concise end-of-day wrap-up in Portuguese (`pt-BR`).
