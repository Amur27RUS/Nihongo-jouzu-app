import { PREF } from './storage.js';
import { progressState } from './session.js';
import { today, dayKey } from './utils.js';
import { t } from './locale.js';
import { lessonOf, COURSE, wordsOf } from './course.js';

const hasKanji = (w) => w.kanji && w.kanji !== w.kana;
const showKanji = (w) => PREF.kanji !== false && hasKanji(w); // the learner can hide kanji and study in kana only
const hintKanji = (w) => showKanji(w) && !/^\d/.test(w.kanji); // "14日" next to じゅうよっか would give the answer away
const wordRecord = (w) => progressState.words[w.id] || null;
const box = (w) => (wordRecord(w) || {}).b || 0;
const wordLevel = (w) => Math.min(3, box(w)); // 0 new, 1–2 learning, 3 learned
const isNew = (w) => !wordRecord(w);
const isDue = (w) => {
  const r = wordRecord(w);
  return !!r && (r.b === 0 || r.due <= today());
};
const levelName = (w) => (isNew(w) ? t(w.g ? 'lvNewTask' : 'lvNewWord') : t('lv')[wordLevel(w)]);
const totalXp = () => Object.values(progressState.dev).reduce((a, d) => a + d.t, 0);

function streak() {
  const d = new Date();
  if (!progressState.days[dayKey(d)]) d.setDate(d.getDate() - 1);
  let n = 0;
  while (progressState.days[dayKey(d)]) {
    n++;
    d.setDate(d.getDate() - 1);
  }
  return n;
}
function dueText(w) {
  const r = wordRecord(w);
  if (!r) return t('lvNewWord');
  const d = r.b === 0 ? 0 : r.due - today();
  return d <= 0 ? t('dueToday') : d === 1 ? t('dueTomorrow') : t('dueIn', d);
}
const percentLearned = (ws, lv = wordLevel) =>
  ws.length ? Math.round((ws.reduce((a, w) => a + lv(w), 0) / (3 * ws.length)) * 100) : 0;
function counts(ws) {
  let done = 0,
    fresh_ = 0;
  ws.forEach((w) => {
    if (isNew(w)) fresh_++;
    else if (wordLevel(w) >= 3) done++;
  });
  return { done, part: ws.length - done - fresh_, fresh: fresh_ };
}
// the lesson new words are drawn from: the one picked on the home screen, else the last lesson already started
function currentLesson() {
  if (PREF.cur && lessonOf(PREF.cur)) return PREF.cur;
  const started = COURSE.filter((l) => wordsOf(l.id).some((w) => !isNew(w)));
  return (started.length ? started[started.length - 1] : COURSE[0]).id;
}
const xpOn = (k) => Object.values(progressState.dev).reduce((a, d) => a + (d.d[k] || 0), 0);

export {
  wordLevel,
  levelName,
  xpOn,
  counts,
  currentLesson,
  totalXp,
  streak,
  isNew,
  wordRecord,
  percentLearned,
  showKanji,
  dueText,
  isDue,
  box,
  hintKanji,
};
