// Ambient flavour animations for the army profiles. Purely decorative: drawn on top of the
// map, ignore clicks, and switch off for people who turn off motion. All symbols are original.
import { raceById } from './races.js';
import { hashRandom as rand } from './planetgen.js';
import { knightsLayer } from './knights.js';
import { darkLance, flay, omens, quiet, seatGlow, troops } from './omens.js';

const NECRON_GLYPHS = [
  'M0 -6V6 M-4 -2H4 M-3 6H3',
  'M-4 -5H4L0 5Z M0 -1V2',
  'M0 -6a3 3 0 1 0 0.01 0 M0 0V6 M-4 6H4',
  'M-4 -6V6 M4 -6V6 M-4 0H4',
  'M-5 5L0 -5L5 5 M-2 1H2',
  'M0 -6L5 0L0 6L-5 0Z M0 -2V2',
  'M-4 -6H4 M0 -6V2 M-4 2H4 M-2 6H2',
  'M-5 0H5 M0 -5V5 M-3 -3L3 3',
];
const DRUKHARI_RUNES = [
  'M0 -7C2 -2 2 2 0 7 M-4 -3L0 -1 M4 3L0 1',
  'M-4 -6L4 6 M4 -6C1 -2 1 2 4 6',
  'M0 -7L3 0L0 7L-3 0Z M-5 0H-3 M3 0H5',
  'M-4 6C-4 -2 0 -6 4 -6 M0 -2L4 2',
  'M-5 -5C0 -2 0 2 -5 5 M5 -5C0 -2 0 2 5 5',
  'M0 -7V7 M0 -3C-3 -5 -5 -3 -5 0 M0 1C3 -1 5 1 5 4',
];

const f1 = v => v.toFixed(1);
// A glowing line: a wide faint stroke under the bright one. Moving things never use the blur filter,
// because the browser has to work the blur out again on every frame.
const lit = (d, color, w, extra = '') => `<path d="${d}" fill="none" stroke="${color}" stroke-width="${f1(w * 4)}" stroke-linejoin="round" stroke-linecap="round" opacity=".22"/><path d="${d}" fill="none" stroke="${color}" stroke-width="${w}"${extra}/>`;

/* ---------- Necron ---------- */
// Glyphs that surface around a held world, rise a little and fade.
function glyphHalo(x, y, R, r, accent, scale = 1, n = 4) {
  let o = '';
  for (let i = 0; i < n; i++) {
    const a = r() * Math.PI * 2, d = R * (0.9 + r() * 0.35), dur = 11 + r() * 6, begin = -(r() * dur);
    const gx = x + Math.cos(a) * d, gy = y + Math.sin(a) * d;
    o += `<g transform="translate(${f1(gx)} ${f1(gy)}) scale(${scale})" opacity="0">
      <g>${lit(NECRON_GLYPHS[Math.floor(r() * NECRON_GLYPHS.length)], accent, 1.3)}
        <animateTransform attributeName="transform" type="translate" values="0 4;0 4;0 -2;0 -6" keyTimes="0;.45;.75;1" dur="${f1(dur)}s" begin="${f1(begin)}s" repeatCount="indefinite"/>
      </g>
      <animate attributeName="opacity" values="0;0;.95;.8;0;0" keyTimes="0;.45;.52;.72;.85;1" dur="${f1(dur)}s" begin="${f1(begin)}s" repeatCount="indefinite"/>
    </g>`;
  }
  return o;
}
// A slow scanning pulse spreading out from a held world.
function pulse(x, y, R, r, accent) {
  const dur = 7 + r() * 3, begin = -(r() * dur);
  return `<circle cx="${f1(x)}" cy="${f1(y)}" r="${f1(R * 0.2)}" fill="none" stroke="${accent}" stroke-width="1.4" opacity="0">
    <animate attributeName="r" values="${f1(R * 0.2)};${f1(R * 1.6)}" dur="${f1(dur)}s" begin="${f1(begin)}s" repeatCount="indefinite"/>
    <animate attributeName="opacity" values="0;.55;0;0" keyTimes="0;.08;.6;1" dur="${f1(dur)}s" begin="${f1(begin)}s" repeatCount="indefinite"/>
  </circle>`;
}
// Gates: a turning square frame and a breathing glow.
function necronGate(x, y, s, accent) {
  return `<g transform="translate(${f1(x)} ${f1(y)})">
    <circle r="${f1(22 * s)}" fill="${accent}" opacity=".12"><animate attributeName="opacity" values=".05;.28;.05" dur="3.6s" repeatCount="indefinite"/></circle>
    <g><rect x="${f1(-19 * s)}" y="${f1(-19 * s)}" width="${f1(38 * s)}" height="${f1(38 * s)}" fill="none" stroke="${accent}" stroke-width="1.6" stroke-dasharray="${f1(6 * s)} ${f1(4 * s)}"/><rect x="${f1(-19 * s)}" y="${f1(-19 * s)}" width="${f1(38 * s)}" height="${f1(38 * s)}" fill="none" stroke="${accent}" stroke-width="6" opacity=".18"/>
      <animateTransform attributeName="transform" type="rotate" from="0" to="90" dur="8s" repeatCount="indefinite"/></g>
  </g>`;
}
// Imperial gate: a slow-turning brass cog ring around a flickering candle-gold glow.
function imperiumGate(x, y, s, accent) {
  const R = 20 * s, teeth = 12;
  let cogs = '';
  for (let i = 0; i < teeth; i++) {
    const a = (i / teeth) * Math.PI * 2, c = Math.cos(a), sn = Math.sin(a);
    cogs += `M${f1(c * R)} ${f1(sn * R)}L${f1(c * (R + 4 * s))} ${f1(sn * (R + 4 * s))}`;
  }
  return `<g transform="translate(${f1(x)} ${f1(y)})">
    <circle r="${f1(17 * s)}" fill="#ffb44a" opacity=".14"><animate attributeName="opacity" values=".08;.24;.12;.3;.1;.08" dur="2.3s" repeatCount="indefinite"/></circle>
    <g><circle r="${f1(R)}" fill="none" stroke="${accent}" stroke-width="1.4" stroke-opacity=".8"/><path d="${cogs}" stroke="${accent}" stroke-width="${f1(2.2 * s)}" stroke-linecap="butt" stroke-opacity=".8"/>
      <animateTransform attributeName="transform" type="rotate" from="0" to="360" dur="24s" repeatCount="indefinite"/></g>
  </g>`;
}
// Light running along circuit traces in the backdrop.
function dataPulses(box, r, accent) {
  let o = '';
  for (let i = 0; i < 7; i++) {
    let x = box.x + r() * box.w, y = box.y + r() * box.h;
    let d = `M${f1(x)} ${f1(y)}`;
    for (let k = 0; k < 4; k++) {
      const len = 60 + r() * 160;
      if (k % 2) y += (r() < 0.5 ? -1 : 1) * len; else x += (r() < 0.5 ? -1 : 1) * len;
      d += `L${f1(x)} ${f1(y)}`;
    }
    const dur = 5 + r() * 5, begin = -(r() * 12);
    o += `<path d="${d}" fill="none" stroke="${accent}" stroke-opacity=".08" stroke-width="1.2"/>
      <circle r="3.2" fill="${accent}" stroke="${accent}" stroke-opacity=".25" stroke-width="6" opacity="0">
        <animateMotion path="${d}" dur="${f1(dur)}s" begin="${f1(begin)}s" repeatCount="indefinite"/>
        <animate attributeName="opacity" values="0;.9;.9;0;0" keyTimes="0;.1;.55;.65;1" dur="${f1(dur)}s" begin="${f1(begin)}s" repeatCount="indefinite"/>
      </circle>`;
  }
  return o;
}

/* ---------- Drukhari ---------- */
// A slowly turning ring of barbed runes that breathes in and out.
function runeRing(x, y, R, r, accent, scale = 1) {
  const n = 6, dur = 50 + r() * 30;
  let runes = '';
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2;
    runes += `<path transform="translate(${f1(Math.cos(a) * R)} ${f1(Math.sin(a) * R)}) rotate(${f1((a * 180) / Math.PI + 90)}) scale(${scale})" d="${DRUKHARI_RUNES[Math.floor(r() * DRUKHARI_RUNES.length)]}" fill="none" stroke="${accent}" stroke-width="1.2" stroke-linecap="round"/>`;
  }
  const b = -(r() * 10);
  return `<g transform="translate(${f1(x)} ${f1(y)})" opacity=".0">
    <g>${runes}<animateTransform attributeName="transform" type="rotate" from="0" to="-360" dur="${f1(dur)}s" repeatCount="indefinite"/></g>
    <animate attributeName="opacity" values="0;.75;.75;0;0" keyTimes="0;.2;.55;.75;1" dur="10s" begin="${f1(b)}s" repeatCount="indefinite"/>
  </g>`;
}
// Shadowy wisps drifting out of a held world.
function wisps(x, y, R, r, color) {
  let o = '';
  for (let i = 0; i < 2; i++) {
    const a = r() * Math.PI * 2, L = R * (1.2 + r());
    const ex = x + Math.cos(a) * L, ey = y + Math.sin(a) * L;
    const cx = (x + ex) / 2 + (r() - 0.5) * L, cy = (y + ey) / 2 + (r() - 0.5) * L;
    const path = `M${f1(x)} ${f1(y)}Q${f1(cx)} ${f1(cy)} ${f1(ex)} ${f1(ey)}`;
    const dur = 6 + r() * 4, begin = -(r() * dur);
    o += `<path d="M0 0c-6 -2 -12 1 -16 -3c4 1 8 -1 10 -4c-1 3 2 6 6 7z" fill="${color}" opacity="0">
      <animateMotion path="${path}" rotate="auto" dur="${f1(dur)}s" begin="${f1(begin)}s" repeatCount="indefinite"/>
      <animate attributeName="opacity" values="0;.5;.3;0" keyTimes="0;.2;.7;1" dur="${f1(dur)}s" begin="${f1(begin)}s" repeatCount="indefinite"/>
    </path>`;
  }
  return o;
}
// Gates: a twisting spiral of light.
function drukhariGate(x, y, s, accent, accent2) {
  const spiral = a => {
    let d = '';
    for (let t = 0; t <= 1.001; t += 0.08) { const ang = a + t * 5, rr = 24 * s * t; d += `${d ? 'L' : 'M'}${f1(Math.cos(ang) * rr)} ${f1(Math.sin(ang) * rr)}`; }
    return d;
  };
  return `<g transform="translate(${f1(x)} ${f1(y)})">
    <circle r="${f1(24 * s)}" fill="${accent}" opacity=".1"><animate attributeName="opacity" values=".04;.22;.04" dur="4.2s" repeatCount="indefinite"/></circle>
    <g><path d="${spiral(0)}${spiral(Math.PI)}" fill="none" stroke="${accent2}" stroke-width="1.3" stroke-linecap="round" opacity=".8"/>
      <animateTransform attributeName="transform" type="rotate" from="0" to="-360" dur="9s" repeatCount="indefinite"/></g>
  </g>`;
}
// Brief violet crackles in the dark between worlds.
function crackles(box, r, accent) {
  let o = '';
  for (let i = 0; i < 6; i++) {
    let x = box.x + r() * box.w, y = box.y + r() * box.h;
    let d = `M${f1(x)} ${f1(y)}`;
    let a = r() * Math.PI * 2;
    for (let k = 0; k < 5; k++) { a += (r() - 0.5) * 1.4; x += Math.cos(a) * 22; y += Math.sin(a) * 22; d += `L${f1(x)} ${f1(y)}`; }
    const dur = 6 + r() * 6, begin = -(r() * dur);
    o += `<g opacity="0">${lit(d, accent, 1.4, ' stroke-linejoin="round"')}
      <animate attributeName="opacity" values="0;.85;0;.6;0;0" keyTimes="0;.02;.05;.07;.1;1" dur="${f1(dur)}s" begin="${f1(begin)}s" repeatCount="indefinite"/>
    </g>`;
  }
  return o;
}

/* ---------- Imperium ---------- */
// A watchfire on held ground: a small blaze between two stakes, with a servo-lamp drifting around it.
function watchfire(x, y, r) {
  const dur = 0.9 + r() * 0.5, orbit = 7 + r() * 4;
  return `<g transform="translate(${f1(x)} ${f1(y)})"><circle r="8" fill="#ffb44a" opacity=".13"/><path d="M-4 4V-2M4 4V-2M-4 3L4 3" stroke="#1a140e" stroke-width="1.2"/>
    <path d="M0 -6C2.6 -2.5 2.4 2 0 2.5C-2.4 2 -2.6 -2.5 0 -6Z" fill="#ffb02e" stroke="#7a2a10" stroke-width=".5"><animateTransform attributeName="transform" type="scale" values="1 1;.8 1.2;1.1 .9;1 1" dur="${f1(dur)}s" repeatCount="indefinite"/></path>
    <g><circle cx="${f1(orbit)}" r="1.3" fill="#fff1c9" stroke="#1a140e" stroke-width=".5"/><animateTransform attributeName="transform" type="rotate" from="0" to="360" dur="${f1(7 + r() * 5)}s" repeatCount="indefinite"/></g></g>`;
}
// Astropathic prayers in the backdrop: a point of gold light that swells into a thin cross, then fades.
function prayers(box, r) {
  let o = '';
  for (let i = 0; i < 7; i++) {
    const x = box.x + r() * box.w, y = box.y + r() * box.h, L = 12 + r() * 16, dur = 7 + r() * 6;
    o += `<g transform="translate(${f1(x)} ${f1(y)})"><g opacity="0"><path d="M0 ${f1(-L)}V${f1(L * 1.5)}M${f1(-L * 0.6)} 0H${f1(L * 0.6)}" stroke="#ffd98a" stroke-width="1.2"/><circle r="6" fill="#ffd98a" opacity=".2"/><circle r="1.8" fill="#fff1c9"/>
      <animate attributeName="opacity" values="0;.75;0;0" keyTimes="0;.12;.35;1" dur="${f1(dur)}s" begin="${f1(-(r() * dur))}s" repeatCount="indefinite"/></g></g>`;
  }
  return o;
}
// A slow convoy plying a lane between two supplied Imperial worlds: a few transports, spaced around the round trip,
// so some head out while others come back. Each keeps to its own side of the lane.
// Supply ships share the Imperium fleet-pin drawing (24x24, nose up), turned to face along the lane.
const IMPERIAL_SHIP = raceById('imperium')?.ship || 'M12 2 L19 21 L12 17 L5 21 Z';
function convoy(x1, y1, x2, y2, r, accent, scale, count = 3) {
  const len = Math.hypot(x2 - x1, y2 - y1), dur = Math.max(30, len / 6) * (0.9 + r() * 0.2), s = 1.1 * scale;
  const nx = -(y2 - y1) / (len || 1), ny = (x2 - x1) / (len || 1), phase = r();
  let o = '';
  for (let i = 0; i < count; i++) {
    const side = (i % 2 ? 1 : -1) * 3 * scale, ox = nx * side, oy = ny * side;
    const path = `M${f1(x1 + ox)} ${f1(y1 + oy)}L${f1(x2 + ox)} ${f1(y2 + oy)}L${f1(x1 + ox)} ${f1(y1 + oy)}`;
    o += `<g opacity=".95"><circle cx="${f1(-6 * s)}" r="${f1(2.4 * s)}" fill="#ffb44a" opacity=".85"><animate attributeName="opacity" values=".5;1;.6;.9;.5" dur="0.9s" repeatCount="indefinite"/></circle>
      <g transform="scale(${f1(0.55 * s)}) rotate(90) translate(-12 -12)"><path d="${IMPERIAL_SHIP}" fill="#c9b48a" stroke="#1a140e" stroke-width="1.4" stroke-linejoin="round"/></g>
      <animateMotion path="${path}" rotate="auto" dur="${f1(dur)}s" begin="${f1(-((phase + i / count) % 1) * dur)}s" repeatCount="indefinite"/></g>`;
  }
  return o;
}
// Lasgun volley across the front: three quick bolts, a flash where they land, then a pause before the next burst.
function lasVolley(x1, y1, x2, y2, r) {
  const dur = 2.4 + r() * 2.2, begin = -(r() * dur), path = `M${f1(x1)} ${f1(y1)}L${f1(x2)} ${f1(y2)}`;
  let o = '';
  for (let i = 0; i < 3; i++) {
    const t0 = 0.1 + i * 0.06, t1 = t0 + 0.07; // fraction of the cycle: fly fast, then wait unseen
    o += `<g opacity="0"><path d="M-3.5 0H3.5" stroke="#ffb27a" stroke-width="2.6" opacity=".45"/><path d="M-3 0H3" stroke="#ff5a2c" stroke-width="1.2" stroke-linecap="round"/>
      <animateMotion path="${path}" rotate="auto" dur="${f1(dur)}s" begin="${f1(begin)}s" repeatCount="indefinite" calcMode="linear" keyPoints="0;0;1;1" keyTimes="0;${t0.toFixed(2)};${t1.toFixed(2)};1"/>
      <animate attributeName="opacity" values="0;0;1;1;0;0" keyTimes="0;${(t0 - 0.001).toFixed(3)};${t0.toFixed(2)};${t1.toFixed(2)};${(t1 + 0.001).toFixed(3)};1" dur="${f1(dur)}s" begin="${f1(begin)}s" repeatCount="indefinite"/></g>`;
  }
  const hit = 0.1 + 2 * 0.06 + 0.07;
  o += `<circle cx="${f1(x2)}" cy="${f1(y2)}" r="3.2" fill="#ff7a3c" opacity="0"><animate attributeName="opacity" values="0;0;.9;0;0" keyTimes="0;${(hit - 0.08).toFixed(2)};${hit.toFixed(2)};${(hit + 0.08).toFixed(2)};1" dur="${f1(dur)}s" begin="${f1(begin)}s" repeatCount="indefinite"/></circle>`;
  return o;
}
// Targeting brackets that lock onto a world, flash a readout and let go.
function reticle(x, y, R, r, color) {
  const dur = 9 + r() * 6, begin = -(r() * dur), a = R * 0.55, b = R * 0.22;
  const corners = [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([sx, sy]) => `M${f1(sx * a)} ${f1(sy * (a - b))}V${f1(sy * a)}H${f1(sx * (a - b))}`).join('');
  return `<g transform="translate(${f1(x)} ${f1(y)})" opacity="0">
    <g><path d="${corners}" fill="none" stroke="${color}" stroke-width="1.6"/>
      <animateTransform attributeName="transform" type="scale" values="1.8;1;1;1" keyTimes="0;.12;.9;1" dur="${f1(dur)}s" begin="${f1(begin)}s" repeatCount="indefinite"/></g>
    <text y="${f1(-a - 6)}" text-anchor="middle" class="reticle-text" fill="${color}">TARGET IDENTIFIED</text>
    <animate attributeName="opacity" values="0;0;1;.85;1;0;0" keyTimes="0;.5;.55;.62;.7;.8;1" dur="${f1(dur)}s" begin="${f1(begin)}s" repeatCount="indefinite"/>
  </g>`;
}

// Canoptek scarabs: a few dark specks crawling in a loose loop over Necron ground.
function scarabs(x, y, r, color) {
  const pts = Array.from({ length: 5 }, (_, i) => { const a = i / 5 * Math.PI * 2 + r(), d = 6 + r() * 6; return [x + Math.cos(a) * d, y + Math.sin(a) * d * 0.8]; });
  const path = `M${pts.map(p => p.map(f1).join(' ')).join('L')}Z`, dur = 5 + r() * 4;
  return Array.from({ length: 6 }, (_, i) => `<circle r="1.5" fill="${color}" stroke="#04120a" stroke-width=".6" opacity=".95"><animateMotion path="${path}" dur="${f1(dur)}s" begin="${f1(-i * dur / 6 - r())}s" repeatCount="indefinite"/></circle>`).join('');
}
// Gauss arc: green lightning from Necron ground into a bordering enemy hex, flashing now and then.
function gaussArc(x1, y1, x2, y2, r, color) {
  const dur = 2.2 + r() * 2.5, begin = -(r() * dur), mx = (x1 + x2) / 2 + (r() - 0.5) * 6, my = (y1 + y2) / 2 + (r() - 0.5) * 6;
  const zig = `M${f1(x1)} ${f1(y1)}L${f1(mx)} ${f1(my)}L${f1(x2)} ${f1(y2)}`;
  return `<g opacity="0"><path d="${zig}" stroke="${color}" stroke-width="2.4" opacity=".35"/><path d="${zig}" stroke="#d9ffe6" stroke-width=".8"/>
    <circle cx="${f1(x2)}" cy="${f1(y2)}" r="3" fill="${color}" opacity=".6"/>
    <animate attributeName="opacity" values="0;0;1;.3;1;.6;0;0" keyTimes="0;.45;.48;.53;.58;.66;.75;1" dur="${f1(dur)}s" begin="${f1(begin)}s" repeatCount="indefinite"/></g>`;
}

// Supply line on a planet map: a dashed brass track from the depot with crates running along it.
function supplyLine(x1, y1, x2, y2, r, accent) {
  const len = Math.hypot(x2 - x1, y2 - y1), dur = Math.max(3, len / 14) * (0.85 + r() * 0.3);
  const path = `M${f1(x1)} ${f1(y1)}L${f1(x2)} ${f1(y2)}`;
  const crate = begin => `<rect x="-2.8" y="-2" width="5.6" height="4" fill="#c9a052" stroke="#2a1d10" stroke-width=".5"><animateMotion path="${path}" rotate="auto" dur="${f1(dur)}s" begin="${f1(begin)}s" repeatCount="indefinite"/></rect>`;
  return `<g opacity=".9"><path d="${path}" stroke="#1a1206" stroke-width="3.4" opacity=".6"/>
    <path d="${path}" stroke="${accent}" stroke-width="1.6" stroke-dasharray="5 3"><animate attributeName="stroke-dashoffset" values="14;0" dur="1.4s" repeatCount="indefinite"/></path>
    ${crate(-r() * dur)}${crate(-r() * dur)}</g>`;
}
// A supply line cut by a lost city: dark, broken in the middle, nothing moving.
function severedLine(x1, y1, x2, y2) {
  const lerp = t => [x1 + (x2 - x1) * t, y1 + (y2 - y1) * t].map(f1).join(' ');
  const broken = `M${lerp(0)}L${lerp(0.42)}M${lerp(0.58)}L${lerp(1)}`;
  return `<g opacity=".75"><path d="${broken}" stroke="#1a0b06" stroke-width="3.4" opacity=".6"/>
    <path d="${broken}" stroke="#a3362a" stroke-width="1.4" stroke-dasharray="5 3"/>
    <g transform="translate(${lerp(0.5)})"><path d="M-3 -3L3 3M3 -3L-3 3" stroke="#e0523a" stroke-width="1.6"/></g></g>`;
}

// Drukhari raid on an enemy hex: blade slashes that flash and fade, then strike again elsewhere in time.
function raidSlash(x, y, r, color) {
  const dur = 4 + r() * 4, begin = -(r() * dur), a = r() * 60 - 30;
  const cut = (dx, len) => `<path d="M${f1(dx - len / 2)} ${f1(-len / 2)}L${f1(dx + len / 2)} ${f1(len / 2)}" stroke="${color}" stroke-width="1.9" stroke-linecap="round"/>`;
  return `<g transform="translate(${f1(x)} ${f1(y)}) rotate(${f1(a)})" opacity="0">${cut(-2.5, 9)}${cut(0.5, 12)}${cut(3.5, 8)}
    <animate attributeName="opacity" values="0;0;1;.4;0;0" keyTimes="0;.55;.6;.7;.8;1" dur="${f1(dur)}s" begin="${f1(begin)}s" repeatCount="indefinite"/></g>`;
}
// A slow shadowy veil drifting over Drukhari-held ground.
function veil(x, y, r, color) {
  const dur = 9 + r() * 6, dx = (r() - 0.5) * 16;
  return `<ellipse cx="${f1(x)}" cy="${f1(y)}" rx="16" ry="8" fill="${color}" stroke="${color}" stroke-opacity=".3" stroke-width="7" opacity="0">
    <animate attributeName="opacity" values="0;.22;.12;.25;0" dur="${f1(dur)}s" begin="${f1(-r() * dur)}s" repeatCount="indefinite"/>
    <animateTransform attributeName="transform" type="translate" values="0 0;${f1(dx)} -4;0 0" dur="${f1(dur)}s" repeatCount="indefinite"/></ellipse>`;
}

/**
 * Flavour layer for the current map.
 * ctx: { theme: 'necron'|'drukhari'|'knights'|..., accent, accent2, level, worlds: [{x, y, id}], gates: [{x, y, id}], box, scale }
 * worlds = places held by the army's own faction; gates = portal pins.
 */
export function flairSVG(ctx) {
  const { theme, accent, accent2, worlds = [], gates = [], box, scale = 1, level, lanes = [], targets = [], supply = [], severed = [], front = [], arcs = [], seats = [], hunts = [], marches = [], wrecks = [], house = '', bar = 0 } = ctx;
  if (!Object.hasOwn(PROFILE_RACE, theme)) return ''; // only the army profiles have flair
  const r = rand(`${theme}|${level}|${worlds.map(w => w.id).join(',')}`);
  const planet = level === 'planet';
  const R = planet ? 14 : level === 'system' ? 40 : 44;
  let o = '<g class="flair" pointer-events="none" aria-hidden="true">';
  // The Story journal's marks, kept under the army's own effects (the Chaos Knights draw theirs below).
  o += omens(theme, { worlds, targets, hunts, wrecks, house, bar, planet, R, scale, r });
  // Troops on the move, and held seats of power.
  const ground = () => marches.slice(0, 3).map(m => troops(theme, m, r)).join('') + seats.slice(0, 3).map(t => seatGlow(theme, t.x, t.y, r)).join('');
  // lanes, supply, severed, arcs, hunts and marches are line segments: [x1, y1, x2, y2]
  if (theme === 'original') {
    if (box && !planet) o += prayers(box, r);
    if (planet) for (const w of worlds.slice(0, 6)) o += watchfire(w.x, w.y, r);
    for (const l of lanes.slice(0, 8)) o += convoy(l[0], l[1], l[2], l[3], r, accent, scale);
    for (const l of supply.slice(0, 6)) o += supplyLine(l[0], l[1], l[2], l[3], r, accent);
    for (const l of severed.slice(0, 3)) o += severedLine(l[0], l[1], l[2], l[3]);
    if (planet) o += ground();
    if (planet) for (const a of arcs.slice(0, 4)) o += lasVolley(a[0], a[1], a[2], a[3], r);
    for (const t of [...targets, ...front].slice(0, 4)) o += reticle(t.x, t.y, planet ? 22 : 60, r, '#e0523a');
    for (const g of gates) o += imperiumGate(g.x, g.y, scale, accent);
    return o + '</g>';
  }
  if (theme === 'knights') return o + knightsLayer(ctx, r, R) + '</g>';
  if (theme === 'necron') {
    if (box && !planet) o += dataPulses(box, r, accent);
    for (const w of worlds) o += quiet((planet ? '' : pulse(w.x, w.y, R, r, accent)) + glyphHalo(w.x, w.y, R, r, accent, planet ? 0.6 : 1.2, planet ? 1 : 4), planet ? {} : w);
    if (planet) {
      for (const w of worlds.slice(0, 4)) o += scarabs(w.x, w.y, r, accent);
      for (const a of arcs.slice(0, 4)) o += gaussArc(a[0], a[1], a[2], a[3], r, accent);
      o += ground();
      for (const t of front.slice(0, 5)) o += flay(t.x, t.y, r);
      for (const t of seats.slice(0, 2)) o += glyphHalo(t.x, t.y, 26, r, accent, 0.9, 2);
    }
    for (const g of gates) o += necronGate(g.x, g.y, scale, accent);
  } else {
    if (box && !planet) o += crackles(box, r, accent);
    for (const w of worlds) o += quiet((planet ? veil(w.x, w.y, r, accent2) : '') + runeRing(w.x, w.y, R * 1.15, r, accent2, planet ? 0.5 : 1.1) + (planet ? '' : wisps(w.x, w.y, R, r, accent)), planet ? {} : w);
    if (planet) o += ground();
    if (planet) for (const a of arcs.slice(0, 4)) o += darkLance(a, r);
    for (const t of front.slice(0, 5)) o += raidSlash(t.x, t.y, r, '#ff4f8b');
    for (const g of gates) o += drukhariGate(g.x, g.y, scale, accent, accent2);
  }
  return o + '</g>';
}

// Which factions count as "ours" for each army: by race from the catalogue, or a telling id or name.
const ours = (races, words) => f => races.includes(f.race) || words.test(f.id) || words.test(f.name);
export const PROFILE_RACE = {
  // The Imperial Guard is a separate army (its profile is still to come), so it never counts as the Imperium.
  original: f => !/guard|militarum/i.test(`${f.id} ${f.name}`) && ours(['imperium', 'marines'], /imperi|astartes|space ?marine/i)(f),
  necron: ours(['necrons'], /necron/i),
  drukhari: ours(['drukhari'], /drukhari|dark ?eldar/i),
  knights: ours(['chaosknights'], /(chaos|fallen|renegade|traitor)[ -]?knight/i),
};
