// ============================================================================
// Decklist Text Parser (Moxfield / Archidekt / MTGO / Arena / plain .txt)
// Captures optional Set Code + Collector Number (e.g. "(PKHM) 221s") for exact art,
// plus Commander, Companion (#101), Sideboard (15), and Wishlist/Considering sections.
// ============================================================================
export function normalizeCardLookupName(raw) {
  return String(raw || '')
    .replace(/[\u2018\u2019\u201B\u2032]/g, "'")
    .replace(/[\u201C\u201D\u2033]/g, '"')
    .replace(/[\u2013\u2014]/g, '-')
    .replace(/\u00A0/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function daExtractPrintSpec(rawTail) {
  let text = normalizeCardLookupName(rawTail)
    .replace(/\*CMDR\*/gi, '')
    .replace(/\*CMPN\*/gi, '')
    .replace(/\*SB\*/gi, '')
    .replace(/\*[A-Za-z]+\*/g, '')
    .replace(/\s+#[^\s]+/g, '')
    .replace(/\s+\[[^\]]+\]/g, '')
    .replace(/\s+\^[^\^]+\^/g, '')
    .replace(/\s+<[^>]+>/g, '')
    .trim();

  let set = '';
  let collectorNumber = '';

  // Format: "Card Name (SET) 221s" or "Card Name (SET) 221★" or "Card Name (SET) PLST-123"
  const setNumMatch = text.match(/\s+\(([A-Za-z0-9]{2,6})\)\s+([A-Za-z0-9★†-]+)\s*$/);
  if (setNumMatch) {
    set = setNumMatch[1].toLowerCase();
    collectorNumber = setNumMatch[2].trim();
    text = text.slice(0, setNumMatch.index).trim();
  } else {
    // Format: "Card Name (SET)" (set without collector number)
    const setOnlyMatch = text.match(/\s+\(([A-Za-z0-9]{2,6})\)\s*$/);
    if (setOnlyMatch) {
      set = setOnlyMatch[1].toLowerCase();
      text = text.slice(0, setOnlyMatch.index).trim();
    }
  }

  return { name: normalizeCardLookupName(text), set, collectorNumber };
}

const HEADER_SIDEBOARD_RE = /^(?:sideboard|reserva)(?:\s*\(\d+\))?\s*:?$/i;
const HEADER_WISHLIST_RE = /^(?:wishlist|maybeboard|considering|futuras?\s*mudan[çc]as?)(?:\s*\(\d+\))?\s*:?$/i;
const HEADER_COMMANDER_RE = /^(?:commanders?|comandantes?)(?:\s*\(\d+\))?(?:\s*:\s*(.*))?$/i;
const HEADER_COMPANION_RE = /^(?:companions?|companheiros?)(?:\s*\(\d+\))?(?:\s*:\s*(.*))?$/i;
const HEADER_MAIN_RE = /^(?:deck|mainboard|main\s*deck|lista|cartas)(?:\s*\(\d+\))?\s*:?$/i;

function isAnySectionHeaderLine(line) {
  return HEADER_SIDEBOARD_RE.test(line)
    || HEADER_WISHLIST_RE.test(line)
    || HEADER_COMMANDER_RE.test(line)
    || HEADER_COMPANION_RE.test(line)
    || HEADER_MAIN_RE.test(line);
}

export function parseDecklistText(rawText) {
  const lines = String(rawText || '').replace(/\r\n/g, '\n').split('\n');
  const entries = [];
  let section = 'main'; // 'commander' | 'companion' | 'main' | 'sideboard' | 'wishlist'

  for (const rawLine of lines) {
    const line = rawLine.trim();
    if (!line || line.startsWith('//')) continue;

    if (HEADER_SIDEBOARD_RE.test(line)) {
      section = 'sideboard';
      continue;
    }
    if (HEADER_WISHLIST_RE.test(line)) {
      section = 'wishlist';
      continue;
    }
    const cmdHeaderMatch = line.match(HEADER_COMMANDER_RE);
    if (cmdHeaderMatch) {
      section = 'commander';
      const inline = String(cmdHeaderMatch[1] || '').trim();
      if (inline) {
        const cleaned = inline.replace(/^\d+x?\s+/i, '').trim();
        const spec = daExtractPrintSpec(cleaned);
        if (spec.name) {
          entries.push({ qty: 1, name: spec.name, set: spec.set, collectorNumber: spec.collectorNumber, isCommander: true, isCompanion: false, isSideboard: false, isWishlist: false });
        }
      }
      continue;
    }
    const compHeaderMatch = line.match(HEADER_COMPANION_RE);
    if (compHeaderMatch) {
      section = 'companion';
      const inline = String(compHeaderMatch[1] || '').trim();
      if (inline) {
        const cleaned = inline.replace(/^\d+x?\s+/i, '').trim();
        const spec = daExtractPrintSpec(cleaned);
        if (spec.name) {
          entries.push({ qty: 1, name: spec.name, set: spec.set, collectorNumber: spec.collectorNumber, isCommander: false, isCompanion: true, isSideboard: false, isWishlist: false });
        }
      }
      continue;
    }
    if (HEADER_MAIN_RE.test(line)) {
      section = 'main';
      continue;
    }

    const qtyMatch = line.match(/^(\d+)\s*x?\s+(.+)$/i);
    const qty = qtyMatch ? Math.max(1, Math.min(99, parseInt(qtyMatch[1], 10))) : 1;
    const rawName = qtyMatch ? qtyMatch[2].trim() : line;
    // Only match EXPLICIT commander tags — never bare "Commander" inside card names like "Siege-Gang Commander"!
    const hasCmdTag = /\*CMDR\*|#commander\b|#comandante\b|\[commander\]|\(commander\)/i.test(rawName);
    const hasCompTag = /\*CMPN\*|#companion\b|#companheiro\b|\[companion\]/i.test(rawName);
    const hasSbTag = /\*SB\*|#sideboard\b|#reserva\b|\[sideboard\]/i.test(rawName);
    const hasWishTag = /#wishlist\b|#maybeboard\b|#considering\b|\[wishlist\]|\[maybeboard\]/i.test(rawName);
    const spec = daExtractPrintSpec(rawName);

    if (!spec.name || spec.name.length < 2) continue;
    const isCmd = section === 'commander' || hasCmdTag;
    const isComp = !isCmd && (section === 'companion' || hasCompTag);
    const isWish = !isCmd && !isComp && (section === 'wishlist' || hasWishTag);
    const isSb = !isCmd && !isComp && !isWish && (section === 'sideboard' || hasSbTag);
    entries.push({
      qty,
      name: spec.name,
      set: spec.set,
      collectorNumber: spec.collectorNumber,
      isCommander: isCmd,
      isCompanion: isComp,
      isSideboard: isSb,
      isWishlist: isWish
    });
  }

  // Merge duplicates within the same zone (keeping Main, Sideboard, and Wishlist separate!)
  const merged = new Map();
  for (const e of entries) {
    const zone = e.isWishlist ? 'wishlist' : (e.isSideboard ? 'sideboard' : 'main');
    const k = `${zone}::${e.name.toLowerCase()}`;
    const prev = merged.get(k);
    if (prev) {
      prev.qty += e.qty;
      if (e.isCommander) prev.isCommander = true;
      if (e.isCompanion) prev.isCompanion = true;
      if (!prev.set && e.set) {
        prev.set = e.set;
        prev.collectorNumber = e.collectorNumber || '';
      }
    } else {
      merged.set(k, { ...e });
    }
  }
  return Array.from(merged.values());
}

/**
 * Appends a card line (e.g. "1 Rhystic Study" or "2 Negate") into a named section
 * ("Wishlist", "Sideboard", or "Deck") inside a raw decklist text cleanly.
 */
export function appendCardToDecklistSection(rawText, sectionHeader, rawCardLine) {
  const cleanLine = String(rawCardLine || '').trim();
  if (!cleanLine) return String(rawText || '');
  const formatted = /^\d+\s*x?\s+/i.test(cleanLine) ? cleanLine : `1 ${cleanLine}`;
    const headerRe = sectionHeader.toLowerCase() === 'wishlist'
    ? HEADER_WISHLIST_RE
    : (sectionHeader.toLowerCase() === 'sideboard'
      ? HEADER_SIDEBOARD_RE
      : (sectionHeader.toLowerCase() === 'commander' ? HEADER_COMMANDER_RE : HEADER_MAIN_RE));

  const lines = String(rawText || '').replace(/\r\n/g, '\n').split('\n');
  let targetIdx = -1;
  for (let i = 0; i < lines.length; i++) {
    if (headerRe.test(lines[i].trim())) {
      targetIdx = i;
      break;
    }
  }

  if (targetIdx >= 0) {
    let insertAt = targetIdx + 1;
    while (insertAt < lines.length) {
      const t = lines[insertAt].trim();
      if (isAnySectionHeaderLine(t)) {
        break;
      }
      insertAt++;
    }
    // Insert right before trailing blank lines of that section
    while (insertAt > targetIdx + 1 && !lines[insertAt - 1].trim()) insertAt--;
    lines.splice(insertAt, 0, formatted);
    return lines.join('\n').trim() + '\n';
  }

  const base = String(rawText || '').trim();
  if (sectionHeader.toLowerCase() === 'commander') {
    return `Commander\n${formatted}${base ? `\n\nDeck\n${base}` : ''}\n`;
  }
  return `${base ? `${base}\n\n` : ''}${sectionHeader}\n${formatted}\n`;
}

/**
 * Serializes parsed deck entries back into clean, canonical decklist text
 * preserving Commander, Companion, Deck, Sideboard, Wishlist, and (SET) NUM specs.
 */
export function serializeDeckEntriesToText(entries) {
  const list = Array.isArray(entries) ? entries : [];
  const fmtLine = e => {
    const qty = Math.max(1, Math.min(99, Math.floor(Number(e.qty) || 1)));
    const printSuffix = e.set
      ? (e.collectorNumber ? ` (${String(e.set).toUpperCase()}) ${e.collectorNumber}` : ` (${String(e.set).toUpperCase()})`)
      : '';
    return `${qty} ${e.name}${printSuffix}`;
  };
  const commanders = list.filter(e => e.isCommander && !e.isWishlist && !e.isSideboard);
  const companions = list.filter(e => !e.isCommander && e.isCompanion && !e.isWishlist && !e.isSideboard);
  const main = list.filter(e => !e.isCommander && !e.isCompanion && !e.isWishlist && !e.isSideboard);
  const sideboard = list.filter(e => !e.isWishlist && e.isSideboard);
  const wishlist = list.filter(e => e.isWishlist);

  const blocks = [];
  if (commanders.length) blocks.push(`Commander\n${commanders.map(fmtLine).join('\n')}`);
  if (companions.length) blocks.push(`Companion\n${companions.map(fmtLine).join('\n')}`);
  if (main.length) blocks.push(`Deck\n${main.map(fmtLine).join('\n')}`);
  if (sideboard.length) blocks.push(`Sideboard\n${sideboard.map(fmtLine).join('\n')}`);
  if (wishlist.length) blocks.push(`Wishlist\n${wishlist.map(fmtLine).join('\n')}`);
  return blocks.length ? `${blocks.join('\n\n')}\n` : '';
}

/**
 * Sets the exact list of Commander card names (0, 1, or 2) inside raw decklist text.
 * Moves previous commanders back to Deck and ensures new commanders live in Commander section.
 */
export function setDeckCommandersInText(rawText, commanderNames = []) {
  const entries = parseDecklistText(rawText);
  const targetLows = new Set(
    (Array.isArray(commanderNames) ? commanderNames : [])
      .map(n => String(n || '').trim().toLowerCase())
      .filter(Boolean)
  );

  // Reset all existing isCommander flags first
  const next = entries.map(e => ({ ...e, isCommander: false }));
  const matched = new Set();

  for (const e of next) {
    if (e.isWishlist || e.isSideboard) continue;
    const low = e.name.toLowerCase();
    const front = low.includes(' // ') ? low.split(' // ')[0].trim() : low;
    if (targetLows.has(low) || targetLows.has(front)) {
      e.isCommander = true;
      e.isCompanion = false;
      e.qty = 1;
      matched.add(targetLows.has(low) ? low : front);
    }
  }

  for (const rawName of (Array.isArray(commanderNames) ? commanderNames : [])) {
    const clean = String(rawName || '').trim();
    const low = clean.toLowerCase();
    const front = low.includes(' // ') ? low.split(' // ')[0].trim() : low;
    if (clean && !matched.has(low) && !matched.has(front)) {
      next.unshift({ qty: 1, name: clean, set: '', collectorNumber: '', isCommander: true, isCompanion: false, isSideboard: false, isWishlist: false });
    }
  }
  return serializeDeckEntriesToText(next);
}

/**
 * Adjusts quantity (or adds/removes) for a card inside a specific zone ('main' | 'sideboard' | 'wishlist').
 */
export function updateCardQtyInDecklist(rawText, cardName, targetZone = 'main', qtyDeltaOrExact = 1, { setExact = false, set = '', collectorNumber = '', aliases = [] } = {}) {
  const cleanName = normalizeCardLookupName(cardName);
  const targetLow = cleanName.toLowerCase();
  if (!targetLow) return String(rawText || '');
  const aliasSet = new Set([targetLow]);
  for (const a of (Array.isArray(aliases) ? aliases : [])) {
    const al = normalizeCardLookupName(a).toLowerCase();
    if (al) aliasSet.add(al);
  }
  const entries = parseDecklistText(rawText);

  const isZoneMatch = e => {
    const zone = e.isWishlist ? 'wishlist' : (e.isSideboard ? 'sideboard' : 'main');
    return zone === targetZone && !e.isCommander;
  };

  let idx = entries.findIndex(e => isZoneMatch(e) && normalizeCardLookupName(e.name).toLowerCase() === targetLow);
  if (idx < 0 && aliasSet.size > 1) {
    idx = entries.findIndex(e => isZoneMatch(e) && aliasSet.has(normalizeCardLookupName(e.name).toLowerCase()));
  }
  if (idx >= 0) {
    const nextQty = setExact
      ? Math.floor(Number(qtyDeltaOrExact) || 0)
      : (entries[idx].qty + Math.floor(Number(qtyDeltaOrExact) || 0));
    if (nextQty <= 0) {
      entries.splice(idx, 1);
    } else {
      entries[idx].qty = Math.min(99, nextQty);
    }
  } else {
    const initialQty = Math.floor(Number(qtyDeltaOrExact) || 0);
    if (initialQty > 0) {
      entries.push({
        qty: Math.min(99, initialQty),
        name: cleanName,
        set: String(set || '').toLowerCase(),
        collectorNumber: String(collectorNumber || ''),
        isCommander: false,
        isCompanion: false,
        isSideboard: targetZone === 'sideboard',
        isWishlist: targetZone === 'wishlist'
      });
    }
  }
  return serializeDeckEntriesToText(entries);
}

/**
 * Removes an entry by its exact (normalized) name from raw decklist text.
 * Used when the player chooses to delete an unresolved/ghost line.
 */
export function removeCardEntryFromDecklist(rawText, entryName, targetZone = '') {
  const targetLow = normalizeCardLookupName(entryName).toLowerCase();
  if (!targetLow) return String(rawText || '');
  const entries = parseDecklistText(rawText).filter(e => {
    const zone = e.isWishlist ? 'wishlist' : (e.isSideboard ? 'sideboard' : 'main');
    if (targetZone && zone !== targetZone) return true;
    return normalizeCardLookupName(e.name).toLowerCase() !== targetLow;
  });
  return serializeDeckEntriesToText(entries);
}

/**
 * Replaces an unresolved/old entry in-place with a chosen Scryfall card (preserving zone/flags).
 */
export function replaceCardEntryInDecklist(rawText, oldEntryName, newCardName, { set = '', collectorNumber = '', targetZone = '' } = {}) {
  const oldLow = normalizeCardLookupName(oldEntryName).toLowerCase();
  const cleanNew = normalizeCardLookupName(newCardName);
  if (!oldLow || !cleanNew) return String(rawText || '');
  const entries = parseDecklistText(rawText);
  let replaced = false;
  for (const e of entries) {
    const zone = e.isWishlist ? 'wishlist' : (e.isSideboard ? 'sideboard' : 'main');
    if (targetZone && zone !== targetZone) continue;
    if (normalizeCardLookupName(e.name).toLowerCase() === oldLow) {
      e.name = cleanNew;
      e.set = String(set || '').toLowerCase();
      e.collectorNumber = String(collectorNumber || '');
      replaced = true;
    }
  }
  if (!replaced) return String(rawText || '');
  // Re-parse after serializing so if the new name already existed in the same zone, quantities merge cleanly
  return serializeDeckEntriesToText(parseDecklistText(serializeDeckEntriesToText(entries)));
}

/**
 * Player-driven duplicate variant resolution: keeps `keepEntryName` intact (preserving its
 * exact set/collectorNumber and text line) and removes the other duplicate variant lines in `zone`.
 */
export function keepPreferredVariantInDecklist(rawText, keepEntryName, removeEntryNames = [], { set = '', collectorNumber = '', zone = 'main' } = {}) {
  const keepLow = normalizeCardLookupName(keepEntryName).toLowerCase();
  const removeSet = new Set(
    (Array.isArray(removeEntryNames) ? removeEntryNames : [])
      .map(n => normalizeCardLookupName(n).toLowerCase())
      .filter(n => n && n !== keepLow)
  );
  if (!keepLow || !removeSet.size) return String(rawText || '');
  const entries = parseDecklistText(rawText);
  let keptFound = false;
  const filtered = [];
  for (const e of entries) {
    const eZone = e.isWishlist ? 'wishlist' : (e.isSideboard ? 'sideboard' : 'main');
    const eLow = normalizeCardLookupName(e.name).toLowerCase();
    if (eZone === zone && removeSet.has(eLow)) {
      continue;
    }
    if (eZone === zone && eLow === keepLow) {
      keptFound = true;
      const nextEntry = { ...e };
      if (!nextEntry.set && set) {
        nextEntry.set = String(set).toLowerCase();
        nextEntry.collectorNumber = String(collectorNumber || '');
      }
      filtered.push(nextEntry);
    } else {
      filtered.push(e);
    }
  }
  if (!keptFound) return String(rawText || '');
  return serializeDeckEntriesToText(filtered);
}

/**
 * Moves a card cleanly from one zone ('main' | 'sideboard' | 'wishlist') to another.
 */
export function moveCardZoneInDecklist(rawText, cardName, fromZone, toZone) {
  const targetLow = String(cardName || '').trim().toLowerCase();
  if (!targetLow || fromZone === toZone) return String(rawText || '');
  const entries = parseDecklistText(rawText);
  const srcIdx = entries.findIndex(e => {
    const z = e.isWishlist ? 'wishlist' : (e.isSideboard ? 'sideboard' : 'main');
    return z === fromZone && e.name.toLowerCase() === targetLow;
  });
  if (srcIdx < 0) return String(rawText || '');
  const [moved] = entries.splice(srcIdx, 1);
  const movedEntry = {
    ...moved,
    isCommander: false,
    isCompanion: false,
    isSideboard: toZone === 'sideboard',
    isWishlist: toZone === 'wishlist'
  };
  const dstIdx = entries.findIndex(e => {
    const z = e.isWishlist ? 'wishlist' : (e.isSideboard ? 'sideboard' : 'main');
    return z === toZone && !e.isCommander && e.name.toLowerCase() === targetLow;
  });
  if (dstIdx >= 0) {
    entries[dstIdx].qty = Math.min(99, entries[dstIdx].qty + movedEntry.qty);
  } else {
    entries.push(movedEntry);
  }
  return serializeDeckEntriesToText(entries);
}

/**
 * Replaces Basic Land quantities in Main Deck according to { Plains, Island, Swamp, Mountain, Forest, Wastes }.
 */
export function applyAutoBasicsToDecklist(rawText, basicCountsMap) {
  const BASIC_NAMES = new Set(['plains', 'island', 'swamp', 'mountain', 'forest', 'wastes', 'snow-covered plains', 'snow-covered island', 'snow-covered swamp', 'snow-covered mountain', 'snow-covered forest']);
  const entries = parseDecklistText(rawText).filter(e => {
    const isMain = !e.isWishlist && !e.isSideboard && !e.isCommander && !e.isCompanion;
    if (isMain && BASIC_NAMES.has(e.name.toLowerCase())) return false;
    return true;
  });
  for (const [landName, count] of Object.entries(basicCountsMap || {})) {
    const q = Math.max(0, Math.floor(Number(count) || 0));
    if (q > 0) {
      entries.push({ qty: q, name: landName, set: '', collectorNumber: '', isCommander: false, isCompanion: false, isSideboard: false, isWishlist: false });
    }
  }
  return serializeDeckEntriesToText(entries);
}

/**
 * Removes all entries matching `cardName` inside a specific zone ('wishlist' | 'sideboard').
 */
export function removeCardFromDecklistZone(rawText, targetZone, cardName) {
  const targetLow = String(cardName || '').trim().toLowerCase();
  if (!targetLow) return String(rawText || '');
  const lines = String(rawText || '').replace(/\r\n/g, '\n').split('\n');
  const out = [];
  let section = 'main';

  for (const rawLine of lines) {
    const line = rawLine.trim();
    if (HEADER_SIDEBOARD_RE.test(line)) { section = 'sideboard'; out.push(rawLine); continue; }
    if (HEADER_WISHLIST_RE.test(line)) { section = 'wishlist'; out.push(rawLine); continue; }
    if (HEADER_COMMANDER_RE.test(line)) { section = 'commander'; out.push(rawLine); continue; }
    if (HEADER_COMPANION_RE.test(line)) { section = 'companion'; out.push(rawLine); continue; }
    if (HEADER_MAIN_RE.test(line)) { section = 'main'; out.push(rawLine); continue; }

    if (line && !line.startsWith('//')) {
      const hasWishTag = /#wishlist|#maybeboard|#considering/i.test(line);
      const hasSbTag = /\*SB\*|#sideboard|#reserva/i.test(line);
      const effectiveZone = (section === 'wishlist' || hasWishTag) ? 'wishlist'
        : ((section === 'sideboard' || hasSbTag) ? 'sideboard' : 'main');
      const matchesZone = (targetZone === 'wishlist' && (effectiveZone === 'wishlist' || effectiveZone === 'sideboard'))
        || (targetZone === 'sideboard' && effectiveZone === 'sideboard');
      if (matchesZone) {
        const qtyMatch = line.match(/^(\d+)\s*x?\s+(.+)$/i);
        const spec = daExtractPrintSpec(qtyMatch ? qtyMatch[2].trim() : line);
        if (spec.name.toLowerCase() === targetLow) continue;
      }
    }
    out.push(rawLine);
  }
  return out.join('\n').replace(/\n{3,}/g, '\n\n').trim() + '\n';
}

export const DA_SAMPLE_DECKLIST = `Commander
1 Edgar Markov

Deck
1 Sol Ring
1 Arcane Signet
1 Orzhov Signet
1 Boros Signet
1 Rakdos Signet
1 Talisman of Hierarchy
1 Talisman of Indulgence
1 Talisman of Conviction
1 Dark Ritual
1 Fellwar Stone
1 Mind Stone
1 Wayfarer's Bauble
1 Skullclamp
1 Necropotence
1 Phyrexian Arena
1 Esper Sentinel
1 Night's Whisper
1 Sign in Blood
1 Read the Bones
1 Bolas's Citadel
1 Swords to Plowshares
1 Path to Exile
1 Anguished Unmaking
1 Generous Gift
1 Despark
1 Vandalblast
1 Wear // Tear
1 Terminate
1 Deflecting Swat
1 Teferi's Protection
1 Flawless Maneuver
1 Blasphemous Act
1 Toxic Deluge
1 Damn
1 Farewell
1 Demonic Tutor
1 Vampiric Tutor
1 Enlightened Tutor
1 Diabolic Intent
1 Vampire of the Dire Moon
1 Viscera Seer
1 Falkenrath Pit Fighter
1 Indulgent Aristocrat
1 Knight of the Ebon Legion
1 Shadow Alley Denizen
1 Voldaren Epicure
1 Blood Artist
1 Cruel Celebrant
1 Cordial Vampire
1 Legion Lieutenant
1 Dusk Legion Zealot
1 Gifted Aetherborn
1 Vampire Socialite
1 Captivating Vampire
1 Stromkirk Captain
1 Drana, Liberator of Malakir
1 Vito, Thorn of the Dusk Rose
1 Welcoming Vampire
1 Sanctum Seeker
1 Twilight Prophet
1 Elenda, the Dusk Rose
1 Olivia's Wrath
1 Malakir Bloodwitch
1 Champion of Dusk
1 Shared Animosity
1 Impact Tremors
1 Command Tower
1 Path of Ancestry
1 Exotic Orchard
1 Godless Shrine
1 Blood Crypt
1 Sacred Foundry
1 Marsh Flats
1 Bloodstained Mire
1 Arid Mesa
1 Savai Triome
1 Vault of Champions
1 Luxury Suite
1 Spectator Seating
1 Caves of Koilos
1 Sulfurous Springs
1 Battlefield Forge
1 Isolated Chapel
1 Dragonskull Summit
1 Clifftop Retreat
1 Haunted Ridge
1 Shattered Sanctum
1 Sundown Pass
1 Bojuka Bog
1 Vault of the Archangel
1 Cavern of Souls
4 Swamp
3 Plains
2 Mountain`;
