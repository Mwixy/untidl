// Desktop-only glue: the screen-share source picker shown when Electron asks which screen/window to capture.
import { $, $$, esc, lsGet, lsSet } from './util.js';
import { modal } from './ui.js';

const native = window.accordNative;

if (native?.onPickScreen) {
  native.onPickScreen((sources) => new Promise((resolve) => {
    let chosen = null;
    let tab = 'screen';
    let audio = lsGet('accord.shareAudio', true) !== false;
    // older desktop apps only understand a plain source id
    const done = () => resolve(native.screenAudio ? { sourceId: chosen, audio } : chosen);
    const m = modal({
      title: 'Screen Share',
      cls: 'screen-picker',
      submit: 'Go Live',
      body: `<div class="sp-tabs"><button type="button" class="tab" data-t="window">Applications</button><button type="button" class="tab" data-t="screen">Screens</button></div><div class="sp-grid"></div>${native.screenAudio ? `<label class="check-row sp-audio"><input type="checkbox" name="audio" ${audio ? 'checked' : ''}><span>Also share audio</span></label>` : ''}`,
      onOpen: (f) => {
        const render = () => {
          $$('.sp-tabs .tab', f).forEach((b) => b.classList.toggle('active', b.dataset.t === tab));
          $('.sp-grid', f).innerHTML = sources
            .filter((s) => (tab === 'screen') === s.screen)
            .map((s) => `<button type="button" class="sp-item ${s.id === chosen ? 'on' : ''}" data-id="${esc(s.id)}"><img src="${s.thumb}"><span>${s.icon ? `<img src="${s.icon}">` : ''}${esc(s.name)}</span></button>`)
            .join('') || '<div class="field-hint">Nothing to share here.</div>';
          $('button[type=submit]', f).disabled = !chosen;
        };
        f.addEventListener('click', (e) => {
          const t = e.target.closest('[data-t]');
          if (t) { tab = t.dataset.t; render(); }
          const it = e.target.closest('.sp-item');
          if (it) { chosen = it.dataset.id; render(); }
        });
        f.addEventListener('change', (e) => {
          if (e.target.name === 'audio') lsSet('accord.shareAudio', (audio = e.target.checked));
        });
        f.addEventListener('dblclick', (e) => {
          const it = e.target.closest('.sp-item');
          if (it) { chosen = it.dataset.id; f.requestSubmit(); }
        });
        render();
      },
      onSubmit: done,
      onClose: done,
    });
    return m;
  }));
}
