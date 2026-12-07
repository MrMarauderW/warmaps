// Moving around: sector, system and planet maps, and selecting things on them.
import { $, isPhone } from './util.js';
import { hasGround } from './rules.js';
import { planetEntry, planetIn, S, sys } from './state.js';
import { toast } from './ui.js';
import { centerOn, fit, keepVisible, selPoint, setSheet } from './view.js';
import { renderMap } from './render-map.js';
import { renderPanel } from './render-panel.js';
import { render } from './render.js';

// Timer for keeping a selected item in view on phones (cancelled when the view changes).
let visTimer = 0;

// Shared steps for moving between the sector, a system and a planet map: tools that don't exist at
// the new level fall back to Select, and the address bar follows so the view can be bookmarked.
function enterLevel(level, sysId, planetId, sel, hash, toolsGone) {
  clearTimeout(visTimer);
  S.level = level; S.systemId = sysId; S.planetId = planetId; S.sel = sel; S.laneStart = null;
  if (toolsGone.includes(S.tool)) S.tool = 'select';
  history.replaceState(null, '', location.pathname + location.search + hash);
  if (isPhone()) document.body.dataset.sheet = 'peek';
}

// Draw the new level, then fit it to the screen. "sel" picks something on arrival, in the same redraw.
function showLevel(sel) {
  if (sel) pickSel(sel);
  render(); fit();
  if (sel) followSel(sel);
}

// Open a system map (coming up from a planet, that planet stays selected).
export function goSystem(id, { sel } = {}) {
  if (!sys(id)) return;
  const fromPlanet = S.level === 'planet' ? S.planetId : null;
  enterLevel('system', id, null, fromPlanet && planetIn(id, fromPlanet) ? { kind: 'planet', id: fromPlanet, sys: id } : null, `#${encodeURIComponent(id)}`, ['system', 'lane']);
  showLevel(sel);
}

// Back to the sector map (the system you came from stays selected).
export function goSector() {
  const from = S.systemId;
  enterLevel('sector', null, null, from && sys(from) ? { kind: 'system', id: from } : null, '', ['planet']);
  showLevel();
}

// Open a planet's surface map (gas giants have none: they are selected on their system map instead).
export function goPlanet(sysId, planetId) {
  const p = planetIn(sysId, planetId);
  if (!p) return;
  if (!hasGround(p)) {
    goTo(sysId, planetId);
    toast('A gas giant has no ground to map.');
    return;
  }
  enterLevel('planet', sysId, planetId, null, `#${encodeURIComponent(sysId)}/${encodeURIComponent(planetId)}`, ['system', 'lane', 'planet']);
  showLevel();
}

// Open a system (unless it's already open) and select one of its planets, if given.
export function goTo(sysId, planetId) {
  const sel = planetId ? { kind: 'planet', id: planetId, sys: sysId } : null;
  if (S.level !== 'system' || S.systemId !== sysId) goSystem(sysId, { sel });
  else if (sel) select(sel);
}

// Go to wherever a pin is, centre on it and select it.
export function goToPin(p) {
  if (p.scope === 'sector') { if (S.level !== 'sector') goSector(); }
  else if (String(p.scope).startsWith('planet:')) {
    const pid = p.scope.slice(7), s = planetEntry(pid)?.s;
    if (s && (S.level !== 'planet' || S.planetId !== pid)) goPlanet(s.id, pid);
  }
  else if (S.level !== 'system' || S.systemId !== p.scope) goSystem(p.scope);
  centerOn(p.x, p.y);
  select({ kind: 'pin', id: p.id, sys: S.systemId });
}

// Select something on the map (or nothing) and show it in the side panel.
export function select(selObj, focus = false) {
  pickSel(selObj);
  renderMap();
  renderPanel();
  followSel(selObj, focus);
}

// Selecting, in two halves around the redraw: first the state (and the Info tab comes forward)…
export function pickSel(selObj) {
  S.sel = selObj;
  if (selObj) { S.tab = 'info'; if (document.body.dataset.sheet === 'peek') setSheet('half'); }
}

// …then, once drawn: on phones keep the item clear of the bottom sheet; "focus" puts the cursor in its name field.
export function followSel(selObj, focus = false) {
  clearTimeout(visTimer);
  if (selObj && isPhone()) { const pt = selPoint(selObj); if (pt) visTimer = setTimeout(() => keepVisible(pt[0], pt[1]), 270); }
  if (focus) setTimeout(() => { const i = $('#panel [data-bind="name"], #panel [data-bind="label"]'); i?.focus(); i?.select?.(); }, 0);
}
