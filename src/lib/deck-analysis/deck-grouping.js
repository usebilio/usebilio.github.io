import { tr } from '../../services/i18n.service.js';
import { classifyCardRoles } from './card-classifier.js';
import { getDeckCardCategories } from '../../services/decklist-storage.service.js';

function daScryfallTypeGroupKey(card) {
  if (card.isCommander) return 'commander';
  const tl = String(card.typeLine || '').toLowerCase();
  if (/\bland\b/.test(tl)) return 'land';
  if (/\bcreature\b/.test(tl)) return 'creature';
  if (/\bplaneswalker\b/.test(tl)) return 'planeswalker';
  if (/\binstant\b/.test(tl)) return 'instant';
  if (/\bsorcery\b/.test(tl)) return 'sorcery';
  if (/\bartifact\b/.test(tl)) return 'artifact';
  if (/\benchantment\b/.test(tl)) return 'enchantment';
  if (/\bbattle\b/.test(tl)) return 'battle';
  return 'other';
}

function daPrimaryRoleGroupKey(card) {
  if (card.isCommander) return 'commander';
  const m = card.meta || classifyCardRoles(card);
  if (m.isLand) return 'land';
  if (m.roles.includes('tutor')) return 'tutor';
  if (m.roles.includes('ramp')) return 'ramp';
  if (m.roles.includes('draw')) return 'draw';
  if (m.roles.includes('interaction')) return 'interaction';
  if (m.isFinisher) return 'finisher';
  return 'theme';
}

export function groupDeckCardsForDisplay(cards, { groupBy = 'type', deckKey = '', search = '' } = {}) {
  const q = String(search || '').trim().toLowerCase();
  const filtered = (Array.isArray(cards) ? cards : []).filter(c => {
    if (!q) return true;
    return String(c.name || '').toLowerCase().includes(q)
      || String(c.typeLine || '').toLowerCase().includes(q)
      || String(c.oracleText || '').toLowerCase().includes(q);
  });

  const typeOrder = [
    ['commander', tr('Comandante', 'Commander')],
    ['creature', tr('Criaturas', 'Creatures')],
    ['planeswalker', 'Planeswalkers'],
    ['instant', tr('Mágicas Instantâneas', 'Instants')],
    ['sorcery', tr('Feitiços', 'Sorceries')],
    ['artifact', tr('Artefatos', 'Artifacts')],
    ['enchantment', tr('Encantamentos', 'Enchantments')],
    ['battle', tr('Batalhas', 'Battles')],
    ['land', tr('Terrenos', 'Lands')],
    ['other', tr('Outros', 'Other')]
  ];
  const roleOrder = [
    ['commander', tr('Comandante', 'Commander')],
    ['ramp', tr('Ramp (Aceleração)', 'Ramp')],
    ['draw', tr('Card Draw (Compras)', 'Card Draw')],
    ['interaction', tr('Interação & Remoção', 'Interaction & Removal')],
    ['tutor', tr('Tutores', 'Tutors')],
    ['finisher', tr('Finalizadores', 'Finishers')],
    ['theme', tr('Sinergia & Tema', 'Theme & Synergy')],
    ['land', tr('Terrenos', 'Lands')]
  ];

  const buckets = new Map();
  const pushTo = (key, label, card) => {
    if (!buckets.has(key)) buckets.set(key, { key, label, count: 0, cards: [] });
    const b = buckets.get(key);
    b.cards.push(card);
    b.count += Number(card.qty) || 1;
  };

  if (groupBy === 'custom') {
    const { map, list } = getDeckCardCategories(deckKey);
    for (const c of filtered) {
      if (c.isCommander) {
        pushTo('__commander__', tr('Comandante', 'Commander'), c);
        continue;
      }
      const customCat = map[String(c.name || '').toLowerCase()];
      if (customCat) {
        pushTo(`custom:${customCat}`, customCat, c);
      } else {
        const tk = daScryfallTypeGroupKey(c);
        const lbl = (typeOrder.find(x => x[0] === tk) || [tk, tk])[1];
        pushTo(`auto:${tk}`, `${lbl} (${tr('Auto', 'Auto')})`, c);
      }
    }
    const ordered = [];
    if (buckets.has('__commander__')) ordered.push(buckets.get('__commander__'));
    for (const cat of list) {
      const k = `custom:${cat}`;
      if (buckets.has(k)) ordered.push(buckets.get(k));
    }
    for (const [tk] of typeOrder) {
      const k = `auto:${tk}`;
      if (buckets.has(k)) ordered.push(buckets.get(k));
    }
    ordered.forEach(g => g.cards.sort((a, b) => (a.cmc - b.cmc) || a.name.localeCompare(b.name)));
    return ordered;
  }

  const orderSpec = groupBy === 'role' ? roleOrder : typeOrder;
  const labelMap = Object.fromEntries(orderSpec);
  for (const c of filtered) {
    const k = groupBy === 'role' ? daPrimaryRoleGroupKey(c) : daScryfallTypeGroupKey(c);
    pushTo(k, labelMap[k] || k, c);
  }
  const ordered = orderSpec
    .filter(([k]) => buckets.has(k))
    .map(([k]) => buckets.get(k));
  ordered.forEach(g => g.cards.sort((a, b) => (a.cmc - b.cmc) || a.name.localeCompare(b.name)));
  return ordered;
}

