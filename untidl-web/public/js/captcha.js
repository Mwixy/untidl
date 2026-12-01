// Cloudflare Turnstile on the login / sign-up forms. Usually invisible: it only shows a checkbox
// when Cloudflare isn't sure. Each token works once, so forms call reset() after every submit.
import { LANG, t } from './i18n.js';
import { esc } from './util.js';

const KEY = document.querySelector('meta[name="turnstile-sitekey"]')?.content || '';
let loading = null;

function load() {
  if (window.turnstile) return Promise.resolve(window.turnstile);
  return (loading ||= new Promise((resolve, reject) => {
    const s = document.createElement('script');
    s.src = 'https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit';
    s.async = true;
    s.onload = () => resolve(window.turnstile);
    s.onerror = () => { loading = null; reject(new Error('Turnstile failed to load')); };
    document.head.append(s);
  }));
}

/**
 * Inside the phone app the check may not run at all: a button opens it in the phone's real browser, and once it has
 * passed there this page goes on with a "pass:" instead of a token (server: requireHuman). Shows Cloudflare's error code.
 */
function browserCheck(el, action, code, settle) {
  const box = el.parentElement;
  if (box.querySelector('.cap-out')) return;
  const state = Array.from(crypto.getRandomValues(new Uint8Array(16)), (b) => b.toString(16).padStart(2, '0')).join('');
  box.insertAdjacentHTML('beforeend', `<div class="cap-out"><small>${t('The security check could not run here.')}${code ? ` (${esc(code)})` : ''}</small>${window.accordMobile ? `<button type="button" class="btn btn-grey btn-sm">${t('Do it in the browser')}</button>` : ''}</div>`);
  box.querySelector('.cap-out button')?.addEventListener('click', () => {
    location.href = `/human?a=${action}&s=${state}&l=${LANG === 'tr' ? 'tr' : 'en'}`; // (the app sends this one to the phone's browser)
    let tries = 0;
    const ask = setInterval(async () => {
      if (++tries > 150) return clearInterval(ask);
      const r = await fetch('/api/human/check', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ state }) }).then((x) => x.json()).catch(() => ({}));
      if (!r.passed) return;
      clearInterval(ask);
      settle(`pass:${state}`);
      box.querySelector('.cap-out').innerHTML = `<small>${t('Done! Press the button again.')}</small>`;
    }, 2000);
  });
}

/** Put the widget in `el` for `action`; token() resolves with a fresh token ('' when Turnstile is off). */
export function mountCaptcha(el, action) {
  if (!KEY || !el) return { token: async () => '', reset() {} };
  let id = null;
  let current = '';
  let waiting = [];
  let failed = false; // (it could not run here: nothing to wait for)
  const settle = (tok) => { current = tok; waiting.splice(0).forEach((w) => w(tok)); };
  const fail = (code) => { failed = true; settle(current); browserCheck(el, action, code, (tok) => { failed = false; settle(tok); }); };
  // (no answer at all after a while, and no box to tick: it isn't going to run)
  let asking = false;
  const quiet = setTimeout(() => { if (!current && !asking) fail(''); }, 10000);
  const ready = load().then((ts) => {
    if (!el.isConnected) return;
    id = ts.render(el, {
      sitekey: KEY, action, theme: 'auto', appearance: 'interaction-only', language: LANG === 'tr' ? 'tr' : 'en',
      retry: 'auto', 'retry-interval': 2000, 'refresh-expired': 'auto',
      callback: (tok) => { clearTimeout(quiet); failed = false; settle(tok); },
      'before-interactive-callback': () => { asking = true; },
      'expired-callback': () => { current = ''; },
      'error-callback': (code) => { fail(String(code || '')); return false; },
    });
  }).catch(() => fail('script'));
  return {
    async token() {
      await ready;
      if (current || failed) return current;
      // not finished yet (or Cloudflare is showing the checkbox): wait for it, at most 30 s
      return new Promise((resolve) => { waiting.push(resolve); setTimeout(() => resolve(current), 30000); });
    },
    reset() {
      if (current.startsWith('pass:')) return; // (good for a few tries)
      current = '';
      if (id !== null) try { window.turnstile?.reset(id); } catch {}
    },
  };
}
