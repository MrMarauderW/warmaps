// Warmaps login helper (Cloudflare Worker).
// GitHub's login endpoints can't be called directly from a web page, so this relays exactly
// two of them for the "Log in with GitHub" button. It stores nothing and needs no secrets.
//
// Settings (Worker → Settings → Variables):
//   CLIENT_ID       the Client ID of your GitHub App (required)
//   ALLOWED_ORIGIN  e.g. https://mrmarauderw.github.io (recommended)

const ROUTES = new Set(['/login/device/code', '/login/oauth/access_token']);

export default {
  async fetch(request, env) {
    const origin = env.ALLOWED_ORIGIN || '*';
    const cors = {
      'Access-Control-Allow-Origin': origin,
      'Access-Control-Allow-Methods': 'POST, OPTIONS',
      'Access-Control-Allow-Headers': 'Content-Type',
      'Vary': 'Origin',
    };
    if (request.method === 'OPTIONS') return new Response(null, { headers: cors });

    const { pathname } = new URL(request.url);
    if (request.method !== 'POST' || !ROUTES.has(pathname)) {
      return new Response(JSON.stringify({ error: 'not_found' }), { status: 404, headers: { ...cors, 'Content-Type': 'application/json' } });
    }

    let body;
    try { body = await request.json(); } catch { body = {}; }
    if (!env.CLIENT_ID || body.client_id !== env.CLIENT_ID) {
      return new Response(JSON.stringify({ error: 'unknown_client' }), { status: 403, headers: { ...cors, 'Content-Type': 'application/json' } });
    }

    const res = await fetch(`https://github.com${pathname}`, {
      method: 'POST',
      headers: { Accept: 'application/json', 'Content-Type': 'application/json', 'User-Agent': 'warmaps-login-helper' },
      body: JSON.stringify(body),
    });
    return new Response(await res.text(), { status: res.status, headers: { ...cors, 'Content-Type': 'application/json' } });
  },
};
