// Mouse, touch, wheel and keyboard input on the map: pan, pinch, drag-to-move, paint and clicks.
import { hexAt } from './planetgen.js';
import { clamp } from './util.js';
import { addLog, curPlanet, D, fName, planetIn, S, snapshot, sys } from './state.js';
import { planetMap } from './data.js';
import { flushView, queueView, svg, toSvg, viewQ } from './view.js';
import { renderMap } from './render-map.js';
import { renderToolbar, setDirty } from './render-bars.js';
import { renderPanel } from './render-panel.js';
import { goPlanet, goSystem, select } from './nav.js';
import { addLane, addPin, addPlanet, addSystem, deleteItem, dropSnapshot, paintAt } from './edit.js';

let drag = null, rafPending = false;
const pointers = new Map();
let pinch = null;

function endPointer(e) {
  pointers.delete(e.pointerId);
  if (pinch) { if (pointers.size < 2) pinch = null; drag = null; return; }
  if (!drag) return;
  const d = drag;
  drag = null;
  svg.classList.remove('panning');
  if (d.mode === 'paint') {
    if (d.painted) {
      S.changes.push(`Paint territory on ${curPlanet()?.name}`);
      addLog(D(), S.paintFaction ? `Ground on ${curPlanet()?.name} painted for ${fName(S.paintFaction)}` : `Ground on ${curPlanet()?.name} cleared`);
      setDirty(true); renderToolbar(); renderPanel();
    }
    else dropSnapshot();
    return;
  }
  // m17: an interrupted drag (pointercancel) still moved the item, so it still counts as a change.
  if (e.type === 'pointercancel' && !(d.moved && d.mode === 'move')) { if (d.snap && !d.moved) dropSnapshot(); return; }
  if (d.moved) {
    if (d.mode === 'move') {
      const { kind, id } = d.target.dataset;
      S.changes.push(`Move ${kind}`);
      setDirty(true);
      renderToolbar();
      S.sel = { kind, id, sys: S.systemId };
      renderMap(); renderPanel();
    }
    return;
  }
  handleClick(d.target, toSvg(e));
}

// Hold the map's animations still while it's dragged or zoomed, and while the tab is hidden: smoother pans, less battery.
const holdAnim = () => svg.pauseAnimations?.();

const resumeAnim = () => { if (!document.hidden) svg.unpauseAnimations?.(); };
let wheelRest = 0;
let lastClick = { id: null, time: 0 };
let lastPlanetClick = { id: null, time: 0 };

function handleClick(t, pt) {
  const kind = t?.dataset.kind, id = t?.dataset.id;
  // Clicking a system that's already selected (or double-clicking it) opens it.
  const now = performance.now();
  const quick = lastClick.id === id && now - lastClick.time < 450;
  const again = kind === 'system' && (quick || (!S.edit && S.sel?.kind === 'system' && S.sel.id === id));
  lastClick = { id: kind === 'system' ? id : null, time: now };
  if (again && S.level === 'sector' && (!S.edit || S.tool === 'select')) return goSystem(id);
  const againPlanet = kind === 'planet' && lastPlanetClick.id === id && now - lastPlanetClick.time < 450;
  lastPlanetClick = { id: kind === 'planet' ? id : null, time: now };
  if (againPlanet && S.level === 'system' && (!S.edit || S.tool === 'select')) return goPlanet(S.systemId, id);
  if (S.edit) {
    switch (S.tool) {
      case 'system': if (!t && S.level === 'sector') return addSystem(pt); break;
      case 'planet': if (!t && S.level === 'system') return addPlanet(pt); break;
      case 'pin': if (!t || kind === 'lane') return addPin(pt); break;
      case 'delete': if (t) return deleteItem(kind, id); return;
      case 'lane': {
        // First click picks where the lane starts, the second adds it; anything else cancels.
        const from = kind === 'system' ? S.laneStart : null;
        S.laneStart = kind === 'system' && !from ? id : null;
        if (!from || !addLane(from, id)) { renderMap(); renderToolbar(); }
        return;
      }
    }
  }
  if (!t && S.level === 'planet') {
    const hx = hexAt(pt.x, pt.y, planetMap(curPlanet()).n);
    return select(hx ? { kind: 'hex', q: hx.q, r: hx.r } : null);
  }
  if (!t) return select(null);
  select({ kind, id, sys: S.systemId });
}

// A mouse wheel notch zooms one step. A trackpad pinch (sent as Ctrl+wheel) sends many small deltas, so it zooms in proportion.
// Firefox can report deltas in lines or pages rather than pixels.
function queueWheelZoom(f, x, y) {
  viewQ.wheel = { f: (viewQ.wheel?.f || 1) * f, x, y };
  queueView();
}

// Safari on Mac sends trackpad pinches as gesture events instead; without this it zooms the whole page.
let gestureScale = 1;

// Keyboard: Enter or Space on a focused map item selects it; pressed again on a selected system or planet, it opens it.
function keyActivate(el) {
  const { kind, id } = el.dataset;
  const selected = S.sel?.kind === kind && S.sel.id === id;
  if (kind === 'system' && S.level === 'sector' && selected) return goSystem(id);
  if (kind === 'planet' && S.level === 'system' && selected) return goPlanet(S.systemId, id);
  select({ kind, id, sys: S.systemId });
  requestAnimationFrame(() => svg.querySelector(`[data-kind="${kind}"][data-id="${CSS.escape(id)}"]`)?.focus());
}

// Attach the map's input handlers (once, at start-up).
export function wireMapInput() {
  svg.addEventListener('pointerdown', e => {
    flushView();
    pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (pointers.size === 2) {
      const [a, b] = [...pointers.values()];
      pinch = { d: Math.hypot(a.x - b.x, a.y - b.y) || 1, w: S.vb.w };
      drag = null;
      return;
    }
    if (e.button !== 0) return;
    const t = e.target.closest('[data-kind]');
    drag = { sx: e.clientX, sy: e.clientY, vb0: { ...S.vb }, target: t, moved: false, snap: false };
    drag.mode = S.edit && S.tool === 'select' && t && ['system', 'pin', 'planet'].includes(t.dataset.kind) ? 'move' : 'pan';
    if (S.edit && S.tool === 'paint' && S.level === 'planet') {
      drag.mode = 'paint'; snapshot(); drag.snap = true; drag.painted = paintAt(toSvg(e));
    }
    // Can throw if the pointer was already released (or on some pens and synthetic events); the drag still works without it.
    try { svg.setPointerCapture(e.pointerId); } catch { /* not capturable */ }
  });
  svg.addEventListener('pointermove', e => {
    if (pointers.has(e.pointerId)) pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (pinch && pointers.size === 2) {
      const [a, b] = [...pointers.values()];
      const d = Math.hypot(a.x - b.x, a.y - b.y);
      if (d > 0) { viewQ.pinch = { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2, w: pinch.w * pinch.d / d }; queueView(); }
      return;
    }
    if (!drag) return;
    if (drag.mode === 'paint') { if (S.brush !== 'fill' && paintAt(toSvg(e))) drag.painted = true; return; }
    const dx = e.clientX - drag.sx, dy = e.clientY - drag.sy;
    if (!drag.moved && Math.hypot(dx, dy) < 6) return;
    drag.moved = true;
    if (drag.mode === 'pan') {
      if (!drag.k) { const r = svg.getBoundingClientRect(); drag.k = Math.max(drag.vb0.w / r.width, drag.vb0.h / r.height); }
      const k = drag.k;
      viewQ.pan = { ...drag.vb0, x: drag.vb0.x - dx * k, y: drag.vb0.y - dy * k };
      queueView();
      if (!drag.panning) { drag.panning = true; svg.classList.add('panning'); }
      return;
    }
    const pt = toSvg(e);
    if (!drag.snap) { snapshot(); drag.snap = true; }
    const { kind, id } = drag.target.dataset;
    if (kind === 'system') { const s = sys(id); s.x = Math.round(pt.x); s.y = Math.round(pt.y); }
    if (kind === 'pin') { const p = D().pins.find(x => x.id === id); p.x = Math.round(pt.x); p.y = Math.round(pt.y); }
    if (kind === 'planet') {
      const p = planetIn(S.systemId, id);
      p.angle = Math.round(Math.atan2(pt.y, pt.x) * 180 / Math.PI);
      p.orbit = clamp(Math.round((Math.hypot(pt.x, pt.y) - 70) / 70), 1, 12);
    }
    if (!rafPending) {
      rafPending = true;
      requestAnimationFrame(() => {
        rafPending = false;
        renderMap();
        if (drag?.target) drag.target = svg.querySelector(`[data-kind="${kind}"][data-id="${CSS.escape(id)}"]`) || drag.target;
      });
    }
  });
  svg.addEventListener('pointerup', endPointer);
  svg.addEventListener('pointerdown', holdAnim, true);
  for (const ev of ['pointerup', 'pointercancel', 'lostpointercapture']) svg.addEventListener(ev, resumeAnim, true);
  svg.addEventListener('wheel', () => { holdAnim(); clearTimeout(wheelRest); wheelRest = setTimeout(resumeAnim, 250); }, { passive: true, capture: true });
  document.addEventListener('visibilitychange', () => (document.hidden ? holdAnim() : resumeAnim()));
  svg.addEventListener('pointercancel', endPointer);
  svg.addEventListener('wheel', e => {
    e.preventDefault();
    if (!e.deltaY) return; // a sideways scroll shouldn't zoom
    const px = e.deltaY * (e.deltaMode === 1 ? 16 : e.deltaMode === 2 ? 800 : 1);
    const f = e.ctrlKey ? clamp(Math.exp(px / 100), 1 / 1.15, 1.15) : px > 0 ? 1.15 : 1 / 1.15;
    queueWheelZoom(f, e.clientX, e.clientY);
  }, { passive: false });
  svg.addEventListener('gesturestart', e => { e.preventDefault(); gestureScale = 1; }, { passive: false });
  svg.addEventListener('gesturechange', e => {
    e.preventDefault();
    if (pointers.size > 1 || !e.scale) return; // touch pinches are handled by the pointer events
    queueWheelZoom(gestureScale / e.scale, e.clientX, e.clientY);
    gestureScale = e.scale;
  }, { passive: false });
  svg.addEventListener('keydown', e => {
    const el = e.target.closest?.('[data-kind]');
    if (el && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); keyActivate(el); }
  });
}
