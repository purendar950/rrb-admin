// Shared sanitiser contract. The Python twin lives in
// integrations/main-repo/scripts/sanitize_html.py — both must produce the same result.
// Used for the editor preview and (in mock mode) for published overrides.

export const ALLOWED_TAGS = [
  'p', 'br', 'b', 'i', 'u', 'sub', 'sup', 'strong', 'em',
  'span', 'img', 'table', 'tr', 'td', 'th', 'ul', 'ol', 'li',
];
export const VOID_TAGS = new Set(['br', 'img']);

export function imageHosts() {
  const extra = globalThis.ADMIN_CONFIG?.imageHosts || [];
  return ['cdn.testbook.com', 'i.imgur.com', 'imgur.com', 'i.postimg.cc', ...extra].map(h => String(h).toLowerCase());
}

function escAttr(v) {
  return String(v).replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
}

function safeStyle(value) {
  const out = [];
  for (const part of String(value).split(';')) {
    const i = part.indexOf(':');
    if (i < 0) continue;
    const prop = part.slice(0, i).trim().toLowerCase();
    const val = part.slice(i + 1).trim();
    if (prop === 'text-align' && /^(left|center|right|justify)$/i.test(val)) {
      out.push(`text-align:${val}`);
    } else if (prop === 'height' && (/^\d{1,4}(\.\d+)?(px|em|rem|%)$/i.test(val) || val === 'auto')) {
      out.push(`height:${val}`);
    } else if (prop === 'max-width' && /^\d{1,4}(\.\d+)?(px|em|rem|%)$/i.test(val)) {
      out.push(`max-width:${val}`);
    }
    // every other declaration (background/url/expression/position/...) is dropped
  }
  return out.join(';');
}

function rebuildAttrs(tag, raw) {
  const kept = [];
  const re = /([\w:-]+)\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s"'=<>`]+))/g;
  let m;
  while ((m = re.exec(raw))) {
    const name = m[1].toLowerCase();
    const value = m[2] ?? m[3] ?? m[4] ?? '';
    if (name.startsWith('on') || name === 'srcdoc' || name === 'href' || name === 'formaction') continue;
    if (tag === 'img' && name === 'src') {
      if (!/^https:\/\//i.test(value)) continue;
      let host;
      try { host = new URL(value).hostname.toLowerCase(); } catch { continue; }
      if (!imageHosts().some(h => host === h || host.endsWith('.' + h))) continue;
      kept.push(`src="${escAttr(value)}"`);
    } else if (name === 'style') {
      const style = safeStyle(value);
      if (style) kept.push(`style="${escAttr(style)}"`);
    }
  }
  return kept;
}

export function sanitizeHtml(input) {
  let s = String(input ?? '');
  // Remove whole dangerous blocks first, including their content.
  s = s.replace(/<!--[\s\S]*?-->/g, '');
  s = s.replace(/<\s*(script|style|iframe|object|embed|svg|math)\b[^>]*>[\s\S]*?<\s*\/\s*\1\s*>/gi, '');
  s = s.replace(/<\s*(script|style|iframe|object|embed|svg|math)\b[^>]*\/?>/gi, '');

  const token = /<\s*(\/?)\s*([a-zA-Z][\w-]*)([^>]*?)\/?>/g;
  return s.replace(token, (whole, slash, rawTag, rawAttrs) => {
    const tag = rawTag.toLowerCase();
    if (!ALLOWED_TAGS.includes(tag)) return '';
    if (slash) return VOID_TAGS.has(tag) ? '' : `</${tag}>`;
    const attrs = rebuildAttrs(tag, rawAttrs || '');
    if (tag === 'img' && !attrs.some(a => a.startsWith('src='))) return '';
    const open = `<${tag}${attrs.length ? ' ' + attrs.join(' ') : ''}>`;
    return VOID_TAGS.has(tag) ? open : open;
  });
}

export function sanitizeField(value) {
  return typeof value === 'string' ? sanitizeHtml(value) : value;
}

export function sanitizePatch(patch) {
  const out = {};
  const allowed = new Set(['q', 'qh', 'o', 'oh', 'a', 's', 'sh', 'tp', 'oi', 'qi']);
  for (const [k, v] of Object.entries(patch || {})) {
    if (!allowed.has(k)) continue;
    if (Array.isArray(v)) out[k] = v.map(sanitizeField);
    else out[k] = sanitizeField(v);
  }
  return out;
}
