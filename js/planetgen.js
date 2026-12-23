// Planet surface maps: hex grids generated from the planet's type, its distance from the star
// and a seed. The same planet always gets the same map.
// Feature counts follow a bell curve, so most planets are moderately interesting and some are plain.

// tiny/major are used by random sectors (8, 16 and 24 hexes); medium/large stay for older campaigns' maps.
export const MAP_SIZES = { tiny: 8, small: 16, major: 24, medium: 32, large: 64 };
const HEX = 10;                       // hex "radius" in map units
const W3 = Math.sqrt(3);

export const TERRAIN = {
  deep:     { name: 'Deep ocean',   color: '#1c2c36' },
  water:    { name: 'Sea',          color: '#2b4650' },
  lake:     { name: 'Lake',         color: '#3c5c63' },
  beach:    { name: 'Coast',        color: '#b49f74' },
  plains:   { name: 'Plains',       color: '#8c875a' },
  grass:    { name: 'Grassland',    color: '#6c7746' },
  forest:   { name: 'Forest',       color: '#485834' },
  jungle:   { name: 'Jungle',       color: '#394b2b' },
  swamp:    { name: 'Swamp',        color: '#4d5335' },
  hills:    { name: 'Hills',        color: '#877353' },
  mountain: { name: 'Mountains',    color: '#6b5f54' },
  peak:     { name: 'High peaks',   color: '#cbc2ae' },
  tundra:   { name: 'Tundra',       color: '#8b9084' },
  snow:     { name: 'Snowfield',    color: '#d6d0c1' },
  ice:      { name: 'Ice sheet',    color: '#aebcbd' },
  desert:   { name: 'Desert',       color: '#b4955e' },
  dunes:    { name: 'Dunes',        color: '#c0a068' },
  rock:     { name: 'Rocky waste',  color: '#7a6752' },
  mesa:     { name: 'Mesas',        color: '#8b5739' },
  basalt:   { name: 'Basalt plain', color: '#2e2929' },
  lava:     { name: 'Lava',         color: '#b9431a' },
  ash:      { name: 'Ash fields',   color: '#4a4440' },
  waste:    { name: 'Wasteland',    color: '#675a45' },
  sprawl:   { name: 'Hive sprawl',  color: '#5c5957' },
  sludge:   { name: 'Toxic sludge', color: '#6a7123' },
  dust:     { name: 'Dust plain',   color: '#928874' },
  band1:    { name: 'Cloud band',   color: '#b0875a' },
  band2:    { name: 'Cloud band',   color: '#89603f' },
  band3:    { name: 'Cloud band',   color: '#c4a578' },
  band4:    { name: 'Cloud band',   color: '#6b4831' },
};

export const FEATURES = {
  city:    { name: 'City' },
  hive:    { name: 'Hive spire' },
  ruins:   { name: 'Ruins' },
  tomb:    { name: 'Tomb complex' },
  volcano: { name: 'Volcano' },
  crater:  { name: 'Crater' },
  oasis:   { name: 'Oasis' },
  station: { name: 'Station' },
  storm:   { name: 'Storm' },
  outpost: { name: 'Outpost' },
  // capital worlds
  command:     { name: 'Hive Command spire' },
  manufactorum:{ name: 'Manufactorum' },
  landing:     { name: 'Landing fields' },
  gate:        { name: 'Ash gate' },
  powercore:   { name: 'Main power core' },
  pylon:       { name: 'Gauss pylon' },
  citadel:     { name: 'Tomb citadel' },
  kabalspire:  { name: 'Kabal spire' },
  arena:       { name: 'Blood arena' },
  fleshmarket: { name: 'Flesh market' },
  coven:       { name: 'Torture coven' },
  docks:       { name: 'Dock-spurs' },
  webway:      { name: 'Webway gate' },
  dreadkeep:   { name: 'Dread keep' },
  warpforge:   { name: 'Warp forge' },
  chainyard:   { name: 'Chain yard' },
  trophyfield: { name: 'Trophy field' },
  graveyard:   { name: 'Engine graveyard' },
  hellmaw:     { name: 'Hellmaw gate' },
};

/* ---------- capital worlds ----------
   A capital is laid out in rings around its seat of power: the centre, an inner ring of the army's key sites,
   and outskirts that match its home ground. Secondary objectives sit on the rings and help whoever defends them.
   The advantages are fan-made house rules, written loosely so they fit any edition: agree on them at the table. */
export const SEATS = {
  imperium: {
    name: 'Imperial hive capital', centre: 'command',
    ground: [[0.2, ['sprawl']], [0.5, ['sprawl', 'sprawl', 'ash']], [0.7, ['sludge', 'ash', 'sprawl']], [9, ['ash', 'waste', 'dust']]],
    inner: [['hive', 4, 2], ['manufactorum', 2, 1]], middle: [['landing', 2, 1]], outer: [['gate', 2, 1], ['ruins', 2, 1]],
  },
  necrons: {
    name: 'Necron tomb capital', centre: 'powercore',
    ground: [[0.18, ['basalt']], [0.45, ['basalt', 'dust']], [0.7, ['dust', 'rock']], [9, ['dunes', 'dust', 'rock']]],
    inner: [['tomb', 3, 2]], middle: [['pylon', 4, 2]], outer: [['citadel', 2, 1], ['ruins', 1, 0]],
  },
  drukhari: {
    name: 'Drukhari kabal stronghold', centre: 'kabalspire',
    ground: [[0.18, ['basalt']], [0.5, ['sprawl', 'basalt']], [0.75, ['ash', 'rock', 'basalt']], [9, ['ash', 'rock', 'waste']]],
    inner: [['arena', 1, 1], ['fleshmarket', 1, 1], ['coven', 1, 1]], middle: [['docks', 2, 1]], outer: [['webway', 2, 1], ['ruins', 1, 0]],
  },
  chaosknights: {
    name: 'Chaos Knights dread keep', centre: 'dreadkeep',
    ground: [[0.2, ['basalt']], [0.48, ['ash', 'basalt', 'basalt']], [0.74, ['lava', 'basalt', 'ash', 'rock']], [9, ['lava', 'ash', 'waste', 'rock']]],
    inner: [['warpforge', 2, 1], ['chainyard', 2, 1]], middle: [['trophyfield', 2, 1]], outer: [['hellmaw', 2, 1], ['graveyard', 2, 1]],
  },
};
const OBJECTIVES = {
  // Imperium
  laser:     { seat: 'imperium', name: 'Defence laser silo', effect: 'Once per battle, at the start of a turn, pick one enemy vehicle or monster: it suffers D3 mortal wounds.' },
  voidshield:{ seat: 'imperium', name: 'Void shield generator', effect: 'Defending units wholly within their deployment zone count as in cover against ranged attacks.' },
  relay:     { seat: 'imperium', name: 'Astropathic relay', effect: 'One defending unit may start in reserve and arrive at the end of any of their movement phases, more than 9" from all enemies.' },
  shrine:    { seat: 'imperium', name: 'Shrine of the Emperor', effect: 'The defender may re-roll failed morale (battle-shock) tests.' },
  refinery:  { seat: 'imperium', name: 'Promethium refinery', effect: 'Once per battle, set it ablaze: each enemy unit within 6" of this objective suffers D3 mortal wounds.' },
  forge:     { seat: 'imperium', name: 'Manufactorum line', effect: "At the end of each of the defender's turns, one of their vehicles regains 1 lost wound." },
  // Necrons
  gauss:     { seat: 'necrons', name: 'Gauss pylon', effect: 'Once per battle round, pick one enemy unit visible from this objective and roll a die: on a 4+ it suffers D3 mortal wounds.' },
  resnode:   { seat: 'necrons', name: 'Resurrection node', effect: 'Defending units within 12" of this objective add 1 to rolls to bring back destroyed models.' },
  corridor:  { seat: 'necrons', name: 'Dimensional corridor', effect: 'Once per battle, remove one defending infantry unit and set it up again wholly within 6" of this objective.' },
  crypt:     { seat: 'necrons', name: 'Stasis crypt', effect: 'At the start of the third battle round, one defending unit held back (agreed before the game) wakes and is set up wholly within 6" of this objective.' },
  foundry:   { seat: 'necrons', name: 'Canoptek foundry', effect: "At the end of each of the defender's turns, one model within 12\" regains D3 lost wounds." },
  sentry:    { seat: 'necrons', name: 'Sentry pylon grid', effect: 'Enemy units arriving from reserves cannot be set up within 12" of this objective.' },
  // Drukhari
  portal:    { seat: 'drukhari', name: 'Webway portal', effect: 'Defending units in reserve may arrive wholly within 6" of this objective, more than 9" from all enemies.' },
  pens:      { seat: 'drukhari', name: 'Slave pens', effect: 'The defender starts the battle with one extra command point.' },
  bloodpit:  { seat: 'drukhari', name: 'Arena of blades', effect: 'Once per battle round, one defending unit within 6" of this objective adds 1 to its melee hit rolls.' },
  vats:      { seat: 'drukhari', name: 'Regeneration vats', effect: 'Defending units wholly within 6" of this objective ignore each lost wound on a roll of 6.' },
  spurs:     { seat: 'drukhari', name: 'Raider moorings', effect: 'Once per battle round, one defending vehicle adds 2" to its move.' },
  veil:      { seat: 'drukhari', name: 'Shadow veil', effect: 'Defending units within 6" of this objective count as in cover against ranged attacks.' },
  // Chaos Knights
  overload:  { seat: 'chaosknights', name: 'Warp forge furnace', effect: 'Once per battle round, one defending vehicle within 6" of this objective may re-roll one wound roll or one damage roll.' },
  harpoon:   { seat: 'chaosknights', name: 'Harpoon chains', effect: 'Once per battle round, pick one enemy vehicle or monster within 12" of this objective: its move is halved until the end of its next turn.' },
  dreadbell: { seat: 'chaosknights', name: 'Bell of dread', effect: 'Enemy units within 12" of this objective subtract 1 from their morale (battle-shock) tests.' },
  pledge:    { seat: 'chaosknights', name: 'Altar of pledges', effect: 'Once per battle, after a defending unit destroys an enemy unit in melee, the defender gains one extra command point.' },
  slag:      { seat: 'chaosknights', name: 'Slag vents', effect: 'Each enemy unit that ends a move within 3" of this objective rolls a die: on a 1 it suffers D3 mortal wounds.' },
  spite:     { seat: 'chaosknights', name: 'Spiteful wrecks', effect: 'When a defending vehicle within 12" of this objective is destroyed, roll a die: on a 4+ it may shoot or fight once before it is removed.' },
};

const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));

// Cube distance between two odd-r hexes.
function hexDist(q1, r1, q2, r2) {
  const x1 = q1 - (r1 - (r1 & 1)) / 2, x2 = q2 - (r2 - (r2 & 1)) / 2;
  return Math.max(Math.abs(x1 - x2), Math.abs(r1 - r2), Math.abs(x1 + r1 - x2 - r2));
}
function applySeat(tiles, n, planet, r, noise) {
  const S = SEATS[planet.seat];
  const c = Math.floor((n - 1) / 2), half = n / 2;
  // Each hex's distance from the centre (0 = centre, 1 = edge), worked out once.
  const dist = tiles.map(t => hexDist(t.q, t.r, c, c) / half);
  const inRing = (t, lo, hi) => dist[t.r * n + t.q] >= lo && dist[t.r * n + t.q] <= hi;
  const farFrom = (list, t, gap) => list.every(o => hexDist(o.q, o.r, t.q, t.r) >= gap);
  for (const [i, t] of tiles.entries()) {
    t.feature = null;
    // The planet's own noise picks within each ring, so ground forms districts and wastes instead of speckles.
    const ring = S.ground.find(([edge]) => dist[i] <= edge)[1];
    const v = noise(...hexCenter(t.q, t.r));
    t.terrain = ring[Math.min(ring.length - 1, Math.floor(clamp((v - 0.5) * 1.8 + 0.5, 0, 0.999) * ring.length))];
  }
  const centre = tiles[c * n + c];
  centre.feature = S.centre;
  // Only hexes that already hold something matter for spacing, so keep that short list as we go.
  const taken = [centre], gap = n <= 8 ? 1 : 2;
  const put = (kind, lo, hi) => {
    const cands = tiles.filter(t => !t.feature && inRing(t, lo, hi) && farFrom(taken, t, gap));
    if (!cands.length) return;
    const t = cands[Math.floor(r() * cands.length)];
    t.feature = kind;
    taken.push(t);
  };
  const howMany = (many, few) => (n >= 24 ? Math.round(many * 1.5) : n >= 16 ? many : few);
  // Inner ring, middle ring and outskirts, each with its own band of distance from the centre.
  for (const [sites, lo, hi] of [[S.inner, 0.2, 0.48], [S.middle, 0.42, 0.7], [S.outer, 0.7, 0.98]]) {
    for (const [kind, many, few] of sites) for (let i = 0; i < howMany(many, few); i++) put(kind, lo, hi);
  }
  // Secondary objectives: drawn at random from this army's pool, placed on the rings (never the centre).
  const pool = Object.keys(OBJECTIVES).filter(k => OBJECTIVES[k].seat === planet.seat);
  for (let i = pool.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [pool[i], pool[j]] = [pool[j], pool[i]]; }
  const count = n <= 8 ? 2 : n <= 16 ? 3 : 4, objGap = n <= 8 ? 2 : 3;
  const objectives = [], placed = [];
  for (const id of pool.slice(0, count)) {
    const spots = tiles.filter(t => t !== centre && !t.obj && inRing(t, 0.25, 0.95) && farFrom(placed, t, objGap));
    const pref = spots.filter(t => t.feature);
    const from = pref.length ? pref : spots; // prefer hexes that already hold a site
    const t = from[Math.floor(r() * from.length)];
    if (!t) continue;
    placed.push(t);
    t.obj = id; t.objN = objectives.length + 1;
    objectives.push({ id, n: t.objN, q: t.q, r: t.r, ...OBJECTIVES[id] });
  }
  return objectives;
}

// Average number of each feature on a small (16x16) map. Bigger maps get more.
const FEATURE_MEANS = {
  temperate: { city: 2, ruins: 1, outpost: 1, rivers: 2, lakes: 1 },
  ocean:     { city: 1, ruins: 0.5, station: 0.6 },
  jungle:    { ruins: 2, city: 0.7, rivers: 2.5, lakes: 1 },
  desert:    { oasis: 1, ruins: 1.5, city: 0.6, outpost: 0.8 },
  ice:       { ruins: 0.6, outpost: 1, station: 0.4, lakes: 0.5 },
  volcanic:  { volcano: 2, ruins: 0.5, outpost: 0.6 },
  gas:       { station: 1.2, storm: 1.5 },
  hive:      { hive: 2.5, ruins: 1, city: 1 },
  tomb:      { tomb: 2, ruins: 2 },
  dead:      { crater: 3, ruins: 0.7, outpost: 0.4 },
};

/* ---------- randomness ---------- */
function rngFrom(str) {
  let h = 1779033703 ^ String(str).length;
  for (const c of String(str)) { h = Math.imul(h ^ c.charCodeAt(0), 3432918353); h = (h << 13) | (h >>> 19); }
  return () => {
    h = Math.imul(h ^ (h >>> 16), 2246822507); h = Math.imul(h ^ (h >>> 13), 3266489909);
    return ((h ^= h >>> 16) >>> 0) / 4294967296;
  };
}
// A second seeded generator, used by the decorative layers (hazard art and army flair).
export function hashRandom(seed) {
  let h = 2166136261;
  for (const c of String(seed)) h = Math.imul(h ^ c.charCodeAt(0), 16777619);
  return () => { h = Math.imul(h ^ (h >>> 15), 2246822507); h = Math.imul(h ^ (h >>> 13), 3266489909); return ((h ^= h >>> 16) >>> 0) / 4294967296; };
}
// Bell curve: sum of three uniforms, scaled to roughly a standard normal.
const bell = r => (r() + r() + r() - 1.5) / 0.5;
const countFor = (r, mean, scale) => Math.max(0, Math.round(mean * scale + Math.sqrt(mean * scale) * 0.8 * bell(r)));

function noiseField(r, w, h, cells) {
  const gw = cells + 2, gh = Math.ceil(cells * h / w) + 2;
  const g = Array.from({ length: gw * gh }, () => r());
  const sm = t => t * t * (3 - 2 * t);
  return (x, y) => {
    const fx = (x / w) * cells, fy = (y / w) * cells;
    const x0 = Math.floor(fx), y0 = Math.floor(fy), tx = sm(fx - x0), ty = sm(fy - y0);
    const v = (i, j) => g[Math.min(gh - 1, j) * gw + Math.min(gw - 1, i)];
    const v00 = v(x0, y0), v01 = v(x0, y0 + 1);
    const a = v00 + (v(x0 + 1, y0) - v00) * tx;
    const b = v01 + (v(x0 + 1, y0 + 1) - v01) * tx;
    return a + (b - a) * ty;
  };
}
function fbm(r, w, h, base) {
  const layers = [noiseField(r, w, h, base), noiseField(r, w, h, base * 2), noiseField(r, w, h, base * 4)];
  return (x, y) => (layers[0](x, y) * 0.6 + layers[1](x, y) * 0.28 + layers[2](x, y) * 0.12);
}

/* ---------- geometry ---------- */
export function hexCenter(q, r) {
  return [HEX * W3 * (q + 0.5 * (r & 1)) + HEX * W3 / 2, HEX * 1.5 * r + HEX];
}
export function mapBounds(n) {
  return { w: HEX * W3 * (n + 0.5), h: HEX * 1.5 * (n - 1) + HEX * 2 };
}
export function hexAt(x, y, n) {
  // Nearest hex centre (search the small neighbourhood around the estimate).
  const r0 = Math.round((y - HEX) / (HEX * 1.5));
  let best = null, bd = Infinity;
  for (let r = r0 - 1; r <= r0 + 1; r++) {
    if (r < 0 || r >= n) continue;
    const q0 = Math.round((x - HEX * W3 / 2) / (HEX * W3) - 0.5 * (r & 1));
    for (let q = q0 - 1; q <= q0 + 1; q++) {
      if (q < 0 || q >= n) continue;
      const [cx, cy] = hexCenter(q, r), d = (cx - x) ** 2 + (cy - y) ** 2;
      if (d < bd) { bd = d; best = { q, r }; }
    }
  }
  return bd <= HEX * HEX * 1.1 ? best : null;
}
// Neighbour offsets for even and odd rows (odd rows sit half a hex to the right).
const NEAR = [[[1, 0], [-1, 0], [-1, -1], [0, -1], [-1, 1], [0, 1]], [[1, 0], [-1, 0], [0, -1], [1, -1], [0, 1], [1, 1]]];
export function neighbours(q, r, n) {
  const out = [];
  for (const [dq, dr] of NEAR[r & 1]) {
    const a = q + dq, b = r + dr;
    if (a >= 0 && b >= 0 && a < n && b < n) out.push([a, b]);
  }
  return out;
}

/* ---------- terrain rules per planet type ---------- */
function classify(type, h, m, t, v) {
  const cold = t < 0.2, hot = t > 0.78;
  switch (type) {
    case 'ocean': {
      if (h < 0.5) return 'deep';
      if (h < 0.66) return 'water';
      if (h < 0.69) return cold ? 'ice' : 'beach';
      if (cold) return 'snow';
      if (h > 0.84) return 'mountain';
      return hot ? 'jungle' : m > 0.55 ? 'forest' : 'grass';
    }
    case 'jungle': {
      if (h < 0.24) return 'water';
      if (h < 0.34 && m > 0.5) return 'swamp';
      if (h > 0.84) return 'mountain';
      if (h > 0.72) return 'hills';
      return m > 0.38 ? 'jungle' : 'forest';
    }
    case 'desert': {
      if (h > 0.8) return 'mesa';
      if (h > 0.68) return 'rock';
      if (cold) return 'rock';
      return v > 0.55 ? 'dunes' : 'desert';
    }
    case 'ice': {
      if (h < 0.3) return t > 0.45 ? 'water' : 'ice';
      if (h > 0.82) return 'peak';
      if (h > 0.7) return 'mountain';
      return t > 0.45 && m > 0.5 ? 'tundra' : v > 0.5 ? 'snow' : 'ice';
    }
    case 'volcanic': {
      if (h < 0.26) return 'lava';
      if (h > 0.76) return 'mountain';
      if (m > 0.62) return 'ash';
      return h > 0.6 ? 'rock' : 'basalt';
    }
    case 'hive': {
      if (h < 0.22) return 'sludge';
      if (h > 0.84) return 'mountain';
      return v > 0.42 ? 'sprawl' : m > 0.5 ? 'ash' : 'waste';
    }
    case 'tomb': {
      if (h > 0.8) return 'mountain';
      if (h > 0.66) return 'rock';
      return v > 0.6 ? 'dunes' : 'dust';
    }
    case 'dead': {
      if (h > 0.78) return 'mountain';
      return v > 0.55 ? 'rock' : 'dust';
    }
    default: { // temperate
      const sea = hot ? 0.33 : 0.38;
      if (h < sea - 0.12) return 'deep';
      if (h < sea) return cold ? 'ice' : 'water';
      if (h < sea + 0.03) return cold ? 'tundra' : 'beach';
      if (h > 0.84) return 'peak';
      if (h > 0.73) return cold ? 'peak' : 'mountain';
      if (cold) return t < 0.1 ? 'snow' : 'tundra';
      if (h > 0.63) return 'hills';
      if (hot && m < 0.38) return 'desert';
      return m > 0.6 ? 'forest' : m > 0.43 ? 'grass' : 'plains';
    }
  }
}
const WATER = new Set(['deep', 'water', 'lake', 'lava', 'sludge', 'ice']);
const HIGH = new Set(['mountain', 'peak', 'mesa']);
const land = x => !WATER.has(x.terrain);
const flat = x => land(x) && !HIGH.has(x.terrain);
const anywhere = () => true;
// Where each point feature may be placed.
const PLACE_RULES = {
  city: flat, hive: x => x.terrain === 'sprawl' || flat(x), ruins: land, tomb: flat,
  volcano: x => HIGH.has(x.terrain) || x.h > 0.6, crater: land, oasis: x => x.terrain === 'desert' || x.terrain === 'dunes',
  station: anywhere, storm: anywhere, outpost: flat,
};

/**
 * Generate a planet map.
 * planet: { id, type, orbit, mapSize, mapSeed }
 */
export function generatePlanet(planet) {
  const n = MAP_SIZES[planet.mapSize] || MAP_SIZES.small;
  const type = planet.type || 'temperate';
  const r = rngFrom(`${planet.id}|${planet.mapSeed || 0}|${type}|${n}`);
  const { w: bw } = mapBounds(n);
  // Tiny maps vary terrain over shorter distances, so 64 hexes still hold several kinds of ground.
  // Keep k a whole number: the noise grid only lines up with whole multiples.
  const k = n <= 8 ? 3 : 1;
  const heightN = fbm(r, bw, bw, 3 * k), moistN = fbm(r, bw, bw, 2 * k), varN = fbm(r, bw, bw, 5 * k);
  // Distance from the star sets the base temperature: inner orbits hot, outer orbits cold.
  const orbit = Math.max(1, planet.orbit || 3);
  const baseT = clamp(1.02 - (orbit - 1) * 0.15, 0, 1);
  const interest = clamp(1 + 0.4 * bell(r), 0.15, 1.9); // some planets end up plain

  const tiles = [];
  for (let row = 0; row < n; row++) {
    const lat = Math.abs(row / (n - 1) - 0.5) * 2;
    for (let q = 0; q < n; q++) {
      const [x, y] = hexCenter(q, row);
      let h = heightN(x, y);
      h = clamp((h - 0.5) * 1.9 + 0.5, 0, 1); // stretch contrast
      const m = moistN(x, y), v = varN(x, y);
      const t = baseT - lat * 0.5 - Math.max(0, h - 0.6) * 0.4 + (v - 0.5) * 0.1;
      const terrain = type === 'gas'
        ? `band${Math.floor(((row / n) * 6 + (h - 0.5) * 1.4 + 6) % 4) + 1}` // gas giants: wavy cloud bands
        : classify(type, h, m, t, v);
      tiles.push({ q, r: row, h, m, t, terrain, feature: null });
    }
  }
  const at = (q, row) => tiles[row * n + q];

  // Rivers and lakes (only where liquid water makes sense).
  const scale = Math.pow((n * n) / 256, 0.6) * interest;
  const means = FEATURE_MEANS[type] || FEATURE_MEANS.temperate;
  const rivers = [];
  const riverCount = means.rivers ? countFor(r, means.rivers, scale) : 0;
  for (let i = 0; i < riverCount; i++) {
    const starts = tiles.filter(x => x.h > 0.62 && !WATER.has(x.terrain) && x.terrain !== 'peak');
    if (!starts.length) break;
    let cur = starts[Math.floor(r() * starts.length)];
    const path = [[cur.q, cur.r]];
    const seen = new Set([cur]);
    for (let step = 0; step < n * 2; step++) {
      // Flow to the lowest neighbour not visited yet (the first one wins a tie).
      let next = null;
      for (const [a, b] of neighbours(cur.q, cur.r, n)) {
        const x = at(a, b);
        if (!seen.has(x) && (!next || x.h < next.h)) next = x;
      }
      if (!next) break;
      path.push([next.q, next.r]); seen.add(next);
      if (WATER.has(next.terrain)) break;
      if (next.h >= cur.h && step > 2) { next.terrain = 'lake'; break; } // pooled in a dip
      cur = next;
    }
    if (path.length > 3) rivers.push(path);
  }
  const lakeCount = means.lakes ? countFor(r, means.lakes, scale) : 0;
  for (let i = 0; i < lakeCount; i++) {
    const cands = tiles.filter(x => !WATER.has(x.terrain) && !HIGH.has(x.terrain) && x.h < 0.55);
    if (!cands.length) break;
    const c = cands[Math.floor(r() * cands.length)];
    c.terrain = 'lake';
    neighbours(c.q, c.r, n).forEach(([a, b]) => { const x = at(a, b); if (r() < 0.45 && !HIGH.has(x.terrain)) x.terrain = 'lake'; });
  }

  // Point features.
  let featureCount = 0;
  const place = (kind, ok) => {
    const cands = tiles.filter(x => !x.feature && ok(x));
    if (!cands.length) return;
    const c = cands[Math.floor(r() * cands.length)];
    c.feature = kind; featureCount++;
    if (kind === 'volcano') neighbours(c.q, c.r, n).forEach(([a, b]) => { if (r() < 0.35) at(a, b).terrain = 'lava'; });
    if (kind === 'oasis') { c.terrain = 'grass'; neighbours(c.q, c.r, n).forEach(([a, b]) => { if (r() < 0.5) at(a, b).terrain = 'grass'; }); }
  };
  for (const [kind, mean] of Object.entries(means)) {
    if (!FEATURES[kind]) continue;
    const k = countFor(r, mean, scale);
    for (let i = 0; i < k; i++) place(kind, PLACE_RULES[kind]);
  }
  // Tiny maps and capitals always get something worth fighting over.
  if (n <= 8) {
    // This planet type's most common feature (the first listed wins a tie).
    let top = null;
    for (const [k, mean] of Object.entries(means)) if (FEATURES[k] && (!top || mean > means[top])) top = k;
    for (let i = 0; i < 3 && featureCount < 2; i++) place(top, PLACE_RULES[top]);
    const spare = tiles.some(land) ? 'ruins' : 'station';
    for (let i = 0; i < 3 && featureCount < 2; i++) place(spare, anywhere);
  }
  if (planet.capital) {
    const seat = type === 'tomb' || type === 'hive' ? type : 'city';
    if (!tiles.some(x => x.feature === seat)) place(seat, PLACE_RULES[seat]);
  }
  if (SEATS[planet.seat]) {
    const objectives = applySeat(tiles, n, planet, rngFrom(`${planet.id}|seat|${planet.seat}|${n}`), (x, y) => moistN(x, y) * 0.6 + varN(x, y) * 0.4);
    return { n, tiles, rivers: [], interest, seat: planet.seat, objectives };
  }
  return { n, tiles, rivers, interest };
}

/* ---------- drawing (inked chart style) ---------- */
const INK = '#1a140e';
const PARCH = '#e6d6b3';
const HEX_VERTS = Array.from({ length: 6 }, (_, k) => {
  const a = Math.PI / 180 * (60 * k - 30);
  return [Math.cos(a) * HEX, Math.sin(a) * HEX];
});
const HEX_PATH = HEX_VERTS.map(([x, y], i) => (i ? `l${(x - HEX_VERTS[i - 1][0]).toFixed(2)} ${(y - HEX_VERTS[i - 1][1]).toFixed(2)}` : '')).join('') + 'z';
const hexDRaw = (q, r) => { const [cx, cy] = hexCenter(q, r); return `M${(cx + HEX_VERTS[0][0]).toFixed(2)} ${(cy + HEX_VERTS[0][1]).toFixed(2)}${HEX_PATH}`; };
// A hex outline depends only on its position, so each one is built once and reused on every redraw.
const HEXD_CACHE = [];
const hexD = (q, r) => {
  if (!(Number.isInteger(q) && Number.isInteger(r) && q >= 0 && r >= 0 && q < 256 && r < 256)) return hexDRaw(q, r);
  const i = r * 256 + q;
  return HEXD_CACHE[i] ??= hexDRaw(q, r);
};
// Edge k runs from vertex k to k+1: 0 E, 1 SE, 2 SW, 3 W, 4 NW, 5 NE. The neighbour across each edge, for even and odd rows:
const ACROSS = [[[1, 0], [0, 1], [-1, 1], [-1, 0], [-1, -1], [0, -1]], [[1, 0], [1, 1], [0, 1], [-1, 0], [0, -1], [1, -1]]];
function edgeDRaw(q, r, k) {
  const [cx, cy] = hexCenter(q, r), a = HEX_VERTS[k], b = HEX_VERTS[(k + 1) % 6];
  return `M${(cx + a[0]).toFixed(2)} ${(cy + a[1]).toFixed(2)}L${(cx + b[0]).toFixed(2)} ${(cy + b[1]).toFixed(2)}`;
}
const EDGE_CACHE = [];
function edgeD(q, r, k) {
  if (q >= 256 || r >= 256) return edgeDRaw(q, r, k);
  const i = (r * 256 + q) * 6 + k;
  return EDGE_CACHE[i] ??= edgeDRaw(q, r, k);
}
/** Outline edges between hexes whose group differs. groupAt[r * n + q] -> key, or null for none. */
function borders(n, groupAt, only) {
  const out = {};
  for (let r = 0; r < n; r++) for (let q = 0; q < n; q++) {
    const g = groupAt[r * n + q];
    if (!only(g)) continue;
    for (let k = 0; k < 6; k++) {
      const nq = q + ACROSS[r & 1][k][0], nr = r + ACROSS[r & 1][k][1];
      const inside = nq >= 0 && nr >= 0 && nq < n && nr < n;
      if (!inside || groupAt[nr * n + nq] !== g) (out[g] ||= []).push(edgeD(q, r, k)); // the map's rim always gets an edge
    }
  }
  return out;
}

// Texture overlay per terrain (pattern id), drawn on top of the flat colour.
const TEXTURE = {
  deep: 'waves', water: 'waves', lake: 'ripples', forest: 'trees', jungle: 'trees-dense', swamp: 'reeds',
  desert: 'stipple', dunes: 'dunes', dust: 'stipple', beach: 'stipple-fine', plains: 'grass', grass: 'grass',
  sprawl: 'blocks', ash: 'crosshatch', waste: 'crosshatch', basalt: 'crosshatch', lava: 'cracks', sludge: 'ripples',
  ice: 'hatch-light', snow: 'hatch-light', tundra: 'grass', rock: 'stipple', band1: 'bands', band2: 'bands', band3: 'bands', band4: 'bands',
};

export function mapDefs(factions = [], chart = {}) {
  const P = (id, w, h, body) => `<pattern id="t-${id}" width="${w}" height="${h}" patternUnits="userSpaceOnUse">${body}</pattern>`;
  const fpat = factions.map(f => `<pattern id="terr-${f.safe}" width="6" height="6" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><rect width="6" height="6" fill="${f.color}" fill-opacity=".22"/><line x1="0" y1="0" x2="0" y2="6" stroke="${f.color}" stroke-opacity=".75" stroke-width="1.6"/></pattern>`).join('');
  return `
    ${P('waves', 16, 9, `<path d="M1 5q3-3 6 0t6 0" fill="none" stroke="#c8d6d0" stroke-opacity=".22" stroke-width=".8"/>`)}
    ${P('ripples', 12, 8, `<path d="M2 4q2-2 4 0" fill="none" stroke="#d6e4df" stroke-opacity=".3" stroke-width=".7"/>`)}
    ${P('trees', 9, 9, `<path d="M4.5 2l2.4 4h-4.8z" fill="${INK}" fill-opacity=".35"/><path d="M4.5 6v1.6" stroke="${INK}" stroke-opacity=".35" stroke-width=".8"/>`)}
    ${P('trees-dense', 6, 6, `<circle cx="3" cy="3" r="1.9" fill="${INK}" fill-opacity=".33"/>`)}
    ${P('reeds', 8, 8, `<path d="M2 6v-3M3.5 6v-4M5 6v-2.5M1 6.5h6" stroke="${INK}" stroke-opacity=".35" stroke-width=".6"/>`)}
    ${P('stipple', 6, 6, `<circle cx="1.5" cy="1.5" r=".55" fill="${INK}" fill-opacity=".35"/><circle cx="4.5" cy="4" r=".45" fill="${INK}" fill-opacity=".3"/>`)}
    ${P('stipple-fine', 5, 5, `<circle cx="2" cy="2" r=".4" fill="${INK}" fill-opacity=".25"/>`)}
    ${P('dunes', 14, 8, `<path d="M1 6q4-4 8 0" fill="none" stroke="${INK}" stroke-opacity=".3" stroke-width=".7"/>`)}
    ${P('grass', 10, 10, `<path d="M3 6l.6-1.6.6 1.6M7 9l.5-1.3.5 1.3" fill="none" stroke="${INK}" stroke-opacity=".28" stroke-width=".55"/>`)}
    ${P('blocks', 5, 5, `<rect x=".6" y=".6" width="2.4" height="2.4" fill="${INK}" fill-opacity=".38"/><rect x="3.4" y="3.2" width="1.2" height="1.4" fill="#e6c27a" fill-opacity=".35"/>`)}
    ${P('crosshatch', 6, 6, `<path d="M0 6L6 0M0 0l6 6" stroke="${INK}" stroke-opacity=".22" stroke-width=".5"/>`)}
    ${P('hatch-light', 6, 6, `<path d="M0 6L6 0" stroke="#5a6e78" stroke-opacity=".3" stroke-width=".5"/>`)}
    ${P('cracks', 14, 14, `<path d="M1 3l4 3 2-2 5 4M3 12l3-3 3 1" fill="none" stroke="#ffcc66" stroke-opacity=".8" stroke-width=".8"/><path d="M8 1l1 3" stroke="#2a0d00" stroke-opacity=".5" stroke-width="1"/>`)}
    ${P('bands', 30, 12, `<path d="M0 6q7.5-3 15 0t15 0" fill="none" stroke="${INK}" stroke-opacity=".18" stroke-width="1.2"/>`)}
    ${fpat}
    <filter id="paper" x="0" y="0" width="100%" height="100%">
      <feTurbulence type="fractalNoise" baseFrequency="0.9" numOctaves="2" seed="3" result="n"/>
      <feColorMatrix in="n" type="matrix" values="0 0 0 0 .42  0 0 0 0 .33  0 0 0 0 .2  0 0 0 .55 0"/>
    </filter>
    <radialGradient id="vignette" cx=".5" cy=".5" r=".72"><stop offset=".6" stop-color="#000" stop-opacity="0"/><stop offset="1" stop-color="#000" stop-opacity=".55"/></radialGradient>
    <linearGradient id="brass" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="${chart.frameA || '#d8b46a'}"/><stop offset=".5" stop-color="${chart.frameB || '#8a6a36'}"/><stop offset="1" stop-color="${chart.frameC || '#c9a052'}"/></linearGradient>
    <pattern id="scanlines" width="4" height="4" patternUnits="userSpaceOnUse"><rect width="4" height="1.2" fill="#000" fill-opacity=".35"/></pattern>
    <symbol id="f-city" viewBox="0 0 20 20"><path d="M3 17V10h4v7M8 17V6l2-2 2 2v11M13 17v-7h4v7M2 17.5h16" fill="${PARCH}" stroke="${INK}" stroke-width="1.2" stroke-linejoin="round"/><path d="M10 4V1.5" stroke="${INK}" stroke-width="1"/></symbol>
    <symbol id="f-hive" viewBox="0 0 20 20"><path d="M7 18V7l3-5 3 5v11zM4 18v-7h3M13 11h3v7M2.5 18.5h15" fill="#b9b2a2" stroke="${INK}" stroke-width="1.2" stroke-linejoin="round"/><path d="M9 9h2M9 12h2M9 15h2" stroke="#e6c27a" stroke-width="1"/></symbol>
    <symbol id="f-ruins" viewBox="0 0 20 20"><path d="M2.5 17h15M5 17V8.5h3M6 8.5v-1.5M9.5 17v-5.5l1.5-1M14 17V8l2 1.5M15.5 17v-3" fill="none" stroke="${INK}" stroke-width="2.4" stroke-linecap="round"/><path d="M2.5 17h15M5 17V8.5h3M9.5 17v-5.5l1.5-1M14 17V8l2 1.5M15.5 17v-3" fill="none" stroke="${PARCH}" stroke-width="1" stroke-linecap="round"/></symbol>
    <symbol id="f-tomb" viewBox="0 0 20 20"><path d="M1.5 17.5L10 2.5l8.5 15z" fill="#3a4a40" stroke="${INK}" stroke-width="1.2"/><path d="M10 2.5v15M5.5 10.5h9" stroke="#7fe0a8" stroke-width=".9"/></symbol>
    <symbol id="f-volcano" viewBox="0 0 20 20"><path d="M1.5 18L7.5 6h5l6 12z" fill="#4a3a33" stroke="${INK}" stroke-width="1.2"/><path d="M7.5 6l2.5 4 2.5-4" fill="#e0521f" stroke="${INK}" stroke-width=".8"/><path d="M9 4.5l1-3 1 3" fill="none" stroke="#e0521f" stroke-width="1.2"/></symbol>
    <symbol id="f-crater" viewBox="0 0 20 20"><circle cx="10" cy="10" r="7.5" fill="#6d6559" stroke="${INK}" stroke-width="1.2"/><path d="M5 12a6 6 0 0 0 9 2" fill="none" stroke="${PARCH}" stroke-opacity=".7" stroke-width="1"/><circle cx="10.5" cy="10.5" r="3.5" fill="#4a443c"/></symbol>
    <symbol id="f-oasis" viewBox="0 0 20 20"><ellipse cx="10" cy="14" rx="6" ry="3.5" fill="#3c5c63" stroke="${INK}" stroke-width="1"/><path d="M10 14V5M10 6c-3-1.5-5-.5-6 1.5M10 6c3-1.5 5-.5 6 1.5M10 5c-1-2-3-2.5-4-2" fill="none" stroke="${INK}" stroke-width="1.4" stroke-linecap="round"/></symbol>
    <symbol id="f-command" viewBox="0 0 20 20"><path d="M8 19V6l2-5 2 5v13zM5 19V9l3-2M15 19V9l-3-2M3 19.5h14" fill="#cfc6b0" stroke="${INK}" stroke-width="1.2" stroke-linejoin="round"/><path d="M9.2 8h1.6M9.2 11h1.6M9.2 14h1.6" stroke="#e6c27a" stroke-width="1"/><circle cx="10" cy="3.4" r="1" fill="#e6c27a"/></symbol>
    <symbol id="f-manufactorum" viewBox="0 0 20 20"><path d="M2 18V10l4 2V10l4 2V10l4 2V5h3v13z" fill="#8f877a" stroke="${INK}" stroke-width="1.2" stroke-linejoin="round"/><path d="M15.5 5V2" stroke="${INK}" stroke-width="1.2"/><circle cx="16.5" cy="1.6" r="1.1" fill="#6b6259"/></symbol>
    <symbol id="f-landing" viewBox="0 0 20 20"><circle cx="10" cy="10" r="7.5" fill="#6b655c" stroke="${INK}" stroke-width="1.2"/><circle cx="10" cy="10" r="5" fill="none" stroke="#e6c27a" stroke-width=".9" stroke-dasharray="2 1.5"/><path d="M7 6.5v7M13 6.5v7M7 10h6" stroke="${PARCH}" stroke-width="1.4"/></symbol>
    <symbol id="f-gate" viewBox="0 0 20 20"><path d="M2.5 18V8a7.5 6 0 0 1 15 0v10h-4V9a3.5 3 0 0 0-7 0v9z" fill="#7a7062" stroke="${INK}" stroke-width="1.2" stroke-linejoin="round"/></symbol>
    <symbol id="f-powercore" viewBox="0 0 20 20"><path d="M10 1.5l7.5 4.3v8.4L10 18.5l-7.5-4.3V5.8z" fill="#1f2b24" stroke="${INK}" stroke-width="1.2"/><path d="M10 4.5l4.8 2.8v5.4L10 15.5l-4.8-2.8V7.3z" fill="none" stroke="#7fe0a8" stroke-width=".9"/><circle cx="10" cy="10" r="2.4" fill="#7fe0a8"/></symbol>
    <symbol id="f-pylon" viewBox="0 0 20 20"><path d="M8 19L9 3h2l1 16z" fill="#2c3a31" stroke="${INK}" stroke-width="1.1"/><path d="M6 19l3-8M14 19l-3-8" stroke="${INK}" stroke-width="1.1"/><path d="M10 4v13" stroke="#7fe0a8" stroke-width=".8"/><circle cx="10" cy="2.6" r="1.3" fill="#7fe0a8"/></symbol>
    <symbol id="f-citadel" viewBox="0 0 20 20"><path d="M2 18h16l-2-4H4zM5 14l1.5-4h7L15 14M7 10l1-4h4l1 4" fill="#33413a" stroke="${INK}" stroke-width="1.1" stroke-linejoin="round"/><path d="M8.5 8h3" stroke="#7fe0a8" stroke-width=".9"/></symbol>
    <symbol id="f-kabalspire" viewBox="0 0 20 20"><path d="M10 1L12.5 18h-5z" fill="#2a2238" stroke="${INK}" stroke-width="1.1" stroke-linejoin="round"/><path d="M9.3 6L5 4.5M10.7 8L15.5 6M9 11l-4.5-.5M11 13l4.5-1" stroke="#b98ce8" stroke-width="1.1" stroke-linecap="round"/><path d="M3 18.5h14" stroke="${INK}" stroke-width="1.2"/></symbol>
    <symbol id="f-arena" viewBox="0 0 20 20"><ellipse cx="10" cy="11" rx="8" ry="6" fill="#3a2c3e" stroke="${INK}" stroke-width="1.2"/><ellipse cx="10" cy="11" rx="4.5" ry="3" fill="#6a2a35" stroke="${INK}" stroke-width=".8"/><path d="M3 8l-1-3M17 8l1-3M10 5V2" stroke="${INK}" stroke-width="1.1"/></symbol>
    <symbol id="f-fleshmarket" viewBox="0 0 20 20"><path d="M2 4h16" stroke="${INK}" stroke-width="1.6"/><path d="M5 4v5a2 2 0 1 1-2 2M10 4v8a2 2 0 1 1-2 2M15 4v5a2 2 0 1 1-2 2" fill="none" stroke="#b98ce8" stroke-width="1.3" stroke-linecap="round"/></symbol>
    <symbol id="f-coven" viewBox="0 0 20 20"><path d="M3 18a7 7 0 0 1 14 0z" fill="#2f2533" stroke="${INK}" stroke-width="1.2"/><path d="M10 11V4M6 12.5L3.5 7M14 12.5L16.5 7" stroke="${INK}" stroke-width="1.2" stroke-linecap="round"/><circle cx="10" cy="15" r="1.4" fill="#b98ce8"/></symbol>
    <symbol id="f-docks" viewBox="0 0 20 20"><path d="M10 19V3" stroke="${INK}" stroke-width="2"/><path d="M10 6c3 0 5-1 7-3M10 10c-3 0-5-1-7-3M10 14c3 0 5-1 7-3" fill="none" stroke="#b98ce8" stroke-width="1.3" stroke-linecap="round"/></symbol>
    <symbol id="f-webway" viewBox="0 0 20 20"><circle cx="10" cy="10" r="7.5" fill="#1c1626" stroke="${INK}" stroke-width="1.2"/><circle cx="10" cy="10" r="4.5" fill="none" stroke="#b98ce8" stroke-width="1.2"/><circle cx="10" cy="10" r="1.6" fill="#e4d2ff"/></symbol>
    <symbol id="f-dreadkeep" viewBox="0 0 20 20"><path d="M2.5 18.5V9l1.5-4 1.5 4v2H8V6l2-4.5L12 6v5h2.5V9L16 5l1.5 4v9.5z" fill="#3b2b28" stroke="${INK}" stroke-width="1.2" stroke-linejoin="round"/><path d="M8 18.5v-3l2-2 2 2v3z" fill="#ff7a35" stroke="${INK}" stroke-width=".8"/><path d="M9 8.5h2M4 12v2M16 12v2" stroke="#ff7a35" stroke-width="1.1"/></symbol>
    <symbol id="f-warpforge" viewBox="0 0 20 20"><path d="M3 18L5 8h10l2 10z" fill="#46332e" stroke="${INK}" stroke-width="1.2" stroke-linejoin="round"/><path d="M5.5 8V3h2.5v5M12 8V4.5h2.5V8" fill="#2a1e1c" stroke="${INK}" stroke-width="1"/><path d="M7 16.5c0-3 1.5-3 3-6 1.5 3 3 3 3 6z" fill="#ff7a35" stroke="${INK}" stroke-width=".7"/><path d="M8.8 16.5c0-1.5.6-1.8 1.2-3 .6 1.2 1.2 1.5 1.2 3z" fill="#ffd070"/></symbol>
    <symbol id="f-chainyard" viewBox="0 0 20 20"><path d="M3 18V5M17 18V5" stroke="${INK}" stroke-width="2.4" stroke-linecap="round"/><path d="M3 5l-1-2.5M17 5l1-2.5" stroke="${INK}" stroke-width="1.3"/><path d="M3 6q7 8 14 0M3 12q7 6 14 0" fill="none" stroke="${INK}" stroke-width="2.8"/><path d="M3 6q7 8 14 0M3 12q7 6 14 0" fill="none" stroke="#c98a6a" stroke-width="1.5" stroke-dasharray="2 1.1"/></symbol>
    <symbol id="f-trophyfield" viewBox="0 0 20 20"><path d="M5 18.5V6M10 18.5V3M15 18.5V7" stroke="${INK}" stroke-width="1.5"/><path d="M2.8 6h4.4v3.2L5 11.5 2.8 9.2zM7.5 3h5v3.6L10 9.4 7.5 6.6zM12.8 7h4.4v3.2L15 12.5l-2.2-2.3z" fill="#a8553a" stroke="${INK}" stroke-width="1" stroke-linejoin="round"/><path d="M9 4l2 3.5M4 7l1.5 2.5M16 8l-1.5 2.5" stroke="${PARCH}" stroke-width=".8"/></symbol>
    <symbol id="f-graveyard" viewBox="0 0 20 20"><path d="M2 18q8-4 16 0z" fill="#4a3a33" stroke="${INK}" stroke-width="1.1"/><path d="M6 15.5L4.5 9l3-4 4 1.5 1.5 5-2 4.5z" fill="#6b5348" stroke="${INK}" stroke-width="1.2" stroke-linejoin="round"/><path d="M6.3 9.5l4.6-.8" stroke="#ff7a35" stroke-width="1.2"/><path d="M13 15.5l3-9 1.5 1" fill="none" stroke="${INK}" stroke-width="1.5" stroke-linecap="round"/></symbol>
    <symbol id="f-hellmaw" viewBox="0 0 20 20"><circle cx="10" cy="10" r="8" fill="#2a1512" stroke="${INK}" stroke-width="1.2"/><path d="M10 5.5c1 2.5 3.5 3 3.5 6a3.5 3.5 0 0 1-7 0c0-2 1-2.5 1.5-4 .8.6 1 1 1 1.6.8-.9 1-2 1-3.6z" fill="#ff7a35"/><path d="M3 6l3.2 1.6L6.5 3.4 9 6l1-4.5L11 6l2.5-2.6.3 4.2L17 6M3 14l3.2-1.6.3 4.2L9 14l1 4.5L11 14l2.5 2.6.3-4.2L17 14" fill="#cdbcae" stroke="${INK}" stroke-width=".7" stroke-linejoin="round"/></symbol>
    <symbol id="f-station" viewBox="0 0 20 20"><circle cx="10" cy="10" r="6.5" fill="none" stroke="${INK}" stroke-width="1.4"/><path d="M10 2.5l3 7.5-3 7.5-3-7.5z" fill="${PARCH}" stroke="${INK}" stroke-width="1.1"/></symbol>
    <symbol id="f-storm" viewBox="0 0 20 20"><circle cx="10" cy="10" r="8" fill="#5a3420" fill-opacity=".85" stroke="${INK}" stroke-width="1"/><path d="M10 10m-5 0a5 5 0 1 0 5-5M10 10m-2.4 0a2.4 2.4 0 1 1 2.4 2.4" fill="none" stroke="${PARCH}" stroke-width="1.3"/></symbol>
    <symbol id="f-outpost" viewBox="0 0 20 20"><path d="M5.5 18V3" stroke="${INK}" stroke-width="1.6"/><path d="M5.5 3.5h10l-3 3.2 3 3.3h-10z" fill="#9e2b25" stroke="${INK}" stroke-width="1.1"/><path d="M3 18h6" stroke="${INK}" stroke-width="1.6"/></symbol>`;
}

// How big city, tomb and forge drawings are on an n×n map.
const featureSize = n => 16 * clamp(n / 24, 1, 2.2);
const WATERISH = new Set(['deep', 'water', 'lake', 'lava', 'sludge']);

/**
 * SVG for the whole map.
 * opts: { territory: { "q,r": factionId }, factions: [{id, safe, color, name}], title, subtitle }
 */
export function planetSVG(map, opts = {}) {
  const n = map.n, b = mapBounds(n);
  const groups = {}, relief = [], grid = [];
  for (const t of map.tiles) {
    const hd = hexD(t.q, t.r);
    (groups[t.terrain] ||= []).push(hd);
    grid.push(hd);
    const [cx, cy] = hexCenter(t.q, t.r);
    if (t.terrain === 'mountain' || t.terrain === 'mesa' || t.terrain === 'peak') {
      const cap = t.terrain === 'peak' ? `<path d="M${(cx - 2.6).toFixed(1)} ${(cy - 2.4).toFixed(1)}L${(cx - 0.6).toFixed(1)} ${(cy - 6.4).toFixed(1)}L${(cx + 1.6).toFixed(1)} ${(cy - 2.8).toFixed(1)}" fill="#f2ede2" stroke="none"/>` : '';
      relief.push(`<path d="M${(cx - 6.5).toFixed(1)} ${(cy + 4).toFixed(1)}L${(cx - 0.6).toFixed(1)} ${(cy - 6.4).toFixed(1)}L${(cx + 5.5).toFixed(1)} ${(cy + 4).toFixed(1)}Z" fill="${t.terrain === 'mesa' ? '#8b5739' : '#7d7166'}" stroke="${INK}" stroke-width=".9" stroke-linejoin="round"/><path d="M${(cx - 0.6).toFixed(1)} ${(cy - 6.4).toFixed(1)}L${(cx + 5.5).toFixed(1)} ${(cy + 4).toFixed(1)}L${(cx + 1).toFixed(1)} ${(cy + 4).toFixed(1)}Z" fill="${INK}" fill-opacity=".35"/>${cap}`);
    } else if (t.terrain === 'hills') {
      relief.push(`<path d="M${(cx - 5).toFixed(1)} ${(cy + 2.5).toFixed(1)}q2.5-5 5 0q2.5-4 5 0" fill="none" stroke="${INK}" stroke-opacity=".6" stroke-width=".9"/>`);
    }
  }
  let o = `<g class="chart">`;
  // terrain
  o += '<g class="terrain">';
  for (const [k, paths] of Object.entries(groups)) {
    const d = paths.join(''), c = TERRAIN[k]?.color || '#777';
    o += `<path d="${d}" fill="${c}" stroke="${c}" stroke-width=".5"/>`;
    if (TEXTURE[k]) o += `<path d="${d}" fill="url(#t-${TEXTURE[k]})"/>`;
  }
  o += `<path class="hexgrid" d="${grid.join('')}"/>`;
  // coastlines: inked where land meets liquid
  const coast = borders(n, map.tiles.map(t => (WATERISH.has(t.terrain) ? 'w' : 'l')), g => g === 'l');
  if (coast.l) o += `<path d="${coast.l.join('')}" fill="none" stroke="#d9cfb8" stroke-opacity=".25" stroke-width="3.2" stroke-linecap="round"/><path d="${coast.l.join('')}" fill="none" stroke="${INK}" stroke-width="1.3" stroke-linecap="round"/>`;
  o += '</g>';
  // rivers
  o += '<g class="rivers">' + map.rivers.map(p => {
    const pts = p.map(([q, r]) => hexCenter(q, r).map(v => v.toFixed(1)).join(',')).join(' ');
    return `<polyline points="${pts}" fill="none" stroke="${INK}" stroke-width="3.6" stroke-linejoin="round" stroke-linecap="round"/><polyline points="${pts}" fill="none" stroke="#5a8a99" stroke-width="2" stroke-linejoin="round" stroke-linecap="round"/>`;
  }).join('') + '</g>';
  o += `<g class="relief">${relief.join('')}</g>`;
  // territory
  const terr = opts.territory || {};
  const fac = Object.fromEntries((opts.factions || []).map(f => [f.id, f]));
  const owned = {};
  for (const [key, fid] of Object.entries(terr)) {
    const [q, r] = key.split(',').map(Number);
    if (!fac[fid] || q >= n || r >= n) continue;
    (owned[fid] ||= []).push(hexD(q, r));
  }
  if (Object.keys(owned).length) {
    o += '<g class="territory-layer">';
    for (const [fid, paths] of Object.entries(owned)) o += `<path d="${paths.join('')}" fill="url(#terr-${fac[fid].safe})"/>`;
    // Look each hex's owner up once; the border pass asks for every hex up to seven times.
    const ownerAt = new Array(n * n);
    for (let r = 0; r < n; r++) for (let q = 0; q < n; q++) { const f = terr[`${q},${r}`]; ownerAt[r * n + q] = fac[f] ? f : null; }
    const edges = borders(n, ownerAt, g => g !== null);
    for (const [fid, segs] of Object.entries(edges)) {
      o += `<path d="${segs.join('')}" fill="none" stroke="${INK}" stroke-width="3.4" stroke-linecap="round"/><path d="${segs.join('')}" fill="none" stroke="${fac[fid].color}" stroke-width="1.8" stroke-linecap="round"/>`;
    }
    o += '</g>';
  }
  // features
  const fs = featureSize(n);
  o += '<g class="features">' + map.tiles.filter(t => t.feature).map(t => {
    const [cx, cy] = hexCenter(t.q, t.r);
    return `<use href="#f-${t.feature}" x="${(cx - fs / 2).toFixed(1)}" y="${(cy - fs / 2).toFixed(1)}" width="${fs.toFixed(1)}" height="${fs.toFixed(1)}"><title>${FEATURES[t.feature].name}</title></use>`;
  }).join('') + '</g>';
  // aged paper + vignette, then the army profile's tint: full-map layers that ignore clicks
  const cover = attrs => `<rect x="0" y="0" width="${b.w.toFixed(1)}" height="${b.h.toFixed(1)}" ${attrs} pointer-events="none"/>`;
  o += cover('filter="url(#paper)" style="mix-blend-mode:multiply" opacity=".45"');
  o += cover('fill="url(#vignette)"');
  if (opts.overlay) {
    o += cover(`fill="${opts.overlay.color}" opacity="${opts.overlay.opacity}" style="mix-blend-mode:screen"`);
    if (opts.overlay.scan) o += cover('fill="url(#scanlines)" opacity=".5"');
  }
  o += '</g>';
  return o;
}

/** What sits on top of the still chart: a capital's numbered objectives (with their tooltips) and the selected hex. */
export function planetMarks(map, selected) {
  const n = map.n, fs = featureSize(n);
  let o = '';
  if (map.objectives?.length) {
    const br = 6 * clamp(n / 24, 1, 1.8);
    o += '<g class="objectives">' + map.objectives.map(ob => {
      const [cx, cy] = hexCenter(ob.q, ob.r), x = cx + fs * 0.42, y = cy - fs * 0.42;
      return `<g transform="translate(${x.toFixed(1)} ${y.toFixed(1)})"><title>${ob.n}. ${ob.name}: ${ob.effect}</title><path d="M0 ${-br}L${br} 0L0 ${br}L${-br} 0Z" fill="#1a1206" stroke="#e6c27a" stroke-width="1.2"/><text text-anchor="middle" dy="${(br * 0.38).toFixed(1)}" font-size="${(br * 1.15).toFixed(1)}" font-weight="700" fill="#e6c27a">${ob.n}</text></g>`;
    }).join('') + '</g>';
  }
  if (selected) o += `<path class="hexsel" d="${hexD(selected.q, selected.r)}"/>`;
  return o;
}

export function summary(map, territory = {}) {
  const counts = {}, feats = {}, held = {};
  map.tiles.forEach(t => { counts[t.terrain] = (counts[t.terrain] || 0) + 1; if (t.feature) feats[t.feature] = (feats[t.feature] || 0) + 1; });
  for (const [key, fid] of Object.entries(territory)) { const [q, r] = key.split(',').map(Number); if (q < map.n && r < map.n) held[fid] = (held[fid] || 0) + 1; }
  const total = map.tiles.length;
  // Terrains that share a name (the four cloud bands) are listed once, under the commonest one.
  const byName = new Map();
  for (const [k, c] of Object.entries(counts).sort((a, b) => b[1] - a[1])) {
    const name = TERRAIN[k]?.name || k, pct = Math.round((c / total) * 100), prev = byName.get(name);
    if (prev) prev.pct += pct;
    else byName.set(name, { key: k, name, color: TERRAIN[k]?.color, pct });
  }
  return {
    terrain: [...byName.values()],
    features: Object.entries(feats).map(([k, c]) => ({ key: k, name: FEATURES[k].name, count: c })),
    rivers: map.rivers.length,
    held: Object.entries(held).map(([fid, c]) => ({ fid, pct: Math.round((c / total) * 100), count: c })).sort((a, b) => b.count - a.count),
  };
}

/** Hexes covered by a brush of size 1 (one hex) or 2 (a hex and its neighbours). */
export function brushHexes(q, r, n, size) {
  const out = [[q, r]];
  if (size > 1) out.push(...neighbours(q, r, n));
  return out;
}
