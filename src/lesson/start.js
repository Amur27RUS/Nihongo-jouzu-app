import { KANJI, wordsOf, WORDS } from '../core/course.js';
import { progressState, storageKey, account, authVerified } from '../core/session.js';
import { t, lang } from '../core/locale.js';
import { setPreference } from '../core/storage.js';
import { smartPlan, buildQueue } from './plan.js';
import { wordRecord, wordLevel } from '../core/study.js';
import { shuffle } from '../core/utils.js';
import { screen, openLesson } from '../ui/router.js';
import { activeLesson, clearLesson } from './state.js';
import { awardProgress } from '../profile/awards.js';

function startKanjiStudy(entry, lesson) {
  const done = KANJI.progress(progressState.passed, entry.char),
    stage = Math.min(done + 1, KANJI.count);
  const title =
    done === KANJI.count
      ? entry.char + ' · ' + t('kanjiReview')
      : t('kanjiToday', entry.char, stage, KANJI.count);
  const queue = KANJI.tasks(entry, stage, wordsOf(lesson.id), lang());
  startLesson([], { kind: 'kanjiStudy', title, queue, kanji: { entry, lesson, done, stage } });
}
function startSmart(lessonId) {
  if (lessonId) {
    setPreference('cur', lessonId);
  }
  const { words, title } = smartPlan(lessonId);
  startLesson(words, { title, kind: 'smart', lessonId: lessonId || null });
}
function startMistakes() {
  const ws = WORDS.filter((w) => (wordRecord(w) || {}).m);
  startLesson(shuffle(ws).slice(0, 8), { title: t('tMist'), kind: 'mist' });
}
function startLesson(words, options) {
  const queue = options.queue ?? buildQueue(words);
  if (!queue.length) return;
  const before = {};
  WORDS.concat(options.pool || [], words).forEach((w) => {
    before[w.id] = wordLevel(w);
  });
  const total = queue.filter((q) => q.type !== 'intro').length,
    intros = queue.filter((q) => q.type === 'intro').length;

  const origin = screen === 'lesson' || screen === 'result' ? activeLesson.origin : screen;
  clearLesson();
  Object.assign(activeLesson, options, {
    origin,
    owner: storageKey,
    epoch: progressState.epoch,
    queue,
    total,
    before,
    intros,
    previousAwards:
      account && authVerified
        ? new Set(
            awardProgress()
              .filter(([, , v, n]) => v >= n)
              .map((a) => a[0])
          )
        : null,
    attempted: new Set(),
    missedPairs: new Set(),
    introN: 0,
    i: 0,
    redraw: null,
    hearts: options.kind === 'topic' ? Math.max(5, Math.ceil(words.length / 5)) : 5,
    xp: 0,
    combo: 0,
    right: 0,
    wrong: 0,
    failed: new Set(),
    seen: words,
  });
  openLesson();
}

export { startSmart, startLesson, startKanjiStudy, startMistakes };
