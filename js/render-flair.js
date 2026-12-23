// Works out where each army's animations go (worlds, gates, supply lines, fronts) for the flair layer.
import { theme, themeId } from './themes.js';
import { flairSVG, PROFILE_RACE } from './flair.js';
import { hexAt, hexCenter, neighbours } from './planetgen.js';
import { clamp, hexKey, MOTION } from './util.js';
import { planetXY } from './rules.js';
import { D, faction, S, sys } from './state.js';
import { J, trackedPlanets } from './journal.js';
import { barNow, myFaction, storyTheme } from './render-story.js';

// The factions of the army this browser plays.
function ourFactions() {
  const test = PROFILE_RACE[themeId()];
  return test ? new Set(D().factions.filter(test).map(f => f.id)) : new Set();
}

// Portal pins that get our army's gate animation: a faction tag decides on its own; untagged gates are ours when on our ground.
function ourGates(pins, ours, inArea) {
  return pins.filter(p => p.icon === 'portal' && (p.faction ? ours.has(p.faction) : inArea(p))).map(p => ({ x: p.x, y: p.y, id: p.id }));
}

// What the Story journal says, for the map effects: household, the army's bar, and each tracked world's choice and state.
function armyStory() {
  if (!MOTION || !PROFILE_RACE[themeId()]) return null;
  const j = J(), T = storyTheme(), told = new Map();
  for (const w of j.worlds) if (w.planet) told.set(w.planet, { pledge: w.pledge || '', state: w.state || T.worlds.states[0], warped: w.state === 'Given to the warp' });
  const house = T.allegiance.keys[Math.max(0, T.allegiance.options.indexOf(j.allegiance))];
  return { extra: { house, bar: barNow() }, told, my: myFaction() };
}
// Battles our army lost, newest first: each leaves its mark where it was fought.
const felled = my => D().battles.filter(b => my && b.winner && b.winner !== 'draw' && b[b.winner] !== my && (b.attacker === my || b.defender === my)).reverse();
// A system shows the planet whose story has gone furthest: the latest state on the army's list, then the first one with a choice.
function leadOf(list) {
  const order = storyTheme().worlds.states, rank = x => order.indexOf(x.state) + (x.pledge ? 0.5 : 0);
  return list.reduce((a, x) => (!a || rank(x) > rank(a) ? x : a), null);
}

// The animated layer for the army's theme (nothing when motion is reduced or the army has none).
function flair(level, worlds, gates, box, scale = 1, extra = {}) {
  if (!MOTION || !PROFILE_RACE[themeId()]) return '';
  const T = theme().chart;
  return flairSVG({ theme: themeId(), accent: T.accent, accent2: T.sunRays, level, worlds, gates, box, scale, ...extra });
}

// The army's animations on the sector map: its worlds, gates, convoys between held systems and target locks.
export function sectorFlair(pins, box, sc) {
  const d = D();
  const ours = ourFactions();
  const tracked = trackedPlanets();
  const worlds = d.systems.filter(s => ours.has(s.controller) || s.planets.some(p => ours.has(p.controller) || tracked.has(`${s.id}/${p.id}`))).map(s => ({ x: s.x, y: s.y, id: s.id }));
  const story = armyStory(), wrecks = [];
  if (story) {
    for (const w of worlds) {
      const s = sys(w.id);
      w.held = ours.has(s.controller) || s.planets.some(p => ours.has(p.controller));
      Object.assign(w, leadOf(s.planets.map(p => story.told.get(`${w.id}/${p.id}`)).filter(Boolean)));
    }
    for (const id of new Set(felled(story.my).map(b => b.system))) { const s = sys(id); if (s) wrecks.push({ x: s.x - 58 * sc, y: s.y + 26 * sc }); }
  }
  // Gates are ours only inside our territory rings (same 120 radius as drawn) and not tagged to another faction.
  const inOurs = p => d.systems.some(s => ours.has(s.controller) && Math.hypot(s.x - p.x, s.y - p.y) <= 120);
  const gates = ourGates(pins, ours, inOurs);
  // Imperium: shuttles on lanes between held worlds, targeting locks on enemy worlds next door.
  // Chaos Knights: hunting chains along the lanes from their worlds to that same prey.
  const mine = s => ours.has(s.controller) || s.planets.some(p => ours.has(p.controller));
  const enemy = s => (faction(s.controller) && !ours.has(s.controller)) || s.planets.some(p => faction(p.controller) && !ours.has(p.controller));
  // Convoys only run between worlds still fully in our hands: one enemy-held planet at either end cuts the route.
  const supplied = s => ours.has(s.controller) && !enemy(s);
  const lanes = [], hunts = [], targets = new Map();
  for (const [a, b2] of d.lanes) {
    const A = sys(a), B = sys(b2);
    if (!A || !B) continue;
    if (supplied(A) && supplied(B)) lanes.push([A.x, A.y, B.x, B.y]);
    if (mine(A) && enemy(B) && !mine(B)) { targets.set(B.id, { x: B.x, y: B.y }); hunts.push([A.x, A.y, B.x, B.y]); }
    if (mine(B) && enemy(A) && !mine(A)) { targets.set(A.id, { x: A.x, y: A.y }); hunts.push([B.x, B.y, A.x, A.y]); }
  }
  return flair('sector', worlds, gates, box, sc, { lanes, hunts, targets: [...targets.values()], roads: lanes, wrecks, ...story?.extra });
}

// The army's animations on a system map: its worlds, gates and target locks on enemy planets.
export function systemFlair(s, pins, box) {
  const ours = ourFactions();
  const tracked = trackedPlanets();
  const pos = p => { const [x, y] = planetXY(p); return { x, y }; };
  const worlds = s.planets.filter(p => ours.has(p.controller) || tracked.has(`${s.id}/${p.id}`)).map(p => ({ ...pos(p), id: p.id }));
  const story = armyStory(), wrecks = [];
  if (story) {
    for (const w of worlds) Object.assign(w, { held: ours.has(s.planets.find(p => p.id === w.id)?.controller) }, story.told.get(`${s.id}/${w.id}`));
    for (const id of new Set(felled(story.my).filter(b => b.system === s.id).map(b => b.planet))) { const p = s.planets.find(q => q.id === id); if (p) { const c = pos(p); wrecks.push({ x: c.x - 62, y: c.y + 8 }); } }
  }
  const held = s.planets.some(p => ours.has(p.controller));
  const gates = ourGates(pins, ours, () => ours.has(s.controller) || held);
  const targets = held ? s.planets.filter(p => faction(p.controller) && !ours.has(p.controller)).map(pos) : [];
  return flair('system', worlds, gates, box, clamp(S.k, 1, 3), { targets, wrecks, ...story?.extra });
}

// The army's animations on a planet map: its held ground, gates, the front line, weapon fire,
// Imperial supply lines (and severed ones after a city falls), held seats of power,
// troops marching to the front, and the marks the journal and lost battles leave.
export function planetFlair(p, map, pins) {
  const ours = ourFactions(), terr = p.territory || {}, held = ours.has(p.controller);
  const allKeys = map.tiles.map(t => `${t.q},${t.r}`);
  const byKey = new Map(map.tiles.map(t => [`${t.q},${t.r}`, t]));
  const centers = new Map(); // hex centre per key, worked out once
  const at = k => { let c = centers.get(k); if (!c) centers.set(k, c = hexCenter(...hexKey(k))); return c; };
  const gap = (a, b) => Math.hypot(at(a)[0] - at(b)[0], at(a)[1] - at(b)[1]);
  const touches = (k, set) => neighbours(...hexKey(k), map.n).some(([a, b]) => set.has(`${a},${b}`));

  let spots = Object.entries(terr).filter(([, f]) => ours.has(f)).map(([k]) => hexKey(k));
  if (!spots.length && held) spots = map.tiles.filter((t, i) => i % 37 === 5).map(t => [t.q, t.r]);
  const pick = [];
  for (let i = 0; i < Math.min(8, spots.length); i++) pick.push(spots[Math.floor((i * 7919 + 13) % spots.length)]);
  const worlds = pick.map(([q, r], i) => { const [x, y] = hexCenter(q, r); return { x, y, id: `${p.id}-${i}` }; });
  const gates = ourGates(pins, ours, g => {
    const hx = hexAt(g.x, g.y, map.n);
    const holder = hx && terr[`${hx.q},${hx.r}`];
    return holder ? ours.has(holder) : held;
  });
  // Enemy ground: painted enemy hexes, plus unpainted hexes on a planet an enemy holds.
  const enemyHex = k => (terr[k] ? !ours.has(terr[k]) : !!(p.controller && !ours.has(p.controller)));
  // Our ground: on a planet we hold, every hex the enemy hasn't painted; otherwise our painted hexes.
  const painted = Object.keys(terr).filter(k => ours.has(terr[k]));
  const ownList = held ? allKeys.filter(k => !enemyHex(k)) : painted;
  const ownSet = new Set(ownList);
  const mine = held ? ownSet : new Set(spots.map(([q, r]) => `${q},${r}`));
  // Hexes an enemy painted right next to ours: the front line (Imperium target locks, Drukhari raids) and where
  // weapon fire lands (Necron gauss, Imperial lasguns). Unclaimed or implied ground is never a target.
  const fireAt = allKeys.filter(k => terr[k] && !ours.has(terr[k]) && touches(k, mine));
  const front = fireAt.filter(k => !mine.has(k)).map(k => { const [x, y] = at(k); return { x, y }; });
  const frontPick = front.filter((_, i) => i % Math.max(1, Math.floor(front.length / 5)) === 0);

  // Imperium supply lines, at most 3, shaped by Imperial paint (details below).
  // Losing a city is a logistics disaster: its lines show severed, and nothing reroutes to a landing zone.
  const towns = map.tiles.filter(t => ['command', 'city', 'hive', 'manufactorum', 'landing', 'outpost'].includes(t.feature)).map(t => `${t.q},${t.r}`);
  // Farthest-first pick so the lines fan out: each next key is the one farthest from everything picked so far.
  const spread = (keys, from, n) => {
    const out = [];
    while (out.length < n && keys.length > out.length) {
      const pts = [from, ...out];
      let best = null, bestD = -1;
      for (const k of keys) {
        if (out.includes(k)) continue;
        const d = Math.min(...pts.map(x => gap(k, x)));
        if (d > bestD) { best = k; bestD = d; }
      }
      out.push(best);
    }
    return out;
  };
  // Cities and hives this side held and then lost (recorded when the GM painted over them).
  const lost = Object.entries(p.fallen || {}).filter(([k, f]) => ours.has(f) && enemyHex(k)).map(([k]) => k);
  const heldTowns = towns.filter(k => ownSet.has(k));
  const feature = k => byKey.get(k)?.feature;
  let depot = heldTowns.find(k => feature(k) === 'command') || heldTowns.find(k => ['city', 'hive'].includes(feature(k))) || null;
  // Sort keys nearest-first to a point (stable, so ties keep their order).
  const nearest = (keys, [x, y]) => keys.map(k => [k, Math.hypot(at(k)[0] - x, at(k)[1] - y)]).sort((a, b) => a[1] - b[1]).map(([k]) => k);
  const middle = keys => [keys.reduce((a, k) => a + at(k)[0], 0) / keys.length, keys.reduce((a, k) => a + at(k)[1], 0) / keys.length];
  // No city: a landing zone in the middle of our ground, unless we lost a city (then nothing works).
  if (!depot && !lost.length && ownList.length && (painted.length || heldTowns.length)) depot = nearest(ownList, middle(ownList))[0];
  // Lines follow only what the Imperium paints: each painted area (biggest first) gets one line from the nearest
  // Hive Command, city or hive at least 3 hexes away, so enemy paint never redirects them. If the hub sits inside the
  // area, the line pushes out to its far edge. Spare lines keep the quiet pattern: main hub to the other towns.
  const links = [];
  // A world that is wholly ours needs no lines: we hold the planet and no enemy has painted any of it,
  // or we painted every hex. Enemy paint (an attack) brings them back.
  const secure = held ? !Object.values(terr).some(f => !ours.has(f)) : allKeys.every(k => ours.has(terr[k]));
  if (depot && !secure) {
    const hubs = heldTowns.filter(k => ['command', 'city', 'hive'].includes(feature(k)));
    if (!hubs.includes(depot)) hubs.push(depot);
    const paintSet = new Set(painted), zoned = new Set(), zones = [];
    for (const k of paintSet) { // group touching painted hexes into areas
      if (zoned.has(k)) continue;
      const z = [k], todo = [k];
      zoned.add(k);
      while (todo.length) for (const [x, y] of neighbours(...hexKey(todo.pop()), map.n)) { const nk = `${x},${y}`; if (paintSet.has(nk) && !zoned.has(nk)) { zoned.add(nk); z.push(nk); todo.push(nk); } }
      zones.push(z);
    }
    zones.sort((x, y) => y.length - x.length);
    for (const z of zones.slice(0, 3)) {
      const near = h => Math.min(...z.map(k => gap(h, k)));
      const far = hubs.filter(h => near(h) > 50);
      if (far.length) {
        const from = far.sort((x, y) => near(x) - near(y))[0];
        links.push([from, nearest(z, middle(z))[0]]);
      } else {
        const from = hubs.slice().sort((x, y) => near(x) - near(y))[0];
        links.push([from, z.slice().sort((x, y) => gap(from, y) - gap(from, x))[0]]);
      }
    }
    // A landing with one painted area fans out to its edges instead of drawing a single line.
    if (!held && zones.length === 1 && !heldTowns.length) {
      links.length = 0;
      spread(zones[0].filter(k => k !== depot && neighbours(...hexKey(k), map.n).some(([x, y]) => !paintSet.has(`${x},${y}`))), depot, 3).forEach(k => links.push([depot, k]));
    }
    const spare = 3 - links.length;
    if (spare > 0) spread(heldTowns.filter(k => k !== depot && !links.some(l => l.includes(k))), depot, spare).forEach(k => links.push([depot, k]));
  }
  // Severed lines: from each lost city toward the nearest ground we still hold (or, if none, the rest of the lost network).
  const nearestOwn = k => nearest(ownList, at(k)).filter(x => gap(x, k) > 60).slice(0, 6);
  const severed = lost.slice(0, 3).flatMap(k => (ownList.length ? spread(nearestOwn(k), k, 1) : lost.filter(x => x !== k).slice(0, 1)).map(e => [...at(k), ...at(e)])).slice(0, 3);
  const supply = links.filter(([a, b]) => gap(a, b) > 18).map(([a, b]) => [...at(a), ...at(b)]);
  const arcs = fireAt.filter((_, i) => i % Math.max(1, Math.floor(fireAt.length / 4)) === 0).slice(0, 4).map(k => {
    const n = neighbours(...hexKey(k), map.n).find(([a, b]) => mine.has(`${a},${b}`));
    const [x1, y1] = hexCenter(...n), [x2, y2] = at(k); return [x1, y1, x2, y2];
  });
  // Held seats of power glow: searchlights, glyph rings, webway spirals or furnaces, depending on the army.
  const sites = { original: ['command', 'landing', 'gate'], necron: ['powercore', 'tomb'], drukhari: ['kabalspire', 'arena', 'webway'], knights: ['dreadkeep', 'warpforge', 'volcano'] }[themeId()] || [];
  const seats = [...mine].filter(k => sites.includes(feature(k))).map(k => { const [x, y] = at(k); return { x, y }; });
  // Troops on the march, each army in its own way: from behind the lines up to the front, or on patrol when
  // no enemy is near. They only cross ground we hold.
  const marches = [];
  if (mine.size) {
    const onOurs = (a, b) => [0.25, 0.5, 0.75].every(t => { const h = hexAt(a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, map.n); return h && mine.has(`${h.q},${h.r}`); });
    const ends = arcs.length ? arcs.map(a => [a[0], a[1]]) : worlds.slice(0, 3).map(w => [w.x, w.y]);
    for (const end of ends) {
      // The start: the farthest held hex within a few strides that has our ground all the way.
      const from = [...mine].map(at).map(c => [c, Math.hypot(c[0] - end[0], c[1] - end[1])]).filter(([, d]) => d > 28 && d < 95).sort((a, b) => b[1] - a[1]).find(([c]) => onOurs(c, end))?.[0];
      if (from) marches.push([from[0], from[1], end[0], end[1]]);
      if (marches.length === 3) break;
    }
  }
  // Marks of the battles lost on this world, each on a hex picked from its battle, so it never moves.
  const story = armyStory(), wrecks = [];
  if (story) {
    const told = story.told.get(`${S.systemId}/${p.id}`);
    if (told) worlds.forEach(w => Object.assign(w, told));
    // Omens stay off ground the enemy has painted.
    const onOurGround = worlds.filter(w => { const h = hexAt(w.x, w.y, map.n); return h && mine.has(`${h.q},${h.r}`); });
    worlds.splice(0, worlds.length, ...onOurGround);
    const ground = map.tiles.filter(t => !t.feature && !t.obj && !['deep', 'water', 'lake', 'lava', 'sludge'].includes(t.terrain));
    for (const b of felled(story.my).filter(x => x.planet === p.id).slice(0, 3)) {
      let h = 7; for (const c of b.id) h = (h * 31 + c.charCodeAt(0)) >>> 0;
      const t = ground[h % ground.length];
      if (t) { const [x, y] = hexCenter(t.q, t.r); wrecks.push({ x, y }); }
    }
  }
  return flair('planet', worlds, gates, null, 0.6, { supply, severed, front: frontPick, arcs, seats, marches, roads: marches, wrecks, ...story?.extra });
}
