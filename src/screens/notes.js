import { lessonOf } from '../core/course.js';
import { unitState, goUnit } from '../ui/router.js';
import { $, el } from '../ui/dom.js';
import { t, lessonName } from '../core/locale.js';
import { clamp } from '../core/utils.js';

const noteState = { slides: [], i: 0, topics: 0 };
function buildSlides(l) {
  const out = [];
  // rough height of a block in px on a phone; what fits below the title depends on the screen height
  const room = Math.max(260, innerHeight - 330);
  const lines = (s, per) => Math.ceil(s.length / per);
  const weight = (b) =>
    16 +
    (b.p
      ? lines(b.p, 30) * 27
      : b.li
        ? b.li.reduce((a, x) => a + 10 + lines(x, 28) * 27, 0)
        : b.ex
          ? b.ex.reduce((a, e) => a + 14 + lines(e[0], 15) * 30 + lines(e[1], 36) * 21, 0)
          : 45 +
            b.tb.r.reduce(
              (a, r) =>
                a +
                18 +
                Math.max(...r.map((c) => lines(c, Math.max(6, Math.floor(30 / r.length))))) * 24,
              0
            ));
  l.notes.forEach((nt, ti) => {
    const blocks = [];
    nt.b.forEach((bl) => {
      // long example lists are spread evenly over several screens
      if (bl.ex && bl.ex.length > 4) {
        const n = Math.ceil(bl.ex.length / 4),
          size = Math.ceil(bl.ex.length / n);
        for (let i = 0; i < bl.ex.length; i += size) blocks.push({ ex: bl.ex.slice(i, i + size) });
      } else blocks.push(bl);
    });
    let cur = [],
      w = 0,
      part = 0;
    const flush = () => {
      if (cur.length) {
        out.push({ ti, t: nt.t, part: part++, b: cur });
        cur = [];
        w = 0;
      }
    };
    blocks.forEach((b) => {
      const x = weight(b);
      if (cur.length && w + x > room) flush();
      cur.push(b);
      w += x;
    });
    flush();
  });
  out.push({ end: true, ti: l.notes.length });
  return out;
}
function renderNote() {
  const l = lessonOf(unitState.id);
  noteState.slides = buildSlides(l);
  noteState.i = 0;
  noteState.topics = l.notes.length;
  $('stLesson').textContent = t('notesOf', lessonName(l));
  const bars = $('stBars');
  bars.innerHTML = '';
  l.notes.forEach(() => {
    const s = el('span');
    s.append(el('i'));
    bars.append(s);
  });
  drawSlide(0);
}
function drawSlide(dir) {
  const s = noteState.slides[noteState.i],
    card = $('stCard'),
    l = lessonOf(unitState.id);
  card.innerHTML = '';
  card.className = 'st-card' + (s.end ? ' st-end' : '');
  if (dir) {
    void card.offsetWidth;
    card.classList.add(dir > 0 ? 'fwd' : 'back');
  }
  if (s.end) {
    const drills = (l.drills || []).length,
      again = el('button', 'btn', t('reread')),
      done = el('button', 'btn btn-main', drills ? t('toDrills') : t('backUnit'));
    again.type = done.type = 'button';
    again.onclick = () => {
      noteState.i = 0;
      drawSlide(-1);
    };
    done.onclick = () => goUnit();
    card.append(
      el('div', 'big', 'おわり'),
      el('h2', '', t('notesDone')),
      el('p', '', drills ? t('notesDoneDrills', drills) : t('notesDoneWords')),
      done,
      again
    );
  } else {
    card.append(
      el('div', 'st-eyebrow', t('topicOf', s.ti + 1, noteState.topics)),
      el('h2', s.part ? 'cont' : '', s.part ? s.t + ' · ' + t('contd') : s.t)
    );
    s.b.forEach((bl) => {
      if (bl.p) card.append(el('p', '', bl.p));
      if (bl.li) {
        const ul = el('ul');
        bl.li.forEach((x) => ul.append(el('li', '', x)));
        card.append(ul);
      }
      if (bl.ex) {
        const box_ = el('div', 'exs');
        bl.ex.forEach(([jp, ru]) => {
          const d = el('div');
          d.append(el('b', '', jp), el('span', '', ru));
          box_.append(d);
        });
        card.append(box_);
      }
      if (bl.tb) {
        const wrap = el('div', 'gt-wrap'),
          tbl = el('table', 'gt'),
          hr = el('tr');
        bl.tb.h.forEach((h) => hr.append(el('th', '', h)));
        tbl.append(hr);
        bl.tb.r.forEach((r) => {
          const row = el('tr');
          r.forEach((x) => row.append(el('td', '', x)));
          tbl.append(row);
        });
        wrap.append(tbl);
        card.append(wrap);
      }
    });
  }
  // each bar is one topic; it fills as its screens are read
  [...$('stBars').children].forEach((bar, ti) => {
    const mine = noteState.slides.filter((x) => x.ti === ti),
      read = mine.filter((x) => noteState.slides.indexOf(x) <= noteState.i).length;
    bar.firstChild.style.width = (read / mine.length) * 100 + '%';
  });
  $('stCount').textContent = s.end
    ? t('end')
    : t('screenOf', noteState.i + 1, noteState.slides.length - 1);
  $('stPrev').disabled = noteState.i === 0;
  $('stNext').disabled = !!s.end;
  $('stHint').textContent = noteState.i === 0 ? t('stHint') : '';
  $('stStage').scrollTop = 0;
}
function stGo(d) {
  const i = clamp(noteState.i + d, 0, noteState.slides.length - 1);
  if (i === noteState.i) return;
  noteState.i = i;
  drawSlide(d);
}

$('nBack').onclick = () => goUnit();
$('stPrev').onclick = () => stGo(-1);
$('stNext').onclick = () => stGo(1);
// tap the right two thirds of the screen to go on, the left third to go back; a sideways swipe works too
$('note').addEventListener('click', (e) => {
  if (e.target.closest('button')) return;
  const r = $('note').getBoundingClientRect();
  stGo(e.clientX - r.left < r.width * 0.32 ? -1 : 1);
});
let stTouch = null;
$('note').addEventListener(
  'touchstart',
  (e) => {
    const t = e.changedTouches[0];
    stTouch = { x: t.clientX, y: t.clientY };
  },
  { passive: true }
);
$('note').addEventListener(
  'touchend',
  (e) => {
    if (!stTouch) return;
    const t = e.changedTouches[0],
      dx = t.clientX - stTouch.x,
      dy = t.clientY - stTouch.y;
    stTouch = null;
    if (Math.abs(dx) > 60 && Math.abs(dx) > Math.abs(dy) * 1.5 && !e.target.closest('.gt-wrap'))
      stGo(dx < 0 ? 1 : -1);
  },
  { passive: true }
);

export { renderNote, stGo };
