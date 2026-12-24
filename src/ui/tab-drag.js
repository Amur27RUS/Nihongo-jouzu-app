// Flat controls preview the destination without switching pages until release.
export function enableTabDrag(bar) {
  const controller = new AbortController();
  const options = { signal: controller.signal };
  let drag;
  function indexAt(x) {
    const { bounds, buttons } = drag;
    const index = Math.floor(((x - bounds.left) / bounds.width) * buttons.length);
    return Math.max(0, Math.min(buttons.length - 1, index));
  }
  function preview(event) {
    if (drag?.id === event.pointerId) bar.style.setProperty('--tab-preview', indexAt(event.clientX));
  }
  bar.addEventListener(
    'pointerdown',
    (event) => {
      if (drag || !event.isPrimary || event.button !== 0 || !event.target.closest('button:enabled'))
        return;
      drag = {
        id: event.pointerId,
        bounds: bar.getBoundingClientRect(),
        buttons: bar.querySelectorAll('button'),
      };
      bar.setPointerCapture(event.pointerId);
      preview(event);
    },
    options
  );
  bar.addEventListener('pointermove', preview, options);
  function finish(event) {
    if (drag?.id !== event.pointerId) return;
    const { bounds, buttons } = drag;
    const target = buttons[indexAt(event.clientX)];
    drag = null;
    bar.style.removeProperty('--tab-preview');
    if (
      event.type === 'pointerup' &&
      event.clientY >= bounds.top - 12 &&
      event.clientY <= bounds.bottom + 12 &&
      event.clientX >= bounds.left - 12 &&
      event.clientX <= bounds.right + 12
    )
      target.click();
  }
  for (const type of ['pointerup', 'pointercancel', 'lostpointercapture'])
    bar.addEventListener(type, finish, options);
  return () => controller.abort();
}

// A swipe sets a direction. A tap or a keyboard click still uses the switch's normal toggle.
export function enableSwitchDrag(button) {
  const controller = new AbortController();
  const options = { signal: controller.signal };
  let drag;
  let skipClick = false;
  button.addEventListener(
    'pointerdown',
    (e) => {
      if (!e.isPrimary || e.button !== 0) return;
      skipClick = false;
      drag = { id: e.pointerId, x: e.clientX, checked: button.getAttribute('aria-checked') === 'true' };
      button.setPointerCapture(e.pointerId);
    },
    options
  );
  button.addEventListener(
    'pointermove',
    (e) => {
      if (drag?.id === e.pointerId) button.style.setProperty('--swipe', e.clientX - drag.x + 'px');
    },
    options
  );
  function finish(e) {
    if (drag?.id !== e.pointerId) return;
    const dx = e.clientX - drag.x;
    skipClick = e.type === 'pointerup' && Math.abs(dx) > 6 && dx > 0 === drag.checked;
    button.style.removeProperty('--swipe');
    drag = null;
  }
  for (const name of ['pointerup', 'pointercancel', 'lostpointercapture'])
    button.addEventListener(name, finish, options);
  button.addEventListener(
    'click',
    (e) => {
      if (skipClick && e.detail > 0) e.preventDefault();
      skipClick = false;
    },
    options
  );
  return () => controller.abort();
}
