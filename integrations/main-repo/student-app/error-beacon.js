/* INSERT into index.html's main script scope. No personal data, 20 per session, size capped. */
(function installErrorBeacon() {
  if (window.MMH_ERROR_BEACON === false) return;
  const cfg = (typeof sbCfg === 'function') ? sbCfg() : null;
  if (!cfg || !cfg.url || !cfg.key) return;
  const queue = [];
  let sent = 0;
  window.addEventListener('error', e => {
    if (sent >= 20 || queue.length >= 20) return;
    queue.push({ message: String(e.message || 'error').slice(0, 500), source: String(e.filename || '').slice(0, 200) });
    flush();
  });
  window.addEventListener('unhandledrejection', e => {
    if (sent >= 20 || queue.length >= 20) return;
    queue.push({ message: String(e.reason && e.reason.message || e.reason || 'rejection').slice(0, 500), source: 'promise' });
    flush();
  });
  async function flush() {
    while (queue.length && sent < 20) {
      const item = queue.shift();
      sent++;
      try {
        await fetch(cfg.url + '/rest/v1/client_errors', {
          method: 'POST',
          headers: { apikey: cfg.key, 'Content-Type': 'application/json' },
          body: JSON.stringify(item),
        });
      } catch { /* never break the app for telemetry */ }
    }
  }
})();
