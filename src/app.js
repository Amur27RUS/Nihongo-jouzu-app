import { configureViews, screen, goHome, refresh, tabButtons, show, goUnit } from './ui/router.js';
import { renderQuestion } from './lesson/questions.js';
import { renderHome } from './screens/home.js';
import { renderProfile } from './profile/profile.js';
import { renderDict } from './screens/dictionary.js';
import { renderUnit, renderCheatsheet } from './screens/unit.js';
import { renderKanjiCatalog, openKanjiCatalog } from './screens/kanji.js';
import { clearResult } from './lesson/results.js';
import { activeLesson, clearLesson } from './lesson/state.js';
import { storageKey, progressState, observeStorage, persist } from './core/session.js';
import { $ } from './ui/dom.js';
import { observeSync, setSync } from './core/sync.js';
import { renderSync } from './profile/sync-status.js';
import {
  reconnect,
  expireSession,
  activateAccount,
  renderAccount,
  initSync,
} from './profile/account.js';
import { claimWriter } from './core/writer.js';
import { stGo } from './screens/notes.js';
import { act, qEl } from './lesson/chrome.js';
import { DRILLS, WORDS } from './core/course.js';
import { localizeWords, applyStatic } from './core/locale.js';

import './screens/practice.js';
import './lesson/navigation.js';
import { initGlass } from './glass.js';
import './profile/dust.js';

configureViews({
  lesson: renderQuestion,
  home: renderHome,
  profile: renderProfile,
  dict: renderDict,
  unit: renderUnit,
  cheatsheet: renderCheatsheet,
  kanjiCatalog: renderKanjiCatalog,
  openKanjiCatalog,
  clearResult,
});
function refreshProgress() {
  if (
    (screen === 'lesson' || screen === 'result') &&
    (activeLesson.owner !== storageKey || activeLesson.epoch !== progressState.epoch)
  ) {
    document.querySelectorAll('dialog[open]').forEach((dialog) => dialog.close());
    document.querySelector('.streak-bg')?.remove();
    clearLesson();
    goHome();
    return;
  }
  refresh();
}
observeStorage((saved) => {
  $('storageWarning').hidden = saved;
});
observeSync({
  status: renderSync,
  reconnect,
  expired: expireSession,
  progress: refreshProgress,
  changed(data) {
    const home = screen === 'home';
    activateAccount(data);
    if (home) goHome();
  },
});
claimWriter();
addEventListener('pageshow', (event) => {
  if (event.persisted) {
    claimWriter();
    reconnect();
  }
});
tabButtons.forEach((b, index) => {
  b.onclick = () => {
    if (screen === b.dataset.tab) return;
    const previous = tabButtons.findIndex((tab) => tab.hasAttribute('aria-current'));
    if (b.dataset.tab === 'dict') {
      renderDict();
      show('dict');
    } else if (b.dataset.tab === 'profile') {
      renderProfile();
      show('profile');
    } else if (b.dataset.tab === 'kanjiCatalog') openKanjiCatalog();
    else goHome();
    if (index !== previous) $(screen).dataset.tabEntry = index < previous ? 'back' : 'forward';
  };
});
addEventListener('keydown', (e) => {
  if (document.querySelector('dialog[open]')) return;
  if (screen === 'cheatsheet' && e.key === 'Escape') {
    goUnit();
    return;
  }
  if (screen === 'note') {
    if (e.key === 'ArrowRight' || e.key === ' ') {
      e.preventDefault();
      stGo(1);
    } else if (e.key === 'ArrowLeft') stGo(-1);
    else if (e.key === 'Escape') goUnit();
    return;
  }
  if (screen !== 'lesson') return;
  const onBtn = e.target.closest && e.target.closest('button');
  if (e.key === 'Enter' && !onBtn) {
    e.preventDefault();
    if (!act.hidden && !act.disabled) act.click();
    return;
  }
  if (activeLesson.answered) return;
  if (/^[1-4]$/.test(e.key)) {
    const b = qEl.querySelectorAll('.opt')[+e.key - 1];
    if (b) b.click();
  }
  if (e.key === 'Backspace' && activeLesson.built && activeLesson.built.length && activeLesson.redraw) {
    e.preventDefault();
    activeLesson.built.pop();
    activeLesson.redraw();
  }
});
if (location.hash === '#debug')
  window.__tango = { L: activeLesson, DRILLS, WORDS, state: () => progressState }; // for automated checks
persist();
localizeWords();
applyStatic();
initGlass();
setSync('local');
renderAccount();
renderHome();
initSync().catch(() => setSync('error'));
