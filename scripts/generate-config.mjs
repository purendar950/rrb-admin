// Build-time only. Writes js/config.js from environment variables so no secret is committed.
// The committed js/config.js is the safe mock default.
import { writeFileSync } from 'node:fs';

const env = process.env;
const config = {
  mode: env.ADMIN_MODE || 'mock',
  supabaseUrl: env.SUPABASE_URL || '',
  anonKey: env.SUPABASE_ANON_KEY || '',
  adminOrigin: env.ADMIN_ORIGIN || '',
  functionsBase: env.FUNCTIONS_BASE || '',
  imageHosts: (env.IMAGE_HOSTS || '').split(',').map(s => s.trim()).filter(Boolean),
  projectName: env.PROJECT_NAME || 'rrb-admin',
  supportEmail: env.SUPPORT_EMAIL || '',
  requireMfa: env.REQUIRE_MFA === 'true',
};

if (config.mode === 'supabase') {
  for (const key of ['supabaseUrl', 'anonKey', 'adminOrigin']) {
    if (!config[key]) throw new Error(`Missing required production config: ${key}`);
  }
}

const out = `// GENERATED at deploy time from CI secrets. Do not edit or commit changes here.\nconst injected = ${JSON.stringify(config, null, 2)};\nglobalThis.ADMIN_CONFIG = injected;\n\nexport const CONFIG = { ...injected };\nexport function isLive() { return CONFIG.mode === 'supabase'; }\n`;
writeFileSync(new URL('../js/config.js', import.meta.url), out);
globalThis.ADMIN_CONFIG = config;
console.log(`Wrote js/config.js (mode=${config.mode})`);
