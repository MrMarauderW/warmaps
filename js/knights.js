// The Chaos Knights' map effects: brands, hunting chains, marching engines, and what their Story journal
// (household, pledges, Dread) and lost battles add. All artwork is original. flair.js calls knightsLayer.
import { isBusy, quiet } from './omens.js';

const f1 = v => v.toFixed(1);

// Sparks climbing off a furnace-hot place.
function sparks(x, y, R, r, n = 4) {
  let o = '';
  for (let i = 0; i < n; i++) {
    const dx = (r() - 0.5) * R * 1.8, rise = R * (0.9 + r() * 0.8), dur = 2.6 + r() * 2.6, begin = -(r() * dur), sz = 0.8 + r() * 1.1;
    o += `<circle cx="${f1(x + dx)}" cy="${f1(y)}" r="${f1(sz)}" fill="${r() < 0.4 ? '#ffd27a' : '#ff7a35'}" opacity="0">
      <animate attributeName="cy" values="${f1(y + R * 0.3)};${f1(y - rise)}" dur="${f1(dur)}s" begin="${f1(begin)}s" repeatCount="indefinite"/>
      <animate attributeName="opacity" values="0;.95;.6;0" keyTimes="0;.15;.6;1" dur="${f1(dur)}s" begin="${f1(begin)}s" repeatCount="indefinite"/></circle>`;
  }
  return o;
}
// A brand burned around a held world: broken, jagged arcs that heat up and cool down. Open at the bottom, where names sit.
function brand(x, y, R, r, accent) {
  let d = '';
  for (let k = 0; k < 5; k++) {
    const a0 = Math.PI * (0.86 + k * 0.26) + r() * 0.08, span = 0.6 + r() * 0.12;
    for (let j = 0; j <= 6; j++) {
      const a = a0 + (j / 6) * span, q = R * (j % 2 ? 1.07 : 0.97);
      d += `${j ? 'L' : 'M'}${f1(x + Math.cos(a) * q)} ${f1(y + Math.sin(a) * q)}`;
    }
  }
  const dur = 5 + r() * 3, begin = -(r() * dur);
  return `<path d="${d}" fill="none" stroke="#1a0a06" stroke-width="4" stroke-linejoin="round" opacity=".5"/>
    <path d="${d}" fill="none" stroke="${accent}" stroke-width="7" stroke-linejoin="round" opacity=".12"/>
    <path d="${d}" fill="none" stroke="${accent}" stroke-width="1.8" stroke-linejoin="round" opacity=".35"><animate attributeName="opacity" values=".2;.95;.55;.2" keyTimes="0;.25;.5;1" dur="${f1(dur)}s" begin="${f1(begin)}s" repeatCount="indefinite"/></path>`;
}
// A hunting chain dragged along a lane from a held system to its prey: links on the move, a barbed harpoon at the end.
function huntChain(x1, y1, x2, y2, r, accent, scale) {
  const len = Math.hypot(x2 - x1, y2 - y1), pad = 42 * scale;
  if (len < pad * 2.4) return '';
  const ux = (x2 - x1) / len, uy = (y2 - y1) / len, s = scale, deg = (Math.atan2(uy, ux) * 180) / Math.PI;
  const ax = x1 + ux * pad, ay = y1 + uy * pad, bx = x2 - ux * pad * 1.2, by = y2 - uy * pad * 1.2, dur = 2.2 + r() * 0.8, step = 9 * s;
  const d = `M${f1(ax)} ${f1(ay)}L${f1(bx)} ${f1(by)}`, run = `<animate attributeName="stroke-dashoffset" values="${f1(step)};0;0" keyTimes="0;.35;1" dur="${f1(dur)}s" repeatCount="indefinite"/>`;
  return `<g stroke-linecap="butt"><path d="${d}" stroke="#140907" stroke-width="${f1(5.4 * s)}" opacity=".75"/>
    <path d="${d}" stroke="#b98a78" stroke-width="${f1(3.6 * s)}" stroke-dasharray="${f1(6.4 * s)} ${f1(2.6 * s)}">${run}</path>
    <path d="${d}" stroke="#2a1410" stroke-width="${f1(1.2 * s)}" stroke-dasharray="${f1(6.4 * s)} ${f1(2.6 * s)}">${run}</path>
    <g transform="translate(${f1(bx)} ${f1(by)}) rotate(${f1(deg)}) scale(${f1(s)})"><path d="M14 0L2 -6L5 -1.5H-4V1.5H5L2 6Z" fill="#d8c4b8" stroke="#140907" stroke-width="1.2" stroke-linejoin="round"/>
      <circle cx="14" r="5" fill="${accent}" opacity=".3"/><circle cx="14" r="2.6" fill="${accent}"><animate attributeName="opacity" values="1;.25;1" dur="${f1(dur)}s" repeatCount="indefinite"/></circle></g></g>`;
}
// Gates: a fanged iron maw that opens and shuts around a furnace.
function mawGate(x, y, s, accent) {
  const R = 21 * s, jaw = sign => {
    let d = `M${f1(-R)} 0A${f1(R)} ${f1(R)} 0 0 ${sign < 0 ? 1 : 0} ${f1(R)} 0`;
    for (let i = 0; i < 5; i++) { const x0 = R * (1 - i * 0.4), x1 = R * (0.8 - i * 0.4), x2 = R * (0.6 - i * 0.4); d += `L${f1(x0)} ${f1(sign * 3 * s)}L${f1(x1)} ${f1(-sign * 6 * s)}L${f1(x2)} ${f1(sign * 3 * s)}`; }
    return `<g><path d="${d}Z" fill="#1c0f0c" fill-opacity=".55" stroke="${accent}" stroke-width="1.4" stroke-linejoin="round"/>
      <animateTransform attributeName="transform" type="translate" values="0 ${f1(sign * 7 * s)};0 ${f1(sign * 7 * s)};0 ${f1(sign * 2 * s)};0 ${f1(sign * 7 * s)}" keyTimes="0;.55;.68;1" dur="5s" repeatCount="indefinite"/></g>`;
  };
  return `<g transform="translate(${f1(x)} ${f1(y)})"><circle r="${f1(17 * s)}" fill="#ff7a35" opacity=".2"><animate attributeName="opacity" values=".12;.4;.2;.34;.12" dur="1.9s" repeatCount="indefinite"/></circle>${jaw(-1)}${jaw(1)}</g>`;
}
// A war engine's stride: clawed footprints pressed into the ground one after another, smouldering, then cooling.
// size: 1 on a planet map, larger between stars. packs: how many War Dog packs run alongside (none for a lone Dreadblade).
function march(x1, y1, x2, y2, r, accent, size = 1, packs = 1) {
  const len = Math.hypot(x2 - x1, y2 - y1), n = Math.min(9, Math.max(3, Math.floor(len / (9 * size)))), dur = n * 0.75 + 3, begin = -(r() * dur);
  const nx = -(y2 - y1) / len, ny = (x2 - x1) / len, deg = (Math.atan2(y2 - y1, x2 - x1) * 180) / Math.PI;
  let o = '';
  // War Dogs range ahead on either flank: smaller, quicker prints around the great engine's own.
  for (let i = 0; i < n * packs; i++) {
    const k = ((i % n) + (i < n ? 0.7 : 0.3)) / n, side = (i % 2 ? 1 : -1) * (i < n ? 10 + (i % 3) : 15 - (i % 3)), t = ((i % n) * 0.6) / dur;
    o += `<g transform="translate(${f1(x1 + (x2 - x1) * k + nx * side)} ${f1(y1 + (y2 - y1) * k + ny * side)}) rotate(${f1(deg)}) scale(.5)" opacity="0"><path d="M-3 -1.6L4.2 -2.6L2.6 0L4.2 2.6L-3 1.6Z" fill="#ffb02e" stroke="#140907" stroke-width="1"/>
      <animate attributeName="opacity" values="0;0;.95;0;0" keyTimes="0;${(t + 0.001).toFixed(3)};${(t + 0.02).toFixed(3)};${Math.min(0.99, t + 0.2).toFixed(3)};1" dur="${f1(dur)}s" begin="${f1(begin)}s" repeatCount="indefinite"/></g>`;
  }
  for (let i = 0; i < n; i++) {
    const k = (i + 0.5) / n, side = (i % 2 ? 3.2 : -3.2) * size, t = (i * 0.75) / dur;
    o += `<g transform="translate(${f1(x1 + (x2 - x1) * k + nx * side)} ${f1(y1 + (y2 - y1) * k + ny * side)}) rotate(${f1(deg)}) scale(${size.toFixed(2)})" opacity="0"><path d="M-3 -1.6L1 -1.8L4.2 -3L2.6 -.7L5 0L2.6 .7L4.2 3L1 1.8L-3 1.6Z" fill="${accent}" stroke="#140907" stroke-width=".8" stroke-linejoin="round"/>
      <animate attributeName="opacity" values="0;0;1;.55;0;0" keyTimes="0;${(t + 0.001).toFixed(3)};${(t + 0.02).toFixed(3)};${(t + 0.16).toFixed(3)};${Math.min(0.99, t + 0.3).toFixed(3)};1" dur="${f1(dur)}s" begin="${f1(begin)}s" repeatCount="indefinite"/></g>`;
  }
  return o;
}
// Thermal lance: a beam that swells from a thread to a blaze, then bursts where it lands.
function thermalLance(x1, y1, x2, y2, r) {
  const dur = 3.4 + r() * 2.4, begin = `${f1(-(r() * dur))}s`, d = `M${f1(x1)} ${f1(y1)}L${f1(x2)} ${f1(y2)}`, times = '0;.4;.55;.62;.7;1', anim = `dur="${f1(dur)}s" begin="${begin}" repeatCount="indefinite"`;
  return `<path d="${d}" stroke="#ff6a1f" stroke-width="0" stroke-linecap="round" opacity=".55"><animate attributeName="stroke-width" values="0;0;1;7;0;0" keyTimes="${times}" ${anim}/></path>
    <path d="${d}" stroke="#fff0c0" stroke-width="0" stroke-linecap="round"><animate attributeName="stroke-width" values="0;0;.4;1.8;0;0" keyTimes="${times}" ${anim}/></path>
    <circle cx="${f1(x2)}" cy="${f1(y2)}" r="0" fill="#ffb02e" opacity=".7"><animate attributeName="r" values="0;0;0;4;7;0" keyTimes="0;.4;.58;.64;.74;.8" ${anim} calcMode="discrete"/></circle>`;
}
// A chainblade tears an enemy hex: a ragged cut that rips open and closes.
function ripCut(x, y, r) {
  const dur = 4.5 + r() * 4, a = r() * 180, zig = Array.from({ length: 8 }, (_, i) => `${i ? 'L' : 'M'}${f1(-8 + i * 2.3)} ${i % 2 ? 1.7 : -1.7}`).join('');
  return `<g transform="translate(${f1(x)} ${f1(y)}) rotate(${f1(a)})"><path d="${zig}" stroke="#140907" stroke-width="3.6" stroke-linejoin="round" stroke-dasharray="40" stroke-dashoffset="40"><animate attributeName="stroke-dashoffset" values="40;40;0;0;-40" keyTimes="0;.4;.5;.75;1" dur="${f1(dur)}s" repeatCount="indefinite"/></path>
    <path d="${zig}" stroke="#ff8a4a" stroke-width="1.5" stroke-linejoin="round" stroke-dasharray="40" stroke-dashoffset="40"><animate attributeName="stroke-dashoffset" values="40;40;0;0;-40" keyTimes="0;.4;.5;.75;1" dur="${f1(dur)}s" repeatCount="indefinite"/></path></g>`;
}
// Fissures in the backdrop that glow for a moment, as if something heavy had stepped nearby.
function tremors(box, r, accent) {
  let o = '';
  for (let i = 0; i < 5; i++) {
    const x = box.x + r() * box.w, y = box.y + r() * box.h, dur = 7 + r() * 6;
    let d = '';
    for (let k = 0; k < 5; k++) {
      let a = (k / 5) * Math.PI * 2 + r(), px = x, py = y;
      d += `M${f1(px)} ${f1(py)}`;
      for (let j = 0; j < 3; j++) { a += (r() - 0.5) * 1.3; px += Math.cos(a) * (12 + r() * 14); py += Math.sin(a) * (12 + r() * 14); d += `L${f1(px)} ${f1(py)}`; }
    }
    o += `<path d="${d}" fill="none" stroke="${accent}" stroke-width="1.8" stroke-linejoin="round" opacity="0"><animate attributeName="opacity" values="0;.8;.3;0;0" keyTimes="0;.03;.12;.3;1" dur="${f1(dur)}s" begin="${f1(-(r() * dur))}s" repeatCount="indefinite"/></path>`;
  }
  return o;
}

// The powers a world can be pledged to in the Chaos Knights journal, each with its own colour and omen.
const PATRONS = { Khorne: '#e0202a', Nurgle: '#9dbb3a', Tzeentch: '#4f9bff', Slaanesh: '#ff6ad5', Undivided: '#ffb02e' };
const fade = (vals, times, dur, begin) => `<animate attributeName="opacity" values="${vals}" keyTimes="${times}" dur="${f1(dur)}s" begin="${f1(begin)}s" repeatCount="indefinite"/>`;
// Khorne: blood runs down from the brand.
function bloodRain(x, y, R, r, s) {
  return Array.from({ length: 5 }, () => {
    const dx = (r() - 0.5) * R * 1.9, y0 = y - Math.sqrt(Math.max(0, R * R - dx * dx)), dur = 2.4 + r() * 2, begin = -(r() * dur);
    return `<path d="M0 ${f1(-5 * s)}C${f1(2 * s)} ${f1(-1 * s)} ${f1(2.2 * s)} ${f1(2 * s)} 0 ${f1(2 * s)}C${f1(-2.2 * s)} ${f1(2 * s)} ${f1(-2 * s)} ${f1(-1 * s)} 0 ${f1(-5 * s)}Z" fill="#c8101c" stroke="#2a0406" stroke-width=".5" opacity="0"><animateTransform attributeName="transform" type="translate" values="${f1(x + dx)} ${f1(y0)};${f1(x + dx)} ${f1(y0 + 2 * s)};${f1(x + dx)} ${f1(y0 + R * 1.3)}" keyTimes="0;.4;1" dur="${f1(dur)}s" begin="${f1(begin)}s" repeatCount="indefinite"/>${fade('0;1;1;0', '0;.2;.8;1', dur, begin)}</path>`;
  }).join('');
}
// Nurgle: a cloud of fat flies that never leaves, over slow rising bubbles.
function flies(x, y, R, r, s) {
  let o = '';
  for (let i = 0; i < 6; i++) {
    const pts = Array.from({ length: 6 }, () => { const a = r() * 6.28, d = R * (0.5 + r() * 0.7); return `${f1(x + Math.cos(a) * d)} ${f1(y + Math.sin(a) * d * 0.8)}`; });
    o += `<ellipse rx="${f1(1.9 * s)}" ry="${f1(1.2 * s)}" fill="#1b220a" stroke="#9dbb3a" stroke-width=".6"><animateMotion path="M${pts.join('L')}Z" dur="${f1(5 + r() * 4)}s" begin="${f1(-r() * 9)}s" repeatCount="indefinite"/></ellipse>`;
  }
  for (let i = 0; i < 3; i++) {
    const bx = x + (r() - 0.5) * R * 1.4, dur = 4 + r() * 3, begin = -(r() * dur);
    o += `<circle cx="${f1(bx)}" cy="${f1(y)}" r="${f1(2.4 * s)}" fill="#9dbb3a" fill-opacity=".35" stroke="#c9e07a" stroke-width=".6" opacity="0"><animate attributeName="cy" values="${f1(y + R * 0.7)};${f1(y - R * 0.8)}" dur="${f1(dur)}s" begin="${f1(begin)}s" repeatCount="indefinite"/>${fade('0;.9;.8;0', '0;.2;.85;1', dur, begin)}</circle>`;
  }
  return o;
}
// Tzeentch: tongues of flame that can't settle on a colour.
function changeFire(x, y, R, r, s) {
  return Array.from({ length: 7 }, (_, i) => {
    const a = Math.PI * (0.86 + i * 0.213), dur = 2.8 + r() * 1.6, begin = f1(-(r() * dur)), z = s * (0.8 + r() * 0.5);
    return `<g transform="translate(${f1(x + Math.cos(a) * R)} ${f1(y + Math.sin(a) * R)}) rotate(${f1((a * 180) / Math.PI + 90)}) scale(${z.toFixed(2)})"><path d="M0 -11C3 -6 1 -5 4 -1C5 3 2 4 0 4C-3 4 -5 2 -3 -2C-2 -4 -2 -6 0 -11Z" fill="#4f9bff" opacity=".8"><animate attributeName="fill" values="#4f9bff;#ff5fc8;#ffd23f;#33e0c0;#4f9bff" dur="${f1(dur * 2)}s" begin="${begin}s" repeatCount="indefinite"/><animateTransform attributeName="transform" type="scale" values="1 1;.8 1.3;1.1 .8;1 1" dur="${f1(dur / 2)}s" begin="${begin}s" repeatCount="indefinite"/></path></g>`;
  }).join('');
}
// Slaanesh: silken ribbons that wind around the world, always a little too close.
function ribbons(x, y, R, r) {
  let o = '';
  for (let i = 0; i < 2; i++) {
    let d = '';
    for (let k = 0; k <= 40; k++) { const a = (k / 40) * Math.PI * 1.5, q = R * (1 + 0.13 * Math.sin(a * 6 + i * 3)); d += `${k ? 'L' : 'M'}${f1(Math.cos(a) * q)} ${f1(Math.sin(a) * q)}`; }
    o += `<g><path d="${d}" fill="none" stroke="${i ? '#c98aff' : '#ff6ad5'}" stroke-width="${i ? 1.2 : 2}" stroke-linecap="round" opacity=".8"/><animateTransform attributeName="transform" type="rotate" from="${i * 180}" to="${i * 180 + (i ? -360 : 360)}" dur="${f1(15 + r() * 6)}s" repeatCount="indefinite"/></g>`;
  }
  return `<g transform="translate(${f1(x)} ${f1(y)})">${o}</g>`;
}
// Undivided: four embers, one for each power, circling and never touching.
function fourEmbers(x, y, R) {
  return `<g transform="translate(${f1(x)} ${f1(y)})"><g>${['Khorne', 'Tzeentch', 'Nurgle', 'Slaanesh'].map((k, i) => { const a = (i * Math.PI) / 2, cx = f1(Math.cos(a) * R), cy = f1(Math.sin(a) * R); return `<circle cx="${cx}" cy="${cy}" r="5.5" fill="${PATRONS[k]}" opacity=".25"/><circle cx="${cx}" cy="${cy}" r="2.6" fill="${PATRONS[k]}"/>`; }).join('')}<animateTransform attributeName="transform" type="rotate" from="0" to="360" dur="18s" repeatCount="indefinite"/></g></g>`;
}
function omen(patron, x, y, R, r, s = 1) {
  if (patron === 'Khorne') return bloodRain(x, y, R, r, s);
  if (patron === 'Nurgle') return flies(x, y, R, r, s);
  if (patron === 'Tzeentch') return changeFire(x, y, R, r, s);
  if (patron === 'Slaanesh') return ribbons(x, y, R, r);
  return patron === 'Undivided' ? fourEmbers(x, y, R) : '';
}
// A world given to the warp: reality torn open around it, turning slowly.
function warpTear(x, y, R, r, color) {
  let d = '';
  for (let k = 0; k < 6; k++) {
    const a = (k / 6) * Math.PI * 2 + r() * 0.4;
    for (let j = 0; j <= 5; j++) { const b = a + j * 0.19, q = R * (0.95 + j * 0.13); d += `${j ? 'L' : 'M'}${f1(Math.cos(b) * q)} ${f1(Math.sin(b) * q)}`; }
  }
  return `<g transform="translate(${f1(x)} ${f1(y)})"><g><path d="${d}" fill="none" stroke="${color}" stroke-width="7" stroke-linecap="round" opacity=".13"/><path d="${d}" fill="none" stroke="${color}" stroke-width="1.6" stroke-linecap="round" opacity=".75"/><animateTransform attributeName="transform" type="rotate" from="0" to="-360" dur="40s" repeatCount="indefinite"/></g></g>`;
}
// Dread running ahead of the engines: broken rings that close in on the prey. More of them as Dread grows.
function terror(x, y, R, r, n) {
  let o = '';
  for (let i = 0; i < n; i++) {
    const dur = 4.5, begin = -(i / n) * dur;
    o += `<circle cx="${f1(x)}" cy="${f1(y)}" r="${f1(R)}" fill="none" stroke="#ff3a1f" stroke-width="2" stroke-dasharray="9 5 3 7" opacity="0"><animate attributeName="r" values="${f1(R * 1.7)};${f1(R * 0.75)}" dur="${dur}s" begin="${f1(begin)}s" repeatCount="indefinite"/>${fade('0;.75;.5;0', '0;.35;.8;1', dur, begin)}</circle>`;
  }
  return o;
}
// Iconoclast households are followed by crowds of thralls: a line of torches on the road.
function torches(x1, y1, x2, y2, r, s) {
  const len = Math.hypot(x2 - x1, y2 - y1) || 1, dur = Math.max(24, len / 7), nx = -(y2 - y1) / len, ny = (x2 - x1) / len, start = r();
  return Array.from({ length: 9 }, (_, i) => {
    const off = ((i % 3) - 1) * 4 * s, path = `M${f1(x1 + nx * off)} ${f1(y1 + ny * off)}L${f1(x2 + nx * off)} ${f1(y2 + ny * off)}`, timing = `dur="${f1(dur)}s" begin="${f1(-(start * dur + i * dur * 0.022))}s" repeatCount="indefinite"`;
    return `<g opacity="0"><circle r="${f1(3.4 * s)}" fill="#ff8a3c" opacity=".25"/><circle r="${f1(1.3 * s)}" fill="#ffd27a"/><animateMotion path="${path}" ${timing}/><animate attributeName="opacity" values="0;1;1;0" keyTimes="0;.12;.88;1" ${timing}/></g>`;
  }).join('');
}
// Infernal households belong to the Dark Mechanicum: warp-lightning crawls over whatever they hold.
function warpLightning(x, y, R, r) {
  let o = '';
  for (let i = 0; i < 3; i++) {
    let a = r() * 6.28, d = '';
    for (let k = 0; k < 6; k++) { const q = R * (0.75 + r() * 0.5); d += `${k ? 'L' : 'M'}${f1(x + Math.cos(a) * q)} ${f1(y + Math.sin(a) * q)}`; a += 0.22 + r() * 0.2; }
    const dur = 2.4 + r() * 2.6;
    o += `<g opacity="0"><path d="${d}" fill="none" stroke="#b04cff" stroke-width="4" opacity=".35"/><path d="${d}" fill="none" stroke="#f0d2ff" stroke-width="1.1"/>${fade('0;1;.2;.9;0;0', '0;.03;.06;.09;.16;1', dur, -(r() * dur))}</g>`;
  }
  return o;
}
// Where an engine of ours fell: a broken hull, still smoking.
function wreck(x, y, r, s = 1) {
  let o = `<g transform="translate(${f1(x)} ${f1(y)}) scale(${s.toFixed(2)})"><path d="M-9 6L-7 -2L-2 -6L3 -4L4 1L9 -5L10 -3L6 6Z" fill="#8a6656" stroke="#0a0403" stroke-width="1.8" stroke-linejoin="round"/><path d="M-5 -1L0 -2.5" stroke="#ff7a35" stroke-width="1.6"><animate attributeName="opacity" values="1;.15;.8;.1;1" dur="3.7s" repeatCount="indefinite"/></path></g>`;
  for (let i = 0; i < 3; i++) {
    const dur = 5, begin = -(i / 3) * dur, dx = (6 + r() * 6) * s;
    o += `<circle r="${f1(3 * s)}" fill="#a89a92" opacity="0"><animateMotion path="M${f1(x)} ${f1(y - 5 * s)}q${f1(-dx / 2)} ${f1(-9 * s)} ${f1(dx)} ${f1(-24 * s)}" dur="${dur}s" begin="${f1(begin)}s" repeatCount="indefinite"/><animate attributeName="r" values="${f1(2 * s)};${f1(6 * s)}" dur="${dur}s" begin="${f1(begin)}s" repeatCount="indefinite"/>${fade('0;.5;.3;0', '0;.2;.7;1', dur, begin)}</circle>`;
  }
  return o;
}

// How far each world's story has gone, from the journal. "Given to the warp" is warpTear, above.
const CLAW = 'M-3 -1.6L1 -1.8L4.2 -3L2.6 -.7L5 0L2.6 .7L4.2 3L1 1.8L-3 1.6Z';
const link = (x, y, deg) => `<ellipse cx="${f1(x)}" cy="${f1(y)}" rx="6" ry="3.6" transform="rotate(${f1(deg)} ${f1(x)} ${f1(y)})" fill="none" stroke="#140907" stroke-width="4"/><ellipse cx="${f1(x)}" cy="${f1(y)}" rx="6" ry="3.6" transform="rotate(${f1(deg)} ${f1(x)} ${f1(y)})" fill="none" stroke="#c9a696" stroke-width="2"/>`;
const WORLD_STATES = {
  // Three claw gouges, still hot: this one is ours, it just doesn't know yet.
  Marked: (R, accent) => `<g transform="translate(${f1(R * 0.85)} ${f1(-R * 0.95)})"><path d="M-9 -9L-3 10M-1 -11L4 9M7 -9L10 6" stroke="#140907" stroke-width="6" stroke-linecap="round"/><path d="M-9 -9L-3 10M-1 -11L4 9M7 -9L10 6" stroke="${accent}" stroke-width="2.6" stroke-linecap="round">${fade('.45;1;.45', '0;.3;1', 3.2, 0)}</path></g>`,
  // The pack circles, looking for a way in.
  'War Dogs loosed': R => [0, 1].map(k => `<g>${Array.from({ length: 7 }, (_, i) => { const a = (i * 0.17 + k * Math.PI), q = R * (i % 2 ? 1.3 : 1.42); return `<path transform="translate(${f1(Math.cos(a) * q)} ${f1(Math.sin(a) * q)}) rotate(${f1((a * 180) / Math.PI + 90)}) scale(.95)" d="${CLAW}" fill="#ffb02e" stroke="#140907" stroke-width=".8" opacity="${(0.25 + i * 0.12).toFixed(2)}"/>`; }).join('')}<animateTransform attributeName="transform" type="rotate" from="0" to="360" dur="14s" repeatCount="indefinite"/></g>`).join(''),
  // Great prints stamped across it, and the ground still jumping.
  Trampled: (R, accent) => [[-1.15, -0.75, -50], [-0.55, -1.3, -20], [0.35, -1.35, 15], [1.05, -0.9, 45]].map(([x, y, deg], i) => `<path transform="translate(${f1(x * R)} ${f1(y * R)}) rotate(${deg}) scale(2.4)" d="${CLAW}" fill="${accent}" stroke="#140907" stroke-width=".7">${fade('.35;1;.35;.35', '0;.08;.5;1', 4, -4 + i)}</path>`).join('')
    + `<circle r="${f1(R)}" fill="none" stroke="${accent}" stroke-width="2.5" opacity="0"><animate attributeName="r" values="${f1(R * 0.5)};${f1(R * 1.5)}" dur="1s" begin="0s" repeatCount="indefinite"/>${fade('.6;0', '0;1', 1, 0)}</circle>`,
  // Bound in chains, hauled tight.
  Broken: R => `<g>${[[-1.25, -0.75, 1.25, 0.2], [-1.25, 0.2, 1.25, -0.75]].map(([x1, y1, x2, y2]) => { const n = 11, deg = (Math.atan2(y2 - y1, x2 - x1) * 180) / Math.PI; return Array.from({ length: n }, (_, i) => { const t = i / (n - 1); return Math.abs(t - 0.5) < 0.2 ? '' : link((x1 + (x2 - x1) * t) * R, (y1 + (y2 - y1) * t) * R, deg); }).join(''); }).join('')}<animateTransform attributeName="transform" type="scale" values="1;.95;1;1" keyTimes="0;.06;.2;1" dur="3.6s" repeatCount="indefinite"/></g>`,
  // Two snapped ends swinging, and nothing on them.
  'Slipped the chain': R => [-1, 1].map(s => `<g transform="translate(${f1(s * R * 1.1)} ${f1(-R * 0.95)})"><g>${[0, 1, 2].map(i => link(0, i * 9, i % 2 ? 90 : 70)).join('')}<path d="M-4 26L-1 31M4 26L3 32" stroke="#ff5a2a" stroke-width="2.4" stroke-linecap="round"/><animateTransform attributeName="transform" type="rotate" values="${s * 16};${s * -12};${s * 16}" dur="3.4s" repeatCount="indefinite"/></g></g>`).join(''),
};

// Everything for one map. r: the seeded random generator, R: how big a held place is drawn.
export function knightsLayer(ctx, r, R) {
  const { accent, accent2, worlds = [], gates = [], box, scale = 1, level, targets = [], front = [], arcs = [], seats = [], hunts = [], marches = [], roads = [], wrecks = [], house = '', bar = 0 } = ctx;
  const planet = level === 'planet';
  let o = '';
  if (box && !planet) o += tremors(box, r, accent);
  // Everything here follows the journal: the household, how far Dread has spread, and each world's pledge and state.
  if (house === 'Iconoclast') for (const l of roads.slice(0, 5)) o += torches(l[0], l[1], l[2], l[3], r, planet ? 0.5 : scale);
  if (house === 'Dreadblade' && !planet) for (const l of hunts.slice(0, 2)) {
    // Beside the chain, not under it, and clear of both systems.
    const dx = l[2] - l[0], dy = l[3] - l[1], q = (18 * scale) / (Math.hypot(dx, dy) || 1), ox = -dy * q, oy = dx * q;
    o += march(l[0] + dx * 0.25 + ox, l[1] + dy * 0.25 + oy, l[0] + dx * 0.75 + ox, l[1] + dy * 0.75 + oy, r, accent, 2 * scale, 0);
  }
  for (const l of hunts.slice(0, 6)) o += huntChain(l[0], l[1], l[2], l[3], r, accent, scale);
  if (!planet && bar >= 3) for (const t of targets.slice(0, 6)) o += quiet(terror(t.x, t.y, 34 * scale, r, bar >= 8.5 ? 3 : bar >= 6 ? 2 : 1), worlds.find(w => isBusy(w) && w.x === t.x && w.y === t.y) || {});
  worlds.forEach((w, i) => {
    const color = PATRONS[w.pledge] || accent;
    if (planet) { o += sparks(w.x, w.y, 9, r, 3); if (i < 4) o += omen(w.pledge, w.x, w.y, 11, r, 0.6) + (house === 'Infernal' ? warpLightning(w.x, w.y, 12, r) : ''); return; }
    const mark = WORLD_STATES[w.state];
    if (mark) o += `<g transform="translate(${f1(w.x)} ${f1(w.y)})">${mark(R, color)}</g>`;
    if (w.warped) o += warpTear(w.x, w.y, R * 1.25, r, color);
    o += quiet(brand(w.x, w.y, R * 1.1, r, color), w) + (w.pledge ? omen(w.pledge, w.x, w.y, R * 1.1, r) : sparks(w.x, w.y, R, r));
    if (house === 'Infernal' && i < 6) o += quiet(warpLightning(w.x, w.y, R * 1.1, r), w);
  });
  for (const k of wrecks.slice(0, 4)) o += wreck(k.x, k.y, r, planet ? 0.8 : 0.95 * scale);
  if (planet) {
    for (const m of marches.slice(0, 3)) o += march(m[0], m[1], m[2], m[3], r, accent, 1, house === 'Dreadblade' ? 0 : bar >= 6 ? 2 : 1);
    for (const a of arcs.slice(0, 4)) o += thermalLance(a[0], a[1], a[2], a[3], r);
    for (const t of front.slice(0, 5)) o += ripCut(t.x, t.y, r);
    for (const t of seats.slice(0, 3)) o += brand(t.x, t.y, 17, r, accent2) + sparks(t.x, t.y, 12, r, 4);
  }
  for (const g of gates) o += mawGate(g.x, g.y, scale, accent);
  return o;
}
