/* INSERT into index.html's main script scope. Call loadRuntimeConfig() at startup,
   BEFORE the first render, but do not await it in a way that blocks loading.
   Uses REST with the anon key only; fails open if anything is unavailable. */
window.MMH_RUNTIME = { flags: {}, announcements: [], maintenance: false };

async function loadRuntimeConfig() {
  const cfg = sbCfg();
  if (!cfg.url || !cfg.key) return window.MMH_RUNTIME;
  try {
    const [flags, announcements] = await Promise.all([
      sbReq('/rest/v1/feature_flags?select=key,value', { method: 'GET' }, false),
      sbReq('/rest/v1/announcements?select=*&starts_at=lte.now()&or=(ends_at.is.null,ends_at.gt.now())&order=pinned.desc', { method: 'GET' }, false),
    ]);
    for (const row of flags || []) window.MMH_RUNTIME.flags[row.key] = row.value && row.value.value !== undefined ? row.value.value : row.value;
    window.MMH_RUNTIME.announcements = announcements || [];
    window.MMH_RUNTIME.maintenance = !!window.MMH_RUNTIME.flags.maintenance_mode;
    localStorage.setItem('mmh_runtime_cache', JSON.stringify({ at: Date.now(), ...window.MMH_RUNTIME }));
  } catch {
    try {
      const cached = JSON.parse(localStorage.getItem('mmh_runtime_cache') || 'null');
      if (cached) window.MMH_RUNTIME = cached;
    } catch {}
  }
  const banner = window.MMH_RUNTIME.announcements.find(a => a.kind === 'maintenance' || a.pinned);
  if (banner) showRuntimeBanner(banner.title + ' — ' + String(banner.body).replace(/<[^>]*>/g, ' ').slice(0, 160));
  if (window.MMH_RUNTIME.maintenance) showRuntimeBanner('Maintenance mode is on — practice data is read-only right now.');
  const min = window.MMH_RUNTIME.flags.min_app_version;
  if (min && typeof window.MMH_APP_VERSION === 'string' && window.MMH_APP_VERSION < min) {
    showRuntimeBanner('A newer version is available. Please refresh.');
  }
  return window.MMH_RUNTIME;
}

function showRuntimeBanner(text) {
  const node = document.createElement('div');
  node.className = 'runtime-banner';
  node.setAttribute('role', 'status');
  node.style.cssText = 'position:sticky;top:0;z-index:99;padding:8px 14px;background:#3a2a00;color:#fbbf24;text-align:center;font-size:12px';
  node.textContent = text;
  (document.body.firstChild || document.body).before(node);
}
