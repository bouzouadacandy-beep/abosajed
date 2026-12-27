// Tajweed, dictionary (معجم) and daily wird views.
import { h, ar, toast, sheet, chooser, confirmSheet, svgIcon } from '../ui.js';
import { store, todayISO, addDays, daysBetween, streak } from '../store.js';
import { playAyah } from '../audio.js';
import { getMojam, getWordRoots, wordOccurrences, searchAyahs, norm } from '../data.js';
import { LESSONS, TJ_CLASSES, locate } from '../lessons.js';

/* ================================================================ Tajweed */
export async function tajweed(params, ctx) {
  const Q = ctx.Q;
  const root = h('div', {});

  root.append(h('div', { class: 'card', style: 'padding:14px;margin-bottom:14px' },
    h('p', { class: 'small' }, 'التجويد يُتعلَّم بالسماع أولًا. اقرأ الدرس، ثم اسمع المثال من القارئ، ثم جرّب أن تقرأ مثله.'),
    h('div', { class: 'row', style: 'gap:8px;margin-top:10px' },
      h('a', { class: 'btn sm', href: '#/mushaf/' + (store.state.lastRead.page || 1) }, '🎨 صفحة ملوّنة'),
      h('button', {
        class: 'btn sm ghost', onclick: () => {
          store.set(s => { s.settings.tajweed = !s.settings.tajweed; });
          toast(store.s.tajweed ? 'ألوان التجويد مفعّلة' : 'متوقفة');
          location.hash = '#/mushaf/' + (store.state.lastRead.page || 1);
        }
      }, store.s.tajweed ? 'أوقف الألوان' : 'فعّل الألوان'))));

  // legend
  const legend = h('div', { class: 'legend' });
  const sample = [
    ['madda_normal', '#2f7bb5'], ['madda_permissible', '#1f9d8b'], ['madda_necessary', '#b5432f'],
    ['ghunnah', '#8a5fbf'], ['idgham_ghunnah', '#1d7a5d'], ['qalaqah', '#a9803a'], ['iqlab', '#c2622f'],
  ];
  sample.forEach(([cls, color]) => legend.append(h('span', {}, h('i', { style: 'background:' + color }), TJ_CLASSES[cls] || cls)));
  root.append(h('div', { class: 'card', style: 'padding:12px;margin-bottom:14px' },
    h('div', { class: 'row between' }, h('b', { style: 'font-size:13px' }, 'دليل الألوان'), h('span', { class: 'small muted' }, 'في وضع التلوين')), legend));

  root.append(h('div', { class: 'section-title' }, h('h2', {}, 'الدروس')));
  LESSONS.forEach((lesson, i) => {
    const d = h('details', { class: 'fold', open: i === 0 });
    d.append(h('summary', {}, `${ar(i + 1)}. ${lesson.title}`));
    const body = h('div', { class: 'body' });
    body.append(h('p', {}, lesson.intro));
    lesson.rules.forEach(r => {
      body.append(h('div', { style: 'margin:12px 0' },
        h('b', { style: 'color:var(--green)' }, r.name),
        h('p', { style: 'margin:4px 0 0' }, r.text)));
      const ex = locate(Q, r.find);
      if (ex) {
        const el = h('div', { class: 'lesson-ayah' });
        ex.ay.words.forEach((w, wi) => {
          const inRange = wi >= ex.from && wi <= ex.to;
          el.append(h('span', { style: inRange ? 'color:var(--gold);font-weight:700' : '' }, w), ' ');
        });
        el.append(h('button', {
          class: 'chip', style: 'margin-top:6px;font-family:Cairo,sans-serif;font-size:11px',
          onclick: () => playAyah(ex.ay.v, { list: [ex.ay.v] })
        }, `▶ سورة ${Q.surah(ex.ay.s).name} · ${ar(ex.ay.a)}`));
        body.append(el);
      }
    });
    if (lesson.tip) body.append(h('p', { class: 'small muted', style: 'margin-top:10px' }, '💡 ' + lesson.tip));
    d.append(body);
    root.append(d);
  });

  root.append(h('p', { class: 'small muted center', style: 'margin-top:14px' },
    'الأحكام مختصرة للتعليم، والأصل أن تقرأ على شيخ مجاز.'));
  return root;
}

/* ================================================================ Mojam */
export async function mojam(params, ctx) {
  const Q = ctx.Q;
  const root = h('div', {});
  const [mojam, wroots] = await Promise.all([getMojam(), getWordRoots()]);
  const rootMap = new Map(mojam.roots.map(([r, ws]) => [r, ws]));

  const inp = h('input', { class: 'field', type: 'search', placeholder: 'اكتب كلمة من القرآن، أو جذرًا مثل: صبر، رحم، علم', value: params[0] || '' });
  const out = h('div', { style: 'margin-top:14px' });
  root.append(h('div', { class: 'section-title' }, h('h2', {}, 'معجم القرآن')), inp, out);

  const showRoot = r => {
    const ws = rootMap.get(r) || [];
    const verses = [];
    const seen = new Set();
    ws.forEach(k => {
      const [s, a] = k.split(':');
      const v = `${s}:${a}`;
      if (seen.has(v)) return;
      seen.add(v);
      const ay = Q.byKey.get(v);
      if (ay) verses.push(ay);
    });
    const frag = h('div', {},
      h('div', { class: 'card', style: 'padding:14px;margin-bottom:10px' },
        h('div', { class: 'row between' },
          h('div', {}, h('div', { class: 'small muted' }, 'جذر الكلمة'), h('b', { style: 'font-family:Amiri,serif;font-size:24px' }, r)),
          h('div', { class: 'center' }, h('div', { class: 'small muted' }, 'مواضع'), h('b', { style: 'font-size:20px;color:var(--green)' }, ar(verses.length))))),
      h('div', { class: 'section-title' }, h('h2', {}, 'الآيات')));
    const list = h('div', { class: 'list' });
    verses.slice(0, 40).forEach(a => list.append(h('button', {
      class: 'item', style: 'width:100%;text-align:right;align-items:flex-start',
      onclick: () => { location.hash = '#/mushaf/' + a.p; }
    },
      h('div', { class: 'tx' },
        h('b', {}, `سورة ${Q.surah(a.s).name} · ${ar(a.a)}`),
        h('span', { style: 'font-family:"Amiri Quran",serif;font-size:16px;line-height:1.9;color:var(--ink)' }, a.t)),
      h('span', { class: 'go' }, '›'))));
    if (verses.length > 40) list.append(h('div', { class: 'small muted center' }, `و${ar(verses.length - 40)} موضعًا آخر`));
    frag.append(list);
    out.replaceChildren(frag);
  };

  const run = () => {
    const q = inp.value.trim();
    if (!q) { showRoots(); return; }
    // 1) exact root
    if (rootMap.has(q)) return showRoot(q);
    // 2) word → root
    const words = Q.ayahs.flatMap(a => a.words).filter(w => norm(w) === norm(q)).slice(0, 1);
    if (words.length) {
      const found = Object.entries(wroots).find(([k]) => {
        const [s, a, w] = k.split(':');
        const ay = Q.byKey.get(`${s}:${a}`);
        return ay && norm(ay.words[+w - 1] || '') === norm(q);
      });
      if (found) return showRoot(found[1]);
    }
    // 3) search ayahs containing it
    const res = searchAyahs(q, 20);
    if (res.length) {
      out.replaceChildren(h('div', {},
        h('p', { class: 'small muted' }, `«${q}» وردت في ${ar(res.length)} آية`),
        ...res.map(a => h('button', {
          class: 'item', style: 'width:100%;text-align:right;align-items:flex-start',
          onclick: () => { location.hash = '#/mushaf/' + a.p; }
        }, h('div', { class: 'tx' }, h('b', {}, `سورة ${Q.surah(a.s).name} · ${ar(a.a)}`),
          h('span', { style: 'font-family:"Amiri Quran",serif;font-size:16px;line-height:1.9;color:var(--ink)' }, a.t))))));
      return;
    }
    out.replaceChildren(h('div', { class: 'empty' }, h('span', { class: 'big' }, 'لا نتيجة'), 'جرّب جذرًا ثلاثيًا مثل: كتب، صبر، رحم.'));
  };

  function showRoots() {
    const chips = h('div', { class: 'wrap' });
    mojam.roots.slice(0, 24).forEach(([r, ws]) => {
      chips.append(h('button', { class: 'chip', onclick: () => { inp.value = r; showRoot(r); } }, `${r} (${ar(ws.length)})`));
    });
    out.replaceChildren(h('div', {},
      h('p', { class: 'small muted' }, 'أكثر الجذور ورودًا:'),
      chips,
      h('p', { class: 'small muted', style: 'margin-top:14px' }, 'جذر الكلمة هو حروفها الأساسية؛ ومنه تتفرع كلماتها. اختر جذرًا لترى مواضعه.')));
  }

  let t;
  inp.addEventListener('input', () => { clearTimeout(t); t = setTimeout(run, 250); });
  if (params[0]) run(); else showRoots();
  return root;
}

/* ================================================================ Wird */
export async function wird(params, ctx) {
  const Q = ctx.Q;
  const s = store.state;
  const root = h('div', {});
  const total = 604;

  if (!s.wird.start) {
    let days = 30;
    const seg = h('div', { class: 'seg', style: 'margin:10px 0 16px' });
    [[30, '٣٠ يومًا'], [60, '٦٠ يومًا'], [90, '٩٠ يومًا'], [180, '١٨٠ يومًا']].forEach(([d, label], i) => {
      const b = h('button', { class: i === 0 ? 'on' : '', onclick: () => { days = d; seg.querySelectorAll('button').forEach(x => x.classList.remove('on')); b.classList.add('on'); calc(); } }, label);
      seg.append(b);
    });
    const info = h('div', { class: 'card', style: 'padding:14px' });
    const calc = () => {
      const per = Math.ceil(total / days);
      info.replaceChildren(
        h('div', { class: 'kv' }, h('span', {}, 'الصفحات في اليوم'), h('b', {}, ar(per))),
        h('div', { class: 'kv' }, h('span', {}, 'الجزء في اليوم'), h('b', {}, per >= 20 ? ar(Math.round(per / 20)) + ' جزء' : `${ar(Math.round(per / 20 * 100) / 100)} جزء`)),
        h('div', { class: 'kv' }, h('span', {}, 'ختمة كاملة'), h('b', {}, `${ar(days)} يومًا`)));
    };
    calc();
    root.append(
      h('div', { class: 'section-title' }, h('h2', {}, 'الوِرد اليومي')),
      h('p', { class: 'small muted' }, 'اختر مدة الختمة، ونقسم لك المصحف على الأيام. كل يوم يظهر لك نطاقك، وتعلّمه عند إتمامه.'),
      seg, info,
      h('button', {
        class: 'btn block', style: 'margin-top:14px', onclick: () => {
          store.set(st => { st.wird.start = todayISO(); st.wird.days = days; st.wird.done = {}; });
          location.reload();
        }
      }, 'ابدأ من اليوم'));
    return root;
  }

  const w = store.wirdRange(total);
  const doneToday = s.wird.done[w.day] === todayISO();
  const doneCount = Object.keys(s.wird.done).length;
  const pct = Math.round(doneCount / s.wird.days * 100);

  root.append(h('div', { class: 'section-title' }, h('h2', {}, 'الوِرد اليومي'),
    h('span', { class: 'small muted' }, `يوم ${ar(w.day + 1)} من ${ar(s.wird.days)}`)));

  if (w.done) {
    root.append(h('div', { class: 'card center', style: 'padding:22px' },
      h('div', { style: 'font-family:Amiri,serif;font-size:26px;color:var(--green)' }, 'أتممت الختمة'),
      h('p', { class: 'muted' }, 'تقبّل الله. يمكنك بدء ختمة جديدة.'),
      h('button', {
        class: 'btn', onclick: async () => {
          if (await confirmSheet('ختمة جديدة', 'سنبدأ خطة جديدة من اليوم. سجلّ الختمة السابقة يبقى في تقدّمك.', 'ابدأ')) {
            store.set(st => { st.wird.start = todayISO(); st.wird.done = {}; });
            location.reload();
          }
        }
      }, 'ختمة جديدة')));
    return root;
  }

  root.append(h('div', { class: 'card', style: 'padding:16px;margin-bottom:12px' },
    h('div', { class: 'row between' },
      h('div', {},
        h('div', { class: 'small muted' }, 'ورد اليوم'),
        h('b', { style: 'font-family:Amiri,serif;font-size:24px' }, `صفحات ${ar(w.from)} – ${ar(w.to)}`)),
      h('div', { class: 'center' },
        h('div', { class: 'small muted' }, 'التقدّم'),
        h('b', { style: 'font-size:18px;color:var(--green)' }, ar(pct) + '%'))),
    h('div', { class: 'meter', style: 'margin:12px 0' }, h('i', { style: 'width:' + pct + '%' })),
    h('div', { class: 'row', style: 'gap:8px' },
      h('a', { class: 'btn block', href: '#/mushaf/' + w.from }, doneToday ? 'راجع الورد' : 'اقرأ الآن'),
      h('button', {
        class: 'btn ghost block', onclick: () => {
          store.markWird(w.day);
          toast('سُجّل ورد اليوم. تقبّل الله.');
          location.reload();
        }
      }, doneToday ? 'مُسجّل ✓' : 'أتممته'))));

  // history grid
  const grid = h('div', { style: 'display:grid;grid-template-columns:repeat(10,1fr);gap:5px;margin-top:6px' });
  const start = s.wird.start;
  for (let i = 0; i < Math.min(s.wird.days, 90); i++) {
    const iso = addDays(start, i);
    const done = !!s.wird.done[i];
    const today = iso === todayISO();
    grid.append(h('div', {
      title: iso, style: `aspect-ratio:1;border-radius:5px;background:${done ? 'var(--green)' : 'var(--paper-3)'};${today ? 'outline:2px solid var(--gold)' : ''}`
    }));
  }
  root.append(h('div', { class: 'section-title' }, h('h2', {}, 'سجلّ الورد')), grid,
    h('div', { class: 'small muted', style: 'margin-top:8px' }, `${ar(doneCount)} يومًا مكتملًا · ${ar(Math.round(doneCount / s.wird.days * 100))}% من الختمة`));

  root.append(h('div', { class: 'row', style: 'gap:8px;margin-top:16px' },
    h('button', {
      class: 'btn ghost block', onclick: async () => {
        if (await confirmSheet('تعديل الخطة', 'سنعيد ضبط خطة الورد من اليوم بنفس المدة.', 'تعديل')) {
          store.set(st => { st.wird.start = todayISO(); });
          location.reload();
        }
      }
    }, 'أعد ضبط الخطة'),
    h('button', {
      class: 'btn ghost block', onclick: async () => {
        if (await confirmSheet('إيقاف الورد', 'سيُحذف سجلّ الخطة الحالية.', 'إيقاف', true)) {
          store.set(st => { st.wird = { days: 30, start: null, done: {}, plan: 'pages' }; });
          location.reload();
        }
      }
    }, 'إيقاف')));
  return root;
}
