import { renderAccount } from './account.js';
import { currentLesson, totalXp, streak, isNew } from '../core/study.js';
import { $, el } from '../ui/dom.js';
import { t, lessonName, lang, localizeWords, applyStatic } from '../core/locale.js';
import { countUp, calm, bump } from '../ui/motion.js';
import { milestones } from './awards.js';
import { setLessonButton } from '../ui/progress.js';
import { lessonOf, COURSE, wordsOf } from '../core/course.js';
import { PREF, setPreference } from '../core/storage.js';
import { progressState } from '../core/session.js';
import { dayKey } from '../core/utils.js';
import { renderSync } from './sync-status.js';
import { syncState } from '../core/sync.js';
import { chooser } from '../ui/dialogs.js';

let profSeen = null;
function renderProfile(reset = false) {
  if (reset) profSeen = null;
  renderAccount();
  const cur = currentLesson(),
    xp = totalXp(),
    stats = $('pStats');
  stats.replaceChildren();
  const xpValue = el('b', '', xp);
  for (const [label, value] of [
    [t('statStreak'), el('b', '', t('days', streak()))],
    [t('totalXp'), xpValue],
  ]) {
    const stat = el('div', 'stat');
    stat.append(value, el('span', '', label));
    stats.append(stat);
  }
  countUp(xpValue, profSeen ?? xp, xp, 600);
  profSeen = xp;
  milestones();
  setLessonButton($('profileLesson'), lessonName(lessonOf(cur)));
  $('soundValue').textContent = t(PREF.sound ? 'on' : 'off').toUpperCase();
  $('kanjiValue').textContent = t(PREF.kanji !== false ? 'on' : 'off').toUpperCase();
  $('soundBtn').setAttribute('aria-pressed', String(!!PREF.sound));
  $('kanjiBtn').setAttribute('aria-pressed', String(PREF.kanji !== false));
  document
    .querySelectorAll('#langList button')
    .forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.lang === lang())));
}

// XP of one day, summed over all devices (each device keeps its last 60 days)

// the last seven days; `pop` (true, or a test on the date) lights those streak days up one after another,
// `todayLate` lights today last, after a pause
function weekRow(box_, pop, todayLate) {
  box_.innerHTML = '';
  for (let i = 6; i >= 0; i--) {
    const d = new Date();
    d.setDate(d.getDate() - i);
    const on = !!progressState.days[dayKey(d)];
    const c = el('div', 'wd' + (on && !(todayLate && i === 0) ? ' on' : '') + (i === 0 ? ' today' : ''));
    c.append(
      el('i', '', WD[d.getDay()]),
      el('span', '', i === 0 ? t('todayShort') : String(d.getDate()))
    );
    if (on && !calm() && (pop === true || (typeof pop === 'function' && pop(dayKey(d))))) {
      c.classList.add('pop');
      c.style.setProperty('--d', (6 - i) * 70 + 'ms');
    }
    if (todayLate && i === 0 && on)
      setTimeout(
        () => {
          c.classList.add('on', 'pop');
          c.style.setProperty('--d', '0ms');
        },
        calm() ? 0 : 900
      );
    box_.append(c);
  }
}

// full-screen moment when today's first finished lesson extends the streak
function streakSplash(n, done) {
  const bg = el('div', 'streak-bg'),
    s = el('div', 'streak gut'),
    num = el('div', 'st-num'),
    wk = el('div', 'week'),
    go = el('button', 'btn btn-main', t('cont'));
  go.type = 'button';
  go.id = 'streakGo';
  bg.setAttribute('role', 'dialog');
  bg.setAttribute('aria-label', t('streakAriaDlg'));
  const flame = el('div', 'st-flame');
  flame.innerHTML = $('hStreak').querySelector('svg').outerHTML;
  s.append(
    flame,
    num,
    el('h2', '', n === 1 ? t('streakStarted') : t('streakExtended')),
    el('p', '', n === 1 ? t('streakStartedSub') : t('streakExtendedSub', n)),
    wk,
    go
  );
  bg.append(s);
  document.body.append(bg);
  num.textContent = Math.max(0, n - 1); // yesterday's count first, then it ticks over together with today's day
  setTimeout(
    () => {
      num.textContent = n;
      bump(num);
    },
    calm() ? 0 : 900
  );
  weekRow(wk, false, true);
  go.onclick = () => {
    bg.remove();
    done();
  };
  go.focus();
}

const WD = ['日', '月', '火', '水', '木', '金', '土'];

document.querySelectorAll('#langList button').forEach((b) => {
  b.onclick = () => {
    if (b.dataset.lang === lang()) return;
    setPreference('lang', b.dataset.lang);
    localizeWords();
    applyStatic();
    renderSync(syncState);
    renderProfile();
  };
});
$('soundBtn').onclick = () => {
  setPreference('sound', !PREF.sound);
  renderProfile();
};

$('profileLesson').onclick = () =>
  chooser(
    t('curTitle'),
    COURSE.map((l) => [l.id, lessonName(l), t('newN', wordsOf(l.id).filter(isNew).length)]),
    currentLesson(),
    (id) => {
      setPreference('cur', id);
      renderProfile();
    }
  );
$('kanjiBtn').onclick = () => {
  setPreference('kanji', PREF.kanji === false);
  renderProfile();
};

export { streakSplash, renderProfile };
