import { CONFIG } from '../config.js';
import { el, input, button, chip, banner, toast, esc } from '../ui.js';

const DEMO = ['owner@example.com', 'editor@example.com', 'moderator@example.com', 'support@example.com', 'viewer@example.com'];
const LOCK_KEY = 'rrb_admin_login_attempts';

export default async function render({ api, params, navigate, refreshSession }) {
  const host = document.getElementById('login-card');
  if (!host) return;
  let step = params.step === 'totp' ? 'totp' : 'password';
  let email = sessionStorage.getItem('rrb_admin_email') || (CONFIG.mode === 'mock' ? DEMO[0] : '');
  let attempts = Number(sessionStorage.getItem(LOCK_KEY) || 0);
  let enrolledFactorId = '';
  let enrolment = null;

  function paint() {
    host.replaceChildren();
    host.append(el('h1', { text: 'rrb-admin' }),
      el('p', { class: 'muted', text: step === 'totp' ? 'Enter your 6-digit authenticator code.' : 'Sign in with your admin account.' }));

    if (attempts >= 5) {
      host.append(banner('Too many failed attempts. Try again later or contact the owner.', 'danger'));
      return;
    }
    const form = el('form', {});
    let emailInput, passInput, totpInput;
    if (step === 'password') {
      emailInput = input({ label: 'Email', type: 'email', value: email, required: true, autocomplete: 'username' });
      passInput = input({ label: 'Password', type: 'password', required: true, autocomplete: 'current-password' });
      form.append(emailInput, passInput);
    } else {
      host.append(chip(`Signed in as ${email}`, 'info'));
      totpInput = input({ label: 'Authenticator code', inputmode: 'numeric', placeholder: '000000', required: true, minlength: 6, maxlength: 6 });
      if (enrolment) {
        host.append(el('div', { class: 'panel' },
          el('h3', { text: 'Enrol two-factor authentication' }),
          enrolment.qr_code ? el('img', { src: enrolment.qr_code, alt: 'TOTP QR code', style: { width: '180px', height: '180px', background: '#fff', padding: '8px', borderRadius: '8px' } }) : null,
          enrolment.secret ? el('p', {}, el('strong', { text: 'Secret: ' }), el('code', { text: enrolment.secret })) : null,
          el('p', { class: 'muted', text: 'Scan with your authenticator app (Google Authenticator, Aegis, 1Password…), then enter the code below.' })));
      }
      form.append(totpInput);
    }
    form.append(el('div', { class: 'row' },
      button(step === 'totp' ? 'Verify' : 'Continue', { type: 'submit', variant: 'primary' }),
      step === 'totp' ? button('Use a different account', { onClick: () => { step = 'password'; paint(); } }) : null));

    form.addEventListener('submit', async e => {
      e.preventDefault();
      const submit = form.querySelector('button[type=submit]');
      submit.disabled = true;
      try {
        if (step === 'password') {
          email = emailInput.querySelector('input').value.trim();
          sessionStorage.setItem('rrb_admin_email', email);
          const who = await api.login({ email, password: passInput.querySelector('input').value });
          await refreshSession();
          if (who.aal === 'aal2' || !CONFIG.requireMfa) { navigate('/'); return; }
          step = 'totp'; paint();
        } else {
          const code = totpInput.querySelector('input').value.trim();
          let factors = [];
          if (typeof api.listTotpFactors === 'function') factors = await api.listTotpFactors();
          if (!factors.length && typeof api.enrollTotp === 'function' && !enrolledFactorId) {
            const enrolled = await api.enrollTotp();
            enrolledFactorId = enrolled.id;
            enrolment = enrolled.totp || {};
            toast('Scan the QR code, then enter the 6-digit code');
            paint();
            return;
          }
          const who = await api.verifyTotp(code, enrolledFactorId);
          await refreshSession();
          if (who.aal !== 'aal2') throw new Error('2FA verification failed');
          attempts = 0; sessionStorage.removeItem(LOCK_KEY);
          navigate('/');
        }
      } catch (err) {
        attempts += 1;
        sessionStorage.setItem(LOCK_KEY, String(attempts));
        toast(err.message || 'Sign-in failed', 'danger');
        submit.disabled = false;
        paint();
      }
    });
    host.append(form);

    if (CONFIG.mode === 'mock' && step === 'password') {
      host.append(el('div', { class: 'panel', style: { marginTop: '18px' } },
        el('h3', { text: 'Demo accounts' }),
        el('p', { class: 'muted', text: 'Pick an email, any password, then any 6-digit code. Roles are real — try viewer@example.com to see route guards.' }),
        ...DEMO.map(a => el('button', {
          class: 'btn btn-sm', onClick: () => { email = a; sessionStorage.setItem('rrb_admin_email', a); paint(); },
        }, a))));
    }
  }
  paint();
}
