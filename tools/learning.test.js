const test = require('node:test');
const assert = require('node:assert/strict');
const { fresh, merge, creditXp } = require('../src/core/progress.js');
const {
  recordAnswer,
  completeLesson,
  kanaText,
  builtOk,
  introduceWord,
} = require('../src/lesson/scoring.js');
const { today } = require('../src/core/utils.js');

const date = '2026-12-24';
function fixture() {
  const question = { type: 'jp2ru', w: { id: 'cat' } };
  const lesson = {
    owner: 'guest',
    epoch: 0,
    kind: 'topic',
    topicId: 'intro',
    queue: [question],
    i: 0,
    right: 0,
    wrong: 0,
    hearts: 5,
    combo: 0,
    xp: 0,
    introN: 0,
    attempted: new Set(),
    failed: new Set(),
  };
  return { lesson, question, progress: fresh() };
}

test('Concurrent XP counters preserve old devices and repeated merges are idempotent', () => {
  const first = fresh();
  creditXp(first, 'device', 100, date);
  const second = structuredClone(first);
  creditXp(first, 'device', 80, date);
  creditXp(second, 'tab', 80, date);
  const merged = merge(first, second);
  assert.equal(merged.dev.device.d[date] + merged.dev.tab.d[date], 260);
  assert.deepEqual(merge(second, first), merged);
  assert.deepEqual(merge(merged, first), merged);
  assert.deepEqual(merge(merged, fresh(1)), fresh(1));
});

test('A missed word is retried once without advancing the repetition schedule', () => {
  const { lesson, question, progress } = fixture();
  progress.words.cat = { b: 4, due: today(), t: 1 };
  recordAnswer(lesson, progress, question, false);
  assert.equal(recordAnswer(lesson, progress, question, false), null);
  assert.equal(lesson.hearts, 4);
  assert.equal(lesson.queue.length, 2);
  assert.ok(lesson.queue[1].again);
  lesson.i++;
  lesson.answered = false;
  assert.equal(recordAnswer(lesson, progress, question, true), null);
  recordAnswer(lesson, progress, lesson.queue[1], true);
  assert.equal(progress.words.cat.b, 2);
  assert.equal(progress.words.cat.m, 1);
  assert.equal(lesson.xp, 10);
  const summary = completeLesson(lesson, progress, 'guest', 'device', true, date);
  assert.equal(summary.clean, false);
  assert.equal(summary.accuracy, 50);
  assert.deepEqual(progress.passed, {});
});

test('A lesson awards XP, a topic and a streak once, even on duplicate completion', () => {
  const { lesson, progress, question } = fixture();
  lesson.combo = 2;
  recordAnswer(lesson, progress, question, true);
  const finish = () => completeLesson(lesson, progress, 'guest', 'device', true, date);
  assert.equal(finish().extended, true);
  assert.equal(finish(), null);
  assert.equal(progress.passed.intro, date);
  assert.equal(progress.days[date], 1);
  assert.equal(progress.dev.device.t, 15);
});
test('Stale lessons cannot write to a different account or overwrite a reset', () => {
  const { lesson, progress } = fixture();
  lesson.xp = 70;
  assert.equal(completeLesson(lesson, progress, 'account', 'device', true, date), null);
  progress.epoch++;
  assert.equal(completeLesson(lesson, progress, 'guest', 'device', true, date), null);
  assert.deepEqual(progress, fresh(1));
});
test('Failure preserves earned XP but never extends streak or unlocks a topic', () => {
  const { lesson, progress } = fixture();
  lesson.xp = 10;
  completeLesson(lesson, progress, 'guest', 'device', false, date);
  assert.equal(progress.dev.device.t, 10);
  assert.deepEqual(progress.days, {});
  assert.deepEqual(progress.passed, {});
});
test('Extra practice and repeated introductions preserve future review dates', () => {
  const { lesson, progress, question } = fixture();
  const future = { b: 4, due: today() + 7, t: 1 };
  progress.words.cat = { ...future };
  assert.equal(introduceWord(lesson, progress, question.w), false);
  lesson.answered = false;
  recordAnswer(lesson, progress, question, true);
  assert.deepEqual(progress.words.cat, future);
});
test('Kana normalization and grammar tile ordering', () => {
  assert.equal(kanaText(' ネ コ '), 'ねこ');
  const q = { target: ['A', 'B', 'C', 'D'], w: { free: 1 } };
  const tiles = (s) => Array.from(s, (g) => ({ g }));
  assert.ok(builtOk(q, tiles('ACBD')));
  assert.equal(builtOk(q, tiles('BACD')), false);
  assert.equal(builtOk(q, tiles('ABDC')), false);
});
