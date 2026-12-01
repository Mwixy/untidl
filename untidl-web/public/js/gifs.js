// GIF picker (KLIPY via the server). Media is loaded through /gif so KLIPY never sees the viewer.
import { req } from './net.js';
import { $, h, esc, toast } from './util.js';
import { icon } from './icons.js';
import { popout, closePopout } from './ui.js';
import { t } from './i18n.js';

export const gifSrc = (url) => '/gif?u=' + encodeURIComponent(url);

export function gifPicker(anchor, onPick) {
  const el = h(`<div class="gif-picker">
    <div class="gif-search">${icon('search', 18)}<input placeholder="${esc(t('Search KLIPY'))}" spellcheck="false"></div>
    <div class="gif-heading">${esc(t('Trending GIFs'))}</div>
    <div class="gif-scroll"><div class="gif-cols"><div class="gif-col"></div><div class="gif-col"></div></div><div class="gif-status"></div></div>
    <div class="gif-footer">${esc(t('Powered by KLIPY'))}</div>
  </div>`);
  const input = $('input', el);
  const scroll = $('.gif-scroll', el);
  const cols = [...el.querySelectorAll('.gif-col')];
  const status = $('.gif-status', el);
  const heights = [0, 0];
  let query = '';
  let page = 1;
  let hasNext = true;
  let loading = false;
  let token = 0; // ignore responses from outdated searches
  const items = new Map();

  const reset = () => {
    cols.forEach((c) => (c.innerHTML = ''));
    heights.fill(0);
    items.clear();
    page = 1;
    hasNext = true;
    scroll.scrollTop = 0;
  };

  async function load() {
    if (loading || !hasNext) return;
    loading = true;
    const my = ++token;
    status.textContent = '…';
    const r = await req(query ? 'gifs:search' : 'gifs:trending', { q: query, page });
    if (my !== token) return;
    loading = false;
    if (r.error) {
      status.textContent = t(r.error);
      hasNext = false;
      return;
    }
    for (const g of r.gifs) {
      if (items.has(g.id)) continue;
      items.set(g.id, g);
      // masonry: put each GIF in the shorter column
      const col = heights[0] <= heights[1] ? 0 : 1;
      heights[col] += (g.th || 100) / (g.tw || 100);
      cols[col].append(h(`<button class="gif-item" data-id="${esc(g.id)}" data-tip="${esc(g.title)}" style="aspect-ratio:${g.tw || 1} / ${g.th || 1}"><img src="${esc(gifSrc(g.thumb))}" alt="${esc(g.title)}" loading="lazy" decoding="async"></button>`));
    }
    hasNext = r.hasNext;
    page++;
    status.textContent = items.size ? '' : t('No GIFs found');
  }

  let debounce;
  input.addEventListener('input', () => {
    clearTimeout(debounce);
    debounce = setTimeout(() => {
      query = input.value.trim();
      $('.gif-heading', el).textContent = query ? `"${query}"` : t('Trending GIFs');
      token++;
      loading = false;
      reset();
      load();
    }, 300);
  });
  scroll.addEventListener('scroll', () => {
    if (scroll.scrollTop + scroll.clientHeight > scroll.scrollHeight - 300) load();
  });
  el.addEventListener('click', (e) => {
    const b = e.target.closest('.gif-item');
    if (!b) return;
    const g = items.get(b.dataset.id);
    if (!g) return;
    closePopout();
    onPick({ url: g.url, w: g.w, h: g.h, title: g.title });
  });

  popout(anchor, el, { side: 'top', cls: 'no-pad' });
  // right-align with the composer button like Discord
  const r = anchor.getBoundingClientRect();
  const p = el.parentElement;
  if (p && !document.body.classList.contains('mobile')) {
    p.style.left = Math.max(8, r.right - p.offsetWidth) + 'px';
  }
  if (!window.matchMedia('(hover: none)').matches) input.focus(); // (on a phone that would open the keyboard over the GIFs)
  load();
}

// GIF inside a message
export function gifMessageHTML(g) {
  const scale = Math.min(1, 260 / (g.w || 260), 200 / (g.h || 200)); // (GIFs are decoration: smaller than photos)
  const w = Math.round((g.w || 300) * scale);
  const hh = Math.round((g.h || 200) * scale);
  return `<a class="attachment gif-attachment" data-gif="${esc(g.url)}"><img src="${esc(gifSrc(g.url))}" width="${w}" height="${hh}" alt="${esc(g.title || 'GIF')}" loading="lazy"><span class="gif-badge">GIF</span></a>`;
}
