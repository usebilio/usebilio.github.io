# Bilio — Architecture Guide (v3.9.0)

Bilio is a **zero-build, modular ES-module web application & PWA** designed to run natively on **GitHub Pages** (`index.html` + `src/app/main.js`) and also bundle into a **single-file standalone offline HTML** via `scripts/build-standalone.py`.

---

## 1. Standard Folder Structure (Separation of Concerns)

All configuration/static assets stay at the repository root, and all application source code lives strictly inside `/src` organized by responsibility:

```text
/ (Repository Root: index.html, manifest.webmanifest, firestore.rules, README.md, ARCHITECTURE.md, scripts/)
└── src/
    ├── app/                          # Entry point, routing & layout wiring (thin, no business logic)
    │   ├── main.js                   # App bootstrap, global render/event delegation
    │   ├── tabs.registry.js          # Tab registry & navigation wiring
    │   ├── scroll-guard.js           # Global scroll position preservation
    │   └── history-nav.js            # Mobile swipe-back gesture & browser History API routing
    │
    ├── components/
    │   ├── ui/                       # Generic reusable UI components (header, toast, tooltip, modals, deck cards)
    │   └── features/                 # Feature UI & handlers isolated by domain (ZERO cross-feature imports)
    │       ├── overview/
    │       ├── decks/                # Garage + Dedicated Deck Page (deck-detail*, deck-trajectory, decks.*)
    │       ├── opponents/
    │       ├── performance/          # Sua Performance (Benchmarks) + Sala de Treinamento (Coach & Arquétipos)
    │       ├── history/
    │       ├── life-counter/
    │       ├── report/
    │       ├── friends/
    │       └── recap/
    │
    ├── services/                     # External APIs, cloud sync, persistence & browser services
    │   ├── cloud/                    # firebase.config.js, firebase.service.js, friends.cloud.js, metrics.cloud.js
    │   ├── storage/                  # storage.service.js (localStorage + memory fallback), backup.service.js
    │   ├── scryfall-autocomplete.service.js
    │   ├── scryfall-collection.service.js  # Batch Scryfall card/set fetcher & all-prints art picker
    │   ├── scryfall-art.service.js         # Scryfall art_crop batch/fuzzy fetcher & CORS image loader
    │   ├── decklist-storage.service.js     # Decklists, custom categories, custom prints & live card cache
    │   ├── i18n.service.js
    │   └── sound.service.js
    │
    ├── lib/                          # Pure calculations, state, data, config & constants (no DOM/HTML)
    │   ├── state/                    # store.js, types.js
    │   ├── data/                     # matches.repository.js, demo-dataset.js
    │   ├── config/                   # formats.config.js, themes.config.js
    │   ├── constants/                # icons.js, mana-identity.data.js, archetypes.data.js
    │   ├── stats/                    # stats.utils.js (pure win-rate, turn & pod math)
    │   ├── decks/                    # deck-style.service.js (metadata, colors, commander resolution)
    │   ├── deck-analysis/            # Pure MTG deck math & analysis engines
    │   │   ├── hypergeom.js          # Exact log-factorial hypergeometric math
    │   │   ├── decklist-parser.js    # Moxfield/Archidekt/Arena parser (with Set + Collector Number)
    │   │   ├── card-classifier.js    # Deterministic Scryfall oracle role classifier
    │   │   ├── karsten-theory.js     # Frank Karsten mana math, Mike Flores Beatdown, 4 Quadrants
    │   │   ├── deck-scoring.js       # 4-pillar Power Score, Bracket B1–B5 & Archetype inference
    │   │   ├── deck-analysis-meta.js # Compact summary persistence & hydration
    │   │   ├── goldfish-sim.js       # PVDDR seat-aware opening hand & mulligan simulator
    │   │   ├── deck-legality.js      # Format legality, color identity, duplicates, banlist & Companion rules
    │   │   └── deck-grouping.js      # Visual/Text display grouping, sorting & Scryfall filters
    │   ├── share/                    # match-share-card.canvas.js (1080x1350 PNG match share card)
    │   └── utils/                    # formatters.js
    │
    └── styles/                       # tokens.css, components.css
```

---

## 2. Mandatory Maintenance Rules

1. **Strict Separation of Concerns:** Never mix HTML templates (`components/`), external API/Firebase/storage calls (`services/`), and pure mathematical/domain calculations (`lib/`) inside the same file.
2. **Zero Cross-Feature Imports:** Files inside `src/components/features/<A>/` must never import from `src/components/features/<B>/`. Promote shared UI to `src/components/ui/`, shared APIs to `src/services/`, and shared math/domain logic to `src/lib/`.
3. **File Size Discipline:** Keep new and refactored files short and single-purpose (target `<= 200` lines; split whenever a file grows beyond one clear responsibility).
4. **Consistent `kebab-case` Naming:** All folders and files under `src/` must use `kebab-case` (e.g. `scryfall-collection.service.js`, `deck-detail-cards.view.js`).
5. **No Loose Files:** Never place JS code files at the repository root or directly inside `src/` without placing them in their proper subfolder.
6. **Zero-Build Standalone Bundle Safety:** Because `scripts/build-standalone.py` bundles all ES modules into a single IIFE in topological order, avoid circular imports and duplicate top-level symbol names across modules.

---

## 3. Verification & Build Commands

```bash
# Validate architecture, folder rules, imports, exports, cycles & symbols
python scripts/validate-arch.py

# Build standalone blank-first HTML bundle (or pass --seed for personal backup)
python scripts/build-standalone.py dist/bilio-standalone.html
```
