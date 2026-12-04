// Minimal GitHub REST client: read and write one file in the repo.
const API = 'https://api.github.com';

async function req(token, method, url, body) {
  const res = await fetch(API + url, {
    method,
    cache: 'no-store',
    headers: {
      Accept: 'application/vnd.github+json',
      Authorization: `Bearer ${token}`,
      'X-GitHub-Api-Version': '2022-11-28',
      ...(body ? { 'Content-Type': 'application/json' } : {}),
    },
    body: body ? JSON.stringify(body) : undefined,
  });
  const json = await res.json().catch(() => ({}));
  if (!res.ok) {
    const err = new Error(json.message || res.statusText);
    err.status = res.status;
    throw err;
  }
  return json;
}

function b64encode(text) {
  const bytes = new TextEncoder().encode(text);
  let bin = '';
  for (let i = 0; i < bytes.length; i += 0x8000) {
    bin += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
  }
  return btoa(bin);
}

function b64decode(b64) {
  const bin = atob(b64.replace(/\s/g, ''));
  const bytes = Uint8Array.from(bin, c => c.charCodeAt(0));
  return new TextDecoder().decode(bytes);
}

const contentsUrl = r => `/repos/${r.owner}/${r.repo}/contents/${r.dataPath}`;

export async function checkAccess(token, repo) {
  const user = await req(token, 'GET', '/user');
  const r = await req(token, 'GET', `/repos/${repo.owner}/${repo.repo}`);
  return { login: user.login, canPush: !!(r.permissions && r.permissions.push) };
}

export async function getFile(token, repo) {
  const j = await req(token, 'GET', `${contentsUrl(repo)}?ref=${encodeURIComponent(repo.branch)}`);
  return { text: b64decode(j.content), sha: j.sha };
}

export async function putFile(token, repo, text, sha, message) {
  const body = { message, content: b64encode(text), branch: repo.branch };
  if (sha) body.sha = sha;
  const j = await req(token, 'PUT', contentsUrl(repo), body);
  return { sha: j.content.sha };
}
