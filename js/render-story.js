// The Story tab: your army's journal of worlds, objectives, rivals and faith, built from the campaign's battles.
import { icon } from './icons.js';
import { THEMES, themeId } from './themes.js';
import { PROFILE_RACE } from './flair.js';
import { STORY } from './story.js';
import { clamp, esc } from './util.js';
import { battlePoints, battleSize, fighters, winnerOf } from './rules.js';
import { allPlanets, D, faction, fName, planetByKey } from './state.js';
import { chip, factionOpts, field, where } from './ui.js';
import { J, journal, saveJournal, trackedPlanets } from './journal.js';

// The faction you play follows your army choice: pick Necron and you play the Necron faction.
// It only asks when the campaign has several factions of that army.
function profileFactions() {
  const test = PROFILE_RACE[themeId()];
  return test ? D().factions.filter(test) : null;
}

// The faction this browser plays, for the journal.
export function myFaction() {
  const matches = profileFactions();
  if (matches) {
    const chosen = J().myFaction;
    return matches.find(f => f.id === chosen)?.id || matches[0]?.id || '';
  }
  return journal.myFaction && faction(journal.myFaction) ? journal.myFaction : '';
}

// Wins, losses and draws between two factions.
function headToHead(me_, them) {
  const r = { w: 0, l: 0, d: 0 };
  D().battles.forEach(b => {
    const all = fighters(b);
    if (!all.includes(me_) || !all.includes(them) || !b.winner) return;
    if (b.winner === 'draw') r.d++;
    else if (winnerOf(b) === me_) r.w++;
    else if (winnerOf(b) === them) r.l++; // both lost to a third army: neither beat the other
  });
  return r;
}

// Each army has one bar driven by its battles, and each moves by its own rules. Battles weigh by points played.
// start: where it begins (0 to 10). step(v, battle): battle has won, draw, attack and wt (1 at 1000 points).
// states: level to word, highest first. line(r): the record under the bar.
const BARS = {
  // Faith starts steady. Each result moves it in proportion to the room left: a win near the top barely lifts it,
  // a defeat near the bottom barely sinks it, so long streaks still show without pinning the bar.
  faith: {
    start: 5, step: (v, b) => (b.draw ? v : b.won ? v + b.wt * (10 - v) / 5 : v - b.wt * v / 5),
    states: [[8, 'Zealous'], [4.5, 'Steadfast'], [3, 'Wavering'], [1, 'Faltering'], [0, 'Broken']],
    line: r => `Battles won ${r.won}, lost ${r.lost}`,
  },
  // The Great Awakening (Necrons) never goes back: wins speed it, and even a defeat stirs more sleepers.
  waking: {
    start: 0, step: (v, b) => v + (10 - v) * Math.min(0.9, b.wt * (b.won ? 0.22 : b.draw ? 0.05 : 0.08)),
    states: [[8.5, 'Eternal'], [6, 'Marching'], [3, 'Rising'], [1, 'Stirring'], [0, 'Dreaming']],
    line: r => `Victories ${r.won}, setbacks endured ${r.lost + r.drawn}`,
  },
  // The Thirst (Drukhari) is the one you want low: only victory feeds it, and an attack feeds it best.
  thirst: {
    start: 4, step: (v, b) => (b.won ? v * (1 - Math.min(0.8, b.wt * (b.attack ? 0.4 : 0.2))) : v + (10 - v) * Math.min(0.8, b.wt * (b.draw ? 0.12 : 0.25))),
    states: [[8.5, 'Withering'], [6, 'Ravenous'], [4.5, 'Hungering'], [2, 'Restless'], [0, 'Sated']],
    line: r => `Fed ${r.won}, denied ${r.lost + r.drawn}`,
  },
  // Dread (Chaos Knights) starts from nothing. An attack won spreads it twice as fast as a stand won, and a defeat
  // breaks half of it (less in a skirmish, more in an invasion).
  dread: {
    start: 0, step: (v, b) => (b.draw ? v : !b.won ? v * 0.5 ** b.wt : v + (10 - v) * Math.min(0.9, b.wt * (b.attack ? 0.36 : 0.18))),
    states: [[8.5, 'Apocalyptic'], [6, 'Dreaded'], [3, 'Feared'], [1, 'Whispered of'], [0, 'Unproven']],
    line: r => `Attacks won ${r.attacks}, stands won ${r.won - r.attacks}, defeats ${r.lost}`,
  },
};
// The bar's level and record for this faction. adj: the story adjustment made with the buttons.
function barOf(kind, my, adj = 0) {
  const B = BARS[kind], r = { won: 0, lost: 0, drawn: 0, attacks: 0 };
  let v = B.start;
  if (my) D().battles
    .map((b, i) => ({ b, i }))
    .sort((x, y) => String(x.b.date || '').localeCompare(String(y.b.date || '')) || x.i - y.i)
    .forEach(({ b }) => {
      if (!b.winner || !fighters(b).includes(my)) return;
      const draw = b.winner === 'draw', won = winnerOf(b) === my, attack = b.defender !== my; // a third army came to take ground too
      r[draw ? 'drawn' : won ? 'won' : 'lost']++;
      if (won && attack) r.attacks++;
      v = clamp(B.step(v, { draw, won, attack, wt: battleSize(battlePoints(b)).weight }), 0, 10);
    });
  return { ...r, v: clamp(Math.round((v + adj) * 10) / 10, 0, 10) };
}

// The journal wording and counters for the chosen army.
export const storyTheme = () => STORY[themeId()] || STORY.original;

// A journal counter's current value: bars start as no adjustment, the others at their minimum.
export const counterValue = c => J().counters[c.id] ?? (c.bar ? 0 : c.min);

// The army's bar as the journal shows it, story adjustment included. The map effects read it too.
export function barNow() {
  const c = storyTheme().counters.find(x => x.bar);
  return c ? barOf(c.bar, myFaction(), counterValue(c)).v : 0;
}

// What the journal could pick up from battles your faction fought that it hasn't seen yet.
export function journalNews() {
  const T = storyTheme(), j = J(), my = myFaction(), A = T.after;
  if (!my || !A) return [];
  if (!Array.isArray(j.seen)) { j.seen = D().battles.map(b => b.id); saveJournal(); return []; }
  const tracked = trackedPlanets(), seen = new Set(j.seen);
  return D().battles.filter(b => !seen.has(b.id) && b.winner && fighters(b).includes(my)).map(b => {
    const won = b.winner !== 'draw' && b[b.winner] === my, actions = [];
    const key = b.planet ? `${b.system}/${b.planet}` : '', pk = key && planetByKey(key);
    if (won && A.win) {
      const c = T.counters.find(x => x.id === A.win.counter), n = A.win.amount(battlePoints(b));
      if (c) actions.push({ label: `+${n} ${c.label}`, run: () => { j.counters[c.id] = Math.min(c.max, (j.counters[c.id] ?? c.min) + n); } });
    }
    if (!won && b.winner !== 'draw' && A.loss) {
      const c = T.counters.find(x => x.id === A.loss.counter), n = A.loss.amount(battlePoints(b));
      const have = c && (j.counters[c.id] ?? c.min), next = c && clamp(have + n, c.min, c.max);
      if (c && next !== have) actions.push({ label: `${n > 0 ? '+' : '−'}${Math.abs(n)} ${c.label}`, run: () => { j.counters[c.id] = next; } });
    }
    if (won && pk && A.advance) {
      const w = j.worlds.find(x => x.planet === key), i = w ? A.advance.indexOf(w.state || A.advance[0]) : -1;
      if (i >= 0 && i < A.advance.length - 1) actions.push({ label: `Wake ${pk.p.name}: ${A.advance[i]} to ${A.advance[i + 1]}`, run: () => { w.state = A.advance[i + 1]; } });
    } else if (won && pk) {
      const took = b.change?.to === my, state = took ? A.taken : A.raided;
      const at = j.worlds.find(x => x.planet === key), next = at && A.deepen?.[at.state || T.worlds.states[0]];
      if (next && next !== at.state) actions.push({ label: `Mark ${pk.p.name} as ${next}`, run: () => { at.state = next; } });
      else if (next) { /* already as far gone as it gets */ }
      else if (state && !tracked.has(key)) actions.push({ label: `Add ${pk.p.name} to ${T.worlds.title} as ${state}`, run: () => j.worlds.push({ planet: key, state, note: b.title || '' }) });
      else if (state && tracked.has(key)) actions.push({ label: `Mark ${pk.p.name} as ${state}`, run: () => { const w = j.worlds.find(x => x.planet === key); if (w) w.state = state; } });
    }
    if (!won && b.winner !== 'draw' && b.change?.from === my && pk && tracked.has(key) && A.lost) {
      actions.push({ label: `Mark ${pk.p.name} as ${A.lost}`, run: () => { const w = j.worlds.find(x => x.planet === key); if (w) w.state = A.lost; } });
    }
    return { b, won, actions };
  });
}

// The Story tab (and drawer): your faction, news since last time, counters, worlds, objectives, rivals, threads.
export function panelStory() {
  const T = storyTheme(), j = J(), my = myFaction(), matches = profileFactions();
  const opt = (list, cur) => list.map(v => `<option ${v === cur ? 'selected' : ''}>${esc(v)}</option>`).join('');
  const del = path => `<button class="icon danger" data-jdel="${path}" title="Remove">${icon('trash', 14)}</button>`;
  let h = `<h2>${esc(T.title)}</h2><p class="muted">${esc(T.intro)}</p>`;
  h += `<p class="private">${icon('note', 14)} Saved only in this browser, for this campaign. Not shared and not saved to GitHub.</p>`;
  if (matches && matches.length === 1) {
    h += `<div class="field"><span>Playing as</span><div class="row">${chip(my)}<span class="muted small">set by your ${esc(THEMES[themeId()].name)} army choice</span></div></div>`;
  } else if (matches && matches.length > 1) {
    h += field('Playing as', `<select data-jpath="profileFaction" title="This campaign has more than one ${esc(THEMES[themeId()].name)} faction: which one is yours?">${factionOpts(matches, my)}</select>`);
  } else if (matches) {
    h += `<p class="muted small">There's no ${esc(THEMES[themeId()].name)} faction in this campaign yet, so rivalries can't show your record. Add one in the Factions tab, or pick another army.</p>`;
  } else {
    h += field('I play', `<select data-jpath="myFaction" title="Your faction: used for your rivalries and to suggest your worlds"><option value="">Choose your faction…</option>${factionOpts(D().factions, my)}</select>`);
  }

  if (T.allegiance) h += field(esc(T.allegiance.label), `<select data-jpath="allegiance" title="${esc(T.allegiance.tip)}">${opt(T.allegiance.options, j.allegiance || T.allegiance.options[0])}</select>`);

  // battles your faction fought since you last looked, with one-click journal updates
  const news = journalNews();
  if (news.length) {
    h += `<section class="jnews"><h3>Since your last entry</h3>` + news.map(n => `<div class="jrow"><div class="row"><strong>${esc(n.b.title || 'Untitled battle')}</strong><span class="muted small">${n.won ? 'won' : n.b.winner === 'draw' ? 'draw' : 'lost'} · ${where(n.b.system, n.b.planet)}</span></div>
      ${n.actions.length ? `<ul class="small">${n.actions.map(a => `<li>${esc(a.label)}</li>`).join('')}</ul>` : '<p class="muted small">Nothing to update.</p>'}
      <div class="row">${n.actions.length ? `<button class="primary" data-jnews="${esc(n.b.id)}" data-apply="1" title="Make these changes to your journal">Apply</button>` : ''}<button data-jnews="${esc(n.b.id)}" title="Leave the journal as it is">${n.actions.length ? 'Skip' : 'OK'}</button></div></div>`).join('') + '</section>';
  }

  // counters
  h += '<div class="counters">' + T.counters.map(c => {
    const v = counterValue(c);
    if (c.bar) {
      const f = barOf(c.bar, my, v), state = BARS[c.bar].states.find(([n]) => f.v >= n)[1], what = esc(c.label.replace(/^The /, '').toLowerCase());
      return `<div class="counter faith ${c.bar}" title="${esc(c.tip)}"><span>${esc(c.label)}</span>
        <div class="faith-row"><div class="faith-bar">${Array.from({ length: 10 }, (_, i) => `<i class="${i < Math.round(f.v) ? 'on' : ''}"></i>`).join('')}</div><strong title="${f.v.toFixed(1)} of 10">${state}</strong></div>
        <p class="muted small">${BARS[c.bar].line(f)}${v ? `, story adjustment ${v > 0 ? '+' : ''}${v}` : ''}.</p>
        <div class="row"><button data-jcount="${c.id}" data-delta="-1" title="Lower ${what} for a story event">−</button><small class="muted">adjust</small><button data-jcount="${c.id}" data-delta="1" title="Raise ${what} for a story event">+</button></div></div>`;
    }
    return `<div class="counter" title="${esc(c.tip)}"><span>${esc(c.label)}</span><div class="row"><button data-jcount="${c.id}" data-delta="-1">−</button><strong>${v}</strong><button data-jcount="${c.id}" data-delta="1">+</button></div></div>`;
  }).join('') + '</div>';

  // worlds tracker
  const W = T.worlds;
  h += `<h3 title="${esc(W.tip)}">${esc(W.title)}</h3>`;
  h += j.worlds.map((w, i) => {
    const pk = planetByKey(w.planet);
    return `<div class="jrow"><div class="row"><a href="#" ${pk ? `data-goto="${esc(pk.s.id)}" data-planet="${esc(pk.p.id)}"` : ''}><strong>${esc(pk ? pk.p.name : 'Unknown world')}</strong></a>${pk ? chip(pk.p.controller) : ''}${del(`worlds.${i}`)}</div>
      <div class="grid2"><select data-jpath="worlds.${i}.state">${opt(W.states, w.state || W.states[0])}</select>
      ${W.progress ? `<label class="mini" title="How far the awakening has gone">${w.progress || 0}%<input type="range" min="0" max="100" step="10" data-jpath="worlds.${i}.progress" data-jtype="number" value="${w.progress || 0}"></label>` : ''}
      ${W.captives ? `<label class="mini" title="Captives taken from this world">Captives <input type="number" min="0" data-jpath="worlds.${i}.captives" data-jtype="number" value="${w.captives || 0}"></label>` : ''}
      ${W.pledges ? `<select data-jpath="worlds.${i}.pledge" aria-label="${esc(W.pledgeLabel)}" title="${esc(W.pledgeLabel)}. Shows on your map">${opt(W.pledges, w.pledge || W.pledges[0])}</select>` : ''}</div>
      <input data-jpath="worlds.${i}.note" value="${esc(w.note || '')}" placeholder="Notes"></div>`;
  }).join('');
  const tracked = trackedPlanets();
  h += `<div class="row"><select id="j-world"><option value="">Add a world…</option>${allPlanets().filter(x => !tracked.has(x.key)).map(x => `<option value="${esc(x.key)}">${esc(x.s.name)} › ${esc(x.p.name)}</option>`).join('')}</select>${my && !W.pickOnly ? `<button data-jheld title="Add every world ${esc(fName(my))} holds">Add worlds I hold</button>` : ''}</div>`;

  // objectives
  const O = T.objectives;
  h += `<h3 title="${esc(O.tip)}">${esc(O.title)}</h3>`;
  h += j.objectives.map((o, i) => `<div class="jrow"><div class="row"><select data-jpath="objectives.${i}.state">${opt(O.states, o.state || O.states[0])}</select>${del(`objectives.${i}`)}</div><textarea rows="2" data-jpath="objectives.${i}.text" placeholder="What must be done?">${esc(o.text || '')}</textarea></div>`).join('');
  h += `<button class="block" data-jadd="objectives">+ Add ${esc(O.one)}</button>`;

  // rivals
  const R = T.rivals;
  h += `<h3 title="${esc(R.tip)}">${esc(R.title)}</h3>`;
  h += j.rivals.map((r, i) => {
    const hh = my && r.faction ? headToHead(my, r.faction) : null;
    return `<div class="jrow"><div class="row"><select data-jpath="rivals.${i}.faction"><option value="">Who?</option>${factionOpts(D().factions.filter(f => f.id !== my), r.faction)}</select><select data-jpath="rivals.${i}.heat">${opt(R.heat, r.heat || R.heat[0])}</select>${del(`rivals.${i}`)}</div>
      ${hh ? `<div class="muted small">Head to head: <strong>${hh.w}</strong> won · <strong>${hh.l}</strong> lost · ${hh.d} drawn</div>` : (r.faction && !my ? '<div class="muted small">Pick your own faction above to see your record against them.</div>' : '')}
      <input data-jpath="rivals.${i}.note" value="${esc(r.note || '')}" placeholder="Why it's personal"></div>`;
  }).join('');
  h += `<button class="block" data-jadd="rivals">+ Add ${esc(R.one)}</button>`;

  // hooks
  const K = T.hooks;
  h += `<h3 title="${esc(K.tip)}">${esc(K.title)}</h3>`;
  h += j.hooks.map((k, i) => `<div class="jrow hook"><input type="checkbox" data-jpath="hooks.${i}.done" data-jtype="bool" ${k.done ? 'checked' : ''} title="Mark as resolved"><input data-jpath="hooks.${i}.text" value="${esc(k.text || '')}" placeholder="A rumour, a plan, a twist…" class="${k.done ? 'done' : ''}">${del(`hooks.${i}`)}</div>`).join('');
  h += '<button class="block" data-jadd="hooks">+ Add thread</button>';

  h += '<h3>Keep it safe</h3><div class="row"><button data-jexport title="Download this journal as a file">Download journal</button><button data-jimport title="Load a journal file you downloaded before">Load journal…</button></div><p class="muted small">Clearing your browser data erases the journal. Download it now and then, or to move it to another computer.</p>';
  return h;
}
