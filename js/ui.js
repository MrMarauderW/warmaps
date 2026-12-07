// Shared bits of the interface: dialogs, toasts, faction chips, form fields and option lists.
import { iconD } from './icons.js';
import { raceById, emblem } from './races.js';
import { HAZARDS } from './hazards.js';
import { $, esc } from './util.js';
import { D, faction, fColor, fName, planetIn, sys } from './state.js';

// Every dialog's heading becomes its accessible name (the dialog is labelled by #dlg-title).
{ const dlg = $('#dlg'), show = dlg.showModal.bind(dlg); dlg.showModal = () => { dlg.querySelector('h2')?.setAttribute('id', 'dlg-title'); show(); }; }
let toastTimer;

// A short message at the bottom of the screen for five seconds.
export function toast(msg) {
  const t = $('#toast');
  t.textContent = msg;
  t.classList.add('show');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => t.classList.remove('show'), 5000);
}

// A faction's name in its colour (with its emblem, and a count if given).
export function chip(fid, count) {
  const f = faction(fid);
  return `<span class="chip" style="--c:${esc(fColor(fid))}">${f?.race ? emblem(f.race, 13) : ''}${esc(fName(fid))}${count ? ` <b>${count}</b>` : ''}</span>`;
}

// Form pieces for the side panel. data-target says what is edited (e.g. "planet:sys:pl"), data-bind which field.
export const field = (label, html) => `<label class="field"><span>${label}</span>${html}</label>`;
export const inp = (target, key, val, extra = '') => `<input data-target="${target}" data-bind="${key}" value="${esc(val)}" ${extra}>`;
export const area = (target, key, val) => `<textarea data-target="${target}" data-bind="${key}" rows="4">${esc(val)}</textarea>`;
export const sel = (target, key, opts) => `<select data-target="${target}" data-bind="${key}">${opts}</select>`;
// Notes as paragraphs, line breaks kept.
export const notes = t => t ? `<p class="notes">${esc(t).replace(/\n/g, '<br>')}</p>` : '';

// "System › Planet" for a battle's location.
export const where = (sysId, planetId) => {
  const s = sys(sysId), p = planetIn(sysId, planetId);
  return s ? (p && p.name === s.name ? esc(p.name) : `${esc(s.name)}${p ? ` › ${esc(p.name)}` : ''}`) : 'Unknown location';
};

// One <option> per faction in the list, with "cur" selected.
export const factionOpts = (list, cur) => list.map(f => `<option value="${esc(f.id)}" ${f.id === cur ? 'selected' : ''}>${esc(f.name)}</option>`).join('');

// A faction picker's options, starting with "none" (no faction).
export function factionOptions(cur, none = 'Unclaimed') {
  if (!D().factions.length) return `<option value="">${none} (add factions in the Factions tab first)</option>`;
  return `<option value="">${none}</option>` + factionOpts(D().factions, cur);
}

// One <option> per kind of hazard, with "cur" selected.
export const hazardOptions = cur => Object.entries(HAZARDS).map(([k, v]) => `<option value="${k}" ${k === cur ? 'selected' : ''}>${v.label}</option>`).join('');

// Fleet pins use their faction's own ship when the race has one; everything else uses the shared icon.
export function pinD(p) {
  return (p.icon === 'fleet' && raceById(faction(p.faction)?.race)?.ship) || iconD(p.icon);
}

// A pin's icon as a small stand-alone SVG, for lists.
export function pinIcon(p, size) {
  return `<svg class="ico" width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${pinD(p)}"/></svg>`;
}

// Change-log entries, newest first. "when" turns the saved timestamp into what is shown.
export const logDate = at => at.slice(0, 10);

export const logTime = at => at.slice(0, 16).replace('T', ' ');

export function logItems(entries, when) {
  return [...entries].reverse().map(e => `<li><span>${esc(e.text)}</span><span class="muted small">${esc(when(e.at || ''))}${e.by ? ` · ${esc(e.by)}` : ''}</span></li>`).join('');
}
