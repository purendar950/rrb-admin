import { api } from '../api.js';
import { can } from '../roles.js';
import { el, tabs, table, button, chip, statusChip, drawer, confirmDialog, toast, diff, banner, section, skeleton } from '../ui.js';

export default async function render(ctx) {
  const host = el('div', {}, skeleton());
  let status = 'review';
  const body = el('div', {});
  const { session } = ctx;

  async function load() {
    body.replaceChildren(skeleton());
    const all = await api.listOverrides();
    const rows = all.filter(o => status === 'all' || o.status === status);
    body.replaceChildren(table([
      { key: 'qid', label: 'Question', render: r => el('strong', { text: r.qid }) },
      { key: 'reason', label: 'Reason' },
      { key: 'version', label: 'Version', render: r => `v${r.version}` },
      { key: 'status', label: 'Status', render: r => statusChip(r.status) },
      { key: 'author', label: 'Author' },
      { key: 'open', label: '', render: r => button('Inspect', { size: 'sm', onClick: () => openItem(r) }) },
    ], rows, { empty: `No overrides in “${status}”.` }));
  }

  async function openItem(row) {
    const fresh = (await api.listOverrides()).find(o => o.id === row.id) || row;
    const content = el('div', { class: 'stack' },
      el('div', { class: 'row' }, statusChip(fresh.status), chip(`v${fresh.version}`, 'muted'), chip(fresh.author, 'muted')),
      el('p', { text: fresh.reason || 'No reason recorded' }),
      el('h4', { text: 'Change' }),
      diff(JSON.stringify({}, null, 2), JSON.stringify(fresh.patch, null, 2)),
      el('div', { class: 'row' },
        status === 'review' && can(session.role, 'override:approve') ? button('Approve', { variant: 'primary', onClick: async () => {
          await api.approveOverride(fresh.id); toast('Approved'); d.close(); load();
        } }) : null,
        status === 'review' && can(session.role, 'override:approve') ? button('Reject', { variant: 'danger', onClick: async () => {
          await api.rejectOverride(fresh.id, 'Rejected by admin'); toast('Rejected'); d.close(); load();
        } }) : null,
        status === 'published' && can(session.role, 'override:publish') ? button('Revert', { variant: 'danger', onClick: async () => {
          const ok = await confirmDialog({ title: 'Revert override', message: `Remove the published override for ${fresh.qid}?`, requireText: 'REVERT', confirmLabel: 'Revert', danger: true });
          if (!ok) return;
          await api.revertOverride(fresh.id); toast('Reverted'); d.close(); load();
        } }) : null,
        button('Open question', { onClick: () => { d.close(); location.hash = `#/questions/${encodeURIComponent(fresh.qid)}`; } })));
    const d = drawer(`Override ${fresh.id}`, content, () => load());
  }

  const buttons = el('div', { class: 'row' },
    can(session.role, 'override:publish') ? button('Publish approved batch', { variant: 'primary', onClick: async () => {
      const ok = await confirmDialog({ title: 'Publish overrides', message: 'Commit all approved overrides to data-overrides.json and deploy?', requireText: 'PUBLISH', confirmLabel: 'Publish', danger: true });
      if (!ok) return;
      try {
        const result = await api.publishOverrides();
        toast(result.published.length ? `Published ${result.published.length} override(s)` : 'Nothing approved to publish', result.published.length ? 'success' : 'warn');
        load();
      } catch (e) { toast(e.message, 'danger'); }
    } }) : null,
    button('Refresh', { onClick: load }));

  host.replaceChildren(section('Overrides', 'Drafts → review → approved → published. History rows are immutable.', [buttons],
    tabs([
      { id: 'draft', label: 'Drafts' }, { id: 'review', label: 'In review' }, { id: 'approved', label: 'Approved' },
      { id: 'published', label: 'Published' }, { id: 'reverted', label: 'Reverted' }, { id: 'all', label: 'All' },
    ], status, id => { status = id; load(); }), body));
  load().catch(err => host.replaceChildren(el('div', { class: 'banner banner-danger', text: `Could not load: ${err.message}` }), el('button', { class: 'btn', text: 'Retry', onClick: load })));
  return host;
}
