// The campaign timeline: every battle from first to last, the pins the GM put on it, and the end once it's called.
// Shared with everyone (it's campaign data, unlike the private Story journal).
import { ICONS, icon } from './icons.js';
import { esc } from './util.js';
import { eraKey } from './era.js';
import { D, fColor, fName, pinPlace, S, sys } from './state.js';
import { chip, notes, pinIcon, where } from './ui.js';

const BEFORE_ALL = -1e12, UNDATED_PIN = 9e15;

// Timeline entries in order. Dated things sort by Imperial date. A battle with no Imperial date
// sits right after the battle before it in real life (by its real date, then the order it was recorded),
// so old campaigns still read in the order they were played.
export function timelineEntries(d = D()) {
  const out = [];
  let last = null, step = 0;
  d.battles.map((b, i) => ({ b, i }))
    .sort((x, y) => String(x.b.date || '').localeCompare(String(y.b.date || '')) || x.i - y.i)
    .forEach(({ b, i }) => {
      const k = eraKey(b.era);
      if (k != null) { last = k; step = 0; out.push({ kind: 'battle', b, key: k, i }); return; }
      step += 0.001;
      out.push({ kind: 'battle', b, key: (last ?? BEFORE_ALL) + step, i });
    });
  d.pins.forEach((p, i) => { if (p.timeline) out.push({ kind: 'pin', p, key: eraKey(p.era) ?? UNDATED_PIN, i }); });
  out.sort((x, y) => x.key - y.key || (x.kind === y.kind ? x.i - y.i : x.kind === 'battle' ? -1 : 1));
  return out;
}

const eraTag = era => `<span class="era" title="Imperial date: year fraction, year, millennium">${esc(era) || '<span class="muted">no date</span>'}</span>`;

// A battle's result in one line.
function result(b) {
  if (!b.winner) return '<span class="muted">no result yet</span>';
  if (b.winner === 'draw') return `${chip(b.attacker)} and ${chip(b.defender)} drew`;
  return `${chip(b[b.winner])} beat ${chip(b[b.winner === 'attacker' ? 'defender' : 'attacker'])}`;
}

function battleItem(e, now) {
  const b = e.b, c = b.winner && b.winner !== 'draw' ? fColor(b[b.winner]) : '';
  const place = sys(b.system) ? `<a href="#" data-goto="${esc(b.system)}" data-planet="${esc(b.planet || '')}" title="Show it on the map">${where(b.system, b.planet)}</a>` : where(b.system, b.planet);
  return `<li class="tl-item tl-battle${now ? ' tl-now' : ''}" style="${c ? `--c:${esc(c)}` : ''}">
    <div class="tl-head">${S.edit ? `<input class="tl-era-in" data-target="battle:${esc(b.id)}" data-bind="era" value="${esc(b.era || '')}" placeholder="no date" aria-label="Imperial date of ${esc(b.title || 'this battle')}">` : eraTag(b.era)}${now ? '<span class="tag">Now</span>' : ''}${S.fresh.has(b.id) ? '<span class="new">New</span>' : ''}</div>
    <div class="tl-title">${icon('battle', 14)} <strong>${esc(b.title || 'Untitled battle')}</strong></div>
    <div class="small">${result(b)}</div>
    <div class="muted small">${place}${b.change ? ` · ${esc(b.change.name)} to ${esc(fName(b.change.to))}` : ''}${b.date ? ` · played ${esc(b.date)}` : ''}</div>
  </li>`;
}

function pinItem(e, now) {
  const p = e.p, label = p.label || ICONS[p.icon]?.label || 'Pin';
  return `<li class="tl-item tl-pin${now ? ' tl-now' : ''}" style="${p.faction ? `--c:${esc(fColor(p.faction))}` : ''}">
    <div class="tl-head">${S.edit ? `<input class="tl-era-in" data-target="pin:${esc(p.id)}" data-bind="era" value="${esc(p.era || '')}" placeholder="e.g. 523.021.M42" aria-label="Imperial date of ${esc(label)}"><button class="icon danger" data-tl-off="${esc(p.id)}" title="Take this pin off the timeline (the pin stays on the map)">${icon('trash', 14)}</button>` : eraTag(p.era)}${now ? '<span class="tag">Now</span>' : ''}</div>
    <div class="tl-title"><a href="#" data-pin="${esc(p.id)}" title="Show it on the map">${pinIcon(p, 14)} <strong>${esc(label)}</strong></a>${p.faction ? chip(p.faction) : ''}</div>
    <div class="muted small">${esc(pinPlace(p))}</div>
    ${notes(p.notes)}
  </li>`;
}

function endItem(end) {
  if (S.edit) {
    return `<li class="tl-item tl-end"><div class="tl-head"><input class="tl-era-in" data-target="ended" data-bind="era" value="${esc(end.era)}" placeholder="e.g. 523.021.M42" aria-label="Imperial date the campaign ends"></div>
      <input data-target="ended" data-bind="title" value="${esc(end.title)}" placeholder="How it ends, e.g. The Silence Falls" aria-label="Title of the ending">
      <textarea data-target="ended" data-bind="notes" rows="3" placeholder="The aftermath, in a few lines" aria-label="The ending">${esc(end.notes)}</textarea>
      <button data-tl-reopen title="Remove the ending: the campaign carries on">Reopen the campaign</button></li>`;
  }
  return `<li class="tl-item tl-end"><div class="tl-head">${eraTag(end.era)}<span class="tag">The end</span></div><div class="tl-title"><strong>${esc(end.title || 'The campaign ends')}</strong></div>${notes(end.notes)}</li>`;
}

// The drawer's content: where the campaign stands now, then the timeline from first to last.
export function panelTimeline() {
  const d = D(), list = timelineEntries(d), end = d.meta.ended;
  let h = '<h2>Timeline</h2><p class="muted">Every battle from first to last, with the events the GM marked. Dates follow the Imperial calendar.</p>';
  const last = list[list.length - 1];
  if (end) h += `<section class="card summary"><h3>The campaign is over</h3><p>${esc(end.title || 'The campaign ends')}${end.era ? ` · ${esc(end.era)}` : ''}</p></section>`;
  else if (last) {
    const lb = last.b, lp = last.p;
    const at = lb ? (sys(lb.system) ? `<a href="#" data-goto="${esc(lb.system)}" data-planet="${esc(lb.planet || '')}">${where(lb.system, lb.planet)}</a>` : where(lb.system, lb.planet))
      : `<a href="#" data-pin="${esc(lp.id)}">${esc(pinPlace(lp) || 'see the map')}</a>`;
    h += `<section class="card summary"><h3>Now</h3><p>${eraTag((lb || lp).era)} · ${esc(lb ? lb.title || 'Untitled battle' : lp.label || 'Event')} · ${at}</p></section>`;
  }
  if (S.edit) {
    const off = d.pins.filter(p => !p.timeline);
    h += `<div class="row"><select id="tl-addpin" title="Put one of the map's pins on the timeline, at a new Imperial date"><option value="">+ Add a pin to the timeline…</option>${off.map(p => `<option value="${esc(p.id)}">${esc(p.label || ICONS[p.icon]?.label || 'Pin')} (${esc(pinPlace(p) || 'map')})</option>`).join('')}</select></div>`;
    const undated = d.battles.filter(b => !b.era).length;
    if (undated) h += `<button class="block" data-tl-fill title="Give each battle without an Imperial date one, in the order they appear here, a few days to months apart">Date the ${undated} undated battle${undated > 1 ? 's' : ''}</button>`;
    h += '<p class="muted small">Dates read year fraction, year, millennium: 523.021.M42. New battles get a date shortly after the latest one; change it here or in the battle form.</p>';
  }
  if (!list.length && !end) return h + '<p class="muted">Nothing on the timeline yet. It fills up as battles are recorded.</p>';
  h += '<ol class="timeline">' + list.map(e => (e.kind === 'battle' ? battleItem : pinItem)(e, !end && e === last)).join('') + (end ? endItem(end) : '') + '</ol>';
  if (S.edit && !end) h += '<button class="block" data-tl-end title="Close the campaign: an ending goes at the bottom of the timeline. You can reopen it later.">End the campaign here</button>';
  return h;
}
