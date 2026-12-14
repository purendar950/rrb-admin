import { rest, github, commitFile, writeAudit, notify, json, envGet } from './server.js';
import { sanitizePatch } from './sanitize.js';

const pick = (body, keys) => Object.fromEntries(keys.filter(k => body[k] !== undefined).map(k => [k, body[k]]));
const uid = ctx => ctx.user?.id || null;
const email = ctx => ctx.user?.email || 'unknown';

async function audit(ctx, action, type, id, before = {}, after = {}) {
  await writeAudit({ actor: uid(ctx), action, targetType: type, targetId: String(id), before, after });
}

async function rebuildOverridesFile(ctx) {
  const rows = await rest('GET', 'question_overrides', 'status=eq.published&select=qid,patch,reason,author,base_hash,created_at&order=created_at.asc');
  const items = {};
  for (const r of rows) {
    items[r.qid] = { set: sanitizePatch(r.patch), reason: r.reason || '', by: r.author, at: r.created_at, base_hash: r.base_hash };
  }
  const content = JSON.stringify({ version: 3, updated: new Date().toISOString(), items }, null, 2) + '\n';
  await commitFile('data-overrides.json', content, `admin: publish overrides (${rows.length} questions)`);
  await rest('POST', 'pipeline_events', '', { kind: 'sync', status: 'success', summary: { published: rows.length, source: 'override-publish' } });
  await notify(`✅ Published ${rows.length} question override(s).`);
  return { published: rows.length, items };
}


function sortDeep(value) {
  if (Array.isArray(value)) return value.map(sortDeep);
  if (value && typeof value === 'object') return Object.fromEntries(Object.keys(value).sort().map(k => [k, sortDeep(value[k])]));
  return value;
}

function canonicalHash(question) {
  // Loose canonical hash: stable enough to detect upstream text changes.
  let hash = 5381;
  const text = JSON.stringify(sortDeep(question));
  for (let i = 0; i < text.length; i++) hash = ((hash << 5) + hash + text.charCodeAt(i)) | 0;
  return (hash >>> 0).toString(16).padStart(8, '0');
}

async function questionBaseHash(qid) {
  const found = await handlers['question-get']({ body: { qid }, user: { id: 'service' }, role: 'owner' });
  return found?.baseHash || '';
}

export const handlers = {
  'admin-whoami': async ctx => ({ signedIn: true, role: ctx.role, aal: ctx.aal, email: email(ctx) }),

  'admin-verify-totp': async ctx => {
    // Supabase Auth performs MFA verification directly (/auth/v1/mfa/.../verify).
    // This endpoint exists only to tell old clients to migrate.
    return json({ error: 'use Supabase MFA verify endpoint' }, 410);
  },

  'report-submit': async ctx => {
    const b = ctx.body;
    if (!/^Q\d+$/.test(String(b.qid || ''))) return json({ error: 'invalid qid' }, 400);
    if (!['wrong_key','typo','hindi','image','other'].includes(b.kind)) return json({ error: 'invalid kind' }, 400);
    const note = String(b.note || '').slice(0, 500);
    try {
      const rows = await rest('POST', 'question_reports', '', {
        qid: b.qid, user_id: uid(ctx), kind: b.kind, note,
        context: pick(b.context || {}, ['exam','mock','shown','order']),
      });
      return { ok: true, id: rows[0]?.id };
    } catch (err) {
      if (/duplicate|unique/i.test(String(err.message))) return { ok: false, error: 'duplicate: you already have an open report' };
      if (/rate limit/i.test(String(err.message))) return { ok: false, error: 'rate limit: 20 per day' };
      throw err;
    }
  },
  'report-update': async ctx => {
    const id = ctx.body.id;
    const patch = ctx.body.patch || pick(ctx.body, ['status','resolution','assignee']);
    const before = await rest('GET', 'question_reports', `id=eq.${id}&select=status,assignee,resolution`);
    const rows = await rest('PATCH', 'question_reports', `id=eq.${id}`, pick(patch, ['status','resolution','assignee']));
    await audit(ctx, 'report.update', 'question_reports', id, before[0] || {}, rows[0] || {});
    return rows[0] || { ok: true };
  },

  'override-save-draft': async ctx => {
    const b = ctx.body;
    if (!/^Q\d+$/.test(String(b.qid || ''))) return json({ error: 'invalid qid' }, 400);
    const patch = sanitizePatch(b.patch);
    if (!Object.keys(patch).length) return json({ error: 'empty patch' }, 400);
    const latest = await rest('GET', 'question_overrides', `qid=eq.${encodeURIComponent(b.qid)}&select=base_hash,version&order=version.desc&limit=1`);
    const baseHash = b.baseHash || (await questionBaseHash(b.qid));
    if (latest[0]?.base_hash && baseHash && latest[0].base_hash !== baseHash) {
      return json({ error: 'conflict: question changed since you opened it' }, 409);
    }
    const rows = await rest('POST', 'question_overrides', '', {
      qid: b.qid, patch, hide: !!b.hide, reason: String(b.reason || '').slice(0, 500),
      status: 'draft', base_hash: String(baseHash || latest[0]?.base_hash || ''), author: uid(ctx),
      version: (latest[0]?.version || 0) + 1,
    });
    await audit(ctx, 'override.save_draft', 'question_overrides', rows[0].id, {}, { qid: b.qid, patch });
    return rows[0];
  },
  'override-submit': async ctx => {
    const rows = await rest('PATCH', 'question_overrides', `id=eq.${ctx.body.id}&status=eq.draft`, { status: 'review' });
    if (!rows.length) return json({ error: 'only a draft can be submitted' }, 400);
    await audit(ctx, 'override.submit', 'question_overrides', ctx.body.id, { status: 'draft' }, { status: 'review' });
    return rows[0];
  },
  'override-approve': async ctx => {
    const rows = await rest('GET', 'question_overrides', `id=eq.${ctx.body.id}&select=*`);
    if (!rows.length || rows[0].status !== 'review') return json({ error: 'only a review can be approved' }, 400);
    if (rows[0].author === uid(ctx) && ctx.role !== 'owner') return json({ error: 'forbidden: cannot approve your own change' }, 403);
    const updated = await rest('PATCH', 'question_overrides', `id=eq.${ctx.body.id}`, { status: 'approved', reviewer: uid(ctx) });
    await audit(ctx, 'override.approve', 'question_overrides', ctx.body.id, { status: 'review' }, { status: 'approved' });
    return updated[0];
  },
  'override-reject': async ctx => {
    const rows = await rest('PATCH', 'question_overrides', `id=eq.${ctx.body.id}`, { status: 'rejected', reason: `Rejected: ${String(ctx.body.reason || 'no reason').slice(0,300)}` });
    await audit(ctx, 'override.reject', 'question_overrides', ctx.body.id, {}, { status: 'rejected' });
    return rows[0];
  },
  'override-publish': async ctx => rebuildOverridesFile(ctx),
  'override-revert': async ctx => {
    const rows = await rest('PATCH', 'question_overrides', `id=eq.${ctx.body.id}&status=eq.published`, { status: 'reverted' });
    if (!rows.length) return json({ error: 'only a published override can be reverted' }, 400);
    await audit(ctx, 'override.revert', 'question_overrides', ctx.body.id, { status: 'published' }, { status: 'reverted' });
    return rebuildOverridesFile(ctx);
  },

  'pipeline-status': async ctx => {
    const events = await rest('GET', 'pipeline_events', 'select=*&order=at.desc&limit=20');
    let runs = events.map(e => ({ id: e.run_id || e.id, kind: e.kind, status: e.status, at: e.at, summary: e.summary, runUrl: e.run_url }));
    try {
      const gh = await github('GET', '/actions/runs?per_page=10');
      runs = (gh.workflow_runs || []).map(r => ({
        id: String(r.id), kind: /deploy/i.test(r.name) ? 'deploy' : 'sync',
        status: r.status === 'completed' ? (r.conclusion === 'success' ? 'success' : 'failed') : 'running',
        at: r.created_at, duration: Math.round((Date.parse(r.updated_at) - Date.parse(r.created_at)) / 1000),
        runUrl: r.html_url, summary: {},
      }));
    } catch { /* GitHub unavailable: fall back to recorded events */ }
    const pausedRows = await rest('GET', 'feature_flags', 'key=eq.sync_paused&select=value').catch(() => []);
    const raw = pausedRows[0]?.value;
    const paused = !!(raw && typeof raw === 'object' && 'value' in raw ? raw.value : raw);
    return { paused, runs };
  },
  'pipeline-trigger-sync': async ctx => {
    const active = await github('GET', '/actions/runs?status=in_progress&per_page=5').catch(() => ({ workflow_runs: [] }));
    if ((active.workflow_runs || []).length) return json({ error: 'a workflow is already running' }, 409);
    await github('POST', '/actions/workflows/sync-mmh-data.yml/dispatches', {
      ref: envGet('GITHUB_BRANCH') || 'main',
      inputs: { force_recheck: String(!!ctx.body.force_recheck) },
    });
    await audit(ctx, 'pipeline.trigger_sync', 'pipeline_events', 'sync-mmh-data.yml');
    await notify('🔄 Manual data sync started from admin panel.');
    return { started: true };
  },
  'pipeline-pause': async ctx => {
    const value = !!ctx.body.value;
    await github('PATCH', '/actions/variables/SYNC_PAUSED', { value: String(value), name: 'SYNC_PAUSED' }).catch(() => {});
    const rows = await rest('PATCH', 'feature_flags', 'key=eq.sync_paused', { value, updated_by: uid(ctx) });
    if (!rows.length) await rest('POST', 'feature_flags', '', { key: 'sync_paused', value, updated_by: uid(ctx) });
    await audit(ctx, 'pipeline.pause', 'pipeline_events', 'SYNC_PAUSED', {}, { value });
    return { paused: value };
  },
  'pipeline-webhook': async ctx => {
    // HMAC verified by the caller wrapper using the raw body (see index.js).
    const event = ctx.req.headers.get('x-github-event') || 'workflow_run';
    const run = ctx.body.workflow_run || ctx.body;
    await rest('POST', 'pipeline_events', '', {
      kind: /deploy/i.test(run.name || event) ? 'deploy' : 'sync',
      status: run.conclusion === 'success' ? 'success' : 'failed',
      run_url: run.html_url || null,
      run_id: String(run.id || ''),
      summary: { conclusion: run.conclusion || 'unknown', event },
    }).catch(() => {});
    if (run.conclusion && run.conclusion !== 'success') await notify(`❌ ${run.name || event} failed: ${run.html_url || ''}`);
    return { ok: true };
  },
  'pipeline-revert': async ctx => {
    // Restores a single file from a chosen commit's parent and opens a PR (never force-push).
    const sha = String(ctx.body.sha || '');
    const path = String(ctx.body.path || 'data-overrides.json');
    if (!/^[0-9a-f]{7,40}$/i.test(sha)) return json({ error: 'invalid sha' }, 400);
    const commit = await github('GET', `/commits/${sha}`);
    const parent = commit.parents?.[0]?.sha;
    if (!parent) return json({ error: 'no parent commit' }, 400);
    const before = await github('GET', `/contents/${path}?ref=${parent}`).catch(() => null);
    const branch = `revert/${sha.slice(0, 8)}`;
    await github('POST', '/git/refs', { ref: `refs/heads/${branch}`, sha });
    if (before?.content) {
      await github('PUT', `/contents/${path}`, {
        message: `Revert ${sha.slice(0,8)} for ${path}`, content: before.content, sha: (await github('GET', `/contents/${path}`)).sha, branch,
      });
    }
    const pr = await github('POST', '/pulls', { title: `Revert ${sha.slice(0,8)}`, head: branch, base: 'main', body: 'Generated by rrb-admin. Review before merging.' });
    await audit(ctx, 'pipeline.revert', 'pipeline_events', sha, {}, { pr: pr.number });
    return { pr: pr.number, url: pr.html_url };
  },

  'announce-publish': async ctx => {
    const b = ctx.body;
    const existing = b.id ? await rest('GET', 'announcements', `id=eq.${b.id}&select=*`) : [];
    const row = {
      title: String(b.title || '').slice(0, 200), body: String(b.body || '').slice(0, 8000),
      kind: ['info','update','maintenance'].includes(b.kind) ? b.kind : 'info',
      audience: b.audience || ['all'], starts_at: b.startsAt || new Date().toISOString(),
      ends_at: b.endsAt || null, pinned: !!b.pinned, created_by: uid(ctx),
    };
    const out = existing.length
      ? await rest('PATCH', 'announcements', `id=eq.${b.id}`, row)
      : await rest('POST', 'announcements', '', row);
    await audit(ctx, 'announcement.save', 'announcements', b.id || out[0]?.id, existing[0] || {}, out[0] || {});
    if (row.kind === 'maintenance') await notify(`⚠️ ${row.title}: ${row.body.slice(0,200)}`);
    return out[0] || { ok: true };
  },
  'announce-delete': async ctx => {
    await rest('DELETE', 'announcements', `id=eq.${ctx.body.id}`);
    await audit(ctx, 'announcement.delete', 'announcements', ctx.body.id);
    return { ok: true };
  },
  'flags-set': async ctx => {
    const before = await rest('GET', 'feature_flags', `key=eq.${ctx.body.key}&select=value`);
    // PATCH first, insert only when the key is new. A scalar value keeps the UI simple.
    let rows = await rest('PATCH', 'feature_flags', `key=eq.${ctx.body.key}`, { value: ctx.body.value, updated_by: uid(ctx) });
    if (!rows.length) rows = await rest('POST', 'feature_flags', '', { key: ctx.body.key, value: ctx.body.value, updated_by: uid(ctx) });
    await audit(ctx, 'flag.set', 'feature_flags', ctx.body.key, before[0] || {}, rows[0] || {});
    return { key: ctx.body.key, value: ctx.body.value };
  },
  'content-page-save': async ctx => {
    const { slug, body_md, title } = ctx.body;
    const before = await rest('GET', 'content_pages', `slug=eq.${slug}&select=body_md`);
    const rows = await rest('PATCH', 'content_pages', `slug=eq.${slug}`, { body_md: String(body_md || ''), title, updated_by: uid(ctx) });
    await audit(ctx, 'content_page.save', 'content_pages', slug, before[0] || {}, rows[0] || {});
    return rows[0] || { ok: true };
  },

  'user-lookup': async ctx => {
    const q = String(ctx.body.q || '').toLowerCase();
    const rows = await rest('GET', 'v_user_masked', 'select=*');
    return rows.filter(r => !q || [r.id, r.username, r.email_masked, r.full_name].some(v => String(v || '').toLowerCase().includes(q))).slice(0, 100);
  },
  'user-reset-progress': async ctx => {
    await rest('DELETE', 'attempts', `user_id=eq.${ctx.body.id}`);
    await audit(ctx, 'user.reset_progress', 'profiles', ctx.body.id, {}, { reason: ctx.body.reason || '' });
    return { ok: true };
  },
  'user-suspend': async ctx => {
    const r = await fetch(`${envGet('SUPABASE_URL')}/auth/v1/users/${ctx.body.id}`, {
      method: 'PUT', headers: { apikey: envGet('SUPABASE_SERVICE_ROLE_KEY'), Authorization: `Bearer ${envGet('SUPABASE_SERVICE_ROLE_KEY')}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({ ban_duration: ctx.body.suspended ? '876000h' : 'none' }),
    });
    if (!r.ok) throw new Error(`auth user update ${r.status}`);
    await audit(ctx, 'user.suspend', 'profiles', ctx.body.id, {}, { suspended: !!ctx.body.suspended, reason: ctx.body.reason || '' });
    return { ok: true };
  },
  'user-export': async ctx => {
    const rows = await rest('GET', 'profiles', `id=eq.${ctx.body.id}&select=*`);
    const attempts = await rest('GET', 'attempts', `user_id=eq.${ctx.body.id}&select=*`);
    await audit(ctx, 'user.export', 'profiles', ctx.body.id);
    return { exportedAt: new Date().toISOString(), user: rows[0] || null, attempts };
  },
  'user-delete': async ctx => {
    const r = await fetch(`${envGet('SUPABASE_URL')}/auth/v1/users/${ctx.body.id}`, {
      method: 'DELETE', headers: { apikey: envGet('SUPABASE_SERVICE_ROLE_KEY'), Authorization: `Bearer ${envGet('SUPABASE_SERVICE_ROLE_KEY')}` },
    });
    if (!r.ok) throw new Error(`auth user delete ${r.status}`);
    await audit(ctx, 'user.delete', 'profiles', ctx.body.id, {}, { reason: ctx.body.reason || '' });
    return { ok: true };
  },

  'support-reply': async ctx => {
    const rows = await rest('GET', 'support_tickets', `id=eq.${ctx.body.id}&select=notes`);
    const notes = rows[0]?.notes || [];
    notes.push({ at: new Date().toISOString(), by: email(ctx), text: String(ctx.body.text || '').slice(0, 1000) });
    const out = await rest('PATCH', 'support_tickets', `id=eq.${ctx.body.id}`, { notes, status: 'open' });
    await audit(ctx, 'support.reply', 'support_tickets', ctx.body.id, {}, { text: ctx.body.text });
    return out[0];
  },
  'support-status': async ctx => {
    const out = await rest('PATCH', 'support_tickets', `id=eq.${ctx.body.id}`, { status: ctx.body.status });
    await audit(ctx, 'support.status', 'support_tickets', ctx.body.id, {}, { status: ctx.body.status });
    return out[0];
  },
  'role-invite': async ctx => {
    const emailAddr = String(ctx.body.email || '').toLowerCase();
    if (!/^[^@]+@[^@]+\.[^@]+$/.test(emailAddr)) return json({ error: 'invalid email' }, 400);
    const created = await fetch(`${envGet('SUPABASE_URL')}/auth/v1/invite`, {
      method: 'POST',
      headers: { apikey: envGet('SUPABASE_SERVICE_ROLE_KEY'), Authorization: `Bearer ${envGet('SUPABASE_SERVICE_ROLE_KEY')}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: emailAddr }),
    });
    if (!created.ok) throw new Error(`invite failed ${created.status}`);
    const user = await created.json();
    const row = await rest('POST', 'admin_roles', '', { user_id: user.id, role: ctx.body.role || 'viewer', created_by: uid(ctx) });
    await audit(ctx, 'role.invite', 'admin_roles', user.id, {}, { email: emailAddr, role: ctx.body.role });
    await notify(`👤 New admin invited: ${emailAddr} (${ctx.body.role}).`);
    return row[0];
  },
  'role-change': async ctx => {
    const rows = await rest('PATCH', 'admin_roles', `user_id=eq.${ctx.body.userId}`, { role: ctx.body.role });
    await audit(ctx, 'role.change', 'admin_roles', ctx.body.userId, {}, { role: ctx.body.role });
    return rows[0];
  },
  'role-revoke': async ctx => {
    await rest('DELETE', 'admin_roles', `user_id=eq.${ctx.body.userId}`);
    await audit(ctx, 'role.revoke', 'admin_roles', ctx.body.userId);
    return { ok: true };
  },

  'validator-list': async ctx => {
    const raw = await fetch('https://raw.githubusercontent.com/purendar950/rrb-mock-practice/main/scripts/known_data_issues.json').then(r => r.json()).catch(() => ({}));
    const waived = await rest('GET', 'audit_log', "action=eq.validator.waive&select=target_id,after&order=at.desc").catch(() => []);
    const set = new Set(waived.map(w => w.target_id));
    return Object.entries(raw).filter(([k]) => k !== '_comment').map(([qid, description]) => ({
      qid, description, waived: set.has(qid), kind: String(description).startsWith('baseline') ? 'baseline' : 'curated',
    }));
  },
  'validator-waive': async ctx => {
    await audit(ctx, 'validator.waive', 'known_data_issues', ctx.body.qid, {}, { reason: ctx.body.reason });
    return { ok: true };
  },
  'hindi-approve': async ctx => {
    const out = await rest('PATCH', 'hindi_reviews', `id=eq.${ctx.body.id}`, { status: 'approved', reviewer: uid(ctx), hi: String(ctx.body.hi || '') });
    await audit(ctx, 'hindi.approve', 'data-hi-cache.json', ctx.body.id, {}, { hi: ctx.body.hi });
    return out[0];
  },
  'hindi-approve-publish': async ctx => {
    const approved = await rest('GET', 'hindi_reviews', 'status=eq.approved&select=*');
    const cache = await github('GET', '/contents/data-hi-cache.json?ref=main').then(r => JSON.parse(atob(r.content))).catch(() => ({}));
    for (const row of approved) cache[row.qid] = row.hi;
    await commitFile('data-hi-cache.json', JSON.stringify(cache), `admin: publish ${approved.length} Hindi translations`);
    await rest('PATCH', 'hindi_reviews', 'status=eq.approved', { status: 'published' });
    await audit(ctx, 'hindi.publish', 'data-hi-cache.json', 'batch', {}, { count: approved.length });
    await notify(`🇮🇳 Published ${approved.length} Hindi translations.`);
    return { count: approved.length };
  },

  'question-search': async ctx => {
    const url = `${envGet('SUPABASE_URL')}/storage/v1/object/admin-index/admin-index.ndjson`;
    const r = await fetch(url, { headers: { apikey: envGet('SUPABASE_SERVICE_ROLE_KEY'), Authorization: `Bearer ${envGet('SUPABASE_SERVICE_ROLE_KEY')}` } });
    if (!r.ok) return json({ error: 'search index unavailable' }, 503);
    const q = String(ctx.body.q || '').toLowerCase();
    const lines = (await r.text()).split('\n').filter(Boolean);
    return lines.filter(l => !q || l.toLowerCase().includes(q)).slice(0, 100).map(l => JSON.parse(l));
  },
  'question-get': async ctx => {
    const qid = String(ctx.body.qid || '');
    if (!/^Q\d+$/.test(qid)) return json({ error: 'invalid qid' }, 400);
    const indexUrl = `${envGet('SUPABASE_URL')}/storage/v1/object/admin-index/admin-index.ndjson`;
    const idx = await fetch(indexUrl, { headers: { apikey: envGet('SUPABASE_SERVICE_ROLE_KEY'), Authorization: `Bearer ${envGet('SUPABASE_SERVICE_ROLE_KEY')}` } });
    if (!idx.ok) return json({ error: 'search index unavailable' }, 503);
    const entry = (await idx.text()).split('\n').filter(Boolean)
      .map(line => { try { return JSON.parse(line); } catch { return null; } })
      .find(row => row && row.qid === qid);
    if (!entry?.path) return json({ error: 'question not indexed' }, 404);
    const file = await github('GET', `/contents/${entry.path}?ref=${envGet('GITHUB_BRANCH') || 'main'}`);
    const text = atob(String(file.content || '').replace(/\s/g, ''));
    let question = null;
    if (text.includes('window.')) {
      const a = text.indexOf('['), b = text.lastIndexOf(']');
      const list = JSON.parse(text.slice(a, b + 1));
      for (const mock of list) for (const q of mock.qs || []) if (q.qid === qid) question = q;
    } else {
      const a = text.indexOf('var q='), s = text.indexOf('{', a), b = text.lastIndexOf('}');
      question = JSON.parse(text.slice(s, b + 1))[qid];
    }
    if (!question) return json({ error: 'question not found in chunk' }, 404);
    return { ...question, exam: entry.exam, mock: entry.mock, baseHash: canonicalHash(question),
      stats: { attempts: 0, correctRate: 0, skipRate: 0, avgSec: 0, dist: [] } };
  },
  'overrides-apply-local': async ctx => ({ questions: ctx.body.questions || {} }),
  'override-publish-live': async ctx => {
    const items = {};
    for (const [qid, item] of Object.entries(ctx.body.items || {})) {
      items[qid] = { set: sanitizePatch(item.set || {}), hide: !!item.hide, reason: String(item.reason || '').slice(0, 300) };
    }
    await commitFile('overrides-live.json', JSON.stringify({ version: 1, items }, null, 2) + '\n', `admin: urgent live override (${Object.keys(items).length})`);
    await audit(ctx, 'override.publish_live', 'overrides-live.json', 'batch', {}, { count: Object.keys(items).length });
    await notify(`⚡ Published ${Object.keys(items).length} urgent live override(s).`);
    return { count: Object.keys(items).length };
  },
  'notify': async ctx => { await notify(String(ctx.body.text || '')); return { ok: true }; },
};
