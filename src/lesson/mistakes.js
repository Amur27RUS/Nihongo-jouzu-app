import { bottomPanel } from '../ui/dialogs.js';
import { t, lang } from '../core/locale.js';
import { storage } from '../core/storage.js';
import { historyKey } from './history.js';
import { WORDS } from '../core/course.js';
import { wordRecord } from '../core/study.js';
import { action, el } from '../ui/dom.js';
import { startMistakes, startLesson } from './start.js';
import { distinction, homophoneContext } from '../core/usage.js';
import { startMode } from './modes.js';

// Device-local history uses the same account and reset boundaries as progress.
function mistakesPanel() {
  const modal = bottomPanel(t('mistTitle')),
    rows = storage.get(historyKey()) || {};
  const missed = WORDS.filter((w) => wordRecord(w)?.m);
  if (missed.length)
    modal.append(
      action(
        t('mistN', missed.length) + ' →',
        () => {
          modal.close();
          startMistakes();
        },
        'btn btn-main'
      )
    );
  modal.append(el('small', 'legend', t('deviceHistory')));
  const words = WORDS.filter((w) => rows[w.id] || wordRecord(w)?.m);
  words.sort((a, b) => (rows[b.id]?.count || 0) - (rows[a.id]?.count || 0));
  for (const w of words) {
    const row = rows[w.id],
      box = el('section', 'error-card');
    box.append(el('b', '', w.kana + ' · ' + w.gl));
    if (row)
      box.append(
        el(
          'small',
          '',
          t('historyErrors') +
            ' · ' +
            row.count +
            '　' +
            new Date(row.last).toLocaleDateString(lang(), { day: 'numeric', month: 'short' })
        )
      );
    const id = Object.entries(row?.pairs || {}).sort((a, b) => b[1] - a[1])[0]?.[0];
    const other = WORDS.find((x) => x.id === id);
    if (other) box.append(el('span', '', t('confusedWith') + ' ' + other.kana + ' · ' + other.gl));
    const tip = distinction(w, other);
    if (tip) box.append(el('div', 'pair-tip', tip));
    const pair = other && w.gl !== other.gl && (w.kana !== other.kana || homophoneContext(w));
    box.append(
      action(
        pair ? t('practicePair') : t('practiceWord'),
        () => {
          modal.close();
          if (pair) startMode('pair', [w, other]);
          else startLesson([w], { kind: 'custom', pool: [w], title: t('tMist') });
        },
        'btn error-go'
      )
    );
    modal.append(box);
  }
  modal.showModal();
}

export { mistakesPanel };
