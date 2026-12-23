import { t } from '../core/locale.js';
import { el } from '../ui/dom.js';
import { sayBtn, speak } from '../ui/sound.js';
import { qEl, act, setFoot, head, animateQuestionEntrance } from './chrome.js';
import { renderOptions, renderMatch, renderBuild } from './controls.js';
import { shuffle, graphemes } from '../core/utils.js';
import { modeLabels } from './modes.js';
import { homophoneContext } from '../core/usage.js';
import { activeLesson } from './state.js';
import { distract } from './plan.js';
import { kanaText, introduceWord } from './scoring.js';
import { renderCharacterTask } from './character.js';
import { showKanji, hintKanji } from '../core/study.js';
import { dots } from '../ui/progress.js';
import { WORDS } from '../core/course.js';
import { progressState } from '../core/session.js';
import { save } from '../core/sync.js';
import { addExample } from '../ui/examples.js';

function renderDialogue(q, kind) {
  const w = q.w;
  kind.append(t('replyPrompt'));
  const line = el('div', 'dialogue-line'),
    play = sayBtn(w.question);
  line.append(el('span', 'jp', w.question));
  if (play) line.append(play);
  qEl.append(line);
  q.answer = w.answer;
  renderOptions(shuffle([w.answer, ...w.wrong]), true, false, false);
  speak(w.question);
}

function renderMode(q, kind) {
  const w = q.w,
    type = q.type,
    audio = type === 'listen' || type === 'dictation';
  const prompt = el('div', 'mode-prompt');
  kind.append(modeLabels[type]());
  qEl.append(prompt);
  if (audio) {
    const replay = sayBtn(w.kana);
    replay.setAttribute('aria-label', t('playWord'));
    prompt.append(replay, el('small', '', t('tapToListen')));
    speak(w.kana);
  } else
    prompt.append(
      el(
        'b',
        type === 'translate' ? '' : 'jp',
        type === 'reading' ? w.kanji : type === 'pair' ? w.kana : w.gl
      )
    );
  if (type === 'pair' && homophoneContext(w)) prompt.append(el('span', 'jp', homophoneContext(w)));
  if (type === 'listen' || type === 'pair') {
    q.answer = w.gl;
    q.japanese = false;
    const choices =
      type === 'pair' ? activeLesson.pool.map((x) => x.gl) : [w.gl, ...distract(w, 'gl', 3)];
    return renderOptions(shuffle(choices), false, false, false);
  }
  q.answer = w.kana;
  const input = el('input', 'kana-answer');
  input.lang = 'ja';
  input.autocomplete = 'off';
  input.spellcheck = false;
  input.enterKeyHint = 'done';
  input.placeholder = t('typeKana');
  input.setAttribute('aria-label', input.placeholder);
  input.oninput = () => {
    activeLesson.sel = input.value;
    act.disabled = !kanaText(activeLesson.sel);
  };
  input.onkeydown = (e) => {
    e.stopPropagation();
    if (e.key === 'Enter' && !e.isComposing && e.keyCode !== 229) {
      e.preventDefault();
      act.click();
    }
  };
  qEl.append(input);
  setFoot('', '', '', t('check'), 'check');
}
function renderQuestion() {
  head();
  qEl.parentElement.scrollTop = 0;
  animateQuestionEntrance(activeLesson.i === 0);
  const q = activeLesson.queue[activeLesson.i];
  activeLesson.answered = false;
  activeLesson.sel = null;
  activeLesson.built = null;
  qEl.innerHTML = '';
  const kind = el('h1', 'q-kind');
  if (q.again) kind.append(el('span', 'again', t('retry')));
  qEl.append(kind);
  if (q.type === 'dialogue') return renderDialogue(q, kind);
  if (activeLesson.kind === 'mode') return renderMode(q, kind);
  if (q.type === 'intro') return renderIntro(q, kind);
  if (q.type === 'match') return renderMatch(q, kind);
  if (activeLesson.kanji) return renderCharacterTask(q, kind);
  renderWordTask(q, kind);
}
function renderWordTask(q, kind) {
  if (q.type === 'kanji' && !showKanji(q.w)) q.type = 'ru2jp'; // kanji were switched off after the lesson was built
  const w = q.w,
    prompt = el('div', 'prompt'),
    main = el('div', 'prompt-main'),
    lv = el('div', 'lvl');
  lv.append(dots(w, true));
  main.append(lv);
  let jpOpts = true,
    two = true,
    sayOpts = true;
  if (q.type === 'jp2ru') {
    kind.append(t('qJp'));
    main.append(el('div', 'big', w.kana));
    if (hintKanji(w)) main.append(el('div', 'sub', w.kanji));
    if (homophoneContext(w)) main.append(el('div', 'jp sense', homophoneContext(w)));
    const sb = sayBtn(w.kana);
    if (sb) prompt.append(sb);
    q.answer = w.gl;
    q.opts = q.opts || shuffle([w.gl, ...distract(w, 'gl', 3)]);
    jpOpts = false;
    speak(w.kana);
  } else if (q.type === 'ru2jp') {
    kind.append(t('qRu'));
    main.append(el('div', 'ru', w.gl));
    q.answer = w.kana;
    q.opts = q.opts || shuffle([w.kana, ...distract(w, 'kana', 3)]);
  } else if (q.type === 'kanji') {
    kind.append(t('qKanji'));
    main.append(el('div', 'big', w.kanji), el('div', 'sub', w.gl));
    q.answer = w.kana;
    q.opts = q.opts || shuffle([w.kana, ...distract(w, 'kana', 3)]);
  } else if (q.type === 'gch') {
    kind.append(w.kind);
    main.append(el('div', 'big sent', w.jp), el('div', 'sub', w.ru));
    q.answer = w.answer;
    q.opts = q.opts || shuffle([w.answer, ...shuffle(w.wrong).slice(0, 3)]);
    two = q.opts.every((o) => o.length <= 4); // Two columns only when every answer fits on one line.
  } else if (q.type === 'order') {
    kind.append(w.kind);
    main.append(el('div', 'ru', w.ru));
    prompt.append(main);
    qEl.append(prompt);
    return renderBuild(q, w.tiles, w.extra || [], true);
  } else {
    kind.append(t('qBuild'));
    main.append(el('div', 'ru', w.gl));
    prompt.append(main);
    qEl.append(prompt);
    const target = graphemes(w.kana);
    const extra = shuffle(
      WORDS.flatMap((x) => graphemes(x.kana)).filter(
        (g) => !target.includes(g) && !/[〜Ｌ0-9A-Za-z]/.test(g)
      )
    )
      .filter((g, i, a) => a.indexOf(g) === i)
      .slice(0, 3);
    q.answer = w.kana;
    return renderBuild(q, target, extra, false);
  }
  prompt.append(main);
  qEl.append(prompt);
  renderOptions(q.opts, jpOpts, jpOpts && two, sayOpts);
}
function renderIntro(q, kind) {
  const w = q.w;
  if (introduceWord(activeLesson, progressState, w)) save();
  kind.append(t('newWord'));
  const card = el('div', 'intro');
  card.dataset.id = w.id;
  if (w.ex) card.append(el('span', 'ex', '例外'));
  if (showKanji(w)) card.append(el('div', 'kanji', w.kanji));
  card.append(el('div', 'kana', w.kana), el('div', 'romaji', w.romaji), el('div', 'tr', w.gl));
  if (w.nt) card.append(el('div', 'note' + (w.ex ? ' exn' : ''), w.nt));
  const sb = sayBtn(w.kana);
  if (sb) card.append(sb);
  addExample(card, w);
  qEl.append(card, el('p', 'intro-n', t('introN', activeLesson.introN, activeLesson.intros)));
  speak(w.kana);
  setFoot('', '', '', t('gotIt'), 'next');
}
// tiles to tap in order: syllables of a word, or words of a sentence

export { renderQuestion };
