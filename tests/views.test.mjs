import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, existsSync } from 'node:fs';
import { ROUTES } from '../js/router.js';

const root = new URL('../', import.meta.url);

test('every route has a resolvable view module with a default function', async () => {
  for (const route of ROUTES) {
    const match = String(route.view).match(/import\('\.\/(views\/[^']+)'\)/);
    assert.ok(match, `${route.path} must lazy-import a view file`);
    assert.ok(existsSync(new URL(`js/${match[1]}`, root)), `missing js/${match[1]}`);
    const mod = await import(new URL(`js/${match[1]}`, root).href);
    assert.equal(typeof mod.default, 'function', `${match[1]} default export`);
  }
});

test('index.html loads only local modules and has strict headers', () => {
  const html = readFileSync(new URL('index.html', root), 'utf8');
  assert.match(html, /type="module" src="\.\/js\/main\.js"/);
  assert.match(html, /src="\.\/js\/boot-guard\.js"/);
  assert.match(html, /Content-Security-Policy/);
  assert.match(html, /frame-ancestors 'none'/);
  assert.equal(/<script(?![^>]*src=)/.test(html), false, 'no inline scripts');
  assert.equal(/<script[^>]+src="https:/.test(html), false, 'no remote script tags');
});

test('all screens referenced by the plan exist', () => {
  for (const name of ['overview', 'reports', 'questions', 'question-edit', 'overrides', 'validator', 'hindi',
    'pipeline', 'announcements', 'flags', 'users', 'support', 'roles', 'audit', 'settings', 'styleguide', 'login', 'not-authorised']) {
    assert.ok(existsSync(new URL(`js/views/${name}.js`, root)), `missing ${name}.js`);
  }
});

test('CSP is identical in index.html and _headers', () => {
  const html = readFileSync(new URL('index.html', root), 'utf8');
  const headers = readFileSync(new URL('_headers', root), 'utf8');
  const a = (html.match(/Content-Security-Policy" content="([^"]+)"/) || [])[1];
  const b = (headers.match(/Content-Security-Policy: (.+)/) || [])[1];
  assert.equal(a, b);
});

test('sanitiser host allow-list is aligned across all three implementations', () => {
  for (const file of ['js/sanitize.js', 'supabase/functions/_shared/sanitize.js', 'integrations/main-repo/scripts/sanitize_html.py']) {
    const text = readFileSync(new URL(file, root), 'utf8');
    for (const host of ['cdn.testbook.com', 'i.imgur.com', 'imgur.com', 'i.postimg.cc']) {
      assert.ok(text.includes(host), `${file} must allow ${host}`);
    }
  }
});
