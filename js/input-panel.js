// Input in the side panel and story drawer: field edits, journal changes, links and buttons.
import { HAZARDS } from './hazards.js';
import { $, clamp, cleanId, download, isObj } from './util.js';
import { hasGround } from './rules.js';
import { addLog, allPlanets, curPlanet, D, fName, isRaider, otherFaction, planetIn, S, STORY_VIEW, sys } from './state.js';
import { toast } from './ui.js';
import { cleanJournal, J, journal, saveJournal, setJournal, trackedPlanets } from './journal.js';
import { renderMap } from './render-map.js';
import { counterValue, journalNews, myFaction, storyTheme } from './render-story.js';
import { renderPanel } from './render-panel.js';
import { goPlanet, goSystem, goTo, goToPin } from './nav.js';
import { addFaction, deleteItem, mutate, newBattle, objName, readBattleForm, saveBattle, targetObj } from './edit.js';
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
    if (!isObj(o) || !Object.prototype.hasOwnProperty.call(o, key)) return;
    o = o[key];
  }
  const last = parts[parts.length - 1];
  if (!isObj(o) || blocked.has(last)) return;
  o[last] = value;
  saveJournal();
}

const jval = el => (el.dataset.jtype === 'number' ? Number(el.value) : el.dataset.jtype === 'bool' ? el.checked : el.value);
const panel = $('#panel');
const onPanels = (ev, fn) => [panel, $('#story-panel')].forEach(el => el.addEventListener(ev, fn));

// Attach the side panel's input handlers (once, at start-up).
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
      if (el.tagName === 'SELECT' || el.type === 'checkbox') { renderPanel(); if (el.dataset.jpath.startsWith('worlds')) renderMap(); }
      return;
    }
    if (el.id === 'j-world') {
      if (el.value) { J().worlds.push({ planet: el.value, state: '', note: '' }); saveJournal(); renderPanel(); renderMap(); }
      return;
    }
    if (el.id === 'bfilter') { S.battleFilter = el.checked; renderPanel(); return; }
    if (el.id === 'race-pick') { if (el.value) addFaction(el.value === 'custom' ? '' : el.value); return; }
    if (el.form?.id === 'battle-form') {
      if (el.name === 'ground') S.battleDraft.groundSet = true;
      if (['system', 'planet', 'attacker', 'defender', 'winner', 'ground', 'paintAfter', 'points'].includes(el.name)) {
        const prevSystem = S.battleDraft.system, prevPlanet = S.battleDraft.planet;
        readBattleForm(el.form);
        const b = S.battleDraft;
        if (!b.groundSet) b.transfer = !isRaider(b.attacker); // until the GM picks, raiders leave the map as it was
        if (el.name === 'system' && b.system !== prevSystem) b.planet = '';
        if ((el.name === 'system' || el.name === 'planet') && (b.system !== prevSystem || b.planet !== prevPlanet)) {
          const s = sys(b.system), p = planetIn(b.system, b.planet);
          const owner = (p ? p.controller : s?.controller) || '';
          if (owner) {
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
    const val = el.dataset.type === 'number' ? Number(el.value) : el.value;
    // These change how the panel itself looks, so it is redrawn; for other fields it stays as typed.
    const reshapes = ['controller', 'color', 'hazard', 'icon', 'type', 'seat'].includes(key);
    const pre = S.liveSnap; S.liveSnap = null;
    mutate(`Edit ${objName(t)}`, d => {
      const o = targetObj(d, t);
      if (!o) return;
      if (key === 'controller' && (o.controller || '') !== val) addLog(d, `${o.name}: ${fName(o.controller)} → ${fName(val)} (changed by hand, not by a battle)`);
      if (key === 'hazard') {
        const defaults = Object.values(HAZARDS).map(h => h.label);
        if (!o.label || defaults.includes(o.label)) o.label = HAZARDS[val].label;
      }
      o[key] = val;
      // A capital's army decides its unique layout; "Not a capital" clears both.
      if (key === 'seat') { if (val) o.capital = true; else { delete o.capital; delete o.seat; } }
    }, { pre, panel: reshapes });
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
    const a = e.target.closest('[data-goto]');
    if (a) { e.preventDefault(); goTo(a.dataset.goto, a.dataset.planet); return; }
    const pinLink = e.target.closest('[data-pin]');
    if (pinLink) { e.preventDefault(); const p = D().pins.find(x => x.id === pinLink.dataset.pin); if (p) goToPin(p); return; }
    const b = e.target.closest('button');
    if (!b) return;
    if (b.dataset.retry !== undefined) { location.reload(); return; }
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
        if (gone) addLog(d, `Battle "${gone.title}" deleted (${fName(gone.attacker)} vs ${fName(gone.defender)}, ${gone.winner === 'draw' ? 'draw' : `${fName(gone[gone.winner])} won`})`);
        d.battles = d.battles.filter(x => x.id !== b.dataset.battleDel);
      });
    }
  });
}
