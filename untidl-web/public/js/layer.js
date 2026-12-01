// Full-screen panel with a section list on the left (same look as User Settings).
// Used by Server Settings and the Admin Panel.
import { $, h, esc } from './util.js';
import { icon } from './icons.js';
import { t } from './i18n.js';

const open = new Set();

/**
 * sections(): [[groupTitle, [[id, label, { badge, danger }], ...]], ...]
 * pages: { id: (pageEl, api) => void }
 * footer(): optional extra html at the bottom of the nav
 */
export function openLayer({ cls = '', title = '', sections, pages, initial, footer, onNav }) {
  let section = initial;
  let shown = null; // the page that is on screen now
  const el = h(`<div class="layer settings-layer ${cls}"><div class="settings">
    <nav class="settings-nav"><button class="settings-nav-back" data-layer-close>${icon('arrowOut', 20)} <span>${esc(t('Back'))}</span></button><div class="settings-nav-inner"></div></nav>
    <div class="settings-content"><button class="settings-back" data-layer-back>${icon('arrowOut', 20)} <span data-nt>${esc(title)}</span></button><div class="settings-page"></div>
      <div class="settings-close"><button data-layer-close aria-label="Close">${icon('close', 18)}</button><span>ESC</span></div>
    </div></div></div>`);
  $('#layers').append(el);
  el.classList.toggle('page-open', !!initial);

  const api = {
    el,
    get section() { return section; },
    render,
    go(id) { section = id; el.classList.add('page-open'); render(); },
    close,
    page: () => $('.settings-page', el),
  };
  function render() {
    const groups = sections();
    const ids = groups.flatMap(([, items]) => items.map(([id]) => id));
    if (!ids.includes(section)) section = ids[0];
    $('.settings-nav-inner', el).innerHTML = groups.map(([g, items]) => `<h4>${g}</h4>${items.map(([id, label, o = {}]) => `<div class="sn-item ${id === section ? 'active' : ''} ${o.danger ? 'danger' : ''}" data-sec="${id}">${o.raw ? label : esc(t(label))}${o.badge ? `<span class="sn-badge">${o.badge}</span>` : ''}</div>`).join('')}<div class="sn-sep"></div>`).join('') + (footer ? footer() : '');
    const page = $('.settings-page', el);
    // drawn again on the same page (a live update, like a new ticket): stay where you were. The page is held at
    // its height while it fills in again (most pages load their content first), so the scroll is not lost.
    const box = $('.settings-content', el);
    const again = section === shown && page.childElementCount > 0;
    const top = again ? box.scrollTop : 0;
    shown = section;
    clearTimeout(api._unhold);
    page.style.minHeight = again ? page.scrollHeight + 'px' : ''; // (scrollHeight: the page box itself is only as tall as the window)
    page.onclick = page.oninput = page.onchange = null;
    page.innerHTML = '';
    page.classList.toggle('redraw', again); // (no fade-in when only the contents changed)
    pages[section]?.(page, api);
    box.scrollTop = top;
    if (again) {
      // put it back only if it was lost (back at the top), never against your own scrolling
      for (const ms of [50, 300, 900]) setTimeout(() => { if (shown === section && top && !box.scrollTop) box.scrollTop = top; }, ms);
      api._unhold = setTimeout(() => { page.style.minHeight = ''; }, 1200);
    }
  }
  function close() {
    if (!el.isConnected) return;
    el.classList.add('closing');
    setTimeout(() => el.remove(), 160);
    open.delete(api);
    document.removeEventListener('keydown', esc_, true);
  }
  function esc_(e) {
    if (e.key === 'Escape' && !$('.modal-layer') && !$('.ctx-menu') && !$('.popout') && [...open].pop() === api) {
      e.stopPropagation();
      close();
    }
  }
  el.addEventListener('click', (e) => {
    if (e.target.closest('[data-layer-close]')) return close();
    if (e.target.closest('[data-layer-back]')) return el.classList.remove('page-open');
    const s = e.target.closest('.settings-nav [data-sec]');
    if (s) {
      if (onNav?.(s.dataset.sec) === false) return;
      api.go(s.dataset.sec);
    }
  });
  document.addEventListener('keydown', esc_, true);
  open.add(api);
  render();
  return api;
}
