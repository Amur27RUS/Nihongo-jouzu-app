import { bottomPanel, chooser } from '../ui/dialogs.js';
import { storageKey, progressState, progressVersion } from '../core/session.js';
import { storage, PREF } from '../core/storage.js';
import { el, $ } from '../ui/dom.js';
import { sayBtn } from '../ui/sound.js';
import { showKanji, levelName, isNew, dueText, isDue, wordLevel, wordRecord } from '../core/study.js';
import { addExample } from '../ui/examples.js';
import { t, lessonName, lang, topicName, lessonSubtitle } from '../core/locale.js';
import { WORDS, lessonOf, TOPICS, COURSE, wordsOf } from '../core/course.js';
import { setLessonButton, dots } from '../ui/progress.js';
import { today } from '../core/utils.js';

function wordPanel(w) {
  const modal = bottomPanel(w.kana),
    key = storageKey + ':notes',
    notes = storage.get(key) || {};
  const row = el('div', 'word-head'),
    sound = sayBtn(w.kana);
  row.append(el('b', '', w.gl));
  if (sound) row.append(sound);
  const reading = el('div', 'word-reading', showKanji(w) ? w.kanji + '  ' : '');
  reading.append(w.romaji);
  modal.append(reading, row);
  if (w.nt) modal.append(el('p', '', w.nt));
  addExample(modal, w);
  modal.append(el('p', '', levelName(w) + (isNew(w) ? '' : ' · ' + dueText(w))));
  const field = el('textarea');
  field.maxLength = 500;
  field.placeholder = t('localNote');
  field.setAttribute('aria-label', field.placeholder);
  field.value = notes[w.id] || '';
  field.oninput = () => {
    notes[w.id] = field.value;
    storage.set(key, notes);
  };
  modal.append(field);
  modal.showModal();
}
function filterPanel() {
  const items = FILTERS.map(([id, name, fn]) => [
    id,
    t(name),
    WORDS.filter((w) => inLesson(w) && fn(w)).length,
  ]);
  chooser(
    t('filterTitle'),
    items,
    dictionaryState.f,
    (id) => {
      dictionaryState.f = id;
      dictionaryState.open = null;
      renderDict();
    },
    t('filterLegend')
  );
}
const dictionaryState = { q: '', f: 'all', l: 'all', open: null };
const FILTERS = [
  ['all', 'fAll', () => true],
  ['due', 'fDue', isDue],
  ['new', 'fNew', isNew],
  ['learn', 'fLearn', (w) => !isNew(w) && wordLevel(w) < 3],
  ['done', 'fDone', (w) => wordLevel(w) >= 3],
  ['mis', 'fMis', (w) => !!(wordRecord(w) || {}).m],
];
const norm = (s) => s.toLowerCase().replace(/[’'\s〜~]/g, '');
const inLesson = (w) => dictionaryState.l === 'all' || w.lesson === dictionaryState.l;
function dictWords() {
  const f = FILTERS.find((x) => x[0] === dictionaryState.f)[2],
    q = norm(dictionaryState.q);
  return WORDS.filter(
    (w) =>
      inLesson(w) &&
      f(w) &&
      (!q || [w.kana, w.kanji, w.romaji, w.ru, w.gl].some((x) => norm(x).includes(q)))
  );
}
function chip(box_, label, count, on, onclick) {
  const b = el('button');
  b.type = 'button';
  b.setAttribute('aria-pressed', String(on));
  b.append(label);
  if (count != null) b.append(el('small', '', count));
  b.onclick = onclick;
  box_.append(b);
}
function renderDict() {
  setLessonButton(
    $('dLesson'),
    dictionaryState.l === 'all' ? t('allLessons') : lessonName(lessonOf(dictionaryState.l))
  );
  const fl = $('dFilters');
  fl.innerHTML = '';
  FILTERS.slice(0, 2).forEach(([id, name, fn]) =>
    chip(fl, t(name), WORDS.filter((w) => inLesson(w) && fn(w)).length, dictionaryState.f === id, () => {
      dictionaryState.f = id;
      dictionaryState.open = null;
      renderDict();
    })
  );
  const active = FILTERS.findIndex((f) => f[0] === dictionaryState.f);
  chip(fl, active > 1 ? t(FILTERS[active][1]) : t('filterTitle'), null, active > 1, filterPanel);
  renderDictList();
}

function dictionaryRow(w) {
  const row = el('button', 'd-row');
  row.type = 'button';
  row.dataset.id = w.id;
  row.setAttribute('aria-haspopup', 'dialog');
  const r1 = el('span', 'r1'),
    k = el('span', 'k');
  k.append(
    el('b', '', w.kana),
    el('small', '', [showKanji(w) ? w.kanji : '', isNew(w) ? w.romaji : ''].filter(Boolean).join(' · '))
  );
  r1.append(k, el('span', 'ru', w.gl), dots(w));
  row.append(r1);
  row.onclick = () => wordPanel(w);
  return row;
}
let lastList;
function renderDictList() {
  const key = JSON.stringify([
    storageKey,
    progressState.epoch,
    dictionaryState.q,
    dictionaryState.f,
    dictionaryState.l,
    lang(),
    PREF.kanji,
    today(),
    progressVersion,
  ]);
  if (key === lastList) return;
  const ws = dictWords(),
    list = document.createDocumentFragment();
  if (!ws.length) list.append(el('p', 'd-empty', dictionaryState.q ? t('noFound') : t('noWords')));
  TOPICS.forEach((tp) => {
    const g = ws.filter((w) => w.topic === tp.id);
    if (!g.length) return;
    const group = el('div', 'd-topic');
    group.style.setProperty('--estimated-height', 44 + g.length * 73 + 'px');
    list.append(group);
    group.append(
      el('p', 'd-group', `${lessonName(lessonOf(tp.lesson))} · ${topicName(tp)} · ${g.length}`)
    );
    g.forEach((w) => {
      group.append(dictionaryRow(w));
    });
  });
  $('dList').replaceChildren(list);
  lastList = key;
  $('dFoot').hidden = !ws.length;
  $('dTrain').textContent = t('train', Math.min(8, ws.length), ws.length);
}
$('dLesson').onclick = () =>
  chooser(
    t('pickLesson'),
    [
      ['all', t('allLessons'), t('wordsN', WORDS.length)],
      ...COURSE.map((l) => [l.id, lessonName(l), `${lessonSubtitle(l)} · ${wordsOf(l.id).length}`]),
    ],
    dictionaryState.l,
    (v) => {
      dictionaryState.l = v;
      dictionaryState.open = null;
      renderDict();
    }
  );
$('dq').oninput = (e) => {
  dictionaryState.q = e.target.value;
  dictionaryState.open = null;
  renderDictList();
};

export { dictWords, renderDict };
