import { sanitizeHtml } from './sanitize.js';

export function esc(value) {
  return String(value ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&#39;');
}

export function el(tag, attrs = {}, ...children) {
  const node = document.createElement(tag);
  for (const [key, value] of Object.entries(attrs || {})) {
    if (value == null || value === false) continue;
    if (key === 'class') node.className = value;
    else if (key === 'text') node.textContent = value;
    else if (key === 'html') node.innerHTML = sanitizeHtml(value);
    else if (key === 'style' && typeof value === 'object') Object.assign(node.style, value);
    else if (key === 'dataset') Object.assign(node.dataset, value);
    else if (/^on[A-Z]/.test(key) && typeof value === 'function') node.addEventListener(key.slice(2).toLowerCase(), value);
    else node.setAttribute(key, value === true ? '' : String(value));
  }
  for (const child of children.flat(Infinity)) {
    if (child == null || child === false) continue;
    node.append(child instanceof Node ? child : document.createTextNode(String(child)));
  }
  return node;
}

export function button(label, opts = {}) {
  const { variant = 'secondary', onClick, disabled = false, icon = '', title = '', type = 'button', size = '' } = opts;
  return el('button', {
    type, class: `btn btn-${variant}${size ? ' btn-' + size : ''}`,
    disabled, title, onClick,
  }, icon ? el('span', { class: 'btn-icon', text: icon }) : null, label);
}

export function chip(text, tone = 'muted') {
  return el('span', { class: `chip chip-${tone}`, text: String(text) });
}

export function statusChip(status) {
  const map = {
    open: 'warn', triaged: 'info', resolved: 'success', invalid: 'muted', closed: 'success',
    draft: 'muted', review: 'info', approved: 'success', published: 'success', rejected: 'danger', reverted: 'warn',
    pending: 'warn', success: 'success', failed: 'danger', running: 'info', active: 'success',
  };
  return chip(status, map[status] || 'muted');
}

export function field(label, control, hint = '') {
  return el('label', { class: 'field' },
    el('span', { class: 'field-label', text: label }),
    control,
    hint ? el('span', { class: 'field-hint', text: hint }) : null);
}

export function input(opts = {}) {
  const node = el('input', {
    class: 'input', type: opts.type || 'text', id: opts.id, value: opts.value ?? '',
    placeholder: opts.placeholder || '', required: !!opts.required, minlength: opts.minlength,
    maxlength: opts.maxlength, disabled: !!opts.disabled, autocomplete: opts.autocomplete || 'off',
  });
  return opts.label ? field(opts.label, node, opts.hint) : node;
}

export function textarea(opts = {}) {
  const node = el('textarea', { class: 'input textarea', id: opts.id, placeholder: opts.placeholder || '', rows: opts.rows || 6 });
  node.value = opts.value ?? '';
  return opts.label ? field(opts.label, node, opts.hint) : node;
}

export function select(opts = {}) {
  const node = el('select', { class: 'input', id: opts.id });
  for (const o of opts.options || []) {
    const value = typeof o === 'string' ? o : o.value;
    const label = typeof o === 'string' ? o : o.label;
    node.append(el('option', { value, selected: String(value) === String(opts.value) }, label));
  }
  return opts.label ? field(opts.label, node, opts.hint) : node;
}

export function switchBox(label, checked, onChange, disabled = false) {
  const box = el('input', { type: 'checkbox', checked: !!checked, disabled });
  box.addEventListener('change', () => onChange?.(box.checked));
  return el('label', { class: 'switch' }, box, el('span', { class: 'switch-track' }), el('span', { text: label }));
}

export function table(columns, rows, { onRow, empty = 'Nothing here yet' } = {}) {
  if (!rows.length) return emptyState('Nothing here yet', empty);
  const wrap = el('div', { class: 'table-wrap' });
  const t = el('table', { class: 'table' });
  const head = el('tr', {}, columns.map(c => el('th', { text: c.label })));
  t.append(el('thead', {}, head));
  const body = el('tbody');
  for (const row of rows) {
    const tr = el('tr', onRow ? { onClick: () => onRow(row), tabindex: 0 } : {});
    if (onRow) tr.addEventListener('keydown', e => { if (e.key === 'Enter') onRow(row); });
    for (const c of columns) {
      const cell = el('td', { dataset: { label: c.label } });
      const content = c.render ? c.render(row) : row[c.key];
      if (content instanceof Node) cell.append(content); else cell.textContent = content ?? '—';
      tr.append(cell);
    }
    body.append(tr);
  }
  t.append(body);
  wrap.append(t);
  return wrap;
}

export function emptyState(title, hint = '', action = null) {
  return el('div', { class: 'empty' },
    el('div', { class: 'empty-icon', text: '◌' }),
    el('h3', { text: title }),
    hint ? el('p', { text: hint }) : null, action);
}

export function skeleton(rows = 4) {
  return el('div', { class: 'skeleton-wrap' }, ...Array.from({ length: rows }, () => el('div', { class: 'skeleton' })));
}

export function statTile(label, value, hint = '') {
  return el('div', { class: 'stat' },
    el('div', { class: 'stat-label', text: label }),
    el('div', { class: 'stat-value', text: String(value ?? '—') }),
    hint ? el('div', { class: 'stat-hint', text: hint }) : null);
}

export function tabs(items, active, onChange) {
  const nav = el('div', { class: 'tabs', role: 'tablist' });
  for (const item of items) {
    const id = typeof item === 'string' ? item : item.id;
    const label = typeof item === 'string' ? item : item.label;
    nav.append(el('button', {
      role: 'tab', class: 'tab' + (id === active ? ' is-active' : ''),
      'aria-selected': id === active, onClick: () => onChange(id),
    }, label));
  }
  return nav;
}

export function pager(total, page, pageSize, onChange) {
  const pages = Math.max(1, Math.ceil(total / pageSize));
  const wrap = el('div', { class: 'pager' });
  wrap.append(button('‹', { onClick: () => onChange(Math.max(1, page - 1)), disabled: page <= 1, title: 'Previous' }));
  wrap.append(el('span', { text: `Page ${page} / ${pages} · ${total} rows` }));
  wrap.append(button('›', { onClick: () => onChange(Math.min(pages, page + 1)), disabled: page >= pages, title: 'Next' }));
  return wrap;
}

function overlay(content, onClose, className = '') {
  const ov = el('div', { class: `ov ${className}` }, content);
  ov.addEventListener('click', e => { if (e.target === ov) close(); });
  const close = () => { ov.remove(); onClose?.(); };
  document.body.append(ov);
  const onKey = e => { if (e.key === 'Escape') { close(); document.removeEventListener('keydown', onKey); } };
  document.addEventListener('keydown', onKey);
  return { root: ov, close };
}

export function drawer(title, content, onClose) {
  const body = el('div', { class: 'drawer-body' }, content);
  const head = el('div', { class: 'drawer-head' },
    el('h2', { text: title }), button('✕', { variant: 'ghost', onClick: () => instance.close(), title: 'Close' }));
  const panel = el('div', { class: 'drawer' }, head, body);
  const instance = overlay(panel, onClose, 'ov-drawer');
  return instance;
}

export function modal(title, content, actions = [], onClose) {
  const foot = el('div', { class: 'modal-foot' }, ...actions);
  const panel = el('div', { class: 'modal', role: 'dialog', 'aria-modal': 'true' },
    el('div', { class: 'modal-head' }, el('h2', { text: title })),
    el('div', { class: 'modal-body' }, content), foot);
  return overlay(panel, onClose, 'ov-modal');
}

export function confirmDialog({ title, message, requireText = '', confirmLabel = 'Confirm', danger = false } = {}) {
  return new Promise(resolve => {
    let typed = null;
    const content = el('div', {}, el('p', { text: message }));
    if (requireText) {
      typed = input({ label: `Type “${requireText}” to confirm`, placeholder: requireText });
      content.append(typed);
    }
    let done = false;
    const finish = value => { if (done) return; done = true; instance.close(); resolve(value); };
    const actions = [
      button('Cancel', { onClick: () => finish(false) }),
      button(confirmLabel, { variant: danger ? 'danger' : 'primary', onClick: () => {
        if (typed && typed.querySelector('input').value.trim() !== requireText) {
          toast('Confirmation text does not match', 'danger'); return;
        }
        finish(true);
      } }),
    ];
    const instance = modal(title, content, actions, () => { if (!done) resolve(false); });
  });
}

let toastHost;
export function toast(message, tone = 'info') {
  if (!toastHost) {
    toastHost = el('div', { id: 'toasts', 'aria-live': 'polite', class: 'toasts' });
    document.body.append(toastHost);
  }
  const node = el('div', { class: `toast toast-${tone}`, text: message });
  toastHost.append(node);
  setTimeout(() => node.remove(), 4200);
}

export function banner(text, kind = 'info') {
  return el('div', { class: `banner banner-${kind}`, role: 'status', text });
}

export function diff(before = '', after = '') {
  const a = String(before).split('\n');
  const b = String(after).split('\n');
  let start = 0;
  while (start < a.length && start < b.length && a[start] === b[start]) start++;
  let end = 0;
  while (end < a.length - start && end < b.length - start && a[a.length - 1 - end] === b[b.length - 1 - end]) end++;
  const out = el('div', { class: 'diff' });
  for (const line of a.slice(0, start)) out.append(el('div', { class: 'diff-same', text: line }));
  for (const line of a.slice(start, a.length - end)) out.append(el('div', { class: 'diff-del', text: '− ' + line }));
  for (const line of b.slice(start, b.length - end)) out.append(el('div', { class: 'diff-ins', text: '+ ' + line }));
  for (const line of b.slice(b.length - end)) out.append(el('div', { class: 'diff-same', text: line }));
  return out;
}

export function questionPreview(q, mode = 'en') {
  const wrap = el('div', { class: 'preview' + (mode === 'both' ? ' preview-both' : '') });
  const one = lang => {
    const isHi = lang === 'hi';
    const box = el('div', { class: 'preview-col' });
    box.append(el('div', { class: 'preview-q' }));
    box.firstChild.innerHTML = sanitizeHtml(isHi ? (q.qh || q.q) : q.q);
    const list = el('div', { class: 'preview-options' });
    (isHi && (q.oh || []).length ? q.oh : q.o || []).forEach((opt, i) => {
      const row = el('div', { class: 'preview-opt' + (q.a === i ? ' is-key' : '') },
        el('span', { class: 'opt-key', text: 'ABCD'[i] || String(i + 1) }));
      const content = el('div', { class: 'opt-html' });
      content.innerHTML = sanitizeHtml(opt);
      row.append(content);
      list.append(row);
    });
    box.append(list);
    if (q.s && mode !== 'both') {
      const s = el('div', { class: 'preview-sol' });
      s.innerHTML = sanitizeHtml(isHi ? (q.sh || q.s) : q.s);
      box.append(el('h4', { text: 'Solution' }), s);
    }
    return box;
  };
  if (mode === 'both') { wrap.append(one('en'), one('hi')); }
  else if (mode === 'hi') wrap.append(one('hi'));
  else wrap.append(one('en'));
  return wrap;
}

export function fmtDate(iso) {
  if (!iso) return '—';
  try {
    const d = new Date(iso);
    return Number.isNaN(d.getTime()) ? String(iso) : d.toLocaleString(undefined, { dateStyle: 'medium', timeStyle: 'short' });
  } catch { return String(iso); }
}

export function ago(iso) {
  if (!iso) return '—';
  const ms = Date.now() - new Date(iso).getTime();
  const mins = Math.round(ms / 60000);
  if (mins < 1) return 'just now';
  if (mins < 60) return `${mins}m ago`;
  const hours = Math.round(mins / 60);
  if (hours < 24) return `${hours}h ago`;
  return `${Math.round(hours / 24)}d ago`;
}

export function pct(n) { return `${Math.round((Number(n) || 0) * 100)}%`; }

export function section(title, subtitle, actions = [], ...content) {
  return el('section', { class: 'panel' },
    el('div', { class: 'panel-head' },
      el('div', {}, el('h2', { text: title }), subtitle ? el('p', { class: 'muted', text: subtitle }) : null),
      el('div', { class: 'panel-actions' }, ...actions)),
    ...content);
}

export function loading(loader, placeholder) {
  const host = el('div', {}, skeleton());
  Promise.resolve(loader()).then(() => {
    host.replaceChildren(...(Array.isArray(placeholder) ? placeholder : [placeholder]));
  }).catch(err => {
    host.replaceChildren(banner(`Could not load: ${err.message}`, 'danger'), button('Retry', { onClick: () => location.reload() }));
  });
  return host;
}
