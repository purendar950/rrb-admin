import { api } from '../api.js';
import { el, table, button, input, select, modal, confirmDialog, toast, chip, section, skeleton, fmtDate } from '../ui.js';
import { ROLES } from '../roles.js';

export default async function render() {
  const host = el('div', {}, skeleton());
  const body = el('div', {});

  async function load() {
    body.replaceChildren(skeleton());
    const rows = await api.listRoles();
    body.replaceChildren(table([
      { key: 'email', label: 'Admin' },
      { key: 'role', label: 'Role', render: r => chip(r.role, r.role === 'owner' ? 'success' : 'info') },
      { key: 'aal', label: '2FA', render: r => chip(r.aal === 'aal2' ? 'enrolled' : 'not enrolled', r.aal === 'aal2' ? 'success' : 'warn') },
      { key: 'createdAt', label: 'Invited', render: r => fmtDate(r.createdAt) },
      { key: 'actions', label: '', render: r => el('div', { class: 'row' },
        select({ options: ROLES.map(x => ({ value: x, label: x })), value: r.role }),
        button('Change', { size: 'sm', onClick: async (e) => {
          const value = e.target.closest('tr').querySelector('select').value;
          try { await api.changeRole(r.user_id, value); toast('Role changed'); load(); }
          catch (err) { toast(err.message, 'danger'); }
        } }),
        button('Revoke', { size: 'sm', variant: 'danger', onClick: async () => {
          const ok = await confirmDialog({ title: 'Revoke role', message: `Remove admin access for ${r.email}?`, requireText: 'REVOKE', confirmLabel: 'Revoke', danger: true });
          if (!ok) return;
          try { await api.revokeRole(r.user_id); toast('Revoked'); load(); }
          catch (err) { toast(err.message, 'danger'); }
        } })) },
    ], rows, { empty: 'No admins yet.' }));
  }

  function invite() {
    const email = input({ label: 'Email', type: 'email', required: true });
    const role = select({ label: 'Role', options: ROLES.filter(r => r !== 'owner'), value: 'viewer' });
    const m = modal('Invite an admin', el('div', {}, email, role), [
      button('Cancel', { onClick: () => m.close() }),
      button('Invite', { variant: 'primary', onClick: async () => {
        try {
          await api.inviteRole(email.querySelector('input').value.trim(), role.querySelector('select').value);
          m.close(); toast('Invited — they must sign in and enrol 2FA'); load();
        } catch (e) { toast(e.message, 'danger'); }
      } }),
    ]);
  }

  host.replaceChildren(section('Roles', 'Invite-only. Roles live in admin_roles, never in a user-editable profile.', [
    button('Invite admin', { variant: 'primary', onClick: invite }),
  ], body));
  load().catch(err => host.replaceChildren(el('div', { class: 'banner banner-danger', text: `Could not load: ${err.message}` }), el('button', { class: 'btn', text: 'Retry', onClick: load })));
  return host;
}
