// Small DOM + interaction helpers.

export function h(tag, attrs, ...kids) {
  const el = document.createElement(tag);
  if (attrs) {
    for (const [k, v] of Object.entries(attrs)) {
      if (v === null || v === undefined || v === false) continue;
      if (k === 'class') el.className = v;
      else if (k === 'html') el.innerHTML = v;
      else if (k === 'text') el.textContent = v;
      else if (k.startsWith('on') && typeof v === 'function') el.addEventListener(k.slice(2), v);
      else if (k === 'dataset') Object.assign(el.dataset, v);
      else el.setAttribute(k, v === true ? '' : v);
    }
  }
  for (const kid of kids.flat(9)) {
    if (kid === null || kid === undefined || kid === false) continue;
    el.append(kid.nodeType ? kid : document.createTextNode(String(kid)));
  }
  return el;
}

const DIGITS = '٠١٢٣٤٥٦٧٨٩';
export const ar = n => String(n).replace(/[0-9]/g, d => DIGITS[+d]);
export const pad3 = n => String(n).padStart(3, '0');

export function toast(msg, ms = 2200) {
  const t = document.getElementById('toast');
  t.textContent = msg;
  t.classList.add('on');
  clearTimeout(toast._t);
  toast._t = setTimeout(() => t.classList.remove('on'), ms);
}

/** Bottom sheet. Returns {el, close}. */
export function sheet(title, content, opts = {}) {
  const root = document.getElementById('sheet-root');
  const scrim = h('div', { class: 'scrim' });
  const box = h('div', { class: 'sheet', role: 'dialog', 'aria-modal': 'true', 'aria-label': title || 'خيارات' },
    h('div', { class: 'handle' }),
    title ? h('h3', {}, h('span', {}, title), h('button', { class: 'close', 'aria-label': 'إغلاق', onclick: () => close() }, '✕')) : null,
    content);
  root.append(scrim, box);
  const close = () => {
    box.classList.remove('on');
    scrim.classList.remove('on');
    setTimeout(() => { box.remove(); scrim.remove(); }, 260);
    document.removeEventListener('keydown', onKey);
    if (opts.onClose) opts.onClose();
  };
  const onKey = e => { if (e.key === 'Escape') close(); };
  document.addEventListener('keydown', onKey);
  scrim.addEventListener('click', close);
  requestAnimationFrame(() => { scrim.classList.add('on'); box.classList.add('on'); });
  return { el: box, close };
}

export function confirmSheet(title, text, okLabel = 'تأكيد', danger = false) {
  return new Promise(resolve => {
    const content = h('div', {},
      h('p', { class: 'small muted', style: 'margin-bottom:14px' }, text),
      h('div', { class: 'row' },
        h('button', { class: `btn block ${danger ? '' : ''}`, onclick: () => { s.close(); resolve(true); } }, okLabel),
        h('button', { class: 'btn ghost block', onclick: () => { s.close(); resolve(false); } }, 'إلغاء')));
    const s = sheet(title, content, { onClose: () => resolve(false) });
  });
}

/** Simple chooser sheet: items [{label, sub, value, on}] */
export function chooser(title, items, onPick) {
  const wrap = h('div', { class: 'list' });
  const s = sheet(title, wrap);
  items.forEach(it => {
    wrap.append(h('button', { class: `item ${it.on ? 'on' : ''}`, style: 'text-align:right;width:100%', onclick: () => { s.close(); onPick(it.value); } },
      h('div', { class: 'tx' }, h('b', {}, it.label), it.sub ? h('span', {}, it.sub) : null),
      it.on ? h('span', { class: 'go', style: 'color:var(--green)' }, '✓') : null));
  });
  return s;
}

export function spinner() {
  return h('div', { class: 'loading' }, 'لحظة…');
}

export function svgIcon(name) {
  const p = {
    book: 'M12 6.5C10.5 5 8.6 4.4 4.5 4.4v13.4c4.1 0 6 .6 7.5 2.1 1.5-1.5 3.4-2.1 7.5-2.1V4.4c-4.1 0-6 .6-7.5 2.1z',
    heart: 'M12 21s-7-4.3-7-9.6A4.4 4.4 0 0 1 12 8a4.4 4.4 0 0 1 7 3.4C19 16.7 12 21 12 21z',
    layers: 'M12 3l9 5-9 5-9-5z M3 13l9 5 9-5',
    scale: 'M12 3v18 M5 8h14 M7 8l-3 6h6z M17 8l-3 6h6z',
    pen: 'M4 20l4-1 10-10-3-3L5 16z',
    sparkle: 'M12 3l2 6 6 2-6 2-2 6-2-6-6-2 6-2z',
    grid: 'M4 4h7v7H4z M13 4h7v7h-7z M4 13h7v7H4z M13 13h7v7h-7z',
    clock: 'M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18z M12 7v5l3 2',
    search: 'M11 17a6.4 6.4 0 1 0 0-12.8A6.4 6.4 0 0 0 11 17z M16 16l4 4',
    bookmark: 'M7 4h10v16l-5-4-5 4z',
    mic: 'M12 3a3 3 0 0 1 3 3v5a3 3 0 0 1-6 0V6a3 3 0 0 1 3-3z M5 11a7 7 0 0 0 14 0 M12 18v3',
    play: 'M8 5l11 7-11 7z',
  }[name] || 'M12 3v18';
  return `<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linejoin="round" stroke-linecap="round"><path d="${p}"/></svg>`;
}
