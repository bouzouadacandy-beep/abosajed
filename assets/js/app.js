// App shell: settings, router, player bar, global sheets.
import { quran, RECITERS } from './data.js';
import { store, touchDay } from './store.js';
import { player } from './audio.js';
import { h } from './ui.js';
import * as home from './views/home.js';
import * as read from './views/read.js';
import * as memorise from './views/memorise.js';
import * as learn from './views/learn.js';
import { openDisplay } from './display.js';

const viewEl = document.getElementById('view');
export const ctx = { Q: null };

export function applySettings() {
  const s = store.s;
  document.documentElement.dataset.theme = s.theme;
  document.documentElement.dataset.paper = s.paper;
  document.documentElement.style.setProperty('--mushaf-size', s.size + 'px');
  const meta = document.querySelector('meta[name="theme-color"]');
  if (meta) meta.setAttribute('content', s.theme === 'night' ? '#0f1a16' : '#0d4636');
}

const ROUTES = {
  home: home.view,
  more: home.more,
  about: home.about,
  mushaf: read.mushaf,
  tafsir: read.tafsir,
  search: read.search,
  library: read.library,
  hifz: memorise.hifz,
  mutashabihat: memorise.mutashabihat,
  quiz: memorise.quiz,
  tajweed: learn.tajweed,
  mojam: learn.mojam,
  wird: learn.wird,
};

function tabFor(name) {
  if (name === 'home' || name === 'more' || name === 'about') return name === 'home' ? 'home' : 'more';
  if (name === 'mushaf') return 'mushaf';
  if (name === 'hifz') return 'hifz';
  return 'more';
}

let currentName = 'home';

async function route() {
  const raw = (location.hash || '#/home').replace(/^#\/?/, '');
  const parts = raw.split('/').map(s => { try { return decodeURIComponent(s); } catch (e) { return s; } });
  const name = parts[0] || 'home';
  const params = parts.slice(1);
  currentName = name;
  const fn = ROUTES[name] || ROUTES.home;
  document.querySelectorAll('#tabs a').forEach(a => a.classList.toggle('on', a.dataset.tab === tabFor(name)));
  try {
    const node = await fn(params, ctx);
    if (node) viewEl.replaceChildren(node);
    window.scrollTo({ top: 0, behavior: 'instant' in window ? 'instant' : 'auto' });
  } catch (e) {
    console.error(e);
    viewEl.replaceChildren(h('div', { class: 'empty' },
      h('span', { class: 'big' }, 'تعذّر تحميل هذا القسم'),
      String(e && e.message || e),
      h('div', { style: 'margin-top:14px' },
        h('button', { class: 'btn ghost', onclick: () => route() }, 'حاول مرة أخرى'))));
  }
}

/* ------------------------------------------------------------ player bar */
function wirePlayer() {
  const bar = document.getElementById('player');
  const title = document.getElementById('pl-title');
  const sub = document.getElementById('pl-sub');
  const icon = document.getElementById('pl-icon');
  const repeatBtn = document.getElementById('pl-repeat');

  const upd = () => {
    const cur = player.current();
    bar.hidden = !cur;
    document.body.classList.toggle('has-player', !!cur);
    repeatBtn.classList.toggle('on', player.repeat > 1);
    if (!cur) return;
    title.textContent = cur.label || cur.v;
    sub.textContent = (player.playing ? 'يعمل الآن' : 'متوقف') + (player.repeat > 1 ? ` · تكرار ×${ar(player.repeat)}` : '');
    icon.innerHTML = player.playing
      ? '<path d="M8 5h3v14H8zM13 5h3v14h-3z"/>'
      : '<path d="M8 5l11 7-11 7z"/>';
    document.getElementById('pl-play').setAttribute('aria-label', player.playing ? 'إيقاف مؤقت' : 'تشغيل');
    document.querySelectorAll('.ayah-end.playing').forEach(e => e.classList.remove('playing'));
    const el = document.querySelector(`.ayah-end[data-v="${cur.v}"]`);
    if (el) el.classList.add('playing');
  };
  player.on(upd); upd();

  document.getElementById('pl-play').onclick = () => player.toggle();
  document.getElementById('pl-next').onclick = () => player.next();
  document.getElementById('pl-prev').onclick = () => player.prev();
  document.getElementById('pl-close').onclick = () => player.stop();
  repeatBtn.onclick = () => {
    const seq = [1, 2, 3, 5];
    const i = seq.indexOf(player.repeat);
    player.setRepeat(seq[(i + 1) % seq.length]);
    toast(player.repeat === 1 ? 'تكرار: مرة واحدة' : `تكرار: ${ar(player.repeat)} مرات`);
  };
}

/* ------------------------------------------------------------ boot */
function wireHeader() {
  document.querySelector('[data-act="search"]').onclick = () => { location.hash = '#/search'; };
  document.querySelector('[data-act="display"]').onclick = () => openDisplay(applySettings);
}

(async function boot() {
  applySettings();
  touchDay();
  try {
    const Q = await quran();
    window.__Q = Q;
    ctx.Q = Q;
  } catch (e) {
    viewEl.replaceChildren(h('div', { class: 'empty' },
      h('span', { class: 'big' }, 'تعذّر تحميل بيانات المصحف'),
      'تحقّق من الاتصال ثم أعد فتح الصفحة.'));
    return;
  }
  wirePlayer();
  wireHeader();
  window.addEventListener('hashchange', route);
  document.addEventListener('keydown', e => {
    if (currentName !== 'mushaf' || e.target.matches('input,textarea')) return;
    const p = +(location.hash.split('/')[2] || 1);
    if (e.key === 'ArrowLeft') location.hash = '#/mushaf/' + Math.min(604, p + 1);
    if (e.key === 'ArrowRight') location.hash = '#/mushaf/' + Math.max(1, p - 1);
  });
  await route();
  if ('serviceWorker' in navigator && location.protocol.startsWith('http')) {
    navigator.serviceWorker.register('sw.js').catch(() => {});
  }
})();

export { route };
