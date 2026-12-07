// Pop-up dialogs (log in, menu, new campaign, randomize, full change log) and entering or leaving edit mode.
import * as gh from './github.js';
import { THEMES } from './themes.js';
import { raceById, emblem } from './races.js';
import { generateCampaign, LENGTHS, SHAPES, PLANET_MAPS, CAPITALS } from './randomize.js';
import { $, cleanText, esc, isObj, slugify, today } from './util.js';
import { SECTOR_BOUNDS } from './rules.js';
import { addLog, archived, D, entry, loc, me, resetHistory, S, setMe, setToken, site, token } from './state.js';
import { normalize, syncOwnership } from './data.js';
import { field, logItems, logTime, toast } from './ui.js';
import { loadJournal } from './journal.js';
import { fit } from './view.js';
import { renderTop, setDirty } from './render-bars.js';
import { render } from './render.js';
import { goSector } from './nav.js';
import { mutate } from './edit.js';
import { dropUnsavedIndex, exportJson, loadCampaign, loadIndex, pickSlug, setArchived } from './campaign.js';

// Check with GitHub that the login may edit this repository, then reload so editing starts from the newest copy.
async function ensureAccess() {
  if (me) return true;
  try {
    setMe(await gh.checkAccess(token, loc));
  } catch (e) {
    if (e.status === 401) { setToken(null); toast('Your login has expired. Log in again.'); loginDialog(); return false; }
    toast(e.status ? `GitHub answered with error ${e.status}. Try again in a minute.` : "Couldn't reach GitHub. Check your connection and try again."); return false;
  }
  if (!me.canPush) { toast(`${me.login} can't edit ${loc.owner}/${loc.repo}. Ask the campaign owner to invite you as a collaborator.`); setMe(null); return false; }
  if (!S.dirty) {
    try {
      const slug = S.slug;
      await loadIndex();
      if (S.index.length) await loadCampaign(S.index.some(c => c.slug === slug) ? slug : pickSlug());
    } catch (e) { console.warn('Reload before editing failed; keeping the current copy', e); }
    if (S.loadError) { render(); toast(`${S.loadError} Editing stays off until it loads.`); return false; }
  }
  return true;
}

// The Edit button: log in if needed, check access, then switch the edit tools on.
export async function enterEdit() {
  if (S.loadFailed || (S.loadError && !S.index.length)) { toast(`${S.loadError || 'This campaign did not load.'} Editing stays off until it loads, so nothing gets overwritten.`); return; }
  if (archived()) { toast('This campaign is archived and read-only. Unarchive it from the menu first.'); return; }
  if (!token) return loginDialog();
  if (!(await ensureAccess())) return;
  if (archived()) { render(); toast('This campaign is archived and read-only. Unarchive it from the menu first.'); return; }
  S.edit = true;
  S.tool = 'select';
  if (!S.index.length) { render(); newCampaignDialog(); return; }
  if (S.needsBranch && S.legacy) { S.changes = ['Move campaign to its own branch']; setDirty(true); }
  render();
  toast(`Editing as ${me.login}. Changes stay on this device until you press Save.`);
}

// The Done button: tools off; unsaved changes stay until saved or cancelled.
export function exitEdit() {
  S.edit = false; S.laneStart = null; S.battleDraft = null;
  render();
  if (S.dirty) toast('You still have unsaved changes. Press Edit, then Save, to publish them.');
}

// Log in with GitHub (device code, when the site has a login helper) or with a pasted token.
function loginDialog() {
  const dlg = $('#dlg');
  const auth = site.auth;
  const oauth = auth.clientId && auth.proxy;
  const repoName = `${loc.owner}/${loc.repo}`;
  const classic = 'https://github.com/settings/tokens/new?scopes=public_repo&description=Warmaps';
  const fine = `https://github.com/settings/personal-access-tokens/new?name=Warmaps&description=${encodeURIComponent(`Edit campaigns in ${repoName}`)}&target_name=${encodeURIComponent(loc.owner)}&expires_in=90&contents=write`;
  dlg.innerHTML = `<form method="dialog" id="login-form">
    <h2>Log in to edit</h2>
    <p class="muted">Anyone can view. To edit you need to be invited to <strong>${esc(repoName)}</strong> on GitHub.</p>
    ${oauth ? `<button type="button" class="primary block" data-oauth>Log in with GitHub</button><div id="device"></div>
      ${auth.appInstallUrl ? `<p class="muted small">Campaign owner, first time only: <a href="${esc(auth.appInstallUrl)}" target="_blank" rel="noopener">allow Warmaps on your repo</a>.</p>` : ''}` : ''}
    <details ${oauth ? '' : 'open'}><summary>${oauth ? 'Or use a GitHub token' : 'Get a GitHub token (once per device)'}</summary>
      <div class="tokenhelp">
        <p><strong>I was invited to this campaign:</strong> <a href="${classic}" target="_blank" rel="noopener">create a token here</a>. It's pre-filled; set <em>Expiration</em> to 90 days, press <em>Generate token</em> and copy it.</p>
        <p><strong>I own ${esc(repoName)}:</strong> <a href="${esc(fine)}" target="_blank" rel="noopener">create a token here</a>. Under <em>Repository access</em> pick only <em>${esc(loc.repo)}</em>, then <em>Generate token</em>.</p>
      </div>
      <label class="field"><span>Paste the token</span><input name="token" type="password" autocomplete="off" placeholder="ghp_… or github_pat_…"></label>
      <div class="row"><button value="ok" class="primary">Log in</button></div>
    </details>
    <p class="muted small">Your login is kept only in this browser. On a shared computer, use Menu → Log out when you're done.</p>
    <div class="row"><button value="cancel" formnovalidate>Cancel</button></div>
  </form>`;
  dlg.showModal();
  let abort = null;
  const oauthBtn = $('[data-oauth]', dlg);
  if (oauthBtn) oauthBtn.onclick = async () => {
    oauthBtn.disabled = true;
    const box = $('#device', dlg);
    try {
      const start = await gh.deviceStart(auth);
      box.innerHTML = `<div class="devicecode"><p>Enter this code on GitHub:</p><strong>${esc(start.user_code)}</strong><p><a class="button primary" href="${esc(start.verification_uri)}" target="_blank" rel="noopener">Open GitHub</a></p><p class="muted small" id="device-status">Waiting for you to approve…</p></div>`;
      try { await navigator.clipboard.writeText(start.user_code); $('#device-status').textContent = 'Code copied. Waiting for you to approve…'; } catch { /* clipboard blocked */ }
      abort = new AbortController();
      const t = await gh.devicePoll(auth, start, abort.signal);
      setToken(t);
      dlg.close('done');
      await enterEdit();
    } catch (e) {
      if (e.message !== 'Cancelled') box.innerHTML = `<p class="preview warn">${esc(e.message)}</p>`;
      oauthBtn.disabled = false;
    }
  };
  dlg.onclose = async () => {
    abort?.abort();
    if (dlg.returnValue !== 'ok') return;
    const t = String(new FormData($('#login-form')).get('token') || '').trim();
    if (!t) return;
    setToken(t);
    await enterEdit();
  };
}

// The Menu button.
export function menuDialog() {
  const dlg = $('#dlg');
  const e = entry();
  dlg.innerHTML = `<form method="dialog">
    <h2>Menu</h2>
    <div class="col">
      ${S.edit ? '<button value="new">New campaign…</button>' : ''}
      ${S.edit && e && e.status !== 'archived' ? '<button value="archive">Archive this campaign</button>' : ''}
      ${token && e?.status === 'archived' ? '<button value="unarchive">Unarchive this campaign</button>' : ''}
      <button value="share">Copy link to this campaign</button>
      <button value="export">Download campaign backup</button>
      ${S.edit ? '<button value="import">Restore from backup…</button>' : ''}
      ${S.edit ? '<button value="randomize" class="danger">Randomize campaign…</button>' : ''}
      ${token ? '<button value="logout">Log out</button>' : '<button value="login">Log in to edit</button>'}
      <a class="button" href="https://github.com/${esc(loc.owner)}/${esc(loc.repo)}/commits/${esc(loc.branch)}" target="_blank" rel="noopener">Change history on GitHub</a>
      <button value="cancel">Close</button>
    </div>
    <p class="muted small">Campaigns: ${esc(loc.owner)}/${esc(loc.repo)} (${esc(loc.branch)} branch)${me ? ` · signed in as ${esc(me.login)}` : ''}</p>
  </form>`;
  dlg.showModal();
  dlg.onclose = async () => {
    const v = dlg.returnValue;
    if (v === 'new') newCampaignDialog();
    if (v === 'archive' && confirm(`Archive "${D().meta.name}"? It becomes read-only for everyone. You can unarchive it later.`)) setArchived(true);
    if (v === 'unarchive' && await ensureAccess()) setArchived(false);
    if (v === 'share') { try { await navigator.clipboard.writeText(location.href); toast('Link copied.'); } catch { toast(location.href); } }
    if (v === 'export') exportJson();
    if (v === 'import') $('#import-file').click();
    if (v === 'randomize') randomizeDialog();
    if (v === 'login') loginDialog();
    if (v === 'logout') { setToken(null); if (S.edit) exitEdit(); renderTop(); toast('Logged out.'); }
  };
}

// Start a new, empty campaign (optionally with the same factions).
function newCampaignDialog() {
  const dlg = $('#dlg');
  dlg.innerHTML = `<form method="dialog" id="newc">
    <h2>New campaign</h2>
    <label class="field"><span>Name</span><input name="name" required placeholder="e.g. The Pariah Nexus"></label>
    ${D()?.factions.length ? `<label class="check"><input type="checkbox" name="copy" checked> Start with the same factions as "${esc(D().meta.name)}"</label>` : ''}
    <p class="muted small">The new campaign starts with an empty map. The current one stays as it is.</p>
    <div class="row"><button value="ok" class="primary">Create</button><button value="cancel" formnovalidate>Cancel</button></div>
  </form>`;
  dlg.showModal();
  dlg.onclose = () => {
    if (dlg.returnValue !== 'ok') return;
    const f = new FormData($('#newc'));
    const name = String(f.get('name') || '').trim();
    if (!name) return;
    if (S.dirty && !confirm('Your unsaved changes in this campaign will be lost. Continue?')) return;
    if (S.dirty) dropUnsavedIndex();
    let slug = slugify(name), n = 2;
    while (S.index.some(c => c.slug === slug)) slug = `${slugify(name)}-${n++}`;
    const factions = f.get('copy') === 'on' ? JSON.parse(JSON.stringify(D().factions)) : [];
    S.index.push({ slug, name, status: 'active', created: today() });
    S.indexDirty = true;
    S.slug = slug;
    S.data = normalize({ meta: { name, subtitle: '' }, factions });
    S.base = JSON.stringify(normalize({}));
    resetHistory(); S.changes = [`New campaign ${name}`];
    loadJournal();
    const url = new URL(location.href); url.searchParams.set('c', slug); url.hash = '';
    history.pushState(null, '', url);
    S.level = 'sector'; S.systemId = null; S.sel = null;
    setDirty(true);
    render(); fit();
    toast(factions.length ? 'Campaign created. Press Save to publish it.' : 'Campaign created. Add your armies in the Factions tab first, then build the map. Press Save to publish.');
  };
}

// Every entry in the campaign's change log.
export function fullLogDialog() {
  const dlg = $('#dlg');
  dlg.innerHTML = `<form method="dialog"><h2>All changes</h2><ul class="changelog">${logItems(D().log, logTime)}</ul><div class="row"><button value="close">Close</button></div></form>`;
  dlg.showModal();
}

// Replace the whole campaign with a random sector holding one faction per army profile.
function armyFactions() {
  const races = [...new Set(Object.values(THEMES).map(t => t.race).filter(Boolean))];
  return races.map(r => {
    const have = D().factions.find(f => f.race === r);
    const race = raceById(r);
    return have ? { ...have } : { id: r, name: race.name, color: race.color, race: r };
  });
}

// Ask for length, shape, planet maps and capitals, then replace the map with a random sector (undoable).
function randomizeDialog() {
  const dlg = $('#dlg'), facs = armyFactions();
  dlg.innerHTML = `<form method="dialog">
    <h2>Randomize campaign</h2>
    <p class="warn">This wipes everything in <strong>${esc(D().meta.name)}</strong>: systems, planets, lanes, pins, battles, painted ground and the change log. A new random sector takes its place.</p>
    <p>Armies placed, one home system each: ${facs.map(f => `<span class="chip" style="--c:${esc(f.color)}">${emblem(f.race, 13)}${esc(f.name)}</span>`).join(' ')}</p>
    <p class="muted small">Nothing is published until you press Save, and Cancel changes brings the old map back. Story journals keep their notes, but worlds from the old map show as unknown.</p>
    <div class="grid2">${field('Campaign length', `<select name="length">${Object.entries(LENGTHS).map(([k, v]) => `<option value="${k}" title="${esc(v.tip)}">${esc(v.label)}</option>`).join('')}</select>`)}${field('Sector shape', `<select name="shape">${Object.entries(SHAPES).map(([k, v]) => `<option value="${k}" title="${esc(v.tip)}">${esc(v.label)}</option>`).join('')}</select>`)}</div>
    <div class="grid2">${field('Planet maps', `<select name="maps">${Object.entries(PLANET_MAPS).map(([k, v]) => `<option value="${k}">${esc(v.label)}</option>`).join('')}</select>`)}${field('Capitals', `<select name="capitals">${Object.entries(CAPITALS).map(([k, v]) => `<option value="${k}">${esc(v.label)}</option>`).join('')}</select>`)}</div>
    <p class="muted small" id="rnd-tip"></p>
    <label class="check"><input type="checkbox" name="backup" checked> Download a backup of the current map first</label>
    <div class="row"><button value="go" class="danger">Wipe and randomize</button><button value="cancel">Keep my campaign</button></div>
  </form>`;
  const val = n => dlg.querySelector(`[name=${n}]`).value;
  const tip = () => { $('#rnd-tip').textContent = `${LENGTHS[val('length')].tip}; ${PLANET_MAPS[val('maps')].tip}; ${CAPITALS[val('capitals')].tip}. ${SHAPES[val('shape')].tip}.`; };
  dlg.querySelectorAll('select').forEach(x => x.addEventListener('change', tip));
  tip();
  dlg.showModal();
  dlg.onclose = () => {
    if (dlg.returnValue !== 'go') return;
    if (dlg.querySelector('input[name=backup]')?.checked) exportJson();
    const opts = { length: val('length'), shape: val('shape'), maps: val('maps'), capitals: val('capitals') };
    const made = generateCampaign(facs, SECTOR_BOUNDS, opts);
    goSector(); // leave any system or planet view first: those places are about to disappear
    mutate('Randomize campaign', d => {
      d.factions = facs; d.systems = made.systems; d.lanes = made.lanes; d.pins = made.pins; d.battles = []; d.log = []; d.gone = {};
      d.meta.subtitle = '';
      syncOwnership(d, false); // settle who holds each system now, so the log only records the randomize itself
      addLog(d, `Campaign randomized (${LENGTHS[opts.length].label}, ${SHAPES[opts.shape].label}): ${made.systems.length} systems, ${facs.map(f => f.name).join(', ')}`);
    }, { redraw: false });
    S.sel = null; fit(); render();
    toast(`New sector: ${made.systems.length} systems. Press Save to publish it, or Cancel changes to undo.`);
  };
}

// Menu → Restore from backup: replace the map with a downloaded campaign file (an undoable edit).
export async function restoreBackup(f) {
  try {
    const raw = JSON.parse(await f.text());
    const looksLikeCampaign = isObj(raw) && !raw.warmapsJournal && (Array.isArray(raw.systems) || Array.isArray(raw.factions));
    if (!looksLikeCampaign) { toast('That file is not a valid campaign backup (use Menu → Download backup to make one). Nothing was changed.'); return; }
    if (!confirm(`Replace the current map with the backup "${cleanText(raw.meta?.name) || 'Untitled'}" (${raw.systems?.length || 0} systems)? You can still Undo or Cancel changes before saving.`)) return;
    const data = normalize(raw);
    mutate('Restore campaign from backup', () => { data.log = [...(D().log || [])]; S.data = data; addLog(S.data, 'Campaign restored from a backup file'); }, { redraw: false });
    S.level = 'sector'; S.systemId = null; S.sel = null;
    render(); fit();
    toast('Restored. Press Save to publish it.');
  } catch { toast('That file is not a valid campaign backup.'); }
}
