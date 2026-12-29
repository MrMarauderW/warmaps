// One short line of flavour per timeline entry, written to read like a fragment from a battle chronicle.
// Picked from the entry's id, so the same battle always gets the same line. The GM can type their own instead.
// Lines name armies only in forms that read right for any army name, singular or plural:
// "the forces of {W}", "in the hands of {W}", never "{W} claim" or "{W} banners".
import { battlePoints, battleSize, threeWay } from './rules.js';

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
  // Three armies on one field: won by one of them, or by nobody.
  threeway: [
    'Three armies meet at {P}. Only the forces of {W} leave in good order.',
    'At {P} every gun has two enemies. The field belongs to {W}.',
    'The forces of {L} bleed each other at {P}, and the day goes to {W}.',
    'Three banners fly over {P} at dawn. By dusk there is one.',
  ],
  standoff: [
    'Three armies fight over {P}, and none of them can hold it.',
    'At {P} the three-sided slaughter burns itself out. No one can say who won.',
    'Every army at {P} finds two enemies and no victory.',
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

// Each army with a profile has its own voice: lines for ground it takes, ground it holds and fights it wins,
// lines for beating two armies at once, and lines for the times it loses without giving ground.
const ARMY_LINES = {
  imperium: {
    conquest: [
      'The Aquila is raised over {P}. The shrines are relit before the dead are counted.',
      '{P} is returned to the light of the Emperor. The pyres burn for a week.',
      'Bells ring across {P}. The Emperor protects, and today He was seen to.',
      'Order, tithe and prayer return to {P}, in that order.',
      'Boots, banners, incense. {P} belongs to the forces of {W}, and to the God-Emperor before them.',
    ],
    held: [
      'They were told to hold {P} until relieved. No relief came. They held.',
      'The lasguns at {P} glow white with heat, and still the line does not move.',
      'A priest walks the walls of {P} reading the names of the living. It is a short list.',
      'The litanies never stop at {P}, and neither do the guns.',
    ],
    victory: [
      'Faith and artillery carry the day at {P}, in roughly equal measure.',
      'The forces of {W} advance at {P} with a hymn, and the hymn is the last thing the enemy hears.',
      'The victory at {P} is entered in the rolls. The cost is entered beside it.',
      'At {P} the forces of {L} are weighed, found wanting, and burned.',
    ],
    threeway: [
      'Two enemies come to {P}. The Emperor provides ammunition for both.',
      'The priests at {P} declare two crusades before breakfast. Both are concluded by nightfall.',
      'The enemies at {P} find each other first. The guns of {W} find what is left.',
    ],
    lost: [
      'Candles are lit for {P}. There are not enough candles.',
      'The last vox from {P} is a prayer, unfinished.',
      'The Administratum lists {P} as an acceptable loss. No one who was there agrees.',
      'The bells of {P} ring once more by themselves, and stop.',
    ],
  },
  necrons: {
    conquest: [
      'Black stone rises through the streets of {P}. It was always there, waiting.',
      '{P} is not conquered. It is reclaimed.',
      'The green light goes on under {P}, and it does not go out again.',
      'Sixty million years late, the rightful owners of {P} come home.',
      'The stars over {P} are checked against older charts, and found to have drifted. The world is as they left it.',
    ],
    held: [
      'The attackers of {P} cut the same warrior down four times. It is still walking.',
      'The phalanx at {P} takes one step forward. The assault is over.',
      'Nothing at {P} shouts, or runs, or tires. The forces of {L} do all three.',
      'The tombs of {P} count the intruders, then subtract them.',
    ],
    victory: [
      'Gauss light flickers over {P} all night. By morning there is no one left to bury.',
      'The legions cross {P} at a walk, and the forces of {L} cannot outrun them.',
      'Scarabs clean the field at {P}. In an hour it is as if no battle was fought.',
      'The lords of {W} consider {P} a minor correction.',
    ],
    threeway: [
      'Two armies contest {P}. The tombs make no distinction between them.',
      'The forces of {L} fight each other at {P}. The legions wait, and then they walk.',
      'Two sets of intruders are counted at {P}. The remainder is zero.',
    ],
    lost: [
      'The fallen at {P} flicker and are gone. Somewhere deep below, they open their eyes.',
      'The legions fade from {P} without a sound. They have time.',
      'A victory at {P}, the forces of {W} say. The tombs record it as a delay.',
      'The gates close beneath {P}. The count begins again from one.',
    ],
  },
  drukhari: {
    conquest: [
      'The dark city takes a liking to {P}, which is the worst thing that can happen to a world.',
      'Barbed spires go up over {P}. The screaming is considered part of the architecture.',
      '{P} has new masters, and they have all the time in the world for it.',
      'The gates open over {P} and, this time, they stay open.',
      'By nightfall {P} has a price, a buyer and a waiting list.',
    ],
    held: [
      'The forces of {L} find {P} undefended, and then find out why.',
      'The attackers of {P} are allowed in. They are not allowed out.',
      'Every shadow at {P} has a blade in it.',
      'The hunt at {P} goes on long after the battle ends.',
    ],
    victory: [
      'The raiders leave {P} laughing. The holds are full.',
      'It is over at {P} before the alarms finish sounding.',
      'The forces of {W} call {P} a pleasant evening.',
      'Those who fell at {P} were the lucky ones. The rest were taken.',
    ],
    threeway: [
      'Two enemies at {P} means twice the captives. The cells are already full.',
      'While the forces of {L} tear at each other over {P}, the knives come in from the side.',
      'The survivors of {P} blame each other. In the dark city, it is the best joke of the season.',
    ],
    lost: [
      'The raiders are gone from {P}, and somewhere in the dark city a debt changes hands.',
      'Broken skiffs litter {P}. In the shadows, the haemonculi are already bargaining over the pieces.',
      'Denied at {P}, the raiders slip away hungry. Hungry is worse.',
      'There will be no trophies from {P}, and someone in the dark city will be made to explain why.',
    ],
  },
  chaosknights: {
    conquest: [
      '{P} is trampled flat. The war engines of {W} do not stop to raise a banner.',
      'Chains bite into the gates of {P} and pull. By nightfall the walls are trophies.',
      'The ground shook for an hour before anyone saw them. {P} is theirs now.',
      '{P} kneels before the war engines of {W}. The kneeling does not save it.',
      'The shields of the fallen hang from iron hulls as {P} burns.',
    ],
    held: [
      'The attackers reach the shadow of the war engines at {P}, and go no further.',
      'Something vast rises from the smoke at {P}, and the assault becomes a rout.',
      'The forces of {L} came to {P} to kill giants. The giants are still standing.',
      'Horns sound over {P}, the War Dogs are loosed, and the assault is ground into the ash.',
    ],
    victory: [
      'War Dogs first, then footfalls, then nothing. The forces of {L} are gone from {P}.',
      'At {P}, the war engines of {W} walk through the enemy line without slowing.',
      'New trophies swing from the chains after {P}.',
      'At {P} the fallen nobles of {W} keep one oath at last: no survivors.',
    ],
    threeway: [
      'Two armies stand at {P}. The war engines of {W} walk over both.',
      'The forces of {L} meet between the feet of giants at {P}. No one looks up in time.',
      'Trophies are taken from two armies at {P}, and hung on the same chain.',
    ],
    lost: [
      'A war engine falls at {P}, and the ground shakes one last time.',
      'The giants burn at {P}. The forces of {W} cheer, then listen: something in the wreck is still whispering.',
      'The forces of {W} learn at {P} that even giants bleed.',
      'The chains go slack at {P}. In the dark, a new bargain is struck.',
    ],
  },
};
// Space Marines answer to the Imperium's chronicle.
const voiceOf = race => ARMY_LINES[race === 'marines' ? 'imperium' : race];

// The flavour line for a battle. names: { winner, loser, attacker, defender }, place: where it was.
// raider: raiders won it. winner, losers: the armies' races, for the lines in their own voice.
// avoid: a Set shared by the cards on one timeline, so neighbours don't get the same line.
export function battleFlavour(b, names, place, { raider = false, winner = '', losers = [] } = {}, avoid) {
  if (b.lore) return b.lore;
  const v = { W: names.winner, L: names.loser, A: names.attacker, D: names.defender, P: place || 'the front' };
  const size = battleSize(battlePoints(b)).label;
  let key = 'draw';
  if (b.winner && b.winner !== 'draw') key = b.change ? 'conquest' : raider ? 'raid' : b.winner === 'defender' ? 'held' : 'victory';
  // A three-way battle has its own lines, unless ground was taken: then that is the story.
  if (threeWay(b) && key !== 'conquest') key = key === 'draw' ? 'standoff' : 'threeway';
  // One card in three is told by a loser, if no ground changed hands. Raids mix the raid lines with the raiders' own.
  let list = LINES[key];
  if (key !== 'draw' && key !== 'standoff') {
    const own = voiceOf(winner)?.[key === 'raid' ? 'victory' : key], theirs = key !== 'conquest' && voiceOf(losers[hash(b.id + 'l') % losers.length])?.lost;
    if (theirs && (!own || hash(b.id + 'v') % 3 === 0)) list = theirs;
    else if (own) list = key === 'raid' ? [...LINES.raid, ...own] : own;
  }
  let line = fill(pick(list, b.id, avoid), v);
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
