// Shared request pipeline: CORS -> JWT -> role/aal2 -> input check -> rate limit -> handler -> audit.
// Every function imports this; no function trusts the browser for authorisation.

// Deno in production; a small test env shim in Node tests.
export const envGet = key => (typeof Deno !== 'undefined' && Deno.env?.get)
  ? Deno.env.get(key) : (globalThis.__ADMIN_ENV__?.[key] || '');
const SB = envGet('SUPABASE_URL') || '';
const SERVICE = envGet('SUPABASE_SERVICE_ROLE_KEY') || '';
const ADMIN_ORIGIN = envGet('ADMIN_ORIGIN') || '';
const STUDENT_ORIGIN = envGet('STUDENT_ORIGIN') || '';
const RANKS = { viewer: 1, support: 2, moderator: 3, editor: 4, owner: 5 };
const buckets = new Map();

export const serviceHeaders = {
  apikey: SERVICE,
  Authorization: `Bearer ${SERVICE}`,
  'Content-Type': 'application/json',
};

export function json(body, status = 200, headers = {}) {
  return new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json', ...headers } });
}

function corsHeaders(req, allowStudent) {
  const origin = req.headers.get('origin') || '';
  const allowed = [ADMIN_ORIGIN, ...(allowStudent ? [STUDENT_ORIGIN] : [])].filter(Boolean);
  return {
    'Access-Control-Allow-Origin': allowed.includes(origin) ? origin : (allowed[0] || ''),
    'Access-Control-Allow-Headers': 'authorization, apikey, content-type, x-client-info',
    'Access-Control-Allow-Methods': 'POST, OPTIONS',
    'Vary': 'Origin',
  };
}

function rateLimit(key, limit, windowMs) {
  const now = Date.now();
  const hits = (buckets.get(key) || []).filter(t => now - t < windowMs);
  if (hits.length >= limit) return false;
  hits.push(now);
  buckets.set(key, hits);
  return true;
}

async function verify(token) {
  const r = await fetch(`${SB}/auth/v1/user`, { headers: { apikey: SERVICE, Authorization: `Bearer ${token}` } });
  if (!r.ok) return null;
  const user = await r.json();
  let aal = 'aal1';
  try { aal = JSON.parse(atob(token.split('.')[1].replace(/-/g, '+').replace(/_/g, '/'))).aal || 'aal1'; } catch { /* ignore */ }
  return { user, aal };
}

export async function writeAudit({ actor, action, targetType, targetId, before = {}, after = {}, ip_hash = null }) {
  await fetch(`${SB}/rest/v1/audit_log`, {
    method: 'POST', headers: { ...serviceHeaders, Prefer: 'return=minimal' },
    body: JSON.stringify({ actor, action, target_type: targetType, target_id: targetId, before, after, ip_hash }),
  }).catch(() => {});
}

export async function rest(method, table, query = '', body, extraHeaders = {}) {
  const r = await fetch(`${SB}/rest/v1/${table}?${query}`, {
    method, headers: { ...serviceHeaders, Prefer: 'return=representation', ...extraHeaders },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  const text = await r.text();
  if (!r.ok) throw new Error(`${table} ${r.status}: ${text.slice(0, 160)}`);
  return text ? JSON.parse(text) : [];
}

export async function github(method, path, body) {
  const repo = envGet('GITHUB_REPO') || 'purendar950/rrb-mock-practice';
  const token = envGet('GITHUB_TOKEN') || '';
  const r = await fetch(`https://api.github.com/repos/${repo}${path}`, {
    method,
    headers: { Authorization: `Bearer ${token}`, Accept: 'application/vnd.github+json', 'Content-Type': 'application/json', 'X-GitHub-Api-Version': '2022-11-28' },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  const text = await r.text();
  if (!r.ok) throw new Error(`GitHub ${r.status}: ${text.slice(0, 160)}`);
  return text ? JSON.parse(text) : null;
}

export async function commitFile(path, content, message) {
  const branch = envGet('GITHUB_BRANCH') || 'main';
  const existing = await github('GET', `/contents/${path}?ref=${branch}`).catch(() => null);
  const body = { message, content: btoa(unescape(encodeURIComponent(content))), branch };
  if (existing?.sha) body.sha = existing.sha;
  return github('PUT', `/contents/${path}`, body);
}

export async function notify(text) {
  const token = envGet('TELEGRAM_BOT_TOKEN');
  const chat = envGet('TELEGRAM_CHAT_ID');
  if (!token || !chat) return;
  await fetch(`https://api.telegram.org/bot${token}/sendMessage`, {
    method: 'POST', headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ chat_id: chat, text: String(text).slice(0, 4000), parse_mode: 'Markdown' }),
  }).catch(() => {});
}

/**
 * @param {(ctx: object) => Promise<unknown>} handler
 * @param {{minRole?:string, mfa?:boolean, student?:boolean, public?:boolean, rate?:number}} opts
 */
export function serve(handler, opts = {}) {
  return async req => {
    const cors = corsHeaders(req, !!opts.student);
    if (req.method === 'OPTIONS') return new Response(null, { status: 204, headers: cors });
    if (opts.secret && (req.headers.get('x-internal-secret') || '') !== envGet('INTERNAL_SECRET')) {
      return json({ error: 'forbidden: internal function' }, 403, cors);
    }
    try {
      const token = (req.headers.get('authorization') || '').replace(/^Bearer\s+/i, '');
      if (!opts.public && !token) return json({ error: 'unauthorised: missing token' }, 401, cors);
      let ctx = { req, body: {}, user: null, role: null, aal: null };
      if (!opts.public) {
        const verified = await verify(token);
        if (!verified) return json({ error: 'unauthorised: invalid token' }, 401, cors);
        ctx.user = verified.user;
        ctx.aal = verified.aal;
        if (!opts.student) {
          const rows = await rest('GET', 'admin_roles', `user_id=eq.${verified.user.id}&select=role`).catch(() => []);
          ctx.role = rows[0]?.role || null;
          if (!ctx.role || (RANKS[ctx.role] || 0) < (RANKS[opts.minRole || 'viewer'] || 1)) {
            return json({ error: `forbidden: requires ${opts.minRole || 'viewer'}` }, 403, cors);
          }
          if (opts.mfa !== false && envGet('REQUIRE_MFA') === 'true' && ctx.aal !== 'aal2') {
            return json({ error: '2fa required' }, 403, cors);
          }
        }
      }
      if (!rateLimit(`${opts.name || 'fn'}:${ctx.user?.id || req.headers.get('x-forwarded-for') || 'anon'}`, opts.rate || 60, 60000)) {
        return json({ error: 'rate limit exceeded' }, 429, cors);
      }
      ctx.body = await req.json().catch(() => ({}));
      const result = await handler(ctx);
      return json(result ?? { ok: true }, 200, cors);
    } catch (err) {
      const message = String(err?.message || err);
      const status = /forbidden|rate limit|conflict|invalid|required/i.test(message) ? 400 : 500;
      return json({ error: status === 500 ? 'internal error' : message }, status, cors);
    }
  };
}
