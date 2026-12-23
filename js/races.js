// Race catalogue: offered when adding a faction to any campaign.
// Emblems are original line marks on a 24x24 grid.
// To add a race: copy a line, give it a new id, name, colour and emblem.
// Optional ship: that race's own fleet-pin drawing (otherwise the army profile's fleet icon is used).
import { lineSVG } from './icons.js';

export const RACES = [
  { id: 'necrons',   name: 'Necrons',            color: '#3ee88b', emblem: 'M8 2 H16 L19.5 7 L17 22 H7 L4.5 7 Z M8 10 L11 11.5 M16 10 L13 11.5 M12 13.5 V15 M9 18 H15 M10.5 18 V20 M13.5 18 V20', ship: 'M3.5 5 C5 13 8.5 18.5 12 21.5 C15.5 18.5 19 13 20.5 5 C17.5 10.5 15 12.5 12 12.5 C9 12.5 6.5 10.5 3.5 5 Z M12 12.5 V3 M12 7.5 a1.3 1.3 0 1 0 0.01 0' },
  { id: 'imperium',  name: 'Imperium',           color: '#e8b84a', emblem: 'M5 9 A7 7 0 0 1 19 9 M12 2 V0.8 M8 21 V9.5 L12 5.5 L16 9.5 V21 M12 9 V12 M10.5 10.5 H13.5 M5.5 15 H18.5 M5.5 15 V18 M18.5 15 V18 M6.5 21 H17.5', ship: 'M12 1.5 L15 6 V17 L17.5 21 H6.5 L9 17 V6 Z M15 9 H17.5 M15 12.5 H17.5 M9 9 H6.5 M9 12.5 H6.5 M12 11 L13.5 14.5 V17 H10.5 V14.5 Z' },
  { id: 'marines',   name: 'Space Marines',      color: '#4f8ff0', emblem: 'M12 3 L19 7 V13 L12 21 L5 13 V7 Z M12 3 V21 M5 10 H19' },
  { id: 'chaos',     name: 'Chaos',              color: '#b23be0', emblem: 'M12 3 a9 9 0 1 0 0.01 0 M12 7 V17 M7 12 H17 M8.5 8.5 L15.5 15.5' },
  { id: 'chaosknights', name: 'Chaos Knights',   color: '#f2601c', emblem: 'M7 9.5 L12 6.5 L17 9.5 V15 L12 21.5 L7 15 Z M8.8 12 H15.2 M12 12 V16 M10 17 V18.5 M14 17 V18.5 M7 9.5 C4.2 9 2.8 6 3.6 2.5 C4.6 5 6.5 6 9 7.8 M17 9.5 C19.8 9 21.2 6 20.4 2.5 C19.4 5 17.5 6 15 7.8', ship: 'M12 5 L14 7.5 L17 1.5 L17.5 9 L20.5 12.5 L18 14.5 V20 L15.2 18 L14.5 22 H9.5 L8.8 18 L6 20 V14.5 L3.5 12.5 L6.5 9 L7 1.5 L10 7.5 Z M12 9.5 V16 M9.5 12 H14.5' },
  { id: 'orks',      name: 'Orks',               color: '#d9503e', emblem: 'M3 6 L7 12 L10 6 L12 12 L14 6 L17 12 L21 6 M5 18 H19 M8 18 V14 M16 18 V14' },
  { id: 'aeldari',   name: 'Aeldari',            color: '#40d4d4', emblem: 'M12 2 C17 7 17 17 12 22 C7 17 7 7 12 2 Z M12 6 V18' },
  { id: 'drukhari',  name: 'Drukhari',           color: '#9a5cff', emblem: 'M6 18 L10 14 M10 14 C15 11.5 19 7.5 20 2 C22 9.5 18 15 11.5 16.5 Z M17.6 12 L20.5 13 M14.8 14.8 L16.5 17.3 M6 18 L4.5 19.5 M4.2 19.8 a1.6 1.6 0 1 0 0.01 0', ship: 'M12 1.5 L13.5 14 L12 22 L10.5 14 Z M13.3 11 C16 14 18 15 21 15 C18.5 16.5 16 17 13.2 15.8 M10.7 11 C8 14 6 15 3 15 C5.5 16.5 8 17 10.8 15.8 M12 6 L15 9.5 L12.8 9.8' },
  { id: 'tau',       name: "T'au",               color: '#f0a060', emblem: 'M12 3 a9 9 0 1 0 0.01 0 M12 7 L17 16 H7 Z' },
  { id: 'tyranids',  name: 'Tyranids',           color: '#c9406e', emblem: 'M4 20 C6 12 10 6 12 3 C14 6 18 12 20 20 M8 20 C9 15 11 11 12 9 C13 11 15 15 16 20' },
  { id: 'votann',    name: 'Leagues of Votann',  color: '#d9a35b', emblem: 'M12 2 L20.5 7 V17 L12 22 L3.5 17 V7 Z M8 10 H16 L14 15 H10 Z' },
  { id: 'gsc',       name: 'Genestealer Cults',  color: '#8bc34a', emblem: 'M12 12 m-1 0 a1 1 0 1 1 2 0 a3 3 0 1 1 -6 0 a5 5 0 1 1 10 0 a7 7 0 1 1 -14 0' },
];

const BY_ID = new Map(RACES.map(r => [r.id, r]));
export const raceById = id => BY_ID.get(id);

export function emblem(raceId, size = 18) {
  const r = raceById(raceId);
  return r ? lineSVG('emblem', r.emblem, size) : '';
}
