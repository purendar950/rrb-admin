import { CONFIG } from './config.js';
import { api } from './api.js';
import { ROUTES, parseHash, matchRoute, routeAllowed, resolveGuard } from './router.js';
import { can } from './roles.js';
import { cachedSession, refreshSession, signOut, startIdleWatch } from './auth.js';
import { el, button, chip, banner, toast } from './ui.js';

window.__ADMIN_BOOTED = true;
const app = document.getElementById('app');
let session = cachedSession();

function applyTheme() {
  const saved = localStorage.getItem('rrb_admin_theme');
  document.documentElement.dataset.theme = saved || (matchMedia('(prefers-color-scheme: light)').matches ? 'light' : 'dark');
}

function navigate(path) {
  const target = '#' + path;
  if (location.hash === target) render().catch(showBootError);
  else location.hash = target;
}

function navLink(item) {
  const { path, title, permission } = item;
  if (permission && !can(session.role, permission)) return null;
  const current = matchRoute(parseHash().path)?.route?.path === path;
  return el('a', {
    href: '#' + path,
    class: 'nav-item' + (current ? ' is-active' : ''),
    dataset: { route: path },
  }, el('span', { text: title }));
}

function buildShell(title, content) {
  const groups = [
    ['', ['/', '/reports', '/questions', '/overrides']],
    ['Content', ['/validator', '/hindi']],
    ['Operations', ['/pipeline', '/announcements', '/flags']],
    ['People', ['/users', '/support', '/roles']],
    ['System', ['/audit', '/settings', '/styleguide']],
  ];
  const side = el('aside', { class: 'side' });
  side.append(el('div', { class: 'brand' }, el('span', { class: 'brand-dot' }), el('span', { text: 'rrb-admin' })));
  for (const [name, paths] of groups) {
    const group = el('nav', { class: 'nav-group' });
    if (name) group.append(el('div', { class: 'nav-title', text: name }));
    for (const path of paths) {
      const route = ROUTES.find(r => r.path === path);
      if (route) { const link = navLink(route); if (link) group.append(link); }
    }
    if (group.children.length > (name ? 1 : 0)) side.append(group);
  }
  const demoBanner = CONFIG.mode === 'mock'
    ? banner('Demo mode — seeded data, no live service connected. Sign in with any listed account and a 6-digit code.', 'info')
    : null;

  const themeToggle = button(document.documentElement.dataset.theme === 'dark' ? '☀' : '☾', {
    variant: 'ghost', title: 'Toggle theme', onClick: () => {
      const next = document.documentElement.dataset.theme === 'dark' ? 'light' : 'dark';
      document.documentElement.dataset.theme = next;
      localStorage.setItem('rrb_admin_theme', next);
      themeToggle.querySelector('.btn-icon').textContent = next === 'dark' ? '☀' : '☾';
    },
  });
  const top = el('header', { class: 'topbar' },
    el('h1', { text: title }),
    chip(CONFIG.mode === 'mock' ? 'DEMO' : 'LIVE', CONFIG.mode === 'mock' ? 'info' : 'success'),
    chip(session.role, 'muted'),
    themeToggle,
    button('Sign out', { variant: 'ghost', onClick: async () => { await signOut(); session = cachedSession(); navigate('/login'); } }));

  app.replaceChildren(el('div', { class: 'shell' }, side,
    el('div', { class: 'main' }, top, demoBanner, el('main', { class: 'content', id: 'view' }, content))));
}

function renderLogin(params) {
  app.replaceChildren(el('main', { class: 'login-wrap' },
    el('div', { class: 'login-card', id: 'login-card' })));
  import('./views/login.js').then(mod => mod.default({ api, params, navigate, session, refreshSession }))
    .catch(err => {
      const card = document.getElementById('login-card');
      if (card) card.replaceChildren(
        el('div', { class: 'banner banner-danger', text: `Sign-in screen failed: ${err.message}` }),
        el('button', { class: 'btn', text: 'Retry', onClick: () => location.reload() }));
    });
}

async function render() {
  const { path, params } = parseHash(location.hash);
  session = await refreshSession();

  const guard = resolveGuard({ path, signedIn: session.signedIn, aal: session.aal, requireMfa: !!CONFIG.requireMfa });
  if (guard.action === 'login') { renderLogin(params); return; }
  if (guard.action === 'redirect') {
    if (location.hash !== '#' + guard.to) location.hash = '#' + guard.to;
    return;
  }

  const found = matchRoute(path);
  if (!found) {
    buildShell('Not found', el('div', { class: 'empty' }, el('h2', { text: 'Page not found' }),
      button('Back to overview', { onClick: () => navigate('/') })));
    return;
  }
  if (!routeAllowed(path, session.role)) {
    import('./views/not-authorised.js').then(mod => buildShell('Not authorised', mod.default({ session })));
    return;
  }

  const host = el('div', {}, el('div', { class: 'skeleton-wrap' }, el('div', { class: 'skeleton' }), el('div', { class: 'skeleton' })));
  buildShell(found.route.title, host);
  try {
    const mod = await found.route.view();
    const ctx = {
      api, session, params, navigate, CONFIG,
      refresh: () => { refreshSession().then(s => { session = s; }); render(); },
    };
    const view = await mod.default(ctx);
    host.replaceChildren(view);
    window.scrollTo?.(0, 0);
  } catch (err) {
    host.replaceChildren(banner(`This screen failed to load: ${err.message}`, 'danger'),
      button('Retry', { onClick: render }));
  }
}

window.addEventListener('hashchange', () => { render().catch(showBootError); });
applyTheme();
render().catch(showBootError);

function showBootError(err) {
  const host = document.getElementById('app');
  if (!host) return;
  host.replaceChildren(el('div', { class: 'banner banner-danger', text: `Boot error: ${err.message}` }),
    el('button', { class: 'btn', text: 'Reload', onClick: () => location.reload() }));
}
startIdleWatch(async () => {
  await signOut();
  session = cachedSession();
  toast('Session timed out after 30 minutes of inactivity', 'warn');
  navigate('/login');
});
