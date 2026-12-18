/**
 * Handcrafted minimalist SVG icon library for Bilio's Life Counter.
 * Matches Bilio's Neo-Brutalist graphic style (crisp 2.2px rounded strokes,
 * geometric forms, zero platform emojis).
 */

const LC_ICON_PATHS = Object.freeze({
  // Crossed swords (Commander Damage)
  cmd: '<path d="M14.5 17.5L3 6V3h3l11.5 11.5"/><path d="M13 19l6-6"/><path d="M16 16l4 4"/><path d="M19 21l2-2"/><path d="M14.5 6.5L18 3h3v3l-3.5 3.5"/><path d="M5 14l4 4"/><path d="M7 17l-3 3"/><path d="M3 19l2 2"/>',
  // Poison drop / toxic vial
  poison: '<path d="M12 3.5C12 3.5 6.5 10 6.5 14.2a5.5 5.5 0 0 0 11 0C17.5 10 12 3.5 12 3.5z"/><circle cx="10.3" cy="14.6" r="1.1" fill="currentColor" stroke="none"/><circle cx="13.7" cy="14.6" r="1.1" fill="currentColor" stroke="none"/>',
  // Minimalist skull (K.O. / Defeated)
  skull: '<path d="M12 3.5c-4.4 0-7.5 3-7.5 7 0 2.4 1.1 4.4 2.8 5.6V19a1.5 1.5 0 0 0 1.5 1.5h6.4a1.5 1.5 0 0 0 1.5-1.5v-2.9c1.7-1.2 2.8-3.2 2.8-5.6 0-4-3.1-7-7.5-7z"/><circle cx="9.3" cy="11.2" r="1.35" fill="currentColor" stroke="none"/><circle cx="14.7" cy="11.2" r="1.35" fill="currentColor" stroke="none"/><path d="M10.5 17.5v3M13.5 17.5v3"/>',
  // Minimalist flag (Concede / Eu concedo)
  flag: '<path d="M5 3.5v17"/><path d="M5 4.5h11.5l-2.4 4.2 2.4 4.3H5"/>',
  // Shield (Immune / Alive)
  shield: '<path d="M12 3.2L5 6.2v5.4c0 4.6 3 8.4 7 9.6 4-1.2 7-5 7-9.6V6.2L12 3.2z"/><polyline points="9.2 12.2 11.2 14.2 15.2 9.8"/>',
  // 3-point Crown (The Monarch & Starting Player)
  crown: '<path d="M3.5 17.5L5.2 7.5L9.6 11.8L12 6.2L14.4 11.8L18.8 7.5L20.5 17.5H3.5z"/><line x1="4.5" y1="20" x2="19.5" y2="20"/>',
  // Initiative emblem (Dungeon Shield + Bilio Spark)
  initiative: '<path d="M12 3L5.5 6v5.5c0 4.4 2.8 8 6.5 9.5 3.7-1.5 6.5-5.1 6.5-9.5V6L12 3z"/><path d="M12 8.2l1 2.3 2.3 1-2.3 1-1 2.3-1-2.3-2.3-1 2.3-1z" fill="currentColor" stroke="none"/>',
  // City's Blessing (Classical Temple)
  temple: '<polygon points="12 4 3.5 9 20.5 9"/><line x1="6" y1="9" x2="6" y2="17.5"/><line x1="10" y1="9" x2="10" y2="17.5"/><line x1="14" y1="9" x2="14" y2="17.5"/><line x1="18" y1="9" x2="18" y2="17.5"/><line x1="3.5" y1="20" x2="20.5" y2="20"/>',
  // The Ring (Band + 4-point Spark)
  ring: '<circle cx="12" cy="13.5" r="6.2"/><path d="M12 3.2l.9 2.1 2.1.9-2.1.9-.9 2.1-.9-2.1-2.1-.9 2.1-.9z" fill="currentColor" stroke="none"/>',
  // Gear (Table Setup)
  gear: '<circle cx="12" cy="12" r="3"/><circle cx="12" cy="12" r="7"/><path d="M12 2.5v2.5M12 19v2.5M2.5 12H5M19 12h2.5M5.3 5.3l1.8 1.8M16.9 16.9l1.8 1.8M18.7 5.3l-1.8 1.8M7.1 16.9l-1.8 1.8"/>',
  // Medallion / Token
  token: '<circle cx="12" cy="9.8" r="5.5"/><path d="M9 14.8l-1.5 5.7L12 18.4l4.5 2.1-1.5-5.7"/>',
  // Polyhedral Dice icon (D20 outline)
  dice: '<polygon points="12 2.8 20.2 7.5 20.2 16.5 12 21.2 3.8 16.5 3.8 7.5"/><polygon points="12 6.8 16.8 15.4 7.2 15.4" stroke-width="1.6"/>',
  // Coin with Bilio 4-point Spark
  coin: '<circle cx="12" cy="12" r="8.5"/><path d="M12 7.2l1.2 3.6 3.6 1.2-3.6 1.2L12 16.8l-1.2-3.6-3.6-1.2 3.6-1.2z" fill="currentColor" stroke="none"/>',
  // Random Player silhouette
  user: '<circle cx="12" cy="8.2" r="3.6"/><path d="M5 19.5c.8-3.4 3.4-5.2 7-5.2s6.2 1.8 7 5.2"/>',
  // Game History / Log
  history: '<rect x="4.5" y="3.5" width="15" height="17" rx="2.5"/><line x1="8.5" y1="8.5" x2="15.5" y2="8.5"/><line x1="8.5" y1="12.2" x2="15.5" y2="12.2"/><line x1="8.5" y1="15.9" x2="12.8" y2="15.9"/>',
  // Day (Sun)
  sun: '<circle cx="12" cy="12" r="4.2"/><line x1="12" y1="3" x2="12" y2="5.2"/><line x1="12" y1="18.8" x2="12" y2="21"/><line x1="3" y1="12" x2="5.2" y2="12"/><line x1="18.8" y1="12" x2="21" y2="12"/><line x1="5.6" y1="5.6" x2="7.2" y2="7.2"/><line x1="16.8" y1="16.8" x2="18.4" y2="18.4"/><line x1="18.4" y1="5.6" x2="16.8" y2="7.2"/><line x1="7.2" y1="16.8" x2="5.6" y2="18.4"/>',
  // Night (Crescent Moon)
  moon: '<path d="M19.2 14.8A7.6 7.6 0 0 1 9.2 4.8a7.8 7.8 0 1 0 10 10z"/>',
  // Battery Saving Mode & Screen Controls
  battery: '<rect x="3.2" y="7" width="15.2" height="10" rx="2.2"/><line x1="21" y1="10.2" x2="21" y2="13.8"/><polyline points="11.4 9.5 9.6 12.2 12.2 12.2 10.4 14.8"/>',
  screenLock: '<rect x="6" y="2.8" width="12" height="18.4" rx="2.4"/><rect x="9.2" y="11" width="5.6" height="4.4" rx="1"/><path d="M10.4 11V9.4a1.6 1.6 0 0 1 3.2 0V11"/>',
  screenAwake: '<circle cx="12" cy="10.2" r="4.5"/><path d="M9.6 14.5v2.2a1.2 1.2 0 0 0 1.2 1.2h2.4a1.2 1.2 0 0 0 1.2-1.2v-2.2"/><line x1="10" y1="20.5" x2="14" y2="20.5"/><line x1="12" y1="2.8" x2="12" y2="4"/>',
  // Stopwatch (Turn Timer)
  stopwatch: '<circle cx="12" cy="13.2" r="7"/><line x1="9.5" y1="3.5" x2="14.5" y2="3.5"/><line x1="12" y1="3.5" x2="12" y2="6.2"/><polyline points="12 10 12 13.4 14.8 14.8"/>',
  // Hourglass (Game Timer)
  hourglass: '<line x1="6" y1="3.5" x2="18" y2="3.5"/><line x1="6" y1="20.5" x2="18" y2="20.5"/><path d="M7.2 3.5v3.2c0 2.2 4.8 4 4.8 5.3s-4.8 3.1-4.8 5.3v3.2"/><path d="M16.8 3.5v3.2c0 2.2-4.8 4-4.8 5.3s4.8 3.1 4.8 5.3v3.2"/>',
  // Trophy (Victory)
  trophy: '<path d="M7 4.5h10v4.8a5 5 0 0 1-10 0V4.5z"/><path d="M7 6.5H4.2a2.2 2.2 0 0 0 0 4.4H7"/><path d="M17 6.5h2.8a2.2 2.2 0 0 1 0 4.4H17"/><line x1="12" y1="14.3" x2="12" y2="18.5"/><line x1="8.2" y1="19.5" x2="15.8" y2="19.5"/>',
  // Alert Triangle ("Você perdeu?")
  alert: '<path d="M10.6 4.4L3.4 17.2a1.6 1.6 0 0 0 1.4 2.4h14.4a1.6 1.6 0 0 0 1.4-2.4L13.4 4.4a1.6 1.6 0 0 0-2.8 0z"/><line x1="12" y1="9.5" x2="12" y2="13.5"/><circle cx="12" cy="16.5" r="1.1" fill="currentColor" stroke="none"/>',
  // Heart (Life gain / total) & cracked heart (Life loss)
  heart: '<path d="M12 19.6l-6.8-6.4a4.4 4.4 0 0 1 6.2-6.2l.6.6.6-.6a4.4 4.4 0 0 1 6.2 6.2L12 19.6z"/>',
  heartLoss: '<path d="M12 19.6l-6.8-6.4a4.4 4.4 0 0 1 6.2-6.2l.6.6.6-.6a4.4 4.4 0 0 1 6.2 6.2L12 19.6z"/><path d="M12 8.2l-1.4 3 2.4 1.6-1.4 3"/>',
  // Layout / Tabletop Grid
  layout: '<rect x="3.5" y="3.5" width="7" height="7" rx="1.6"/><rect x="13.5" y="3.5" width="7" height="7" rx="1.6"/><rect x="3.5" y="13.5" width="7" height="7" rx="1.6"/><rect x="13.5" y="13.5" width="7" height="7" rx="1.6"/>',
  // Spark / Revive / Card / Search
  spark: '<path d="M12 3.2l2.1 6.7 6.7 2.1-6.7 2.1L12 20.8l-2.1-6.7-6.7-2.1 6.7-2.1z"/>',
  card: '<rect x="4.5" y="2.8" width="15" height="18.4" rx="2.2"/><rect x="7.5" y="5.8" width="9" height="6.8" rx="1"/><line x1="7.5" y1="15.8" x2="16.5" y2="15.8"/><line x1="7.5" y1="18.4" x2="13.2" y2="18.4"/>',
  search: '<circle cx="11" cy="11" r="6.8"/><line x1="16.2" y1="16.2" x2="20.5" y2="20.5"/>',
  // Undo / Reset / Arrows / Play / Pause / Check / Close
  undo: '<polyline points="9 7 4 12 9 17"/><path d="M4 12h10.5a4.5 4.5 0 0 1 0 9H12"/>',
  reset: '<polyline points="4 4 4 10 10 10"/><path d="M20 12a8 8 0 1 1-2.3-5.7L14 10"/>',
  arrowRight: '<line x1="5" y1="12" x2="19" y2="12"/><polyline points="13 6 19 12 13 18"/>',
  arrowLeft: '<line x1="19" y1="12" x2="5" y2="12"/><polyline points="11 6 5 12 11 18"/>',
  check: '<polyline points="5 12.5 9.8 17.2 19.2 7.5"/>',
  close: '<line x1="6" y1="6" x2="18" y2="18"/><line x1="18" y1="6" x2="6" y2="18"/>',
  play: '<polygon points="7 5 19 12 7 19" fill="currentColor"/>',
  pause: '<rect x="6.5" y="5" width="3.5" height="14" rx="1" fill="currentColor"/><rect x="14" y="5" width="3.5" height="14" rx="1" fill="currentColor"/>'
});

export function lcIcon(name, size = 15, extraClass = '') {
  const path = LC_ICON_PATHS[name] || LC_ICON_PATHS.spark;
  const cls = extraClass ? ` class="${extraClass}"` : '';
  return `<svg width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" style="display:inline-block;vertical-align:middle;flex-shrink:0;"${cls}>${path}</svg>`;
}

export function lcDieSvg(sides) {
  if (sides === 4) {
    return '<svg width="36" height="36" viewBox="0 0 40 40" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linejoin="round" aria-hidden="true"><polygon points="20,5 36,34 4,34"/><text x="20" y="28" text-anchor="middle" font-size="13" font-weight="900" fill="currentColor" stroke="none">4</text></svg>';
  }
  if (sides === 6) {
    return '<svg width="36" height="36" viewBox="0 0 40 40" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linejoin="round" aria-hidden="true"><rect x="6" y="6" width="28" height="28" rx="4"/><text x="20" y="25" text-anchor="middle" font-size="14" font-weight="900" fill="currentColor" stroke="none">6</text></svg>';
  }
  if (sides === 8) {
    return '<svg width="36" height="36" viewBox="0 0 40 40" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linejoin="round" aria-hidden="true"><polygon points="20,3 35,14 35,26 20,37 5,26 5,14"/><polyline points="5,14 20,26 35,14" stroke-width="1.4" opacity="0.5"/><text x="20" y="24" text-anchor="middle" font-size="13" font-weight="900" fill="currentColor" stroke="none">8</text></svg>';
  }
  if (sides === 10) {
    return '<svg width="36" height="36" viewBox="0 0 40 40" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linejoin="round" aria-hidden="true"><polygon points="20,3 36,18 20,37 4,18"/><line x1="4" y1="18" x2="36" y2="18" stroke-width="1.3" opacity="0.45"/><text x="20" y="24" text-anchor="middle" font-size="12" font-weight="900" fill="currentColor" stroke="none">10</text></svg>';
  }
  if (sides === 12) {
    return '<svg width="36" height="36" viewBox="0 0 40 40" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linejoin="round" aria-hidden="true"><polygon points="20,3 32,8 37,20 32,32 20,37 8,32 3,20 8,8"/><text x="20" y="25" text-anchor="middle" font-size="12" font-weight="900" fill="currentColor" stroke="none">12</text></svg>';
  }
  return '<svg width="36" height="36" viewBox="0 0 40 40" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linejoin="round" aria-hidden="true"><polygon points="20,3 35,11 35,29 20,37 5,29 5,11"/><polygon points="20,9 30,27 10,27" stroke-width="1.3" opacity="0.45"/><text x="20" y="25" text-anchor="middle" font-size="12" font-weight="900" fill="currentColor" stroke="none">20</text></svg>';
}
