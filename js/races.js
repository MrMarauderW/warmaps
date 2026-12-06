// Race catalogue: offered when adding a faction to any campaign.
// Emblems are original line marks on a 24x24 grid.
// To add a race: copy a line, give it a new id, name, colour and emblem.
export const RACES = [
  { id: 'necrons',   name: 'Necrons',            color: '#3ee88b', emblem: 'M8 2 H16 L19.5 7 L17 22 H7 L4.5 7 Z M8 10 L11 11.5 M16 10 L13 11.5 M12 13.5 V15 M9 18 H15 M10.5 18 V20 M13.5 18 V20' },
  { id: 'imperium',  name: 'Imperium',           color: '#e8b84a', emblem: 'M5 9 A7 7 0 0 1 19 9 M12 2 V0.8 M8 21 V9.5 L12 5.5 L16 9.5 V21 M12 9 V12 M10.5 10.5 H13.5 M5.5 15 H18.5 M5.5 15 V18 M18.5 15 V18 M6.5 21 H17.5' },
  { id: 'marines',   name: 'Space Marines',      color: '#4f8ff0', emblem: 'M12 3 L19 7 V13 L12 21 L5 13 V7 Z M12 3 V21 M5 10 H19' },
  { id: 'chaos',     name: 'Chaos',              color: '#b23be0', emblem: 'M12 3 a9 9 0 1 0 0.01 0 M12 7 V17 M7 12 H17 M8.5 8.5 L15.5 15.5' },
  { id: 'orks',      name: 'Orks',               color: '#d9503e', emblem: 'M3 6 L7 12 L10 6 L12 12 L14 6 L17 12 L21 6 M5 18 H19 M8 18 V14 M16 18 V14' },
  { id: 'aeldari',   name: 'Aeldari',            color: '#40d4d4', emblem: 'M12 2 C17 7 17 17 12 22 C7 17 7 7 12 2 Z M12 6 V18' },
  { id: 'drukhari',  name: 'Drukhari',           color: '#9a5cff', emblem: 'M6 18 L10 14 M10 14 C15 11.5 19 7.5 20 2 C22 9.5 18 15 11.5 16.5 Z M17.6 12 L20.5 13 M14.8 14.8 L16.5 17.3 M6 18 L4.5 19.5 M4.2 19.8 a1.6 1.6 0 1 0 0.01 0' },
  { id: 'tau',       name: "T'au",               color: '#f0a060', emblem: 'M12 3 a9 9 0 1 0 0.01 0 M12 7 L17 16 H7 Z' },
  { id: 'tyranids',  name: 'Tyranids',           color: '#c9406e', emblem: 'M4 20 C6 12 10 6 12 3 C14 6 18 12 20 20 M8 20 C9 15 11 11 12 9 C13 11 15 15 16 20' },
  { id: 'votann',    name: 'Leagues of Votann',  color: '#d9a35b', emblem: 'M12 2 L20.5 7 V17 L12 22 L3.5 17 V7 Z M8 10 H16 L14 15 H10 Z' },
  { id: 'gsc',       name: 'Genestealer Cults',  color: '#8bc34a', emblem: 'M12 12 m-1 0 a1 1 0 1 1 2 0 a3 3 0 1 1 -6 0 a5 5 0 1 1 10 0 a7 7 0 1 1 -14 0' },
];

export const raceById = id => RACES.find(r => r.id === id);

export function emblem(raceId, size = 18) {
  const r = raceById(raceId);
  if (!r) return '';
  return `<svg class="emblem" width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${r.emblem}"/></svg>`;
}
