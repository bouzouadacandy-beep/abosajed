// Mushaf page rendering + the ayah/word tool sheets.
import { quran, getPage, getTajweed, getTafsir, getWordRoots, wordOccurrences, wordAudioUrl, RECITERS, reciterName } from './data.js';
import { store } from './store.js';
import { h, ar, toast, sheet, chooser, confirmSheet } from './ui.js';
import { player, playAyah } from './audio.js';

export const BASMALA = 'بِسْمِ ٱللَّهِ ٱلرَّحْمَـٰنِ ٱلرَّحِيمِ';
export const EDITIONS = { muyassar: 'التفسير الميسّر', jalalayn: 'تفسير الجلالين' };

export function surahBand(n, Q) {
  const s = Q.surah(n);
  return h('div', { class: 'surah-band' },
    h('span', { class: 'orn' }, '﴿'),
    h('span', {}, 'سورة ' + s.name),
    h('span', { class: 'orn' }, '﴾'));
}

function ayahMarker(ay, opts) {
  const on = opts.markAyah === ay.v;
  return h('span', {
    class: 'ayah-end' + (on ? ' mark' : ''),
    dataset: { v: ay.v },
    role: 'button',
    title: 'أدوات الآية ' + ay.a,
    'aria-label': 'أدوات الآية ' + ay.a,
  }, '\u06DD' + ar(ay.a));
}

/** Build the page frame element for one mushaf page. */
export async function pageFrame(page, opts = {}) {
  const Q = await quran();
  const d = await getPage(page);
  let tjMap = new Map();
  if (opts.tajweed) {
    try {
      const tj = await getTajweed(page);
      tjMap = new Map(tj.v.map(([v, o]) => [v, o]));
    } catch (e) { /* tajweed optional */ }
  }
  const frame = h('div', { class: 'page-frame', id: 'pageframe', 'data-page': page });

  for (const line of d.l) {
    if (!line || !line.length) continue;
    const first = line[0];
    if (first.h) { frame.append(surahBand(first.h, Q)); continue; }
    if (first.b) { frame.append(h('div', { class: 'basmala' }, BASMALA)); continue; }
    if (first.sp) { frame.append(h('div', { class: 'mline spacer' }, '·')); continue; }

    const ln = h('div', { class: 'mline' });
    for (const g of line) {
      const ay = Q.byKey.get(g.v);
      if (!ay) continue;
      const to = tjMap.get(g.v);
      if (to && to.hz) ln.append(h('span', { class: 'hz', 'aria-hidden': 'true' }, '۞'));
      g.w.forEach((w, i) => {
        const pos = g.s + i;
        const key = g.v + ':' + pos;
        const span = h('span', { class: 'w', dataset: { v: g.v, pos: String(pos) } });
        const tok = opts.tajweed && to ? to.t[pos - 1] : null;
        if (tok) {
          for (const [cls, txt] of tok) {
            if (cls) span.append(h('span', { class: 'tj-' + cls }, txt));
            else span.append(document.createTextNode(txt));
          }
        } else {
          span.textContent = w;
        }
        if (opts.hidden && opts.hidden.has(key)) span.classList.add('hid');
        if (opts.onWord) span.dataset.act = 'word';
        ln.append(span);
      });
      if (g.s + g.w.length - 1 >= ay.wc) ln.append(ayahMarker(ay, opts));
    }
    frame.append(ln);
  }

  frame.append(h('div', { class: 'center small muted', style: 'margin-top:10px;letter-spacing:.5px' }, ar(page)));

  if (opts.onWord || opts.onAyah) {
    frame.addEventListener('click', e => {
      const w = e.target.closest('.w');
      if (w && opts.onWord) { opts.onWord(w.dataset.v, +w.dataset.pos, w); return; }
      const a = e.target.closest('.ayah-end');
      if (a && opts.onAyah) { opts.onAyah(a.dataset.v); }
    });
  }
  // scale the page text so no line is clipped, whatever the device width
  const fit = () => {
    const base = store.s.size || 27;
    frame.style.setProperty('--mushaf-size', base + 'px');
    const lines = [...frame.querySelectorAll('.mline')];
    let worst = 1;
    for (const l of lines) {
      if (l.classList.contains('spacer')) continue;
      const cw = l.clientWidth;
      if (!cw) continue;
      if (l.scrollWidth > cw + 1) worst = Math.max(worst, l.scrollWidth / cw);
    }
    if (worst > 1.01) frame.style.setProperty('--mushaf-size', Math.max(13, Math.floor(base / worst)) + 'px');
  };
  requestAnimationFrame(fit);
  setTimeout(fit, 120);
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(() => setTimeout(fit, 40)).catch(() => {});
  if (window.ResizeObserver) {
    const ro = new ResizeObserver(() => { ro.disconnect(); fit(); });
    ro.observe(frame);
  }
  return frame;
}

/* ------------------------------------------------------------------ cards */
export function ayahCard(ay, opts = {}) {
  const Q = opts.Q;
  const sName = Q ? Q.surah(ay.s).name : '';
  const card = h('div', { class: 'ayah-card ' + (opts.cls || '') },
    h('div', { class: 'ref' },
      h('b', {}, `سورة ${sName} · الآية ${ar(ay.a)}`),
      h('span', { class: 'small muted' }, `صفحة ${ar(ay.p)}`)),
    h('div', { class: 'ayah-text ' + (opts.textClass || ''), dataset: { v: ay.v } }, ay.t));

  if (opts.actions !== false) {
    const bar = h('div', { class: 'ayah-actions' });
    const mk = (label, fn) => bar.append(h('button', { onclick: fn }, label));
    mk('▶ استمع', () => playAyah(ay.v, { list: opts.list || [ay.v] }));
    mk('📖 تفسير', () => openTafsirSheet(ay.v));
    mk('🧠 احفظ', () => openMemoriseSheet(ay.v));
    mk(store.isBookmarked(ay.v) ? '🔖 محفوظة' : '🔖 علامة', () => {
      const on = store.toggleBookmark(ay.v, ay.p);
      toast(on ? 'أُضيفت إلى علاماتي' : 'أُزيلت العلامة');
      if (opts.onChange) opts.onChange();
    });
    mk('🧬 متشابهات', () => openSimilarSheet(ay.v));
    card.append(bar);
  }
  return card;
}

/* ------------------------------------------------------------------ sheets */
export function openAyahSheet(v, opts = {}) {
  const Q = window.__Q;
  const ay = Q.byKey.get(v);
  if (!ay) return;
  const s = Q.surah(ay.s);
  const body = h('div', {},
    h('div', { class: 'ayah-text lg', style: 'margin-bottom:4px' }, ay.t),
    h('div', { class: 'small muted', style: 'margin-bottom:12px' }, `سورة ${s.name} · الآية ${ar(ay.a)} · الجزء ${ar(ay.j)} · صفحة ${ar(ay.p)}`),
    h('div', { class: 'list' },
      item('▶', 'استمع للآية', reciterName(store.s.reciter), () => { sh.close(); playAyah(v, { list: opts.list || [v] }); }),
      item('📖', 'التفسير', 'الميسّر والجلالين', () => { sh.close(); openTafsirSheet(v); }),
      item('🧠', 'احفظها', 'تكرار وإخفاء وتسميع', () => { sh.close(); openMemoriseSheet(v); }),
      item('🧬', 'المتشابهات', 'آيات تشبهها في اللفظ', () => { sh.close(); openSimilarSheet(v); }),
      item(store.isBookmarked(v) ? '🔖' : '🔖', store.isBookmarked(v) ? 'إزالة العلامة' : 'أضف علامة', '', () => {
        const on = store.toggleBookmark(v, ay.p);
        toast(on ? 'أُضيفت إلى علاماتي' : 'أُزيلت العلامة');
        sh.close();
        if (opts.onChange) opts.onChange();
      }),
      item('📝', 'ملاحظتي', store.note(v) ? 'لديك ملاحظة' : 'اكتب ما فهمته', () => { sh.close(); openNoteSheet(v); }),
      item('🔗', 'نسخ ومشاركة', 'نص الآية مع المرجع', () => { sh.close(); shareAyah(ay, s); }),
      item('📄', 'افتح صفحة المصحف', 'صفحة ' + ar(ay.p), () => { sh.close(); location.hash = '#/mushaf/' + ay.p; }),
    ));
  const sh = sheet(`الآية ${ar(ay.a)}`, body);

  function item(ic, title, sub, fn) {
    return h('button', { class: 'item', style: 'width:100%;text-align:right', onclick: fn },
      h('div', { class: 'ic' }, ic),
      h('div', { class: 'tx' }, h('b', {}, title), sub ? h('span', {}, sub) : null),
      h('span', { class: 'go' }, '›'));
  }
}

export function openWordSheet(v, pos) {
  const Q = window.__Q;
  const ay = Q.byKey.get(v);
  if (!ay) return;
  const word = ay.words[pos - 1] || '';
  const key = `${ay.s}:${ay.a}:${pos}`;
  const box = h('div', {});
  const sh = sheet('الكلمة', box);
  box.append(
    h('div', { class: 'center', style: 'font-family:"Amiri Quran",serif;font-size:30px;line-height:1.9;margin:6px 0 2px' }, word),
    h('div', { class: 'center small muted', style: 'margin-bottom:14px' }, `سورة ${Q.surah(ay.s).name} · الآية ${ar(ay.a)} · الكلمة ${ar(pos)}`));

  const acts = h('div', { class: 'wrap', style: 'justify-content:center;margin-bottom:14px' },
    h('button', { class: 'chip', onclick: () => { new Audio(wordAudioUrl(v, pos)).play().catch(() => toast('تعذّر تشغيل الصوت')); } }, '🔊 اسمع الكلمة'),
    h('button', { class: 'chip', onclick: () => { sh.close(); playAyah(v, { list: [v] }); } }, '▶ الآية كاملة'),
    h('button', { class: 'chip', onclick: () => { sh.close(); openAyahSheet(v); } }, '⋯ أدوات الآية'));
  box.append(acts);

  const occ = wordOccurrences(word);
  const rootsP = getWordRoots().then(roots => {
    const root = roots[key];
    if (root) {
      box.append(h('div', { class: 'card', style: 'padding:12px;margin-bottom:10px' },
        h('div', { class: 'kv' }, h('span', {}, 'جذر الكلمة'), h('b', { style: 'font-family:"Amiri",serif;font-size:17px' }, root)),
        h('div', { class: 'row', style: 'margin-top:8px' },
          h('button', { class: 'btn sm ghost', onclick: () => { sh.close(); location.hash = '#/mojam/' + encodeURIComponent(root); } }, 'كل مشتقات الجذر'))));
    }
    if (occ.length) {
      box.append(h('div', { class: 'section-title' }, h('h2', {}, `وردت في ${ar(occ.length)} موضعًا`)));
      const list = h('div', { class: 'list' });
      occ.slice(0, 8).forEach(k => {
        const a2 = Q.byKey.get(k);
        list.append(h('button', { class: 'item', style: 'width:100%;text-align:right', onclick: () => { sh.close(); location.hash = '#/mushaf/' + a2.p; } },
          h('div', { class: 'tx' }, h('b', {}, `سورة ${Q.surah(a2.s).name} · ${ar(a2.a)}`), h('span', {}, a2.t.slice(0, 60) + '…')),
          h('span', { class: 'go' }, '›')));
      });
      box.append(list);
    }
  }).catch(() => {});
}

export function openTafsirSheet(v) {
  const Q = window.__Q;
  const ay = Q.byKey.get(v);
  const body = h('div', {}, h('p', { class: 'loading' }, 'نجلب التفسير…'));
  const sh = sheet(`تفسير ${Q.surah(ay.s).name} — ${ar(ay.a)}`, body);
  body.replaceChildren(h('div', { class: 'ayah-text', style: 'margin-bottom:12px' }, ay.t));
  const seg = h('div', { class: 'seg', style: 'margin-bottom:12px' });
  const out = h('div', { class: 'small', style: 'line-height:1.95' });
  body.append(seg, out);
  const load = async ed => {
    out.replaceChildren(h('p', { class: 'loading' }, 'نجلب التفسير…'));
    try {
      const t = await getTafsir(ed, ay.s);
      const txt = t.a[ay.a - 1];
      out.replaceChildren(txt ? h('p', {}, txt) : h('p', { class: 'muted' }, 'لا يوجد نص لهذه الآية في هذا التفسير.'));
    } catch (e) {
      out.replaceChildren(h('p', { class: 'muted' }, 'تعذّر تحميل التفسير. تحقّق من الاتصال.'));
    }
  };
  Object.entries(EDITIONS).forEach(([id, name], i) => {
    const b = h('button', { class: i === 0 ? 'on' : '', onclick: () => { seg.querySelectorAll('button').forEach(x => x.classList.remove('on')); b.classList.add('on'); load(id); } }, name);
    seg.append(b);
  });
  load('muyassar');
}

export function openNoteSheet(v) {
  const Q = window.__Q;
  const ay = Q.byKey.get(v);
  const ta = h('textarea', { class: 'field note-area', placeholder: 'اكتب ما فهمته من الآية، أو فائدة سمعتها…' });
  ta.value = store.note(v);
  const body = h('div', {},
    h('p', { class: 'small muted' }, `سورة ${Q.surah(ay.s).name} · الآية ${ar(ay.a)}`),
    ta,
    h('div', { class: 'row', style: 'margin-top:10px' },
      h('button', { class: 'btn block', onclick: () => { store.setNote(v, ta.value); toast('حُفظت الملاحظة'); sh.close(); } }, 'احفظ'),
      h('button', { class: 'btn ghost block', onclick: () => sh.close() }, 'إلغاء')));
  const sh = sheet('ملاحظتي', body);
}

export async function openSimilarSheet(v) {
  const Q = window.__Q;
  const sim = await getSimilarSafe();
  const ay = Q.byKey.get(v);
  const list = (sim[v] || []).map(([k, r]) => [Q.byKey.get(k), r]).filter(x => x[0]);
  const body = h('div', {});
  const sh = sheet('آيات متشابهة', body);
  if (!list.length) {
    body.append(h('div', { class: 'empty' }, h('span', { class: 'big' }, 'لا متشابه قريب'),
      'لم نجد آية تشبه هذه في اللفظ. جرّب كلمة مميّزة من الآية في «المتشابهات».'),
      h('button', { class: 'btn ghost block', style: 'margin-top:12px', onclick: () => { sh.close(); location.hash = '#/mutashabihat'; } }, 'افتح قسم المتشابهات'));
    return;
  }
  body.append(h('p', { class: 'small muted' }, 'اضغط آية للمقارنة كلمة بكلمة.'));
  list.forEach(([a, r]) => {
    body.append(h('button', { class: 'item', style: 'width:100%;text-align:right;align-items:flex-start', onclick: () => { sh.close(); location.hash = `#/mutashabihat/${a.v.split(':')[0]}/${a.v.split(':')[1]}/${v}`; } },
      h('div', { class: 'tx' },
        h('b', {}, `سورة ${Q.surah(a.s).name} · ${ar(a.a)}`),
        h('span', { style: 'font-family:"Amiri Quran",serif;font-size:16px;line-height:1.9;color:var(--ink)' }, a.t)),
      h('span', { class: 'go' }, '›')));
  });
}

export function openMemoriseSheet(v) {
  const Q = window.__Q;
  const ay = Q.byKey.get(v);
  const from = h('input', { class: 'field', type: 'number', min: 1, max: ay.wc, value: ay.a, style: 'text-align:center' });
  const to = h('input', { class: 'field', type: 'number', min: 1, max: Q.surah(ay.s).ayas, value: Math.min(Q.surah(ay.s).ayas, ay.a + 2), style: 'text-align:center' });
  const body = h('div', {},
    h('p', { class: 'small muted' }, `سورة ${Q.surah(ay.s).name} — من ${ar(1)} إلى ${ar(Q.surah(ay.s).ayas)}`),
    h('div', { class: 'two', style: 'margin:8px 0 14px' },
      h('div', {}, h('label', { class: 'lbl' }, 'من الآية'), from),
      h('div', {}, h('label', { class: 'lbl' }, 'إلى الآية'), to)),
    h('button', {
      class: 'btn block', onclick: () => {
        const a = Math.max(1, Math.min(ay.wc * 0 + +from.value || ay.a, Q.surah(ay.s).ayas));
        const b = Math.max(a, Math.min(+to.value || a, Q.surah(ay.s).ayas));
        sh.close();
        location.hash = `#/hifz/${ay.s}/${a}/${b}`;
      }
    }, 'ابدأ الحفظ'),
    h('p', { class: 'small muted', style: 'margin-top:10px' }, 'أضف المقطع إلى المراجعة بعد الحفظ لتذكّرك به في موعده.'));
  const sh = sheet('احفظ مقطعًا', body);
}

export function openIndexSheet(current, go) {
  const Q = window.__Q;
  const seg = h('div', { class: 'seg', style: 'margin-bottom:12px' });
  const body = h('div', {});
  const sh = sheet('الفهرس', body);
  const views = {
    surah: () => {
      const g = h('div', { class: 'pick-grid' });
      Q.surahs.forEach(s => g.append(h('button', {
        class: s.n === current.s ? 'cur' : '', onclick: () => { sh.close(); go({ page: s.page }); }
      }, s.name)));
      return g;
    },
    juz: () => {
      const g = h('div', { class: 'pick-grid' });
      for (let j = 1; j <= 30; j++) g.append(h('button', { onclick: () => { sh.close(); go({ page: Q.juzPages[j] }); } }, 'الجزء ' + ar(j)));
      return g;
    },
    page: () => {
      const inp = h('input', { class: 'field', type: 'number', min: 1, max: 604, placeholder: 'رقم الصفحة 1–604', style: 'text-align:center;margin-bottom:10px' });
      const btn = h('button', { class: 'btn block', onclick: () => { const p = Math.max(1, Math.min(604, +inp.value || 1)); sh.close(); go({ page: p }); } }, 'اذهب');
      return h('div', {}, inp, btn);
    },
  };
  const show = which => {
    seg.querySelectorAll('button').forEach(b => b.classList.toggle('on', b.dataset.k === which));
    body.querySelector('.pane')?.remove();
    const pane = h('div', { class: 'pane' }, views[which]());
    body.append(pane);
  };
  [['surah', 'سورة'], ['juz', 'جزء'], ['page', 'صفحة']].forEach(([k, label]) => {
    seg.append(h('button', { dataset: { k }, onclick: () => show(k) }, label));
  });
  body.append(seg);
  show('surah');
}

/* ------------------------------------------------------------------ helpers */
let simCache = null;
export async function getSimilarSafe() {
  if (simCache) return simCache;
  try {
    const { getSimilar } = await import('./data.js');
    simCache = await getSimilar();
  } catch (e) { simCache = {}; }
  return simCache;
}

export async function shareAyah(ay, surah) {
  const text = `${ay.t}\n\n﴿سورة ${surah.name} — الآية ${ay.a}﴾\n— من تطبيق أبو ساجد`;
  try {
    if (navigator.share) { await navigator.share({ text }); return; }
    await navigator.clipboard.writeText(text);
    toast('نُسخت الآية');
  } catch (e) {
    toast('تعذّر النسخ');
  }
}

/** Word-level diff between two ayahs: sets of indices that differ. */
export function diffWords(a, b) {
  const A = a.words.map(w => normWord(w));
  const B = b.words.map(w => normWord(w));
  const n = A.length, m = B.length;
  const dp = Array.from({ length: n + 1 }, () => new Uint16Array(m + 1));
  for (let i = n - 1; i >= 0; i--) {
    for (let j = m - 1; j >= 0; j--) {
      dp[i][j] = A[i] === B[j] ? dp[i + 1][j + 1] + 1 : Math.max(dp[i + 1][j], dp[i][j + 1]);
    }
  }
  const sameA = new Set(), sameB = new Set();
  let i = 0, j = 0;
  while (i < n && j < m) {
    if (A[i] === B[j]) { sameA.add(i); sameB.add(j); i++; j++; }
    else if (dp[i + 1][j] >= dp[i][j + 1]) i++;
    else j++;
  }
  return { sameA, sameB };
}

const NMARKS = /[\u0610-\u061A\u064B-\u065F\u0670-\u0672\u06D6-\u06ED\u0640\uFEFF\u200B-\u200F\u06DD\u0660-\u0669]/g;
function normWord(w) {
  return w.replace(NMARKS, '').replace(/[ٱأإآٲٳٵ]/g, 'ا').replace(/[ىي]/g, 'ي').replace(/ة/g, 'ه');
}
