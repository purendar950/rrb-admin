import test from 'node:test';
import assert from 'node:assert/strict';

// Regression: the Supabase auth session and the admin UI cache must never share
// a localStorage key, or the UI cache overwrites {access_token} and every screen
// says "Not signed in" while the sidebar still shows the last role.

const store = () => ({ _d: {}, getItem(k) { return this._d[k] ?? null; }, setItem(k, v) { this._d[k] = String(v); }, removeItem(k) { delete this._d[k]; } });
globalThis.localStorage = store();
globalThis.sessionStorage = store();

const calls = [];
globalThis.fetch = async (url, opts = {}) => {
  calls.push({ url: String(url), auth: opts.headers?.Authorization || '' });
  if (String(url).includes('grant_type=refresh_token')) {
    return new Response(JSON.stringify({ access_token: 'fresh-token', refresh_token: 'r2', expires_in: 3600 }), { status: 200, headers: { 'Content-Type': 'application/json' } });
  }
  if (calls.filter(c => c.url.includes('/rest/v1/')).length === 1) {
    return new Response('expired', { status: 401 });
  }
  return new Response(JSON.stringify([{ ok: true }]), { status: 200, headers: { 'Content-Type': 'application/json' } });
};

const { createSupabaseAdapter, AUTH_SESSION_KEY } = await import('../js/adapters/supabase.js');
const { cachedSession } = await import('../js/auth.js');

const api = createSupabaseAdapter({ supabaseUrl: 'https://example.supabase.co', anonKey: 'anon' });

test('auth session key is separate from the UI cache key', async () => {
  await api.setSession({ access_token: 't1', refresh_token: 'r1', expires_at: Math.floor(Date.now() / 1000) + 3600, user: { id: 'u1' } });
  assert.equal(JSON.parse(localStorage.getItem(AUTH_SESSION_KEY)).access_token, 't1');
  assert.equal(cachedSession().signedIn, false, 'UI cache must not read the auth session as its own');
  assert.notEqual(AUTH_SESSION_KEY, 'rrb_admin_session');
});

test('an expired access token is refreshed once and the request retried', async () => {
  calls.length = 0;
  await api.listReports({});
  const rest = calls.filter(c => c.url.includes('/rest/v1/'));
  assert.equal(rest.length, 2, 'original request + retry');
  assert.equal(rest[0].auth, 'Bearer t1');
  assert.equal(calls.some(c => c.url.includes('grant_type=refresh_token')), true);
  assert.equal(rest[1].auth, 'Bearer fresh-token', 'retry uses the refreshed token');
  assert.equal(JSON.parse(localStorage.getItem(AUTH_SESSION_KEY)).access_token, 'fresh-token');
});
