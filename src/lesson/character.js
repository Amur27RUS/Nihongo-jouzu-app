import { t, lang } from '../core/locale.js';
import { qEl } from './chrome.js';
import { el } from '../ui/dom.js';
import { mountKanjiPad } from './handwriting.js';
import { resolve } from './feedback.js';
import { canSpeak, sayBtn, speak } from '../ui/sound.js';
import { wordsOf, kanjiGroups } from '../core/course.js';
import { activeLesson } from './state.js';
import { shuffle, graphemes } from '../core/utils.js';
import { renderOptions, renderBuild } from './controls.js';

function renderCharacterTask(q, heading) {
  if (q.type === 'characterWrite') {
    heading.append(
      t(
        { trace: 'kanjiTrace', guided: 'kanjiGuided', missing: 'kanjiMissing', write: 'kanjiWrite' }[
          q.mode
        ]
      )
    );
    qEl.append(el('div', 'sub', q.hint));
    mountKanjiPad(qEl, q, () => resolve(true, q));
    return;
  }
  if (q.type === 'characterListen' && !canSpeak) {
    q.type = 'characterChoice';
    q.answer = q.sound;
  }
  const building = q.type === 'characterBuild',
    listening = q.type === 'characterListen';
  heading.append(
    t(
      listening
        ? 'kanjiListen'
        : building
          ? 'qBuild'
          : q.context
            ? 'kanjiContext'
            : q.japanese
              ? 'qKanji'
              : 'kanjiMeaning'
    )
  );
  const prompt = el('div', 'prompt character-prompt'),
    main = el('div', 'prompt-main'),
    text = el('div', 'big');
  text.lang = 'ja';
  if (q.context && q.context.includes(q.text)) {
    const i = q.context.indexOf(q.text);
    text.classList.add('sent', 'kanji-context');
    text.append(q.context.slice(0, i), el('mark', '', q.text), q.context.slice(i + q.text.length));
  } else text.textContent = q.text;
  if (!listening) {
    main.append(text);
    prompt.append(main);
  }
  const audio = q.sound && sayBtn(q.sound);
  if (audio) prompt.append(audio);
  qEl.append(prompt);
  if (listening) {
    speak(q.sound);
    const words = wordsOf(activeLesson.kanji.lesson.id).filter((w) => w.kanji && w.kana !== q.sound);
    const distractors = [
      ...new Set(
        [...q.alternatives, ...shuffle(words).map((w) => w.kanji)].filter((x) => x !== q.answer)
      ),
    ].slice(0, 3);
    q.opts ??= shuffle([q.answer, ...distractors]);
    renderOptions(q.opts, true, true, false);
    return;
  }
  if (building) {
    const target = graphemes(q.answer);
    const extras = shuffle(
      wordsOf(activeLesson.kanji.lesson.id).flatMap((w) => graphemes(w.kana))
    ).filter((g) => !target.includes(g) && /^[ぁ-ゖァ-ヺー]+$/.test(g));
    return renderBuild(q, target, [...new Set(extras)].slice(0, 3), false);
  }
  const other = q.japanese
    ? wordsOf(activeLesson.kanji.lesson.id)
        .filter((w) => w.kanji !== q.text)
        .map((w) => w.kana)
    : kanjiGroups.flatMap((g) => g.entries.map((e) => e.meaning[lang()]));
  const similar = q.japanese
    ? (activeLesson.kanji.lesson.drills || [])
        .flatMap((d) => d.items || [])
        .filter((x) => x.jp === q.text && x.a === q.answer)
        .flatMap((x) => x.w || [])
    : [];
  const distractors = [
    ...new Set([...similar, ...shuffle(other)].filter((answer) => answer !== q.answer)),
  ].slice(0, 3);
  q.opts ??= shuffle([q.answer, ...distractors]);
  renderOptions(q.opts, q.japanese, q.japanese && q.opts.every((o) => o.length <= 6), q.japanese);
}

export { renderCharacterTask };
