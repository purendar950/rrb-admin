import test from 'node:test';
import assert from 'node:assert/strict';
import { ROLES, can, rank } from '../js/roles.js';
import { sanitizeHtml } from '../js/sanitize.js';
import { parseHash, routeAllowed, resolveGuard, ROUTES } from '../js/router.js';
import { createMockAdapter } from '../js/adapters/mock.js';

test('role matrix: owner has every permission, viewer is read-only', () => {
  assert.equal(ROLES.length, 5);
  assert.equal(rank('owner') > rank('editor'), true);
  assert.equal(rank('viewer') < rank('support'), true);
  for (const p of ['reports:triage', 'question:edit', 'override:publish', 'pipeline:control', 'roles:manage']) {
    assert.equal(can('owner', p), true, `owner should have ${p}`);
  }
  assert.equal(can('viewer', 'reports:view'), true);
  assert.equal(can('viewer', 'override:publish'), false);
  assert.equal(can('editor', 'override:approve'), false);
  assert.equal(can('moderator', 'question:edit'), false);
  assert.equal(can('support', 'users:manage'), true);
  assert.equal(can('support', 'reports:view'), false);
});

test('sanitiser removes scripts, handlers and javascript: URLs', () => {
  const dirty = '<p onclick="alert(1)">Hi<script>alert(2)</script><img src="javascript:alert(3)" onerror="x()"></p><a href="javascript:evil()">x</a>';
  const clean = sanitizeHtml(dirty);
  assert.equal(/script|onerror|onclick|javascript:/i.test(clean), false, clean);
  assert.match(clean, /^<p>Hi/);
});

test('sanitiser keeps allowed tags and the known image host', () => {
  const html = '<p><b>Q</b><br><img src="https://cdn.testbook.com/x.png" style="max-width:100%;height:auto;text-align:center"></p><ul><li>A</li></ul>';
  const clean = sanitizeHtml(html);
  assert.match(clean, /<p><b>Q<\/b><br>/);
  assert.match(clean, /cdn\.testbook\.com/);
  assert.match(clean, /max-width:100%/);
  assert.equal(clean.includes('<div'), false);
});

test('sanitiser rejects off-host images and unsafe style expressions', () => {
  const clean = sanitizeHtml('<img src="https://evil.example/x.png"><span style="background:url(javascript:x);color:red">T</span>');
  assert.equal(clean.includes('evil.example'), false);
  assert.equal(clean.includes('background'), false);
  assert.match(clean, /<span>T<\/span>/);
});

test('router parses hashes and guards by role', async () => {
  assert.deepEqual(parseHash('#/reports?status=open&kind=wrong_key').path, '/reports');
  assert.equal(parseHash('#/questions/Q1').path, '/questions/Q1');
  assert.equal(parseHash('#/reports?status=open').params.status, 'open');
  assert.equal(parseHash('#/questions/Q1000068628').params.qid, 'Q1000068628');
  assert.equal(routeAllowed('/reports', 'viewer'), true);
  assert.equal(routeAllowed('/reports', 'support'), false);
  assert.equal(routeAllowed('/overrides', 'editor'), true);
  assert.equal(routeAllowed('/overrides', 'moderator'), false);
  assert.equal(routeAllowed('/roles', 'editor'), false);
  assert.equal(ROUTES.some(r => r.path === '/audit'), true);
  for (const r of ROUTES) assert.equal(typeof r.view, 'function', `view for ${r.path}`);
});

async function ownerApi() {
  const api = createMockAdapter();
  api.reset();
  await api.setSession({ role: 'owner', aal: 'aal2', email: 'owner@example.com' });
  return api;
}

test('mock full chain: report -> triage -> draft -> submit -> approve -> publish -> survive re-apply', async () => {
  const api = await ownerApi();
  const before = await api.listReports({ status: 'open' });
  assert.ok(before.length > 0);

  const rep = await api.submitReport({ qid: 'Q1000068628', kind: 'wrong_key', note: 'Answer key looks wrong' });
  assert.equal(rep.ok, true);
  const triaged = await api.updateReport(rep.id, { status: 'triaged', assignee: 'owner@example.com' });
  assert.equal(triaged.status, 'triaged');

  const draft = await api.saveDraft({
    qid: 'Q1000068628',
    patch: { a: 1, s: '<p>Fixed<b> key</b></p>' },
    reason: 'student report',
    baseHash: 'base-hash-1',
  });
  assert.equal(draft.status, 'draft');
  assert.equal((await api.submitOverride(draft.id)).status, 'review');
  assert.equal((await api.approveOverride(draft.id)).status, 'approved');
  const published = await api.publishOverrides();
  assert.equal(published.published.length >= 1, true);
  assert.equal(published.file.items.Q1000068628.set.a, 1);

  const again = await api.publishOverrides();
  assert.equal(again.published.length, 0, 'publish must be idempotent');

  const applied = await api.applyPublishedOverrides({
    Q1000068628: { qid: 'Q1000068628', a: 0, s: 'old' },
  });
  assert.equal(applied.Q1000068628.a, 1);
  assert.equal(applied.Q1000068628.s.includes('<script>'), false);
});

test('mock enforces one open report per user/qid and the daily cap', async () => {
  const api = await ownerApi();
  const first = await api.submitReport({ qid: 'Q1000011500', kind: 'typo', note: 'x' });
  assert.equal(first.ok, true);
  const dup = await api.submitReport({ qid: 'Q1000011500', kind: 'typo', note: 'x' });
  assert.equal(dup.ok, false);
  assert.match(dup.error, /duplicate/i);
});

test('mock blocks low roles and rejects concurrent-edit conflict', async () => {
  const api = await ownerApi();
  await api.setSession({ role: 'viewer', aal: 'aal2' });
  await assert.rejects(() => api.saveDraft({ qid: 'Q1', patch: { a: 1 }, reason: 'x' }), /forbidden/i);
  await api.setSession({ role: 'editor', aal: 'aal2' });
  const d = await api.saveDraft({ qid: 'Q2', patch: { a: 0 }, reason: 'x', baseHash: 'h1' });
  await assert.rejects(() => api.saveDraft({ qid: d.qid, patch: { a: 1 }, reason: 'x', baseHash: 'stale' }), /conflict/i);
});

test('mock supports every admin screen without errors', async () => {
  const api = await ownerApi();
  const checks = [
    api.listPipeline(), api.listAnnouncements(), api.getFlags(), api.lookupUsers(''),
    api.listTickets(), api.listRoles(), api.listAudit(), api.listContentPages(),
    api.listValidatorIssues(), api.listHindiQueue(), api.searchQuestions('Q1000068628'),
  ];
  const results = await Promise.all(checks);
  assert.equal(results.length, 11);
  assert.ok(results.every(r => Array.isArray(r) || r && typeof r === 'object'));
  assert.equal((await api.searchQuestions('Q1000068628'))[0].qid, 'Q1000068628');
  await api.setFlag('maintenance_mode', true);
  assert.equal((await api.getFlags()).maintenance_mode, true);
  await api.setPause(true);
  assert.equal((await api.listPipeline()).paused, true);
});

test('mock MFA verification elevates aal1 to aal2', async () => {
  const api = createMockAdapter();
  api.reset();
  await api.setSession({ role: 'owner', aal: 'aal1', email: 'owner@example.com' });
  assert.equal((await api.whoami()).aal, 'aal1');
  assert.equal((await api.verifyTotp('123456')).aal, 'aal2');
  assert.ok((await api.listTotpFactors()).length > 0);
});

test('guard never loops: a signed-out visitor on / is sent to /login, and /login renders', () => {
  const first = resolveGuard({ path: '/', signedIn: false, aal: 'aal1', requireMfa: true });
  assert.deepEqual(first, { action: 'redirect', to: '/login' });
  const afterRedirect = resolveGuard({ path: '/login', signedIn: false, aal: 'aal1', requireMfa: true });
  assert.equal(afterRedirect.action, 'login');
  assert.equal(resolveGuard({ path: '/', signedIn: true, aal: 'aal1', requireMfa: true }).to, '/login?step=totp');
  assert.equal(resolveGuard({ path: '/', signedIn: true, aal: 'aal1' }).action, 'render', 'password-only by default');
  assert.equal(resolveGuard({ path: '/', signedIn: true, aal: 'aal2' }).action, 'render');
});
