// Default: mock mode. Deploy builds overwrite this file with scripts/generate-config.mjs.
const injected = globalThis.ADMIN_CONFIG || {};

export const CONFIG = {
  mode: injected.mode || 'mock',
  supabaseUrl: injected.supabaseUrl || '',
  anonKey: injected.anonKey || '',
  adminOrigin: injected.adminOrigin || '',
  functionsBase: injected.functionsBase || '',
  imageHosts: injected.imageHosts || [],
  projectName: injected.projectName || 'rrb-admin (demo)',
  supportEmail: injected.supportEmail || '',
  requireMfa: injected.requireMfa === true,
};

export function isLive() { return CONFIG.mode === 'supabase'; }
