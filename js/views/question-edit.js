import { api } from '../api.js';
import { can } from '../roles.js';
import { el, input, textarea, button, chip, tabs, questionPreview, statTile, modal, confirmDialog, toast, banner, diff, fmtDate, pct, skeleton, section, drawer } from '../ui.js';

export default async function render(ctx) {
  const { qid, session } = ctx;
  const host = el('div', {}, skeleton());
  try {
    const q = await api.getQuestion(qid);
    const patch = {
      q: q.q || '', qh: q.qh || '', o: [...(q.o || [])], oh: [...(q.oh || [])],
      a: Number(q.a) || 0, s: q.s || '', sh: q.sh || '', tp: q.tp || '',
    };
    let lang = 'en';
    let selectedHistory = null;

    const preview = el('div', {});
    const paintPreview = () => preview.replaceChildren(questionPreview({ ...q, ...patch }, lang));
    const editPanel = el('div', { class: 'stack' });
    const inputs = {};

    const textField = (key, label, rows = 3) => {
      const t = textarea({ label, value: patch[key], rows });
      const area = t.querySelector('textarea') || t;
      area.addEventListener('input', () => { patch[key] = area.value; paintPreview(); markDirty(); });
      inputs[key] = area;
      return t;
    };
    const optionField = (arrKey, i, label) => {
      const n = input({ label, value: patch[arrKey][i] || '' });
      const box = n.querySelector('input') || n;
      box.addEventListener('input', () => { patch[arrKey][i] = box.value; paintPreview(); markDirty(); });
      return n;
    };
    const dirty = el('span', { class: 'muted', text: '' });
    function markDirty() { dirty.textContent = 'Unsaved changes'; }

    const enFields = el('div', {},
      textField('q', 'Question text (HTML allowed)', 3),
      el('div', { class: 'field' }, el('span', { class: 'field-label', text: 'Options (A–D)' }),
        ...[0, 1, 2, 3].map(i => optionField('o', i, String.fromCharCode(65 + i)))),
      el('div', { class: 'field' }, el('span', { class: 'field-label', text: 'Correct option' }),
        el('div', { class: 'row', id: 'answer-row' }, ...[0, 1, 2, 3].map(i => {
          const b = button(String.fromCharCode(65 + i), { size: 'sm', variant: patch.a === i ? 'primary' : 'secondary', onClick: () => {
            patch.a = i; paint(); markDirty();
          } });
          b.dataset.answer = String(i);
          return b;
        }))),
      textField('s', 'Solution (HTML allowed)', 5));

    const hiFields = el('div', {},
      textField('qh', 'प्रश्न (Hindi, HTML allowed)', 3),
      el('div', { class: 'field' }, el('span', { class: 'field-label', text: 'विकल्प (A–D)' }),
        ...[0, 1, 2, 3].map(i => optionField('oh', i, String.fromCharCode(65 + i)))),
      textField('sh', 'समाधान (Hindi)', 5));

    const tpField = input({ label: 'Topic', value: patch.tp });
    tpField.querySelector('input')?.addEventListener('input', e => { patch.tp = e.target.value; markDirty(); });

    function paint() {
      editPanel.replaceChildren(
        tabs([{ id: 'en', label: 'English' }, { id: 'hi', label: 'Hindi' }, { id: 'both', label: 'EN + HI' }], lang, id => { lang = id; paint(); paintPreview(); }),
        lang !== 'hi' ? enFields : null, lang !== 'en' ? hiFields : null, tpField,
        el('div', { class: 'row' }, button('Hide question', { variant: 'danger', size: 'sm', onClick: async () => {
          const ok = await confirmDialog({ title: 'Hide question', message: `Hide ${qid} from lists and scoring?`, requireText: 'HIDE', confirmLabel: 'Hide', danger: true });
          if (!ok) return;
          await api.saveDraft({ qid, patch: { hide: true }, reason: 'Hidden by admin', baseHash: q.baseHash });
          toast('Hide override saved as draft');
        } }), dirty));
      for (const b of editPanel.querySelectorAll('[data-answer]')) {
        b.className = `btn btn-sm btn-${Number(b.dataset.answer) === patch.a ? 'primary' : 'secondary'}`;
      }
      paintPreview();
    }

    const stats = q.stats || {};
    const dist = stats.dist || [];
    const top = dist.length ? dist.indexOf(Math.max(...dist)) : -1;
    const statPanel = el('div', { class: 'stack' },
      el('div', { class: 'grid grid-2' },
        statTile('Attempts', stats.attempts || 0), statTile('Correct', pct(stats.correctRate)),
        statTile('Skipped', pct(stats.skipRate)), statTile('Avg time', `${stats.avgSec || 0}s`)),
      dist.length ? el('div', {}, el('h4', { text: 'Option distribution' }),
        ...dist.map((n, i) => el('div', { class: 'row' }, chip('ABCD'[i], i === q.a ? 'success' : 'muted'), el('span', { text: `${n}%` })))) : null,
      top >= 0 && top !== Number(q.a) ? banner(`Most students chose ${'ABCD'[top]} while the key is ${'ABCD'[q.a]} — verify this question.`, 'warn') : null);

    async function saveDraft() {
      try {
        const result = await api.saveDraft({ qid, patch: { ...patch }, reason: 'Editor correction', baseHash: q.baseHash });
        toast(`Saved draft ${result.id}`, 'success');
        dirty.textContent = 'Saved as draft';
        await render(ctx).then(view => host.replaceChildren(view));
      } catch (err) {
        if (/conflict/i.test(err.message)) {
          modal('Editing conflict', el('div', {},
            el('p', { text: 'Someone changed this question while you were editing.' }),
            el('h4', { text: 'Current (their version)' }), questionPreview(q, 'en'),
            el('h4', { text: 'Your version' }), questionPreview({ ...q, ...patch }, 'en')), [
            button('Use theirs', { onClick: () => { location.reload(); } }),
            button('Overwrite', { variant: 'danger', onClick: async () => {
              try { await api.saveDraft({ qid, patch: { ...patch }, reason: 'Conflict — overwritten', baseHash: q.baseHash }); toast('Saved with overwrite'); location.reload(); }
              catch (e) { toast(e.message, 'danger'); }
            } }),
          ]);
        } else toast(err.message, 'danger');
      }
    }

    const history = el('div', { class: 'stack' }, ...(q.overrides || []).map(o =>
      el('div', { class: 'row' }, chip(o.status, o.status === 'published' ? 'success' : 'muted'),
        el('span', { text: `${o.reason || 'edit'} · v${o.version}` }),
        el('span', { class: 'muted', text: fmtDate(o.at) }),
        button('Diff', { size: 'sm', onClick: () => {
          selectedHistory = o;
          const d = drawer(`Override ${o.id}`, el('div', {},
            el('p', { class: 'muted', text: o.reason || '' }),
            diff(JSON.stringify(o.patch, null, 2), JSON.stringify(patch, null, 2))));
          return d;
        } }))));

    const actions = el('div', { class: 'panel' },
      el('div', { class: 'row' },
        can(session.role, 'question:edit') ? button('Save draft', { variant: 'primary', onClick: saveDraft }) : null,
        can(session.role, 'question:edit') ? button('Submit for review', { onClick: async () => {
          const drafts = (await api.listOverrides()).filter(o => o.qid === qid && o.status === 'draft');
          if (!drafts.length) return toast('Save a draft first', 'warn');
          await api.submitOverride(drafts[0].id); toast('Sent for review'); location.reload();
        } }) : null,
        can(session.role, 'override:publish') ? button('Approve & publish', { variant: 'primary', onClick: async () => {
          const ok = await confirmDialog({ title: 'Publish override', message: `Publish the change to ${qid} to every student?`, requireText: 'PUBLISH', confirmLabel: 'Publish', danger: true });
          if (!ok) return;
          try {
            const reviews = (await api.listOverrides()).filter(o => o.qid === qid && o.status === 'review');
            for (const r of reviews) await api.approveOverride(r.id);
            const result = await api.publishOverrides();
            toast(`Published ${result.published.length} override(s) — version ${result.file.version || 3}`, 'success');
          } catch (e) { toast(e.message, 'danger'); }
        } }) : null,
        can(session.role, 'override:publish') && q.overrides?.some(o => o.status === 'published') ? button('Revert published', { variant: 'danger', onClick: async () => {
          const ok = await confirmDialog({ title: 'Revert override', message: 'Remove this override from the published file?', requireText: 'REVERT', confirmLabel: 'Revert', danger: true });
          if (!ok) return;
          const published = q.overrides.find(o => o.status === 'published');
          await api.revertOverride(published.id); toast('Reverted'); location.reload();
        } }) : null));

    host.replaceChildren(
      el('div', { class: 'row' }, chip(qid, 'info'), chip(q.exam, 'muted'), chip(q.mock, 'muted'),
        el('span', { class: 'spacer' }), button('Back to questions', { onClick: () => { location.hash = '#/questions'; } })),
      el('div', { class: 'editor-grid' },
        section('Editor', 'HTML is sanitised before preview and publish.', [], editPanel, actions),
        el('div', {}, section('Live preview', 'Matches the student app rendering.', [], preview),
          section('Question stats', 'From aggregate views — never raw student rows.', [], statPanel),
          section('History', 'Override versions are never edited in place.', [], history))));
    paint();
  } catch (err) {
    host.replaceChildren(banner(err.message, 'danger'), button('Back', { onClick: () => { location.hash = '#/questions'; } }));
  }
  return host;
}
