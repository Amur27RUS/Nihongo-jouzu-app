import { renderAccount } from './account.js';
import { totalXp, streak } from '../core/study.js';
import { $, el } from '../ui/dom.js';
import { t } from '../core/locale.js';
import { countUp, calm, bump } from '../ui/motion.js';
import { milestones } from './awards.js';
import { progressState } from '../core/session.js';
import { dayKey } from '../core/utils.js';

let profSeen = null;
function renderProfile(reset = false) {
  if (reset) profSeen = null;
  renderAccount();
  const xp = totalXp(),
    stats = $('pStats');
  stats.replaceChildren();
  const xpValue = el('b', '', xp);
  for (const [label, value, icon] of [
    [t('statStreak'), el('b', '', t('days', streak())), '#hStreak svg'],
    [t('totalXp'), xpValue, '.chips .xp svg'],
  ]) {
    const stat = el('div', 'stat');
    const glyph = document.querySelector(icon).cloneNode(true);
    const gradient = glyph.querySelector('#ember');
    if (gradient) {
      gradient.id = 'profileEmber';
      glyph.querySelector('[fill="url(#ember)"]').setAttribute('fill', 'url(#profileEmber)');
    }
    const number = el('div', 'stat-value');
    number.append(glyph, value);
    stat.append(number, el('span', '', label));
    stats.append(stat);
  }
  countUp(xpValue, profSeen ?? xp, xp, 600);
  profSeen = xp;
  milestones();
}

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

export { streakSplash, renderProfile };
