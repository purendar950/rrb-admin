import test from 'node:test';
import assert from 'node:assert/strict';

globalThis.__ADMIN_ENV__ = {
  SUPABASE_URL: 'https://sb.test', SUPABASE_SERVICE_ROLE_KEY: 'svc-key',
  GITHUB_REPO: 'purendar950/rrb-mock-practice', GITHUB_BRANCH: 'main',
  ADMIN_ORIGIN: 'https://admin.test', STUDENT_ORIGIN: 'https://student.test',
  INTERNAL_SECRET: 'internal-secret', GITHUB_TOKEN: 'token',
};

let calls = [];
let getFlagsValue = [{ value: false }];
let indexText = '';
let chunkText = '';

globalThis.fetch = async (url, opts = {}) => {
  const u = String(url);
  calls.push({ u, method: opts.method || 'GET', body: opts.body ? JSON.parse(opts.body) : null });
  const json = (data, status = 200) => new Response(JSON.stringify(data), { status, headers: { 'Content-Type': 'application/json' } });
  if (u.includes('/auth/v1/user')) return json({ id: 'u1', email: 'owner@example.com' });
  if (u.includes('admin-index.ndjson')) return new Response(indexText);
  if (u.includes('/contents/')) return json({ content: btoa(chunkText), sha: 'abc' });
  if (u.includes('/rest/v1/')) {
    if ((opts.method || 'GET') === 'GET') {
      if (u.includes('feature_flags')) return json(getFlagsValue);
      return json([]);
    }
    return json([{ ok: true }]);
  }
  if (u.includes('/actions/runs')) return json({ workflow_runs: [] });
  return json({ ok: true });
};

const { handlers } = await import('../supabase/functions/_shared/handlers.js');
const { serve } = await import('../supabase/functions/_shared/server.js');
const ctx = (body) => ({ body, user: { id: 'u1', email: 'owner@example.com' }, role: 'owner', aal: 'aal2', req: new Request('https://admin.test/') });

test('report-update reads ctx.body.patch (live adapter payload)', async () => {
  calls = [];
  await handlers['report-update'](ctx({ id: 'R1', patch: { status: 'triaged', assignee: 'a@b' } }));
  const patch = calls.find(c => c.method === 'PATCH' && c.u.includes('question_reports'));
  assert.ok(patch, 'a PATCH was sent');
  assert.deepEqual(patch.body, { status: 'triaged', assignee: 'a@b' });
});

test('flags-set updates an existing key with a scalar, without a conflicting POST', async () => {
  calls = [];
  getFlagsValue = [{ value: false }];
  await handlers['flags-set'](ctx({ key: 'ai_tutor_enabled', value: true }));
  const patch = calls.find(c => c.method === 'PATCH' && c.u.includes('feature_flags'));
  assert.ok(patch);
  assert.equal(patch.body.value, true);
  assert.equal(calls.some(c => c.method === 'POST' && c.u.includes('feature_flags')), false);
});

test('pipeline-status reports the real pause state', async () => {
  getFlagsValue = [{ value: { value: true } }];
  const state = await handlers['pipeline-status'](ctx({}));
  assert.equal(state.paused, true);
  getFlagsValue = [{ value: false }];
  assert.equal((await handlers['pipeline-status'](ctx({}))).paused, false);
});

test('question-get returns fields, baseHash and stats from the index/chunk', async () => {
  indexText = JSON.stringify({ qid: 'Q1000000001', path: 'chunks/examwise/rrb/alp/sample.js', exam: 'RRB ALP' }) + '\n';
  chunkText = 'window.MMH_TEST=[{"qs":[{"qid":"Q1000000001","q":"Q?","o":["a","b","c","d"],"a":1,"s":"S"}]}];';
  const q = await handlers['question-get'](ctx({ qid: 'Q1000000001' }));
  assert.equal(q.q, 'Q?');
  assert.equal(q.a, 1);
  assert.match(q.baseHash, /^[0-9a-f]{8}$/);
  assert.ok(q.stats);
});

test('notify rejects callers without the internal secret', async () => {
  const run = serve(handlers['notify'], { public: true, secret: true });
  const bad = await run(new Request('https://admin.test/', { method: 'POST', body: '{}' }));
  assert.equal(bad.status, 403);
});
