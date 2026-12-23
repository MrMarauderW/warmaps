// The map's viewport: zoom, pan, fit to screen, screen-to-map coordinates and the phone bottom sheet.
import { mapBounds, hexCenter } from './planetgen.js';
import { $, clamp, isPhone } from './util.js';
import { orbitR, planetXY, SECTOR_BOUNDS } from './rules.js';
import { curPlanet, curSys, D, resolveSel, S } from './state.js';
import { planetMap } from './data.js';

export const svg = $('#map');
// The still scenery behind the map (see render-map.js). It always shows the same view as the map itself.
export const scenery = $('#scenery');

// The area the sector chart covers: every system and open-space pin, with a margin.
export function sectorBox(sectorPins = D().pins.filter(p => p.scope === 'sector')) {
  const pts = [...D().systems.map(s => [s.x, s.y]), ...sectorPins.map(p => [p.x, p.y])];
  if (!pts.length) return { ...SECTOR_BOUNDS };
  const xs = pts.map(p => p[0]), ys = pts.map(p => p[1]), pad = 160;
  return { x: Math.min(...xs) - pad, y: Math.min(...ys) - pad, w: Math.max(...xs) - Math.min(...xs) + pad * 2, h: Math.max(...ys) - Math.min(...ys) + pad * 2 };
}

// The area a system chart covers: its outermost orbit, with room for the planets' labels.
export function systemBox(s) {
  const maxO = Math.max(4, ...s.planets.map(p => p.orbit || 1));
  const r = orbitR(maxO) + 80;
  return { x: -r * 1.3, y: -r, w: r * 2.6, h: r * 2 };
}

// When the zoom changes by more than a little, the map is redrawn so pins and labels keep a readable size.
// The drawing code registers how to do that here (it sits above this module, so it can't be called directly).
let redrawForZoom = () => {}, zoomRaf = 0;
export const onZoomRedraw = fn => { redrawForZoom = fn; };

// Show the current view (S.vb) on the map.
export function applyVB() {
  const v = S.vb;
  for (const el of [scenery, svg]) el.setAttribute('viewBox', `${v.x} ${v.y} ${v.w} ${v.h}`);
  const r = svg.getBoundingClientRect();
  if (r.width && r.height) {
    const k = Math.max(v.w / r.width, v.h / r.height);
    svg.style.setProperty('--k', k.toFixed(3));
    if (Math.abs(k - S.k) / S.k > 0.02) {
      S.k = k;
      cancelAnimationFrame(zoomRaf);
      zoomRaf = requestAnimationFrame(() => redrawForZoom());
    }
  }
}

// Hold the map's animations still while it's dragged or zoomed, while the tab is hidden and while the timeline covers it:
// smoother pans, less battery.
export const holdAnim = () => svg.pauseAnimations?.();
export const resumeAnim = () => { if (!document.hidden && !S.timelineOpen) svg.unpauseAnimations?.(); };

// Fit the whole sector, system or planet on screen.
export function fit() {
  flushView();
  let box;
  if (S.level === 'sector') {
    const b = sectorBox(), m = Math.max(b.w, b.h) * 0.04;
    box = { x: b.x - m, y: b.y - m * 2, w: b.w + m * 2, h: b.h + m * 3 };
  } else if (S.level === 'planet') {
    const b = mapBounds(planetMap(curPlanet()).n);
    const u = Math.max(b.w, b.h) / 100;
    box = { x: -14 - u * 3, y: -14 - u * 5, w: b.w + 28 + u * 6, h: b.h + 28 + u * 12 };
  } else {
    const b = systemBox(curSys()), m = Math.max(b.w, b.h) * 0.04;
    box = { x: b.x - m, y: b.y - m * 2, w: b.w + m * 2, h: b.h + m * 3 };
  }
  const r = svg.getBoundingClientRect();
  // Leave room at the top for the brush palette on planet maps, so it doesn't cover the chart's title.
  const top = S.level === 'planet' && S.edit && !isPhone() ? 64 : 0;
  const visH = Math.max(120, r.height - (isPhone() ? 170 : 0) - top);
  if (r.width && r.height) {
    const k = Math.max(box.w / r.width, box.h / visH);
    const w = r.width * k, h = r.height * k;
    S.vb = { x: box.x + box.w / 2 - w / 2, y: box.y + box.h / 2 - (visH / 2 + top) * k, w, h };
  } else S.vb = box;
  applyVB();
}

const sheetPx = () => (isPhone() ? ($('#side').getBoundingClientRect().height || 0) : 0);

// Phones: move the bottom sheet to 'peek', 'half' or 'full', then refit the map to the space left.
export function setSheet(state) {
  document.body.dataset.sheet = state;
  setTimeout(applyVB, 260);
}

// On phones, keep a tapped item above the bottom sheet.
export function keepVisible(x, y) {
  if (!isPhone()) return;
  flushView();
  const r = svg.getBoundingClientRect();
  const visH = r.height - sheetPx();
  const k = S.vb.h / r.height;
  const sy = (y - S.vb.y) / k;
  if (sy > visH - 40 || sy < 20) { S.vb = { ...S.vb, y: y - (visH * 0.45) * k }; applyVB(); }
  const sx = (x - S.vb.x) / k;
  if (sx < 30 || sx > r.width - 30) { S.vb = { ...S.vb, x: x - S.vb.w / 2 }; applyVB(); }
}

// Where a selected thing sits on the map, for keepVisible (lanes have no single point).
export function selPoint(selObj) {
  const o = resolveSel(selObj);
  if (!o) return null;
  if (selObj.kind === 'planet') return planetXY(o);
  if (selObj.kind === 'lane') return null;
  if (selObj.kind === 'hex') return hexCenter(selObj.q, selObj.r);
  return [o.x, o.y];
}

// Zoom by factor f around a map point (the middle of the view if none is given).
export function zoom(f, cx, cy) {
  flushView();
  const v = S.vb;
  const nw = clamp(v.w * f, 150, 6000);
  const k = nw / v.w;
  if (cx == null) { cx = v.x + v.w / 2; cy = v.y + v.h / 2; }
  S.vb = { x: cx - (cx - v.x) * k, y: cy - (cy - v.y) * k, w: v.w * k, h: v.h * k };
  applyVB();
}

export function centerOn(x, y) {
  flushView();
  const v = S.vb;
  S.vb = { ...v, x: x - v.w / 2, y: y - v.h / 2 };
  applyVB();
}

// Screen position → map coordinates.
function clientToSvg(x, y) {
  const p = svg.createSVGPoint();
  p.x = x; p.y = y;
  return p.matrixTransform(svg.getScreenCTM().inverse());
}

export function toSvg(e) {
  flushView();
  return clientToSvg(e.clientX, e.clientY);
}

// Pan, pinch and wheel input arrives faster than the screen redraws: keep only the latest and apply it once per frame.
export const viewQ = { frame: 0, pan: null, pinch: null, wheel: null };

export function queueView() {
  if (!viewQ.frame) viewQ.frame = requestAnimationFrame(runView);
}

function runView() {
  if (viewQ.frame) cancelAnimationFrame(viewQ.frame);
  viewQ.frame = 0;
  const { pan, pinch: pz, wheel } = viewQ;
  viewQ.pan = viewQ.pinch = viewQ.wheel = null;
  if (pan) { S.vb = pan; applyVB(); }
  if (pz) { const c = clientToSvg(pz.x, pz.y); zoom(pz.w / S.vb.w, c.x, c.y); }
  if (wheel) { const c = clientToSvg(wheel.x, wheel.y); zoom(wheel.f, c.x, c.y); }
}

// Apply any queued view change now, so reads of the map's coordinates are current.
export function flushView() {
  if (viewQ.frame) runView();
}
