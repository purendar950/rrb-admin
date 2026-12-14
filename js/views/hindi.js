import { api } from '../api.js';
import { el, table, button, chip, statusChip, modal, textarea, toast, banner, section, skeleton } from '../ui.js';

export default async function render() {
  const host = el('div', {}, skeleton());
  const body = el('div', {});

  async function load() {
    body.replaceChildren(skeleton());
    const rows = await api.listHindiQueue();
    body.replaceChildren(table([
      { key: 'qid', label: 'Question', render: r => el('strong', { text: r.qid }) },
      { key: 'en', label: 'English' },
      { key: 'hi', label: 'Hindi' },
      { key: 'status', label: 'Status', render: r => statusChip(r.status) },
      { key: 'open', label: '', render: r => button('Review', { size: 'sm', onClick: () => open(r) }) },
    ], rows, { empty: 'No Hindi questions pending review.' }));
  }

  function open(row) {
    const en = el('div', { class: 'preview-col', text: row.en });
    const hi = textarea({ label: 'Hindi text', value: row.hi || '', rows: 6 });
    const m = modal(`Hindi review · ${row.qid}`,
      el('div', { class: 'editor-grid' }, en, hi), [
        button('Reject / edit later', { onClick: () => m.close() }),
        button('Approve', { variant: 'primary', onClick: async () => {
          await api.approveHindi(row.id, hi.querySelector('textarea').value);
          m.close(); toast('Approved'); load();
        } }),
      ]);
  }

  host.replaceChildren(section('Hindi review', 'Approved translations are published into data-hi-cache.json by a function — no browser GitHub token.', [
    button('Publish approved', { variant: 'primary', onClick: async () => {
      const r = await api.publishHindi();
      toast(`Published ${r.count} translation(s)`, 'success'); load();
    } }),
  ], banner('Replaces syncHiToGitHub() and the browser PAT field in the student app.', 'info'), body));
  load().catch(err => host.replaceChildren(el('div', { class: 'banner banner-danger', text: `Could not load: ${err.message}` }), el('button', { class: 'btn', text: 'Retry', onClick: load })));
  return host;
}
