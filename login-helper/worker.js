// Warmaps login helper (Cloudflare Worker).
// GitHub's login endpoints can't be called directly from a web page, so this relays exactly
// two of them for the "Log in with GitHub" button. It stores nothing and needs no secrets.
//
// Settings (Worker → Settings → Variables):
//   CLIENT_ID       the Client ID of your GitHub App (required)
//   ALLOWED_ORIGIN  e.g. https://mrmarauderw.github.io (recommended)

const ROUTES = new Set(['/login/device/code', '/login/oauth/access_token']);
// Only these fields are passed on to GitHub.
const FIELDS = ['client_id', 'scope', 'device_code', 'grant_type'];

export default {
  async fetch(request, env) {
    // A trailing slash in the setting would never match a browser's Origin header.
    const origin = (env.ALLOWED_ORIGIN || '*').replace(/\/+$/, '');
    const cors = {
      'Access-Control-Allow-Origin': origin,
      'Access-Control-Allow-Methods': 'POST, OPTIONS',
      'Access-Control-Allow-Headers': 'Content-Type',
      'Access-Control-Max-Age': '86400', // fewer preflight requests while the page polls
      'Vary': 'Origin',
    };
    const reply = (obj, status) => new Response(JSON.stringify(obj), { status, headers: { ...cors, 'Content-Type': 'application/json', 'Cache-Control': 'no-store' } });
    if (request.method === 'OPTIONS') return new Response(null, { status: 204, headers: cors });

    const { pathname } = new URL(request.url);
    if (request.method !== 'POST' || !ROUTES.has(pathname)) return reply({ error: 'not_found' }, 404);
    // Browsers on other sites are turned away here too, not only by CORS.
    const from = request.headers.get('Origin');
    if (origin !== '*' && from && from !== origin) return reply({ error: 'origin_not_allowed' }, 403);

    let body;
    try { body = await request.json(); } catch { body = {}; }
    if (!body || typeof body !== 'object') body = {};
    if (!env.CLIENT_ID || body.client_id !== env.CLIENT_ID) return reply({ error: 'unknown_client' }, 403);
    const fwd = {};
    for (const k of FIELDS) if (typeof body[k] === 'string') fwd[k] = body[k];

    let res;
    try {
      res = await fetch(`https://github.com${pathname}`, {
        method: 'POST',
        headers: { Accept: 'application/json', 'Content-Type': 'application/json', 'User-Agent': 'warmaps-login-helper' },
        body: JSON.stringify(fwd),
      });
    } catch {
      return reply({ error: 'github_unreachable', error_description: "The login helper couldn't reach GitHub. Try again in a minute." }, 502);
    }
    return new Response(await res.text(), { status: res.status, headers: { ...cors, 'Content-Type': 'application/json', 'Cache-Control': 'no-store' } });
  },
};
