// Edge Function twin of js/sanitize.js. Keep both allow-lists identical.
const TAGS = ['p','br','b','i','u','sub','sup','strong','em','span','img','table','tr','td','th','ul','ol','li'];
const VOID = new Set(['br','img']);
const HOSTS = ['cdn.testbook.com','i.imgur.com','imgur.com','i.postimg.cc'];
const FIELDS = ['q','qh','o','oh','a','s','sh','tp','oi','qi'];

const esc = v => String(v).replace(/&/g,'&amp;').replace(/"/g,'&quot;').replace(/</g,'&lt;').replace(/>/g,'&gt;');

function style(v) {
  const out = [];
  for (const part of String(v).split(';')) {
    const i = part.indexOf(':');
    if (i < 0) continue;
    const p = part.slice(0,i).trim().toLowerCase(), x = part.slice(i+1).trim();
    if (p === 'text-align' && /^(left|center|right|justify)$/i.test(x)) out.push(`text-align:${x}`);
    else if (p === 'height' && (/^\d{1,4}(\.\d+)?(px|em|rem|%)$/i.test(x) || x === 'auto')) out.push(`height:${x}`);
    else if (p === 'max-width' && /^\d{1,4}(\.\d+)?(px|em|rem|%)$/i.test(x)) out.push(`max-width:${x}`);
  }
  return out.join(';');
}

export function sanitizeHtml(input) {
  let s = String(input ?? '');
  s = s.replace(/<!--[\s\S]*?-->/g, '');
  s = s.replace(/<\s*(script|style|iframe|object|embed|svg|math)\b[^>]*>[\s\S]*?<\s*\/\s*\1\s*>/gi, '');
  s = s.replace(/<\s*(script|style|iframe|object|embed|svg|math)\b[^>]*\/?>/gi, '');
  return s.replace(/<\s*(\/?)\s*([a-zA-Z][\w-]*)([^>]*?)\/?>/g, (whole, slash, rawTag, attrs) => {
    const tag = rawTag.toLowerCase();
    if (!TAGS.includes(tag)) return '';
    if (slash) return VOID.has(tag) ? '' : `</${tag}>`;
    const kept = [];
    const re = /([\w:-]+)\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s"'=<>`]+))/g;
    let m;
    while ((m = re.exec(attrs || ''))) {
      const name = m[1].toLowerCase(), value = m[2] ?? m[3] ?? m[4] ?? '';
      if (name.startsWith('on') || ['href','srcdoc','formaction'].includes(name)) continue;
      if (tag === 'img' && name === 'src') {
        if (!/^https:\/\//i.test(value)) continue;
        let host; try { host = new URL(value).hostname.toLowerCase(); } catch { continue; }
        if (!HOSTS.some(h => host === h || host.endsWith('.' + h))) continue;
        kept.push(`src="${esc(value)}"`);
      } else if (name === 'style') {
        const st = style(value); if (st) kept.push(`style="${esc(st)}"`);
      }
    }
    if (tag === 'img' && !kept.some(a => a.startsWith('src='))) return '';
    return `<${tag}${kept.length ? ' ' + kept.join(' ') : ''}>`;
  });
}

export function sanitizePatch(patch) {
  const out = {};
  for (const [k, v] of Object.entries(patch || {})) {
    if (!FIELDS.includes(k)) continue;
    out[k] = Array.isArray(v) ? v.map(x => typeof x === 'string' ? sanitizeHtml(x) : x)
      : typeof v === 'string' ? sanitizeHtml(v) : v;
  }
  return out;
}
