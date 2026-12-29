// Campaign data rules: cleaning loaded files, repairing references, who holds what, totals, planet maps.
import { ICONS } from './icons.js';
import { raceById } from './races.js';
import { MAP_SIZES, SEATS, generatePlanet } from './planetgen.js';
import { HAZARDS, DEFAULT_RADIUS } from './hazards.js';
import { cleanEra } from './era.js';
import { clamp, cleanColor, cleanId, cleanNum, cleanText, isObj, oneOf, uid } from './util.js';
import { claimable, COORD_MAX, DATA_VERSION, fighters, losersOf, mapSizeOf, NEUTRAL, PLANET_TYPES, planetScope, SIDES, STAR_COLORS, systemOwnerFrom, winnerOf } from './rules.js';
import { addLog, D, faction } from './state.js';

/* Campaign files can come from anyone's repository (?repo=) or a backup file, so every value that
   ends up inside the page's markup is forced into a safe shape here, before anything draws it.
   Ids become plain words, colours must be hex, kinds must be ones the map knows, numbers must be numbers. */
function sanitize(d) {
  d.meta = isObj(d.meta) ? d.meta : {};
  d.meta.name = cleanText(d.meta.name) || 'Untitled campaign';
  d.meta.subtitle = cleanText(d.meta.subtitle);
  // The campaign's end on the timeline, once the GM calls it.
  if (isObj(d.meta.ended)) d.meta.ended = { era: cleanEra(d.meta.ended.era), title: plain(d.meta.ended.title), notes: plain(d.meta.ended.notes) };
  else delete d.meta.ended;
  // The campaign's start on the timeline, once the GM gives it a date, a title or flavour text.
  if (isObj(d.meta.start)) d.meta.start = { era: cleanEra(d.meta.start.era), title: plain(d.meta.start.title), lore: plain(d.meta.start.lore) };
  else delete d.meta.start;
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
      if ('seat' in p) { if (Object.keys(SEATS).includes(p.seat) && q.type !== 'gas') { q.seat = p.seat; q.capital = true; } else delete q.seat; }
      // Painted ground and fallen cities: "q,r" hex keys mapped to faction ids.
      for (const k of ['territory', 'fallen']) {
        if (isObj(p[k])) q[k] = Object.fromEntries(Object.entries(p[k]).filter(([h, v]) => /^-?\d{1,4},-?\d{1,4}$/.test(h) && cleanId(v)).map(([h, v]) => [h, cleanId(v)]));
        else delete q[k];
      }
      return q;
    }),
  }));
  d.lanes = (Array.isArray(d.lanes) ? d.lanes : []).filter(l => Array.isArray(l) && l.length === 2).map(l => l.map(cleanId)).filter(l => l[0] && l[1]);
  d.pins = list('pins').map(p => {
    const q = { ...p, id: cleanId(p.id) || uid('pin'), scope: String(p.scope ?? '').startsWith('planet:') ? planetScope(cleanId(String(p.scope).slice(7))) : cleanId(p.scope) || 'sector', faction: cleanId(p.faction), label: cleanText(p.label), notes: cleanText(p.notes),
      icon: oneOf(p.icon, Object.keys(ICONS), 'note'), x: clamp(cleanNum(p.x, 0), -COORD_MAX, COORD_MAX), y: clamp(cleanNum(p.y, 0), -COORD_MAX, COORD_MAX) };
    if ('planet' in p) q.planet = cleanId(p.planet);
    if (p.timeline === true) q.timeline = true; else delete q.timeline;
    if (p.era != null) { q.era = cleanEra(p.era); if (!q.era) delete q.era; }
    if (p.lore != null) { q.lore = plain(p.lore); if (!q.lore) delete q.lore; }
    if (p.hazard != null && !(p.hazard in HAZARDS)) delete q.hazard;
    if (p.radius != null) q.radius = clamp(cleanNum(p.radius, 0) || DEFAULT_RADIUS[q.scope === 'sector' ? 'sector' : 'system'], 20, 1500);
    return q;
  });
  d.battles = list('battles').map(b => {
    const q = { ...b, id: cleanId(b.id) || uid('bt'), title: cleanText(b.title), date: /^\d{4}-\d{2}-\d{2}$/.test(b.date) ? b.date : '',
      system: cleanId(b.system), planet: cleanId(b.planet), attacker: cleanId(b.attacker), defender: cleanId(b.defender),
      winner: oneOf(b.winner, [...SIDES, 'draw', ''], ''), players: cleanText(b.players), notes: cleanText(b.notes),
      recordedBy: cleanText(b.recordedBy), editedBy: cleanText(b.editedBy) };
    // The third army is optional, and never one of the other two.
    q.third = cleanId(b.third);
    if (!q.third || q.third === q.attacker || q.third === q.defender) {
      if (q.winner === 'third') q.winner = !q.third ? '' : q.third === q.attacker ? 'attacker' : 'defender';
      delete q.third;
    }
    if (b.points != null) q.points = cleanNum(b.points, 1000);
    if (b.era != null) { q.era = cleanEra(b.era); if (!q.era) delete q.era; }
    if (b.lore != null) { q.lore = plain(b.lore); if (!q.lore) delete q.lore; }
    // Timeline: absent = shown if won, 'show' = always, 'hide' = never.
    if (b.timeline === 'show' || b.timeline === 'hide') q.timeline = b.timeline; else delete q.timeline;
    if (b.size != null) q.size = oneOf(b.size, ['skirmish', 'battle', 'decisive'], 'battle');
    if (isObj(b.change)) q.change = { kind: oneOf(b.change.kind, ['planet', 'system'], 'system'), id: cleanId(b.change.id), name: cleanText(b.change.name), from: cleanId(b.change.from), to: cleanId(b.change.to) }; else delete q.change;
    return q;
  });
  d.log = list('log').map(e => Object.fromEntries(Object.entries(e).map(([k, v]) => [k, cleanText(v)])));
  d.gone = isObj(d.gone) ? Object.fromEntries(Object.entries(d.gone).map(([k, v]) => [cleanId(k), cleanText(v)]).filter(([k]) => k)) : {};
  return d;
}

// Hand-edited or imported files can repeat ids; every id must be unique or edits hit the wrong item.
function dedupe(list, prefix, { drop = false, seen = new Set() } = {}) {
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
  const plSeen = new Set(); // planet ids must be unique across all systems, not just within one
  for (const s of d.systems) s.planets = dedupe(s.planets, 'pl', { seen: plSeen });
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
      const n = MAP_SIZES[mapSizeOf(p)] || 64;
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

// Any campaign file, however old or damaged, in the shape the app expects.

// Timeline text: only real text is kept (an object or list in a hand-edited file would show as "[object Object]").
const plain = v => (typeof v === 'string' || typeof v === 'number' ? cleanText(v) : '');

export function normalize(d) {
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

// Settle who holds each system from its planets (and clear owners of worlds nobody can hold).
// logIt notes each change in the change log.
export function syncOwnership(d, logIt = false) {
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

// How many planets each faction holds in a system: { factionId: count }.
export function holders(s) {
  const counts = {};
  s.planets.forEach(p => { if (faction(p.controller)) counts[p.controller] = (counts[p.controller] || 0) + 1; });
  return counts;
}

// Pass the holders when you already have them, to skip counting again.
export function isContested(s, held = holders(s)) {
  const h = Object.keys(held);
  if (h.length > 1) return true;
  return !!(faction(s.controller) && h.length === 1 && h[0] !== s.controller);
}

// Per faction: systems and planets held, battles won, lost and drawn.
export function stats() {
  const d = D();
  const st = Object.fromEntries(d.factions.map(f => [f.id, { systems: 0, planets: 0, wins: 0, losses: 0, draws: 0 }]));
  d.systems.forEach(s => {
    if (st[s.controller]) st[s.controller].systems++;
    s.planets.forEach(p => { if (st[p.controller]) st[p.controller].planets++; });
  });
  d.battles.forEach(b => {
    if (!b.winner) return;
    if (b.winner === 'draw') { fighters(b).forEach(f => st[f] && st[f].draws++); return; }
    const w = winnerOf(b);
    if (st[w]) st[w].wins++;
    losersOf(b).forEach(f => st[f] && st[f].losses++);
  });
  return st;
}

// A planet's surface is generated from its details; the latest 30 are kept so redraws don't regenerate them.
const mapCache = new Map();

export function planetMap(p) {
  const key = [p.id, p.type, p.orbit, mapSizeOf(p), p.mapSeed || 0, p.capital ? 'cap' : '', p.seat || ''].join('|');
  if (!mapCache.has(key)) { if (mapCache.size > 30) mapCache.clear(); mapCache.set(key, generatePlanet({ ...p, mapSize: mapSizeOf(p) })); }
  return mapCache.get(key);
}
