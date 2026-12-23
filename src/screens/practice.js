import { dictWords } from './dictionary.js';
import { bottomPanel } from '../ui/dialogs.js';
import { t } from '../core/locale.js';
import { showKanji } from '../core/study.js';
import { WORDS } from '../core/course.js';
import { action, el, $ } from '../ui/dom.js';
import { modeLabels, startMode } from '../lesson/modes.js';
import { canSpeak } from '../ui/sound.js';

function modePanel() {
  const pool = dictWords(),
    modal = bottomPanel(t('practiceMode'));
  for (const id of ['mixed', 'listen', 'dictation', 'translate', 'reading']) {
    const audio = ['listen', 'dictation'].includes(id);
    const eligible = pool.filter((w) => {
      if (id === 'reading') return showKanji(w) && /\p{Script=Han}/u.test(w.kanji);
      if (audio) return !WORDS.some((x) => x.kana === w.kana && x.gl !== w.gl);
      return true;
    });
    const b = action(
      modeLabels[id](),
      () => {
        modal.close();
        startMode(id, eligible);
      },
      'btn mode'
    );
    const info =
      audio && !canSpeak
        ? t('audioUnavailable')
        : !eligible.length
          ? t('noEligibleWords')
          : t('wordsN', Math.min(8, eligible.length));
    b.disabled = !eligible.length || (audio && !canSpeak);
    b.append(el('small', '', info));
    modal.append(b);
  }
  modal.showModal();
}

$('dTrain').onclick = modePanel;
