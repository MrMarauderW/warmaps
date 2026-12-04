// Planet surface maps: hex grids generated from the planet's type, its distance from the star
// and a seed. The same planet always gets the same map unless an editor asks for new terrain.
// Feature counts follow a bell curve, so most planets are moderately interesting and some are plain.

export const MAP_SIZES = { small: 16, medium: 32, large: 64 };
export const HEX = 10;                       // hex "radius" in map units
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
};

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
    const a = v(x0, y0) + (v(x0 + 1, y0) - v(x0, y0)) * tx;
    const b = v(x0, y0 + 1) + (v(x0 + 1, y0 + 1) - v(x0, y0 + 1)) * tx;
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
export function neighbours(q, r, n) {
  const odd = r & 1;
  const d = odd ? [[1, 0], [-1, 0], [0, -1], [1, -1], [0, 1], [1, 1]] : [[1, 0], [-1, 0], [-1, -1], [0, -1], [-1, 1], [0, 1]];
  return d.map(([dq, dr]) => [q + dq, r + dr]).filter(([a, b]) => a >= 0 && b >= 0 && a < n && b < n);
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

/**
 * Generate a planet map.
 * planet: { id, type, orbit, mapSize, mapSeed }
 */
export function generatePlanet(planet) {
  const n = MAP_SIZES[planet.mapSize] || MAP_SIZES.small;
  const type = planet.type || 'temperate';
  const r = rngFrom(`${planet.id}|${planet.mapSeed || 0}|${type}|${n}`);
  const { w: bw } = mapBounds(n);
  const heightN = fbm(r, bw, bw, 3), moistN = fbm(r, bw, bw, 2), varN = fbm(r, bw, bw, 5);
  // Distance from the star sets the base temperature: inner orbits hot, outer orbits cold.
  const orbit = Math.max(1, planet.orbit || 3);
  const baseT = Math.max(0, Math.min(1, 1.02 - (orbit - 1) * 0.15));
  const interest = Math.max(0.15, Math.min(1.9, 1 + 0.4 * bell(r))); // some planets end up plain

  const tiles = [];
  for (let row = 0; row < n; row++) {
    const lat = Math.abs(row / (n - 1) - 0.5) * 2;
    for (let q = 0; q < n; q++) {
      const [x, y] = hexCenter(q, row);
      let h = heightN(x, y);
      h = Math.max(0, Math.min(1, (h - 0.5) * 1.9 + 0.5)); // stretch contrast
      const m = moistN(x, y), v = varN(x, y);
      const t = baseT - lat * 0.5 - Math.max(0, h - 0.6) * 0.4 + (v - 0.5) * 0.1;
      let terrain;
      if (type === 'gas') {
        const band = Math.floor(((row / n) * 6 + (h - 0.5) * 1.4 + 6) % 4) + 1;
        terrain = `band${band}`;
      } else terrain = classify(type, h, m, t, v);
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
    const seen = new Set([`${cur.q},${cur.r}`]);
    for (let step = 0; step < n * 2; step++) {
      const next = neighbours(cur.q, cur.r, n).map(([a, b]) => at(a, b)).filter(x => !seen.has(`${x.q},${x.r}`)).sort((a, b) => a.h - b.h)[0];
      if (!next) break;
      path.push([next.q, next.r]); seen.add(`${next.q},${next.r}`);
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
  const place = (kind, ok) => {
    const cands = tiles.filter(x => !x.feature && ok(x));
    if (!cands.length) return;
    const c = cands[Math.floor(r() * cands.length)];
    c.feature = kind;
    if (kind === 'volcano') neighbours(c.q, c.r, n).forEach(([a, b]) => { if (r() < 0.35) at(a, b).terrain = 'lava'; });
    if (kind === 'oasis') { c.terrain = 'grass'; neighbours(c.q, c.r, n).forEach(([a, b]) => { if (r() < 0.5) at(a, b).terrain = 'grass'; }); }
  };
  const land = x => !WATER.has(x.terrain);
  const flat = x => land(x) && !HIGH.has(x.terrain);
  const rules = {
    city: flat, hive: x => x.terrain === 'sprawl' || flat(x), ruins: land, tomb: x => flat(x),
    volcano: x => HIGH.has(x.terrain) || x.h > 0.6, crater: land, oasis: x => ['desert', 'dunes'].includes(x.terrain),
    station: () => true, storm: () => true, outpost: flat,
  };
  for (const [kind, mean] of Object.entries(means)) {
    if (!FEATURES[kind]) continue;
    const k = countFor(r, mean, scale);
    for (let i = 0; i < k; i++) place(kind, rules[kind] || land);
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
const hexD = (q, r) => { const [cx, cy] = hexCenter(q, r); return `M${(cx + HEX_VERTS[0][0]).toFixed(2)} ${(cy + HEX_VERTS[0][1]).toFixed(2)}${HEX_PATH}`; };
// Edge k runs from vertex k to k+1: 0 E, 1 SE, 2 SW, 3 W, 4 NW, 5 NE.
function neighbourDir(q, r, k) {
  const odd = r & 1;
  const d = odd ? [[1, 0], [1, 1], [0, 1], [-1, 0], [0, -1], [1, -1]] : [[1, 0], [0, 1], [-1, 1], [-1, 0], [-1, -1], [0, -1]];
  return [q + d[k][0], r + d[k][1]];
}
function edgeD(q, r, k) {
  const [cx, cy] = hexCenter(q, r), a = HEX_VERTS[k], b = HEX_VERTS[(k + 1) % 6];
  return `M${(cx + a[0]).toFixed(2)} ${(cy + a[1]).toFixed(2)}L${(cx + b[0]).toFixed(2)} ${(cy + b[1]).toFixed(2)}`;
}
/** Outline edges between hexes whose group differs. groupOf(q, r) -> key or null (outside). */
function borders(n, groupOf, only) {
  const out = {};
  for (let r = 0; r < n; r++) for (let q = 0; q < n; q++) {
    const g = groupOf(q, r);
    if (only && !only(g)) continue;
    for (let k = 0; k < 6; k++) {
      const [nq, nr] = neighbourDir(q, r, k);
      const inside = nq >= 0 && nr >= 0 && nq < n && nr < n;
      const ng = inside ? groupOf(nq, nr) : '__edge';
      if (ng !== g) (out[g] ||= []).push(edgeD(q, r, k));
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

export function mapDefs(factions = []) {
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
    <linearGradient id="brass" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#d8b46a"/><stop offset=".5" stop-color="#8a6a36"/><stop offset="1" stop-color="#c9a052"/></linearGradient>
    <symbol id="f-city" viewBox="0 0 20 20"><path d="M3 17V10h4v7M8 17V6l2-2 2 2v11M13 17v-7h4v7M2 17.5h16" fill="${PARCH}" stroke="${INK}" stroke-width="1.2" stroke-linejoin="round"/><path d="M10 4V1.5" stroke="${INK}" stroke-width="1"/></symbol>
    <symbol id="f-hive" viewBox="0 0 20 20"><path d="M7 18V7l3-5 3 5v11zM4 18v-7h3M13 11h3v7M2.5 18.5h15" fill="#b9b2a2" stroke="${INK}" stroke-width="1.2" stroke-linejoin="round"/><path d="M9 9h2M9 12h2M9 15h2" stroke="#e6c27a" stroke-width="1"/></symbol>
    <symbol id="f-ruins" viewBox="0 0 20 20"><path d="M2.5 17h15M5 17V8.5h3M6 8.5v-1.5M9.5 17v-5.5l1.5-1M14 17V8l2 1.5M15.5 17v-3" fill="none" stroke="${INK}" stroke-width="2.4" stroke-linecap="round"/><path d="M2.5 17h15M5 17V8.5h3M9.5 17v-5.5l1.5-1M14 17V8l2 1.5M15.5 17v-3" fill="none" stroke="${PARCH}" stroke-width="1" stroke-linecap="round"/></symbol>
    <symbol id="f-tomb" viewBox="0 0 20 20"><path d="M1.5 17.5L10 2.5l8.5 15z" fill="#3a4a40" stroke="${INK}" stroke-width="1.2"/><path d="M10 2.5v15M5.5 10.5h9" stroke="#7fe0a8" stroke-width=".9"/></symbol>
    <symbol id="f-volcano" viewBox="0 0 20 20"><path d="M1.5 18L7.5 6h5l6 12z" fill="#4a3a33" stroke="${INK}" stroke-width="1.2"/><path d="M7.5 6l2.5 4 2.5-4" fill="#e0521f" stroke="${INK}" stroke-width=".8"/><path d="M9 4.5l1-3 1 3" fill="none" stroke="#e0521f" stroke-width="1.2"/></symbol>
    <symbol id="f-crater" viewBox="0 0 20 20"><circle cx="10" cy="10" r="7.5" fill="#6d6559" stroke="${INK}" stroke-width="1.2"/><path d="M5 12a6 6 0 0 0 9 2" fill="none" stroke="${PARCH}" stroke-opacity=".7" stroke-width="1"/><circle cx="10.5" cy="10.5" r="3.5" fill="#4a443c"/></symbol>
    <symbol id="f-oasis" viewBox="0 0 20 20"><ellipse cx="10" cy="14" rx="6" ry="3.5" fill="#3c5c63" stroke="${INK}" stroke-width="1"/><path d="M10 14V5M10 6c-3-1.5-5-.5-6 1.5M10 6c3-1.5 5-.5 6 1.5M10 5c-1-2-3-2.5-4-2" fill="none" stroke="${INK}" stroke-width="1.4" stroke-linecap="round"/></symbol>
    <symbol id="f-station" viewBox="0 0 20 20"><circle cx="10" cy="10" r="6.5" fill="none" stroke="${INK}" stroke-width="1.4"/><path d="M10 2.5l3 7.5-3 7.5-3-7.5z" fill="${PARCH}" stroke="${INK}" stroke-width="1.1"/></symbol>
    <symbol id="f-storm" viewBox="0 0 20 20"><circle cx="10" cy="10" r="8" fill="#5a3420" fill-opacity=".85" stroke="${INK}" stroke-width="1"/><path d="M10 10m-5 0a5 5 0 1 0 5-5M10 10m-2.4 0a2.4 2.4 0 1 1 2.4 2.4" fill="none" stroke="${PARCH}" stroke-width="1.3"/></symbol>
    <symbol id="f-outpost" viewBox="0 0 20 20"><path d="M5.5 18V3" stroke="${INK}" stroke-width="1.6"/><path d="M5.5 3.5h10l-3 3.2 3 3.3h-10z" fill="#9e2b25" stroke="${INK}" stroke-width="1.1"/><path d="M3 18h6" stroke="${INK}" stroke-width="1.6"/></symbol>`;
}

const WATERISH = new Set(['deep', 'water', 'lake', 'lava', 'sludge']);

/**
 * SVG for the whole map.
 * opts: { selected: {q, r}, territory: { "q,r": factionId }, factions: [{id, safe, color, name}], title, subtitle }
 */
export function planetSVG(map, opts = {}) {
  const n = map.n, b = mapBounds(n);
  const tile = (q, r) => map.tiles[r * n + q];
  const groups = {};
  const relief = [];
  for (const t of map.tiles) {
    (groups[t.terrain] ||= []).push(hexD(t.q, t.r));
    const [cx, cy] = hexCenter(t.q, t.r);
    if (t.terrain === 'mountain' || t.terrain === 'mesa' || t.terrain === 'peak') {
      const cap = t.terrain === 'peak' ? `<path d="M${(cx - 2.6).toFixed(1)} ${(cy - 2.4).toFixed(1)}L${(cx - 0.6).toFixed(1)} ${(cy - 6.4).toFixed(1)}L${(cx + 1.6).toFixed(1)} ${(cy - 2.8).toFixed(1)}" fill="#f2ede2" stroke="none"/>` : '';
      relief.push(`<path d="M${(cx - 6.5).toFixed(1)} ${(cy + 4).toFixed(1)}L${(cx - 0.6).toFixed(1)} ${(cy - 6.4).toFixed(1)}L${(cx + 5.5).toFixed(1)} ${(cy + 4).toFixed(1)}Z" fill="${t.terrain === 'mesa' ? '#8b5739' : '#7d7166'}" stroke="${INK}" stroke-width=".9" stroke-linejoin="round"/><path d="M${(cx - 0.6).toFixed(1)} ${(cy - 6.4).toFixed(1)}L${(cx + 5.5).toFixed(1)} ${(cy + 4).toFixed(1)}L${(cx + 1).toFixed(1)} ${(cy + 4).toFixed(1)}Z" fill="${INK}" fill-opacity=".35"/>${cap}`);
    } else if (t.terrain === 'hills') {
      relief.push(`<path d="M${(cx - 5).toFixed(1)} ${(cy + 2.5).toFixed(1)}q2.5-5 5 0q2.5-4 5 0" fill="none" stroke="${INK}" stroke-opacity=".6" stroke-width=".9"/>`);
    }
  }
  let o = `<g class="chart">`;
  // frame
  o += `<rect x="-14" y="-34" width="${(b.w + 28).toFixed(1)}" height="${(b.h + 48).toFixed(1)}" rx="3" fill="#120d08" stroke="url(#brass)" stroke-width="3"/>`;
  o += `<rect x="-7" y="-7" width="${(b.w + 14).toFixed(1)}" height="${(b.h + 14).toFixed(1)}" fill="none" stroke="#8a6a36" stroke-width="1"/>`;
  for (const [x, y] of [[-14, -34], [b.w + 14, -34], [-14, b.h + 14], [b.w + 14, b.h + 14]]) {
    o += `<g transform="translate(${x.toFixed(1)} ${y.toFixed(1)})"><rect x="-6" y="-6" width="12" height="12" fill="#120d08" stroke="url(#brass)" stroke-width="2" transform="rotate(45)"/><circle r="2" fill="#c9a052"/></g>`;
  }
  // terrain
  o += '<g class="terrain">';
  for (const [k, paths] of Object.entries(groups)) {
    const d = paths.join(''), c = TERRAIN[k]?.color || '#777';
    o += `<path d="${d}" fill="${c}" stroke="${c}" stroke-width=".5"/>`;
    if (TEXTURE[k]) o += `<path d="${d}" fill="url(#t-${TEXTURE[k]})"/>`;
  }
  o += `<path class="hexgrid" d="${map.tiles.map(t => hexD(t.q, t.r)).join('')}"/>`;
  // coastlines: inked where land meets liquid
  const coast = borders(n, (q, r) => (WATERISH.has(tile(q, r).terrain) ? 'w' : 'l'), g => g === 'l');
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
    const edges = borders(n, (q, r) => (fac[terr[`${q},${r}`]] ? terr[`${q},${r}`] : null), g => g !== null);
    for (const [fid, segs] of Object.entries(edges)) {
      o += `<path d="${segs.join('')}" fill="none" stroke="${INK}" stroke-width="3.4" stroke-linecap="round"/><path d="${segs.join('')}" fill="none" stroke="${fac[fid].color}" stroke-width="1.8" stroke-linecap="round"/>`;
    }
    o += '</g>';
  }
  // features
  const fs = 16 * Math.min(2.2, Math.max(1, n / 24));
  o += '<g class="features">' + map.tiles.filter(t => t.feature).map(t => {
    const [cx, cy] = hexCenter(t.q, t.r);
    return `<use href="#f-${t.feature}" x="${(cx - fs / 2).toFixed(1)}" y="${(cy - fs / 2).toFixed(1)}" width="${fs.toFixed(1)}" height="${fs.toFixed(1)}"><title>${FEATURES[t.feature].name}</title></use>`;
  }).join('') + '</g>';
  // aged paper + vignette
  o += `<rect x="0" y="0" width="${b.w.toFixed(1)}" height="${b.h.toFixed(1)}" filter="url(#paper)" style="mix-blend-mode:multiply" opacity=".45" pointer-events="none"/>`;
  o += `<rect x="0" y="0" width="${b.w.toFixed(1)}" height="${b.h.toFixed(1)}" fill="url(#vignette)" pointer-events="none"/>`;
  // title cartouche + compass
  if (opts.title) {
    const tw = Math.min(b.w * 0.8, 40 + opts.title.length * 11);
    o += `<g class="cartouche" transform="translate(${(b.w / 2).toFixed(1)} -20)"><path d="M${-tw / 2 - 10} 0l10 -11h${tw}l10 11l-10 11h${-tw}z" fill="#120d08" stroke="url(#brass)" stroke-width="2"/><text y="5" text-anchor="middle">${opts.title}</text></g>`;
  }
  const cr = Math.max(14, b.w * 0.045);
  o += `<g class="compass" transform="translate(${(cr * 2).toFixed(1)} ${(b.h + 14).toFixed(1)})" opacity=".85"><circle r="${cr}" fill="#120d08" fill-opacity=".55" stroke="url(#brass)" stroke-width="1.5"/>${[0, 90, 180, 270].map(a => `<path d="M0 ${-cr * 0.95}L${cr * 0.18} 0L0 ${cr * 0.18}L${-cr * 0.18} 0Z" fill="${a === 0 ? '#c9a052' : PARCH}" stroke="${INK}" stroke-width=".6" transform="rotate(${a})"/>`).join('')}<text y="${(-cr * 1.12).toFixed(1)}" text-anchor="middle" font-size="${(cr * 0.5).toFixed(1)}">N</text></g>`;
  o += '</g>';
  if (opts.selected) o += `<path class="hexsel" d="${hexD(opts.selected.q, opts.selected.r)}"/>`;
  return o;
}

export function summary(map, territory = {}) {
  const counts = {}, feats = {}, held = {};
  map.tiles.forEach(t => { counts[t.terrain] = (counts[t.terrain] || 0) + 1; if (t.feature) feats[t.feature] = (feats[t.feature] || 0) + 1; });
  for (const [key, fid] of Object.entries(territory)) { const [q, r] = key.split(',').map(Number); if (q < map.n && r < map.n) held[fid] = (held[fid] || 0) + 1; }
  const total = map.tiles.length;
  const merged = [];
  for (const [k, c] of Object.entries(counts).sort((a, b) => b[1] - a[1])) {
    const name = TERRAIN[k]?.name || k, prev = merged.find(x => x.name === name);
    if (prev) prev.pct += Math.round((c / total) * 100);
    else merged.push({ key: k, name, color: TERRAIN[k]?.color, pct: Math.round((c / total) * 100) });
  }
  return {
    terrain: merged,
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
