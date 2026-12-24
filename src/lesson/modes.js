import { t } from '../core/locale.js';
import { pickWeak } from './plan.js';
import { startLesson } from './start.js';

const modeLabels = {
  mixed: () => t('practiceMixed'),
  listen: () => t('practiceListen'),
  dictation: () => t('practiceDictation'),
  translate: () => t('practiceTranslate'),
  reading: () => t('practiceReading'),
  pair: () => t('practiceSimilar'),
};
function startMode(mode, pool) {
  const words = pickWeak(pool, 8),
    title = modeLabels[mode]();
  if (mode === 'mixed') return startLesson(words, { title: t('tDict'), kind: 'custom', pool });
  const queue = words.map((w) => ({ type: mode, w }));
  startLesson(words, { title, kind: 'mode', mode, pool, queue });
}

export { startMode, modeLabels };
