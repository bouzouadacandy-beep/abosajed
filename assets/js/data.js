// Data access: Quran text, page layout, tafsir, tajweed, similar verses, roots.

const cache = new Map();

async function getJSON(path) {
  if (cache.has(path)) return cache.get(path);
  const p = fetch(path).then(r => {
    if (!r.ok) throw new Error('تعذّر تحميل ' + path);
    return r.json();
  });
  cache.set(path, p);
  return p;
}

let Q = null;

export async function quran() {
  if (Q) return Q;
  const raw = await getJSON('data/quran.json');
  const ayahs = raw.ayahs.map(([v, t, p, j, sajda]) => {
    const [s, a] = v.split(':').map(Number);
    const words = t.split(' ');
    return { v, s, a, t, p, j, sajda: !!sajda, words, wc: words.length };
  });
  const byKey = new Map(ayahs.map(x => [x.v, x]));
  const pages = new Map();
  for (const x of ayahs) {
    if (!pages.has(x.p)) pages.set(x.p, []);
    pages.get(x.p).push(x);
  }
  const surahPages = {}, juzPages = {};
  for (const x of ayahs) {
    if (!(x.s in surahPages)) surahPages[x.s] = [x.p, x.p];
    surahPages[x.s][1] = x.p;
    if (!(x.j in juzPages)) juzPages[x.j] = x.p;
  }
  Q = {
    surahs: raw.surahs, ayahs, byKey, pages, surahPages, juzPages,
    surah: n => raw.surahs[n - 1],
    pageAyahs: p => pages.get(p) || [],
    lastPage: 604,
  };
  return Q;
}

export function getPage(p) { return getJSON(`data/pages/${String(p).padStart(3, '0')}.json`); }
export function getTajweed(p) { return getJSON(`data/tajweed/${String(p).padStart(3, '0')}.json`); }
export function getTafsir(edition, surah) { return getJSON(`data/tafsir/${edition}/${String(surah).padStart(3, '0')}.json`); }
export function getSimilar() { return getJSON('data/similar.json'); }
export function getMojam() { return getJSON('data/mojam.json'); }
export function getWordRoots() { return getJSON('data/wordroot.json'); }

/* ---------------- normalisation ---------------- */
const MARKS = /[\u0610-\u061A\u064B-\u065F\u0670-\u0672\u06D6-\u06ED\u0640\uFEFF\u200B-\u200F\u06DD\u0660-\u0669\u06F0-\u06F9]/g;
export function norm(t) {
  return String(t)
    .replace(MARKS, '')
    .replace(/[ٱأإآٲٳٵ]/g, 'ا')
    .replace(/ى/g, 'ي')
    .replace(/ؤ/g, 'و')
    .replace(/ئ/g, 'ي')
    .replace(/ة/g, 'ه')
    .replace(/[\u064B-\u0652]/g, '')
    .replace(/\s+/g, ' ')
    .trim();
}

/* ---------------- search ---------------- */
let textIndex = null;
function buildIndex() {
  if (textIndex) return textIndex;
  textIndex = Q.ayahs.map(x => norm(x.t));
  return textIndex;
}

export function searchAyahs(query, limit = 40) {
  const q = norm(query);
  if (!q || !Q) return [];
  const idx = buildIndex();
  const out = [];
  for (let i = 0; i < idx.length; i++) {
    const at = idx[i].indexOf(q);
    if (at < 0) continue;
    let score = 1;
    if (at === 0) score += 2;
    if (idx[i] === q) score += 3;
    score += Math.min(3, idx[i].split(q).length - 1);
    out.push([score, Q.ayahs[i]]);
  }
  out.sort((a, b) => b[0] - a[0] || a[1].p - b[1].p);
  return out.slice(0, limit).map(x => x[1]);
}

export function searchSurahs(query) {
  const q = norm(query);
  if (!q || !Q) return [];
  return Q.surahs.filter(s => norm(s.name).includes(q) || String(s.n) === q);
}

let wordIndex = null;
/** All ayah keys containing this exact word form. */
export function wordOccurrences(word, limit = 60) {
  if (!Q) return [];
  if (!wordIndex) {
    wordIndex = new Map();
    for (const x of Q.ayahs) {
      const seen = new Set();
      for (const w of x.words) {
        const k = norm(w);
        if (!k || seen.has(k)) continue;
        seen.add(k);
        if (!wordIndex.has(k)) wordIndex.set(k, []);
        wordIndex.get(k).push(x.v);
      }
    }
  }
  return (wordIndex.get(norm(word)) || []).slice(0, limit);
}

export function wordCount(text) { return text.split(' ').length; }

/* ---------------- audio urls ---------------- */
export const RECITERS = [
  { id: 'Alafasy_128kbps', name: 'مشاري العفاسي', note: 'مرتّل، صوت واضح' },
  { id: 'Husary_128kbps', name: 'محمود خليل الحصري', note: 'مرتّل، تجويد دقيق' },
  { id: 'Husary_Muallim_128kbps', name: 'الحصري — المعلم', note: 'للتعليم، آية آية بتمهّل' },
  { id: 'Minshawy_Murattal_128kbps', name: 'محمد صديق المنشاوي', note: 'مرتّل، هادئ' },
  { id: 'Abdul_Basit_Murattal_192kbps', name: 'عبد الباسط عبد الصمد', note: 'مرتّل' },
  { id: 'MaherAlMuaiqly128kbps', name: 'ماهر المعيقلي', note: 'مرتّل' },
  { id: 'Abdurrahmaan_As-Sudais_192kbps', name: 'عبد الرحمن السديس', note: 'مرتّل' },
  { id: 'Ghamadi_40kbps', name: 'سعد الغامدي', note: 'خفيف على البيانات' },
  { id: 'Hudhaify_128kbps', name: 'علي الحذيفي', note: 'مرتّل' },
  { id: 'Muhammad_Ayyoub_128kbps', name: 'محمد أيوب', note: 'مرتّل' },
  { id: 'Salah_Al_Budair_128kbps', name: 'صلاح البدير', note: 'مرتّل' },
];

export function reciterName(id) {
  const r = RECITERS.find(x => x.id === id);
  return r ? r.name : id;
}

export function ayahAudioUrl(reciter, v) {
  const [s, a] = v.split(':').map(Number);
  return `https://everyayah.com/data/${reciter}/${String(s).padStart(3, '0')}${String(a).padStart(3, '0')}.mp3`;
}

export function wordAudioUrl(v, pos) {
  const [s, a] = v.split(':').map(Number);
  return `https://audio.qurancdn.com/wbw/${String(s).padStart(3, '0')}_${String(a).padStart(3, '0')}_${String(pos).padStart(3, '0')}.mp3`;
}
