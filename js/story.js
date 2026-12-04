// Storytelling journals: a private, per-player notebook for each campaign, kept only in this
// browser. Each UI profile has its own journal layout; all wording here is original.

const OBJECTIVE_STATES = ['Secret', 'In progress', 'Achieved', 'Failed'];

export const STORY = {
  original: {
    title: "Commander's Journal",
    intro: 'Your private campaign notebook: aims, grudges and loose threads. Only you see it.',
    counters: [
      { id: 'renown', label: 'Renown', tip: 'Glory and reputation earned so far', min: 0, max: 20 },
      { id: 'supplies', label: 'Supplies', tip: 'Materiel left for the campaign', min: 0, max: 20 },
    ],
    worlds: {
      id: 'holdings', title: 'Key worlds', tip: 'Worlds that matter to your plans',
      states: ['Watched', 'Contested', 'Secured', 'Lost'],
    },
    objectives: { title: 'Objectives', tip: 'What you are secretly trying to achieve', states: OBJECTIVE_STATES },
    rivals: { title: 'Rivalries', tip: 'Who you have a score to settle with', heat: ['Wary', 'Bitter', 'Sworn enemies'] },
    hooks: { title: 'Story threads', tip: 'Plot hooks, rumours and ideas for future battles' },
  },

  necron: {
    title: 'Dynastic Archive',
    intro: 'The record of your dynasty\'s reawakening. Kept in your own memory banks: only you see it.',
    counters: [
      { id: 'awakened', label: 'Legions awakened', tip: 'Phalanxes restored to function', min: 0, max: 30 },
      { id: 'mandate', label: 'Dynastic mandate', tip: 'How firmly your claim to the old crownworlds holds', min: 0, max: 10 },
    ],
    worlds: {
      id: 'tombs', title: 'Tomb worlds', tip: 'Track each tomb world as it wakes from its long sleep',
      states: ['Dormant', 'Stirring', 'Awakening', 'Fully awakened', 'Desecrated'],
      progress: true,
    },
    objectives: { title: 'Directives', tip: 'Ancient directives only you know', states: ['Sealed', 'Executing', 'Fulfilled', 'Failed'] },
    rivals: { title: 'Grudges of the ages', tip: 'Those who have defiled your worlds', heat: ['Noted', 'Condemned', 'Marked for erasure'] },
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
    objectives: { title: 'Schemes', tip: 'Plots and ambitions kept from your allies', states: ['Hidden', 'Unfolding', 'Triumphant', 'Foiled'] },
    rivals: { title: 'Vendettas', tip: 'Those who have earned your particular attention', heat: ['Amused', 'Offended', 'Blood debt'] },
    hooks: { title: 'Whispers', tip: 'Rumours, bargains and ideas for future raids' },
  },
};

export function emptyJournal() {
  return { myFaction: '', profiles: {} };
}
export function section(journal, theme) {
  const p = (journal.profiles[theme] ||= {});
  p.counters ||= {};
  p.worlds ||= [];
  p.objectives ||= [];
  p.rivals ||= [];
  p.hooks ||= [];
  return p;
}
