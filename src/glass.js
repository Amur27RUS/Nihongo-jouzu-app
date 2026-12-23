// Vanilla Moerat surfaces. Keep native controls and their ARIA state authoritative.
(() => {
  const root = document.getElementById('app');
  const contrast = matchMedia('(forced-colors: active), (prefers-reduced-transparency: reduce)');
  const motion = matchMedia('(prefers-reduced-motion: reduce)');
  const system = matchMedia('(prefers-color-scheme: dark)');
  const appearance = () => getComputedStyle(document.documentElement).colorScheme;
  const lenses = new Map();
  const tabs = root.querySelector('#tabs');
  const bars = root.querySelectorAll('.glass-segments');
  const choices = (bar) => [...bar.querySelectorAll('button:not([hidden])')];
  let scene;
  // The navigation uses the same drag gesture, with a flat CSS indicator.
  enableDrag(tabs, () => null);
  bars.forEach((bar) => enableDrag(bar, () => lenses.get(bar)?.()));

  function segmented(bar) {
    const profile = 'segmented';
    const selected = () => choices(bar).findIndex((b) => b.matches('[aria-pressed=true]'));
    const surface = scene.addSurface(bar, { radius: 'capsule', shadowLift: 0 });
    let lens, bounds, count;
    function measure() {
      if (!bar.offsetWidth) return;
      const buttons = choices(bar);
      if (buttons.length < 2) return;
      bounds = { x: 0, y: 0, width: bar.offsetWidth, height: bar.offsetHeight };
      const segments = buttons.map((b) => ({
        x: b.offsetLeft,
        y: b.offsetTop,
        width: b.offsetWidth,
        height: b.offsetHeight,
      }));
      const layout = { bar: bounds, segments, dpr: devicePixelRatio };
      if (lens && count === buttons.length) lens.layout(layout);
      else
        lens = Moerat.createLensMachine(layout, Math.max(0, selected()), {
          profile,
          reducedMotion: () => motion.matches,
        });
      count = buttons.length;
      surface.update(Moerat.lensRoom(layout, profile));
      scene.requestFrame();
    }
    const resize = new ResizeObserver(measure);
    resize.observe(bar);
    bar.querySelectorAll('button').forEach((b) => resize.observe(b));
    measure();
    lenses.set(bar, () => lens);
    new MutationObserver((changes) => {
      if (changes.some((change) => change.attributeName === 'hidden')) measure();
      const index = selected();
      if (lens && count === choices(bar).length && index >= 0 && lens.selected !== index) {
        lens.select(index);
        scene.requestFrame();
      }
    }).observe(bar, { subtree: true, attributeFilter: ['aria-pressed', 'hidden'] });

    scene.animate(
      (now, dt) => {
        if (!lens || !bar.offsetWidth) return false;
        const frame = lens.advance(dt, now);
        surface.setShapes(
          Moerat.lensShapes(frame, {
            bar: 'capsule',
            segment: null,
            restBar: bounds,
          })
        );
        return frame.moving;
      },
      { movesLayout: false }
    );
  }

  // Capture on the group so the browser cannot also click the starting button.
  // Leave native button clicks alone for keyboards and assistive technologies.
  function enableDrag(bar, getLens) {
    let drag;
    const point = (e) => ({ x: e.clientX - drag.rect.left, y: e.clientY - drag.rect.top });
    const indexAt = (x) =>
      Math.max(
        0,
        Math.min(drag.buttons.length - 1, Math.floor((x / drag.rect.width) * drag.buttons.length))
      );
    bar.addEventListener('pointerdown', (e) => {
      if (drag || !e.isPrimary || e.button !== 0) return;
      const button = e.target.closest('button');
      if (!button || button.disabled) return;
      const lens = getLens();
      const buttons = choices(bar);
      const index = buttons.indexOf(button);
      drag = { id: e.pointerId, rect: bar.getBoundingClientRect(), lens, buttons };
      bar.setPointerCapture(e.pointerId);
      if (bar === tabs) bar.style.setProperty('--tab-preview', index);
      lens?.press(index, point(e));
      if (lens) scene.requestFrame();
    });
    bar.addEventListener('pointermove', (e) => {
      if (!drag) {
        if (bar !== tabs && e.pointerType === 'mouse') {
          const index = choices(bar).indexOf(e.target.closest('button'));
          getLens()?.hover(index < 0 ? null : index);
          scene?.requestFrame();
        }
        return;
      }
      if (drag.id !== e.pointerId) return;
      if (bar === tabs) {
        bar.style.setProperty('--tab-preview', indexAt(point(e).x));
        return;
      }
      drag.lens?.move(point(e));
      scene?.requestFrame();
    });
    bar.addEventListener('pointerleave', () => {
      if (bar === tabs) return;
      getLens()?.hover(null);
      scene?.requestFrame();
    });
    function finish(e) {
      if (!drag || drag.id !== e.pointerId) return;
      const { rect, lens, buttons } = drag;
      const pos = point(e);
      const commit =
        e.type === 'pointerup' &&
        pos.y >= -12 &&
        pos.y <= rect.height + 12 &&
        pos.x >= -12 &&
        pos.x <= rect.width + 12;
      if (commit) lens?.move(pos);
      const index = lens?.release(commit) ?? indexAt(pos.x);
      drag = null;
      if (bar === tabs) bar.style.removeProperty('--tab-preview');
      if (lens) scene.requestFrame();
      if (commit) buttons[index].click();
    }
    for (const type of ['pointerup', 'pointercancel', 'lostpointercapture'])
      bar.addEventListener(type, finish);
  }

  function configure() {
    root.classList.toggle('solid-controls', contrast.matches);
    if (contrast.matches || !window.Moerat || !window.OffscreenCanvas || !window.Worker) return;
    const options = { appearance: appearance(), adaptive: false, specular: !motion.matches };
    if (scene) return scene.configure(options);
    scene = Moerat.createGlassScene({ root, ...options });
    bars.forEach(segmented);
    // A native disclosure can move glass without resizing the controls below it.
    const profile = document.getElementById('profile');
    let pending;
    const recapture = () => {
      cancelAnimationFrame(pending);
      pending = requestAnimationFrame(() => scene.invalidate());
    };
    profile.addEventListener('toggle', recapture, true);
    const observer = new ResizeObserver(recapture);
    profile.querySelectorAll('.h-body').forEach((body) => observer.observe(body));
    root
      .querySelectorAll('.glass-field, .settings-toggles .set-row, .l-top .icon-btn, #profileSettings')
      .forEach((el) =>
        scene.addSurface(el, {
          radius: el.matches('.set-row') ? 18 : 'capsule',
          tint: 'var(--field-tint)',
        })
      );
  }
  for (const media of [system, motion, contrast]) media.addEventListener('change', configure);
  new MutationObserver(configure).observe(document.documentElement, { attributeFilter: ['data-theme'] });
  configure();
})();
