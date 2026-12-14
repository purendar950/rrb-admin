import { api } from '../api.js';
import { el, statTile, button, chip, banner, section, emptyState, fmtDate, ago, skeleton } from '../ui.js';

export default async function render() {
  const host = el('div', {}, skeleton(6));
  try {
    const [reports, pipeline, flags, announcements] = await Promise.all([
      api.listReports({ status: 'open' }), api.listPipeline(), api.getFlags(), api.listAnnouncements(),
    ]);
    const runs = pipeline.runs || [];
    const lastSync = runs.find(r => r.kind === 'sync');
    const lastDeploy = runs.find(r => r.kind === 'deploy');
    const failed = runs.filter(r => r.status === 'failed');
    const conflicts = runs.reduce((n, r) => n + (r.summary?.conflicts || 0), 0);

    const alerts = [];
    if (pipeline.paused) alerts.push(el('div', {}, chip('warn', 'warn'), ' Auto-sync is paused.', button('Resume', { size: 'sm', onClick: () => { location.hash = '#/pipeline'; } })));
    if (flags.maintenance_mode) alerts.push(el('div', {}, chip('maintenance', 'danger'), ' Maintenance mode is on in the student app.'));
    for (const f of failed.slice(0, 3)) alerts.push(el('div', {}, chip(f.kind, 'danger'), ` ${f.kind} failed ${ago(f.at)} — ${f.summary?.newBroken || ''} issue(s).`));
    if (conflicts) alerts.push(el('div', {}, chip(`${conflicts} conflicts`, 'warn'), ' Upstream question text changed after an override.'));
    if (reports.length) alerts.push(el('div', {}, chip(`${reports.length} open`, 'warn'), ' Student reports need triage.', button('Triage', { size: 'sm', onClick: () => { location.hash = '#/reports'; } })));

    const quick = [
      ['Triage reports', '/reports'], ['Fix a question', '/questions'], ['Review overrides', '/overrides'],
      ['Pipeline', '/pipeline'], ['Post announcement', '/announcements'],
    ].map(([label, path]) => button(label, { onClick: () => { location.hash = '#' + path; } }));

    host.replaceChildren(
      el('div', { class: 'grid grid-4' },
        statTile('Open reports', reports.length, 'Students waiting on an answer'),
        statTile('Active users · 1d', 128, 'Mock sample metric'),
        statTile('Tests finished · 7d', 1462, 'Mock sample metric'),
        statTile('Data version', 'v3', `Last sync ${ago(lastSync?.at)}`)),

      section('Health', `Last deploy ${ago(lastDeploy?.at)} · ${lastDeploy?.summary?.files || 0} published files`, [],
        el('div', { class: 'grid grid-3' },
          statTile('Last sync', lastSync?.status || '—', fmtDate(lastSync?.at)),
          statTile('Last deploy', lastDeploy?.status || '—', fmtDate(lastDeploy?.at)),
          statTile('Failed runs · 7d', failed.length, 'See the pipeline screen'))),

      section('Alerts', alerts.length ? `${alerts.length} item(s) need attention` : 'Nothing needs attention', [],
        alerts.length ? el('div', { class: 'stack' }, ...alerts.map(a => el('div', { class: 'banner banner-warn' }, a))) : emptyState('All clear', 'No failed runs, conflicts or open reports.')),

      section('Quick links', '', [], el('div', { class: 'row' }, ...quick)),

      section('Recent activity', 'Newest announcements', [],
        el('div', { class: 'stack' }, ...announcements.slice(0, 3).map(a => el('div', { class: 'row' },
          chip(a.kind, a.kind === 'maintenance' ? 'danger' : 'info'), el('strong', { text: a.title }),
          el('span', { class: 'muted', text: ago(a.startsAt) }))))),
    );
  } catch (err) {
    host.replaceChildren(banner(err.message, 'danger'));
  }
  return host;
}
