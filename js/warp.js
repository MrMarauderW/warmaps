// The timeline's background: a tunnel through the warp, different for each army profile.
//   Imperium: the Astronomican, a golden beacon with a cross of light, halo rings and drifting embers.
//   Necron:   a dimensional corridor, green on black, hexagon rings, tunnel spokes and scanlines.
//   Drukhari: the Webway, violet and crimson, thorned rings and streaks that spiral in.
//   Chaos Knights: the throat of a furnace, saw-toothed rings, iron chains running into the fire, sparks,
//             and a core that beats like a heavy footfall.
// Runs only while the timeline is open. With reduced motion it draws a single still frame.
//
// Kept cheap so it stays smooth: the background, vortex and core are painted once into off-screen layers
// and only copied each frame; streaks and embers are drawn in a handful of batches (one per colour and
// brightness) instead of one by one; and if frames still take too long, the canvas drops to a lower resolution.

const STYLES = {
  // Any profile without its own style: the original violet warp, tinted by the profile's colour.
  default: { bg: ['#2a0f45', '#140726', '#030208'], palette: ['@', '#8a5cff', '#3fd0ff', '#ff5fd2', '#b6f0ff'],
    vortex: ['@', '#8a5cff'], ring: 'ellipse', ringColor: '@', core: ['#ffffffaa', '@55'] },
  original: { bg: ['#3d2008', '#170c04', '#050302'], palette: ['#ffd27a', '#e8b84a', '#ff9a3c', '#fff1c9', '#c0392b'],
    vortex: ['#e8b84a', '#8a2a10'], ring: 'halo', ringColor: '#ffd27a', core: ['#fffbe8ee', '#ffcf6a66'], rays: 4, embers: 70 },
  necron: { bg: ['#0a3a1f', '#04160c', '#010302'], palette: ['#46f08a', '#7dffb0', '#1fd6c0', '#d8fff0'],
    vortex: ['#46f08a', '#0f7a4a'], ring: 'hex', ringColor: '#46f08a', core: ['#d8fff0cc', '#46f08a55'], spokes: 12, scan: true, cap: 'butt' },
  drukhari: { bg: ['#3a0f3f', '#16061f', '#040106'], palette: ['#c06cff', '#ff4f7a', '#ff8ad8', '#7a2cff', '#e6c2ff'],
    vortex: ['#c06cff', '#8a0f3a'], ring: 'thorn', ringColor: '#ff6fb0', core: ['#ffd6f5cc', '#c06cff55'], twist: 1.8 },
  knights: { bg: ['#5a1606', '#1c0705', '#050202'], palette: ['#ff6a35', '#ffb02e', '#e0301a', '#ffe0b0', '#8a2a1a'],
    vortex: ['#ff5a1f', '#6a0f0a'], ring: 'saw', ringColor: '#ff6a35', core: ['#fff0c8ee', '#ff6a3577'], chains: 7, embers: 110, emberColor: '#ff8a3c', tread: 1.9, cap: 'butt' },
};
const BANDS = [{ a: 0.35, w: 1 }, { a: 0.65, w: 1.8 }, { a: 1, w: 2.8 }]; // far, middle, near
const QUALITY = [1, 0.75, 0.6, 0.5]; // canvas resolution steps, used when frames run slow
// The most canvas pixels drawn per frame, whatever the screen: a 1080p screen is drawn at full size,
// a 4K, Retina or 5120-wide ultrawide screen is drawn smaller and stretched, so it costs about the same.
const PIXEL_BUDGET = 2.2e6;

let canvas, ctx, raf = 0, parts = [], rings = [], embers = [], W = 0, H = 0, R = 0, cx = 0, cy = 0, px = 1;
let last = 0, t = 0, st = STYLES.default, colors = [];
let bg = null, vortex = null, core = null; // pre-painted layers
let q = 0, slow = 0, fast = 0; // current quality step and frame-time counters
const still = () => matchMedia('(prefers-reduced-motion: reduce)').matches;

const layer = (w, h) => { const c = document.createElement('canvas'); c.width = Math.max(1, Math.round(w)); c.height = Math.max(1, Math.round(h)); return c; };

// The style for the current army profile, with '@' replaced by the profile's own colour.
function styleFor(theme, accent) {
  const s = STYLES[theme] || STYLES.default, swap = c => c.replace('@', accent);
  return { ...s, palette: s.palette.map(swap), vortex: s.vortex.map(swap), ringColor: swap(s.ringColor), core: s.core.map(swap) };
}

// Paint the parts that don't move: the deep background (with spokes and scanlines for the Necrons, chains for the Chaos Knights),
// the vortex arms and the glowing core (with a cross of light for the Imperium).
function paintLayers() {
  bg = layer(W, H);
  let g = bg.getContext('2d');
  const grad = g.createRadialGradient(cx, cy, 0, cx, cy, R * 0.7);
  grad.addColorStop(0, st.bg[0]); grad.addColorStop(0.25, st.bg[1]); grad.addColorStop(1, st.bg[2]);
  g.fillStyle = grad; g.fillRect(0, 0, W, H);
  if (st.spokes) {
    g.strokeStyle = st.palette[0]; g.globalAlpha = 0.07; g.lineWidth = px;
    g.beginPath();
    for (let i = 0; i < st.spokes; i++) {
      const a = (i / st.spokes) * Math.PI * 2;
      g.moveTo(cx + Math.cos(a) * 40 * px, cy + Math.sin(a) * 25 * px); g.lineTo(cx + Math.cos(a) * R, cy + Math.sin(a) * R * 0.62);
    }
    g.stroke();
  }
  if (st.chains) {
    // Chains hauled out of the fire: flat links that grow as they come closer, drawn dark with a hot edge.
    for (let i = 0; i < st.chains; i++) {
      const a = (i / st.chains) * Math.PI * 2 + 0.35, ux = Math.cos(a), uy = Math.sin(a) * 0.75, turn = Math.atan2(uy, ux);
      for (let d = 70 * px, k = 0; d < R; k++) {
        const L = d * 0.13, wide = (k % 2 ? 0.2 : 0.42) * L; // every other link is seen edge-on
        g.save(); g.translate(cx + ux * d, cy + uy * d); g.rotate(turn);
        g.globalAlpha = Math.min(0.85, 0.25 + d / R);
        g.beginPath(); g.ellipse(0, 0, L * 0.62, wide, 0, 0, Math.PI * 2);
        g.lineWidth = L * 0.24; g.strokeStyle = '#0a0403'; g.stroke();
        g.lineWidth = L * 0.07; g.strokeStyle = '#a8432a'; g.stroke();
        g.restore();
        d += L;
      }
    }
  }
  if (st.scan) {
    g.globalAlpha = 0.12; g.fillStyle = '#000';
    for (let y = 0; y < H; y += 3 * px) g.fillRect(0, y, W, px);
  }
  g.globalAlpha = 1;

  // The vortex: soft arms around the centre, in a small square that is turned and stretched each frame.
  const V = 512, vc = V / 2;
  vortex = layer(V, V);
  g = vortex.getContext('2d');
  g.globalCompositeOperation = 'lighter';
  for (let i = 0; i < 5; i++) {
    const ang = i * 1.257, dist = vc * (0.2 + i * 0.1);
    const x = vc + Math.cos(ang) * dist, y = vc + Math.sin(ang) * dist;
    const b = g.createRadialGradient(x, y, 0, x, y, vc * 0.55);
    b.addColorStop(0, st.vortex[i % 2] + '30'); b.addColorStop(1, '#00000000');
    g.fillStyle = b; g.fillRect(0, 0, V, V);
  }

  core = layer(256, 256);
  g = core.getContext('2d');
  const c = g.createRadialGradient(128, 128, 0, 128, 128, 128);
  c.addColorStop(0, st.core[0]); c.addColorStop(0.3, st.core[1]); c.addColorStop(1, '#00000000');
  g.fillStyle = c; g.fillRect(0, 0, 256, 256);
  if (st.rays) {
    // The Astronomican's cross of light: thin beams fading out from the centre.
    g.globalCompositeOperation = 'lighter';
    for (let i = 0; i < st.rays; i++) {
      g.save(); g.translate(128, 128); g.rotate((i / st.rays) * Math.PI);
      const beam = g.createLinearGradient(-128, 0, 128, 0);
      beam.addColorStop(0, '#00000000'); beam.addColorStop(0.5, '#fff4cccc'); beam.addColorStop(1, '#00000000');
      g.fillStyle = beam; g.fillRect(-128, -1.5, 256, 3);
      g.restore();
    }
  }
}

function size() {
  const cw = canvas.clientWidth || 1, ch = canvas.clientHeight || 1;
  const fit = Math.sqrt(PIXEL_BUDGET / (cw * ch));
  const scale = Math.min(devicePixelRatio || 1, 1.5, fit) * QUALITY[q];
  W = cw * scale; H = ch * scale;
  canvas.width = Math.max(1, Math.round(W)); canvas.height = Math.max(1, Math.round(H));
  R = Math.hypot(W, H); px = W / cw;
  // The vanishing point sits right of centre: the timeline runs left to right, into the future.
  // On very wide screens it stays within reach of the line's end instead of drifting to the far edge.
  cx = Math.min(W * 0.62, W * 0.5 + 900 * px); cy = H * 0.5;
  paintLayers();
  const n = Math.round(Math.min(420, (cw * ch) / 4500));
  if (parts.length !== n) parts = Array.from({ length: n }, () => spawn(Math.random()));
  embers = Array.from({ length: Math.round(Math.min(2.5, cw / 1600) * (st.embers || 0)) }, () => ember(true));
}

function spawn(z = 1) {
  return { a: Math.random() * Math.PI * 2, z: 0.05 + z * 0.95, s: 0.35 + Math.random() * 0.9, c: (Math.random() * colors.length) | 0 };
}

// Embers: sparks drifting up through the light (candle ash for the Imperium, furnace sparks for the Chaos Knights).
function ember(anywhere) {
  return { x: Math.random() * W, y: anywhere ? Math.random() * H : H + 10 * px, v: (8 + Math.random() * 22) * px, d: (Math.random() - 0.5) * 10 * px, s: (1 + Math.random() * 1.6) * px, f: Math.random() * 6 };
}

// One ring's outline: an ellipse, a halo (double ring), a hexagon, a thorned star or a saw blade.
function ringPath(r, rot) {
  const flat = 0.62;
  if (st.ring === 'halo') {
    ctx.ellipse(cx, cy, r, r * flat, 0, 0, Math.PI * 2);
    ctx.moveTo(cx + r * 0.93, cy); ctx.ellipse(cx, cy, r * 0.93, r * 0.93 * flat, 0, 0, Math.PI * 2);
    return;
  }
  if (st.ring === 'ellipse') { ctx.ellipse(cx, cy, r, r * flat, rot, 0, Math.PI * 2); return; }
  if (st.ring === 'saw') {
    // Slanted teeth: each one climbs slowly and drops straight back.
    for (let i = 0; i <= 26; i++) {
      const a = rot + (i / 26) * Math.PI * 2, c = Math.cos(a), s = Math.sin(a) * flat;
      if (i) ctx.lineTo(cx + c * r, cy + s * r); else ctx.moveTo(cx + c * r, cy + s * r);
      if (i < 26) ctx.lineTo(cx + c * r * 0.87, cy + s * r * 0.87);
    }
    return;
  }
  const n = st.ring === 'hex' ? 6 : 20, inner = st.ring === 'thorn' ? 0.82 : 1;
  for (let i = 0; i <= n; i++) {
    const a = rot + (i / n) * Math.PI * 2, rr = i % 2 && st.ring === 'thorn' ? r * inner : r;
    const x = cx + Math.cos(a) * rr, y = cy + Math.sin(a) * rr * flat;
    if (i) ctx.lineTo(x, y); else ctx.moveTo(x, y);
  }
}

function frame(dt) {
  t += dt;
  ctx.globalCompositeOperation = 'source-over'; ctx.globalAlpha = 1;
  ctx.drawImage(bg, 0, 0);

  ctx.globalCompositeOperation = 'lighter';
  // Two copies of the vortex turning opposite ways.
  const vs = R * 1.1;
  for (const dir of [1, -1]) {
    ctx.save();
    ctx.translate(cx, cy); ctx.rotate(t * 0.06 * dir); ctx.scale(1, 0.6);
    ctx.drawImage(vortex, -vs / 2, -vs / 2, vs, vs);
    ctx.restore();
  }
  // The core breathes; for the Chaos Knights it jumps with each heavy footfall and dies down again.
  const beat = st.tread ? 34 * Math.exp(-((t % st.tread) / st.tread) * 5) : Math.sin(t * 1.7) * 12;
  const cs = (90 + beat) * 2 * px * (st.rays || st.tread ? 1.6 : 1);
  ctx.drawImage(core, cx - cs / 2, cy - cs / 2, cs, cs);

  // Rings of warp energy pulsing outwards.
  if (!rings.length || rings[rings.length - 1].r > R * 0.06) rings.push({ r: 4 });
  rings = rings.filter(r => r.r < R);
  ctx.strokeStyle = st.ringColor; ctx.lineWidth = 1.5 * px;
  const rot = st.ring === 'ellipse' ? Math.sin(t * 0.2) * 0.2 : t * (st.ring === 'thorn' ? -0.25 : 0.1);
  for (const r of rings) {
    r.r += dt * (R * 0.02 + r.r * 0.9);
    ctx.globalAlpha = 0.35 * (1 - r.r / R);
    ctx.beginPath(); ringPath(r.r, rot); ctx.stroke();
  }

  // Streaks rushing past: move them all, then draw one path per colour and brightness band.
  // On the Webway they curl as they come closer.
  const k = R * 0.06, tw = st.twist || 0, paths = colors.map(() => BANDS.map(() => []));
  for (const p of parts) {
    const z0 = p.z;
    p.z -= dt * 0.32 * p.s;
    if (p.z <= 0.02) { Object.assign(p, spawn()); continue; }
    const band = p.z > 0.66 ? 0 : p.z > 0.33 ? 1 : 2;
    paths[p.c][band].push(p, z0);
  }
  ctx.lineCap = st.cap || 'round';
  for (let c = 0; c < colors.length; c++) {
    ctx.strokeStyle = colors[c];
    for (let b = 0; b < BANDS.length; b++) {
      const list = paths[c][b];
      if (!list.length) continue;
      ctx.globalAlpha = BANDS[b].a; ctx.lineWidth = BANDS[b].w * px;
      ctx.beginPath();
      for (let i = 0; i < list.length; i += 2) {
        const p = list[i], z0 = list[i + 1], r0 = k / z0, r1 = k / p.z;
        const a0 = p.a + tw * (1 - z0) * (1 - z0), a1 = p.a + tw * (1 - p.z) * (1 - p.z);
        ctx.moveTo(cx + Math.cos(a0) * r0, cy + Math.sin(a0) * r0 * 0.75);
        ctx.lineTo(cx + Math.cos(a1) * r1, cy + Math.sin(a1) * r1 * 0.75);
      }
      ctx.stroke();
    }
  }

  // Embers, all in one batch.
  if (embers.length) {
    ctx.fillStyle = st.emberColor || '#ffb35c';
    for (const e of embers) {
      e.y -= e.v * dt; e.x += Math.sin(t + e.f) * e.d * dt; e.f += dt * 3;
      if (e.y < -10) Object.assign(e, ember(false));
    }
    ctx.globalAlpha = 0.7;
    ctx.beginPath();
    for (const e of embers) ctx.rect(e.x, e.y, e.s, e.s);
    ctx.fill();
  }
  ctx.globalAlpha = 1; ctx.globalCompositeOperation = 'source-over';
}

// If frames keep taking too long, lower the resolution one step (and raise it again when there is room).
function adapt(ms) {
  if (ms > 22) { slow++; fast = 0; } else if (ms < 9) { fast++; slow = 0; } else { slow = 0; fast = 0; }
  if (slow > 20 && q < QUALITY.length - 1) { q++; slow = 0; size(); }
  else if (fast > 240 && q > 0) { q--; fast = 0; size(); }
}

function loop(now) {
  const ms = now - last, dt = Math.min(0.05, ms / 1000 || 0.016);
  last = now;
  frame(dt);
  // A long gap means the tab was hidden or the computer was busy elsewhere: don't count it as slow.
  if (ms < 250) adapt(ms);
  raf = requestAnimationFrame(loop);
}

let resizeTimer = 0;
const onResize = () => {
  clearTimeout(resizeTimer);
  resizeTimer = setTimeout(() => { if (canvas) { size(); if (still()) frame(0.016); } }, 120);
};

// Start (or restart, after the army profile changes) the warp on this canvas.
export function startWarp(el) {
  // desynchronized is a speed hint some browsers use and the rest ignore.
  canvas = el; ctx = el.getContext('2d', { alpha: false, desynchronized: true }) || el.getContext('2d');
  let accent = getComputedStyle(document.body).getPropertyValue('--accent').trim();
  if (!/^#[0-9a-f]{6}$/i.test(accent)) accent = '#46f08a';
  st = styleFor(document.body.dataset.theme, accent);
  colors = st.palette;
  parts = []; size(); rings = []; t = 0; slow = 0; fast = 0;
  removeEventListener('resize', onResize); addEventListener('resize', onResize);
  cancelAnimationFrame(raf);
  if (still()) {
    // One still frame: give the streaks some length so it still reads as motion.
    for (const p of parts) p.z = Math.min(p.z, 0.9);
    frame(0.12);
  } else { last = performance.now(); raf = requestAnimationFrame(loop); }
}

export function stopWarp() {
  cancelAnimationFrame(raf); raf = 0;
  removeEventListener('resize', onResize);
  bg = vortex = core = null; // free the layers while the timeline is closed
}
