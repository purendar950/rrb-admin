import { can } from './roles.js';

// Each view module default-exports render(ctx). Dynamic import keeps first paint small.
export const ROUTES = [
  { path: '/', title: 'Overview', permission: 'dashboard:view', view: () => import('./views/overview.js') },
  { path: '/reports', title: 'Reports', permission: 'reports:view', view: () => import('./views/reports.js') },
  { path: '/questions', title: 'Questions', permission: 'question:view', view: () => import('./views/questions.js') },
  { path: '/questions/:qid', title: 'Question editor', permission: 'question:edit', view: () => import('./views/question-edit.js') },
  { path: '/overrides', title: 'Overrides', permission: 'overrides:view', view: () => import('./views/overrides.js') },
  { path: '/validator', title: 'Validator', permission: 'question:view', view: () => import('./views/validator.js') },
  { path: '/hindi', title: 'Hindi review', permission: 'hindi:review', view: () => import('./views/hindi.js') },
  { path: '/pipeline', title: 'Pipeline', permission: 'pipeline:view', view: () => import('./views/pipeline.js') },
  { path: '/announcements', title: 'Announcements', permission: 'announce:post', view: () => import('./views/announcements.js') },
  { path: '/flags', title: 'Flags & maintenance', permission: 'flags:manage', view: () => import('./views/flags.js') },
  { path: '/users', title: 'Users', permission: 'users:view', view: () => import('./views/users.js') },
  { path: '/support', title: 'Support', permission: 'support:manage', view: () => import('./views/support.js') },
  { path: '/roles', title: 'Roles', permission: 'roles:manage', view: () => import('./views/roles.js') },
  { path: '/audit', title: 'Audit log', permission: 'audit:view', view: () => import('./views/audit.js') },
  { path: '/settings', title: 'Settings', permission: 'settings:manage', view: () => import('./views/settings.js') },
  { path: '/styleguide', title: 'Style guide', permission: 'dashboard:view', view: () => import('./views/styleguide.js') },
  { path: '/login', title: 'Sign in', permission: null, view: () => import('./views/login.js') },
  { path: '/not-authorised', title: 'Not authorised', permission: null, view: () => import('./views/not-authorised.js') },
];

export function parseHash(hash = (typeof location !== 'undefined' ? location.hash : '')) {
  const raw = String(hash || '').replace(/^#/, '') || '/';
  const [pathPart, queryPart] = raw.split('?');
  const path = pathPart.replace(/\/+$/, '') || '/';
  const params = {};
  for (const [k, v] of new URLSearchParams(queryPart || '')) params[k] = v;
  const found = matchRoute(path);
  if (found) Object.assign(params, found.params);
  return { path, params };
}

export function matchRoute(path) {
  const exact = ROUTES.find(r => r.path === path);
  if (exact) return { route: exact, params: {} };
  for (const r of ROUTES) {
    if (!r.path.includes(':')) continue;
    const rp = r.path.split('/');
    const pp = path.split('/');
    if (rp.length !== pp.length) continue;
    const params = {};
    let ok = true;
    for (let i = 0; i < rp.length; i++) {
      if (rp[i].startsWith(':')) params[rp[i].slice(1)] = decodeURIComponent(pp[i]);
      else if (rp[i] !== pp[i]) { ok = false; break; }
    }
    if (ok) return { route: r, params };
  }
  return null;
}

// Decides what the shell should do for a URL. Pure so the redirect loop from the
// first production deploy (signed-out visitor bouncing render<->navigate forever)
// can never come back: '/login' always renders the login screen, never redirects.
export function resolveGuard({ path, signedIn, aal, requireMfa = false }) {
  if (path === '/login') return { action: 'login' };
  if (!signedIn) return { action: 'redirect', to: '/login' };
  if (requireMfa && aal !== 'aal2') return { action: 'redirect', to: '/login?step=totp' };
  return { action: 'render' };
}

export function routeAllowed(path, role) {
  const found = matchRoute(path);
  if (!found) return false;
  if (!found.route.permission) return true;
  return can(role, found.route.permission);
}
