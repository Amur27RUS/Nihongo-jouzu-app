import { t } from '../core/locale.js';
import { calm } from '../ui/motion.js';
import { KANJI } from '../core/course.js';
import { buzz } from '../ui/sound.js';
import { el } from '../ui/dom.js';
import { setFoot } from './chrome.js';

function svgNode(tag, attrs) {
  const node = document.createElementNS('http://www.w3.org/2000/svg', tag);
  for (const [k, v] of Object.entries(attrs)) node.setAttribute(k, v);
  return node;
}

function mountKanjiPad(body, { char, mode, missing, copy, copies }, onComplete) {
  const elements = createBoard(body, char);
  const { reference, feedback, demo, start } = elements;
  const trace = mode === 'trace',
    gap = mode === 'missing';
  let step = gap ? missing : 0,
    misses = 0;
  const ready = () => step === reference.length;
  const counter = copies > 1 ? t('kanjiCopy', copy, copies) + ' · ' : '';
  function update() {
    const aided = !ready() && (trace || mode === 'guided' || misses >= 3);
    reference.forEach((p, i) => {
      const done = gap ? i !== step : i < step;
      p.style.visibility = done || trace || (aided && i === step) ? 'visible' : 'hidden';
      p.setAttribute('class', done ? 'ink' : aided && i === step ? 'hint' : 'reference');
    });
    start.style.visibility = aided ? 'visible' : 'hidden';
    if (aided) {
      const point = reference[step].getPointAtLength(0);
      start.setAttribute('cx', point.x);
      start.setAttribute('cy', point.y);
    }
    demo.style.visibility = misses >= 3 ? 'visible' : 'hidden';
    if (misses >= 3) {
      demo.setAttribute('d', reference[step].getAttribute('d'));
      if (!calm())
        demo.animate([{ strokeDashoffset: 1 }, { strokeDashoffset: 0 }], {
          duration: 860,
          iterations: 2,
        });
    }
    feedback.dataset.state = misses >= 3 ? 'help' : misses ? 'error' : '';
    feedback.textContent = ready()
      ? ''
      : misses >= 3
        ? t('kanjiAutoHint')
        : misses
          ? t('kanjiStrokeRetry')
          : gap
            ? ''
            : counter + t('kanjiStroke', step + 1, reference.length);
  }
  bindDrawing(elements, ready, (points) => {
    if (!KANJI.strokeMatches(points, reference[step])) {
      misses++;
      update();
      buzz([25, 30, 25]);
      return;
    }
    misses = 0;
    step = gap ? reference.length : step + 1;
    update();
    if (ready()) onComplete();
    else buzz(8);
  });
  update();
}
function createBoard(body, char) {
  const path = (d, className) =>
    svgNode('path', {
      d,
      class: className,
      fill: 'none',
      'stroke-linecap': 'round',
      'stroke-linejoin': 'round',
    });
  const board = svgNode('svg', {
    class: 'kanji-pad',
    viewBox: '0 0 109 109',
    role: 'img',
    'aria-label': t('kanjiBoard'),
  });
  const reference = window.TANGO_STROKES[char].map((d) => path(d, 'reference'));
  // Keep the counters of dense characters like 曜 open.
  board.style.setProperty('--pen', reference.length >= 14 ? 4.25 : reference.length >= 9 ? 4.7 : 5.3);
  const frame = svgNode('rect', {
    class: 'paper-frame',
    x: 2,
    y: 2,
    width: 105,
    height: 105,
    rx: 7,
    fill: 'none',
  });
  const guide = path('M54.5 2v105M2 54.5h105', 'guide');
  const ink = svgNode('g', {}),
    start = svgNode('circle', { class: 'stroke-origin', r: 2.7 });
  const demo = path('', 'stroke-demo');
  demo.setAttribute('pathLength', '1');
  board.append(frame, guide, ...reference, demo, start, ink);
  const feedback = el('p');
  feedback.id = 'kanjiFeedback';
  body.append(board);
  setFoot('writing', '', feedback, '', null);
  return { board, ink, reference, feedback, demo, start };
}
function bindDrawing({ board, ink }, ready, onStroke) {
  let pointer = null,
    points = [],
    line;
  const locate = (event) => {
    const matrix = board.getScreenCTM();
    return new DOMPoint(event.clientX, event.clientY).matrixTransform(matrix.inverse());
  };
  board.onpointerdown = (e) => {
    if (pointer !== null || e.button !== 0 || ready()) return;
    e.preventDefault();
    pointer = e.pointerId;
    board.setPointerCapture(pointer);
    points = [];
    line = svgNode('polyline', {
      class: 'ink',
      fill: 'none',
      'stroke-linecap': 'round',
      'stroke-linejoin': 'round',
    });
    ink.append(line);
    draw(e);
  };
  const draw = (e) => {
    const point = locate(e);
    if (points.length < 640) points.push(point);
    else points[points.length - 1] = point;
    const p = board.createSVGPoint();
    p.x = point.x;
    p.y = point.y;
    if (line.points.length < 640) line.points.appendItem(p);
    else line.points.replaceItem(p, 639);
  };
  board.onpointermove = (e) => {
    if (pointer === e.pointerId) draw(e);
  };
  board.onpointerup = (e) => {
    if (pointer !== e.pointerId) return;
    draw(e);
    pointer = null;
    line.remove();
    onStroke(points);
  };
  board.onpointercancel = board.onlostpointercapture = (e) => {
    if (pointer !== e.pointerId) return;
    pointer = null;
    line.remove();
  };
}

export { mountKanjiPad };
