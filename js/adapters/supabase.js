// Production adapter. All privileged writes go through Edge Functions, which
// re-check JWT, role, aal2 and rate limits. Reads go through RLS-protected REST.
// No service key is ever present in this browser bundle.

// Separate from js/auth.js's UI cache key ('rrb_admin_session'). Sharing a key
// meant the UI cache overwrote the auth session and every screen said "Not signed in".
export const AUTH_SESSION_KEY = 'rrb_admin_auth_session';

export function createSupabaseAdapter(config) {
  const base = String(config.supabaseUrl || '').replace(/\/+$/, '');
  const anon = config.anonKey || '';
  const functions = config.functionsBase || `${base}/functions/v1`;

  const getSession = () => {
    try { return JSON.parse(localStorage.getItem(AUTH_SESSION_KEY) || 'null'); } catch { return null; }
  };
  const saveSession = session => localStorage.setItem(AUTH_SESSION_KEY, JSON.stringify(session));

  async function refreshAccessToken() {
    const session = getSession();
    if (!session?.refresh_token) throw new Error('Not signed in');
    const r = await fetch(`${base}/auth/v1/token?grant_type=refresh_token`, {
      method: 'POST',
      headers: { apikey: anon, 'Content-Type': 'application/json' },
      body: JSON.stringify({ refresh_token: session.refresh_token }),
    });
    if (!r.ok) {
      localStorage.removeItem(AUTH_SESSION_KEY);
      throw new Error('Session expired — sign in again');
    }
    const data = await r.json();
    const next = { ...session, ...data, refresh_token: data.refresh_token || session.refresh_token };
    saveSession(next);
    return next;
  }

  async function request(path, { method = 'GET', body, auth = true, _retried = false } = {}) {
    const headers = { apikey: anon, 'Content-Type': 'application/json' };
    if (auth) {
      const session = getSession();
      if (!session?.access_token) throw new Error('Not signed in');
      headers.Authorization = `Bearer ${session.access_token}`;
    }
    const r = await fetch(path, { method, headers, body: body === undefined ? undefined : JSON.stringify(body) });
    if (r.status === 401 && auth && !_retried) {
      await refreshAccessToken();
      return request(path, { method, body, auth, _retried: true });
    }
    if (!r.ok) {
      const detail = await r.text().catch(() => '');
      throw new Error(`Supabase ${r.status}: ${detail.slice(0, 200)}`);
    }
    if (r.status === 204) return null;
    return r.json();
  }

  const rest = (table, query = '') => request(`${base}/rest/v1/${table}?${query}`);
  const call = (name, body = {}) => request(`${functions}/${name}`, { method: 'POST', body });
  const list = rows => (Array.isArray(rows) ? rows : []);

  return {
    async setSession(session) { saveSession(session); return this.whoami(); },
    async whoami() { return call('admin-whoami'); },
    async login({ email, password, totp }) {
      const r = await fetch(`${base}/auth/v1/token?grant_type=password`, {
        method: 'POST',
        headers: { apikey: anon, 'Content-Type': 'application/json' },
        body: JSON.stringify({ email, password }),
      });
      if (!r.ok) throw new Error('Invalid credentials');
      const session = await r.json();
      saveSession(session);
      if (totp) await this.verifyTotp(totp);
      return this.whoami();
    },
    async listTotpFactors() {
      const session = getSession();
      if (!session?.access_token) return [];
      const r = await fetch(`${base}/auth/v1/mfa/factors`, {
        headers: { apikey: anon, Authorization: `Bearer ${session.access_token}` },
      });
      if (!r.ok) return [];
      const data = await r.json();
      return (data.factors || []).filter(f => f.factor_type === 'totp' && f.status === 'verified');
    },
    async enrollTotp() {
      const session = getSession();
      const r = await fetch(`${base}/auth/v1/mfa/factors/totp`, {
        method: 'POST',
        headers: { apikey: anon, 'Content-Type': 'application/json', Authorization: `Bearer ${session.access_token}` },
        body: JSON.stringify({ friendly_name: 'rrb-admin' }),
      });
      if (!r.ok) throw new Error('Could not start 2FA enrolment');
      return r.json();
    },
    async verifyTotp(code, factorId) {
      const session = getSession();
      if (!session?.access_token) throw new Error('Sign in with your password first');
      const factors = await this.listTotpFactors();
      const factor = factors.find(f => f.id === factorId) || factors[0] || (factorId ? { id: factorId } : null);
      if (!factor) throw new Error('No 2FA factor enrolled — enrol first');
      const ch = await fetch(`${base}/auth/v1/mfa/factors/${factor.id}/challenge`, {
        method: 'POST',
        headers: { apikey: anon, Authorization: `Bearer ${session.access_token}` },
      });
      if (!ch.ok) throw new Error('Could not start 2FA challenge');
      const { id: challengeId } = await ch.json();
      const vr = await fetch(`${base}/auth/v1/mfa/factors/${factor.id}/verify`, {
        method: 'POST',
        headers: { apikey: anon, 'Content-Type': 'application/json', Authorization: `Bearer ${session.access_token}` },
        body: JSON.stringify({ code: String(code), challengeId }),
      });
      if (!vr.ok) throw new Error('Invalid 2FA code');
      const elevated = await vr.json();
      saveSession({
        ...session, access_token: elevated.access_token || session.access_token,
        refresh_token: elevated.refresh_token || session.refresh_token,
      });
      return this.whoami();
    },
    async logout() { localStorage.removeItem(AUTH_SESSION_KEY); },

    async submitReport(body) { return call('report-submit', body); },
    listReports: async (f = {}) => {
      const parts = ['select=*'];
      if (f.status) parts.push(`status=eq.${encodeURIComponent(f.status)}`);
      if (f.kind) parts.push(`kind=eq.${encodeURIComponent(f.kind)}`);
      if (f.qid) parts.push(`qid=eq.${encodeURIComponent(f.qid)}`);
      return list(await rest('question_reports', parts.join('&')));
    },
    updateReport: async (id, patch) => call('report-update', { id, patch }),

    searchQuestions: async q => call('question-search', { q }),
    getQuestion: async qid => call('question-get', { qid }),
    saveDraft: async body => call('override-save-draft', body),
    submitOverride: async id => call('override-submit', { id }),
    approveOverride: async id => call('override-approve', { id }),
    rejectOverride: async (id, reason) => call('override-reject', { id, reason }),
    listOverrides: async () => list(await rest('question_overrides', 'select=*&order=created_at.desc')),
    publishOverrides: async () => call('override-publish', {}),
    publishLiveOverrides: async items => call('override-publish-live', { items }),
    revertOverride: async id => call('override-revert', { id }),
    applyPublishedOverrides: async questions => call('overrides-apply-local', { questions }),

    listPipeline: async () => call('pipeline-status', {}),
    triggerSync: async () => call('pipeline-trigger-sync', {}),
    setPause: async value => call('pipeline-pause', { value }),

    listAnnouncements: async () => list(await rest('announcements', 'select=*&order=starts_at.desc')),
    saveAnnouncement: async a => call('announce-publish', a),
    deleteAnnouncement: async id => call('announce-delete', { id }),
    getFlags: async () => Object.fromEntries(list(await rest('feature_flags', 'select=key,value')).map(r => {
      const v = r.value;
      return [r.key, v && typeof v === 'object' && 'value' in v ? v.value : v];
    })),
    setFlag: async (key, value) => call('flags-set', { key, value }),

    lookupUsers: async q => call('user-lookup', { q }),
    resetProgress: async (id, reason) => call('user-reset-progress', { id, reason }),
    suspendUser: async (id, suspended, reason) => call('user-suspend', { id, suspended, reason }),
    exportUser: async id => call('user-export', { id }),
    deleteUser: async (id, reason) => call('user-delete', { id, reason }),
    listTickets: async () => list(await rest('support_tickets', 'select=*&order=created_at.desc')),
    replyTicket: async (id, text) => call('support-reply', { id, text }),
    setTicketStatus: async (id, status) => call('support-status', { id, status }),
    listRoles: async () => list(await rest('admin_roles', 'select=*')),
    inviteRole: async (email, role) => call('role-invite', { email, role }),
    changeRole: async (userId, role) => call('role-change', { userId, role }),
    revokeRole: async userId => call('role-revoke', { userId }),
    listAudit: async () => list(await rest('audit_log', 'select=*&order=at.desc&limit=500')),

    listValidatorIssues: async () => call('validator-list', {}),
    waiveIssue: async (qid, reason) => call('validator-waive', { qid, reason }),
    listHindiQueue: async () => list(await rest('hindi_reviews', 'select=*&status=eq.pending')),
    approveHindi: async (id, hi) => call('hindi-approve', { id, hi }),
    publishHindi: async () => call('hindi-approve-publish', {}),
    listContentPages: async () => list(await rest('content_pages', 'select=*')),
    saveContentPage: async (slug, body_md, title) => call('content-page-save', { slug, body_md, title }),
  };
}
