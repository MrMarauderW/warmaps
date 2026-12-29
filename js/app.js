// Start-up and wiring: buttons, tabs, keyboard shortcuts, address bar, army theme, then load the campaign.
import { THEMES, themeIds, themeId, setTheme } from './themes.js';
import { $, clamp, esc, onMotionChange, safeDecode, store } from './util.js';
import { hasGround } from './rules.js';
import { D, loc, planetIn, S, STORY_VIEW, sys } from './state.js';
import { normalize } from './data.js';
import { toast } from './ui.js';
import { castData, chan, journalKey, loadJournal, openStory } from './journal.js';
import { applyVB, fit, onZoomRedraw, setSheet, zoom } from './view.js';
import { renderMap } from './render-map.js';
import { renderToolbar, renderTop, TOOLS } from './render-bars.js';
import { renderPanel, toggleStory, toggleTimeline } from './render-panel.js';
import { markLongCards } from './render-timeline.js';
import { render } from './render.js';
import { startWarp } from './warp.js';
import { goPlanet, goSector, goSystem, select } from './nav.js';
import { deleteItem, redo, undo } from './edit.js';
import { discardChanges, loadCampaign, loadIndex, openCampaign, pickSlug, save } from './campaign.js';
import { enterEdit, exitEdit, menuDialog, restoreBackup } from './dialogs.js';
import { wireMapInput } from './input-map.js';
import { wirePanelInput } from './input-panel.js';

onZoomRedraw(() => renderMap(true));

// Switch army profile: colours, chart style and the journal's wording. Only this browser sees it.
function applyTheme(id, { announce = false } = {}) {
  setTheme(id);
  document.body.dataset.theme = themeId();
  store.set('warmaps.theme', themeId());
  $('meta[name=theme-color]').content = THEMES[themeId()].chart.bg; // the browser's own bar, on phones
  const t = $('#theme');
  t.innerHTML = themeIds.map(k => `<option value="${k}" ${k === themeId() ? 'selected' : ''} title="${esc(THEMES[k].tip)}">${esc(THEMES[k].name)}</option>`).join('');
  t.title = `Your army: ${THEMES[themeId()].tip}. Changes the look and your Story journal, only for you.`;
  if (D()) render();
  // Each army has its own warp behind the timeline.
  if (S.timelineOpen) startWarp($('#warp'));
  if (announce) toast(`Army set to ${THEMES[themeId()].name}. This changes only your view; the campaign is the same for everyone.`);
}

/* ---------- the story window ---------- */
chan?.addEventListener('message', e => {
  const m = e.data || {};
  if (!STORY_VIEW && m.type === 'hello' && m.key === journalKey()) castData();
  if (STORY_VIEW && m.type === 'data' && m.key === journalKey()) { S.data = normalize(m.data); renderTop(); renderPanel(); }
});

window.addEventListener('storage', e => {
  if (e.key === journalKey()) { loadJournal(); if (S.tab === 'story' || S.storyOpen) renderPanel(); if (!STORY_VIEW && S.data) renderMap(); }
  if (e.key === 'warmaps.theme' && e.newValue && e.newValue !== themeId()) applyTheme(e.newValue);
});

/* ---------- map, buttons and toolbar ---------- */
wireMapInput();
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
  const pb = e.target.closest('[data-paint]');
  if (pb) { S.paintFaction = pb.dataset.paint; renderToolbar(); }
  const bb = e.target.closest('[data-brush]');
  if (bb) { S.brush = bb.dataset.brush === 'fill' ? 'fill' : Number(bb.dataset.brush); renderToolbar(); }
});

$('#palette').addEventListener('change', e => {
  if (e.target.id === 'pin-faction') S.pinFaction = e.target.value;
  if (e.target.id === 'pin-hazard') S.pinHazard = e.target.value;
});

$('#crumbs').addEventListener('click', e => {
  if (e.target.closest('[data-go="sector"]')) goSector();
  if (e.target.closest('[data-go="system"]')) goSystem(S.systemId);
});

$('#campaign').addEventListener('change', e => openCampaign(e.target.value));
$('#btn-edit').addEventListener('click', () => (S.edit ? exitEdit() : enterEdit()));
$('#btn-save').addEventListener('click', () => save());
$('#btn-discard').addEventListener('click', discardChanges);
$('#btn-menu').addEventListener('click', menuDialog);

/* ---------- side panel tabs and the phone bottom sheet ---------- */
// Tabs follow the usual tab-list keys: arrows move between them.
document.querySelector('.tabs').addEventListener('keydown', e => {
  if (!['ArrowLeft', 'ArrowRight', 'Home', 'End'].includes(e.key)) return;
  const tabs = [...document.querySelectorAll('.tabs [data-tab]')].filter(b => b.offsetParent);
  let i = tabs.findIndex(b => b.dataset.tab === S.tab);
  i = e.key === 'Home' ? 0 : e.key === 'End' ? tabs.length - 1 : (i + (e.key === 'ArrowRight' ? 1 : -1) + tabs.length) % tabs.length;
  e.preventDefault(); S.tab = tabs[i].dataset.tab; renderPanel(); tabs[i].focus();
});

document.querySelector('.tabs').addEventListener('click', e => {
  const b = e.target.closest('[data-tab]');
  if (b) { S.tab = b.dataset.tab; if (document.body.dataset.sheet === 'peek') setSheet('half'); renderPanel(); }
});

let swipe = null;

for (const el of [$('#sheet-handle'), document.querySelector('.tabs')]) {
  el.addEventListener('pointerdown', e => { swipe = { y: e.clientY }; });
  el.addEventListener('pointerup', e => {
    if (!swipe) return;
    const dy = e.clientY - swipe.y; swipe = null;
    if (Math.abs(dy) < 30) return;
    const order = ['peek', 'half', 'full'];
    const i = order.indexOf(document.body.dataset.sheet || 'peek');
    setSheet(order[clamp(i + (dy < 0 ? 1 : -1), 0, 2)]);
    e.preventDefault();
  });
}

$('#sheet-handle').addEventListener('click', () => {
  const order = ['peek', 'half', 'full'];
  const cur = document.body.dataset.sheet || 'peek';
  setSheet(order[(order.indexOf(cur) + 1) % order.length]);
});

/* ---------- address bar: #system/planet and ?c=campaign ---------- */
window.addEventListener('hashchange', () => {
  const [hs, hp] = safeDecode(location.hash.slice(1)).split('/');
  if (hs && hp && planetIn(hs, hp)) goPlanet(hs, hp);
  else if (hs && sys(hs)) goSystem(hs);
  else if (!hs && S.level !== 'sector') goSector();
});

window.addEventListener('popstate', () => {
  let c = new URLSearchParams(location.search).get('c');
  // Back to an address with no campaign in it: that's the campaign the site opens by default.
  if (!c && S.slug) { const saved = JSON.parse(S.baseIndex || '[]'); c = (saved.find(x => x.status !== 'archived') || saved[0])?.slug || null; }
  if (c && c !== S.slug && S.index.some(x => x.slug === c)) openCampaign(c, { replace: true, fromHistory: true });
  else if (c !== S.slug && S.slug) { const u = new URL(location.href); u.searchParams.set('c', S.slug); history.replaceState(null, '', u); }
});

/* ---------- side panel input, backups and keyboard shortcuts ---------- */
$('#import-file').addEventListener('change', e => {
  const f = e.target.files[0];
  e.target.value = '';
  if (f) restoreBackup(f);
});

wirePanelInput();

document.addEventListener('focusin', e => { const t = e.target; if (t?.matches?.('input, textarea')) t.dataset.orig = t.value; });

document.addEventListener('keydown', e => {
  const ae = document.activeElement;
  const typing = /^(INPUT|TEXTAREA|SELECT)$/.test(ae?.tagName);
  const textEntry = typing && (ae.tagName === 'TEXTAREA' || (ae.tagName === 'INPUT' && /^(text|search|number|date|)$/.test(ae.type)));
  if (e.key === 'Escape' && S.timelineOpen && !$('#dlg').open && (!typing || $('#timeline-view').contains(ae))) { toggleTimeline(false); $('#btn-timeline').focus(); return; }
  if (e.key === 'Escape' && S.storyOpen && !$('#dlg').open && (!typing || $('#story-drawer').contains(ae))) { toggleStory(false); $('#btn-story').focus(); return; }
  const k = e.key.toLowerCase();
  // Ctrl+S works from any field: the field's edit is committed first. Text fields keep their own Ctrl+Z/Y.
  if (S.edit && typing && !$('#dlg').open && (e.ctrlKey || e.metaKey)) {
    if (k === 's') { e.preventDefault(); ae.blur(); save(); return; }
    // In a text field the browser's own text undo wins, unless nothing was typed there yet.
    const untouched = !textEntry || ae.value === ae.dataset.orig;
    if (untouched && (k === 'z' || k === 'y')) { e.preventDefault(); ae.blur(); (k === 'y' || e.shiftKey) ? redo() : undo(); return; }
  }
  // Escape leaves a side-panel field, so the map shortcuts work again.
  if (S.edit && typing && k === 'escape' && !$('#dlg').open && $('#panel').contains(ae)) { ae.blur(); return; }
  if (!S.edit && !typing && !$('#dlg').open && k === 'escape' && !S.storyOpen && !S.timelineOpen) {
    if (S.level === 'planet') goSystem(S.systemId); else if (S.level === 'system') goSector(); else if (S.sel) select(null);
    return;
  }
  if (!S.edit || typing || $('#dlg').open) return;
  if ((e.ctrlKey || e.metaKey) && k === 'z') { e.preventDefault(); e.shiftKey ? redo() : undo(); return; }
  if ((e.ctrlKey || e.metaKey) && k === 'y') { e.preventDefault(); redo(); return; }
  if ((e.ctrlKey || e.metaKey) && k === 's') { e.preventDefault(); save(); return; }
  if (k === 'escape') { S.laneStart = null; S.tool = 'select'; select(null); renderToolbar(); return; }
  if ((k === 'delete' || k === 'backspace') && S.sel) { deleteItem(S.sel.kind, S.sel.id); return; }
  const tool = TOOLS.find(t => t.key === k && t.levels.includes(S.level));
  if (tool && !e.ctrlKey && !e.metaKey) { S.tool = tool.id; S.laneStart = null; renderToolbar(); renderMap(); }
});

// Leaving with unsaved changes asks first.
window.addEventListener('beforeunload', e => { if (S.dirty) { e.preventDefault(); e.returnValue = ''; } });
window.addEventListener('resize', applyVB);
// What fits on a timeline card changes with the window and once an army's font has loaded.
const recheckCards = () => { if (S.timelineOpen) markLongCards($('#timeline-panel')); };
window.addEventListener('resize', recheckCards);
document.fonts?.addEventListener?.('loadingdone', recheckCards);
/* ---------- story drawer and army choice ---------- */
$('#btn-story').addEventListener('click', () => toggleStory());
$('#drawer-close').addEventListener('click', () => toggleStory(false));
$('#btn-timeline').addEventListener('click', () => toggleTimeline());
// On the timeline the mouse wheel scrolls along the line (sideways), except inside a text box or list.
$('#timeline-panel').addEventListener('wheel', e => {
  const sc = e.target.closest('.tlv-scroll');
  if (!sc || e.ctrlKey || e.shiftKey || Math.abs(e.deltaX) > Math.abs(e.deltaY) || e.target.closest('textarea, select')) return;
  // Over a card that doesn't fit the screen (tall edit-mode cards on a small screen), the wheel scrolls up and down.
  if (sc.scrollHeight > sc.clientHeight + 1 && e.target.closest('.tlv-card')) return;
  e.preventDefault();
  // Firefox can report the wheel in lines or pages instead of pixels.
  sc.scrollLeft += e.deltaY * (e.deltaMode === 1 ? 40 : e.deltaMode === 2 ? sc.clientWidth : 1);
}, { passive: false });
$('#drawer-pop').addEventListener('click', () => { toggleStory(false); openStory(); });
$('#theme').addEventListener('change', e => applyTheme(e.target.value, { announce: true }));
applyTheme(store.get('warmaps.theme') || 'original');

// Redraw when the visitor switches reduced motion on or off, so animations stop or start straight away.
onMotionChange(() => render());

/* ---------- start ---------- */
(async function init() {
  setSheet('peek');
  try { await loadIndex(); } catch (e) { console.error(e); }
  const slug = pickSlug();
  if (!slug) {
    S.data = normalize({ meta: { name: loc.external ? `${loc.owner}'s campaigns` : 'Warmaps' } });
    S.base = JSON.stringify(S.data);
    render(); fit();
    if (!S.loadError) $('#panel').innerHTML = '<h2>No campaigns yet</h2><p class="muted">Log in, then start your first campaign.</p>';
    else toast(S.loadError);
    return;
  }
  await loadCampaign(slug);
  if (S.loadError) toast(S.loadError);
  else if (S.loginExpired) toast('Your GitHub login has expired, so you are viewing as a visitor. Log in again to edit.');
  const hash = safeDecode(location.hash.slice(1));
  const [hs, hp] = hash.split('/');
  if (hs && sys(hs)) {
    S.level = 'system'; S.systemId = hs;
    const hpl = hp && planetIn(hs, hp);
    if (hpl && hasGround(hpl)) { S.level = 'planet'; S.planetId = hp; }
    else if (hpl) S.sel = { kind: 'planet', id: hp, sys: hs }; // gas giant: show it selected in its system
  }
  render();
  if (STORY_VIEW) { chan?.postMessage({ type: 'hello', key: journalKey() }); return; }
  fit();
})();
