// Home, "المزيد" and sources/about views.
import { store, streak, todayISO, daysBetween } from '../store.js';
import { h, ar, svgIcon } from '../ui.js';
import { player } from '../audio.js';

const TILES = [
  ['mushaf', 'المصحف', 'اقرأ واستمع صفحة بصفحة', 'book'],
  ['hifz', 'الحفظ', 'تكرار، إخفاء، وتسميع', 'heart'],
  ['tafsir', 'التفسير', 'الميسّر والجلالين لكل آية', 'pen'],
  ['mutashabihat', 'المتشابهات', 'ألفاظ تكررت ومواضعها', 'scale'],
  ['tajweed', 'التجويد', 'دروس وأحكام بأمثلة مسموعة', 'sparkle'],
  ['mojam', 'المعجم', 'جذور الكلمات ومشتقاتها', 'layers'],
  ['wird', 'الوِرد اليومي', 'خطة تقسم المصحف على أيام', 'clock'],
  ['quiz', 'الاختبارات', 'اختبر حفظك بعشرة أسئلة', 'grid'],
];

export async function view(params, ctx) {
  const Q = ctx.Q;
  const s = store.state;
  const last = s.lastRead || { page: 1 };
  const sy = Q.byKey.get(last.v) || Q.byKey.get('1:1');
  const wird = store.wirdRange(604);
  const due = store.dueReviews().length;
  const st = streak();

  const root = h('div', {});

  root.append(h('section', { class: 'hero' },
    h('div', { class: 'kicker' }, 'بسم الله الرحمن الرحيم'),
    h('h1', {}, 'أبو ساجد'),
    h('div', { class: 'sub' }, 'مصحفك للحفظ والمراجعة — يعمل بلا إنترنت بعد أول فتح'),
    h('a', { class: 'last', href: '#/mushaf/' + (last.page || 1) },
      h('div', { class: 'num' }, ar(last.page || 1)),
      h('div', { class: 'txt' },
        h('b', {}, 'متابعة القراءة'),
        h('span', {}, `سورة ${Q.surah(sy.s).name} · الآية ${ar(sy.a)}`)),
      h('span', { style: 'color:var(--gold-2);font-size:18px' }, '›'))));

  // daily wird card
  if (wird && !wird.done) {
    const doneToday = s.wird.done[wird.day] === todayISO();
    root.append(h('div', { class: 'section-title' }, h('h2', {}, 'وِرد اليوم'), h('a', { class: 'more', href: '#/wird' }, 'الخطة')));
    root.append(h('div', { class: 'wird-card' },
      ring(doneToday ? 100 : 0, doneToday ? '✓' : `${ar(wird.per)}`),
      h('div', { style: 'flex:1' },
        h('b', {}, doneToday ? 'أتممت ورد اليوم' : `صفحات ${ar(wird.from)} – ${ar(wird.to)}`),
        h('div', { class: 'small muted' }, `اليوم ${ar(wird.day + 1)} من ${ar(s.wird.days)}`)),
      h('a', { class: 'btn sm', href: '#/mushaf/' + wird.from }, doneToday ? 'راجع' : 'اقرأ')));
  } else if (!wird) {
    root.append(h('div', { class: 'section-title' }, h('h2', {}, 'وِرد اليوم')));
    root.append(h('a', { class: 'wird-card', href: '#/wird', style: 'display:flex' },
      ring(0, '٠'),
      h('div', { style: 'flex:1' }, h('b', {}, 'ابدأ خطة حفظ وقراءة'), h('div', { class: 'small muted' }, 'اختر عدد الأيام ونقسم لك المصحف')),
      h('span', { style: 'color:var(--gold);font-size:18px' }, '›')));
  }

  if (due) {
    root.append(h('a', { class: 'item', href: '#/hifz', style: 'margin-top:10px;display:flex' },
      h('div', { class: 'ic' }, '↻'),
      h('div', { class: 'tx' }, h('b', {}, `مراجعة اليوم: ${ar(due)} مقطعًا`), h('span', {}, 'راجع ما حفظته قبل أن يفلت')),
      h('span', { class: 'go' }, '›')));
  }

  root.append(h('div', { class: 'section-title' }, h('h2', {}, 'الأقسام')));
  const grid = h('div', { class: 'grid2' });
  TILES.forEach(([route, title, sub, icon]) => {
    grid.append(h('a', { class: 'tile', href: '#/' + route },
      h('span', { class: 'ic', html: svgIcon(icon) }),
      h('b', {}, title),
      h('span', {}, sub)));
  });
  root.append(grid);

  root.append(h('div', { class: 'section-title' }, h('h2', {}, 'إحصاءاتك')));
  root.append(h('div', { class: 'card', style: 'padding:12px 14px' },
    kv('أيام متتابعة', ar(st) + ' يوم'),
    kv('علامات محفوظة', ar(s.bookmarks.length)),
    kv('ملاحظات', ar(Object.keys(s.notes).length)),
    kv('مقاطع في المراجعة', ar(s.reviews.length)),
    kv('أفضل نتيجة في الاختبار', ar(s.quiz.best) + ' من ١٠')));

  root.append(h('div', { class: 'center small muted', style: 'margin:18px 0 4px' },
    'النص والتفسير والتلاوات من مصادر مفتوحة موثوقة — ',
    h('a', { href: '#/about', style: 'color:var(--gold);font-weight:600' }, 'المصادر')));

  return root;
}

function ring(pct, label) {
  const r = 26, c = 2 * Math.PI * r;
  const el = h('div', { class: 'ring' });
  el.innerHTML = `<svg width="62" height="62" viewBox="0 0 62 62">
    <circle cx="31" cy="31" r="${r}" fill="none" stroke="var(--paper-3)" stroke-width="5"/>
    <circle cx="31" cy="31" r="${r}" fill="none" stroke="var(--green)" stroke-width="5"
      stroke-dasharray="${c}" stroke-dashoffset="${c * (1 - pct / 100)}" stroke-linecap="round"/>
  </svg><span class="val">${label}</span>`;
  return el;
}

function kv(k, v) {
  return h('div', { class: 'kv' }, h('span', { class: 'muted' }, k), h('b', {}, v));
}

export async function more(params, ctx) {
  const items = [
    ['tafsir', 'التفسير', 'الميسّر والجلالين', 'pen'],
    ['mutashabihat', 'المتشابهات', 'ألفاظ تكررت ومواضعها', 'scale'],
    ['tajweed', 'التجويد', 'دروس وأحكام', 'sparkle'],
    ['mojam', 'المعجم', 'جذور الكلمات', 'layers'],
    ['wird', 'الوِرد اليومي', 'خطة المصحف على أيام', 'clock'],
    ['quiz', 'الاختبارات', 'اختبر حفظك', 'grid'],
    ['library', 'علاماتي وملاحظاتي', 'كل ما حفظته من مواضع', 'bookmark'],
    ['search', 'البحث', 'ابحث في الآيات والسور', 'search'],
    ['about', 'المصادر وعن التطبيق', 'من أين جاء النص والصوت', 'book'],
  ];
  const root = h('div', {},
    h('div', { class: 'section-title' }, h('h2', {}, 'المزيد')),
    h('div', { class: 'list' }, items.map(([r, t, s, ic]) =>
      h('a', { class: 'item', href: '#/' + r },
        h('div', { class: 'ic', html: svgIcon(ic) }),
        h('div', { class: 'tx' }, h('b', {}, t), h('span', {}, s)),
        h('span', { class: 'go' }, '›')))),
    h('div', { class: 'center small muted', style: 'margin-top:18px' }, 'أبو ساجد · نسخة ١.٠'));
  return root;
}

export async function about(params, ctx) {
  const root = h('div', {});
  root.append(h('div', { class: 'section-title' }, h('h2', {}, 'المصادر')),
    h('div', { class: 'card', style: 'padding:14px' },
      h('div', { class: 'src-list' },
        h('p', {}, h('b', {}, 'نص القرآن: '), 'الرسم العثماني (رواية حفص عن عاصم) من بيانات ',
          h('a', { href: 'https://alquran.cloud', target: '_blank', rel: 'noopener' }, 'Al Quran Cloud'),
          ' المبنية على مصحف المدينة، ومن بيانات ',
          h('a', { href: 'https://quran.com', target: '_blank', rel: 'noopener' }, 'Quran.com'),
          ' لتقسيم الكلمات على أسطر الصفحات.'),
        h('p', {}, h('b', {}, 'النص العثماني: '), 'من مشروع ',
          h('a', { href: 'https://tanzil.net', target: '_blank', rel: 'noopener' }, 'تنزيل (tanzil.net)'),
          '، وهو المصحف الذي تنشره ',
          h('a', { href: 'https://alquran.cloud', target: '_blank', rel: 'noopener' }, 'Al Quran Cloud'), '.'),
        h('p', {}, h('b', {}, 'التجويد الملوّن: '), 'وسوم أحكام التجويد من ',
          h('a', { href: 'https://quran.com', target: '_blank', rel: 'noopener' }, 'Quran.com'), '.'),
        h('p', {}, h('b', {}, 'التفسير: '), '«التفسير الميسّر» — مجمع الملك فهد لطباعة المصحف الشريف، و«تفسير الجلالين» — المحلّي والسيوطي، عبر ',
          h('a', { href: 'https://alquran.cloud', target: '_blank', rel: 'noopener' }, 'Al Quran Cloud'), '.'),
        h('p', {}, h('b', {}, 'التلاوات: '), 'ملفات آية بآية من ',
          h('a', { href: 'https://everyayah.com', target: '_blank', rel: 'noopener' }, 'EveryAyah'), '، وصوت الكلمة من ',
          h('a', { href: 'https://quran.com', target: '_blank', rel: 'noopener' }, 'Quran.com'), '.'),
        h('p', {}, h('b', {}, 'جذور الكلمات: '), 'المدوّنة القرآنية العربية (Quranic Arabic Corpus) — كايز دوكس، بترخيص GPL.'),
        h('p', {}, h('b', {}, 'المتشابهات: '), 'محسوبة آليًا من تشابه ألفاظ الآيات (ثلاث كلمات متتالية أو أكثر) داخل هذا التطبيق.'),
        h('p', { class: 'muted' }, 'لا يُعدّل النص القرآني ولا يُنشأ: كل ما تراه من آيات منقول كما هو من المصادر أعلاه.'),
      )));
  root.append(h('div', { class: 'section-title' }, h('h2', {}, 'عن التطبيق')),
    h('div', { class: 'card', style: 'padding:14px' },
      h('p', { class: 'small' }, 'أبو ساجد تطبيق ويب للمصحف والحفظ: صفحة مصحف بالرسم العثماني، تلاوة آية بآية، تفسير، حفظ بالتكرار وإخفاء الكلمات وتسميع مع جدول مراجعة، متشابهات، أحكام تجويد ملوّنة ودروس، معجم جذور، وِرد يومي، واختبارات.'),
      h('p', { class: 'small muted' }, 'كل تقدّمك (العلامات، الملاحظات، مقاطع الحفظ، الورد) محفوظ في هذا الجهاز وحده، ولا يُرسل إلى أي خادم.'),
      h('div', { class: 'row', style: 'margin-top:8px' },
        h('a', { class: 'btn ghost sm', href: '#/library' }, 'علاماتي'),
        h('a', { class: 'btn ghost sm', href: '#/wird' }, 'الوِرد'),
        h('a', { class: 'btn ghost sm', href: '#/quiz' }, 'اختبار'))));
  return root;
}
