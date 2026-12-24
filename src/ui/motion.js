import { clamp } from '../core/utils.js';

const calm = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
// a number that runs up from one value to another
function countUp(node, from, to, ms = 900, fmt = (v) => String(v)) {
  const run = (node._run = (node._run || 0) + 1); // a newer call on the same number stops the older one
  if (calm() || from === to) {
    node.textContent = fmt(to);
    return;
  }
  const t0 = performance.now();
  const step = (t) => {
    if (node._run !== run) return;
    const k = Math.min(1, (t - t0) / ms),
      e = 1 - Math.pow(1 - k, 3);
    node.textContent = fmt(Math.round(from + (to - from) * e));
    if (k < 1) requestAnimationFrame(step);
  };
  node.textContent = fmt(from);
  requestAnimationFrame(step);
}
function bump(node) {
  if (calm()) return;
  node.classList.remove('bump');
  void node.offsetWidth;
  node.classList.add('bump');
}
function bindTurntable(dialog, stage, object, { flip = false, draw, pitchLimit = 68, isCovered } = {}) {
  let yaw = 0,
    pitch = 0,
    frame,
    drag,
    moved = false;
  function paint(y, x) {
    yaw = y;
    pitch = x;
    if (draw) return draw(y, x);
    object.style.transform = 'rotateX(' + x + 'deg) rotateY(' + y + 'deg)';
    if (flip) return;
    const sheen = Math.sin((y * Math.PI) / 180) * 55 + x * 0.45;
    object.style.setProperty('--sheen', 34 + sheen + '%');
  }
  function settle(target, duration) {
    cancelAnimationFrame(frame);
    if (flip) {
      const back = Math.abs(target % 360) === 180;
      stage.setAttribute('aria-pressed', String(back));
      stage.setAttribute('aria-labelledby', (back ? 'introMeaning' : 'introSign') + ' flipLabel');
    }
    if (calm()) return paint(target, 0);
    const start = performance.now(),
      from = yaw,
      tilt = pitch;
    function tick(now) {
      if (isCovered?.()) return paint(target, 0);
      const t = clamp((now - start) / duration, 0, 1);
      const rest = (1 - t) ** 3;
      paint(target + (from - target) * rest, tilt * rest);
      if (t < 1) frame = requestAnimationFrame(tick);
    }
    frame = requestAnimationFrame(tick);
  }
  stage.onpointerdown = (e) => {
    if (!e.isPrimary || e.button !== 0 || drag) return;
    cancelAnimationFrame(frame);
    moved = false;
    stage.setPointerCapture(e.pointerId);
    drag = { id: e.pointerId, x: e.clientX, y: e.clientY, yaw, pitch, time: e.timeStamp, velocity: 0 };
  };
  stage.onpointermove = (e) => {
    if (drag?.id !== e.pointerId) return;
    const dx = e.clientX - drag.x,
      dy = e.clientY - drag.y;
    if (!moved && Math.hypot(dx, dy) < 5) return;
    moved = true;
    const angle = drag.yaw + (dx * 210) / stage.clientWidth;
    const speed = (angle - yaw) / Math.max(8, e.timeStamp - drag.time);
    drag.velocity = 0.4 * drag.velocity + 0.6 * speed;
    drag.time = e.timeStamp;
    paint(angle, clamp(drag.pitch - dy * 0.65, -pitchLimit, pitchLimit));
  };
  function release(e) {
    if (drag?.id !== e.pointerId) return;
    const fling = e.type === 'pointerup' && e.timeStamp - drag.time < 90 && !calm();
    const coast = fling ? clamp(drag.velocity * 135, -360, 360) : 0;
    const dragStart = drag.yaw;
    drag = null;
    const target = Math.round((yaw + coast) / 180) * 180;
    const origin = Math.round(dragStart / 180) * 180;
    settle(flip ? clamp(target, origin - 180, origin + 180) : target, 350 + Math.abs(coast));
  }
  stage.onpointerup = stage.onlostpointercapture = stage.onpointercancel = release;
  stage.onclick = (e) => {
    if (moved && e.detail) return;
    settle(Math.round(yaw / 180) * 180 + (flip || calm() ? 180 : 360), flip ? 580 : 940);
  };
  stage.onkeydown = (e) => {
    if (!['ArrowLeft', 'ArrowRight'].includes(e.key)) return;
    e.preventDefault();
    settle(Math.round(yaw / 180) * 180 + (e.key === 'ArrowLeft' ? -180 : 180), 640);
  };
  dialog?.addEventListener('close', () => {
    cancelAnimationFrame(frame);
    drag = null;
  });
  return () => {
    moved = false;
    paint(flip ? -14 : -45, flip ? 3 : 10);
    settle(0, flip ? 420 : 560);
  };
}

export { calm, bindTurntable, countUp, bump };
