// Storytelling journals: a private, per-player notebook for each campaign, kept only in this
// browser. Each army has its own journal layout; all wording here is original.

export const STORY = {
  original: {
    title: 'Regimental Logbook',
    intro: 'Orders, grudges and loose threads, written by candle-light. Sealed for your eyes only.',
    counters: [
      { id: 'faith', label: 'Faith in the Emperor', tip: 'Rises with every victory and falls with every defeat. Use the buttons for story events.', min: -10, max: 10, faith: true },
      { id: 'renown', label: 'Honours', tip: 'Commendations and glory earned so far', min: 0, max: 20 },
    ],
    worlds: {
      id: 'holdings', title: 'Worlds under protection', tip: 'Worlds you have sworn to hold or retake',
      states: ['Watched', 'Contested', 'Fortified', 'Lost'],
    },
    after: { win: { counter: 'renown', amount: () => 1 }, taken: 'Watched', lost: 'Lost' },
    objectives: { one: 'sealed order', title: 'Sealed orders', tip: 'Orders only you have read', states: ['Sealed', 'Underway', 'Accomplished', 'Failed'] },
    rivals: { one: 'sworn enemy', title: 'Sworn enemies', tip: 'Foes you have vowed to bring down', heat: ['Under watch', 'Condemned', 'Purge on sight'] },
    hooks: { title: 'Field notes', tip: 'Rumours, intercepted signals and plans for future battles' },
  },

  necron: {
    title: 'Dynastic Archive',
    intro: 'The record of your dynasty\'s reawakening. Kept in your own memory banks: only you see it.',
    counters: [
      { id: 'awakened', label: 'Legions awakened', tip: 'Phalanxes restored to function', min: 0, max: 30 },
      { id: 'mandate', label: 'Dynastic mandate', tip: 'How firmly your claim to the old crownworlds holds', min: 0, max: 10 },
    ],
    worlds: {
      id: 'tombs', pickOnly: true, title: 'Tomb worlds', tip: 'Track each tomb world as it wakes from its long sleep',
      states: ['Dormant', 'Stirring', 'Awakening', 'Fully awakened', 'Desecrated'],
      progress: true,
    },
    // Only a few worlds are tomb worlds, chosen by hand, and they can sleep under anyone's flag.
    // Battles won on one wake it a step further; capturing a world doesn't make it a tomb world.
    // Nothing puts one back to sleep or desecrates it automatically: that takes a story event the GM decides.
    after: { win: { counter: 'awakened', amount: () => 1 }, advance: ['Dormant', 'Stirring', 'Awakening', 'Fully awakened'] },
    objectives: { one: 'directive', title: 'Directives', tip: 'Ancient directives only you know', states: ['Sealed', 'Executing', 'Fulfilled', 'Failed'] },
    rivals: { one: 'grudge', title: 'Grudges of the ages', tip: 'Those who have defiled your worlds', heat: ['Noted', 'Condemned', 'Marked for erasure'] },
    hooks: { title: 'Echoes', tip: 'Fragments of memory, prophecy and plans for coming battles' },
  },

  drukhari: {
    title: 'Kabal Ledger',
    intro: 'Your private tally of raids, prizes and vendettas. Hidden from rivals: only you see it.',
    counters: [
      { id: 'captives', label: 'Captives taken', tip: 'Prisoners dragged back from the raids', min: 0, max: 99 },
      { id: 'influence', label: 'Influence', tip: 'Your standing among the cabals of the dark city', min: 0, max: 10 },
    ],
    worlds: {
      id: 'raids', title: 'Raid targets', tip: 'Worlds marked for raiding and how far you have bled them',
      states: ['Marked', 'Scouted', 'Raided', 'Bled dry', 'Abandoned'],
      captives: true,
    },
    after: { win: { counter: 'captives', amount: pts => Math.max(1, Math.round(pts / 250)) }, taken: 'Raided', raided: 'Raided', lost: 'Abandoned' },
    objectives: { one: 'scheme', title: 'Schemes', tip: 'Plots and ambitions kept from your allies', states: ['Hidden', 'Unfolding', 'Triumphant', 'Foiled'] },
    rivals: { one: 'vendetta', title: 'Vendettas', tip: 'Those who have earned your particular attention', heat: ['Amused', 'Offended', 'Blood debt'] },
    hooks: { title: 'Whispers', tip: 'Rumours, bargains and ideas for future raids' },
  },
};

export function emptyJournal() {
  return { myFaction: '', profiles: {} };
}
// Journals come from files and old browsers too, so every section is forced into the shape the UI expects.
const isObj = v => v !== null && typeof v === 'object' && !Array.isArray(v);
export function section(journal, theme) {
  if (!isObj(journal.profiles)) journal.profiles = {};
  if (!isObj(journal.profiles[theme])) journal.profiles[theme] = {};
  const p = journal.profiles[theme];
  if (!isObj(p.counters)) p.counters = {};
  for (const k of ['worlds', 'objectives', 'rivals', 'hooks']) p[k] = Array.isArray(p[k]) ? p[k].filter(isObj) : [];
  return p;
}
