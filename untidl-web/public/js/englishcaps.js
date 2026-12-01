// With Turkish on, capitals made by CSS turn "i" into "İ", which is wrong in English words people typed (a role called
// Admin, a category called Information) and in the few texts with no translation. Those get lang="en", so "ADMIN".
import { LANG } from './i18n.js';

const SPOTS = '.members-h, .cat-name, .sb-section, .list-h, .pc-section h4, .field-label, .settings-nav h4, .emoji-sec-title, .qs-list h4, .dc-h, .th-group, [data-nf="wide"], [data-nf="retro"]';
const WORDS = /\b(admins?|mods?|moderators?|owners?|members?|info|information|general|rules|links?|media|music|gaming|games?|voice|text|chat|staff|vip|online|community|welcome|bots?|lounge|live|events?|announcements?|friends?|clips?|videos?|streams?|minecraft|valorant|discord|premium|gif|gifs|nitro|ai|it|in|is|with|this|the)\b/i;
const ENGLISH = /(th|ng$|ck|tion|ee|oo|[qwx])/i;
const TURKISH = /[çğıöşüÇĞİÖŞÜ]/;
const isEnglish = (s) => !TURKISH.test(s) && /i/i.test(s) && (WORDS.test(s) || ENGLISH.test(s));
const mark = (el) => { if (isEnglish(el.textContent || '')) el.lang = 'en'; else if (el.lang) el.removeAttribute('lang'); };

export function watchEnglishCaps() {
  if (LANG !== 'tr') return;
  const look = (n) => { if (n.nodeType !== 1) return; if (n.matches(SPOTS)) mark(n); n.querySelectorAll(SPOTS).forEach(mark); };
  document.querySelectorAll(SPOTS).forEach(mark);
  new MutationObserver((list) => { for (const m of list) m.addedNodes.forEach(look); }).observe(document.body, { childList: true, subtree: true });
}
