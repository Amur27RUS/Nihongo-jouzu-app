import { $, el, action } from '../ui/dom.js';
import { account, authVerified, progressState, storageKey } from '../core/session.js';
import { lang, t } from '../core/locale.js';
import { dayKey } from '../core/utils.js';
import { xpOn, counts } from '../core/study.js';
import { WORDS, kanjiGroups, KANJI, TOPICS } from '../core/course.js';
import { storage } from '../core/storage.js';
import { dialogClose } from '../ui/dialogs.js';
import { bindTurntable } from '../ui/motion.js';

function milestones() {
  const root = $('milestones');
  root.replaceChildren();
  if (!account || !authVerified) return;
  root.append(activityPanel());
  const awards = awardProgress();
  renderAwards(root, awards);
  renderCoins(awards);
}
function activityPanel() {
  const grid = el('div', 'activity'),
    panel = el('section', 'panel history');
  const format = new Intl.DateTimeFormat(lang(), { day: 'numeric', month: 'short' });
  const date = new Date(),
    offset = 7 * 19 + ((date.getDay() + 6) % 7);
  date.setDate(date.getDate() - offset);
  const caption = el('small', '');
  for (let i = 0; i <= offset; i++) {
    const k = dayKey(date),
      xp = xpOn(k),
      n = xp >= 100 ? 4 : xp >= 50 ? 3 : xp ? 2 : progressState.days[k] ? 1 : 0;
    const label = format.format(date) + ' · ' + (xp ? xp + ' XP' : n ? t('activityLesson') : '—');
    const cell = action('', () => (caption.textContent = label), 'day');
    cell.title = label;
    cell.setAttribute('aria-label', label);
    cell.dataset.level = n;
    grid.append(cell);
    date.setDate(date.getDate() + 1);
    if (i === offset) caption.textContent = label;
  }
  panel.append(el('b', '', t('activityWeeks')), grid, caption);
  return panel;
}
function awardProgress() {
  const days = Object.keys(progressState.days).sort();
  let best = 0,
    run = 0,
    previous = 0;
  for (const k of days) {
    const stamp = Date.parse(k);
    run = stamp - previous === 86400000 ? run + 1 : 1;
    best = Math.max(best, run);
    previous = stamp;
  }
  const learned = counts(WORDS).done,
    signs = kanjiGroups
      .flatMap((g) => g.entries)
      .filter((e) => KANJI.progress(progressState.passed, e.char) === KANJI.count).length;
  const awards = [
    ['初', t('badgeFirst'), days.length, 1],
    ['四', t('badgeFourDays'), best, 4],
    ['百', t('wordsN', 100), learned, 100],
    ['漢', t('badgeKanji'), signs, 10],
    [
      '完',
      t('badgePerfect'),
      Math.max(
        Number(storage.get(storageKey + ':perfect:' + progressState.epoch)) || 0,
        TOPICS.filter((tp) => progressState.passed[tp.id]).length
      ),
      10,
    ],
    ['月', t('badgeMonth'), best, 30],
    ['達', t('badgeCourse'), learned, WORDS.length],
  ];
  const badgeKey = storageKey + ':earned:' + progressState.epoch;
  const earned = new Set(storage.get(badgeKey) || []);
  for (const entry of awards) {
    if (entry[2] >= entry[3]) earned.add(entry[0]);
    if (earned.has(entry[0])) entry[2] = entry[3];
  }
  storage.set(badgeKey, [...earned]);
  return awards;
}
function awardIcon(sign, unlocked) {
  const icon = el('b', 'award-icon jp' + (unlocked ? ' unlocked' : ''), sign);
  icon.setAttribute('aria-hidden', 'true');
  return icon;
}
function awardRow([sign, label, value, goal]) {
  const won = value >= goal;
  const row = el('div', 'award' + (won ? ' new' : ''));
  const info = el('div', 'award-info'),
    top = el('div', 'award-name');
  top.append(el('strong', '', label), el('small', '', won ? t('badgeEarned') : value + ' / ' + goal));
  info.append(top);
  if (!won) {
    const meter = el('progress');
    meter.max = goal;
    meter.value = value;
    meter.setAttribute('aria-label', label);
    info.append(meter);
  }
  row.append(awardIcon(sign, won), info);
  return row;
}
const awardTray = $('profileAwards');
const nameLine = awardTray.parentElement;
const alignAwards = new ResizeObserver(() => {
  if (!nameLine.clientWidth) return;
  const room = (nameLine.clientWidth - $('profileLogin').offsetWidth) / 2;
  nameLine.classList.toggle('wrap-awards', awardTray.offsetWidth + 6 > room);
});
[nameLine, $('profileLogin'), awardTray].forEach((node) => alignAwards.observe(node));

function hideAwardTip() {
  $('awardTip').hidden = true;
  $('profileAwards').querySelector('[aria-describedby]')?.removeAttribute('aria-describedby');
}
function showAwardTip(button, description) {
  hideAwardTip();
  const tip = $('awardTip');
  tip.textContent = description;
  tip.style.setProperty('--row', button.offsetTop + 'px');
  tip.style.setProperty('--anchor', button.offsetLeft + button.offsetWidth / 2 + 'px');
  tip.hidden = false;
  button.setAttribute('aria-describedby', tip.id);
}
document.addEventListener('pointerdown', (e) => {
  if (!$('awardTip').hidden && !e.target.closest('.award-badge')) hideAwardTip();
});
$('profileAwards').addEventListener('keydown', (e) => {
  if (e.key === 'Escape') hideAwardTip();
});
// Shared pointer capture, momentum and keyboard control for medals and flashcards.
const openMedal = (() => {
  const dialog = $('medalDialog'),
    stage = $('medalSpin'),
    coin = stage.querySelector('.medal');
  dialog.prepend(dialogClose(dialog, 'medalClose'));
  const sides = 72;
  function buildRim() {
    const rim = document.createDocumentFragment();
    for (let i = 0; i < sides; i++) {
      const strip = el('i', 'medal-edge');
      strip.style.transform = 'rotateZ(' + (i * 360) / sides + 'deg) translateY(-.499em) rotateX(90deg)';
      rim.append(strip);
    }
    coin.append(rim);
  }

  const reset = bindTurntable(dialog, stage, coin);
  dialog.onclick = (e) => {
    if (e.target !== dialog) return;
    const r = dialog.getBoundingClientRect();
    if (e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom)
      dialog.close();
  };
  dialog.onclose = hideAwardTip;

  return (sign, title) => {
    hideAwardTip();
    if (!coin.querySelector('.medal-edge')) buildRim();
    $('medalSign').textContent = sign;
    $('medalTitle').textContent = title;
    $('medalDescription').textContent = {
      初: t('badgeFirstInfo'),
      四: t('badgeFourDaysInfo'),
      百: t('badgeWordsInfo'),
      漢: t('badgeKanjiInfo'),
      完: t('badgePerfectInfo'),
      月: t('badgeMonthInfo'),
      達: t('badgeCourseInfo'),
    }[sign];
    stage.setAttribute('aria-label', t('badgeSpin'));
    dialog.showModal();
    reset();
  };
})();

function renderCoins(awards) {
  const tray = awardTray;
  hideAwardTip();
  const earned = awards.filter(([, , value, goal]) => value >= goal);
  const coins = earned.map(([sign, label], index) => {
    const coin = awardIcon(sign, true);
    if (!Array.from(tray.children).some((b) => b.dataset.sign === sign)) {
      coin.classList.add('minted');
      coin.style.animationDelay = index * 45 + 'ms';
    }
    const description =
      {
        百: t('badgeWordsTitle'),
        漢: t('badgeKanjiTitle'),
        達: t('badgeCourseTitle'),
      }[sign] || label;
    const button = action('', () => openMedal(sign, label), 'award-badge');
    button.setAttribute('aria-haspopup', 'dialog');
    button.dataset.sign = sign;
    button.setAttribute('aria-label', label);
    button.append(coin);
    button.onpointerenter = (e) => {
      if (e.pointerType === 'mouse') showAwardTip(button, description);
    };
    button.onpointerleave = (e) => {
      if (e.pointerType === 'mouse') hideAwardTip();
    };
    button.onfocus = () => {
      if (button.matches(':focus-visible')) showAwardTip(button, description);
    };
    button.onblur = hideAwardTip;
    return button;
  });
  tray.replaceChildren(...coins);
}
function renderAwards(root, awards) {
  const won = awards.filter(([, , v, n]) => v >= n);
  const remaining = awards.filter(([, , v, n]) => v < n).sort((a, b) => b[2] / b[3] - a[2] / a[3]);
  const shelf = el('details', 'panel awards'),
    summary = el('summary');
  const top = el('div', 'award-name');
  top.append(el('strong', '', t('badgeHeading')), el('small', '', won.length + ' / ' + awards.length));
  summary.append(top);
  if (remaining.length) {
    summary.append(el('small', 'award-next', t('badgeNext')), awardRow(remaining[0]));
  }
  shelf.append(summary);
  if (won.length) {
    shelf.append(el('p', 'award-section', t('badgeCollection')));
    for (const entry of won) shelf.append(awardRow(entry));
  }
  if (remaining.length > 1) {
    shelf.append(el('p', 'award-section', t('badgeMore')));
    for (const entry of remaining.slice(1)) shelf.append(awardRow(entry));
  }
  root.append(shelf);
}

export { hideAwardTip, milestones, awardProgress, awardIcon };
