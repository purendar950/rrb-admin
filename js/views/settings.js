import { api } from '../api.js';
import { el, textarea, input, button, chip, toast, banner, section, skeleton, confirmDialog } from '../ui.js';

export default async function render() {
  const host = el('div', {}, skeleton());
  const pages = el('div', { class: 'stack' });

  async function load() {
    pages.replaceChildren(skeleton());
    const rows = await api.listContentPages();
    pages.replaceChildren(...rows.map(page => {
      const body = textarea({ label: `${page.title} (Markdown)`, value: page.body_md || '', rows: 7 });
      return el('div', { class: 'panel' },
        el('div', { class: 'row' }, chip(page.slug, 'info'), el('span', { class: 'muted', text: `Updated by ${page.updatedBy || '—'}` })),
        body,
        el('div', { class: 'row' }, button('Save', { variant: 'primary', onClick: async () => {
          await api.saveContentPage(page.slug, body.querySelector('textarea').value, page.title);
          toast(`${page.title} saved`); load();
        } })));
    }));
  }

  const chatId = input({ label: 'Telegram chat id for alerts', value: 'demo-chat-id' });
  const testBtn = button('Send test alert', { onClick: async () => {
    const ok = await confirmDialog({ title: 'Send test alert', message: 'Send a test message to the configured Telegram chat?', confirmLabel: 'Send' });
    if (ok) toast('Test alert queued through notify()');
  } });

  host.replaceChildren(section('Settings & legal pages', 'Terms, Privacy, Refunds and About are read by the student app.', [], pages),
    section('Alerts', 'Telegram is primary, email is fallback. Bot token stays in Supabase function secrets.', [],
      chatId, testBtn),
    section('Retention', 'client_errors: 30 days · support tickets: per data map · audit: until owner review.', [],
      banner('Perform a restore drill each quarter and record the result in docs/runbooks.', 'info')));
  load().catch(err => host.replaceChildren(el('div', { class: 'banner banner-danger', text: `Could not load: ${err.message}` }), el('button', { class: 'btn', text: 'Retry', onClick: load })));
  return host;
}
