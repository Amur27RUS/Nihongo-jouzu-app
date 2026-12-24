import { screen, goBack } from '../ui/router.js';
import { lessonIsCurrent, activeLesson } from './state.js';
import { finish } from './results.js';
import { renderQuestion } from './questions.js';
import { act } from './chrome.js';
import { check } from './feedback.js';
import { $ } from '../ui/dom.js';
import { sheet } from '../ui/dialogs.js';
import { t } from '../core/locale.js';
import { canSpeak } from '../ui/sound.js';

function next() {
  if (screen !== 'lesson' || !lessonIsCurrent()) return;
  activeLesson.redraw = null;
  activeLesson.i++;
  if (activeLesson.hearts <= 0) return finish(false);
  if (activeLesson.i >= activeLesson.queue.length) return finish(true);
  renderQuestion();
}
act.onclick = () => {
  if (activeLesson.action === 'check') check();
  else if (activeLesson.action === 'next') next();
};
$('quitBtn').onclick = () =>
  sheet(t('quitTitle'), t('quitText'), t('quitYes'), t('quitNo'), () => {
    if (canSpeak)
      try {
        speechSynthesis.cancel();
      } catch (e) {}
    goBack();
  });
