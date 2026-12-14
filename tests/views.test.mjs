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
