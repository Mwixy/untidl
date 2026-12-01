// Home → Davet Et: your invite link, what your invites can be spent on, and the leaderboard.
// The server side (codes, counting, rewards) is server/refs.js.
import { S, uname, nameHTML } from './state.js';
import { req } from './net.js';
import { $, esc, avatar, toast, copy } from './util.js';
import { icon } from './icons.js';
import { confirmModal } from './ui.js';
import { t, LOCALE } from './i18n.js';

const OLD_TIER = { 2: 'Tide Plus', 3: 'Tide Pro' }; // (what invites gave before Dalga, in the list of what was taken)
const amount = (n) => `<span class="wv">${n}${icon('wave', 16)}</span>`;
export const inviteLink = (code) => `${location.origin}/r/${code}`;

export async function invitesPage(page) {
  page.innerHTML = `<div class="clips-note">${t('Loading…')}</div>`;
  const r = await req('ref:info');
  if (!page.isConnected) return;
  if (r.error) return (page.innerHTML = `<div class="clips-note">${esc(t(r.error))}</div>`);
  draw(page, r);
}

function draw(page, r) {
  const link = inviteLink(r.code);
  const rewardCard = ([n, cost]) => {
    const have = Math.min(r.balance, cost);
    return `<div class="inv-reward" style="--tc:#58c7ff">
      <div class="inv-rw-top">${icon('wave', 26)}<div><b>${amount(n)}</b><small>${t('{n} invites', { n: cost })}</small></div></div>
      <div class="inv-bar"><i style="width:${Math.round((have / cost) * 100)}%"></i></div>
      <div class="inv-rw-foot"><span>${have}/${cost}</span><button type="button" class="btn btn-brand btn-sm" data-take="${n}" ${r.balance >= cost ? '' : 'disabled'}>${t('Take it')}</button></div>
    </div>`;
  };
  const rows = r.leaderboard.map((x, i) => `<div class="inv-lb-row ${x.user.id === S.me.id ? 'me' : ''}" data-user="${x.user.id}">
      <span class="inv-rank r${i + 1}">${i + 1}</span>${avatar(x.user, 32)}<span class="inv-lb-name" data-nt>${nameHTML(x.user)}</span><b>${x.count}</b></div>`).join('');
  page.innerHTML = `<div class="inv-page">
    <div class="inv-hero">
      <div class="inv-hero-ic">${icon('personAdd', 34)}</div>
      <h1>${t('Invite friends, get Dalga')}</h1>
      <p>${t('Every 5 friends who join with your link: 1 Dalga. 20 friends: 5 Dalga. Spend them whenever you like.')}</p>
      <div class="inv-link"><input class="input" readonly value="${esc(link)}"><button type="button" class="btn btn-brand" data-act="copy">${icon('copy', 16)} ${t('Copy')}</button></div>
      <div class="inv-code">${t('Your code')}: <b>${esc(r.code)}</b> <span class="inv-dot">·</span> <button type="button" class="btn-link" data-act="bio">${t('Add the link to my bio')}</button></div>
      <p class="inv-fine">${t('Friends can open your link, or type your code when they sign up. Only accounts that stay (not deleted or banned) count.')}</p>
    </div>
    <div class="inv-stats">
      <div><b>${r.count}</b><span>${t('Friends invited')}</span></div>
      <div><b>${r.balance}</b><span>${t('Invites to spend')}</span></div>
      <div><b>${r.rank ? '#' + r.rank : '—'}</b><span>${t('Your place')}</span></div>
    </div>
    <h2 class="inv-h">${t('REWARDS')}</h2>
    <div class="inv-rewards">${Object.entries(r.rewards).map(rewardCard).join('')}</div>
    ${r.log.length ? `<div class="inv-log">${r.log.map((l) => `<div>${icon('check', 14)} ${l.dalga ? amount(l.dalga) : t('1 day of {tier}', { tier: OLD_TIER[l.tier] || '' })} <small>− ${l.cost} · ${new Date(l.at).toLocaleDateString(LOCALE, { day: 'numeric', month: 'short' })}</small></div>`).join('')}</div>` : ''}
    <h2 class="inv-h">${t('LEADERBOARD')}</h2>
    <div class="inv-lb">${rows || `<div class="field-hint">${t('Nobody has invited anyone yet. Be the first!')}</div>`}</div>
    ${r.founder ? `<h2 class="inv-h">${t('FOUNDER')}</h2><div class="inv-founder">
      <b>${t('Custom invite link')}</b><p class="field-hint">${t('Give someone a code of your choice (their old link stops working).')}</p>
      <div class="row-gap"><input class="input" data-cu-user placeholder="${esc(t('Username'))}" spellcheck="false"><input class="input" data-cu-code placeholder="${esc(t('Code, e.g. ege'))}" maxlength="20" spellcheck="false"><button type="button" class="btn btn-brand btn-sm" data-act="custom">${t('Save')}</button></div></div>` : ''}
  </div>`;

  page.onclick = async (e) => {
    const take = e.target.closest('[data-take]');
    if (take && !take.disabled) {
      const dalga = +take.dataset.take;
      if (!(await confirmModal({ title: t('Take it'), body: t('This spends {n} of your invites on {what}.', { n: r.rewards[dalga], what: amount(dalga) }), submit: 'Take it' }))) return;
      const res = await req('ref:redeem', { dalga });
      if (res.error) return toast(t(res.error), 'error');
      toast(t('{what} added.', { what: `${dalga} Dalga` }));
      return draw(page, res);
    }
    const ru = e.target.closest('[data-user]');
    if (ru) return (await import('./profile.js')).openFullProfile(ru.dataset.user);
    const act = e.target.closest('[data-act]')?.dataset.act;
    if (act === 'copy') { await copy(link); return toast(t('Link copied')); }
    if (act === 'bio') {
      const about = S.me.about || '';
      if (about.includes(link)) return toast(t('Your link is already in your bio.'));
      const next = (about ? about.trimEnd() + '\n' : '') + link;
      if (next.length > (S.me.sub?.perks?.bio || 190)) return toast(t('Your bio is too full for the link. Make it a little shorter first.'), 'error');
      const res = await req('user:update', { about: next });
      if (res.error) return toast(t(res.error), 'error');
      return toast(t('Added to your bio.'));
    }
    if (act === 'custom') {
      const res = await req('ref:custom', { username: $('[data-cu-user]', page).value.trim(), code: $('[data-cu-code]', page).value.trim() });
      if (res.error) return toast(t(res.error), 'error');
      toast(t('{name} now has the link {link}', { name: uname(res.user), link: inviteLink(res.code) }));
      invitesPage(page);
    }
  };
}
