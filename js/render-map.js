// Draws the map itself: the sector, a system or a planet surface, with frame, pins and lanes.
import { ICONS, iconD } from './icons.js';
import { theme, themeId } from './themes.js';
import { PROFILE_RACE } from './flair.js';
import { planetMarks, planetSVG, mapDefs, mapBounds } from './planetgen.js';
import { DEFAULT_RADIUS, hazardDefs, hazardSVG } from './hazards.js';
import { clamp, esc, isPhone, mix, MOTION, rng, safeId, shorten } from './util.js';
import { claimable, laneId, NEUTRAL, orbitR, PLANET_TYPES, planetScope, planetXY } from './rules.js';
import { battleCount, curPlanet, curSys, D, faction, fColor, S, sys } from './state.js';
import { isContested, planetMap } from './data.js';
import { pinD } from './ui.js';
import { applyVB, scenery, sectorBox, svg, systemBox } from './view.js';
import { planetFlair, sectorFlair, systemFlair } from './render-flair.js';

// Backdrops are the same every time for a given army and level, so each is built once.
const starCache = {};

// Chart backdrop for the current army: base colour, stains, decoration and stars.
function starfield(key, x0, y0, w, h, n) {
  const T = theme().chart, ck = `${themeId()}|${key}`;
  if (starCache[ck]) return starCache[ck];
  const r = rng(key.length * 7919 + n);
  let out = `<rect x="${x0}" y="${y0}" width="${w}" height="${h}" fill="${T.bg}"/>`;
  out += `<rect x="${x0}" y="${y0}" width="${w}" height="${h}" fill="url(#t-stipple)" opacity="${T.decor === 'grid' ? 0.5 : 0.25}"/>`;
  for (let i = 0; i < 8; i++) {
    out += `<circle cx="${(x0 + r() * w).toFixed(0)}" cy="${(y0 + r() * h).toFixed(0)}" r="${(200 + r() * 380).toFixed(0)}" fill="${T.stains[i % T.stains.length]}" opacity="${(0.35 + r() * 0.3).toFixed(2)}" filter="url(#nebula)"/>`;
  }
  if (T.decor === 'grid') {
    const step = 100;
    let grid = '';
    for (let x = Math.ceil(x0 / step) * step; x < x0 + w; x += step) grid += `M${x} ${y0}V${y0 + h}`;
    for (let y = Math.ceil(y0 / step) * step; y < y0 + h; y += step) grid += `M${x0} ${y}H${x0 + w}`;
    out += `<path d="${grid}" stroke="${T.grid}" stroke-opacity=".12" stroke-width="1" fill="none"/>`;
  } else if (T.decor === 'circuits') {
    // Right-angled glowing traces ending in nodes.
    let d = '', nodes = '';
    for (let i = 0; i < 70; i++) {
      let x = Math.round((x0 + r() * w) / 20) * 20, y = Math.round((y0 + r() * h) / 20) * 20;
      d += `M${x} ${y}`;
      for (let k = 0; k < 3 + Math.floor(r() * 4); k++) {
        const len = (2 + Math.floor(r() * 6)) * 20;
        if (k % 2) y += (r() < 0.5 ? -1 : 1) * len; else x += (r() < 0.5 ? -1 : 1) * len;
        d += `L${x} ${y}`;
      }
      nodes += `<circle cx="${x}" cy="${y}" r="3" fill="none" stroke="${T.grid}" stroke-opacity=".3"/>`;
    }
    out += `<path d="${d}" stroke="${T.grid}" stroke-opacity=".1" stroke-width="1.5" fill="none"/>${nodes}`;
  } else if (T.decor === 'thorns') {
    // Curling barbed vines.
    let d = '';
    for (let i = 0; i < 45; i++) {
      const x = x0 + r() * w, y = y0 + r() * h, a = r() * Math.PI * 2, L = 80 + r() * 160;
      const ex = x + Math.cos(a) * L, ey = y + Math.sin(a) * L, cx = (x + ex) / 2 + (r() - 0.5) * L, cy = (y + ey) / 2 + (r() - 0.5) * L;
      d += `M${x.toFixed(0)} ${y.toFixed(0)}Q${cx.toFixed(0)} ${cy.toFixed(0)} ${ex.toFixed(0)} ${ey.toFixed(0)}`;
      for (let k = 1; k < 4; k++) {
        const t = k / 4, px = (1 - t) ** 2 * x + 2 * (1 - t) * t * cx + t * t * ex, py = (1 - t) ** 2 * y + 2 * (1 - t) * t * cy + t * t * ey;
        const sa = a + (k % 2 ? 1 : -1) * 1.1;
        d += `M${px.toFixed(0)} ${py.toFixed(0)}l${(Math.cos(sa) * 9).toFixed(0)} ${(Math.sin(sa) * 9).toFixed(0)}`;
      }
    }
    out += `<path d="${d}" stroke="${T.grid}" stroke-opacity=".13" stroke-width="1.4" fill="none" stroke-linecap="round"/>`;
  } else if (T.decor === 'fissures') {
    // Cracked slag: forking fissures with heat still in them.
    let d = '';
    const crack = (x, y, a, steps, fork) => {
      d += `M${x.toFixed(0)} ${y.toFixed(0)}`;
      const forks = [];
      for (let k = 0; k < steps; k++) {
        a += (r() - 0.5) * 1.2; const L = 18 + r() * 34;
        x += Math.cos(a) * L; y += Math.sin(a) * L; d += `L${x.toFixed(0)} ${y.toFixed(0)}`;
        if (fork && r() < 0.45) forks.push([x, y, a + (r() < 0.5 ? 0.9 : -0.9)]);
      }
      for (const [fx, fy, fa] of forks) crack(fx, fy, fa, 2 + Math.floor(r() * 2), false);
    };
    for (let i = 0; i < 46; i++) crack(x0 + r() * w, y0 + r() * h, r() * Math.PI * 2, 4 + Math.floor(r() * 5), true);
    out += `<path d="${d}" stroke="#000" stroke-opacity=".5" stroke-width="5" fill="none" stroke-linejoin="round"/><path d="${d}" stroke="${T.grid}" stroke-opacity=".2" stroke-width="1.5" fill="none" stroke-linejoin="round"/>`;
  }
  for (let i = 0; i < n; i++) {
    const sz = r();
    out += `<circle cx="${(x0 + r() * w).toFixed(1)}" cy="${(y0 + r() * h).toFixed(1)}" r="${(sz < 0.93 ? 0.5 + r() * 0.8 : 1.4 + r() * 1).toFixed(2)}" fill="${T.stars}" opacity="${(0.15 + r() * 0.45).toFixed(2)}"/>`;
  }
  return (starCache[ck] = out);
}

// Frame, corner pieces, title plate and compass around a box of the map, in the army's style.
function chartFrame(box, title) {
  const T = theme().chart;
  const { x, y, w, h } = box, u = Math.max(w, h) / 100, dark = T.dark;
  const sw = v => (u * v).toFixed(2);
  let o = `<g class="frame" pointer-events="none">`;
  o += `<rect x="${x}" y="${y}" width="${w}" height="${h}" fill="none" stroke="${dark}" stroke-width="${sw(1.4)}"/>`;
  o += `<rect x="${x}" y="${y}" width="${w}" height="${h}" fill="none" stroke="url(#brass)" stroke-width="${sw(0.5)}"/>`;
  if (T.frame === 'tomb') o += [2.6, 1.5].map(v => `<rect x="${x}" y="${y}" width="${w}" height="${h}" fill="none" stroke="${T.accent}" stroke-width="${sw(v)}" opacity=".1"/>`).join(''); // its glow
  o += `<rect x="${x + u * 1.2}" y="${y + u * 1.2}" width="${w - u * 2.4}" height="${h - u * 2.4}" fill="none" stroke="${T.frameB}" stroke-width="${sw(0.15)}"${T.frame === 'tomb' ? ` stroke-dasharray="${sw(3)} ${sw(1)}"` : ''}/>`;
  const corners = [[x, y, 0], [x + w, y, 90], [x + w, y + h, 180], [x, y + h, 270]];
  if (T.frame === 'tomb') {
    // Stepped glyph blocks and a row of studs along the top edge.
    for (const [cx, cy, rot] of corners) {
      o += `<g transform="translate(${cx} ${cy}) rotate(${rot})"><path d="M${-u * 1.6} ${-u * 1.6}h${u * 4.2}v${u * 1.2}h${-u * 3}v${u * 3}h${-u * 1.2}z" fill="${dark}" stroke="url(#brass)" stroke-width="${sw(0.3)}"/><rect x="${-u * 0.5}" y="${-u * 0.5}" width="${u}" height="${u}" fill="${T.accent}" stroke="${T.accent}" stroke-opacity=".25" stroke-width="${sw(0.9)}"/></g>`;
    }
    for (let k = 1; k < 12; k++) if (k < 4 || k > 8) o += `<circle cx="${x + (w * k) / 12}" cy="${y}" r="${sw(0.45)}" fill="${T.accent}" opacity=".8"/>`;
    // Two obelisks hang above the frame, and their glyphs wake in turn.
    const reach = Math.min(w * 0.35, (title || '').length * u * 0.9 + u * 2.1) + u * 7;
    for (const sx of [-1, 1]) {
      const glyph = ['M-0.35 0H0.35M0 -0.4V0.4', 'M0 -0.4L0.35 0L0 0.4L-0.35 0Z', 'M-0.35 -0.35H0.35M0 -0.35V0.4'].map((g, i) => `<path transform="translate(0 ${(u * (-1.1 + i * 1.25)).toFixed(2)}) scale(${u.toFixed(2)})" d="${g}" fill="none" stroke="${T.accent}" stroke-width=".16">${MOTION ? `<animate attributeName="opacity" values=".2;1;.2;.2" keyTimes="0;.12;.4;1" dur="4.8s" begin="${(-4.8 + i * 0.7 + (sx > 0 ? 2.4 : 0)).toFixed(1)}s" repeatCount="indefinite"/>` : ''}</path>`).join('');
      o += `<g transform="translate(${(x + w / 2 + sx * reach).toFixed(1)} ${(y - u * 1.1).toFixed(1)}) scale(.8)"><g><path d="M0 ${-u * 3}L${u * 0.95} ${-u * 1.9}L${u * 0.75} ${u * 2}H${-u * 0.75}L${-u * 0.95} ${-u * 1.9}Z" fill="${dark}" stroke="url(#brass)" stroke-width="${sw(0.25)}"/>${glyph}${MOTION ? `<animateTransform attributeName="transform" type="translate" values="0 0;0 ${(-u * 0.5).toFixed(2)};0 0" dur="${sx > 0 ? 6.5 : 5.5}s" repeatCount="indefinite"/>` : ''}</g></g>`;
    }
  } else if (T.frame === 'thorn') {
    // Hooked blade corners and barbs along every edge.
    for (const [cx, cy, rot] of corners) {
      o += `<g transform="translate(${cx} ${cy}) rotate(${rot})"><path d="M${-u * 1.2} ${-u * 1.2}C${u * 2} ${-u * 2.2} ${u * 4} ${-u * 1} ${u * 5} ${u * 0.8}C${u * 3} ${-u * 0.2} ${u * 1} ${u * 0.2} ${u * 0.4} ${u * 0.4}C${u * 0.2} ${u * 1} ${-u * 0.2} ${u * 3} ${u * 0.8} ${u * 5}C${-u * 1} ${u * 4} ${-u * 2.2} ${u * 2} ${-u * 1.2} ${-u * 1.2}Z" fill="${dark}" stroke="url(#brass)" stroke-width="${sw(0.3)}"/></g>`;
    }
    let barbs = '';
    const step = u * 6;
    for (let t = x + step; t < x + w - step / 2; t += step) barbs += `M${t} ${y}l${u * 0.6} ${-u * 1.3}l${u * 0.6} ${u * 1.3}M${t} ${y + h}l${u * 0.6} ${u * 1.3}l${u * 0.6} ${-u * 1.3}`;
    for (let t = y + step; t < y + h - step / 2; t += step) barbs += `M${x} ${t}l${-u * 1.3} ${u * 0.6}l${u * 1.3} ${u * 0.6}M${x + w} ${t}l${u * 1.3} ${u * 0.6}l${-u * 1.3} ${u * 0.6}`;
    o += `<path d="${barbs}" fill="${T.frameB}" stroke="url(#brass)" stroke-width="${sw(0.15)}"/>`;
    // Hooked lanterns hang from the top edge, each with something still glowing inside.
    const reach = Math.min(w * 0.35, (title || '').length * u * 0.9 + u * 2.1) + u * 6;
    for (const sx of [-1, 1]) [0, 1].forEach(i => {
      const drop = u * (i ? 0.7 : 1.4), sway = `<animateTransform attributeName="transform" type="rotate" values="-6;6;-6" dur="${(4.4 + i * 1.1 + (sx > 0 ? 0.6 : 0)).toFixed(1)}s" repeatCount="indefinite"/>`;
      o += `<g transform="translate(${(x + w / 2 + sx * (reach + i * u * 3.4)).toFixed(1)} ${y})"><g><path d="M0 0V${drop.toFixed(2)}" stroke="${T.frameA}" stroke-width="${sw(0.15)}" stroke-dasharray="${sw(0.35)} ${sw(0.15)}"/><g transform="translate(0 ${drop.toFixed(2)})"><circle cy="${u}" r="${sw(0.42)}" fill="${T.sunRays}">${MOTION ? `<animate attributeName="opacity" values=".35;1;.5;.9;.35" dur="${(2.6 + i * 0.7).toFixed(1)}s" repeatCount="indefinite"/>` : ''}</circle><path d="M0 0C${u} ${u * 0.4} ${u} ${u * 1.5} 0 ${u * 2.1}C${-u} ${u * 1.5} ${-u} ${u * 0.4} 0 0ZM0 0V${u * 2.6}" fill="none" stroke="${T.frameA}" stroke-width="${sw(0.18)}"/></g>${MOTION ? sway : ''}</g></g>`;
    });
  } else if (T.frame === 'iron') {
    // Riveted armour plates with a horn at each corner, and saw teeth along the bottom edge.
    for (const [cx, cy, rot] of corners) {
      o += `<g transform="translate(${cx} ${cy}) rotate(${rot})"><path d="M${u * 0.6} ${-u * 1.1}C${-u * 0.6} ${-u * 1.6} ${-u * 2} ${-u * 2.2} ${-u * 2.6} ${-u * 3.6}C${-u * 3.6} ${-u * 1.8} ${-u * 2.4} ${-u * 0.2} ${-u * 1.1} ${u * 0.6}Z" fill="${T.frameB}" stroke="${dark}" stroke-width="${sw(0.2)}"/>
        <path d="M${-u * 1.3} ${-u * 1.3}H${u * 6}L${u * 4.6} ${u * 0.2}L${u * 5} ${u * 1.2}H${u * 2.6}L${u * 1.2} ${u * 2.6}V${u * 5}L${u * 0.2} ${u * 4.6}L${-u * 1.3} ${u * 6}Z" fill="${dark}" stroke="url(#brass)" stroke-width="${sw(0.3)}" stroke-linejoin="round"/>
        <g fill="${T.accent}"><circle r="${sw(0.45)}"/><circle cx="${u * 3.3}" r="${sw(0.25)}"/><circle cy="${u * 3.3}" r="${sw(0.25)}"/></g></g>`;
    }
    let teeth = '';
    const step = u * 2.4;
    for (let t = x + u * 7; t < x + w - u * 8; t += step) teeth += `M${t.toFixed(1)} ${y + h}l${(u * 0.5).toFixed(2)} ${(u * 1.3).toFixed(2)}l${(u * 1.1).toFixed(2)} ${(-u * 1.3).toFixed(2)}`;
    o += `<path d="${teeth}" fill="${T.frameB}" stroke="${dark}" stroke-width="${sw(0.15)}"/>`;
    // Trophy chains slung from the corners to the title plate, hung with the split shields of beaten foes.
    const inner = Math.min(w * 0.35, (title || '').length * u * 0.9 + u * 2.1) + u * 4.4;
    for (const sx of [-1, 1]) {
      const ax = x + w / 2 + sx * (w / 2 - u * 6), bx = x + w / 2 + sx * inner, len = Math.abs(ax - bx);
      if (len < u * 8) continue;
      const sag = Math.min(u * 1.3, len * 0.08), d = `M${ax.toFixed(1)} ${y}Q${((ax + bx) / 2).toFixed(1)} ${(y + sag * 2).toFixed(1)} ${bx.toFixed(1)} ${y}`;
      o += `<path d="${d}" fill="none" stroke="${dark}" stroke-width="${sw(0.75)}"/><path d="${d}" fill="none" stroke="${T.frameA}" stroke-width="${sw(0.45)}" stroke-dasharray="${sw(0.8)} ${sw(0.35)}"/>`;
      [0.28, 0.5, 0.72].forEach((t, i) => {
        const tx = ax + (bx - ax) * t, ty = y + 4 * sag * t * (1 - t), z = u * (i === 1 ? 0.95 : 0.75);
        const sway = MOTION ? `<animateTransform attributeName="transform" type="rotate" values="-5;5;-5" dur="${(4 + i * 0.9 + (sx > 0 ? 0.5 : 0)).toFixed(1)}s" repeatCount="indefinite"/>` : '';
        o += `<g transform="translate(${tx.toFixed(1)} ${ty.toFixed(1)})"><g>${sway}<path d="M0 0V${z * 0.6}" stroke="${T.frameA}" stroke-width="${sw(0.2)}"/><path d="M${-z * 0.8} ${z * 0.5}H${z * 0.8}V${z * 1.5}L0 ${z * 2.4}L${-z * 0.8} ${z * 1.5}Z" fill="${['#5a1f14', '#4a4038', '#6a3a16'][i]}" stroke="${dark}" stroke-width="${sw(0.18)}" stroke-linejoin="round"/><path d="M${z * 0.3} ${z * 0.5}L${-z * 0.15} ${z * 1.1}L${z * 0.2} ${z * 1.4}L${-z * 0.1} ${z * 2.2}" fill="none" stroke="${T.accent}" stroke-width="${sw(0.16)}"/></g></g>`;
      });
    }
  } else {
    for (const [cx, cy] of corners) {
      o += `<g transform="translate(${cx} ${cy})"><rect x="${-u}" y="${-u}" width="${2 * u}" height="${2 * u}" fill="${dark}" stroke="url(#brass)" stroke-width="${sw(0.35)}" transform="rotate(45)"/><circle r="${sw(0.35)}" fill="${T.accent}"/></g>`;
    }
    if (T.candles) {
      // Rivets along the frame.
      let riv = '';
      const step = u * 4;
      for (let t = x + step; t < x + w - step / 2; t += step) riv += `<circle cx="${t.toFixed(1)}" cy="${y + h}" r="${sw(0.28)}"/><circle cx="${t.toFixed(1)}" cy="${y}" r="${sw(0.28)}"/>`;
      for (let t = y + step; t < y + h - step / 2; t += step) riv += `<circle cx="${x}" cy="${t.toFixed(1)}" r="${sw(0.28)}"/><circle cx="${x + w}" cy="${t.toFixed(1)}" r="${sw(0.28)}"/>`;
      o += `<g fill="#3a2a16" stroke="#c9a052" stroke-width="${sw(0.08)}">${riv}</g>`;
      // Hazard-striped plates in the lower corners.
      const hz = (hx, hy) => `<g transform="translate(${hx} ${hy})"><clipPath id="hzc${Math.round(hx)}"><rect x="${-u * 3}" y="${-u * 0.7}" width="${u * 6}" height="${u * 1.4}"/></clipPath><rect x="${-u * 3}" y="${-u * 0.7}" width="${u * 6}" height="${u * 1.4}" fill="#1a1206" stroke="#8a6a36" stroke-width="${sw(0.12)}"/><g clip-path="url(#hzc${Math.round(hx)})">${Array.from({ length: 8 }, (_, i) => `<path d="M${(-u * 3.5 + i * u * 0.9).toFixed(1)} ${u * 0.7}l${u * 0.6} ${-u * 1.4}h${u * 0.4}l${-u * 0.6} ${u * 1.4}z" fill="#c9962e" opacity=".8"/>`).join('')}</g></g>`;
      o += hz(x + w * 0.82, y + h) + hz(x + w * 0.62, y + h);
      // Candles beside the title plate, wax dripping, flames flickering.
      const candle = (cx, cy, hgt, seed) => {
        const fl = MOTION ? `<animateTransform attributeName="transform" type="scale" values="1 1;.85 1.12;1.05 .92;.9 1.08;1 1" dur="${(1.1 + seed * 0.37).toFixed(2)}s" repeatCount="indefinite" additive="sum"/>` : '';
        return `<g transform="translate(${cx.toFixed(1)} ${cy.toFixed(1)})">
          <rect x="${-u * 0.45}" y="${-hgt}" width="${u * 0.9}" height="${hgt}" fill="#d8ccb0" stroke="#3a2a16" stroke-width="${sw(0.08)}"/>
          <path d="M${-u * 0.45} ${-hgt}q${u * 0.2} ${u * 0.8} 0 ${u * 1.4}M${u * 0.2} ${-hgt}v${u * 0.9}" stroke="#efe6d2" stroke-width="${sw(0.2)}" fill="none"/>
          <circle cy="${-hgt - u * 0.8}" r="${u * 1.5}" fill="#ffb347" stroke="#ffb347" stroke-opacity=".4" stroke-width="${sw(1.4)}" opacity=".18">${MOTION ? `<animate attributeName="opacity" values=".12;.26;.15;.22;.12" dur="${(1.7 + seed * 0.3).toFixed(2)}s" repeatCount="indefinite"/>` : ''}</circle>
          <g transform="translate(0 ${-hgt - u * 0.15})"><path d="M0 ${-u * 1.3}C${u * 0.45} ${-u * 0.6} ${u * 0.4} 0 0 0C${-u * 0.4} 0 ${-u * 0.45} ${-u * 0.6} 0 ${-u * 1.3}Z" fill="#ffcf6b">${fl}</path><path d="M0 ${-u * 0.7}C${u * 0.2} ${-u * 0.35} ${u * 0.18} 0 0 0C${-u * 0.18} 0 ${-u * 0.2} ${-u * 0.35} 0 ${-u * 0.7}Z" fill="#fff4d0"/></g>
        </g>`;
      };
      const cxL = x + w / 2 - Math.min(w * 0.35, (title || '').length * u * 1.8 + u * 4) - u * 4, cxR = x + w - (cxL - x);
      o += `<g class="candles">${candle(cxL, y - u * 0.6, u * 3.2, 1)}${candle(cxL - u * 1.6, y - u * 0.6, u * 2.2, 2)}${candle(cxR, y - u * 0.6, u * 2.8, 3)}${candle(cxR + u * 1.5, y - u * 0.6, u * 1.8, 4)}</g>`;
      // A wax seal with ribbons hanging under the title plate.
      o += `<g transform="translate(${x + w / 2 + u * 6} ${y + u * 2.2})"><path d="M${-u * 0.6} 0l${-u * 0.5} ${u * 4}l${u * 0.7} ${-u * 0.6}l${u * 0.4} ${u * 0.7}z M${u * 0.4} 0l${u * 0.6} ${u * 3.4}l${-u * 0.7} ${-u * 0.5}l${-u * 0.3} ${u * 0.6}z" fill="#d8ccb0" stroke="#3a2a16" stroke-width="${sw(0.06)}"/><circle r="${u * 1.25}" fill="#7a1a14" stroke="#4a0d0a" stroke-width="${sw(0.15)}"/><circle r="${u * 0.75}" fill="none" stroke="#b33a2a" stroke-width="${sw(0.12)}"/></g>`;
    }
  }
  if (title) {
    const fs = u * 2.1, tw = Math.min(w * 0.7, title.length * fs * 0.85 + fs * 2);
    // The Chaos Knights plate: a helm's brow, horned at both ends, with a fanged lower edge.
    const ironPlate = () => {
      const a = tw / 2 + fs * 0.9, n = Math.max(4, Math.round(a / fs)) * 2, st = (a * 2) / n;
      let p = `M${-a} ${-fs * 1.1}H${a}C${a + fs * 1.3} ${-fs * 1.0} ${a + fs * 2.3} ${-fs * 1.0} ${a + fs * 2.9} ${-fs * 1.75}C${a + fs * 3.1} ${-fs * 0.2} ${a + fs * 1.8} ${fs * 0.6} ${a} ${fs * 0.7}`;
      for (let i = 0; i < n; i++) p += `l${(-st / 2).toFixed(2)} ${(fs * 0.55).toFixed(2)}l${(-st / 2).toFixed(2)} ${(-fs * 0.55).toFixed(2)}`;
      return `${p}C${-a - fs * 1.8} ${fs * 0.6} ${-a - fs * 3.1} ${-fs * 0.2} ${-a - fs * 2.9} ${-fs * 1.75}C${-a - fs * 2.3} ${-fs * 1.0} ${-a - fs * 1.3} ${-fs * 1.0} ${-a} ${-fs * 1.1}Z`;
    };
    const plate = T.frame === 'iron' ? ironPlate() : T.frame === 'tomb'
      ? `M${-tw / 2 - fs} ${-fs * 0.5}l${fs * 0.6} ${-fs * 0.6}h${tw + fs * 0.8}l${fs * 0.6} ${fs * 0.6}v${fs}l${-fs * 0.6} ${fs * 0.6}h${-tw - fs * 0.8}l${-fs * 0.6} ${-fs * 0.6}z`
      : T.frame === 'thorn'
        ? `M${-tw / 2 - fs * 2.4} 0C${-tw / 2 - fs} ${-fs * 0.4} ${-tw / 2} ${-fs * 1.2} ${-tw / 2 + fs * 0.4} ${-fs * 1.1}H${tw / 2 - fs * 0.4}C${tw / 2} ${-fs * 1.2} ${tw / 2 + fs} ${-fs * 0.4} ${tw / 2 + fs * 2.4} 0C${tw / 2 + fs} ${fs * 0.4} ${tw / 2} ${fs * 1.2} ${tw / 2 - fs * 0.4} ${fs * 1.1}H${-tw / 2 + fs * 0.4}C${-tw / 2} ${fs * 1.2} ${-tw / 2 - fs} ${fs * 0.4} ${-tw / 2 - fs * 2.4} 0Z`
        : `M${-tw / 2 - fs} 0l${fs} ${-fs * 1.1}h${tw}l${fs} ${fs * 1.1}l${-fs} ${fs * 1.1}h${-tw}z`;
    o += `<g class="cartouche" transform="translate(${x + w / 2} ${y})"><path d="${plate}" fill="${dark}" stroke="url(#brass)" stroke-width="${sw(0.35)}"/><text y="${(fs * 0.36).toFixed(1)}" text-anchor="middle" style="font-size:${fs.toFixed(1)}px">${title}</text></g>`;
  }
  const cr = u * 3.2;
  const needle = T.frame === 'thorn'
    ? `M0 ${-cr * 1.05}C${cr * 0.12} ${-cr * 0.5} ${cr * 0.12} ${-cr * 0.2} 0 0C${-cr * 0.12} ${-cr * 0.2} ${-cr * 0.12} ${-cr * 0.5} 0 ${-cr * 1.05}Z`
    : `M0 ${-cr * 0.95}L${cr * 0.18} 0L0 ${cr * 0.18}L${-cr * 0.18} 0Z`;
  const ring = T.frame === 'tomb'
    ? `<rect x="${-cr * 0.72}" y="${-cr * 0.72}" width="${cr * 1.44}" height="${cr * 1.44}" transform="rotate(45)" fill="${dark}" fill-opacity=".7" stroke="url(#brass)" stroke-width="${sw(0.3)}"/>`
    : `<circle r="${cr}" fill="${dark}" fill-opacity=".6" stroke="url(#brass)" stroke-width="${sw(0.3)}"/>${T.frame === 'iron' ? `<path d="${Array.from({ length: 12 }, (_, i) => { const a = ((i + 0.5) / 12) * Math.PI * 2, p = (q, b) => `${(Math.cos(b) * q).toFixed(1)} ${(Math.sin(b) * q).toFixed(1)}`; return `M${p(cr, a - 0.1)}L${p(cr * 1.2, a)}L${p(cr, a + 0.1)}Z`; }).join('')}" fill="${T.frameB}" stroke="${dark}" stroke-width="${sw(0.08)}"/>` : ''}`;
  o += `<g class="compass" transform="translate(${x + cr * 2.2} ${y + h})" opacity=".9">${ring}${[0, 90, 180, 270].map(a => `<path d="${needle}" fill="${a === 0 ? T.accent : T.stars}" stroke="${dark}" stroke-width="${sw(0.1)}" transform="rotate(${a})"/>`).join('')}<text y="${(-cr * 1.15).toFixed(1)}" text-anchor="middle" style="font-size:${(cr * 0.5).toFixed(1)}px">N</text></g>`;
  return o + '</g>';
}

// Shared gradients and filters used across the map (faction glows, planet shading, hazards).
function defs() {
  let g = '';
  for (const f of D().factions) {
    g += `<radialGradient id="glow-${safeId(f.id)}"><stop offset="0" stop-color="${esc(f.color)}" stop-opacity=".5"/><stop offset=".55" stop-color="${esc(f.color)}" stop-opacity=".18"/><stop offset="1" stop-color="${esc(f.color)}" stop-opacity="0"/></radialGradient>`;
  }
  for (const [t, c] of Object.entries(PLANET_TYPES)) {
    g += `<radialGradient id="pl-${t}" cx=".35" cy=".32" r=".8"><stop offset="0" stop-color="${mix(c, '#ffffff', 0.45)}"/><stop offset=".55" stop-color="${c}"/><stop offset="1" stop-color="${mix(c, '#000000', 0.7)}"/></radialGradient>`;
  }
  const facs = D().factions.map(f => ({ id: f.id, safe: safeId(f.id), color: f.color, name: f.name }));
  return `<defs>
    ${mapDefs(facs, theme().chart)}
    <filter id="glow" x="-150%" y="-150%" width="400%" height="400%"><feGaussianBlur stdDeviation="5" result="b"/><feMerge><feMergeNode in="b"/><feMergeNode in="SourceGraphic"/></feMerge></filter>
    <filter id="nebula" x="-50%" y="-50%" width="200%" height="200%"><feGaussianBlur stdDeviation="70"/></filter>
    <radialGradient id="corona"><stop offset="0" stop-color="#fff" stop-opacity=".9"/><stop offset=".25" stop-color="currentColor" stop-opacity=".6"/><stop offset="1" stop-color="currentColor" stop-opacity="0"/></radialGradient>
    ${hazardDefs()}
    ${g}
  </defs>`;
}

// Hover tips on map items, for viewing and for editing.
const TIPS = {
  viewSystem: 'click for details, click again to open its map',
  editSystem: 'drag to move, click to rename or change owner',
  viewPlanet: 'click for details, then Open planet map to see its surface',
  editPlanet: 'drag along the orbits to move, click to edit',
  viewPin: 'click for details',
  editPin: 'drag to move, click to edit',
};

// Map items grow a little as you zoom out, so they stay readable.
const scaleFor = () => (S.level === 'planet' ? 0.6 * clamp(S.k, 1, 4) : clamp(S.k, 1, 4) * (isPhone() ? 0.72 : 1));

// The crossed-swords battle count next to a system or planet.
function badge(n, x, y) {
  if (!n) return '';
  return `<g class="badge" transform="translate(${x} ${y})"><circle r="10"/><g transform="translate(-6 -6) scale(.5)" stroke="currentColor" fill="none" stroke-width="2.6" stroke-linecap="round"><path d="${iconD('battle')}"/></g><text x="15" y="4">${n}</text></g>`;
}

// Names and battle counts go on after the army's effects, so no effect ever covers them. Clicks pass through to the item.
const nameLayer = (kind, items) => `<g class="names ${kind}names" pointer-events="none" aria-hidden="true">${items.join('')}</g>`;

function arcPath(r, a0, a1) {
  const p = a => [Math.cos(a) * r, Math.sin(a) * r].map(v => v.toFixed(2)).join(' ');
  return `M ${p(a0)} A ${r} ${r} 0 ${a1 - a0 > Math.PI ? 1 : 0} 1 ${p(a1)}`;
}

// The ring around a system: its owner's colour, or one arc per holder when contested.
function systemRing(s) {
  if (isContested(s)) {
    const owners = s.planets.map(p => p.controller).filter(c => faction(c));
    const n = owners.length, gap = 0.22;
    return '<circle class="ring inner" r="17"/>' + owners.map((c, i) => {
      const a0 = -Math.PI / 2 + (i / n) * Math.PI * 2 + gap / 2, a1 = -Math.PI / 2 + ((i + 1) / n) * Math.PI * 2 - gap / 2;
      return `<path class="arc" d="${arcPath(17, a0, a1)}" stroke="${esc(fColor(c))}"/>`;
    }).join('');
  }
  return `<circle class="ring${faction(s.controller) ? '' : ' neutral'}" r="17" stroke="${esc(fColor(s.controller))}"/>`;
}

// Sector pins: put the label above the pin when below it would cover a system or its name.
const labelBox = (cx, cy, w, h) => ({ x0: cx - w / 2, x1: cx + w / 2, y0: cy - h / 2, y1: cy + h / 2 });

const overlaps = (A, B) => A.x0 < B.x1 && B.x0 < A.x1 && A.y0 < B.y1 && B.y0 < A.y1;

// Every system and its name on the sector map, at scale s: worked out once per drawing, not once per pin.
const labelObstacles = s => D().systems.flatMap(sy => [labelBox(sy.x, sy.y, 64 * s, 64 * s), labelBox(sy.x, sy.y + 45 * s, sy.name.length * 11 * s, 20 * s)]);

function pinLabelAbove(p, s, obstacles) {
  if (p.scope !== 'sector' || !p.label) return false;
  const lbl = y => labelBox(p.x, p.y + y * s, p.label.length * 8.5 * s, 18 * s);
  const below = lbl(25), above = lbl(-27);
  return obstacles.some(o => overlaps(below, o)) && !obstacles.some(o => overlaps(above, o));
}

// "obstacles" is only needed for sector pins (see labelObstacles).
function pinSVG(p, obstacles) {
  const c = fColor(p.faction), s = scaleFor();
  const sel = S.sel?.kind === 'pin' && S.sel.id === p.id ? ' sel' : '';
  const name = esc(p.label || ICONS[p.icon]?.label || 'Pin');
  return `<g class="pin${sel}" data-kind="pin" data-id="${esc(p.id)}" tabindex="0" focusable="true" role="button" aria-label="${name} (pin)" transform="translate(${p.x} ${p.y}) scale(${s})" style="color:${esc(/^#[0-9a-f]{6}$/i.test(c) ? mix(c, ...theme().chart.pinIconMix) : c)}"><title>${name}: ${S.edit ? TIPS.editPin : TIPS.viewPin}</title>
    <circle class="hit" r="${Math.max(20, 22 * S.k / s)}"/>
    <circle class="pinbg" r="14"${faction(p.faction) ? ` style="stroke:${esc(fColor(p.faction))}"` : ''}/>
    <g transform="translate(-9 -9) scale(.75)" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="${pinD(p)}"/></g>
    ${p.label ? `<text class="pinlabel" y="${pinLabelAbove(p, s, obstacles) ? -22 : 30}" style="fill:${esc(c)}">${esc(p.label)}</text>` : ''}
  </g>`;
}

// Each map is drawn in two layers, returned as [scenery, map]. The scenery (backdrop, territory glows, terrain) never
// moves, so it sits on a layer of its own and the browser doesn't repaint its blurs under every small animation.

// The sector map: territory glows, hazards, warp lanes, systems, army flair, pins and the frame.
function sectorSVG() {
  const d = D(), sc = scaleFor();
  const pins = d.pins.filter(p => p.scope === 'sector'), box = sectorBox(pins);
  let back = defs();
  back += `<g class="stars">${starfield('sector', -1600, -1200, 4800, 3400, 500)}</g>`;
  back += '<g class="territory">' + d.systems.filter(s => faction(s.controller))
    .map(s => `<circle cx="${s.x}" cy="${s.y}" r="150" fill="url(#glow-${safeId(s.controller)})" opacity=".6"/><circle cx="${s.x}" cy="${s.y}" r="120" fill="url(#terr-${safeId(s.controller)})" opacity=".55"/><circle cx="${s.x}" cy="${s.y}" r="120" fill="none" stroke="${esc(fColor(s.controller))}" stroke-opacity=".45" stroke-width="1.5" stroke-dasharray="3 7"/>`).join('') + '</g>';
  let o = '<g class="hazards">' + pins.filter(p => p.icon === 'hazard').map(p => hazardSVG(p, p.radius || DEFAULT_RADIUS.sector, MOTION)).join('') + '</g>';
  o += '<g class="lanes">' + d.lanes.map(l => {
    const A = sys(l[0]), B = sys(l[1]);
    if (!A || !B) return '';
    const same = A.controller && A.controller === B.controller && faction(A.controller);
    const id = laneId(l);
    const sel = S.sel?.kind === 'lane' && S.sel.id === id ? ' sel' : '';
    return `<g class="lane${sel}" data-kind="lane" data-id="${esc(id)}"><title>Warp lane ${esc(A.name)} ↔ ${esc(B.name)}${S.edit ? ': select it, then Delete to remove it' : ''}</title>
      <line class="hit" x1="${A.x}" y1="${A.y}" x2="${B.x}" y2="${B.y}"/>
      <line class="inkline" x1="${A.x}" y1="${A.y}" x2="${B.x}" y2="${B.y}"/>
      <line class="line${same ? '' : ' contested'}" x1="${A.x}" y1="${A.y}" x2="${B.x}" y2="${B.y}" stroke="${same ? esc(fColor(A.controller)) : theme().chart.laneNeutral}"/>
    </g>`;
  }).join('') + '</g>';
  o += '<g class="systems">' + d.systems.map(s => {
    const sel = (S.sel?.kind === 'system' && S.sel.id === s.id) ? ' sel' : '';
    const start = S.laneStart === s.id ? ' lanestart' : '';
    const dots = s.planets.slice(0, 8).map((p, i) => {
      const a = (-90 + i * 45) * Math.PI / 180;
      return claimable(p) ? `<circle class="pdot" cx="${(Math.cos(a) * 25).toFixed(1)}" cy="${(Math.sin(a) * 25).toFixed(1)}" r="2.6" fill="${esc(fColor(p.controller))}"/>` : `<circle class="pdot" cx="${(Math.cos(a) * 25).toFixed(1)}" cy="${(Math.sin(a) * 25).toFixed(1)}" r="2" fill="none" stroke="${esc(NEUTRAL)}" stroke-width="1"/>`;
    }).join('');
    return `<g class="system${sel}${start}" data-kind="system" data-id="${esc(s.id)}" tabindex="0" focusable="true" role="button" aria-label="${esc(s.name)} (system)" transform="translate(${s.x} ${s.y}) scale(${sc})"><title>${esc(s.name)}: ${S.edit ? TIPS.editSystem : TIPS.viewSystem}</title>
      <circle class="hit" r="${Math.max(34, 22 * S.k / sc)}"/>
      <circle class="selring" r="31"/>
      ${systemRing(s)}
      ${dots}
      <circle r="9.5" class="starplate"/>
      <path d="${theme().chart.starGlyph}" fill="${esc(s.star || '#ffd27a')}" stroke="${theme().chart.dark}" stroke-width=".8"/>
    </g>`;
  }).join('') + '</g>';
  if (PROFILE_RACE[themeId()]) o += sectorFlair(pins, box, sc);
  o += nameLayer('system', d.systems.map(s => `<g transform="translate(${s.x} ${s.y}) scale(${sc})"><text class="label" y="50">${esc(s.name)}</text>${badge(battleCount(s.id), 22, -24)}</g>`));
  const obstacles = labelObstacles(sc);
  o += '<g class="pins">' + pins.map(p => pinSVG(p, obstacles)).join('') + '</g>';
  o += chartFrame(box, esc(shorten(d.meta.name || 'Sector', 28)).toUpperCase());
  return [back, o];
}

// A system map: orbits, the star, hazards, planets, army flair, pins and the frame.
function systemSVG() {
  const s = curSys(), sc = clamp(S.k, 1, 3) * (isPhone() ? 0.8 : 1);
  const pins = D().pins.filter(p => p.scope === s.id), box = systemBox(s);
  const back = `${defs()}<g class="stars">${starfield('system', -1800, -1400, 3600, 2800, 400)}</g>`;
  const maxO = Math.max(4, ...s.planets.map(p => p.orbit || 1));
  let o = '<g class="orbits">';
  for (let i = 1; i <= maxO; i++) o += `<circle class="orbit" r="${orbitR(i)}"/>`;
  o += '</g>';
  const rays = Array.from({ length: 16 }, (_, i) => { const a = i * Math.PI / 8, r1 = 44, r2 = i % 2 ? 58 : 72; return `M${(Math.cos(a) * r1).toFixed(1)} ${(Math.sin(a) * r1).toFixed(1)}L${(Math.cos(a) * r2).toFixed(1)} ${(Math.sin(a) * r2).toFixed(1)}`; }).join('');
  o += `<g class="sun" style="color:${esc(s.star || '#ffd27a')}"><circle r="130" fill="url(#corona)" opacity=".35"/><path d="${rays}" stroke="${theme().chart.sunRays}" stroke-width="2.2" stroke-linecap="round"/><circle r="38" fill="${esc(s.star || '#ffd27a')}" stroke="#1a140e" stroke-width="3"/><circle r="30" fill="none" stroke="#1a140e" stroke-opacity=".5" stroke-width="1" stroke-dasharray="2 4"/></g>`;
  o += '<g class="hazards">' + pins.filter(p => p.icon === 'hazard').map(p => hazardSVG(p, p.radius || DEFAULT_RADIUS.system, MOTION)).join('') + '</g>';
  o += '<g class="planets">' + s.planets.map(p => {
    const [x, y] = planetXY(p), sz = p.size || 14;
    const ctl = faction(p.controller);
    const sel = S.sel?.kind === 'planet' && S.sel.id === p.id ? ' sel' : '';
    return `<g class="planet${sel}" data-kind="planet" data-id="${esc(p.id)}" tabindex="0" focusable="true" role="button" aria-label="${esc(p.name)} (planet)" transform="translate(${x.toFixed(1)} ${y.toFixed(1)}) scale(${sc})"><title>${esc(p.name)}: ${S.edit ? TIPS.editPlanet : TIPS.viewPlanet}</title>
      <circle class="hit" r="${Math.max(sz + 14, 22 * S.k / sc)}"/>
      <circle class="selring" r="${sz + 12}"/>
      ${ctl ? `<circle class="ctl" r="${sz + 6}" stroke="${esc(ctl.color)}"/>` : claimable(p) ? '' : `<circle class="noclaim" r="${sz + 6}"/>`}
      <circle r="${sz}" fill="url(#pl-${PLANET_TYPES[p.type] ? p.type : 'dead'})" stroke="#1a140e" stroke-width="2"/>
    </g>`;
  }).join('') + '</g>';
  if (PROFILE_RACE[themeId()]) o += systemFlair(s, pins, box);
  o += nameLayer('planet', s.planets.map(p => {
    const [x, y] = planetXY(p), sz = p.size || 14;
    return `<g transform="translate(${x.toFixed(1)} ${y.toFixed(1)}) scale(${sc})"><text class="label" y="${sz + 26}">${esc(p.name)}</text>${badge(battleCount(s.id, p.id), sz + 8, -sz - 6)}</g>`;
  }));
  o += '<g class="pins">' + pins.map(p => pinSVG(p)).join('') + '</g>';
  o += chartFrame(box, esc(shorten(s.name, 28)).toUpperCase());
  return [back, o];
}

// A planet's surface map: hexes, painted ground, army flair, the frame and pins.
function planetLevelSVG() {
  const p = curPlanet();
  const map = planetMap(p);
  const facs = D().factions.map(f => ({ id: f.id, safe: safeId(f.id), color: f.color, name: f.name }));
  const pins = D().pins.filter(x => x.scope === planetScope(p.id));
  const pb = mapBounds(map.n);
  const back = `${defs()}<g class="stars">${starfield('planet', -1600, -1200, 3200, 2400, 300)}</g>${planetSVG(map, { territory: p.territory || {}, factions: facs, overlay: theme().chart.overlay })}`;
  let o = planetMarks(map, S.sel?.kind === 'hex' ? S.sel : null);
  if (PROFILE_RACE[themeId()]) o += planetFlair(p, map, pins);
  o += chartFrame({ x: -14, y: -14, w: pb.w + 28, h: pb.h + 28 }, esc(shorten(p.name, 28)).toUpperCase());
  o += '<g class="pins">' + pins.map(x => pinSVG(x)).join('') + '</g>';
  return [back, o];
}

let lastBack = '';
// Draw the current level. onlyMap skips re-applying the view (used while zooming).
export function renderMap(onlyMap) {
  if (!D()) return;
  if (S.level === 'planet' && !curPlanet()) { S.level = curSys() ? 'system' : 'sector'; S.planetId = null; }
  const [back, front] = S.level === 'sector' ? sectorSVG() : S.level === 'planet' ? planetLevelSVG() : systemSVG();
  if (back !== lastBack) { scenery.innerHTML = back; lastBack = back; } // selecting and zooming leave the scenery as it is
  svg.innerHTML = front;
  svg.dataset.tool = S.edit ? S.tool : 'view';
  if (!onlyMap) applyVB();
}
