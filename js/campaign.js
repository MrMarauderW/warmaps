// Loading campaigns from GitHub, saving them back (merging with anyone else's save), backups and archiving.
import * as gh from './github.js';
import { merge3 } from './merge.js';
import { $, cleanId, cleanText, download, esc, isObj, slugify, today } from './util.js';
import { archived, D, entry, loc, me, newestActive, resetHistory, S, settleView, setToken, site, STORY_VIEW, token } from './state.js';
import { normalize } from './data.js';
import { toast } from './ui.js';
import { loadJournal, markFresh } from './journal.js';
import { fit } from './view.js';
import { renderTop, setDirty } from './render-bars.js';
import { render } from './render.js';

// Where a campaign's file lives in the data repository.
const campaignPath = slug => `campaigns/${slug}.json`;

// Logged in: read through the API (sees the newest commit). Visitors: the public raw file.
async function readJson(path, ref) {
  return token ? gh.apiGet(token, loc, path, ref) : gh.rawGet(loc, path);
}

// A failed read must never look like "nothing saved yet": that path shows the old sample file,
// and saving over it would replace the real campaign. Failures set S.loadError and stop editing.
function loadMsg(e, what = 'the campaigns') {
  if (e instanceof SyntaxError) return `The data for ${what} on GitHub couldn't be read (the file looks damaged). Nothing was changed.`;
  if (e?.status === 403) return `GitHub refused to send ${what} (it may be rate-limiting this connection). Wait a minute and try again.`;
  if (e?.status) return `GitHub had a problem sending ${what} (error ${e.status}). Try again in a minute.`;
  return `Couldn't reach GitHub to load ${what}. Check your connection and try again.`;
}

// Load the list of campaigns (campaigns.json). With none saved yet, the old single-campaign file is brought in.
export async function loadIndex() {
  S.needsBranch = false;
  S.legacy = null;
  S.head = null;
  S.loadError = null;
  if (token) {
    try { S.head = await gh.getHead(token, loc); } catch (e) {
      if (e.status === 401) { setToken(null); S.loginExpired = true; } // read as a visitor instead
      else { console.warn(e); S.loadError = loadMsg(e); S.index = []; return; }
    }
  }
  let index = null;
  if (!(token && !S.head)) {
    try { index = await readJson('campaigns.json', S.head); } catch (e) { console.warn('Index load failed', e); S.loadError = loadMsg(e); S.index = []; return; }
    if (index != null && !Array.isArray(index)) { S.loadError = loadMsg(new SyntaxError('bad index'), 'the campaign list'); S.index = []; return; }
  }
  if (Array.isArray(index)) {
    S.index = index.filter(isObj).map(c => ({ ...c, slug: cleanId(c.slug), name: cleanText(c.name), status: c.status === 'archived' ? 'archived' : 'active', created: cleanText(c.created) })).filter(c => c.slug);
    return;
  }

  // Nothing saved on the data branch yet.
  S.needsBranch = !token || !S.head;
  S.index = [];
  if (!loc.external) {
    // First run: bring the older single-campaign file over as the first campaign.
    try {
      const r = await fetch(`${site.legacyDataPath}?v=${Date.now()}`, { cache: 'no-store' });
      if (r.ok) {
        const legacy = normalize(await r.json());
        const slug = slugify(legacy.meta.name) || 'campaign-1';
        S.index = [{ slug, name: legacy.meta.name, status: 'active', created: today() }];
        S.legacy = { slug, data: legacy };
      }
    } catch { /* no legacy file */ }
  }
}

// Load one campaign and make it the open one, with a fresh undo history and its journal.
export async function loadCampaign(slug) {
  S.slug = slug;
  S.loadFailed = false;
  if (S.loadError && !S.index.length) S.loadFailed = true;
  else S.loadError = null;
  let data = null;
  if (S.legacy?.slug === slug) data = JSON.parse(JSON.stringify(S.legacy.data));
  else {
    try { data = await readJson(campaignPath(slug), S.head); } catch (e) { console.warn(e); S.loadFailed = true; S.loadError = loadMsg(e, 'this campaign'); }
    if (data != null && !isObj(data)) { data = null; S.loadFailed = true; S.loadError = loadMsg(new SyntaxError('bad campaign'), 'this campaign'); }
  }
  S.data = normalize(data || { meta: { name: entry()?.name || 'Untitled campaign' } });
  S.base = JSON.stringify(S.data);
  S.baseIndex = JSON.stringify(S.index);
  resetHistory(); S.changes = [];
  S.sel = null; S.battleDraft = null; S.laneStart = null;
  setDirty(false);
  loadJournal();
  if (!STORY_VIEW && !S.loadFailed) markFresh();
  if (S.loadFailed && S.edit) S.edit = false;
}

// The campaign to open: the one in the address (?c=), else the newest active one, else any.
export function pickSlug() {
  const q = new URLSearchParams(location.search).get('c');
  if (q && S.index.some(c => c.slug === q)) return q;
  return (newestActive() || S.index[0])?.slug || null;
}

// Leaving a campaign with unsaved changes: an unsaved new campaign is dropped from the list, not published later.
export function dropUnsavedIndex() {
  S.index = JSON.parse(S.baseIndex || '[]');
  S.indexDirty = false;
}

// Switch to another campaign (asking first if there are unsaved changes).
export async function openCampaign(slug, { replace = false, fromHistory = false } = {}) {
  if (S.dirty && !confirm('You have unsaved changes in this campaign. Switch anyway and lose them?')) {
    if (fromHistory) { const u = new URL(location.href); u.searchParams.set('c', S.slug); history.pushState(null, '', u); }
    renderTop(); return;
  }
  if (S.dirty) dropUnsavedIndex();
  await loadCampaign(slug);
  const url = new URL(location.href);
  url.searchParams.set('c', slug);
  url.hash = '';
  history[replace ? 'replaceState' : 'pushState'](null, '', url);
  if (archived() && S.edit) S.edit = false;
  S.level = 'sector'; S.systemId = null;
  render(); fit();
  if (S.loadError) toast(S.loadError);
}

// The commit message: the unsaved changes, in words.
function commitMessage() {
  const uniq = [...new Set(S.changes)];
  const summary = uniq.length ? `${uniq.slice(0, 5).join('; ')}${uniq.length > 5 ? ` (+${uniq.length - 5} more)` : ''}` : 'update';
  return `campaign(${S.slug}): ${summary}${me ? `\n\nSaved by ${me.login}` : ''}`;
}

// The files a save writes: the campaign, and the campaign list when it changed.
function filesToSave() {
  const files = { [campaignPath(S.slug)]: JSON.stringify(D(), null, 2) + '\n' };
  const e = entry();
  if (e && e.name !== D().meta.name) { e.name = D().meta.name; S.indexDirty = true; }
  if (S.indexDirty || S.needsBranch) files['campaigns.json'] = JSON.stringify(S.index, null, 2) + '\n';
  return files;
}

// Save to GitHub. If someone else saved meanwhile, merge with theirs and try again.
export async function save() {
  if (!S.dirty) return;
  if (S.loadFailed) { toast('This campaign did not load properly, so saving is blocked to protect the copy on GitHub. Reload the page.'); return; }
  const btn = $('#btn-save');
  btn.disabled = true; btn.textContent = 'Saving…';
  try {
    let attempt = 0;
    for (;;) {
      try {
        S.head = await gh.commitFiles(token, loc, filesToSave(), commitMessage(), S.needsBranch ? null : S.head);
        break;
      } catch (e) {
        if (e.status !== 409 || attempt++ > 2) throw e;
        await mergeWithLatest();
      }
    }
    S.needsBranch = false; S.legacy = null; S.indexDirty = false;
    S.base = JSON.stringify(D()); S.baseIndex = JSON.stringify(S.index);
    S.changes = [];
    setDirty(false);
    const cf = S.lastConflicts || [];
    S.lastConflicts = [];
    if (cf.length) {
      const dlg = $('#dlg');
      dlg.innerHTML = `<form method="dialog"><h2>Saved, and merged with someone else's changes</h2><p>Someone saved while you were editing. Both sets of changes were combined. These details were changed by both of you; <strong>your version was kept</strong> each time:</p><ul class="changelog">${cf.map(c => `<li>${esc(c)}</li>`).join('')}</ul><p class="muted small">If that's wrong, fix it and save again.</p><div class="row"><button value="ok" class="primary">OK</button></div></form>`;
      dlg.showModal();
    } else if (S.merged) toast('Saved. Someone else saved meanwhile; both sets of changes were combined.');
    else toast('Saved. Viewers see it within about 5 minutes.');
    S.merged = false;
  } catch (e) {
    if (e.status === 401 || e.status === 403) toast('GitHub refused the save. Your login may have expired or lacks write access. Log in again.');
    else if (!e.status && !(e.message === 'Failed to fetch' || /too long/.test(e.message))) toast('Save failed: GitHub sent back an answer the site could not read. Your changes are still here; press Save again in a minute.');
    else if (!e.status) toast(`Save failed: couldn't reach GitHub${/too long/.test(e.message) ? ' (it took too long to answer)' : ''}. Your changes are still here; check your connection and press Save again.`);
    else toast(`Save failed: GitHub answered with error ${e.status}. Your changes are still here; try Save again in a minute.`);
  } finally {
    btn.disabled = false; btn.textContent = 'Save';
  }
}

// Combine my changes with the newest copy on GitHub (mine win where we both changed the same thing).
async function mergeWithLatest() {
  const head = await gh.getHead(token, loc);
  const theirsRaw = head ? await gh.apiGet(token, loc, campaignPath(S.slug), head) : null;
  const theirs = normalize(theirsRaw || JSON.parse(S.base));
  const theirsIndex = (head && await gh.apiGet(token, loc, 'campaigns.json', head)) || [];
  const conflicts = [];
  const merged = normalize(merge3(JSON.parse(S.base), D(), theirs, '', conflicts));
  S.merged = true;
  const indexConflicts = [];
  const mergedIndex = merge3(JSON.parse(S.baseIndex || '[]'), S.index, theirsIndex, '', indexConflicts);
  S.data = merged; S.index = mergedIndex; S.head = head; S.needsBranch = !head;
  S.indexDirty = true;
  S.base = JSON.stringify(theirs); S.baseIndex = JSON.stringify(theirsIndex);
  settleView();
  render();
  S.lastConflicts = (S.lastConflicts || []).concat(conflicts.map(c => describeConflict(c, [D(), theirs])),
    indexConflicts.map(c => describeConflict(c, [S.index, theirsIndex], 'campaign list')));
}

// Turn a merge conflict into a sentence: names (looked up in my copy, then theirs) and both values.
function describeConflict(c, roots, rootName = 'campaign') {
  const parts = String(c.path).split('.').filter(Boolean);
  const names = [];
  for (const root of roots) {
    const found = [];
    let node = root;
    for (const p of parts) {
      if (Array.isArray(node)) node = node.find(x => x.id === p || x.slug === p);
      else node = node?.[p];
      if (node && typeof node === 'object' && (node.name || node.title || node.label)) found.push(node.name || node.title || node.label);
    }
    if (found.length > names.length) names.splice(0, names.length, ...found);
  }
  const field = parts[parts.length - 1];
  const label = { controller: 'owner', name: 'name', notes: 'notes', title: 'title', winner: 'result', third: 'third army', label: 'label', status: 'status' }[field] || field;
  const show = v => (v == null || v === '' ? '(empty)' : typeof v === 'object' ? (v.name || v.title || v.label || 'details') : String(v)).slice(0, 80);
  const where = names.join(' › ') || rootName;
  if (c.kind === 'iDeleted') return `${where}: you deleted it, but they had edited it. Your deletion was kept.`;
  if (c.kind === 'theyDeleted') return `${where}: they deleted it, but you had edited it. Your copy was kept.`;
  return `${where}, ${label}: you had "${show(c.mine)}", they had "${show(c.theirs)}". Yours was kept.`;
}

// Menu → Download campaign backup.
export function exportJson() {
  download(`${S.slug || 'campaign'}.json`, JSON.stringify(D(), null, 2) + '\n');
}

// Cancel changes: back to the last save.
export async function discardChanges() {
  const n = S.changes.length;
  if (!confirm(`Throw away ${n ? `${n} unsaved change${n === 1 ? '' : 's'}` : 'your unsaved changes'}? The campaign goes back to how it was at the last save. This can't be undone.`)) return;
  const savedIndex = JSON.parse(S.baseIndex || '[]');
  const stillExists = savedIndex.some(c => c.slug === S.slug) || S.legacy?.slug === S.slug;
  S.index = savedIndex;
  S.indexDirty = false;
  S.changes = []; resetHistory(); S.battleDraft = null; S.laneStart = null;
  if (stillExists) {
    S.data = normalize(JSON.parse(S.base));
  } else {
    // An unsaved new campaign: go back to the one that was open before.
    const slug = pickSlug() || savedIndex[0]?.slug;
    if (slug) { await loadCampaign(slug); const url = new URL(location.href); url.searchParams.set('c', slug); history.replaceState(null, '', url); }
  }
  if (S.legacy && S.needsBranch && S.edit) S.legacy = { ...S.legacy, data: normalize(JSON.parse(S.base)) };
  settleView();
  setDirty(false);
  render();
  toast('Changes thrown away.');
}

// Archive (read-only for everyone) or unarchive the open campaign. This saves straight away.
export async function setArchived(flag) {
  const e = entry();
  if (!e) return;
  // Archiving is a save, so it would publish any other edits too: say so first.
  const pending = S.changes.length;
  if (S.dirty && pending && !confirm(`${flag ? 'Archiving' : 'Unarchiving'} saves the campaign, including your ${pending} unsaved change${pending === 1 ? '' : 's'}. Publish ${pending === 1 ? 'it' : 'them'} too?`)) return;
  const before = { status: e.status, archived: e.archived, changes: S.changes.slice(), dirty: S.dirty, indexDirty: S.indexDirty };
  e.status = flag ? 'archived' : 'active';
  if (flag) e.archived = today(); else delete e.archived;
  S.indexDirty = true;
  S.changes.push(flag ? 'Archive campaign' : 'Unarchive campaign');
  S.dirty = true;
  await save();
  if (S.dirty) {
    // The save failed: put the campaign back exactly as it was, still editable.
    e.status = before.status;
    if (before.archived) e.archived = before.archived; else delete e.archived;
    S.changes = before.changes; S.indexDirty = before.indexDirty;
    setDirty(before.dirty);
    render();
    return;
  }
  if (flag && S.edit) S.edit = false;
  if (flag && !S.dirty) {
    const next = newestActive();
    if (next) { await openCampaign(next.slug); toast(`Archived. Now showing ${next.name}.`); return; }
  }
  render();
}
