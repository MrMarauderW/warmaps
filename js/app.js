import { siteInfo, dataInfo } from './config.js';
import * as gh from './github.js';
import { ICONS, PIN_ICONS, icon, iconD } from './icons.js';
import { THEMES, themeIds, theme, themeId, setTheme } from './themes.js';
import { flairSVG, PROFILE_RACE } from './flair.js';
import { STORY, emptyJournal, section } from './story.js';
import { RACES, raceById, emblem } from './races.js';
import { merge3 } from './merge.js';
import { MAP_SIZES, TERRAIN, FEATURES, SEATS, generatePlanet, planetSVG, mapDefs, mapBounds, hexAt, hexCenter, summary, brushHexes, neighbours } from './planetgen.js';
import { HAZARDS, DEFAULT_RADIUS, hazardType, hazardDefs, hazardSVG } from './hazards.js';
import { generateCampaign, LENGTHS, SHAPES, PLANET_MAPS, CAPITALS } from './randomize.js';

/* ---------- helpers ---------- */
const $ = (s, r = document) => r.querySelector(s);
const svg = $('#map');
const shorten = (t, n) => (t.length > n ? `${t.slice(0, n - 1).trimEnd()}…` : t);
{ const dlg = $('#dlg'), show = dlg.showModal.bind(dlg); dlg.showModal = () => { dlg.querySelector('h2')?.setAttribute('id', 'dlg-title'); show(); }; }
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const uid = p => `${p}-${Math.random().toString(36).slice(2, 8)}`;
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const safeId = id => String(id).replace(/[^a-zA-Z0-9_-]/g, '');
const slugify = s => String(s).toLowerCase().normalize('NFKD').replace(/[^\w\s-]/g, '').trim().replace(/[\s_]+/g, '-').slice(0, 40) || 'campaign';
const today = () => new Date().toISOString().slice(0, 10);
const store = {
  get(k) { try { return localStorage.getItem(k); } catch { return null; } },
  set(k, v) { try { v == null ? localStorage.removeItem(k) : localStorage.setItem(k, v); } catch { /* storage unavailable */ } },
};
function mix(a, b, t) {
  const p = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16));
  const A = p(a), B = p(b);
  return '#' + A.map((v, i) => Math.round(v + (B[i] - v) * t).toString(16).padStart(2, '0')).join('');
}
function rng(seed) {
  return () => {
    seed |= 0; seed = (seed + 0x6D2B79F5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
const ROMAN = ['I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII', 'IX', 'X', 'XI', 'XII'];
const DATA_VERSION = 2;

const PLANET_TYPES = {
  temperate: '#4f8fd6', ocean: '#2f6fb0', jungle: '#4f9a4a', desert: '#d6a45a', ice: '#bfe3f0',
  volcanic: '#d2553a', gas: '#c98a5e', hive: '#9a8c7a', tomb: '#3c5a4e', dead: '#7a7a7a',
};
const STAR_COLORS = ['#ffd27a', '#ffb36b', '#9ecbff', '#ff8a6b', '#fff1c9'];
const NEUTRAL = '#8a93a6';
const orbitR = o => 70 + o * 70;
const SECTOR_BOUNDS = { x: 0, y: 0, w: 1600, h: 1000 };

/* ---------- state ---------- */
const site = siteInfo();
const loc = dataInfo(site);
const tokenKey = `warmaps.token.${loc.owner}/${loc.repo}`.toLowerCase();
// The old shared login key is only honoured for this site's own campaigns, never for another group's repo.
let token = store.get(tokenKey) || (loc.external ? null : store.get('warmaps.token'));
let me = null;

const S = {
  index: [], slug: null, data: null, legacy: null,
  base: null, baseIndex: null, head: null, needsBranch: false, indexDirty: false,
  level: 'sector', systemId: null, planetId: null,
  sel: null, edit: false, tool: 'select',
  pinIcon: 'fleet', pinFaction: '', pinHazard: 'warp', paintFaction: null, brush: 1,
  laneStart: null,
  dirty: false, undo: [], redo: [], changes: [],
  tab: 'info', vb: { ...SECTOR_BOUNDS }, k: 1,
  battleDraft: null, battleFilter: true,
};

const D = () => S.data;
const faction = id => D().factions.find(f => f.id === id);
const fColor = id => faction(id)?.color || NEUTRAL;
// Removed factions keep their name for the battle history.
const fName = id => faction(id)?.name || (id && D().gone?.[id] ? `${D().gone[id]} (removed)` : 'Unclaimed');
const sys = id => D().systems.find(s => s.id === id);
const curSys = () => sys(S.systemId);
const curPlanet = () => curSys()?.planets.find(p => p.id === S.planetId);
// Gas giants have no surface to fight over, so they get no planet map.
const hasGround = p => p && p.type !== 'gas';
const planetScope = pid => `planet:${pid}`;
// Where a pin sits, in words: open space, a system, or "System / Planet".
function pinPlace(p) {
  if (p.scope === 'sector') return 'open space';
  if (String(p.scope).startsWith('planet:')) {
    const id = p.scope.slice(7), s = D().systems.find(x => x.planets.some(q => q.id === id));
    const pl = s?.planets.find(q => q.id === id);
    return s ? `${s.name} / ${pl.name}` : '';
  }
  return sys(p.scope)?.name || '';
}
// Each planet's map size is rolled once from its id (35% small, 45% medium, 20% large) and never changes.
// Planets that already had a size chosen earlier keep it, so painted territory still lines up.
function rolledSize(p) {
  if (p.mapSize && MAP_SIZES[p.mapSize]) return p.mapSize;
  let h = 2166136261;
  for (const c of `size|${p.id}`) h = Math.imul(h ^ c.charCodeAt(0), 16777619);
  const v = ((h >>> 0) % 1000) / 1000;
  return v < 0.35 ? 'small' : v < 0.8 ? 'medium' : 'large';
}
const defaultMapSize = rolledSize;
const mapCache = new Map();
function planetMap(p) {
  const key = [p.id, p.type, p.orbit, p.mapSize || defaultMapSize(p), p.mapSeed || 0, p.capital ? 'cap' : '', p.seat || ''].join('|');
  if (!mapCache.has(key)) { if (mapCache.size > 30) mapCache.clear(); mapCache.set(key, generatePlanet({ ...p, mapSize: p.mapSize || defaultMapSize(p) })); }
  return mapCache.get(key);
}
const laneId = l => `${l[0]}|${l[1]}`;
const entry = () => S.index.find(c => c.slug === S.slug);
const archived = () => entry()?.status === 'archived';

/* ---------- private storytelling journal (this browser only) ---------- */
let journal = emptyJournal();
const journalKey = () => `warmaps.story.${loc.owner}/${loc.repo}/${S.slug}`.toLowerCase();
// Journals can come from a file, so they get the same treatment as campaign data:
// ids become plain words, counts become numbers, everything else stays text.
function cleanJournal(j) {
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
// Battles recorded since this browser last opened the campaign get a "New" tag for this visit.
S.fresh = new Set();
function markFresh() {
  const key = `warmaps.seen.${journalKey().replace(/^warmaps\.story\./, '')}`;
  let seen = null;
  try { seen = JSON.parse(store.get(key) || 'null'); } catch { seen = null; }
  const ids = D().battles.map(b => b.id);
  S.fresh = new Set(Array.isArray(seen) ? ids.filter(id => !seen.includes(id)) : []);
  store.set(key, JSON.stringify(ids));
}
function loadJournal() {
  try { journal = cleanJournal(JSON.parse(store.get(journalKey()) || 'null')); } catch { journal = emptyJournal(); }
}
function saveJournal() { store.set(journalKey(), JSON.stringify(journal)); }
const J = () => section(journal, themeId());

/* ---------- story window ---------- */
// The journal opens in its own window (?view=story). Both windows share the journal and army through
// localStorage, and the map window sends its current campaign (unsaved edits included) over a channel.
const STORY_VIEW = new URLSearchParams(location.search).get('view') === 'story';
if (STORY_VIEW) { document.body.dataset.view = 'story'; S.tab = 'story'; }
const chan = 'BroadcastChannel' in window ? new BroadcastChannel('warmaps-live') : null;
let castTimer = 0;
function castData() {
  if (STORY_VIEW || !chan || !D()) return;
  clearTimeout(castTimer);
  castTimer = setTimeout(() => chan.postMessage({ type: 'data', key: journalKey(), data: D() }), 250);
}
chan?.addEventListener('message', e => {
  const m = e.data || {};
  if (!STORY_VIEW && m.type === 'hello' && m.key === journalKey()) castData();
  if (STORY_VIEW && m.type === 'data' && m.key === journalKey()) { S.data = normalize(m.data); renderTop(); renderPanel(); }
});
window.addEventListener('storage', e => {
  if (e.key === journalKey()) { loadJournal(); if (S.tab === 'story' || S.storyOpen) renderPanel(); }
  if (e.key === 'warmaps.theme' && e.newValue && e.newValue !== themeId()) applyTheme(e.newValue);
});
function openStory() {
  const u = new URL(location.href);
  u.searchParams.set('view', 'story');
  if (S.slug) u.searchParams.set('c', S.slug);
  u.hash = '';
  const w = window.open(u.href, `warmaps-story-${S.slug || ''}`, 'width=560,height=900');
  if (!w) toast('Your browser blocked the story window. Allow pop-ups for this site and try again.');
  else w.focus();
}
function trackedPlanets() {
  return new Set(J().worlds.map(w => w.planet).filter(Boolean));
}

/* ---------- data hygiene ----------
   Campaign files can come from anyone's repository (?repo=) or a backup file, so every value that
   ends up inside the page's markup is forced into a safe shape here, before anything draws it.
   Ids become plain words, colours must be hex, kinds must be ones the map knows, numbers must be numbers. */
const isObj = v => v && typeof v === 'object' && !Array.isArray(v);
const cleanId = v => (v == null || v === '' ? '' : String(v).replace(/[^\w.-]/g, '').slice(0, 64));
const cleanColor = (v, fallback) => (/^#[0-9a-f]{3,8}$/i.test(String(v ?? '')) ? String(v) : fallback);
const cleanNum = (v, fallback) => (Number.isFinite(Number(v)) && v !== '' && v !== null ? Number(v) : fallback);
const cleanText = v => (v == null ? '' : typeof v === 'string' ? v : String(v));
const oneOf = (v, allowed, fallback) => (allowed.includes(v) ? v : fallback);
function sanitize(d) {
  d.meta = isObj(d.meta) ? d.meta : {};
  d.meta.name = cleanText(d.meta.name) || 'Untitled campaign';
  d.meta.subtitle = cleanText(d.meta.subtitle);
  const list = k => (Array.isArray(d[k]) ? d[k].filter(isObj) : []);
  d.factions = list('factions').map(f => ({ ...f, id: cleanId(f.id) || uid('fac'), name: cleanText(f.name), color: cleanColor(f.color, NEUTRAL), race: raceById(f.race) ? f.race : '' }));
  d.systems = list('systems').map(s => ({
    ...s, id: cleanId(s.id) || uid('sys'), name: cleanText(s.name), notes: cleanText(s.notes), controller: cleanId(s.controller),
    x: clamp(cleanNum(s.x, 800), -COORD_MAX, COORD_MAX), y: clamp(cleanNum(s.y, 500), -COORD_MAX, COORD_MAX), star: cleanColor(s.star, STAR_COLORS[0]),
    planets: (Array.isArray(s.planets) ? s.planets.filter(isObj) : []).map(p => {
      const q = {
        ...p, id: cleanId(p.id) || uid('pl'), name: cleanText(p.name), notes: cleanText(p.notes), controller: cleanId(p.controller),
        type: oneOf(p.type, Object.keys(PLANET_TYPES), 'dead'), orbit: clamp(Math.round(cleanNum(p.orbit, 1)), 1, 12), angle: cleanNum(p.angle, 0) % 360, size: clamp(cleanNum(p.size, 12), 4, 60),
      };
      if (p.mapSize != null && !(p.mapSize in MAP_SIZES)) delete q.mapSize;
      if (p.mapSeed != null) q.mapSeed = cleanNum(p.mapSeed, 0);
      if ('capital' in p) { if (p.capital === true) q.capital = true; else delete q.capital; }
      if ('seat' in p) { if (['imperium', 'necrons', 'drukhari'].includes(p.seat) && q.type !== 'gas') { q.seat = p.seat; q.capital = true; } else delete q.seat; }
      if (isObj(p.territory)) {
        q.territory = {};
        for (const [k, v] of Object.entries(p.territory)) if (/^-?\d{1,4},-?\d{1,4}$/.test(k) && cleanId(v)) q.territory[k] = cleanId(v);
      } else delete q.territory;
      if (isObj(p.fallen)) {
        q.fallen = {};
        for (const [k, v] of Object.entries(p.fallen)) if (/^-?\d{1,4},-?\d{1,4}$/.test(k) && cleanId(v)) q.fallen[k] = cleanId(v);
      } else delete q.fallen;
      return q;
    }),
  }));
  d.lanes = (Array.isArray(d.lanes) ? d.lanes : []).filter(l => Array.isArray(l) && l.length === 2).map(l => l.map(cleanId)).filter(l => l[0] && l[1]);
  d.pins = list('pins').map(p => {
    const q = { ...p, id: cleanId(p.id) || uid('pin'), scope: String(p.scope ?? '').startsWith('planet:') ? planetScope(cleanId(String(p.scope).slice(7))) : cleanId(p.scope) || 'sector', faction: cleanId(p.faction), label: cleanText(p.label), notes: cleanText(p.notes),
      icon: oneOf(p.icon, Object.keys(ICONS), 'note'), x: clamp(cleanNum(p.x, 0), -COORD_MAX, COORD_MAX), y: clamp(cleanNum(p.y, 0), -COORD_MAX, COORD_MAX) };
    if ('planet' in p) q.planet = cleanId(p.planet);
    if (p.hazard != null && !(p.hazard in HAZARDS)) delete q.hazard;
    if (p.radius != null) q.radius = clamp(cleanNum(p.radius, 0) || DEFAULT_RADIUS[q.scope === 'sector' ? 'sector' : 'system'], 20, 1500);
    return q;
  });
  d.battles = list('battles').map(b => {
    const q = { ...b, id: cleanId(b.id) || uid('bt'), title: cleanText(b.title), date: /^\d{4}-\d{2}-\d{2}$/.test(b.date) ? b.date : '',
      system: cleanId(b.system), planet: cleanId(b.planet), attacker: cleanId(b.attacker), defender: cleanId(b.defender),
      winner: oneOf(b.winner, ['attacker', 'defender', 'draw', ''], ''), players: cleanText(b.players), notes: cleanText(b.notes),
      recordedBy: cleanText(b.recordedBy), editedBy: cleanText(b.editedBy) };
    if (b.points != null) q.points = cleanNum(b.points, 1000);
    if (b.size != null) q.size = oneOf(b.size, ['skirmish', 'battle', 'decisive'], 'battle');
    if (isObj(b.change)) q.change = { kind: oneOf(b.change.kind, ['planet', 'system'], 'system'), id: cleanId(b.change.id), name: cleanText(b.change.name), from: cleanId(b.change.from), to: cleanId(b.change.to) }; else delete q.change;
    return q;
  });
  d.log = list('log').map(e => Object.fromEntries(Object.entries(e).map(([k, v]) => [k, cleanText(v)])));
  d.gone = isObj(d.gone) ? Object.fromEntries(Object.entries(d.gone).map(([k, v]) => [cleanId(k), cleanText(v)]).filter(([k]) => k)) : {};
  return d;
}

// Hand-edited or imported files can repeat ids; every id must be unique or edits hit the wrong item.
const COORD_MAX = 20000;
function dedupe(list, prefix, { drop = false } = {}) {
  const seen = new Set();
  return list.filter(x => {
    if (!seen.has(x.id)) { seen.add(x.id); return true; }
    if (drop) return false;
    let id; do id = uid(prefix); while (seen.has(id));
    x.id = id; seen.add(id); return true;
  });
}
// Drop references to things that no longer exist (older saves, imported backups).
function repair(d) {
  d.factions = dedupe(d.factions, 'fac', { drop: true });
  d.systems = dedupe(d.systems, 'sys');
  const plSeen = new Set();
  for (const s of d.systems) s.planets = s.planets.filter(p => { if (plSeen.has(p.id)) { let id; do id = uid('pl'); while (plSeen.has(id)); p.id = id; } plSeen.add(p.id); return true; });
  d.pins = dedupe(d.pins, 'pin');
  d.battles = dedupe(d.battles, 'bt');
  const laneSeen = new Set();
  d.lanes = d.lanes.filter(l => { const k = [...l].sort().join('|'); if (laneSeen.has(k)) return false; laneSeen.add(k); return true; });
  const facs = new Set(d.factions.map(f => f.id)), sysIds = new Set(d.systems.map(s => s.id));
  const pl = new Set(d.systems.flatMap(s => s.planets.map(p => p.id)));
  for (const s of d.systems) {
    if (s.controller && !facs.has(s.controller)) s.controller = '';
    for (const p of s.planets) {
      if (p.controller && !facs.has(p.controller)) p.controller = '';
      const n = MAP_SIZES[p.mapSize || defaultMapSize(p)] || 64;
      for (const [k, v] of Object.entries(p.territory || {})) {
        const [q, r] = k.split(',').map(Number);
        if (!facs.has(v) || q < 0 || q >= n || r < 0 || r >= n) delete p.territory[k];
      }
      for (const [k, v] of Object.entries(p.fallen || {})) if (!facs.has(v)) delete p.fallen[k];
    }
  }
  d.lanes = d.lanes.filter(([a, b]) => a !== b && sysIds.has(a) && sysIds.has(b));
  d.pins = d.pins.filter(p => p.scope === 'sector' || sysIds.has(p.scope) || (String(p.scope).startsWith('planet:') && pl.has(p.scope.slice(7))));
  for (const p of d.pins) if (p.faction && !facs.has(p.faction)) p.faction = '';
  for (const b of d.battles) {
    if (b.system && !sysIds.has(b.system)) { b.system = ''; b.planet = ''; }
    if (b.planet && !pl.has(b.planet)) b.planet = '';
  }
  return d;
}

function normalize(d) {
  d = repair(sanitize(d && typeof d === 'object' ? d : {}));
  d.meta = Object.assign({ name: 'Untitled campaign', subtitle: '' }, d.meta);
  for (const k of ['factions', 'systems', 'lanes', 'pins', 'battles', 'log']) if (!Array.isArray(d[k])) d[k] = [];
  // Older saves have no race on factions; recover it from the id so emblems and the race picker work.
  for (const f of d.factions) if (!f.race && raceById(f.id)) f.race = f.id;
  d.systems.forEach(s => { if (!Array.isArray(s.planets)) s.planets = []; });
  d.battles.forEach(b => { if (!('players' in b)) b.players = ''; });
  syncOwnership(d);
  d.version = DATA_VERSION;
  return d;
}

// Gas giants and ocean worlds have no ground to hold, so nobody can claim them.
const UNCLAIMABLE = new Set(['gas', 'ocean']);
const claimable = p => !UNCLAIMABLE.has(p.type);

// A system belongs to a faction only when it holds every claimable planet in it.
// Systems with no claimable planets keep whatever owner was set by hand.
function systemOwnerFrom(s) {
  const ps = s.planets.filter(claimable);
  if (!ps.length) return s.controller || '';
  const first = ps[0].controller || '';
  return first && ps.every(p => p.controller === first) ? first : '';
}
function syncOwnership(d, logIt = false) {
  for (const s of d.systems) {
    for (const p of s.planets) {
      if (!claimable(p) && p.controller) {
        if (logIt) addLog(d, `${p.name} can't be held (${p.type} world), so it's unclaimed`);
        p.controller = '';
        delete p.territory;
      }
    }
    const now = systemOwnerFrom(s);
    if ((s.controller || '') !== now) {
      if (logIt) {
        const fnm = id => d.factions.find(f => f.id === id)?.name || 'no one';
        addLog(d, now ? `${s.name} is now held by ${fnm(now)} (all its planets)` : `${s.name} is no longer held by ${fnm(s.controller)}`);
      }
      s.controller = now;
    }
  }
}
function addLog(d, text) {
  d.log.push({ at: new Date().toISOString(), by: me?.login || '', text });
  if (d.log.length > 300) d.log.splice(0, d.log.length - 300);
}

/* ---------- ownership & stats ---------- */
function holders(s) {
  const counts = {};
  s.planets.forEach(p => { if (faction(p.controller)) counts[p.controller] = (counts[p.controller] || 0) + 1; });
  return counts;
}
function isContested(s) {
  const h = Object.keys(holders(s));
  if (h.length > 1) return true;
  return !!(faction(s.controller) && h.length === 1 && h[0] !== s.controller);
}
function stats() {
  const d = D();
  const st = Object.fromEntries(d.factions.map(f => [f.id, { systems: 0, planets: 0, wins: 0, losses: 0, draws: 0 }]));
  d.systems.forEach(s => {
    if (st[s.controller]) st[s.controller].systems++;
    s.planets.forEach(p => { if (st[p.controller]) st[p.controller].planets++; });
  });
  d.battles.forEach(b => {
    if (!b.winner) return;
    if (b.winner === 'draw') { [b.attacker, b.defender].forEach(f => st[f] && st[f].draws++); return; }
    const w = b[b.winner], l = b[b.winner === 'attacker' ? 'defender' : 'attacker'];
    if (st[w]) st[w].wins++;
    if (st[l]) st[l].losses++;
  });
  return st;
}

/* ---------- mutations / undo ---------- */
// Each undo step stores the data and the unsaved-changes list as they were, so undo unwinds both.
function snapshot(pre) {
  S.undo.push(pre ?? JSON.stringify(D()));
  (S.undoChanges ||= []).push(S.changes.slice());
  if (S.undo.length > 100) { S.undo.shift(); S.undoChanges.shift(); }
  S.redoKept = { redo: S.redo, redoChanges: S.redoChanges || [] };
  S.redo = []; S.redoChanges = [];
}
// A snapshot taken for an action that ended up changing nothing: drop it and give Redo back.
function dropSnapshot() {
  S.undo.pop(); S.undoChanges?.pop();
  if (S.redoKept) { S.redo = S.redoKept.redo; S.redoChanges = S.redoKept.redoChanges; }
  S.redoKept = null;
  renderToolbar();
}
function resetHistory() { S.undo = []; S.redo = []; S.undoChanges = []; S.redoChanges = []; S.redoKept = null; S.liveSnap = null; }
const isDirtyNow = () => !!S.indexDirty || !!(S.needsBranch && S.legacy && S.edit) || JSON.stringify(D()) !== S.base;
function mutate(label, fn, { panel = true, pre } = {}) {
  snapshot(pre);
  fn(D());
  syncOwnership(D(), true);
  S.changes.push(label);
  setDirty(true);
  renderTop(); renderMap(); renderToolbar();
  if (panel) renderPanel();
}
function undo() {
  if (!S.undo.length) return;
  S.redo.push(JSON.stringify(D())); (S.redoChanges ||= []).push(S.changes.slice());
  S.data = JSON.parse(S.undo.pop()); S.changes = S.undoChanges?.pop() || [];
  afterHistory();
}
function redo() {
  if (!S.redo.length) return;
  S.undo.push(JSON.stringify(D())); (S.undoChanges ||= []).push(S.changes.slice());
  S.data = JSON.parse(S.redo.pop()); S.changes = S.redoChanges?.pop() || [];
  afterHistory();
}
function afterHistory() {
  S.laneStart = null; S.liveSnap = null; // a half-drawn lane may start at something undo just removed
  let fit_ = false;
  if (S.level === 'planet' && !curPlanet()) { S.level = 'system'; S.planetId = null; fit_ = true; }
  if (S.systemId && !curSys()) { S.level = 'sector'; S.systemId = null; S.planetId = null; fit_ = true; }
  if (fit_) history.replaceState(null, '', location.pathname + location.search + (S.level === 'system' ? `#${encodeURIComponent(S.systemId)}` : ''));
  if (S.sel && !resolveSel(S.sel)) S.sel = null;
  const dirty = isDirtyNow();
  if (!dirty) S.changes = [];
  setDirty(dirty);
  render();
  if (fit_) fit();
}
function setDirty(v) {
  S.dirty = v;
  renderSaveState();
}
function renderSaveState() {
  const n = S.changes.length;
  $('#dirty').hidden = !S.dirty;
  $('#dirty').textContent = n ? `${n} unsaved change${n === 1 ? '' : 's'}` : 'Unsaved changes';
  $('#btn-save').hidden = !(S.edit && S.dirty);
  $('#btn-discard').hidden = !S.dirty;
}

async function discardChanges() {
  const n = S.changes.length;
  if (!confirm(`Throw away ${n ? `${n} unsaved change${n === 1 ? '' : 's'}` : 'your unsaved changes'}? The campaign goes back to how it was at the last save. This can't be undone.`)) return;
  const savedIndex = JSON.parse(S.baseIndex || '[]');
  const stillExists = savedIndex.some(c => c.slug === S.slug) || S.legacy?.slug === S.slug;
  S.index = savedIndex;
  S.indexDirty = false;
  S.changes = []; resetHistory(); S.battleDraft = null; S.laneStart = null;
  if (stillExists) {
    S.data = normalize(JSON.parse(S.base));
  } else {
    // An unsaved new campaign: go back to the one that was open before.
    const slug = pickSlug() || savedIndex[0]?.slug;
    if (slug) { await loadCampaign(slug); const url = new URL(location.href); url.searchParams.set('c', slug); history.replaceState(null, '', url); }
  }
  if (S.legacy && S.needsBranch && S.edit) S.legacy = { ...S.legacy, data: normalize(JSON.parse(S.base)) };
  if (S.systemId && !curSys()) { S.level = 'sector'; S.systemId = null; }
  if (S.sel && !resolveSel(S.sel)) S.sel = null;
  setDirty(false);
  render();
  toast('Changes thrown away.');
}

function resolveSel(sel) {
  if (!sel) return null;
  if (sel.kind === 'system') return sys(sel.id);
  if (sel.kind === 'planet') return sys(sel.sys)?.planets.find(p => p.id === sel.id);
  if (sel.kind === 'pin') return D().pins.find(p => p.id === sel.id);
  if (sel.kind === 'lane') return D().lanes.find(l => laneId(l) === sel.id);
  if (sel.kind === 'hex') return S.level === 'planet' ? sel : null;
  return null;
}

/* ---------- loading ---------- */
const campaignPath = slug => `campaigns/${slug}.json`;

async function readJson(path, ref) {
  return token ? gh.apiGet(token, loc, path, ref) : gh.rawGet(loc, path);
}

// A failed read must never look like "nothing saved yet": that path shows the old sample file,
// and saving over it would replace the real campaign. Failures set S.loadError and stop editing.
function loadMsg(e, what = 'the campaigns') {
  if (e instanceof SyntaxError) return `The data for ${what} on GitHub couldn't be read (the file looks damaged). Nothing was changed.`;
  if (e?.status === 403) return `GitHub refused to send ${what} (it may be rate-limiting this connection). Wait a minute and try again.`;
  if (e?.status) return `GitHub had a problem sending ${what} (error ${e.status}). Try again in a minute.`;
  return `Couldn't reach GitHub to load ${what}. Check your connection and try again.`;
}
async function loadIndex() {
  S.needsBranch = false;
  S.legacy = null;
  S.head = null;
  S.loadError = null;
  if (token) {
    try { S.head = await gh.getHead(token, loc); } catch (e) {
      if (e.status === 401) { setToken(null); S.loginExpired = true; } // read as a visitor instead
      else { console.warn(e); S.loadError = loadMsg(e); S.index = []; return; }
    }
  }
  let index = null;
  if (!(token && !S.head)) {
    try { index = await readJson('campaigns.json', S.head); } catch (e) { console.warn('Index load failed', e); S.loadError = loadMsg(e); S.index = []; return; }
    if (index != null && !Array.isArray(index)) { S.loadError = loadMsg(new SyntaxError('bad index'), 'the campaign list'); S.index = []; return; }
  }
  if (Array.isArray(index)) {
    S.index = index.filter(isObj).map(c => ({ ...c, slug: cleanId(c.slug), name: cleanText(c.name), status: c.status === 'archived' ? 'archived' : 'active', created: cleanText(c.created) })).filter(c => c.slug);
    return;
  }

  // Nothing saved on the data branch yet.
  S.needsBranch = !token || !S.head;
  S.index = [];
  if (!loc.external) {
    // First run: bring the older single-campaign file over as the first campaign.
    try {
      const r = await fetch(`${site.legacyDataPath}?v=${Date.now()}`, { cache: 'no-store' });
      if (r.ok) {
        const legacy = normalize(await r.json());
        const slug = slugify(legacy.meta.name) || 'campaign-1';
        S.index = [{ slug, name: legacy.meta.name, status: 'active', created: today() }];
        S.legacy = { slug, data: legacy };
      }
    } catch { /* no legacy file */ }
  }
}

async function loadCampaign(slug) {
  S.slug = slug;
  S.loadFailed = false;
  if (S.loadError && !S.index.length) S.loadFailed = true;
  else S.loadError = null;
  let data = null;
  if (S.legacy?.slug === slug) data = JSON.parse(JSON.stringify(S.legacy.data));
  else {
    try { data = await readJson(campaignPath(slug), S.head); } catch (e) { console.warn(e); S.loadFailed = true; S.loadError = loadMsg(e, 'this campaign'); }
    if (data != null && !isObj(data)) { data = null; S.loadFailed = true; S.loadError = loadMsg(new SyntaxError('bad campaign'), 'this campaign'); }
  }
  S.data = normalize(data || { meta: { name: entry()?.name || 'Untitled campaign' } });
  S.base = JSON.stringify(S.data);
  S.baseIndex = JSON.stringify(S.index);
  resetHistory(); S.changes = [];
  S.sel = null; S.battleDraft = null; S.laneStart = null;
  setDirty(false);
  loadJournal();
  if (!STORY_VIEW && !S.loadFailed) markFresh();
  if (S.loadFailed && S.edit) S.edit = false;
}

function pickSlug() {
  const q = new URLSearchParams(location.search).get('c');
  if (q && S.index.some(c => c.slug === q)) return q;
  const active = S.index.filter(c => c.status !== 'archived').sort((a, b) => String(b.created).localeCompare(String(a.created)));
  return (active[0] || S.index[0])?.slug || null;
}

async function openCampaign(slug, { replace = false, fromHistory = false } = {}) {
  if (S.dirty && !confirm('You have unsaved changes in this campaign. Switch anyway and lose them?')) {
    if (fromHistory) { const u = new URL(location.href); u.searchParams.set('c', S.slug); history.pushState(null, '', u); }
    renderTop(); return;
  }
  if (S.dirty) { S.index = JSON.parse(S.baseIndex || '[]'); S.indexDirty = false; } // an unsaved new campaign is dropped, not published later
  await loadCampaign(slug);
  const url = new URL(location.href);
  url.searchParams.set('c', slug);
  url.hash = '';
  history[replace ? 'replaceState' : 'pushState'](null, '', url);
  if (archived() && S.edit) S.edit = false;
  S.level = 'sector'; S.systemId = null;
  render(); fit();
  if (S.loadError) toast(S.loadError);
}

/* ---------- saving ---------- */
function commitMessage() {
  const uniq = [...new Set(S.changes)];
  const summary = uniq.length ? `${uniq.slice(0, 5).join('; ')}${uniq.length > 5 ? ` (+${uniq.length - 5} more)` : ''}` : 'update';
  return `campaign(${S.slug}): ${summary}${me ? `\n\nSaved by ${me.login}` : ''}`;
}
function filesToSave() {
  const files = { [campaignPath(S.slug)]: JSON.stringify(D(), null, 2) + '\n' };
  const e = entry();
  if (e && e.name !== D().meta.name) { e.name = D().meta.name; S.indexDirty = true; }
  if (S.indexDirty || S.needsBranch) files['campaigns.json'] = JSON.stringify(S.index, null, 2) + '\n';
  return files;
}

async function save() {
  if (!S.dirty) return;
  if (S.loadFailed) { toast('This campaign did not load properly, so saving is blocked to protect the copy on GitHub. Reload the page.'); return; }
  const btn = $('#btn-save');
  btn.disabled = true; btn.textContent = 'Saving…';
  try {
    let attempt = 0;
    for (;;) {
      try {
        S.head = await gh.commitFiles(token, loc, filesToSave(), commitMessage(), S.needsBranch ? null : S.head);
        break;
      } catch (e) {
        if (e.status !== 409 || attempt++ > 2) throw e;
        await mergeWithLatest();
      }
    }
    S.needsBranch = false; S.legacy = null; S.indexDirty = false;
    S.base = JSON.stringify(D()); S.baseIndex = JSON.stringify(S.index);
    S.changes = [];
    setDirty(false);
    const cf = S.lastConflicts || [];
    S.lastConflicts = [];
    if (cf.length) {
      const dlg = $('#dlg');
      dlg.innerHTML = `<form method="dialog"><h2>Saved, and merged with someone else's changes</h2><p>Someone saved while you were editing. Both sets of changes were combined. These details were changed by both of you; <strong>your version was kept</strong> each time:</p><ul class="changelog">${cf.map(c => `<li>${esc(c)}</li>`).join('')}</ul><p class="muted small">If that's wrong, fix it and save again.</p><div class="row"><button value="ok" class="primary">OK</button></div></form>`;
      dlg.showModal();
    } else if (S.merged) toast('Saved. Someone else saved meanwhile; both sets of changes were combined.');
    else toast('Saved. Viewers see it within about 5 minutes.');
    S.merged = false;
  } catch (e) {
    if (e.status === 401 || e.status === 403) toast('GitHub refused the save. Your login may have expired or lacks write access. Log in again.');
    else if (!e.status && !(e.message === 'Failed to fetch' || /too long/.test(e.message))) toast('Save failed: GitHub sent back an answer the site could not read. Your changes are still here; press Save again in a minute.');
    else if (!e.status) toast(`Save failed: couldn't reach GitHub${/too long/.test(e.message) ? ' (it took too long to answer)' : ''}. Your changes are still here; check your connection and press Save again.`);
    else toast(`Save failed: GitHub answered with error ${e.status}. Your changes are still here; try Save again in a minute.`);
  } finally {
    btn.disabled = false; btn.textContent = 'Save';
  }
}

async function mergeWithLatest() {
  const head = await gh.getHead(token, loc);
  const theirsRaw = head ? await gh.apiGet(token, loc, campaignPath(S.slug), head) : null;
  const theirs = normalize(theirsRaw || JSON.parse(S.base));
  const theirsIndex = (head && await gh.apiGet(token, loc, 'campaigns.json', head)) || [];
  const conflicts = [];
  const merged = normalize(merge3(JSON.parse(S.base), D(), theirs, '', conflicts));
  S.merged = true;
  const indexConflicts = [];
  const mergedIndex = merge3(JSON.parse(S.baseIndex || '[]'), S.index, theirsIndex, '', indexConflicts);
  S.data = merged; S.index = mergedIndex; S.head = head; S.needsBranch = !head;
  S.indexDirty = true;
  S.base = JSON.stringify(theirs); S.baseIndex = JSON.stringify(theirsIndex);
  if (S.sel && !resolveSel(S.sel)) S.sel = null;
  render();
  S.lastConflicts = (S.lastConflicts || []).concat(conflicts.map(c => describeConflict(c, [D(), theirs])),
    indexConflicts.map(c => describeConflict(c, [S.index, theirsIndex], 'campaign list')));
}
// Turn a merge conflict into a sentence: names (looked up in my copy, then theirs) and both values.
function describeConflict(c, roots, rootName = 'campaign') {
  const parts = String(c.path).split('.').filter(Boolean);
  const names = [];
  for (const root of roots) {
    const found = [];
    let node = root;
    for (const p of parts) {
      if (Array.isArray(node)) node = node.find(x => x.id === p || x.slug === p);
      else node = node?.[p];
      if (node && typeof node === 'object' && (node.name || node.title || node.label)) found.push(node.name || node.title || node.label);
    }
    if (found.length > names.length) names.splice(0, names.length, ...found);
  }
  const field = parts[parts.length - 1];
  const label = { controller: 'owner', name: 'name', notes: 'notes', title: 'title', winner: 'result', label: 'label', status: 'status' }[field] || field;
  const show = v => (v == null || v === '' ? '(empty)' : typeof v === 'object' ? (v.name || v.title || v.label || 'details') : String(v)).slice(0, 80);
  const where = names.join(' › ') || rootName;
  if (c.kind === 'iDeleted') return `${where}: you deleted it, but they had edited it. Your deletion was kept.`;
  if (c.kind === 'theyDeleted') return `${where}: they deleted it, but you had edited it. Your copy was kept.`;
  return `${where}, ${label}: you had "${show(c.mine)}", they had "${show(c.theirs)}". Yours was kept.`;
}

function exportJson() {
  const blob = new Blob([JSON.stringify(D(), null, 2) + '\n'], { type: 'application/json' });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = `${S.slug || 'campaign'}.json`;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
}

/* ---------- view / zoom ---------- */
let zoomRaf = 0;
function applyVB() {
  const v = S.vb;
  svg.setAttribute('viewBox', `${v.x} ${v.y} ${v.w} ${v.h}`);
  const r = svg.getBoundingClientRect();
  if (r.width && r.height) {
    const k = Math.max(v.w / r.width, v.h / r.height);
    svg.style.setProperty('--k', k.toFixed(3));
    if (Math.abs(k - S.k) / S.k > 0.02) {
      S.k = k;
      cancelAnimationFrame(zoomRaf);
      zoomRaf = requestAnimationFrame(() => renderMap(true));
    }
  }
}
function fit() {
  flushView();
  let box;
  if (S.level === 'sector') {
    const b = sectorBox(), m = Math.max(b.w, b.h) * 0.04;
    box = { x: b.x - m, y: b.y - m * 2, w: b.w + m * 2, h: b.h + m * 3 };
  } else if (S.level === 'planet') {
    const b = mapBounds(planetMap(curPlanet()).n);
    const u = Math.max(b.w, b.h) / 100;
    box = { x: -14 - u * 3, y: -14 - u * 5, w: b.w + 28 + u * 6, h: b.h + 28 + u * 12 };
  } else {
    const b = systemBox(curSys()), m = Math.max(b.w, b.h) * 0.04;
    box = { x: b.x - m, y: b.y - m * 2, w: b.w + m * 2, h: b.h + m * 3 };
  }
  const r = svg.getBoundingClientRect();
  // Leave room at the top for the brush palette on planet maps, so it doesn't cover the chart's title.
  const top = S.level === 'planet' && S.edit && !isPhone() ? 64 : 0;
  const visH = Math.max(120, r.height - (isPhone() ? 170 : 0) - top);
  if (r.width && r.height) {
    const k = Math.max(box.w / r.width, box.h / visH);
    const w = r.width * k, h = r.height * k;
    S.vb = { x: box.x + box.w / 2 - w / 2, y: box.y + box.h / 2 - (visH / 2 + top) * k, w, h };
  } else S.vb = box;
  applyVB();
}
// On phones, keep a tapped item above the bottom sheet.
function keepVisible(x, y) {
  if (!isPhone()) return;
  flushView();
  const r = svg.getBoundingClientRect();
  const visH = r.height - sheetPx();
  const k = S.vb.h / r.height;
  const sy = (y - S.vb.y) / k;
  if (sy > visH - 40 || sy < 20) { S.vb = { ...S.vb, y: y - (visH * 0.45) * k }; applyVB(); }
  const sx = (x - S.vb.x) / k;
  if (sx < 30 || sx > r.width - 30) { S.vb = { ...S.vb, x: x - S.vb.w / 2 }; applyVB(); }
}
function selPoint(selObj) {
  const o = resolveSel(selObj);
  if (!o) return null;
  if (selObj.kind === 'planet') { const R = orbitR(o.orbit || 1), a = (o.angle || 0) * Math.PI / 180; return [Math.cos(a) * R, Math.sin(a) * R]; }
  if (selObj.kind === 'lane') return null;
  if (selObj.kind === 'hex') return hexCenter(selObj.q, selObj.r);
  return [o.x, o.y];
}
function zoom(f, cx, cy) {
  flushView();
  const v = S.vb;
  const nw = clamp(v.w * f, 150, 6000);
  const k = nw / v.w;
  if (cx == null) { cx = v.x + v.w / 2; cy = v.y + v.h / 2; }
  S.vb = { x: cx - (cx - v.x) * k, y: cy - (cy - v.y) * k, w: v.w * k, h: v.h * k };
  applyVB();
}
function centerOn(x, y) {
  flushView();
  const v = S.vb;
  S.vb = { ...v, x: x - v.w / 2, y: y - v.h / 2 };
  applyVB();
}
function clientToSvg(x, y) {
  const p = svg.createSVGPoint();
  p.x = x; p.y = y;
  return p.matrixTransform(svg.getScreenCTM().inverse());
}
function toSvg(e) {
  flushView();
  return clientToSvg(e.clientX, e.clientY);
}
// Pan, pinch and wheel input arrives faster than the screen redraws: keep only the latest and apply it once per frame.
const viewQ = { frame: 0, pan: null, pinch: null, wheel: null };
function queueView() {
  if (!viewQ.frame) viewQ.frame = requestAnimationFrame(runView);
}
function runView() {
  if (viewQ.frame) cancelAnimationFrame(viewQ.frame);
  viewQ.frame = 0;
  const { pan, pinch: pz, wheel } = viewQ;
  viewQ.pan = viewQ.pinch = viewQ.wheel = null;
  if (pan) { S.vb = pan; applyVB(); }
  if (pz) { const c = clientToSvg(pz.x, pz.y); zoom(pz.w / S.vb.w, c.x, c.y); }
  if (wheel) { const c = clientToSvg(wheel.x, wheel.y); zoom(wheel.f, c.x, c.y); }
}
// Apply any queued view change now, so reads of the map's coordinates are current.
function flushView() {
  if (viewQ.frame) runView();
}

function goSystem(id, { keepSel = false } = {}) {
  if (!sys(id)) return;
  clearTimeout(visTimer);
  const fromPlanet = S.level === 'planet' ? S.planetId : null;
  S.level = 'system'; S.systemId = id; S.planetId = null; S.laneStart = null;
  if (!keepSel) S.sel = fromPlanet && curSys().planets.some(p => p.id === fromPlanet) ? { kind: 'planet', id: fromPlanet, sys: id } : null;
  if (['system', 'lane'].includes(S.tool)) S.tool = 'select';
  history.replaceState(null, '', `${location.pathname}${location.search}#${encodeURIComponent(id)}`);
  if (isPhone()) document.body.dataset.sheet = 'peek';
  render(); fit();
}
function goSector() {
  const from = S.systemId;
  clearTimeout(visTimer);
  S.level = 'sector'; S.systemId = null; S.planetId = null; S.laneStart = null;
  S.sel = from && sys(from) ? { kind: 'system', id: from } : null;
  if (S.tool === 'planet') S.tool = 'select';
  history.replaceState(null, '', location.pathname + location.search);
  if (isPhone()) document.body.dataset.sheet = 'peek';
  render(); fit();
}
function goPlanet(sysId, planetId) {
  const s = sys(sysId);
  if (!s || !s.planets.some(p => p.id === planetId)) return;
  if (!hasGround(s.planets.find(p => p.id === planetId))) {
    if (S.level !== 'system' || S.systemId !== sysId) goSystem(sysId);
    select({ kind: 'planet', id: planetId, sys: sysId });
    toast('A gas giant has no ground to map.');
    return;
  }
  clearTimeout(visTimer);
  S.level = 'planet'; S.systemId = sysId; S.planetId = planetId; S.sel = null; S.laneStart = null;
  if (['system', 'lane', 'planet'].includes(S.tool)) S.tool = 'select';
  history.replaceState(null, '', `${location.pathname}${location.search}#${encodeURIComponent(sysId)}/${encodeURIComponent(planetId)}`);
  if (isPhone()) document.body.dataset.sheet = 'peek';
  render(); fit();
}
function goTo(sysId, planetId) {
  if (S.level !== 'system' || S.systemId !== sysId) goSystem(sysId);
  if (planetId) select({ kind: 'planet', id: planetId, sys: sysId });
}
function goToPin(p) {
  if (p.scope === 'sector') { if (S.level !== 'sector') goSector(); }
  else if (String(p.scope).startsWith('planet:')) {
    const pid = p.scope.slice(7), s = D().systems.find(x => x.planets.some(q => q.id === pid));
    if (s && (S.level !== 'planet' || S.planetId !== pid)) goPlanet(s.id, pid);
  }
  else if (S.level !== 'system' || S.systemId !== p.scope) goSystem(p.scope);
  centerOn(p.x, p.y);
  select({ kind: 'pin', id: p.id, sys: S.systemId });
}

/* ---------- map rendering ---------- */
const starCache = {};
// Chart backdrop for the current army: base colour, stains, decoration and stars.
function starfield(key, x0, y0, w, h, n) {
  const T = theme().chart, ck = `${themeId()}|${key}`;
  if (starCache[ck]) return starCache[ck];
  const r = rng(key.length * 7919 + n);
  let out = `<rect x="${x0}" y="${y0}" width="${w}" height="${h}" fill="${T.bg}"/>`;
  out += `<rect x="${x0}" y="${y0}" width="${w}" height="${h}" fill="url(#t-stipple)" opacity="${T.decor === 'grid' ? 0.5 : 0.25}"/>`;
  for (let i = 0; i < 8; i++) {
    out += `<circle cx="${(x0 + r() * w).toFixed(0)}" cy="${(y0 + r() * h).toFixed(0)}" r="${(200 + r() * 380).toFixed(0)}" fill="${T.stains[i % T.stains.length]}" opacity="${(0.35 + r() * 0.3).toFixed(2)}" filter="url(#nebula)"/>`;
  }
  if (T.decor === 'grid') {
    const step = 100;
    let grid = '';
    for (let x = Math.ceil(x0 / step) * step; x < x0 + w; x += step) grid += `M${x} ${y0}V${y0 + h}`;
    for (let y = Math.ceil(y0 / step) * step; y < y0 + h; y += step) grid += `M${x0} ${y}H${x0 + w}`;
    out += `<path d="${grid}" stroke="${T.grid}" stroke-opacity=".12" stroke-width="1" fill="none"/>`;
  } else if (T.decor === 'circuits') {
    // Right-angled glowing traces ending in nodes.
    let d = '', nodes = '';
    for (let i = 0; i < 70; i++) {
      let x = Math.round((x0 + r() * w) / 20) * 20, y = Math.round((y0 + r() * h) / 20) * 20;
      d += `M${x} ${y}`;
      for (let k = 0; k < 3 + Math.floor(r() * 4); k++) {
        const len = (2 + Math.floor(r() * 6)) * 20;
        if (k % 2) y += (r() < 0.5 ? -1 : 1) * len; else x += (r() < 0.5 ? -1 : 1) * len;
        d += `L${x} ${y}`;
      }
      nodes += `<circle cx="${x}" cy="${y}" r="3" fill="none" stroke="${T.grid}" stroke-opacity=".3"/>`;
    }
    out += `<path d="${d}" stroke="${T.grid}" stroke-opacity=".1" stroke-width="1.5" fill="none"/>${nodes}`;
  } else if (T.decor === 'thorns') {
    // Curling barbed vines.
    let d = '';
    for (let i = 0; i < 45; i++) {
      const x = x0 + r() * w, y = y0 + r() * h, a = r() * Math.PI * 2, L = 80 + r() * 160;
      const ex = x + Math.cos(a) * L, ey = y + Math.sin(a) * L, cx = (x + ex) / 2 + (r() - 0.5) * L, cy = (y + ey) / 2 + (r() - 0.5) * L;
      d += `M${x.toFixed(0)} ${y.toFixed(0)}Q${cx.toFixed(0)} ${cy.toFixed(0)} ${ex.toFixed(0)} ${ey.toFixed(0)}`;
      for (let k = 1; k < 4; k++) {
        const t = k / 4, px = (1 - t) ** 2 * x + 2 * (1 - t) * t * cx + t * t * ex, py = (1 - t) ** 2 * y + 2 * (1 - t) * t * cy + t * t * ey;
        const sa = a + (k % 2 ? 1 : -1) * 1.1;
        d += `M${px.toFixed(0)} ${py.toFixed(0)}l${(Math.cos(sa) * 9).toFixed(0)} ${(Math.sin(sa) * 9).toFixed(0)}`;
      }
    }
    out += `<path d="${d}" stroke="${T.grid}" stroke-opacity=".13" stroke-width="1.4" fill="none" stroke-linecap="round"/>`;
  }
  for (let i = 0; i < n; i++) {
    const sz = r();
    out += `<circle cx="${(x0 + r() * w).toFixed(1)}" cy="${(y0 + r() * h).toFixed(1)}" r="${(sz < 0.93 ? 0.5 + r() * 0.8 : 1.4 + r() * 1).toFixed(2)}" fill="${T.stars}" opacity="${(0.15 + r() * 0.45).toFixed(2)}"/>`;
  }
  return (starCache[ck] = out);
}

// Frame, corner pieces, title plate and compass around a box of the map, in the army's style.
function chartFrame(box, title) {
  const T = theme().chart;
  const { x, y, w, h } = box, u = Math.max(w, h) / 100, dark = T.dark;
  const sw = v => (u * v).toFixed(2);
  let o = `<g class="frame" pointer-events="none">`;
  o += `<rect x="${x}" y="${y}" width="${w}" height="${h}" fill="none" stroke="${dark}" stroke-width="${sw(1.4)}"/>`;
  o += `<rect x="${x}" y="${y}" width="${w}" height="${h}" fill="none" stroke="url(#brass)" stroke-width="${sw(0.5)}"${T.frame === 'tomb' ? ' filter="url(#glow)"' : ''}/>`;
  o += `<rect x="${x + u * 1.2}" y="${y + u * 1.2}" width="${w - u * 2.4}" height="${h - u * 2.4}" fill="none" stroke="${T.frameB}" stroke-width="${sw(0.15)}"${T.frame === 'tomb' ? ` stroke-dasharray="${sw(3)} ${sw(1)}"` : ''}/>`;
  const corners = [[x, y, 0], [x + w, y, 90], [x + w, y + h, 180], [x, y + h, 270]];
  if (T.frame === 'tomb') {
    // Stepped glyph blocks and a row of studs along the top edge.
    for (const [cx, cy, rot] of corners) {
      o += `<g transform="translate(${cx} ${cy}) rotate(${rot})"><path d="M${-u * 1.6} ${-u * 1.6}h${u * 4.2}v${u * 1.2}h${-u * 3}v${u * 3}h${-u * 1.2}z" fill="${dark}" stroke="url(#brass)" stroke-width="${sw(0.3)}"/><rect x="${-u * 0.5}" y="${-u * 0.5}" width="${u}" height="${u}" fill="${T.accent}" filter="url(#glow)"/></g>`;
    }
    for (let k = 1; k < 12; k++) if (k < 4 || k > 8) o += `<circle cx="${x + (w * k) / 12}" cy="${y}" r="${sw(0.45)}" fill="${T.accent}" opacity=".8"/>`;
  } else if (T.frame === 'thorn') {
    // Hooked blade corners and barbs along every edge.
    for (const [cx, cy, rot] of corners) {
      o += `<g transform="translate(${cx} ${cy}) rotate(${rot})"><path d="M${-u * 1.2} ${-u * 1.2}C${u * 2} ${-u * 2.2} ${u * 4} ${-u * 1} ${u * 5} ${u * 0.8}C${u * 3} ${-u * 0.2} ${u * 1} ${u * 0.2} ${u * 0.4} ${u * 0.4}C${u * 0.2} ${u * 1} ${-u * 0.2} ${u * 3} ${u * 0.8} ${u * 5}C${-u * 1} ${u * 4} ${-u * 2.2} ${u * 2} ${-u * 1.2} ${-u * 1.2}Z" fill="${dark}" stroke="url(#brass)" stroke-width="${sw(0.3)}"/></g>`;
    }
    let barbs = '';
    const step = u * 6;
    for (let t = x + step; t < x + w - step / 2; t += step) barbs += `M${t} ${y}l${u * 0.6} ${-u * 1.3}l${u * 0.6} ${u * 1.3}M${t} ${y + h}l${u * 0.6} ${u * 1.3}l${u * 0.6} ${-u * 1.3}`;
    for (let t = y + step; t < y + h - step / 2; t += step) barbs += `M${x} ${t}l${-u * 1.3} ${u * 0.6}l${u * 1.3} ${u * 0.6}M${x + w} ${t}l${u * 1.3} ${u * 0.6}l${-u * 1.3} ${u * 0.6}`;
    o += `<path d="${barbs}" fill="${T.frameB}" stroke="url(#brass)" stroke-width="${sw(0.15)}"/>`;
  } else {
    for (const [cx, cy] of corners) {
      o += `<g transform="translate(${cx} ${cy})"><rect x="${-u}" y="${-u}" width="${2 * u}" height="${2 * u}" fill="${dark}" stroke="url(#brass)" stroke-width="${sw(0.35)}" transform="rotate(45)"/><circle r="${sw(0.35)}" fill="${T.accent}"/></g>`;
    }
    if (T.candles) {
      // Rivets along the frame.
      let riv = '';
      const step = u * 4;
      for (let t = x + step; t < x + w - step / 2; t += step) riv += `<circle cx="${t.toFixed(1)}" cy="${y + h}" r="${sw(0.28)}"/><circle cx="${t.toFixed(1)}" cy="${y}" r="${sw(0.28)}"/>`;
      for (let t = y + step; t < y + h - step / 2; t += step) riv += `<circle cx="${x}" cy="${t.toFixed(1)}" r="${sw(0.28)}"/><circle cx="${x + w}" cy="${t.toFixed(1)}" r="${sw(0.28)}"/>`;
      o += `<g fill="#3a2a16" stroke="#c9a052" stroke-width="${sw(0.08)}">${riv}</g>`;
      // Hazard-striped plates in the lower corners.
      const hz = (hx, hy) => `<g transform="translate(${hx} ${hy})"><clipPath id="hzc${Math.round(hx)}"><rect x="${-u * 3}" y="${-u * 0.7}" width="${u * 6}" height="${u * 1.4}"/></clipPath><rect x="${-u * 3}" y="${-u * 0.7}" width="${u * 6}" height="${u * 1.4}" fill="#1a1206" stroke="#8a6a36" stroke-width="${sw(0.12)}"/><g clip-path="url(#hzc${Math.round(hx)})">${Array.from({ length: 8 }, (_, i) => `<path d="M${(-u * 3.5 + i * u * 0.9).toFixed(1)} ${u * 0.7}l${u * 0.6} ${-u * 1.4}h${u * 0.4}l${-u * 0.6} ${u * 1.4}z" fill="#c9962e" opacity=".8"/>`).join('')}</g></g>`;
      o += hz(x + w * 0.82, y + h) + hz(x + w * 0.62, y + h);
      // Candles beside the title plate, wax dripping, flames flickering.
      const candle = (cx, cy, hgt, seed) => {
        const fl = MOTION ? `<animateTransform attributeName="transform" type="scale" values="1 1;.85 1.12;1.05 .92;.9 1.08;1 1" dur="${(1.1 + seed * 0.37).toFixed(2)}s" repeatCount="indefinite" additive="sum"/>` : '';
        return `<g transform="translate(${cx.toFixed(1)} ${cy.toFixed(1)})">
          <rect x="${-u * 0.45}" y="${-hgt}" width="${u * 0.9}" height="${hgt}" fill="#d8ccb0" stroke="#3a2a16" stroke-width="${sw(0.08)}"/>
          <path d="M${-u * 0.45} ${-hgt}q${u * 0.2} ${u * 0.8} 0 ${u * 1.4}M${u * 0.2} ${-hgt}v${u * 0.9}" stroke="#efe6d2" stroke-width="${sw(0.2)}" fill="none"/>
          <circle cy="${-hgt - u * 0.8}" r="${u * 1.6}" fill="#ffb347" opacity=".18" filter="url(#glow)">${MOTION ? `<animate attributeName="opacity" values=".12;.26;.15;.22;.12" dur="${(1.7 + seed * 0.3).toFixed(2)}s" repeatCount="indefinite"/>` : ''}</circle>
          <g transform="translate(0 ${-hgt - u * 0.15})"><path d="M0 ${-u * 1.3}C${u * 0.45} ${-u * 0.6} ${u * 0.4} 0 0 0C${-u * 0.4} 0 ${-u * 0.45} ${-u * 0.6} 0 ${-u * 1.3}Z" fill="#ffcf6b">${fl}</path><path d="M0 ${-u * 0.7}C${u * 0.2} ${-u * 0.35} ${u * 0.18} 0 0 0C${-u * 0.18} 0 ${-u * 0.2} ${-u * 0.35} 0 ${-u * 0.7}Z" fill="#fff4d0"/></g>
        </g>`;
      };
      const cxL = x + w / 2 - Math.min(w * 0.35, (title || '').length * u * 1.8 + u * 4) - u * 4, cxR = x + w - (cxL - x);
      o += `<g class="candles">${candle(cxL, y - u * 0.6, u * 3.2, 1)}${candle(cxL - u * 1.6, y - u * 0.6, u * 2.2, 2)}${candle(cxR, y - u * 0.6, u * 2.8, 3)}${candle(cxR + u * 1.5, y - u * 0.6, u * 1.8, 4)}</g>`;
      // A wax seal with ribbons hanging under the title plate.
      o += `<g transform="translate(${x + w / 2 + u * 6} ${y + u * 2.2})"><path d="M${-u * 0.6} 0l${-u * 0.5} ${u * 4}l${u * 0.7} ${-u * 0.6}l${u * 0.4} ${u * 0.7}z M${u * 0.4} 0l${u * 0.6} ${u * 3.4}l${-u * 0.7} ${-u * 0.5}l${-u * 0.3} ${u * 0.6}z" fill="#d8ccb0" stroke="#3a2a16" stroke-width="${sw(0.06)}"/><circle r="${u * 1.25}" fill="#7a1a14" stroke="#4a0d0a" stroke-width="${sw(0.15)}"/><circle r="${u * 0.75}" fill="none" stroke="#b33a2a" stroke-width="${sw(0.12)}"/></g>`;
    }
  }
  if (title) {
    const fs = u * 2.1, tw = Math.min(w * 0.7, title.length * fs * 0.85 + fs * 2);
    const plate = T.frame === 'tomb'
      ? `M${-tw / 2 - fs} ${-fs * 0.5}l${fs * 0.6} ${-fs * 0.6}h${tw + fs * 0.8}l${fs * 0.6} ${fs * 0.6}v${fs}l${-fs * 0.6} ${fs * 0.6}h${-tw - fs * 0.8}l${-fs * 0.6} ${-fs * 0.6}z`
      : T.frame === 'thorn'
        ? `M${-tw / 2 - fs * 2.4} 0C${-tw / 2 - fs} ${-fs * 0.4} ${-tw / 2} ${-fs * 1.2} ${-tw / 2 + fs * 0.4} ${-fs * 1.1}H${tw / 2 - fs * 0.4}C${tw / 2} ${-fs * 1.2} ${tw / 2 + fs} ${-fs * 0.4} ${tw / 2 + fs * 2.4} 0C${tw / 2 + fs} ${fs * 0.4} ${tw / 2} ${fs * 1.2} ${tw / 2 - fs * 0.4} ${fs * 1.1}H${-tw / 2 + fs * 0.4}C${-tw / 2} ${fs * 1.2} ${-tw / 2 - fs} ${fs * 0.4} ${-tw / 2 - fs * 2.4} 0Z`
        : `M${-tw / 2 - fs} 0l${fs} ${-fs * 1.1}h${tw}l${fs} ${fs * 1.1}l${-fs} ${fs * 1.1}h${-tw}z`;
    o += `<g class="cartouche" transform="translate(${x + w / 2} ${y})"><path d="${plate}" fill="${dark}" stroke="url(#brass)" stroke-width="${sw(0.35)}"/><text y="${(fs * 0.36).toFixed(1)}" text-anchor="middle" style="font-size:${fs.toFixed(1)}px">${title}</text></g>`;
  }
  const cr = u * 3.2;
  const needle = T.frame === 'thorn'
    ? `M0 ${-cr * 1.05}C${cr * 0.12} ${-cr * 0.5} ${cr * 0.12} ${-cr * 0.2} 0 0C${-cr * 0.12} ${-cr * 0.2} ${-cr * 0.12} ${-cr * 0.5} 0 ${-cr * 1.05}Z`
    : `M0 ${-cr * 0.95}L${cr * 0.18} 0L0 ${cr * 0.18}L${-cr * 0.18} 0Z`;
  const ring = T.frame === 'tomb'
    ? `<rect x="${-cr * 0.72}" y="${-cr * 0.72}" width="${cr * 1.44}" height="${cr * 1.44}" transform="rotate(45)" fill="${dark}" fill-opacity=".7" stroke="url(#brass)" stroke-width="${sw(0.3)}"/>`
    : `<circle r="${cr}" fill="${dark}" fill-opacity=".6" stroke="url(#brass)" stroke-width="${sw(0.3)}"/>`;
  o += `<g class="compass" transform="translate(${x + cr * 2.2} ${y + h})" opacity=".9">${ring}${[0, 90, 180, 270].map(a => `<path d="${needle}" fill="${a === 0 ? T.accent : T.stars}" stroke="${dark}" stroke-width="${sw(0.1)}" transform="rotate(${a})"/>`).join('')}<text y="${(-cr * 1.15).toFixed(1)}" text-anchor="middle" style="font-size:${(cr * 0.5).toFixed(1)}px">N</text></g>`;
  return o + '</g>';
}
function sectorBox() {
  const d = D();
  const pts = [...d.systems.map(s => [s.x, s.y]), ...d.pins.filter(p => p.scope === 'sector').map(p => [p.x, p.y])];
  if (!pts.length) return { ...SECTOR_BOUNDS };
  const xs = pts.map(p => p[0]), ys = pts.map(p => p[1]), pad = 160;
  return { x: Math.min(...xs) - pad, y: Math.min(...ys) - pad, w: Math.max(...xs) - Math.min(...xs) + pad * 2, h: Math.max(...ys) - Math.min(...ys) + pad * 2 };
}
function systemBox(s) {
  const maxO = Math.max(4, ...s.planets.map(p => p.orbit || 1));
  const r = orbitR(maxO) + 80;
  return { x: -r * 1.3, y: -r, w: r * 2.6, h: r * 2 };
}

function defs() {
  let g = '';
  for (const f of D().factions) {
    g += `<radialGradient id="glow-${safeId(f.id)}"><stop offset="0" stop-color="${esc(f.color)}" stop-opacity=".5"/><stop offset=".55" stop-color="${esc(f.color)}" stop-opacity=".18"/><stop offset="1" stop-color="${esc(f.color)}" stop-opacity="0"/></radialGradient>`;
  }
  for (const [t, c] of Object.entries(PLANET_TYPES)) {
    g += `<radialGradient id="pl-${t}" cx=".35" cy=".32" r=".8"><stop offset="0" stop-color="${mix(c, '#ffffff', 0.45)}"/><stop offset=".55" stop-color="${c}"/><stop offset="1" stop-color="${mix(c, '#000000', 0.7)}"/></radialGradient>`;
  }
  const facs = D().factions.map(f => ({ id: f.id, safe: safeId(f.id), color: f.color, name: f.name }));
  return `<defs>
    ${mapDefs(facs, theme().chart)}
    <filter id="glow" x="-150%" y="-150%" width="400%" height="400%"><feGaussianBlur stdDeviation="5" result="b"/><feMerge><feMergeNode in="b"/><feMergeNode in="SourceGraphic"/></feMerge></filter>
    <filter id="nebula" x="-50%" y="-50%" width="200%" height="200%"><feGaussianBlur stdDeviation="70"/></filter>
    <radialGradient id="corona"><stop offset="0" stop-color="#fff" stop-opacity=".9"/><stop offset=".25" stop-color="currentColor" stop-opacity=".6"/><stop offset="1" stop-color="currentColor" stop-opacity="0"/></radialGradient>
    ${hazardDefs()}
    ${g}
  </defs>`;
}

const MOTION = !matchMedia('(prefers-reduced-motion: reduce)').matches;
const isPhone = () => matchMedia('(max-width: 860px)').matches;
const sheetPx = () => (isPhone() ? ($('#side').getBoundingClientRect().height || 0) : 0);
const TIPS = {
  viewSystem: 'click for details, click again to open its map',
  editSystem: 'drag to move, click to rename or change owner',
  viewPlanet: 'click for details, then Open planet map to see its surface',
  editPlanet: 'drag along the orbits to move, click to edit',
  viewPin: 'click for details',
  editPin: 'drag to move, click to edit',
};
const scaleFor = () => (S.level === 'planet' ? 0.6 * clamp(S.k, 1, 4) : clamp(S.k, 1, 4) * (isPhone() ? 0.72 : 1));
function battlesAt(sysId, planetId) {
  return D().battles.filter(b => b.system === sysId && (planetId === undefined || b.planet === planetId));
}
function badge(n, x, y) {
  if (!n) return '';
  return `<g class="badge" transform="translate(${x} ${y})"><circle r="10"/><g transform="translate(-6 -6) scale(.5)" stroke="currentColor" fill="none" stroke-width="2.6" stroke-linecap="round"><path d="${iconD('battle')}"/></g><text x="15" y="4">${n}</text></g>`;
}
function arcPath(r, a0, a1) {
  const p = a => [Math.cos(a) * r, Math.sin(a) * r].map(v => v.toFixed(2)).join(' ');
  return `M ${p(a0)} A ${r} ${r} 0 ${a1 - a0 > Math.PI ? 1 : 0} 1 ${p(a1)}`;
}
function systemRing(s) {
  if (isContested(s)) {
    const owners = s.planets.map(p => p.controller).filter(c => faction(c));
    const n = owners.length, gap = 0.22;
    return '<circle class="ring inner" r="17"/>' + owners.map((c, i) => {
      const a0 = -Math.PI / 2 + (i / n) * Math.PI * 2 + gap / 2, a1 = -Math.PI / 2 + ((i + 1) / n) * Math.PI * 2 - gap / 2;
      return `<path class="arc" d="${arcPath(17, a0, a1)}" stroke="${esc(fColor(c))}"/>`;
    }).join('');
  }
  return `<circle class="ring${faction(s.controller) ? '' : ' neutral'}" r="17" stroke="${esc(fColor(s.controller))}"/>`;
}
// Fleet pins use their faction's own ship when the race has one; everything else uses the shared icon.
function pinD(p) {
  return (p.icon === 'fleet' && raceById(faction(p.faction)?.race)?.ship) || iconD(p.icon);
}
function pinIcon(p, size) {
  return `<svg class="ico" width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${pinD(p)}"/></svg>`;
}
// Sector pins: put the label above the pin when below it would cover a system or its name.
function pinLabelAbove(p, s) {
  if (p.scope !== 'sector' || !p.label) return false;
  const box = (cx, cy, w, h) => ({ x0: cx - w / 2, x1: cx + w / 2, y0: cy - h / 2, y1: cy + h / 2 });
  const hit = (A, B) => A.x0 < B.x1 && B.x0 < A.x1 && A.y0 < B.y1 && B.y0 < A.y1;
  const lbl = y => box(p.x, p.y + y * s, p.label.length * 8.5 * s, 18 * s);
  const obstacles = D().systems.flatMap(sy => [box(sy.x, sy.y, 64 * s, 64 * s), box(sy.x, sy.y + 45 * s, sy.name.length * 11 * s, 20 * s)]);
  const below = lbl(25), above = lbl(-27);
  return obstacles.some(o => hit(below, o)) && !obstacles.some(o => hit(above, o));
}
function pinSVG(p) {
  const c = fColor(p.faction), s = scaleFor();
  const sel = S.sel?.kind === 'pin' && S.sel.id === p.id ? ' sel' : '';
  return `<g class="pin${sel}" data-kind="pin" data-id="${esc(p.id)}" tabindex="0" focusable="true" role="button" aria-label="${esc(p.label || ICONS[p.icon]?.label || 'Pin')} (pin)" transform="translate(${p.x} ${p.y}) scale(${s})" style="color:${esc(/^#[0-9a-f]{6}$/i.test(c) ? mix(c, ...theme().chart.pinIconMix) : c)}"><title>${esc(p.label || ICONS[p.icon]?.label || 'Pin')}: ${S.edit ? TIPS.editPin : TIPS.viewPin}</title>
    <circle class="hit" r="${Math.max(20, 22 * S.k / s)}"/>
    <circle class="pinbg" r="14"${faction(p.faction) ? ` style="stroke:${esc(fColor(p.faction))}"` : ''}/>
    <g transform="translate(-9 -9) scale(.75)" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="${pinD(p)}"/></g>
    ${p.label ? `<text class="pinlabel" y="${pinLabelAbove(p, s) ? -22 : 30}" style="fill:${esc(c)}">${esc(p.label)}</text>` : ''}
  </g>`;
}

function sectorSVG() {
  const d = D(), sc = scaleFor();
  let o = defs();
  o += `<g class="stars">${starfield('sector', -1600, -1200, 4800, 3400, 500)}</g>`;
  o += '<g class="territory">' + d.systems.filter(s => faction(s.controller))
    .map(s => `<circle cx="${s.x}" cy="${s.y}" r="150" fill="url(#glow-${safeId(s.controller)})" opacity=".6"/><circle cx="${s.x}" cy="${s.y}" r="120" fill="url(#terr-${safeId(s.controller)})" opacity=".55"/><circle cx="${s.x}" cy="${s.y}" r="120" fill="none" stroke="${esc(fColor(s.controller))}" stroke-opacity=".45" stroke-width="1.5" stroke-dasharray="3 7"/>`).join('') + '</g>';
  o += '<g class="hazards">' + d.pins.filter(p => p.scope === 'sector' && p.icon === 'hazard').map(p => hazardSVG(p, p.radius || DEFAULT_RADIUS.sector, MOTION)).join('') + '</g>';
  o += '<g class="lanes">' + d.lanes.map(l => {
    const A = sys(l[0]), B = sys(l[1]);
    if (!A || !B) return '';
    const same = A.controller && A.controller === B.controller && faction(A.controller);
    const id = laneId(l);
    const sel = S.sel?.kind === 'lane' && S.sel.id === id ? ' sel' : '';
    return `<g class="lane${sel}" data-kind="lane" data-id="${esc(id)}"><title>Warp lane ${esc(A.name)} ↔ ${esc(B.name)}${S.edit ? ': select it, then Delete to remove it' : ''}</title>
      <line class="hit" x1="${A.x}" y1="${A.y}" x2="${B.x}" y2="${B.y}"/>
      <line class="inkline" x1="${A.x}" y1="${A.y}" x2="${B.x}" y2="${B.y}"/>
      <line class="line${same ? '' : ' contested'}" x1="${A.x}" y1="${A.y}" x2="${B.x}" y2="${B.y}" stroke="${same ? esc(fColor(A.controller)) : theme().chart.laneNeutral}"/>
    </g>`;
  }).join('') + '</g>';
  o += '<g class="systems">' + d.systems.map(s => {
    const sel = (S.sel?.kind === 'system' && S.sel.id === s.id) ? ' sel' : '';
    const start = S.laneStart === s.id ? ' lanestart' : '';
    const dots = s.planets.slice(0, 8).map((p, i) => {
      const a = (-90 + i * 45) * Math.PI / 180;
      return claimable(p) ? `<circle class="pdot" cx="${(Math.cos(a) * 25).toFixed(1)}" cy="${(Math.sin(a) * 25).toFixed(1)}" r="2.6" fill="${esc(fColor(p.controller))}"/>` : `<circle class="pdot" cx="${(Math.cos(a) * 25).toFixed(1)}" cy="${(Math.sin(a) * 25).toFixed(1)}" r="2" fill="none" stroke="${esc(NEUTRAL)}" stroke-width="1"/>`;
    }).join('');
    return `<g class="system${sel}${start}" data-kind="system" data-id="${esc(s.id)}" tabindex="0" focusable="true" role="button" aria-label="${esc(s.name)} (system)" transform="translate(${s.x} ${s.y}) scale(${sc})"><title>${esc(s.name)}: ${S.edit ? TIPS.editSystem : TIPS.viewSystem}</title>
      <circle class="hit" r="${Math.max(34, 22 * S.k / sc)}"/>
      <circle class="selring" r="31"/>
      ${systemRing(s)}
      ${dots}
      <circle r="9.5" class="starplate"/>
      <path d="${theme().chart.starGlyph}" fill="${esc(s.star || '#ffd27a')}" stroke="${theme().chart.dark}" stroke-width=".8"/>
      <text class="label" y="50">${esc(s.name)}</text>
      ${badge(battlesAt(s.id).length, 22, -24)}
    </g>`;
  }).join('') + '</g>';
  if (PROFILE_RACE[themeId()]) {
    const ours = ourFactions();
    const tracked = trackedPlanets();
    const worlds = d.systems.filter(s => ours.has(s.controller) || s.planets.some(p => ours.has(p.controller) || tracked.has(`${s.id}/${p.id}`))).map(s => ({ x: s.x, y: s.y, id: s.id }));
    // Gates are ours only inside our territory rings (same 120 radius as drawn) and not tagged to another faction.
    const inOurs = p => d.systems.some(s => ours.has(s.controller) && Math.hypot(s.x - p.x, s.y - p.y) <= 120);
    const gates = ourGates(d.pins.filter(p => p.scope === 'sector'), ours, inOurs);
    // Imperium: shuttles on lanes between held worlds, targeting locks on enemy worlds next door.
    const mine = s => ours.has(s.controller) || s.planets.some(p => ours.has(p.controller));
    const enemy = s => (faction(s.controller) && !ours.has(s.controller)) || s.planets.some(p => faction(p.controller) && !ours.has(p.controller));
    // Convoys only run between worlds still fully in our hands: one enemy-held planet at either end cuts the route.
    const supplied = s => ours.has(s.controller) && !enemy(s);
    const lanes = [], targets = new Map();
    for (const [a, b2] of d.lanes) {
      const A = sys(a), B = sys(b2);
      if (!A || !B) continue;
      if (supplied(A) && supplied(B)) lanes.push([A.x, A.y, B.x, B.y]);
      if (mine(A) && enemy(B) && !mine(B)) targets.set(B.id, { x: B.x, y: B.y });
      if (mine(B) && enemy(A) && !mine(A)) targets.set(A.id, { x: A.x, y: A.y });
    }
    o += flair('sector', worlds, gates, sectorBox(), scaleFor(), { lanes, targets: [...targets.values()] });
  }
  o += '<g class="pins">' + d.pins.filter(p => p.scope === 'sector').map(pinSVG).join('') + '</g>';
  o += chartFrame(sectorBox(), esc(shorten(d.meta.name || 'Sector', 28)).toUpperCase());
  return o;
}

function systemSVG() {
  const s = curSys(), sc = clamp(S.k, 1, 3) * (isPhone() ? 0.8 : 1);
  let o = defs();
  o += `<g class="stars">${starfield('system', -1800, -1400, 3600, 2800, 400)}</g>`;
  const maxO = Math.max(4, ...s.planets.map(p => p.orbit || 1));
  o += '<g class="orbits">';
  for (let i = 1; i <= maxO; i++) o += `<circle class="orbit" r="${orbitR(i)}"/>`;
  o += '</g>';
  const rays = Array.from({ length: 16 }, (_, i) => { const a = i * Math.PI / 8, r1 = 44, r2 = i % 2 ? 58 : 72; return `M${(Math.cos(a) * r1).toFixed(1)} ${(Math.sin(a) * r1).toFixed(1)}L${(Math.cos(a) * r2).toFixed(1)} ${(Math.sin(a) * r2).toFixed(1)}`; }).join('');
  o += `<g class="sun" style="color:${esc(s.star || '#ffd27a')}"><circle r="130" fill="url(#corona)" opacity=".35"/><path d="${rays}" stroke="${theme().chart.sunRays}" stroke-width="2.2" stroke-linecap="round"/><circle r="38" fill="${esc(s.star || '#ffd27a')}" stroke="#1a140e" stroke-width="3"/><circle r="30" fill="none" stroke="#1a140e" stroke-opacity=".5" stroke-width="1" stroke-dasharray="2 4"/></g>`;
  o += '<g class="hazards">' + D().pins.filter(p => p.scope === s.id && p.icon === 'hazard').map(p => hazardSVG(p, p.radius || DEFAULT_RADIUS.system, MOTION)).join('') + '</g>';
  o += '<g class="planets">' + s.planets.map(p => {
    const R = orbitR(p.orbit || 1), a = (p.angle || 0) * Math.PI / 180;
    const x = Math.cos(a) * R, y = Math.sin(a) * R, sz = p.size || 14;
    const ctl = faction(p.controller);
    const sel = S.sel?.kind === 'planet' && S.sel.id === p.id ? ' sel' : '';
    return `<g class="planet${sel}" data-kind="planet" data-id="${esc(p.id)}" tabindex="0" focusable="true" role="button" aria-label="${esc(p.name)} (planet)" transform="translate(${x.toFixed(1)} ${y.toFixed(1)}) scale(${sc})"><title>${esc(p.name)}: ${S.edit ? TIPS.editPlanet : TIPS.viewPlanet}</title>
      <circle class="hit" r="${Math.max(sz + 14, 22 * S.k / sc)}"/>
      <circle class="selring" r="${sz + 12}"/>
      ${ctl ? `<circle class="ctl" r="${sz + 6}" stroke="${esc(ctl.color)}"/>` : claimable(p) ? '' : `<circle class="noclaim" r="${sz + 6}"/>`}
      <circle r="${sz}" fill="url(#pl-${PLANET_TYPES[p.type] ? p.type : 'dead'})" stroke="#1a140e" stroke-width="2"/>
      <text class="label" y="${sz + 26}">${esc(p.name)}</text>
      ${badge(battlesAt(s.id, p.id).length, sz + 8, -sz - 6)}
    </g>`;
  }).join('') + '</g>';
  if (PROFILE_RACE[themeId()]) {
    const ours = ourFactions();
    const tracked = trackedPlanets();
    const worlds = s.planets.filter(p => ours.has(p.controller) || tracked.has(`${s.id}/${p.id}`)).map(p => {
      const R = orbitR(p.orbit || 1), a = (p.angle || 0) * Math.PI / 180;
      return { x: Math.cos(a) * R, y: Math.sin(a) * R, id: p.id };
    });
    const gates = ourGates(D().pins.filter(p => p.scope === s.id), ours, () => ours.has(s.controller) || s.planets.some(p => ours.has(p.controller)));
    const pos = p => { const R = orbitR(p.orbit || 1), a = (p.angle || 0) * Math.PI / 180; return { x: Math.cos(a) * R, y: Math.sin(a) * R }; };
    const targets = s.planets.some(p => ours.has(p.controller)) ? s.planets.filter(p => faction(p.controller) && !ours.has(p.controller)).map(pos) : [];
    o += flair('system', worlds, gates, systemBox(s), clamp(S.k, 1, 3), { targets });
  }
  o += '<g class="pins">' + D().pins.filter(p => p.scope === s.id).map(pinSVG).join('') + '</g>';
  o += chartFrame(systemBox(s), esc(shorten(s.name, 28)).toUpperCase());
  return o;
}

function planetLevelSVG() {
  const p = curPlanet();
  const map = planetMap(p);
  const facs = D().factions.map(f => ({ id: f.id, safe: safeId(f.id), color: f.color, name: f.name }));
  let o = defs();
  o += `<g class="stars">${starfield('planet', -1600, -1200, 3200, 2400, 300)}</g>`;
  const pb = mapBounds(map.n);
  o += planetSVG(map, { selected: S.sel?.kind === 'hex' ? S.sel : null, territory: p.territory || {}, factions: facs, overlay: theme().chart.overlay });
  if (PROFILE_RACE[themeId()]) {
    const ours = ourFactions();
    let spots = Object.entries(p.territory || {}).filter(([, f]) => ours.has(f)).map(([k]) => k.split(',').map(Number));
    if (!spots.length && ours.has(p.controller)) spots = map.tiles.filter((t, i) => i % 37 === 5).map(t => [t.q, t.r]);
    const pick = [];
    for (let i = 0; i < Math.min(8, spots.length); i++) pick.push(spots[Math.floor((i * 7919 + 13) % spots.length)]);
    const worlds = pick.map(([q, r], i) => { const [x, y] = hexCenter(q, r); return { x, y, id: `${p.id}-${i}` }; });
    const gates = ourGates(D().pins.filter(x => x.scope === planetScope(p.id)), ours, g => {
      const hx = hexAt(g.x, g.y, map.n);
      const holder = hx && (p.territory || {})[`${hx.q},${hx.r}`];
      return holder ? ours.has(holder) : ours.has(p.controller);
    });
    // Front line: enemy-painted hexes touching ours (Imperium target locks, Drukhari raids).
    const terr = p.territory || {};
    // Our ground for front-line effects: on a planet we hold, every hex the enemy hasn't painted; otherwise our painted hexes.
    const mine = new Set(ours.has(p.controller) ? map.tiles.map(t => `${t.q},${t.r}`).filter(k => !(terr[k] && !ours.has(terr[k]))) : spots.map(([q, r]) => `${q},${r}`));
    // Enemy ground counts the same way: painted enemy hexes, plus unpainted hexes on a planet an enemy holds.
    const allKeys = map.tiles.map(t => `${t.q},${t.r}`);
    const enemyHex = k => (terr[k] ? !ours.has(terr[k]) : !!(p.controller && !ours.has(p.controller)));
    // Only hexes an enemy painted count as targets (reticles, Drukhari raids), never unclaimed or implied ground.
    const front = allKeys.filter(k => terr[k] && !ours.has(terr[k]) && !mine.has(k) && neighbours(...k.split(',').map(Number), map.n).some(([a, b]) => mine.has(`${a},${b}`))).map(k => [k])
      .map(([k]) => { const [x, y] = hexCenter(...k.split(',').map(Number)); return { x, y }; });
    const frontPick = front.filter((_, i) => i % Math.max(1, Math.floor(front.length / 5)) === 0);
    // Imperium supply lines, at most 3, shaped by Imperial paint (details below).
    // Losing a city is a logistics disaster: its lines show severed, and nothing reroutes to a landing zone.
    const byKey = new Map(map.tiles.map(t => [`${t.q},${t.r}`, t]));
    const at = k => hexCenter(...k.split(',').map(Number));
    const towns = map.tiles.filter(t => ['command', 'city', 'hive', 'manufactorum', 'landing', 'outpost'].includes(t.feature)).map(t => `${t.q},${t.r}`);
    const painted = Object.keys(terr).filter(k => ours.has(terr[k]));
    const spread = (keys, from, n) => { // farthest-first pick so the lines fan out
      const out = [];
      while (out.length < n && keys.length > out.length) {
        const pts = [from, ...out].map(at);
        out.push(keys.filter(k => !out.includes(k)).sort((a, b) => Math.min(...pts.map(([x, y]) => Math.hypot(at(b)[0] - x, at(b)[1] - y))) - Math.min(...pts.map(([x, y]) => Math.hypot(at(a)[0] - x, at(a)[1] - y))))[0]);
      }
      return out;
    };
    // Cities and hives this side held and then lost (recorded when the GM painted over them).
    const enemyAt = enemyHex;
    const lost = Object.entries(p.fallen || {}).filter(([k, f]) => ours.has(f) && enemyAt(k)).map(([k]) => k);
    // Our ground: painted hexes, or on a planet we hold, every hex the enemy hasn't painted.
    const ownList = ours.has(p.controller) ? map.tiles.map(t => `${t.q},${t.r}`).filter(k => !enemyAt(k)) : painted;
    const ownSet = new Set(ownList);
    const heldTowns = towns.filter(k => ownSet.has(k));
    let depot = heldTowns.find(k => byKey.get(k)?.feature === 'command') || heldTowns.find(k => ['city', 'hive'].includes(byKey.get(k)?.feature)) || null;
    // No city: a landing zone in the middle of our ground, unless we lost a city (then nothing works).
    if (!depot && !lost.length && ownList.length && (painted.length || heldTowns.length)) {
      const cx = ownList.reduce((a, k) => a + at(k)[0], 0) / ownList.length, cy = ownList.reduce((a, k) => a + at(k)[1], 0) / ownList.length;
      depot = ownList.slice().sort((a, b) => Math.hypot(at(a)[0] - cx, at(a)[1] - cy) - Math.hypot(at(b)[0] - cx, at(b)[1] - cy))[0];
    }
    // Lines follow only what the Imperium paints: each painted area (biggest first) gets one line from the nearest
    // Hive Command, city or hive at least 3 hexes away, so enemy paint never redirects them. If the hub sits inside the
    // area, the line pushes out to its far edge. Spare lines keep the quiet pattern: main hub to the other towns.
    const links = [];
    // A world that is wholly ours needs no lines: we hold the planet and no enemy has painted any of it,
    // or we painted every hex. Enemy paint (an attack) brings them back.
    const secure = ours.has(p.controller) ? !Object.values(terr).some(f => !ours.has(f)) : allKeys.every(k => ours.has(terr[k]));
    if (depot && !secure) {
      const dist = (a, b) => Math.hypot(at(a)[0] - at(b)[0], at(a)[1] - at(b)[1]);
      const hubs = heldTowns.filter(k => ['command', 'city', 'hive'].includes(byKey.get(k)?.feature));
      if (!hubs.includes(depot)) hubs.push(depot);
      const paintSet = new Set(painted), zones = [];
      for (const k of paintSet) { // group touching painted hexes into areas
        if (zones.some(z => z.includes(k))) continue;
        const z = [k], todo = [k];
        while (todo.length) for (const [x, y] of neighbours(...todo.pop().split(',').map(Number), map.n)) { const nk = `${x},${y}`; if (paintSet.has(nk) && !z.includes(nk)) { z.push(nk); todo.push(nk); } }
        zones.push(z);
      }
      zones.sort((x, y) => y.length - x.length);
      for (const z of zones.slice(0, 3)) {
        const near = h => Math.min(...z.map(k => dist(h, k)));
        const far = hubs.filter(h => near(h) > 50);
        if (far.length) {
          const from = far.sort((x, y) => near(x) - near(y))[0];
          const cx = z.reduce((t, k) => t + at(k)[0], 0) / z.length, cy = z.reduce((t, k) => t + at(k)[1], 0) / z.length;
          links.push([from, z.slice().sort((x, y) => Math.hypot(at(x)[0] - cx, at(x)[1] - cy) - Math.hypot(at(y)[0] - cx, at(y)[1] - cy))[0]]);
        } else {
          const from = hubs.slice().sort((x, y) => near(x) - near(y))[0];
          links.push([from, z.slice().sort((x, y) => dist(from, y) - dist(from, x))[0]]);
        }
      }
      // A landing with one painted area fans out to its edges instead of drawing a single line.
      if (!ours.has(p.controller) && zones.length === 1 && !heldTowns.length) {
        links.length = 0;
        spread(zones[0].filter(k => k !== depot && neighbours(...k.split(',').map(Number), map.n).some(([x, y]) => !paintSet.has(`${x},${y}`))), depot, 3).forEach(k => links.push([depot, k]));
      }
      const spare = 3 - links.length;
      if (spare > 0) spread(heldTowns.filter(k => k !== depot && !links.some(l => l.includes(k))), depot, spare).forEach(k => links.push([depot, k]));
    }
    // Severed lines: from each lost city toward the nearest ground we still hold (or, if none, the rest of the lost network).
    const nearestOwn = k => ownList.slice().sort((a, b) => Math.hypot(at(a)[0] - at(k)[0], at(a)[1] - at(k)[1]) - Math.hypot(at(b)[0] - at(k)[0], at(b)[1] - at(k)[1])).filter(x => Math.hypot(at(x)[0] - at(k)[0], at(x)[1] - at(k)[1]) > 60).slice(0, 6);
    const severed = lost.slice(0, 3).flatMap(k => (ownList.length ? spread(nearestOwn(k), k, 1) : lost.filter(x => x !== k).slice(0, 1)).map(e => [...at(k), ...at(e)])).slice(0, 3);
    const supply = links.filter(([a, b]) => Math.hypot(at(a)[0] - at(b)[0], at(a)[1] - at(b)[1]) > 18).map(([a, b]) => [...at(a), ...at(b)]);
    // Weapon fire and the Necron glyph ring on any held tomb complex or power core.
    // Weapon fire (Necron gauss, Imperial lasguns) only hits hexes an enemy has painted next to ours, never unclaimed or implied ground.
    const fireAt = allKeys.filter(k => terr[k] && !ours.has(terr[k]) && neighbours(...k.split(',').map(Number), map.n).some(([a, b]) => mine.has(`${a},${b}`)));
    const arcs = fireAt.filter((_, i) => i % Math.max(1, Math.floor(fireAt.length / 4)) === 0).slice(0, 4).map(k => {
      const n = neighbours(...k.split(',').map(Number), map.n).find(([a, b]) => mine.has(`${a},${b}`));
      const [x1, y1] = hexCenter(...n), [x2, y2] = hexCenter(...k.split(',').map(Number)); return [x1, y1, x2, y2];
    });
    const seats = [...mine].filter(k => ['powercore', 'tomb'].includes(byKey.get(k)?.feature)).map(k => { const [x, y] = hexCenter(...k.split(',').map(Number)); return { x, y }; });
    o += flair('planet', worlds, gates, null, 0.6, { supply, severed, front: frontPick, arcs, seats });
  }
  o += chartFrame({ x: -14, y: -14, w: pb.w + 28, h: pb.h + 28 }, esc(shorten(p.name, 28)).toUpperCase());
  o += '<g class="pins">' + D().pins.filter(x => x.scope === planetScope(p.id)).map(pinSVG).join('') + '</g>';
  return o;
}

function renderMap(onlyMap) {
  if (!D()) return;
  if (S.level === 'planet' && !curPlanet()) { S.level = curSys() ? 'system' : 'sector'; S.planetId = null; }
  svg.innerHTML = S.level === 'sector' ? sectorSVG() : S.level === 'planet' ? planetLevelSVG() : systemSVG();
  svg.dataset.tool = S.edit ? S.tool : 'view';
  if (!onlyMap) applyVB();
}

/* ---------- top bar, toolbar, hint ---------- */
function renderTop() {
  const m = D().meta;
  $('#title').textContent = m.name || 'Warmaps';
  $('#subtitle').textContent = [m.subtitle, archived() ? 'Archived' : ''].filter(Boolean).join(' · ');
  document.title = STORY_VIEW ? `Story · ${m.name || 'Warmaps'}` : `${m.name || 'Warmaps'} · Warmaps`;
  castData();

  const picker = $('#campaign');
  const list = [...S.index].sort((a, b) => (a.status === 'archived') - (b.status === 'archived') || String(b.created).localeCompare(String(a.created)));
  picker.innerHTML = list.map(c => `<option value="${esc(c.slug)}" ${c.slug === S.slug ? 'selected' : ''}>${esc(c.name)}${c.status === 'archived' ? ' (archived)' : ''}</option>`).join('');
  picker.hidden = S.index.length < 2;

  const c = $('#crumbs');
  c.innerHTML = S.level === 'sector'
    ? '<span class="crumb cur">Sector map</span>'
    : S.level === 'planet'
      ? `<button class="crumb" data-go="sector">‹ Sector</button><span class="sep">›</span><button class="crumb" data-go="system">${esc(curSys()?.name)}</button><span class="sep">›</span><span class="crumb cur">${esc(curPlanet()?.name)}</span>`
      : `<button class="crumb" data-go="sector">‹ Sector map</button><span class="sep">›</span><span class="crumb cur">${esc(curSys()?.name)}</span>`;
  const eb = $('#btn-edit');
  eb.textContent = S.edit ? 'Done' : archived() ? 'Archived' : (token ? 'Edit' : 'Log in to edit');
  eb.disabled = !S.edit && archived();
  eb.title = archived() ? `This campaign is archived and read-only.${token ? ' The GM can unarchive it from the menu.' : ''}`
    : S.edit ? 'Stop editing. Unsaved changes are kept until you Save or Cancel them.'
      : token ? 'Start editing the map' : 'Log in to edit (you need to be invited)';
  eb.classList.toggle('on', S.edit);
  document.body.classList.toggle('editing', S.edit);
  renderSaveState();
}

const PIN_TIPS = {
  fleet: 'a fleet or army on the move', fortress: 'a stronghold or defended position', battle: 'an ongoing or famous fight',
  objective: 'something worth capturing', relic: 'an artefact or treasure', outpost: 'a small base or claim',
  tomb: 'an ancient tomb or ruin', hazard: 'a warp storm, ion storm, asteroid field or gravity rift, drawn as an area on the map', portal: 'a gate or shortcut between places', note: 'a free note for anything else',
};
const TOOLS = [
  { id: 'select', icon: 'cursor', label: 'Select', title: 'Select things to edit them; drag systems, planets and pins to move them', key: 'v', levels: ['sector', 'system', 'planet'] },
  { id: 'system', icon: 'star', label: 'System', title: 'Add a star system: click an empty spot on the map', key: 's', levels: ['sector'] },
  { id: 'lane', icon: 'lane', label: 'Lane', title: 'Connect two systems with a warp lane: click one, then the other', key: 'l', levels: ['sector'] },
  { id: 'planet', icon: 'planet', label: 'Planet', title: 'Add a planet: click near an orbit', key: 'p', levels: ['system'] },
  { id: 'paint', icon: 'brush', label: 'Territory', title: 'Paint who holds which ground: pick a faction (or the eraser), then click or drag over hexes', key: 't', levels: ['planet'] },
  { id: 'pin', icon: 'pin', label: 'Pin', title: 'Mark a fleet, fortress, objective and more: pick an icon, then click the map', key: 'i', levels: ['sector', 'system', 'planet'] },
  { id: 'delete', icon: 'trash', label: 'Delete', title: 'Remove anything you click (Undo brings it back)', key: 'x', levels: ['sector', 'system', 'planet'] },
];
const HINTS = {
  view: 'Tap a system for details, tap it again to go inside · drag to pan · pinch or scroll to zoom',
  select: 'Click to select · drag systems, planets and pins to move them',
  system: 'Click empty space to add a star system',
  lane: 'Click two systems to connect them (remove lanes with Delete)',
  planet: 'Click near an orbit to add a planet',
  paint: 'Pick a faction or the eraser above, then click or drag across hexes',
  pin: 'Pick an icon and faction, then click the map to place a pin',
  delete: 'Click anything to delete it (Ctrl+Z undoes)',
};

function renderToolbar() {
  const tb = $('#toolbar'), pal = $('#palette');
  tb.hidden = !S.edit;
  pal.hidden = !(S.edit && (S.tool === 'pin' || S.tool === 'paint'));
  if (S.edit) {
    const tools = TOOLS.filter(t => t.levels.includes(S.level) && !(t.id === 'paint' && curPlanet() && !claimable(curPlanet())));
    if (!tools.some(t => t.id === S.tool)) S.tool = 'select';
    tb.innerHTML = tools.map(t => `<button data-tool="${t.id}" class="${S.tool === t.id ? 'on' : ''}" aria-pressed="${S.tool === t.id}" title="${t.title} (${t.key.toUpperCase()})">${icon(t.icon, 20)}<span>${t.label}</span></button>`).join('')
      + '<span class="div"></span>'
      + `<button data-act="undo" title="Undo your last change (Ctrl+Z)" ${S.undo.length ? '' : 'disabled'}>${icon('undo', 20)}<span>Undo</span></button>`
      + `<button data-act="redo" title="Redo what you just undid (Ctrl+Y)" ${S.redo.length ? '' : 'disabled'}>${icon('redo', 20)}<span>Redo</span></button>`;
    if (S.tool === 'paint') {
      if (S.paintFaction === null || (S.paintFaction && !faction(S.paintFaction))) S.paintFaction = D().factions[0]?.id || '';
      pal.innerHTML = D().factions.map(f => `<button data-paint="${esc(f.id)}" class="swatch ${S.paintFaction === f.id ? 'on' : ''}" title="Paint ground held by ${esc(f.name)}" style="--c:${esc(f.color)}"><span></span></button>`).join('')
        + `<button data-paint="" class="${S.paintFaction === '' ? 'on' : ''}" title="Eraser: clear ground back to unclaimed">${icon('trash', 18)}</button>`
        + '<span class="div"></span>'
        + `<button data-brush="1" class="txt ${S.brush === 1 ? 'on' : ''}" title="Paint one hex at a time">1 hex</button><button data-brush="2" class="txt ${S.brush === 2 ? 'on' : ''}" title="Paint a hex and the six around it">7 hexes</button><button data-brush="fill" class="txt ${S.brush === 'fill' ? 'on' : ''}" title="Fill a whole area: every connected hex of the same terrain with the same owner">Fill area</button>`;
    } else if (S.tool === 'pin') {
      pal.innerHTML = PIN_ICONS.map(n => `<button data-pinicon="${n}" class="${S.pinIcon === n ? 'on' : ''}" title="${ICONS[n].label} pin: ${PIN_TIPS[n] || ''}">${icon(n, 20)}</button>`).join('')
        + (S.pinIcon === 'hazard'
          ? `<select id="pin-hazard" title="Which kind of hazard to place">${Object.entries(HAZARDS).map(([k, v]) => `<option value="${k}" ${k === S.pinHazard ? 'selected' : ''}>${v.label}</option>`).join('')}</select>`
          : `<select id="pin-faction" title="Which faction the new pin belongs to (sets its colour)">${factionOptions(S.pinFaction, 'No faction')}</select>`);
    }
  }
  let h = HINTS[S.edit ? S.tool : 'view'];
  if (!S.edit && !matchMedia('(pointer: coarse)').matches) h = 'Click a system for details, click it again to go inside · drag to pan · scroll to zoom';
  if (!S.edit && S.level === 'system') h = 'Click a planet for details, then Open planet map · drag to pan · scroll to zoom';
  if (!S.edit && S.level === 'planet') h = 'Click a hex to see its terrain · drag to pan · scroll or pinch to zoom';
  if (S.edit && S.tool === 'lane' && S.laneStart) h = `From ${sys(S.laneStart)?.name}: click the second system (Esc cancels)`;
  $('#hint').textContent = h;
  svg.dataset.tool = S.edit ? S.tool : 'view';
}

function factionOptions(cur, none = 'Unclaimed') {
  if (!D().factions.length) return `<option value="">${none} (add factions in the Factions tab first)</option>`;
  return `<option value="">${none}</option>` + D().factions.map(f => `<option value="${esc(f.id)}" ${f.id === cur ? 'selected' : ''}>${esc(f.name)}</option>`).join('');
}

/* ---------- side panel ---------- */
function chip(fid, count) {
  const f = faction(fid);
  return `<span class="chip" style="--c:${esc(fColor(fid))}">${f?.race ? emblem(f.race, 13) : ''}${esc(fName(fid))}${count ? ` <b>${count}</b>` : ''}</span>`;
}
const field = (label, html) => `<label class="field"><span>${label}</span>${html}</label>`;
const inp = (target, key, val, extra = '') => `<input data-target="${target}" data-bind="${key}" value="${esc(val)}" ${extra}>`;
const area = (target, key, val) => `<textarea data-target="${target}" data-bind="${key}" rows="4">${esc(val)}</textarea>`;
const sel = (target, key, opts) => `<select data-target="${target}" data-bind="${key}">${opts}</select>`;
const notes = t => t ? `<p class="notes">${esc(t).replace(/\n/g, '<br>')}</p>` : '';
const where = (sysId, planetId) => {
  const s = sys(sysId), p = s?.planets.find(x => x.id === planetId);
  return s ? (p && p.name === s.name ? esc(p.name) : `${esc(s.name)}${p ? ` › ${esc(p.name)}` : ''}`) : 'Unknown location';
};

function battleCard(b) {
  const s = sys(b.system);
  const result = !b.winner ? '<span class="res draw">No result</span>'
    : b.winner === 'draw' ? '<span class="res draw">Draw</span>'
      : `<span class="res" style="--c:${esc(fColor(b[b.winner]))}">${esc(fName(b[b.winner]))} victory</span>`;
  const change = b.change ? `<div class="change">${esc(b.change.name)}: ${chip(b.change.from)} → ${chip(b.change.to)}</div>` : '';
  return `<article class="battle">
    <header><h4>${S.fresh.has(b.id) ? '<span class="new" title="Recorded since your last visit">New</span>' : ''}${esc(b.title || 'Untitled battle')}</h4>${result}</header>
    <div class="vs">${chip(b.attacker)}<span>vs</span>${chip(b.defender)}</div>
    ${change}
    <div class="meta">${b.points || b.size ? `${battleSize(battlePoints(b)).label} (${battlePoints(b)} pts) · ` : ''}${b.date ? `${esc(b.date)} · ` : ''}${s ? `<a href="#" data-goto="${esc(b.system)}" data-planet="${esc(b.planet || '')}">${where(b.system, b.planet)}</a>` : where(b.system, b.planet)}${b.players ? ` · ${esc(b.players)}` : ''}${b.recordedBy ? ` · recorded by ${esc(b.recordedBy)}` : ''}${b.editedBy ? ` · edited by ${esc(b.editedBy)}` : ''}</div>
    ${notes(b.notes)}
    ${S.edit ? `<div class="row"><button data-battle-edit="${esc(b.id)}" title="Change this battle's details">Edit</button><button class="danger" data-battle-del="${esc(b.id)}" title="Remove this battle from the log (owners stay as they are)">Delete</button></div>` : ''}
  </article>`;
}

function latestCard() {
  if (!D().battles.length) return '';
  // Most recent battles first: by date, then by the order they were recorded.
  const recent = D().battles.map((b, i) => ({ b, i }))
    .sort((x, y) => String(y.b.date || '').localeCompare(String(x.b.date || '')) || y.i - x.i)
    .slice(0, 3).map(x => x.b);
  const lines = recent.map(b => {
    const res = !b.winner ? 'no result yet' : b.winner === 'draw' ? `${esc(fName(b.attacker))} and ${esc(fName(b.defender))} drew`
      : `<strong style="color:${esc(fColor(b[b.winner]))}">${esc(fName(b[b.winner]))}</strong> beat ${esc(fName(b[b.winner === 'attacker' ? 'defender' : 'attacker']))}`;
    const ch = b.change ? ` <span class="muted">· ${esc(b.change.name)} now ${esc(fName(b.change.to))}</span>` : (b.noChange && b.winner ? ' <span class="muted">· nothing changed hands</span>' : '');
    return `<li>${S.fresh.has(b.id) ? '<span class="new" title="Recorded since your last visit">New</span> ' : ''}<a href="#" data-goto="${esc(b.system)}" data-planet="${esc(b.planet || '')}">${where(b.system, b.planet)}</a>: ${res}${ch}</li>`;
  }).join('');
  return `<section class="card summary"><h3>Latest battles</h3><ul>${lines}</ul></section>`;
}

function panelOverview() {
  const m = D().meta, st = stats(), rank = D().factions.map(f => ({ f, s: st[f.id] }));
  const total = Math.max(1, D().systems.length);
  let h = '';
  if (S.edit) {
    h += `<h2>Campaign</h2>${field('Name', inp('meta', 'name', m.name))}${field('Subtitle', inp('meta', 'subtitle', m.subtitle))}`;
  } else {
    h += `<h2>${esc(m.name)}</h2>${m.subtitle ? `<p class="muted">${esc(m.subtitle)}</p>` : ''}`;
  }
  h += latestCard();
  h += '<h3>Territory</h3><div class="bar">' + rank.map(({ f, s }) => `<span style="flex:${s.systems};background:${esc(f.color)}" title="${esc(f.name)}: ${s.systems}"></span>`).join('')
    + `<span style="flex:${total - rank.reduce((a, x) => a + x.s.systems, 0)};background:#2a3344"></span></div>`;
  h += '<table class="score"><thead><tr><th>Faction</th><th title="Systems">Sys</th><th title="Planets">Pla</th><th title="Wins">W</th><th title="Losses">L</th></tr></thead><tbody>'
    + rank.map(({ f, s }) => `<tr><td>${chip(f.id)}</td><td>${s.systems}</td><td>${s.planets}</td><td>${s.wins}</td><td>${s.losses}</td></tr>`).join('')
    + '</tbody></table>';
  h += changeLogCard(6);
  if (S.level === 'sector' && D().systems.length) h += `<details class="syslist"><summary>All systems (${D().systems.length})</summary><ul class="list">${[...D().systems].sort((x, y) => x.name.localeCompare(y.name)).map(s => `<li><a href="#" data-goto="${esc(s.id)}" data-planet="" aria-label="Open ${esc(s.name)}">${esc(s.name)}</a>${s.controller ? chip(s.controller) : '<span class="muted small">unclaimed</span>'}</li>`).join('')}</ul></details>`;
  if (!D().systems.length && !S.loadFailed) h += `<p class="muted">This campaign has no map yet.${S.edit ? ' Use the System tool to place the first star system.' : ''}</p>`;
  return h;
}

function changeLogCard(limit) {
  const log = D().log;
  if (!log.length) return '';
  const items = [...log].reverse().slice(0, limit);
  return `<h3>Recent changes</h3><ul class="changelog">${items.map(e => `<li><span>${esc(e.text)}</span><span class="muted small">${esc((e.at || '').slice(0, 10))}${e.by ? ` · ${esc(e.by)}` : ''}</span></li>`).join('')}</ul>${log.length > limit ? `<button class="block" data-fulllog>Show all ${log.length} changes</button>` : ''}`;
}

function ownershipLine(s) {
  const parts = Object.entries(holders(s)).map(([f, n]) => chip(f, n));
  if (!parts.length) return '';
  return `<div class="row small">${isContested(s) ? '<span class="tag">Contested</span>' : ''}<span class="muted">Planets held:</span> ${parts.join(' ')}</div>`;
}

function panelSystem(s) {
  const t = `system:${s.id}`;
  let h = '';
  if (S.edit) {
    h += `<h2>Star system</h2>${field('Name', inp(t, 'name', s.name))}${s.planets.some(claimable)
      ? `<div class="field"><span>Held by</span><div class="row">${chip(s.controller)}<span class="muted small">whoever holds all its claimable planets</span></div></div>`
      : field('Controlled by', sel(t, 'controller', factionOptions(s.controller)))}`
      + field('Star colour', `<input type="color" data-target="${t}" data-bind="star" value="${esc(s.star || '#ffd27a')}" title="Colour of the star at the centre">`)
      + field('Notes / lore', area(t, 'notes', s.notes));
  } else {
    h += `<h2>${esc(s.name)}</h2>${faction(s.controller) || !isContested(s) ? `<div class="row">${chip(s.controller)}</div>` : ''}`;
  }
  h += ownershipLine(s);
  if (!S.edit) h += notes(s.notes);
  if (S.level === 'sector') h += `<button class="primary block" data-open="${esc(s.id)}" title="See this system's planets and pins">Open system map ›</button>`;
  h += `<h3>Planets (${s.planets.length})</h3>`;
  h += s.planets.length
    ? '<ul class="list">' + [...s.planets].sort((a, b) => (a.orbit || 0) - (b.orbit || 0)).map(p => `<li><a href="#" data-goto="${esc(s.id)}" data-planet="${esc(p.id)}">${esc(p.name)} <span class="muted small">${esc(p.type || '')}</span></a>${claimable(p) ? chip(p.controller) : '<span class="muted small">unclaimable</span>'}</li>`).join('') + '</ul>'
    : `<p class="muted small">No planets yet.${S.edit ? ' Open the system map and use the Planet tool.' : ''}</p>`;
  const pins = D().pins.filter(p => p.scope === s.id);
  if (pins.length) h += `<h3>Also here</h3><ul class="list">${pins.map(p => `<li><a href="#" data-pin="${esc(p.id)}">${pinIcon(p, 15)} ${esc(p.label || ICONS[p.icon]?.label)}</a>${p.faction ? chip(p.faction) : ''}</li>`).join('')}</ul>`;
  const bs = battlesAt(s.id);
  if (bs.length) h += `<h3>Battles here (${bs.length})</h3>${[...bs].reverse().slice(0, 4).map(battleCard).join('')}`;
  if (S.edit) h += `<button class="block" data-newbattle="${esc(s.id)}" title="Log a battle fought in this system">+ Record battle here</button><button class="danger block" data-del="system" data-id="${esc(s.id)}" title="Remove this system, its planets and its lanes">Delete system</button>`;
  return h;
}

function panelPlanet(s, p) {
  const t = `planet:${s.id}:${p.id}`;
  let h = '';
  if (S.edit) {
    h += `<h2>Planet</h2>${field('Name', inp(t, 'name', p.name))}${claimable(p) ? field('Controlled by', sel(t, 'controller', factionOptions(p.controller))) : '<p class="muted small"><span class="tag">Unclaimable</span> No ground to hold: gas giants and ocean worlds can\'t be owned.</p>'}`
      + field('Type', sel(t, 'type', Object.keys(PLANET_TYPES).map(k => `<option ${k === p.type ? 'selected' : ''}>${k}</option>`).join('')))
      + (p.type === 'gas' ? '' : field('Capital world', sel(t, 'seat', `<option value="">Not a capital</option>${Object.entries(SEATS).map(([k, v]) => `<option value="${k}" ${p.seat === k ? 'selected' : ''}>${esc(v.name)}</option>`).join('')}`)))
      + `<div class="grid2">${field('Orbit', inp(t, 'orbit', p.orbit || 1, 'type="number" min="1" max="12" data-type="number"'))}${field('Size', inp(t, 'size', p.size || 14, 'type="range" min="6" max="34" data-type="number"'))}</div>`
      + field('Notes / lore', area(t, 'notes', p.notes));
  } else {
    h += `<h2>${esc(p.name)}</h2><div class="row">${claimable(p) ? chip(p.controller) : '<span class="tag" title="No ground to hold: nobody can own it">Unclaimable</span>'}<span class="muted">${esc(p.type || '')} world in ${esc(s.name)}</span></div>${notes(p.notes)}`;
  }
  h += hasGround(p) ? `<button class="primary block" data-openplanet="${esc(p.id)}" data-sys="${esc(s.id)}" title="See this planet's surface: terrain, cities, ruins and more">Open planet map ›</button>` : '<p class="muted small">A gas giant: no ground to map or fight over.</p>';
  const bs = battlesAt(s.id, p.id);
  if (bs.length) h += `<h3>Battles here (${bs.length})</h3>${[...bs].reverse().map(battleCard).join('')}`;
  if (S.edit) h += `<button class="block" data-newbattle="${esc(s.id)}" data-planet="${esc(p.id)}" title="Log a battle fought on this planet">+ Record battle here</button><button class="danger block" data-del="planet" data-id="${esc(p.id)}" title="Remove this planet">Delete planet</button>`;
  return h;
}

function panelPin(p) {
  const t = `pin:${p.id}`;
  const near = p.scope === 'sector' && D().systems.length ? D().systems.reduce((a, s) => (Math.hypot(s.x - p.x, s.y - p.y) < Math.hypot(a.x - p.x, a.y - p.y) ? s : a)) : null;
  const pl = String(p.scope).startsWith('planet:') ? D().systems.flatMap(x => x.planets.map(q => ({ q, x }))).find(o => o.q.id === p.scope.slice(7)) : null;
  const locName = p.scope === 'sector' ? (near ? `In open space near ${esc(near.name)}` : 'In open space')
    : pl ? `On ${esc(pl.q.name)}, in the ${esc(pl.x.name)} system` : `In the ${esc(sys(p.scope)?.name || '?')} system`;
  const hz = p.icon === 'hazard' ? HAZARDS[hazardType(p)] : null;
  if (!S.edit) return `<h2>${pinIcon(p, 20)} ${esc(p.label || hz?.label || ICONS[p.icon]?.label || 'Pin')}</h2><div class="row">${p.faction ? chip(p.faction) : ''}<span class="muted">${esc(hz ? `${hz.label}: ${hz.tip}` : ICONS[p.icon]?.label || '')} · ${locName}</span></div>${notes(p.notes) || '<p class="muted small">No notes.</p>'}`;
  return `<h2>Pin</h2><p class="muted small">${locName}</p>${field('Label', inp(t, 'label', p.label))}${field('Faction', sel(t, 'faction', factionOptions(p.faction, 'No faction')))}`
    + field('Icon', sel(t, 'icon', PIN_ICONS.map(n => `<option value="${n}" ${n === p.icon ? 'selected' : ''}>${ICONS[n].label}</option>`).join('')))
    + (hz ? field('Hazard', `<select data-target="${t}" data-bind="hazard" title="What kind of hazard this is">${Object.entries(HAZARDS).map(([k, v]) => `<option value="${k}" ${k === hazardType(p) ? 'selected' : ''}>${v.label}</option>`).join('')}</select>`)
      + field('Area size', inp(t, 'radius', p.radius || (p.scope === 'sector' ? DEFAULT_RADIUS.sector : DEFAULT_RADIUS.system), 'type="range" min="40" max="420" data-type="number" title="How much of the map the hazard covers"')) : '')
    + field('Notes', area(t, 'notes', p.notes))
    + `<button class="danger block" data-del="pin" data-id="${esc(p.id)}" title="Remove this pin from the map">Delete pin</button>`;
}

function panelLane(id) {
  const [a, b] = id.split('|');
  return `<h2>Warp lane</h2><p>${esc(sys(a)?.name)} ↔ ${esc(sys(b)?.name)}</p>${S.edit ? `<button class="danger block" data-del="lane" data-id="${esc(id)}">Delete lane</button>` : ''}`;
}

function panelPlanetMap(p) {
  const map = planetMap(p), sm = summary(map), s = curSys();
  const size = p.mapSize || defaultMapSize(p);
  let h = `<h2>${esc(p.name)}</h2><div class="row">${claimable(p) ? chip(p.controller) : '<span class="tag">Unclaimable</span>'}<span class="muted">${esc(p.type || '')} world${p.capital ? ' · capital' : ''} · ${MAP_SIZES[size]}×${MAP_SIZES[size]} hexes</span></div>`;
  if (S.sel?.kind === 'hex') {
    const tile = map.tiles[S.sel.r * map.n + S.sel.q];
    const painted = (p.territory || {})[`${S.sel.q},${S.sel.r}`];
    const holder = painted || (claimable(p) ? p.controller : '');
    h += `<section class="card"><h3>Hex ${S.sel.q + 1}, ${S.sel.r + 1}</h3><div class="row"><span class="sw-mini" style="background:${TERRAIN[tile.terrain]?.color}"></span>${esc(TERRAIN[tile.terrain]?.name || tile.terrain)}${tile.feature ? ` · <strong>${esc(FEATURES[tile.feature].name)}</strong>` : ''}</div>${faction(holder) ? `<div class="row">Held by ${chip(holder)}${painted ? '' : '<span class="muted small">the planet\'s holder (not painted)</span>'}</div>` : ''}</section>`;
  }
  if (S.edit) h += claimable(p) ? '<p class="muted small">Use the <strong>Territory</strong> tool on the left to paint who holds which ground.</p>' : '<p class="muted small">Nobody can hold ground here, so there\'s no Territory tool on this world.</p>';
  // Unpainted ground belongs to whoever holds the planet, as on the objectives list below.
  const effective = { ...(p.territory || {}) };
  if (claimable(p) && faction(p.controller)) for (const t of map.tiles) effective[`${t.q},${t.r}`] ||= p.controller;
  const terr = summary(map, effective);
  if (terr.held.length) {
    h += '<h3>Ground held</h3><div class="bar">' + terr.held.map(x => `<span style="flex:${x.count};background:${esc(fColor(x.fid))}" title="${esc(fName(x.fid))}: ${x.pct}%"></span>`).join('')
      + `<span style="flex:${map.n * map.n - terr.held.reduce((a, x) => a + x.count, 0)};background:#2a3344"></span></div>`
      + '<ul class="legend">' + terr.held.map(x => `<li>${chip(x.fid)}<span class="muted">${x.pct}%</span></li>`).join('') + '</ul>';
  }
  if (!S.edit) h += notes(p.notes);
  if (map.objectives?.length) {
    h += `<h3>${esc(SEATS[map.seat].name)}: secondary objectives</h3><p class="muted small">Whoever defends this world gains these while they hold the objective. Fan-made house rules: agree on them before the game.</p><ol class="objectives">`
      + map.objectives.map(o => {
        const holder = (p.territory || {})[`${o.q},${o.r}`] || p.controller;
        return `<li><div class="row"><strong>${o.n}. ${esc(o.name)}</strong>${faction(holder) ? chip(holder) : '<span class="muted small">unheld</span>'}</div><p class="small">${esc(o.effect)}</p></li>`;
      }).join('') + '</ol>';
  }
  h += '<h3>Terrain</h3><ul class="legend">' + sm.terrain.slice(0, 7).map(x => `<li><span class="sw-mini" style="background:${x.color}"></span>${esc(x.name)}<span class="muted">${x.pct}%</span></li>`).join('') + '</ul>';
  const feats = [...sm.features, ...(sm.rivers ? [{ name: 'Rivers', count: sm.rivers }] : [])];
  h += `<h3>Points of interest</h3>${feats.length ? `<ul class="legend">${feats.map(f => `<li>${f.key ? `<svg width="16" height="16"><use href="#f-${f.key}"/></svg>` : '<span class="sw-mini" style="background:#4a8fd6"></span>'}${esc(f.name)}<span class="muted">${f.count}</span></li>`).join('')}</ul>` : '<p class="muted small">Nothing notable on this world.</p>'}`;
  const pins = D().pins.filter(x => x.scope === planetScope(p.id));
  if (pins.length) h += `<h3>Also here</h3><ul class="list">${pins.map(x => `<li><a href="#" data-pin="${esc(x.id)}">${pinIcon(x, 15)} ${esc(x.label || ICONS[x.icon]?.label)}</a>${x.faction ? chip(x.faction) : ''}</li>`).join('')}</ul>`;
  const bs = battlesAt(s.id, p.id);
  if (bs.length) h += `<h3>Battles here (${bs.length})</h3>${[...bs].reverse().map(battleCard).join('')}`;
  if (S.edit) h += `<button class="block" data-newbattle="${esc(s.id)}" data-planet="${esc(p.id)}" title="Log a battle fought on this planet">+ Record battle here</button>`;
  return h;
}

function panelInfo() {
  const s = S.sel, obj = resolveSel(s);
  if (S.level === 'planet' && (!obj || s.kind === 'hex')) return panelPlanetMap(curPlanet());
  if (obj) {
    if (s.kind === 'system') return panelSystem(obj);
    if (s.kind === 'planet') return panelPlanet(sys(s.sys), obj);
    if (s.kind === 'pin') return panelPin(obj);
    if (s.kind === 'lane') return panelLane(s.id);
  }
  if (S.level === 'system') return panelSystem(curSys());
  return panelOverview();
}

/* battle form */
function controlTarget(b) {
  const s = sys(b.system);
  if (!s) return null;
  if (b.planet) { const p = s.planets.find(x => x.id === b.planet); return p && claimable(p) ? { obj: p, name: p.name } : null; }
  if (s.planets.some(claimable)) return null; // a system with planets changes hands planet by planet
  return { obj: s, name: s.name };
}
function battlePreview(b) {
  if (!b.transfer) return '<p class="preview muted">Control won\'t change.</p>';
  if (!b.winner) return '<p class="preview warn">Pick the result to see what changes hands.</p>';
  if (b.winner === 'draw') return '<p class="preview muted">Draw: control won\'t change.</p>';
  const t = controlTarget(b);
  const bp = sys(b.system)?.planets.find(x => x.id === b.planet);
  if (bp && !claimable(bp)) return `<p class="preview muted">${esc(bp.name)} is a ${esc(bp.type)} world with no ground to hold, so nobody can claim it.</p>`;
  if (!t) return sys(b.system)?.planets.some(claimable) ? '<p class="preview muted">A battle in space doesn\'t take planets. Pick the planet to change who holds it.</p>' : '<p class="preview muted">No location picked: control won\'t change.</p>';
  const to = b[b.winner], from = t.obj.controller || '';
  if (to === from) return `<p class="preview muted">${esc(t.name)} stays ${esc(fName(to))}.</p>`;
  const outsider = from && from !== b.attacker && from !== b.defender;
  return `<p class="preview">${esc(t.name)}: ${chip(from)} → ${chip(to)}</p>${outsider ? `<p class="preview warn">${esc(t.name)} is held by ${esc(fName(from))}, who isn't in this battle. Check the attacker and defender.</p>` : ''}`;
}
function battleForm() {
  const b = S.battleDraft;
  const s = sys(b.system);
  const planets = s ? s.planets : [];
  const fopts = cur => D().factions.map(f => `<option value="${esc(f.id)}" ${f.id === cur ? 'selected' : ''}>${esc(f.name)}</option>`).join('')
    + (cur && !faction(cur) && !b._new && D().battles.some(x => x.id === b.id && (x.attacker === cur || x.defender === cur)) ? `<option value="${esc(cur)}" selected>${esc(D().gone?.[cur] || cur)} (removed)</option>` : '');
  return `<form id="battle-form" class="card">
    <h3>${b._new ? 'Record battle' : 'Edit battle'}</h3>
    ${field('Title', `<input name="title" value="${esc(b.title)}" placeholder="e.g. Siege of the Dust Gate" required>`)}
    <div class="grid2">${field('Date', `<input name="date" type="date" value="${esc(b.date)}">`)}${field(`Points <span class="muted">(${battleSize(battlePoints(b)).label})</span>`, `<input name="points" type="number" min="100" max="5000" step="50" list="pts" value="${battlePoints(b)}" title="Army size played on the table. Bigger games weigh more in the story: 500 is a skirmish, 2000 an invasion."><datalist id="pts"><option value="500"><option value="1000"><option value="1500"><option value="2000"></datalist>`)}</div>
    ${field('System', `<select name="system"><option value="">No system</option>${D().systems.map(x => `<option value="${esc(x.id)}" ${x.id === b.system ? 'selected' : ''}>${esc(x.name)}</option>`).join('')}</select>`)}
    ${field('Planet', `<select name="planet"><option value="">In space (whole system)</option>${planets.map(x => `<option value="${esc(x.id)}" ${x.id === b.planet ? 'selected' : ''}>${esc(x.name)} (${claimable(x) ? esc(fName(x.controller)) : 'unclaimable'})</option>`).join('')}</select>`)}
    <div class="grid2">${field('Attacker', `<select name="attacker">${fopts(b.attacker)}</select>`)}${field('Defender', `<select name="defender">${fopts(b.defender)}</select>`)}</div>
    ${b.attacker && b.attacker === b.defender ? '<p class="preview warn">Attacker and defender are the same faction.</p>' : ''}
    ${field('Result', `<select name="winner"><option value="" ${!b.winner ? 'selected' : ''}>Choose the result…</option><option value="attacker" ${b.winner === 'attacker' ? 'selected' : ''}>${esc(fName(b.attacker))} (attacker) won</option><option value="defender" ${b.winner === 'defender' ? 'selected' : ''}>${esc(fName(b.defender))} (defender) won</option><option value="draw" ${b.winner === 'draw' ? 'selected' : ''}>Draw</option></select>`)}
    ${field('Ground', `<select name="ground" title="Raids and skirmishes often leave the map as it was"><option value="take" ${b.transfer ? 'selected' : ''}>Winner takes the ${b.planet ? 'planet' : 'system'}</option><option value="keep" ${b.transfer ? '' : 'selected'}>Nothing changes hands (a raid, or already updated)</option></select>`)}
    ${battlePreview(b)}
    ${b.planet ? `<label class="check" title="After saving, open the planet map with the Territory tool ready in the winner's colour"><input type="checkbox" name="paintAfter" ${b.paintAfter ? 'checked' : ''}> Then paint the captured ground on the planet map</label>` : ''}
    ${field('Players (optional)', `<input name="players" value="${esc(b.players)}" placeholder="e.g. Dragos vs Andrei">`)}
    ${field('Notes', `<textarea name="notes" rows="3">${esc(b.notes)}</textarea>`)}
    <div class="row"><button type="submit" class="primary" title="Add the battle to the log (press Save at the top to publish)">Save battle</button><button type="button" data-battle-cancel title="Close the form without adding the battle">Cancel</button></div>
  </form>`;
}

function panelBattles() {
  let h = '';
  if (S.edit) h += S.battleDraft ? battleForm() : '<button class="primary block" data-newbattle="" title="Log the result of a game: where, who fought and who won">+ Record battle</button>';
  let list = [...D().battles].reverse();
  if (S.level === 'system') {
    h += `<label class="check"><input type="checkbox" id="bfilter" ${S.battleFilter ? 'checked' : ''}> Only ${esc(curSys().name)}</label>`;
    if (S.battleFilter) list = list.filter(b => b.system === S.systemId);
  }
  h += list.length ? list.map(battleCard).join('') : '<p class="muted">No battles recorded yet.</p>';
  return h;
}

function panelFactions() {
  const st = stats();
  let h = '<h2>Factions</h2>';
  h += D().factions.map(f => {
    const pins = D().pins.filter(p => p.faction === f.id);
    const pinList = pins.length ? `<ul class="list small">${pins.map(p => `<li><a href="#" data-pin="${esc(p.id)}">${pinIcon(p, 14)} ${esc(p.label || ICONS[p.icon]?.label)}</a><span class="muted">${esc(pinPlace(p))}</span></li>`).join('')}</ul>` : '';
    if (S.edit) {
      return `<div class="faction edit"><input type="color" data-target="faction:${esc(f.id)}" data-bind="color" value="${esc(f.color)}" title="Faction colour on the map"><input data-target="faction:${esc(f.id)}" data-bind="name" value="${esc(f.name)}"><button class="danger icon" data-del="faction" data-id="${esc(f.id)}" title="Remove this faction; what it held becomes unclaimed">${icon('trash', 16)}</button></div>`;
    }
    return `<div class="faction"><span class="sw" style="color:${esc(f.color)};border-color:${esc(f.color)}">${f.race ? emblem(f.race, 18) : ''}</span><div class="grow"><strong>${esc(f.name)}</strong><div class="muted small">${st[f.id].systems} systems · ${st[f.id].planets} planets · ${st[f.id].wins}W ${st[f.id].draws}D ${st[f.id].losses}L</div>${pinList}</div></div>`;
  }).join('');
  if (S.edit) {
    const used = new Set(D().factions.map(f => f.race).filter(Boolean));
    h += `<div class="addfaction"><select id="race-pick" title="Add a faction from the race list, or a custom one"><option value="">+ Add a faction…</option>${RACES.map(r => `<option value="${r.id}" ${used.has(r.id) ? 'disabled' : ''}>${esc(r.name)}${used.has(r.id) ? ' (added)' : ''}</option>`).join('')}<option value="custom">Custom faction</option></select></div>`;
  }
  return h;
}

// The faction you play follows your army choice: pick Necron and you play the Necron faction.
// It only asks when the campaign has several factions of that army.
function profileFactions() {
  const test = PROFILE_RACE[themeId()];
  return test ? D().factions.filter(test) : null;
}
function myFaction() {
  const matches = profileFactions();
  if (matches) {
    const chosen = J().myFaction;
    return matches.find(f => f.id === chosen)?.id || matches[0]?.id || '';
  }
  return journal.myFaction && faction(journal.myFaction) ? journal.myFaction : '';
}
function allPlanets() {
  return D().systems.flatMap(s => s.planets.map(p => ({ key: `${s.id}/${p.id}`, s, p })));
}
function planetByKey(key) {
  const [sid, pid] = String(key).split('/');
  const s = sys(sid), p = s?.planets.find(x => x.id === pid);
  return p ? { s, p } : null;
}
function headToHead(me_, them) {
  const r = { w: 0, l: 0, d: 0 };
  D().battles.forEach(b => {
    const pair = [b.attacker, b.defender];
    if (!pair.includes(me_) || !pair.includes(them) || !b.winner) return;
    if (b.winner === 'draw') r.d++;
    else if (b[b.winner] === me_) r.w++;
    else r.l++;
  });
  return r;
}
// Faith: starts steady, each win lifts it, each defeat wears it down. The stored counter is only a story adjustment.
// Each result moves faith in proportion to the room left: a win near the top barely lifts it,
// a defeat near the bottom barely sinks it, so long streaks still show without pinning the bar.
// Points played on the table set how much a battle weighs: 1000 points counts once, 500 half, 2000 double (capped at 3x).
const OLD_SIZES = { skirmish: 500, battle: 1000, decisive: 1500 };
const battlePoints = b => Number(b.points) || OLD_SIZES[b.size] || 1000;
const battleSize = pts => ({ label: pts < 750 ? 'Skirmish' : pts < 1250 ? 'Battle' : pts < 1750 ? 'Decisive' : 'Invasion', weight: clamp(pts / 1000, 0.25, 3) });
function faithOf(my, adj = 0) {
  const r = { w: 0, l: 0 };
  let v = 5;
  if (my) D().battles
    .map((b, i) => ({ b, i }))
    .sort((x, y) => String(x.b.date || '').localeCompare(String(y.b.date || '')) || x.i - y.i)
    .forEach(({ b }) => {
      if (!b.winner || b.winner === 'draw' || (b.attacker !== my && b.defender !== my)) return;
      const wt = battleSize(battlePoints(b)).weight;
      if (b[b.winner] === my) { r.w++; v += wt * (10 - v) / 5; } else { r.l++; v -= wt * v / 5; }
      v = clamp(v, 0, 10);
    });
  return { ...r, v: clamp(Math.round((v + adj) * 10) / 10, 0, 10) };
}
const FAITH_STATES = [[8, 'Zealous'], [4.5, 'Steadfast'], [3, 'Wavering'], [1, 'Faltering'], [0, 'Broken']];
// What the journal could pick up from battles your faction fought that it hasn't seen yet.
function journalNews() {
  const T = STORY[themeId()] || STORY.original, j = J(), my = myFaction(), A = T.after;
  if (!my || !A) return [];
  if (!Array.isArray(j.seen)) { j.seen = D().battles.map(b => b.id); saveJournal(); return []; }
  const tracked = trackedPlanets();
  return D().battles.filter(b => !j.seen.includes(b.id) && b.winner && (b.attacker === my || b.defender === my)).map(b => {
    const won = b.winner !== 'draw' && b[b.winner] === my, actions = [];
    const key = b.planet ? `${b.system}/${b.planet}` : '', pk = key && planetByKey(key);
    if (won && A.win) {
      const c = T.counters.find(x => x.id === A.win.counter), n = A.win.amount(battlePoints(b));
      if (c) actions.push({ label: `+${n} ${c.label}`, run: () => { j.counters[c.id] = Math.min(c.max, (j.counters[c.id] ?? c.min) + n); } });
    }
    if (won && pk && A.advance) {
      const w = j.worlds.find(x => x.planet === key), i = w ? A.advance.indexOf(w.state || A.advance[0]) : -1;
      if (i >= 0 && i < A.advance.length - 1) actions.push({ label: `Wake ${pk.p.name}: ${A.advance[i]} to ${A.advance[i + 1]}`, run: () => { w.state = A.advance[i + 1]; } });
    } else if (won && pk) {
      const took = b.change?.to === my, state = took ? A.taken : A.raided;
      if (state && !tracked.has(key)) actions.push({ label: `Add ${pk.p.name} to ${T.worlds.title} as ${state}`, run: () => j.worlds.push({ planet: key, state, note: b.title || '' }) });
      else if (state && tracked.has(key)) actions.push({ label: `Mark ${pk.p.name} as ${state}`, run: () => { const w = j.worlds.find(x => x.planet === key); if (w) w.state = state; } });
    }
    if (!won && b.winner !== 'draw' && b.change?.from === my && pk && tracked.has(key) && A.lost) {
      actions.push({ label: `Mark ${pk.p.name} as ${A.lost}`, run: () => { const w = j.worlds.find(x => x.planet === key); if (w) w.state = A.lost; } });
    }
    return { b, won, actions };
  });
}

function panelStory() {
  const T = STORY[themeId()] || STORY.original, j = J(), my = myFaction(), matches = profileFactions();
  const opt = (list, cur) => list.map(v => `<option ${v === cur ? 'selected' : ''}>${esc(v)}</option>`).join('');
  const del = path => `<button class="icon danger" data-jdel="${path}" title="Remove">${icon('trash', 14)}</button>`;
  let h = `<h2>${esc(T.title)}</h2><p class="muted">${esc(T.intro)}</p>`;
  h += `<p class="private">${icon('note', 14)} Saved only in this browser, for this campaign. Not shared and not saved to GitHub.</p>`;
  if (matches && matches.length === 1) {
    h += `<div class="field"><span>Playing as</span><div class="row">${chip(my)}<span class="muted small">set by your ${esc(THEMES[themeId()].name)} army choice</span></div></div>`;
  } else if (matches && matches.length > 1) {
    h += field('Playing as', `<select data-jpath="profileFaction" title="This campaign has more than one ${esc(THEMES[themeId()].name)} faction: which one is yours?">${matches.map(f => `<option value="${esc(f.id)}" ${f.id === my ? 'selected' : ''}>${esc(f.name)}</option>`).join('')}</select>`);
  } else if (matches) {
    h += `<p class="muted small">There's no ${esc(THEMES[themeId()].name)} faction in this campaign yet, so rivalries can't show your record. Add one in the Factions tab, or pick another army.</p>`;
  } else {
    h += field('I play', `<select data-jpath="myFaction" title="Your faction: used for your rivalries and to suggest your worlds"><option value="">Choose your faction…</option>${D().factions.map(f => `<option value="${esc(f.id)}" ${f.id === my ? 'selected' : ''}>${esc(f.name)}</option>`).join('')}</select>`);
  }

  // battles your faction fought since you last looked, with one-click journal updates
  const news = journalNews();
  if (news.length) {
    h += `<section class="jnews"><h3>Since your last entry</h3>` + news.map(n => `<div class="jrow"><div class="row"><strong>${esc(n.b.title || 'Untitled battle')}</strong><span class="muted small">${n.won ? 'won' : n.b.winner === 'draw' ? 'draw' : 'lost'} · ${where(n.b.system, n.b.planet)}</span></div>
      ${n.actions.length ? `<ul class="small">${n.actions.map(a => `<li>${esc(a.label)}</li>`).join('')}</ul>` : '<p class="muted small">Nothing to update.</p>'}
      <div class="row">${n.actions.length ? `<button class="primary" data-jnews="${esc(n.b.id)}" data-apply="1" title="Make these changes to your journal">Apply</button>` : ''}<button data-jnews="${esc(n.b.id)}" title="Leave the journal as it is">${n.actions.length ? 'Skip' : 'OK'}</button></div></div>`).join('') + '</section>';
  }

  // counters
  h += '<div class="counters">' + T.counters.map(c => {
    const v = j.counters[c.id] ?? (c.faith ? 0 : c.min);
    if (c.faith) {
      const f = faithOf(my, v), state = FAITH_STATES.find(([n]) => f.v >= n)[1];
      return `<div class="counter faith" title="${esc(c.tip)}"><span>${esc(c.label)}</span>
        <div class="faith-row"><div class="faith-bar">${Array.from({ length: 10 }, (_, i) => `<i class="${i < Math.round(f.v) ? 'on' : ''}"></i>`).join('')}</div><strong title="${f.v.toFixed(1)} of 10">${state}</strong></div>
        <p class="muted small">Battles won ${f.w}, lost ${f.l}${v ? `, story adjustment ${v > 0 ? '+' : ''}${v}` : ''}.</p>
        <div class="row"><button data-jcount="${c.id}" data-delta="-1" title="Lower faith for a story event">−</button><small class="muted">adjust</small><button data-jcount="${c.id}" data-delta="1" title="Raise faith for a story event">+</button></div></div>`;
    }
    return `<div class="counter" title="${esc(c.tip)}"><span>${esc(c.label)}</span><div class="row"><button data-jcount="${c.id}" data-delta="-1">−</button><strong>${v}</strong><button data-jcount="${c.id}" data-delta="1">+</button></div></div>`;
  }).join('') + '</div>';

  // worlds tracker
  const W = T.worlds;
  h += `<h3 title="${esc(W.tip)}">${esc(W.title)}</h3>`;
  h += j.worlds.map((w, i) => {
    const pk = planetByKey(w.planet);
    return `<div class="jrow"><div class="row"><a href="#" ${pk ? `data-goto="${esc(pk.s.id)}" data-planet="${esc(pk.p.id)}"` : ''}><strong>${esc(pk ? pk.p.name : 'Unknown world')}</strong></a>${pk ? chip(pk.p.controller) : ''}${del(`worlds.${i}`)}</div>
      <div class="grid2"><select data-jpath="worlds.${i}.state">${opt(W.states, w.state || W.states[0])}</select>
      ${W.progress ? `<label class="mini" title="How far the awakening has gone">${w.progress || 0}%<input type="range" min="0" max="100" step="10" data-jpath="worlds.${i}.progress" data-jtype="number" value="${w.progress || 0}"></label>` : ''}
      ${W.captives ? `<label class="mini" title="Captives taken from this world">Captives <input type="number" min="0" data-jpath="worlds.${i}.captives" data-jtype="number" value="${w.captives || 0}"></label>` : ''}</div>
      <input data-jpath="worlds.${i}.note" value="${esc(w.note || '')}" placeholder="Notes"></div>`;
  }).join('');
  const tracked = trackedPlanets();
  h += `<div class="row"><select id="j-world"><option value="">Add a world…</option>${allPlanets().filter(x => !tracked.has(x.key)).map(x => `<option value="${esc(x.key)}">${esc(x.s.name)} › ${esc(x.p.name)}</option>`).join('')}</select>${my && !W.pickOnly ? `<button data-jheld title="Add every world ${esc(fName(my))} holds">Add worlds I hold</button>` : ''}</div>`;

  // objectives
  const O = T.objectives;
  h += `<h3 title="${esc(O.tip)}">${esc(O.title)}</h3>`;
  h += j.objectives.map((o, i) => `<div class="jrow"><div class="row"><select data-jpath="objectives.${i}.state">${opt(O.states, o.state || O.states[0])}</select>${del(`objectives.${i}`)}</div><textarea rows="2" data-jpath="objectives.${i}.text" placeholder="What must be done?">${esc(o.text || '')}</textarea></div>`).join('');
  h += `<button class="block" data-jadd="objectives">+ Add ${esc(O.one)}</button>`;

  // rivals
  const R = T.rivals;
  h += `<h3 title="${esc(R.tip)}">${esc(R.title)}</h3>`;
  h += j.rivals.map((r, i) => {
    const hh = my && r.faction ? headToHead(my, r.faction) : null;
    return `<div class="jrow"><div class="row"><select data-jpath="rivals.${i}.faction"><option value="">Who?</option>${D().factions.filter(f => f.id !== my).map(f => `<option value="${esc(f.id)}" ${f.id === r.faction ? 'selected' : ''}>${esc(f.name)}</option>`).join('')}</select><select data-jpath="rivals.${i}.heat">${opt(R.heat, r.heat || R.heat[0])}</select>${del(`rivals.${i}`)}</div>
      ${hh ? `<div class="muted small">Head to head: <strong>${hh.w}</strong> won · <strong>${hh.l}</strong> lost · ${hh.d} drawn</div>` : (r.faction && !my ? '<div class="muted small">Pick your own faction above to see your record against them.</div>' : '')}
      <input data-jpath="rivals.${i}.note" value="${esc(r.note || '')}" placeholder="Why it's personal"></div>`;
  }).join('');
  h += `<button class="block" data-jadd="rivals">+ Add ${esc(R.one)}</button>`;

  // hooks
  const K = T.hooks;
  h += `<h3 title="${esc(K.tip)}">${esc(K.title)}</h3>`;
  h += j.hooks.map((k, i) => `<div class="jrow hook"><input type="checkbox" data-jpath="hooks.${i}.done" data-jtype="bool" ${k.done ? 'checked' : ''} title="Mark as resolved"><input data-jpath="hooks.${i}.text" value="${esc(k.text || '')}" placeholder="A rumour, a plan, a twist…" class="${k.done ? 'done' : ''}">${del(`hooks.${i}`)}</div>`).join('');
  h += '<button class="block" data-jadd="hooks">+ Add thread</button>';

  h += '<h3>Keep it safe</h3><div class="row"><button data-jexport title="Download this journal as a file">Download journal</button><button data-jimport title="Load a journal file you downloaded before">Load journal…</button></div><p class="muted small">Clearing your browser data erases the journal. Download it now and then, or to move it to another computer.</p>';
  return h;
}

function renderPanel() {
  document.querySelectorAll('.tabs button').forEach(b => {
    const on = b.dataset.tab === S.tab;
    b.classList.toggle('on', on); b.setAttribute('aria-selected', String(on)); b.tabIndex = on ? 0 : -1;
    if (on) $('#panel').setAttribute('aria-labelledby', b.id);
  });
  const p = $('#panel');
  if (!D()) { p.innerHTML = ''; return; }
  const err = S.loadError ? `<div class="loaderr" role="alert"><strong>Couldn't load the campaign.</strong> <span>${esc(S.loadError)}</span> <button data-retry>Try again</button></div>` : '';
  p.innerHTML = err + (S.tab === 'battles' ? panelBattles() : S.tab === 'factions' ? panelFactions() : S.tab === 'story' ? panelStory() : panelInfo());
  if (S.storyOpen && !STORY_VIEW) $('#story-panel').innerHTML = panelStory();
}
// The journal opens as a drawer over the map in this tab; "Own window" pops it out for a second screen.
function toggleStory(open = !S.storyOpen) {
  S.storyOpen = open;
  $('#story-drawer').hidden = !open;
  $('#btn-story').classList.toggle('on', open);
  $('#btn-story').setAttribute('aria-expanded', String(open));
  if (open) { renderPanel(); ($('#story-panel').querySelector('input, select, textarea, button') || $('#drawer-close')).focus(); }
  else $('#story-panel').innerHTML = '';
}

function render() {
  if (!D()) return;
  if (STORY_VIEW) { renderTop(); renderPanel(); return; }
  renderTop(); renderMap(); renderToolbar(); renderPanel();
}

/* ---------- editing operations ---------- */
function targetObj(d, t) {
  const [kind, a, b] = t.split(':');
  if (kind === 'meta') return d.meta;
  if (kind === 'system') return d.systems.find(s => s.id === a);
  if (kind === 'planet') return d.systems.find(s => s.id === a)?.planets.find(p => p.id === b);
  if (kind === 'pin') return d.pins.find(p => p.id === a);
  if (kind === 'faction') return d.factions.find(f => f.id === a);
  return null;
}
function objName(t) {
  const o = targetObj(D(), t);
  return o?.name || o?.label || t.split(':')[0];
}

function addSystem(pt) {
  const id = uid('sys');
  const n = D().systems.length + 1;
  mutate('Add system', d => d.systems.push({ id, name: `New system ${n}`, x: Math.round(pt.x), y: Math.round(pt.y), star: STAR_COLORS[n % STAR_COLORS.length], controller: '', notes: '', planets: [] }));
  select({ kind: 'system', id }, true);
}
function addPlanet(pt) {
  const sid = S.systemId;
  const r = Math.hypot(pt.x, pt.y);
  const orbit = clamp(Math.round((r - 70) / 70), 1, 12);
  const angle = Math.round(Math.atan2(pt.y, pt.x) * 180 / Math.PI);
  const id = uid('pl');
  mutate(`Add planet to ${curSys().name}`, d => {
    const s = d.systems.find(x => x.id === sid);
    // A new planet starts with the system's owner, so a system claimed before it had planets stays claimed.
    s.planets.push({ id, name: `${s.name} ${ROMAN[s.planets.length] || s.planets.length + 1}`, type: 'temperate', orbit, angle, size: 14, controller: s.controller || '', notes: '' });
  });
  select({ kind: 'planet', id, sys: sid }, true);
}
function addPin(pt) {
  const id = uid('pin');
  const scope = S.level === 'sector' ? 'sector' : S.level === 'planet' ? planetScope(S.planetId) : S.systemId;
  const extra = S.pinIcon === 'hazard' ? { hazard: S.pinHazard, radius: DEFAULT_RADIUS[scope === 'sector' ? 'sector' : 'system'], label: HAZARDS[S.pinHazard].label } : { label: '' };
  mutate(S.pinIcon === 'hazard' ? `Add ${HAZARDS[S.pinHazard].label.toLowerCase()}` : 'Place pin', d => d.pins.push({ id, scope, x: Math.round(pt.x), y: Math.round(pt.y), icon: S.pinIcon, faction: faction(S.pinFaction) ? S.pinFaction : '', notes: '', ...extra }));
  select({ kind: 'pin', id }, true);
}
function addLane(a, b) {
  if (a === b || !sys(a) || !sys(b)) return;
  const has = D().lanes.some(l => (l[0] === a && l[1] === b) || (l[0] === b && l[1] === a));
  if (has) { toast('Those systems are already connected. Use Delete to remove a lane.'); return; }
  mutate('Add warp lane', d => d.lanes.push([a, b]));
}
function deleteItem(kind, id) {
  if (kind === 'system') {
    const s = sys(id);
    if (s.planets.length && !confirm(`Delete ${s.name} and its ${s.planets.length} planet(s)?`)) return;
    mutate(`Delete system ${s.name}`, d => {
      addLog(d, `System ${s.name} deleted`);
      const gone = new Set((d.systems.find(x => x.id === id)?.planets || []).map(p => planetScope(p.id))); // before the system goes
      d.systems = d.systems.filter(x => x.id !== id);
      d.lanes = d.lanes.filter(l => l[0] !== id && l[1] !== id);
      d.pins = d.pins.filter(p => p.scope !== id && !gone.has(p.scope));
      d.battles.forEach(b => { if (b.system === id) { b.system = ''; b.planet = ''; } });
    });
    if (S.systemId === id) goSector();
  } else if (kind === 'planet') {
    const owner = D().systems.find(x => x.planets.some(p => p.id === id));
    mutate('Delete planet', d => {
      const ss = d.systems.find(x => x.id === owner.id);
      ss.planets = ss.planets.filter(p => p.id !== id);
      d.pins = d.pins.filter(p => p.scope !== planetScope(id));
      d.battles.forEach(b => { if (b.planet === id) b.planet = ''; });
    });
  } else if (kind === 'pin') {
    mutate('Delete pin', d => { d.pins = d.pins.filter(p => p.id !== id); });
  } else if (kind === 'lane') {
    mutate('Remove warp lane', d => { d.lanes = d.lanes.filter(l => laneId(l) !== id); });
  } else if (kind === 'faction') {
    const f = faction(id);
    if (!confirm(`Delete faction ${f.name}? Its systems, planets and pins become unclaimed.`)) return;
    mutate(`Delete faction ${f.name}`, d => {
      addLog(d, `Faction ${f.name} removed`);
      d.factions = d.factions.filter(x => x.id !== id);
      d.gone = { ...(d.gone || {}), [id]: f.name };
      d.systems.forEach(s => {
        if (s.controller === id) s.controller = '';
        s.planets.forEach(p => {
          if (p.controller === id) p.controller = '';
          for (const [k, v] of Object.entries(p.territory || {})) if (v === id) delete p.territory[k];
        });
      });
      d.pins.forEach(p => { if (p.faction === id) p.faction = ''; });
    });
  }
  if (S.sel && !resolveSel(S.sel)) { S.sel = null; renderPanel(); renderMap(); }
}

let visTimer = 0;
function setSheet(state) {
  document.body.dataset.sheet = state;
  setTimeout(applyVB, 260);
}
function select(selObj, focus = false) {
  S.sel = selObj;
  if (selObj) { S.tab = 'info'; if (document.body.dataset.sheet === 'peek') setSheet('half'); }
  renderMap();
  renderPanel();
  clearTimeout(visTimer);
  if (selObj && isPhone()) { const pt = selPoint(selObj); if (pt) visTimer = setTimeout(() => keepVisible(pt[0], pt[1]), 270); }
  if (focus) setTimeout(() => { const i = $('#panel [data-bind="name"], #panel [data-bind="label"]'); i?.focus(); i?.select?.(); }, 0);
}

function readBattleForm(form) {
  const f = new FormData(form);
  Object.assign(S.battleDraft, {
    title: f.get('title') || '', date: f.get('date') || '',
    system: f.get('system') || '', planet: f.get('planet') || '',
    attacker: f.get('attacker') || '', defender: f.get('defender') || '', winner: f.get('winner') || '',
    points: clamp(Number(f.get('points')) || 1000, 100, 5000), transfer: f.get('ground') !== 'keep', paintAfter: f.get('paintAfter') === 'on', players: f.get('players') || '', notes: f.get('notes') || '',
  });
}

function saveBattle(form) {
  readBattleForm(form);
  const b = S.battleDraft;
  if (!b.title.trim()) { toast('Give the battle a title.'); return; }
  if (!b.winner) { toast('Choose the result first.'); return; }
  if (b.attacker === b.defender) { toast('Attacker and defender must be different factions.'); return; }
  // A removed faction may stay on a battle it already fought, but can't be picked for anything new.
  const prev = b._new ? null : D().battles.find(x => x.id === b.id);
  const allowed = f => faction(f) || (prev && (prev.attacker === f || prev.defender === f));
  if (!allowed(b.attacker) || !allowed(b.defender)) { toast('One of these factions was removed. Pick factions that are still in the campaign.'); return; }
  const rec = {
    id: b.id || uid('bt'), title: b.title.trim(), date: b.date,
    system: b.system, planet: b.planet, attacker: b.attacker, defender: b.defender, winner: b.winner,
    players: b.players.trim(), notes: b.notes, recordedBy: b.recordedBy || me?.login || '',
  };
  rec.points = battlePoints(b);
  const old = b._new ? null : D().battles.find(x => x.id === b.id);
  // Keep the original "what changed hands" only if the result and place are unchanged.
  if (old?.change && old.winner === rec.winner && old.system === rec.system && old.planet === rec.planet && old[old.winner] === rec[rec.winner]) rec.change = old.change;
  if (old?.date && !rec.date) rec.date = old.date;
  if (!b._new) { rec.editedBy = me?.login || ''; rec.recordedBy = old?.recordedBy || ''; }
  const paintAfter = b.paintAfter && rec.planet && rec.winner !== 'draw';
  mutate(`${b._new ? 'Record' : 'Edit'} battle: ${rec.title}`, d => {
    if (b.transfer && rec.winner !== 'draw') {
      const s = d.systems.find(x => x.id === rec.system);
      // Same rule as the preview (controlTarget): ocean and gas worlds can't be taken, and a system
      // changes hands by itself only when it has no claimable planets.
      const bp = rec.planet ? s?.planets.find(p => p.id === rec.planet) : null;
      const target = rec.planet ? (bp && claimable(bp) ? bp : null) : (s && !s.planets.some(claimable) ? s : null);
      const to = rec[rec.winner];
      if (target && (target.controller || '') !== to) {
        rec.change = { kind: rec.planet ? 'planet' : 'system', id: target.id, name: target.name, from: target.controller || '', to };
        target.controller = to;
      }
    }
    if (!rec.change) rec.noChange = true; else delete rec.noChange;
    const i = d.battles.findIndex(x => x.id === rec.id);
    if (i >= 0) {
      const o = d.battles[i], res = x => (x.winner === 'draw' ? 'draw' : `${fName(x[x.winner])} won`);
      if (res(o) !== res(rec)) addLog(d, `Battle "${rec.title}" edited: result changed from ${res(o)} to ${res(rec)}${o.change && !rec.change ? `. ${o.change.name} kept its current owner` : ''}`);
      else addLog(d, `Battle "${rec.title}" edited`);
      d.battles[i] = rec;
    } else d.battles.push(rec);
  });
  S.battleDraft = null;
  renderPanel();
  if (paintAfter) {
    goPlanet(rec.system, rec.planet);
    S.tool = 'paint'; S.paintFaction = rec[rec.winner]; S.brush = 'fill'; S.tab = 'info'; renderPanel();
    renderToolbar(); renderMap();
    toast(`Now paint the ground ${fName(rec[rec.winner])} took: click an area to fill it, or switch to a brush. Then Save.`);
    return;
  }
  toast(rec.change && b.transfer ? `${rec.change.name} is now ${fName(rec.change.to)}. Press Save to publish.` : 'Battle saved. Press Save to publish.');
}

// Raiders strike and vanish: their battles default to leaving the map as it was.
const RAIDERS = new Set(['drukhari']);
const isRaider = fid => RAIDERS.has(faction(fid)?.race);

function newBattle(sysId = '', planetId = '') {
  const system = sysId || S.systemId || (S.sel?.kind === 'system' ? S.sel.id : '');
  const s = sys(system);
  const p = planetId ? s?.planets.find(x => x.id === planetId) : null;
  const defender = (p ? p.controller : s?.controller) || '';
  const attacker = D().factions.find(f => f.id !== defender)?.id || '';
  S.battleDraft = {
    _new: true, title: '', date: today(), system, planet: planetId,
    attacker, defender: defender || D().factions.find(f => f.id !== attacker)?.id || '',
    winner: '', transfer: !isRaider(attacker), players: '', notes: '',
  };
  S.tab = 'battles';
  setSheet('full');
  renderPanel();
  $('#battle-form input[name="title"]')?.focus();
}

function addFaction(raceId) {
  const palette = ['#3ee88b', '#e8b84a', '#d9503e', '#5aa0ff', '#b26bff', '#ff7ac6', '#40d4d4'];
  const race = raceById(raceId);
  const used = id => faction(id) || D().gone?.[id] || D().battles.some(b => b.attacker === id || b.defender === id);
  let id = race && !used(race.id) ? race.id : '';
  for (let n = 2; race && !id; n++) if (!used(`${race.id}-${n}`)) id = `${race.id}-${n}`;
  id ||= uid('fac');
  mutate(`Add faction ${race?.name || 'custom'}`, d => d.factions.push({
    id, name: race?.name || `Faction ${d.factions.length + 1}`, color: race?.color || palette[d.factions.length % palette.length], race: race?.id || '',
  }));
}

/* ---------- campaigns ---------- */
function newCampaignDialog() {
  const dlg = $('#dlg');
  dlg.innerHTML = `<form method="dialog" id="newc">
    <h2>New campaign</h2>
    <label class="field"><span>Name</span><input name="name" required placeholder="e.g. The Pariah Nexus"></label>
    ${D()?.factions.length ? `<label class="check"><input type="checkbox" name="copy" checked> Start with the same factions as "${esc(D().meta.name)}"</label>` : ''}
    <p class="muted small">The new campaign starts with an empty map. The current one stays as it is.</p>
    <div class="row"><button value="ok" class="primary">Create</button><button value="cancel" formnovalidate>Cancel</button></div>
  </form>`;
  dlg.showModal();
  dlg.onclose = () => {
    if (dlg.returnValue !== 'ok') return;
    const f = new FormData($('#newc'));
    const name = String(f.get('name') || '').trim();
    if (!name) return;
    if (S.dirty && !confirm('Your unsaved changes in this campaign will be lost. Continue?')) return;
    if (S.dirty) { S.index = JSON.parse(S.baseIndex || '[]'); S.indexDirty = false; } // drop an earlier unsaved new campaign
    let slug = slugify(name), n = 2;
    while (S.index.some(c => c.slug === slug)) slug = `${slugify(name)}-${n++}`;
    const factions = f.get('copy') === 'on' ? JSON.parse(JSON.stringify(D().factions)) : [];
    S.index.push({ slug, name, status: 'active', created: today() });
    S.indexDirty = true;
    S.slug = slug;
    S.data = normalize({ meta: { name, subtitle: '' }, factions });
    S.base = JSON.stringify(normalize({}));
    resetHistory(); S.changes = [`New campaign ${name}`];
    loadJournal();
    const url = new URL(location.href); url.searchParams.set('c', slug); url.hash = '';
    history.pushState(null, '', url);
    S.level = 'sector'; S.systemId = null; S.sel = null;
    setDirty(true);
    render(); fit();
    toast(factions.length ? 'Campaign created. Press Save to publish it.' : 'Campaign created. Add your armies in the Factions tab first, then build the map. Press Save to publish.');
  };
}

async function setArchived(flag) {
  const e = entry();
  if (!e) return;
  // Archiving is a save, so it would publish any other edits too: say so first.
  const pending = S.changes.length;
  if (S.dirty && pending && !confirm(`${flag ? 'Archiving' : 'Unarchiving'} saves the campaign, including your ${pending} unsaved change${pending === 1 ? '' : 's'}. Publish ${pending === 1 ? 'it' : 'them'} too?`)) return;
  const before = { status: e.status, archived: e.archived, changes: S.changes.slice(), dirty: S.dirty, indexDirty: S.indexDirty };
  e.status = flag ? 'archived' : 'active';
  if (flag) e.archived = today(); else delete e.archived;
  S.indexDirty = true;
  S.changes.push(flag ? 'Archive campaign' : 'Unarchive campaign');
  S.dirty = true;
  await save();
  if (S.dirty) {
    // The save failed: put the campaign back exactly as it was, still editable.
    e.status = before.status;
    if (before.archived) e.archived = before.archived; else delete e.archived;
    S.changes = before.changes; S.indexDirty = before.indexDirty;
    setDirty(before.dirty);
    render();
    return;
  }
  if (flag && S.edit) S.edit = false;
  if (flag && !S.dirty) {
    const next = S.index.filter(c => c.status !== 'archived').sort((a, b) => String(b.created).localeCompare(String(a.created)))[0];
    if (next) { await openCampaign(next.slug); toast(`Archived. Now showing ${next.name}.`); return; }
  }
  render();
}

/* ---------- auth / edit mode ---------- */
async function ensureAccess() {
  if (me) return true;
  try {
    me = await gh.checkAccess(token, loc);
  } catch (e) {
    if (e.status === 401) { setToken(null); toast('Your login has expired. Log in again.'); loginDialog(); return false; }
    toast(e.status ? `GitHub answered with error ${e.status}. Try again in a minute.` : "Couldn't reach GitHub. Check your connection and try again."); return false;
  }
  if (!me.canPush) { toast(`${me.login} can't edit ${loc.owner}/${loc.repo}. Ask the campaign owner to invite you as a collaborator.`); me = null; return false; }
  if (!S.dirty) {
    try {
      const slug = S.slug;
      await loadIndex();
      if (S.index.length) await loadCampaign(S.index.some(c => c.slug === slug) ? slug : pickSlug());
    } catch (e) { console.warn('Reload before editing failed; keeping the current copy', e); }
    if (S.loadError) { render(); toast(`${S.loadError} Editing stays off until it loads.`); return false; }
  }
  return true;
}
async function enterEdit() {
  if (S.loadFailed || (S.loadError && !S.index.length)) { toast(`${S.loadError || 'This campaign did not load.'} Editing stays off until it loads, so nothing gets overwritten.`); return; }
  if (archived()) { toast('This campaign is archived and read-only. Unarchive it from the menu first.'); return; }
  if (!token) return loginDialog();
  if (!(await ensureAccess())) return;
  if (archived()) { render(); toast('This campaign is archived and read-only. Unarchive it from the menu first.'); return; }
  S.edit = true;
  S.tool = 'select';
  if (!S.index.length) { render(); newCampaignDialog(); return; }
  if (S.needsBranch && S.legacy) { S.changes = ['Move campaign to its own branch']; setDirty(true); }
  render();
  toast(`Editing as ${me.login}. Changes stay on this device until you press Save.`);
}
function exitEdit() {
  S.edit = false; S.laneStart = null; S.battleDraft = null;
  render();
  if (S.dirty) toast('You still have unsaved changes. Press Edit, then Save, to publish them.');
}
function setToken(t) {
  token = t; me = null;
  store.set(tokenKey, t);
  store.set('warmaps.token', null);
}

function loginDialog() {
  const dlg = $('#dlg');
  const auth = site.auth;
  const oauth = auth.clientId && auth.proxy;
  const repoName = `${loc.owner}/${loc.repo}`;
  const classic = 'https://github.com/settings/tokens/new?scopes=public_repo&description=Warmaps';
  const fine = `https://github.com/settings/personal-access-tokens/new?name=Warmaps&description=${encodeURIComponent(`Edit campaigns in ${repoName}`)}&target_name=${encodeURIComponent(loc.owner)}&expires_in=90&contents=write`;
  dlg.innerHTML = `<form method="dialog" id="login-form">
    <h2>Log in to edit</h2>
    <p class="muted">Anyone can view. To edit you need to be invited to <strong>${esc(repoName)}</strong> on GitHub.</p>
    ${oauth ? `<button type="button" class="primary block" data-oauth>Log in with GitHub</button><div id="device"></div>
      ${auth.appInstallUrl ? `<p class="muted small">Campaign owner, first time only: <a href="${esc(auth.appInstallUrl)}" target="_blank" rel="noopener">allow Warmaps on your repo</a>.</p>` : ''}` : ''}
    <details ${oauth ? '' : 'open'}><summary>${oauth ? 'Or use a GitHub token' : 'Get a GitHub token (once per device)'}</summary>
      <div class="tokenhelp">
        <p><strong>I was invited to this campaign:</strong> <a href="${classic}" target="_blank" rel="noopener">create a token here</a>. It's pre-filled; set <em>Expiration</em> to 90 days, press <em>Generate token</em> and copy it.</p>
        <p><strong>I own ${esc(repoName)}:</strong> <a href="${esc(fine)}" target="_blank" rel="noopener">create a token here</a>. Under <em>Repository access</em> pick only <em>${esc(loc.repo)}</em>, then <em>Generate token</em>.</p>
      </div>
      <label class="field"><span>Paste the token</span><input name="token" type="password" autocomplete="off" placeholder="ghp_… or github_pat_…"></label>
      <div class="row"><button value="ok" class="primary">Log in</button></div>
    </details>
    <p class="muted small">Your login is kept only in this browser. On a shared computer, use Menu → Log out when you're done.</p>
    <div class="row"><button value="cancel" formnovalidate>Cancel</button></div>
  </form>`;
  dlg.showModal();
  let abort = null;
  const oauthBtn = $('[data-oauth]', dlg);
  if (oauthBtn) oauthBtn.onclick = async () => {
    oauthBtn.disabled = true;
    const box = $('#device', dlg);
    try {
      const start = await gh.deviceStart(auth);
      box.innerHTML = `<div class="devicecode"><p>Enter this code on GitHub:</p><strong>${esc(start.user_code)}</strong><p><a class="button primary" href="${esc(start.verification_uri)}" target="_blank" rel="noopener">Open GitHub</a></p><p class="muted small" id="device-status">Waiting for you to approve…</p></div>`;
      try { await navigator.clipboard.writeText(start.user_code); $('#device-status').textContent = 'Code copied. Waiting for you to approve…'; } catch { /* clipboard blocked */ }
      abort = new AbortController();
      const t = await gh.devicePoll(auth, start, abort.signal);
      setToken(t);
      dlg.close('done');
      await enterEdit();
    } catch (e) {
      if (e.message !== 'Cancelled') box.innerHTML = `<p class="preview warn">${esc(e.message)}</p>`;
      oauthBtn.disabled = false;
    }
  };
  dlg.onclose = async () => {
    abort?.abort();
    if (dlg.returnValue !== 'ok') return;
    const t = String(new FormData($('#login-form')).get('token') || '').trim();
    if (!t) return;
    setToken(t);
    await enterEdit();
  };
}

function menuDialog() {
  const dlg = $('#dlg');
  const e = entry();
  dlg.innerHTML = `<form method="dialog">
    <h2>Menu</h2>
    <div class="col">
      ${S.edit ? '<button value="new">New campaign…</button>' : ''}
      ${S.edit && e && e.status !== 'archived' ? '<button value="archive">Archive this campaign</button>' : ''}
      ${token && e?.status === 'archived' ? '<button value="unarchive">Unarchive this campaign</button>' : ''}
      <button value="share">Copy link to this campaign</button>
      <button value="export">Download campaign backup</button>
      ${S.edit ? '<button value="import">Restore from backup…</button>' : ''}
      ${S.edit ? '<button value="randomize" class="danger">Randomize campaign…</button>' : ''}
      ${token ? '<button value="logout">Log out</button>' : '<button value="login">Log in to edit</button>'}
      <a class="button" href="https://github.com/${esc(loc.owner)}/${esc(loc.repo)}/commits/${esc(loc.branch)}" target="_blank" rel="noopener">Change history on GitHub</a>
      <button value="cancel">Close</button>
    </div>
    <p class="muted small">Campaigns: ${esc(loc.owner)}/${esc(loc.repo)} (${esc(loc.branch)} branch)${me ? ` · signed in as ${esc(me.login)}` : ''}</p>
  </form>`;
  dlg.showModal();
  dlg.onclose = async () => {
    const v = dlg.returnValue;
    if (v === 'new') newCampaignDialog();
    if (v === 'archive' && confirm(`Archive "${D().meta.name}"? It becomes read-only for everyone. You can unarchive it later.`)) setArchived(true);
    if (v === 'unarchive' && await ensureAccess()) setArchived(false);
    if (v === 'share') { try { await navigator.clipboard.writeText(location.href); toast('Link copied.'); } catch { toast(location.href); } }
    if (v === 'export') exportJson();
    if (v === 'import') $('#import-file').click();
    if (v === 'randomize') randomizeDialog();
    if (v === 'login') loginDialog();
    if (v === 'logout') { setToken(null); if (S.edit) exitEdit(); renderTop(); toast('Logged out.'); }
  };
}

// Replace the whole campaign with a random sector holding one faction per army profile.
function armyFactions() {
  const races = [...new Set(Object.values(THEMES).map(t => t.race).filter(Boolean))];
  return races.map(r => {
    const have = D().factions.find(f => f.race === r);
    const race = raceById(r);
    return have ? { ...have } : { id: r, name: race.name, color: race.color, race: r };
  });
}
function randomizeDialog() {
  const dlg = $('#dlg'), facs = armyFactions();
  dlg.innerHTML = `<form method="dialog">
    <h2>Randomize campaign</h2>
    <p class="warn">This wipes everything in <strong>${esc(D().meta.name)}</strong>: systems, planets, lanes, pins, battles, painted ground and the change log. A new random sector takes its place.</p>
    <p>Armies placed, one home system each: ${facs.map(f => `<span class="chip" style="--c:${esc(f.color)}">${emblem(f.race, 13)}${esc(f.name)}</span>`).join(' ')}</p>
    <p class="muted small">Nothing is published until you press Save, and Cancel changes brings the old map back. Story journals keep their notes, but worlds from the old map show as unknown.</p>
    <div class="grid2">${field('Campaign length', `<select name="length">${Object.entries(LENGTHS).map(([k, v]) => `<option value="${k}" title="${esc(v.tip)}">${esc(v.label)}</option>`).join('')}</select>`)}${field('Sector shape', `<select name="shape">${Object.entries(SHAPES).map(([k, v]) => `<option value="${k}" title="${esc(v.tip)}">${esc(v.label)}</option>`).join('')}</select>`)}</div>
    <div class="grid2">${field('Planet maps', `<select name="maps">${Object.entries(PLANET_MAPS).map(([k, v]) => `<option value="${k}">${esc(v.label)}</option>`).join('')}</select>`)}${field('Capitals', `<select name="capitals">${Object.entries(CAPITALS).map(([k, v]) => `<option value="${k}">${esc(v.label)}</option>`).join('')}</select>`)}</div>
    <p class="muted small" id="rnd-tip"></p>
    <label class="check"><input type="checkbox" name="backup" checked> Download a backup of the current map first</label>
    <div class="row"><button value="go" class="danger">Wipe and randomize</button><button value="cancel">Keep my campaign</button></div>
  </form>`;
  const val = n => dlg.querySelector(`[name=${n}]`).value;
  const tip = () => { $('#rnd-tip').textContent = `${LENGTHS[val('length')].tip}; ${PLANET_MAPS[val('maps')].tip}; ${CAPITALS[val('capitals')].tip}. ${SHAPES[val('shape')].tip}.`; };
  dlg.querySelectorAll('select').forEach(x => x.addEventListener('change', tip));
  tip();
  dlg.showModal();
  dlg.onclose = () => {
    if (dlg.returnValue !== 'go') return;
    if (dlg.querySelector('input[name=backup]')?.checked) exportJson();
    const opts = { length: val('length'), shape: val('shape'), maps: val('maps'), capitals: val('capitals') };
    const made = generateCampaign(facs, SECTOR_BOUNDS, opts);
    goSector(); // leave any system or planet view first: those places are about to disappear
    mutate('Randomize campaign', d => {
      d.factions = facs; d.systems = made.systems; d.lanes = made.lanes; d.pins = made.pins; d.battles = []; d.log = []; d.gone = {};
      d.meta.subtitle = '';
      syncOwnership(d, false); // settle who holds each system now, so the log only records the randomize itself
      addLog(d, `Campaign randomized (${LENGTHS[opts.length].label}, ${SHAPES[opts.shape].label}): ${made.systems.length} systems, ${facs.map(f => f.name).join(', ')}`);
    });
    S.sel = null; fit(); render();
    toast(`New sector: ${made.systems.length} systems. Press Save to publish it, or Cancel changes to undo.`);
  };
}

let toastTimer;
function toast(msg) {
  const t = $('#toast');
  t.textContent = msg;
  t.classList.add('show');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => t.classList.remove('show'), 5000);
}

/* ---------- events: map ---------- */
let drag = null, rafPending = false;
const pointers = new Map();
let pinch = null;

svg.addEventListener('pointerdown', e => {
  flushView();
  pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
  if (pointers.size === 2) {
    const [a, b] = [...pointers.values()];
    pinch = { d: Math.hypot(a.x - b.x, a.y - b.y) || 1, w: S.vb.w };
    drag = null;
    return;
  }
  if (e.button !== 0) return;
  const t = e.target.closest('[data-kind]');
  drag = { sx: e.clientX, sy: e.clientY, vb0: { ...S.vb }, target: t, moved: false, snap: false };
  drag.mode = S.edit && S.tool === 'select' && t && ['system', 'pin', 'planet'].includes(t.dataset.kind) ? 'move' : 'pan';
  if (S.edit && S.tool === 'paint' && S.level === 'planet') {
    drag.mode = 'paint'; snapshot(); drag.snap = true; drag.painted = paintAt(toSvg(e));
  }
  // Can throw if the pointer was already released (or on some pens and synthetic events); the drag still works without it.
  try { svg.setPointerCapture(e.pointerId); } catch { /* not capturable */ }
});

svg.addEventListener('pointermove', e => {
  if (pointers.has(e.pointerId)) pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
  if (pinch && pointers.size === 2) {
    const [a, b] = [...pointers.values()];
    const d = Math.hypot(a.x - b.x, a.y - b.y);
    if (d > 0) { viewQ.pinch = { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2, w: pinch.w * pinch.d / d }; queueView(); }
    return;
  }
  if (!drag) return;
  if (drag.mode === 'paint') { if (S.brush !== 'fill' && paintAt(toSvg(e))) drag.painted = true; return; }
  const dx = e.clientX - drag.sx, dy = e.clientY - drag.sy;
  if (!drag.moved && Math.hypot(dx, dy) < 6) return;
  drag.moved = true;
  if (drag.mode === 'pan') {
    if (!drag.k) { const r = svg.getBoundingClientRect(); drag.k = Math.max(drag.vb0.w / r.width, drag.vb0.h / r.height); }
    const k = drag.k;
    viewQ.pan = { ...drag.vb0, x: drag.vb0.x - dx * k, y: drag.vb0.y - dy * k };
    queueView();
    if (!drag.panning) { drag.panning = true; svg.classList.add('panning'); }
    return;
  }
  const pt = toSvg(e);
  if (!drag.snap) { snapshot(); drag.snap = true; }
  const { kind, id } = drag.target.dataset;
  if (kind === 'system') { const s = sys(id); s.x = Math.round(pt.x); s.y = Math.round(pt.y); }
  if (kind === 'pin') { const p = D().pins.find(x => x.id === id); p.x = Math.round(pt.x); p.y = Math.round(pt.y); }
  if (kind === 'planet') {
    const p = curSys().planets.find(x => x.id === id);
    p.angle = Math.round(Math.atan2(pt.y, pt.x) * 180 / Math.PI);
    p.orbit = clamp(Math.round((Math.hypot(pt.x, pt.y) - 70) / 70), 1, 12);
  }
  if (!rafPending) {
    rafPending = true;
    requestAnimationFrame(() => {
      rafPending = false;
      renderMap();
      if (drag?.target) drag.target = svg.querySelector(`[data-kind="${kind}"][data-id="${CSS.escape(id)}"]`) || drag.target;
    });
  }
});

function endPointer(e) {
  pointers.delete(e.pointerId);
  if (pinch) { if (pointers.size < 2) pinch = null; drag = null; return; }
  if (!drag) return;
  const d = drag;
  drag = null;
  svg.classList.remove('panning');
  if (d.mode === 'paint') {
    if (d.painted) {
      S.changes.push(`Paint territory on ${curPlanet()?.name}`);
      addLog(D(), S.paintFaction ? `Ground on ${curPlanet()?.name} painted for ${fName(S.paintFaction)}` : `Ground on ${curPlanet()?.name} cleared`);
      setDirty(true); renderToolbar(); renderPanel();
    }
    else dropSnapshot();
    return;
  }
  // m17: an interrupted drag (pointercancel) still moved the item, so it still counts as a change.
  if (e.type === 'pointercancel' && !(d.moved && d.mode === 'move')) { if (d.snap && !d.moved) dropSnapshot(); return; }
  if (d.moved) {
    if (d.mode === 'move') {
      const { kind, id } = d.target.dataset;
      S.changes.push(`Move ${kind}`);
      setDirty(true);
      renderToolbar();
      S.sel = { kind, id, sys: S.systemId };
      renderMap(); renderPanel();
    }
    return;
  }
  handleClick(d.target, toSvg(e));
}
svg.addEventListener('pointerup', endPointer);
// Hold the map's animations still while it's dragged or zoomed, and while the tab is hidden: smoother pans, less battery.
const holdAnim = () => svg.pauseAnimations?.();
const resumeAnim = () => { if (!document.hidden) svg.unpauseAnimations?.(); };
svg.addEventListener('pointerdown', holdAnim, true);
for (const ev of ['pointerup', 'pointercancel', 'lostpointercapture']) svg.addEventListener(ev, resumeAnim, true);
let wheelRest = 0;
svg.addEventListener('wheel', () => { holdAnim(); clearTimeout(wheelRest); wheelRest = setTimeout(resumeAnim, 250); }, { passive: true, capture: true });
document.addEventListener('visibilitychange', () => (document.hidden ? holdAnim() : resumeAnim()));
svg.addEventListener('pointercancel', endPointer);

let paintRaf = 0;
function paintAt(pt) {
  const p = curPlanet();
  if (!p) return false;
  const n = planetMap(p).n;
  const hx = hexAt(pt.x, pt.y, n);
  if (!hx) return false;
  p.territory ||= {};
  let changed = false;
  let cells;
  if (S.brush === 'fill') {
    // Flood fill: connected hexes with the same terrain and the same current owner (max 600).
    const map = planetMap(p), terr = p.territory;
    const at = (q, r) => map.tiles[r * n + q];
    const t0 = at(hx.q, hx.r).terrain, o0 = terr[`${hx.q},${hx.r}`] || '';
    const seen = new Set([`${hx.q},${hx.r}`]), queue = [[hx.q, hx.r]];
    cells = [];
    while (queue.length && cells.length < 600) {
      const [q, r] = queue.shift();
      cells.push([q, r]);
      for (const [a, c] of neighbours(q, r, n)) {
        const k = `${a},${c}`;
        if (!seen.has(k) && at(a, c).terrain === t0 && (terr[k] || '') === o0) { seen.add(k); queue.push([a, c]); }
      }
    }
  } else cells = brushHexes(hx.q, hx.r, n, S.brush);
  const tiles = planetMap(p).tiles;
  for (const [q, r] of cells) {
    const key = `${q},${r}`;
    // A city or hive changing hands is remembered (who lost it), so its old supply lines show as severed.
    if (S.paintFaction && ['command', 'city', 'hive'].includes(tiles[r * n + q]?.feature)) {
      const before = p.territory[key] || (key in p.territory ? '' : p.controller || '');
      p.fallen ||= {};
      if (p.fallen[key] === S.paintFaction) delete p.fallen[key];
      else if (before && before !== S.paintFaction) p.fallen[key] = before;
      if (!Object.keys(p.fallen).length) delete p.fallen;
    }
    if (S.paintFaction) { if (p.territory[key] !== S.paintFaction) { p.territory[key] = S.paintFaction; changed = true; } }
    else if (key in p.territory) { delete p.territory[key]; changed = true; }
  }
  if (changed && !paintRaf) paintRaf = requestAnimationFrame(() => { paintRaf = 0; renderMap(true); });
  return changed;
}
let lastClick = { id: null, time: 0 };
let lastPlanetClick = { id: null, time: 0 };
function handleClick(t, pt) {
  const kind = t?.dataset.kind, id = t?.dataset.id;
  // Clicking a system that's already selected (or double-clicking it) opens it.
  const now = performance.now();
  const quick = lastClick.id === id && now - lastClick.time < 450;
  const again = kind === 'system' && (quick || (!S.edit && S.sel?.kind === 'system' && S.sel.id === id));
  lastClick = { id: kind === 'system' ? id : null, time: now };
  if (again && S.level === 'sector' && (!S.edit || S.tool === 'select')) return goSystem(id);
  const againPlanet = kind === 'planet' && lastPlanetClick.id === id && now - lastPlanetClick.time < 450;
  lastPlanetClick = { id: kind === 'planet' ? id : null, time: now };
  if (againPlanet && S.level === 'system' && (!S.edit || S.tool === 'select')) return goPlanet(S.systemId, id);
  if (S.edit) {
    switch (S.tool) {
      case 'system': if (!t && S.level === 'sector') return addSystem(pt); break;
      case 'planet': if (!t && S.level === 'system') return addPlanet(pt); break;
      case 'pin': if (!t || kind === 'lane') return addPin(pt); break;
      case 'delete': if (t) return deleteItem(kind, id); return;
      case 'lane':
        if (kind !== 'system') { S.laneStart = null; renderMap(); renderToolbar(); return; }
        if (!S.laneStart) { S.laneStart = id; renderMap(); renderToolbar(); return; }
        if (S.laneStart !== id && sys(S.laneStart) && sys(id)) addLane(S.laneStart, id);
        S.laneStart = null; renderMap(); renderToolbar();
        return;
    }
  }
  if (!t && S.level === 'planet') {
    const hx = hexAt(pt.x, pt.y, planetMap(curPlanet()).n);
    return select(hx ? { kind: 'hex', q: hx.q, r: hx.r } : null);
  }
  if (!t) return select(null);
  select({ kind, id, sys: S.systemId });
}

// A mouse wheel notch zooms one step. A trackpad pinch (sent as Ctrl+wheel) sends many small deltas, so it zooms in proportion.
// Firefox can report deltas in lines or pages rather than pixels.
function queueWheelZoom(f, x, y) {
  viewQ.wheel = { f: (viewQ.wheel?.f || 1) * f, x, y };
  queueView();
}
svg.addEventListener('wheel', e => {
  e.preventDefault();
  if (!e.deltaY) return; // a sideways scroll shouldn't zoom
  const px = e.deltaY * (e.deltaMode === 1 ? 16 : e.deltaMode === 2 ? 800 : 1);
  const f = e.ctrlKey ? clamp(Math.exp(px / 100), 1 / 1.15, 1.15) : px > 0 ? 1.15 : 1 / 1.15;
  queueWheelZoom(f, e.clientX, e.clientY);
}, { passive: false });
// Safari on Mac sends trackpad pinches as gesture events instead; without this it zooms the whole page.
let gestureScale = 1;
svg.addEventListener('gesturestart', e => { e.preventDefault(); gestureScale = 1; }, { passive: false });
svg.addEventListener('gesturechange', e => {
  e.preventDefault();
  if (pointers.size > 1 || !e.scale) return; // touch pinches are handled by the pointer events
  queueWheelZoom(gestureScale / e.scale, e.clientX, e.clientY);
  gestureScale = e.scale;
}, { passive: false });

/* ---------- events: chrome ---------- */
$('#zoomctl').addEventListener('click', e => {
  const z = e.target.closest('button')?.dataset.zoom;
  if (z === 'in') zoom(1 / 1.3);
  if (z === 'out') zoom(1.3);
  if (z === 'fit') fit();
});
$('#toolbar').addEventListener('click', e => {
  const b = e.target.closest('button');
  if (!b) return;
  if (b.dataset.tool) { S.tool = b.dataset.tool; S.laneStart = null; renderToolbar(); renderMap(); }
  if (b.dataset.act === 'undo') undo();
  if (b.dataset.act === 'redo') redo();
});
$('#palette').addEventListener('click', e => {
  const b = e.target.closest('[data-pinicon]');
  if (b) { S.pinIcon = b.dataset.pinicon; renderToolbar(); }
  const pb = e.target.closest('[data-paint]');
  if (pb) { S.paintFaction = pb.dataset.paint; renderToolbar(); }
  const bb = e.target.closest('[data-brush]');
  if (bb) { S.brush = bb.dataset.brush === 'fill' ? 'fill' : Number(bb.dataset.brush); renderToolbar(); }
});
$('#palette').addEventListener('change', e => {
  if (e.target.id === 'pin-faction') S.pinFaction = e.target.value;
  if (e.target.id === 'pin-hazard') S.pinHazard = e.target.value;
});
$('#crumbs').addEventListener('click', e => {
  if (e.target.closest('[data-go="sector"]')) goSector();
  if (e.target.closest('[data-go="system"]')) goSystem(S.systemId);
});
$('#campaign').addEventListener('change', e => openCampaign(e.target.value));
$('#btn-edit').addEventListener('click', () => (S.edit ? exitEdit() : enterEdit()));
$('#btn-save').addEventListener('click', () => save());
$('#btn-discard').addEventListener('click', discardChanges);
$('#btn-menu').addEventListener('click', menuDialog);
// Keyboard: Enter or Space on a focused map item selects it; pressed again on a selected system or planet, it opens it.
function keyActivate(el) {
  const { kind, id } = el.dataset;
  const selected = S.sel?.kind === kind && S.sel.id === id;
  if (kind === 'system' && S.level === 'sector' && selected) return goSystem(id);
  if (kind === 'planet' && S.level === 'system' && selected) return goPlanet(S.systemId, id);
  select({ kind, id, sys: S.systemId });
  requestAnimationFrame(() => svg.querySelector(`[data-kind="${kind}"][data-id="${CSS.escape(id)}"]`)?.focus());
}
svg.addEventListener('keydown', e => {
  const el = e.target.closest?.('[data-kind]');
  if (el && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); keyActivate(el); }
});
// Tabs follow the usual tab-list keys: arrows move between them.
document.querySelector('.tabs').addEventListener('keydown', e => {
  if (!['ArrowLeft', 'ArrowRight', 'Home', 'End'].includes(e.key)) return;
  const tabs = [...document.querySelectorAll('.tabs [data-tab]')].filter(b => b.offsetParent);
  let i = tabs.findIndex(b => b.dataset.tab === S.tab);
  i = e.key === 'Home' ? 0 : e.key === 'End' ? tabs.length - 1 : (i + (e.key === 'ArrowRight' ? 1 : -1) + tabs.length) % tabs.length;
  e.preventDefault(); S.tab = tabs[i].dataset.tab; renderPanel(); tabs[i].focus();
});
document.querySelector('.tabs').addEventListener('click', e => {
  const b = e.target.closest('[data-tab]');
  if (b) { S.tab = b.dataset.tab; if (document.body.dataset.sheet === 'peek') setSheet('half'); renderPanel(); }
});
let swipe = null;
for (const el of [$('#sheet-handle'), document.querySelector('.tabs')]) {
  el.addEventListener('pointerdown', e => { swipe = { y: e.clientY }; });
  el.addEventListener('pointerup', e => {
    if (!swipe) return;
    const dy = e.clientY - swipe.y; swipe = null;
    if (Math.abs(dy) < 30) return;
    const order = ['peek', 'half', 'full'];
    const i = order.indexOf(document.body.dataset.sheet || 'peek');
    setSheet(order[clamp(i + (dy < 0 ? 1 : -1), 0, 2)]);
    e.preventDefault();
  });
}
$('#sheet-handle').addEventListener('click', () => {
  const order = ['peek', 'half', 'full'];
  const cur = document.body.dataset.sheet || 'peek';
  setSheet(order[(order.indexOf(cur) + 1) % order.length]);
});
const safeDecode = v => { try { return decodeURIComponent(v); } catch { return ''; } };
window.addEventListener('hashchange', () => {
  const [hs, hp] = safeDecode(location.hash.slice(1)).split('/');
  if (hs && hp && sys(hs)?.planets.some(p => p.id === hp)) goPlanet(hs, hp);
  else if (hs && sys(hs)) goSystem(hs);
  else if (!hs && S.level !== 'sector') goSector();
});
window.addEventListener('popstate', () => {
  let c = new URLSearchParams(location.search).get('c');
  // Back to an address with no campaign in it: that's the campaign the site opens by default.
  if (!c && S.slug) { const saved = JSON.parse(S.baseIndex || '[]'); c = (saved.find(x => x.status !== 'archived') || saved[0])?.slug || null; }
  if (c && c !== S.slug && S.index.some(x => x.slug === c)) openCampaign(c, { replace: true, fromHistory: true });
  else if (c !== S.slug && S.slug) { const u = new URL(location.href); u.searchParams.set('c', S.slug); history.replaceState(null, '', u); }
});

$('#import-file').addEventListener('change', async e => {
  const f = e.target.files[0];
  e.target.value = '';
  if (!f) return;
  try {
    const raw = JSON.parse(await f.text());
    const looksLikeCampaign = isObj(raw) && !raw.warmapsJournal && (Array.isArray(raw.systems) || Array.isArray(raw.factions));
    if (!looksLikeCampaign) { toast('That file is not a valid campaign backup (use Menu → Download backup to make one). Nothing was changed.'); return; }
    if (!confirm(`Replace the current map with the backup "${cleanText(raw.meta?.name) || 'Untitled'}" (${raw.systems?.length || 0} systems)? You can still Undo or Cancel changes before saving.`)) return;
    const data = normalize(raw);
    mutate('Restore campaign from backup', () => { data.log = [...(D().log || [])]; S.data = data; addLog(S.data, 'Campaign restored from a backup file'); });
    S.level = 'sector'; S.systemId = null; S.sel = null;
    render(); fit();
    toast('Restored. Press Save to publish it.');
  } catch { toast('That file is not a valid campaign backup.'); }
});

function setJ(path, value) {
  if (path === 'myFaction') { journal.myFaction = value; saveJournal(); return; }
  if (path === 'profileFaction') { J().myFaction = value; saveJournal(); return; }
  const parts = path.split('.');
  let o = J();
  for (let i = 0; i < parts.length - 1; i++) o = o[parts[i]];
  o[parts[parts.length - 1]] = value;
  saveJournal();
}
const jval = el => (el.dataset.jtype === 'number' ? Number(el.value) : el.dataset.jtype === 'bool' ? el.checked : el.value);
const panel = $('#panel');
const onPanels = (ev, fn) => [panel, $('#story-panel')].forEach(el => el.addEventListener(ev, fn));
onPanels('input', e => {
  const el = e.target;
  if (el.dataset.jpath && (el.tagName === 'TEXTAREA' || el.type === 'text' || el.type === 'number' || (el.tagName === 'INPUT' && !el.type))) setJ(el.dataset.jpath, jval(el));
  if (el.dataset.jpath && el.type === 'range') { setJ(el.dataset.jpath, jval(el)); el.parentElement.firstChild.textContent = `${el.value}%`; }
});
onPanels('change', e => {
  const el = e.target;
  if (el.dataset.jpath) {
    setJ(el.dataset.jpath, jval(el));
    if (el.tagName === 'SELECT' || el.type === 'checkbox') { renderPanel(); if (el.dataset.jpath.startsWith('worlds')) renderMap(); }
    return;
  }
  if (el.id === 'j-world') {
    if (el.value) { J().worlds.push({ planet: el.value, state: '', note: '' }); saveJournal(); renderPanel(); renderMap(); }
    return;
  }
  if (el.id === 'bfilter') { S.battleFilter = el.checked; renderPanel(); return; }
  if (el.id === 'race-pick') { if (el.value) addFaction(el.value === 'custom' ? '' : el.value); return; }
  if (el.form?.id === 'battle-form') {
    if (el.name === 'ground') S.battleDraft.groundSet = true;
    if (['system', 'planet', 'attacker', 'defender', 'winner', 'ground', 'paintAfter', 'points'].includes(el.name)) {
      const prevSystem = S.battleDraft.system, prevPlanet = S.battleDraft.planet;
      readBattleForm(el.form);
      const b = S.battleDraft;
      if (!b.groundSet) b.transfer = !isRaider(b.attacker); // until the GM picks, raiders leave the map as it was
      if (el.name === 'system' && b.system !== prevSystem) b.planet = '';
      if ((el.name === 'system' || el.name === 'planet') && (b.system !== prevSystem || b.planet !== prevPlanet)) {
        const s = sys(b.system), p = s?.planets.find(x => x.id === b.planet);
        const owner = (p ? p.controller : s?.controller) || '';
        if (owner) {
          b.defender = owner;
          if (b.attacker === owner) b.attacker = D().factions.find(f => f.id !== owner)?.id || '';
        }
      }
      renderPanel();
      $(`#battle-form [name="${el.name}"]`)?.focus();
    }
    return;
  }
  if (!el.dataset.bind) return;
  const t = el.dataset.target, key = el.dataset.bind;
  if (key === 'mapSize') {
    const pl = targetObj(D(), t);
    if (pl?.territory && Object.keys(pl.territory).length && !confirm('Changing the map size clears the territory painted on this planet. Continue?')) { renderPanel(); return; }
    mutate(`Resize ${pl.name} map`, d => { const o = targetObj(d, t); o.mapSize = el.value; delete o.territory; });
    S.sel = null; fit(); return;
  }
  const val = el.dataset.type === 'number' ? Number(el.value) : el.value;
  const structural = key === 'controller' || key === 'color';
  const pre = S.liveSnap; S.liveSnap = null;
  mutate(`Edit ${objName(t)}`, d => {
    const o = targetObj(d, t);
    if (!o) return;
    if (key === 'controller' && (o.controller || '') !== val) addLog(d, `${o.name}: ${fName(o.controller)} → ${fName(val)} (changed by hand, not by a battle)`);
    if (key === 'hazard') {
      const defaults = Object.values(HAZARDS).map(h => h.label);
      if (!o.label || defaults.includes(o.label)) o.label = HAZARDS[val].label;
    }
    o[key] = val;
    // A capital's army decides its unique layout; "Not a capital" clears both.
    if (key === 'seat') { if (val) o.capital = true; else { delete o.capital; delete o.seat; } }
  }, { pre, panel: structural || key === 'hazard' || key === 'icon' || key === 'mapSize' || key === 'type' || key === 'seat' });
  if (key === 'mapSize') { S.sel = null; fit(); }
  if (key === 'type' && S.level === 'planet' && !hasGround(curPlanet())) goSystem(S.systemId);
});
onPanels('input', e => {
  const el = e.target;
  if (el.type === 'range' || el.type === 'color') {
    const o = targetObj(D(), el.dataset.target);
    if (o) {
      S.liveSnap ||= JSON.stringify(D()); // the state before dragging, so Undo can go back to it
      o[el.dataset.bind] = el.dataset.type === 'number' ? Number(el.value) : el.value; renderMap();
    }
  }
});
onPanels('submit', e => {
  if (e.target.id === 'battle-form') { e.preventDefault(); saveBattle(e.target); }
});
onPanels('click', e => {
  const a = e.target.closest('[data-goto]');
  if (a) { e.preventDefault(); goTo(a.dataset.goto, a.dataset.planet); return; }
  const pinLink = e.target.closest('[data-pin]');
  if (pinLink) { e.preventDefault(); const p = D().pins.find(x => x.id === pinLink.dataset.pin); if (p) goToPin(p); return; }
  const b = e.target.closest('button');
  if (!b) return;
  if (b.dataset.retry !== undefined) { location.reload(); return; }
  if (b.dataset.jadd) {
    const blank = { objectives: { text: '', state: '' }, rivals: { faction: '', heat: '', note: '' }, hooks: { text: '', done: false } }[b.dataset.jadd];
    J()[b.dataset.jadd].push(blank); saveJournal(); renderPanel();
    const n = J()[b.dataset.jadd].length - 1, scope = S.storyOpen ? $('#story-panel') : panel;
    const fresh = [...scope.querySelectorAll(`[data-jpath^="${b.dataset.jadd}.${n}."]`)];
    (fresh.find(x => /TEXTAREA|INPUT/.test(x.tagName) && x.type !== 'checkbox') || fresh[0])?.focus();
    return;
  }
  if (b.dataset.jdel) {
    const [sec, i] = b.dataset.jdel.split('.');
    J()[sec].splice(Number(i), 1); saveJournal(); renderPanel(); if (sec === 'worlds') renderMap();
    return;
  }
  if (b.dataset.jcount) {
    const c = (STORY[themeId()] || STORY.original).counters.find(x => x.id === b.dataset.jcount);
    const v = (J().counters[c.id] ?? (c.faith ? 0 : c.min)) + Number(b.dataset.delta);
    J().counters[c.id] = clamp(v, c.min, c.max); saveJournal(); renderPanel();
    return;
  }
  if (b.dataset.jnews) {
    const n = journalNews().find(x => x.b.id === b.dataset.jnews);
    if (n && b.dataset.apply) n.actions.forEach(a => a.run());
    J().seen.push(b.dataset.jnews);
    saveJournal(); renderPanel();
    if (!STORY_VIEW) renderMap();
    return;
  }
  if (b.dataset.jheld !== undefined) {
    const have = trackedPlanets();
    allPlanets().filter(x => x.p.controller === myFaction() && !have.has(x.key)).forEach(x => J().worlds.push({ planet: x.key, state: '', note: '' }));
    saveJournal(); renderPanel(); renderMap();
    return;
  }
  if (b.dataset.jexport !== undefined) {
    const blob = new Blob([JSON.stringify({ warmapsJournal: 1, campaign: S.slug, journal }, null, 2)], { type: 'application/json' });
    const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = `${S.slug}-journal.json`; a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 1000);
    return;
  }
  if (b.dataset.jimport !== undefined) {
    const inp = document.createElement('input'); inp.type = 'file'; inp.accept = '.json,application/json';
    inp.onchange = async () => {
      try {
        let data;
        try { data = JSON.parse(await inp.files[0].text()); } catch { data = null; }
        if (!isObj(data) || !data.warmapsJournal || !isObj(data.journal)) { toast('That file is not a Warmaps journal. Nothing was changed.'); return; }
        const next = cleanJournal(data.journal);
        const from = cleanId(data.campaign);
        if (from && from !== S.slug && !confirm(`This journal was written for the campaign "${from}", not "${S.slug}". Load it into this campaign anyway?`)) return;
        if (Object.keys(journal.profiles).length && !confirm('Replace the journal on this device with the one from the file?')) return;
        journal = next; saveJournal(); renderPanel(); renderMap();
        toast('Journal loaded.');
      } catch (err) { console.warn(err); toast('That journal file could not be loaded. Nothing was changed.'); }
    };
    inp.click();
    return;
  }
  if (b.dataset.fulllog !== undefined) {
    const dlg = $('#dlg');
    dlg.innerHTML = `<form method="dialog"><h2>All changes</h2><ul class="changelog">${[...D().log].reverse().map(e => `<li><span>${esc(e.text)}</span><span class="muted small">${esc((e.at || '').slice(0, 16).replace('T', ' '))}${e.by ? ` · ${esc(e.by)}` : ''}</span></li>`).join('')}</ul><div class="row"><button value="close">Close</button></div></form>`;
    dlg.showModal(); return;
  }
  if (b.dataset.open) goSystem(b.dataset.open);
  else if (b.dataset.openplanet) goPlanet(b.dataset.sys, b.dataset.openplanet);

  else if (b.dataset.del) deleteItem(b.dataset.del, b.dataset.id);
  else if (b.dataset.newbattle !== undefined) newBattle(b.dataset.newbattle, b.dataset.planet || '');
  else if (b.dataset.battleCancel !== undefined) { S.battleDraft = null; renderPanel(); }
  else if (b.dataset.battleEdit) {
    const bt = D().battles.find(x => x.id === b.dataset.battleEdit);
    S.battleDraft = { ...bt, transfer: false, groundSet: true };
    S.tab = 'battles'; renderPanel();
  } else if (b.dataset.battleDel) {
    if (confirm('Delete this battle? Control changes it made stay as they are. The deletion is noted in Recent changes.')) mutate('Delete battle', d => {
      const gone = d.battles.find(x => x.id === b.dataset.battleDel);
      if (gone) addLog(d, `Battle "${gone.title}" deleted (${fName(gone.attacker)} vs ${fName(gone.defender)}, ${gone.winner === 'draw' ? 'draw' : `${fName(gone[gone.winner])} won`})`);
      d.battles = d.battles.filter(x => x.id !== b.dataset.battleDel);
    });
  }
});

document.addEventListener('focusin', e => { const t = e.target; if (t?.matches?.('input, textarea')) t.dataset.orig = t.value; });
document.addEventListener('keydown', e => {
  const ae = document.activeElement;
  const typing = /^(INPUT|TEXTAREA|SELECT)$/.test(ae?.tagName);
  const textEntry = typing && (ae.tagName === 'TEXTAREA' || (ae.tagName === 'INPUT' && /^(text|search|number|date|)$/.test(ae.type)));
  if (e.key === 'Escape' && S.storyOpen && !$('#dlg').open && (!typing || $('#story-drawer').contains(ae))) { toggleStory(false); $('#btn-story').focus(); return; }
  const k = e.key.toLowerCase();
  // Ctrl+S works from any field: the field's edit is committed first. Text fields keep their own Ctrl+Z/Y.
  if (S.edit && typing && !$('#dlg').open && (e.ctrlKey || e.metaKey)) {
    if (k === 's') { e.preventDefault(); ae.blur(); save(); return; }
    // In a text field the browser's own text undo wins, unless nothing was typed there yet.
    const untouched = !textEntry || ae.value === ae.dataset.orig;
    if (untouched && (k === 'z' || k === 'y')) { e.preventDefault(); ae.blur(); (k === 'y' || e.shiftKey) ? redo() : undo(); return; }
  }
  // Escape leaves a side-panel field, so the map shortcuts work again.
  if (S.edit && typing && k === 'escape' && !$('#dlg').open && $('#panel').contains(ae)) { ae.blur(); return; }
  if (!S.edit && !typing && !$('#dlg').open && k === 'escape' && !S.storyOpen) {
    if (S.level === 'planet') goSystem(S.systemId); else if (S.level === 'system') goSector(); else if (S.sel) select(null);
    return;
  }
  if (!S.edit || typing || $('#dlg').open) return;
  if ((e.ctrlKey || e.metaKey) && k === 'z') { e.preventDefault(); e.shiftKey ? redo() : undo(); return; }
  if ((e.ctrlKey || e.metaKey) && k === 'y') { e.preventDefault(); redo(); return; }
  if ((e.ctrlKey || e.metaKey) && k === 's') { e.preventDefault(); save(); return; }
  if (k === 'escape') { S.laneStart = null; S.tool = 'select'; select(null); renderToolbar(); return; }
  if ((k === 'delete' || k === 'backspace') && S.sel) { deleteItem(S.sel.kind, S.sel.id); return; }
  const tool = TOOLS.find(t => t.key === k && t.levels.includes(S.level));
  if (tool && !e.ctrlKey && !e.metaKey) { S.tool = tool.id; S.laneStart = null; renderToolbar(); renderMap(); }
});

window.addEventListener('beforeunload', e => { if (S.dirty) { e.preventDefault(); e.returnValue = ''; } });
window.addEventListener('resize', applyVB);

/* ---------- army profiles ---------- */
function ourFactions() {
  const test = PROFILE_RACE[themeId()];
  return test ? new Set(D().factions.filter(test).map(f => f.id)) : new Set();
}
// Portal pins that get our army's gate animation: a faction tag decides on its own; untagged gates are ours when on our ground.
function ourGates(pins, ours, inArea) {
  return pins.filter(p => p.icon === 'portal' && (p.faction ? ours.has(p.faction) : inArea(p))).map(p => ({ x: p.x, y: p.y, id: p.id }));
}
function flair(level, worlds, gates, box, scale = 1, extra = {}) {
  if (!MOTION || !PROFILE_RACE[themeId()]) return '';
  const T = theme().chart;
  return flairSVG({ theme: themeId(), accent: T.accent, accent2: T.sunRays, level, worlds, gates, box, scale, ...extra });
}
function applyTheme(id, { announce = false } = {}) {
  setTheme(id);
  document.body.dataset.theme = themeId();
  store.set('warmaps.theme', themeId());
  const t = $('#theme');
  t.innerHTML = themeIds.map(k => `<option value="${k}" ${k === themeId() ? 'selected' : ''} title="${esc(THEMES[k].tip)}">${esc(THEMES[k].name)}</option>`).join('');
  t.title = `Your army: ${THEMES[themeId()].tip}. Changes the look and your Story journal, only for you.`;
  if (D()) render();
  if (announce) toast(`Army set to ${THEMES[themeId()].name}. This changes only your view; the campaign is the same for everyone.`);
}
$('#btn-story').addEventListener('click', () => toggleStory());
$('#drawer-close').addEventListener('click', () => toggleStory(false));
$('#drawer-pop').addEventListener('click', () => { toggleStory(false); openStory(); });
$('#theme').addEventListener('change', e => applyTheme(e.target.value, { announce: true }));
applyTheme(store.get('warmaps.theme') || 'original');

/* ---------- start ---------- */
(async function init() {
  setSheet('peek');
  try { await loadIndex(); } catch (e) { console.error(e); }
  const slug = pickSlug();
  if (!slug) {
    S.data = normalize({ meta: { name: loc.external ? `${loc.owner}'s campaigns` : 'Warmaps' } });
    S.base = JSON.stringify(S.data);
    render(); fit();
    if (!S.loadError) $('#panel').innerHTML = '<h2>No campaigns yet</h2><p class="muted">Log in, then start your first campaign.</p>';
    else toast(S.loadError);
    return;
  }
  await loadCampaign(slug);
  if (S.loadError) toast(S.loadError);
  else if (S.loginExpired) toast('Your GitHub login has expired, so you are viewing as a visitor. Log in again to edit.');
  const hash = safeDecode(location.hash.slice(1));
  const [hs, hp] = hash.split('/');
  if (hs && sys(hs)) {
    S.level = 'system'; S.systemId = hs;
    const hpl = hp && sys(hs).planets.find(p => p.id === hp);
    if (hpl && hasGround(hpl)) { S.level = 'planet'; S.planetId = hp; }
    else if (hpl) S.sel = { kind: 'planet', id: hp, sys: hs }; // gas giant: show it selected in its system
  }
  render();
  if (STORY_VIEW) { chan?.postMessage({ type: 'hello', key: journalKey() }); return; }
  fit();
})();
