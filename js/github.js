// GitHub access: public reads without login, and multi-file commits for editors.
const API = 'https://api.github.com';

class GhError extends Error {
  constructor(message, status) { super(message); this.status = status; }
}

// fetch() that gives up after 30 seconds. onFail(error) may turn a timeout or network failure
// into a friendlier error; without it the original error is passed on.
const TIMEOUT_MS = 30000;
async function timedFetch(url, options, onFail) {
  const ctl = new AbortController();
  const timer = setTimeout(() => ctl.abort(), TIMEOUT_MS);
  try {
    return await fetch(url, { ...options, signal: ctl.signal });
  } catch (e) {
    throw onFail ? onFail(e) : e;
  } finally { clearTimeout(timer); }
}
// The JSON body of a reply; a failed reply becomes a GhError with the best message available.
async function readJson(res, messageOf) {
  const json = await res.json().catch(() => ({}));
  if (!res.ok) throw new GhError(messageOf(json) || res.statusText || `HTTP ${res.status}`, res.status);
  return json;
}

async function req(token, method, url, body) {
  const res = await timedFetch(API + url, {
    method,
    cache: 'no-store',
    headers: {
      Accept: 'application/vnd.github+json',
      'X-GitHub-Api-Version': '2022-11-28',
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
      ...(body ? { 'Content-Type': 'application/json' } : {}),
    },
    body: body ? JSON.stringify(body) : undefined,
  }, e => new GhError(e.name === 'AbortError' ? 'GitHub took too long to answer' : 'Failed to fetch', 0));
  return readJson(res, j => j.message);
}

function b64encode(text) {
  const bytes = new TextEncoder().encode(text);
  let bin = '';
  for (let i = 0; i < bytes.length; i += 0x8000) bin += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
  return btoa(bin);
}
function b64decode(b64) {
  const bin = atob(b64.replace(/\s/g, ''));
  return new TextDecoder().decode(Uint8Array.from(bin, c => c.charCodeAt(0)));
}

const R = d => `/repos/${d.owner}/${d.repo}`;
const enc = p => p.split('/').map(encodeURIComponent).join('/');

/** Public read (no login). Returns parsed JSON, or null if the file or branch doesn't exist. */
export async function rawGet(d, path) {
  const res = await timedFetch(`https://raw.githubusercontent.com/${d.owner}/${d.repo}/${encodeURIComponent(d.branch)}/${enc(path)}?t=${Date.now()}`, { cache: 'no-store' });
  if (res.status === 404) return null;
  if (!res.ok) throw new GhError(res.statusText, res.status);
  return res.json();
}

export async function checkAccess(token, d) {
  const user = await req(token, 'GET', '/user');
  let canPush = false;
  try {
    const r = await req(token, 'GET', R(d));
    canPush = !!(r.permissions && (r.permissions.push || r.permissions.admin || r.permissions.maintain));
  } catch (e) { if (e.status !== 404) throw e; }
  return { login: user.login, canPush };
}

/** Current commit of the data branch, or null if the branch doesn't exist yet. */
export async function getHead(token, d) {
  try {
    const j = await req(token, 'GET', `${R(d)}/git/ref/heads/${encodeURIComponent(d.branch)}`);
    return j.object.sha;
  } catch (e) {
    if (e.status === 404 || e.status === 409) return null;
    throw e;
  }
}

/** Read a JSON file at a commit (or branch). Returns null if missing. */
export async function apiGet(token, d, path, ref) {
  try {
    const j = await req(token, 'GET', `${R(d)}/contents/${enc(path)}?ref=${encodeURIComponent(ref || d.branch)}`);
    // Files over 1 MB come back without their content; fetch those by blob instead.
    if (j.encoding !== 'base64' && j.sha) return JSON.parse(b64decode((await req(token, 'GET', `${R(d)}/git/blobs/${j.sha}`)).content));
    return JSON.parse(b64decode(j.content));
  } catch (e) {
    if (e.status === 404) return null;
    throw e;
  }
}

/**
 * Commit several files at once on the data branch.
 * parent = the commit the editor started from; null creates the branch (with only these files).
 * Throws GhError with status 409 when someone else saved first.
 */
export async function commitFiles(token, d, files, message, parent) {
  const tree = Object.entries(files).map(([path, text]) => ({ path, mode: '100644', type: 'blob', content: text }));
  if (!parent) {
    let t;
    try {
      t = await req(token, 'POST', `${R(d)}/git/trees`, { tree });
    } catch (e) {
      // A brand-new repo with no commits: create the first file normally, then continue on top of it.
      if (e.status !== 409) throw e;
      const first = Object.keys(files)[0];
      await req(token, 'PUT', `${R(d)}/contents/${enc(first)}`, { message, content: b64encode(files[first]), branch: d.branch });
      const head = await getHead(token, d);
      const rest = { ...files }; delete rest[first];
      return Object.keys(rest).length ? commitFiles(token, d, rest, message, head) : head;
    }
    const c = await req(token, 'POST', `${R(d)}/git/commits`, { message, tree: t.sha, parents: [] });
    try {
      await req(token, 'POST', `${R(d)}/git/refs`, { ref: `refs/heads/${d.branch}`, sha: c.sha });
    } catch (e) {
      if (e.status === 422) throw new GhError('Branch was created by someone else', 409);
      throw e;
    }
    return c.sha;
  }
  const pc = await req(token, 'GET', `${R(d)}/git/commits/${parent}`);
  const t = await req(token, 'POST', `${R(d)}/git/trees`, { base_tree: pc.tree.sha, tree });
  const c = await req(token, 'POST', `${R(d)}/git/commits`, { message, tree: t.sha, parents: [parent] });
  try {
    await req(token, 'PATCH', `${R(d)}/git/refs/heads/${encodeURIComponent(d.branch)}`, { sha: c.sha, force: false });
  } catch (e) {
    if (e.status === 422 || e.status === 409) throw new GhError('Someone else saved first', 409);
    throw e;
  }
  return c.sha;
}

/* ---------- "Log in with GitHub" (device flow through the login helper) ---------- */
async function proxyPost(proxy, path, body) {
  const res = await timedFetch(proxy.replace(/\/$/, '') + path, {
    method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body),
  }, e => new GhError(e.name === 'AbortError' ? 'The login helper took too long to answer' : "Couldn't reach the login helper. Check your connection and try again.", 0));
  return readJson(res, j => j.error_description || j.message);
}
export function deviceStart(auth) {
  return proxyPost(auth.proxy, '/login/device/code', { client_id: auth.clientId });
}
export async function devicePoll(auth, start, signal) {
  let wait = (start.interval || 5) * 1000;
  const until = Date.now() + (start.expires_in || 900) * 1000;
  while (Date.now() < until) {
    // Wake early when cancelled, so closing the dialog stops polling at once.
    await new Promise(r => {
      const done = () => { clearTimeout(t); signal?.removeEventListener('abort', done); r(); };
      const t = setTimeout(done, wait);
      signal?.addEventListener('abort', done);
    });
    if (signal?.aborted) throw new GhError('Cancelled', 0);
    const j = await proxyPost(auth.proxy, '/login/oauth/access_token', {
      client_id: auth.clientId, device_code: start.device_code,
      grant_type: 'urn:ietf:params:oauth:grant-type:device_code',
    });
    if (j.access_token) return j.access_token;
    if (j.error === 'slow_down') wait += 5000;
    else if (j.error && j.error !== 'authorization_pending') throw new GhError(j.error_description || j.error, 400);
  }
  throw new GhError('The code expired. Try again.', 0);
}
