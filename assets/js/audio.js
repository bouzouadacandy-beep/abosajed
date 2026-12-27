// Per-ayah audio player with queue, repeats and lock-screen controls.
import { store } from './store.js';
import { ayahAudioUrl, reciterName, quran } from './data.js';
import { toast } from './ui.js';

const el = new Audio();
el.preload = 'auto';

export const player = {
  queue: [],        // [{v, label}]
  i: 0,
  playing: false,
  repeat: 1,
  played: 0,
  listeners: new Set(),
  lastError: 0,

  on(fn) { this.listeners.add(fn); return () => this.listeners.delete(fn); },
  emit() { for (const fn of this.listeners) fn(this); },

  current() { return this.queue[this.i] || null; },

  setQueue(list, startIndex = 0) {
    this.queue = list.slice();
    this.i = Math.max(0, Math.min(startIndex, this.queue.length - 1));
    this.played = 0;
    this.repeat = store.s.repeat || 1;
    this.emit();
  },

  playFrom(list, v) {
    const idx = list.findIndex(x => x.v === v);
    this.setQueue(list, idx < 0 ? 0 : idx);
    this.play();
  },

  load() {
    const cur = this.current();
    if (!cur) return;
    el.src = ayahAudioUrl(store.s.reciter, cur.v);
    this.played = 0;
    this.emit();
  },

  async play() {
    if (!this.current()) return;
    if (!el.src || el.dataset.v !== this.current().v) {
      el.dataset.v = this.current().v;
      this.load();
    }
    try {
      await el.play();
      this.playing = true;
      this.emit();
      this.mediaSession();
    } catch (e) {
      this.playing = false;
      this.emit();
    }
  },

  pause() { el.pause(); this.playing = false; this.emit(); },
  toggle() { this.playing ? this.pause() : this.play(); },

  next(auto = false) {
    if (this.repeat > 1 && this.played + 1 < this.repeat) {
      this.played++;
      el.currentTime = 0;
      this.play();
      return;
    }
    if (this.i + 1 >= this.queue.length) {
      if (auto) { this.playing = false; this.emit(); }
      else { this.i = 0; this.played = 0; this.load(); this.play(); }
      return;
    }
    this.i++;
    this.played = 0;
    el.dataset.v = null;
    this.load();
    if (this.playing || auto) this.play();
    else this.emit();
  },

  prev() {
    if (el.currentTime > 3) { el.currentTime = 0; return; }
    if (this.i === 0) { el.currentTime = 0; return; }
    this.i--;
    this.played = 0;
    el.dataset.v = null;
    this.load();
    if (this.playing) this.play(); else this.emit();
  },

  stop() {
    el.pause();
    this.playing = false;
    this.queue = [];
    this.i = 0;
    el.removeAttribute('src');
    el.dataset.v = null;
    this.emit();
  },

  setReciter(id) {
    store.set(s => { s.settings.reciter = id; });
    if (this.current()) { el.dataset.v = null; this.load(); if (this.playing) this.play(); }
    this.emit();
  },

  setRepeat(n) {
    this.repeat = n;
    store.set(s => { s.settings.repeat = n; });
    this.emit();
  },

  mediaSession() {
    const cur = this.current();
    if (!cur || !('mediaSession' in navigator)) return;
    try {
      navigator.mediaSession.metadata = new MediaMetadata({
        title: cur.label || cur.v,
        artist: reciterName(store.s.reciter),
        album: 'أبو ساجد',
        artwork: [{ src: 'assets/icons/icon-512.png', sizes: '512x512', type: 'image/png' }],
      });
      navigator.mediaSession.setActionHandler('play', () => this.play());
      navigator.mediaSession.setActionHandler('pause', () => this.pause());
      navigator.mediaSession.setActionHandler('nexttrack', () => this.next());
      navigator.mediaSession.setActionHandler('previoustrack', () => this.prev());
    } catch (e) { /* ignore */ }
  },
};

el.addEventListener('ended', () => player.next(true));
el.addEventListener('play', () => { player.playing = true; player.emit(); });
el.addEventListener('pause', () => { player.playing = false; player.emit(); });
el.addEventListener('error', async () => {
  if (!el.src) return;
  const now = Date.now();
  if (now - player.lastError < 4000) return;
  player.lastError = now;
  toast('تعذّر تحميل التلاوة. تحقّق من الاتصال.');
  player.playing = false;
  player.emit();
});

/** Play a single ayah with its surah name as label. */
export async function playAyah(v, opts = {}) {
  const Q = await quran();
  const list = opts.list || [v];
  const item = x => {
    const ay = Q.byKey.get(x);
    return { v: x, label: ay ? `سورة ${Q.surah(ay.s).name} — الآية ${ay.a}` : x };
  };
  player.setQueue(list.map(item), list.indexOf(v) < 0 ? 0 : list.indexOf(v));
  if (opts.repeat) player.setRepeat(opts.repeat);
  player.play();
}
