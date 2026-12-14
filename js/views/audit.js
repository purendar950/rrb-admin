import { api } from '../api.js';
import { el, input, table, button, chip, section, skeleton, fmtDate, toast } from '../ui.js';

export default async function render() {
  const host = el('div', {}, skeleton());
  const body = el('div', {});
  let q = '';

  async function load() {
    body.replaceChildren(skeleton());
    let rows = await api.listAudit();
    if (q) rows = rows.filter(r => JSON.stringify(r).toLowerCase().includes(q.toLowerCase()));
    body.replaceChildren(table([
      { key: 'at', label: 'When', render: r => fmtDate(r.at) },
      { key: 'actor', label: 'Actor' },
      { key: 'action', label: 'Action', render: r => chip(r.action, 'info') },
      { key: 'target', label: 'Target', render: r => `${r.targetType}:${r.targetId}` },
      { key: 'before', label: 'Before', render: r => JSON.stringify(r.before) },
      { key: 'after', label: 'After', render: r => JSON.stringify(r.after) },
    ], rows, { empty: 'No audit rows match.' }));

    exportBtn.disabled = !rows.length;
  }

  const search = input({ label: 'Filter by actor, action or target', placeholder: 'override.publish' });
  search.addEventListener('input', e => { q = e.target.value; load(); });
  const exportBtn = button('Export CSV', { onClick: async () => {
    const rows = await api.listAudit();
    const cols = ['at', 'actor', 'action', 'targetType', 'targetId', 'before', 'after', 'ip_hash'];
    const csv = [cols.join(','), ...rows.map(r => cols.map(c => `"${String(r[c] ?? '').replace(/"/g, '""')}"`).join(','))].join('\n');
    const url = URL.createObjectURL(new Blob([csv], { type: 'text/csv' }));
    const a = document.createElement('a'); a.href = url; a.download = 'rrb-admin-audit.csv'; a.click();
    URL.revokeObjectURL(url); toast('CSV exported');
  } });

  host.replaceChildren(section('Audit log', 'Insert-only for functions and read-only for the owner. Never editable from the UI.', [
    search, exportBtn,
  ], body));
  load().catch(err => host.replaceChildren(el('div', { class: 'banner banner-danger', text: `Could not load: ${err.message}` }), el('button', { class: 'btn', text: 'Retry', onClick: load })));
  return host;
}
