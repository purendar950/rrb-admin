import { api } from '../api.js';
import { el, input, select, switchBox, table, button, chip, emptyState, skeleton, section, ago } from '../ui.js';

export default async function render() {
  const host = el('div', {}, skeleton());
  const filters = { hasReport: false, flagged: false, hidden: false, overridden: false, q: '' };
  const result = el('div', {});

  async function load() {
    result.replaceChildren(skeleton());
    let rows = await api.searchQuestions(filters.q);
    rows = rows.filter(r =>
      (!filters.hasReport || r.reported) && (!filters.flagged || r.flagged) &&
      (!filters.hidden || r.hidden) && (!filters.overridden || r.overridden));
    result.replaceChildren(table([
      { key: 'qid', label: 'Question', render: r => el('div', {}, el('strong', { text: r.qid }), el('div', { class: 'muted', text: r.snippet })) },
      { key: 'exam', label: 'Exam' },
      { key: 'topic', label: 'Topic' },
      { key: 'flags', label: 'Flags', render: r => el('div', { class: 'row' },
        r.reported ? chip('reported', 'warn') : null, r.flagged ? chip('validator', 'danger') : null,
        r.overridden ? chip('overridden', 'success') : null, r.hidden ? chip('hidden', 'muted') : null) },
      { key: 'open', label: '', render: r => button('Open', { size: 'sm', onClick: () => { location.hash = `#/questions/${encodeURIComponent(r.qid)}`; } }) },
    ], rows, { empty: 'No questions found. Try a different search or clear filters.' }));
  }

  const search = input({ label: 'Search qid, text, exam or topic', placeholder: 'e.g. Q1000068628 or centripetal' });
  search.addEventListener('input', e => { filters.q = e.target.value; load(); });
  const toggles = el('div', { class: 'grid grid-4' },
    switchBox('Has report', false, v => { filters.hasReport = v; load(); }),
    switchBox('Failed validator', false, v => { filters.flagged = v; load(); }),
    switchBox('Hidden', false, v => { filters.hidden = v; load(); }),
    switchBox('Overridden', false, v => { filters.overridden = v; load(); }));

  host.replaceChildren(section('Question bank', 'Searches the compact index; opening a question fetches only its own chunk.', [],
    search, toggles, result));
  load().catch(err => host.replaceChildren(el('div', { class: 'banner banner-danger', text: `Could not load: ${err.message}` }), el('button', { class: 'btn', text: 'Retry', onClick: load })));
  return host;
}
