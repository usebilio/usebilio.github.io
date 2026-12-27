import { state } from '../../../lib/state/store.js';
import { tr } from '../../../services/i18n.service.js';
import { esc } from '../../../lib/utils/formatters.js';

function guideIcon(name, size = 16) {
  const paths = {
    help: '<circle cx="12" cy="12" r="10"/><path d="M9.09 9a3 3 0 0 1 5.83 1c0 2-3 3-3 3"/><line x1="12" y1="17" x2="12.01" y2="17"/>',
    plus: '<line x1="12" y1="5" x2="12" y2="19"/><line x1="5" y1="12" x2="19" y2="12"/>',
    layers: '<polygon points="12 2 2 7 12 12 22 7 12 2"/><polyline points="2 17 12 22 22 17"/><polyline points="2 12 12 17 22 12"/>',
    search: '<circle cx="11" cy="11" r="8"/><line x1="21" y1="21" x2="16.65" y2="16.65"/>',
    sliders: '<line x1="4" y1="21" x2="4" y2="14"/><line x1="4" y1="10" x2="4" y2="3"/><line x1="12" y1="21" x2="12" y2="12"/><line x1="12" y1="8" x2="12" y2="3"/><line x1="20" y1="21" x2="20" y2="16"/><line x1="20" y1="12" x2="20" y2="3"/><line x1="1" y1="14" x2="7" y2="14"/><line x1="9" y1="8" x2="15" y2="8"/><line x1="17" y1="16" x2="23" y2="16"/>',
    compass: '<circle cx="12" cy="12" r="10"/><polygon points="16.24 7.76 14.12 14.12 7.76 16.24 9.88 9.88 16.24 7.76"/>',
    arrowLeft: '<line x1="19" y1="12" x2="5" y2="12"/><polyline points="12 19 5 12 12 5"/>',
    arrowRight: '<line x1="5" y1="12" x2="19" y2="12"/><polyline points="12 5 19 12 12 19"/>',
    close: '<line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/>',
    check: '<polyline points="20 6 9 17 4 12"/>',
    book: '<path d="M4 19.5A2.5 2.5 0 0 1 6.5 17H20"/><path d="M6.5 2H20v20H6.5A2.5 2.5 0 0 1 4 19.5v-15A2.5 2.5 0 0 1 6.5 2z"/>'
  };
  return `<svg width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.3" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" style="display:inline-block;vertical-align:middle;flex-shrink:0;">${paths[name] || paths.help}</svg>`;
}

function getGuideSteps() {
  return [
    {
      id: 'create',
      icon: 'plus',
      badgePt: 'PASSO 1 · INÍCIO',
      badgeEn: 'STEP 1 · START',
      titlePt: 'Crie, cole ou organize seus decks',
      titleEn: 'Create, paste, or organize your decks',
      bodyPt: 'Na Garagem, clique em "+ Novo Deck" para buscar seu comandante no Scryfall (inclusive cartas Secret Lair / Universes Beyond). Você pode começar do zero na Bancada, colar uma lista do Moxfield/Archidekt ou só registrar o deck para anotar partidas.',
      bodyEn: 'In the Garage, click "+ New Deck" to search your commander on Scryfall (including Secret Lair / Universes Beyond flavor names). You can start from scratch in the Blueprint, paste a Moxfield/Archidekt list, or simply register it to log matches.',
      wherePt: 'Onde fica: barra superior da aba Decks → "+ Novo Deck" e "Filtros & Ordem" (para Pastas, Bracket, Favoritos e Ordenação).',
      whereEn: 'Where to find it: Decks top bar → "+ New Deck" and "Filters & Sort" (for Folders, Bracket, Favorites, and Sorting).',
      tipPt: 'Dica: cadastrar outro deck com o mesmo comandante nunca apaga o antigo — o Bilio cria automaticamente uma cópia separada (#2).',
      tipEn: 'Tip: registering another deck with the same commander never overwrites the original — Bilio automatically creates a separate entry (#2).'
    },
    {
      id: 'blueprint',
      icon: 'layers',
      badgePt: 'PASSO 2 · BANCADA 2.0',
      badgeEn: 'STEP 2 · BLUEPRINT 2.0',
      titlePt: 'Monte pelas 4 etapas da Bancada',
      titleEn: 'Build with the 4 Blueprint pillars',
      bodyPt: 'Dentro de "Decklist & Cartas", a Bancada organiza seu Commander em 4 pilares clicáveis com metas automáticas: 1) Pacotes de Tema (8×8) sugeridos pelo seu comandante, 2) Utilidade (Ramp, Draw, Interação), 3) Base de Mana (com Terrenos Básicos manuais e Auto Basics) e 4) Game Changers (Brackets).',
      bodyEn: 'Inside "Decklist & Cards", the Blueprint organizes your Commander deck into 4 clickable pillars with automatic targets: 1) Theme Packages (8×8) suggested for your commander, 2) Utility (Ramp, Draw, Interaction), 3) Landbase (manual Basic Lands & Auto Basics), and 4) Game Changers (Brackets).',
      wherePt: 'Onde fica: abra qualquer deck → aba "Decklist & Cartas" → clique no pilar desejado na Bancada 2.0 (ou clique em "Recolher" para focar só nas cartas).',
      whereEn: 'Where to find it: open any deck → "Decklist & Cards" tab → click any pillar in Blueprint 2.0 (or click "Collapse" to focus purely on your cards).',
      tipPt: 'Dica: ajuste o "Threshold MV" e o "Bracket Alvo" nos dois seletores do topo da Bancada para recalcular todas as metas na hora.',
      tipEn: 'Tip: adjust "Threshold MV" and "Target Bracket" in the two compact selectors at the top of the Blueprint to recalculate all targets instantly.'
    },
    {
      id: 'cards',
      icon: 'search',
      badgePt: 'PASSO 3 · CARTAS & BUSCA',
      badgeEn: 'STEP 3 · CARDS & SEARCH',
      titlePt: 'Busque no Scryfall e ajuste quantidades',
      titleEn: 'Search Scryfall and adjust quantities',
      bodyPt: 'Clique em "+ Adicionar cartas" para abrir a busca rápida ou clique em "Navegar" dentro de qualquer pacote da Bancada para abrir o Navegador Paginado do Scryfall (com filtros de MV, tipo, preço ≤ $1/$5/$10 e "Ocultar no deck"). Em qualquer carta, edite a quantidade diretamente (−, número ou +).',
      bodyEn: 'Click "+ Add cards" for quick search or click "Browse" inside any Blueprint package to open the Paginated Scryfall Browser (with MV, type, ≤ $1/$5/$10 price filters, and "Hide in deck"). On any card, edit quantities directly (−, number, or +).',
      wherePt: 'Onde fica: barra da Decklist → "+ Adicionar cartas", campo de busca rápida e seletor "Agrupar" (Bancada, Tipo, Função ou Minhas Categorias).',
      whereEn: 'Where to find it: Decklist bar → "+ Add cards", quick search box, and "Group" selector (Blueprint, Type, Role, or Custom Categories).',
      tipPt: 'Dica: use Ctrl+Z / Ctrl+Y (ou os botões ↶ / ↷ que aparecem ao editar) para desfazer até 25 alterações.',
      tipEn: 'Tip: press Ctrl+Z / Ctrl+Y (or use the ↶ / ↷ buttons that appear while editing) to undo up to 25 steps.'
    },
    {
      id: 'tools',
      icon: 'sliders',
      badgePt: 'PASSO 4 · FERRAMENTAS',
      badgeEn: 'STEP 4 · TOOLS',
      titlePt: 'Recursos avançados sem poluir a tela',
      titleEn: 'Power tools without screen clutter',
      bodyPt: 'Para manter a tela limpa, os recursos extras ficam organizados em dois menus "⋯": no topo do Deck (Favoritar, Renomear, Cor/Ícone, Pasta, Mesclar, Remover) e em "Ferramentas ⋯" na Decklist (Testar Mão Inicial, Checklist Tenho/Comprar, Lista de Compras .txt, Primer, Changelog e Editar texto).',
      bodyEn: 'To keep the screen uncluttered, extra tools live inside two clean "⋯" menus: at the Deck header (Favorite, Rename, Color/Icon, Folder, Merge, Remove) and in "Tools ⋯" on the Decklist bar (Sample Hand, Owned/Buy Checklist, Shopping List .txt, Primer, Changelog, and Edit text).',
      wherePt: 'Onde fica: menu "⋯" no cabeçalho do Deck, menu "Ferramentas ⋯" na Decklist e menu "⋯" em cada carta (Trocar Arte, Substituir carta, Tags, Comandante).',
      whereEn: 'Where to find it: "⋯" menu in Deck header, "Tools ⋯" in Decklist bar, and "⋯" on any card (Change Art, Swap card, Tags, Commander).',
      tipPt: 'Dica: quer saber só quanto falta comprar? Ative o Checklist Tenho/Comprar em "Ferramentas ⋯" e exporte a Lista de Compras pronta.',
      tipEn: 'Tip: want to see only cards you still need to buy? Toggle Owned Checklist in "Tools ⋯" and export a ready-to-paste Shopping List.'
    },
    {
      id: 'share',
      icon: 'compass',
      badgePt: 'PASSO 5 · ANÁLISE & COMPARTILHAR',
      badgeEn: 'STEP 5 · ANALYZE & SHARE',
      titlePt: 'Raio-X, Bracket, Goldfish e Compartilhamento',
      titleEn: 'X-Ray, Bracket, Goldfish & Sharing',
      bodyPt: 'Na aba "Análise & Goldfish", veja curva de mana, explicação completa do Bracket (com Game Changers e combos detectados) e simule mãos iniciais. Quando quiser mostrar o deck para a mesa, clique em "Compartilhar" no topo para gerar o Card PNG com QR Code usando a arte que você escolheu.',
      bodyEn: 'In the "Analysis & Goldfish" tab, inspect your mana curve, full Bracket breakdown (with Game Changers & combos), and simulate opening hands. When ready to show off your deck, click "Share" at the top to generate a PNG Card + QR Code using your chosen commander art.',
      wherePt: 'Onde fica: sub-aba "Análise & Goldfish" e botão verde "Compartilhar" no cabeçalho do Deck.',
      whereEn: 'Where to find it: "Analysis & Goldfish" sub-tab and the green "Share" button in the Deck header.',
      tipPt: 'Você pode reabrir este guia a qualquer momento clicando no botão "?" no topo da aba Decks ou dentro de qualquer deck.',
      tipEn: 'You can reopen this guide anytime by clicking the "?" button at the top of the Decks tab or inside any deck.'
    }
  ];
}

export function renderDeckGuideHintBanner() {
  if (state.deckGuideDismissedHint) return '';
  return `
    <div class="nb-subtle px-3.5 py-2.5 flex items-center justify-between gap-2.5 flex-wrap border-[#4E3626]/50">
      <div class="flex items-center gap-2 min-w-0">
        <span class="w-7 h-7 rounded-lg bg-[#F1D27A] border border-[#4E3626] inline-flex items-center justify-center shrink-0">${guideIcon('book', 14)}</span>
        <span class="text-xs font-bold leading-snug">
          ${esc(tr('Quer um tour rápido (1 min) de como criar e montar decks no Bilio?', 'Want a quick 1-minute tour on creating and building decks in Bilio?'))}
        </span>
      </div>
      <div class="inline-flex items-center gap-1.5 shrink-0">
        <button type="button" data-open-deck-guide="0" class="nb-btn nb-btn-yellow px-3 py-1 text-xs inline-flex items-center gap-1">
          ${guideIcon('help', 12)}
          <span>${esc(tr('Ver guia rápido', 'Open quick guide'))}</span>
        </button>
        <button type="button" data-dismiss-deck-guide-hint="1" class="nb-btn px-2 py-1 text-xs" aria-label="${esc(tr('Dispensar dica', 'Dismiss tip'))}">
          ${guideIcon('close', 12)}
        </button>
      </div>
    </div>
  `;
}

export function renderDeckGuideModal() {
  if (!state.deckGuideOpen) return '';
  const steps = getGuideSteps();
  const idx = Math.max(0, Math.min(steps.length - 1, Number(state.deckGuideStep) || 0));
  const cur = steps[idx];
  const pct = Math.round(((idx + 1) / steps.length) * 100);
  const isFirst = idx === 0;
  const isLast = idx === steps.length - 1;

  return `
    <div id="deck-guide-backdrop" data-close-deck-guide="backdrop"
      class="fixed inset-0 z-[80] bg-[#241610]/70 flex items-center justify-center p-3 sm:p-4 overflow-y-auto">
      <div class="nb-card w-full max-w-lg max-h-[92dvh] overflow-y-auto scroll-thin p-4 sm:p-5 space-y-4">
        <!-- Header -->
        <div class="flex items-start justify-between gap-3 pb-3 border-b-2 border-[#DCCBAE]">
          <div class="flex items-center gap-2.5 min-w-0">
            <span class="w-9 h-9 rounded-xl bg-[#F1D27A] border-2 border-[#4E3626] shadow-[2px_2px_0_#4E3626] inline-flex items-center justify-center shrink-0">
              ${guideIcon(cur.icon, 18)}
            </span>
            <div class="min-w-0">
              <div class="text-[10px] font-black uppercase tracking-wider text-muted">${esc(tr('Guia de Navegação · Aba de Decks', 'Navigation Guide · Decks Tab'))}</div>
              <h3 class="text-base sm:text-lg font-black leading-tight">${esc(tr(cur.titlePt, cur.titleEn))}</h3>
            </div>
          </div>
          <button type="button" data-close-deck-guide="1" class="nb-btn px-2 py-1 text-xs shrink-0 inline-flex items-center justify-center" aria-label="${esc(tr('Fechar guia', 'Close guide'))}">
            ${guideIcon('close', 14)}
          </button>
        </div>

        <!-- Step Index Pills + Progress Bar -->
        <div class="space-y-2">
          <div class="flex items-center gap-1.5 flex-wrap">
            ${steps.map((s, i) => `
              <button type="button" data-deck-guide-step="${i}"
                class="nb-pill px-2.5 py-1 text-[11px] inline-flex items-center gap-1 ${i === idx ? 'nb-pill-active' : ''}">
                <span class="tabular-nums font-black">${i + 1}</span>
                <span class="hidden sm:inline">${esc(tr(
                  ['Criar', 'Bancada', 'Cartas', 'Ferramentas', 'Compartilhar'][i],
                  ['Create', 'Blueprint', 'Cards', 'Tools', 'Share'][i]
                ))}</span>
              </button>
            `).join('')}
          </div>
          <div class="h-1.5 rounded-full bg-[#F3ECE0] border border-[#4E3626]/40 overflow-hidden">
            <div class="h-full bg-[#4A5530] transition-all" style="width:${pct}%;"></div>
          </div>
        </div>

        <!-- Step Body -->
        <div class="space-y-3">
          <span class="inline-block px-2 py-0.5 rounded text-[10px] badge-pop-purple">${esc(tr(cur.badgePt, cur.badgeEn))}</span>
          <p class="text-xs sm:text-sm font-semibold leading-relaxed">
            ${esc(tr(cur.bodyPt, cur.bodyEn))}
          </p>
          <div class="nb-subtle p-3 space-y-1.5 text-xs">
            <div class="font-extrabold">${esc(tr(cur.wherePt, cur.whereEn))}</div>
            <div class="font-semibold text-muted">${esc(tr(cur.tipPt, cur.tipEn))}</div>
          </div>
        </div>

        <!-- Footer Navigation -->
        <div class="flex items-center justify-between gap-2 pt-3 border-t-2 border-[#DCCBAE]">
          <button type="button" data-deck-guide-step="${Math.max(0, idx - 1)}" ${isFirst ? 'disabled' : ''}
            class="nb-btn px-3 py-1.5 text-xs inline-flex items-center gap-1 ${isFirst ? 'opacity-40 cursor-not-allowed' : ''}">
            ${guideIcon('arrowLeft', 13)}
            <span>${esc(tr('Anterior', 'Previous'))}</span>
          </button>
          <span class="text-[11px] font-black text-muted tabular-nums">${idx + 1} / ${steps.length}</span>
          ${isLast ? `
            <button type="button" data-close-deck-guide="1" class="nb-btn nb-btn-green px-4 py-1.5 text-xs inline-flex items-center gap-1">
              ${guideIcon('check', 13)}
              <span>${esc(tr('Entendi, começar!', 'Got it, let’s go!'))}</span>
            </button>
          ` : `
            <button type="button" data-deck-guide-step="${idx + 1}" class="nb-btn nb-btn-yellow px-4 py-1.5 text-xs inline-flex items-center gap-1">
              <span>${esc(tr('Próximo', 'Next'))}</span>
              ${guideIcon('arrowRight', 13)}
            </button>
          `}
        </div>
      </div>
    </div>
  `;
}
