import { api } from '../api.js';
import { el, switchBox, input, button, confirmDialog, toast, banner, section, skeleton, fmtDate } from '../ui.js';

const LABELS = {
  maintenance_mode: 'Maintenance mode — student app becomes read-only',
  ai_tutor_enabled: 'AI tutor enabled',
  offline_pack_enabled: 'Offline pack enabled',
  reattempt_default: 'Default to reattempt mode',
};

export default async function render() {
  const host = el('div', {}, skeleton());
  const body = el('div', { class: 'grid grid-2' });

  async function load() {
    body.replaceChildren(skeleton());
    const flags = await api.getFlags();
    const rows = Object.keys(flags).filter(k => k !== 'min_app_version').map(key =>
      el('div', { class: 'panel' },
        switchBox(LABELS[key] || key, !!flags[key], async value => {
          const ok = await confirmDialog({ title: 'Change feature flag', message: `${LABELS[key] || key} → ${value ? 'ON' : 'OFF'}?`, confirmLabel: 'Apply', danger: !value });
          if (!ok) { load(); return; }
          try { await api.setFlag(key, value); toast('Flag updated'); load(); }
          catch (e) { toast(e.message, 'danger'); load(); }
        })));
    const version = input({ label: 'Minimum app version (forces refresh)', value: flags.min_app_version || '1.0.0' });
    version.addEventListener('change', async () => {
      await api.setFlag('min_app_version', version.value.trim());
      toast('Minimum version updated');
    });
    body.replaceChildren(...rows, el('div', { class: 'panel' }, version,
      el('p', { class: 'muted', text: 'Every change writes a before/after audit row and shows the last editor.' })));
  }

  host.replaceChildren(section('Flags & maintenance', 'Student app reads flags at start, caches them and fails open if the fetch fails.', [],
    banner('Use maintenance mode before a risky deploy; switch it off only after the deploy succeeds.', 'warn'), body));
  load().catch(err => host.replaceChildren(el('div', { class: 'banner banner-danger', text: `Could not load: ${err.message}` }), el('button', { class: 'btn', text: 'Retry', onClick: load })));
  return host;
}
