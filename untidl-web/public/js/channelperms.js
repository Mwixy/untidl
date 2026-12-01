// Channel permissions: per-channel rules on top of the server roles, e.g. "only Mods can write here"
// or "only Staff can see this channel". Stored as c.overrides = { everyone | roleId: { allow, deny } }.
import { S } from './state.js';
import { req } from './net.js';
import { esc, toast } from './util.js';
import { icon } from './icons.js';
import { modal } from './ui.js';
import { t } from './i18n.js';
import { CHANNEL_PERMS } from './perms.js';

export function openChannelPerms(channelId) {
  const c = S.channels[channelId];
  const s = c && S.servers[c.serverId];
  if (!s) return;
  const ov = JSON.parse(JSON.stringify(c.overrides || {}));
  const roles = s.roles || [];
  const voice = c.type === 'voice';
  const perms = CHANNEL_PERMS.filter(([k]) => (voice ? ['viewChannel', 'connectVoice', 'useSounds'] : ['viewChannel', 'sendMessages', 'readHistory', 'attachFiles', 'sendStickers', 'addReactions']).includes(k));
  let target = 'everyone';
  let advanced = false;

  const get = (id) => (ov[id] ||= { allow: [], deny: [] });
  const state = (id, p) => (ov[id]?.allow?.includes(p) ? 1 : ov[id]?.deny?.includes(p) ? -1 : 0);
  const set = (id, p, v) => {
    const o = get(id);
    o.allow = o.allow.filter((x) => x !== p);
    o.deny = o.deny.filter((x) => x !== p);
    if (v === 1) o.allow.push(p);
    if (v === -1) o.deny.push(p);
  };
  const onlyRoles = (p) => state('everyone', p) === -1;

  const quick = [
    ['viewChannel', t('Who can see this channel?')],
    voice ? ['connectVoice', t('Who can join?')] : ['sendMessages', t('Who can send messages?')],
  ];
  const quickHTML = ([p, title]) => `<div class="cp-quick">
      <div class="cp-q-title">${title}</div>
      <div class="cp-seg"><button type="button" class="${onlyRoles(p) ? '' : 'on'}" data-mode="everyone" data-p="${p}">${t('Everyone')}</button><button type="button" class="${onlyRoles(p) ? 'on' : ''}" data-mode="roles" data-p="${p}">${t('Only some roles')}</button></div>
      ${onlyRoles(p) ? `<div class="cp-roles">${roles.map((r) => `<button type="button" class="cp-role ${state(r.id, p) === 1 ? 'on' : ''}" data-role="${r.id}" data-p="${p}" style="--rc:${r.color || 'var(--muted)'}"><i></i><span data-nt>${esc(r.name)}</span>${state(r.id, p) === 1 ? icon('check', 14) : ''}</button>`).join('') || `<div class="field-hint">${t('This server has no roles yet. Create one in Server Settings → Roles.')}</div>`}</div>` : ''}
    </div>`;
  const tri = (p) => {
    const v = state(target, p);
    return `<div class="cp-tri"><button type="button" class="deny ${v === -1 ? 'on' : ''}" data-tri="-1" data-p="${p}" data-tip="${t('Deny')}">${icon('close', 14)}</button><button type="button" class="inherit ${v === 0 ? 'on' : ''}" data-tri="0" data-p="${p}" data-tip="${t('Default')}">/</button><button type="button" class="allow ${v === 1 ? 'on' : ''}" data-tri="1" data-p="${p}" data-tip="${t('Allow')}">${icon('check', 14)}</button></div>`;
  };
  const body = () => `
    ${quick.map(quickHTML).join('')}
    <p class="field-hint">${t('The server owner and Administrators can always see and use every channel.')}</p>
    <button type="button" class="btn-link cp-adv-toggle" data-adv>${icon('chevronDown', 16, advanced ? 'flip-y' : '')} ${t('Advanced permissions')}</button>
    ${advanced ? `<div class="cp-adv">
      <select class="input" data-target>${[['everyone', '@everyone'], ...roles.map((r) => [r.id, r.name])].map(([id, name]) => `<option value="${id}" ${id === target ? 'selected' : ''}>${esc(name)}</option>`).join('')}</select>
      ${perms.map(([k, label, desc]) => `<div class="cp-row"><div><div class="tr-label">${t(label)}</div><div class="tr-desc">${t(desc)}</div></div>${tri(k)}</div>`).join('')}
      <p class="field-hint">${t('✓ allows it in this channel, ✗ takes it away, / uses the server role settings. If a member has several roles, ✓ wins.')}</p>
    </div>` : ''}`;

  modal({
    title: 'Channel Permissions',
    desc: `${c.type === 'voice' ? '' : '#'}${esc(c.name)}`,
    cls: 'cperm',
    submit: 'Save Changes',
    body: `<div class="cp-body">${body()}</div>`,
    onOpen: (f) => {
      const draw = () => { f.querySelector('.cp-body').innerHTML = body(); };
      f.addEventListener('click', (e) => {
        const m = e.target.closest('[data-mode]');
        if (m) {
          const p = m.dataset.p;
          if (m.dataset.mode === 'roles') set('everyone', p, -1);
          else { set('everyone', p, 0); roles.forEach((r) => state(r.id, p) === 1 && set(r.id, p, 0)); }
          return draw();
        }
        const r = e.target.closest('[data-role]');
        if (r) { set(r.dataset.role, r.dataset.p, state(r.dataset.role, r.dataset.p) === 1 ? 0 : 1); return draw(); }
        const tr = e.target.closest('[data-tri]');
        if (tr) { set(target, tr.dataset.p, +tr.dataset.tri); return draw(); }
        if (e.target.closest('[data-adv]')) { advanced = !advanced; return draw(); }
      });
      f.addEventListener('change', (e) => {
        if (e.target.matches('[data-target]')) { target = e.target.value; draw(); }
      });
    },
    onSubmit: async () => {
      const r = await req('channel:perms', { channelId, overrides: ov });
      if (r.error) return r;
      toast(t('Channel permissions saved'));
    },
  });
}
