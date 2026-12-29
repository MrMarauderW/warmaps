// The campaign timeline: its own full view, a single line running left to right through the warp.
// It starts at the campaign's flag, passes every battle that was won and every entry the GM marked
// "show on the timeline", and ends at Now (or at the ending, once the GM calls it).
// Shared with everyone (it's campaign data, unlike the private Story journal).
import { ICONS, icon, lineSVG } from './icons.js';
import { esc } from './util.js';
import { eraKey, formatEra } from './era.js';
import { battleFlavour, endFlavour, pinFlavour, startFlavour } from './flavour.js';
import { battlePoints, battleSize, fighters, listOf, losersOf, threeWay, wasWon, winnerOf } from './rules.js';
import { D, fColor, fName, isRaider, pinPlace, raceOf, S, sys } from './state.js';
import { pinIcon } from './ui.js';

const BEFORE_ALL = -1e12, UNDATED_PIN = 9e15;

// Does this battle show on the timeline? Won battles do by themselves; the GM can show any battle or hide one.
export const battleShown = b => b.timeline === 'show' || (b.timeline !== 'hide' && wasWon(b));

// Timeline entries in order. Dated things sort by Imperial date. A battle with no Imperial date
// sits right after the battle before it in real life (by its real date, then the order it was recorded),
// so old campaigns still read in the order they were played.
// all: also the battles that are not shown (the GM sees them in edit mode, to show them).
export function timelineEntries(d = D(), all = false) {
  const out = [];
  let last = null, step = 0;
  d.battles.map((b, i) => ({ b, i }))
    .sort((x, y) => String(x.b.date || '').localeCompare(String(y.b.date || '')) || x.i - y.i)
    .forEach(({ b, i }) => {
      const k = eraKey(b.era);
      if (k != null) { last = k; step = 0; } else step += 0.001;
      out.push({ kind: 'battle', b, key: k ?? (last ?? BEFORE_ALL) + step, i, shown: battleShown(b) });
    });
  d.pins.forEach((p, i) => { if (p.timeline) out.push({ kind: 'pin', p, key: eraKey(p.era) ?? UNDATED_PIN, i, shown: true }); });
  out.sort((x, y) => x.key - y.key || (x.kind === y.kind ? x.i - y.i : x.kind === 'battle' ? -1 : 1));
  return all ? out : out.filter(e => e.shown);
}

// When the campaign begins: the GM's date, or a little before the first dated entry.
export function startEra(d, list) {
  if (d.meta.start?.era) return d.meta.start.era;
  const first = list.find(e => (e.b || e.p).era);
  if (!first) return '';
  const k = Math.max(0, first.key - 30);
  return formatEra({ m: Math.floor(k / 1e6), y: Math.floor(k / 1e3) % 1000, f: k % 1000 });
}

const FLAG = 'M5 22 V2 M5 3 H18 L15 7.5 L18 12 H5';
const SKULL = 'M12 3 a8 8 0 0 0 -8 8 c0 3 1.5 5 3.5 6 V20 H16.5 V17 c2 -1 3.5 -3 3.5 -6 a8 8 0 0 0 -8 -8 Z M9 11 a1.5 1.5 0 1 0 0.01 0 M15 11 a1.5 1.5 0 1 0 0.01 0 M10.5 20 V17.5 M13.5 20 V17.5';

const placeOf = b => {
  const s = sys(b.system), p = b.planet ? s?.planets.find(x => x.id === b.planet) : null;
  return p?.name || s?.name || '';
};
const placeLink = b => {
  const name = placeOf(b);
  if (!name) return '';
  return sys(b.system) ? `<a href="#" data-goto="${esc(b.system)}" data-planet="${esc(b.planet || '')}" title="Close the timeline and show this place on the map">${esc(name)}</a>` : esc(name);
};

const eraIn = (target, value, label) => `<input class="tlv-era-in" data-target="${target}" data-bind="era" value="${esc(value || '')}" placeholder="e.g. 523.021.M42" aria-label="Imperial date of ${esc(label)}" title="Imperial date: year fraction, year, millennium">`;
const loreIn = (target, bind, value, auto, label) => `<textarea class="tlv-lore-in" data-target="${target}" data-bind="${bind}" rows="2" placeholder="${esc(auto)}" aria-label="Flavour text for ${esc(label)}" title="Your own flavour text. Leave empty to keep the one written for you (shown greyed out).">${esc(value || '')}</textarea>`;

// One point on the line. side: 'up' or 'down' (cards alternate so neighbours don't overlap).
function item({ id = '', cls, side, color, node, era, kicker, title, lore, meta = '', edit = '', now = false }) {
  return `<li data-tl-id="${esc(id)}" class="tlv-item ${cls} ${side}${now ? ' tlv-now' : ''}" style="${color ? `--c:${esc(color)}` : ''}">
    <div class="tlv-card">
      <div class="tlv-kicker">${now ? '<b class="tlv-nowtag">Now</b>' : ''}${era ? `<span class="tlv-date" title="Imperial date">${esc(era)}</span>` : ''}<span>${kicker}</span></div>
      <h3>${title}</h3>
      ${S.edit ? edit : `<p class="tlv-lore" title="${esc(lore)}">${esc(lore)}</p><button class="tlv-more" data-tl-more aria-expanded="false" hidden>More</button>`}
      ${meta ? `<div class="tlv-meta">${meta}</div>` : ''}
    </div>
    <span class="tlv-node" aria-hidden="true">${node}</span>
  </li>`;
}

// Long text is cut to keep the cards even. Only a card with something cut off gets its More button.
export function markLongCards(root) {
  root?.querySelectorAll('.tlv-card:not(.tlv-open)').forEach(c => {
    const more = c.querySelector('.tlv-more');
    if (more) more.hidden = ![...c.querySelectorAll('.tlv-lore, h3')].some(el => el.scrollHeight > el.clientHeight + 2);
  });
}

// More / Less: show a card's whole text, or cut it again.
export function toggleCard(btn) {
  const open = btn.closest('.tlv-card').classList.toggle('tlv-open');
  btn.textContent = open ? 'Less' : 'More';
  btn.setAttribute('aria-expanded', String(open));
  (open ? btn.closest('.tlv-card') : btn).scrollIntoView({ block: 'nearest', inline: 'nearest' }); // the whole card, once it's open
}

// A faction's name in its own colour, for the one-line result.
const fTag = f => `<b style="color:${esc(fColor(f))}">${esc(fName(f))}</b>`;

const tags = ids => listOf(ids.map(fTag), '<span class="muted">and</span>');

function battleItem(e, side, now, avoid) {
  const b = e.b, won = wasWon(b), W = winnerOf(b), losers = losersOf(b);
  // Ground taken in a three-way battle was lost by whoever held it, not by both losers.
  const lost = losers.includes(b.change?.from) ? [b.change.from] : losers;
  const size = battleSize(battlePoints(b)).label;
  const names = { winner: fName(W), loser: listOf(lost.map(fName)), attacker: fName(b.attacker), defender: fName(b.defender) };
  // The written line; the GM's own text replaces it. Worked out once so neighbours never repeat.
  const auto = battleFlavour({ ...b, lore: '' }, names, placeOf(b), { raider: won && isRaider(W), winner: raceOf(W), losers: losers.map(raceOf) }, avoid);
  const result = won ? `${fTag(W)} <span class="muted">beat</span> ${tags(losers)}` : b.winner === 'draw' ? `${tags(fighters(b))} <span class="muted">drew</span>` : '<span class="muted">no result yet</span>';
  // The kicker only says what the rest of the card doesn't: an unusual size, or ground that changed hands.
  const kick = [size === 'Skirmish' || size === 'Invasion' ? size : '', b.change ? `${b.change.name} taken` : ''].filter(Boolean).map(esc).join(' · ');
  const t = `battle:${esc(b.id)}`;
  return item({
    id: b.id, cls: `tlv-battle${e.shown ? '' : ' tlv-hidden'}`, side, now, color: won ? fColor(W) : '',
    node: icon('battle', 16), era: b.era,
    kicker: `${kick}${e.shown ? '' : '<span class="tlv-hidetag">Hidden from players</span>'}`,
    title: esc(b.title || 'Untitled battle'),
    lore: b.lore || auto,
    meta: `<span${threeWay(b) ? ' class="tlv-three"' : ''}>${result}</span>${placeLink(b) ? `<span class="muted">·</span>${placeLink(b)}` : ''}`,
    edit: `${eraIn(t, b.era, b.title)}${loreIn(t, 'lore', b.lore, auto, b.title)}
      <select data-target="${t}" data-bind="timeline" aria-label="Show ${esc(b.title)} on the timeline" title="Won battles show by themselves. Draws and unfinished battles show only if you choose Always.">
        <option value=""${!b.timeline ? ' selected' : ''}>Show if won</option>
        <option value="show"${b.timeline === 'show' ? ' selected' : ''}>Always show</option>
        <option value="hide"${b.timeline === 'hide' ? ' selected' : ''}>Hide</option>
      </select>`,
  });
}

function pinItem(e, side, now, avoid) {
  const p = e.p, label = p.label || ICONS[p.icon]?.label || 'Event', place = pinPlace(p);
  const auto = pinFlavour({ ...p, lore: '' }, place, avoid);
  const t = `pin:${esc(p.id)}`;
  return item({
    id: p.id, cls: 'tlv-pin', side, now, color: p.faction ? fColor(p.faction) : '',
    node: pinIcon(p, 16), era: p.era,
    kicker: esc(ICONS[p.icon]?.label || 'Event'),
    title: esc(label),
    lore: p.lore || auto,
    meta: `<a href="#" data-pin="${esc(p.id)}" title="Close the timeline and show this on the map">${esc(place && place !== 'open space' ? place : 'Show on the map')}</a>`,
    edit: `${eraIn(t, p.era, label)}${loreIn(t, 'lore', p.lore, auto, label)}
      <button class="danger" data-tl-off="${esc(p.id)}" title="Take this off the timeline. The pin stays on the map.">${icon('trash', 13)} Remove</button>`,
  });
}

function startItem(d, list) {
  const st = d.meta.start || {}, era = startEra(d, list), title = st.title || 'The campaign begins';
  return item({
    cls: 'tlv-start', side: 'up', node: lineSVG('flag', FLAG, 18), era,
    kicker: esc(d.meta.name || 'Campaign'),
    title: esc(title),
    lore: startFlavour(st, d.meta.name || 'start'),
    edit: `${eraIn('start', st.era, 'the start')}<input data-target="start" data-bind="title" value="${esc(st.title || '')}" placeholder="The campaign begins" aria-label="Title of the start">${loreIn('start', 'lore', st.lore, startFlavour({}, d.meta.name || 'start'), 'the start')}`,
  });
}

function endItem(end, side) {
  return item({
    cls: 'tlv-end', side, node: lineSVG('end', SKULL, 18), era: end.era,
    kicker: 'The end', title: esc(end.title || 'The campaign ends'), lore: endFlavour(end),
    edit: `${eraIn('ended', end.era, 'the ending')}<input data-target="ended" data-bind="title" value="${esc(end.title)}" placeholder="How it ends, e.g. The Silence Falls" aria-label="Title of the ending">${loreIn('ended', 'notes', end.notes, endFlavour({}), 'the ending')}
      <button data-tl-reopen title="Remove the ending: the campaign carries on">Reopen the campaign</button>`,
  });
}

// The GM's tools, above the line.
function toolbar(d) {
  const off = d.pins.filter(p => !p.timeline);
  const undated = d.battles.filter(b => !b.era).length;
  return `<div class="tlv-tools">
    <select id="tl-addpin" title="Put one of the map's pins on the timeline, at a new Imperial date"><option value="">+ Add a pin to the timeline…</option>${off.map(p => `<option value="${esc(p.id)}">${esc(p.label || ICONS[p.icon]?.label || 'Pin')} (${esc(pinPlace(p) || 'map')})</option>`).join('')}</select>
    ${undated ? `<button data-tl-fill title="Give each shown battle without an Imperial date one, in the order they appear, between the dates around them">Date the ${undated} undated battle${undated > 1 ? 's' : ''}</button>` : ''}
    ${d.meta.ended ? '' : '<button data-tl-end title="Close the campaign: an ending goes at the end of the line. You can reopen it later.">End the campaign here</button>'}
    <span class="muted small">Greyed text is written for you; type over it to use your own.</span>
  </div>`;
}

// The view's title. A campaign already named as a record ("The Nefresh Chronicles") keeps its own name.
const heading = name => (/\b(chronicles?|sagas?|annals)\b/i.test(name || '') ? name : `Chronicle of ${name || 'the campaign'}`);

export function panelTimeline() {
  const d = D(), list = timelineEntries(d, S.edit), end = d.meta.ended;
  const shown = list.filter(e => e.shown), last = end ? null : shown[shown.length - 1];
  const nB = shown.filter(e => e.kind === 'battle').length, nE = shown.length - nB;
  const count = [`${nB} battle${nB === 1 ? '' : 's'}`, nE ? `${nE} event${nE === 1 ? '' : 's'}` : '', end ? 'the campaign is over' : ''].filter(Boolean).join(' · ');
  let h = `<header class="tlv-head">
    <div><h2>${esc(heading(d.meta.name))}</h2><p class="muted">${count}</p></div>
    <div class="row">
      ${shown.length > 3 ? '<button data-tl-jump="start" title="Back to where the campaign began">&#10229; Start</button><button data-tl-jump="now" title="Jump to the latest entry">Now &#10230;</button>' : ''}
      <button id="timeline-close" title="Back to the map (Esc)" aria-label="Close the timeline">&times;</button>
    </div>
  </header>`;
  if (S.edit) h += toolbar(d);
  let n = 1;
  const avoid = new Set(), items = [startItem(d, list)];
  for (const e of list) {
    // Only the last few lines are avoided, so a long campaign doesn't run out of lines.
    if (avoid.size > 4) avoid.delete(avoid.values().next().value);
    items.push((e.kind === 'battle' ? battleItem : pinItem)(e, n++ % 2 ? 'down' : 'up', e === last, avoid));
  }
  if (end) items.push(endItem(end, n % 2 ? 'down' : 'up'));
  else items.push(`<li class="tlv-future" aria-hidden="true"><span>${shown.length ? 'The future is unwritten…' : 'No battles won yet. The line grows as the war does.'}</span></li>`);
  return h + `<div class="tlv-scroll" tabindex="0" aria-label="Timeline, scroll sideways. Click a place to see it on the map."><ol class="tlv-track">${items.join('')}</ol></div>`;
}
