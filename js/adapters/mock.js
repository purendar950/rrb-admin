import { seed } from '../mock-data.js';
import { read, write } from '../storage.js';
import { can } from '../roles.js';
import { sanitizeField, sanitizePatch } from '../sanitize.js';

const KEY = 'rrb_admin_mock_v2';

export function createMockAdapter() {
  let state = read(KEY, null) || seed();

  const save = () => write(KEY, state);
  const need = permission => {
    if (!can(state.session?.role, permission)) throw new Error(`forbidden: ${permission} is not allowed for ${state.session?.role}`);
    if (state.session?.aal !== 'aal2') throw new Error('2fa required for admin actions');
  };
  const uid = prefix => `${prefix}-${Math.random().toString(36).slice(2, 9)}`;
  const plain = text => String(text || '').replace(/<[^>]*>/g, ' ').replace(/\s+/g, ' ').trim();
  const audit = (action, targetType, targetId, before, after) => {
    state.audit.unshift({ id: uid('L'), at: new Date().toISOString(), actor: state.session?.email || 'unknown', action, targetType, targetId, before: before || {}, after: after || {}, ip_hash: 'sha256:demo' });
    state.audit = state.audit.slice(0, 500);
  };

  return {
    // ── session ──────────────────────────────────────────────────────────────
    reset() { state = seed(); save(); return this; },
    async setSession(s) { state.session = { ...state.session, ...s }; save(); return this.whoami(); },
    async whoami() { return { ...state.session }; },
    async login({ email, password, totp }) {
      if (!email || !password) throw new Error('Email and password are required');
      const row = state.roles.find(r => r.email.toLowerCase() === String(email).toLowerCase());
      if (!row) throw new Error('Invalid credentials');
      if (!/^\d{6}$/.test(String(totp || ''))) {
        state.session = { role: row.role, aal: 'aal1', email: row.email, signedIn: true };
        save();
        return this.whoami();
      }
      state.session = { role: row.role, aal: 'aal2', email: row.email, signedIn: true };
      save();
      return this.whoami();
    },
    async listTotpFactors() { return [{ id: 'demo-factor', factor_type: 'totp', status: 'verified' }]; },
    async enrollTotp() { return { id: 'demo-factor', totp: { qr_code: '', secret: 'DEMOONLY' } }; },
    async verifyTotp(code, factorId) {
      if (!/^\d{6}$/.test(String(code || ''))) throw new Error('Enter a 6-digit code');
      state.session.aal = 'aal2'; save(); return this.whoami();
    },
    async logout() { state.session = { role: 'viewer', aal: 'aal1', email: '', signedIn: false }; save(); },

    // ── reports ──────────────────────────────────────────────────────────────
    async submitReport({ qid, kind, note }) {
      const user = state.session?.email || 'anon-demo';
      const dup = state.reports.find(r => r.qid === qid && r.user === user && ['open', 'triaged'].includes(r.status));
      if (dup) return { ok: false, error: 'duplicate: you already have an open report on this question' };
      const today = new Date().toDateString();
      const count = state.reports.filter(r => r.user === user && new Date(r.at).toDateString() === today).length;
      if (count >= 20) return { ok: false, error: 'rate limit: 20 reports per day' };
      const row = { id: uid('R'), qid, kind: kind || 'other', note: String(note || '').slice(0, 500), status: 'open', assignee: '', resolution: '', user, at: new Date().toISOString(), context: { exam: '—', mock: '—', shown: null }, count: 1 };
      state.reports.unshift(row); save();
      return { ok: true, id: row.id };
    },
    async listReports(filter = {}) {
      need('reports:view');
      return state.reports.filter(r =>
        (!filter.status || r.status === filter.status) &&
        (!filter.kind || r.kind === filter.kind) &&
        (!filter.qid || r.qid === filter.qid)
      ).map(r => ({ ...r }));
    },
    async updateReport(id, patch) {
      need('reports:triage');
      const row = state.reports.find(r => r.id === id);
      if (!row) throw new Error('Report not found');
      Object.assign(row, patch, { at: new Date().toISOString() });
      audit('report.update', 'question_reports', id, {}, patch);
      save();
      return { ...row };
    },

    // ── questions / overrides ────────────────────────────────────────────────
    async searchQuestions(query = '') {
      need('question:view');
      const q = String(query).trim().toLowerCase();
      return state.questions.filter(x => !q ||
        x.qid.toLowerCase().includes(q) ||
        plain(x.q).toLowerCase().includes(q) ||
        (x.topic || '').toLowerCase().includes(q) ||
        (x.exam || '').toLowerCase().includes(q)
      ).map(x => ({ qid: x.qid, exam: x.exam, mock: x.mock, topic: x.topic, snippet: plain(x.q).slice(0, 200), hidden: !!x.hidden, overridden: state.overrides.some(o => o.qid === x.qid && o.status === 'published'), reported: state.reports.some(r => r.qid === x.qid && r.status === 'open'), flagged: (state.validatorIssues || []).some(i => i.qid === x.qid && !i.waived) }));
    },
    async getQuestion(qid) {
      need('question:view');
      const q = state.questions.find(x => x.qid === qid);
      if (!q) throw new Error('Question not found');
      return { ...q, stats: state.stats[qid] || { attempts: 0, correctRate: 0, skipRate: 0, avgSec: 0, dist: [] }, overrides: state.overrides.filter(o => o.qid === qid) };
    },
    async saveDraft({ qid, patch, reason, baseHash }) {
      need('question:edit');
      const clean = sanitizePatch(patch);
      const q = state.questions.find(x => x.qid === qid);
      const existing = state.overrides.filter(o => o.qid === qid).sort((a, b) => b.version - a.version)[0];
      const currentHash = q?.baseHash || existing?.baseHash || baseHash;
      if (baseHash && currentHash && baseHash !== currentHash) throw new Error('conflict: the question changed since you opened it');
      const row = { id: uid('O'), qid, patch: clean, reason: String(reason || '').slice(0, 500), status: 'draft', baseHash, author: state.session.email, reviewer: '', version: (existing?.version || 0) + 1, at: new Date().toISOString() };
      state.overrides.unshift(row); audit('override.save_draft', 'question_overrides', row.id, {}, { qid, patch: clean });
      save();
      return { ...row };
    },
    async submitOverride(id) {
      need('question:edit');
      const row = state.overrides.find(o => o.id === id);
      if (!row || row.status !== 'draft') throw new Error('Only a draft can be submitted');
      row.status = 'review'; audit('override.submit', 'question_overrides', id, { status: 'draft' }, { status: 'review' }); save();
      return { ...row };
    },
    async approveOverride(id) {
      need('override:approve');
      const row = state.overrides.find(o => o.id === id);
      if (!row || row.status !== 'review') throw new Error('Only a review can be approved');
      if (row.author === state.session.email && state.session.role !== 'owner') throw new Error('forbidden: you cannot approve your own change');
      row.status = 'approved'; row.reviewer = state.session.email;
      audit('override.approve', 'question_overrides', id, { status: 'review' }, { status: 'approved' }); save();
      return { ...row };
    },
    async rejectOverride(id, reason) {
      need('override:approve');
      const row = state.overrides.find(o => o.id === id);
      if (!row) throw new Error('Not found');
      row.status = 'rejected'; row.reason = `${row.reason || ''} [rejected: ${reason || 'no reason'}]`;
      audit('override.reject', 'question_overrides', id, {}, { reason }); save();
      return { ...row };
    },
    async listOverrides() { need('overrides:view'); return state.overrides.map(o => ({ ...o })); },
    async publishOverrides() {
      need('override:publish');
      const approved = state.overrides.filter(o => o.status === 'approved');
      const file = state.published || { version: 3, updated: null, items: {} };
      for (const o of approved) {
        file.items[o.qid] = { set: o.patch, reason: o.reason, by: o.author, at: o.at, base_hash: o.baseHash };
        o.status = 'published';
      }
      if (approved.length) {
        file.version = (file.version || 3) + 1;
        file.updated = new Date().toISOString();
        state.published = file;
        audit('override.publish', 'question_overrides', 'data-overrides.json', {}, { count: approved.length, version: file.version });
        save();
      }
      return { published: approved.map(o => ({ ...o })), file };
    },
    async revertOverride(id) {
      need('override:publish');
      const row = state.overrides.find(o => o.id === id);
      if (!row || row.status !== 'published') throw new Error('Only a published override can be reverted');
      row.status = 'reverted';
      if (state.published?.items?.[row.qid]) delete state.published.items[row.qid];
      audit('override.revert', 'question_overrides', id, { status: 'published' }, { status: 'reverted' });
      save();
      return { ...row };
    },
    async applyPublishedOverrides(questions) {
      const out = { ...questions };
      const items = state.published?.items || {};
      for (const [qid, item] of Object.entries(items)) {
        if (!out[qid]) continue;
        const next = { ...out[qid] };
        for (const [k, v] of Object.entries(item.set || {})) {
          next[k] = Array.isArray(v) ? v.map(sanitizeField) : sanitizeField(v);
        }
        if (item.hide) next.hidden = true;
        out[qid] = next;
      }
      return out;
    },

    // ── pipeline ─────────────────────────────────────────────────────────────
    async listPipeline() { need('pipeline:view'); return { paused: state.pipeline.paused, runs: state.pipeline.runs.map(r => ({ ...r })) }; },
    async triggerSync() {
      need('pipeline:control');
      if (state.pipeline.paused) throw new Error('Auto-sync is paused');
      if (state.pipeline.runs.some(r => r.status === 'running')) throw new Error('A sync is already running');
      const run = { id: uid('run'), kind: 'sync', status: 'success', at: new Date().toISOString(), duration: 88, runUrl: 'https://github.com/purendar950/rrb-mock-practice/actions', summary: { newMocks: 0, newQuestions: 12, conflicts: 0 } };
      state.pipeline.runs.unshift(run); audit('pipeline.trigger_sync', 'pipeline_events', run.id, {}, { status: 'success' }); save();
      return run;
    },
    async setPause(value) {
      need('pipeline:control');
      state.pipeline.paused = !!value;
      audit('pipeline.pause', 'pipeline_events', 'SYNC_PAUSED', { value: !value }, { value: !!value }); save();
      return { paused: state.pipeline.paused };
    },

    // ── announcements / flags ────────────────────────────────────────────────
    async listAnnouncements() { return state.announcements.map(a => ({ ...a })); },
    async saveAnnouncement(a) {
      need('announce:post');
      const row = { id: a.id || uid('A'), title: String(a.title || ''), body: String(a.body || ''), kind: a.kind || 'info', audience: a.audience || 'all', startsAt: a.startsAt || new Date().toISOString(), endsAt: a.endsAt || null, pinned: !!a.pinned, createdBy: state.session.email };
      const i = state.announcements.findIndex(x => x.id === row.id);
      if (i < 0) state.announcements.unshift(row); else state.announcements[i] = row;
      audit('announcement.save', 'announcements', row.id, {}, row); save();
      return row;
    },
    async deleteAnnouncement(id) { need('announce:post'); state.announcements = state.announcements.filter(a => a.id !== id); audit('announcement.delete', 'announcements', id, {}, {}); save(); return { ok: true }; },
    async getFlags() { return { ...state.flags }; },
    async setFlag(key, value) {
      need('flags:manage');
      const before = { value: state.flags[key] };
      state.flags[key] = value;
      audit('flag.set', 'feature_flags', key, before, { value }); save();
      return this.getFlags();
    },

    // ── users / support / roles / audit ──────────────────────────────────────
    async lookupUsers(q = '') {
      need('users:view');
      const s = String(q).toLowerCase();
      return state.users.filter(u => !s || [u.id, u.username, u.emailMasked, u.fullName].some(v => String(v).toLowerCase().includes(s))).map(u => ({ ...u }));
    },
    async resetProgress(userId, reason) {
      need('users:manage');
      const u = state.users.find(x => x.id === userId); if (!u) throw new Error('User not found');
      u.attempts = 0; audit('user.reset_progress', 'profiles', userId, { attempts: '>0' }, { attempts: 0, reason }); save(); return { ...u };
    },
    async suspendUser(userId, suspended, reason) {
      need('users:manage');
      const u = state.users.find(x => x.id === userId); if (!u) throw new Error('User not found');
      u.suspended = !!suspended; audit('user.suspend', 'profiles', userId, { suspended: !suspended }, { suspended: !!suspended, reason }); save(); return { ...u };
    },
    async exportUser(userId) {
      need('users:contact');
      const u = state.users.find(x => x.id === userId); if (!u) throw new Error('User not found');
      return { exportedAt: new Date().toISOString(), user: { ...u }, attempts: [] };
    },
    async deleteUser(userId, reason) {
      need('override:publish');
      state.users = state.users.filter(u => u.id !== userId);
      audit('user.delete', 'profiles', userId, {}, { reason }); save(); return { ok: true };
    },
    async listTickets() { need('support:manage'); return state.tickets.map(t => ({ ...t, notes: [...t.notes] })); },
    async replyTicket(id, text) {
      need('support:manage');
      const t = state.tickets.find(x => x.id === id); if (!t) throw new Error('Ticket not found');
      t.notes.push({ at: new Date().toISOString(), by: state.session.email, text: String(text || '').slice(0, 1000) });
      t.status = 'open'; audit('support.reply', 'support_tickets', id, {}, { text }); save(); return { ...t };
    },
    async setTicketStatus(id, status) {
      need('support:manage');
      const t = state.tickets.find(x => x.id === id); if (!t) throw new Error('Ticket not found');
      t.status = status; save(); return { ...t };
    },
    async listRoles() { need('roles:manage'); return state.roles.map(r => ({ ...r })); },
    async inviteRole(email, role) {
      need('roles:manage');
      if (!state.roles.some(r => r.role === 'owner')) throw new Error('No owner remains');
      const row = { user_id: uid('u'), email, role, createdBy: state.session.email, createdAt: new Date().toISOString(), aal: 'aal1' };
      state.roles.push(row); audit('role.invite', 'admin_roles', row.user_id, {}, { email, role }); save(); return row;
    },
    async changeRole(userId, role) {
      need('roles:manage');
      const row = state.roles.find(r => r.user_id === userId); if (!row) throw new Error('Not found');
      if (row.role === 'owner' && role !== 'owner' && state.roles.filter(r => r.role === 'owner').length === 1) throw new Error('Cannot demote the last owner');
      const before = { role: row.role }; row.role = role;
      audit('role.change', 'admin_roles', userId, before, { role }); save(); return row;
    },
    async revokeRole(userId) {
      need('roles:manage');
      const row = state.roles.find(r => r.user_id === userId); if (!row) throw new Error('Not found');
      if (row.role === 'owner' && state.roles.filter(r => r.role === 'owner').length === 1) throw new Error('Cannot revoke the last owner');
      state.roles = state.roles.filter(r => r.user_id !== userId);
      audit('role.revoke', 'admin_roles', userId, { role: row.role }, {}); save(); return { ok: true };
    },
    async listAudit() { need('audit:view'); return state.audit.map(a => ({ ...a })); },

    // ── validator, hindi, legal pages ────────────────────────────────────────
    async listValidatorIssues() { return state.validatorIssues.map(i => ({ ...i })); },
    async waiveIssue(qid, reason) {
      need('validator:waive');
      const i = state.validatorIssues.find(x => x.qid === qid); if (!i) throw new Error('Not found');
      i.waived = true; i.reason = reason; audit('validator.waive', 'known_data_issues', qid, { waived: false }, { waived: true, reason }); save(); return { ...i };
    },
    async listHindiQueue() { need('hindi:review'); return state.hindi.map(h => ({ ...h })); },
    async approveHindi(id, hi) {
      need('hindi:review');
      const row = state.hindi.find(h => h.id === id); if (!row) throw new Error('Not found');
      if (hi) row.hi = hi;
      row.status = 'approved'; audit('hindi.approve', 'data-hi-cache.json', row.qid, {}, { hi: row.hi }); save(); return { ...row };
    },
    async publishHindi() {
      need('hindi:review');
      const approved = state.hindi.filter(h => h.status === 'approved');
      for (const h of approved) h.status = 'published';
      audit('hindi.publish', 'data-hi-cache.json', 'batch', {}, { count: approved.length }); save();
      return { count: approved.length };
    },
    async listContentPages() { return state.contentPages.map(p => ({ ...p })); },
    async saveContentPage(slug, body_md, title) {
      need('settings:manage');
      let row = state.contentPages.find(p => p.slug === slug);
      if (!row) { row = { slug, title: title || slug }; state.contentPages.push(row); }
      const before = { body_md: row.body_md }; row.body_md = body_md; row.updatedBy = state.session.email;
      audit('content_page.save', 'content_pages', slug, before, { body_md }); save(); return { ...row };
    },
  };
}
