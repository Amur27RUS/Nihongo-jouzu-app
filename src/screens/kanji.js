import { el, action, $ } from '../ui/dom.js';
import { KANJI, kanjiGroups } from '../core/course.js';
import { progressState } from '../core/session.js';
import { t, lessonName, lang } from '../core/locale.js';
import { kanjiProgress } from '../ui/progress.js';
import { show } from '../ui/router.js';
import { bindTurntable } from '../ui/motion.js';
import { sayBtn } from '../ui/sound.js';
import { startKanjiStudy } from '../lesson/start.js';

function kanjiGrid({ lesson, entries }) {
  const grid = el('div', 'kanji-grid');
  for (const entry of entries) {
    const done = KANJI.progress(progressState.passed, entry.char);
    const button = action('', () => introduceKanji(entry, lesson), 'kanji-tile');
    const glyph = el('span', 'jp', entry.char);
    glyph.lang = 'ja';
    button.setAttribute('aria-haspopup', 'dialog');
    button.setAttribute('aria-label', t('kanjiProgress', entry.char, done, KANJI.count));
    button.dataset.state = done === KANJI.count ? 'mastered' : done ? 'learning' : 'new';
    button.append(glyph, kanjiProgress(done));
    grid.append(button);
  }
  return grid;
}
function renderKanjiCatalog() {
  const groups = $('kanjiGroups');
  groups.replaceChildren();
  for (const group of kanjiGroups) {
    const section = el('section', 'kanji-group'),
      header = el('div', 'kanji-group-head');
    const mastered = group.entries.filter(
      (e) => KANJI.progress(progressState.passed, e.char) === KANJI.count
    ).length;
    const total = group.entries.length;
    const label = mastered ? t('kanjiLearnedCount', mastered, total) : t('kanjiSize', total);
    header.append(el('h2', '', lessonName(group.lesson)), el('p', 'legend', label));
    section.append(header, kanjiGrid(group));
    groups.append(section);
  }
}
function openKanjiCatalog(focusChar) {
  renderKanjiCatalog();
  show('kanjiCatalog');
  if (focusChar) {
    [...$('kanjiGroups').querySelectorAll('button')]
      .find((b) => b.firstChild.textContent === focusChar)
      ?.focus({ preventScroll: true });
  }
}
const resetFlashcard = bindTurntable($('kanjiIntro'), $('flashcard'), $('flashcardBody'), {
  flip: true,
});
function introduceKanji(entry, lesson) {
  const dialog = $('kanjiIntro');
  $('introSign').textContent = entry.char;
  $('flashLesson').textContent = lessonName(lesson);
  const done = KANJI.progress(progressState.passed, entry.char);
  const review = done === KANJI.count;
  $('introHeading').textContent = review ? t('kanjiReview') : t('kanjiSession', done + 1, KANJI.count);
  $('introStart').textContent = review ? t('kanjiRepeat') : t(done ? 'cont' : 'start');
  $('flashMeter').replaceChildren(kanjiProgress(done));
  $('introMeaning').textContent = entry.meaning[lang()];
  $('introReadings').textContent = entry.readings;
  const word =
    entry.basic.text === entry.char
      ? entry.terms.find((term) => term.text !== entry.char) || entry.basic
      : entry.basic;
  const label = el('span', 'jp');
  const arrow = el('span', 'reading-arrow', '→');
  arrow.setAttribute('aria-hidden', 'true');
  label.append(el('span', '', word.text), arrow, el('span', '', word.kana));
  label.lang = 'ja';
  const example = $('introExample');
  example.replaceChildren(label);
  const audio = sayBtn(word.kana);
  if (audio) {
    audio.setAttribute('aria-label', t('say') + ' ' + word.kana);
    example.append(audio);
  }
  $('introStart').onclick = () => {
    dialog.close();
    startKanjiStudy(entry, lesson);
  };
  dialog.showModal();
  resetFlashcard();
}

export { kanjiGrid, renderKanjiCatalog, openKanjiCatalog };
