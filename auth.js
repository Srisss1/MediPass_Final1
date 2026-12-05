// Auth0 login (Authorization Code flow with PKCE, no client secret) for the MediPass single-page app.
// Tokens live in sessionStorage for the tab; only a non-secret profile (user id, email) is kept in
// localStorage so the app can still open offline. The REAL access check happens in the backend Worker.
(function () {
  const C = window.MEDIPASS_AUTH || {};
  const enabled = !!(C.domain && C.clientId && C.audience);
  const RK = 'https://medipass.app/roles', EK = 'https://medipass.app/email';
  const SK = 'mp_auth', LK = 'mp_last', PK = 'mp_pkce';
  const b64u = (buf) => btoa(String.fromCharCode(...new Uint8Array(buf))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
  const rand = (n) => b64u(crypto.getRandomValues(new Uint8Array(n)));
  const redirectUri = () => location.origin + location.pathname;
  const get = (k, s) => { try { return JSON.parse((s ? sessionStorage : localStorage).getItem(k)); } catch (e) { return null; } };
  const put = (k, v, s) => { try { (s ? sessionStorage : localStorage).setItem(k, JSON.stringify(v)); } catch (e) {} };
  const del = (k, s) => { try { (s ? sessionStorage : localStorage).removeItem(k); } catch (e) {} };
  function decode(jwt) {
    try { return JSON.parse(decodeURIComponent(escape(atob(jwt.split('.')[1].replace(/-/g, '+').replace(/_/g, '/'))))); } catch (e) { return null; }
  }
  let session = null, error = '';

  async function login() {
    const v = rand(48), state = rand(16);
    put(PK, { v, state }, true);
    const challenge = b64u(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(v)));
    const q = new URLSearchParams({ response_type: 'code', client_id: C.clientId, redirect_uri: redirectUri(), scope: 'openid profile email', audience: C.audience, code_challenge: challenge, code_challenge_method: 'S256', state });
    location.assign('https://' + C.domain + '/authorize?' + q);
  }
  async function handleCallback() {
    const p = new URLSearchParams(location.search);
    if (!p.has('code') && !p.has('error')) return null;
    const saved = get(PK, true); del(PK, true);
    history.replaceState({}, '', location.pathname);
    if (p.has('error')) throw new Error(p.get('error_description') || p.get('error'));
    if (!saved || p.get('state') !== saved.state) throw new Error('Login could not be verified. Please try again.');
    const r = await fetch('https://' + C.domain + '/oauth/token', {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ grant_type: 'authorization_code', client_id: C.clientId, code: p.get('code'), code_verifier: saved.v, redirect_uri: redirectUri() }),
    });
    if (!r.ok) throw new Error('Login failed (' + r.status + '). Please try again.');
    const t = await r.json();
    const a = decode(t.access_token) || {};
    if (!a.sub) throw new Error('Login failed: invalid token.');
    return { token: t.access_token, exp: Date.now() + (t.expires_in || 3600) * 1000, sub: String(a.sub), email: String(a[EK] || ''), roles: Array.isArray(a[RK]) ? a[RK].map(String) : [] };
  }
  const ready = (async () => {
    if (!enabled) return;
    try {
      session = await handleCallback();
      if (!session) { const s = get(SK, true); if (s && s.exp > Date.now() + 30000) session = s; }
      if (session) { put(SK, session, true); put(LK, { sub: session.sub, email: session.email }); }
    } catch (e) { error = e.message || 'Login failed.'; }
  })();

  window.MPAuth = {
    enabled, ready, login,
    get error() { return error; },
    token() { if (session && session.exp > Date.now() + 5000) return session.token; return null; },
    isAdmin() { return !!(this.token() && session.roles.includes('clinic_admin')); },
    user() { return session ? { sub: session.sub, email: session.email } : get(LK); },
    // 'online' = valid login; 'offline' = no network but a known user on this device; null = must log in
    mode() { if (this.token()) return 'online'; if (!navigator.onLine && get(LK)) return 'offline'; return null; },
    key() { const u = this.user(); return u && u.sub ? 'mp_' + u.sub : 'mp'; },
    expire() { session = null; del(SK, true); },
    logout() {
      session = null; del(SK, true);
      location.assign('https://' + C.domain + '/v2/logout?' + new URLSearchParams({ client_id: C.clientId, returnTo: redirectUri() }));
    },
  };
})();
