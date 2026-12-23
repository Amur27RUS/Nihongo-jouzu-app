import { COURSE } from '../core/course.js';
import { $ } from './dom.js';
import { activeLesson } from '../lesson/state.js';

let screen = 'home';
const unitState = { id: COURSE[0].id };
const tabButtons = [...document.querySelectorAll('#tabs button')];
let views;
function openLesson() {
  show('lesson');
  views.lesson();
}
function configureViews(renderers) {
  views = renderers;
}
function refresh() {
  if (screen === 'lesson' || screen === 'result') return;
  views[screen]?.();
}
function goHome() {
  views.home();
  show('home');
}
function goProfile(reset = false) {
  views.profile(reset);
  show('profile');
}
function show(id) {
  if (id !== 'result') views.clearResult();
  delete $(screen).dataset.tabEntry;
  document.documentElement.classList.toggle('lesson-active', id === 'lesson');
  screen = id;
  ['home', 'unit', 'cheatsheet', 'kanjiCatalog', 'note', 'dict', 'profile', 'lesson', 'result'].forEach(
    (s) => {
      $(s).hidden = s !== id;
    }
  );
  $('tabs').hidden = id === 'lesson' || id === 'result' || id === 'note';
  const tab = ['dict', 'profile', 'kanjiCatalog'].includes(id) ? id : 'home';
  $('tabs').style.setProperty(
    '--tab-index',
    tabButtons.findIndex((b) => b.dataset.tab === tab)
  );
  tabButtons.forEach((b) => {
    if (b.dataset.tab === tab) b.setAttribute('aria-current', 'page');
    else b.removeAttribute('aria-current');
  });
}
function goUnit(id) {
  if (id) {
    unitState.id = id;
    unitState.section = 0;
  }
  views.unit();
  show('unit');
  if (id) $('unit').querySelector('.scroll').scrollTop = 0;
}
function goBack() {
  if (activeLesson.kanji && activeLesson.origin !== 'unit') {
    views.openKanjiCatalog(activeLesson.kanji.entry.char);
    return;
  }
  if (activeLesson.origin === 'cheatsheet') {
    views.cheatsheet();
    show('cheatsheet');
  } else if (activeLesson.origin === 'unit') goUnit();
  else if (activeLesson.origin === 'dict') {
    views.dict();
    show('dict');
  } else goHome();
}

export {
  goProfile,
  refresh,
  goUnit,
  unitState,
  show,
  goHome,
  screen,
  openLesson,
  goBack,
  configureViews,
  tabButtons,
};
