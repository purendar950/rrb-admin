import { api } from './api.js';
import { read, write, remove } from './storage.js';

export const UI_SESSION_KEY = 'rrb_admin_session';
const KEY = UI_SESSION_KEY;
const STEP = 'rrb_admin_idle_step';

export function cachedSession() {
  return read(KEY, { signedIn: false, role: 'viewer', aal: 'aal1', email: '' });
}

function cache(who) {
  const session = {
    signedIn: !!who?.signedIn,
    role: who?.role || 'viewer',
    aal: who?.aal || 'aal1',
    email: who?.email || '',
  };
  write(KEY, session);
  return session;
}

export async function refreshSession() {
  try { return cache(await api.whoami()); }
  catch (err) {
    // A missing/expired token is a sign-out, not a temporary glitch.
    if (/not signed in|session expired|invalid token|unauthorised/i.test(String(err?.message))) {
      remove(KEY);
      return { signedIn: false, role: 'viewer', aal: 'aal1', email: '' };
    }
    return cachedSession();
  }
}

export async function signIn(credentials) {
  return cache(await api.login(credentials));
}

export async function signOut() {
  try { await api.logout(); } catch { /* ignore */ }
  remove(KEY);
}

// 30-minute idle timeout, per plan section 8.4.
export function startIdleWatch(onIdle, minutes = 30) {
  const limit = minutes * 60 * 1000;
  let timer;
  const arm = () => {
    clearTimeout(timer);
    timer = setTimeout(() => {
      write(STEP, 'idle');
      onIdle();
    }, limit);
  };
  for (const evt of ['pointerdown', 'keydown', 'scroll', 'focus']) {
    window.addEventListener(evt, arm, { passive: true });
  }
  arm();
  return () => clearTimeout(timer);
}
