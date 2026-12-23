// Storytelling journals: a private, per-player notebook for each campaign, kept only in this
// browser. Each army has its own journal layout; all wording here is original.
import { isObj } from './merge.js';

export const STORY = {
  original: {
    title: 'Crusade Logbook',
    intro: 'Orders, grudges and loose threads, written by candle-light. Sealed for your eyes only.',
    allegiance: { label: 'Your forces are', tip: 'Your choice changes the map: warships pushing up the lanes, searchlights over your worlds, or the red seal of judgement on the enemy next door', options: ['A crusade fleet', 'A planetary garrison', 'A purge force'], keys: ['crusade', 'garrison', 'purge'] },
    counters: [
      { id: 'faith', label: 'Faith in the Emperor', tip: 'Rises with every victory and falls with every defeat. When it runs high the shrines light beacons; when it wavers, the candles gutter. Use the buttons for story events.', min: -10, max: 10, bar: 'faith' },
      { id: 'renown', label: 'Honours', tip: 'Commendations and glory earned so far', min: 0, max: 20 },
      { id: 'fallen', label: 'Names of the fallen', tip: 'Every defeat adds names to the wall. Take some off when the story avenges them', min: 0, max: 99 },
    ],
    worlds: {
      id: 'holdings', title: 'Worlds under protection', tip: 'Worlds you have sworn to hold or retake, and what defends each one. The defences and the state both show on your map',
      states: ['Watched', 'Contested', 'Fortified', 'Lost', 'Reclaimed'],
      pledgeLabel: 'Defended by', pledges: ['No defences', 'Trench lines', 'Orbital drop zone', 'Holy shrine', 'Great forge', 'Watch post'],
    },
    after: { win: { counter: 'renown', amount: () => 1 }, loss: { counter: 'fallen', amount: pts => Math.max(1, Math.round(pts / 500)) }, deepen: { Watched: 'Fortified', Contested: 'Fortified', Fortified: 'Fortified', Lost: 'Reclaimed', Reclaimed: 'Fortified' }, taken: 'Watched', lost: 'Lost' },
    objectives: { one: 'sealed order', title: 'Sealed orders', tip: 'Orders only you have read', states: ['Sealed', 'Underway', 'Accomplished', 'Failed'] },
    rivals: { one: 'sworn enemy', title: 'Sworn enemies', tip: 'Foes you have vowed to bring down', heat: ['Under watch', 'Condemned', 'Purge on sight'] },
    hooks: { title: 'Field notes', tip: 'Rumours, intercepted signals and plans for future battles' },
  },

  necron: {
    title: 'Dynastic Archive',
    intro: 'The record of your dynasty\'s reawakening. Kept in your own memory banks: only you see it.',
    allegiance: { label: 'Your dynasty', tip: 'Your choice changes the map: storms called down on the enemy next door, worlds locked in golden stasis, or crimson scythe-marks', options: ['Conquerors, like the Sautekh', 'Hoarders, like the Nihilakh', 'Blood-reapers, like the Novokh'], keys: ['conquerors', 'hoarders', 'reapers'] },
    counters: [
      { id: 'greatwaking', label: 'The Great Awakening', tip: 'It only ever goes forward. Victories speed it, and even defeats and draws stir more sleepers. As it grows, monoliths rise around your worlds. Use the buttons for story events.', min: -10, max: 10, bar: 'waking' },
      { id: 'awakened', label: 'Legions awakened', tip: 'Phalanxes restored to function', min: 0, max: 30 },
      { id: 'mandate', label: 'Dynastic mandate', tip: 'How firmly your claim to the old crownworlds holds. Each defeat costs one', min: 0, max: 10 },
    ],
    worlds: {
      id: 'tombs', pickOnly: true, title: 'Tomb worlds', tip: 'Track each tomb world as it wakes from its long sleep, and what lies beneath it. Both show on your map',
      states: ['Dormant', 'Stirring', 'Awakening', 'Fully awakened', 'Desecrated'],
      pledgeLabel: 'Beneath it lies', pledges: ['Nothing known', 'Resurrection crypt', 'Canoptek hive', 'Gauss battery', 'Star-god shard', 'Crownworld'],
      progress: true,
    },
    // Only a few worlds are tomb worlds, chosen by hand, and they can sleep under anyone's flag.
    // Battles won on one wake it a step further; capturing a world doesn't make it a tomb world.
    // Nothing puts one back to sleep or desecrates it automatically: that takes a story event the GM decides.
    after: { win: { counter: 'awakened', amount: () => 1 }, loss: { counter: 'mandate', amount: () => -1 }, advance: ['Dormant', 'Stirring', 'Awakening', 'Fully awakened'] },
    objectives: { one: 'directive', title: 'Directives', tip: 'Ancient directives only you know', states: ['Sealed', 'Executing', 'Fulfilled', 'Failed'] },
    rivals: { one: 'grudge', title: 'Grudges of the ages', tip: 'Those who have defiled your worlds', heat: ['Noted', 'Condemned', 'Marked for erasure'] },
    hooks: { title: 'Echoes', tip: 'Fragments of memory, prophecy and plans for coming battles' },
  },

  drukhari: {
    title: 'Kabal Ledger',
    intro: 'Your private tally of raids, prizes and vendettas. Hidden from rivals: only you see it.',
    allegiance: { label: 'You raid as', tip: 'Your choice changes the map: raiding parties on the lanes, duels on the enemy doorstep, or fumes from the flesh-vats over your worlds', options: ['A kabal', 'A wych cult', 'A haemonculus coven'], keys: ['kabal', 'cult', 'coven'] },
    counters: [
      { id: 'thirst', label: 'The Thirst', tip: 'Low is good. Every battle without a victory sharpens it, and every victory feeds it, attacks most of all. From Hungering up, claws close on your own worlds. Use the buttons for story events.', min: -10, max: 10, bar: 'thirst' },
      { id: 'captives', label: 'Captives taken', tip: 'Prisoners dragged back from the raids', min: 0, max: 99 },
      { id: 'influence', label: 'Influence', tip: 'Your standing among the cabals of the dark city. Each defeat costs one', min: 0, max: 10 },
    ],
    worlds: {
      id: 'raids', title: 'Raid targets', tip: 'Worlds marked for raiding, how far you have bled them, and who claims the spoils. Both show on your map',
      states: ['Marked', 'Scouted', 'Raided', 'Bled dry', 'Abandoned'],
      pledgeLabel: 'Spoils go to', pledges: ['Nobody yet', 'Kabal tribute', 'Wych arena', 'Haemonculus harvest', 'Beast hunt', 'Webway anchor'],
      captives: true,
    },
    after: { win: { counter: 'captives', amount: pts => Math.max(1, Math.round(pts / 250)) }, loss: { counter: 'influence', amount: () => -1 }, deepen: { Raided: 'Bled dry', 'Bled dry': 'Bled dry' }, taken: 'Raided', raided: 'Raided', lost: 'Abandoned' },
    objectives: { one: 'scheme', title: 'Schemes', tip: 'Plots and ambitions kept from your allies', states: ['Hidden', 'Unfolding', 'Triumphant', 'Foiled'] },
    rivals: { one: 'vendetta', title: 'Vendettas', tip: 'Those who have earned your particular attention', heat: ['Amused', 'Offended', 'Blood debt'] },
    hooks: { title: 'Whispers', tip: 'Rumours, bargains and ideas for future raids' },
  },

  // Dread drives this one: marching out and winning spreads it fast, holding ground spreads it slowly, and one
  // defeat breaks half of it. Every defeat also leaves a debt, because something had to be promised to rise again.
  knights: {
    title: 'Book of Broken Oaths',
    intro: 'What you swore, what you broke, and what your Throne Mechanicum whispers back. Nobody else can read it.',
    allegiance: { label: 'Your knights are', tip: 'Iconoclasts keep a twisted code of chivalry, Infernals belong to the Dark Mechanicum, and Dreadblades ride for no household at all. Your choice changes the map: torchlit thralls, warp-lightning or a lone engine on the road', options: ['An Iconoclast household', 'An Infernal household', 'Dreadblades'], keys: ['Iconoclast', 'Infernal', 'Dreadblade'] },
    counters: [
      { id: 'dread', label: 'Dread', tip: 'How far the terror of your war engines runs ahead of them. Attacks won spread it fast, stands won spread it slowly, and a defeat breaks half of it. From Feared upwards it closes in on enemy worlds next door. Use the buttons for story events.', min: -10, max: 10, bar: 'dread' },
      { id: 'trophies', label: 'Trophies on the chains', tip: 'Shields, helms and banners torn from beaten foes. Decisive battles and invasions are worth two', min: 0, max: 99 },
      { id: 'debts', label: 'Debts to the dark', tip: 'Every defeat adds one: something was promised to get your engines walking again. Take one off when the story pays it back', min: 0, max: 20 },
    ],
    worlds: {
      id: 'broken', title: 'Worlds underfoot', tip: 'Worlds you mean to break, and which power each one is pledged to. A pledge changes how the world looks on your map',
      states: ['Marked', 'War Dogs loosed', 'Trampled', 'Broken', 'Given to the warp', 'Slipped the chain'],
      pledgeLabel: 'Pledged to', pledges: ['No pledge', 'Khorne', 'Nurgle', 'Tzeentch', 'Slaanesh', 'Undivided'],
    },
    // Another win on a broken world gives it to the warp, and nothing drags it back but a story event.
    after: { deepen: { Broken: 'Given to the warp', 'Given to the warp': 'Given to the warp' }, win: { counter: 'trophies', amount: pts => (pts >= 1250 ? 2 : 1) }, loss: { counter: 'debts', amount: () => 1 }, taken: 'Broken', raided: 'Trampled', lost: 'Slipped the chain' },
    objectives: { one: 'dark oath', title: 'Dark oaths', tip: 'Oaths sworn where no one loyal could hear', states: ['Sworn', 'On the march', 'Fulfilled', 'Forsworn'] },
    rivals: { one: 'quarry', title: 'Quarry', tip: 'Prey worth the hunt', heat: ['Scented', 'Hunted', 'Chain them alive'] },
    hooks: { title: 'Voices in the Throne', tip: 'Whispers from the Throne Mechanicum, bargains on offer and plans for coming battles' },
  },
};

export function emptyJournal() {
  return { myFaction: '', profiles: {} };
}
// Journals come from files and old browsers too, so every section is forced into the shape the UI expects.
export function section(journal, theme) {
  if (!isObj(journal.profiles)) journal.profiles = {};
  if (!isObj(journal.profiles[theme])) journal.profiles[theme] = {};
  const p = journal.profiles[theme];
  if (!isObj(p.counters)) p.counters = {};
  for (const k of ['worlds', 'objectives', 'rivals', 'hooks']) p[k] = Array.isArray(p[k]) ? p[k].filter(isObj) : [];
  return p;
}
