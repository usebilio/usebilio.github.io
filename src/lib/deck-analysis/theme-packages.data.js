// ============================================================================
// Commander Theme Packages (8×8 Blueprint) & Dynamic Commander Theme Engine
// - Extracts ANY creature subtype/tribe from commander typeLine & oracleText
//   (all 250+ MTG tribes: Goblins, Warriors, Soldiers, Halflings, Spirits, etc.)
// - Analyzes ~40 Commander mechanics from commander oracleText & keywords
// - Shows ONLY relevant commander-driven suggestions (+ expandable full catalog)
// - Auto-matches existing decklist cards locally for built-in, dynamic & custom
// ============================================================================

export const THEME_PACKAGE_CATALOG = [
  // Core Mechanics & Synergies
  { id: 'tokens', labelPt: 'Tokens', labelEn: 'Tokens', query: 'otag:repeatable-token-generator or o:"create a" o:"token" or o:"tokens you control"', hints: ['create a', 'create x', 'create two', 'create that many', 'creature token', 'tokens you control', 'populate', 'convoke', 'myriad', 'mobilize', 'offspring', 'squad', 'krenko', 'caesar', 'jetmir', 'chatterfang', 'adrix', 'brudiclad'] },
  { id: 'sacrifice', labelPt: 'Sacrifice', labelEn: 'Sacrifice', query: 'otag:sacrifice-outlet', hints: ['sacrifice a', 'sacrifice another', 'you may sacrifice', 'when you sacrifice', 'whenever you sacrifice', 'korvold', 'prossh', 'meren', 'caesar', 'ashnod', 'yawgmoth'] },
  { id: 'aristocrats', labelPt: 'Aristocrats', labelEn: 'Aristocrats', query: 'otag:aristocrats or otag:death-trigger', hints: ['whenever a creature dies', 'whenever another creature dies', 'whenever a creature you control dies', 'loses 1 life and you gain', 'teysa', 'sephiroth', 'dina', 'caesar', 'elenda'] },
  { id: 'anthems', labelPt: 'Anthems / Buffs', labelEn: 'Anthems', query: 'otag:anthem', hints: ['creatures you control get +', 'other creatures you control', 'attacking creatures you control get +', 'jodah', 'jetmir', 'edgar', 'winota', 'najeela'] },
  { id: 'legends', labelPt: 'Legends Matter', labelEn: 'Legends Matter', query: 't:legendary -t:land', hints: ['legendary creature', 'legendary spell', 'legendary permanent', 'historic', 'jodah', 'sisay', 'esika', 'dihada', 'shanid', 'ratadrabik'], requireOracleHint: true },
  { id: 'spellslinger', labelPt: 'Spellslinger', labelEn: 'Spellslinger', query: 'otag:spellslinger or (t:instant or t:sorcery) o:"draw"', hints: ['instant or sorcery', 'magecraft', 'prowess', 'storm', 'whenever you cast an instant', 'whenever you cast a sorcery', 'whenever you cast a noncreature', 'zada', 'veyran', 'kykar', 'kalamax', 'niv-mizzet', 'vivi'] },
  { id: 'cantrips', labelPt: 'Cantrips / Buffs', labelEn: 'Cantrips', query: '(t:instant or t:sorcery) mv<=2 o:"draw a card"', hints: ['targets only', 'copy that spell', 'zada', 'feather', 'orvar', 'veyran', 'shu yun', 'elsha'] },
  { id: 'voltron', labelPt: 'Voltron / Equip', labelEn: 'Voltron', query: '(t:equipment or t:aura) -t:land', hints: ['equipped', 'enchanted', 'aura', 'equipment', 'double strike', 'for each aura', 'for each equipment', 'sram', 'light-paws', 'rafiq', 'arden'] },
  { id: 'counters', labelPt: 'Marcadores +1/+1', labelEn: '+1/+1 Counters', query: 'otag:counters-matter', hints: ['+1/+1 counter', 'proliferate', 'modified', 'adapt', 'evolve', 'mentor', 'backup', 'explore', 'atraxa', 'shalai', 'marchesa', 'animar', 'hakbal'] },
  { id: 'lifegain', labelPt: 'Ganho de Vida', labelEn: 'Lifegain', query: 'otag:lifegain-matters or o:"whenever you gain life" or o:"you gain" o:"life"', hints: ['gain life', 'gained life', 'lifelink', 'extort', 'dina', 'oloro', 'lathiel', 'sam, loyal', 'frodo', 'bilbo', 'amalia'] },
  { id: 'food', labelPt: 'Food & Clues', labelEn: 'Food & Clues', query: 'o:"food token" or o:"clue token"', hints: ['food token', 'a food', 'clue token', 'investigate', 'forage', 'sam, loyal', 'frodo', 'gyome', 'asmo', 'brenard'] },
  { id: 'treasures', labelPt: 'Tesouros', labelEn: 'Treasures', query: 'o:"treasure token" or otag:treasure', hints: ['treasure token', 'a treasure', 'treasures you control', 'prosper', 'magda', 'korvold', 'vazi', 'juri'] },
  { id: 'artifacts', labelPt: 'Artefatos', labelEn: 'Artifacts', query: 'otag:artifact-synergy or t:artifact -otag:mana-rock', hints: ['artifact', 'affinity for artifacts', 'metalcraft', 'improvise', 'urza', 'breya', 'jhoira', 'osgir', 'shorikai', 'bello'] },
  { id: 'enchantments', labelPt: 'Encantamentos', labelEn: 'Enchantments', query: 'otag:enchantress or t:enchantment', hints: ['enchantment', 'constellation', 'sythis', 'tuvasa', 'estrid', 'zur', 'anikkthea', 'bello'] },
  { id: 'graveyard', labelPt: 'Cemitério / Reanimate', labelEn: 'Graveyard', query: 'otag:reanimate or otag:self-mill', hints: ['graveyard', 'mill', 'delve', 'flashback', 'unearth', 'escape', 'dredge', 'descend', 'meren', 'muldrotha', 'sidisi', 'karador'] },
  { id: 'blink', labelPt: 'Blink / ETB', labelEn: 'Blink / Flicker', query: 'otag:flicker or o:"enters the battlefield"', hints: ['exile target', 'exile any number', 'return them to the battlefield', 'return it to the battlefield', 'enters the battlefield', 'brago', 'roon', 'yorion', 'emiel', 'preston', 'aminatou'] },
  { id: 'landfall', labelPt: 'Landfall', labelEn: 'Landfall', query: 'o:landfall or o:"whenever a land you control enters"', hints: ['landfall', 'whenever a land', 'play an additional land', 'omnath', 'tatyova', 'aesi', 'azusa', 'necrobloom'] },
  { id: 'cheat', labelPt: 'Cheat / Big Spells', labelEn: 'Cheat / Cascade', query: 'o:cascade or o:"without paying its mana cost" or otag:cheat-into-play', hints: ['without paying its mana cost', 'without paying their mana cost', 'cascade', 'discover', 'jodah', 'maelstrom', 'yuriko', 'kaalia', 'imoti'] },
  { id: 'burn', labelPt: 'Burn / Dano Direto', labelEn: 'Burn / Group Slug', query: 'otag:burn or o:"deals damage to each opponent"', hints: ['deals damage to each', 'deals damage equal to', 'noncombat damage', 'ojer axonil', 'torbran', 'ashling', 'purphoros', 'solphim', 'nekusar'] },
  { id: 'untap', labelPt: 'Untap / Habilidades {T}', labelEn: 'Untap & Tap Synergies', query: 'o:"untap target" or o:"untap all" or otag:untapper', hints: ['{t}:', 'untap target', 'untap all', 'untap another', 'krenko', 'selvala', 'marwyn', 'kiora', 'derevi', 'emry'] },
  { id: 'extra_combat', labelPt: 'Ataques & Combate Extra', labelEn: 'Attack Triggers & Combats', query: 'otag:extra-combat or o:"whenever" o:"attacks"', hints: ['whenever you attack', 'whenever a creature you control attacks', 'additional combat phase', 'exalted', 'battalion', 'isshin', 'caesar', 'aurelia', 'winota', 'karlach'] },
  { id: 'discard', labelPt: 'Descarte / Madness', labelEn: 'Discard & Wheels', query: 'o:"whenever you discard" or o:madness or o:cycling or otag:wheel', hints: ['discard a card', 'whenever you discard', 'madness', 'cycling', 'connive', 'wheel', 'anje', 'rielle', 'oskar', 'nekusar'] },
  { id: 'mill', labelPt: 'Mill / Triturar', labelEn: 'Mill', query: 'o:"mill" or otag:mill', hints: ['mills ', 'mill ', 'into their graveyard', 'bruvac', 'phenax', 'captain n\'ghathrod', 'mothman'] },
  { id: 'clones', labelPt: 'Clones & Cópias', labelEn: 'Clones & Copy', query: 'o:"token that\'s a copy" or otag:clone', hints: ['token that\'s a copy', 'enters as a copy', 'become a copy', 'sakashima', 'orvar', 'miirym', 'adrix', 'brudiclad'] },
  { id: 'exile_cast', labelPt: 'Exílio / Impulse', labelEn: 'Cast from Exile', query: 'o:"from exile" or o:"exile the top" or o:cascade or o:discover', hints: ['from exile', 'exile the top', 'foretell', 'plot', 'adventure', 'prosper', 'faldorn', 'rocco, street', 'pia nalaar'] },
  { id: 'goad', labelPt: 'Goad / Política', labelEn: 'Goad & Politics', query: 'o:goad or o:monarch', hints: ['goad', 'monarch', 'initiative', 'vote', 'kardur', 'nelly borca', 'marisi', 'queen marchesa'] },
  { id: 'superfriends', labelPt: 'Planeswalkers', labelEn: 'Superfriends', query: 't:planeswalker or o:proliferate', hints: ['planeswalker', 'loyalty', 'atraxa', 'carth', 'commodore guff', 'dihada'] },
  { id: 'infect', labelPt: 'Infect / Veneno', labelEn: 'Infect & Poison', query: 'o:infect or o:toxic or o:"poison counter"', hints: ['infect', 'toxic', 'poison counter', 'corrupted', 'skithiryx', 'ixhel', 'vishgraz', 'fynn'] },
  { id: 'x_spells', labelPt: 'Mágicas X', labelEn: 'X Spells', query: 'm:x or o:"with {x}"', hints: ['{x}', 'zaxara', 'magus lucea kane', 'hinata', 'rosheen'] },
  { id: 'big_power', labelPt: 'Poder / Stompy', labelEn: 'Power Matters / Stompy', query: 'o:"power 4 or greater" or o:"greatest power" or o:fight', hints: ['power 4 or greater', 'greatest power', 'equal to its power', 'ferocious', 'goreclaw', 'ghalta', 'henzie', 'xenagos'] },
  { id: 'toughness', labelPt: 'Resistência / Defensores', labelEn: 'Toughness Matters', query: 'o:"toughness rather than" or kw:defender', hints: ['toughness rather than', 'defender', 'arcades', 'doran', 'plagon', 'felothar'] },
  { id: 'vehicles', labelPt: 'Veículos & Montarias', labelEn: 'Vehicles & Mounts', query: 't:vehicle or t:mount or o:crew or o:saddle', hints: ['vehicle', 'crew', 'saddle', 'mount', 'greasefang', 'shorikai', 'kotori', 'depala'] },
  { id: 'sagas', labelPt: 'Sagas', labelEn: 'Sagas', query: 't:saga or o:"lore counter"', hints: ['saga', 'lore counter', 'tom bombadil', 'narci', 'sigurd'] },
  { id: 'flying', labelPt: 'Voadores (Flying)', labelEn: 'Flying', query: 'kw:flying or o:"creatures with flying"', hints: ['creatures with flying', 'creature with flying', 'flying', 'kangee', 'errant and giada', 'brago', 'iniaz'], requireStrongFlying: true },
  { id: 'deathtouch', labelPt: 'Toque Mortífero', labelEn: 'Deathtouch', query: 'kw:deathtouch or o:deathtouch', hints: ['deathtouch', 'fynn', 'kelsien', 'glissa', 'zagras'] },
  { id: 'stax', labelPt: 'Controle / Tax (Stax)', labelEn: 'Tax & Hatebears', query: 'otag:hatebear or o:"cost {1} more" or o:"can\'t cast"', hints: ['cost {1} more', 'players can\'t', 'opponents can\'t', 'unless its controller pays', 'grand arbiter', 'drannith', 'lavinia', 'ellivere'] },
  { id: 'ring_tempts', labelPt: 'O Anel Tenta', labelEn: 'The Ring Tempts', query: 'o:"the ring tempts you"', hints: ['the ring tempts you', 'ring-bearer', 'frodo', 'sauron', 'gollum', 'smeagol'] },
  { id: 'energy', labelPt: 'Energia', labelEn: 'Energy', query: 'o:"{e}"', hints: ['{e}', 'satya', 'liberty prime', 'madison li'] },
  { id: 'draw_payoffs', labelPt: 'Draw Payoffs', labelEn: 'Card Draw Payoffs', query: 'o:"whenever you draw" or o:"draw your second card"', hints: ['whenever you draw', 'draw your second card', 'each time you draw', 'no maximum hand size', 'niv-mizzet', 'queza', 'sheoldred', 'locust god', 'xyris'] },
  { id: 'etb_triggers', labelPt: 'Triggers & ETB', labelEn: 'ETB & Triggers', query: 'o:"triggers an additional time" or o:"enters, draw" or o:"enters, create"', hints: ['triggers an additional time', 'whenever another creature enters', 'yarok', 'issin', 'panharmonicon', 'brago', 'roaming throne'] },
  // Classic Tribes (kept in catalog for browsing & PT labels; ALL other 250+ tribes are generated dynamically!)
  { id: 'goblins', labelPt: 'Goblins', labelEn: 'Goblins', query: 't:goblin or otag:typal-goblin', tribeKey: 'goblin', hints: ['goblin', 'krenko', 'zada', 'muxus', 'wort', 'pashalik'] },
  { id: 'vampires', labelPt: 'Vampiros', labelEn: 'Vampires', query: 't:vampire or otag:typal-vampire', tribeKey: 'vampire', hints: ['vampire', 'edgar markov', 'strefan', 'elenda', 'evelyn', 'carmen'] },
  { id: 'elves', labelPt: 'Elfos', labelEn: 'Elves', query: 't:elf or otag:typal-elf', tribeKey: 'elf', hints: ['elf', 'lathril', 'marwyn', 'ezuri', 'galadriel'] },
  { id: 'zombies', labelPt: 'Zumbis', labelEn: 'Zombies', query: 't:zombie or otag:typal-zombie', tribeKey: 'zombie', hints: ['zombie', 'wilhelt', 'scarab god', 'varina', 'ghoulcaller', 'gisa'] },
  { id: 'dragons', labelPt: 'Dragões', labelEn: 'Dragons', query: 't:dragon or otag:typal-dragon', tribeKey: 'dragon', hints: ['dragon', 'ur-dragon', 'miirym', 'tiamat', 'rivaz'] },
  { id: 'humans', labelPt: 'Humanos', labelEn: 'Humans', query: 't:human or otag:typal-human', tribeKey: 'human', hints: ['human', 'eowyn', 'éowyn', 'kyler', 'katilda', 'caesar', 'winota'] },
  { id: 'wizards', labelPt: 'Magos (Wizards)', labelEn: 'Wizards', query: 't:wizard or otag:typal-wizard', tribeKey: 'wizard', hints: ['wizard', 'inalla', 'azami', 'kess', 'adeliz', 'vivi'] },
  { id: 'elementals', labelPt: 'Elementais', labelEn: 'Elementals', query: 't:elemental or otag:typal-elemental', tribeKey: 'elemental', hints: ['elemental', 'ashling', 'omnath', 'horde of notions', 'yarok', 'animar'] }
];

// Non-creature subtypes ignored by dynamic creature-tribe extraction
const NON_CREATURE_SUBTYPES = new Set([
  'equipment', 'aura', 'saga', 'vehicle', 'background', 'food', 'clue', 'treasure', 'blood', 'map', 'powerstone', 'junk', 'shard', 'gold', 'incubator',
  'plains', 'island', 'swamp', 'mountain', 'forest', 'desert', 'gate', 'lair', 'locus', 'mine', 'power-plant', 'sphere', 'tower', 'urza\'s', 'cave', 'town',
  'shrine', 'room', 'class', 'case', 'curse', 'rune', 'role', 'cartouche', 'siege', 'battle', 'attraction', 'contraption', 'spacecraft', 'station',
  'arcane', 'lesson', 'trap', 'adventure', 'omen', 'boon', 'conspiracy', 'phenomenon', 'plane', 'scheme', 'vanguard'
]);

// Irregular English plurals + friendly PT-BR labels for common MTG tribes
const TRIBE_LABELS = {
  warrior: { pt: 'Guerreiros (Warriors)', en: 'Warriors' },
  soldier: { pt: 'Soldados (Soldiers)', en: 'Soldiers' },
  knight: { pt: 'Cavaleiros (Knights)', en: 'Knights' },
  cleric: { pt: 'Clérigos (Clerics)', en: 'Clerics' },
  rogue: { pt: 'Ladinos (Rogues)', en: 'Rogues' },
  spirit: { pt: 'Espíritos (Spirits)', en: 'Spirits' },
  angel: { pt: 'Anjos (Angels)', en: 'Angels' },
  demon: { pt: 'Demônios (Demons)', en: 'Demons' },
  dinosaur: { pt: 'Dinossauros', en: 'Dinosaurs' },
  cat: { pt: 'Gatos (Cats)', en: 'Cats' },
  dog: { pt: 'Cães (Dogs)', en: 'Dogs' },
  wolf: { pt: 'Lobos (Wolves)', en: 'Wolves' },
  werewolf: { pt: 'Lobisomens', en: 'Werewolves' },
  pirate: { pt: 'Piratas (Pirates)', en: 'Pirates' },
  merfolk: { pt: 'Tritões (Merfolk)', en: 'Merfolk' },
  faerie: { pt: 'Fadas (Faeries)', en: 'Faeries' },
  dwarf: { pt: 'Anões (Dwarves)', en: 'Dwarves' },
  giant: { pt: 'Gigantes (Giants)', en: 'Giants' },
  bird: { pt: 'Aves (Birds)', en: 'Birds' },
  frog: { pt: 'Sapos (Frogs)', en: 'Frogs' },
  rabbit: { pt: 'Coelhos (Rabbits)', en: 'Rabbits' },
  mouse: { pt: 'Camundongos (Mice)', en: 'Mice' },
  rat: { pt: 'Ratos (Rats)', en: 'Rats' },
  squirrel: { pt: 'Esquilos (Squirrels)', en: 'Squirrels' },
  bat: { pt: 'Morcegos (Bats)', en: 'Bats' },
  otter: { pt: 'Lontras (Otters)', en: 'Otters' },
  raccoon: { pt: 'Guaxinins (Raccoons)', en: 'Raccoons' },
  lizard: { pt: 'Lagartos (Lizards)', en: 'Lizards' },
  bear: { pt: 'Ursos (Bears)', en: 'Bears' },
  snake: { pt: 'Serpentes (Snakes)', en: 'Snakes' },
  spider: { pt: 'Aranhas (Spiders)', en: 'Spiders' },
  insect: { pt: 'Insetos (Insects)', en: 'Insects' },
  sliver: { pt: 'Fractius (Slivers)', en: 'Slivers' },
  eldrazi: { pt: 'Eldrazi', en: 'Eldrazi' },
  phyrexian: { pt: 'Phyrexianos', en: 'Phyrexians' },
  halfling: { pt: 'Halflings', en: 'Halflings' },
  ninja: { pt: 'Ninjas', en: 'Ninjas' },
  samurai: { pt: 'Samurais', en: 'Samurai' },
  assassin: { pt: 'Assassinos (Assassins)', en: 'Assassins' },
  artificer: { pt: 'Artífices (Artificers)', en: 'Artificers' },
  shaman: { pt: 'Xamãs (Shamans)', en: 'Shamans' },
  druid: { pt: 'Druidas (Druids)', en: 'Druids' },
  warlock: { pt: 'Bruxos (Warlocks)', en: 'Warlocks' },
  noble: { pt: 'Nobres (Nobles)', en: 'Nobles' },
  scout: { pt: 'Batedores (Scouts)', en: 'Scouts' },
  monk: { pt: 'Monges (Monks)', en: 'Monks' },
  ally: { pt: 'Aliados (Allies)', en: 'Allies' },
  skeleton: { pt: 'Esqueletos (Skeletons)', en: 'Skeletons' },
  horror: { pt: 'Horrores (Horrors)', en: 'Horrors' },
  nightmare: { pt: 'Pesadelos (Nightmares)', en: 'Nightmares' },
  hydra: { pt: 'Hidras (Hydras)', en: 'Hydras' },
  sphinx: { pt: 'Esfinges (Sphinxes)', en: 'Sphinxes' },
  beast: { pt: 'Feras (Beasts)', en: 'Beasts' },
  treefolk: { pt: 'Ents (Treefolk)', en: 'Treefolk' },
  fungus: { pt: 'Fungos (Fungi)', en: 'Fungi' },
  saproling: { pt: 'Saprófitas (Saprolings)', en: 'Saprolings' },
  construct: { pt: 'Constructos (Constructs)', en: 'Constructs' },
  myr: { pt: 'Myrs', en: 'Myr' },
  golem: { pt: 'Golens (Golems)', en: 'Golems' },
  fox: { pt: 'Raposas (Foxes)', en: 'Foxes' },
  phoenix: { pt: 'Fênix (Phoenixes)', en: 'Phoenixes' }
};

function pluralizeTribeEn(subRaw) {
  const clean = String(subRaw || '').trim();
  const low = clean.toLowerCase();
  if (TRIBE_LABELS[low]) return TRIBE_LABELS[low].en;
  if (/(?:folk|fish|deer|sheep|elk|ox|myr|samurai|eldrazi|kithkin|kor|atog)$/i.test(low)) return clean;
  if (low.endsWith('y') && !/[aeiou]y$/i.test(low)) return `${clean.slice(0, -1)}ies`;
  if (/(?:s|sh|ch|x|z)$/i.test(low)) return `${clean}es`;
  return `${clean}s`;
}

function pluralizeTribePt(subRaw) {
  const low = String(subRaw || '').trim().toLowerCase();
  if (TRIBE_LABELS[low]) return TRIBE_LABELS[low].pt;
  return pluralizeTribeEn(subRaw);
}

export function buildDynamicTribeTheme(subtypeRaw) {
  const clean = String(subtypeRaw || '').trim();
  const low = clean.toLowerCase();
  if (!low || low.length < 2 || NON_CREATURE_SUBTYPES.has(low)) return null;
  const existing = THEME_PACKAGE_CATALOG.find(item => item.tribeKey === low);
  if (existing) return existing;
  return {
    id: `tribe-${low}`,
    labelPt: pluralizeTribePt(clean),
    labelEn: pluralizeTribeEn(clean),
    query: `t:${low} or o:"${low}"`,
    tribeKey: low,
    isDynamic: true,
    hints: [low]
  };
}

export function extractCommanderSubtypes(commanders = []) {
  const list = Array.isArray(commanders) ? commanders : [];
  const seen = new Set();
  const out = [];
  for (const c of list) {
    if (!c) continue;
    const lines = [c.typeLine, c.backTypeLine].filter(Boolean);
    for (const tl of lines) {
      const parts = String(tl).split(/\u2014|\u2013|--/);
      if (parts.length < 2) continue;
      const superMain = parts[0].toLowerCase();
      if (!/\b(creature|kindred|tribal)\b/.test(superMain)) continue;
      const subs = parts.slice(1).join(' ').trim().split(/\s+/).filter(Boolean);
      for (const rawSub of subs) {
        const clean = rawSub.replace(/[^A-Za-z'-]/g, '');
        const low = clean.toLowerCase();
        if (!low || low.length < 2 || NON_CREATURE_SUBTYPES.has(low) || seen.has(low)) continue;
        seen.add(low);
        out.push(clean);
      }
    }
  }
  return out;
}

export function resolveThemeCatalogItem(pkgId, commanders = []) {
  const low = String(pkgId || '').trim().toLowerCase();
  if (!low) return null;
  const builtin = THEME_PACKAGE_CATALOG.find(item => item.id.toLowerCase() === low);
  if (builtin) return builtin;
  if (low.startsWith('tribe-')) {
    const sub = low.slice(6);
    const pretty = sub.charAt(0).toUpperCase() + sub.slice(1);
    return buildDynamicTribeTheme(pretty);
  }
  const cmdSubs = extractCommanderSubtypes(commanders);
  for (const s of cmdSubs) {
    const dyn = buildDynamicTribeTheme(s);
    if (dyn && dyn.id.toLowerCase() === low) return dyn;
  }
  return null;
}

export const LANDBASE_SHORTCUTS = [
  { key: 'untapped', labelPt: 'Untapped', labelEn: 'Untapped', query: 't:land -t:basic -o:"enters tapped" -o:"enters the battlefield tapped"' },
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

function cardFields(card) {
  const tl = `${card.typeLine || ''} ${card.backTypeLine || ''}`.toLowerCase();
  const ot = `${card.oracleText || ''} ${card.backOracleText || ''}`.toLowerCase();
  const kw = Array.isArray(card.keywords) ? card.keywords.join(' ').toLowerCase() : '';
  const name = String(card.name || '').toLowerCase();
  const manaCost = String(card.manaCost || '').toLowerCase();
  const cmc = Number(card.cmc) || 0;
  const isLand = /\bland\b/.test(tl) && !/\/\//.test(tl);
  const isBasic = /\bbasic\b/.test(tl) && /\bland\b/.test(tl);
  const isManaRock = /\bartifact\b/.test(tl) && !/\bcreature\b/.test(tl)
    && /\{t\}[^.\n]*add\b/.test(ot)
    && !/\b(food|clue|treasure|affinity|improvise|artifact you control|artifacts you control|whenever an artifact)\b/.test(ot);
  return { tl, ot, kw, name, manaCost, cmc, isLand, isBasic, isManaRock, roles: (card.meta && card.meta.roles) || [] };
}

// Local semantic matchers mirroring Scryfall otag & theme synergy rules on already-fetched card data
const BUILTIN_THEME_MATCHERS = {
  legends: f => !f.isLand && (/\blegendary\b/.test(f.tl) || /\b(legendary|historic)\b/.test(f.ot)),
  anthems: f => !f.isLand && /(creatures you control get \+|other [a-z\s]+ you control get \+|attacking creatures you control get \+|each creature you control gets \+|put a \+1\/\+1 counter on each creature)/.test(f.ot),
  tokens: f => !f.isBasic && /(\bcreate (?:a|an|two|three|four|five|x|that many|\d+)[^\n.]*token\b|\btokens? you control\b|\bpopulate\b|\bmyriad\b|\boffspring\b|\bmobilize\b|\bincubate\b|\bamass\b|\bembalm\b|\beternalize\b|\bsquad\b|\bencore\b|\bliving weapon\b|\bfor mirrodin\b|\bjob select\b|\bfood token\b|\bclue token\b|\btreasure token\b)/.test(`${f.ot} ${f.kw}`),
  spellslinger: f => !f.isLand && (/\b(instant or sorcery|magecraft|prowess|storm|copy target instant|copy target sorcery|whenever you cast an instant|whenever you cast a sorcery|whenever you cast a noncreature)\b/.test(`${f.ot} ${f.kw}`)),
  cantrips: f => !f.isLand && /\b(instant|sorcery)\b/.test(f.tl) && f.cmc <= 2 && /\b(draw a card|scry|target creature gets \+|gains? (?:hexproof|indestructible|protection|double strike|first strike|haste|trample|flying))\b/.test(f.ot),
  aristocrats: f => !f.isLand && /(whenever (?:a|another|one or more) [a-z\s]*creatures? (?:you control )?dies|whenever you sacrifice|whenever [^\n.]* dies,[^\n.]*(?:loses?|gains?|draw|create|damage)|each opponent loses \d+ life and you gain)/.test(f.ot),
  sacrifice: f => !f.isLand && /(\bsacrifice (?:a|an|another|one or more|\d+) (?:creature|artifact|permanent|token|food|clue|enchantment)\b|\bdevour\b|\bexploit\b|\bcasualty\b|\bbargain\b|\bemerg\w*\b)/.test(`${f.ot} ${f.kw}`),
  voltron: f => !f.isLand && (/\b(equipment|aura)\b/.test(f.tl) || /\b(equipped creature|enchanted creature|attach [^\n.]* to target creature|double strike)\b/.test(`${f.ot} ${f.kw}`)),
  counters: f => !f.isLand && /(\+1\/\+1 counter|\bproliferate\b|\bmodified\b|\badapt\b|\bevolve\b|\bbolster\b|\bmentor\b|\btraining\b|\bmodular\b|\briot\b|\bbackup\b|\bundying\b|\bpersist\b|\bexplore\b)/.test(`${f.ot} ${f.kw}`),
  lifegain: f => !f.isBasic && /(\bgains? (?:\d+|x|that much|life equal)[^\n.]*life\b|\byou gain \d+ life\b|\byou gain life\b|\bgained life\b|\blifelink\b|\bfood\b|\bextort\b|\bwhenever you gain life\b)/.test(`${f.ot} ${f.kw}`),
  food: f => !f.isBasic && /(\bfood\b|\bclue\b|\binvestigate\b|\bforage\b)/.test(`${f.tl} ${f.ot} ${f.kw}`),
  treasures: f => !f.isBasic && /\btreasure\b/.test(`${f.tl} ${f.ot}`),
  artifacts: f => !f.isLand && !f.isManaRock && (/\bartifact\b/.test(f.tl) || /\b(affinity for artifacts|metalcraft|improvise|artifact you control|artifacts you control|whenever an artifact|treasure|clue|food|equipment|vehicle)\b/.test(`${f.ot} ${f.kw}`)),
  enchantments: f => !f.isLand && (/\benchantment\b/.test(f.tl) || /\b(constellation|enchantment you control|enchantments you control|whenever you cast an enchantment|aura)\b/.test(`${f.ot} ${f.kw}`)),
  graveyard: f => !f.isBasic && /(\bfrom (?:your|a) graveyard\b|\bmill\b|\breanimate\b|\bflashback\b|\bunearth\b|\bdelve\b|\bescape\b|\bdredge\b|\bembalm\b|\bencore\b|\bthreshold\b|\bdelirium\b|\bdescend\b|\bundergrowth\b|\bdisturb\b|\bput [^\n.]* into your graveyard\b|\breturn target [^\n.]* from your graveyard\b)/.test(`${f.ot} ${f.kw}`),
  blink: f => !f.isLand && /(\bexile (?:target|up to|another|any number) [^\n.]* return (?:it|that card|those cards|them) to the battlefield\b|\bflicker\b|\bwhen [^\n.]* enters(?: the battlefield)?,|\bwhenever another creature [^\n.]* enters\b)/.test(f.ot),
  landfall: f => !f.isBasic && /(\blandfall\b|whenever a land (?:you control )?enters|you may play an additional land|put a land card from your hand onto the battlefield|search your library for (?:a|up to two) [^\n.]*land)/.test(`${f.ot} ${f.kw}`),
  cheat: f => !f.isLand && /(without paying (?:its|their) mana cost|\bcascade\b|\bdiscover\b|\bhideaway\b|\bsuspend\b|\bplot\b|\bput a [^\n.]* card from your (?:hand|library) onto the battlefield\b)/.test(`${f.ot} ${f.kw}`),
  burn: f => !f.isLand && /(deals (?:\d+|x) damage to (?:each opponent|any target|target player|each player)|noncombat damage|if a [^\n.]* source you control would deal [^\n.]*damage)/.test(f.ot),
  untap: f => !f.isLand && /(\buntap target\b|\buntap all\b|\buntap another\b|\buntap each\b|\buntap it\b)/.test(f.ot),
  extra_combat: f => !f.isLand && /(additional combat phase|whenever (?:you attack|a creature you control attacks|one or more creatures you control attack)|\bexalted\b|\bbattalion\b|\bmyriad\b)/.test(`${f.ot} ${f.kw}`),
  discard: f => !f.isLand && /(\bdiscard (?:a|two|your|any number|one or more)[^\n.]*card|\bwhenever you discard\b|\bmadness\b|\bcycling\b|\bconnive\b)/.test(`${f.ot} ${f.kw}`),
  mill: f => !f.isLand && /\b(mill|mills)\b/.test(f.ot),
  clones: f => !f.isLand && /(token that's a copy|enters(?: the battlefield)? as a copy|become a copy|copy of target creature)/.test(f.ot),
  exile_cast: f => !f.isLand && /(from exile|exile the top|you may play [^\n.]* exiled|\bforetell\b|\bplot\b|\bcascade\b|\bdiscover\b)/.test(`${f.ot} ${f.kw}`),
  goad: f => !f.isLand && /\b(goad|goaded|monarch|initiative)\b/.test(`${f.ot} ${f.kw}`),
  superfriends: f => !f.isLand && (/\bplaneswalker\b/.test(f.tl) || /\b(planeswalker|loyalty|proliferate)\b/.test(`${f.ot} ${f.kw}`)),
  infect: f => !f.isLand && /\b(infect|toxic|poison counter|corrupted|proliferate)\b/.test(`${f.ot} ${f.kw}`),
  x_spells: f => !f.isLand && (f.manaCost.includes('{x}') || /\bwith \{x\}\b/.test(f.ot)),
  big_power: f => !f.isLand && /(power 4 or greater|greatest power|equal to its power|\bferocious\b|\bfight target\b)/.test(f.ot),
  toughness: f => !f.isLand && /(toughness rather than|\bdefender\b|\btoughness equal\b)/.test(`${f.ot} ${f.kw}`),
  vehicles: f => !f.isLand && (/\b(vehicle|mount)\b/.test(f.tl) || /\b(crew|saddle|vehicle|mount)\b/.test(`${f.ot} ${f.kw}`)),
  sagas: f => !f.isLand && (/\bsaga\b/.test(f.tl) || /\b(saga|lore counter)\b/.test(f.ot)),
  flying: f => !f.isLand && (/\bflying\b/.test(f.kw) || /\bcreatures? with flying\b/.test(f.ot)),
  deathtouch: f => !f.isLand && /\bdeathtouch\b/.test(`${f.kw} ${f.ot}`),
  stax: f => !f.isLand && /(cost \{\d+\} more|players can't|opponents can't|unless (?:its|their) controller pays|enter(?:s| the battlefield)? tapped)/.test(f.ot),
  ring_tempts: f => !f.isLand && /(the ring tempts you|ring-bearer)/.test(f.ot),
  energy: f => !f.isLand && f.ot.includes('{e}'),
  draw_payoffs: f => !f.isLand && /(whenever you draw|draw your second card|no maximum hand size)/.test(f.ot),
  etb_triggers: f => !f.isLand && /(triggers an additional time|whenever another creature [^\n.]*enters|when [^\n.]* enters(?: the battlefield)?,)/.test(f.ot),
  goblins: f => !f.isLand && (/\bgoblin\b/.test(f.tl) || /\bgoblins?\b/.test(f.ot)),
  vampires: f => !f.isLand && (/\bvampire\b/.test(f.tl) || /\bvampires?\b/.test(f.ot)),
  elves: f => !f.isLand && (/\belf\b/.test(f.tl) || /\b(elf|elves)\b/.test(f.ot)),
  zombies: f => !f.isLand && (/\bzombie\b/.test(f.tl) || /\bzombies?\b/.test(f.ot)),
  dragons: f => !f.isLand && (/\bdragon\b/.test(f.tl) || /\bdragons?\b/.test(f.ot)),
  humans: f => !f.isLand && (/\bhuman\b/.test(f.tl) || /\bhumans?\b/.test(f.ot)),
  wizards: f => !f.isLand && (/\bwizard\b/.test(f.tl) || /\bwizards?\b/.test(f.ot)),
  elementals: f => !f.isLand && (/\belemental\b/.test(f.tl) || /\belementals?\b/.test(f.ot))
};

// Map common Scryfall otag: tags to local matchers for custom queries
const OTAG_LOCAL_MATCHERS = {
  'ramp': f => f.roles.includes('ramp') || /search your library for [^\n.]*land|add \{|treasure token/.test(f.ot),
  'draw': f => f.roles.includes('draw') || /\bdraw (?:a|two|three|x|\d+) cards?\b/.test(f.ot),
  'removal': f => f.roles.includes('interaction') || /\b(destroy target|exile target|counter target)\b/.test(f.ot),
  'counterspell': f => /\bcounter target\b/.test(f.ot),
  'board-wipe': f => /\b(destroy all|exile all|all creatures get -)\b/.test(f.ot),
  'protection': f => /\b(hexproof|indestructible|ward|protection from|phase out|shroud|prevent all damage)\b/.test(`${f.ot} ${f.kw}`),
  'anthem': BUILTIN_THEME_MATCHERS.anthems,
  'token-generator': BUILTIN_THEME_MATCHERS.tokens,
  'spellslinger': BUILTIN_THEME_MATCHERS.spellslinger,
  'aristocrats': BUILTIN_THEME_MATCHERS.aristocrats,
  'death-trigger': BUILTIN_THEME_MATCHERS.aristocrats,
  'sacrifice-outlet': BUILTIN_THEME_MATCHERS.sacrifice,
  'counters-matter': BUILTIN_THEME_MATCHERS.counters,
  'lifegain-payoff': BUILTIN_THEME_MATCHERS.lifegain,
  'lifegain': BUILTIN_THEME_MATCHERS.lifegain,
  'artifact-synergy': BUILTIN_THEME_MATCHERS.artifacts,
  'enchantress': BUILTIN_THEME_MATCHERS.enchantments,
  'reanimate': BUILTIN_THEME_MATCHERS.graveyard,
  'self-mill': BUILTIN_THEME_MATCHERS.graveyard,
  'flicker': BUILTIN_THEME_MATCHERS.blink,
  'cheat-into-play': BUILTIN_THEME_MATCHERS.cheat,
  'burn': BUILTIN_THEME_MATCHERS.burn,
  'untapper': BUILTIN_THEME_MATCHERS.untap,
  'extra-combat': BUILTIN_THEME_MATCHERS.extra_combat,
  'wheel': BUILTIN_THEME_MATCHERS.discard,
  'mill': BUILTIN_THEME_MATCHERS.mill,
  'clone': BUILTIN_THEME_MATCHERS.clones,
  'hatebear': BUILTIN_THEME_MATCHERS.stax,
  'mana-rock': f => f.isManaRock,
  'treasure': BUILTIN_THEME_MATCHERS.treasures,
  'tutor': f => f.roles.includes('tutor') || /\bsearch your library for a\b/.test(f.ot)
};

// PT-BR -> EN keyword aliases so custom Portuguese package names auto-match English Scryfall oracle text
const PT_NAME_SYNONYMS = {
  tesouro: ['treasure'],
  tesouros: ['treasure'],
  protecao: ['hexproof', 'indestructible', 'ward', 'protection from', 'phase out'],
  vida: ['gain life', 'lifelink', 'gained life'],
  ficha: ['token'],
  fichas: ['token'],
  comida: ['food'],
  comidas: ['food'],
  pista: ['clue', 'investigate'],
  pistas: ['clue', 'investigate'],
  cemiterio: ['graveyard', 'mill', 'reanimate'],
  artefato: ['artifact'],
  artefatos: ['artifact'],
  encantamento: ['enchantment'],
  encantamentos: ['enchantment'],
  equipamento: ['equipment'],
  equipamentos: ['equipment'],
  marcador: ['+1/+1 counter', 'proliferate'],
  marcadores: ['+1/+1 counter', 'proliferate'],
  sacrificio: ['sacrifice'],
  dano: ['deals damage', 'damage'],
  dragao: ['dragon'],
  dragoes: ['dragon'],
  anjo: ['angel'],
  anjos: ['angel'],
  elfo: ['elf'],
  elfos: ['elf'],
  zumbi: ['zombie'],
  zumbis: ['zombie'],
  vampiro: ['vampire'],
  vampiros: ['vampire'],
  humano: ['human'],
  humanos: ['human'],
  mago: ['wizard'],
  magos: ['wizard'],
  guerreiro: ['warrior'],
  guerreiros: ['warrior'],
  soldado: ['soldier'],
  soldados: ['soldier'],
  espirito: ['spirit'],
  espiritos: ['spirit'],
  elemental: ['elemental'],
  elementais: ['elemental'],
  terreno: ['land'],
  terrenos: ['land'],
  compra: ['draw a card', 'draw cards'],
  remocao: ['destroy target', 'exile target'],
  anula: ['counter target'],
  combo: ['untap', 'extra turn', 'win the game', 'copy target']
};

function stripAccents(s) {
  return String(s || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
}

function escapeRegex(s) {
  return String(s || '').replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function tokenizeQueryClause(clause) {
  const tokens = [];
  const re = /-?(?:[a-z]+:(?:"[^"]*"|[^\s()]+)|[a-z]+(?:<=|>=|<|>|=)[^\s()]+|"[^"]+"|[^\s()]+)/gi;
  let m;
  while ((m = re.exec(clause)) !== null) {
    tokens.push(m[0]);
  }
  return tokens;
}

function evalThemeScryfallToken(tok, f) {
  let neg = false;
  let raw = tok.trim();
  if (raw.startsWith('-')) {
    neg = true;
    raw = raw.slice(1);
  }
  const unq = s => s.replace(/^"(.*)"$/, '$1').toLowerCase();
  let matched = false;

  const kv = raw.match(/^([a-z]+)(:|<=|>=|<|>|=)(.+)$/i);
  if (kv) {
    const key = kv[1].toLowerCase();
    const op = kv[2];
    const val = unq(kv[3]);
    if (key === 't' || key === 'type') {
      matched = f.tl.includes(val);
    } else if (key === 'o' || key === 'oracle' || key === 'fo') {
      matched = f.ot.includes(val);
    } else if (key === 'kw' || key === 'keyword') {
      matched = f.kw.includes(val) || f.ot.includes(val);
    } else if (key === 'm' || key === 'mana') {
      matched = f.manaCost.includes(val) || f.manaCost.includes(`{${val}}`);
    } else if (key === 'otag' || key === 'oracletag' || key === 'function') {
      const fn = OTAG_LOCAL_MATCHERS[val];
      if (fn) matched = fn(f);
      else if (val.startsWith('typal-')) {
        const tribe = val.slice(6);
        matched = f.tl.includes(tribe) || f.ot.includes(tribe);
      } else {
        const clean = val.replace(/-/g, ' ');
        matched = f.ot.includes(clean) || f.tl.includes(clean) || f.kw.includes(clean);
      }
    } else if (key === 'mv' || key === 'cmc') {
      const n = Number(val);
      if (Number.isFinite(n)) {
        if (op === '<=') matched = f.cmc <= n;
        else if (op === '>=') matched = f.cmc >= n;
        else if (op === '<') matched = f.cmc < n;
        else if (op === '>') matched = f.cmc > n;
        else matched = f.cmc === n;
      }
    } else if (key === 'is') {
      if (val === 'legendary') matched = f.tl.includes('legendary');
      else if (val === 'permanent') matched = !/\b(instant|sorcery)\b/.test(f.tl);
      else if (val === 'spell') matched = !f.isLand;
      else if (val === 'historic') matched = /\b(legendary|artifact|saga)\b/.test(f.tl);
      else if (val === 'mdfc') matched = Boolean(f.tl.includes('//'));
      else matched = f.tl.includes(val) || f.ot.includes(val);
    } else if (key === 'r' || key === 'rarity') {
      matched = true; // neutral for theme synergy
    } else {
      matched = f.ot.includes(val) || f.tl.includes(val) || f.name.includes(val);
    }
  } else {
    const clean = unq(raw);
    if (!clean || clean === 'and') return true;
    matched = f.name.includes(clean) || f.tl.includes(clean) || f.ot.includes(clean) || f.kw.includes(clean);
  }
  return neg ? !matched : matched;
}

function evalCustomScryfallQuery(query, f) {
  const clean = String(query || '').replace(/[()]/g, ' ').trim();
  if (!clean) return false;
  const allowsLand = /\bt:land\b|\blandfall\b/i.test(clean);
  if (f.isBasic && !allowsLand) return false;
  if (f.isLand && !allowsLand) return false;

  // Split by top-level OR
  const orClauses = clean.split(/\s+or\s+/i).map(s => s.trim()).filter(Boolean);
  for (const clause of orClauses) {
    const tokens = tokenizeQueryClause(clause);
    if (!tokens.length) continue;
    let allOk = true;
    for (const tok of tokens) {
      if (!evalThemeScryfallToken(tok, f)) {
        allOk = false;
        break;
      }
    }
    if (allOk) return true;
  }
  return false;
}

/**
 * Checks whether an already-loaded Scryfall card matches a Theme Package (built-in, dynamic tribe, or custom).
 */
export function matchCardToThemePackage(card, pkg) {
  if (!card || !pkg) return false;
  const f = cardFields(card);
  const idLow = String(pkg.id || '').toLowerCase();

  // 1. Dynamic creature-tribe matcher (all 250+ MTG tribes!)
  if (idLow.startsWith('tribe-')) {
    const tribe = idLow.slice(6).trim();
    if (!tribe || f.isLand) return false;
    const re = new RegExp(`\\b${escapeRegex(tribe)}(?:s|es)?\\b`, 'i');
    return re.test(f.tl) || re.test(f.ot);
  }

  // 2. Built-in curated theme matcher (fast & high precision)
  if (BUILTIN_THEME_MATCHERS[idLow]) {
    return Boolean(BUILTIN_THEME_MATCHERS[idLow](f));
  }

  // 3. Custom Scryfall query matcher (e.g. o:"treasure token", otag:protection, t:angel)
  const q = String(pkg.query || '').trim();
  if (q && evalCustomScryfallQuery(q, f)) {
    return true;
  }

  // 4. Fallback: match meaningful words (PT/EN) from the package name if no query was supplied
  if (!q && !f.isLand) {
    const words = stripAccents(pkg.name || '')
      .split(/[^a-z0-9+]+/)
      .filter(w => w.length >= 3 && !['com', 'para', 'dos', 'das', 'the', 'and', 'deck', 'pacote'].includes(w));
    const hay = `${f.name} ${f.tl} ${f.ot} ${f.kw}`;
    for (const w of words) {
      const syns = PT_NAME_SYNONYMS[w] || [w];
      if (syns.some(s => hay.includes(s))) return true;
    }
  }
  return false;
}

/**
 * Resolves cards for every active Theme Package on a deck:
 * - Always honors explicit manual card assignments (`pkgMap[name] === pkg.id`)
 * - Automatically detects & counts existing mainboard deck cards matching each
 *   package's Scryfall/oracle rules (excluding commanders, companions, wishlist & sideboard)
 * - Computes `uniqueThemeCardCount` cleanly without double-counting multi-synergy cards.
 */
export function resolveThemePackageAssignments(cards, themePkgs, pkgMap = {}, { commanderNames = null, companionNames = null } = {}) {
  const safeCards = Array.isArray(cards) ? cards : [];
  const safePkgs = Array.isArray(themePkgs) ? themePkgs : [];
  const cardsByPkgId = new Map();
  safePkgs.forEach(p => cardsByPkgId.set(String(p.id || '').toLowerCase(), []));

  const cmdSet = commanderNames instanceof Set ? commanderNames : new Set();
  const compSet = companionNames instanceof Set ? companionNames : new Set();
  const uniqueCardQtyByName = new Map();

  for (const c of safeCards) {
    if (!c || c.isWishlist || c.isSideboard) continue;
    const low = String(c.name || '').toLowerCase();
    const manualId = String(pkgMap[low] || '').toLowerCase();
    const isCmdOrComp = Boolean(c.isCommander || c.isCompanion || cmdSet.has(low) || compSet.has(low));
    const qty = Number(c.qty) || 1;

    // Explicit manual assignment to an active package
    if (manualId && manualId !== '__none__' && cardsByPkgId.has(manualId)) {
      cardsByPkgId.get(manualId).push({ card: c, auto: false });
      uniqueCardQtyByName.set(low, qty);
      continue;
    }

    // Explicit user exclusion or commander/companion slot -> skip auto-matching
    if (manualId === '__none__' || isCmdOrComp) continue;

    // Auto-detect existing cards matching each active Theme Package via Scryfall oracle/type/keywords
    for (const pkg of safePkgs) {
      const pid = String(pkg.id || '').toLowerCase();
      if (matchCardToThemePackage(c, pkg)) {
        cardsByPkgId.get(pid).push({ card: c, auto: true });
        uniqueCardQtyByName.set(low, qty);
      }
    }
  }

  let uniqueThemeCardCount = 0;
  for (const q of uniqueCardQtyByName.values()) uniqueThemeCardCount += q;

  return { cardsByPkgId, uniqueThemeCardCount };
}

/**
 * Generates dynamic, commander-specific theme suggestions (CommanderTemplate style):
 * - Dynamically extracts ALL creature subtypes/tribes from commander typeLine (250+ tribes)
 * - Analyzes commander oracleText, manaCost & keywords against ~40 Commander mechanics
 * - Returns ONLY matched suggestions (never padded with unrelated fixed themes!)
 * - Also surfaces strong emergent themes already present in an existing decklist
 */
export function getCommanderThemeSuggestions(commanders = [], limit = 8, deckCards = []) {
  const safeCmds = (Array.isArray(commanders) ? commanders : []).filter(Boolean);
  const cmdOracle = safeCmds.map(c => `${c.oracleText || ''} ${c.backOracleText || ''}`).join('\n').toLowerCase();
  const cmdName = safeCmds.map(c => c.name || '').join(' ').toLowerCase();
  const cmdType = safeCmds.map(c => `${c.typeLine || ''} ${c.backTypeLine || ''}`).join(' ').toLowerCase();
  const cmdKw = safeCmds.map(c => Array.isArray(c.keywords) ? c.keywords.join(' ') : '').join(' ').toLowerCase();
  const cmdMana = safeCmds.map(c => c.manaCost || '').join(' ').toLowerCase();
  const fullCmdHay = `${cmdName} ${cmdType} ${cmdOracle} ${cmdKw} ${cmdMana}`;

  const mainCards = (Array.isArray(deckCards) ? deckCards : [])
    .filter(c => c && !c.isWishlist && !c.isSideboard && !c.isCommander && !c.isCompanion);

  const countDeckMatches = (themeObj) => {
    if (!mainCards.length) return 0;
    let cnt = 0;
    for (const c of mainCards) {
      if (matchCardToThemePackage(c, themeObj)) cnt += (Number(c.qty) || 1);
    }
    return cnt;
  };

  const candidates = new Map(); // id -> { item, score, deckMatches, source, order }
  let orderSeq = 0;

  // 1. Dynamic tribes directly from commander(s) typeLine (e.g. Krenko -> Goblin + Warrior, Caesar -> Human + Soldier)
  const cmdSubtypes = extractCommanderSubtypes(safeCmds);
  for (const rawSub of cmdSubtypes) {
    const theme = buildDynamicTribeTheme(rawSub);
    if (!theme) continue;
    const subRe = new RegExp(`\\b${escapeRegex(theme.tribeKey)}(?:s|es)?\\b`, 'i');
    const inOracle = subRe.test(cmdOracle);
    const deckMatches = countDeckMatches(theme);
    const score = (inOracle ? 14 : 7) + (deckMatches >= 4 ? Math.min(6, Math.floor(deckMatches / 3)) : 0);
    candidates.set(theme.id.toLowerCase(), {
      item: theme,
      score,
      deckMatches,
      source: 'commander',
      order: orderSeq++
    });
  }

  // 2. Score curated mechanics & classic tribes against commander oracle/keywords/mana + existing deck cards
  for (const item of THEME_PACKAGE_CATALOG) {
    const idLow = item.id.toLowerCase();
    if (candidates.has(idLow)) continue; // already scored via commander subtype

    let cmdScore = 0;
    if (safeCmds.length) {
      // Avoid matching "Legendary Creature" on every commander for Legends Matter — require oracle/name hint!
      const searchText = item.requireOracleHint
        ? `${cmdName} ${cmdOracle} ${cmdKw}`
        : fullCmdHay;

      if (item.requireStrongFlying) {
        if (/creatures? with flying/.test(cmdOracle)) cmdScore += 10;
        else if (/\bflying\b/.test(cmdKw) && cmdOracle.length < 180) cmdScore += 4;
      } else {
        for (const h of (item.hints || [])) {
          const hLow = h.toLowerCase();
          if (!hLow) continue;
          // Skip matching tribe solely on typeLine when already handled above; allow oracle tribal payoffs!
          if (item.tribeKey && hLow === item.tribeKey) {
            const trRe = new RegExp(`\\b${escapeRegex(hLow)}(?:s|es)?\\b`, 'i');
            if (trRe.test(cmdOracle)) cmdScore += 10;
            continue;
          }
          if (searchText.includes(hLow)) {
            cmdScore += hLow.length >= 8 ? 7 : (hLow.length >= 5 ? 5 : 4);
          }
        }
      }
    }

    const deckMatches = countDeckMatches(item);
    // Surface emergent theme from an existing decklist only if strongly represented (>= 6 cards)
    const deckScore = deckMatches >= 6 ? Math.min(8, Math.floor(deckMatches / 2)) : 0;
    const totalScore = cmdScore + deckScore;
    if (totalScore <= 0) continue;

    candidates.set(idLow, {
      item,
      score: totalScore,
      deckMatches,
      source: cmdScore > 0 ? 'commander' : 'deck',
      order: orderSeq++
    });
  }

  const ranked = Array.from(candidates.values())
    .sort((a, b) => (b.score - a.score) || (b.deckMatches - a.deckMatches) || (a.order - b.order));

  // If no commander metadata is loaded yet AND deck is empty, return a compact 6-item starter fallback
  if (!ranked.length) {
    return THEME_PACKAGE_CATALOG.slice(0, 6).map(item => ({
      ...item,
      matched: false,
      deckMatches: 0,
      source: 'starter'
    }));
  }

  return ranked.slice(0, limit).map(x => ({
    ...x.item,
    matched: true,
    deckMatches: x.deckMatches,
    source: x.source
  }));
}
