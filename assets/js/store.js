// Persistent state for Abu Sajed (localStorage, one versioned key).
const KEY = 'abosajed.v1';

const DEFAULTS = {
  settings: {
    theme: 'day',            // day | night
    paper: 'parchment',      // parchment | sepia | white
    size: 27,                // mushaf font px
    tajweed: false,          // colour tajweed rules on the mushaf page
    reciter: 'Alafasy_128kbps',
    repeat: 1,               // playback repeats per ayah
  },
  lastRead: { page: 1, v: '1:1', at: null },
  bookmarks: [],             // [{v, at, page}]
  notes: {},                 // {v: text}
  hifz: [],                  // [{id, v1, v2, label, created, stage}]
  reviews: [],               // [{id, v1, v2, label, due, box, last}]
  wird: { days: 30, start: null, done: {}, plan: 'pages' }, // done: {dayIndex: iso}
  quiz: { rounds: 0, best: 0, last: null },
  stats: { opens: 0, days: [], memorised: 0 },
};

function clone(o) { return JSON.parse(JSON.stringify(o)); }

function merge(base, extra) {
  if (!extra || typeof extra !== 'object') return base;
  for (const k of Object.keys(extra)) {
    const v = extra[k];
    if (v && typeof v === 'object' && !Array.isArray(v) && base[k] && typeof base[k] === 'object' && !Array.isArray(base[k])) {
      merge(base[k], v);
    } else if (v !== undefined) {
      base[k] = v;
    }
  }
  return base;
}

let state = (() => {
  try {
    const raw = localStorage.getItem(KEY);
    if (!raw) return clone(DEFAULTS);
    return merge(clone(DEFAULTS), JSON.parse(raw));
  } catch (e) {
    return clone(DEFAULTS);
  }
})();

let timer = null;
function persist() {
  clearTimeout(timer);
  timer = setTimeout(() => {
    try { localStorage.setItem(KEY, JSON.stringify(state)); }
    catch (e) { /* private mode / quota: keep working in memory */ }
  }, 120);
}

export const store = {
  get state() { return state; },
  get s() { return state.settings; },
  set(mutator) {
    mutator(state);
    persist();
    return state;
  },
  save: persist,
  reset() {
    state = clone(DEFAULTS);
    persist();
  },
  // ---- bookmarks & notes
  isBookmarked(v) { return state.bookmarks.some(b => b.v === v); },
  toggleBookmark(v, page) {
    const i = state.bookmarks.findIndex(b => b.v === v);
    if (i >= 0) state.bookmarks.splice(i, 1);
    else state.bookmarks.unshift({ v, page, at: Date.now() });
    persist();
    return i < 0;
  },
  note(v) { return state.notes[v] || ''; },
  setNote(v, text) {
    if (text && text.trim()) state.notes[v] = text.trim();
    else delete state.notes[v];
    persist();
  },
  // ---- last read
  setLastRead(page, v) {
    state.lastRead = { page, v: v || state.lastRead.v, at: Date.now() };
    persist();
  },
  // ---- spaced repetition (simple Leitner boxes: 1,3,7,14,30 days)
  addReview(item) {
    const existing = state.reviews.find(r => r.v1 === item.v1 && r.v2 === item.v2);
    if (existing) return existing;
    const r = { id: 'r' + Date.now().toString(36), box: 0, due: todayISO(), last: null, ...item };
    state.reviews.unshift(r);
    persist();
    return r;
  },
  dueReviews() {
    const t = todayISO();
    return state.reviews.filter(r => !r.due || r.due <= t);
  },
  gradeReview(id, ok) {
    const r = state.reviews.find(x => x.id === id);
    if (!r) return;
    const steps = [0, 1, 3, 7, 14, 30, 60];
    r.box = ok ? Math.min(r.box + 1, steps.length - 1) : Math.max(0, r.box - 1);
    r.last = todayISO();
    r.due = addDays(todayISO(), steps[r.box] || 1);
    persist();
  },
  // ---- wird
  wirdRange(totalPages) {
    const w = state.wird;
    if (!w.start) return null;
    const per = Math.ceil(totalPages / Math.max(1, w.days));
    const day = daysBetween(w.start, todayISO());
    if (day < 0 || day >= w.days) return { done: true, per, day };
    const from = day * per + 1;
    const to = Math.min(totalPages, from + per - 1);
    return { from, to, per, day, done: false };
  },
  markWird(day) {
    state.wird.done[day] = todayISO();
    persist();
  },
};

export function todayISO(d = new Date()) {
  return new Date(d.getTime() - d.getTimezoneOffset() * 60000).toISOString().slice(0, 10);
}
export function addDays(iso, n) {
  const d = new Date(iso + 'T12:00:00');
  d.setDate(d.getDate() + n);
  return todayISO(d);
}
export function daysBetween(a, b) {
  return Math.round((new Date(b + 'T12:00:00') - new Date(a + 'T12:00:00')) / 86400000);
}
export function touchDay() {
  const t = todayISO();
  const d = state.stats.days;
  if (d[d.length - 1] !== t) { d.push(t); if (d.length > 400) d.shift(); }
  state.stats.opens++;
  persist();
}
export function streak() {
  const days = new Set(state.stats.days);
  let n = 0;
  let cur = todayISO();
  while (days.has(cur) && n < 400) { n++; cur = addDays(cur, -1); }
  return n;
}
