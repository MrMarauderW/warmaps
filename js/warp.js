// The timeline's background: a tunnel through the warp. Streaks of light rush out of a vanishing point,
// rings of energy pulse outwards and a slow vortex turns behind them, tinted by the army profile's colour.
// Runs only while the timeline is open. With reduced motion it draws a single still frame.
//
// Kept cheap so it stays smooth: the background and vortex are painted once into off-screen layers and
// only copied each frame; the streaks are drawn in a handful of batches (one per colour and brightness)
// instead of one by one; and if frames still take too long, the canvas drops to a lower resolution.

const PALETTE = ['#8a5cff', '#3fd0ff', '#ff5fd2', '#b6f0ff'];
const BANDS = [{ a: 0.35, w: 1 }, { a: 0.65, w: 1.8 }, { a: 1, w: 2.8 }]; // far, middle, near
const QUALITY = [1, 0.75, 0.6, 0.5]; // canvas resolution steps, used when frames run slow

let canvas, ctx, raf = 0, parts = [], rings = [], W = 0, H = 0, R = 0, cx = 0, cy = 0;
let last = 0, t = 0, accent = '#46f08a', colors = [];
let bg = null, vortex = null, core = null; // pre-painted layers
let q = 0, slow = 0, fast = 0; // current quality step and frame-time counters
const still = () => matchMedia('(prefers-reduced-motion: reduce)').matches;

const layer = (w, h) => { const c = document.createElement('canvas'); c.width = Math.max(1, Math.round(w)); c.height = Math.max(1, Math.round(h)); return c; };

// Paint the parts that don't move: the deep background, the vortex arms and the glowing core.
function paintLayers() {
  bg = layer(W, H);
  let g = bg.getContext('2d');
  const grad = g.createRadialGradient(cx, cy, 0, cx, cy, R * 0.7);
  grad.addColorStop(0, '#2a0f45'); grad.addColorStop(0.25, '#140726'); grad.addColorStop(1, '#030208');
  g.fillStyle = grad; g.fillRect(0, 0, W, H);

  // The vortex: soft arms around the centre, in a small square that is turned and stretched each frame.
  const V = 512, vc = V / 2;
  vortex = layer(V, V);
  g = vortex.getContext('2d');
  g.globalCompositeOperation = 'lighter';
  for (let i = 0; i < 5; i++) {
    const ang = i * 1.257, dist = vc * (0.2 + i * 0.1);
    const x = vc + Math.cos(ang) * dist, y = vc + Math.sin(ang) * dist;
    const b = g.createRadialGradient(x, y, 0, x, y, vc * 0.55);
    b.addColorStop(0, (i % 2 ? PALETTE[0] : accent) + '30'); b.addColorStop(1, '#00000000');
    g.fillStyle = b; g.fillRect(0, 0, V, V);
  }

  core = layer(256, 256);
  g = core.getContext('2d');
  const c = g.createRadialGradient(128, 128, 0, 128, 128, 128);
  c.addColorStop(0, '#ffffffaa'); c.addColorStop(0.3, accent + '55'); c.addColorStop(1, '#00000000');
  g.fillStyle = c; g.fillRect(0, 0, 256, 256);
}

function size() {
  const scale = Math.min(devicePixelRatio || 1, 1) * QUALITY[q];
  W = canvas.clientWidth * scale; H = canvas.clientHeight * scale;
  canvas.width = Math.max(1, Math.round(W)); canvas.height = Math.max(1, Math.round(H));
  R = Math.hypot(W, H);
  // The vanishing point sits right of centre: the timeline runs left to right, into the future.
  cx = W * 0.62; cy = H * 0.5;
  paintLayers();
  const n = Math.round(Math.min(380, (canvas.clientWidth * canvas.clientHeight) / 4500));
  if (parts.length !== n) parts = Array.from({ length: n }, () => spawn(Math.random()));
}

function spawn(z = 1) {
  return { a: Math.random() * Math.PI * 2, z: 0.05 + z * 0.95, s: 0.35 + Math.random() * 0.9, c: (Math.random() * colors.length) | 0 };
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
  const cs = (90 + Math.sin(t * 1.7) * 12) * 2 * (W / (canvas.clientWidth || W));
  ctx.drawImage(core, cx - cs / 2, cy - cs / 2, cs, cs);

  // Rings of warp energy pulsing outwards.
  if (!rings.length || rings[rings.length - 1].r > R * 0.06) rings.push({ r: 4 });
  rings = rings.filter(r => r.r < R);
  ctx.strokeStyle = accent; ctx.lineWidth = 1.5;
  const tilt = Math.sin(t * 0.2) * 0.2;
  for (const r of rings) {
    r.r += dt * (R * 0.02 + r.r * 0.9);
    ctx.globalAlpha = 0.35 * (1 - r.r / R);
    ctx.beginPath(); ctx.ellipse(cx, cy, r.r, r.r * 0.62, tilt, 0, Math.PI * 2); ctx.stroke();
  }

  // Streaks rushing past: move them all, then draw one path per colour and brightness band.
  const k = R * 0.06, paths = colors.map(() => BANDS.map(() => []));
  for (const p of parts) {
    const z0 = p.z;
    p.z -= dt * 0.32 * p.s;
    if (p.z <= 0.02) { Object.assign(p, spawn()); continue; }
    const band = p.z > 0.66 ? 0 : p.z > 0.33 ? 1 : 2;
    paths[p.c][band].push(p, z0);
  }
  ctx.lineCap = 'round';
  const px = W / (canvas.clientWidth || W);
  for (let c = 0; c < colors.length; c++) {
    ctx.strokeStyle = colors[c];
    for (let b = 0; b < BANDS.length; b++) {
      const list = paths[c][b];
      if (!list.length) continue;
      ctx.globalAlpha = BANDS[b].a; ctx.lineWidth = BANDS[b].w * px;
      ctx.beginPath();
      for (let i = 0; i < list.length; i += 2) {
        const p = list[i], r0 = k / list[i + 1], r1 = k / p.z;
        const sx = Math.cos(p.a), sy = Math.sin(p.a) * 0.75;
        ctx.moveTo(cx + sx * r0, cy + sy * r0); ctx.lineTo(cx + sx * r1, cy + sy * r1);
      }
      ctx.stroke();
    }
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
  adapt(ms);
  raf = requestAnimationFrame(loop);
}

let resizeTimer = 0;
const onResize = () => {
  clearTimeout(resizeTimer);
  resizeTimer = setTimeout(() => { if (canvas) { size(); if (still()) frame(0.016); } }, 120);
};

export function startWarp(el) {
  canvas = el; ctx = el.getContext('2d', { alpha: false, desynchronized: true });
  accent = getComputedStyle(document.body).getPropertyValue('--accent').trim();
  if (!/^#[0-9a-f]{6}$/i.test(accent)) accent = '#46f08a';
  colors = [accent, ...PALETTE];
  parts = []; size(); rings = []; t = 0; slow = 0; fast = 0;
  addEventListener('resize', onResize);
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
