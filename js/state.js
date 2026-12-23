// Shared state: the open campaign (S), the login, quick lookups by id, and the undo history.
import { siteInfo, dataInfo } from './config.js';
import { store } from './util.js';
import { laneId, NEUTRAL, RAIDERS, SECTOR_BOUNDS } from './rules.js';

export const site = siteInfo();
export const loc = dataInfo(site);
const tokenKey = `warmaps.token.${loc.owner}/${loc.repo}`.toLowerCase();

// The old shared login key is only honoured for this site's own campaigns, never for another group's repo.
export let token = store.get(tokenKey) || (loc.external ? null : store.get('warmaps.token'));

export let me = null;

// Log in (t = a token) or out (t = null). The login is kept in this browser only.
export function setToken(t) {
  token = t; me = null;
  store.set(tokenKey, t);
  store.set('warmaps.token', null);
}

// Who is signed in: { login, canPush } once GitHub has confirmed it, else null.
export const setMe = m => { me = m; };

// The open campaign. Every time it is swapped for another copy (load, undo, merge…) the
// lookup tables below are rebuilt, because dataVersion changes.
let campaignData = null, dataVersion = 0;

export const S = {
  get data() { return campaignData; },
  set data(d) { campaignData = d; dataVersion++; },
  index: [], slug: null, legacy: null,
  base: null, baseIndex: null, head: null, needsBranch: false, indexDirty: false,
  level: 'sector', systemId: null, planetId: null,
  sel: null, edit: false, tool: 'select',
  pinIcon: 'fleet', pinFaction: '', pinHazard: 'warp', paintFaction: null, brush: 1,
  laneStart: null,
  dirty: false, undo: [], redo: [], changes: [],
  tab: 'info', vb: { ...SECTOR_BOUNDS }, k: 1,
  battleDraft: null, battleFilter: true,
  fresh: new Set(),
};

// This page is the separate story window (?view=story): it shows only the journal.
export const STORY_VIEW = new URLSearchParams(location.search).get('view') === 'story';

if (STORY_VIEW) { document.body.dataset.view = 'story'; S.tab = 'story'; }

export const D = () => S.data;

/* ---------- quick lookups ----------
   Factions, systems and planets are looked up by id many times for every drawing. Rather than search
   the lists each time, one table per kind is built and reused until the campaign changes: when S.data
   is swapped (see above), when an edit runs through mutate(), or when a list is replaced or grows. */

let lookup = null;

function tables() {
  const d = D();
  const L = lookup;
  if (L && L.d === d && L.v === dataVersion && L.f === d.factions && L.s === d.systems && L.nf === d.factions.length && L.ns === d.systems.length && L.nb === d.battles.length) return L;
  const first = (map, k, v) => { if (!map.has(k)) map.set(k, v); }; // like .find(): the first match wins
  const factions = new Map(), systems = new Map(), planets = new Map(), battles = new Map();
  for (const f of d.factions) first(factions, f.id, f);
  for (const s of d.systems) { first(systems, s.id, s); for (const p of s.planets) first(planets, p.id, { s, p }); }
  // Battle counts for the map badges: per system, and per "system/planet".
  const count = k => battles.set(k, (battles.get(k) || 0) + 1);
  for (const b of d.battles) { count(b.system); count(`${b.system}/${b.planet}`); }
  return (lookup = { d, v: dataVersion, f: d.factions, s: d.systems, nf: d.factions.length, ns: d.systems.length, nb: d.battles.length, factions, systems, planets, battles });
}

// Call after changing the campaign in place, so the tables are rebuilt on next use.
export const touchData = () => { dataVersion++; };

export const faction = id => tables().factions.get(id);
export const fColor = id => faction(id)?.color || NEUTRAL;

// Removed factions keep their name for the battle history.
export const fName = id => faction(id)?.name || (id && D().gone?.[id] ? `${D().gone[id]} (removed)` : 'Unclaimed');

export const sys = id => tables().systems.get(id);

// A planet and the system it orbits, found by the planet's id alone.
export const planetEntry = id => tables().planets.get(id);

// A planet of one particular system.
export function planetIn(sysId, pid) {
  const e = planetEntry(pid);
  return e?.s.id === sysId ? e.p : sys(sysId)?.planets.find(p => p.id === pid);
}

export const curSys = () => sys(S.systemId);
export const curPlanet = () => planetIn(S.systemId, S.planetId);

// Where a pin sits, in words: open space, a system, or "System / Planet".
export function pinPlace(p) {
  if (p.scope === 'sector') return 'open space';
  if (String(p.scope).startsWith('planet:')) {
    const e = planetEntry(p.scope.slice(7));
    return e ? `${e.s.name} / ${e.p.name}` : '';
  }
  return sys(p.scope)?.name || '';
}

// Every planet as { key: "system/planet", s, p }, the way the journal refers to them.
export function allPlanets() {
  return D().systems.flatMap(s => s.planets.map(p => ({ key: `${s.id}/${p.id}`, s, p })));
}

export function planetByKey(key) {
  const [sid, pid] = String(key).split('/');
  const p = planetIn(sid, pid);
  return p ? { s: sys(sid), p } : null;
}

// The battles fought in a system, or on one planet of it.
export function battlesAt(sysId, planetId) {
  return D().battles.filter(b => b.system === sysId && (planetId === undefined || b.planet === planetId));
}

// How many battles were fought in a system (or on one of its planets), for the map badges.
export const battleCount = (sysId, planetId) => tables().battles.get(planetId === undefined ? sysId : `${sysId}/${planetId}`) || 0;

// The first faction that isn't this one: the usual opponent to suggest on a new battle.
export const otherFaction = id => D().factions.find(f => f.id !== id)?.id || '';

// Raiders strike and vanish: their battles default to leaving the map as it was.
export const isRaider = fid => RAIDERS.has(faction(fid)?.race);
export const raceOf = fid => faction(fid)?.race || '';
export const entry = () => S.index.find(c => c.slug === S.slug);
export const archived = () => entry()?.status === 'archived';

// The newest campaign that isn't archived.
export const newestActive = () => S.index.filter(c => c.status !== 'archived').sort((a, b) => String(b.created).localeCompare(String(a.created)))[0];

// The thing a selection points at (or null if it no longer exists).
export function resolveSel(sel) {
  if (!sel) return null;
  if (sel.kind === 'system') return sys(sel.id);
  if (sel.kind === 'planet') return planetIn(sel.sys, sel.id);
  if (sel.kind === 'pin') return D().pins.find(p => p.id === sel.id);
  if (sel.kind === 'lane') return D().lanes.find(l => laneId(l) === sel.id);
  if (sel.kind === 'hex') return S.level === 'planet' ? sel : null;
  return null;
}

// After the campaign changed under the view (undo, a deletion, someone else's save), step out of a
// system or planet that no longer exists and drop a selection that points at nothing.
// Returns true when the view had to move to another level.
export function settleView() {
  let moved = false;
  if (S.level === 'planet' && !curPlanet()) { S.level = 'system'; S.planetId = null; moved = true; }
  if (S.systemId && !curSys()) { S.level = 'sector'; S.systemId = null; S.planetId = null; moved = true; }
  if (S.sel && !resolveSel(S.sel)) S.sel = null;
  return moved;
}

// Add a line to the campaign's change log, signed by whoever is logged in (the log keeps the latest 300).
export function addLog(d, text) {
  d.log.push({ at: new Date().toISOString(), by: me?.login || '', text });
  if (d.log.length > 300) d.log.splice(0, d.log.length - 300);
}

// Each undo step stores the data and the unsaved-changes list as they were, so undo unwinds both.
export function snapshot(pre) {
  S.undo.push(pre ?? JSON.stringify(D()));
  (S.undoChanges ||= []).push(S.changes.slice());
  if (S.undo.length > 100) { S.undo.shift(); S.undoChanges.shift(); }
  S.redoKept = { redo: S.redo, redoChanges: S.redoChanges || [] };
  S.redo = []; S.redoChanges = [];
}

// Forget all undo and redo steps (a campaign was loaded or replaced).
export function resetHistory() { S.undo = []; S.redo = []; S.undoChanges = []; S.redoChanges = []; S.redoKept = null; S.liveSnap = null; }
// Whether anything differs from the last save.
export const isDirtyNow = () => !!S.indexDirty || !!(S.needsBranch && S.legacy && S.edit) || JSON.stringify(D()) !== S.base;
