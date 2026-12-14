import { api } from '../api.js';
import { el, table, button, input, textarea, select, switchBox, chip, modal, toast, banner, section, skeleton, fmtDate, ago } from '../ui.js';

export default async function render() {
  const host = el('div', {}, skeleton());
  const body = el('div', {});

  async function load() {
    body.replaceChildren(skeleton());
    const rows = await api.listAnnouncements();
    body.replaceChildren(table([
      { key: 'title', label: 'Title', render: r => el('div', {}, el('strong', { text: r.title }), r.pinned ? chip('pinned', 'info') : null) },
      { key: 'kind', label: 'Kind', render: r => chip(r.kind, r.kind === 'maintenance' ? 'danger' : 'info') },
      { key: 'audience', label: 'Audience' },
      { key: 'starts', label: 'Starts', render: r => ago(r.startsAt) },
      { key: 'ends', label: 'Ends', render: r => r.endsAt ? fmtDate(r.endsAt) : '—' },
      { key: 'actions', label: '', render: r => el('div', { class: 'row' },
        button('Edit', { size: 'sm', onClick: () => edit(r) }),
        button('Copy for Telegram', { size: 'sm', onClick: async () => {
          await navigator.clipboard?.writeText(`*${r.title}*\n${r.body}`);
          toast('Copied to clipboard');
        } }),
        button('Delete', { size: 'sm', variant: 'danger', onClick: async () => {
          await api.deleteAnnouncement(r.id); toast('Deleted'); load();
        } })) },
    ], rows, { empty: 'No announcements yet.' }));
  }

  function edit(row = {}) {
    const title = input({ label: 'Title', value: row.title || '' });
    const bodyField = textarea({ label: 'Body (Markdown)', value: row.body || '', rows: 8 });
    const kind = select({ label: 'Kind', options: ['info', 'update', 'maintenance'], value: row.kind || 'info' });
    const audience = select({ label: 'Audience', options: ['all', 'board', 'exam', 'signed-in'], value: row.audience || 'all' });
    const pinned = switchBox('Pinned', !!row.pinned, () => {});
    const m = modal(row.id ? 'Edit announcement' : 'New announcement',
      el('div', {}, title, bodyField, el('div', { class: 'grid grid-2' }, kind, audience), pinned), [
        button('Cancel', { onClick: () => m.close() }),
        button('Publish', { variant: 'primary', onClick: async () => {
          try {
            await api.saveAnnouncement({
              id: row.id, title: title.querySelector('input').value, body: bodyField.querySelector('textarea').value,
              kind: kind.querySelector('select').value, audience: audience.querySelector('select').value,
              pinned: pinned.querySelector('input').checked,
            });
            m.close(); toast('Announcement saved', 'success'); load();
          } catch (e) { toast(e.message, 'danger'); }
        } }),
      ]);
  }

  host.replaceChildren(section('Announcements', 'Students read these at start, cached and fail-open. Maintenance notices show as a banner.', [
    button('New announcement', { variant: 'primary', onClick: () => edit() }),
  ], banner('Announcements also support scheduled start/end times in the data model.', 'info'), body));
  load().catch(err => host.replaceChildren(el('div', { class: 'banner banner-danger', text: `Could not load: ${err.message}` }), el('button', { class: 'btn', text: 'Retry', onClick: load })));
  return host;
}
