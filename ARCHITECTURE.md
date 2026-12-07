# Architecture & Engineering Standards — Bilio

> [!IMPORTANT]
> **PERMANENT GOVERNANCE RULE (MANDATORY FOR ALL CONTRIBUTORS & AI AGENTS):**
> Every new feature, tab, UI component, service, or structural adjustment **MUST** follow the Feature-Based Modular Architecture defined in this document. Whenever a new folder, tab/route, storage key, or convention is created or modified, **`ARCHITECTURE.md` MUST be updated in the same change**.

---

## 1. Architectural Overview

**Bilio** is structured as a **Zero-Build Native ES Modules (`type="module"`)** web application with a **Feature-Based** modular architecture:

- **GitHub Pages Ready:** Runs directly as static files (`index.html` + `src/**`) over HTTPS with zero build step or external bundler required.
- **App-Packaging Ready:** Includes `manifest.webmanifest` for instant **PWA** installation on Android, iOS, and desktop, and follows a clean `index.html` + `src/` boundary that plugs directly into **Capacitor** (native Android/iOS) or **Vite** without rewriting feature code.
- **Single-File Standalone Export:** Includes `scripts/build-standalone.py` to compile the entire modular ES dependency graph into a single standalone `.html` file for offline `file://` usage or inline artifact previews.

---

## 2. Complete Directory Tree & Folder Responsibilities

```text
commander-match-tracker/
├── index.html                                  # Thin HTML shell: header, nav, filters markup, CSS links, <script type="module" src="./src/main.js">
├── manifest.webmanifest                        # PWA manifest (standalone display, theme color, full-bleed maskable icons)
├── logo.svg                                    # Official vector brand mark (browser favicon & header badge)
├── icon-maskable.svg                           # Full-bleed Butter Sun adaptive/maskable PWA icon source (no outer border/shadow)
├── icon-192.png                                # Rasterized 192×192 full-bleed PWA app icon (Android/Chrome)
├── icon-512.png                                # Rasterized 512×512 full-bleed PWA & Apple Touch icon (Android/iOS)
├── .nojekyll                                   # Disables Jekyll processing on GitHub Pages for fast raw static ES module delivery
├── .gitignore                                  # Ignores OS/editor files, dist builds, and personal local .json/.csv backups
├── firestore.rules                             # Production Cloud Firestore security rules (strict per-user auth.uid isolation)
├── FIREBASE_SETUP.md                           # Step-by-step guide (PT-BR) to activate Firebase Google Auth + Firestore sync
├── LICENSE                                     # Proprietary All Rights Reserved copyright & Wizards of the Coast Fan Content notice
├── ARCHITECTURE.md                             # Canonical architecture map, coding conventions & permanent governance rules (this file)
├── README.md                                   # Project overview, feature list, changelog & deployment instructions
│
├── scripts/
│   └── build-standalone.py                     # Zero-dependency Python ES-module bundler (supports optional --seed <backup.json> for personal local builds)
│
└── src/
    ├── main.js                                 # Application bootstrap: binds tooltips, header, filters, demo banner, cloud sync, feature handlers & render loop
    │
    ├── styles/
    │   ├── tokens.css                          # Sun-Washed Laguna palette colors, body surface & semantic win-rate text colors
    │   └── components.css                      # Neo-Brutalist Pop-Folder primitives (.nb-card, .nb-folder, .nb-btn, badges, scrollbars, animations)
    │
    ├── core/                                   # Global application infrastructure (format-agnostic, no feature-specific UI)
    │   ├── cloud/
    │   │   ├── firebase.config.js              # Firebase Web App config & isFirebaseConfigured() guard
    │   │   └── firebase.service.js             # Lazy-loaded Firebase Auth (Google Sign-In) & Cloud Firestore real-time multi-device sync
    │   ├── data/
    │   │   ├── demo-dataset.js                 # Curated 10-match fictional Commander demo dataset (isDemo: true, loaded only on user opt-in)
    │   │   └── matches.repository.js           # Unified local CRUD hub (blank-first public default, optional personal seed injection, demo mode, edit/delete, per-format isolation)
    │   ├── formats/
    │   │   └── formats.config.js               # Catalog of 23 playable MTG formats, ID prefixes, default opponent counts & commander-format flags
    │   ├── i18n/
    │   │   └── i18n.service.js                 # Bilingual PT-BR / EN helpers (tr, months, result labels/codes, numeric/turn-order formatting)
    │   ├── router/
    │   │   └── tabs.registry.js                # Canonical registry mapping each tab ID to its feature renderer
    │   ├── state/
    │   │   ├── store.js                        # Centralized reactive app state, active format key & cross-profile filter reset
    │   │   └── types.js                        # Shared JSDoc @typedef domain contracts (MatchRecord, DeckMetaEntry, FormatDefinition, ManaCode)
    │   ├── storage/
    │   │   ├── storage.service.js              # Single persistence adapter + mutation events (localStorage today; swap point for SQLite/Cloud)
    │   │   └── backup.service.js               # Versioned .json Backup Export/Import (schemaVersion: 1) & File System Access API auto-sync
    │   └── theme/
    │       └── themes.config.js                # Catalog, OS dark-mode auto-detection & DOM applier for 22 themes (Laguna + Midnight Dark + 10 Guilds + 5 Shards + 5 Clans)
    │
    ├── shared/                                 # Reusable UI primitives, static catalogs & pure utilities shared across 2+ features
    │   ├── components/
    │   │   ├── badges.view.js                  # Dynamic deck badge evaluator & renderer (CLASSIC, ON FIRE, UNDEFEATED, TOP, BORROWED, HONORABLE)
    │   │   ├── data-hub-modal.view.js          # Unified Profile & Data Hub modal: Google Cloud Sync, Backup/Export/Import, Auto-Save & Admin-only Feedback/Metrics
    │   │   ├── deck-power-card.view.js         # Pro-gated Commander Template clickable 4-pillar power card (Lethality/Speed/Consistency/Interaction) & Bracket pill
    │   │   ├── feedback-modal.view.js          # In-app Feedback & Bug Report modal: Firestore submission, auto tech context & copy fallback
    │   │   ├── deck-folder-card.view.js        # Reusable Pop-Folder deck card (used by Overview & Decks)
    │   │   ├── empty-state.view.js             # Empty profile onboarding card, empty favorites & empty filter views
    │   │   ├── filters-bar.view.js             # Quick search, favorites toggle, structured filter drawer & active filter chips
    │   │   ├── header.view.js                  # Top bar i18n sync, MTG format profile dropdown, language switcher, sound toggle & header scope summary
    │   │   ├── hscroll-table.js                # Mobile-first horizontal table scroll wrapper + interactive top mini-scrollbar
    │   │   ├── mana-identity.view.js           # Renders minimalist WUBRG mana icons (Sun, Droplet, Skull, Flame, Tree) + Colorless Diamond (C)
    │   │   ├── toast.js                        # Floating toast notifications & clipboard copy helper
    │   │   └── tooltip.js                      # Universal delayed tooltip engine (1.5s desktop hover · tap / 500ms mobile long-press)
    │   ├── constants/
    │   │   ├── archetypes.data.js              # 8 MTG Commander archetype definitions + curated commander-to-archetype lookup map
    │   │   ├── icons.js                        # 17 minimalist SVG deck icons + Sun-Washed Laguna folder palette options
    │   │   └── mana-identity.data.js           # Verified WUBRG/Colorless identity maps (25 user decks + 126 enemy commanders) & combo labels
    │   └── utils/
    │       ├── deck-analyzer.service.js        # Commander Template-inspired Scryfall + hypergeometric decklist engine, 4-pillar scores, Bracket Low/Mid/High & deckMeta persistence
    │       ├── deck-style.service.js           # Favorites, custom deck icon/color styles & deck metadata (commander, partner, colors, decklist URL, archetype, deckAnalysis)
    │       ├── formatters.js                   # HTML escaping, percentages, turns, BR/EN date formatting, URL sanitization & Scryfall links
    │       ├── scryfall.service.js             # Lightweight client-side Scryfall API client (autocomplete + cached art_crop lookup with offline fallback)
    │       ├── scroll-guard.js                 # Universal scroll-position preservation wrapper for all innerHTML root & modal renders
    │       ├── sound.service.js                # Web Audio API vintage mechanical keyboard click synthesis (default OFF, user-toggleable)
    │       └── stats.utils.js                  # Pure analytics math (calcStats, calcTurnStats, wilsonScore, groupDecks, groupPlayers, groupEnemyCmds)
    │
    └── features/                               # Self-contained vertical slices — one folder per main tab/section
        ├── overview/
        │   ├── overview.service.js             # Monthly volume/WR series & cumulative WR series builders
        │   ├── overview.view.js                # 5 interactive KPI folder buttons, top decks grid, monthly chart, pod breakdown, cumulative curve & turn pace
        │   └── overview.handlers.js            # KPI button navigation, month click filter, pod-size click filter & quick tab jumps
        │
        ├── decks/
        │   ├── decks.service.js                # Filtering, Wilson/WR/volume sorting & Honorable Mentions (<5 games) split
        │   ├── deck-trajectory.view.js         # Chronological deck performance SVG chart + before/after decklist update marker
        │   ├── decks.view.js                   # Folder/table deck views, scatter plot & sticky Deck X-Ray (commander/partner/colors/decklist/style)
        │   └── decks.handlers.js               # Deck selection, customizer, commander/partner/mana editor & decklist metadata form handlers
        │
        ├── opponents/
        │   ├── opponents.service.js            # Rival commander attribution (with player aliases) & enemy commander search (name/pilot/color combo)
        │   ├── opponents.view.js               # Players table + sticky Rival X-Ray, Enemy Commanders table (WUBRG + Scryfall) & Deck × Opponent heatmap
        │   └── opponents.handlers.js           # Rival selection, cross-navigation to History/Deck X-Ray, sub-tab switches & heatmap cell drills
        │
        ├── performance/
        │   ├── performance.data.js             # Verified MTG win-rate benchmarks, Playgroup.gg seat-order curve & trusted primary source links
        │   ├── performance.service.js          # 1v1 & 4P skill-tier classifiers, automated diagnostics, pod-adjusted Δ efficiency & seat-order stats
        │   └── performance.view.js             # 1v1/4P benchmark gauges, insight cards, Δ Real deck table, seat-order comparison & reference table
        │
        ├── history/
        │   ├── history.service.js              # Local history filtering, sort order & format-tagged UTF-8 CSV export
        │   ├── history.view.js                 # Full match log table with inline match editor (edit/delete directly in Hub)
        │   └── history.handlers.js             # History search, result pills, inline edit/delete CRUD & CSV export click handler
        │
        ├── life-counter/
        │   ├── life-counter.icons.js           # Handcrafted minimalist Bilio SVG icon library (30+ crisp geometric strokes + polyhedral dice SVGs, zero emojis)
        │   ├── life-counter.service.js         # Full-screen tabletop engine (2/3/4P, 20/30/40 life, custom seat, Scryfall commanders/art, K.O. & loss prompt, victory report)
        │   ├── life-counter.view.js            # Full-screen rotated tabletop quadrants (cqw/cqh), Scryfall art layers, center Bilio Hub, Coin/Dice, Tokens/Emblems & Player Sheet
        │   └── life-counter.handlers.js        # Delegated handlers, Scryfall live autocomplete, Fullscreen + orientation angle lock, Wake Lock & timer lifecycle
        │
        ├── recap/
        │   ├── recap.service.js                # Annual & All-Time Bilio Recap analytics engine (WUBRG Mana DNA, Golden Month, MVP Deck, Nemesis/Target & Archetype)
        │   ├── recap.view.js                   # 7-slide Spotify-style interactive Stories player with progress bar, scope switcher & minimalist SVG icons
        │   ├── recap.canvas.js                 # Client-side HTML5 Canvas 1080×1920 Stories PNG generator & Web Share / download exporter
        │   └── recap.handlers.js               # Stories navigation, keyboard arrows, Scryfall MVP art loader & share/download click handlers
        │
        └── report/
            ├── report.service.js               # Template text & Google Sheets TSV generators, paste-to-import parser & match submission
            ├── report.view.js                  # Structured match form (date picker, turns, adaptive opponents), live preview & format-scoped local queue
            └── report.handlers.js              # Form inputs, pod presets, winner toggles, paste parser & local queue copy/remove actions
```

---

## 3. Route / Tab Registry Map

All top-level navigation tabs are registered in `src/core/router/tabs.registry.js`:

| Tab ID (`state.tab`) | PT-BR Label | English Label | Feature Directory | Primary View |
| :--- | :--- | :--- | :--- | :--- |
| `overview` | Visão Geral | Overview | `src/features/overview/` | `overview.view.js` |
| `decks` | Decks | Decks | `src/features/decks/` | `decks.view.js` |
| `opponents` | Oponentes | Opponents | `src/features/opponents/` | `opponents.view.js` |
| `performance` | Performance | Performance | `src/features/performance/` | `performance.view.js` |
| `history` | Histórico | History | `src/features/history/` | `history.view.js` |
| `life` | Vida | Life | `src/features/life-counter/` | `life-counter.view.js` |
| `report` | Reportar | Report | `src/features/report/` | `report.view.js` |

---

## 4. Dependency Graph & Architectural Rules

### Strict Layering (Zero Circular Dependencies)
Dependencies flow strictly downward:

```text
src/main.js
  └── src/core/router/tabs.registry.js
        └── src/features/<feature>/*      (views, services, handlers, feature data)
              ├── src/shared/*            (reusable components, constants, utils)
              └── src/core/*              (state, data repository, i18n, formats, storage)
```

### Mandatory Boundary Rules
1. **No Cross-Feature Imports:** A file inside `src/features/A/` **MUST NEVER** import directly from `src/features/B/`. If logic or UI is needed by two or more features, promote it to `src/shared/` or `src/core/`.
2. **Handler Context Injection:** Feature `*.handlers.js` modules **MUST NOT** import `src/main.js`. Instead, `main.js` passes `{ render, onDataChange, scrollToSection }` into each handler function.
3. **Single Persistence Gateway:** Direct calls to `localStorage` are forbidden outside `src/core/storage/storage.service.js`. All persistent features must read/write via `storage.service.js` so future native/cloud backends require changing only one file.
4. **Universal Scroll Preservation Invariant (`scroll-guard.js`):** Every root view or modal that re-renders via `innerHTML` **MUST** wrap its DOM replacement in `renderWithScrollGuard(root, updateFn, { contextKey, preserveWindow })` (`src/shared/utils/scroll-guard.js`). This automatically preserves both `window.scrollY` (within the same tab) and every scrolled inner container (`data-scroll-key`, `#id`, or automatic DOM path) synchronously before paint — preventing scroll-to-top jumps in all current and future features without per-button hacks.

---

## 5. Data Persistence Contract

All client-side persistence uses versioned keys declared in `STORAGE_KEYS` (`src/core/storage/storage.service.js`):

| Storage Key | Type | Owner Module | Purpose |
| :--- | :--- | :--- | :--- |
| `cmt_format_v1` | `string` | `core/formats/formats.config.js` | Active MTG format profile key (default: `'commander'`) |
| `cmt_lang_v1` | `'pt' \| 'en'` | `core/state/store.js` | Active UI language (default: `'pt'`) |
| `cmt_theme_v1` | `string` | `core/theme/themes.config.js` | Active color theme (`'default'` or any of the 10 2-color Ravnica guilds) |
| `cmt_player_name_v1` | `string` | `core/state/store.js` | Optional player display name shown in the top header & included in `.json` backups |
| `cmt_hub_matches_v1` | `MatchRecord[]` | `core/data/matches.repository.js` | Unified Personal Hub database (migrated from seed + all added/edited matches across all formats) |
| `cmt_hub_meta_v1` | `Object` | `core/storage/backup.service.js` | Backup timestamps (`lastBackupAt`, `lastImportAt`, `lastLinkedFile`) |
| `cmt_pending_reports_v1` | `MatchRecord[]` | `core/data/matches.repository.js` | Legacy migration key (auto-merged into `cmt_hub_matches_v1` on first boot) |
| `cmt_favorite_decks_v1` | `string[]` | `shared/utils/deck-style.service.js` | Starred favorite deck names |
| `cmt_deck_styles_v1` | `Record<string, {icon?, color?}>` | `shared/utils/deck-style.service.js` | Custom SVG icon and Sun-Washed Laguna folder color per deck |
| `cmt_deck_meta_v1` | `Record<string, DeckMetaEntry>` | `shared/utils/deck-style.service.js` | Custom deck name/nickname, Commander(s), Partner toggle, custom WUBRG colors, decklist URL & update date |
| `cmt_registered_decks_v1` | `{deck, format}[]` | `shared/utils/deck-style.service.js` | Manually registered decks per MTG format (Deck Garage, visible with 0 games & quick-pick in Report) |
| `cmt_life_counter_v1` | `Object` | `features/life-counter/life-counter.service.js` | Live tabletop life counter session (players, life, turn cycle, starting player & individual commander damage; silent local persistence) |

### Backup JSON Schema (`schemaVersion: 1`)
Exported via `backup.service.js` (`bilio-backup-YYYY-MM-DD.json`) and designed for lossless future migration and cloud sync (fully backward-compatible with legacy `mtg-match-tracker` backups):
- `schemaVersion`: `1`
- `app`: `'bilio'`
- `exportedAt`: ISO-8601 timestamp
- `preferences`: `{ format, lang, theme, playerName }`
- `matches`: full `MatchRecord[]` array across all 23 formats
- `registeredDecks`: manually registered Deck Garage entries (`{ deck, format }[]`)
- `favorites`, `deckStyles`, `deckMeta`: all deck customizations, custom names, and metadata

### Profile Isolation Contract
- Every `MatchRecord` carries a `format` field (e.g., `'commander'`, `'pauper'`, `'pioneer'`).
- Public GitHub Pages builds start blank (`INITIAL_SEED_MATCHES = []`); optional demo records in `demo-dataset.js` default to `'commander'` with `isDemo: true`, and personal local builds may embed a user `.json` backup via `--seed`.
- `getMatches()` and `getFilteredMatches()` always return records strictly scoped to `activeFormatKey`.
- Switching format profiles resets cross-profile filters (`resetProfileFilters()`) and updates default report opponent slots (`defaultOpps`).

---

## 6. Coding, Naming & UI Conventions

- **File Naming (`kebab-case` + role suffix):**
  - `*.view.js` — pure HTML/SVG template rendering functions (no direct event binding)
  - `*.service.js` — business logic, sorting, parsing, aggregations, exports
  - `*.handlers.js` — DOM click/input/change delegation returning `true` when an event was handled
  - `*.data.js` / `*.config.js` — static domain tables, benchmarks, icon/color registries
  - `*.repository.js` — dataset hydration, querying and mutation
- **Bilingual Parity:** Every user-facing string, tooltip (`data-tip`), placeholder, aria-label, and toast **MUST** use `tr(pt, en)` from `src/core/i18n/i18n.service.js`.
- **Design System (*Sun-Washed Laguna*):**
  - Reuse `.nb-card`, `.nb-card-sm`, `.nb-folder`, `.nb-subtle`, `.nb-btn`, `.nb-pill`, and `.badge-*` from `src/styles/components.css`.
  - Keep minimum readable text at `text-xs` (`12px`) and wrap every wide data table with `wrapHScroll()` from `src/shared/components/hscroll-table.js`.
- **Tooltips:** Always use `data-tip="..."` (escaped via `esc()`) so all desktop (1.5s hover delay) and mobile (tap / 500ms long-press) tooltips follow one universal rule. Add `data-tip-instant="1"` on chart data points (scatter bubbles, trajectory dots, temporal milestone flags) for immediate desktop hover readout.
- **Unique Top-Level Symbols:** Keep exported and top-level function/constant names unique across `src/` so `scripts/build-standalone.py` can bundle all modules into a single IIFE without collisions.

---

## 7. Running, Bundling & Future App Packaging

- **GitHub Pages (Production):** Push the repository root (`index.html`, `manifest.webmanifest`, `logo.svg`, `.nojekyll`, `src/`). No build step needed.
- **Local Development:** Run `python -m http.server 8080` inside the project root and open `http://localhost:8080` (browsers restrict ES module imports over `file://`).
- **Standalone Offline / Personal Seeded Bundle:** Run `python scripts/build-standalone.py [output.html] [--seed path/to/hub-backup.json]` to generate a single self-contained HTML file (blank beta by default, or seeded with personal matches, `deckMeta`, `favorites`, `deckStyles`, and `registeredDecks`).
- **Future Native Mobile App (Capacitor):** Because `index.html`, `manifest.webmanifest`, `logo.svg`, and `src/` are already cleanly separated and storage is centralized in `src/core/storage/storage.service.js`, wrapping into iOS/Android requires only initializing Capacitor pointing `webDir` to the root (or Vite `dist/`) and optionally swapping `storage.service.js` to Capacitor Preferences/SQLite.

---

## 8. Mandatory Maintenance Checklist

Before merging any new feature, tab, or structural refactor:
1. Place feature-specific UI, logic, handlers, and data inside `src/features/<feature-name>/`.
2. Promote anything shared by 2+ features into `src/shared/` or `src/core/`.
3. Register any new tab in `src/core/router/tabs.registry.js` and add its button in `index.html` + `src/shared/components/header.view.js`.
4. Ensure full PT-BR / EN translation via `tr(pt, en)` and mobile table responsiveness via `wrapHScroll()`.
5. **Update this `ARCHITECTURE.md`** with any new directories, routes, storage keys, or conventions.
