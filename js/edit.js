// Changing the campaign: the edit tools, undo and redo, painting ground, battles and factions.
import { raceById } from './races.js';
import { hexAt, brushHexes, neighbours } from './planetgen.js';
import { HAZARDS, DEFAULT_RADIUS } from './hazards.js';
import { $, clamp, today, uid } from './util.js';
import { cleanEra, nextEra } from './era.js';
import { battlePoints, claimable, fighters, laneId, planetScope, ROMAN, STAR_COLORS, winnerOf } from './rules.js';
import { addLog, curPlanet, curSys, D, faction, fName, isDirtyNow, isRaider, me, otherFaction, planetEntry, planetIn, S, settleView, snapshot, sys, touchData } from './state.js';
import { planetMap, syncOwnership } from './data.js';
import { toast } from './ui.js';
import { fit, setSheet } from './view.js';
import { renderMap } from './render-map.js';
import { renderToolbar, renderTop, setDirty } from './render-bars.js';
import { renderPanel } from './render-panel.js';
import { render } from './render.js';
import { followSel, goPlanet, goSector, pickSel } from './nav.js';

// A snapshot taken for an action that ended up changing nothing: drop it and give Redo back.
export function dropSnapshot() {
  S.undo.pop(); S.undoChanges?.pop();
  if (S.redoKept) { S.redo = S.redoKept.redo; S.redoChanges = S.redoKept.redoChanges; }
  S.redoKept = null;
  renderToolbar();
}

// Every edit to the campaign goes through here: it records an undo step, runs the change, settles
// who owns what, and redraws. Pass panel: false to keep the side panel (and a field being typed in) as it is,
// or redraw: false when the caller redraws the whole screen itself straight after.
// "select" picks the newly added item in the same redraw and puts the cursor in its name field.
export function mutate(label, fn, { panel = true, redraw = true, pre, select: selObj } = {}) {
  snapshot(pre);
  fn(D());
  touchData();
  syncOwnership(D(), true);
  S.changes.push(label);
  settleView();
  setDirty(true);
  if (!redraw) return;
  if (selObj) pickSel(selObj);
  renderTop(); renderMap(); renderToolbar();
  if (panel) renderPanel();
  if (selObj) followSel(selObj, true);
}

// Undo and redo swap the whole campaign for the copy saved before (or after) the change.
export function undo() {
  if (!S.undo.length) return;
  S.redo.push(JSON.stringify(D())); (S.redoChanges ||= []).push(S.changes.slice());
  S.data = JSON.parse(S.undo.pop()); S.changes = S.undoChanges?.pop() || [];
  afterHistory();
}

export function redo() {
  if (!S.redo.length) return;
  S.undo.push(JSON.stringify(D())); (S.undoChanges ||= []).push(S.changes.slice());
  S.data = JSON.parse(S.redo.pop()); S.changes = S.redoChanges?.pop() || [];
  afterHistory();
}

// After undo or redo: step out of anything that vanished and redraw.
function afterHistory() {
  S.laneStart = null; S.liveSnap = null; // a half-drawn lane may start at something undo just removed
  const fit_ = settleView();
  if (fit_) history.replaceState(null, '', location.pathname + location.search + (S.level === 'system' ? `#${encodeURIComponent(S.systemId)}` : ''));
  const dirty = isDirtyNow();
  if (!dirty) S.changes = [];
  setDirty(dirty);
  render();
  if (fit_) fit();
}

// The object a panel field edits, from its data-target ("meta", "system:id", "planet:sys:id", "pin:id", "faction:id").
export function targetObj(d, t) {
  const [kind, a, b] = t.split(':');
  if (kind === 'meta') return d.meta;
  if (kind === 'system') return d.systems.find(s => s.id === a);
  if (kind === 'planet') return d.systems.find(s => s.id === a)?.planets.find(p => p.id === b);
  if (kind === 'pin') return d.pins.find(p => p.id === a);
  if (kind === 'faction') return d.factions.find(f => f.id === a);
  if (kind === 'battle') return d.battles.find(b => b.id === a);
  if (kind === 'ended') return d.meta.ended;
  if (kind === 'start') return d.meta.start;
  return null;
}

// Its name, for the unsaved-changes list.
export function objName(t) {
  const o = targetObj(D(), t);
  return o?.name || o?.label || o?.title || t.split(':')[0];
}

// The edit tools: each adds or removes something at a map point, as one undoable change.
export function addSystem(pt) {
  const id = uid('sys');
  const n = D().systems.length + 1;
  mutate('Add system', d => d.systems.push({ id, name: `New system ${n}`, x: Math.round(pt.x), y: Math.round(pt.y), star: STAR_COLORS[n % STAR_COLORS.length], controller: '', notes: '', planets: [] }),
    { select: { kind: 'system', id } });
}

export function addPlanet(pt) {
  const sid = S.systemId;
  const r = Math.hypot(pt.x, pt.y);
  const orbit = clamp(Math.round((r - 70) / 70), 1, 12);
  const angle = Math.round(Math.atan2(pt.y, pt.x) * 180 / Math.PI);
  const id = uid('pl');
  mutate(`Add planet to ${curSys().name}`, d => {
    const s = d.systems.find(x => x.id === sid);
    // A new planet starts with the system's owner, so a system claimed before it had planets stays claimed.
    s.planets.push({ id, name: `${s.name} ${ROMAN[s.planets.length] || s.planets.length + 1}`, type: 'temperate', orbit, angle, size: 14, controller: s.controller || '', notes: '' });
  }, { select: { kind: 'planet', id, sys: sid } });
}

export function addPin(pt) {
  const id = uid('pin');
  const scope = S.level === 'sector' ? 'sector' : S.level === 'planet' ? planetScope(S.planetId) : S.systemId;
  const extra = S.pinIcon === 'hazard' ? { hazard: S.pinHazard, radius: DEFAULT_RADIUS[scope === 'sector' ? 'sector' : 'system'], label: HAZARDS[S.pinHazard].label } : { label: '' };
  mutate(S.pinIcon === 'hazard' ? `Add ${HAZARDS[S.pinHazard].label.toLowerCase()}` : 'Place pin', d => d.pins.push({ id, scope, x: Math.round(pt.x), y: Math.round(pt.y), icon: S.pinIcon, faction: faction(S.pinFaction) ? S.pinFaction : '', notes: '', ...extra }),
    { select: { kind: 'pin', id } });
}

// Returns true when a lane was added (the screen has then been redrawn).
export function addLane(a, b) {
  if (a === b || !sys(a) || !sys(b)) return false;
  const has = D().lanes.some(l => (l[0] === a && l[1] === b) || (l[0] === b && l[1] === a));
  if (has) { toast('Those systems are already connected. Use Delete to remove a lane.'); return false; }
  mutate('Add warp lane', d => d.lanes.push([a, b]));
  return true;
}

// Delete a system (with its planets, lanes and pins), planet, pin, lane or faction.
export function deleteItem(kind, id) {
  if (kind === 'system') {
    const s = sys(id), inside = S.systemId === id;
    if (s.planets.length && !confirm(`Delete ${s.name} and its ${s.planets.length} planet(s)?`)) return;
    mutate(`Delete system ${s.name}`, d => {
      addLog(d, `System ${s.name} deleted`);
      const gone = new Set((d.systems.find(x => x.id === id)?.planets || []).map(p => planetScope(p.id))); // before the system goes
      d.systems = d.systems.filter(x => x.id !== id);
      d.lanes = d.lanes.filter(l => l[0] !== id && l[1] !== id);
      d.pins = d.pins.filter(p => p.scope !== id && !gone.has(p.scope));
      d.battles.forEach(b => { if (b.system === id) { b.system = ''; b.planet = ''; } });
    }, { redraw: !inside });
    if (inside) goSector(); // deleted from inside its own map: back out to the sector
  } else if (kind === 'planet') {
    const owner = planetEntry(id).s;
    mutate('Delete planet', d => {
      const ss = d.systems.find(x => x.id === owner.id);
      ss.planets = ss.planets.filter(p => p.id !== id);
      d.pins = d.pins.filter(p => p.scope !== planetScope(id));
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
      addLog(d, `Faction ${f.name} removed`);
      d.factions = d.factions.filter(x => x.id !== id);
      d.gone = { ...(d.gone || {}), [id]: f.name };
      d.systems.forEach(s => {
        if (s.controller === id) s.controller = '';
        s.planets.forEach(p => {
          if (p.controller === id) p.controller = '';
          for (const [k, v] of Object.entries(p.territory || {})) if (v === id) delete p.territory[k];
        });
      });
      d.pins.forEach(p => { if (p.faction === id) p.faction = ''; });
    });
  }
}

// Territory brush: paint (or erase) the hexes under the pointer; the map redraws once per frame at most.
let paintRaf = 0;

export function paintAt(pt) {
  const p = curPlanet();
  if (!p) return false;
  const n = planetMap(p).n;
  const hx = hexAt(pt.x, pt.y, n);
  if (!hx) return false;
  p.territory ||= {};
  let changed = false;
  let cells;
  if (S.brush === 'fill') {
    // Flood fill: connected hexes with the same terrain and the same current owner (max 600).
    const map = planetMap(p), terr = p.territory;
    const at = (q, r) => map.tiles[r * n + q];
    const t0 = at(hx.q, hx.r).terrain, o0 = terr[`${hx.q},${hx.r}`] || '';
    const seen = new Set([`${hx.q},${hx.r}`]), queue = [[hx.q, hx.r]];
    cells = [];
    while (queue.length && cells.length < 600) {
      const [q, r] = queue.shift();
      cells.push([q, r]);
      for (const [a, c] of neighbours(q, r, n)) {
        const k = `${a},${c}`;
        if (!seen.has(k) && at(a, c).terrain === t0 && (terr[k] || '') === o0) { seen.add(k); queue.push([a, c]); }
      }
    }
  } else cells = brushHexes(hx.q, hx.r, n, S.brush);
  const tiles = planetMap(p).tiles;
  for (const [q, r] of cells) {
    const key = `${q},${r}`;
    // A city or hive changing hands is remembered (who lost it), so its old supply lines show as severed.
    if (S.paintFaction && ['command', 'city', 'hive'].includes(tiles[r * n + q]?.feature)) {
      const before = p.territory[key] || (key in p.territory ? '' : p.controller || '');
      p.fallen ||= {};
      if (p.fallen[key] === S.paintFaction) delete p.fallen[key];
      else if (before && before !== S.paintFaction) p.fallen[key] = before;
      if (!Object.keys(p.fallen).length) delete p.fallen;
    }
    if (S.paintFaction) { if (p.territory[key] !== S.paintFaction) { p.territory[key] = S.paintFaction; changed = true; } }
    else if (key in p.territory) { delete p.territory[key]; changed = true; }
  }
  if (changed && !paintRaf) paintRaf = requestAnimationFrame(() => { paintRaf = 0; renderMap(true); });
  return changed;
}

// Copy what is in the battle form into the draft.
export function readBattleForm(form) {
  const f = new FormData(form);
  Object.assign(S.battleDraft, {
    title: f.get('title') || '', date: f.get('date') || '',
    system: f.get('system') || '', planet: f.get('planet') || '',
    attacker: f.get('attacker') || '', defender: f.get('defender') || '', third: f.get('third') || '', winner: f.get('winner') || '',
    points: clamp(Number(f.get('points')) || 1000, 100, 5000), era: String(f.get('era') || '').trim(), transfer: f.get('ground') !== 'keep', paintAfter: f.get('paintAfter') === 'on', players: f.get('players') || '', notes: f.get('notes') || '', lore: String(f.get('lore') || '').trim(),
  });
}

// Record the battle (or save its edits): checks, who takes the ground, a change-log line.
export function saveBattle(form) {
  readBattleForm(form);
  const b = S.battleDraft;
  if (!b.title.trim()) { toast('Give the battle a title.'); return; }
  if (b.winner === 'third' && !b.third) b.winner = '';
  if (!b.winner) { toast('Choose the result first.'); return; }
  if (b.attacker === b.defender) { toast('Attacker and defender must be different factions.'); return; }
  if (b.third && (b.third === b.attacker || b.third === b.defender)) { toast('The third army must be a different faction from the attacker and defender.'); return; }
  if (b.era && !cleanEra(b.era)) { toast('The Imperial date should look like 523.021.M42 (year fraction, year, millennium), or leave it empty.'); return; }
  // A removed faction may stay on a battle it already fought, but can't be picked for anything new.
  const old = b._new ? null : D().battles.find(x => x.id === b.id);
  const allowed = f => faction(f) || (old && f && fighters(old).includes(f));
  if (!fighters(b).every(allowed)) { toast('One of these factions was removed. Pick factions that are still in the campaign.'); return; }
  const rec = {
    id: b.id || uid('bt'), title: b.title.trim(), date: b.date,
    system: b.system, planet: b.planet, attacker: b.attacker, defender: b.defender, winner: b.winner,
    players: b.players.trim(), notes: b.notes, recordedBy: b.recordedBy || me?.login || '',
  };
  if (b.third) rec.third = b.third;
  rec.points = battlePoints(b);
  if (cleanEra(b.era)) rec.era = cleanEra(b.era);
  // Keep the original "what changed hands" only if the result and place are unchanged.
  if (old?.change && rec.winner !== 'draw' && old.system === rec.system && old.planet === rec.planet && winnerOf(old) === winnerOf(rec)) rec.change = old.change;
  if (old?.date && !rec.date) rec.date = old.date;
  // Whether the battle shows on the timeline is set on the timeline, not in this form: keep it.
  if (old?.timeline) rec.timeline = old.timeline;
  if (b.lore) rec.lore = b.lore;
  if (!b._new) { rec.editedBy = me?.login || ''; rec.recordedBy = old?.recordedBy || ''; }
  const paintAfter = b.paintAfter && rec.planet && rec.winner !== 'draw';
  S.battleDraft = null; // the form closes as the battle is recorded
  mutate(`${b._new ? 'Record' : 'Edit'} battle: ${rec.title}`, d => {
    if (b.transfer && rec.winner !== 'draw') {
      const s = d.systems.find(x => x.id === rec.system);
      // Same rule as the preview (controlTarget): ocean and gas worlds can't be taken, and a system
      // changes hands by itself only when it has no claimable planets.
      const bp = rec.planet ? s?.planets.find(p => p.id === rec.planet) : null;
      const target = rec.planet ? (bp && claimable(bp) ? bp : null) : (s && !s.planets.some(claimable) ? s : null);
      const to = rec[rec.winner];
      if (target && (target.controller || '') !== to) {
        rec.change = { kind: rec.planet ? 'planet' : 'system', id: target.id, name: target.name, from: target.controller || '', to };
        target.controller = to;
      }
    }
    if (!rec.change) rec.noChange = true; else delete rec.noChange;
    const i = d.battles.findIndex(x => x.id === rec.id);
    if (i >= 0) {
      const o = d.battles[i], res = x => (x.winner === 'draw' ? 'draw' : `${fName(x[x.winner])} won`);
      if (res(o) !== res(rec)) addLog(d, `Battle "${rec.title}" edited: result changed from ${res(o)} to ${res(rec)}${o.change && !rec.change ? `. ${o.change.name} kept its current owner` : ''}`);
      else addLog(d, `Battle "${rec.title}" edited`);
      d.battles[i] = rec;
    } else d.battles.push(rec);
  });
  if (paintAfter) {
    // Straight to the planet map with the Territory tool ready in the winner's colour.
    S.tool = 'paint'; S.paintFaction = rec[rec.winner]; S.brush = 'fill'; S.tab = 'info';
    goPlanet(rec.system, rec.planet);
    toast(`Now paint the ground ${fName(rec[rec.winner])} took: click an area to fill it, or switch to a brush. Then Save.`);
    return;
  }
  toast(rec.change && b.transfer ? `${rec.change.name} is now ${fName(rec.change.to)}. Press Save to publish.` : 'Battle saved. Press Save to publish.');
}

// In a system with a single planet to fight over, a battle is taken to be on it. The GM can still pick "In space".
export function onlyPlanet(sysId) {
  const ps = sys(sysId)?.planets || [];
  return ps.length === 1 && claimable(ps[0]) ? ps[0].id : '';
}

// Open a blank battle form, filled in from where you are.
export function newBattle(sysId = '', planetId = '') {
  const system = sysId || S.systemId || (S.sel?.kind === 'system' ? S.sel.id : '');
  const s = sys(system);
  planetId ||= (S.level === 'planet' && system === S.systemId && S.planetId) || onlyPlanet(system);
  const p = planetId ? planetIn(system, planetId) : null;
  const defender = (p ? p.controller : s?.controller) || '';
  const attacker = otherFaction(defender);
  S.battleDraft = {
    _new: true, title: '', date: today(), system, planet: planetId,
    attacker, defender: defender || otherFaction(attacker),
    winner: '', transfer: !isRaider(attacker), players: '', notes: '', era: nextEra(D()),
  };
  S.tab = 'battles';
  setSheet('full');
  renderPanel();
  $('#battle-form input[name="title"]')?.focus();
}

// Add a faction from the race list (or a custom one), with an id no battle or removed faction uses.
export function addFaction(raceId) {
  const palette = ['#3ee88b', '#e8b84a', '#d9503e', '#5aa0ff', '#b26bff', '#ff7ac6', '#40d4d4'];
  const race = raceById(raceId);
  const used = id => faction(id) || D().gone?.[id] || D().battles.some(b => fighters(b).includes(id));
  let id = race && !used(race.id) ? race.id : '';
  for (let n = 2; race && !id; n++) if (!used(`${race.id}-${n}`)) id = `${race.id}-${n}`;
  id ||= uid('fac');
  mutate(`Add faction ${race?.name || 'custom'}`, d => d.factions.push({
    id, name: race?.name || `Faction ${d.factions.length + 1}`, color: race?.color || palette[d.factions.length % palette.length], race: race?.id || '',
  }));
}
