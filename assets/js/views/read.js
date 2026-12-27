// Mushaf, tafsir, search and library views.
import { getTafsir, searchAyahs, searchSurahs } from '../data.js';
import { store } from '../store.js';
import { h, ar, toast, sheet } from '../ui.js';
import { player } from '../audio.js';
import { pageFrame, ayahCard, openAyahSheet, openWordSheet, openIndexSheet, EDITIONS } from '../mushaf.js';
import { openDisplay } from '../display.js';

/* ---------------------------------------------------------------- mushaf */
export async function mushaf(params, ctx) {
  const Q = ctx.Q;
  let page = parseInt(params[0], 10);
  if (!page || page < 1 || page > 604) page = store.state.lastRead.page || 1;
  page = Math.max(1, Math.min(604, page));
  const ayahs = Q.pageAyahs(page);
  const first = ayahs[0];
  const lastA = ayahs[ayahs.length - 1];
  const s = store.s;

  const root = h('div', {});

  const bar = h('div', { class: 'mushaf-bar' });
  bar.append(
    h('span', { class: 'pill' }, 'صفحة ', h('b', {}, ar(page))),
    h('span', { class: 'pill' }, 'الجزء ', h('b', {}, ar(first.j))),
    h('span', { class: 'pill', style: 'flex:1;min-width:0;overflow:hidden' }, 'سورة ', h('b', { style: 'white-space:nowrap;overflow:hidden;text-overflow:ellipsis' }, Q.surah(first.s).name)),
  );
  bar.append(h('button', {
    class: 'pill', onclick: () => openIndexSheet({ s: first.s }, ({ page: p }) => { location.hash = '#/mushaf/' + p; })
  }, '☰ الفهرس'));
  root.append(bar);

  const frame = await pageFrame(page, {
    tajweed: s.tajweed,
    markAyah: player.current() ? player.current().v : null,
    onWord: (v, pos) => openWordSheet(v, pos),
    onAyah: v => openAyahSheet(v, { list: ayahs.map(a => a.v), onChange: () => {} }),
  });
  root.append(frame);

  // actions row
  const acts = h('div', { class: 'row', style: 'margin-top:10px;gap:8px' },
    h('button', {
      class: 'btn sm', style: 'flex:1', onclick: () => {
        player.setQueue(ayahs.map(a => ({ v: a.v, label: `سورة ${Q.surah(a.s).name} — ${ar(a.a)}` })), 0);
        player.play();
      }
    }, '▶ استمع للصفحة'),
    h('button', { class: 'btn sm ghost', onclick: () => openDisplay() }, 'عرض'),
    h('button', {
      class: 'btn sm ghost', onclick: () => {
        const on = store.toggleBookmark(first.v, page);
        toast(on ? 'حُفظت الصفحة في العلامات' : 'أُزيلت العلامة');
      }
    }, '🔖'));
  root.append(acts);

  const nav = h('div', { class: 'page-nav' },
    h('button', { class: 'btn ghost', disabled: page <= 1, onclick: () => { location.hash = '#/mushaf/' + (page - 1); } }, '› السابقة'),
    h('span', { class: 'page-num' }, `${ar(page)} / ٦٠٤`),
    h('button', { class: 'btn ghost', disabled: page >= 604, onclick: () => { location.hash = '#/mushaf/' + (page + 1); } }, 'التالية ‹'));
  root.append(nav);

  store.setLastRead(page, first.v);

  // swipe (RTL: swipe left = next page)
  let x0 = null, y0 = null;
  frame.addEventListener('touchstart', e => { const t = e.touches[0]; x0 = t.clientX; y0 = t.clientY; }, { passive: true });
  frame.addEventListener('touchend', e => {
    if (x0 === null) return;
    const t = e.changedTouches[0];
    const dx = t.clientX - x0, dy = t.clientY - y0;
    x0 = null;
    if (Math.abs(dx) < 60 || Math.abs(dy) > Math.abs(dx)) return;
    if (dx < 0 && page < 604) location.hash = '#/mushaf/' + (page + 1);
    if (dx > 0 && page > 1) location.hash = '#/mushaf/' + (page - 1);
  }, { passive: true });

  return root;
}

/* ---------------------------------------------------------------- tafsir */
export async function tafsir(params, ctx) {
  const Q = ctx.Q;
  let surah = parseInt(params[0], 10) || 0;
  let ayah = parseInt(params[1], 10) || 0;
  if (!surah) {
    const lr = Q.byKey.get(store.state.lastRead.v) || Q.byKey.get('1:1');
    surah = lr.s; ayah = lr.a;
  }
  surah = Math.max(1, Math.min(114, surah));
  ayah = Math.max(1, Math.min(Q.surah(surah).ayas, ayah || 1));
  const key = `${surah}:${ayah}`;
  const ay = Q.byKey.get(key);

  const root = h('div', {});
  const head = h('div', { class: 'row', style: 'gap:8px;margin-bottom:12px' });
  head.append(
    h('button', { class: 'chip', style: 'flex:1;justify-content:center', onclick: () => pickSurah(Q, n => { location.hash = `#/tafsir/${n}/1`; }) }, 'سورة ' + Q.surah(surah).name),
    h('button', { class: 'chip', style: 'flex:1;justify-content:center', onclick: () => pickAyah(Q, surah, n => { location.hash = `#/tafsir/${surah}/${n}`; }) }, 'الآية ' + ar(ayah)));
  root.append(head);

  root.append(ayahCard(ay, { Q, list: Q.pageAyahs(ay.p).map(a => a.v) }));

  const taf = h('div', { class: 'card', style: 'padding:14px;margin-top:10px' });
  const seg = h('div', { class: 'seg', style: 'margin-bottom:10px' });
  const out = h('div', { style: 'font-family:Amiri,serif;font-size:17px;line-height:2.05' });
  taf.append(seg, out);
  root.append(taf);

  let edition = 'muyassar';
  const load = async () => {
    out.replaceChildren(h('p', { class: 'loading' }, 'نجلب التفسير…'));
    try {
      const t = await getTafsir(edition, surah);
      const txt = t.a[ayah - 1];
      out.replaceChildren(txt ? h('p', {}, txt) : h('p', { class: 'muted' }, 'لا يوجد نص لهذه الآية في هذا التفسير.'));
    } catch (e) {
      out.replaceChildren(h('p', { class: 'muted' }, 'تعذّر تحميل التفسير. تحقّق من الاتصال.'));
    }
  };
  Object.entries(EDITIONS).forEach(([id, name], i) => {
    const b = h('button', {
      class: i === 0 ? 'on' : '', onclick: () => {
        edition = id;
        seg.querySelectorAll('button').forEach(x => x.classList.remove('on'));
        b.classList.add('on');
        load();
      }
    }, name);
    seg.append(b);
  });
  load();

  // note
  const ta = h('textarea', { class: 'field note-area', placeholder: 'اكتب ما فهمته من الآية…' });
  ta.value = store.note(key);
  const save = h('button', { class: 'btn sm', onclick: () => { store.setNote(key, ta.value); toast('حُفظت الملاحظة'); } }, 'احفظ الملاحظة');
  root.append(h('div', { class: 'card', style: 'padding:14px;margin-top:10px' },
    h('label', { class: 'lbl' }, 'دفتري'), ta, h('div', { class: 'row', style: 'margin-top:8px;justify-content:flex-end' }, save)));

  const nav = h('div', { class: 'page-nav' },
    h('button', {
      class: 'btn ghost', onclick: () => {
        const prev = ayah > 1 ? `${surah}:${ayah - 1}` : (surah > 1 ? `${surah - 1}:${Q.surah(surah - 1).ayas}` : null);
        if (prev) { const [s2, a2] = prev.split(':'); location.hash = `#/tafsir/${s2}/${a2}`; }
      }
    }, '› الآية السابقة'),
    h('button', { class: 'btn ghost', onclick: () => { location.hash = '#/mushaf/' + ay.p; } }, 'صفحة المصحف'),
    h('button', {
      class: 'btn ghost', onclick: () => {
        const next = ayah < Q.surah(surah).ayas ? `${surah}:${ayah + 1}` : (surah < 114 ? `${surah + 1}:1` : null);
        if (next) { const [s2, a2] = next.split(':'); location.hash = `#/tafsir/${s2}/${a2}`; }
      }
    }, 'التالية ‹'));
  root.append(nav);
  return root;
}

function pickSurah(Q, onPick) {
  const wrap = h('div', { class: 'list' });
  const sh = sheet('اختر سورة', wrap);
  Q.surahs.forEach(s => {
    wrap.append(h('button', {
      class: 'item', style: 'width:100%;text-align:right', onclick: () => { sh.close(); onPick(s.n); }
    }, h('div', { class: 'ic' }, ar(s.n)), h('div', { class: 'tx' }, h('b', {}, s.name), h('span', {}, `${ar(s.ayas)} آية · ${s.type}`)), h('span', { class: 'go' }, '›')));
  });
}

function pickAyah(Q, surah, onPick) {
  const n = Q.surah(surah).ayas;
  const g = h('div', { class: 'pick-grid' });
  for (let i = 1; i <= n; i++) g.append(h('button', { onclick: () => { sh.close(); onPick(i); } }, ar(i)));
  const sh = sheet(`آيات سورة ${Q.surah(surah).name}`, g);
}

/* ---------------------------------------------------------------- search */
export async function search(params, ctx) {
  const Q = ctx.Q;
  const root = h('div', {});
  const inp = h('input', { class: 'field', type: 'search', placeholder: 'اكتب كلمة أو جزء آية…', value: params.join('/') || '' });
  const out = h('div', { style: 'margin-top:14px' });
  root.append(inp, out);

  const run = () => {
    const q = inp.value.trim();
    if (q.length < 2) {
      out.replaceChildren(h('div', { class: 'empty' }, h('span', { class: 'big' }, 'ابحث في القرآن'), 'اكتب كلمتين على الأقل. البحث يتجاهل التشكيل.'));
      return;
    }
    const surahs = searchSurahs(q);
    const ayahs = searchAyahs(q, 40);
    const frag = h('div', {});
    if (surahs.length) {
      frag.append(h('div', { class: 'section-title' }, h('h2', {}, 'السور')));
      const list = h('div', { class: 'list' });
      surahs.slice(0, 6).forEach(s => list.append(h('a', { class: 'item', href: '#/mushaf/' + s.page },
        h('div', { class: 'ic' }, ar(s.n)), h('div', { class: 'tx' }, h('b', {}, s.name), h('span', {}, `${ar(s.ayas)} آية`)), h('span', { class: 'go' }, '›'))));
      frag.append(list);
    }
    frag.append(h('div', { class: 'section-title' }, h('h2', {}, `الآيات (${ar(ayahs.length)})`)));
    if (!ayahs.length) frag.append(h('div', { class: 'empty' }, 'لا نتائج. جرّب كلمة أخرى بدون تشكيل.'));
    ayahs.forEach(a => {
      const card = h('button', { class: 'item', style: 'width:100%;text-align:right;align-items:flex-start', onclick: () => { location.hash = '#/mushaf/' + a.p; } },
        h('div', { class: 'tx' },
          h('b', {}, `سورة ${Q.surah(a.s).name} · ${ar(a.a)}`),
          h('span', { style: 'font-family:"Amiri Quran",serif;font-size:17px;line-height:1.95;color:var(--ink)' }, a.t)),
        h('span', { class: 'go' }, '›'));
      frag.append(card);
    });
    out.replaceChildren(frag);
  };
  let t = null;
  inp.addEventListener('input', () => { clearTimeout(t); t = setTimeout(run, 220); });
  setTimeout(run, 30);
  return root;
}

/* ---------------------------------------------------------------- library */
export async function library(params, ctx) {
  const Q = ctx.Q;
  const s = store.state;
  const root = h('div', {});
  const tabs = h('div', { class: 'seg', style: 'margin-bottom:14px' });
  const pane = h('div', {});
  root.append(tabs, pane);

  const views = {
    marks: () => {
      if (!s.bookmarks.length) return h('div', { class: 'empty' }, h('span', { class: 'big' }, 'لا علامات بعد'), 'اضغط علامة من أدوات أي آية لتحفظها هنا.');
      const list = h('div', { class: 'list' });
      s.bookmarks.forEach(b => {
        const ay = Q.byKey.get(b.v);
        if (!ay) return;
        list.append(h('div', { class: 'item' },
          h('button', { class: 'tx', style: 'text-align:right', onclick: () => { location.hash = '#/mushaf/' + ay.p; } },
            h('b', {}, `سورة ${Q.surah(ay.s).name} · ${ar(ay.a)}`),
            h('span', { style: 'font-family:"Amiri Quran",serif;font-size:15px' }, ay.t.slice(0, 46) + '…')),
          h('button', { class: 'icon-btn sm', 'aria-label': 'حذف', onclick: () => { store.toggleBookmark(b.v, b.page); location.reload(); } }, '✕')));
      });
      return list;
    },
    notes: () => {
      const keys = Object.keys(s.notes);
      if (!keys.length) return h('div', { class: 'empty' }, h('span', { class: 'big' }, 'لا ملاحظات بعد'), 'اكتب ملاحظتك من صفحة التفسير أو من أدوات الآية.');
      const list = h('div', { class: 'list' });
      keys.forEach(k => {
        const ay = Q.byKey.get(k);
        list.append(h('button', { class: 'item', style: 'width:100%;text-align:right;align-items:flex-start', onclick: () => { location.hash = `#/tafsir/${ay.s}/${ay.a}`; } },
          h('div', { class: 'tx' },
            h('b', {}, `سورة ${Q.surah(ay.s).name} · ${ar(ay.a)}`),
            h('span', { style: 'font-family:Cairo,sans-serif;font-size:13px;color:var(--ink-2)' }, s.notes[k].slice(0, 90))),
          h('span', { class: 'go' }, '›')));
      });
      return list;
    },
    last: () => {
      const lr = s.lastRead;
      const ay = Q.byKey.get(lr.v);
      return h('div', { class: 'list' },
        h('a', { class: 'item', href: '#/mushaf/' + lr.page },
          h('div', { class: 'ic' }, ar(lr.page)),
          h('div', { class: 'tx' }, h('b', {}, 'آخر صفحة وقفت عندها'), h('span', {}, ay ? `سورة ${Q.surah(ay.s).name} · الآية ${ar(ay.a)}` : '')),
          h('span', { class: 'go' }, '›')),
        h('div', { class: 'card', style: 'padding:12px;margin-top:6px' },
          h('div', { class: 'kv' }, h('span', {}, 'مقاطع في جدول المراجعة'), h('b', {}, ar(s.reviews.length))),
          h('div', { class: 'kv' }, h('span', {}, 'مستحقة اليوم'), h('b', {}, ar(store.dueReviews().length))),
          h('div', { class: 'kv' }, h('span', {}, 'خطة الورد'), h('b', {}, s.wird.start ? `${ar(s.wird.days)} يومًا` : 'لم تبدأ'))));
    },
  };

  [['marks', 'العلامات'], ['notes', 'الملاحظات'], ['last', 'تقدّمي']].forEach(([k, label], i) => {
    const b = h('button', { class: i === 0 ? 'on' : '', onclick: () => { tabs.querySelectorAll('button').forEach(x => x.classList.remove('on')); b.classList.add('on'); pane.replaceChildren(views[k]()); } }, label);
    tabs.append(b);
  });
  pane.append(views.marks());
  return root;
}
