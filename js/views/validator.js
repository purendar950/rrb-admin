import { api } from '../api.js';
import { can } from '../roles.js';
import { el, table, button, chip, banner, modal, textarea, toast, section, skeleton } from '../ui.js';

export default async function render(ctx) {
  const host = el('div', {}, skeleton());
  const body = el('div', {});

  async function load() {
    body.replaceChildren(skeleton());
    const rows = await api.listValidatorIssues();
    body.replaceChildren(
      rows.some(r => !r.waived) ? banner(`${rows.filter(r => !r.waived).length} known data problem(s) still open.`, 'warn') : null,
      table([
        { key: 'qid', label: 'Question', render: r => el('strong', { text: r.qid }) },
        { key: 'kind', label: 'Source', render: r => chip(r.kind) },
        { key: 'description', label: 'Problem' },
        { key: 'waived', label: 'State', render: r => chip(r.waived ? 'waived' : 'open', r.waived ? 'muted' : 'warn') },
        { key: 'actions', label: '', render: r => el('div', { class: 'row' },
          button('Open in editor', { size: 'sm', onClick: () => { location.hash = `#/questions/${encodeURIComponent(r.qid)}`; } }),
          !r.waived && can(ctx.session.role, 'validator:waive') ? button('Waive', { size: 'sm', onClick: () => {
            const why = textarea({ label: 'Reason for waiving', placeholder: 'Needs the original image source…', rows: 3 });
            const m = modal(`Waive ${r.qid}`, why, [
              button('Cancel', { onClick: () => m.close() }),
              button('Waive', { variant: 'primary', onClick: async () => {
                const reason = why.querySelector('textarea').value.trim();
                if (!reason) return toast('A reason is required', 'warn');
                await api.waiveIssue(r.qid, reason); m.close(); toast('Waived with reason'); load();
              } }),
            ]);
          } }) : null) },
      ], rows, { empty: 'No known data issues.' }));
  }

  host.replaceChildren(section('Validator', 'Known issues from scripts/known_data_issues.json. Waiving records a reason in the audit log.', [], body));
  load().catch(err => host.replaceChildren(el('div', { class: 'banner banner-danger', text: `Could not load: ${err.message}` }), el('button', { class: 'btn', text: 'Retry', onClick: load })));
  return host;
}
