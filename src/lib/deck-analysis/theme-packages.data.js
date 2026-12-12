// ============================================================================
// Commander Theme Packages (8×8 Blueprint) & Landbase Shortcuts
// Curated Scryfall queries + local Scryfall/oracle auto-matching engine for
// existing decklists (works for both built-in 26 packages & custom packages).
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

function cardFields(card) {
  const tl = `${card.typeLine || ''} ${card.backTypeLine || ''}`.toLowerCase();
  const ot = `${card.oracleText || ''} ${card.backOracleText || ''}`.toLowerCase();
  const kw = Array.isArray(card.keywords) ? card.keywords.join(' ').toLowerCase() : '';
  const name = String(card.name || '').toLowerCase();
  const cmc = Number(card.cmc) || 0;
  const isLand = /\bland\b/.test(tl) && !/\/\//.test(tl);
  const isBasic = /\bbasic\b/.test(tl) && /\bland\b/.test(tl);
  const isManaRock = /\bartifact\b/.test(tl) && !/\bcreature\b/.test(tl)
    && /\{t\}[^.\n]*add\b/.test(ot)
    && !/\b(food|clue|treasure|affinity|improvise|artifact you control|artifacts you control|whenever an artifact)\b/.test(ot);
  return { tl, ot, kw, name, cmc, isLand, isBasic, isManaRock, roles: (card.meta && card.meta.roles) || [] };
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
  artifacts: f => !f.isLand && !f.isManaRock && (/\bartifact\b/.test(f.tl) || /\b(affinity for artifacts|metalcraft|improvise|artifact you control|artifacts you control|whenever an artifact|treasure|clue|food|equipment|vehicle)\b/.test(`${f.ot} ${f.kw}`)),
  enchantments: f => !f.isLand && (/\benchantment\b/.test(f.tl) || /\b(constellation|enchantment you control|enchantments you control|whenever you cast an enchantment|aura)\b/.test(`${f.ot} ${f.kw}`)),
  graveyard: f => !f.isBasic && /(\bfrom (?:your|a) graveyard\b|\bmill\b|\breanimate\b|\bflashback\b|\bunearth\b|\bdelve\b|\bescape\b|\bdredge\b|\bembalm\b|\bencore\b|\bthreshold\b|\bdelirium\b|\bdescend\b|\bundergrowth\b|\bdisturb\b|\bput [^\n.]* into your graveyard\b|\breturn target [^\n.]* from your graveyard\b)/.test(`${f.ot} ${f.kw}`),
  blink: f => !f.isLand && /(\bexile (?:target|up to|another) [^\n.]* return (?:it|that card|those cards) to the battlefield\b|\bflicker\b|\bwhen [^\n.]* enters(?: the battlefield)?,|\bwhenever another creature [^\n.]* enters\b)/.test(f.ot),
  landfall: f => !f.isBasic && /(\blandfall\b|whenever a land (?:you control )?enters|you may play an additional land|put a land card from your hand onto the battlefield|search your library for (?:a|up to two) [^\n.]*land)/.test(`${f.ot} ${f.kw}`),
  cheat: f => !f.isLand && /(without paying (?:its|their) mana cost|\bcascade\b|\bdiscover\b|\bhideaway\b|\bsuspend\b|\bplot\b|\bput a [^\n.]* card from your (?:hand|library) onto the battlefield\b)/.test(`${f.ot} ${f.kw}`),
  burn: f => !f.isLand && /(deals (?:\d+|x) damage to (?:each opponent|any target|target player|each player)|noncombat damage|if a [^\n.]* source you control would deal [^\n.]*damage)/.test(f.ot),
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
  'mana-rock': f => f.isManaRock,
  'treasure': f => /\btreasure\b/.test(f.ot),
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
 * Checks whether an already-loaded Scryfall card matches a Theme Package (built-in or custom).
 */
export function matchCardToThemePackage(card, pkg) {
  if (!card || !pkg) return false;
  const f = cardFields(card);
  const idLow = String(pkg.id || '').toLowerCase();

  // 1. Built-in curated theme matcher (fast & high precision)
  if (BUILTIN_THEME_MATCHERS[idLow]) {
    return Boolean(BUILTIN_THEME_MATCHERS[idLow](f));
  }

  // 2. Custom Scryfall query matcher (e.g. o:"treasure token", otag:protection, t:angel)
  const q = String(pkg.query || '').trim();
  if (q && evalCustomScryfallQuery(q, f)) {
    return true;
  }

  // 3. Fallback: match meaningful words (PT/EN) from the package name if no query was supplied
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
 * Returns theme suggestions ranked by relevance to the deck's commander(s)
 * AND existing deck cards (when already loaded).
 */
export function getCommanderThemeSuggestions(commanders = [], limit = 12, deckCards = []) {
  const hay = (Array.isArray(commanders) ? commanders : [])
    .map(c => `${c.name || ''} ${c.typeLine || ''} ${c.oracleText || ''}`)
    .join(' ')
    .toLowerCase();

  const mainCards = (Array.isArray(deckCards) ? deckCards : [])
    .filter(c => c && !c.isWishlist && !c.isSideboard && !c.isCommander && !c.isCompanion);

  const scored = THEME_PACKAGE_CATALOG.map((item, idx) => {
    let score = 0;
    for (const h of item.hints) {
      if (hay && hay.includes(h.toLowerCase())) score += h.length >= 6 ? 4 : 2;
    }
    let deckMatches = 0;
    if (mainCards.length) {
      for (const c of mainCards) {
        if (matchCardToThemePackage(c, item)) deckMatches += (Number(c.qty) || 1);
      }
      if (deckMatches >= 4) score += Math.min(8, Math.floor(deckMatches / 2));
    }
    return { item, score, deckMatches, idx };
  });

  scored.sort((a, b) => (b.score - a.score) || (b.deckMatches - a.deckMatches) || (a.idx - b.idx));
  return scored.slice(0, limit).map(x => ({ ...x.item, matched: x.score > 0, deckMatches: x.deckMatches }));
}
