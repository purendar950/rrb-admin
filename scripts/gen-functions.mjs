// Regenerates the thin Edge Function wrappers from the action->options map.
// Keeps auth options in one reviewable place. Run: node scripts/gen-functions.mjs
import { mkdirSync, writeFileSync } from 'node:fs';

const map = {
  'admin-whoami': { minRole: 'viewer', mfa: false },
  'report-submit': { student: true, mfa: false, rate: 20 },
  'report-update': { minRole: 'moderator' },
  'override-save-draft': { minRole: 'editor' },
  'override-submit': { minRole: 'editor' },
  'override-approve': { minRole: 'owner' },
  'override-reject': { minRole: 'owner' },
  'override-publish': { minRole: 'owner' },
  'override-publish-live': { minRole: 'owner' },
  'override-revert': { minRole: 'owner' },
  'overrides-apply-local': { minRole: 'editor' },
  'pipeline-status': { minRole: 'viewer' },
  'pipeline-trigger-sync': { minRole: 'owner', rate: 10 },
  'pipeline-pause': { minRole: 'owner' },
  'pipeline-revert': { minRole: 'owner' },
  'announce-publish': { minRole: 'moderator' },
  'announce-delete': { minRole: 'moderator' },
  'flags-set': { minRole: 'owner' },
  'content-page-save': { minRole: 'owner' },
  'user-lookup': { minRole: 'support' },
  'user-reset-progress': { minRole: 'support' },
  'user-suspend': { minRole: 'support' },
  'user-export': { minRole: 'owner' },
  'user-delete': { minRole: 'owner' },
  'support-reply': { minRole: 'support' },
  'support-status': { minRole: 'support' },
  'role-invite': { minRole: 'owner' },
  'role-change': { minRole: 'owner' },
  'role-revoke': { minRole: 'owner' },
  'validator-list': { minRole: 'editor' },
  'validator-waive': { minRole: 'editor' },
  'hindi-approve': { minRole: 'editor' },
  'hindi-approve-publish': { minRole: 'editor' },
  'question-search': { minRole: 'viewer' },
  'question-get': { minRole: 'viewer' },
  'notify': { public: true, secret: true, rate: 30 },
};

const root = new URL('../supabase/functions/', import.meta.url);
mkdirSync(new URL('_shared/', root), { recursive: true });

for (const [name, opts] of Object.entries(map)) {
  const dir = new URL(`${name}/`, root);
  mkdirSync(dir, { recursive: true });
  const options = JSON.stringify({ name, ...opts });
  writeFileSync(new URL('index.js', dir), `import { serve } from '../../_shared/server.js';\nimport { handlers } from '../../_shared/handlers.js';\n\nDeno.serve(serve(ctx => handlers['${name}'](ctx), ${options}));\n`);
}

const webhook = `import { serve, json } from '../../_shared/server.js';
import { handlers } from '../../_shared/handlers.js';

// GitHub workflow_run webhook. HMAC is checked BEFORE the shared handler runs.
Deno.serve(async req => {
  const raw = await req.clone().text();
  const signature = req.headers.get('x-hub-signature-256') || '';
  const secret = Deno.env.get('GITHUB_WEBHOOK_SECRET') || '';
  const key = await crypto.subtle.importKey('raw', new TextEncoder().encode(secret), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
  const digest = await crypto.subtle.sign('HMAC', key, new TextEncoder().encode(raw));
  const expected = 'sha256=' + [...new Uint8Array(digest)].map(b => b.toString(16).padStart(2, '0')).join('');
  if (!secret || signature !== expected) return json({ error: 'bad signature' }, 401);
  return serve(ctx => handlers['pipeline-webhook'](ctx), { public: true, name: 'pipeline-webhook', rate: 120 })(req);
});
`;
mkdirSync(new URL('pipeline-webhook/', root), { recursive: true });
writeFileSync(new URL('pipeline-webhook/index.js', root), webhook);

console.log(`Generated ${Object.keys(map).length + 1} function wrappers.`);
