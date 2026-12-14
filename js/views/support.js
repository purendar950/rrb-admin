import { api } from '../api.js';
import { el, table, button, textarea, select, drawer, toast, banner, section, skeleton, chip, ago } from '../ui.js';

export default async function render() {
  const host = el('div', {}, skeleton());
  const body = el('div', {});

  async function load() {
    body.replaceChildren(skeleton());
    const rows = await api.listTickets();
    body.replaceChildren(table([
      { key: 'subject', label: 'Subject', render: r => el('strong', { text: r.subject }) },
      { key: 'user', label: 'User' },
      { key: 'status', label: 'Status', render: r => chip(r.status, r.status === 'open' ? 'warn' : 'success') },
      { key: 'assignee', label: 'Assignee' },
      { key: 'notes', label: 'Notes', render: r => r.notes.length },
      { key: 'open', label: '', render: r => button('Open', { size: 'sm', onClick: () => open(r) }) },
    ], rows, { empty: 'No support tickets.' }));
  }

  function open(row) {
    const reply = textarea({ label: 'Reply / internal note', rows: 5 });
    const status = select({ label: 'Status', options: ['open', 'closed'], value: row.status });
    const notes = el('div', { class: 'stack' }, ...row.notes.map(n => el('div', { class: 'panel' },
      el('div', { class: 'row' }, chip(n.by, 'muted'), el('span', { class: 'muted', text: ago(n.at) })),
      el('p', { text: n.text }))));
    const d = drawer(`Ticket · ${row.subject}`, el('div', { class: 'stack' },
      el('p', { text: row.body }), notes, reply, status,
      el('div', { class: 'row' },
        button('Send reply', { variant: 'primary', onClick: async () => {
          const text = reply.querySelector('textarea').value.trim();
          if (!text) return toast('Write a reply first', 'warn');
          await api.replyTicket(row.id, text); toast('Reply saved'); d.close(); load();
        } }),
        button('Set status', { onClick: async () => {
          await api.setTicketStatus(row.id, status.querySelector('select').value); toast('Status updated'); d.close(); load();
        } }))), () => load());
  }

  host.replaceChildren(section('Support inbox', 'Tickets link to users and questions. Replies are audited.', [], body));
  load().catch(err => host.replaceChildren(el('div', { class: 'banner banner-danger', text: `Could not load: ${err.message}` }), el('button', { class: 'btn', text: 'Retry', onClick: load })));
  return host;
}
