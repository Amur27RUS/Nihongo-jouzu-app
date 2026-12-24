import { $, el, action } from '../ui/dom.js';
import { unitState, show, goHome, goUnit } from '../ui/router.js';
import { startLesson, startSmart } from '../lesson/start.js';
import { t, lessonName, lessonSubtitle, topicName, drillName } from '../core/locale.js';
import { lessonOf, wordsOf, WORDS, DRILLS, kanjiGroups } from '../core/course.js';
import { counts, isDue, percentLearned } from '../core/study.js';
import { segBar, bigRow } from '../ui/progress.js';
import { dialogueItems } from '../core/usage.js';
import { shuffle } from '../core/utils.js';
import { progressState } from '../core/session.js';
import { renderNote } from './notes.js';
import { pickWeak } from '../lesson/plan.js';
import { kanjiGrid } from './kanji.js';

// Keep the buttons mounted across unit changes so the glass surface, drag
// handlers and keyboard focus survive content refreshes.
const unitNav = $('unitTabs');
const unitButtons = [...unitNav.querySelectorAll('button')];
function selectUnitSection(index) {
  unitState.section = index;
  unitButtons.forEach((button, i) => {
    button.setAttribute('aria-pressed', String(i === index));
    $(button.getAttribute('aria-controls')).hidden = i !== index;
  });
}
unitButtons.forEach((button, index) => {
  button.onclick = () => selectUnitSection(index);
});
function updateUnitTabs() {
  for (const button of unitButtons) {
    button.hidden = !$(button.getAttribute('aria-controls')).childElementCount;
  }
  const count = unitButtons.filter((button) => !button.hidden).length;
  unitNav.hidden = count < 2;
  unitNav.style.setProperty('--choices', count);
  selectUnitSection(unitButtons[unitState.section]?.hidden === false ? unitState.section : 0);
}
function lessonTools(body) {
  const selected = new Set(),
    bar = el('div', 'study-tools'),
    controls = el('div', 'switches');
  const train = action(
    '',
    () => startLesson([...selected], { kind: 'custom', pool: [...selected], title: t('cheatsheet') }),
    'btn btn-main'
  );
  function update() {
    train.hidden = !selected.size;
    train.textContent = t('drillPractice') + ' · ' + selected.size;
  }
  for (const [label, cls] of [
    [t('languageJapanese'), 'no-jp'],
    [t('csTranslation'), 'no-gl'],
  ]) {
    body.classList.remove(cls);
    const b = action(label, () => {
      body.classList.remove(cls === 'no-jp' ? 'no-gl' : 'no-jp');
      body.classList.toggle(cls);
      [...controls.children].forEach((item) =>
        item.setAttribute('aria-pressed', String(item !== b || !body.classList.contains(cls)))
      );
    });
    b.setAttribute('aria-pressed', 'true');
    controls.append(b);
  }
  update();
  bar.append(controls, train);
  body.append(bar);
  return (word, row) => {
    const check = el('input');
    check.type = 'checkbox';
    check.setAttribute('aria-label', word.kana);
    check.onchange = () => {
      if (check.checked) selected.add(word);
      else selected.delete(word);
      update();
    };
    row.firstChild.prepend(check);
  };
}
function renderUnit() {
  const l = lessonOf(unitState.id),
    ws = wordsOf(l.id);
  const body = $('unitWords'),
    grammar = $('unitGrammar'),
    kanji = $('unitKanji');
  body.replaceChildren();
  grammar.replaceChildren();
  kanji.replaceChildren();
  $('uTitle').textContent = lessonName(l);
  $('uSub').textContent = lessonSubtitle(l);
  const c = counts(ws),
    due = ws.filter(isDue).length,
    panel = el('div', 'panel all'),
    hd = el('div', 'nm'),
    go = el('button', 'btn btn-main');
  hd.append(el('span', '', t('vocabularyProgress')), el('small', '', percentLearned(ws) + '%'));
  go.type = 'button';
  go.id = 'uGo';
  go.textContent = due ? t('unitReview', due) : c.fresh ? t('unitLearn') : t('unitTrain');
  go.onclick = () => startSmart(l.id);
  panel.append(
    hd,
    segBar(ws),
    el(
      'span',
      'meta',
      [
        [t('fDone'), c.done],
        [t('wordsLearning'), c.part],
        [t('fNew'), c.fresh],
      ]
        .filter((x) => x[1])
        .map((x) => x.join(' '))
        .join(' · ')
    ),
    go
  );
  const reference = bigRow(
    'note-btn',
    '辞',
    t('cheatsheet'),
    t('wordsN', ws.length),
    null,
    '',
    false,
    () => {
      renderCheatsheet();
      show('cheatsheet');
      $('cheatsheet').querySelector('.scroll').scrollTop = 0;
    }
  );
  reference.id = 'uCheatsheet';
  body.append(panel, reference);
  const dialogue = dialogueItems(l.id);
  if (dialogue.length) {
    const title = t('miniDialogues');
    const row = bigRow(
      'dialogue-start',
      '話',
      title,
      counts(dialogue).done + ' / ' + dialogue.length,
      dialogue,
      '',
      false,
      () => startLesson(shuffle(dialogue), { kind: 'custom', pool: dialogue, title })
    );
    row.id = 'uDialogue';
    body.append(row);
  }
  body.append(el('p', 'sec', t('byTopic')));
  l.topics.forEach((tp) => {
    const tw = WORDS.filter((w) => w.topic === tp.id),
      tc = counts(tw),
      done = !!progressState.passed[tp.id];
    const td = tw.filter(isDue).length;
    const row = bigRow(
      done ? 'passed' : '',
      tp.glyph,
      topicName(tp),
      `${tc.done} / ${tw.length}`,
      tw,
      '',
      done,
      () => startLesson(shuffle(tw), { title: topicName(tp), kind: 'topic', topicId: tp.id, pool: tw }),
      td ? t('dueBadge', td) : ''
    );
    row.setAttribute('aria-label', t('topicAria', topicName(tp), tc.done, tw.length, td, done));
    row.dataset.topic = tp.id;
    body.append(row);
  });
  if (l.notes) {
    const row = bigRow(
      'note-btn',
      '文',
      t('notesBtn'),
      t('notesN', l.notes.length),
      null,
      '',
      false,
      () => {
        renderNote();
        show('note');
      }
    );
    row.id = 'uNote';
    grammar.append(row);
  }
  (l.drills || []).forEach((d) => {
    const items = DRILLS[d.id],
      dc = counts(items);
    const row = bigRow(
      'drill',
      d.glyph,
      drillName(d),
      `${dc.done} / ${items.length}`,
      items,
      '',
      false,
      () => startLesson(pickWeak(items, 8), { title: drillName(d), kind: 'custom', pool: items })
    );
    row.dataset.drill = d.id;
    grammar.append(row);
  });
  const group = kanjiGroups.find((g) => g.lesson.id === l.id);
  if (group) kanji.append(kanjiGrid(group));
  updateUnitTabs();
}
function renderCheatsheet() {
  const lesson = lessonOf(unitState.id),
    body = $('csBody');
  body.replaceChildren();
  const selectable = lessonTools(body);
  $('csLesson').textContent = lessonName(lesson) + ' · ' + t('wordsN', wordsOf(lesson.id).length);
  lesson.topics.forEach((topic) => {
    const table = el('table', 'vocab-table'),
      head = el('thead'),
      header = el('tr'),
      rows = el('tbody');
    const section = el('section', 'vocab-topic'),
      title = el('h2', 'vocab-title', topicName(topic));
    title.id = 'cs-topic-' + topic.id;
    table.setAttribute('aria-labelledby', title.id);
    ['csWord', 'csTranslation'].forEach((key) => {
      const cell = el('th', '', t(key));
      cell.scope = 'col';
      header.append(cell);
    });
    head.append(header);
    WORDS.filter((word) => word.lesson === lesson.id && word.topic === topic.id).forEach((word) => {
      const row = el('tr'),
        written = el('td'),
        wordText = el('strong', '', word.kanji || word.kana);
      wordText.lang = 'ja';
      written.append(wordText);
      if (word.kanji && word.kanji !== word.kana) {
        const reading = el('small', '', word.kana);
        reading.lang = 'ja';
        written.append(reading);
      }
      const roman = el('small', '', word.romaji);
      roman.lang = 'ja-Latn';
      written.append(roman);
      row.append(written, el('td', '', word.gl));
      selectable(word, row);
      rows.append(row);
    });
    table.append(head, rows);
    const block = el('div', 'vocab-block');
    block.append(table);
    section.append(title, block);
    body.append(section);
  });
}

$('uBack').onclick = goHome;
$('csBack').onclick = () => goUnit();

export { renderUnit, renderCheatsheet };
