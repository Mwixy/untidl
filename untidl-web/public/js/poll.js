// Polls in chat: the "create a poll" dialog, how a poll message looks, and voting.
//   message.poll = { question, options: [{ id, text }], multi, endsAt, votes: { optionId: [userId] } }
import { S, user, uname } from './state.js';
import { req } from './net.js';
import { esc, toast } from './util.js';
import { icon } from './icons.js';
import { modal } from './ui.js';
import { can } from './perms.js';
import { t } from './i18n.js';

const DURATIONS = [[1, '1 hour'], [4, '4 hours'], [8, '8 hours'], [24, '24 hours'], [72, '3 days'], [168, '1 week']];

function timeLeft(ms) {
  const min = Math.max(1, Math.round(ms / 60000));
  if (min < 60) return t('{n} min left', { n: min });
  const h = Math.round(min / 60);
  if (h < 48) return t('{n} h left', { n: h });
  return t('{n} days left', { n: Math.round(h / 24) });
}

export function pollHTML(m, c) {
  const p = m.poll;
  const ended = Date.now() >= p.endsAt;
  const counts = Object.fromEntries(p.options.map((o) => [o.id, (p.votes[o.id] || []).length]));
  const voters = new Set(Object.values(p.votes).flat());
  const mine = new Set(p.options.filter((o) => (p.votes[o.id] || []).includes(S.me.id)).map((o) => o.id));
  const show = ended || mine.size > 0; // results after you vote, or once it's over
  const top = Math.max(...Object.values(counts));
  const canEnd = !ended && (m.authorId === S.me.id || (c.serverId && can(S.servers[c.serverId], 'manageMessages')));
  return `<div class="poll ${ended ? 'ended' : ''}" data-poll>
    <div class="poll-q" data-nt>${esc(p.question)}${p.edited ? ` <small class="poll-edited">${t('(edited)')}</small>` : ''}</div>
    <div class="poll-hint">${ended ? t('Poll ended') : p.multi ? t('Select one or more answers') : t('Select one answer')}</div>
    <div class="poll-opts">${p.options.map((o) => {
      const n = counts[o.id];
      const pct = voters.size ? Math.round((n / voters.size) * 100) : 0;
      const win = ended && n > 0 && n === top;
      const who = (p.votes[o.id] || []).slice(0, 12).map((id) => uname(user(id))).join(', ');
      return `<button type="button" class="poll-opt ${mine.has(o.id) ? 'on' : ''} ${win ? 'win' : ''}" data-poll-opt="${o.id}" ${ended ? 'disabled' : ''} ${show && n ? `data-tip="${esc(who)}${n > 12 ? '…' : ''}"` : ''}>
        ${show ? `<span class="poll-bar" style="width:${pct}%"></span>` : ''}
        <span class="poll-mark ${p.multi ? 'box' : 'dot'}">${mine.has(o.id) ? icon('check', 14) : ''}</span>
        <span class="poll-text" data-nt>${esc(o.text)}</span>
        ${show ? `<span class="poll-num">${pct}% · ${n}</span>` : ''}
      </button>`;
    }).join('')}</div>
    <div class="poll-foot">
      <span>${voters.size === 1 ? t('1 vote') : t('{n} votes', { n: voters.size })} · ${ended ? t('Ended') : timeLeft(p.endsAt - Date.now())}</span>
      ${!ended && mine.size ? `<a data-poll-clear>${t('Remove vote')}</a>` : ''}
      ${!ended && m.authorId === S.me.id ? `<a data-poll-edit>${t('Edit poll')}</a>` : ''}
      ${canEnd ? `<a data-poll-end>${t('End poll')}</a>` : ''}
    </div>
  </div>`;
}

/** Click inside a poll message (from the chat's click handler). */
export async function onPollClick(e, c, m) {
  const p = m.poll;
  const send = async (ev, extra) => {
    const r = await req(ev, { channelId: c.id, messageId: m.id, ...extra });
    if (r.error) toast(r.error, 'error');
  };
  if (e.target.closest('[data-poll-end]')) return send('poll:end');
  if (e.target.closest('[data-poll-edit]')) return openPollCreator(c, m);
  if (e.target.closest('[data-poll-clear]')) return send('poll:vote', { options: [] });
  const opt = e.target.closest('[data-poll-opt]')?.dataset.pollOpt;
  if (!opt || Date.now() >= p.endsAt) return;
  const mine = p.options.filter((o) => (p.votes[o.id] || []).includes(S.me.id)).map((o) => o.id);
  let next;
  if (p.multi) next = mine.includes(opt) ? mine.filter((x) => x !== opt) : [...mine, opt];
  else next = mine.includes(opt) ? [] : [opt]; // clicking your answer again takes the vote back
  return send('poll:vote', { options: next });
}

/** making a poll; with `m`, editing that one (its answers keep their votes) */
export function openPollCreator(c, m = null) {
  const ed = m?.poll || null;
  modal({
    title: ed ? t('Edit Poll') : 'Create a Poll',
    submit: ed ? t('Save') : 'Post',
    cls: 'poll-modal',
    body: `<label class="field-label">${t('Question')}</label>
      <input class="input" name="question" maxlength="300" required placeholder="${t('What should we play tonight?')}" value="${esc(ed?.question || '')}">
      <label class="field-label">${t('Answers')}</label>
      <div class="poll-edit" data-answers></div>
      <button type="button" class="btn-link poll-add" data-add>${icon('plus', 16)} ${t('Add answer')}</button>
      <div class="poll-row">
        <div><label class="field-label">${t('Duration')}</label>
          <select class="input" name="hours">${ed ? `<option value="" selected>${t('Keep: {left}', { left: timeLeft(ed.endsAt - Date.now()) })}</option>` : ''}${DURATIONS.map(([h, l]) => `<option value="${h}" ${!ed && h === 24 ? 'selected' : ''}>${ed ? t('{d} from now', { d: t(l) }) : t(l)}</option>`).join('')}</select></div>
        <label class="check-row poll-multi"><input type="checkbox" name="multi" ${ed?.multi ? 'checked' : ''}><span>${t('Allow multiple answers')}</span></label>
      </div>
      ${ed ? `<p class="field-hint">${t('Answers you keep keep their votes. Removing an answer removes its votes.')}</p>` : ''}`,
    onOpen: (f) => {
      const box = f.querySelector('[data-answers]');
      // (each answer remembers which one it was, so editing keeps its votes: [text, id])
      const draw = (vals) => {
        box.innerHTML = vals.map(([v, id], i) => `<div class="poll-ans"><input class="input" maxlength="55" data-ans data-id="${esc(id || '')}" value="${esc(v)}" placeholder="${t('Answer {n}', { n: i + 1 })}">${vals.length > 2 ? `<button type="button" class="poll-rm" data-rm="${i}" aria-label="${t('Remove')}">${icon('close', 16)}</button>` : ''}</div>`).join('');
        f.querySelector('[data-add]').hidden = vals.length >= 10;
      };
      const values = () => [...box.querySelectorAll('[data-ans]')].map((i) => [i.value, i.dataset.id]);
      draw(ed ? ed.options.map((o) => [o.text, o.id]) : [['', ''], ['', '']]);
      f.querySelector('[data-add]').onclick = () => { draw([...values(), ['', '']]); box.querySelector('.poll-ans:last-child input').focus(); };
      box.onclick = (e) => { const rm = e.target.closest('[data-rm]'); if (rm) { const v = values(); v.splice(+rm.dataset.rm, 1); draw(v); } };
    },
    onSubmit: async (f) => {
      if (ed) {
        const opts = [...f.querySelectorAll('[data-ans]')].map((i) => ({ id: i.dataset.id || null, text: i.value.trim() })).filter((o) => o.text);
        const r = await req('poll:edit', { channelId: c.id, messageId: m.id, question: f.question.value, options: opts, multi: f.multi.checked, hours: f.hours.value ? +f.hours.value : null });
        if (r.error) return { error: t(r.error) };
        return;
      }
      const options = [...f.querySelectorAll('[data-ans]')].map((i) => i.value.trim()).filter(Boolean);
      const r = await req('message:send', { channelId: c.id, poll: { question: f.question.value, options, hours: +f.hours.value, multi: f.multi.checked } });
      if (r.error) return r;
    },
  });
}
