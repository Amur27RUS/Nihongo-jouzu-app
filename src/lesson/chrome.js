import { $, el } from '../ui/dom.js';
import { activeLesson } from './state.js';
import { t } from '../core/locale.js';
import { calm } from '../ui/motion.js';
import { PREF, setPreference } from '../core/storage.js';

const qEl = $('q'),
  foot = $('foot'),
  msg = $('msg'),
  act = $('act');
function head() {
  // every task is answered right exactly once (a miss is repeated), so the bar never moves back
  const progress = $('prog');
  progress.classList.toggle('on-fire', activeLesson.combo >= 4);
  progress.parentElement.setAttribute('aria-valuemax', activeLesson.total);
  progress.parentElement.setAttribute('aria-valuenow', activeLesson.right);
  progress.style.transform = 'scaleX(' + activeLesson.right / activeLesson.total + ')';
  const current = activeLesson.queue[activeLesson.i];
  $('count').textContent =
    current?.type === 'intro'
      ? t('lessonIntro') + ' · ' + (activeLesson.introN + 1) + ' / ' + activeLesson.intros
      : current?.again
        ? t('lessonRetry') + ' · ' + (activeLesson.total - activeLesson.right)
        : t('lessonPractice') + ' · ' + activeLesson.right + ' / ' + activeLesson.total;
  $('heartsN').textContent = activeLesson.hearts;
  $('hearts').setAttribute('aria-label', t('heartsLeft', activeLesson.hearts));
  $('combo').textContent = activeLesson.combo >= 3 ? t('combo', activeLesson.combo) : '';
}
function setFoot(kind, title, sub, label, action) {
  foot.className = 'l-foot' + (kind ? ' ' + kind : '');
  msg.innerHTML = '';
  msg.parentElement.scrollTop = 0;
  if (title) msg.append(el('b', '', title));
  if (sub) msg.append(sub instanceof Node ? sub : el('span', '', sub));
  act.hidden = !label;
  act.textContent = label || '';
  activeLesson.action = action;
  act.disabled = action === 'check';
}
let questionEntrance;
function animateQuestionEntrance(first) {
  questionEntrance?.cancel();
  if (calm()) return;
  questionEntrance = qEl.animate(
    [
      { opacity: first ? 0.76 : 0.91, transform: first ? 'translateY(5px)' : 'translateX(9px)' },
      { opacity: 1, transform: 'none' },
    ],
    { duration: first ? 190 : 155, easing: 'cubic-bezier(.2,.8,.25,1)' }
  );
}
function renderLessonSettings() {
  $('lessonSound').textContent = t('sound') + ': ' + t(PREF.sound ? 'on' : 'off');
  $('lessonSound').setAttribute('aria-pressed', String(!!PREF.sound));
  $('lessonKanji').textContent = t('kanji') + ': ' + t(PREF.kanji ? 'on' : 'off');
  $('lessonKanji').setAttribute('aria-pressed', String(!!PREF.kanji));
}
$('nativeAppSettings').hidden = !window.webkit?.messageHandlers?.nihongoUI;
$('nativeAppSettings').onclick = () =>
  window.webkit?.messageHandlers?.nihongoUI?.postMessage('settings');
$('lessonSettings').onclick = () => {
  const bridge = window.webkit?.messageHandlers?.nihongoUI;
  if (bridge) {
    bridge.postMessage('settings');
    return;
  }
  renderLessonSettings();
  $('lessonSettingsDialog').showModal();
};
$('lessonSound').onclick = () => {
  setPreference('sound', !PREF.sound);
  renderLessonSettings();
};
$('lessonKanji').onclick = () => {
  setPreference('kanji', PREF.kanji === false);
  renderLessonSettings();
};
$('lessonSettingsClose').onclick = () => $('lessonSettingsDialog').close();

export { setFoot, qEl, act, head, animateQuestionEntrance };
