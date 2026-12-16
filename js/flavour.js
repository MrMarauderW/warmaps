// One short line of flavour per timeline entry, written to read like a fragment from a battle chronicle.
// Picked from the entry's id, so the same battle always gets the same line. The GM can type their own instead.
// Lines name armies only in forms that read right for any army name, singular or plural:
// "the forces of {W}", "in the hands of {W}", never "{W} claim" or "{W} banners".
import { battlePoints, battleSize } from './rules.js';

function hash(seed) {
  let h = 2166136261;
  for (const c of String(seed)) h = Math.imul(h ^ c.charCodeAt(0), 16777619);
  return h >>> 0;
}

// Pick a line for this seed. avoid: lines used by the cards just before, so neighbours never repeat.
function pick(list, seed, avoid) {
  let i = hash(seed) % list.length;
  for (let n = 0; avoid && avoid.has(list[i]) && n < list.length; n++) i = (i + 1) % list.length;
  avoid?.add(list[i]);
  return list[i];
}

const fill = (s, v) => s.replace(/\{(\w)\}/g, (_, k) => v[k] ?? '');

// {W} winner, {L} loser, {P} place, {A} attacker, {D} defender
const LINES = {
  conquest: [
    '{P} falls. The banners of {W} rise over the ashes.',
    'The defence of {P} breaks at dawn, and the ground passes to {W}.',
    'What {L} held for generations, {W} took in a single night.',
    'The forces of {L} abandon {P}, leaving their dead where they fell.',
    'Astropathic choirs carry the news across the sector: {P} is in the hands of {W}.',
    'The last bastion of {L} on {P} goes silent.',
    'Smoke still rises over {P} as the forces of {W} raise their standards.',
    'The map is redrawn in blood. {P} now answers to {W}.',
  ],
  held: [
    'The assault on {P} breaks against the lines of {W}.',
    'The forces of {L} strike at {P} and find the walls unbroken.',
    'The invaders of {P} are thrown back. The defenders count the cost and stand firm.',
    'Not one step back. {P} remains in the hands of {W}.',
    'The attackers withdraw from {P}, bloodied and empty-handed.',
    'Wave after wave breaks on {P}. The line of {W} holds.',
    'At {P} the defenders bend, but they do not break.',
  ],
  raid: [
    'The forces of {W} strike {P} and vanish before the smoke clears.',
    'Captives taken, fires left burning. The raiders were here, and then they were not.',
    'A raid on {P}: swift, cruel, and gone before {L} could answer.',
    'The garrison of {P} wakes to burning stores and empty barracks.',
    'Screams on {P}, then silence. The raiders leave nothing but ash.',
  ],
  victory: [
    'At {P}, the forces of {W} carry the day and drive {L} from the field.',
    'At {P}, the forces of {L} learn what it costs to face {W}.',
    'The fighting at {P} ends with {W} standing over the broken lines of the enemy.',
    'The guns fall quiet on {P}. The field belongs to {W}.',
    'Victory at {P}, bought dearly, but victory all the same for {W}.',
    'The enemy at {P} breaks and runs. The victors give no chase; the day is already won.',
  ],
  draw: [
    'Neither side yields at {P}. The ground between them is a graveyard.',
    'The forces of {A} and {D} bleed each other white on {P}, and both fall back.',
    'When the guns fall silent on {P}, no banner flies over the field.',
    'At {P} the fighting simply stops. No one can say who won.',
  ],
  skirmish: ['A skirmish, barely noted in the records. Some wars turn on less.'],
  invasion: ['The vox-net screams for days. This was no battle; it was an invasion.'],
  start: [
    'The first shots are fired. The sector will never be the same.',
    'Warp storms part, and fleets spill into the sector. The war begins.',
    'Old treaties burn. Every world in the sector chooses a side.',
  ],
  end: ['The guns fall silent. What remains is the record, and the dead.'],
  // Pins: [with a place, without one] per kind.
  pin: {
    fleet: [['A fleet is sighted near {P}. Its intent is unknown.', 'Augurs detect drive flares near {P}.'], ['A fleet is sighted in the void between the stars. Its intent is unknown.']],
    fortress: [['Walls rise at {P}. Someone means to stay.', 'A stronghold is raised on {P}.'], ['A stronghold is raised. Someone means to stay.']],
    battle: [['Fighting breaks out at {P}.'], ['Fighting breaks out in the void.']],
    objective: [['All eyes turn to {P}. Whoever holds it holds the war.', '{P} becomes a prize worth dying for.'], ['A new prize appears. Whoever holds it holds the war.']],
    relic: [['Something ancient is found at {P}. Every army wants it.', 'A relic surfaces at {P}, and with it, old hungers.'], ['Something ancient drifts in the void. Every army wants it.']],
    outpost: [['An outpost is planted at {P}.', 'Scouts dig in at {P} and send word back.'], ['A lonely outpost lights up in the dark.']],
    tomb: [['Deep beneath {P}, something stirs.', 'Ancient engines wake under the crust of {P}.'], ['Something ancient stirs in the dark.']],
    hazard: [['{P} turns deadly. Even the bravest give it a wide berth.', 'Reports from {P} stop mid-sentence.'], ['A stretch of space turns deadly. Even the bravest give it a wide berth.', 'Ships entering the storm stop answering.']],
    portal: [['A gate opens at {P}. Paths that were closed are open now.', 'Space folds at {P}, and the map of the war changes.'], ['A gate tears open in the void. Paths that were closed are open now.']],
    note: [['The chroniclers mark {P}.'], ['The chroniclers mark the date.']],
    other: [['Something happens at {P}. The record is incomplete.'], ['Something happens. The record is incomplete.']],
  },
};

// The flavour line for a battle. names: { winner, loser, attacker, defender }, place: where it was.
// avoid: a Set shared by the cards on one timeline, so neighbours don't get the same line.
export function battleFlavour(b, names, place, raider, avoid) {
  if (b.lore) return b.lore;
  const v = { W: names.winner, L: names.loser, A: names.attacker, D: names.defender, P: place || 'the front' };
  const size = battleSize(battlePoints(b)).label;
  let key = 'draw';
  if (b.winner && b.winner !== 'draw') key = b.change ? 'conquest' : raider ? 'raid' : b.winner === 'defender' ? 'held' : 'victory';
  let line = fill(pick(LINES[key], b.id, avoid), v);
  if (size === 'Invasion') line += ' ' + LINES.invasion[0];
  else if (size === 'Skirmish' && hash(b.id + 's') % 3 === 0) line += ' ' + LINES.skirmish[0];
  return line;
}

// place: where the pin is; empty or 'open space' uses a line that names no place.
export function pinFlavour(p, place, avoid) {
  if (p.lore) return p.lore;
  const [withPlace, without] = Object.hasOwn(LINES.pin, p.icon || '') ? LINES.pin[p.icon] : LINES.pin.other;
  const named = place && place !== 'open space';
  return fill(pick(named ? withPlace : without, p.id, avoid), { P: place });
}

export const startFlavour = (start, seed) => start?.lore || pick(LINES.start, seed);
export const endFlavour = end => end?.notes || LINES.end[0];
