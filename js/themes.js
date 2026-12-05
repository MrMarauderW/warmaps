// Army profiles. Each one changes how everything looks (colours, fonts, frames, backdrops and
// icons); the maps, data and tools stay exactly the same. All artwork here is original.
export const THEMES = {
  original: {
    name: 'Imperium',
    race: 'imperium', // the army this profile plays; the randomizer places one faction per profile
    tip: 'Soot-stained brass, candle-light and old parchment (fan-made, unofficial)',
    chart: {
      bg: '#110c07', stains: ['#2a1d10', '#1a130b', '#2e2214', '#0f0c08', '#3a2210'], grid: '#8a6a36', stars: '#e6d6b3',
      frame: 'brass', frameA: '#d8b46a', frameB: '#8a6a36', frameC: '#c9a052', dark: '#120d08', accent: '#c9a052',
      laneNeutral: '#a8916a', sunRays: '#c9a052', starGlyph: 'M0 -8L1.8 -1.8L8 0L1.8 1.8L0 8L-1.8 1.8L-8 0L-1.8 -1.8Z',
      pinIconMix: ['#000000', 0.35], overlay: { color: '#ff9a3c', opacity: 0.04, scan: false }, decor: 'grid', candles: true,
    },
    icons: {},
  },

  necron: {
    name: 'Necron',
    race: 'necrons',
    tip: 'Black stone and living-metal glow (fan-made, unofficial)',
    chart: {
      bg: '#050807', stains: ['#0d2418', '#08170f', '#102a1c', '#0a1a14'], grid: '#46f08a', stars: '#9effc8',
      frame: 'tomb', frameA: '#8affc0', frameB: '#1f8a52', frameC: '#46f08a', dark: '#040705', accent: '#46f08a',
      laneNeutral: '#3c7a5a', sunRays: '#46f08a', starGlyph: 'M0 -8L8 0L0 8L-8 0Z M0 -4L4 0L0 4L-4 0Z',
      pinIconMix: ['#ffffff', 0.15], overlay: { color: '#2bff8a', opacity: 0.07, scan: true }, decor: 'circuits',
    },
    icons: {
      fleet:     'M12 2 L18 20 L12 15 L6 20 Z M12 7 V13',
      fortress:  'M2 21H22 M4 21V17H20V21 M7 17V13H17V17 M10 13V9H14V13 M12 9V5',
      battle:    'M4 4L20 20 M20 4L4 20 M4 4H8 M4 4V8 M20 4H16 M20 4V8',
      objective: 'M12 3L21 12L12 21L3 12Z M12 8L16 12L12 16L8 12Z',
      relic:     'M12 2L16 8H8Z M8 8V20H16V8 M10 12H14 M10 16H14',
      outpost:   'M6 22V3 M6 4H17L14 8L17 12H6 M6 8H10',
      tomb:      'M2 20L12 4L22 20Z M7 20L12 12L17 20 M12 4V8',
      hazard:    'M12 3L22 20H2Z M12 9V14 M12 17V17.5',
      portal:    'M5 3H19V21H5Z M9 7H15V17H9Z M12 3V7 M12 17V21',
      note:      'M5 3H19V21H5Z M8 8H16 M8 12H16 M8 16H12',
      cursor:    'M5 3 L19 12 L12 13 L9 20 Z',
      star:      'M12 3L21 12L12 21L3 12Z M12 8L16 12L12 16L8 12Z',
      lane:      'M3 21h4v-4h-4z M17 7h4v-4h-4z M7 17L17 7',
      planet:    'M12 5L19 12L12 19L5 12Z M2 15H22',
      pin:       'M12 22L5 9H19Z M12 4V9 M9 4H15',
      trash:     'M4 6H20 M9 6V3H15V6 M6 6V21H18V6 M10 10V17 M14 10V17',
      brush:     'M4 20L10 14 M10 14L14 4L20 10L10 14',
      undo:      'M9 14 L4 9 L9 4 M4 9 H16 V19 H11',
      redo:      'M15 14 L20 9 L15 4 M20 9 H8 V19 H13',
    },
  },

  drukhari: {
    name: 'Drukhari',
    race: 'drukhari',
    tip: 'Barbed spires and violet shadow (fan-made, unofficial)',
    chart: {
      bg: '#0b0710', stains: ['#2a1035', '#1a0f2a', '#24082a', '#120a1f'], grid: '#c06cff', stars: '#e2c9ff',
      frame: 'thorn', frameA: '#e0b0ff', frameB: '#6a2a9a', frameC: '#c06cff', dark: '#08040c', accent: '#c06cff',
      laneNeutral: '#7a5a92', sunRays: '#3fe0c5', starGlyph: 'M0 -9C1.5 -3 3 -1.5 9 0C3 1.5 1.5 3 0 9C-1.5 3 -3 1.5 -9 0C-3 -1.5 -1.5 -3 0 -9Z',
      pinIconMix: ['#ffffff', 0.15], overlay: { color: '#8a3cff', opacity: 0.08, scan: false }, decor: 'thorns',
    },
    icons: {
      fleet:     'M12 2C15 8 17 14 20 21C16 18 14 17 12 17C10 17 8 18 4 21C7 14 9 8 12 2Z M12 6V13',
      fortress:  'M4 21V9L6 4L8 9V21 M10 21V6L12 1L14 6V21 M16 21V9L18 4L20 9V21 M2 21H22',
      battle:    'M4 4C10 8 14 12 20 20 M20 4C14 8 10 12 4 20 M4 4L3 9 M20 4L21 9',
      objective: 'M12 2L14 10L22 12L14 14L12 22L10 14L2 12L10 10Z',
      relic:     'M12 2C16 6 16 10 12 14C8 10 8 6 12 2Z M12 14V22 M8 18H16',
      outpost:   'M6 22V3 M6 4C10 3 13 6 18 4C16 7 16 9 18 12C13 14 10 11 6 12',
      tomb:      'M12 2C14 8 18 14 21 21H3C6 14 10 8 12 2Z M12 9V21',
      hazard:    'M12 2L13 9L20 6L15 12L22 18L13 15L12 22L11 15L2 18L9 12L4 6L11 9Z',
      portal:    'M12 3a9 9 0 1 0 0.01 0 M12 7C15 9 15 15 12 17C9 15 9 9 12 7',
      note:      'M6 3H16L19 6V21H6Z M9 9H16 M9 13H14 M9 17H16',
      cursor:    'M5 3C10 7 14 10 19 12L12 13L9 20C8 14 7 9 5 3Z',
      star:      'M12 2C13 8 16 11 22 12C16 13 13 16 12 22C11 16 8 13 2 12C8 11 11 8 12 2Z',
      lane:      'M4 20C8 12 16 12 20 4 M4 20L3 16 M20 4L21 8',
      planet:    'M12 6a6 6 0 1 0 0.01 0 M2 16C6 12 18 8 22 8 M20 6L22 8L20 10',
      pin:       'M12 22C11 16 6 12 6 8C6 4 9 2 12 2C15 2 18 4 18 8C18 12 13 16 12 22Z M12 6V10',
      trash:     'M4 6H20 M9 6L10 3H14L15 6 M6 6L8 21H16L18 6 M12 9V18',
      brush:     'M4 20C6 16 8 15 10 14 M10 14C12 10 16 6 20 4C18 8 14 12 10 14',
      undo:      'M9 14C6 12 5 10 4 9C6 8 8 6 9 4 M4 9C10 8 18 9 18 15C18 19 14 20 11 19',
      redo:      'M15 14C18 12 19 10 20 9C18 8 16 6 15 4 M20 9C14 8 6 9 6 15C6 19 10 20 13 19',
    },
  },
};

export const themeIds = Object.keys(THEMES);
let current = 'original';
export const theme = () => THEMES[current];
export const themeId = () => current;
export function setTheme(id) { current = THEMES[id] ? id : 'original'; return current; }
