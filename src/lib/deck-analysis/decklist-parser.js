// ============================================================================
// Decklist Text Parser (Moxfield / Archidekt / MTGO / Arena / plain .txt)
// Captures optional Set Code + Collector Number (e.g. "(PKHM) 221s") for exact art.
// ============================================================================
function daExtractPrintSpec(rawTail) {
  let text = String(rawTail || '')
    .replace(/\*CMDR\*/gi, '')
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
  let section = 'main';
  let commanderName = '';

  for (const rawLine of lines) {
    const line = rawLine.trim();
    if (!line || line.startsWith('//')) continue;

    if (/^(?:sideboard|maybeboard|considering)\b/i.test(line)) {
      section = 'skip';
      continue;
    }
    if (/^(?:commanders?|comandantes?)\b/i.test(line)) {
      section = 'commander';
      const inline = line.replace(/^(?:commanders?|comandantes?)\s*:?\s*/i, '').trim();
      if (inline) {
        const cleaned = inline.replace(/^\d+x?\s+/i, '').trim();
        const spec = daExtractPrintSpec(cleaned);
        if (spec.name) {
          commanderName = spec.name;
          entries.push({ qty: 1, name: spec.name, set: spec.set, collectorNumber: spec.collectorNumber, isCommander: true });
        }
      }
      continue;
    }
    if (/^(?:deck|mainboard|main\s*deck|lista|cartas)\b/i.test(line)) {
      section = 'main';
      continue;
    }
    if (section === 'skip') continue;

    const qtyMatch = line.match(/^(\d+)\s*x?\s+(.+)$/i);
    const qty = qtyMatch ? Math.max(1, Math.min(99, parseInt(qtyMatch[1], 10))) : 1;
    const rawName = qtyMatch ? qtyMatch[2].trim() : line;
    const hasCmdTag = /\*CMDR\*|#commander|#comandante|\bcommander\b|\bcomandante\b/i.test(rawName);
    const spec = daExtractPrintSpec(rawName);

    if (!spec.name || spec.name.length < 2) continue;
    const isCmd = section === 'commander' || hasCmdTag;
    if (isCmd && !commanderName) commanderName = spec.name;
    entries.push({ qty, name: spec.name, set: spec.set, collectorNumber: spec.collectorNumber, isCommander: isCmd });
  }

  const merged = new Map();
  for (const e of entries) {
    const k = e.name.toLowerCase();
    const prev = merged.get(k);
    if (prev) {
      prev.qty += e.qty;
      if (e.isCommander) prev.isCommander = true;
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
1 Village Rites
1 Deadly Dispute
1 Welcoming Vampire
1 Swords to Plowshares
1 Path to Exile
1 Anguished Unmaking
1 Generous Gift
1 Despark
1 Terminate
1 Boros Charm
1 Teferi's Protection
1 Blasphemous Act
1 Toxic Deluge
1 Demonic Tutor
1 Vampiric Tutor
1 Vampire Lacerator
1 Viscera Seer
1 Blood Artist
1 Cruel Celebrant
1 Cordial Vampire
1 Legion Lieutenant
1 Stromkirk Captain
1 Captivating Vampire
1 Indulgent Aristocrat
1 Falkenrath Pit Fighter
1 Knight of the Ebon Legion
1 Vampire of the Dire Moon
1 Gifted Aetherborn
1 Vampire Socialite
1 Drana, Liberator of Malakir
1 Vito, Thorn of the Dusk Rose
1 Elenda, the Dusk Rose
1 Twilight Prophet
1 Olivia's Wrath
1 Shared Animosity
1 Impact Tremors
1 Purphoros, God of the Forge
1 Sanctum Seeker
1 Malakir Bloodwitch
1 Champion of Dusk
1 Patron of the Vein
1 Butcher of Malakir
1 Anointed Procession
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
1 Spectator Seating
1 Luxury Suite
1 Isolated Chapel
1 Dragonskull Summit
1 Clifftop Retreat
1 Caves of Koilos
1 Sulfurous Springs
1 Battlefield Forge
1 Nomad Outpost
1 Bojuka Bog
1 Urborg, Tomb of Yawgmoth
7 Swamp
4 Plains
4 Mountain`;
