// Draws the top bar (title, campaign picker, breadcrumbs, Edit/Save) and the edit toolbar, palette and hint.
import { ICONS, PIN_ICONS, icon } from './icons.js';
import { $, esc } from './util.js';
import { claimable } from './rules.js';
import { archived, curPlanet, curSys, D, faction, S, STORY_VIEW, sys, token } from './state.js';
import { factionOptions, hazardOptions } from './ui.js';
import { castData } from './journal.js';
import { svg } from './view.js';

// Title, campaign picker, breadcrumbs and the Edit button.
export function renderTop() {
  const m = D().meta;
  $('#title').textContent = m.name || 'Warmaps';
  $('#subtitle').textContent = [m.subtitle, archived() ? 'Archived' : ''].filter(Boolean).join(' · ');
  document.title = STORY_VIEW ? `Story · ${m.name || 'Warmaps'}` : `${m.name || 'Warmaps'} · Warmaps`;
  castData();

  const picker = $('#campaign');
  const list = [...S.index].sort((a, b) => (a.status === 'archived') - (b.status === 'archived') || String(b.created).localeCompare(String(a.created)));
  picker.innerHTML = list.map(c => `<option value="${esc(c.slug)}" ${c.slug === S.slug ? 'selected' : ''}>${esc(c.name)}${c.status === 'archived' ? ' (archived)' : ''}</option>`).join('');
  picker.hidden = S.index.length < 2;

  const c = $('#crumbs');
  c.innerHTML = S.level === 'sector'
    ? '<span class="crumb cur">Sector map</span>'
    : S.level === 'planet'
      ? `<button class="crumb" data-go="sector">‹ Sector</button><span class="sep">›</span><button class="crumb" data-go="system">${esc(curSys()?.name)}</button><span class="sep">›</span><span class="crumb cur">${esc(curPlanet()?.name)}</span>`
      : `<button class="crumb" data-go="sector">‹ Sector map</button><span class="sep">›</span><span class="crumb cur">${esc(curSys()?.name)}</span>`;
  const eb = $('#btn-edit');
  eb.textContent = S.edit ? 'Done' : archived() ? 'Archived' : (token ? 'Edit' : 'Log in to edit');
  eb.disabled = !S.edit && archived();
  eb.title = archived() ? `This campaign is archived and read-only.${token ? ' The GM can unarchive it from the menu.' : ''}`
    : S.edit ? 'Stop editing. Unsaved changes are kept until you Save or Cancel them.'
      : token ? 'Start editing the map' : 'Log in to edit (you need to be invited)';
  eb.classList.toggle('on', S.edit);
  document.body.classList.toggle('editing', S.edit);
  renderSaveState();
}

// The unsaved-changes counter and the Save and Cancel buttons.
function renderSaveState() {
  const n = S.changes.length;
  $('#dirty').hidden = !S.dirty;
  $('#dirty').textContent = n ? `${n} unsaved change${n === 1 ? '' : 's'}` : 'Unsaved changes';
  $('#btn-save').hidden = !(S.edit && S.dirty);
  $('#btn-discard').hidden = !S.dirty;
}

// Mark the campaign as having unsaved changes (or not).
export function setDirty(v) {
  S.dirty = v;
  renderSaveState();
}

// What each kind of pin is for, shown in the pin palette.
const PIN_TIPS = {
  fleet: 'a fleet or army on the move', fortress: 'a stronghold or defended position', battle: 'an ongoing or famous fight',
  objective: 'something worth capturing', relic: 'an artefact or treasure', outpost: 'a small base or claim',
  tomb: 'an ancient tomb or ruin', hazard: 'a warp storm, ion storm, asteroid field or gravity rift, drawn as an area on the map', portal: 'a gate or shortcut between places', note: 'a free note for anything else',
};

// The edit tools, the levels each works on, and their keyboard shortcuts.
export const TOOLS = [
  { id: 'select', icon: 'cursor', label: 'Select', title: 'Select things to edit them; drag systems, planets and pins to move them', key: 'v', levels: ['sector', 'system', 'planet'] },
  { id: 'system', icon: 'star', label: 'System', title: 'Add a star system: click an empty spot on the map', key: 's', levels: ['sector'] },
  { id: 'lane', icon: 'lane', label: 'Lane', title: 'Connect two systems with a warp lane: click one, then the other', key: 'l', levels: ['sector'] },
  { id: 'planet', icon: 'planet', label: 'Planet', title: 'Add a planet: click near an orbit', key: 'p', levels: ['system'] },
  { id: 'paint', icon: 'brush', label: 'Territory', title: 'Paint who holds which ground: pick a faction (or the eraser), then click or drag over hexes', key: 't', levels: ['planet'] },
  { id: 'pin', icon: 'pin', label: 'Pin', title: 'Mark a fleet, fortress, objective and more: pick an icon, then click the map', key: 'i', levels: ['sector', 'system', 'planet'] },
  { id: 'delete', icon: 'trash', label: 'Delete', title: 'Remove anything you click (Undo brings it back)', key: 'x', levels: ['sector', 'system', 'planet'] },
];

// The hint line under the map, per tool.
const HINTS = {
  view: 'Tap a system for details, tap it again to go inside · drag to pan · pinch or scroll to zoom',
  select: 'Click to select · drag systems, planets and pins to move them',
  system: 'Click empty space to add a star system',
  lane: 'Click two systems to connect them (remove lanes with Delete)',
  planet: 'Click near an orbit to add a planet',
  paint: 'Pick a faction or the eraser above, then click or drag across hexes',
  pin: 'Pick an icon and faction, then click the map to place a pin',
  delete: 'Click anything to delete it (Ctrl+Z undoes)',
};

// The edit toolbar, the pin or paint palette, and the hint line.
export function renderToolbar() {
  const tb = $('#toolbar'), pal = $('#palette');
  tb.hidden = !S.edit;
  pal.hidden = !(S.edit && (S.tool === 'pin' || S.tool === 'paint'));
  if (S.edit) {
    const tools = TOOLS.filter(t => t.levels.includes(S.level) && !(t.id === 'paint' && curPlanet() && !claimable(curPlanet())));
    if (!tools.some(t => t.id === S.tool)) S.tool = 'select';
    tb.innerHTML = tools.map(t => `<button data-tool="${t.id}" class="${S.tool === t.id ? 'on' : ''}" aria-pressed="${S.tool === t.id}" title="${t.title} (${t.key.toUpperCase()})">${icon(t.icon, 20)}<span>${t.label}</span></button>`).join('')
      + '<span class="div"></span>'
      + `<button data-act="undo" title="Undo your last change (Ctrl+Z)" ${S.undo.length ? '' : 'disabled'}>${icon('undo', 20)}<span>Undo</span></button>`
      + `<button data-act="redo" title="Redo what you just undid (Ctrl+Y)" ${S.redo.length ? '' : 'disabled'}>${icon('redo', 20)}<span>Redo</span></button>`;
    if (S.tool === 'paint') {
      if (S.paintFaction === null || (S.paintFaction && !faction(S.paintFaction))) S.paintFaction = D().factions[0]?.id || '';
      pal.innerHTML = D().factions.map(f => `<button data-paint="${esc(f.id)}" class="swatch ${S.paintFaction === f.id ? 'on' : ''}" title="Paint ground held by ${esc(f.name)}" style="--c:${esc(f.color)}"><span></span></button>`).join('')
        + `<button data-paint="" class="${S.paintFaction === '' ? 'on' : ''}" title="Eraser: clear ground back to unclaimed">${icon('trash', 18)}</button>`
        + '<span class="div"></span>'
        + `<button data-brush="1" class="txt ${S.brush === 1 ? 'on' : ''}" title="Paint one hex at a time">1 hex</button><button data-brush="2" class="txt ${S.brush === 2 ? 'on' : ''}" title="Paint a hex and the six around it">7 hexes</button><button data-brush="fill" class="txt ${S.brush === 'fill' ? 'on' : ''}" title="Fill a whole area: every connected hex of the same terrain with the same owner">Fill area</button>`;
    } else if (S.tool === 'pin') {
      pal.innerHTML = PIN_ICONS.map(n => `<button data-pinicon="${n}" class="${S.pinIcon === n ? 'on' : ''}" title="${ICONS[n].label} pin: ${PIN_TIPS[n] || ''}">${icon(n, 20)}</button>`).join('')
        + (S.pinIcon === 'hazard'
          ? `<select id="pin-hazard" title="Which kind of hazard to place">${hazardOptions(S.pinHazard)}</select>`
          : `<select id="pin-faction" title="Which faction the new pin belongs to (sets its colour)">${factionOptions(S.pinFaction, 'No faction')}</select>`);
    }
  }
  let h = HINTS[S.edit ? S.tool : 'view'];
  if (!S.edit && !matchMedia('(pointer: coarse)').matches) h = 'Click a system for details, click it again to go inside · drag to pan · scroll to zoom';
  if (!S.edit && S.level === 'system') h = 'Click a planet for details, then Open planet map · drag to pan · scroll to zoom';
  if (!S.edit && S.level === 'planet') h = 'Click a hex to see its terrain · drag to pan · scroll or pinch to zoom';
  if (S.edit && S.tool === 'lane' && S.laneStart) h = `From ${sys(S.laneStart)?.name}: click the second system (Esc cancels)`;
  $('#hint').textContent = h;
  svg.dataset.tool = S.edit ? S.tool : 'view';
}
