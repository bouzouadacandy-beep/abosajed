// Display settings sheet (shared by the header and the mushaf view).
import { store } from './store.js';
import { player } from './audio.js';
import { RECITERS } from './data.js';
import { h, ar, toast, sheet, chooser } from './ui.js';

export function openDisplay(onChange) {
  const s = store.s;
  const body = h('div', {});
  const sh = sheet('إعدادات العرض', body);

  const seg = (label, options, cur, onPick) => {
    const wrap = h('div', { style: 'margin-bottom:14px' }, h('label', { class: 'lbl' }, label));
    const g = h('div', { class: 'seg' });
    options.forEach(([v, t]) => {
      const b = h('button', {
        class: v === cur ? 'on' : '', onclick: () => {
          onPick(v);
          g.querySelectorAll('button').forEach(x => x.classList.remove('on'));
          b.classList.add('on');
        }
      }, t);
      g.append(b);
    });
    wrap.append(g);
    return wrap;
  };

  const apply = () => { if (onChange) onChange(); };
  body.append(
    seg('المظهر', [['day', 'نهاري'], ['night', 'ليلي']], s.theme, v => { store.set(st => { st.settings.theme = v; }); apply(); }),
    seg('لون الصفحة', [['parchment', 'ورقي'], ['sepia', 'عاجي'], ['white', 'أبيض']], s.paper, v => { store.set(st => { st.settings.paper = v; }); apply(); }),
  );

  const sizeOut = h('span', { class: 'small muted' }, ar(s.size) + 'px');
  const slider = h('input', {
    type: 'range', min: 20, max: 42, step: 1, value: s.size, class: 'hide-slider',
    oninput: e => { sizeOut.textContent = ar(e.target.value) + 'px'; store.set(st => { st.settings.size = +e.target.value; }); apply(); }
  });
  body.append(h('div', { style: 'margin-bottom:14px' },
    h('div', { class: 'row between' }, h('label', { class: 'lbl' }, 'حجم خط المصحف'), sizeOut), slider));

  const tj = h('button', { class: 'item', style: 'width:100%;text-align:right;margin-bottom:10px' },
    h('div', { class: 'ic' }, '🎨'),
    h('div', { class: 'tx' }, h('b', {}, 'تلوين أحكام التجويد'), h('span', {}, 'ألوان على حروف المد والغنة والقلقلة')),
    h('span', { class: 'go', style: s.tajweed ? 'color:var(--green)' : '' }, s.tajweed ? '✓' : ''));
  tj.onclick = () => {
    store.set(st => { st.settings.tajweed = !st.settings.tajweed; });
    const on = store.s.tajweed;
    tj.querySelector('.go').textContent = on ? '✓' : '';
    tj.querySelector('.go').style.color = on ? 'var(--green)' : '';
    toast(on ? 'أُلوان التجويد مفعّلة' : 'أُلوان التجويد متوقفة');
    apply();
  };
  body.append(tj);

  body.append(h('button', {
    class: 'item', style: 'width:100%;text-align:right;margin-bottom:10px',
    onclick: () => {
      sh.close();
      chooser('القارئ', RECITERS.map(r => ({ label: r.name, sub: r.note, value: r.id, on: r.id === store.s.reciter })), id => {
        player.setReciter(id);
        toast('القارئ: ' + ((RECITERS.find(r => r.id === id) || {}).name || ''));
        apply();
      });
    }
  },
    h('div', { class: 'ic' }, '🎙'),
    h('div', { class: 'tx' }, h('b', {}, 'القارئ'), h('span', {}, ((RECITERS.find(r => r.id === store.s.reciter) || {}).name || ''))),
    h('span', { class: 'go' }, '›')));

  body.append(h('div', { class: 'row', style: 'gap:8px;margin-top:6px' },
    h('button', { class: 'btn ghost block', onclick: () => { sh.close(); location.hash = '#/library'; } }, 'علاماتي'),
    h('button', { class: 'btn ghost block', onclick: () => { sh.close(); location.hash = '#/about'; } }, 'المصادر')));
  return sh;
}
