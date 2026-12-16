// One short line of flavour per timeline entry, written to read like a fragment from a battle chronicle.
// Picked from the entry's id, so the same battle always gets the same line. The GM can type their own instead.
import { battlePoints, battleSize } from './rules.js';

function pick(list, seed) {
  let h = 2166136261;
  for (const c of String(seed)) h = Math.imul(h ^ c.charCodeAt(0), 16777619);
  return list[(h >>> 0) % list.length];
}

const fill = (s, v) => s.replace(/\{(\w)\}/g, (_, k) => v[k] ?? '');

// {W} winner, {L} loser, {P} place, {A} attacker, {D} defender
const LINES = {
  conquest: [
    '{P} falls. {W} banners rise over the ashes of {L}.',
    'The defence of {P} breaks at dawn. {W} claim the ground.',
    'What {L} held for generations, {W} took in a single night.',
    '{L} withdraw from {P}, leaving their dead where they fell.',
    'Astropathic choirs carry the news across the sector: {P} belongs to {W} now.',
    'The last {L} bastion on {P} goes silent.',
  ],
  held: [
    '{W} hold {P}. The {L} assault breaks against their lines.',
    '{L} strike at {P} and find the walls unbroken.',
    'The invaders of {P} are thrown back. {W} count the cost and stand firm.',
    'Not one step back. {P} remains in {W} hands.',
    '{L} withdraw from {P}, bloodied and empty-handed.',
  ],
  raid: [
    '{W} strike {P} and vanish before the smoke clears.',
    'Captives taken, fires left burning. {W} were here, and then they were not.',
    'A raid on {P}: swift, cruel, and gone before {L} could answer.',
    '{L} wake to burning stores and empty barracks on {P}.',
  ],
  victory: [
    '{W} carry the day at {P}. {L} are driven from the field.',
    'At {P}, {L} learn what it costs to face {W}.',
    'The fighting at {P} ends with {W} standing over the broken lines of {L}.',
  ],
  draw: [
    'Neither side yields at {P}. The ground between them is a graveyard.',
    '{A} and {D} bleed each other white on {P}, and both fall back.',
    'When the guns fall silent on {P}, no banner flies over the field.',
  ],
  skirmish: ['A skirmish, barely noted in the records. Some wars turn on less.'],
  invasion: ['The vox-net screams for days. This was no battle; it was an invasion.'],
  start: [
    'The first shots are fired. The sector will never be the same.',
    'Warp storms part, and fleets spill into the sector. The war begins.',
    'Old treaties burn. Every world in the sector chooses a side.',
  ],
  end: ['The guns fall silent. What remains is the record, and the dead.'],
  pin: {
    fleet: ['A fleet is sighted on the edge of {P}. Its intent is unknown.', 'Augurs detect drive flares near {P}.'],
    fortress: ['Walls rise at {P}. Someone means to stay.', 'A stronghold is raised on {P}.'],
    battle: ['Fighting breaks out at {P}.'],
    objective: ['All eyes turn to {P}. Whoever holds it holds the war.', '{P} becomes a prize worth dying for.'],
    relic: ['Something ancient is found at {P}. Every faction wants it.', 'A relic surfaces at {P}, and with it, old hungers.'],
    outpost: ['An outpost is planted at {P}.', 'Scouts dig in at {P} and send word back.'],
    tomb: ['Deep beneath {P}, something stirs.', 'Ancient engines wake under the crust of {P}.'],
    hazard: ['{P} turns deadly. Even the bravest give it a wide berth.', 'Reports from {P} stop mid-sentence.'],
    portal: ['A gate opens at {P}. Paths that were closed are open now.', 'Space folds at {P}, and the map of the war changes.'],
    note: ['The chroniclers mark {P}.'],
    other: ['Something happens at {P}. The record is incomplete.'],
  },
};

// The flavour line for a battle. names: { winner, loser, attacker, defender }, place: where it was.
export function battleFlavour(b, names, place, raider) {
  if (b.lore) return b.lore;
  const v = { W: names.winner, L: names.loser, A: names.attacker, D: names.defender, P: place || 'the front' };
  const size = battleSize(battlePoints(b)).label;
  let key = 'draw';
  if (b.winner && b.winner !== 'draw') key = b.change ? 'conquest' : raider ? 'raid' : b.winner === 'defender' ? 'held' : 'victory';
  let line = fill(pick(LINES[key], b.id), v);
  if (size === 'Invasion') line += ' ' + LINES.invasion[0];
  else if (size === 'Skirmish' && pick([0, 1, 2], b.id + 's') === 0) line += ' ' + LINES.skirmish[0];
  return line;
}

export const pinFlavour = (p, place) => p.lore || fill(pick(LINES.pin[p.icon] || LINES.pin.other, p.id), { P: place || 'an unknown world' });
export const startFlavour = (start, seed) => start?.lore || pick(LINES.start, seed);
export const endFlavour = end => end?.notes || LINES.end[0];
