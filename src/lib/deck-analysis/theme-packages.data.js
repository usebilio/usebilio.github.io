// ============================================================================
// Commander Theme Packages (8×8 Blueprint) & Landbase Shortcuts
// Curated Scryfall queries + Commander synergy suggestion engine (zero backend).
// ============================================================================

export const THEME_PACKAGE_CATALOG = [
  { id: 'legends', labelPt: 'Legends Matter', labelEn: 'Legends Matter', query: 't:legendary -t:land', hints: ['legendary', 'historic', 'jodah', 'sisay', 'esika', 'dihada', 'shanid', 'ratadrabik'] },
  { id: 'anthems', labelPt: 'Anthems / Buffs', labelEn: 'Anthems', query: 'otag:anthem', hints: ['creatures you control get +', 'other creatures you control', 'jodah', 'jetmir', 'edgar', 'winota', 'najeela'] },
  { id: 'tokens', labelPt: 'Tokens', labelEn: 'Tokens', query: 'otag:token-generator', hints: ['create a', 'token', 'populate', 'convoke', 'jetmir', 'chatterfang', 'adrix', 'caesar', 'krenko', 'brudiclad'] },
  { id: 'spellslinger', labelPt: 'Spellslinger', labelEn: 'Spellslinger', query: 'otag:spellslinger or (t:instant or t:sorcery) o:"draw"', hints: ['instant or sorcery', 'magecraft', 'prowess', 'storm', 'zada', 'veyran', 'kykar', 'kalamax', 'niv-mizzet', 'vivi'] },
  { id: 'cantrips', labelPt: 'Cantrips / Buffs', labelEn: 'Cantrips', query: '(t:instant or t:sorcery) mv<=2 o:"draw a card"', hints: ['targets only', 'zada', 'feather', 'orvar', 'veyran', 'shu yun', 'elsha'] },
  { id: 'aristocrats', labelPt: 'Aristocrats', labelEn: 'Aristocrats', query: 'otag:aristocrats or otag:death-trigger', hints: ['whenever a creature dies', 'whenever another creature dies', 'sacrifice', 'teysa', 'yawgmoth', 'sephiroth', 'dina', 'caesar'] },
  { id: 'sacrifice', labelPt: 'Sacrifice', labelEn: 'Sacrifice', query: 'otag:sacrifice-outlet', hints: ['sacrifice a', 'sacrifice another', 'korvold', 'prossh', 'meren', 'ashnod', 'mayhem'] },
  { id: 'voltron', labelPt: 'Voltron / Equip', labelEn: 'Voltron', query: '(t:equipment or t:aura) -t:land', hints: ['equipped', 'enchanted', 'aura', 'equipment', 'double strike', 'hexproof', 'sram', 'light-paws', 'issin', 'rafiq'] },
  { id: 'counters', labelPt: 'Marcadores +1/+1', labelEn: '+1/+1 Counters', query: 'otag:counters-matter', hints: ['+1/+1 counter', 'proliferate', 'modified', 'atraxa', 'shalai', 'marchesa', 'animar', 'lae\'zel', 'hakbal'] },
  { id: 'lifegain', labelPt: 'Ganho de Vida', labelEn: 'Lifegain', query: 'otag:lifegain-payoff', hints: ['gain life', 'gained life', 'food', 'dina', 'oloro', 'lathiel', 'sam, loyal', 'frodo', 'bilbo', 'amalia'] },
  { id: 'food', labelPt: 'Food & Clues', labelEn: 'Food & Clues', query: 'o:"food token" or o:"clue token"', hints: ['food', 'clue', 'halfling', 'sam, loyal', 'frodo', 'gyome', 'asmo', 'brenard'] },
  { id: 'artifacts', labelPt: 'Artefatos', labelEn: 'Artifacts', query: 'otag:artifact-synergy or t:artifact -otag:mana-rock', hints: ['artifact', 'affinity', 'treasure', 'improvise', 'urza', 'breya', 'jhoira', 'osgir', 'shorikai', 'bello'] },
  { id: 'enchantments', labelPt: 'Encantamentos', labelEn: 'Enchantments', query: 'otag:enchantress or t:enchantment', hints: ['enchantment', 'constellation', 'aura', 'sythis', 'tuvasa', 'estrid', 'zur', 'anikkthea', 'bello'] },
  { id: 'graveyard', labelPt: 'Cemitério / Reanimate', labelEn: 'Graveyard', query: 'otag:reanimate or otag:self-mill', hints: ['graveyard', 'mill', 'delve', 'flashback', 'unearth', 'meren', 'muldrotha', 'sidisi', 'karador', 'auntie'] },
  { id: 'blink', labelPt: 'Blink / ETB', labelEn: 'Blink / Flicker', query: 'otag:flicker or o:"enters the battlefield"', hints: ['exile target', 'return it to the battlefield', 'enters', 'brago', 'roon', 'yorion', 'emiel', 'preston', 'aminatou'] },
  { id: 'landfall', labelPt: 'Landfall', labelEn: 'Landfall', query: 'o:landfall or o:"whenever a land you control enters"', hints: ['landfall', 'land enters', 'play an additional land', 'omnath', 'tatyova', 'aesi', 'gishath', 'azusa', 'necrobloom'] },
  { id: 'cheat', labelPt: 'Cheat / Big Spells', labelEn: 'Cheat / Cascade', query: 'o:cascade or o:"without paying its mana cost" or otag:cheat-into-play', hints: ['without paying its mana cost', 'cascade', 'discover', 'jodah', 'maelstrom', 'yuriko', 'kaalia', 'imoti'] },
  { id: 'burn', labelPt: 'Burn / Dano Direto', labelEn: 'Burn / Group Slug', query: 'otag:burn or o:"deals damage to each opponent"', hints: ['deals damage to each', 'noncombat damage', 'ojer axonil', 'torbran', 'ashling', 'purphoros', 'solphim', 'nekusar'] },
  { id: 'goblins', labelPt: 'Goblins', labelEn: 'Goblins', query: 't:goblin or otag:typal-goblin', hints: ['goblin', 'krenko', 'zada', 'muxus', 'wort', 'pashalik'] },
  { id: 'vampires', labelPt: 'Vampiros', labelEn: 'Vampires', query: 't:vampire or otag:typal-vampire', hints: ['vampire', 'edgar markov', 'strefan', 'elenda', 'evelyn', 'carmen'] },
  { id: 'elves', labelPt: 'Elfos', labelEn: 'Elves', query: 't:elf or otag:typal-elf', hints: ['elf', 'lathril', 'marwyn', 'ezuri', 'vojas', 'galadriel'] },
  { id: 'zombies', labelPt: 'Zumbis', labelEn: 'Zombies', query: 't:zombie or otag:typal-zombie', hints: ['zombie', 'wilhelt', 'scarab god', 'varina', 'ghoulcaller', 'gisa'] },
  { id: 'dragons', labelPt: 'Dragões', labelEn: 'Dragons', query: 't:dragon or otag:typal-dragon', hints: ['dragon', 'ur-dragon', 'miirym', 'tiama', 'rivaz', 'scourge'] },
  { id: 'humans', labelPt: 'Humanos', labelEn: 'Humans', query: 't:human or otag:typal-human', hints: ['human', 'eowyn', 'éowyn', 'kyler', 'katilda', 'jodah', 'caesar', 'winota'] },
  { id: 'wizards', labelPt: 'Magos (Wizards)', labelEn: 'Wizards', query: 't:wizard or otag:typal-wizard', hints: ['wizard', 'inalla', 'azami', 'kess', 'jodah', 'adeliz', 'vivi'] },
  { id: 'elementals', labelPt: 'Elementais', labelEn: 'Elementals', query: 't:elemental or otag:typal-elemental', hints: ['elemental', 'ashling', 'omnath', 'horde of notions', 'yarok', 'animar'] }
];

export const LANDBASE_SHORTCUTS = [
  { key: 'untapped', labelPt: 'Untapped', labelEn: 'Untapped', query: 't:land is:untapped -t:basic' },
  { key: 'conditional', labelPt: 'Condicionais', labelEn: 'Conditional', query: 't:land (otag:cycle-shockland or otag:cycle-checkland or otag:cycle-bondland or otag:cycle-slowland or otag:cycle-painland or otag:cycle-pathway)' },
  { key: 'fetchable', labelPt: 'Fetchables', labelEn: 'Fetchables', query: 't:land (t:plains or t:island or t:swamp or t:mountain or t:forest) -t:basic' },
  { key: 'mdfc', labelPt: 'MDFCs', labelEn: 'MDFCs', query: 't:land is:mdfc' },
  { key: 'utility', labelPt: 'Utilidade', labelEn: 'Utility', query: 't:land -t:basic otag:utility-land' }
];

export const UTILITY_PACKAGE_QUERIES = {
  ramp: 'otag:ramp',
  draw: 'otag:draw',
  interaction: '(otag:removal or otag:counterspell or otag:board-wipe)',
  lands: 't:land -t:basic'
};

/**
 * Returns theme suggestions ranked by relevance to the deck's commander(s).
 */
export function getCommanderThemeSuggestions(commanders = [], limit = 12) {
  const hay = (Array.isArray(commanders) ? commanders : [])
    .map(c => `${c.name || ''} ${c.typeLine || ''} ${c.oracleText || ''}`)
    .join(' ')
    .toLowerCase();

  const scored = THEME_PACKAGE_CATALOG.map((item, idx) => {
    let score = 0;
    for (const h of item.hints) {
      if (hay && hay.includes(h.toLowerCase())) score += h.length >= 6 ? 3 : 2;
    }
    return { item, score, idx };
  });

  scored.sort((a, b) => (b.score - a.score) || (a.idx - b.idx));
  return scored.slice(0, limit).map(x => ({ ...x.item, matched: x.score > 0 }));
}
