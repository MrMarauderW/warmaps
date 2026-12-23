// What each army's Story journal does to its map: omens on worlds (the choice made for each one, and its state),
// the army's household, its battle-driven bar, and the marks its defeats leave. All artwork is original.
// The Chaos Knights' own are in flair.js. Only the viewer who keeps the journal sees these.
import { raceById } from './races.js';

const f1 = v => v.toFixed(1);
const TAU = Math.PI * 2;
const at = (a, d) => `${f1(Math.cos(a) * d)} ${f1(Math.sin(a) * d)}`;
// One repeating animation. type: only for transforms.
const anim = (name, values, times, dur, begin = 0, type = '') => `<animate${type ? 'Transform' : ''} attributeName="${name}"${type ? ` type="${type}"` : ''} values="${values}"${times ? ` keyTimes="${times}"` : ''} dur="${f1(dur)}s" begin="${f1(begin)}s" repeatCount="indefinite"/>`;
const fade = (values, times, dur, begin) => anim('opacity', values, times, dur, begin);
const spin = (inner, dur, back = false) => `<g>${inner}${anim('transform', back ? '360;0' : '0;360', '', dur, 0, 'rotate')}</g>`;
const put = (x, y, inner, s = 1) => `<g transform="translate(${f1(x)} ${f1(y)}) scale(${s.toFixed(2)})">${inner}</g>`;
const times = (n, fn) => Array.from({ length: n }, (_, i) => fn(i)).join('');
// Points around the top of a circle, leaving the bottom clear for names.
const topArc = (i, n) => Math.PI * (0.88 + (i / (n - 1)) * 1.24);
// Soft light without a blur filter (blur is slow when things move): two see-through discs.
const glow = (r, c) => `<circle r="${f1(r)}" fill="${c}" opacity=".12"/><circle r="${f1(r * 0.55)}" fill="${c}" opacity=".18"/>`;
const smoke = (n, r, c, rise = 24) => times(n, i => `<circle r="3" fill="${c}" opacity="0"><animateMotion path="M0 0q${f1(-4 - r() * 4)} ${f1(-rise * 0.4)} ${f1(6 + r() * 6)} ${-rise}" dur="5s" begin="${f1(-(i / n) * 5)}s" repeatCount="indefinite"/>${anim('r', '2;6', '', 5, -(i / n) * 5)}${fade('0;.5;.3;0', '0;.2;.7;1', 5, -(i / n) * 5)}</circle>`);
// A ship on a lane, nose first. trip: the share of the cycle spent moving (it is out of sight for the rest).
function shipRun(race, l, r, { s, dur, fill, line, trail, trip = 1, side = 0, begin = -(r() * dur) }) {
  const len = Math.hypot(l[2] - l[0], l[3] - l[1]) || 1, ox = (-(l[3] - l[1]) / len) * side, oy = ((l[2] - l[0]) / len) * side;
  const ux = (l[2] - l[0]) * 0.14, uy = (l[3] - l[1]) * 0.14; // stay clear of the systems at both ends
  return `<g opacity="0"><path d="M${f1(-7 * s)} 0H${f1(-22 * s)}" stroke="${trail}" stroke-width="${f1(2.2 * s)}" opacity=".5" stroke-linecap="round"/>
    <g transform="scale(${(0.6 * s).toFixed(2)}) rotate(90) translate(-12 -12)"><path d="${raceById(race).ship}" fill="${fill}" stroke="${line}" stroke-width="1.6" stroke-linejoin="round"/></g>
    <animateMotion path="M${f1(l[0] + ux + ox)} ${f1(l[1] + uy + oy)}L${f1(l[2] - ux + ox)} ${f1(l[3] - uy + oy)}" rotate="auto" keyPoints="0;1;1" keyTimes="0;${trip};1" calcMode="linear" dur="${f1(dur)}s" begin="${f1(begin)}s" repeatCount="indefinite"/>
    ${fade('0;1;1;0;0', `0;${(trip * 0.12).toFixed(3)};${(trip * 0.88).toFixed(3)};${(trip * 0.999).toFixed(3)};1`, dur, begin)}</g>`;
}

/* ---------- Imperium ---------- */
const candle = (h, seed) => `<rect x="-1.6" y="${-h}" width="3.2" height="${h}" fill="#d8ccb0" stroke="#2a1d10" stroke-width=".6"/><path d="M0 ${-h - 6}C2 ${-h - 3} 1.8 ${-h} 0 ${-h}C-1.8 ${-h} -2 ${-h - 3} 0 ${-h - 6}Z" fill="#ffcf6b">${anim('opacity', '1;.6;.95;.7;1', '', 1.1 + seed * 0.3)}</path>`;
const imperium = {
  // Votive candles on either side of every world we hold.
  base: (w, R) => put(w.x - R * 1.05, w.y + 12, glow(9, '#ffb44a') + candle(11, 0) + `<g transform="translate(-4.5 0)">${candle(7, 1)}</g>`) + put(w.x + R * 1.05, w.y + 12, glow(9, '#ffb44a') + candle(9, 2)),
  marks: {
    // Star shells climb and hang over the trenches.
    'Trench lines': (R, r) => times(3, i => { const x = (i - 1) * R * 0.7 + (r() - 0.5) * 8, d = 5 + r() * 2, b = -(r() * d); return `<g opacity="0"><path d="M0 5V12" stroke="#ffd27a" stroke-width="1" opacity=".6"/>${glow(7, '#ffe9a8')}<circle r="2" fill="#fff4cc"/>${anim('transform', `${f1(x)} ${f1(-R * 0.3)};${f1(x + 3)} ${f1(-R * 1.45)};${f1(x + 9)} ${f1(-R * 1.1)}`, '0;.3;1', d, b, 'translate')}${fade('0;1;1;0', '0;.1;.75;1', d, b)}</g>`; }),
    // Drop pods burn in from orbit.
    'Orbital drop zone': (R, r) => times(4, i => { const x = (i - 1.5) * R * 0.45, d = 5.5, b = -(i * 0.35 + r()); return `<g opacity="0"><path d="M0 0L12 -26" stroke="#ff9a3c" stroke-width="3" stroke-linecap="round" opacity=".45"/><path d="M-2.5 -3H2.5L3.5 3L0 5L-3.5 3Z" fill="#c9b48a" stroke="#0e0a06" stroke-width=".8"/>${anim('transform', `${f1(x + 30)} ${f1(-R * 1.9)};${f1(x)} ${f1(-R * 0.35)};${f1(x)} ${f1(-R * 0.35)}`, '0;.22;1', d, b, 'translate')}${fade('0;1;1;0;0', '0;.04;.22;.3;1', d, b)}</g>`; }),
    // A crown of holy fire.
    'Holy shrine': (R, r) => times(9, i => { const a = topArc(i, 9), d = 1.2 + r(); return `<g transform="translate(${at(a, R)}) rotate(${f1((a * 180) / Math.PI + 90)})"><path d="M0 -10C3 -5 2.5 0 0 1C-2.5 0 -3 -5 0 -10Z" fill="#ffb02e" stroke="#7a1a14" stroke-width=".7">${anim('transform', '1 1;.85 1.25;1.1 .85;1 1', '', d, -r(), 'scale')}</path></g>`; }),
    // A great cog, turning.
    'Great forge': R => spin(`<circle r="${f1(R)}" fill="none" stroke="#b5432e" stroke-width="2.5" opacity=".85"/><path d="${times(16, i => { const a = (i / 16) * TAU; return `M${at(a, R)}L${at(a, R + 6)}`; })}" stroke="#b5432e" stroke-width="5" opacity=".85"/><path d="${times(4, i => `M${at((i * TAU) / 4, R * 0.78)}L${at((i * TAU) / 4, R)}`)}" stroke="#c9a052" stroke-width="2"/>`, 26),
    // A cold red eye that sweeps and never blinks.
    'Watch post': R => `<circle r="${f1(R)}" fill="none" stroke="#c0392b" stroke-width="1.2" stroke-dasharray="2 5"/>` + spin(`<path d="M0 0L${at(-0.28, R * 1.25)}A${f1(R * 1.25)} ${f1(R * 1.25)} 0 0 1 ${at(0.28, R * 1.25)}Z" fill="#e0301a" opacity=".22"/><circle cx="${f1(R)}" r="2.6" fill="#ff5a3c"/>`, 9),
  },
  states: {
    // An auspex mast on watch: it pings, listens, and pings again.
    Watched: R => `<g transform="translate(0 ${f1(-R * 1.12)})"><path d="M-5 8L0 -8L5 8M-3 2H3" fill="none" stroke="#1a140e" stroke-width="4" stroke-linejoin="round"/><path d="M-5 8L0 -8L5 8M-3 2H3" fill="none" stroke="#e3c27a" stroke-width="1.8" stroke-linejoin="round"/>${times(2, i => `<path d="M-6 -11A8 8 0 0 1 6 -11" fill="none" stroke="#ffd98a" stroke-width="1.8" stroke-linecap="round" opacity="0">${anim('transform', '1;2.4', '', 3, -i * 0.5, 'scale')}${fade('0;.9;0;0', '0;.15;.6;1', 3, -i * 0.5)}</path>`)}<circle cy="-9" r="2.2" fill="#ffd98a">${fade('1;.3;1', '', 3, 0)}</circle></g>`,
    // Taken back: the banner goes up again, over ground that is still smoking.
    Reclaimed: (R, r) => `<g transform="translate(${f1(-R * 0.75)} ${f1(-R * 0.75)})">${smoke(2, r, '#9a948a')}</g><g transform="translate(0 ${f1(-R * 0.95)})"><path d="M0 8V-26" stroke="#1a140e" stroke-width="4"/><path d="M0 8V-26" stroke="#c9a052" stroke-width="2"/><path d="M0 -25H20L15 -18.5L20 -12H0Z" fill="#9e2b25" stroke="#e3c27a" stroke-width="1.4" stroke-linejoin="round">${anim('transform', '0;-7;2;0', '', 2.6, 0, 'skewY')}</path></g>`,
    Contested: R => `<circle r="${f1(R * 1.2)}" fill="none" stroke="#ff5a3c" stroke-width="3" stroke-dasharray="12 8" opacity="0">${fade('0;.85;0;0', '0;.15;.4;1', 2.2)}</circle>`,
    Fortified: R => `<path d="${times(9, i => { const a = topArc(i, 9), b = 0.075; return `M${at(a - b, R * 1.2)}L${at(a - b, R * 1.38)}L${at(a + b, R * 1.38)}L${at(a + b, R * 1.2)}Z`; })}" fill="#8a6a36" stroke="#1a140e" stroke-width="1"/><path d="M${at(topArc(0, 9), R * 1.2)}A${f1(R * 1.2)} ${f1(R * 1.2)} 0 1 1 ${at(topArc(8, 9), R * 1.2)}" fill="none" stroke="#c9a052" stroke-width="2.4"/>`,
    Lost: (R, r) => `<g transform="translate(0 ${f1(-R)})"><rect x="-2" y="-9" width="4" height="9" fill="#7a7264" stroke="#1a140e" stroke-width=".7"/><g transform="translate(0 -10)">${smoke(3, r, '#9a948a')}</g></g><path d="M${at(topArc(0, 9), R)}A${f1(R)} ${f1(R)} 0 0 1 ${at(-2.1, R)}M${at(-1, R)}A${f1(R)} ${f1(R)} 0 0 1 ${at(topArc(8, 9), R)}" fill="none" stroke="#6b5f4a" stroke-width="2" stroke-dasharray="5 4"/>`,
  },
  // High Faith lights a beacon; low Faith lets the candles gutter.
  bar: (w, R, r, v) => (v >= 6.5 ? put(w.x, w.y, `<path d="M-3 -18L-11 ${f1(-R * 2.6)}H11L3 -18Z" fill="#ffd98a" opacity=".2">${fade('.12;.3;.12', '', 4 + r())}</path><path d="M0 -18V${f1(-R * (v >= 8.5 ? 2.9 : 2.1))}" stroke="#fff1c9" stroke-width="${v >= 8.5 ? 3 : 1.6}" opacity=".7"/>`) : v < 3 ? put(w.x - R * 1.05, w.y - 4, smoke(2, r, '#8a8478')) : ''),
  // Crusade: warships push up the lanes. Garrison: searchlights. Purge: the enemy next door is judged.
  house(h, { hunts, targets, worlds, r, s, R }) {
    if (h === 'crusade') return hunts.slice(0, 3).map(l => [0, 1, 2].map(i => shipRun('imperium', l, r, { s: s * (i ? 0.95 : 1.4), dur: 26, fill: i ? '#a8916a' : '#e8cf96', line: '#1a140e', trail: '#ffb44a', trip: 0.8, side: [0, 13, -13][i] * s, begin: -4 - (i ? 0.7 : 0) })).join('')).join('');
    if (h === 'garrison') return worlds.slice(0, 7).map((w, k) => put(w.x, w.y - 14, [-1, 1].map(g => `<g><path d="M0 0L-7 ${f1(-R * 1.9)}H7Z" fill="#fff1c9" opacity=".16"/>${anim('transform', `${g * 12};${g * 48};${g * 12}`, '', 7 + k * 0.6, -k, 'rotate')}</g>`).join(''))).join('');
    return targets.slice(0, 6).map(t => put(t.x, t.y, `<g opacity="0"><circle r="${f1(R * 0.95)}" fill="none" stroke="#b3261a" stroke-width="4"/><path d="M${f1(-R * 0.67)} ${f1(-R * 0.67)}L${f1(R * 0.67)} ${f1(R * 0.67)}" stroke="#b3261a" stroke-width="4"/>${anim('transform', '1.7;1;1;1', '0;.08;.9;1', 8, 0, 'scale')}${fade('0;.8;.65;0;0', '0;.08;.4;.55;1', 8, 0)}</g>`)).join('');
  },
  // A row of candles for the fallen.
  loss: () => times(5, i => `<g transform="translate(${(i - 2) * 6} ${i % 2 ? 1 : 0})">${candle(6 + ((i * 3) % 5), i)}</g>`) + `<path d="M-16 1.5H16" stroke="#1a140e" stroke-width="2"/>`,
};

/* ---------- Necrons ---------- */
const G = '#46f08a';
const necron = {
  marks: {
    // Broken pieces drift apart, then remember their shape.
    'Resurrection crypt': (R, r) => times(8, i => { const a = topArc(i, 8), d = 6, dx = (r() - 0.5) * 30, dy = (r() - 0.5) * 30; return `<g transform="translate(${at(a, R)}) rotate(${f1((a * 180) / Math.PI + 90)})"><path d="M-7 -3H7L5 3H-5Z" fill="#12281c" stroke="${G}" stroke-width="1.3">${anim('transform', `${f1(dx)} ${f1(dy)};0 0;0 0;${f1(dx)} ${f1(dy)}`, '0;.35;.8;1', d, 0, 'translate')}</path></g>`; }),
    // Scarabs pour out in a living ring.
    'Canoptek hive': (R, r) => [0, 1].map(k => spin(times(9, i => { const a = (i / 9) * TAU + r() * 0.4, q = R * (0.92 + k * 0.22 + r() * 0.1); return `<g transform="translate(${at(a, q)}) rotate(${f1((a * 180) / Math.PI + (k ? 180 : 0))})"><ellipse rx="1.8" ry="2.7" fill="#0b1a10" stroke="${G}" stroke-width="1"/></g>`; }), 15 + k * 6, !!k)).join(''),
    // Four pylons charge in turn and fire skyward.
    'Gauss battery': R => times(4, i => { const a = topArc(i, 4); return `<g transform="translate(${at(a, R)}) rotate(${f1((a * 180) / Math.PI + 90)})"><path d="M-4 6L-1.5 -9H1.5L4 6Z" fill="#12281c" stroke="${G}" stroke-width="1.2"/><path d="M0 -10V-34" stroke="#d9ffe6" stroke-width="2" opacity="0">${fade('0;1;0;0', '0;.04;.12;1', 4, -i)}</path><circle cy="-9" r="2.2" fill="${G}">${fade('.3;1;.3;.3', '0;.04;.12;1', 4, -i)}</circle></g>`; }),
    // A star-god's shard, caged and furious.
    'Star-god shard': R => `<g>${glow(R * 0.75, '#b8fff0')}${anim('transform', '1;1.25;.9;1.1;1', '', 3.1, 0, 'scale')}</g>` + spin(`<rect x="${f1(-R * 0.75)}" y="${f1(-R * 0.75)}" width="${f1(R * 1.5)}" height="${f1(R * 1.5)}" fill="none" stroke="${G}" stroke-width="1.6"/>`, 20) + spin(`<rect x="${f1(-R * 0.75)}" y="${f1(-R * 0.75)}" width="${f1(R * 1.5)}" height="${f1(R * 1.5)}" fill="none" stroke="#1fd6c0" stroke-width="1.2" stroke-dasharray="8 5"/>`, 14, true),
    // The old throne: a crown of tall rays.
    Crownworld: R => `<path d="${times(9, i => { const a = topArc(i, 9), h = [1.2, 1.32, 1.24, 1.44, 1.62, 1.44, 1.24, 1.32, 1.2][i]; return `M${at(a - 0.06, R)}L${at(a, R * h)}L${at(a + 0.06, R)}Z`; })}" fill="#1a3a28" stroke="${G}" stroke-width="1.2" stroke-linejoin="round">${fade('.65;1;.65', '', 5)}</path>`,
  },
  // Every tomb world wears its awakening: one quarter lit for each stage.
  states: Object.fromEntries([['Dormant', 0], ['Stirring', 1], ['Awakening', 2], ['Fully awakened', 4]].map(([name, lit]) => [name, R => times(4, i => { const a = -Math.PI / 2 + (i * TAU) / 4; return `<path d="M${at(a + 0.12, R * 0.72)}A${f1(R * 0.72)} ${f1(R * 0.72)} 0 0 1 ${at(a + TAU / 4 - 0.12, R * 0.72)}" fill="none" stroke="${i < lit ? '#9effc8' : '#1f5a3c'}" stroke-width="${i < lit ? 3 : 1.5}">${i < lit ? fade('.6;1;.6', '', 3, -i * 0.4) : ''}</path>`; })
    + (lit === 4 ? `<path d="M-5 -18L-13 ${f1(-R * 2.4)}H13L5 -18Z" fill="${G}" opacity=".2">${fade('.14;.32;.14', '', 3)}</path><path d="M0 -18V${f1(-R * 2.4)}" stroke="#d9ffe6" stroke-width="1.6" opacity=".8"/>` : lit === 0 ? `<circle r="${f1(R * 0.4)}" fill="none" stroke="#2c6a4a" stroke-width="1" opacity="0">${fade('0;.8;0', '0;.5;1', 9)}</circle>` : '')])
    .concat([['Desecrated', R => `<path d="${times(4, i => { const a = -Math.PI / 2 + (i * TAU) / 4; return `M${at(a + 0.2, R * 0.72)}L${at(a + 0.55, R * 0.8)}L${at(a + 0.75, R * 0.64)}L${at(a + 1.2, R * 0.74)}`; })}" fill="none" stroke="#ff5e4a" stroke-width="1.8">${fade('.8;.1;.7;.7;.05;.8', '0;.1;.15;.6;.65;1', 4)}</path>`]])),
  // Monoliths rise and circle as the Great Awakening goes on.
  bar: (w, R, r, v) => { const n = v >= 8.5 ? 3 : v >= 6 ? 2 : v >= 3 ? 1 : 0; return n ? put(w.x, w.y, spin(times(n, i => `<g transform="rotate(${(i * 360) / n}) translate(${f1(R * 1.45)} 0)"><path d="M-5 6L-3 -7H3L5 6Z" fill="#0b1a12" stroke="${G}" stroke-width="1.3"/><circle cy="-1" r="1.8" fill="#d9ffe6"/></g>`), 48)) : ''; },
  // Conquerors call down storms, hoarders lock their worlds in time, reapers leave crimson scythe-marks.
  house(h, { targets, worlds, r, R }) {
    if (h === 'conquerors') return targets.slice(0, 6).map(t => put(t.x, t.y, times(2, i => { let x = (r() - 0.5) * 40, d = `M${f1(x)} ${f1(-R * 1.9)}`; for (let k = 1; k < 5; k++) { x = x * 0.6 + (r() - 0.5) * 18; d += `L${f1(x)} ${f1(-R * 1.9 + k * R * 0.42)}`; } const u = 4 + r() * 3; return `<g opacity="0"><path d="${d}" fill="none" stroke="${G}" stroke-width="5" opacity=".3"/><path d="${d}" fill="none" stroke="#e8fff0" stroke-width="1.5"/>${fade('0;1;.2;1;0;0', '0;.02;.04;.06;.12;1', u, -(r() * u) - i)}</g>`; }))).join('');
    if (h === 'hoarders') return worlds.slice(0, 7).map(w => put(w.x, w.y, `<g><path d="${times(12, i => `M${at((i / 12) * TAU, R * 1.16)}L${at((i / 12) * TAU, R * (i % 3 ? 1.24 : 1.32))}`)}" stroke="#e3c46a" stroke-width="2"/><circle r="${f1(R * 1.16)}" fill="none" stroke="#e3c46a" stroke-width="1.2"/><animateTransform attributeName="transform" type="rotate" values="${Array.from({ length: 13 }, (_, i) => i * 30).join(';')}" calcMode="discrete" dur="24s" repeatCount="indefinite"/></g>`)).join('');
    return worlds.slice(0, 7).map(w => put(w.x, w.y, times(2, i => `<g opacity="0"><path d="M${at(-2.6, R * 1.28)}A${f1(R * 1.28)} ${f1(R * 1.28)} 0 0 1 ${at(-0.6, R * 1.28)}A${f1(R * 1.5)} ${f1(R * 1.5)} 0 0 0 ${at(-2.6, R * 1.28)}Z" fill="#e0304a"/>${anim('transform', `${i * 180 - 60};${i * 180 + 70};${i * 180 + 70}`, '0;.3;1', 6, -i * 3, 'rotate')}${fade('0;.9;.7;0;0', '0;.08;.25;.4;1', 6, -i * 3)}</g>`))).join('');
  },
  // A tomb ship gliding to its prey, in no hurry at all.
  hunt: (l, r, s) => shipRun('necrons', l, r, { s: s * 1.4, dur: 34, fill: '#12281c', line: G, trail: G, trip: 0.9 }),
  // The fallen do not stay fallen: pieces crawl back together.
  loss: r => times(6, i => { const dx = (r() - 0.5) * 34, dy = (r() - 0.5) * 20; return `<path d="${['M-3 -9H3V-4H-3Z', 'M-5 -3H5L4 2H-5Z', 'M-8 -3L-6 4', 'M8 -3L6 4', 'M-3 3L-4 9', 'M3 3L4 9'][i]}" fill="#12281c" stroke="${G}" stroke-width="1.7" stroke-linecap="round">${anim('transform', `${f1(dx)} ${f1(dy)};${f1(dx)} ${f1(dy)};0 0;0 0;${f1(dx)} ${f1(dy)}`, '0;.25;.55;.92;1', 8, 0, 'translate')}${fade('.35;.35;1;1;.35', '0;.25;.55;.92;1', 8, 0)}</path>`; }),
};

/* ---------- Drukhari ---------- */
const V = '#c06cff', TEAL = '#3fe0c5', ROSE = '#ff4f8b';
const drukhari = {
  marks: {
    // Splinters fall on it from every side.
    'Kabal tribute': (R, r) => times(10, i => { const a = (i / 10) * TAU + r() * 0.3, d = 2.2 + r() * 1.5, b = -r() * d; return `<g transform="rotate(${f1((a * 180) / Math.PI)})"><path d="M0 0L9 -1.3L12 0L9 1.3Z" fill="${TEAL}" opacity="0">${anim('transform', `${f1(R * 1.7)} 0;${f1(R * 0.8)} 0;${f1(R * 0.8)} 0`, '0;.4;1', d, b, 'translate')}${fade('0;1;0;0', '0;.3;.42;1', d, b)}</path></g>`; }),
    // A ring of thrown blades that never lands.
    'Wych arena': R => spin(times(7, i => `<g transform="translate(${at((i / 7) * TAU, R)})">${spin('<path d="M0 -8C4 -4 4 2 1 7C2 1 0 -3 0 -8Z" fill="#ffd0e4" stroke="#8a0f3a" stroke-width=".9"/>', 1.3)}</g>`), 16),
    // Stitched shut, and not neatly.
    'Haemonculus harvest': (R, r) => `<path d="M${at(topArc(0, 9), R)}A${f1(R)} ${f1(R)} 0 1 1 ${at(topArc(8, 9), R)}" fill="none" stroke="#d8607a" stroke-width="1.6"/><path d="${times(17, i => { const a = topArc(i, 17) + (r() - 0.5) * 0.06; return `M${at(a - 0.04, R - 5)}L${at(a + 0.05, R + 5)}`; })}" stroke="#ffb0c4" stroke-width="1.7" stroke-linecap="round"/>${times(3, i => { const x = (i - 1) * R * 0.8, y0 = -Math.sqrt(R * R - x * x), d = 3 + r() * 2, b = -r() * d; return `<circle cx="${f1(x)}" r="2" fill="#9be04a" opacity="0">${anim('cy', `${f1(y0)};${f1(y0 + 5)};${f1(y0 + R)}`, '0;.5;1', d, b)}${fade('0;1;0', '0;.5;1', d, b)}</circle>`; })}`,
    // Something is out there, and there are several of it.
    'Beast hunt': (R, r) => times(6, i => { const a = topArc(i, 6) + (r() - 0.5) * 0.2, d = 4 + r() * 4; return `<g transform="translate(${at(a, R * (1.05 + r() * 0.35))})" opacity="0"><path d="M-6 -2L-1 1L-6 2Z M6 -2L1 1L6 2Z" fill="${i % 2 ? ROSE : '#ffe14a'}"/>${fade('0;1;1;0;1;0;0', '0;.05;.3;.32;.35;.6;1', d, -r() * d)}</g>`; }),
    // A thread of the Webway, pinned to this world.
    'Webway anchor': R => [0, 1].map(k => { let d = ''; for (let t = 0; t <= 1.001; t += 0.07) d += `${d ? 'L' : 'M'}${at(k * Math.PI + t * 4.6, R * (0.55 + t * 0.75))}`; return spin(`<path d="${d}" fill="none" stroke="${k ? V : TEAL}" stroke-width="1.9" stroke-linecap="round" opacity=".85"/>`, 13, true); }).join(''),
  },
  states: {
    Marked: R => `<path d="M${at(-2.5, R * 1.28)}L${at(0.64, R * 1.1)}M${at(-0.64, R * 1.28)}L${at(2.5, R * 1.1)}" stroke="${ROSE}" stroke-width="2" stroke-dasharray="${f1(R * 0.75)} ${f1(R * 0.95)}" stroke-linecap="round">${fade('.5;1;.5', '', 4)}</path>`,
    Scouted: R => spin(`<path d="M${at(-0.25, R * 1.25)}L${at(0, R * 1.36)}L${at(0.25, R * 1.25)}M${at(2.9, R * 1.25)}L${at(Math.PI, R * 1.36)}L${at(3.4, R * 1.25)}" fill="none" stroke="${TEAL}" stroke-width="1.8"/>`, 11),
    Raided: (R, r) => times(3, i => `<g transform="translate(${f1((i - 1) * R * 0.75)} ${f1(-R * (i === 1 ? 0.9 : 0.55))})">${smoke(2, r, '#7a5a92', 30)}<path d="M0 -8C3 -4 2.5 0 0 1C-2.5 0 -3 -4 0 -8Z" fill="${ROSE}">${anim('transform', '1 1;.8 1.3;1 1', '', 1 + i * 0.3, 0, 'scale')}</path></g>`),
    // Nothing left but the husk, and what is still leaking out of it.
    'Bled dry': (R, r) => `<circle r="${f1(R * 0.62)}" fill="none" stroke="#7a7280" stroke-width="3" stroke-dasharray="3 5"/>${times(8, i => { const a = (i / 8) * TAU + r() * 0.4, d = 4 + r() * 2, b = -r() * d; return `<g transform="rotate(${f1((a * 180) / Math.PI)})"><path d="M0 0C5 -4 10 4 16 0" fill="none" stroke="#e6c2ff" stroke-width="1.7" opacity="0">${anim('transform', `${f1(R * 0.6)} 0;${f1(R * 1.7)} 0`, '', d, b, 'translate')}${fade('0;.9;0', '0;.3;1', d, b)}</path></g>`; })}`,
    Abandoned: R => `<circle r="${f1(R)}" fill="none" stroke="#5a4a66" stroke-width="1.5" stroke-dasharray="2 9"/>`,
  },
  // The Thirst: from Hungering up, claws close on our own worlds.
  bar: (w, R, r, v) => { const n = v >= 8.5 ? 7 : v >= 6 ? 5 : v >= 4.5 ? 3 : 0; return n ? put(w.x, w.y, `<g>${times(n, i => `<path transform="rotate(${f1((i / n) * 360 - 90)})" d="M${f1(R * 1.9)} -7C${f1(R * 1.55)} -9 ${f1(R * 1.25)} -5 ${f1(R * 1.05)} 3C${f1(R * 1.3)} 0 ${f1(R * 1.6)} 0 ${f1(R * 1.9)} 3Z" fill="#ff5fc8" fill-opacity=".5" stroke="#ff9ade" stroke-width="1"/>`)}${anim('transform', '1.25;.96;1.25', '', 6, 0, 'scale')}${fade('.15;.85;.15', '', 6, 0)}</g>`) : ''; },
  // Kabal: whole raiding parties. Cult: duels on the enemy's doorstep. Coven: fumes from the vats.
  house(h, { hunts, targets, worlds, r, s, R }) {
    if (h === 'kabal') return hunts.slice(0, 4).map(l => [0, 1].map(i => shipRun('drukhari', l, r, { s: s * 0.95, dur: 7, fill: '#2a1238', line: V, trail: TEAL, trip: 0.4, side: (i ? 14 : -14) * s, begin: -1 - i * 0.25 })).join('')).join('');
    if (h === 'cult') return targets.slice(0, 6).map(t => put(t.x, t.y, times(3, i => `<g opacity="0"><path d="M${at(-1, R * 1.1)}A${f1(R * 1.1)} ${f1(R * 1.1)} 0 0 1 ${at(1, R * 1.1)}" fill="none" stroke="${i % 2 ? TEAL : ROSE}" stroke-width="3" stroke-linecap="round"/>${anim('transform', `${i * 120};${i * 120 + 170};${i * 120 + 170}`, '0;.25;1', 3.6, -i * 1.2, 'rotate')}${fade('0;1;0;0', '0;.12;.28;1', 3.6, -i * 1.2)}</g>`))).join('');
    return worlds.slice(0, 7).map(w => put(w.x, w.y, [-1, 0, 1].map(k => `<g transform="translate(${f1(k * R * 0.7)} ${f1(-R * 0.7)})">${smoke(2, r, k ? '#86c84a' : '#c86aa0', 34)}</g>`).join(''))).join('');
  },
  // Raiders dart out along the lane and are gone.
  hunt: (l, r, s) => shipRun('drukhari', l, r, { s: s * 1.25, dur: 7, fill: '#3a1a4c', line: '#e0b0ff', trail: V, trip: 0.4, begin: -1.2 }),
  // A skiff that didn't make it home.
  loss: r => `<path d="M-14 4L-3 -3L-1 3Z M3 -5L15 2L4 4Z M-2 -9L1 -4" fill="#4a2a60" stroke="${V}" stroke-width="1.5" stroke-linejoin="round"/>${times(3, i => `<path d="M0 0L${f1((r() - 0.5) * 20)} ${f1(-6 - r() * 8)}L${f1((r() - 0.5) * 26)} ${f1(-12 - r() * 8)}" fill="none" stroke="#f0d2ff" stroke-width="1.3" opacity="0">${fade('0;1;0;0', '0;.03;.09;1', 2.5, -i * 0.8)}</path>`)}<g transform="translate(0 -4)">${smoke(2, r, '#7a5a92')}</g>`,
};

const ARMIES = { original: imperium, necron, drukhari };

// A world that shows both how far its story has gone and the choice made for it is busy: those two stay bright and
// everything else on it (the army's usual glow, its bar, its household) steps back.
export const isBusy = w => !!(w.state && w.pledge && !/^(No |Nothing |Nobody )/.test(w.pledge));
export const quiet = (svg, w) => (svg && isBusy(w) ? `<g opacity=".35">${svg}</g>` : svg);

// The journal's marks for one army's map. ctx: worlds [{x, y, pledge, state, held}], targets, hunts, wrecks, house, bar, planet, R, scale, r.
export function omens(theme, { worlds, targets, hunts, wrecks, house, bar, planet, R, scale, r }) {
  const A = ARMIES[theme];
  if (!A) return '';
  if (planet) { // small versions on the ground: this world's choice at a few spots, and the marks of lost battles
    return worlds.slice(0, 3).map(w => (A.marks[w.pledge] ? put(w.x, w.y, A.marks[w.pledge](40, r), 0.3) : '')).join('') + wrecks.map(k => put(k.x, k.y, A.loss(r), 0.75)).join('');
  }
  let o = '';
  if (A.hunt) for (const l of hunts.slice(0, 4)) o += A.hunt(l, r, scale);
  const held = worlds.filter(w => w.held);
  for (const w of worlds.slice(0, 14)) {
    if (w.held) o += quiet((A.base?.(w, R) || '') + A.bar(w, R, r, bar), w);
    const inner = (A.states[w.state]?.(R, r) || '') + (A.marks[w.pledge]?.(R, r) || '');
    if (inner) o += put(w.x, w.y, inner);
  }
  o += A.house(house, { hunts, targets, worlds: held.filter(w => !isBusy(w)), r, s: scale, R });
  o += `<g opacity=".35">${A.house(house, { hunts: [], targets: [], worlds: held.filter(isBusy), r, s: scale, R })}</g>`;
  return o + wrecks.slice(0, 4).map(k => put(k.x, k.y, A.loss(r), 1.1 * scale)).join('');
}

/* ---------- on the ground: troops, second front-line effects and seats of power ---------- */
// Troops on the move along a line. Imperium: a marching column. Necrons: a phalanx in lockstep. Drukhari: skimmers.
export function troops(theme, l, r) {
  const len = Math.hypot(l[2] - l[0], l[3] - l[1]) || 1, d = `M${f1(l[0])} ${f1(l[1])}L${f1(l[2])} ${f1(l[3])}`;
  const run = (inner, dur, begin) => `<g opacity="0">${inner}<animateMotion path="${d}" rotate="auto" dur="${f1(dur)}s" begin="${f1(begin)}s" repeatCount="indefinite"/>${fade('0;1;1;0', '0;.1;.85;1', dur, begin)}</g>`;
  if (theme === 'original') return run(times(4, i => times(2, k => `<g transform="translate(${-i * 4.4} ${k * 4 - 2})"><circle r="1.3" fill="#c9b48a" stroke="#1a140e" stroke-width=".6"/><path d="M1 .8H3.2" stroke="#1a140e" stroke-width=".7"/></g>`)) + '<path d="M2 0V-9M2 -9H8L6.5 -7L8 -5H2" fill="#9e2b25" stroke="#1a140e" stroke-width=".6"/>', len / 4.5, -(r() * 20));
  if (theme === 'necron') {
    // They move one pace, together, then stop, together.
    const steps = 10, pts = Array.from({ length: steps * 2 + 1 }, (_, i) => (Math.ceil(i / 2) / steps).toFixed(2)).join(';'), t = Array.from({ length: steps * 2 + 1 }, (_, i) => (i / (steps * 2)).toFixed(3)).join(';'), b = f1(-(r() * 16));
    return `<g opacity="0">${times(3, i => times(3, k => `<rect x="${-i * 5 - 1.3}" y="${k * 4.2 - 5.5}" width="2.6" height="2.6" fill="#0b1a12" stroke="#46f08a" stroke-width=".8"/>`))}<animateMotion path="${d}" rotate="auto" keyPoints="${pts}" keyTimes="${t}" calcMode="linear" dur="16s" begin="${b}s" repeatCount="indefinite"/><animate attributeName="opacity" values="0;1;1;0" keyTimes="0;.08;.9;1" dur="16s" begin="${b}s" repeatCount="indefinite"/></g>`;
  }
  return [0, 1].map(i => run(`<g transform="translate(0 ${i ? 5 : -5})"><path d="M7 0L-4 -2.6L-2 0L-4 2.6Z" fill="#3a1a4c" stroke="#e0b0ff" stroke-width=".8"/><path d="M-4 0H-13" stroke="#3fe0c5" stroke-width="1" opacity=".6"/></g>`, 2.8, -1 - i * 0.3 - r())).join('');
}
// Necrons: an enemy hex coming apart into green motes.
export function flay(x, y, r) {
  return put(x, y, times(6, () => { const a = r() * TAU, d = 3 + r() * 2.5, b = -r() * d; return `<rect x="-1" y="-1" width="2" height="2" fill="#9effc8" opacity="0">${anim('transform', `${at(a, 2)};${at(a, 6)};${f1(Math.cos(a) * 7)} -16`, '0;.4;1', d, b, 'translate')}${fade('0;1;.7;0', '0;.15;.6;1', d, b)}</rect>`; }));
}
// Drukhari: a dark lance, black at the heart with a violet edge.
export function darkLance(l, r) {
  const d = `M${f1(l[0])} ${f1(l[1])}L${f1(l[2])} ${f1(l[3])}`, u = 2.8 + r() * 2.2, b = -(r() * u);
  return `<g opacity="0"><path d="${d}" stroke="#c06cff" stroke-width="5" stroke-linecap="round"/><path d="${d}" stroke="#08020c" stroke-width="2.6" stroke-linecap="round"/><circle cx="${f1(l[2])}" cy="${f1(l[3])}" r="4" fill="#08020c" stroke="#c06cff" stroke-width="1.2"/>${fade('0;0;1;1;0;0', '0;.5;.52;.6;.68;1', u, b)}</g>`;
}
// Held seats of power. Imperium: searchlights from the spires. Drukhari: a slow spiral over arena and spire.
export function seatGlow(theme, x, y, r) {
  if (theme === 'original') return put(x, y - 5, [-1, 1].map(g => `<g><path d="M0 0L-4 -30H4Z" fill="#ffe9b0" opacity=".28"/>${anim('transform', `${g * 10};${g * 55};${g * 10}`, '', 8 + r() * 3, -r() * 8, 'rotate')}</g>`).join(''));
  if (theme === 'drukhari') return put(x, y, drukhari.marks['Webway anchor'](40), 0.38);
  return '';
}
