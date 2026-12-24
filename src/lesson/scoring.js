import { today } from '../core/utils.js';
import { creditXp } from '../core/progress.js';

const INTERVAL = [0, 0, 1, 3, 7, 14, 30, 60]; // days until the next review, by box
function kanaText(value) {
  return value
    .normalize('NFKC')
    .replace(/[〜~\s]/g, '')
    .replace(/[ァ-ヶ]/g, (c) => String.fromCharCode(c.charCodeAt(0) - 96));
}
function promote(progress, w) {
  // right answer, first try in this lesson
  const r = progress.words[w.id] || { b: 0, due: today() };
  if (r.b >= 3 && r.due > today()) return; // learned and not due yet: extra practice does not shift the schedule
  const b = Math.min(7, r.b + 1),
    n = { b, due: today() + INTERVAL[b], t: Date.now() };
  if (r.m && b < 2) n.m = 1;
  progress.words[w.id] = n;
}
function demote(progress, w) {
  const r = progress.words[w.id] || { b: 0 };
  progress.words[w.id] = { b: Math.max(0, r.b - 2), due: today(), t: Date.now(), m: 1 };
}
function builtOk(q, built) {
  const got = built.map((t) => t.g),
    want = q.target,
    free = q.w?.free || 0;
  if (!free) return got.join('') === want.join('');
  if (got.length !== want.length || got[got.length - 1] !== want[want.length - 1]) return false; // the verb closes the sentence
  if (free === 1 && got[0] !== want[0]) return false; // the topic opens it
  return got.slice().sort().join('|') === want.slice().sort().join('|'); // the middle may go in any order
}

function recordAnswer(lesson, progress, question, correct) {
  if (lesson.answered || lesson.finished || lesson.queue[lesson.i] !== question) return null;
  lesson.answered = true;
  const word = question.w;
  if (word) lesson.attempted.add(word.id);
  if (!correct) {
    lesson.combo = 0;
    lesson.wrong++;
    lesson.hearts--;
    if (word) {
      demote(progress, word);
      lesson.failed.add(word.id);
    }
    lesson.queue.push(
      word ? { type: question.type, w: word, again: true } : { ...question, again: true }
    );
    return { gain: 0 };
  }
  lesson.combo++;
  lesson.right++;
  const gain = lesson.combo >= 3 ? 15 : 10;
  lesson.xp += gain;
  if (word && !lesson.failed.has(word.id)) promote(progress, word);
  return { gain };
}
function completeLesson(lesson, progress, owner, writer, passed, date, kanjiRules) {
  if (lesson.finished || lesson.owner !== owner || lesson.epoch !== progress.epoch) return null;
  lesson.finished = true;
  const { kanji, topicId } = lesson;
  if (
    kanji &&
    passed &&
    kanji.done < kanjiRules.count &&
    kanjiRules.progress(progress.passed, kanji.entry.char) === kanji.done
  )
    progress.passed[kanjiRules.key(kanji.entry.char, kanji.stage)] = date;
  creditXp(progress, writer, lesson.xp, date);
  const extended = passed && !progress.days[date];
  if (passed) progress.days[date] = 1;
  const clean = passed && lesson.wrong === 0;
  const wasDone = !!progress.passed[topicId];
  if (lesson.kind === 'topic' && topicId && clean && !wasDone) progress.passed[topicId] = date;
  return {
    clean,
    wasDone,
    extended,
    accuracy: Math.round((lesson.right / Math.max(1, lesson.right + lesson.wrong)) * 100),
  };
}

function introduceWord(lesson, progress, word) {
  lesson.answered = true;
  lesson.introN++;
  if (progress.words[word.id]) return false;
  progress.words[word.id] = { b: 0, due: today(), t: Date.now() };
  return true;
}

export { kanaText, introduceWord, builtOk, recordAnswer, completeLesson };
