// Memorisation (حفظ), similar verses (متشابهات) and quizzes.
import { h, ar, toast, sheet, chooser, confirmSheet, svgIcon } from '../ui.js';
import { store, todayISO, addDays } from '../store.js';
import { player, playAyah } from '../audio.js';
import { ayahCard, openAyahSheet, getSimilarSafe, diffWords } from '../mushaf.js';
import { searchAyahs, wordOccurrences } from '../data.js';

/* ---------------------------------------------------------------- helpers */
function hash(s) {
  let x = 5381;
  for (let i = 0; i < s.length; i++) x = ((x << 5) + x + s.charCodeAt(i)) | 0;
  return Math.abs(x);
}
const rnd = n => Math.floor(Math.random() * n);
const pickOne = a => a[rnd(a.length)];

/* ================================================================ Hifz */
export async function hifz(params, ctx) {
  const Q = ctx.Q;
  if (params.length >= 3 && +params[0]) return session(Q, +params[0], +params[1], +params[2]);
  return hub(Q);
}

function hub(Q) {
  const s = store.state;
  const root = h('div', {});
  const due = store.dueReviews();

  root.append(h('div', { class: 'section-title' }, h('h2', {}, 'الحفظ'),
    h('span', { class: 'small muted' }, `${ar(s.reviews.length)} مقطعًا في المراجعة`)));

  if (due.length) {
    root.append(h('div', { class: 'card', style: 'padding:12px;margin-bottom:14px;border-color:var(--gold-soft)' },
      h('div', { class: 'row between', style: 'margin-bottom:8px' },
        h('b', {}, `مراجعة اليوم (${ar(due.length)})`),
        h('span', { class: 'small muted' }, 'ثبّت ما حفظت')),
      ...due.slice(0, 4).map(r => {
        const [s1, a1] = r.v1.split(':');
        return h('div', { class: 'row between', style: 'padding:7px 0;border-top:1px solid var(--line-2)' },
          h('a', { href: `#/hifz/${s1}/${a1}/${r.v2.split(':')[1]}`, style: 'flex:1' },
            h('b', { style: 'font-size:13px' }, `${Q.surah(+s1).name} · ${ar(a1)}–${ar(r.v2.split(':')[1])}`),
            h('div', { class: 'small muted' }, `المراجعة ${ar(r.box + 1)} · مستحقة اليوم`)),
          h('button', {
            class: 'btn sm gold', onclick: () => {
              store.gradeReview(r.id, true);
              toast('أُجّل إلى ' + store.state.reviews.find(x => x.id === r.id).due);
              location.reload();
            }
          }, 'راجعتها'));
      })));
  }

  // new range
  const surahSel = h('select', { class: 'field' });
  Q.surahs.forEach(su => surahSel.append(h('option', { value: su.n }, `${su.n}. ${su.name}`)));
  surahSel.value = store.state.lastRead.v.split(':')[0] || 1;
  const fromI = h('input', { class: 'field', type: 'number', min: 1, value: 1, style: 'text-align:center' });
  const toI = h('input', { class: 'field', type: 'number', min: 1, value: 3, style: 'text-align:center' });
  const syncMax = () => {
    const n = Q.surah(+surahSel.value).ayas;
    fromI.max = n; toI.max = n;
    if (+fromI.value > n) fromI.value = 1;
    if (+toI.value > n) toI.value = Math.min(n, 3);
  };
  surahSel.onchange = syncMax;
  syncMax();

  root.append(h('div', { class: 'card', style: 'padding:14px;margin-bottom:14px' },
    h('label', { class: 'lbl' }, 'مقطع جديد'),
    surahSel,
    h('div', { class: 'two', style: 'margin-top:8px' },
      h('div', {}, h('label', { class: 'lbl' }, 'من الآية'), fromI),
      h('div', {}, h('label', { class: 'lbl' }, 'إلى الآية'), toI)),
    h('button', {
      class: 'btn block', style: 'margin-top:12px', onclick: () => {
        const sN = +surahSel.value;
        const n = Q.surah(sN).ayas;
        const a = Math.max(1, Math.min(n, +fromI.value || 1));
        const b = Math.max(a, Math.min(n, +toI.value || a));
        location.hash = `#/hifz/${sN}/${a}/${b}`;
      }
    }, 'ابدأ الحفظ')));

  root.append(h('div', { class: 'section-title' }, h('h2', {}, 'مقاطعي')),
    h('div', { class: 'small muted', style: 'margin:-4px 2px 10px' }, 'ثلاث مراحل: استمع وكرّر، ثم أخفِ الكلمات، ثم سمّع.'));

  if (!s.reviews.length) {
    root.append(h('div', { class: 'empty' }, h('span', { class: 'big' }, 'لا مقاطع بعد'), 'ابدأ بمقطع قصير: ثلاث آيات بداية جيدة.'));
  } else {
    const list = h('div', { class: 'list' });
    s.reviews.forEach(r => {
      const [s1, a1] = r.v1.split(':');
      const [s2, a2] = r.v2.split(':');
      list.append(h('a', { class: 'item', href: `#/hifz/${s1}/${a1}/${a2}` },
        h('div', { class: 'ic' }, ar(r.box + 1)),
        h('div', { class: 'tx' },
          h('b', {}, `${Q.surah(+s1).name} · ${ar(a1)}–${ar(a2)}`),
          h('span', {}, `المراجعة القادمة: ${r.due || 'اليوم'}`)),
        h('span', { class: 'go' }, '›')));
    });
    root.append(list);
  }
  return root;
}

function session(Q, surahN, a1, a2) {
  const sN = Math.max(1, Math.min(114, surahN));
  const su = Q.surah(sN);
  const from = Math.max(1, Math.min(su.ayas, a1));
  const to = Math.max(from, Math.min(su.ayas, a2));
  const ayahs = [];
  for (let i = from; i <= to; i++) ayahs.push(Q.byKey.get(`${sN}:${i}`));
  const list = ayahs.map(a => a.v);

  let stage = 1;
  let ratio = 0;           // hide ratio for stage 2
  let allHidden = false;   // stage 3
  let revealed = new Set();
  let compare = false;

  const root = h('div', {});
  const head = h('div', { class: 'row between', style: 'margin-bottom:10px' },
    h('a', { href: '#/hifz', class: 'icon-btn', 'aria-label': 'رجوع' }, '›'),
    h('div', { style: 'flex:1;text-align:center' },
      h('b', { style: 'font-size:14px' }, `سورة ${su.name}`),
      h('div', { class: 'small muted' }, `الآيات ${ar(from)}–${ar(to)} · ${ar(ayahs.length)} آية`)),
    h('a', { class: 'icon-btn', href: '#/mushaf/' + ayahs[0].p, 'aria-label': 'صفحة المصحف' }, '📄'));
  root.append(head);

  const steps = h('div', { class: 'stage-steps' });
  const stepNames = ['استمع وكرّر', 'أخفِ الكلمات', 'سمّع'];
  stepNames.forEach((n, i) => steps.append(h('div', { dataset: { i: String(i + 1) }, onclick: () => setStage(i + 1) }, n)));
  root.append(steps);

  const pane = h('div', {});
  root.append(pane);

  function setStage(n) {
    stage = n;
    steps.querySelectorAll('div').forEach(d => {
      d.classList.toggle('on', +d.dataset.i === n);
      d.classList.toggle('done', +d.dataset.i < n);
    });
    render();
  }

  function isHidden(key) {
    if (stage === 1) return false;
    if (stage === 3) return !compare;
    return hash(key) % 100 < ratio;
  }

  function render() {
    const box = h('div', {});

    if (stage === 1) {
      box.append(h('div', { class: 'card', style: 'padding:12px;margin-bottom:12px' },
        h('div', { class: 'small muted', style: 'margin-bottom:8px' }, 'استمع لكل آية ثلاث مرات ثم انتقل للتالية. التشغيل يتابع تلقائيًا.'),
        h('div', { class: 'row', style: 'gap:8px' },
          h('button', {
            class: 'btn block', onclick: () => {
              player.setRepeat(3);
              player.setQueue(ayahs.map(a => ({ v: a.v, label: `${su.name} · ${ar(a.a)}` })), 0);
              player.play();
            }
          }, '▶ استمع للكل ×٣'),
          h('button', {
            class: 'btn ghost', onclick: () => {
              player.setQueue(ayahs.map(a => ({ v: a.v, label: `${su.name} · ${ar(a.a)}` })), 0);
              player.play();
            }
          }, '▶ مرة'))));
    }

    if (stage === 2) {
      const out = h('span', { class: 'small muted' }, ar(ratio) + '%');
      const sl = h('input', {
        type: 'range', min: 0, max: 100, step: 10, value: ratio, class: 'hide-slider',
        oninput: e => { ratio = +e.target.value; out.textContent = ar(ratio) + '%'; paint(); }
      });
      box.append(h('div', { class: 'card', style: 'padding:12px;margin-bottom:12px' },
        h('div', { class: 'row between' }, h('label', { class: 'lbl' }, 'نسبة الكلمات المخفية'), out), sl,
        h('div', { class: 'row', style: 'gap:8px;margin-top:10px' },
          h('button', { class: 'btn sm ghost', onclick: () => { ratio = 30; sl.value = 30; out.textContent = '٣٠%'; paint(); } }, '٣٠٪'),
          h('button', { class: 'btn sm ghost', onclick: () => { ratio = 60; sl.value = 60; out.textContent = '٦٠%'; paint(); } }, '٦٠٪'),
          h('button', { class: 'btn sm ghost', onclick: () => { ratio = 100; sl.value = 100; out.textContent = '١٠٠%'; paint(); } }, 'الكل'),
          h('button', { class: 'btn sm ghost', onclick: () => { revealed.clear(); paint(); } }, 'أعد الإخفاء'))));
    }

    if (stage === 3) {
      box.append(h('div', { class: 'card', style: 'padding:12px;margin-bottom:12px' },
        h('p', { class: 'small muted', style: 'margin-bottom:10px' }, 'اقرأ المقطع من حفظك بصوت مسموع، ثم أظهر النص للمقارنة وقيّم نفسك بصدق.'),
        h('div', { class: 'row', style: 'gap:8px' },
          h('button', { class: 'btn ghost block', onclick: () => { compare = !compare; render(); } }, compare ? 'أخفِ النص' : 'أظهر النص للمقارنة'),
          h('button', { class: 'btn ghost block', onclick: () => { player.setQueue(ayahs.map(a => ({ v: a.v, label: `${su.name} · ${ar(a.a)}` })), 0); player.play(); } }, '▶ استمع' )),
        h('div', { class: 'grade-row' },
          h('button', {
            class: 'btn', onclick: () => grade(true)
          }, 'أتقنتها', h('small', {}, 'أعدها بعد يوم')),
          h('button', {
            class: 'btn ghost', onclick: () => grade(false)
          }, 'تحتاج مراجعة', h('small', {}, 'أعدها اليوم')))));
    }

    ayahs.forEach(ay => {
      const card = h('div', { class: 'ayah-card' },
        h('div', { class: 'ref' }, h('b', {}, `الآية ${ar(ay.a)}`), h('span', { class: 'small muted' }, `صفحة ${ar(ay.p)}`)));
      const txt = h('div', { class: 'ayah-text' });
      ay.words.forEach((w, i) => {
        const key = ay.v + ':' + (i + 1);
        const sp = h('span', { class: 'w', dataset: { key }, style: 'display:inline-block;margin:0 1px;padding:0 2px;border-radius:5px' }, w);
        if (isHidden(key) && !revealed.has(key)) sp.classList.add('hid');
        if (stage >= 2) {
          sp.style.cursor = 'pointer';
          sp.onclick = () => { revealed.add(key); sp.classList.remove('hid'); };
        }
        txt.append(sp, ' ');
      });
      card.append(txt);
      box.append(card);
    });

    pane.replaceChildren(box);
  }

  function paint() {
    pane.querySelectorAll('.w').forEach(sp => {
      const k = sp.dataset.key;
      sp.classList.toggle('hid', isHidden(k) && !revealed.has(k));
    });
  }

  function grade(ok) {
    const item = store.addReview({
      v1: `${sN}:${from}`, v2: `${sN}:${to}`,
      label: `${su.name} ${from}-${to}`,
    });
    store.gradeReview(item.id, ok);
    const due = store.state.reviews.find(r => r.id === item.id).due;
    toast(ok ? `ما شاء الله — المراجعة القادمة ${due}` : 'أعدها اليوم ثم قيّمها من جديد');
    setTimeout(() => { location.hash = '#/hifz'; }, 900);
  }

  setStage(1);
  return root;
}

/* ================================================================ Mutashabihat */
export async function mutashabihat(params, ctx) {
  const Q = ctx.Q;
  let surah = +params[0] || 0, ayah = +params[1] || 0;
  if (!surah) {
    const lr = Q.byKey.get(store.state.lastRead.v) || Q.byKey.get('1:1');
    surah = lr.s; ayah = lr.a;
  }
  surah = Math.max(1, Math.min(114, surah));
  ayah = Math.max(1, Math.min(Q.surah(surah).ayas, ayah || 1));
  const cur = Q.byKey.get(`${surah}:${ayah}`);
  const other = params[2] ? Q.byKey.get(params[2]) : null;
  const sim = await getSimilarSafe();

  const root = h('div', {});
  const head = h('div', { class: 'row', style: 'gap:8px;margin-bottom:12px' },
    h('button', { class: 'chip', style: 'flex:1;justify-content:center', onclick: () => pickSurah(Q, n => { location.hash = `#/mutashabihat/${n}/1`; }) }, 'سورة ' + Q.surah(surah).name),
    h('button', { class: 'chip', style: 'flex:1;justify-content:center', onclick: () => pickAyah(Q, surah, n => { location.hash = `#/mutashabihat/${surah}/${n}`; }) }, 'الآية ' + ar(ayah)));
  root.append(head);

  root.append(ayahCard(cur, { Q, actions: false, textClass: 'lg' }));

  const matches = (sim[cur.v] || []).map(([k, r]) => [Q.byKey.get(k), r]).filter(x => x[0]);

  if (other) {
    root.append(comparePanel(cur, other, Q));
  }

  root.append(h('div', { class: 'section-title' }, h('h2', {}, `آيات تشبهها (${ar(matches.length)})`)));
  if (!matches.length) {
    root.append(h('div', { class: 'empty' }, h('span', { class: 'big' }, 'لا متشابه قريب'), 'جرّب البحث عن لفظ متكرر بالأسفل.'));
  } else {
    const list = h('div', { class: 'list' });
    matches.forEach(([a, r]) => {
      list.append(h('button', {
        class: 'item', style: 'width:100%;text-align:right;align-items:flex-start', onclick: () => {
          location.hash = `#/mutashabihat/${surah}/${ayah}/${a.v}`;
        }
      },
        h('div', { class: 'tx' },
          h('b', {}, `سورة ${Q.surah(a.s).name} · ${ar(a.a)}`),
          h('span', { style: 'font-family:"Amiri Quran",serif;font-size:16px;line-height:1.9;color:var(--ink)' }, a.t)),
        h('span', { class: 'small muted', style: 'white-space:nowrap' }, ar(Math.round(r * 100)) + '%')));
    });
    root.append(list);
  }

  // phrase search
  const inp = h('input', { class: 'field', type: 'search', placeholder: 'ابحث عن لفظ تكرر في القرآن…' });
  const out = h('div', { style: 'margin-top:10px' });
  const run = () => {
    const q = inp.value.trim();
    if (q.length < 3) { out.replaceChildren(); return; }
    const res = searchAyahs(q, 30);
    out.replaceChildren(h('div', { class: 'small muted', style: 'margin-bottom:8px' }, `وردت في ${ar(res.length)} موضعًا`),
      ...res.slice(0, 12).map(a => h('button', {
        class: 'item', style: 'width:100%;text-align:right;align-items:flex-start', onclick: () => { location.hash = `#/mushaf/${a.p}`; }
      },
        h('div', { class: 'tx' }, h('b', {}, `سورة ${Q.surah(a.s).name} · ${ar(a.a)}`),
          h('span', { style: 'font-family:"Amiri Quran",serif;font-size:16px;line-height:1.9;color:var(--ink)' }, a.t)))));
  };
  let t;
  inp.addEventListener('input', () => { clearTimeout(t); t = setTimeout(run, 250); });
  root.append(h('div', { class: 'section-title' }, h('h2', {}, 'بحث عن لفظ')), inp, out);
  return root;
}

function comparePanel(a, b, Q) {
  const { sameA, sameB } = diffWords(a, b);
  const line = (ay, same) => {
    const el = h('div', { class: 'ayah-text' });
    ay.words.forEach((w, i) => {
      const sp = h('span', { class: same.has(i) ? 'w sim' : 'w diff', style: 'display:inline-block;margin:0 1px;padding:0 2px;border-radius:4px' }, w);
      el.append(sp, ' ');
    });
    return el;
  };
  return h('div', { class: 'card', style: 'padding:12px;margin-top:10px' },
    h('div', { class: 'row between', style: 'margin-bottom:8px' },
      h('b', { style: 'font-size:13px' }, 'المقارنة كلمة بكلمة'),
      h('span', { class: 'small muted' }, 'الأصفر = موضع الفرق')),
    h('div', { class: 'compare' },
      h('div', { class: 'side' }, h('div', { class: 'h' }, `سورة ${Q.surah(a.s).name} · ${ar(a.a)}`), line(a, sameA)),
      h('div', { class: 'side' }, h('div', { class: 'h' }, `سورة ${Q.surah(b.s).name} · ${ar(b.a)}`), line(b, sameB))));
}

function pickSurah(Q, onPick) {
  const wrap = h('div', { class: 'list' });
  const sh = sheet('اختر سورة', wrap);
  Q.surahs.forEach(s => wrap.append(h('button', {
    class: 'item', style: 'width:100%;text-align:right', onclick: () => { sh.close(); onPick(s.n); }
  }, h('div', { class: 'ic' }, ar(s.n)), h('div', { class: 'tx' }, h('b', {}, s.name), h('span', {}, `${ar(s.ayas)} آية`)), h('span', { class: 'go' }, '›'))));
}
function pickAyah(Q, surah, onPick) {
  const g = h('div', { class: 'pick-grid' });
  for (let i = 1; i <= Q.surah(surah).ayas; i++) g.append(h('button', { onclick: () => { sh.close(); onPick(i); } }, ar(i)));
  const sh = sheet(`آيات سورة ${Q.surah(surah).name}`, g);
}

/* ================================================================ Quiz */
export async function quiz(params, ctx) {
  const Q = ctx.Q;
  const root = h('div', {});
  const TOTAL = 10;
  const questions = buildQuestions(Q, TOTAL);
  let idx = 0, score = 0, answered = false;

  const head = h('div', { class: 'row between', style: 'margin-bottom:12px' });
  const meter = h('div', { class: 'meter', style: 'flex:1' }, h('i', { style: 'width:0%' }));
  const counter = h('span', { class: 'small muted', style: 'white-space:nowrap' });
  head.append(counter, meter);
  root.append(h('div', { class: 'section-title' }, h('h2', {}, 'اختبر حفظك')), head);
  const body = h('div', {});
  root.append(body);

  function step() {
    answered = false;
    if (idx >= questions.length) return finish();
    const q = questions[idx];
    counter.textContent = `${ar(idx + 1)} / ${ar(questions.length)}`;
    meter.querySelector('i').style.width = ((idx) / questions.length * 100) + '%';

    const opts = h('div', {});
    const wrap = h('div', {},
      h('div', { class: 'ayah-card' },
        h('div', { class: 'ref' }, h('b', {}, q.prompt)),
        q.body ? h('div', {}, q.body) : null),
      opts);

    q.options.forEach((o, i) => {
      const b = h('button', { class: 'q-opt' }, o.node || o.label);
      b.onclick = () => {
        if (answered) return;
        answered = true;
        const ok = i === q.correct;
        if (ok) { score++; b.classList.add('correct'); }
        else {
          b.classList.add('wrong');
          opts.querySelectorAll('.q-opt')[q.correct].classList.add('correct');
        }
        const next = h('button', {
          class: 'btn block', style: 'margin-top:10px', onclick: () => { idx++; step(); }
        }, idx + 1 >= questions.length ? 'النتيجة' : 'السؤال التالي');
        wrap.append(next);
        if (!ok && q.explain) wrap.append(h('p', { class: 'small muted', style: 'margin-top:8px' }, q.explain));
      };
      opts.append(b);
    });
    body.replaceChildren(wrap);
  }

  function finish() {
    const s = store.state;
    if (score > (s.quiz.best || 0)) store.set(st => { st.quiz.best = score; });
    store.set(st => { st.quiz.rounds = (st.quiz.rounds || 0) + 1; });
    body.replaceChildren(h('div', { class: 'card center', style: 'padding:26px 18px' },
      h('div', { style: 'font-family:Amiri,serif;font-size:40px;color:var(--green)' }, ar(score) + ' / ١٠'),
      h('p', { class: 'muted' }, score >= 9 ? 'ما شاء الله، حفظ متين.' : score >= 6 ? 'جيد، راجع ما أخطأت فيه.' : 'المراجعة أولى: ابدأ بمقطع صغير وثبّته.'),
      h('div', { class: 'row', style: 'gap:8px;margin-top:14px;justify-content:center' },
        h('button', { class: 'btn', onclick: () => { location.hash = '#/quiz'; location.reload(); } }, 'اختبار جديد'),
        h('a', { class: 'btn ghost', href: '#/hifz' }, 'إلى الحفظ'))));
  }

  step();
  return root;
}

function buildQuestions(Q, n) {
  const qs = [];
  const surahs = Q.surahs;
  const randomAyah = (minW = 1) => {
    for (let k = 0; k < 60; k++) {
      const a = pickOne(Q.ayahs);
      if (a.wc >= minW && a.a <= Q.surah(a.s).ayas) return a;
    }
    return Q.byKey.get('2:255');
  };
  const uniqueSurahs = (exclude) => {
    const out = [];
    while (out.length < 3) {
      const s = pickOne(surahs);
      if (s.n !== exclude && !out.some(x => x.n === s.n)) out.push(s);
    }
    return out;
  };

  const types = [nextWord, whichSurah, nextAyah, whereWord];
  for (let i = 0; i < n; i++) {
    const t = types[i % types.length];
    const q = t();
    if (q) qs.push(q);
  }
  return qs;

  function nextWord() {
    const ay = randomAyah(6);
    const at = 2 + rnd(Math.max(1, ay.wc - 4));
    const prefix = ay.words.slice(0, at).join(' ');
    const correct = ay.words[at];
    const opts = [correct];
    let guard = 0;
    while (opts.length < 4 && guard++ < 80) {
      const other = randomAyah(4);
      const w = other.words[rnd(other.wc)];
      if (w && !opts.includes(w)) opts.push(w);
    }
    const shuffled = shuffle(opts);
    return {
      prompt: 'أكمل الآية',
      body: h('div', { class: 'ayah-text', style: 'margin:6px 0 12px' }, prefix + ' …'),
      options: shuffled.map(w => ({ label: w, node: h('span', { class: 'ayah-text' }, w) })),
      correct: shuffled.indexOf(correct),
      explain: `سورة ${Q.surah(ay.s).name} · الآية ${ar(ay.a)}`,
    };
  }

  function whichSurah() {
    const ay = randomAyah(3);
    const others = uniqueSurahs(ay.s);
    const names = shuffle([Q.surah(ay.s), ...others]).map(s => s.name);
    return {
      prompt: 'من أي سورة هذه الآية؟',
      body: h('div', { class: 'ayah-text', style: 'margin:6px 0 12px' }, ay.t),
      options: names.map(x => ({ label: x })),
      correct: names.indexOf(Q.surah(ay.s).name),
    };
  }

  function nextAyah() {
    const ay = randomAyah(2);
    const nxt = Q.byKey.get(`${ay.s}:${ay.a + 1}`);
    if (!nxt) return whichSurah();
    const others = [];
    let guard = 0;
    while (others.length < 3 && guard++ < 60) {
      const o = randomAyah(2);
      if (o.v !== nxt.v && !others.some(x => x.v === o.v)) others.push(o);
    }
    const all = shuffle([nxt, ...others]);
    return {
      prompt: 'أي آية تأتي بعدها؟',
      body: h('div', { class: 'ayah-text', style: 'margin:6px 0 12px' }, ay.t),
      options: all.map(a => ({ label: a.t, node: h('span', { class: 'ayah-text', style: 'font-size:17px' }, a.t) })),
      correct: all.indexOf(nxt),
      explain: `الآية بعدها هي ${ar(nxt.a)} من سورة ${Q.surah(ay.s).name}`,
    };
  }

  function whereWord() {
    const ay = randomAyah(4);
    const w = ay.words[rnd(ay.wc)];
    const occ = wordOccurrences(w, 20);
    if (!occ.length) return whichSurah();
    const opts = [ay];
    let guard = 0;
    while (opts.length < 4 && guard++ < 60) {
      const o = randomAyah(3);
      if (!occ.includes(o.v) && !opts.some(x => x.v === o.v)) opts.push(o);
    }
    if (opts.length < 4) return whichSurah();
    const all = shuffle(opts);
    return {
      prompt: 'في أي آية وردت هذه الكلمة؟',
      body: h('div', { class: 'center', style: 'font-family:"Amiri Quran",serif;font-size:26px;margin:6px 0 12px' }, w),
      options: all.map(a => ({ label: a.t, node: h('span', { class: 'ayah-text', style: 'font-size:16px' }, a.t) })),
      correct: all.indexOf(ay),
      explain: `وردت في سورة ${Q.surah(ay.s).name} · الآية ${ar(ay.a)}`,
    };
  }
}

function shuffle(a) {
  const arr = a.slice();
  for (let i = arr.length - 1; i > 0; i--) {
    const j = rnd(i + 1);
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}
