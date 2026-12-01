// Server boosts (server/boosts.js): the Boost page in Server Settings, the level and streak above the channels, the
// booster gem and role icons next to names, and a boosted server's clips.
import { S, user, uname, nameHTML } from './state.js';
import { req } from './net.js';
import { $, esc, avatar, toast } from './util.js';
import { icon } from './icons.js';
import { modal } from './ui.js';
import { t } from './i18n.js';
import { rolesOf, can } from './perms.js';
import { petHTML, PET_KINDS } from './streak.js';

// The iPhone app can't sell anything outside Apple's in-app purchase (App Store rules): no buying boosts there.
const NO_PAY = !!window.accordMobile && window.accordMobile.store !== 'direct'; // (boosts are paid with money: not in the phone apps, except the APK from untidl.com)

const LEVEL_NAMES = ['No level', 'Level 1', 'Level 2', 'Level 3'];
/** what each level gives, in words (the numbers come from the server) */
const PERK_ROWS = [
  ['emojis', (v) => t('{n} custom emoji', { n: v })],
  ['stickers', (v) => t('{n} stickers', { n: v })],
  ['sounds', (v) => t('{n} sounds', { n: v })],
  ['uploadMB', (v) => t('Images up to {n} MB', { n: v })],
  ['voiceKbps', (v) => (v ? t('Voice at {n} kbps', { n: v }) : '')],
  ['screen', (v) => (v === 'hd60' ? t('Screen share 1080p 60 fps') : v === 'hd' ? t('Screen share 1080p') : '')],
  ['animatedIcon', (v) => (v ? t('Animated server icon') : '')],
  ['serverClips', (v) => (v ? t('Server clips') : '')],
  ['streak', (v) => (v ? t('Server streak and pet') : '')],
  ['vanity', (v) => (v ? t('Custom invite link') : '')],
  ['roleIcons', (v) => (v ? t('Role icons') : '')],
  ['stage', (v) => (v ? t('Stage channels') : '')],
  ['voiceLimit', (v) => (v ? t('Voice channel user limits') : '')],
  ['animatedBanner', (v) => (v ? t('Animated banner') : '')],
  ['profilesForAll', (v) => (v ? t('Server profiles for every member') : '')],
  ['hostedBot', (v) => (v ? t('A hosted Bot Builder bot') : '')],
  ['featured', (v) => (v ? t('Featured in Discover') : '')],
];

// each perk's icon on the Boost page
const PERK_ICONS = { sounds: 'music', emojis: 'emoji', stickers: 'sticker', uploadMB: 'upload', voiceKbps: 'mic', screen: 'screen', animatedIcon: 'sparkle', serverClips: 'clips', streak: 'star', vanity: 'link', roleIcons: 'shield', stage: 'megaphone', voiceLimit: 'friends', omRooms: 'shuffle', animatedBanner: 'image', profilesForAll: 'person', hostedBot: 'dashboard', featured: 'compass' };

/** above the channels: the boost level and, from level 1, the server streak with its pet */
export function boostMarksHTML(s) {
  const b = s?.boost;
  if (!b?.level) return '';
  const st = b.streak;
  return `<span class="bst-lv" data-tip="${esc(t('Boost {lv} · {n} boosts', { lv: t(LEVEL_NAMES[b.level]), n: b.count }))}">${icon('gem', 14)}${b.level}</span>`
    + (st?.count ? `<span class="bst-streak" data-tip="${esc(t('Server streak: {n} days in a row with 10+ messages', { n: st.count }))}">${petHTML({ streak: { day: st.day, count: st.count, best: st.best }, pet: b.pet || {} }, 18)}🔥${st.count}</span>` : '');
}
/** next to a name in a server: the booster gem and the icon of their highest role with one */
export function memberBadgesHTML(s, uid) {
  if (!s) return '';
  const booster = s.boost?.boosters?.includes(uid) ? `<span class="bst-gem" data-tip="${esc(t('Server booster'))}">${icon('gem', 13)}</span>` : '';
  const r = rolesOf(s, uid).find((x) => x.icon);
  return (r ? `<img class="role-ic" src="${esc(r.icon)}" alt="" data-tip="${esc(r.name)}">` : '') + booster;
}

/** Server Settings → Boost: the level, who boosts, what each level gives, your boosts, and buying more */
export async function boostPage(page, serverId, rerender) {
  page.innerHTML = `<h2>${t('Server Boost')}</h2><div class="field-hint">${t('Loading…')}</div>`;
  const r = await req('boost:info', { serverId });
  if (!page.isConnected) return;
  if (r.error) { page.innerHTML = `<h2>${t('Server Boost')}</h2><p>${esc(t(r.error))}</p>`; return; }
  const s = S.servers[serverId];
  const next = r.levels[r.level + 1];
  const free = r.mine.slots - r.mine.given;
  // (each level lists what is new or bigger than the level before, with its icon)
  const perkList = (lv) => PERK_ROWS.map(([k, f]) => { const now = f(r.all[lv][k]); return now && now !== f(r.all[lv - 1][k]) ? [k, now] : null; }).filter(Boolean);
  // the bar: one part per level, each filling from the level before to its own number of boosts
  const seg = (lv) => { const from = r.levels[lv - 1], to = r.levels[lv]; return Math.max(0, Math.min(100, ((r.count - from) / (to - from)) * 100)); };
  page.innerHTML = `<div class="bp">
    <div class="bp-hero">
      <div class="bp-emblem lv${r.level}">${icon('gem', 30)}<b>${r.level}</b></div>
      <div class="bp-hero-text">
        <small>${t('Server Boost')}</small>
        <h2>${t(LEVEL_NAMES[r.level])}</h2>
        <p>${t('{n} boosts', { n: r.count })}${next ? ` · ${t('{n} more for {lv}', { n: next - r.count, lv: t(LEVEL_NAMES[r.level + 1]) })}` : ` · ${t('Every perk is unlocked')}`}</p>
      </div>
      <div class="bp-hero-acts">
        ${free > 0 ? `<button type="button" class="btn bp-primary" data-b="give">${icon('gem', 16)} ${t('Boost this server')}</button>` : ''}
        ${NO_PAY || S.me.salesPaused ? '' : `<button type="button" class="btn bp-ghost" data-b="buy">${icon('plus', 16)} ${t('Get boosts')}</button>`}
      </div>
    </div>
    <div class="bp-track">${[1, 2, 3].map((lv) => `<div class="bp-seg ${r.level >= lv ? 'done' : ''}"><div class="bp-seg-bar"><i style="width:${seg(lv)}%"></i></div><span>${t(LEVEL_NAMES[lv])} · ${r.levels[lv]}</span></div>`).join('')}</div>
    ${NO_PAY ? `<p class="field-hint bp-nopay">${t('You cannot buy boosts in the app.')}</p>` : ''}
    <div class="bp-mine">${icon('gem', 16)}<span>${r.mine.slots ? t('You have {n} boosts · {u} in use · {h} here', { n: r.mine.slots, u: r.mine.given, h: r.mine.here }) : t('Boosts come with Tide Basic (1), Tide Plus (2) and Tide Pro (3), or on their own.')}</span>${r.mine.here ? `<button type="button" class="btn-link" data-b="remove">${t('Take a boost back')}</button>` : ''}</div>

    <h3 class="bp-h">${t('What each level gives')}</h3>
    <div class="bp-levels">${[1, 2, 3].map((lv) => `<section class="bp-level ${r.level >= lv ? 'open' : 'locked'} ${r.level + 1 === lv ? 'next' : ''}">
      <header><span class="bp-lv-badge">${icon('gem', 14)} ${lv}</span><b>${t(LEVEL_NAMES[lv])}</b><span class="bp-state">${r.level >= lv ? `${icon('check', 13)} ${t('Unlocked')}` : `${icon('lock', 12)} ${t('{n} boosts', { n: r.levels[lv] })}`}</span></header>
      <ul>${perkList(lv).map(([k, txt]) => `<li>${icon(PERK_ICONS[k] || 'check', 16)}<span>${esc(txt)}</span></li>`).join('')}</ul>
    </section>`).join('')}</div>

    ${r.perks.streak && s && can(s, 'manageServer') ? `<h3 class="bp-h">${t('Server pet')}</h3><p class="field-hint">${t('It grows with the server streak (days in a row with 10 or more messages).')}</p>
      <div class="bp-pets">${PET_KINDS.map(([k, e]) => `<button type="button" class="bp-pet ${(r.pet?.kind || 'cat') === k ? 'on' : ''}" data-pet="${k}" aria-label="${k}">${e}</button>`).join('')}</div>` : ''}

    <h3 class="bp-h">${t('Boosters')} <small>${r.boosters.length}</small></h3>
    ${r.boosters.length ? `<div class="bp-boosters">${r.boosters.map((u) => `<div class="bp-booster" data-user="${u.id}">${avatar(u, 28)}<span data-nt>${nameHTML(u)}</span><small>${icon('gem', 11)} ${u.boosts}</small></div>`).join('')}</div>` : `<p class="field-hint">${t('Nobody boosts this server yet. Be the first!')}</p>`}
  </div>`;
  page.onclick = async (e) => {
    const b = e.target.closest('[data-b]')?.dataset.b;
    if (b === 'give' || b === 'remove') {
      const x = await req(b === 'give' ? 'boost:give' : 'boost:remove', { serverId });
      if (x.error) return toast(t(x.error), 'error');
      toast(t(b === 'give' ? 'Thank you for boosting!' : 'Boost taken back.'));
      return setTimeout(() => (rerender ? rerender() : boostPage(page, serverId)), 300);
    }
    if (b === 'buy') return buyBoosts();
    const pet = e.target.closest('[data-pet]');
    if (pet) {
      const x = await req('boost:pet', { serverId, kind: pet.dataset.pet });
      if (x.error) return toast(t(x.error), 'error');
      page.querySelectorAll('[data-pet]').forEach((p) => p.classList.toggle('on', p === pet));
    }
  };
}

/** buying boosts on their own (Stripe, 30 days each), for yourself or as a gift (a boost code to send anyone) */
export function buyBoosts({ gift = false, channelId = '' } = {}) {
  if (NO_PAY) return;
  if (S.me.salesPaused) return toast(t('Purchases are paused for now.'), 'error'); // (server/lockdown.js)
  let n = 1;
  let asGift = gift;
  const price = S.me.sub?.boostPrice || 40;
  modal({
    title: t('Get boosts'), submit: t('Buy'), paid: true,
    body: `<p class="modal-text">${t('Each boost counts for 30 days. Give it to any server you are in, and take it back whenever you like.')}</p>
      <div class="bst-buy"><button type="button" class="btn btn-grey btn-sm" data-n="-1">−</button><b data-count>1</b><button type="button" class="btn btn-grey btn-sm" data-n="1">+</button><span data-total>${price} ₺</span></div>
      <div class="pay-for"><button type="button" data-for="me" class="${gift ? '' : 'on'}">${icon('person', 16)} ${t('Get it for yourself')}</button><button type="button" data-for="code" class="${gift ? 'on' : ''}">${icon('gift', 16)} ${t('Get a code')}</button></div>
      <p class="field-hint" data-for-hint>${t(gift ? 'You get a code to send anyone; whoever uses it gets the boosts.' : 'The boosts are yours: give them to any server you are in.')}</p>
      <p class="field-hint">${t('Tide Basic gives 1 boost, Tide Plus 2 and Tide Pro 3, for as long as you have it (not new ones each month). Bought boosts come on top.')}</p>`,
    onOpen: (form) => form.addEventListener('click', (e) => {
      const f = e.target.closest('[data-for]');
      if (f) {
        asGift = f.dataset.for === 'code';
        form.querySelectorAll('[data-for]').forEach((x) => x.classList.toggle('on', x === f));
        form.querySelector('[data-for-hint]').textContent = t(asGift ? 'You get a code to send anyone; whoever uses it gets the boosts.' : 'The boosts are yours: give them to any server you are in.');
        return;
      }
      const b = e.target.closest('[data-n]');
      if (!b) return;
      n = Math.max(1, Math.min(10, n + Number(b.dataset.n)));
      form.querySelector('[data-count]').textContent = n;
      form.querySelector('[data-total]').textContent = `${n * price} ₺`;
    }),
    onSubmit: async () => {
      const r = await req(asGift ? 'boost:gift' : 'boost:buy', { count: n, ...(asGift && channelId ? { channelId } : {}) });
      if (r.error) return { error: t(r.error) };
      if (r.code) { import('./subs.js').then((m) => m.showGiftCode(r)); return; } // (no payment needed: the code is here)
      if (window.accordNative) { window.open(r.url, '_blank', 'noopener'); toast(t(asGift ? 'The payment page is open. The boost code is in Supporter → Gifts as soon as the payment goes through.' : 'The payment page is open. Your boosts arrive as soon as the payment goes through.')); return; }
      toast(t('Opening the payment page…'));
      location.assign(r.url);
    },
  });
}

/** a boosted server's clips (level 1), played in Clips as a list */
export async function openServerClips(serverId) {
  const r = await req('clips:server', { serverId });
  if (r.error) return toast(t(r.error), 'error');
  if (!r.clips.length) return toast(t('No clips from this server’s members yet.'));
  const C = await import('./clips.js');
  const back = () => import('./app.js').then((m) => m.navigate(serverId));
  C.startClipsAt(r.clips[0].id, { title: S.servers[serverId]?.name || t('Server clips'), clips: r.clips, back });
  (await import('./app.js')).openClipsTab(r.clips[0].id);
}
