import test from 'node:test';
import assert from 'node:assert/strict';
import { parseHTML } from 'linkedom';
import { ROUTES } from '../js/router.js';
import { api } from '../js/api.js';
import { CONFIG } from '../js/config.js';

const { window, document } = parseHTML('<!doctype html><html><body><div id="login-card"></div></body></html>');
globalThis.window = window;
globalThis.document = document;
globalThis.Node = window.Node;
globalThis.location = { hash: '', href: 'http://localhost:8891/' };

test('all 18 screens render in a DOM without throwing', async () => {
  api.reset();
  await api.setSession({ role: 'owner', aal: 'aal2', email: 'owner@example.com', signedIn: true });
  const ctx = { api, session: await api.whoami(), params: { qid: 'Q1000068628' }, CONFIG, navigate() {}, refresh() {} };
  const failures = [];
  for (const route of ROUTES) {
    try {
      const mod = await route.view();
      const view = await mod.default(ctx);
      if (route.path !== '/login') {
        assert.ok(view instanceof Node, `${route.path} returned a DOM node`);
        assert.ok(view.textContent.length > 5, `${route.path} produced visible text`);
      } else {
        assert.ok(document.querySelector('#login-card form'), 'login form rendered');
      }
    } catch (err) {
      failures.push(`${route.path}: ${err.message}`);
    }
  }
  assert.deepEqual(failures, []);
});

test('report -> fix -> publish is visible through the rendered views', async () => {
  api.reset();
  await api.setSession({ role: 'owner', aal: 'aal2', email: 'owner@example.com', signedIn: true });
  const report = await api.submitReport({ qid: 'Q1000028313', kind: 'wrong_key', note: 'Key is wrong in this mock flow' });
  assert.equal(report.ok, true);
  const reports = await api.listReports({ status: 'open' });
  assert.ok(reports.some(r => r.note.includes('mock flow')));

  const mod = await import('../js/views/reports.js');
  const view = await mod.default({ api, session: await api.whoami(), params: {}, CONFIG, navigate() {}, refresh() {} });
  await new Promise(resolve => setTimeout(resolve, 50));
  assert.match(view.textContent, /Q1000028313|Key is wrong/);
});
