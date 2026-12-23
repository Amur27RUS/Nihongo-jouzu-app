import { box, wordRecord, isDue, isNew, showKanji, currentLesson } from '../core/study.js';
import { graphemes, shuffle } from '../core/utils.js';
import { wordsOf, WORDS } from '../core/course.js';
import { t } from '../core/locale.js';

const pickWeak = (pool, n) =>
  pool
    .map((w) => ({
      w,
      r: box(w) + ((wordRecord(w) || {}).m ? -1 : 0) + (isDue(w) ? -0.5 : 0) + Math.random() * 1.6,
    }))
    .sort((a, b) => a.r - b.r)
    .slice(0, n)
    .map((x) => x.w);
function makeQuestion(w) {
  if (w.dialogue) return { type: 'dialogue', w };
  if (w.g) return { type: w.tiles ? 'order' : 'gch', w };
  if (isNew(w)) return { type: 'jp2ru', w }; // first meeting: recognition only
  const b = box(w),
    types = b < 1 ? ['jp2ru', 'jp2ru', 'ru2jp'] : ['jp2ru', 'ru2jp', 'ru2jp'];
  if (showKanji(w)) types.push('kanji');
  const g = graphemes(w.kana);
  if (g.length >= 2 && g.length <= 9 && !/[〜Ｌ]/.test(w.kana))
    types.push('build', b >= 1 ? 'build' : 'jp2ru');
  return { type: types[Math.floor(Math.random() * types.length)], w };
}
// Words go in groups of about four: new ones are introduced first, then the group is asked in random order.
function buildQueue(words) {
  const q = [],
    n = Math.max(1, Math.round(words.length / 4)),
    size = Math.ceil(words.length / n);
  for (let c = 0; c < n; c++) {
    const group = words.slice(c * size, c * size + size);
    group.filter((w) => isNew(w) && !w.g).forEach((w) => q.push({ type: 'intro', w }));
    shuffle(group).forEach((w) => q.push(makeQuestion(w)));
    const pairs = words
      .slice(0, c * size + size)
      .filter((w, i, all) => !w.g && all.findIndex((x) => x.kana === w.kana || x.gl === w.gl) === i);
    if (pairs.length >= 4 && c === Math.min(1, n - 1))
      q.push({ type: 'match', ws: shuffle(pairs).slice(0, 5) });
  }
  return q;
}
// due words first, then new ones from one lesson; lessonId limits everything to that lesson
function smartPlan(lessonId) {
  const pool = lessonId ? wordsOf(lessonId) : WORDS,
    from = lessonId || currentLesson();

  const due = pool
    .filter(isDue)
    .sort((a, b) => wordRecord(a).due - wordRecord(b).due || box(a) - box(b));
  let words = due.slice(0, 8),
    title = t('tReview');
  if (words.length < 8)
    words = words.concat(
      wordsOf(from)
        .filter(isNew)
        .slice(0, Math.min(5, 8 - words.length))
    );
  if (!words.length) {
    words = pickWeak(pool, 8);
    title = t('tFree');
  }
  return { words, title, review: Math.min(due.length, 8), fresh: words.filter(isNew).length };
}
// These pairs overlap in translation. Never present one as the other's wrong answer.
const overlapping = [
  ['する', 'やる'],
  ['がくせい', 'だんしがくせい'],
];
function distract(w, field, n) {
  const seen = new Set([w[field]]),
    out = [];
  for (const x of shuffle(WORDS.filter((x) => x.topic === w.topic)).concat(
    shuffle(WORDS.filter((x) => x.lesson === w.lesson)),
    shuffle(WORDS)
  )) {
    if (out.length >= n) break;
    if (x.kana === w.kana || seen.has(x[field])) continue;
    if (overlapping.some((pair) => pair.includes(w.kana) && pair.includes(x.kana))) continue;
    seen.add(x[field]);
    out.push(x[field]);
  }
  return out;
}

export { smartPlan, pickWeak, buildQueue, distract };
