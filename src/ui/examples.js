import { usage } from '../core/usage.js';
import { el } from './dom.js';
import { sayBtn } from './sound.js';
import { t, lang } from '../core/locale.js';

function addExample(card, w) {
  const sample = usage(w);
  if (!sample) return;
  const block = el('div', 'example'),
    audio = sayBtn(sample[0]);
  if (audio) audio.setAttribute('aria-label', t('playExample'));
  block.append(el('span', 'jp', sample[0]), el('small', '', sample[lang() === 'ru' ? 1 : 2]));
  if (audio) block.append(audio);
  card.append(block);
}

export { addExample };
