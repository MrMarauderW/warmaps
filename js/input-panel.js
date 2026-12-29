// Input in the side panel and story drawer: field edits, journal changes, links and buttons.
import { HAZARDS } from './hazards.js';
import { $, clamp, cleanId, download, isObj } from './util.js';
import { cleanEra, fillEras, nextEra } from './era.js';
import { timelineEntries, toggleCard } from './render-timeline.js';
import { fighters, hasGround } from './rules.js';
import { addLog, allPlanets, curPlanet, D, fName, isRaider, otherFaction, planetIn, S, STORY_VIEW, sys } from './state.js';
import { toast } from './ui.js';
import { cleanJournal, J, journal, saveJournal, setJournal, trackedPlanets } from './journal.js';
import { renderMap } from './render-map.js';
import { counterValue, journalNews, myFaction, storyTheme } from './render-story.js';
import { renderPanel, toggleTimeline } from './render-panel.js';
import { goPlanet, goSystem, goTo, goToPin } from './nav.js';
import { addFaction, deleteItem, mutate, newBattle, objName, onlyPlanet, readBattleForm, saveBattle, targetObj } from './edit.js';
import { fullLogDialog } from './dialogs.js';

function setJ(path, value) {
  if (path === 'myFaction') { journal.myFaction = value; saveJournal(); return; }
  if (path === 'profileFaction') { J().myFaction = value; saveJournal(); return; }
  const parts = path.split('.');
  const blocked = new Set(['__proto__', 'constructor', 'prototype']);
  if (!parts.length || parts.some(p => blocked.has(p))) return;
  let o = J();
  for (let i = 0; i < parts.length - 1; i++) {
    const key = parts[i];
    if (!o || typeof o !== 'object' || !Object.prototype.hasOwnProperty.call(o, key)) return;
    o = o[key];
  }
  const last = parts[parts.length - 1];
  if (!isObj(o) || blocked.has(last)) return;
  o[last] = value;
  saveJournal();
}

const jval = el => (el.dataset.jtype === 'number' ? Number(el.value) : el.dataset.jtype === 'bool' ? el.checked : el.value);
const panel = $('#panel');
const onPanels = (ev, fn) => [panel, $('#story-panel'), $('#timeline-panel')].forEach(el => el.addEventListener(ev, fn));

// Attach the side panel's input handlers (once, at start-up).
// Leaving a text box fires "change" while the mouse button is still down on whatever was clicked next.
// Redrawing then would replace that button before its click lands, so the redraw waits for the click.
let pointerDown = false;
addEventListener('pointerdown', () => { pointerDown = true; }, true);
addEventListener('pointerup', () => { setTimeout(() => { pointerDown = false; }, 0); }, true);
function redrawAfterClick() {
  if (!pointerDown) { renderPanel(); return; }
  let done = false;
  const go = () => { if (!done) { done = true; setTimeout(renderPanel, 0); } };
  addEventListener('click', go, { once: true });
  addEventListener('pointerup', () => setTimeout(go, 50), { once: true });
}

export function wirePanelInput() {
  onPanels('input', e => {
    const el = e.target;
    if (el.dataset.jpath && (el.tagName === 'TEXTAREA' || el.type === 'text' || el.type === 'number' || (el.tagName === 'INPUT' && !el.type))) setJ(el.dataset.jpath, jval(el));
    if (el.dataset.jpath && el.type === 'range') { setJ(el.dataset.jpath, jval(el)); el.parentElement.firstChild.textContent = `${el.value}%`; }
  });
  onPanels('change', e => {
    const el = e.target;
    if (el.dataset.jpath) {
      setJ(el.dataset.jpath, jval(el));
      if (el.tagName === 'SELECT' || el.type === 'checkbox') { renderPanel(); if (/^(worlds|allegiance|profileFaction)/.test(el.dataset.jpath) && !STORY_VIEW) renderMap(); }
      return;
    }
    if (el.id === 'j-world') {
      if (el.value) { J().worlds.push({ planet: el.value, state: '', note: '' }); saveJournal(); renderPanel(); renderMap(); }
      return;
    }
    if (el.id === 'bfilter') { S.battleFilter = el.checked; renderPanel(); return; }
    if (el.id === 'tl-addpin') {
      const id = el.value;
      if (id) mutate('Add pin to timeline', d => { const p = d.pins.find(x => x.id === id); if (p) { if (!p.era) p.era = nextEra(d); p.timeline = true; } });
      return;
    }
    if (el.id === 'race-pick') { if (el.value) addFaction(el.value === 'custom' ? '' : el.value); return; }
    if (el.form?.id === 'battle-form') {
      if (el.name === 'ground') S.battleDraft.groundSet = true;
      if (['system', 'planet', 'attacker', 'defender', 'third', 'winner', 'ground', 'paintAfter', 'points'].includes(el.name)) {
        const prevSystem = S.battleDraft.system, prevPlanet = S.battleDraft.planet;
        readBattleForm(el.form);
        const b = S.battleDraft;
        if (!b.third && b.winner === 'third') b.winner = ''; // the third army was taken out again
        if (!b.groundSet) b.transfer = !isRaider(b.winner === 'third' ? b.third : b.attacker); // until the GM picks, raiders leave the map as it was
        if (el.name === 'system' && b.system !== prevSystem) b.planet = onlyPlanet(b.system);
        if ((el.name === 'system' || el.name === 'planet') && (b.system !== prevSystem || b.planet !== prevPlanet)) {
          const s = sys(b.system), p = planetIn(b.system, b.planet);
          const owner = (p ? p.controller : s?.controller) || '';
          if (owner) {
            if (b.third === owner) b.third = b.defender === owner ? '' : b.defender; // the holder defends; the old defender steps aside
            b.defender = owner;
            if (b.attacker === owner) b.attacker = otherFaction(owner);
          }
        }
        renderPanel();
        $(`#battle-form [name="${el.name}"]`)?.focus();
      }
      return;
    }
    if (!el.dataset.bind) return;
    const t = el.dataset.target, key = el.dataset.bind;
    let val = el.dataset.type === 'number' ? Number(el.value) : el.dataset.type === 'bool' ? el.checked : el.value;
    // Imperial dates are tidied ("523 21 M42" → "523.021.M42"); one that can't be read is refused.
    if (key === 'era') {
      const clean = cleanEra(val);
      if (val.trim() && !clean) { toast('The Imperial date should look like 523.021.M42 (year fraction, year, millennium).'); renderPanel(); return; }
      val = clean;
    }
    // These change how the panel itself looks, so it is redrawn; for other fields it stays as typed.
    // On the timeline only a new date or a shown/hidden change moves cards; text boxes already show what was typed.
    const inTimeline = !!el.closest('#timeline-panel');
    const reshapes = inTimeline ? key === 'era' || key === 'timeline'
      : ['controller', 'color', 'hazard', 'icon', 'type', 'seat', 'timeline', 'era'].includes(key);
    const pre = S.liveSnap; S.liveSnap = null;
    mutate(`Edit ${t === 'start' ? 'campaign start' : objName(t)}`, d => {
      // Only the field being edited is added, so two editors' changes to the start merge cleanly.
      if (t === 'start' && !d.meta.start) d.meta.start = {};
      const o = targetObj(d, t);
      if (!o) return;
      if (key === 'controller' && (o.controller || '') !== val) addLog(d, `${o.name}: ${fName(o.controller)} → ${fName(val)} (changed by hand, not by a battle)`);
      if (key === 'hazard') {
        const defaults = Object.values(HAZARDS).map(h => h.label);
        if (!o.label || defaults.includes(o.label)) o.label = HAZARDS[val].label;
      }
      // An empty date or flavour text is removed, so the one worked out for you shows again.
      if ((key === 'era' || key === 'lore') && !val && t !== 'ended' && t !== 'start') delete o[key]; else o[key] = val;
      // A pin put on the timeline gets a date after everything already there.
      if (key === 'timeline') { if (val && val !== 'hide') { if (!o.era) o.era = nextEra(d); } if (!val) delete o.timeline; }
      // A capital's army decides its unique layout; "Not a capital" clears both.
      if (key === 'seat') { if (val) o.capital = true; else { delete o.capital; delete o.seat; } }
    }, { pre, panel: reshapes && !inTimeline });
    if (reshapes && inTimeline) redrawAfterClick();
    if (key === 'type' && S.level === 'planet' && !hasGround(curPlanet())) goSystem(S.systemId);
  });
  onPanels('input', e => {
    const el = e.target;
    if (el.type === 'range' || el.type === 'color') {
      const o = targetObj(D(), el.dataset.target);
      if (o) {
        S.liveSnap ||= JSON.stringify(D()); // the state before dragging, so Undo can go back to it
        o[el.dataset.bind] = el.dataset.type === 'number' ? Number(el.value) : el.value; renderMap();
      }
    }
  });
  onPanels('submit', e => {
    if (e.target.id === 'battle-form') { e.preventDefault(); saveBattle(e.target); }
  });
  onPanels('click', e => {
    // The timeline covers the map, so it closes when you follow a link out of it.
    const leaveTimeline = () => { if (e.target.closest('#timeline-panel')) toggleTimeline(false); };
    const a = e.target.closest('[data-goto]');
    if (a) { e.preventDefault(); leaveTimeline(); goTo(a.dataset.goto, a.dataset.planet); return; }
    const pinLink = e.target.closest('[data-pin]');
    if (pinLink) { e.preventDefault(); leaveTimeline(); const p = D().pins.find(x => x.id === pinLink.dataset.pin); if (p) goToPin(p); return; }
    const tlOpen = e.target.closest('[data-timeline-open]');
    if (tlOpen) { e.preventDefault(); toggleTimeline(true, tlOpen.dataset.timelineOpen); return; }
    const b = e.target.closest('button');
    if (!b) return;
    if (b.dataset.retry !== undefined) { location.reload(); return; }
    if (b.dataset.eraRoll !== undefined) { const f = b.closest('form'); if (f) f.era.value = nextEra(D()); return; }
    if (b.dataset.tlMore !== undefined) { toggleCard(b); return; }
    if (b.dataset.tlOff) { const id = b.dataset.tlOff; mutate('Take pin off timeline', d => { const p = d.pins.find(x => x.id === id); if (p) delete p.timeline; }); return; }
    if (b.dataset.tlFill !== undefined) { mutate('Date the undated battles', d => fillEras(timelineEntries(d, true))); return; }
    if (b.dataset.tlJump) {
      const sc = $('#timeline-panel .tlv-scroll');
      if (sc) sc.scrollTo({ left: b.dataset.tlJump === 'start' ? 0 : sc.scrollWidth, behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' });
      return;
    }
    if (b.id === 'timeline-close') { toggleTimeline(false); $('#btn-timeline').focus(); return; }
    if (b.dataset.tlEnd !== undefined) {
      mutate('End the campaign', d => { d.meta.ended = { era: nextEra(d), title: 'The campaign ends', notes: '' }; addLog(d, 'The campaign was declared over'); });
      $('#timeline-panel .tlv-end input[data-bind="title"]')?.select();
      return;
    }
    if (b.dataset.tlReopen !== undefined) {
      if (confirm('Remove the ending and carry on with the campaign?')) mutate('Reopen the campaign', d => { delete d.meta.ended; addLog(d, 'The campaign was reopened'); });
      return;
    }
    if (b.dataset.jadd) {
      const blank = { objectives: { text: '', state: '' }, rivals: { faction: '', heat: '', note: '' }, hooks: { text: '', done: false } }[b.dataset.jadd];
      J()[b.dataset.jadd].push(blank); saveJournal(); renderPanel();
      const n = J()[b.dataset.jadd].length - 1, scope = S.storyOpen ? $('#story-panel') : panel;
      const fresh = [...scope.querySelectorAll(`[data-jpath^="${b.dataset.jadd}.${n}."]`)];
      (fresh.find(x => /TEXTAREA|INPUT/.test(x.tagName) && x.type !== 'checkbox') || fresh[0])?.focus();
      return;
    }
    if (b.dataset.jdel) {
      const [sec, i] = b.dataset.jdel.split('.');
      J()[sec].splice(Number(i), 1); saveJournal(); renderPanel(); if (sec === 'worlds') renderMap();
      return;
    }
    if (b.dataset.jcount) {
      const c = storyTheme().counters.find(x => x.id === b.dataset.jcount);
      const v = counterValue(c) + Number(b.dataset.delta);
      J().counters[c.id] = clamp(v, c.min, c.max); saveJournal(); renderPanel();
      if (c.bar && !STORY_VIEW) renderMap(); // the army's bar shows on the map
      return;
    }
    if (b.dataset.jnews) {
      const n = journalNews().find(x => x.b.id === b.dataset.jnews);
      if (n && b.dataset.apply) n.actions.forEach(a => a.run());
      J().seen.push(b.dataset.jnews);
      saveJournal(); renderPanel();
      if (!STORY_VIEW) renderMap();
      return;
    }
    if (b.dataset.jheld !== undefined) {
      const have = trackedPlanets();
      allPlanets().filter(x => x.p.controller === myFaction() && !have.has(x.key)).forEach(x => J().worlds.push({ planet: x.key, state: '', note: '' }));
      saveJournal(); renderPanel(); renderMap();
      return;
    }
    if (b.dataset.jexport !== undefined) {
      download(`${S.slug}-journal.json`, JSON.stringify({ warmapsJournal: 1, campaign: S.slug, journal }, null, 2));
      return;
    }
    if (b.dataset.jimport !== undefined) {
      const inp = document.createElement('input'); inp.type = 'file'; inp.accept = '.json,application/json';
      inp.onchange = async () => {
        try {
          let data;
          try { data = JSON.parse(await inp.files[0].text()); } catch { data = null; }
          if (!isObj(data) || !data.warmapsJournal || !isObj(data.journal)) { toast('That file is not a Warmaps journal. Nothing was changed.'); return; }
          const next = cleanJournal(data.journal);
          const from = cleanId(data.campaign);
          if (from && from !== S.slug && !confirm(`This journal was written for the campaign "${from}", not "${S.slug}". Load it into this campaign anyway?`)) return;
          if (Object.keys(journal.profiles).length && !confirm('Replace the journal on this device with the one from the file?')) return;
          setJournal(next); saveJournal(); renderPanel(); renderMap();
          toast('Journal loaded.');
        } catch (err) { console.warn(err); toast('That journal file could not be loaded. Nothing was changed.'); }
      };
      inp.click();
      return;
    }
    if (b.dataset.fulllog !== undefined) { fullLogDialog(); return; }
    if (b.dataset.open) goSystem(b.dataset.open);
    else if (b.dataset.openplanet) goPlanet(b.dataset.sys, b.dataset.openplanet);

    else if (b.dataset.del) deleteItem(b.dataset.del, b.dataset.id);
    else if (b.dataset.newbattle !== undefined) newBattle(b.dataset.newbattle, b.dataset.planet || '');
    else if (b.dataset.battleCancel !== undefined) { S.battleDraft = null; renderPanel(); }
    else if (b.dataset.battleEdit) {
      const bt = D().battles.find(x => x.id === b.dataset.battleEdit);
      S.battleDraft = { ...bt, transfer: false, groundSet: true };
      S.tab = 'battles'; renderPanel();
    } else if (b.dataset.battleDel) {
      if (confirm('Delete this battle? Control changes it made stay as they are. The deletion is noted in Recent changes.')) mutate('Delete battle', d => {
        const gone = d.battles.find(x => x.id === b.dataset.battleDel);
        if (gone) addLog(d, `Battle "${gone.title}" deleted (${fighters(gone).map(fName).join(' vs ')}, ${gone.winner === 'draw' ? 'draw' : `${fName(gone[gone.winner])} won`})`);
        d.battles = d.battles.filter(x => x.id !== b.dataset.battleDel);
      });
    }
  });
}
