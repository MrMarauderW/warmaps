// Builds a fresh random sector for the "Randomize campaign" menu item.
// Most numbers are drawn from a bell curve, so typical sectors come out typical and extremes are rare.
// Pure function: it takes the factions to use and returns new campaign content.
import { SEATS } from './planetgen.js';
import { HAZARDS } from './hazards.js';

const PLANET_KINDS = {
  inner: [['volcanic', 3], ['desert', 3], ['dead', 2], ['hive', 1]],
  middle: [['temperate', 3], ['hive', 2], ['jungle', 2], ['ocean', 2], ['desert', 1]],
  outer: [['ice', 3], ['gas', 3], ['dead', 2]],
};
const HOME_TYPE = { necrons: 'tomb', imperium: 'hive', drukhari: 'dead', chaosknights: 'volcanic' };
// Armies that travel by gate start with one near home, under their own name for it.
const GATES = { imperium: 'Warp gate', necrons: 'Dolmen gate', drukhari: 'Webway gate', chaosknights: 'Warp breach' };
const STARS = ['#ffd27a', '#ffb36b', '#9ecbff', '#ff8a6b', '#fff1c9'];
const HAZARD_KINDS = Object.keys(HAZARDS);
const SYL = {
  start: ['Ka', 'Vor', 'Tes', 'Mor', 'Ar', 'Zeth', 'Kal', 'Ost', 'Nyx', 'Sar', 'Ul', 'Dra', 'Ves', 'Cor', 'Hel', 'Thar', 'Ix', 'Bal', 'Qor', 'Ser', 'Ny', 'Gal', 'Om', 'Pra'],
  mid: ['an', 'or', 'ex', 'ul', 'i', 'e', 'o', 'ar', 'is', '', '', 'ae', 'en'],
  end: ['rath', 'is', 'on', 'ar', 'eth', 'a', 'ix', 'os', 'ium', 'ara', 'ek', 'um', 'mor', 'ys', 'ant'],
};
const ROMAN = ['I', 'II', 'III', 'IV', 'V', 'VI', 'VII'];

// Campaign length sets how many systems there are and how big each planet's battle map is.
// Map sizes: tiny 8×8 and small 16×16 for ordinary worlds, major 24×24 for every capital.
export const LENGTHS = {
  short: { label: 'Short', tip: '5 to 7 systems', area: 0.6, systems: [6, 0.7, 5, 7], sizes: [['tiny', 3], ['small', 1]], capital: 'major' },
  standard: { label: 'Standard', tip: '8 to 11 systems', area: 0.8, systems: [9.5, 1, 8, 11], sizes: [['tiny', 3], ['small', 2]], capital: 'major' },
  long: { label: 'Long war', tip: '11 to 15 systems', area: 1, systems: [13, 1.1, 11, 15], sizes: [['tiny', 1], ['small', 1]], capital: 'major' },
};
// Planet map sizes the GM can force; "mixed" follows the campaign length's own blend.
export const PLANET_MAPS = {
  mixed: { label: 'Mixed', tip: 'planets 8×8 or 16×16 (more 8×8 in shorter campaigns)' },
  tiny: { label: 'All 8×8', tip: 'every planet 8×8', size: 'tiny' },
  small: { label: 'All 16×16', tip: 'every planet 16×16', size: 'small' },
};
export const CAPITALS = {
  major: { label: '24×24', tip: 'capitals 24×24', size: 'major' },
  same: { label: 'Same as other planets', tip: 'capitals the same size as other planets' },
};
// Sector shape decides where systems may sit, and so how soon borders meet.
// gap: starting space between systems. links: [chance a system gets extra lanes, longest extra lane
// compared with a typical one, which nearest systems to try]. raid: chance a border planet is held by a neighbour.
// Clusters get many cross-routes (borders everywhere); corridors stay a thin chain (one front line).
export const SHAPES = {
  open: { label: 'Open', tip: 'Spread out: room to expand before borders meet', gap: 260, links: [0.35, 1.4, [1]], raid: 0.25 },
  cluster: { label: 'Cluster', tip: 'Packed together: borders touch from the first game', gap: 170, links: [0.9, 2.0, [1, 2]], raid: 0.4 },
  corridor: { label: 'Corridor', tip: 'A long chain of systems: one front line that moves back and forth', gap: 175, links: [0.12, 1.2, [1]], raid: 0.3 },
};
const ODD_SHAPE = { gap: 200, links: SHAPES.open.links, raid: 0.25 }; // an unknown shape: everything in the middle

const gauss = () => { let u = 0, v = 0; while (!u) u = Math.random(); while (!v) v = Math.random(); return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v); };
const bell = (mean, sd, min, max) => Math.max(min, Math.min(max, Math.round(mean + gauss() * sd)));
const pick = list => list[Math.floor(Math.random() * list.length)];
const weighted = pairs => { let r = Math.random() * pairs.reduce((s, p) => s + p[1], 0); for (const [v, w] of pairs) if ((r -= w) <= 0) return v; return pairs[0][0]; };
const dist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);

function nameMaker() {
  const used = new Set();
  return () => {
    for (let i = 0; i < 50; i++) {
      const n = pick(SYL.start) + pick(SYL.mid) + pick(SYL.end);
      if (n.length > 3 && n.length < 11 && !used.has(n)) { used.add(n); return n; }
    }
    return `Sector ${used.size + 1}`;
  };
}

/**
 * @param {Array<{id,name,color,race}>} factions the armies to place, one home each
 * @param {{w:number,h:number}} bounds sector size in map units
 */
export function generateCampaign(factions, bounds = { w: 1600, h: 1000 }, { length = 'short', shape = 'open', maps = 'mixed', capitals = 'major' } = {}) {
  const name = nameMaker();
  const slug = s => s.toLowerCase().replace(/[^a-z0-9]+/g, '-');
  const L = LENGTHS[length] || LENGTHS.short;
  const shapeRules = SHAPES[shape] || ODD_SHAPE;
  const mapSize = () => PLANET_MAPS[maps]?.size || weighted(L.sizes);

  // Star systems, placed according to the sector's shape so none crowd each other.
  // Smaller campaigns use a smaller patch of space, so the map zooms in instead of floating in emptiness.
  const a = L.area || 1;
  bounds = { w: Math.round(bounds.w * a), h: Math.round(bounds.h * a) };
  const count = bell(...L.systems), margin = 130 * Math.max(0.7, a), systems = [];
  const cx = bounds.w / 2, cy = bounds.h / 2;
  const sample = {
    open: () => ({ x: margin + Math.random() * (bounds.w - margin * 2), y: margin + Math.random() * (bounds.h - margin * 2) }),
    cluster: () => { const a = Math.random() * Math.PI * 2, rr = Math.sqrt(Math.random()) * (150 + count * 26); return { x: cx + Math.cos(a) * rr * 1.25, y: cy + Math.sin(a) * rr * 0.85 }; },
    corridor: () => { const x = margin + Math.random() * (bounds.w - margin * 2); return { x, y: cy + Math.sin((x / bounds.w) * Math.PI * 1.6) * 170 * a + (Math.random() - 0.5) * 170 * a }; },
  }[shape] || (() => ({ x: cx, y: cy }));
  const startGap = shapeRules.gap * Math.max(0.75, a);
  for (let minGap = startGap; systems.length < count && minGap > 110; minGap -= 15) {
    for (let tries = 0; tries < 800 && systems.length < count; tries++) {
      const p = sample();
      if (p.x < margin || p.x > bounds.w - margin || p.y < margin || p.y > bounds.h - margin) continue;
      if (systems.every(s => dist(s, p) >= minGap)) systems.push({ x: Math.round(p.x), y: Math.round(p.y) });
    }
  }
  systems.forEach(s => {
    s.name = name(); s.id = `${slug(s.name)}-${Math.random().toString(36).slice(2, 5)}`;
    s.star = pick(STARS); s.controller = ''; s.notes = '';
    const n = bell(3, 1, 1, 6);
    let orbit = 0;
    s.planets = Array.from({ length: n }, (_, i) => {
      orbit += Math.random() < 0.7 ? 1 : 2;
      const zone = orbit <= 2 ? 'inner' : orbit <= 4 ? 'middle' : 'outer';
      const type = weighted(PLANET_KINDS[zone]);
      const own = Math.random() < 0.3;
      return {
        id: `${s.id}-${i + 1}`, name: own ? name() : `${s.name} ${ROMAN[i]}`, type, orbit,
        angle: Math.round(Math.random() * 360 - 180), size: type === 'gas' ? bell(26, 3, 20, 32) : bell(14, 3, 8, 22),
        ...(type === 'gas' ? {} : { mapSize: mapSize() }), controller: '', notes: '',
      };
    });
  });

  // Lanes: a spanning tree so every system is reachable, plus a few short extra routes.
  const lanes = [], key = (a, b) => [a, b].sort().join('|'), have = new Set();
  const addLane = (a, b) => { if (!have.has(key(a.id, b.id))) { have.add(key(a.id, b.id)); lanes.push([a.id, b.id]); } };
  const byId = new Map(systems.map(s => [s.id, s]));
  const inTree = [systems[0]], joined = new Set(inTree);
  while (inTree.length < systems.length) {
    // The shortest hop from the tree to a system not yet in it.
    let best = null;
    for (const a of inTree) for (const b of systems) {
      if (joined.has(b)) continue;
      const d = dist(a, b);
      if (!best || d < best.d) best = { a, b, d };
    }
    addLane(best.a, best.b); inTree.push(best.b); joined.add(best.b);
  }
  const typical = lanes.map(([a, b]) => dist(byId.get(a), byId.get(b))).sort((x, y) => x - y)[Math.floor(lanes.length / 2)];
  const extra = shapeRules.links;
  for (const s of systems) {
    if (Math.random() > extra[0]) continue;
    const byDist = systems.filter(o => o !== s).sort((x, y) => dist(s, x) - dist(s, y));
    for (const k of extra[2]) if (byDist[k] && dist(s, byDist[k]) < typical * extra[1]) addLane(s, byDist[k]);
  }
  // Each system's lane neighbours, listed in lane order.
  const near = new Map(systems.map(s => [s, []]));
  for (const [a, b] of lanes) { near.get(byId.get(a)).push(byId.get(b)); near.get(byId.get(b)).push(byId.get(a)); }
  const neighbours = s => near.get(s);

  // Homes as far apart as possible, then each faction spreads along the lanes.
  const homes = [pick(systems)], isHome = new Set(homes);
  // How far each system is from the nearest home so far.
  const toHome = new Map(systems.map(s => [s, dist(homes[0], s)]));
  while (homes.length < factions.length && homes.length < systems.length) {
    let far = null; // the system furthest from every home (the first one wins a tie)
    for (const s of systems) if (!isHome.has(s) && (!far || toHome.get(s) > toHome.get(far))) far = s;
    homes.push(far); isHome.add(far);
    for (const s of systems) toHome.set(s, Math.min(toHome.get(s), dist(far, s)));
  }
  const owner = new Map(), frontier = factions.map((f, i) => [homes[i]]);
  const quota = factions.map(() => bell(Math.max(2, systems.length * 0.25), 1, 1, Math.ceil(systems.length / factions.length)));
  homes.forEach((h, i) => owner.set(h.id, factions[i].id));
  const held = factions.map((f, i) => (homes[i] ? 1 : 0)); // systems each faction holds
  for (let grew = true; grew;) {
    grew = false;
    factions.forEach((f, i) => {
      if (held[i] >= quota[i]) return;
      // Claim the free neighbouring system closest to home (the first one wins a tie).
      let next = null, best = Infinity;
      for (const s of frontier[i].flatMap(neighbours)) {
        if (owner.has(s.id)) continue;
        const d = dist(homes[i], s);
        if (d < best) { best = d; next = s; }
      }
      if (!next) return;
      owner.set(next.id, f.id); frontier[i].push(next); held[i]++; grew = true;
    });
  }

  // Planets: homes are fully held, held systems mostly held, borders sometimes contested.
  const claimable = p => p.type !== 'gas' && p.type !== 'ocean';
  const raid = shapeRules.raid;
  for (const s of systems) {
    const f = owner.get(s.id), home = isHome.has(s);
    const rivals = [...new Set(neighbours(s).map(n => owner.get(n.id)).filter(x => x && x !== f))];
    for (const p of s.planets) {
      if (!claimable(p)) continue;
      if (home) p.controller = f;
      else if (f) p.controller = rivals.length && Math.random() < raid ? pick(rivals) : Math.random() < 0.8 ? f : '';
      else p.controller = rivals.length && Math.random() < raid + 0.05 ? pick(rivals) : '';
    }
    if (home) {
      let cap = s.planets.filter(claimable).sort((a, b) => b.size - a.size)[0];
      if (!cap) { cap = s.planets[0]; cap.type = 'temperate'; }
      const race = factions.find(x => x.id === f)?.race;
      if (HOME_TYPE[race]) cap.type = HOME_TYPE[race];
      cap.controller = f; cap.capital = true; cap.size = Math.max(cap.size, 18); cap.mapSize = CAPITALS[capitals]?.size || mapSize();
      if (Object.hasOwn(SEATS, race ?? '')) cap.seat = race; // gives the capital its unique layout
      cap.notes = 'Capital world.';
    }
  }

  // Pins: a fleet near each home, gates for the armies that travel by them, and a few hazards.
  const pins = [];
  factions.forEach((f, i) => {
    const h = homes[i]; if (!h) return;
    const a = Math.random() * Math.PI * 2;
    pins.push({ id: `pin-${f.id}-fleet`, scope: 'sector', x: Math.round(h.x + Math.cos(a) * 105), y: Math.round(h.y + Math.sin(a) * 105), icon: 'fleet', faction: f.id, label: `${f.name} fleet`, notes: '' });
    if (Object.hasOwn(GATES, f.race ?? '')) {
      pins.push({ id: `pin-${f.id}-gate`, scope: 'sector', x: Math.round(h.x - Math.cos(a) * 110), y: Math.round(h.y - Math.sin(a) * 110), icon: 'portal', faction: f.id, label: GATES[f.race], notes: '' });
    }
  });
  const hazards = bell(2, 1, 0, 4);
  for (let i = 0, tries = 0; i < hazards && tries < 200; tries++) {
    const p = { x: 100 + Math.random() * (bounds.w - 200), y: 100 + Math.random() * (bounds.h - 200) };
    if (systems.some(s => dist(s, p) < 140) || pins.some(q => dist(q, p) < 160)) continue;
    const kind = pick(HAZARD_KINDS);
    pins.push({ id: `pin-hazard-${i}`, scope: 'sector', x: Math.round(p.x), y: Math.round(p.y), icon: 'hazard', hazard: kind, radius: bell(130, 25, 80, 190), faction: '', label: HAZARDS[kind].label, notes: '' });
    i++;
  }

  return { systems, lanes, pins };
}
