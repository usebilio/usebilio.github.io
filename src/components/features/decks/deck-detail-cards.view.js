import { state, getActiveFormat } from '../../../lib/state/store.js';
import { tr } from '../../../services/i18n.service.js';
import { parseDecklistText } from '../../../lib/deck-analysis/decklist-parser.js';
import { getDeckCommanderInfo } from '../../../lib/decks/deck-style.service.js';
import {
  getSavedDecklistText,
  getDeckCardsCacheEntry,
  getDeckCardCategories,
  getDeckTargetBracket,
  getDeckOperationalThreshold,
  getDeckOwnedMap,
  getDeckUndoRedoCounts,
  parseCardTagsValue
} from '../../../services/decklist-storage.service.js';
import {
  ddRenderDeckPriceAndOwnedBar,
  ddRenderSampleHandWidget,
  ddRenderPrimerAndChangelogSection
} from './deck-builder-tools.view.js';
import { renderDeckGuideHintBanner } from './deck-guide-modal.view.js';
import { ddRenderConstructed60BlueprintBar } from './deck-constructed-60.view.js';
import { getCommanderPreviewCards, isCommanderPreviewLoading } from '../../../services/scryfall-collection.service.js';
import {
  GC_CATEGORY_DEFS,
  getGameChangerCategory,
  getGameChangerCategoryLabel,
  evaluateDeckGameChangersStatus
} from '../../../lib/deck-analysis/commander-brackets.data.js';
import {
  isDeckCommanderCard,
  partitionDeckCardsForDisplay,
  countActiveDecklistFilters,
  getCommanderTemplateBlueprint
} from '../../../lib/deck-analysis/deck-grouping.js';
import {
  cardHasCompanionAbility,
  isDeckCompanionCard,
  canCardBeCommander,
  canPairAsCommanders,
  getMaxCopiesForCard,
  evaluateDeckLegality
} from '../../../lib/deck-analysis/deck-legality.js';
import { esc } from '../../../lib/utils/formatters.js';
import { renderBilioSpinner } from '../../ui/bilio-loader.view.js';
import {
  ddIcon,
  ddRenderCardCategoryPicker,
  ddRenderCardPreviewModal,
  ddRenderArtPickerModal
} from './deck-detail-modals.view.js';
import { ddRenderDecklistFiltersBar, ddRenderDeckLegalityBanner } from './deck-detail-filters.view.js';
import { ddRenderDeckBuilderPanel, ddRenderTemplateBlueprintBar } from './deck-detail-builder.view.js';

function crownSvg(size = 14) {
  return `<svg width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" style="display:inline-block;vertical-align:middle;flex-shrink:0;"><path d="M3.5 17.5L5.2 7.5L9.6 11.8L12 6.2L14.4 11.8L18.8 7.5L20.5 17.5H3.5z"/><line x1="4.5" y1="20" x2="19.5" y2="20"/></svg>`;
}

function companionSvg(size = 12) {
  return `<svg width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.3" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" style="display:inline-block;vertical-align:middle;flex-shrink:0;"><path d="M12 2l3.09 6.26L22 9.27l-5 4.87 1.18 6.88L12 17.77l-6.18 3.25L7 14.14 2 9.27l6.91-1.01L12 2z"/></svg>`;
}

function renderGcCornerBadge(card) {
  const cat = (card && card.gcCategory) || getGameChangerCategory(card);
  if (!cat) return '';
  const def = GC_CATEGORY_DEFS[cat];
  const fullLabel = getGameChangerCategoryLabel(cat);
  const shortLabel = getGameChangerCategoryLabel(cat, { short: true });
  const isFast = cat === 'fast_mana';
  const tip = tr(
    `<strong>Game Changer · ${fullLabel}</strong><br/>${isFast ? 'Fast Mana Permanente: proibido em B3 (Clash), máx. 3 em B4 (High-Power).' : 'Carta oficial da lista de 59 Game Changers de Commander.'}`,
    `<strong>Game Changer · ${fullLabel}</strong><br/>${isFast ? 'Permanent Fast Mana: disallowed in B3 (Clash), max 3 in B4 (High-Power).' : 'Official card on the 59-card Commander Game Changers list.'}`
  );
  return `
    <span class="absolute bottom-1.5 left-1.5 z-10 px-1.5 py-0.5 rounded-md text-[10px] font-black tracking-wide border-[1.5px] border-[#4E3626] shadow-sm cursor-help tip-pressable inline-flex items-center gap-1"
      style="background:${isFast ? '#D7653A' : '#FCF8F0'};color:${isFast ? '#FCF8F0' : '#7C3AED'};"
      data-tip="${esc(tip)}" data-tip-fast="1">
      <span>GC</span>${isFast ? `<span class="text-[8px] opacity-90 uppercase">${esc(shortLabel)}</span>` : ''}
    </span>
  `;
}

function renderGameChangersSection(cards, { deckKey, viewMode, catMap, customCats, legalityReport, formatKey, isCmdFormat, commanders, hasExplicitCmd }) {
  if (!isCmdFormat) return '';
  const targetBracket = getDeckTargetBracket(deckKey);
  const status = evaluateDeckGameChangersStatus(cards, { targetBracket });
  const collapsed = Boolean(state.decklistGcCollapsed);
  const bDef = status.bracketDef;
  const plusSvg = '<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><line x1="12" y1="5" x2="12" y2="19"/><line x1="5" y1="12" x2="19" y2="12"/></svg>';
  const chevSvg = '<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polyline points="6 9 12 15 18 9"/></svg>';
  const boltSvg = '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.3" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polygon points="13 2 3 14 12 14 11 22 21 10 12 10 13 2"/></svg>';

  const counterCls = status.isOverLimit
    ? 'badge-loss'
    : (status.gcCount > 0 ? 'badge-pop-purple' : 'badge-neutral');

  return `
    <section id="dl-game-changers-section" class="nb-folder">
      <div class="nb-folder-tab" style="background:${status.isOverLimit ? '#D7653A' : '#9B4D96'}"></div>
      <div class="nb-folder-body p-4 space-y-3">
        <div class="flex items-center justify-between gap-2 flex-wrap ${collapsed ? '' : 'pb-2.5 border-b-2 border-[#DCCBAE]'}">
          <div class="flex items-center gap-2.5 min-w-0">
            <span class="w-7 h-7 rounded-lg border-[1.5px] border-[#4E3626] inline-flex items-center justify-center shrink-0"
              style="background:${status.isOverLimit ? '#D7653A' : '#9B4D96'};color:#FCF8F0;">
              ${boltSvg}
            </span>
            <div class="min-w-0">
              <div class="flex items-center gap-1.5 flex-wrap">
                <h3 class="text-sm font-black uppercase tracking-wide">Game Changers</h3>
                <span class="px-2 py-0.2 rounded-md text-[11px] font-black tabular-nums ${counterCls}">${esc(status.counterText)}</span>
                <span class="px-1.5 py-0.2 rounded text-[10px] font-black border border-[#4E3626]/60 bg-[#F3ECE0] text-[#4E3626]">
                  B${status.effectiveBracket} · ${esc(tr(bDef.namePt, bDef.nameEn))}
                </span>
                ${(status.fastManaCount > 0 || status.effectiveBracket === 4) ? `
                  <span class="px-1.5 py-0.2 rounded text-[10px] font-black tabular-nums ${status.fastManaExceeded ? 'badge-loss' : 'badge-pop-yellow'}"
                    data-tip="${esc(tr('Fast Mana Permanente: 0 em B1–B3, máx. 3 em B4 (High-Power), sem limite em B5 (Unlimited).', 'Permanent Fast Mana: 0 in B1–B3, max 3 in B4 (High-Power), unlimited in B5 (Unlimited).'))}" data-tip-fast="1">
                    Fast Mana ${esc(status.fastManaText)}
                  </span>
                ` : ''}
              </div>
              <p class="text-[11px] font-semibold text-muted">
                ${esc(tr(
                  'Lista oficial WotC (59 cartas · dez/2026). Clique em + para selecionar Game Changers por categoria.',
                  'Official WotC list (59 cards · Dec 2026). Click + to browse & select Game Changers by category.'
                ))}
              </p>
            </div>
          </div>

          <div class="flex items-center gap-1.5 shrink-0">
            <button type="button" data-dl-open-gc-browser="all" data-deck-key="${esc(deckKey)}"
              data-tip="${esc(tr('Selecionar Game Changers para este deck', 'Browse & add Game Changers to this deck'))}"
              aria-label="${esc(tr('Adicionar Game Changers', 'Add Game Changers'))}"
              class="nb-btn nb-btn-yellow w-8 h-8 p-0 inline-flex items-center justify-center">
              ${plusSvg}
            </button>
            <button type="button" data-dl-toggle-gc-section="1"
              aria-expanded="${collapsed ? 'false' : 'true'}"
              aria-label="${esc(collapsed ? tr('Expandir Game Changers', 'Expand Game Changers') : tr('Recolher Game Changers', 'Collapse Game Changers'))}"
              class="nb-btn w-8 h-8 p-0 inline-flex items-center justify-center">
              <span class="transition-transform inline-flex ${collapsed ? '-rotate-90' : ''}">${chevSvg}</span>
            </button>
          </div>
        </div>

        ${!collapsed ? `
          ${status.warnings.length ? `
            <div class="p-2.5 rounded-lg bg-[#F6DFD7] border border-[#D7653A] space-y-1 text-[11px] font-bold text-[#4E3626]">
              ${status.warnings.map(w => `<div>! ${esc(w)}</div>`).join('')}
            </div>
          ` : ''}

          ${status.gcCards.length ? (viewMode === 'visual' ? `
            <div class="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-3">
              ${status.gcCards.map(c => {
                const catDef = GC_CATEGORY_DEFS[c.gcCategory] || null;
                const catShort = getGameChangerCategoryLabel(c.gcCategory, { short: true });
                return `
                  <div class="space-y-1">
                    ${renderVisualCardTile(c, { deckKey, catMap, customCats, legalityReport, formatKey, isCmdFormat, commanders, hasExplicitCmd })}
                    ${catDef ? `
                      <div class="px-0.5">
                        <span class="inline-block px-1.5 py-0.2 rounded text-[9px] font-black uppercase tracking-wider border border-[#4E3626]/50"
                          style="background:${catDef.bg};color:${catDef.fg};">${esc(catShort)}</span>
                      </div>
                    ` : ''}
                  </div>
                `;
              }).join('')}
            </div>
          ` : `
            <div class="divide-y divide-[#DCCBAE] max-w-2xl">
              ${status.gcCards.map(c => renderTextCardRow(c, { deckKey, catMap, customCats, legalityReport, formatKey, isCmdFormat, commanders, hasExplicitCmd })).join('')}
            </div>
          `) : `
            <div class="p-3 rounded-xl bg-[#F3ECE0] border border-dashed border-[#4E3626]/45 flex items-center justify-between gap-2 flex-wrap">
              <span class="text-xs font-semibold text-muted">
                ${esc(tr(
                  `Nenhuma Game Changer cadastrada neste deck (${status.counterText}).`,
                  `No Game Changers in this deck yet (${status.counterText}).`
                ))}
              </span>
              <button type="button" data-dl-open-gc-browser="all" data-deck-key="${esc(deckKey)}"
                class="nb-btn nb-btn-yellow px-2.5 py-1 text-[11px]">
                + ${esc(tr('Explorar 59 Game Changers', 'Browse 59 Game Changers'))}
              </button>
            </div>
          `}
        ` : ''}
      </div>
    </section>
  `;
}

function renderNotFoundCardsBanner(deckKey, notFound) {
  const missing = Array.isArray(notFound) ? notFound.filter(Boolean) : [];
  if (!missing.length) return '';
  const warnSvg = '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" style="flex-shrink:0"><path d="M10.29 3.86L1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0z"/><line x1="12" y1="9" x2="12" y2="13"/><line x1="12" y1="17" x2="12.01" y2="17"/></svg>';
  const searchSvg = '<svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" style="flex-shrink:0"><circle cx="11" cy="11" r="8"/><line x1="21" y1="21" x2="16.65" y2="16.65"/></svg>';
  return `
    <section id="dl-not-found-banner" class="nb-card-sm p-3.5 space-y-2.5 border-[#D7653A]">
      <div class="flex items-start justify-between gap-2 flex-wrap">
        <div class="space-y-0.5 min-w-0">
          <div class="flex items-center gap-2 flex-wrap">
            <span class="px-2 py-0.5 rounded-md badge-loss inline-flex items-center gap-1.5 text-xs font-black">
              ${warnSvg}
              <span>${esc(tr(`${missing.length} carta${missing.length > 1 ? 's' : ''} não encontrada${missing.length > 1 ? 's' : ''} no Scryfall`, `${missing.length} card${missing.length > 1 ? 's' : ''} not found on Scryfall`))}</span>
            </span>
          </div>
          <p class="text-[11px] font-semibold text-muted">
            ${esc(tr('Estas linhas continuam na sua decklist, mas não foram reconhecidas e não contam na legalidade. O Bilio nunca remove cartas sozinho — escolha substituir ou remover cada uma:', 'These lines remain in your decklist text, but were not recognized and do not count toward legality. Bilio never deletes cards on its own — choose to replace or remove each one:'))}
          </p>
        </div>
      </div>
      <div class="space-y-1.5">
        ${missing.map(name => `
          <div class="p-2 rounded-lg bg-[#F6DFD7]/55 border border-[#4E3626]/60 flex items-center justify-between gap-2 flex-wrap">
            <span class="text-xs font-black font-mono break-all">${esc(name)}</span>
            <div class="inline-flex items-center gap-1.5 shrink-0 flex-wrap">
              <button type="button" data-dl-replace-notfound="${esc(name)}" data-deck-key="${esc(deckKey)}"
                class="nb-btn nb-btn-yellow px-2.5 py-1 text-[11px] inline-flex items-center gap-1">
                ${searchSvg}
                <span>${esc(tr('Buscar / Substituir', 'Search / Replace'))}</span>
              </button>
              <button type="button" data-dl-remove-notfound="${esc(name)}" data-deck-key="${esc(deckKey)}"
                class="nb-btn px-2.5 py-1 text-[11px] text-[#D7653A]">
                ${esc(tr('Remover linha', 'Remove line'))}
              </button>
            </div>
          </div>
        `).join('')}
      </div>
    </section>
  `;
}

function renderDuplicateVariantsBanner(deckKey, legalityReport) {
  const groups = (legalityReport && Array.isArray(legalityReport.duplicateVariantGroups))
    ? legalityReport.duplicateVariantGroups
    : [];
  if (!groups.length) return '';
  const layersSvg = '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.3" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" style="flex-shrink:0"><polygon points="12 2 2 7 12 12 22 7 12 2"/><polyline points="2 17 12 22 22 17"/><polyline points="2 12 12 17 22 12"/></svg>';
  return `
    <section id="dl-duplicate-variants-banner" class="nb-card-sm p-3.5 space-y-3 border-[#E2A64B]">
      <div class="space-y-0.5">
        <div class="flex items-center gap-2 flex-wrap">
          <span class="px-2 py-0.5 rounded-md badge-pop-yellow inline-flex items-center gap-1.5 text-xs font-black">
            ${layersSvg}
            <span>${esc(tr(`Mesma carta cadastrada com nomes diferentes (${groups.length})`, `Same card listed under different names (${groups.length})`))}</span>
          </span>
        </div>
        <p class="text-[11px] font-semibold text-muted">
          ${esc(tr('O Bilio nunca decide qual edição manter por você. Escolha abaixo a versão que prefere manter no deck (a cópia duplicada será removida):', 'Bilio never picks a printing on your behalf. Choose which version you want to keep below (the duplicate copy will be removed):'))}
        </p>
      </div>
      <div class="space-y-2.5">
        ${groups.map(grp => {
          const allInputNames = grp.variants.map(v => v.inputName);
          return `
            <div class="p-2.5 rounded-xl bg-[#F3ECE0] border border-[#4E3626]/60 space-y-2">
              <div class="flex items-center justify-between gap-2 flex-wrap">
                <div class="text-xs font-black">${esc(grp.canonicalName)} <span class="font-bold text-muted">(${esc(tr(`${grp.totalQty} cópias · limite ${grp.maxAllowed}`, `${grp.totalQty} copies · limit ${grp.maxAllowed}`))})</span></div>
              </div>
              <div class="grid grid-cols-1 sm:grid-cols-2 gap-2">
                ${grp.variants.map(v => {
                  const others = allInputNames.filter(n => n.toLowerCase() !== v.inputName.toLowerCase());
                  const hasFlavor = v.flavorName && v.flavorName.toLowerCase() !== v.name.toLowerCase();
                  const titleText = hasFlavor ? v.flavorName : v.inputName;
                  const setLabel = v.set ? `${v.set.toUpperCase()}${v.collectorNumber ? ` #${v.collectorNumber}` : ''}${v.setName ? ` · ${v.setName}` : ''}` : (v.setName || '');
                  return `
                    <div class="p-2 rounded-lg bg-[#FCF8F0] border border-[#4E3626] flex items-center gap-2.5">
                      ${v.imageSmall
                        ? `<img src="${esc(v.imageSmall)}" alt="${esc(titleText)}" loading="lazy" class="w-11 rounded-md border border-[#4E3626] shrink-0 aspect-[488/680] object-cover bg-[#F3ECE0]" />`
                        : `<div class="w-11 rounded-md border border-[#4E3626] shrink-0 aspect-[488/680] bg-[#F3ECE0]"></div>`}
                      <div class="min-w-0 flex-1 space-y-1">
                        <div class="text-xs font-black leading-tight truncate" title="${esc(titleText)}">${esc(titleText)}</div>
                        ${hasFlavor ? `<div class="text-[10px] font-bold text-muted truncate">${esc(v.name)}</div>` : ''}
                        ${setLabel ? `<div class="text-[10px] font-semibold text-muted truncate">${esc(setLabel)}</div>` : ''}
                        <button type="button"
                          data-dl-keep-variant="${esc(v.inputName)}"
                          data-remove-variants="${esc(JSON.stringify(others))}"
                          data-variant-set="${esc(v.set || '')}"
                          data-variant-num="${esc(v.collectorNumber || '')}"
                          data-variant-zone="${esc(grp.zone || 'main')}"
                          data-deck-key="${esc(deckKey)}"
                          class="nb-btn nb-btn-yellow px-2.5 py-1 text-[11px] mt-0.5">
                          ${esc(tr('Manter esta versão', 'Keep this version'))}
                        </button>
                      </div>
                    </div>
                  `;
                }).join('')}
              </div>
            </div>
          `;
        }).join('')}
      </div>
    </section>
  `;
}

function getCardIssueBadgeHtml(card, legalityReport) {
  const map = legalityReport && legalityReport.cardIssuesMap ? legalityReport.cardIssuesMap : null;
  if (!map) return '';
  const iss = map.get(String(card.name || '').toLowerCase());
  if (!iss || !iss.length) return '';
  const label = iss.length > 1 ? `! ${iss.length}` : `! ${iss[0].label}`;
  const tip = iss.map(x => `<strong>${esc(x.label)}</strong>: ${esc(x.detail)}`).join('<br/>');
  return `<span class="px-1.5 py-0.5 rounded-md badge-loss text-[10px] font-black cursor-help tip-pressable" data-tip="${esc(tip)}" data-tip-fast="1">${esc(label)}</span>`;
}

function getCommanderActionMeta(c, { isCmdFormat, formatKey, commanders, showCmd }) {
  if (!isCmdFormat) return null;
  if (showCmd) {
    return { kind: 'remove', label: tr('Remover de Comandante', 'Remove as Commander') };
  }
  const allowBg = commanders.length === 1 && /choose a background/i.test(String(commanders[0]?.oracleText || ''));
  const allowSig = formatKey === 'oathbreaker' && commanders.length === 1;
  if (!canCardBeCommander(c, formatKey, { allowBackground: allowBg, allowSignatureSpell: allowSig })) {
    return null;
  }
  if (commanders.length === 0) {
    return { kind: 'set', mode: 'replace', label: tr('Definir como Comandante', 'Set as Commander') };
  }
  if (commanders.length === 1) {
    const pair = canPairAsCommanders(commanders[0], c, formatKey);
    if (pair.ok) {
      return { kind: 'set', mode: 'pair', label: tr(`+ 2º Comandante (${pair.label})`, `+ 2nd Commander (${pair.label})`) };
    }
    return { kind: 'set', mode: 'replace', label: tr('Trocar Comandante', 'Replace Commander') };
  }
  return { kind: 'set', mode: 'replace', label: tr('Definir como único Comandante', 'Set as sole Commander') };
}

function renderVisualCardTile(c, { deckKey, catMap, customCats, legalityReport = null, forceCommanderBadge = false, forceCompanionBadge = false, formatKey = 'commander', isCmdFormat = true, commanders = [], hasExplicitCmd = false, zoneKey = 'main' }) {
  const customCat = catMap[c.name.toLowerCase()] || '';
  const customTags = parseCardTagsValue(customCat);
  const ownedMap = getDeckOwnedMap(deckKey);
  const isOwned = Boolean(ownedMap[c.name.toLowerCase()]);
  const ownedMode = Boolean(state.decklistOwnedMode);
  const isAssigning = state.decklistAssignCard === c.name;
  const isMenuOpen = state.decklistMenuCard === c.name;
  const showCmd = forceCommanderBadge || isDeckCommanderCard(c, deckKey, formatKey, hasExplicitCmd);
  const showComp = !showCmd && (forceCompanionBadge || isDeckCompanionCard(c, deckKey));
  const canBeCompanion = !showCmd && zoneKey === 'main' && (showComp || cardHasCompanionAbility(c));
  const cmdAction = zoneKey === 'main' ? getCommanderActionMeta(c, { isCmdFormat, formatKey, commanders, showCmd }) : null;
  const maxCopies = getMaxCopiesForCard(c, formatKey);
  const canAdjustQty = !showCmd && !showComp && (maxCopies > 1 || (Number(c.qty) || 1) > 1);
  const issueBadge = getCardIssueBadgeHtml(c, legalityReport);

  return `
    <div class="space-y-1.5 flex flex-col">
      <div class="relative group">
        <button type="button" data-dl-preview-card="${esc(c.name)}" class="block w-full text-left cursor-pointer bg-transparent border-0 p-0">
          ${c.imageNormal
            ? `<img src="${esc(c.imageNormal)}" alt="${esc(c.name)}" loading="lazy" class="w-full rounded-xl border-2 ${issueBadge ? 'border-[#D7653A]' : 'border-[#4E3626]'} shadow-[2px_2px_0_#4E3626] aspect-[488/680] object-cover bg-[#F3ECE0] transition-transform group-hover:-translate-y-0.5" />`
            : `<div class="w-full rounded-xl border-2 ${issueBadge ? 'border-[#D7653A]' : 'border-[#4E3626]'} bg-[#FCF8F0] aspect-[488/680] p-3 flex flex-col justify-between text-xs"><div class="font-black leading-snug">${esc(c.name)}</div><div class="text-[10px] font-bold text-muted">${esc(c.typeLine || '')}</div></div>`}
        </button>
        <div class="absolute top-1.5 left-1.5 flex items-center gap-1 flex-wrap max-w-[calc(100%-44px)]">
          ${c.qty > 1 ? `<span class="px-1.5 py-0.5 rounded-md bg-[#4E3626] text-[#F1D27A] text-[11px] font-black tabular-nums border border-[#FCF8F0] pointer-events-none">×${c.qty}</span>` : ''}
          ${showCmd ? `<span class="px-1.5 py-0.5 rounded-md badge-pop-yellow text-[10px] font-black pointer-events-none">★ CMD</span>` : ''}
          ${showComp ? `<span class="px-1.5 py-0.5 rounded-md badge-pop-purple text-[10px] font-black pointer-events-none">★ COMPANION</span>` : ''}
          ${issueBadge}
        </div>
        ${renderGcCornerBadge(c)}
        ${c.priceUsd ? `
          <span class="absolute bottom-1.5 right-1.5 z-10 px-1.5 py-0.2 rounded bg-[#161823]/85 text-[#F1D27A] text-[10px] font-black tabular-nums pointer-events-none">$${esc(c.priceUsd)}</span>
        ` : ''}
        ${ownedMode && zoneKey !== 'wishlist' ? `
          <button type="button" data-dl-toggle-owned="${esc(c.name)}" data-deck-key="${esc(deckKey)}"
            class="absolute bottom-1.5 left-1.5 z-20 px-1.5 py-0.5 rounded-md text-[10px] font-black border border-[#4E3626] cursor-pointer shadow-sm ${isOwned ? 'bg-[#C8CF7A] text-[#263117]' : 'bg-[#FCF8F0] text-[#D7653A]'}">
            ${esc(isOwned ? tr('✓ Tenho', '✓ Owned') : tr('+ Comprar', '+ Buy'))}
          </button>
        ` : ''}
        <button type="button" data-dl-card-menu="${esc(c.name)}"
          aria-label="${esc(tr(`Opções e arte de ${c.name}`, `Art & options for ${c.name}`))}"
          data-tip="${esc(tr('Editar carta (Comandante / Mover / Arte / Remover)', 'Edit card (Commander / Move / Art / Remove)'))}"
          class="absolute top-1.5 right-1.5 z-10 w-7 h-6 rounded-lg flex items-center justify-center cursor-pointer transition shadow-sm border ${isMenuOpen ? 'bg-[#F1D27A] text-[#4E3626] border-[#4E3626]' : 'bg-[#161823]/85 text-[#FCF8F0] border-[#FCF8F0]/40 hover:bg-[#53589A]'}">
          ${ddIcon('dots', 14)}
        </button>
        ${isMenuOpen ? `
          <div data-dl-menu-box="1" class="absolute top-9 right-1.5 z-30 w-52 max-w-[calc(100vw-32px)] nb-card-sm p-1.5 space-y-1 shadow-lg">
            ${cmdAction ? (cmdAction.kind === 'remove' ? `
              <button type="button" data-dl-remove-commander="${esc(c.name)}" data-deck-key="${esc(deckKey)}"
                class="w-full px-2 py-1.5 rounded-md text-left text-[11px] font-extrabold inline-flex items-center gap-1.5 hover:bg-[#F6DFD7] cursor-pointer">
                ${crownSvg(12)}
                <span>${esc(cmdAction.label)}</span>
              </button>
            ` : `
              <button type="button" data-dl-set-commander="${esc(c.name)}" data-cmd-mode="${esc(cmdAction.mode)}" data-deck-key="${esc(deckKey)}"
                class="w-full px-2 py-1.5 rounded-md text-left text-[11px] font-extrabold inline-flex items-center gap-1.5 hover:bg-[#F1D27A]/50 cursor-pointer">
                ${crownSvg(12)}
                <span>${esc(cmdAction.label)}</span>
              </button>
            `) : ''}
            ${canBeCompanion ? `
              <button type="button" data-dl-toggle-companion="${esc(c.name)}" data-deck-key="${esc(deckKey)}"
                class="w-full px-2 py-1.5 rounded-md text-left text-[11px] font-extrabold inline-flex items-center gap-1.5 hover:bg-[#F1D27A]/40 cursor-pointer">
                ${companionSvg(12)}
                <span>${esc(showComp ? tr('Remover de Companion', 'Remove as Companion') : tr('Definir como Companion (101ª)', 'Set as Companion (#101)'))}</span>
              </button>
            ` : ''}
            <button type="button" data-dl-open-art="${esc(c.name)}"
              class="w-full px-2 py-1.5 rounded-md text-left text-[11px] font-extrabold inline-flex items-center gap-1.5 hover:bg-[#F1D27A]/40 cursor-pointer">
              ${ddIcon('image', 12)}
              <span>${esc(tr('Trocar arte / edição', 'Change art / edition'))}</span>
            </button>
            <button type="button" data-dl-assign-card="${esc(c.name)}"
              class="w-full px-2 py-1.5 rounded-md text-left text-[11px] font-extrabold inline-flex items-center gap-1.5 hover:bg-[#F1D27A]/40 cursor-pointer">
              ${ddIcon('tag', 12)}
              <span>${esc(tr('Categorizar carta', 'Categorize card'))}</span>
            </button>
            <button type="button" data-dl-preview-card="${esc(c.name)}"
              class="w-full px-2 py-1.5 rounded-md text-left text-[11px] font-extrabold inline-flex items-center gap-1.5 hover:bg-[#F1D27A]/40 cursor-pointer">
              ${ddIcon('eye', 12)}
              <span>${esc(tr('Ampliar carta', 'Zoom card'))}</span>
            </button>
            ${canAdjustQty ? `
              <div class="pt-1 mt-1 border-t border-[#DCCBAE] px-1.5 py-1 space-y-1">
                <div class="text-[10px] font-black uppercase text-muted">${esc(tr('Quantidade no deck', 'Quantity in deck'))}</div>
                <div class="flex items-center gap-1">
                  <button type="button" data-dl-card-qty="${esc(c.name)}" data-input-name="${esc(c.inputName || c.name)}" data-qty-delta="-1" data-card-zone="${esc(zoneKey)}" data-deck-key="${esc(deckKey)}"
                    class="w-6 h-6 rounded border border-[#4E3626] bg-[#F3ECE0] hover:bg-[#F6DFD7] text-xs font-black inline-flex items-center justify-center cursor-pointer">−</button>
                  <input type="number" min="0" max="99" step="1" value="${c.qty}"
                    data-dl-qty-input="${esc(c.name)}" data-input-name="${esc(c.inputName || c.name)}" data-card-zone="${esc(zoneKey)}" data-deck-key="${esc(deckKey)}"
                    class="w-12 h-6 px-1 text-center text-xs font-black tabular-nums bg-[#FCF8F0] border border-[#4E3626] rounded" />
                  <button type="button" data-dl-card-qty="${esc(c.name)}" data-input-name="${esc(c.inputName || c.name)}" data-qty-delta="1" data-card-zone="${esc(zoneKey)}" data-deck-key="${esc(deckKey)}"
                    class="w-6 h-6 rounded border border-[#4E3626] bg-[#F3ECE0] hover:bg-[#C8CF7A] text-xs font-black inline-flex items-center justify-center cursor-pointer">+</button>
                  ${!isCmdFormat ? `
                    <button type="button" data-dl-set-playset="${esc(c.name)}" data-input-name="${esc(c.inputName || c.name)}" data-card-zone="${esc(zoneKey)}" data-deck-key="${esc(deckKey)}"
                      data-tip="${esc(tr('Definir 4 cópias (Playset)', 'Set 4 copies (Playset)'))}"
                      class="px-1.5 h-6 rounded border border-[#4E3626] bg-[#C8CF7A] text-[#263117] text-[10px] font-black inline-flex items-center justify-center cursor-pointer">×4</button>
                  ` : `
                    <button type="button" data-dl-card-qty="${esc(c.name)}" data-input-name="${esc(c.inputName || c.name)}" data-qty-delta="5" data-card-zone="${esc(zoneKey)}" data-deck-key="${esc(deckKey)}"
                      class="px-1.5 h-6 rounded border border-[#4E3626]/70 bg-[#F1D27A] text-[10px] font-black inline-flex items-center justify-center cursor-pointer">+5</button>
                  `}
                </div>
              </div>
            ` : ''}
            ${zoneKey === 'main' ? `
              <div class="pt-1 mt-1 border-t border-[#DCCBAE] space-y-1">
                ${!showCmd && !showComp ? `
                  <button type="button" data-dl-swap-card="${esc(c.inputName || c.name)}" data-deck-key="${esc(deckKey)}"
                    class="w-full px-2 py-1.5 rounded-md text-left text-[11px] font-extrabold inline-flex items-center gap-1.5 hover:bg-[#F1D27A]/40 cursor-pointer">
                    <span>⇄ ${esc(tr('Substituir carta (Swap)', 'Swap card'))}</span>
                  </button>
                  <button type="button" data-dl-move-zone="main" data-to-zone="${isCmdFormat ? 'wishlist' : 'sideboard'}" data-card-name="${esc(c.name)}" data-input-name="${esc(c.inputName || c.name)}" data-deck-key="${esc(deckKey)}"
                    class="w-full px-2 py-1.5 rounded-md text-left text-[11px] font-extrabold inline-flex items-center gap-1.5 hover:bg-[#F1D27A]/40 cursor-pointer">
                    <span>→ ${esc(isCmdFormat ? tr('Mover para Wishlist', 'Move to Wishlist') : tr('Mover para Sideboard', 'Move to Sideboard'))}</span>
                  </button>
                ` : ''}
                <button type="button" data-dl-remove-main="${esc(c.name)}" data-input-name="${esc(c.inputName || c.name)}" data-deck-key="${esc(deckKey)}"
                  class="w-full px-2 py-1.5 rounded-md text-left text-[11px] font-extrabold text-[#D7653A] inline-flex items-center gap-1.5 hover:bg-[#F6DFD7] cursor-pointer">
                  <span>× ${esc(tr('Remover do deck', 'Remove from deck'))}</span>
                </button>
              </div>
            ` : ''}
          </div>
        ` : ''}
      </div>
      <div class="flex items-center justify-between gap-1 px-0.5">
        <div class="min-w-0 flex-1">
          <div class="text-[11px] font-extrabold truncate" title="${esc(c.flavorName || c.name)}${c.flavorName && c.flavorName.toLowerCase() !== c.name.toLowerCase() ? ` (${c.name})` : ''}${c.set ? ` (${c.set.toUpperCase()} #${c.collectorNumber})` : ''}">${esc(c.flavorName || c.name)}</div>
          ${c.flavorName && c.flavorName.toLowerCase() !== c.name.toLowerCase() ? `<div class="text-[9px] font-bold text-muted truncate leading-tight">${esc(c.name)}</div>` : ''}
        </div>
        <div class="inline-flex items-center gap-1 shrink-0">
          ${canAdjustQty ? `
            <button type="button" data-dl-card-qty="${esc(c.name)}" data-input-name="${esc(c.inputName || c.name)}" data-qty-delta="-1" data-card-zone="${esc(zoneKey)}" data-deck-key="${esc(deckKey)}"
              aria-label="${esc(tr('Diminuir quantidade', 'Decrease quantity'))}"
              class="w-5 h-5 rounded text-[11px] font-black border border-[#4E3626] bg-[#FCF8F0] hover:bg-[#F6DFD7] inline-flex items-center justify-center cursor-pointer">−</button>
            <input type="number" min="0" max="99" step="1" value="${c.qty}"
              data-dl-qty-input="${esc(c.name)}" data-input-name="${esc(c.inputName || c.name)}" data-card-zone="${esc(zoneKey)}" data-deck-key="${esc(deckKey)}"
              aria-label="${esc(tr('Editar quantidade', 'Edit quantity'))}"
              class="w-9 h-5 px-0.5 text-center text-[10px] font-black tabular-nums bg-[#FCF8F0] border border-[#4E3626] rounded" />
            <button type="button" data-dl-card-qty="${esc(c.name)}" data-input-name="${esc(c.inputName || c.name)}" data-qty-delta="1" data-card-zone="${esc(zoneKey)}" data-deck-key="${esc(deckKey)}"
              aria-label="${esc(tr('Aumentar quantidade', 'Increase quantity'))}"
              class="w-5 h-5 rounded text-[11px] font-black border border-[#4E3626] bg-[#FCF8F0] hover:bg-[#C8CF7A] inline-flex items-center justify-center cursor-pointer">+</button>
          ` : ''}
          <button type="button" data-dl-assign-card="${esc(c.name)}"
            data-tip="${esc(customTags.length ? customTags.join(', ') : tr('Categorizar / adicionar tags', 'Assign tags to this card'))}"
            class="px-1.5 py-0.2 rounded text-[10px] font-black border border-[#4E3626]/60 shrink-0 cursor-pointer ${customTags.length ? 'badge-pop-purple' : 'bg-[#FCF8F0] text-muted hover:bg-[#F1D27A]'}">
            ${customTags.length ? esc(customTags.length > 1 ? `${customTags[0]} +${customTags.length - 1}` : customTags[0]) : ddIcon('tag', 10)}
          </button>
        </div>
      </div>
      ${isAssigning ? ddRenderCardCategoryPicker(deckKey, c, customCats, customCat) : ''}
    </div>
  `;
}

function renderTextCardRow(c, { deckKey, catMap, customCats, legalityReport = null, forceCommanderBadge = false, forceCompanionBadge = false, formatKey = 'commander', isCmdFormat = true, commanders = [], hasExplicitCmd = false, zoneKey = 'main' }) {
  const customCat = catMap[c.name.toLowerCase()] || '';
  const customTags = parseCardTagsValue(customCat);
  const ownedMap = getDeckOwnedMap(deckKey);
  const isOwned = Boolean(ownedMap[c.name.toLowerCase()]);
  const ownedMode = Boolean(state.decklistOwnedMode);
  const isAssigning = state.decklistAssignCard === c.name;
  const showCmd = forceCommanderBadge || isDeckCommanderCard(c, deckKey, formatKey, hasExplicitCmd);
  const showComp = !showCmd && (forceCompanionBadge || isDeckCompanionCard(c, deckKey));
  const canBeCompanion = !showCmd && zoneKey === 'main' && (showComp || cardHasCompanionAbility(c));
  const cmdAction = zoneKey === 'main' ? getCommanderActionMeta(c, { isCmdFormat, formatKey, commanders, showCmd }) : null;
  const maxCopies = getMaxCopiesForCard(c, formatKey);
  const canAdjustQty = !showCmd && !showComp && (maxCopies > 1 || (Number(c.qty) || 1) > 1);
  const issueBadge = getCardIssueBadgeHtml(c, legalityReport);

  return `
    <div class="py-1.5 space-y-1.5">
      <div class="flex items-center justify-between gap-1.5 text-xs">
        <button type="button" data-dl-preview-card="${esc(c.name)}"
          class="min-w-0 flex-1 text-left inline-flex items-center gap-1.5 group cursor-pointer">
          <span class="font-black text-muted tabular-nums w-4 shrink-0">${c.qty}</span>
          ${showCmd ? `<span class="px-1.5 py-0.2 rounded text-[10px] badge-pop-yellow font-black shrink-0">★ CMD</span>` : ''}
          ${showComp ? `<span class="px-1.5 py-0.2 rounded text-[10px] badge-pop-purple font-black shrink-0">★ 101ª</span>` : ''}
          ${getGameChangerCategory(c) ? `<span class="px-1.5 py-0.2 rounded text-[10px] font-black border border-[#4E3626] shrink-0" style="background:${getGameChangerCategory(c) === 'fast_mana' ? '#D7653A' : '#FCF8F0'};color:${getGameChangerCategory(c) === 'fast_mana' ? '#FCF8F0' : '#7C3AED'};">GC</span>` : ''}
          <span class="font-extrabold truncate group-hover:underline">${esc(c.flavorName || c.name)}${c.flavorName && c.flavorName.toLowerCase() !== c.name.toLowerCase() ? ` <span class="text-[10px] font-semibold text-muted">(${esc(c.name)})</span>` : ''}</span>
        </button>
        <div class="flex items-center gap-1 shrink-0">
          ${issueBadge}
          ${ownedMode && zoneKey !== 'wishlist' ? `
            <button type="button" data-dl-toggle-owned="${esc(c.name)}" data-deck-key="${esc(deckKey)}"
              class="px-1.5 py-0.2 rounded text-[10px] font-black border border-[#4E3626]/60 cursor-pointer ${isOwned ? 'bg-[#C8CF7A] text-[#263117]' : 'bg-[#FCF8F0] text-[#D7653A]'}">
              ${esc(isOwned ? tr('✓ Tenho', '✓ Owned') : tr('Comprar', 'Buy'))}
            </button>
          ` : ''}
          ${c.priceUsd ? `<span class="text-[10px] font-mono font-bold text-muted">$${esc(c.priceUsd)}</span>` : ''}
          ${c.manaCost ? `<span class="text-[10px] font-mono font-bold text-muted">${esc(c.manaCost.replace(/[{}]/g, ''))}</span>` : ''}
          ${canAdjustQty ? `
            <button type="button" data-dl-card-qty="${esc(c.name)}" data-input-name="${esc(c.inputName || c.name)}" data-qty-delta="-1" data-card-zone="${esc(zoneKey)}" data-deck-key="${esc(deckKey)}"
              class="w-5 h-5 rounded text-[11px] font-black border border-[#4E3626]/60 bg-[#F3ECE0] hover:bg-[#F6DFD7] inline-flex items-center justify-center cursor-pointer">−</button>
            <input type="number" min="0" max="99" step="1" value="${c.qty}"
              data-dl-qty-input="${esc(c.name)}" data-input-name="${esc(c.inputName || c.name)}" data-card-zone="${esc(zoneKey)}" data-deck-key="${esc(deckKey)}"
              aria-label="${esc(tr('Editar quantidade', 'Edit quantity'))}"
              class="w-9 h-5 px-0.5 text-center text-[10px] font-black tabular-nums bg-[#FCF8F0] border border-[#4E3626]/70 rounded" />
            <button type="button" data-dl-card-qty="${esc(c.name)}" data-input-name="${esc(c.inputName || c.name)}" data-qty-delta="1" data-card-zone="${esc(zoneKey)}" data-deck-key="${esc(deckKey)}"
              class="w-5 h-5 rounded text-[11px] font-black border border-[#4E3626]/60 bg-[#F3ECE0] hover:bg-[#C8CF7A] inline-flex items-center justify-center cursor-pointer">+</button>
          ` : ''}
          ${cmdAction ? (cmdAction.kind === 'remove' ? `
            <button type="button" data-dl-remove-commander="${esc(c.name)}" data-deck-key="${esc(deckKey)}"
              data-tip="${esc(cmdAction.label)}"
              class="px-1.5 py-0.2 rounded text-[10px] font-black border border-[#4E3626]/50 badge-pop-yellow cursor-pointer">
              ${crownSvg(10)}
            </button>
          ` : `
            <button type="button" data-dl-set-commander="${esc(c.name)}" data-cmd-mode="${esc(cmdAction.mode)}" data-deck-key="${esc(deckKey)}"
              data-tip="${esc(cmdAction.label)}"
              class="px-1.5 py-0.2 rounded text-[10px] font-black border border-[#4E3626]/50 bg-[#F3ECE0] text-muted hover:bg-[#F1D27A] cursor-pointer">
              ${crownSvg(10)}
            </button>
          `) : ''}
          ${canBeCompanion ? `
            <button type="button" data-dl-toggle-companion="${esc(c.name)}" data-deck-key="${esc(deckKey)}"
              data-tip="${esc(showComp ? tr('Remover de Companion', 'Remove as Companion') : tr('Definir como Companion (101ª)', 'Set as Companion (#101)'))}"
              class="px-1.5 py-0.2 rounded text-[10px] font-black border border-[#4E3626]/50 cursor-pointer ${showComp ? 'badge-pop-purple' : 'bg-[#F3ECE0] text-muted hover:bg-[#F1D27A]'}">
              ${companionSvg(10)}
            </button>
          ` : ''}
          <button type="button" data-dl-assign-card="${esc(c.name)}"
            data-tip="${esc(tr('Categorizar esta carta', 'Assign category'))}"
            class="px-1.5 py-0.2 rounded text-[10px] font-black border border-[#4E3626]/50 cursor-pointer ${customCat ? 'badge-pop-purple' : 'bg-[#F3ECE0] text-muted hover:bg-[#F1D27A]'}">
            ${customCat ? esc(customCat) : ddIcon('tag', 10)}
          </button>
          <button type="button" data-dl-open-art="${esc(c.name)}"
            aria-label="${esc(tr(`Trocar arte de ${c.name}`, `Change art for ${c.name}`))}"
            data-tip="${esc(tr('Trocar arte / edição', 'Change art / edition'))}"
            class="px-1 py-0.2 rounded text-[10px] font-black border border-[#4E3626]/50 bg-[#F3ECE0] text-muted hover:bg-[#F1D27A] cursor-pointer">
            ${ddIcon('dots', 11)}
          </button>
          ${zoneKey === 'main' ? `
            <button type="button" data-dl-remove-main="${esc(c.name)}" data-input-name="${esc(c.inputName || c.name)}" data-deck-key="${esc(deckKey)}"
              data-tip="${esc(tr('Remover carta do deck', 'Remove card from deck'))}"
              class="px-1 py-0.2 rounded text-[10px] font-black border border-[#4E3626]/50 bg-[#F3ECE0] text-[#D7653A] hover:bg-[#F6DFD7] cursor-pointer">×</button>
          ` : ''}
        </div>
      </div>
      ${isAssigning ? ddRenderCardCategoryPicker(deckKey, c, customCats, customCat) : ''}
    </div>
  `;
}

function renderCommandZone(commanders, commanderCount, companions, companionCount, { viewMode, deckKey, catMap, customCats, legalityReport, formatKey = 'commander', isCmdFormat = true, allMainCards = [], hasExplicitCmd = false }) {
  const hasCmd = Array.isArray(commanders) && commanders.length > 0;
  const hasComp = Array.isArray(companions) && companions.length > 0;

  if (!hasCmd && !hasComp) {
    if (!isCmdFormat) return '';
    const eligibleInDeck = allMainCards.filter(c => !c.isWishlist && !c.isSideboard && canCardBeCommander(c, formatKey)).slice(0, 12);
    return `
      <section id="dl-commander-zone" class="nb-folder">
        <div class="nb-folder-tab" style="background:#E2A64B"></div>
        <div class="nb-folder-body p-4 space-y-2.5">
          <div class="flex items-center justify-between gap-2 flex-wrap">
            <div class="flex items-center gap-2">
              <span class="w-7 h-7 rounded-lg bg-[#F1D27A] text-[#4E3626] border-[1.5px] border-[#4E3626] inline-flex items-center justify-center shrink-0">
                ${crownSvg(14)}
              </span>
              <div>
                <h3 class="text-sm font-black uppercase tracking-wide">${esc(tr('Zona de Comando · Escolha o Comandante', 'Command Zone · Pick Your Commander'))}</h3>
                <p class="text-[11px] font-semibold text-muted">${esc(tr('Nenhum comandante marcado na lista. Selecione abaixo uma carta elegível do seu deck ou busque no Scryfall.', 'No commander set in this list. Pick an eligible commander from your deck below or search Scryfall.'))}</p>
              </div>
            </div>
            <button type="button" data-dl-template-search="is:commander" data-deck-key="${esc(deckKey)}"
              class="nb-btn nb-btn-yellow px-3 py-1.5 text-xs">
              ${esc(tr('Buscar comandante no Scryfall', 'Search commander on Scryfall'))}
            </button>
          </div>
          ${eligibleInDeck.length ? `
            <div class="pt-2 border-t border-[#DCCBAE] space-y-1.5">
              <div class="text-[10px] font-black uppercase tracking-wider text-muted">${esc(tr('Comandantes legais encontrados na sua lista:', 'Legal commanders found in your deck:'))}</div>
              <div class="flex items-center gap-1.5 flex-wrap">
                ${eligibleInDeck.map(c => `
                  <button type="button" data-dl-set-commander="${esc(c.name)}" data-cmd-mode="replace" data-deck-key="${esc(deckKey)}"
                    class="nb-pill px-2.5 py-1 text-xs inline-flex items-center gap-1">
                    ${crownSvg(11)}<span>${esc(c.name)}</span>
                  </button>
                `).join('')}
              </div>
            </div>
          ` : ''}
        </div>
      </section>
    `;
  }

  const isPartner = commanders.length > 1;
  const heading = hasCmd && hasComp
    ? (isPartner ? tr('Comandantes (Partner) & Companion', 'Commanders (Partner) & Companion') : tr('Comandante & Companion', 'Commander & Companion'))
    : (hasCmd
      ? (isPartner ? tr('Comandantes (Partner)', 'Commanders (Partner)') : tr('Comandante', 'Commander'))
      : tr('Companion (Carta 101)', 'Companion (Card #101)'));

  const subtitle = hasComp
    ? tr('Zona de Comando · Comandante + Companion (carta 101 fora do grimório)', 'Command Zone · Commander + Companion (101st card outside library)')
    : tr('Zona de Comando · separado do restante da decklist', 'Command Zone · separated from the rest of the decklist');

  return `
    <section id="dl-commander-zone" class="nb-folder">
      <div class="nb-folder-tab" style="background:#F1D27A"></div>
      <div class="nb-folder-body p-4 space-y-3">
        <div class="flex items-center justify-between gap-2 flex-wrap pb-2 border-b-2 border-[#DCCBAE]">
          <div class="flex items-center gap-2">
            <span class="w-7 h-7 rounded-lg bg-[#F1D27A] text-[#4E3626] border-[1.5px] border-[#4E3626] inline-flex items-center justify-center shrink-0">
              ${crownSvg(14)}
            </span>
            <div>
              <div class="flex items-center gap-1.5 flex-wrap">
                <h3 class="text-sm font-black uppercase tracking-wide">${esc(heading)}</h3>
                ${hasCmd ? `<span class="px-2 py-0.2 rounded-md text-[11px] badge-pop-yellow tabular-nums">${commanderCount} CMD</span>` : ''}
                ${hasComp ? `<span class="px-2 py-0.2 rounded-md text-[11px] badge-pop-purple tabular-nums">+${companionCount} ${esc(tr('Companion (101ª)', 'Companion (#101)'))}</span>` : ''}
              </div>
              <p class="text-[11px] font-semibold text-muted">${esc(subtitle)}</p>
            </div>
          </div>
          ${isCmdFormat ? `
            <button type="button" data-dl-template-search="is:commander" data-deck-key="${esc(deckKey)}"
              class="nb-btn px-2.5 py-1 text-[11px]">
              ${esc(tr('Trocar / Buscar Cmd', 'Change / Find Cmd'))}
            </button>
          ` : ''}
        </div>

        ${viewMode === 'visual' ? `
          <div class="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-3">
            ${commanders.map(c => renderVisualCardTile(c, { deckKey, catMap, customCats, legalityReport, forceCommanderBadge: true, formatKey, isCmdFormat, commanders, hasExplicitCmd })).join('')}
            ${companions.map(c => renderVisualCardTile(c, { deckKey, catMap, customCats, legalityReport, forceCompanionBadge: true, formatKey, isCmdFormat, commanders, hasExplicitCmd })).join('')}
          </div>
        ` : `
          <div class="divide-y divide-[#DCCBAE] max-w-2xl">
            ${commanders.map(c => renderTextCardRow(c, { deckKey, catMap, customCats, legalityReport, forceCommanderBadge: true, formatKey, isCmdFormat, commanders, hasExplicitCmd })).join('')}
            ${companions.map(c => renderTextCardRow(c, { deckKey, catMap, customCats, legalityReport, forceCompanionBadge: true, formatKey, isCmdFormat, commanders, hasExplicitCmd })).join('')}
          </div>
        `}
      </div>
    </section>
  `;
}

function renderExtraZoneSection({ zoneKey, id, tabColor, title, subtitle, countBadge, inputId, btnId, placeholder, addLabel, cards, viewMode, deckKey, catMap, customCats, legalityReport, allowPromote = false }) {
  const emptyText = zoneKey === 'sideboard'
    ? tr('Nenhuma carta no Sideboard ainda. Adicione acima ou cole sob "Sideboard" na decklist.', 'No Sideboard cards yet. Add above or paste under "Sideboard" in your decklist.')
    : tr('Nenhuma carta na Wishlist ainda. Registre aqui ideias de upgrades e futuras trocas sem alterar as 100 cartas.', 'No Wishlist cards yet. Track future upgrade ideas here without altering your 100-card deck.');

  return `
    <section id="${esc(id)}" class="nb-folder">
      <div class="nb-folder-tab" style="background:${tabColor}"></div>
      <div class="nb-folder-body p-4 space-y-3">
        <div class="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 pb-2 border-b-2 border-[#DCCBAE]">
          <div>
            <div class="flex items-center gap-2 flex-wrap">
              <h3 class="text-sm font-black uppercase tracking-wide">${esc(title)}</h3>
              <span class="px-2 py-0.2 rounded-md text-[11px] badge-pop-yellow tabular-nums">${esc(countBadge)}</span>
            </div>
            <p class="text-[11px] font-semibold text-muted">${esc(subtitle)}</p>
          </div>
          <div class="flex items-center gap-1.5 flex-wrap">
            <input id="${esc(inputId)}" type="text" maxlength="80"
              placeholder="${esc(placeholder)}"
              class="px-2.5 py-1.5 text-xs w-full sm:w-60 min-w-0" />
            <button type="button" id="${esc(btnId)}" data-deck-key="${esc(deckKey)}"
              class="nb-btn nb-btn-yellow px-3 py-1.5 text-xs shrink-0">
              ${esc(addLabel)}
            </button>
          </div>
        </div>

        ${cards.length ? (viewMode === 'visual' ? `
          <div class="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-3">
            ${cards.map(c => `
              <div class="space-y-1">
                ${renderVisualCardTile(c, { deckKey, catMap, customCats, legalityReport: zoneKey === 'sideboard' ? legalityReport : null, zoneKey, formatKey: state.format || 'commander', isCmdFormat: Boolean(getActiveFormat()?.cmdFormat) })}
                <div class="flex items-center justify-between gap-1 px-0.5">
                  ${allowPromote ? `
                    <button type="button" data-dl-promote-wishlist="${esc(c.name)}" data-deck-key="${esc(deckKey)}"
                      class="px-1.5 py-0.5 rounded text-[10px] font-black badge-win cursor-pointer hover:opacity-85">
                      ${esc(tr('→ Deck', '→ Deck'))}
                    </button>
                  ` : '<span class="px-1.5 py-0.2 rounded text-[10px] font-black badge-neutral">SB</span>'}
                  <button type="button" data-dl-remove-zone="${esc(zoneKey)}" data-card-name="${esc(c.name)}" data-deck-key="${esc(deckKey)}"
                    class="px-1.5 py-0.5 rounded text-[10px] font-black badge-loss cursor-pointer hover:opacity-85">
                    ${esc(tr('Remover ×', 'Remove ×'))}
                  </button>
                </div>
              </div>
            `).join('')}
          </div>
        ` : `
          <div class="divide-y divide-[#DCCBAE] max-w-2xl">
            ${cards.map(c => `
              <div class="py-1.5 flex items-center justify-between gap-2 text-xs">
                <button type="button" data-dl-preview-card="${esc(c.name)}"
                  class="min-w-0 flex-1 text-left inline-flex items-center gap-1.5 group cursor-pointer">
                  <span class="font-black text-muted tabular-nums w-4 shrink-0">${c.qty}</span>
                  ${zoneKey === 'sideboard' ? `<span class="px-1 py-0.2 rounded text-[10px] badge-neutral font-black shrink-0">SB</span>` : ''}
                  <span class="font-extrabold truncate group-hover:underline">${esc(c.name)}</span>
                </button>
                <div class="flex items-center gap-1.5 shrink-0">
                  ${zoneKey === 'sideboard' ? getCardIssueBadgeHtml(c, legalityReport) : ''}
                  ${allowPromote ? `
                    <button type="button" data-dl-promote-wishlist="${esc(c.name)}" data-deck-key="${esc(deckKey)}"
                      class="px-1.5 py-0.5 rounded text-[10px] font-black badge-win cursor-pointer hover:opacity-85">
                      ${esc(tr('→ Deck', '→ Deck'))}
                    </button>
                  ` : ''}
                  <button type="button" data-dl-remove-zone="${esc(zoneKey)}" data-card-name="${esc(c.name)}" data-deck-key="${esc(deckKey)}"
                    class="px-1.5 py-0.5 rounded text-[10px] font-black badge-loss cursor-pointer hover:opacity-85">×</button>
                </div>
              </div>
            `).join('')}
          </div>
        `) : `
          <p class="text-xs font-semibold text-muted py-1">${esc(emptyText)}</p>
        `}
      </div>
    </section>
  `;
}

export function ddRenderDecklistTab(deckKey) {
  const savedTxt = getSavedDecklistText(deckKey);
  const hasSaved = Boolean(savedTxt && savedTxt.trim());
  const cache = getDeckCardsCacheEntry(deckKey);
  const showEditor = !hasSaved || state.showDeckXrayAnalyzer;
  const viewMode = state.decklistViewMode || 'visual';
  const groupBy = state.decklistGroupBy || 'type';
  const { map: catMap, list: customCats } = getDeckCardCategories(deckKey);
  const parsedCount = hasSaved ? parseDecklistText(savedTxt).reduce((a, b) => a + b.qty, 0) : 0;

  const editorBox = showEditor ? `
    <div class="nb-folder">
      <div class="nb-folder-tab" style="background:#E2A64B"></div>
      <div class="nb-folder-body p-4 space-y-3">
        <div class="flex items-start justify-between gap-2 flex-wrap">
          <div>
            <h3 class="text-sm font-black">${esc(hasSaved ? tr('Editar Decklist deste Deck', 'Edit This Deck’s Decklist') : tr('Adicionar Decklist (Moxfield, Archidekt, LigaMagic ou .txt)', 'Add Decklist (Moxfield, Archidekt, or .txt)'))}</h3>
            <p class="text-xs font-semibold text-muted mt-0.5">
              ${esc(tr('Cole uma única vez — suporta seções Commander, Companion (carta 101) e Deck, com imagens oficiais do Scryfall e verificação de legalidade.', 'Paste once — supports Commander, Companion (#101), and Deck sections, with official Scryfall images and legality checking.'))}
            </p>
          </div>
          ${hasSaved ? `<button type="button" data-deck-toggle-analyzer="${esc(deckKey)}" class="nb-btn px-2.5 py-1 text-xs">${esc(tr('Recolher', 'Collapse'))}</button>` : ''}
        </div>
        <textarea id="deck-xray-decklist-input" rows="8"
          placeholder="${esc(tr('Commander\n1 Nome do Comandante\n\nCompanion\n1 Kaheera, the Orphanguard\n\nDeck\n1 Sol Ring\n1 Arcane Signet\n...', 'Commander\n1 Commander Name\n\nCompanion\n1 Kaheera, the Orphanguard\n\nDeck\n1 Sol Ring\n1 Arcane Signet\n...'))}"
          class="w-full p-3 text-xs font-mono bg-[#FCF8F0] leading-relaxed">${esc((state.deckXrayDecklistDraftDeck === deckKey ? state.deckXrayDecklistDraft : '') || savedTxt || '')}</textarea>
        ${state.deckXrayError ? `
          <div class="p-2.5 rounded-lg bg-[#F6DFD7] border border-[#4E3626] text-xs font-extrabold text-[#4E3626]">${esc(state.deckXrayError)}</div>
        ` : ''}
        <div class="flex items-center justify-between gap-2 flex-wrap">
          <span class="text-[11px] font-semibold text-muted">${esc(tr('Imagens carregam direto do Scryfall (grátis e leve).', 'Images stream directly from Scryfall (free & lightweight).'))}</span>
          <div class="flex items-center gap-2">
            ${hasSaved ? `<button type="button" data-deck-toggle-analyzer="${esc(deckKey)}" class="nb-btn px-3 py-1.5 text-xs">${esc(tr('Cancelar', 'Cancel'))}</button>` : ''}
            <button type="button" id="btn-deck-xray-run-analysis" data-deck-key="${esc(deckKey)}" ${state.deckXrayAnalyzing ? 'disabled' : ''}
              class="nb-btn nb-btn-yellow px-4 py-1.5 text-xs">
              ${esc(state.deckXrayAnalyzing ? tr('Carregando cartas do Scryfall...', 'Loading cards from Scryfall...') : tr('Salvar Decklist & Carregar Imagens →', 'Save Decklist & Load Images →'))}
            </button>
          </div>
        </div>
      </div>
    </div>
  ` : '';

  if (!hasSaved) {
    const activeFmt = getActiveFormat();
    const isCmdFormat = Boolean(activeFmt && activeFmt.cmdFormat);
    const formatKey = state.format || 'commander';
    const cmdInfo = isCmdFormat ? getDeckCommanderInfo(deckKey) : null;
    const previewCmds = isCmdFormat ? getCommanderPreviewCards(deckKey) : [];
    const previewLoading = isCmdFormat ? isCommanderPreviewLoading(deckKey) : false;
    return `
      <div class="space-y-4">
        ${renderDeckGuideHintBanner()}
        ${isCmdFormat
          ? ddRenderTemplateBlueprintBar(deckKey, previewCmds, null, { commanders: previewCmds, formatKey, isEmptyDeck: true, cmdInfo, previewLoading })
          : ddRenderConstructed60BlueprintBar(deckKey, [], null, { formatKey })}
        ${ddRenderDeckBuilderPanel(deckKey, previewCmds, null, { isCmdFormat, formatKey, commanders: previewCmds })}
        ${editorBox}
      </div>
    `;
  }

  const activeFmt = getActiveFormat();
  const isCmdFormat = Boolean(activeFmt && activeFmt.cmdFormat);
  const formatKey = state.format || 'commander';
  const effectiveGroupBy = (groupBy === 'template' && !isCmdFormat) ? 'type' : groupBy;
  const isLoading = Boolean(cache && cache.loading);
  const cards = (cache && Array.isArray(cache.cards)) ? cache.cards : [];
  const hasExplicitCmdAll = cards.some(c => !c.isWishlist && !c.isSideboard && Boolean(c.isCommander));
  const legalityReport = cards.length
    ? evaluateDeckLegality(cards, {
        deckKey,
        formatKey,
        isCommanderFn: c => isDeckCommanderCard(c, deckKey, formatKey, hasExplicitCmdAll)
      })
    : null;
  const activeFilterCount = countActiveDecklistFilters(state.decklistFilters);
  const hasAnyFilter = activeFilterCount > 0 || Boolean(String(state.decklistSearch || '').trim());
  const part = cards.length
    ? partitionDeckCardsForDisplay(cards, { groupBy: effectiveGroupBy, deckKey, formatKey, search: state.decklistSearch, filters: state.decklistFilters, legalityReport, isCmdFormat })
    : { hasExplicitCmd: false, commanders: [], commanderCount: 0, companions: [], companionCount: 0, groups: [], mainCount: 0, sideboard: [], sideboardCount: 0, wishlist: [], wishlistCount: 0, shownCount: 0 };
  const { hasExplicitCmd, commanders, commanderCount, companions, companionCount, groups, mainCount, sideboard, sideboardCount, wishlist, wishlistCount, shownCount } = part;
  const totalLoaded = cards.reduce((acc, c) => acc + (Number(c.qty) || 1), 0);
  const hasCommandZone = commanderCount > 0 || companionCount > 0;
  const savedThreshold = getDeckOperationalThreshold(deckKey);
  const templateBp = (isCmdFormat && effectiveGroupBy === 'template' && cards.length)
    ? getCommanderTemplateBlueprint(cards, { thresholdOverride: savedThreshold !== null ? savedThreshold : state.deckBuilderThreshold, commanders, deckKey, formatKey })
    : null;
  const templateSlotMap = templateBp ? Object.fromEntries(templateBp.slots.map(s => [s.key, s])) : {};

  return `
    <div class="space-y-4">
      ${editorBox}

      <!-- Clean 1-Row Decklist Controls Bar (Progressive Disclosure) -->
      <div class="nb-card-sm p-3.5 space-y-2.5">
        <div class="flex flex-col lg:flex-row lg:items-center justify-between gap-2.5">
          <div class="flex items-center gap-1.5 flex-wrap min-w-0">
            <button type="button" data-dl-toggle-builder="1"
              class="nb-btn ${state.deckBuilderOpen ? 'nb-btn-black' : 'nb-btn-yellow'} px-3 py-1.5 text-xs shrink-0">
              ${esc(state.deckBuilderOpen ? tr('Fechar busca', 'Close search') : tr('+ Adicionar cartas', '+ Add cards'))}
            </button>
            <input id="dl-card-search" type="search" value="${esc(state.decklistSearch || '')}"
              placeholder="${esc(tr('Buscar na lista (ou t:vampire mv<=2)...', 'Search in deck (or t:vampire mv<=2)...'))}"
              class="px-2.5 py-1.5 text-xs flex-1 min-w-[150px] sm:flex-initial sm:w-56" />
          </div>

          <div class="flex items-center gap-1.5 flex-wrap relative">
            <select id="dl-group-select" aria-label="${esc(tr('Agrupar cartas por', 'Group cards by'))}"
              class="px-2.5 py-1.5 text-xs font-extrabold rounded-lg bg-[#F3ECE0] border-[1.5px] border-[#4E3626] cursor-pointer">
              ${isCmdFormat ? `<option value="template" ${effectiveGroupBy === 'template' ? 'selected' : ''}>${esc(tr('Agrupar: Bancada', 'Group: Blueprint'))}</option>` : ''}
              <option value="type" ${effectiveGroupBy === 'type' ? 'selected' : ''}>${esc(tr('Agrupar: Tipo', 'Group: Type'))}</option>
              <option value="role" ${effectiveGroupBy === 'role' ? 'selected' : ''}>${esc(tr('Agrupar: Função', 'Group: Role'))}</option>
              <option value="custom" ${effectiveGroupBy === 'custom' ? 'selected' : ''}>${esc(tr('Agrupar: Categorias', 'Group: Categories'))}${customCats.length ? ` (${customCats.length})` : ''}</option>
            </select>

            <div class="inline-flex items-center gap-0.5">
              <button type="button" data-dl-view="visual" data-tip="${esc(tr('Ver imagens das cartas', 'Visual card grid'))}"
                class="nb-pill px-2.5 py-1.5 text-xs inline-flex items-center gap-1 ${viewMode === 'visual' ? 'nb-pill-active' : ''}">
                ${ddIcon('grid', 13)}
                <span class="hidden sm:inline">${esc(tr('Imagens', 'Images'))}</span>
              </button>
              <button type="button" data-dl-view="text" data-tip="${esc(tr('Ver em formato de lista', 'Compact text list'))}"
                class="nb-pill px-2.5 py-1.5 text-xs inline-flex items-center gap-1 ${viewMode === 'text' ? 'nb-pill-active' : ''}">
                ${ddIcon('list', 13)}
                <span class="hidden sm:inline">${esc(tr('Texto', 'Text'))}</span>
              </button>
            </div>

            <button type="button" id="btn-dl-toggle-filters"
              aria-expanded="${state.decklistFiltersOpen ? 'true' : 'false'}"
              class="nb-btn px-2.5 py-1.5 text-xs inline-flex items-center gap-1.5 ${(state.decklistFiltersOpen || activeFilterCount > 0) ? 'nb-btn-yellow' : ''}">
              <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.3" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polygon points="22 3 2 3 10 12.46 10 19 14 21 14 12.46 22 3"/></svg>
              <span>${esc(tr('Filtros', 'Filters'))}</span>
              ${activeFilterCount > 0 ? `<span class="px-1.5 py-0.2 rounded-full text-[10px] font-black bg-[#4E3626] text-[#F1D27A] tabular-nums">${activeFilterCount}</span>` : ''}
            </button>

            ${(() => {
              const hist = getDeckUndoRedoCounts(deckKey);
              if (hist.undo === 0 && hist.redo === 0) return '';
              return `
                <button type="button" data-dl-undo-step="${esc(deckKey)}" ${hist.undo === 0 ? 'disabled' : ''}
                  data-tip="${esc(tr(`Desfazer (${hist.undo}) · Ctrl+Z`, `Undo (${hist.undo}) · Ctrl+Z`))}"
                  class="nb-btn px-2 py-1.5 text-xs ${hist.undo === 0 ? 'opacity-40' : ''}">↶</button>
                <button type="button" data-dl-redo-step="${esc(deckKey)}" ${hist.redo === 0 ? 'disabled' : ''}
                  data-tip="${esc(tr(`Refazer (${hist.redo}) · Ctrl+Y`, `Redo (${hist.redo}) · Ctrl+Y`))}"
                  class="nb-btn px-2 py-1.5 text-xs ${hist.redo === 0 ? 'opacity-40' : ''}">↷</button>
              `;
            })()}

            <div class="relative" data-dl-tools-menu-box="1">
              <button type="button" data-toggle-dl-tools-menu="1"
                aria-expanded="${state.decklistToolsMenuOpen ? 'true' : 'false'}"
                class="nb-btn ${state.decklistToolsMenuOpen ? 'nb-btn-black' : ''} px-2.5 py-1.5 text-xs inline-flex items-center gap-1">
                <span>${esc(tr('Ferramentas', 'Tools'))}</span>
                <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="1.3"/><circle cx="19" cy="12" r="1.3"/><circle cx="5" cy="12" r="1.3"/></svg>
              </button>
              ${state.decklistToolsMenuOpen ? `
                <div class="absolute right-0 top-full mt-1.5 z-40 w-60 rounded-xl bg-[#FCF8F0] border-2 border-[#4E3626] shadow-[4px_4px_0_#4E3626] p-2 space-y-1">
                  <div class="px-2 py-0.5 text-[10px] font-black uppercase tracking-wider text-muted">${esc(tr('Coleção & Compras', 'Collection & Buying'))}</div>
                  <button type="button" data-dl-toggle-owned-mode="1"
                    class="w-full text-left px-2.5 py-1.5 rounded-lg hover:bg-[#F1D27A]/60 text-xs font-extrabold flex items-center justify-between gap-2 cursor-pointer">
                    <span>${esc(state.decklistOwnedMode ? tr('Desativar Checklist Tenho/Comprar', 'Exit Owned Checklist') : tr('Checklist Tenho / Comprar', 'Owned / Buy Checklist'))}</span>
                    ${state.decklistOwnedMode ? '<span class="text-[10px] badge-win px-1.5 rounded">ON</span>' : ''}
                  </button>
                  <button type="button" data-dl-export-shopping="${esc(deckKey)}"
                    class="w-full text-left px-2.5 py-1.5 rounded-lg hover:bg-[#F1D27A]/60 text-xs font-extrabold cursor-pointer">
                    ${esc(tr('Exportar Lista de Compras (.txt)', 'Export Shopping List (.txt)'))}
                  </button>
                  <div class="px-2 pt-1.5 pb-0.5 border-t border-[#DCCBAE] text-[10px] font-black uppercase tracking-wider text-muted">${esc(tr('Playtest & Notas', 'Playtest & Notes'))}</div>
                  <button type="button" data-dl-open-sample-hand="${esc(deckKey)}"
                    class="w-full text-left px-2.5 py-1.5 rounded-lg hover:bg-[#F1D27A]/60 text-xs font-extrabold cursor-pointer">
                    ${esc(tr('Testar Mão Inicial (Mulligan)', 'Test Opening Hand (Mulligan)'))}
                  </button>
                  <button type="button" data-dl-toggle-primer="1"
                    class="w-full text-left px-2.5 py-1.5 rounded-lg hover:bg-[#F1D27A]/60 text-xs font-extrabold cursor-pointer">
                    ${esc(tr('Primer & Notas do Deck', 'Deck Primer & Notes'))}
                  </button>
                  <button type="button" data-dl-toggle-changelog="1"
                    class="w-full text-left px-2.5 py-1.5 rounded-lg hover:bg-[#F1D27A]/60 text-xs font-extrabold cursor-pointer">
                    ${esc(tr('Histórico de Alterações', 'Deck Changelog'))}
                  </button>
                  <div class="px-2 pt-1.5 pb-0.5 border-t border-[#DCCBAE] text-[10px] font-black uppercase tracking-wider text-muted">${esc(tr('Decklist', 'Decklist'))}</div>
                  <button type="button" data-deck-toggle-analyzer="${esc(deckKey)}"
                    class="w-full text-left px-2.5 py-1.5 rounded-lg hover:bg-[#F1D27A]/60 text-xs font-extrabold cursor-pointer">
                    ${esc(state.showDeckXrayAnalyzer ? tr('Fechar editor de texto', 'Close text editor') : tr('Editar lista em texto', 'Edit decklist text'))}
                  </button>
                  <button type="button" data-dl-reload="${esc(deckKey)}" ${isLoading ? 'disabled' : ''}
                    class="w-full text-left px-2.5 py-1.5 rounded-lg hover:bg-[#F1D27A]/60 text-xs font-extrabold cursor-pointer">
                    ${esc(tr('Recarregar imagens do Scryfall', 'Reload Scryfall images'))}
                  </button>
                </div>
              ` : ''}
            </div>
          </div>
        </div>

        ${ddRenderDeckPriceAndOwnedBar(deckKey, cards)}

        ${ddRenderDecklistFiltersBar(deckKey, cards, legalityReport)}

        <!-- Custom Category Creator Bar (visible in Custom mode) -->
        ${effectiveGroupBy === 'custom' ? `
          <div class="pt-2.5 border-t border-[#DCCBAE] space-y-2">
            <div class="flex items-center justify-between gap-2 flex-wrap">
              <div class="flex items-center gap-1.5 flex-wrap">
                <input id="dl-new-cat-input" type="text" maxlength="32"
                  placeholder="${esc(tr('Criar categoria (ex.: Combo, Proteção, Vampiros)...', 'New category (e.g. Combo, Protection, Synergy)...'))}"
                  class="px-2.5 py-1.5 text-xs w-full sm:w-64 min-w-0" />
                <button type="button" id="btn-dl-add-cat" data-deck-key="${esc(deckKey)}" class="nb-btn nb-btn-yellow px-3 py-1.5 text-xs">
                  ${esc(tr('+ Criar categoria', '+ Add category'))}
                </button>
              </div>
              <span class="text-[11px] font-semibold text-muted">${esc(tr('Clique na etiqueta de qualquer carta abaixo para movê-la.', 'Click the tag button on any card below to move it.'))}</span>
            </div>
            ${customCats.length ? `
              <div class="flex items-center gap-1.5 flex-wrap">
                ${customCats.map(cat => `
                  <span class="inline-flex items-center gap-1 px-2 py-0.5 rounded-md badge-pop-purple text-[11px]">
                    <span>${esc(cat)}</span>
                    <button type="button" data-dl-del-cat="${esc(cat)}" data-deck-key="${esc(deckKey)}"
                      aria-label="${esc(tr(`Remover categoria ${cat}`, `Remove category ${cat}`))}"
                      class="font-black hover:opacity-70 cursor-pointer ml-0.5">×</button>
                  </span>
                `).join('')}
              </div>
            ` : ''}
          </div>
        ` : ''}
      </div>

      ${state.deckBuilderOpen ? ddRenderDeckBuilderPanel(deckKey, cards, legalityReport, { isCmdFormat, formatKey, commanders }) : ''}

      ${!isLoading && !(cache && cache.error) ? ddRenderDeckLegalityBanner(legalityReport) : ''}

      ${!isLoading && !(cache && cache.error) ? renderDuplicateVariantsBanner(deckKey, legalityReport) : ''}

      ${!isLoading && !(cache && cache.error) ? renderNotFoundCardsBanner(deckKey, cache && cache.notFound) : ''}

      ${!isLoading && !(cache && cache.error) && templateBp ? ddRenderTemplateBlueprintBar(deckKey, cards, legalityReport, { commanders, formatKey }) : ''}
      ${!isLoading && !(cache && cache.error) && !isCmdFormat ? ddRenderConstructed60BlueprintBar(deckKey, cards, legalityReport, { formatKey }) : ''}

      ${isLoading ? `
        <div class="nb-card p-8 text-center">
          ${renderBilioSpinner({
            size: 'lg',
            label: tr(`Carregando ${parsedCount} cartas e imagens oficiais do Scryfall...`, `Loading ${parsedCount} cards & official Scryfall images...`),
            sublabel: tr('A primeira carga leva alguns segundos e fica em cache na sessão.', 'First load takes a few seconds and stays cached in memory.')
          })}
        </div>
      ` : (cache && cache.error ? `
        <div class="nb-card p-6 text-center space-y-3">
          <div class="text-sm font-black text-[#D7653A]">${esc(cache.error)}</div>
          <button type="button" data-dl-reload="${esc(deckKey)}" class="nb-btn nb-btn-yellow px-4 py-1.5 text-xs">${esc(tr('Tentar novamente', 'Retry'))}</button>
        </div>
      ` : (shownCount > 0 ? `
        <div class="text-xs font-bold text-muted flex items-center justify-between gap-2 flex-wrap px-1">
          <span>${esc(tr(
            hasCommandZone
              ? `Exibindo ${shownCount} de ${totalLoaded} cartas (${commanderCount} comandante${commanderCount !== 1 ? 's' : ''}${companionCount > 0 ? ` + ${companionCount} companion` : ''} + ${mainCount} no deck)`
              : `Exibindo ${shownCount} de ${totalLoaded} cartas em ${groups.length} grupo(s)`,
            hasCommandZone
              ? `Showing ${shownCount} of ${totalLoaded} cards (${commanderCount} commander${commanderCount !== 1 ? 's' : ''}${companionCount > 0 ? ` + ${companionCount} companion` : ''} + ${mainCount} in deck)`
              : `Showing ${shownCount} of ${totalLoaded} cards across ${groups.length} group(s)`
          ))}${(cache && Array.isArray(cache.notFound) && cache.notFound.length) ? ` · <strong class="text-[#D7653A]">${esc(tr(`${cache.notFound.length} não encontrada${cache.notFound.length > 1 ? 's' : ''}`, `${cache.notFound.length} not found`))}</strong>` : ''}</span>
          <span>${esc(tr('Use ⋯ em qualquer carta para definir comandante, mover ou editar', 'Use ⋯ on any card to set commander, move, or edit'))}</span>
        </div>

        ${renderCommandZone(commanders, commanderCount, companions, companionCount, { viewMode, deckKey, catMap, customCats, legalityReport, formatKey, isCmdFormat, allMainCards: cards, hasExplicitCmd })}

        ${renderGameChangersSection(cards, { deckKey, viewMode, catMap, customCats, legalityReport, formatKey, isCmdFormat, commanders, hasExplicitCmd })}

        ${groups.length ? `
          ${hasCommandZone ? `
            <div class="flex items-center gap-2 pt-1">
              <span class="text-xs font-black uppercase tracking-wider text-muted">
                ${esc(tr(`Restante do Deck (${mainCount})`, `Main Deck (${mainCount})`))}
              </span>
              <div class="flex-1 border-t-2 border-[#DCCBAE]"></div>
            </div>
          ` : ''}

          ${viewMode === 'visual' ? `
            <!-- VISUAL SCRYFALL GALLERY -->
            <div id="dl-main-deck-cards" class="space-y-5">
              ${groups.map(g => {
                const tSlot = templateSlotMap[g.key] || null;
                return `
                  <section class="space-y-2.5">
                    <div class="flex items-center justify-between gap-2 pb-1.5 border-b-2 border-[#DCCBAE] flex-wrap">
                      <div class="flex items-center gap-2">
                        <h3 class="text-sm font-black">${esc(g.label)}</h3>
                        <span class="px-2 py-0.2 rounded-md text-[11px] badge-pop-yellow tabular-nums">${tSlot ? `${g.count}/${tSlot.target}` : g.count}</span>
                      </div>
                      ${tSlot && tSlot.scryfallHint ? `
                        <button type="button" data-dl-template-search="${esc(tSlot.scryfallHint)}" data-deck-key="${esc(deckKey)}"
                          class="nb-btn px-2 py-0.5 text-[11px]">
                          + ${esc(tr(`Buscar ${tSlot.label}`, `Find ${tSlot.label}`))}
                        </button>
                      ` : ''}
                    </div>
                    ${g.cards.length ? `
                      <div class="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-3">
                        ${g.cards.map(c => renderVisualCardTile(c, { deckKey, catMap, customCats, legalityReport, formatKey, isCmdFormat, commanders, hasExplicitCmd })).join('')}
                      </div>
                    ` : `
                      <div class="p-3 rounded-xl bg-[#F3ECE0] border border-dashed border-[#4E3626]/40 text-xs font-semibold text-muted">
                        ${esc(tr('Nenhuma carta neste pacote ainda. Clique em "+ Buscar" acima para preencher.', 'No cards in this package yet. Click "+ Find" above to fill it.'))}
                      </div>
                    `}
                  </section>
                `;
              }).join('')}
            </div>
          ` : `
            <!-- COMPACT TEXT MODE (Moxfield-style multi-column cards) -->
            <div id="dl-main-deck-cards" class="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4 items-start">
              ${groups.map(g => {
                const tSlot = templateSlotMap[g.key] || null;
                return `
                  <section class="nb-folder">
                    <div class="nb-folder-tab" style="background:#53589A"></div>
                    <div class="nb-folder-body p-3.5 space-y-2">
                      <div class="flex items-center justify-between gap-2 pb-1.5 border-b-2 border-[#DCCBAE]">
                        <h3 class="text-xs font-black uppercase tracking-wide">${esc(g.label)}</h3>
                        <div class="inline-flex items-center gap-1.5">
                          <span class="px-1.5 py-0.2 rounded text-[11px] badge-pop-yellow tabular-nums">${tSlot ? `${g.count}/${tSlot.target}` : g.count}</span>
                          ${tSlot && tSlot.scryfallHint ? `
                            <button type="button" data-dl-template-search="${esc(tSlot.scryfallHint)}" data-deck-key="${esc(deckKey)}"
                              class="px-1.5 py-0.2 rounded text-[10px] font-black border border-[#4E3626] bg-[#FCF8F0] hover:bg-[#F1D27A] cursor-pointer">+</button>
                          ` : ''}
                        </div>
                      </div>
                      <div class="divide-y divide-[#DCCBAE]">
                        ${g.cards.length
                          ? g.cards.map(c => renderTextCardRow(c, { deckKey, catMap, customCats, legalityReport, formatKey, isCmdFormat, commanders, hasExplicitCmd })).join('')
                          : `<div class="py-2 text-[11px] font-semibold text-muted">${esc(tr('Pacote vazio — clique em + para buscar.', 'Empty package — click + to search.'))}</div>`}
                      </div>
                    </div>
                  </section>
                `;
              }).join('')}
            </div>
          `}
        ` : ''}
      ` : `
        <div class="nb-card p-6 text-center space-y-2.5">
          <div class="text-sm font-black">${esc(tr('Nenhuma carta corresponde aos filtros selecionados', 'No cards match your selected filters'))}</div>
          <p class="text-xs font-semibold text-muted">${esc(tr('Tente remover um critério ou limpar todos os filtros para ver o deck completo.', 'Try removing a criterion or clearing all filters to view the full deck.'))}</p>
          ${hasAnyFilter ? `<button type="button" data-dl-clear-filters="1" class="nb-btn nb-btn-yellow px-3.5 py-1.5 text-xs">${esc(tr('Limpar filtros', 'Clear filters'))}</button>` : ''}
        </div>
      `))}

      ${!isLoading && !(cache && cache.error) && cards.length ? (isCmdFormat ? renderExtraZoneSection({
        zoneKey: 'wishlist',
        id: 'dl-wishlist-section',
        tabColor: '#53589A',
        title: tr('Wishlist · Futuras Mudanças', 'Wishlist · Future Upgrades'),
        subtitle: tr('Cartas planejadas ou em teste — não contam nas 100 cartas nem na legalidade do deck.', 'Planned or testing cards — excluded from the 100-card count and legality check.'),
        countBadge: `${wishlistCount}`,
        inputId: 'dl-wishlist-input',
        btnId: 'btn-dl-add-wishlist',
        placeholder: tr('Ex.: Rhystic Study ou 1 Smothering Tithe', 'e.g. Rhystic Study or 1 Smothering Tithe'),
        addLabel: tr('+ Wishlist', '+ Wishlist'),
        cards: wishlist,
        viewMode,
        deckKey,
        catMap,
        customCats,
        legalityReport,
        allowPromote: true
      }) : `
        ${renderExtraZoneSection({
          zoneKey: 'sideboard',
          id: 'dl-sideboard-section',
          tabColor: '#CBE0E6',
          title: 'Sideboard',
          subtitle: tr('Reserva de até 15 cartas — validada junto com o deck principal (limite de 4 cópias somadas).', 'Up to 15 sideboard cards — validated together with the main deck (combined 4-copy limit).'),
          countBadge: `${sideboardCount} / 15`,
          inputId: 'dl-sideboard-input',
          btnId: 'btn-dl-add-sideboard',
          placeholder: tr('Ex.: 2 Negate ou 3 Rest in Peace', 'e.g. 2 Negate or 3 Rest in Peace'),
          addLabel: tr('+ Sideboard', '+ Sideboard'),
          cards: sideboard,
          viewMode,
          deckKey,
          catMap,
          customCats,
          legalityReport,
          allowPromote: false
        })}
        ${wishlist.length ? renderExtraZoneSection({
          zoneKey: 'wishlist',
          id: 'dl-wishlist-section',
          tabColor: '#53589A',
          title: tr('Wishlist · Futuras Mudanças', 'Wishlist · Future Upgrades'),
          subtitle: tr('Cartas planejadas ou em teste — fora do deck e do Sideboard.', 'Planned or testing cards — outside Main Deck and Sideboard.'),
          countBadge: `${wishlistCount}`,
          inputId: 'dl-wishlist-input',
          btnId: 'btn-dl-add-wishlist',
          placeholder: tr('Ex.: 1 Thoughtseize', 'e.g. 1 Thoughtseize'),
          addLabel: tr('+ Wishlist', '+ Wishlist'),
          cards: wishlist,
          viewMode,
          deckKey,
          catMap,
          customCats,
          legalityReport,
          allowPromote: true
        }) : ''}
      `) : ''}

      ${!isLoading && cards.length ? ddRenderSampleHandWidget(deckKey, cards) : ''}
      ${ddRenderPrimerAndChangelogSection(deckKey)}

      ${ddRenderCardPreviewModal(deckKey, cards)}
      ${ddRenderArtPickerModal(deckKey, cards)}
    </div>
  `;
}
