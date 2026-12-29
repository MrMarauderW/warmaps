// Draws the side panel: campaign overview, system, planet, pin and lane details, battles and factions.
import { ICONS, PIN_ICONS, icon } from './icons.js';
import { RACES, emblem } from './races.js';
import { MAP_SIZES, TERRAIN, FEATURES, SEATS, summary } from './planetgen.js';
import { HAZARDS, DEFAULT_RADIUS, hazardType } from './hazards.js';
import { $, esc } from './util.js';
import { battlePoints, battleSize, claimable, fighters, hasGround, listOf, losersOf, mapSizeOf, PLANET_TYPES, planetScope } from './rules.js';
import { battlesAt, curPlanet, curSys, D, faction, fColor, fName, pinPlace, planetIn, resolveSel, S, STORY_VIEW, sys } from './state.js';
import { holders, isContested, planetMap, stats } from './data.js';
import { area, chip, factionOptions, factionOpts, field, hazardOptions, inp, logDate, logItems, notes, pinIcon, sel, where } from './ui.js';
import { panelStory } from './render-story.js';
import { holdAnim, resumeAnim } from './view.js';
import { battleShown, markLongCards, panelTimeline } from './render-timeline.js';
import { startWarp, stopWarp } from './warp.js';

// One battle in a list: result, who fought, what changed hands, where and when.
function battleCard(b) {
  const s = sys(b.system);
  const result = !b.winner ? '<span class="res draw">No result</span>'
    : b.winner === 'draw' ? '<span class="res draw">Draw</span>'
      : `<span class="res" style="--c:${esc(fColor(b[b.winner]))}">${esc(fName(b[b.winner]))} victory</span>`;
  const change = b.change ? `<div class="change">${esc(b.change.name)}: ${chip(b.change.from)} → ${chip(b.change.to)}</div>` : '';
  return `<article class="battle">
    <header><h4>${S.fresh.has(b.id) ? '<span class="new" title="Recorded since your last visit">New</span>' : ''}${esc(b.title || 'Untitled battle')}</h4>${result}</header>
    <div class="vs">${fighters(b).map(f => chip(f)).join('<span>vs</span>')}</div>
    ${change}
    <div class="meta">${b.era ? `<span class="era" title="Imperial date">${esc(b.era)}</span> · ` : ''}${b.points || b.size ? `${battleSize(battlePoints(b)).label} (${battlePoints(b)} pts) · ` : ''}${b.date ? `${esc(b.date)} · ` : ''}${s ? `<a href="#" data-goto="${esc(b.system)}" data-planet="${esc(b.planet || '')}">${where(b.system, b.planet)}</a>` : where(b.system, b.planet)}${b.players ? ` · ${esc(b.players)}` : ''}${b.recordedBy ? ` · recorded by ${esc(b.recordedBy)}` : ''}${b.editedBy ? ` · edited by ${esc(b.editedBy)}` : ''}${battleShown(b) ? ` · <a href="#" data-timeline-open="${esc(b.id)}" title="Open the timeline at this battle">On the timeline</a>` : ''}</div>
    ${notes(b.notes)}
    ${S.edit ? `<div class="row"><button data-battle-edit="${esc(b.id)}" title="Change this battle's details">Edit</button><button class="danger" data-battle-del="${esc(b.id)}" title="Remove this battle from the log (owners stay as they are)">Delete</button></div>` : ''}
  </article>`;
}

// The three most recent battles, for the campaign overview.
function latestCard() {
  if (!D().battles.length) return '';
  // Most recent battles first: by date, then by the order they were recorded.
  const recent = D().battles.map((b, i) => ({ b, i }))
    .sort((x, y) => String(y.b.date || '').localeCompare(String(x.b.date || '')) || y.i - x.i)
    .slice(0, 3).map(x => x.b);
  const lines = recent.map(b => {
    const res = !b.winner ? 'no result yet' : b.winner === 'draw' ? `${esc(listOf(fighters(b).map(fName)))} drew`
      : `<strong style="color:${esc(fColor(b[b.winner]))}">${esc(fName(b[b.winner]))}</strong> beat ${esc(listOf(losersOf(b).map(fName)))}`;
    const ch = b.change ? ` <span class="muted">· ${esc(b.change.name)} now ${esc(fName(b.change.to))}</span>` : (b.noChange && b.winner ? ' <span class="muted">· nothing changed hands</span>' : '');
    return `<li>${S.fresh.has(b.id) ? '<span class="new" title="Recorded since your last visit">New</span> ' : ''}<a href="#" data-goto="${esc(b.system)}" data-planet="${esc(b.planet || '')}">${where(b.system, b.planet)}</a>: ${res}${ch}</li>`;
  }).join('');
  return `<section class="card summary"><h3>Latest battles</h3><ul>${lines}</ul></section>`;
}

// A timeline entry's story text. Empty shows the line the site writes.
const timelineText = (t, key, val, what) => field('Timeline text <span class="muted">(shown on the timeline)</span>', `<textarea data-target="${t}" data-bind="${key}" rows="3" placeholder="Leave empty and a line is written for you" title="A line or two of story for ${what} on the timeline">${esc(val || '')}</textarea>`);
const eraField = (t, val) => field('Imperial date', inp(t, 'era', val || '', 'placeholder="e.g. 523.021.M42" title="Year fraction, year, millennium"'));

// The campaign's own two timeline entries: its start and, once the GM has ended it, its ending.
function timelineEnds(m) {
  const st = m.start || {}, end = m.ended;
  return `<h3>Timeline: start</h3>${field('Title', inp('start', 'title', st.title || '', 'placeholder="The campaign begins"'))}${eraField('start', st.era)}${timelineText('start', 'lore', st.lore, "the campaign's start")}`
    + (end ? `<h3>Timeline: ending</h3>${field('Title', inp('ended', 'title', end.title || '', 'placeholder="The campaign ends"'))}${eraField('ended', end.era)}${timelineText('ended', 'notes', end.notes, "the campaign's ending")}` : '');
}

// Info tab with nothing selected: campaign name, latest battles, territory, scores and recent changes.
function panelOverview() {
  const m = D().meta, st = stats(), rank = D().factions.map(f => ({ f, s: st[f.id] }));
  const total = Math.max(1, D().systems.length);
  let h = '';
  if (S.edit) {
    h += `<h2>Campaign</h2>${field('Name', inp('meta', 'name', m.name))}${field('Subtitle', inp('meta', 'subtitle', m.subtitle))}${timelineEnds(m)}`;
  } else {
    h += `<h2>${esc(m.name)}</h2>${m.subtitle ? `<p class="muted">${esc(m.subtitle)}</p>` : ''}`;
  }
  h += latestCard();
  h += '<h3>Territory</h3><div class="bar">' + rank.map(({ f, s }) => `<span style="flex:${s.systems};background:${esc(f.color)}" title="${esc(f.name)}: ${s.systems}"></span>`).join('')
    + `<span style="flex:${total - rank.reduce((a, x) => a + x.s.systems, 0)};background:var(--track)"></span></div>`;
  h += '<table class="score"><thead><tr><th>Faction</th><th title="Systems">Sys</th><th title="Planets">Pla</th><th title="Wins">W</th><th title="Losses">L</th></tr></thead><tbody>'
    + rank.map(({ f, s }) => `<tr><td>${chip(f.id)}</td><td>${s.systems}</td><td>${s.planets}</td><td>${s.wins}</td><td>${s.losses}</td></tr>`).join('')
    + '</tbody></table>';
  h += changeLogCard(6);
  if (S.level === 'sector' && D().systems.length) h += `<details class="syslist"><summary>All systems (${D().systems.length})</summary><ul class="list">${[...D().systems].sort((x, y) => x.name.localeCompare(y.name)).map(s => `<li><a href="#" data-goto="${esc(s.id)}" data-planet="" aria-label="Open ${esc(s.name)}">${esc(s.name)}</a>${s.controller ? chip(s.controller) : '<span class="muted small">unclaimed</span>'}</li>`).join('')}</ul></details>`;
  if (!D().systems.length && !S.loadFailed) h += `<p class="muted">This campaign has no map yet.${S.edit ? ' Use the System tool to place the first star system.' : ''}</p>`;
  return h;
}

// The latest entries of the change log, with a button to see them all.
function changeLogCard(limit) {
  const log = D().log;
  if (!log.length) return '';
  return `<h3>Recent changes</h3><ul class="changelog">${logItems(log.slice(-limit), logDate)}</ul>${log.length > limit ? `<button class="block" data-fulllog>Show all ${log.length} changes</button>` : ''}`;
}

// "Also here": the pins in a system or on a planet, as links.
function pinLinks(pins) {
  if (!pins.length) return '';
  return `<h3>Also here</h3><ul class="list">${pins.map(p => `<li><a href="#" data-pin="${esc(p.id)}">${pinIcon(p, 15)} ${esc(p.label || ICONS[p.icon]?.label)}</a>${p.faction ? chip(p.faction) : ''}</li>`).join('')}</ul>`;
}

// The battles fought in one place, newest first (only the latest "limit" of them, if given).
function battlesHere(bs, limit = bs.length) {
  return bs.length ? `<h3>Battles here (${bs.length})</h3>${[...bs].reverse().slice(0, limit).map(battleCard).join('')}` : '';
}

// "+ Record battle here" for a planet.
const recordOnPlanet = (s, p) => `<button class="block" data-newbattle="${esc(s.id)}" data-planet="${esc(p.id)}" title="Log a battle fought on this planet">+ Record battle here</button>`;

// "Planets held:" chips for a system, tagged Contested when they differ.
function ownershipLine(s) {
  const held = holders(s), parts = Object.entries(held).map(([f, n]) => chip(f, n));
  if (!parts.length) return '';
  return `<div class="row small">${isContested(s, held) ? '<span class="tag">Contested</span>' : ''}<span class="muted">Planets held:</span> ${parts.join(' ')}</div>`;
}

// A system's details (or its edit form): owner, planets, pins and battles.
function panelSystem(s) {
  const t = `system:${s.id}`;
  let h = '';
  if (S.edit) {
    h += `<h2>Star system</h2>${field('Name', inp(t, 'name', s.name))}${s.planets.some(claimable)
      ? `<div class="field"><span>Held by</span><div class="row">${chip(s.controller)}<span class="muted small">whoever holds all its claimable planets</span></div></div>`
      : field('Controlled by', sel(t, 'controller', factionOptions(s.controller)))}`
      + field('Star colour', `<input type="color" data-target="${t}" data-bind="star" value="${esc(s.star || '#ffd27a')}" title="Colour of the star at the centre">`)
      + field('Notes / lore', area(t, 'notes', s.notes));
  } else {
    h += `<h2>${esc(s.name)}</h2>${faction(s.controller) || !isContested(s) ? `<div class="row">${chip(s.controller)}</div>` : ''}`;
  }
  h += ownershipLine(s);
  if (!S.edit) h += notes(s.notes);
  if (S.level === 'sector') h += `<button class="primary block" data-open="${esc(s.id)}" title="See this system's planets and pins">Open system map ›</button>`;
  h += `<h3>Planets (${s.planets.length})</h3>`;
  h += s.planets.length
    ? '<ul class="list">' + [...s.planets].sort((a, b) => (a.orbit || 0) - (b.orbit || 0)).map(p => `<li><a href="#" data-goto="${esc(s.id)}" data-planet="${esc(p.id)}">${esc(p.name)} <span class="muted small">${esc(p.type || '')}</span></a>${claimable(p) ? chip(p.controller) : '<span class="muted small">unclaimable</span>'}</li>`).join('') + '</ul>'
    : `<p class="muted small">No planets yet.${S.edit ? ' Open the system map and use the Planet tool.' : ''}</p>`;
  h += pinLinks(D().pins.filter(p => p.scope === s.id));
  h += battlesHere(battlesAt(s.id), 4);
  if (S.edit) h += `<button class="block" data-newbattle="${esc(s.id)}" title="Log a battle fought in this system">+ Record battle here</button><button class="danger block" data-del="system" data-id="${esc(s.id)}" title="Remove this system, its planets and its lanes">Delete system</button>`;
  return h;
}

// A planet's details (or its edit form), seen from its system map.
function panelPlanet(s, p) {
  const t = `planet:${s.id}:${p.id}`;
  let h = '';
  if (S.edit) {
    h += `<h2>Planet</h2>${field('Name', inp(t, 'name', p.name))}${claimable(p) ? field('Controlled by', sel(t, 'controller', factionOptions(p.controller))) : '<p class="muted small"><span class="tag">Unclaimable</span> No ground to hold: gas giants and ocean worlds can\'t be owned.</p>'}`
      + field('Type', sel(t, 'type', Object.keys(PLANET_TYPES).map(k => `<option ${k === p.type ? 'selected' : ''}>${k}</option>`).join('')))
      + (p.type === 'gas' ? '' : field('Capital world', sel(t, 'seat', `<option value="">Not a capital</option>${Object.entries(SEATS).map(([k, v]) => `<option value="${k}" ${p.seat === k ? 'selected' : ''}>${esc(v.name)}</option>`).join('')}`)))
      + `<div class="grid2">${field('Orbit', inp(t, 'orbit', p.orbit || 1, 'type="number" min="1" max="12" data-type="number"'))}${field('Size', inp(t, 'size', p.size || 14, 'type="range" min="6" max="34" data-type="number"'))}</div>`
      + field('Notes / lore', area(t, 'notes', p.notes));
  } else {
    h += `<h2>${esc(p.name)}</h2><div class="row">${claimable(p) ? chip(p.controller) : '<span class="tag" title="No ground to hold: nobody can own it">Unclaimable</span>'}<span class="muted">${esc(p.type || '')} world in ${esc(s.name)}</span></div>${notes(p.notes)}`;
  }
  h += hasGround(p) ? `<button class="primary block" data-openplanet="${esc(p.id)}" data-sys="${esc(s.id)}" title="See this planet's surface: terrain, cities, ruins and more">Open planet map ›</button>` : '<p class="muted small">A gas giant: no ground to map or fight over.</p>';
  h += battlesHere(battlesAt(s.id, p.id));
  if (S.edit) h += `${recordOnPlanet(s, p)}<button class="danger block" data-del="planet" data-id="${esc(p.id)}" title="Remove this planet">Delete planet</button>`;
  return h;
}

// A pin's details (or its edit form).
function panelPin(p) {
  const t = `pin:${p.id}`;
  const near = p.scope === 'sector' && D().systems.length ? D().systems.reduce((a, s) => (Math.hypot(s.x - p.x, s.y - p.y) < Math.hypot(a.x - p.x, a.y - p.y) ? s : a)) : null;
  const pl = String(p.scope).startsWith('planet:') ? D().systems.flatMap(x => x.planets.map(q => ({ q, x }))).find(o => o.q.id === p.scope.slice(7)) : null;
  const locName = p.scope === 'sector' ? (near ? `In open space near ${esc(near.name)}` : 'In open space')
    : pl ? `On ${esc(pl.q.name)}, in the ${esc(pl.x.name)} system` : `In the ${esc(sys(p.scope)?.name || '?')} system`;
  const hz = p.icon === 'hazard' ? HAZARDS[hazardType(p)] : null;
  if (!S.edit) return `<h2>${pinIcon(p, 20)} ${esc(p.label || hz?.label || ICONS[p.icon]?.label || 'Pin')}</h2><div class="row">${p.faction ? chip(p.faction) : ''}<span class="muted">${esc(hz ? `${hz.label}: ${hz.tip}` : ICONS[p.icon]?.label || '')} · ${locName}</span></div>${p.timeline && p.era ? `<p class="small"><span class="era">${esc(p.era)}</span> <a href="#" data-timeline-open="${esc(p.id)}">on the timeline</a></p>` : ''}${notes(p.notes) || '<p class="muted small">No notes.</p>'}`;
  return `<h2>Pin</h2><p class="muted small">${locName}</p>${field('Label', inp(t, 'label', p.label))}${field('Faction', sel(t, 'faction', factionOptions(p.faction, 'No faction')))}`
    + field('Icon', sel(t, 'icon', PIN_ICONS.map(n => `<option value="${n}" ${n === p.icon ? 'selected' : ''}>${ICONS[n].label}</option>`).join('')))
    + (hz ? field('Hazard', `<select data-target="${t}" data-bind="hazard" title="What kind of hazard this is">${hazardOptions(hazardType(p))}</select>`)
      + field('Area size', inp(t, 'radius', p.radius || (p.scope === 'sector' ? DEFAULT_RADIUS.sector : DEFAULT_RADIUS.system), 'type="range" min="40" max="420" data-type="number" title="How much of the map the hazard covers"')) : '')
    + field('Notes', area(t, 'notes', p.notes))
    + `<label class="check" title="List this pin in the campaign timeline, between the battles, at its Imperial date"><input type="checkbox" data-target="${t}" data-bind="timeline" data-type="bool" ${p.timeline ? 'checked' : ''}> Show on the timeline</label>`
    + (p.timeline ? eraField(t, p.era) + timelineText(t, 'lore', p.lore, "this pin's card") : '')
    + `<button class="danger block" data-del="pin" data-id="${esc(p.id)}" title="Remove this pin from the map">Delete pin</button>`;
}

// A warp lane: the two systems it joins.
function panelLane(id) {
  const [a, b] = id.split('|');
  return `<h2>Warp lane</h2><p>${esc(sys(a)?.name)} ↔ ${esc(sys(b)?.name)}</p>${S.edit ? `<button class="danger block" data-del="lane" data-id="${esc(id)}">Delete lane</button>` : ''}`;
}

// The side panel on a planet map: the clicked hex, ground held, objectives, terrain and points of interest.
function panelPlanetMap(p) {
  const map = planetMap(p), sm = summary(map), s = curSys();
  const size = mapSizeOf(p);
  let h = `<h2>${esc(p.name)}</h2><div class="row">${claimable(p) ? chip(p.controller) : '<span class="tag">Unclaimable</span>'}<span class="muted">${esc(p.type || '')} world${p.capital ? ' · capital' : ''} · ${MAP_SIZES[size]}×${MAP_SIZES[size]} hexes</span></div>`;
  if (S.sel?.kind === 'hex') {
    const tile = map.tiles[S.sel.r * map.n + S.sel.q];
    const painted = (p.territory || {})[`${S.sel.q},${S.sel.r}`];
    const holder = painted || (claimable(p) ? p.controller : '');
    h += `<section class="card"><h3>Hex ${S.sel.q + 1}, ${S.sel.r + 1}</h3><div class="row"><span class="sw-mini" style="background:${TERRAIN[tile.terrain]?.color}"></span>${esc(TERRAIN[tile.terrain]?.name || tile.terrain)}${tile.feature ? ` · <strong>${esc(FEATURES[tile.feature].name)}</strong>` : ''}</div>${faction(holder) ? `<div class="row">Held by ${chip(holder)}${painted ? '' : '<span class="muted small">the planet\'s holder (not painted)</span>'}</div>` : ''}</section>`;
  }
  if (S.edit) h += claimable(p) ? '<p class="muted small">Use the <strong>Territory</strong> tool on the left to paint who holds which ground.</p>' : '<p class="muted small">Nobody can hold ground here, so there\'s no Territory tool on this world.</p>';
  // Unpainted ground belongs to whoever holds the planet, as on the objectives list below.
  const effective = { ...(p.territory || {}) };
  if (claimable(p) && faction(p.controller)) for (const t of map.tiles) effective[`${t.q},${t.r}`] ||= p.controller;
  const terr = summary(map, effective);
  if (terr.held.length) {
    h += '<h3>Ground held</h3><div class="bar">' + terr.held.map(x => `<span style="flex:${x.count};background:${esc(fColor(x.fid))}" title="${esc(fName(x.fid))}: ${x.pct}%"></span>`).join('')
      + `<span style="flex:${map.n * map.n - terr.held.reduce((a, x) => a + x.count, 0)};background:var(--track)"></span></div>`
      + '<ul class="legend">' + terr.held.map(x => `<li>${chip(x.fid)}<span class="muted">${x.pct}%</span></li>`).join('') + '</ul>';
  }
  if (!S.edit) h += notes(p.notes);
  if (map.objectives?.length) {
    h += `<h3>${esc(SEATS[map.seat].name)}: secondary objectives</h3><p class="muted small">Whoever defends this world gains these while they hold the objective. Fan-made house rules: agree on them before the game.</p><ol class="objectives">`
      + map.objectives.map(o => {
        const holder = (p.territory || {})[`${o.q},${o.r}`] || p.controller;
        return `<li><div class="row"><strong>${o.n}. ${esc(o.name)}</strong>${faction(holder) ? chip(holder) : '<span class="muted small">unheld</span>'}</div><p class="small">${esc(o.effect)}</p></li>`;
      }).join('') + '</ol>';
  }
  h += '<h3>Terrain</h3><ul class="legend">' + sm.terrain.slice(0, 7).map(x => `<li><span class="sw-mini" style="background:${x.color}"></span>${esc(x.name)}<span class="muted">${x.pct}%</span></li>`).join('') + '</ul>';
  const feats = [...sm.features, ...(sm.rivers ? [{ name: 'Rivers', count: sm.rivers }] : [])];
  h += `<h3>Points of interest</h3>${feats.length ? `<ul class="legend">${feats.map(f => `<li>${f.key ? `<svg width="16" height="16"><use href="#f-${f.key}"/></svg>` : '<span class="sw-mini" style="background:#4a8fd6"></span>'}${esc(f.name)}<span class="muted">${f.count}</span></li>`).join('')}</ul>` : '<p class="muted small">Nothing notable on this world.</p>'}`;
  h += pinLinks(D().pins.filter(x => x.scope === planetScope(p.id)));
  h += battlesHere(battlesAt(s.id, p.id));
  if (S.edit) h += recordOnPlanet(s, p);
  return h;
}

// The Info tab: whatever is selected, else the current system or planet, else the overview.
function panelInfo() {
  const s = S.sel, obj = resolveSel(s);
  if (S.level === 'planet' && (!obj || s.kind === 'hex')) return panelPlanetMap(curPlanet());
  if (obj) {
    if (s.kind === 'system') return panelSystem(obj);
    if (s.kind === 'planet') return panelPlanet(sys(s.sys), obj);
    if (s.kind === 'pin') return panelPin(obj);
    if (s.kind === 'lane') return panelLane(s.id);
  }
  if (S.level === 'system') return panelSystem(curSys());
  return panelOverview();
}

// The battle form: which planet or system changes hands, if any.
function controlTarget(b) {
  const s = sys(b.system);
  if (!s) return null;
  if (b.planet) { const p = s.planets.find(x => x.id === b.planet); return p && claimable(p) ? { obj: p, name: p.name } : null; }
  if (s.planets.some(claimable)) return null; // a system with planets changes hands planet by planet
  return { obj: s, name: s.name };
}

// What the battle form will change, in words, as the GM fills it in.
function battlePreview(b) {
  if (!b.transfer) return '<p class="preview muted">Control won\'t change.</p>';
  if (!b.winner) return '<p class="preview warn">Pick the result to see what changes hands.</p>';
  if (b.winner === 'draw') return '<p class="preview muted">Draw: control won\'t change.</p>';
  const t = controlTarget(b);
  const bp = planetIn(b.system, b.planet);
  if (bp && !claimable(bp)) return `<p class="preview muted">${esc(bp.name)} is a ${esc(bp.type)} world with no ground to hold, so nobody can claim it.</p>`;
  if (!t) return sys(b.system)?.planets.some(claimable) ? '<p class="preview muted">A battle in space doesn\'t take planets. Pick the planet to change who holds it.</p>' : '<p class="preview muted">No location picked: control won\'t change.</p>';
  const to = b[b.winner], from = t.obj.controller || '';
  if (to === from) return `<p class="preview muted">${esc(t.name)} stays ${esc(fName(to))}.</p>`;
  const outsider = from && !fighters(b).includes(from);
  return `<p class="preview">${esc(t.name)}: ${chip(from)} → ${chip(to)}</p>${outsider ? `<p class="preview warn">${esc(t.name)} is held by ${esc(fName(from))}, who isn't in this battle. Check who fought.</p>` : ''}`;
}

// The form for recording or editing a battle (S.battleDraft holds what has been entered).
function battleForm() {
  const b = S.battleDraft;
  const s = sys(b.system);
  const planets = s ? s.planets : [];
  const fopts = cur => factionOpts(D().factions, cur)
    + (cur && !faction(cur) && !b._new && D().battles.some(x => x.id === b.id && fighters(x).includes(cur)) ? `<option value="${esc(cur)}" selected>${esc(D().gone?.[cur] || cur)} (removed)</option>` : '');
  return `<form id="battle-form" class="card">
    <h3>${b._new ? 'Record battle' : 'Edit battle'}</h3>
    ${field('Title', `<input name="title" value="${esc(b.title)}" placeholder="e.g. Siege of the Dust Gate" required>`)}
    <div class="grid2">${field('Date', `<input name="date" type="date" value="${esc(b.date)}">`)}${field(`Points <span class="muted">(${battleSize(battlePoints(b)).label})</span>`, `<input name="points" type="number" min="100" max="5000" step="50" list="pts" value="${battlePoints(b)}" title="Army size played on the table. Bigger games weigh more in the story: 500 is a skirmish, 2000 an invasion."><datalist id="pts"><option value="500"><option value="1000"><option value="1500"><option value="2000"></datalist>`)}</div>
    ${field('Imperial date <span class="muted">(for the timeline)</span>', `<div class="row"><input name="era" value="${esc(b.era || '')}" placeholder="e.g. 523.021.M42" title="When this happens in the 41st-42nd millennium: year fraction (000-999), year (000-999), millennium. Leave empty to place it by its real date."><button type="button" data-era-roll title="Pick a new date shortly after the latest one on the timeline">Roll</button></div>`)}
    ${field('System', `<select name="system"><option value="">No system</option>${D().systems.map(x => `<option value="${esc(x.id)}" ${x.id === b.system ? 'selected' : ''}>${esc(x.name)}</option>`).join('')}</select>`)}
    ${field('Planet', `<select name="planet"><option value="">In space (whole system)</option>${planets.map(x => `<option value="${esc(x.id)}" ${x.id === b.planet ? 'selected' : ''}>${esc(x.name)} (${claimable(x) ? esc(fName(x.controller)) : 'unclaimable'})</option>`).join('')}</select>`)}
    <div class="grid2">${field('Attacker', `<select name="attacker">${fopts(b.attacker)}</select>`)}${field('Defender', `<select name="defender">${fopts(b.defender)}</select>`)}</div>
    ${field('Third army <span class="muted">(for a 1v1v1)</span>', `<select name="third" title="For a three-way battle. One army wins and the other two lose."><option value="">None</option>${fopts(b.third || '')}</select>`)}
    ${b.third && (b.third === b.attacker || b.third === b.defender) ? '<p class="preview warn">The third army is already in this battle.</p>' : ''}
    ${b.attacker && b.attacker === b.defender ? '<p class="preview warn">Attacker and defender are the same faction.</p>' : ''}
    ${field('Result', `<select name="winner"><option value="" ${!b.winner ? 'selected' : ''}>Choose the result…</option><option value="attacker" ${b.winner === 'attacker' ? 'selected' : ''}>${esc(fName(b.attacker))} (attacker) won</option><option value="defender" ${b.winner === 'defender' ? 'selected' : ''}>${esc(fName(b.defender))} (defender) won</option>${b.third ? `<option value="third" ${b.winner === 'third' ? 'selected' : ''}>${esc(fName(b.third))} (third army) won</option>` : ''}<option value="draw" ${b.winner === 'draw' ? 'selected' : ''}>Draw</option></select>`)}
    ${field('Ground', `<select name="ground" title="Raids and skirmishes often leave the map as it was"><option value="take" ${b.transfer ? 'selected' : ''}>Winner takes the ${b.planet ? 'planet' : 'system'}</option><option value="keep" ${b.transfer ? '' : 'selected'}>Nothing changes hands (a raid, or already updated)</option></select>`)}
    ${battlePreview(b)}
    ${b.planet ? `<label class="check" title="After saving, open the planet map with the Territory tool ready in the winner's colour"><input type="checkbox" name="paintAfter" ${b.paintAfter ? 'checked' : ''}> Then paint the captured ground on the planet map</label>` : ''}
    ${field('Players (optional)', `<input name="players" value="${esc(b.players)}" placeholder="e.g. Dragos vs Andrei">`)}
    ${field('Notes', `<textarea name="notes" rows="3">${esc(b.notes)}</textarea>`)}
    ${field('Timeline text <span class="muted">(shown on the timeline)</span>', `<textarea name="lore" rows="2" placeholder="Leave empty and a line is written for you from the result" title="A line or two of story for this battle's card on the timeline">${esc(b.lore || '')}</textarea>`)}
    <div class="row"><button type="submit" class="primary" title="Add the battle to the log (press Save at the top to publish)">Save battle</button><button type="button" data-battle-cancel title="Close the form without adding the battle">Cancel</button></div>
  </form>`;
}

// The Battles tab: newest first, optionally only this system's.
function panelBattles() {
  let h = '';
  if (S.edit) h += S.battleDraft ? battleForm() : '<button class="primary block" data-newbattle="" title="Log the result of a game: where, who fought and who won">+ Record battle</button>';
  let list = [...D().battles].reverse();
  if (S.level === 'system') {
    h += `<label class="check"><input type="checkbox" id="bfilter" ${S.battleFilter ? 'checked' : ''}> Only ${esc(curSys().name)}</label>`;
    if (S.battleFilter) list = list.filter(b => b.system === S.systemId);
  }
  h += list.length ? list.map(battleCard).join('') : '<p class="muted">No battles recorded yet.</p>';
  return h;
}

// The Factions tab: each faction's holdings, record and pins (or name and colour fields when editing).
function panelFactions() {
  const st = stats();
  const pinsOf = new Map(); // each faction's pins, gathered in one pass
  for (const p of D().pins) pinsOf.set(p.faction, [...(pinsOf.get(p.faction) || []), p]);
  let h = '<h2>Factions</h2>';
  h += D().factions.map(f => {
    const pins = pinsOf.get(f.id) || [];
    const pinList = pins.length ? `<ul class="list small">${pins.map(p => `<li><a href="#" data-pin="${esc(p.id)}">${pinIcon(p, 14)} ${esc(p.label || ICONS[p.icon]?.label)}</a><span class="muted">${esc(pinPlace(p))}</span></li>`).join('')}</ul>` : '';
    if (S.edit) {
      return `<div class="faction edit"><input type="color" data-target="faction:${esc(f.id)}" data-bind="color" value="${esc(f.color)}" title="Faction colour on the map"><input data-target="faction:${esc(f.id)}" data-bind="name" value="${esc(f.name)}"><button class="danger icon" data-del="faction" data-id="${esc(f.id)}" title="Remove this faction; what it held becomes unclaimed">${icon('trash', 16)}</button></div>`;
    }
    return `<div class="faction"><span class="sw" style="color:${esc(f.color)};border-color:${esc(f.color)}">${f.race ? emblem(f.race, 18) : ''}</span><div class="grow"><strong>${esc(f.name)}</strong><div class="muted small">${st[f.id].systems} systems · ${st[f.id].planets} planets · ${st[f.id].wins}W ${st[f.id].draws}D ${st[f.id].losses}L</div>${pinList}</div></div>`;
  }).join('');
  if (S.edit) {
    const used = new Set(D().factions.map(f => f.race).filter(Boolean));
    h += `<div class="addfaction"><select id="race-pick" title="Add a faction from the race list, or a custom one"><option value="">+ Add a faction…</option>${RACES.map(r => `<option value="${r.id}" ${used.has(r.id) ? 'disabled' : ''}>${esc(r.name)}${used.has(r.id) ? ' (added)' : ''}</option>`).join('')}<option value="custom">Custom faction</option></select></div>`;
  }
  return h;
}

// Draw the side panel for the current tab (and the story drawer, if open).
export function renderPanel() {
  document.querySelectorAll('.tabs button').forEach(b => {
    const on = b.dataset.tab === S.tab;
    b.classList.toggle('on', on); b.setAttribute('aria-selected', String(on)); b.tabIndex = on ? 0 : -1;
    if (on) $('#panel').setAttribute('aria-labelledby', b.id);
  });
  const p = $('#panel');
  if (!D()) { p.innerHTML = ''; return; }
  const err = S.loadError ? `<div class="loaderr" role="alert"><strong>Couldn't load the campaign.</strong> <span>${esc(S.loadError)}</span> <button data-retry>Try again</button></div>` : '';
  p.innerHTML = err + (S.tab === 'battles' ? panelBattles() : S.tab === 'factions' ? panelFactions() : S.tab === 'story' ? panelStory() : panelInfo());
  if (S.storyOpen && !STORY_VIEW) $('#story-panel').innerHTML = panelStory();
  if (S.timelineOpen && !STORY_VIEW) {
    // Redraw the timeline in place: keep where you had scrolled to along the line.
    const old = $('#timeline-panel .tlv-scroll'), x = old?.scrollLeft || 0, y = old?.scrollTop || 0;
    $('#timeline-panel').innerHTML = panelTimeline();
    const sc = $('#timeline-panel .tlv-scroll');
    markLongCards(sc);
    if (sc) { sc.scrollLeft = x; sc.scrollTop = y; }
  }
}

// The journal opens as a drawer over the map in this tab; "Own window" pops it out for a second screen.
export function toggleStory(open = !S.storyOpen) {
  if (open && S.timelineOpen) toggleTimeline(false);
  S.storyOpen = open;
  $('#story-drawer').hidden = !open;
  $('#btn-story').classList.toggle('on', open);
  $('#btn-story').setAttribute('aria-expanded', String(open));
  if (open) { renderPanel(); ($('#story-panel').querySelector('input, select, textarea, button') || $('#drawer-close')).focus(); }
  else $('#story-panel').innerHTML = '';
}

// The campaign timeline: its own view over the map and side panel, with the warp behind it.
// It opens scrolled to the end of the line, where the campaign stands now.
// focus: a battle or pin id to scroll to instead of Now.
export function toggleTimeline(open = !S.timelineOpen, focus = '') {
  if (open && S.storyOpen) toggleStory(false);
  S.timelineOpen = open;
  $('#timeline-view').hidden = !open;
  document.body.classList.toggle('timeline-open', open);
  $('#btn-timeline').classList.toggle('on', open);
  $('#btn-timeline').setAttribute('aria-expanded', String(open));
  if (open) {
    holdAnim();
    startWarp($('#warp'));
    renderPanel();
    const sc = $('#timeline-panel .tlv-scroll');
    const at = focus && sc?.querySelector(`[data-tl-id="${CSS.escape(focus)}"]`);
    if (at) { at.scrollIntoView({ inline: 'center', block: 'nearest' }); at.classList.add('tlv-focus'); }
    else if (sc) sc.scrollLeft = sc.scrollWidth;
    $('#timeline-close')?.focus();
  } else { resumeAnim(); stopWarp(); $('#timeline-panel').innerHTML = ''; renderPanel(); } // the side panel picks up what was changed on the timeline
}
