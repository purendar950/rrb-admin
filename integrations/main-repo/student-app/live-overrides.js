/* INSERT into index.html's main script scope. Call loadLiveOverrides() once at startup.
   Wrap each loaded question with applyLiveOverrides(q) before rendering.
   Feature flag: window.MMH_LIVE_OVERRIDES = false disables it; fail open on any error. */
let mmhLiveOverrides = {};
let mmhLiveEtag = '';

async function loadLiveOverrides() {
  if (window.MMH_LIVE_OVERRIDES === false) return;
  try {
    let cached = null;
    try { cached = JSON.parse(localStorage.getItem('mmh_live_overrides') || 'null'); } catch {}
    mmhLiveEtag = cached && cached.etag || '';
    const res = await fetch('overrides-live.json', {
      cache: 'no-store',
      headers: mmhLiveEtag ? { 'If-None-Match': mmhLiveEtag } : {},
    });
    if (res.status === 200) {
      const data = await res.json();
      mmhLiveOverrides = (data && data.items) || {};
      localStorage.setItem('mmh_live_overrides', JSON.stringify({
        etag: res.headers.get('ETag') || '', data,
      }));
    } else if (res.status === 304 && cached && cached.data) {
      mmhLiveOverrides = cached.data.items || {};
    } else {
      mmhLiveOverrides = {};
    }
  } catch {
    mmhLiveOverrides = {};
  }
}

function applyLiveOverrides(question) {
  const item = question && mmhLiveOverrides[question.qid];
  if (!item) return question;
  const out = Object.assign({}, question);
  const safe = (typeof sanitizeHtml === 'function') ? sanitizeHtml : (v) => String(v);
  for (const [key, value] of Object.entries(item.set || {})) {
    out[key] = (Array.isArray(value)) ? value.map(v => typeof v === 'string' ? safe(v) : v)
      : (typeof value === 'string' ? safe(value) : value);
  }
  if (item.hide) out.hidden = true;
  return out;
}
