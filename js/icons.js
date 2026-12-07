// Original line icons on a 24x24 grid, drawn with stroke="currentColor".
// Army profiles can swap any icon's drawing (see themes.js).
import { theme } from './themes.js';
export const ICONS = {
  // map pins
  fleet:     { label: 'Fleet',     d: 'M12 2 L19 21 L12 17 L5 21 Z' },
  fortress:  { label: 'Fortress',  d: 'M4 21 V10 H7 V7 H10 V10 H14 V7 H17 V10 H20 V21 Z M10 21 V16 H14 V21' },
  battle:    { label: 'Battle',    d: 'M5 5 L19 19 M19 5 L5 19 M3 9 L9 3 M15 3 L21 9 M15 21 L21 15 M3 15 L9 21' },
  objective: { label: 'Objective', d: 'M12 3 a9 9 0 1 0 0.01 0 Z M12 8 a4 4 0 1 0 0.01 0 Z M12 1 V4 M12 20 V23 M1 12 H4 M20 12 H23' },
  relic:     { label: 'Relic',     d: 'M12 2 L19 10 L12 22 L5 10 Z M5 10 H19 M9 10 L12 22 L15 10' },
  outpost:   { label: 'Outpost',   d: 'M6 22 V3 M6 4 H18 L15 8 L18 12 H6' },
  tomb:      { label: 'Tomb',      d: 'M2 20 L12 4 L22 20 Z M12 4 V20 M7 12 H17' },
  hazard:    { label: 'Hazard',    d: 'M12 3 L22 20 H2 Z M12 9 V14 M12 17 V17.5' },
  portal:    { label: 'Portal',    d: 'M12 2 a10 10 0 1 0 0.01 0 Z M12 6 a6 6 0 1 1 -0.01 0 M12 10 a2 2 0 1 0 0.01 0' },
  note:      { label: 'Note',      d: 'M5 3 H15 L19 7 V21 H5 Z M15 3 V7 H19 M8 11 H16 M8 15 H14' },
  // UI
  cursor:  { label: 'Select', d: 'M5 3 L19 12 L12 13 L9 20 Z' },
  star:    { label: 'System', d: 'M12 2 L14 10 L22 12 L14 14 L12 22 L10 14 L2 12 L10 10 Z' },
  lane:    { label: 'Lane',   d: 'M5 19 a2 2 0 1 0 0.01 0 M19 5 a2 2 0 1 0 0.01 0 M6.5 17.5 L17.5 6.5' },
  planet:  { label: 'Planet', d: 'M12 6 a6 6 0 1 0 0.01 0 Z M2 15 C5 19 19 9 22 9' },
  pin:     { label: 'Pin',    d: 'M12 22 C12 22 5 14 5 9 a7 7 0 0 1 14 0 C19 14 12 22 12 22 Z M12 7 a2 2 0 1 0 0.01 0' },
  trash:   { label: 'Delete', d: 'M4 6 H20 M9 6 V3 H15 V6 M6 6 L7 21 H17 L18 6 M10 10 V17 M14 10 V17' },
  brush:   { label: 'Territory', d: 'M14 4l6 6-8 8H6v-6z M11 7l6 6 M3 21c1-3 2-4 4-4' },
  undo:    { label: 'Undo',   d: 'M9 14 L4 9 L9 4 M4 9 H15 a5 5 0 0 1 0 10 H11' },
  redo:    { label: 'Redo',   d: 'M15 14 L20 9 L15 4 M20 9 H9 a5 5 0 0 0 0 10 H13' },
};

export const PIN_ICONS = ['fleet', 'fortress', 'battle', 'objective', 'relic', 'outpost', 'tomb', 'hazard', 'portal', 'note'];

export const iconD = name => theme().icons[name] || (ICONS[name] || ICONS.note).d;

// A 24x24 line drawing as an inline SVG that takes the text colour. Also used for race emblems.
export const lineSVG = (cls, d, size) => `<svg class="${cls}" width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${d}"/></svg>`;

export const icon = (name, size = 18) => lineSVG('ico', iconD(name), size);
