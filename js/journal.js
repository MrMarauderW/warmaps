// The private story journal (kept in this browser only) and the separate story window.
import { themeId } from './themes.js';
import { emptyJournal, section } from './story.js';
import { cleanId, cleanNum, cleanText, isObj, store } from './util.js';
import { D, loc, S, STORY_VIEW } from './state.js';
import { toast } from './ui.js';

export let journal = emptyJournal();
// One journal per campaign, stored under a key that names the repository and the campaign.
export const journalKey = () => `warmaps.story.${loc.owner}/${loc.repo}/${S.slug}`.toLowerCase();

// Journals can come from a file, so they get the same treatment as campaign data:
// ids become plain words, counts become numbers, everything else stays text.
export function cleanJournal(j) {
  const ID_KEYS = new Set(['id', 'faction', 'myFaction']), NUM_KEYS = new Set(['progress', 'captives']);
  const walk = (v, key) => {
    if (Array.isArray(v)) return v.map(x => (isObj(x) ? walk(x) : typeof x === 'string' ? cleanId(x) : '')).filter(x => x !== '');
    if (isObj(v)) return Object.fromEntries(Object.entries(v).map(([k, x]) => [k, key === 'counters' ? cleanNum(x, 0) : walk(x, k)]));
    if (typeof v === 'boolean') return v;
    if (ID_KEYS.has(key)) return cleanId(v);
    if (NUM_KEYS.has(key)) return cleanNum(v, 0);
    return cleanText(v);
  };
  const out = Object.assign(emptyJournal(), isObj(j) ? walk(j) : {});
  if (!isObj(out.profiles)) out.profiles = {};
  for (const [k, v] of Object.entries(out.profiles)) if (!isObj(v)) delete out.profiles[k]; else section(out, k);
  out.myFaction = typeof out.myFaction === 'string' ? out.myFaction : '';
  return out;
}

// Battles recorded since this browser last opened the campaign get a "New" tag for this visit (S.fresh).
export function markFresh() {
  const key = `warmaps.seen.${journalKey().replace(/^warmaps\.story\./, '')}`;
  let seen = null;
  try { seen = JSON.parse(store.get(key) || 'null'); } catch { seen = null; }
  const ids = D().battles.map(b => b.id);
  S.fresh = new Set(Array.isArray(seen) ? ids.filter(id => !seen.includes(id)) : []);
  store.set(key, JSON.stringify(ids));
}

// Read this campaign's journal from the browser (an empty one if there is none yet).
export function loadJournal() {
  try { journal = cleanJournal(JSON.parse(store.get(journalKey()) || 'null')); } catch { journal = emptyJournal(); }
}

export const setJournal = j => { journal = j; };
export function saveJournal() { store.set(journalKey(), JSON.stringify(journal)); }
// The part of the journal for the army you play.
export const J = () => section(journal, themeId());

// The worlds your journal follows, as "system/planet" keys.
export function trackedPlanets() {
  return new Set(J().worlds.map(w => w.planet).filter(Boolean));
}

// The journal can open in its own window (?view=story). Both windows share the journal and army through
// localStorage, and the map window sends its current campaign (unsaved edits included) over this channel.
export const chan = 'BroadcastChannel' in window ? new BroadcastChannel('warmaps-live') : null;
let castTimer = 0;

// Send the campaign to the story window (at most every quarter second while editing).
export function castData() {
  if (STORY_VIEW || !chan || !D()) return;
  clearTimeout(castTimer);
  castTimer = setTimeout(() => chan.postMessage({ type: 'data', key: journalKey(), data: D() }), 250);
}

// Pop the journal out into its own window.
export function openStory() {
  const u = new URL(location.href);
  u.searchParams.set('view', 'story');
  if (S.slug) u.searchParams.set('c', S.slug);
  u.hash = '';
  const w = window.open(u.href, `warmaps-story-${S.slug || ''}`, 'width=560,height=900');
  if (!w) toast('Your browser blocked the story window. Allow pop-ups for this site and try again.');
  else w.focus();
}
