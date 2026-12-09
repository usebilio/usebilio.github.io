// ============================================================================
// Decklist Text Parser (Moxfield / Archidekt / MTGO / Arena / plain .txt)
// Captures optional Set Code + Collector Number (e.g. "(PKHM) 221s") for exact art,
// plus Commander, Companion (#101), Sideboard (15), and Wishlist/Considering sections.
// ============================================================================
function daExtractPrintSpec(rawTail) {
  let text = String(rawTail || '')
    .replace(/\*CMDR\*/gi, '')
    .replace(/\*CMPN\*/gi, '')
    .replace(/\*SB\*/gi, '')
    .replace(/\*[A-Z]+\*/g, '')
    .replace(/\s+#[^\s]+/g, '')
    .replace(/\s+\[[^\]]+\]/g, '')
    .replace(/\s+\^[^\^]+\^/g, '')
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

  return { name: text.trim(), set, collectorNumber };
}

export function parseDecklistText(rawText) {
  const lines = String(rawText || '').replace(/\r\n/g, '\n').split('\n');
  const entries = [];
  let section = 'main'; // 'commander' | 'companion' | 'main' | 'sideboard' | 'wishlist'

  for (const rawLine of lines) {
    const line = rawLine.trim();
    if (!line || line.startsWith('//')) continue;

    if (/^(?:sideboard|reserva)\b/i.test(line)) {
      section = 'sideboard';
      continue;
    }
    if (/^(?:wishlist|maybeboard|considering|futuras?\s*mudan[çc]as?)\b/i.test(line)) {
      section = 'wishlist';
      continue;
    }
    if (/^(?:commanders?|comandantes?)\b/i.test(line)) {
      section = 'commander';
      const inline = line.replace(/^(?:commanders?|comandantes?)\s*:?\s*/i, '').trim();
      if (inline) {
        const cleaned = inline.replace(/^\d+x?\s+/i, '').trim();
        const spec = daExtractPrintSpec(cleaned);
        if (spec.name) {
          entries.push({ qty: 1, name: spec.name, set: spec.set, collectorNumber: spec.collectorNumber, isCommander: true, isCompanion: false, isSideboard: false, isWishlist: false });
        }
      }
      continue;
    }
    if (/^(?:companions?|companheiros?)\b/i.test(line)) {
      section = 'companion';
      const inline = line.replace(/^(?:companions?|companheiros?)\s*:?\s*/i, '').trim();
      if (inline) {
        const cleaned = inline.replace(/^\d+x?\s+/i, '').trim();
        const spec = daExtractPrintSpec(cleaned);
        if (spec.name) {
          entries.push({ qty: 1, name: spec.name, set: spec.set, collectorNumber: spec.collectorNumber, isCommander: false, isCompanion: true, isSideboard: false, isWishlist: false });
        }
      }
      continue;
    }
    if (/^(?:deck|mainboard|main\s*deck|lista|cartas)\b/i.test(line)) {
      section = 'main';
      continue;
    }

    const qtyMatch = line.match(/^(\d+)\s*x?\s+(.+)$/i);
    const qty = qtyMatch ? Math.max(1, Math.min(99, parseInt(qtyMatch[1], 10))) : 1;
    const rawName = qtyMatch ? qtyMatch[2].trim() : line;
    const hasCmdTag = /\*CMDR\*|#commander|#comandante|\bcommander\b|\bcomandante\b/i.test(rawName);
    const hasCompTag = /\*CMPN\*|#companion|#companheiro/i.test(rawName);
    const hasSbTag = /\*SB\*|#sideboard|#reserva/i.test(rawName);
    const hasWishTag = /#wishlist|#maybeboard|#considering/i.test(rawName);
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
    ? /^(?:wishlist|maybeboard|considering|futuras?\s*mudan[çc]as?)\b/i
    : (sectionHeader.toLowerCase() === 'sideboard'
      ? /^(?:sideboard|reserva)\b/i
      : /^(?:deck|mainboard|main\s*deck|lista|cartas)\b/i);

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
      if (/^(?:commanders?|comandantes?|companions?|companheiros?|deck|mainboard|main\s*deck|sideboard|reserva|wishlist|maybeboard|considering|futuras?\s*mudan[çc]as?)\b/i.test(t)) {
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
  return `${base ? `${base}\n\n` : ''}${sectionHeader}\n${formatted}\n`;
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
    if (/^(?:sideboard|reserva)\b/i.test(line)) { section = 'sideboard'; out.push(rawLine); continue; }
    if (/^(?:wishlist|maybeboard|considering|futuras?\s*mudan[çc]as?)\b/i.test(line)) { section = 'wishlist'; out.push(rawLine); continue; }
    if (/^(?:commanders?|comandantes?)\b/i.test(line)) { section = 'commander'; out.push(rawLine); continue; }
    if (/^(?:companions?|companheiros?)\b/i.test(line)) { section = 'companion'; out.push(rawLine); continue; }
    if (/^(?:deck|mainboard|main\s*deck|lista|cartas)\b/i.test(line)) { section = 'main'; out.push(rawLine); continue; }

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
