import test from 'node:test';
import assert from 'node:assert/strict';
import { parseHTML } from 'linkedom';

// Reproduces the first production blank page: a signed-out visitor must land on
// the login form after exactly one redirect, not bounce render <-> navigate forever.
globalThis.ADMIN_CONFIG = {
  mode: 'supabase', supabaseUrl: 'https://example.supabase.co', anonKey: 'anon',
  adminOrigin: 'http://localhost', functionsBase: 'https://example.supabase.co/functions/v1',
};

const { window, document } = parseHTML('<!doctype html><html><head></head><body><div id="app"></div></body></html>');
globalThis.window = window;
globalThis.document = document;
globalThis.Node = window.Node;
const store = () => ({ _d: {}, getItem(k) { return this._d[k] ?? null; }, setItem(k, v) { this._d[k] = String(v); }, removeItem(k) { delete this._d[k]; } });
globalThis.localStorage = store();
globalThis.sessionStorage = store();
globalThis.matchMedia = () => ({ matches: false });
globalThis.scrollTo = () => {};
globalThis.fetch = async () => { throw new Error('network disabled in test'); };

let hash = '#/';
let hashReads = 0;
Object.defineProperty(globalThis, 'location', {
  configurable: true,
  value: new Proxy({ href: 'http://localhost/', origin: 'http://localhost', pathname: '/' }, {
    get(target, key) {
      if (key === 'hash') { hashReads++; return hash; }
      return target[key];
    },
    set(target, key, value) {
      if (key === 'hash') {
        hash = value;
        queueMicrotask(() => window.dispatchEvent(new window.Event('hashchange')));
      } else target[key] = value;
      return true;
    },
  }),
});

await import('../js/main.js');
await new Promise(resolve => setTimeout(resolve, 250));

test('signed-out visitor reaches the login form without a redirect loop', () => {
  const loginCard = document.getElementById('login-card');
  assert.ok(loginCard, 'login card exists');
  assert.match(loginCard.textContent, /rrb-admin/, 'login screen rendered');
  assert.equal(hash, '#/login');
  assert.ok(hashReads < 20, `location.hash read ${hashReads} times (loop would be thousands)`);
});

// main.js starts a 30-minute idle timer; do not wait for it in tests.
test.after(() => setTimeout(() => process.exit(0), 10));
