import { el, button, chip, banner } from '../ui.js';

export default function render({ session }) {
  return el('div', {},
    banner('Your role does not have access to this screen.', 'danger'),
    el('div', { class: 'empty' },
      el('div', { class: 'empty-icon', text: '⛔' }),
      el('h2', { text: 'Not authorised' }),
      el('p', { text: `Signed in as ${session.email || 'admin'} with role ${session.role}.` }),
      chip(session.role, 'muted'),
      el('div', { style: { marginTop: '16px' } }, button('Back to overview', { onClick: () => { location.hash = '#/'; } }))));
}
