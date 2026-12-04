import { repoInfo } from './config.js';
import * as gh from './github.js';
import { ICONS, PIN_ICONS, icon } from './icons.js';

/* ---------- helpers ---------- */
const $ = (s, r = document) => r.querySelector(s);
const svg = $('#map');
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const uid = p => `${p}-${Math.random().toString(36).slice(2, 8)}`;
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const safeId = id => String(id).replace(/[^a-zA-Z0-9_-]/g, '');
const store = {
  get(k) { try { return localStorage.getItem(k); } catch { return null; } },
  set(k, v) { try { v == null ? localStorage.removeItem(k) : localStorage.setItem(k, v); } catch { /* storage unavailable */ } },
};
function mix(a, b, t) {
  const p = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16));
  const A = p(a), B = p(b);
  return '#' + A.map((v, i) => Math.round(v + (B[i] - v) * t).toString(16).padStart(2, '0')).join('');
}
function rng(seed) {
  return () => {
    seed |= 0; seed = (seed + 0x6D2B79F5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
const ROMAN = ['I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII', 'IX', 'X', 'XI', 'XII'];

const PLANET_TYPES = {
  temperate: '#4f8fd6', ocean: '#2f6fb0', jungle: '#4f9a4a', desert: '#d6a45a', ice: '#bfe3f0',
  volcanic: '#d2553a', gas: '#c98a5e', hive: '#9a8c7a', tomb: '#3c5a4e', dead: '#7a7a7a',
};
const STAR_COLORS = ['#ffd27a', '#ffb36b', '#9ecbff', '#ff8a6b', '#fff1c9'];
const NEUTRAL = '#8a93a6';
const orbitR = o => 70 + o * 70;
const SECTOR_BOUNDS = { x: 0, y: 0, w: 1600, h: 1000 };

/* ---------- state ---------- */
const repo = repoInfo();
let token = store.get('warmaps.token');
let me = null;

const S = {
  data: null, sha: null,
  level: 'sector', systemId: null,
  sel: null, edit: false, tool: 'select',
  pinIcon: 'fleet', pinFaction: '',
  laneStart: null,
  dirty: false, undo: [], redo: [], changes: [],
  tab: 'info', vb: { ...SECTOR_BOUNDS },
  battleDraft: null, battleFilter: true,
};

const D = () => S.data;
const faction = id => D().factions.find(f => f.id === id);
const fColor = id => faction(id)?.color || NEUTRAL;
const fName = id => faction(id)?.name || 'Unclaimed';
const sys = id => D().systems.find(s => s.id === id);
const curSys = () => sys(S.systemId);
const laneId = l => `${l[0]}|${l[1]}`;

function normalize(d) {
  d = d && typeof d === 'object' ? d : {};
  d.meta = Object.assign({ name: 'Untitled campaign', subtitle: '', turn: 1 }, d.meta);
  for (const k of ['factions', 'systems', 'lanes', 'pins', 'battles']) if (!Array.isArray(d[k])) d[k] = [];
  d.systems.forEach(s => { if (!Array.isArray(s.planets)) s.planets = []; });
  return d;
}

/* ---------- mutations / undo ---------- */
function snapshot() {
  S.undo.push(JSON.stringify(D()));
  if (S.undo.length > 100) S.undo.shift();
  S.redo = [];
}
function mutate(label, fn, { panel = true } = {}) {
  snapshot();
  fn(D());
  S.changes.push(label);
  setDirty(true);
  renderTop();
  renderMap();
  if (panel) renderPanel();
}
function undo() {
  if (!S.undo.length) return;
  S.redo.push(JSON.stringify(D()));
  S.data = JSON.parse(S.undo.pop());
  afterHistory();
}
function redo() {
  if (!S.redo.length) return;
  S.undo.push(JSON.stringify(D()));
  S.data = JSON.parse(S.redo.pop());
  afterHistory();
}
function afterHistory() {
  if (S.systemId && !curSys()) goSector();
  if (S.sel && !resolveSel(S.sel)) S.sel = null;
  setDirty(true);
  render();
}
function setDirty(v) {
  S.dirty = v;
  $('#dirty').hidden = !v;
  $('#btn-save').hidden = !(S.edit && v);
}

function resolveSel(sel) {
  if (!sel) return null;
  if (sel.kind === 'system') return sys(sel.id);
  if (sel.kind === 'planet') return sys(sel.sys)?.planets.find(p => p.id === sel.id);
  if (sel.kind === 'pin') return D().pins.find(p => p.id === sel.id);
  if (sel.kind === 'lane') return D().lanes.find(l => laneId(l) === sel.id);
  return null;
}

/* ---------- loading & saving ---------- */
async function loadFromApi() {
  const f = await gh.getFile(token, repo);
  S.data = normalize(JSON.parse(f.text));
  S.sha = f.sha;
}
async function load() {
  if (token) {
    try { await loadFromApi(); return; } catch (e) { console.warn('GitHub load failed, using site copy', e); }
  }
  try {
    const r = await fetch(`${repo.dataPath}?v=${Date.now()}`, { cache: 'no-store' });
    if (!r.ok) throw new Error(r.statusText);
    S.data = normalize(await r.json());
  } catch (e) {
    console.error(e);
    S.data = normalize({});
    toast('Could not load campaign data.');
  }
}

async function save(force = false) {
  const btn = $('#btn-save');
  btn.disabled = true; btn.textContent = 'Saving…';
  try {
    if (!S.sha || force) {
      try { S.sha = (await gh.getFile(token, repo)).sha; } catch (e) { if (e.status !== 404) throw e; S.sha = null; }
    }
    const uniq = [...new Set(S.changes)];
    const msg = uniq.length
      ? `Campaign update: ${uniq.slice(0, 6).join('; ')}${uniq.length > 6 ? ` (+${uniq.length - 6} more)` : ''}`
      : 'Campaign update';
    const res = await gh.putFile(token, repo, JSON.stringify(D(), null, 2) + '\n', S.sha, msg);
    S.sha = res.sha;
    S.changes = [];
    setDirty(false);
    toast('Saved. The public site updates in about a minute.');
  } catch (e) {
    if (e.status === 409 || e.status === 422) conflictDialog();
    else if (e.status === 401 || e.status === 403) toast('GitHub refused the save. Check your token has write access.');
    else toast(`Save failed: ${e.message}`);
  } finally {
    btn.disabled = false; btn.textContent = 'Save';
  }
}

function exportJson() {
  const blob = new Blob([JSON.stringify(D(), null, 2) + '\n'], { type: 'application/json' });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = 'campaign.json';
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
}

/* ---------- view / zoom ---------- */
function applyVB() {
  const v = S.vb;
  svg.setAttribute('viewBox', `${v.x} ${v.y} ${v.w} ${v.h}`);
}
function fit() {
  let box;
  if (S.level === 'sector') {
    const pts = [...D().systems.map(s => [s.x, s.y]), ...D().pins.filter(p => p.scope === 'sector').map(p => [p.x, p.y])];
    if (!pts.length) box = { ...SECTOR_BOUNDS };
    else {
      const xs = pts.map(p => p[0]), ys = pts.map(p => p[1]);
      const pad = 140;
      box = { x: Math.min(...xs) - pad, y: Math.min(...ys) - pad, w: Math.max(...xs) - Math.min(...xs) + pad * 2, h: Math.max(...ys) - Math.min(...ys) + pad * 2 };
    }
  } else {
    const s = curSys();
    const maxO = Math.max(3, ...s.planets.map(p => p.orbit || 1));
    const r = orbitR(maxO) + 70;
    box = { x: -r * 1.35, y: -r, w: r * 2.7, h: r * 2 };
  }
  S.vb = box;
  applyVB();
}
function zoom(f, cx, cy) {
  const v = S.vb;
  const nw = clamp(v.w * f, 150, 6000);
  const k = nw / v.w;
  if (cx == null) { cx = v.x + v.w / 2; cy = v.y + v.h / 2; }
  S.vb = { x: cx - (cx - v.x) * k, y: cy - (cy - v.y) * k, w: v.w * k, h: v.h * k };
  applyVB();
}
function toSvg(e) {
  const p = svg.createSVGPoint();
  p.x = e.clientX; p.y = e.clientY;
  return p.matrixTransform(svg.getScreenCTM().inverse());
}

function goSystem(id) {
  if (!sys(id)) return;
  S.level = 'system'; S.systemId = id; S.sel = null; S.laneStart = null;
  if (['system', 'lane'].includes(S.tool)) S.tool = 'select';
  history.replaceState(null, '', `#${encodeURIComponent(id)}`);
  render(); fit();
}
function goSector() {
  const from = S.systemId;
  S.level = 'sector'; S.systemId = null; S.laneStart = null;
  S.sel = from && sys(from) ? { kind: 'system', id: from } : null;
  if (S.tool === 'planet') S.tool = 'select';
  history.replaceState(null, '', location.pathname + location.search);
  render(); fit();
}

/* ---------- map rendering ---------- */
const starCache = {};
function starfield(key, x0, y0, w, h, n) {
  if (starCache[key]) return starCache[key];
  const r = rng(key.length * 7919 + n);
  let out = '';
  const nebulae = ['#2a3d7a', '#3a1f5c', '#123f3a', '#4a1c2a'];
  for (let i = 0; i < 7; i++) {
    out += `<circle cx="${(x0 + r() * w).toFixed(0)}" cy="${(y0 + r() * h).toFixed(0)}" r="${(180 + r() * 320).toFixed(0)}" fill="${nebulae[i % 4]}" opacity="${(0.18 + r() * 0.2).toFixed(2)}" filter="url(#nebula)"/>`;
  }
  for (let i = 0; i < n; i++) {
    const s = r();
    out += `<circle cx="${(x0 + r() * w).toFixed(1)}" cy="${(y0 + r() * h).toFixed(1)}" r="${(s < 0.92 ? 0.6 + r() * 0.9 : 1.6 + r() * 1.2).toFixed(2)}" fill="#fff" opacity="${(0.25 + r() * 0.65).toFixed(2)}"/>`;
  }
  return (starCache[key] = out);
}

function defs() {
  let g = '';
  for (const f of D().factions) {
    g += `<radialGradient id="glow-${safeId(f.id)}"><stop offset="0" stop-color="${esc(f.color)}" stop-opacity=".5"/><stop offset=".55" stop-color="${esc(f.color)}" stop-opacity=".18"/><stop offset="1" stop-color="${esc(f.color)}" stop-opacity="0"/></radialGradient>`;
  }
  for (const [t, c] of Object.entries(PLANET_TYPES)) {
    g += `<radialGradient id="pl-${t}" cx=".35" cy=".32" r=".8"><stop offset="0" stop-color="${mix(c, '#ffffff', 0.45)}"/><stop offset=".55" stop-color="${c}"/><stop offset="1" stop-color="${mix(c, '#000000', 0.7)}"/></radialGradient>`;
  }
  return `<defs>
    <filter id="glow" x="-150%" y="-150%" width="400%" height="400%"><feGaussianBlur stdDeviation="5" result="b"/><feMerge><feMergeNode in="b"/><feMergeNode in="SourceGraphic"/></feMerge></filter>
    <filter id="nebula" x="-50%" y="-50%" width="200%" height="200%"><feGaussianBlur stdDeviation="70"/></filter>
    <radialGradient id="corona"><stop offset="0" stop-color="#fff" stop-opacity=".9"/><stop offset=".25" stop-color="currentColor" stop-opacity=".6"/><stop offset="1" stop-color="currentColor" stop-opacity="0"/></radialGradient>
    ${g}
  </defs>`;
}

function battlesAt(sysId, planetId) {
  return D().battles.filter(b => b.system === sysId && (planetId === undefined || b.planet === planetId));
}
function badge(n, x, y) {
  if (!n) return '';
  return `<g class="badge" transform="translate(${x} ${y})"><circle r="10"/><g transform="translate(-6 -6) scale(.5)" stroke="currentColor" fill="none" stroke-width="2.6" stroke-linecap="round"><path d="${ICONS.battle.d}"/></g><text x="15" y="4">${n}</text></g>`;
}
function pinSVG(p) {
  const c = fColor(p.faction);
  const sel = S.sel?.kind === 'pin' && S.sel.id === p.id ? ' sel' : '';
  return `<g class="pin${sel}" data-kind="pin" data-id="${esc(p.id)}" transform="translate(${p.x} ${p.y})" style="color:${esc(c)}">
    <circle class="hit" r="20"/>
    <circle class="pinbg" r="14"/>
    <g transform="translate(-9 -9) scale(.75)" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="${(ICONS[p.icon] || ICONS.note).d}"/></g>
    ${p.label ? `<text class="pinlabel" y="30">${esc(p.label)}</text>` : ''}
  </g>`;
}

function sectorSVG() {
  const d = D();
  let o = defs();
  o += `<g class="stars">${starfield('sector', -1200, -900, 4000, 2800, 650)}</g>`;
  o += '<g class="territory">' + d.systems.filter(s => faction(s.controller))
    .map(s => `<circle cx="${s.x}" cy="${s.y}" r="170" fill="url(#glow-${safeId(s.controller)})"/>`).join('') + '</g>';
  o += '<g class="lanes">' + d.lanes.map(l => {
    const A = sys(l[0]), B = sys(l[1]);
    if (!A || !B) return '';
    const same = A.controller && A.controller === B.controller && faction(A.controller);
    const id = laneId(l);
    const sel = S.sel?.kind === 'lane' && S.sel.id === id ? ' sel' : '';
    return `<g class="lane${sel}" data-kind="lane" data-id="${esc(id)}">
      <line class="hit" x1="${A.x}" y1="${A.y}" x2="${B.x}" y2="${B.y}"/>
      <line class="line${same ? '' : ' contested'}" x1="${A.x}" y1="${A.y}" x2="${B.x}" y2="${B.y}" stroke="${same ? esc(fColor(A.controller)) : '#56627a'}"/>
    </g>`;
  }).join('') + '</g>';
  o += '<g class="systems">' + d.systems.map(s => {
    const c = fColor(s.controller);
    const sel = (S.sel?.kind === 'system' && S.sel.id === s.id) ? ' sel' : '';
    const start = S.laneStart === s.id ? ' lanestart' : '';
    const dots = s.planets.slice(0, 8).map((p, i) => {
      const a = (-90 + i * 45) * Math.PI / 180;
      return `<circle class="pdot" cx="${(Math.cos(a) * 25).toFixed(1)}" cy="${(Math.sin(a) * 25).toFixed(1)}" r="2.6" fill="${esc(fColor(p.controller))}"/>`;
    }).join('');
    return `<g class="system${sel}${start}" data-kind="system" data-id="${esc(s.id)}" transform="translate(${s.x} ${s.y})">
      <circle class="hit" r="34"/>
      <circle class="selring" r="31"/>
      <circle class="ring${faction(s.controller) ? '' : ' neutral'}" r="17" stroke="${esc(c)}"/>
      ${dots}
      <circle r="7.5" fill="${esc(s.star || '#ffd27a')}" filter="url(#glow)"/>
      <text class="label" y="50">${esc(s.name)}</text>
      ${badge(battlesAt(s.id).length, 22, -24)}
    </g>`;
  }).join('') + '</g>';
  o += '<g class="pins">' + d.pins.filter(p => p.scope === 'sector').map(pinSVG).join('') + '</g>';
  return o;
}

function systemSVG() {
  const s = curSys();
  let o = defs();
  o += `<g class="stars">${starfield('system', -1600, -1200, 3200, 2400, 500)}</g>`;
  const maxO = Math.max(4, ...s.planets.map(p => p.orbit || 1));
  o += '<g class="orbits">';
  for (let i = 1; i <= maxO; i++) o += `<circle class="orbit" r="${orbitR(i)}"/>`;
  o += '</g>';
  o += `<g class="sun" style="color:${esc(s.star || '#ffd27a')}"><circle r="130" fill="url(#corona)" opacity=".55"/><circle r="38" fill="${esc(s.star || '#ffd27a')}" filter="url(#glow)"/></g>`;
  o += '<g class="planets">' + s.planets.map(p => {
    const R = orbitR(p.orbit || 1), a = (p.angle || 0) * Math.PI / 180;
    const x = Math.cos(a) * R, y = Math.sin(a) * R, sz = p.size || 14;
    const ctl = faction(p.controller);
    const sel = S.sel?.kind === 'planet' && S.sel.id === p.id ? ' sel' : '';
    return `<g class="planet${sel}" data-kind="planet" data-id="${esc(p.id)}" transform="translate(${x.toFixed(1)} ${y.toFixed(1)})">
      <circle class="hit" r="${sz + 14}"/>
      <circle class="selring" r="${sz + 12}"/>
      ${ctl ? `<circle class="ctl" r="${sz + 6}" stroke="${esc(ctl.color)}"/>` : ''}
      <circle r="${sz}" fill="url(#pl-${PLANET_TYPES[p.type] ? p.type : 'dead'})"/>
      <text class="label" y="${sz + 26}">${esc(p.name)}</text>
      ${badge(battlesAt(s.id, p.id).length, sz + 8, -sz - 6)}
    </g>`;
  }).join('') + '</g>';
  o += '<g class="pins">' + D().pins.filter(p => p.scope === s.id).map(pinSVG).join('') + '</g>';
  return o;
}

function renderMap() {
  svg.innerHTML = S.level === 'sector' ? sectorSVG() : systemSVG();
  svg.dataset.tool = S.edit ? S.tool : 'view';
  applyVB();
}

/* ---------- top bar, toolbar, hint ---------- */
function renderTop() {
  const m = D().meta;
  $('#title').textContent = m.name || 'Warmaps';
  $('#subtitle').textContent = [m.subtitle, m.turn ? `Turn ${m.turn}` : ''].filter(Boolean).join(' · ');
  document.title = `${m.name || 'Warmaps'} · Warmaps`;
  const c = $('#crumbs');
  c.innerHTML = S.level === 'sector'
    ? '<span class="crumb cur">Sector map</span>'
    : `<button class="crumb" data-go="sector">Sector map</button><span class="sep">›</span><span class="crumb cur">${esc(curSys()?.name)}</span>`;
  const eb = $('#btn-edit');
  eb.textContent = S.edit ? 'Done' : (token ? 'Edit' : 'Log in to edit');
  eb.classList.toggle('on', S.edit);
  $('#btn-save').hidden = !(S.edit && S.dirty);
}

const TOOLS = [
  { id: 'select', icon: 'cursor', label: 'Select & move', key: 'v', levels: ['sector', 'system'] },
  { id: 'system', icon: 'star', label: 'Add star system', key: 's', levels: ['sector'] },
  { id: 'lane', icon: 'lane', label: 'Connect warp lane', key: 'l', levels: ['sector'] },
  { id: 'planet', icon: 'planet', label: 'Add planet', key: 'p', levels: ['system'] },
  { id: 'pin', icon: 'pin', label: 'Place pin', key: 'i', levels: ['sector', 'system'] },
  { id: 'delete', icon: 'trash', label: 'Delete', key: 'x', levels: ['sector', 'system'] },
];
const HINTS = {
  view: 'Click a system for details · double-click to open it · drag to pan · scroll to zoom',
  select: 'Click to select · drag systems, planets and pins to move them',
  system: 'Click empty space to add a star system',
  lane: 'Click two systems to connect them (click an existing lane pair again to remove it)',
  planet: 'Click near an orbit to add a planet',
  pin: 'Pick an icon and faction, then click the map to place a pin',
  delete: 'Click anything to delete it (Ctrl+Z undoes)',
};

function renderToolbar() {
  const tb = $('#toolbar'), pal = $('#palette');
  tb.hidden = !S.edit;
  pal.hidden = !(S.edit && S.tool === 'pin');
  if (S.edit) {
    const tools = TOOLS.filter(t => t.levels.includes(S.level));
    if (!tools.some(t => t.id === S.tool)) S.tool = 'select';
    tb.innerHTML = tools.map(t => `<button data-tool="${t.id}" class="${S.tool === t.id ? 'on' : ''}" title="${t.label} (${t.key.toUpperCase()})">${icon(t.icon, 20)}</button>`).join('')
      + '<span class="div"></span>'
      + `<button data-act="undo" title="Undo (Ctrl+Z)" ${S.undo.length ? '' : 'disabled'}>${icon('undo', 20)}</button>`
      + `<button data-act="redo" title="Redo (Ctrl+Y)" ${S.redo.length ? '' : 'disabled'}>${icon('redo', 20)}</button>`;
    if (S.tool === 'pin') {
      pal.innerHTML = PIN_ICONS.map(n => `<button data-pinicon="${n}" class="${S.pinIcon === n ? 'on' : ''}" title="${ICONS[n].label}">${icon(n, 20)}</button>`).join('')
        + `<select id="pin-faction" title="Pin faction">${factionOptions(S.pinFaction, 'No faction')}</select>`;
    }
  }
  let h = HINTS[S.edit ? S.tool : 'view'];
  if (S.edit && S.tool === 'lane' && S.laneStart) h = `From ${sys(S.laneStart)?.name}: click the second system (Esc cancels)`;
  $('#hint').textContent = h;
  svg.dataset.tool = S.edit ? S.tool : 'view';
}

function factionOptions(cur, none = 'Unclaimed') {
  return `<option value="">${none}</option>` + D().factions.map(f => `<option value="${esc(f.id)}" ${f.id === cur ? 'selected' : ''}>${esc(f.name)}</option>`).join('');
}

/* ---------- side panel ---------- */
function chip(fid) {
  return `<span class="chip" style="--c:${esc(fColor(fid))}">${esc(fName(fid))}</span>`;
}
const field = (label, html) => `<label class="field"><span>${label}</span>${html}</label>`;
const inp = (target, key, val, extra = '') => `<input data-target="${target}" data-bind="${key}" value="${esc(val)}" ${extra}>`;
const area = (target, key, val) => `<textarea data-target="${target}" data-bind="${key}" rows="4">${esc(val)}</textarea>`;
const sel = (target, key, opts) => `<select data-target="${target}" data-bind="${key}">${opts}</select>`;
const notes = t => t ? `<p class="notes">${esc(t).replace(/\n/g, '<br>')}</p>` : '';

function stats() {
  const d = D();
  const st = Object.fromEntries(d.factions.map(f => [f.id, { systems: 0, planets: 0, wins: 0, losses: 0 }]));
  d.systems.forEach(s => {
    if (st[s.controller]) st[s.controller].systems++;
    s.planets.forEach(p => { if (st[p.controller]) st[p.controller].planets++; });
  });
  d.battles.forEach(b => {
    if (b.winner === 'draw') return;
    const w = b[b.winner], l = b[b.winner === 'attacker' ? 'defender' : 'attacker'];
    if (st[w]) st[w].wins++;
    if (st[l]) st[l].losses++;
  });
  return st;
}

function battleCard(b) {
  const s = sys(b.system), p = s?.planets.find(x => x.id === b.planet);
  const where = s ? `${esc(s.name)}${p ? ` › ${esc(p.name)}` : ''}` : 'Unknown location';
  const result = b.winner === 'draw' ? '<span class="res draw">Draw</span>'
    : `<span class="res" style="--c:${esc(fColor(b[b.winner]))}">${esc(fName(b[b.winner]))} victory</span>`;
  return `<article class="battle">
    <header><h4>${esc(b.title || 'Untitled battle')}</h4>${result}</header>
    <div class="vs">${chip(b.attacker)}<span>vs</span>${chip(b.defender)}</div>
    <div class="meta">${b.turn ? `Turn ${esc(b.turn)} · ` : ''}${b.date ? `${esc(b.date)} · ` : ''}${s ? `<a href="#" data-goto="${esc(b.system)}" data-planet="${esc(b.planet || '')}">${where}</a>` : where}</div>
    ${notes(b.notes)}
    ${S.edit ? `<div class="row"><button data-battle-edit="${esc(b.id)}">Edit</button><button class="danger" data-battle-del="${esc(b.id)}">Delete</button></div>` : ''}
  </article>`;
}

function panelOverview() {
  const m = D().meta, st = stats();
  const total = Math.max(1, D().systems.length);
  let h = '';
  if (S.edit) {
    h += `<h2>Campaign</h2>${field('Name', inp('meta', 'name', m.name))}${field('Subtitle', inp('meta', 'subtitle', m.subtitle))}${field('Current turn', inp('meta', 'turn', m.turn, 'type="number" min="0" data-type="number"'))}`;
  } else {
    h += `<h2>${esc(m.name)}</h2>${m.subtitle ? `<p class="muted">${esc(m.subtitle)}</p>` : ''}`;
  }
  h += '<h3>Territory</h3><div class="bar">' + D().factions.map(f => `<span style="flex:${st[f.id].systems};background:${esc(f.color)}" title="${esc(f.name)}: ${st[f.id].systems}"></span>`).join('')
    + `<span style="flex:${total - Object.values(st).reduce((a, x) => a + x.systems, 0)};background:#2a3344"></span></div>`;
  h += '<table class="score"><thead><tr><th>Faction</th><th title="Systems">Sys</th><th title="Planets">Pla</th><th title="Wins">W</th><th title="Losses">L</th></tr></thead><tbody>'
    + D().factions.map(f => `<tr><td>${chip(f.id)}</td><td>${st[f.id].systems}</td><td>${st[f.id].planets}</td><td>${st[f.id].wins}</td><td>${st[f.id].losses}</td></tr>`).join('')
    + '</tbody></table>';
  const recent = [...D().battles].reverse().slice(0, 3);
  if (recent.length) h += `<h3>Latest battles</h3>${recent.map(battleCard).join('')}`;
  if (!S.edit) h += '<p class="muted small">Double-click a system to open its map.</p>';
  return h;
}

function panelSystem(s) {
  const t = `system:${s.id}`;
  let h = '';
  if (S.edit) {
    h += `<h2>Star system</h2>${field('Name', inp(t, 'name', s.name))}${field('Controlled by', sel(t, 'controller', factionOptions(s.controller)))}`
      + field('Star colour', `<input type="color" data-target="${t}" data-bind="star" value="${esc(s.star || '#ffd27a')}">`)
      + field('Notes / lore', area(t, 'notes', s.notes));
  } else {
    h += `<h2>${esc(s.name)}</h2><div class="row">${chip(s.controller)}</div>${notes(s.notes)}`;
  }
  if (S.level === 'sector') h += `<button class="primary block" data-goto="${esc(s.id)}">Open system map ›</button>`;
  h += `<h3>Planets (${s.planets.length})</h3>`;
  h += s.planets.length
    ? '<ul class="list">' + [...s.planets].sort((a, b) => (a.orbit || 0) - (b.orbit || 0)).map(p => `<li><a href="#" data-goto="${esc(s.id)}" data-planet="${esc(p.id)}"><span class="dot" style="background:${esc(fColor(p.controller))}"></span>${esc(p.name)}</a><span class="muted">${esc(p.type || '')}</span></li>`).join('') + '</ul>'
    : `<p class="muted small">No planets yet.${S.edit ? ' Open the system map and use the planet tool.' : ''}</p>`;
  const bs = battlesAt(s.id);
  if (bs.length) h += `<h3>Battles here (${bs.length})</h3>${[...bs].reverse().slice(0, 4).map(battleCard).join('')}`;
  if (S.edit) h += `<button class="danger block" data-del="system" data-id="${esc(s.id)}">Delete system</button>`;
  return h;
}

function panelPlanet(s, p) {
  const t = `planet:${s.id}:${p.id}`;
  let h = '';
  if (S.edit) {
    h += `<h2>Planet</h2>${field('Name', inp(t, 'name', p.name))}${field('Controlled by', sel(t, 'controller', factionOptions(p.controller)))}`
      + field('Type', sel(t, 'type', Object.keys(PLANET_TYPES).map(k => `<option ${k === p.type ? 'selected' : ''}>${k}</option>`).join('')))
      + `<div class="grid2">${field('Orbit', inp(t, 'orbit', p.orbit || 1, 'type="number" min="1" max="12" data-type="number"'))}${field('Size', inp(t, 'size', p.size || 14, 'type="range" min="6" max="34" data-type="number"'))}</div>`
      + field('Notes / lore', area(t, 'notes', p.notes));
  } else {
    h += `<h2>${esc(p.name)}</h2><div class="row">${chip(p.controller)}<span class="muted">${esc(p.type || '')} world · orbit ${esc(p.orbit || 1)}</span></div>${notes(p.notes)}`;
  }
  const bs = battlesAt(s.id, p.id);
  if (bs.length) h += `<h3>Battles here (${bs.length})</h3>${[...bs].reverse().map(battleCard).join('')}`;
  if (S.edit) h += `<button class="block" data-newbattle="${esc(s.id)}" data-planet="${esc(p.id)}">+ Record battle here</button><button class="danger block" data-del="planet" data-id="${esc(p.id)}">Delete planet</button>`;
  return h;
}

function panelPin(p) {
  const t = `pin:${p.id}`;
  if (!S.edit) return `<h2>${icon(p.icon, 20)} ${esc(p.label || ICONS[p.icon]?.label || 'Pin')}</h2><div class="row">${chip(p.faction)}</div>${notes(p.notes)}`;
  return `<h2>Pin</h2>${field('Label', inp(t, 'label', p.label))}${field('Faction', sel(t, 'faction', factionOptions(p.faction, 'No faction')))}`
    + field('Icon', sel(t, 'icon', PIN_ICONS.map(n => `<option value="${n}" ${n === p.icon ? 'selected' : ''}>${ICONS[n].label}</option>`).join('')))
    + field('Notes', area(t, 'notes', p.notes))
    + `<button class="danger block" data-del="pin" data-id="${esc(p.id)}">Delete pin</button>`;
}

function panelLane(id) {
  const [a, b] = id.split('|');
  return `<h2>Warp lane</h2><p>${esc(sys(a)?.name)} ↔ ${esc(sys(b)?.name)}</p>${S.edit ? `<button class="danger block" data-del="lane" data-id="${esc(id)}">Delete lane</button>` : ''}`;
}

function panelInfo() {
  const s = S.sel, obj = resolveSel(s);
  if (obj) {
    if (s.kind === 'system') return panelSystem(obj);
    if (s.kind === 'planet') return panelPlanet(sys(s.sys), obj);
    if (s.kind === 'pin') return panelPin(obj);
    if (s.kind === 'lane') return panelLane(s.id);
  }
  if (S.level === 'system') return panelSystem(curSys());
  return panelOverview();
}

function battleForm() {
  const b = S.battleDraft;
  const s = sys(b.system);
  const planets = s ? s.planets : [];
  const fopts = cur => D().factions.map(f => `<option value="${esc(f.id)}" ${f.id === cur ? 'selected' : ''}>${esc(f.name)}</option>`).join('');
  return `<form id="battle-form" class="card">
    <h3>${b._new ? 'Record battle' : 'Edit battle'}</h3>
    ${field('Title', `<input name="title" value="${esc(b.title)}" placeholder="e.g. Siege of the Dust Gate" required>`)}
    <div class="grid2">${field('Turn', `<input name="turn" type="number" min="0" value="${esc(b.turn)}">`)}${field('Date', `<input name="date" type="date" value="${esc(b.date)}">`)}</div>
    ${field('System', `<select name="system"><option value="">—</option>${D().systems.map(x => `<option value="${esc(x.id)}" ${x.id === b.system ? 'selected' : ''}>${esc(x.name)}</option>`).join('')}</select>`)}
    ${field('Planet', `<select name="planet"><option value="">— (in space / system-wide)</option>${planets.map(x => `<option value="${esc(x.id)}" ${x.id === b.planet ? 'selected' : ''}>${esc(x.name)}</option>`).join('')}</select>`)}
    <div class="grid2">${field('Attacker', `<select name="attacker">${fopts(b.attacker)}</select>`)}${field('Defender', `<select name="defender">${fopts(b.defender)}</select>`)}</div>
    ${field('Result', `<select name="winner"><option value="attacker" ${b.winner === 'attacker' ? 'selected' : ''}>Attacker won</option><option value="defender" ${b.winner === 'defender' ? 'selected' : ''}>Defender won</option><option value="draw" ${b.winner === 'draw' ? 'selected' : ''}>Draw</option></select>`)}
    <label class="check"><input type="checkbox" name="transfer" ${b.transfer ? 'checked' : ''}> Winner takes control of the ${b.planet ? 'planet' : 'system'}</label>
    ${field('Notes', `<textarea name="notes" rows="3">${esc(b.notes)}</textarea>`)}
    <div class="row"><button type="submit" class="primary">Save battle</button><button type="button" data-battle-cancel>Cancel</button></div>
  </form>`;
}

function panelBattles() {
  let h = '';
  if (S.edit) h += S.battleDraft ? battleForm() : '<button class="primary block" data-newbattle="">+ Record battle</button>';
  let list = [...D().battles].reverse();
  if (S.level === 'system') {
    h += `<label class="check"><input type="checkbox" id="bfilter" ${S.battleFilter ? 'checked' : ''}> Only ${esc(curSys().name)}</label>`;
    if (S.battleFilter) list = list.filter(b => b.system === S.systemId);
  }
  h += list.length ? list.map(battleCard).join('') : '<p class="muted">No battles recorded yet.</p>';
  return h;
}

function panelFactions() {
  const st = stats();
  let h = '<h2>Factions</h2>';
  h += D().factions.map(f => S.edit
    ? `<div class="faction edit"><input type="color" data-target="faction:${esc(f.id)}" data-bind="color" value="${esc(f.color)}"><input data-target="faction:${esc(f.id)}" data-bind="name" value="${esc(f.name)}"><button class="danger icon" data-del="faction" data-id="${esc(f.id)}" title="Delete faction">${icon('trash', 16)}</button></div>`
    : `<div class="faction"><span class="sw" style="background:${esc(f.color)}"></span><strong>${esc(f.name)}</strong><span class="muted">${st[f.id].systems} systems · ${st[f.id].wins}W ${st[f.id].losses}L</span></div>`).join('');
  if (S.edit) h += '<button class="block" data-addfaction>+ Add faction</button>';
  return h;
}

function renderPanel() {
  document.querySelectorAll('.tabs button').forEach(b => b.classList.toggle('on', b.dataset.tab === S.tab));
  const p = $('#panel');
  p.innerHTML = S.tab === 'battles' ? panelBattles() : S.tab === 'factions' ? panelFactions() : panelInfo();
}

function render() { renderTop(); renderMap(); renderToolbar(); renderPanel(); }

/* ---------- editing operations ---------- */
function targetObj(d, t) {
  const [kind, a, b] = t.split(':');
  if (kind === 'meta') return d.meta;
  if (kind === 'system') return d.systems.find(s => s.id === a);
  if (kind === 'planet') return d.systems.find(s => s.id === a)?.planets.find(p => p.id === b);
  if (kind === 'pin') return d.pins.find(p => p.id === a);
  if (kind === 'faction') return d.factions.find(f => f.id === a);
  return null;
}
function objName(t) {
  const o = targetObj(D(), t);
  return o?.name || o?.label || t.split(':')[0];
}

function addSystem(pt) {
  const id = uid('sys');
  const n = D().systems.length + 1;
  mutate('Add system', d => d.systems.push({ id, name: `New system ${n}`, x: Math.round(pt.x), y: Math.round(pt.y), star: STAR_COLORS[n % STAR_COLORS.length], controller: '', notes: '', planets: [] }));
  select({ kind: 'system', id }, true);
}
function addPlanet(pt) {
  const s = curSys();
  const r = Math.hypot(pt.x, pt.y);
  const orbit = clamp(Math.round((r - 70) / 70), 1, 12);
  const angle = Math.round(Math.atan2(pt.y, pt.x) * 180 / Math.PI);
  const id = uid('pl');
  mutate(`Add planet to ${s.name}`, () => s.planets.push({ id, name: `${s.name} ${ROMAN[s.planets.length] || s.planets.length + 1}`, type: 'temperate', orbit, angle, size: 14, controller: '', notes: '' }));
  select({ kind: 'planet', id, sys: s.id }, true);
}
function addPin(pt) {
  const id = uid('pin');
  const scope = S.level === 'sector' ? 'sector' : S.systemId;
  mutate('Place pin', d => d.pins.push({ id, scope, x: Math.round(pt.x), y: Math.round(pt.y), icon: S.pinIcon, faction: S.pinFaction, label: '', notes: '' }));
  select({ kind: 'pin', id }, true);
}
function toggleLane(a, b) {
  const has = D().lanes.findIndex(l => (l[0] === a && l[1] === b) || (l[0] === b && l[1] === a));
  mutate(has >= 0 ? 'Remove warp lane' : 'Add warp lane', d => {
    if (has >= 0) d.lanes.splice(has, 1); else d.lanes.push([a, b]);
  });
}
function deleteItem(kind, id) {
  if (kind === 'system') {
    const s = sys(id);
    if (s.planets.length && !confirm(`Delete ${s.name} and its ${s.planets.length} planet(s)?`)) return;
    mutate(`Delete system ${s.name}`, d => {
      d.systems = d.systems.filter(x => x.id !== id);
      d.lanes = d.lanes.filter(l => l[0] !== id && l[1] !== id);
      d.pins = d.pins.filter(p => p.scope !== id);
      d.battles.forEach(b => { if (b.system === id) { b.system = ''; b.planet = ''; } });
    });
  } else if (kind === 'planet') {
    const s = curSys() || D().systems.find(x => x.planets.some(p => p.id === id));
    mutate('Delete planet', d => {
      const ss = d.systems.find(x => x.id === s.id);
      ss.planets = ss.planets.filter(p => p.id !== id);
      d.battles.forEach(b => { if (b.planet === id) b.planet = ''; });
    });
  } else if (kind === 'pin') {
    mutate('Delete pin', d => { d.pins = d.pins.filter(p => p.id !== id); });
  } else if (kind === 'lane') {
    mutate('Remove warp lane', d => { d.lanes = d.lanes.filter(l => laneId(l) !== id); });
  } else if (kind === 'faction') {
    const f = faction(id);
    if (!confirm(`Delete faction ${f.name}? Its systems, planets and pins become unclaimed.`)) return;
    mutate(`Delete faction ${f.name}`, d => {
      d.factions = d.factions.filter(x => x.id !== id);
      d.systems.forEach(s => { if (s.controller === id) s.controller = ''; s.planets.forEach(p => { if (p.controller === id) p.controller = ''; }); });
      d.pins.forEach(p => { if (p.faction === id) p.faction = ''; });
    });
  }
  if (S.sel && !resolveSel(S.sel)) { S.sel = null; renderPanel(); renderMap(); }
}

function select(selObj, focus = false) {
  S.sel = selObj;
  if (selObj) S.tab = 'info';
  renderMap();
  renderPanel();
  if (focus) setTimeout(() => { const i = $('#panel [data-bind="name"], #panel [data-bind="label"]'); i?.focus(); i?.select?.(); }, 0);
}

function saveBattle(form) {
  const f = new FormData(form);
  const b = S.battleDraft;
  const rec = {
    id: b.id || uid('bt'),
    title: f.get('title').trim(), turn: f.get('turn') ? Number(f.get('turn')) : '', date: f.get('date'),
    system: f.get('system'), planet: f.get('planet'),
    attacker: f.get('attacker'), defender: f.get('defender'), winner: f.get('winner'),
    notes: f.get('notes'),
  };
  const transfer = f.get('transfer') === 'on';
  mutate(`${b._new ? 'Record' : 'Edit'} battle: ${rec.title}`, d => {
    const i = d.battles.findIndex(x => x.id === rec.id);
    if (i >= 0) d.battles[i] = rec; else d.battles.push(rec);
    if (transfer && rec.winner !== 'draw') {
      const s = d.systems.find(x => x.id === rec.system);
      const target = rec.planet ? s?.planets.find(p => p.id === rec.planet) : s;
      if (target) target.controller = rec[rec.winner];
    }
  });
  S.battleDraft = null;
  renderPanel();
}

function newBattle(sysId = '', planetId = '') {
  const f = D().factions;
  S.battleDraft = {
    _new: true, title: '', turn: D().meta.turn || '', date: new Date().toISOString().slice(0, 10),
    system: sysId || S.systemId || (S.sel?.kind === 'system' ? S.sel.id : ''), planet: planetId,
    attacker: f[0]?.id || '', defender: f[1]?.id || f[0]?.id || '', winner: 'attacker', transfer: true, notes: '',
  };
  S.tab = 'battles';
  renderPanel();
  $('#battle-form input[name="title"]')?.focus();
}

/* ---------- auth / edit mode ---------- */
async function enterEdit() {
  if (!token) return loginDialog();
  if (!me) {
    try {
      me = await gh.checkAccess(token, repo);
    } catch (e) {
      if (e.status === 401) { token = null; store.set('warmaps.token', null); toast('Your saved token no longer works. Log in again.'); return loginDialog(); }
      toast(`Could not reach GitHub: ${e.message}`); return;
    }
    if (!me.canPush) { toast(`${me.login} has no write access to ${repo.owner}/${repo.repo}. Ask the owner to add you as a collaborator.`); me = null; return; }
    if (!S.dirty) { try { await loadFromApi(); } catch { /* keep current copy */ } }
  }
  S.edit = true;
  S.tool = 'select';
  render();
  toast(`Editing as ${me.login}. Changes are local until you press Save.`);
}
function exitEdit() {
  S.edit = false; S.laneStart = null; S.battleDraft = null;
  render();
  if (S.dirty) toast('You have unsaved changes. Press Edit, then Save, to publish them.');
}

function loginDialog() {
  const dlg = $('#dlg');
  const newTokenUrl = 'https://github.com/settings/personal-access-tokens/new';
  dlg.innerHTML = `<form method="dialog" id="login-form">
    <h2>Log in to edit</h2>
    <p class="muted">Anyone with the link can view. Only people with write access to <strong>${esc(repo.owner)}/${esc(repo.repo)}</strong> on GitHub can save changes.</p>
    <details open><summary>How to get a token (once)</summary>
      <p><strong>Repo owner:</strong> create a <a href="${newTokenUrl}" target="_blank" rel="noopener">fine-grained token</a>. Repository access: <em>Only select repositories → ${esc(repo.repo)}</em>. Permissions: <em>Contents → Read and write</em>.</p>
      <p><strong>Invited collaborators:</strong> fine-grained tokens can't reach someone else's personal repo, so create a <a href="https://github.com/settings/tokens/new?scopes=public_repo&description=warmaps" target="_blank" rel="noopener">classic token</a> with only the <em>public_repo</em> scope.</p>
    </details>
    <label class="field"><span>GitHub token</span><input name="token" type="password" autocomplete="off" required placeholder="github_pat_… or ghp_…"></label>
    <p class="muted small">The token is stored only in this browser. Use Menu → Log out on shared computers.</p>
    <div class="row"><button value="ok" class="primary">Log in</button><button value="cancel" formnovalidate>Cancel</button></div>
  </form>`;
  dlg.showModal();
  dlg.onclose = async () => {
    if (dlg.returnValue !== 'ok') return;
    const t = new FormData($('#login-form')).get('token').trim();
    if (!t) return;
    token = t; me = null;
    store.set('warmaps.token', t);
    await enterEdit();
  };
}

function menuDialog() {
  const dlg = $('#dlg');
  dlg.innerHTML = `<form method="dialog">
    <h2>Menu</h2>
    <div class="col">
      <button value="export">Export campaign.json</button>
      ${S.edit ? '<button value="import">Import campaign.json…</button>' : ''}
      ${token ? '<button value="logout">Log out</button>' : '<button value="login">Log in to edit</button>'}
      <a class="button" href="https://github.com/${esc(repo.owner)}/${esc(repo.repo)}" target="_blank" rel="noopener">Open repo on GitHub</a>
      <button value="cancel">Close</button>
    </div>
    <p class="muted small">Data: ${esc(repo.owner)}/${esc(repo.repo)}/${esc(repo.dataPath)}${me ? ` · signed in as ${esc(me.login)}` : ''}</p>
  </form>`;
  dlg.showModal();
  dlg.onclose = () => {
    const v = dlg.returnValue;
    if (v === 'export') exportJson();
    if (v === 'import') $('#import-file').click();
    if (v === 'login') loginDialog();
    if (v === 'logout') { token = null; me = null; store.set('warmaps.token', null); if (S.edit) exitEdit(); renderTop(); toast('Logged out.'); }
  };
}

function conflictDialog() {
  const dlg = $('#dlg');
  dlg.innerHTML = `<form method="dialog">
    <h2>Someone else saved first</h2>
    <p>The campaign on GitHub changed since you started editing.</p>
    <div class="col">
      <button value="export">Export my version (safe)</button>
      <button value="overwrite" class="danger">Overwrite with my version</button>
      <button value="reload">Discard mine and load theirs</button>
      <button value="cancel">Cancel</button>
    </div>
  </form>`;
  dlg.showModal();
  dlg.onclose = async () => {
    const v = dlg.returnValue;
    if (v === 'export') exportJson();
    if (v === 'overwrite') save(true);
    if (v === 'reload') { await loadFromApi(); S.undo = []; S.redo = []; S.changes = []; setDirty(false); S.sel = null; if (S.systemId && !curSys()) S.level = 'sector'; render(); fit(); }
  };
}

let toastTimer;
function toast(msg) {
  const t = $('#toast');
  t.textContent = msg;
  t.classList.add('show');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => t.classList.remove('show'), 4500);
}

/* ---------- events ---------- */
let drag = null, rafPending = false;

svg.addEventListener('pointerdown', e => {
  if (e.button !== 0) return;
  const t = e.target.closest('[data-kind]');
  drag = { sx: e.clientX, sy: e.clientY, vb0: { ...S.vb }, target: t, moved: false, snap: false };
  drag.mode = S.edit && S.tool === 'select' && t && ['system', 'pin', 'planet'].includes(t.dataset.kind) ? 'move' : 'pan';
  svg.setPointerCapture(e.pointerId);
});

svg.addEventListener('pointermove', e => {
  if (!drag) return;
  const dx = e.clientX - drag.sx, dy = e.clientY - drag.sy;
  if (!drag.moved && Math.hypot(dx, dy) < 4) return;
  drag.moved = true;
  if (drag.mode === 'pan') {
    const r = svg.getBoundingClientRect();
    const k = Math.max(drag.vb0.w / r.width, drag.vb0.h / r.height);
    S.vb = { ...drag.vb0, x: drag.vb0.x - dx * k, y: drag.vb0.y - dy * k };
    applyVB();
    svg.classList.add('panning');
    return;
  }
  const pt = toSvg(e);
  if (!drag.snap) { snapshot(); drag.snap = true; }
  const { kind, id } = drag.target.dataset;
  if (kind === 'system') { const s = sys(id); s.x = Math.round(pt.x); s.y = Math.round(pt.y); }
  if (kind === 'pin') { const p = D().pins.find(x => x.id === id); p.x = Math.round(pt.x); p.y = Math.round(pt.y); }
  if (kind === 'planet') {
    const p = curSys().planets.find(x => x.id === id);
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

svg.addEventListener('pointerup', e => {
  if (!drag) return;
  const d = drag;
  drag = null;
  svg.classList.remove('panning');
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
});
svg.addEventListener('pointercancel', () => { drag = null; svg.classList.remove('panning'); });

let lastClick = { id: null, time: 0 };
function handleClick(t, pt) {
  const kind = t?.dataset.kind, id = t?.dataset.id;
  // Double-click detection (the map re-renders between clicks, so native dblclick is unreliable)
  const now = performance.now();
  const dbl = kind === 'system' && lastClick.id === id && now - lastClick.time < 450;
  lastClick = { id: kind === 'system' ? id : null, time: now };
  if (dbl && S.level === 'sector' && (!S.edit || S.tool === 'select')) return goSystem(id);
  if (S.edit) {
    switch (S.tool) {
      case 'system': if (!t && S.level === 'sector') return addSystem(pt); break;
      case 'planet': if (!t && S.level === 'system') return addPlanet(pt); break;
      case 'pin': if (!t || kind === 'lane') return addPin(pt); break;
      case 'delete': if (t) return deleteItem(kind, id); return;
      case 'lane':
        if (kind !== 'system') { S.laneStart = null; renderMap(); renderToolbar(); return; }
        if (!S.laneStart) { S.laneStart = id; renderMap(); renderToolbar(); return; }
        if (S.laneStart !== id) toggleLane(S.laneStart, id);
        S.laneStart = null; renderMap(); renderToolbar();
        return;
    }
  }
  if (!t) return select(null);
  select({ kind, id, sys: S.systemId });
}

svg.addEventListener('wheel', e => {
  e.preventDefault();
  const pt = toSvg(e);
  zoom(e.deltaY > 0 ? 1.15 : 1 / 1.15, pt.x, pt.y);
}, { passive: false });

$('#zoomctl').addEventListener('click', e => {
  const z = e.target.closest('button')?.dataset.zoom;
  if (z === 'in') zoom(1 / 1.3);
  if (z === 'out') zoom(1.3);
  if (z === 'fit') fit();
});

$('#toolbar').addEventListener('click', e => {
  const b = e.target.closest('button');
  if (!b) return;
  if (b.dataset.tool) { S.tool = b.dataset.tool; S.laneStart = null; renderToolbar(); renderMap(); }
  if (b.dataset.act === 'undo') undo();
  if (b.dataset.act === 'redo') redo();
});
$('#palette').addEventListener('click', e => {
  const b = e.target.closest('[data-pinicon]');
  if (b) { S.pinIcon = b.dataset.pinicon; renderToolbar(); }
});
$('#palette').addEventListener('change', e => {
  if (e.target.id === 'pin-faction') S.pinFaction = e.target.value;
});

$('#crumbs').addEventListener('click', e => { if (e.target.closest('[data-go="sector"]')) goSector(); });
$('#btn-edit').addEventListener('click', () => (S.edit ? exitEdit() : enterEdit()));
$('#btn-save').addEventListener('click', () => save());
$('#btn-menu').addEventListener('click', menuDialog);
document.querySelector('.tabs').addEventListener('click', e => {
  const b = e.target.closest('[data-tab]');
  if (b) { S.tab = b.dataset.tab; renderPanel(); }
});

$('#import-file').addEventListener('change', async e => {
  const f = e.target.files[0];
  e.target.value = '';
  if (!f) return;
  try {
    const data = normalize(JSON.parse(await f.text()));
    mutate('Import campaign file', () => { S.data = data; });
    S.level = 'sector'; S.systemId = null; S.sel = null;
    render(); fit();
    toast('Imported. Press Save to publish it.');
  } catch { toast('That file is not valid campaign JSON.'); }
});

const panel = $('#panel');
panel.addEventListener('change', e => {
  const el = e.target;
  if (el.id === 'bfilter') { S.battleFilter = el.checked; renderPanel(); return; }
  if (el.form?.id === 'battle-form' && (el.name === 'system' || el.name === 'planet')) {
    const f = new FormData(el.form);
    Object.assign(S.battleDraft, Object.fromEntries(f.entries()), { transfer: f.get('transfer') === 'on' });
    if (el.name === 'system') S.battleDraft.planet = '';
    renderPanel();
    return;
  }
  if (!el.dataset.bind) return;
  const t = el.dataset.target, key = el.dataset.bind;
  const val = el.dataset.type === 'number' ? Number(el.value) : el.value;
  const structural = key === 'controller' || key === 'color';
  mutate(`Edit ${objName(t)}`, d => { const o = targetObj(d, t); if (o) o[key] = val; }, { panel: structural });
});
panel.addEventListener('input', e => {
  const el = e.target;
  if (el.type === 'range' || el.type === 'color') {
    const o = targetObj(D(), el.dataset.target);
    if (o) { o[el.dataset.bind] = el.dataset.type === 'number' ? Number(el.value) : el.value; renderMap(); }
  }
});
panel.addEventListener('submit', e => {
  if (e.target.id === 'battle-form') { e.preventDefault(); saveBattle(e.target); }
});
panel.addEventListener('click', e => {
  const a = e.target.closest('[data-goto]');
  if (a) {
    e.preventDefault();
    const sid = a.dataset.goto, pid = a.dataset.planet;
    if (S.level !== 'system' || S.systemId !== sid) goSystem(sid);
    if (pid) select({ kind: 'planet', id: pid, sys: sid });
    return;
  }
  const b = e.target.closest('button');
  if (!b) return;
  if (b.dataset.del) deleteItem(b.dataset.del, b.dataset.id);
  else if (b.dataset.newbattle !== undefined) newBattle(b.dataset.newbattle, b.dataset.planet || '');
  else if (b.dataset.battleCancel !== undefined) { S.battleDraft = null; renderPanel(); }
  else if (b.dataset.battleEdit) {
    const bt = D().battles.find(x => x.id === b.dataset.battleEdit);
    S.battleDraft = { ...bt, transfer: false };
    S.tab = 'battles'; renderPanel();
  } else if (b.dataset.battleDel) {
    if (confirm('Delete this battle?')) mutate('Delete battle', d => { d.battles = d.battles.filter(x => x.id !== b.dataset.battleDel); });
  } else if (b.dataset.addfaction !== undefined) {
    const palette = ['#3ee88b', '#e8b84a', '#d9503e', '#5aa0ff', '#b26bff', '#ff7ac6', '#40d4d4'];
    const id = uid('fac');
    mutate('Add faction', d => d.factions.push({ id, name: `Faction ${d.factions.length + 1}`, color: palette[d.factions.length % palette.length] }));
  }
});

document.addEventListener('keydown', e => {
  const typing = /^(INPUT|TEXTAREA|SELECT)$/.test(document.activeElement?.tagName);
  if (!S.edit || typing || $('#dlg').open) return;
  const k = e.key.toLowerCase();
  if ((e.ctrlKey || e.metaKey) && k === 'z') { e.preventDefault(); e.shiftKey ? redo() : undo(); return; }
  if ((e.ctrlKey || e.metaKey) && k === 'y') { e.preventDefault(); redo(); return; }
  if ((e.ctrlKey || e.metaKey) && k === 's') { e.preventDefault(); if (S.dirty) save(); return; }
  if (k === 'escape') { S.laneStart = null; S.tool = 'select'; select(null); renderToolbar(); return; }
  if ((k === 'delete' || k === 'backspace') && S.sel) { deleteItem(S.sel.kind, S.sel.id); return; }
  const tool = TOOLS.find(t => t.key === k && t.levels.includes(S.level));
  if (tool && !e.ctrlKey && !e.metaKey) { S.tool = tool.id; S.laneStart = null; renderToolbar(); renderMap(); }
});

window.addEventListener('beforeunload', e => { if (S.dirty) { e.preventDefault(); e.returnValue = ''; } });
window.addEventListener('resize', applyVB);

/* ---------- start ---------- */
(async function init() {
  await load();
  const hash = decodeURIComponent(location.hash.slice(1));
  if (hash && sys(hash)) { S.level = 'system'; S.systemId = hash; }
  render();
  fit();
})();
