import { STORAGE_KEYS, readString, writeString } from '../../services/storage/storage.service.js';

export const MTG_THEMES = [
  {
    key: 'default',
    group: 'default',
    pt: 'Padrão (Laguna)',
    en: 'Default (Laguna)',
    descPt: 'Sun-Washed Laguna · Clássico',
    descEn: 'Sun-Washed Laguna · Classic',
    colors: [],
    swatches: ['#F1D27A', '#E2A64B', '#4A5530'],
    themeColor: '#F1D27A'
  },
  {
    key: 'midnight',
    group: 'default',
    isDark: true,
    pt: 'Modo Escuro (Midnight)',
    en: 'Dark Mode (Midnight)',
    descPt: 'Periwinkle · Estelar · Obsidiana',
    descEn: 'Periwinkle · Starlight · Obsidian',
    colors: [],
    swatches: ['#53589A', '#B8CEE2', '#161823'],
    themeColor: '#161823'
  },
  // 2-Color Ravnica Guilds (10)
  {
    key: 'azorius',
    group: 'guild',
    pt: 'Azorius',
    en: 'Azorius',
    descPt: 'Branco · Azul (WU)',
    descEn: 'White · Blue (WU)',
    colors: ['W', 'U'],
    swatches: ['#9EC5E5', '#F4E4B6', '#1C3144'],
    themeColor: '#9EC5E5'
  },
  {
    key: 'dimir',
    group: 'guild',
    pt: 'Dimir',
    en: 'Dimir',
    descPt: 'Azul · Preto (UB)',
    descEn: 'Blue · Black (UB)',
    colors: ['U', 'B'],
    swatches: ['#8EA4C4', '#3A4E6C', '#1B2333'],
    themeColor: '#8EA4C4'
  },
  {
    key: 'rakdos',
    group: 'guild',
    pt: 'Rakdos',
    en: 'Rakdos',
    descPt: 'Preto · Vermelho (BR)',
    descEn: 'Black · Red (BR)',
    colors: ['B', 'R'],
    swatches: ['#E66E5E', '#47262B', '#2E1618'],
    themeColor: '#E66E5E'
  },
  {
    key: 'gruul',
    group: 'guild',
    pt: 'Gruul',
    en: 'Gruul',
    descPt: 'Vermelho · Verde (RG)',
    descEn: 'Red · Green (RG)',
    colors: ['R', 'G'],
    swatches: ['#E5894B', '#8EB56B', '#322419'],
    themeColor: '#E5894B'
  },
  {
    key: 'selesnya',
    group: 'guild',
    pt: 'Selesnya',
    en: 'Selesnya',
    descPt: 'Verde · Branco (WG)',
    descEn: 'Green · White (WG)',
    colors: ['W', 'G'],
    swatches: ['#A7CE86', '#F2E4B5', '#233824'],
    themeColor: '#A7CE86'
  },
  {
    key: 'orzhov',
    group: 'guild',
    pt: 'Orzhov',
    en: 'Orzhov',
    descPt: 'Branco · Preto (WB)',
    descEn: 'White · Black (WB)',
    colors: ['W', 'B'],
    swatches: ['#D7C49E', '#4A4052', '#231E26'],
    themeColor: '#D7C49E'
  },
  {
    key: 'izzet',
    group: 'guild',
    pt: 'Izzet',
    en: 'Izzet',
    descPt: 'Azul · Vermelho (UR)',
    descEn: 'Blue · Red (UR)',
    colors: ['U', 'R'],
    swatches: ['#6BA8E5', '#EC7755', '#1F2544'],
    themeColor: '#6BA8E5'
  },
  {
    key: 'golgari',
    group: 'guild',
    pt: 'Golgari',
    en: 'Golgari',
    descPt: 'Preto · Verde (BG)',
    descEn: 'Black · Green (BG)',
    colors: ['B', 'G'],
    swatches: ['#8FB06A', '#48543C', '#222B1E'],
    themeColor: '#8FB06A'
  },
  {
    key: 'boros',
    group: 'guild',
    pt: 'Boros',
    en: 'Boros',
    descPt: 'Vermelho · Branco (WR)',
    descEn: 'Red · White (WR)',
    colors: ['W', 'R'],
    swatches: ['#EE7B5C', '#F5D88E', '#3D1C19'],
    themeColor: '#EE7B5C'
  },
  {
    key: 'simic',
    group: 'guild',
    pt: 'Simic',
    en: 'Simic',
    descPt: 'Verde · Azul (UG)',
    descEn: 'Green · Blue (UG)',
    colors: ['U', 'G'],
    swatches: ['#6EC2B5', '#9BD08F', '#173332'],
    themeColor: '#6EC2B5'
  },
  // 3-Color Shards of Alara (5)
  {
    key: 'bant',
    group: 'shard',
    pt: 'Bant',
    en: 'Bant',
    descPt: 'Branco · Azul · Verde (WUG)',
    descEn: 'White · Blue · Green (WUG)',
    colors: ['W', 'U', 'G'],
    swatches: ['#7EC3DC', '#B6D88C', '#F2E4B5'],
    themeColor: '#7EC3DC'
  },
  {
    key: 'esper',
    group: 'shard',
    pt: 'Esper',
    en: 'Esper',
    descPt: 'Branco · Azul · Preto (WUB)',
    descEn: 'White · Blue · Black (WUB)',
    colors: ['W', 'U', 'B'],
    swatches: ['#8AB6DE', '#3F475E', '#E5DFD0'],
    themeColor: '#8AB6DE'
  },
  {
    key: 'grixis',
    group: 'shard',
    pt: 'Grixis',
    en: 'Grixis',
    descPt: 'Azul · Preto · Vermelho (UBR)',
    descEn: 'Blue · Black · Red (UBR)',
    colors: ['U', 'B', 'R'],
    swatches: ['#DF5E5A', '#38446E', '#24192B'],
    themeColor: '#DF5E5A'
  },
  {
    key: 'jund',
    group: 'shard',
    pt: 'Jund',
    en: 'Jund',
    descPt: 'Preto · Vermelho · Verde (BRG)',
    descEn: 'Black · Red · Green (BRG)',
    colors: ['B', 'R', 'G'],
    swatches: ['#DF7144', '#627F46', '#29211A'],
    themeColor: '#DF7144'
  },
  {
    key: 'naya',
    group: 'shard',
    pt: 'Naya',
    en: 'Naya',
    descPt: 'Vermelho · Verde · Branco (RGW)',
    descEn: 'Red · Green · White (RGW)',
    colors: ['R', 'G', 'W'],
    swatches: ['#95C46A', '#EB8652', '#F4DF9B'],
    themeColor: '#95C46A'
  },
  // 3-Color Clans / Wedges of Tarkir (5)
  {
    key: 'abzan',
    group: 'wedge',
    pt: 'Abzan',
    en: 'Abzan',
    descPt: 'Branco · Preto · Verde (WBG)',
    descEn: 'White · Black · Green (WBG)',
    colors: ['W', 'B', 'G'],
    swatches: ['#9AB87A', '#D8C798', '#252A20'],
    themeColor: '#9AB87A'
  },
  {
    key: 'jeskai',
    group: 'wedge',
    pt: 'Jeskai',
    en: 'Jeskai',
    descPt: 'Azul · Vermelho · Branco (URW)',
    descEn: 'Blue · Red · White (URW)',
    colors: ['U', 'R', 'W'],
    swatches: ['#E66F58', '#7EB3E2', '#F4E7C8'],
    themeColor: '#E66F58'
  },
  {
    key: 'sultai',
    group: 'wedge',
    pt: 'Sultai',
    en: 'Sultai',
    descPt: 'Preto · Verde · Azul (BGU)',
    descEn: 'Black · Green · Blue (BGU)',
    colors: ['B', 'G', 'U'],
    swatches: ['#5DB3A4', '#3A5448', '#84B56C'],
    themeColor: '#5DB3A4'
  },
  {
    key: 'mardu',
    group: 'wedge',
    pt: 'Mardu',
    en: 'Mardu',
    descPt: 'Vermelho · Branco · Preto (RWB)',
    descEn: 'Red · White · Black (RWB)',
    colors: ['R', 'W', 'B'],
    swatches: ['#DE6154', '#E6D3A7', '#2C1B1E'],
    themeColor: '#DE6154'
  },
  {
    key: 'temur',
    group: 'wedge',
    pt: 'Temur',
    en: 'Temur',
    descPt: 'Verde · Azul · Vermelho (GUR)',
    descEn: 'Green · Blue · Red (GUR)',
    colors: ['G', 'U', 'R'],
    swatches: ['#68B2C8', '#E58352', '#6CA368'],
    themeColor: '#68B2C8'
  }
];

export function getThemeDef(key) {
  return MTG_THEMES.find(t => t.key === key) || MTG_THEMES[0];
}

export function prefersSystemDark() {
  if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') return false;
  try {
    return Boolean(window.matchMedia('(prefers-color-scheme: dark)').matches);
  } catch (_) {
    return false;
  }
}

export function isDarkTheme(key) {
  return key === 'midnight';
}

export function hasExplicitThemeChoice() {
  const saved = readString(STORAGE_KEYS.THEME, '').trim();
  if (!saved || saved === 'auto') return false;
  if (!MTG_THEMES.some(t => t.key === saved)) return false;
  // Legacy 'default' written before dark mode existed is treated as automatic unless explicitly chosen
  if (saved === 'default') {
    return readString(STORAGE_KEYS.THEME_EXPLICIT, '') === '1';
  }
  return true;
}

export function loadTheme() {
  if (hasExplicitThemeChoice()) {
    return readString(STORAGE_KEYS.THEME, 'default').trim();
  }
  return prefersSystemDark() ? 'midnight' : 'default';
}

export function saveTheme(key, { explicit = true } = {}) {
  if (key === 'auto') {
    writeString(STORAGE_KEYS.THEME_EXPLICIT, '0', { silent: true });
    writeString(STORAGE_KEYS.THEME, 'auto');
    return;
  }
  const safe = MTG_THEMES.some(t => t.key === key) ? key : 'default';
  writeString(STORAGE_KEYS.THEME_EXPLICIT, explicit ? '1' : '0', { silent: true });
  writeString(STORAGE_KEYS.THEME, safe);
}

export function initSystemThemeListener(onSystemThemeChange) {
  if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') return;
  try {
    const mq = window.matchMedia('(prefers-color-scheme: dark)');
    const handler = evt => {
      if (hasExplicitThemeChoice()) return;
      const nextKey = evt.matches ? 'midnight' : 'default';
      if (typeof onSystemThemeChange === 'function') onSystemThemeChange(nextKey);
    };
    if (typeof mq.addEventListener === 'function') mq.addEventListener('change', handler);
    else if (typeof mq.addListener === 'function') mq.addListener(handler);
  } catch (_) {}
}

export function applyTheme(key) {
  const def = getThemeDef(key);
  if (typeof document !== 'undefined') {
    const root = document.documentElement;
    const isDark = def.key === 'midnight';
    if (root) {
      if (def.key === 'default') root.removeAttribute('data-theme');
      else root.setAttribute('data-theme', def.key);
      // Explicitly lock color-scheme so Chrome Android / Samsung Internet NEVER force-invert our palette
      root.style.colorScheme = isDark ? 'dark' : 'only light';
    }
    if (document.body) {
      if (def.key === 'default') document.body.removeAttribute('data-theme');
      else document.body.setAttribute('data-theme', def.key);
    }
    const csMeta = document.querySelector('meta[name="color-scheme"]');
    if (csMeta) csMeta.setAttribute('content', isDark ? 'dark' : 'only light');
    const meta = document.querySelector('meta[name="theme-color"]');
    if (meta) meta.setAttribute('content', def.themeColor);
  }
  return def;
}
