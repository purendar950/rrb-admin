import { serve, json } from '../../_shared/server.js';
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
