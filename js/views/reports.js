import { el, table, select, input, button, chip, statusChip, drawer, confirmDialog, toast, banner, fmtDate, ago, skeleton, section } from '../ui.js';
import { questionPreview } from '../ui.js';

export default async function render() {
  const host = el('div', {}, skeleton());
  const state = { status: 'open', kind: '', q: '' };
  const rowsHost = el('div', {});

  async function load() {
    rowsHost.replaceChildren(skeleton());
    const rows = await apiList();
    rowsHost.replaceChildren(
      table([
        { key: 'qid', label: 'Question', render: r => el('div', {}, el('strong', { text: r.qid }), el('div', { class: 'muted', text: r.context?.mock || '' })) },
        { key: 'kind', label: 'Kind' },
        { key: 'count', label: 'Reports' },
        { key: 'status', label: 'Status', render: r => statusChip(r.status) },
        { key: 'at', label: 'Received', render: r => ago(r.at) },
      ], rows, { onRow: r => openReport(r), empty: 'No reports match these filters.' }));
  }

  async function apiList() {
    const { api } = await import('../api.js');
    const all = await api.listReports({ status: state.status || '', kind: state.kind || '' });
    return all.filter(r => !state.q || r.qid.toLowerCase().includes(state.q.toLowerCase()) || String(r.note).toLowerCase().includes(state.q.toLowerCase()))
      .sort((a, b) => b.count - a.count || new Date(b.at) - new Date(a.at));
  }

  async function openReport(row) {
    const { api } = await import('../api.js');
    let question = null;
    try { question = await api.getQuestion(row.qid); } catch { question = null; }
    const others = (await api.listReports({ qid: row.qid })).filter(r => r.id !== row.id);
    const note = el('div', { class: 'field' }, el('span', { class: 'field-label', text: 'Resolution / reply' }),
      (() => { const t = document.createElement('textarea'); t.className = 'input textarea'; t.id = 'rep-resolution'; t.value = row.resolution || ''; return t; })());
    const actions = el('div', { class: 'row' },
      button('Assign to me', { variant: 'primary', onClick: async () => {
        try {
          const s = await api.whoami();
          await api.updateReport(row.id, { status: 'triaged', assignee: s.email });
          toast('Assigned to you'); d.close(); load();
        } catch (e) { toast(e.message, 'danger'); }
      } }),
      button('Mark invalid', { onClick: async () => {
        await api.updateReport(row.id, { status: 'invalid', resolution: note.querySelector('textarea').value });
        toast('Marked invalid'); d.close(); load();
      } }),
      button('Close with message', { onClick: async () => {
        await api.updateReport(row.id, { status: 'closed', resolution: note.querySelector('textarea').value });
        toast('Report closed'); d.close(); load();
      } }),
      button('Fix this question', { variant: 'primary', onClick: () => { d.close(); location.hash = `#/questions/${encodeURIComponent(row.qid)}`; } }));

    const d = drawer(`Report ${row.id}`, el('div', { class: 'stack' },
      el('div', { class: 'row' }, statusChip(row.status), chip(row.kind, 'warn'), chip(`${row.count} reports`, 'info')),
      el('p', {}, el('strong', { text: row.qid }), ' · ', row.context?.exam || ''),
      el('blockquote', { style: { borderLeft: '3px solid var(--border)', paddingLeft: '12px', color: 'var(--muted)' }, text: row.note }),
      note,
      question ? questionPreview(question, 'en') : el('div', { class: 'banner banner-warn', text: 'Question preview unavailable.' }),
      el('h3', { text: `Other reports on ${row.qid} (${others.length})` }),
      ...others.map(o => el('div', { class: 'row' }, chip(o.status), el('span', { text: o.note.slice(0, 90) }), el('span', { class: 'muted', text: ago(o.at) }))),
      actions), () => load());
  }

  const status = select({ label: 'Status', options: [
    { value: 'open', label: 'Open' }, { value: 'triaged', label: 'Triaged' },
    { value: 'closed', label: 'Closed' }, { value: 'invalid', label: 'Invalid' },
    { value: '', label: 'All' },
  ], value: state.status });
  status.querySelector('select').addEventListener('change', e => { state.status = e.target.value; load(); });
  const kind = select({ label: 'Kind', options: [
    { value: '', label: 'All' }, { value: 'wrong_key', label: 'Wrong key' }, { value: 'typo', label: 'Typo' },
    { value: 'hindi', label: 'Hindi' }, { value: 'image', label: 'Image' }, { value: 'other', label: 'Other' },
  ] });
  kind.querySelector('select').addEventListener('change', e => { state.kind = e.target.value; load(); });
  const search = input({ label: 'Search qid or note', placeholder: 'Q1000068628' });
  search.addEventListener('input', e => { state.q = e.target.value; load(); });

  host.replaceChildren(section('Student reports', 'Triage, fix, then close with a message. Bulk assignment is available on desktop.', [
    button('Refresh', { onClick: load }),
  ], el('div', { class: 'grid grid-3' }, status, kind, search), rowsHost));
  load().catch(err => host.replaceChildren(el('div', { class: 'banner banner-danger', text: `Could not load: ${err.message}` }), el('button', { class: 'btn', text: 'Retry', onClick: load })));
  return host;
}
