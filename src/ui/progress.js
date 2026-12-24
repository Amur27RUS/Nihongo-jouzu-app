import { el, CHECK_SVG } from './dom.js';
import { wordLevel, levelName } from '../core/study.js';
import { calm } from './motion.js';
import { t } from '../core/locale.js';
import { KANJI } from '../core/course.js';

// bar: gold = learned words, blue = words in progress; with `from` (old levels) it grows from the old state
function barWidths(ws, lv) {
  const n = ws.length || 1;
  let done = 0,
    part = 0;
  ws.forEach((w) => {
    const l = lv(w);
    if (l >= 3) done++;
    else if (l > 0) part += l / 3;
  });
  return [(done / n) * 100, (part / n) * 100];
}
// `held`: wait for bar.play() instead of growing on its own (when something covers the screen first)
function segBar(ws, from, held) {
  const bar = el('span', 'bar'),
    a = el('i'),
    b = el('i', 'part'),
    to = barWidths(ws, wordLevel);
  const set = ([d, p]) => {
    a.style.width = d + '%';
    b.style.width = p + '%';
  };
  bar.append(a, b);
  bar.play = () => {};
  if (from && !calm()) {
    set(barWidths(ws, from));
    bar.classList.add('grow');
    bar.play = () => setTimeout(() => set(to), 500);
    if (!held) bar.play();
  } else set(to);
  return bar;
}
function dots(w, lessonHint = false) {
  const n = wordLevel(w),
    label = levelName(w);
  const d = el('span', 'dots');
  d.setAttribute('role', 'img');
  d.setAttribute('aria-label', label + ' · ' + t('levelAria', n));
  if (lessonHint) {
    d.dataset.label = label;
    d.tabIndex = 0;
  } else d.title = label;
  for (let i = 0; i < 3; i++) d.append(el('i', i < n ? 'on' : ''));
  return d;
}
function bigRow(cls, glyph, name, right, ws, meta, check, onclick, badge) {
  const b = el('button', 'btn topic ' + cls);
  b.type = 'button';
  const tx_ = el('span', 'tx'),
    nm = el('span', 'nm');
  nm.append(el('span', '', name), el('small', '', right));
  tx_.append(nm);
  if (ws) tx_.append(segBar(ws));
  if (meta) tx_.append(el('span', 'meta', meta));
  if (badge) tx_.append(el('span', 'badge', badge));
  const g = el('span', 'glyph', glyph);
  if (check) {
    const ck = el('span', 'check');
    ck.innerHTML = CHECK_SVG;
    ck.setAttribute('role', 'img');
    ck.setAttribute('aria-label', t('passedAria'));
    g.append(ck);
  }
  b.append(g, tx_);
  b.onclick = onclick;
  return b;
}
// Home: one "what to do now" card and the lessons. Stats and settings live on the Profile tab.
function setLessonButton(button, label) {
  button.textContent = label;
  button.insertAdjacentHTML(
    'beforeend',
    '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 9l7 7 7-7" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/></svg>'
  );
}
function kanjiProgress(done) {
  const meter = el('span', 'kanji-progress');
  meter.setAttribute('aria-hidden', 'true');
  for (let i = 0; i < KANJI.count; i++) meter.append(el('i', i < done ? 'done' : ''));
  return meter;
}

export { setLessonButton, bigRow, dots, segBar, kanjiProgress };
