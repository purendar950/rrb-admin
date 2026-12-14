import { api } from '../api.js';
import { el, input, table, button, chip, drawer, confirmDialog, toast, banner, section, skeleton, fmtDate, ago } from '../ui.js';

export default async function render() {
  const host = el('div', {}, skeleton());
  const body = el('div', {});
  let q = '';

  async function load() {
    body.replaceChildren(skeleton());
    const rows = await api.lookupUsers(q);
    body.replaceChildren(table([
      { key: 'username', label: 'User', render: r => el('div', {}, el('strong', { text: r.username }), el('div', { class: 'muted', text: r.emailMasked })) },
      { key: 'attempts', label: 'Attempts' },
      { key: 'lastSeen', label: 'Last seen', render: r => ago(r.lastSeen) },
      { key: 'signupAt', label: 'Joined', render: r => fmtDate(r.signupAt) },
      { key: 'suspended', label: 'State', render: r => chip(r.suspended ? 'suspended' : 'active', r.suspended ? 'danger' : 'success') },
      { key: 'open', label: '', render: r => button('Open', { size: 'sm', onClick: () => open(r) }) },
    ], rows, { empty: 'No users found.' }));
  }

  function open(user) {
    const notes = el('div', { class: 'stack' },
      el('div', { class: 'grid grid-2' },
        el('div', { class: 'stat' }, el('div', { class: 'stat-label', text: 'Email' }), el('div', { text: user.emailMasked })),
        el('div', { class: 'stat' }, el('div', { class: 'stat-label', text: 'Mobile' }), el('div', { text: user.mobileMasked }))),
      el('p', { class: 'muted', text: 'Contact details are masked for everyone except the owner. Anonymous accounts have no email.' }),
      el('div', { class: 'row' },
        button('Reset progress', { variant: 'danger', onClick: async () => {
          const ok = await confirmDialog({ title: 'Reset progress', message: `Delete all attempts for ${user.username}?`, requireText: 'RESET', confirmLabel: 'Reset', danger: true });
          if (!ok) return;
          await api.resetProgress(user.id, 'Admin reset'); toast('Progress reset'); d.close(); load();
        } }),
        button(user.suspended ? 'Unsuspend' : 'Suspend', { variant: user.suspended ? 'primary' : 'danger', onClick: async () => {
          const ok = await confirmDialog({ title: user.suspended ? 'Unsuspend user' : 'Suspend user', message: `${user.suspended ? 'Restore' : 'Block'} ${user.username}?`, confirmLabel: 'Apply', danger: !user.suspended });
          if (!ok) return;
          await api.suspendUser(user.id, !user.suspended, 'Admin action'); toast('User updated'); d.close(); load();
        } }),
        button('Export data', { onClick: async () => {
          const data = await api.exportUser(user.id);
          const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
          const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = `${user.username}-export.json`; a.click();
          URL.revokeObjectURL(a.href);
        } }),
        button('Delete account', { variant: 'danger', onClick: async () => {
          const ok = await confirmDialog({ title: 'Delete account', message: `Permanently delete ${user.username}?`, requireText: 'DELETE', confirmLabel: 'Delete', danger: true });
          if (!ok) return;
          await api.deleteUser(user.id, 'DPDP request'); toast('Deleted'); d.close(); load();
        } })));
    const d = drawer(`User · ${user.username}`, notes, () => load());
  }

  const search = input({ label: 'Search username, masked email or id', placeholder: 'anon or u-' });
  search.addEventListener('input', e => { q = e.target.value; load(); });
  host.replaceChildren(section('Users', 'DPDP: export and deletion are available; contact details stay masked.', [],
    banner('Most students use anonymous sessions — those accounts have no email to contact.', 'info'), search, body));
  load().catch(err => host.replaceChildren(el('div', { class: 'banner banner-danger', text: `Could not load: ${err.message}` }), el('button', { class: 'btn', text: 'Retry', onClick: load })));
  return host;
}
