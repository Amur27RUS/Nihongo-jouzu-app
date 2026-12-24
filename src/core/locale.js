import { PREF } from './storage.js';
import { WORDS, DRILLS } from './course.js';

// Russian shows the Russian glosses; English and Japanese show the English ones. Grammar notes and grammar exercises stay in Russian.
const I18N = window.TANGO_I18N,
  EN = window.TANGO_EN,
  LANGS = ['ru', 'en', 'ja'];
const lang = () => (LANGS.includes(PREF.lang) ? PREF.lang : 'ru');
function t(key, ...a) {
  const v = I18N[lang()][key] ?? I18N.ru[key];
  return typeof v === 'function' ? v(...a) : v;
}
const cyr = (s) => /[А-Яа-яЁё]/.test(s || '');
function localizeWords() {
  const L_ = lang();
  WORDS.forEach((w) => {
    if (L_ === 'ru') {
      w.gl = w.ru;
      w.nt = w.note;
      return;
    }
    const e = EN.word(w);
    w.gl = e ? e[0] : w.ru;
    w.nt = e && e[1] != null ? e[1] : cyr(w.note) ? '' : w.note;
  });
  // Keep the intended answer unambiguous in reverse translation.
  for (const w of WORDS) {
    if (w.kana === 'だんしがくせい' && L_ === 'ru') w.gl = 'студент (мужчина)';
    if (w.kana === 'やる') w.gl = t('glossCasualDo');
  }
  Object.values(DRILLS).forEach((items) =>
    items.forEach((x) => {
      x.gl = x.ru;
      x.nt = x.note;
    })
  );
}
const loc = (table, id, i, fallback) => {
  if (lang() === 'ru') return fallback;
  const e = table[id];
  return (e && (Array.isArray(e) ? e[lang() === 'en' ? 0 : 1] : (e[lang()] || [])[i])) || fallback;
};
const lessonName = (l) => loc(EN.lessons, l.id, 0, l.name),
  lessonSubtitle = (l) => loc(EN.lessons, l.id, 1, l.sub);
const topicName = (tp) => loc(EN.topics, tp.id, 0, tp.name),
  drillName = (d) => loc(EN.drills, d.id, 0, d.name);
// static text in the page: data-t = text, data-t-aria = aria-label, data-t-title = title, data-t-ph = placeholder
function applyStatic() {
  document.documentElement.lang = lang();
  document.querySelectorAll('[data-t]').forEach((e) => {
    e.textContent = t(e.dataset.t);
  });
  document
    .querySelectorAll('[data-t-aria]')
    .forEach((e) => e.setAttribute('aria-label', t(e.dataset.tAria)));
  document
    .querySelectorAll('[data-t-title]')
    .forEach((e) => e.setAttribute('title', t(e.dataset.tTitle)));
  document
    .querySelectorAll('[data-t-ph]')
    .forEach((e) => e.setAttribute('placeholder', t(e.dataset.tPh)));
}
function localizedText(ru, en, ja) {
  return { ru, en, ja }[lang()] || ru;
}

export {
  t,
  lang,
  lessonName,
  localizeWords,
  applyStatic,
  lessonSubtitle,
  localizedText,
  topicName,
  drillName,
};
