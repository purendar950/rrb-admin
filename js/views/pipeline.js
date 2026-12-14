import { api } from '../api.js';
import { can } from '../roles.js';
import { el, table, button, chip, banner, confirmDialog, toast, section, skeleton, statTile, fmtDate, ago, switchBox, emptyState } from '../ui.js';

export default async function render(ctx) {
  const host = el('div', {}, skeleton());
  const runsHost = el('div', {});

  async function load() {
    runsHost.replaceChildren(skeleton());
    const data = await api.listPipeline();
    const runs = data.runs || [];
    const failed = runs.filter(r => r.status === 'failed');
    const last = runs[0];
    runsHost.replaceChildren(
      el('div', { class: 'grid grid-4' },
        statTile('Last sync', last?.status || '—', ago(last?.at)),
        statTile('Failed runs', failed.length, 'Last 7 days'),
        statTile('New questions', runs.reduce((n, r) => n + (r.summary?.newQuestions || 0), 0)),
        statTile('Conflicts', runs.reduce((n, r) => n + (r.summary?.conflicts || 0), 0), 'Upstream changed after override')),
      data.paused ? banner('Auto-sync is paused. Scheduled runs will exit early.', 'warn') : null,
      table([
        { key: 'kind', label: 'Kind', render: r => chip(r.kind) },
        { key: 'status', label: 'Status', render: r => chip(r.status, r.status === 'success' ? 'success' : r.status === 'failed' ? 'danger' : 'info') },
        { key: 'at', label: 'When', render: r => fmtDate(r.at) },
        { key: 'duration', label: 'Seconds', render: r => r.duration },
        { key: 'summary', label: 'Summary', render: r => el('span', { text: JSON.stringify(r.summary || {}) }) },
        { key: 'url', label: 'Run', render: r => el('a', { href: r.runUrl, target: '_blank', rel: 'noopener noreferrer', text: 'View ↗' }) },
      ], runs, { empty: 'No runs recorded yet.' }));
  }

  async function togglePause(value) {
    await api.setPause(value);
    toast(value ? 'Auto-sync paused' : 'Auto-sync resumed');
    load();
  }

  host.replaceChildren(section('Pipeline', 'Sync runs twice daily at 00:30 and 12:30 UTC, then deploys with content hashes.', [
    can(ctx.session.role, 'pipeline:control') ? button('Run sync now', { variant: 'primary', onClick: async () => {
      try { await api.triggerSync(); toast('Sync started', 'success'); load(); }
      catch (e) { toast(e.message, 'danger'); }
    } }) : null,
    can(ctx.session.role, 'pipeline:control') ? button('Pause / resume', { onClick: async () => {
      const data = await api.listPipeline();
      const ok = await confirmDialog({ title: data.paused ? 'Resume auto-sync' : 'Pause auto-sync', message: data.paused ? 'Allow the scheduled workflow to run again?' : 'Scheduled syncs will exit early until resumed.', confirmLabel: data.paused ? 'Resume' : 'Pause', danger: !data.paused });
      if (ok) await togglePause(!data.paused);
    } }) : null,
    button('Refresh', { onClick: load }),
  ], runsHost,
    el('div', { class: 'panel' },
      el('h3', { text: 'Recovery' }),
      el('p', { class: 'muted', text: 'A bad data commit is reverted with a pull request — never a force push. The revert helper lives in the Edge Function pipeline-revert.' }),
      button('Create revert PR', { disabled: !can(ctx.session.role, 'pipeline:control'), onClick: () => toast('Use the owner-only revert function from the audit trail') }))));
  load().catch(err => host.replaceChildren(el('div', { class: 'banner banner-danger', text: `Could not load: ${err.message}` }), el('button', { class: 'btn', text: 'Retry', onClick: load })));
  return host;
}
