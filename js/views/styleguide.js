import { el, button, chip, statusChip, input, textarea, select, switchBox, table, tabs, banner, emptyState, questionPreview, diff, section } from '../ui.js';

export default async function render() {
  const sampleQuestion = {
    q: '<p>Which icon represents <b>Save</b>?</p>',
    qh: '<p>सेव आइकॉन कौन-सा है?</p>',
    o: ['Floppy disk', 'Printer', 'Trash', 'Folder'], oh: ['फ्लॉपी डिस्क', 'प्रिंटर', 'ट्रैश', 'फ़ोल्डर'], a: 0,
    s: '<p>The <b>floppy disk</b> means Save.</p>',
  };
  const width = el('div', { class: 'stack', style: { maxWidth: '1280px' } });
  const setWidth = w => { width.style.maxWidth = `${w}px`; };

  return el('div', {},
    section('Design tokens', 'Dark by default; light follows the system on first load.', [],
      el('div', { class: 'grid grid-4' },
        ['bg', 'surface', 'surface-2', 'border', 'text', 'muted', 'accent', 'danger', 'warn', 'info'].map(t =>
          el('div', { class: 'stat' },
            el('div', { class: 'stat-label', text: `--${t}` }),
            el('div', { style: { width: '100%', height: '36px', borderRadius: '6px', background: `var(--${t})`, border: '1px solid var(--border)' } }))))),

    section('Viewport preview', 'Test at phone, tablet and desktop widths.', [
      button('390 px', { onClick: () => setWidth(390) }),
      button('820 px', { onClick: () => setWidth(820) }),
      button('1280 px', { onClick: () => setWidth(1280) }),
    ], [width]),

    section('Buttons & chips', '', [],
      el('div', { class: 'row' },
        button('Primary', { variant: 'primary' }), button('Secondary'), button('Ghost', { variant: 'ghost' }),
        button('Danger', { variant: 'danger' }), button('Small', { variant: 'secondary', size: 'sm' }),
        chip('open', 'warn'), statusChip('published'), statusChip('failed'))),

    section('Form controls', '', [],
      el('div', { class: 'grid grid-3' },
        input({ label: 'Input', placeholder: 'Type here' }),
        select({ label: 'Select', options: ['owner', 'editor', 'viewer'], value: 'editor' }),
        textarea({ label: 'Textarea', value: 'Notes…', rows: 3 }),
        switchBox('Enabled', true, () => {}),
        switchBox('Disabled', false, () => {}, true))),

    section('Table (becomes cards under 640px)', '', [],
      table([{ key: 'qid', label: 'Question' }, { key: 'status', label: 'Status' }, { key: 'note', label: 'Note' }], [
        { qid: 'Q1000068628', status: 'open', note: 'Missing options' },
        { qid: 'Q1000028313', status: 'published', note: 'Key corrected' },
      ])),

    section('Preview & diff', 'Question preview uses the same sanitiser as the editor.', [],
      questionPreview(sampleQuestion, 'both'),
      diff('The answer is option 2.', 'The answer is <b>option 3</b>.')),

    section('Feedback states', '', [],
      banner('Scheduled maintenance tonight.', 'info'),
      emptyState('No reports', 'New student reports will appear here.'),
      el('div', { class: 'grid grid-2' }, el('div', { class: 'skeleton' }), el('div', { class: 'skeleton' }))));
}
