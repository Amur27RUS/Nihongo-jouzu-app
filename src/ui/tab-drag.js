// The flat bottom navigation previews the destination without switching pages.
export function enableTabDrag(bar) {
  let drag;
  function indexAt(x) {
    const { bounds, buttons } = drag;
    const index = Math.floor(((x - bounds.left) / bounds.width) * buttons.length);
    return Math.max(0, Math.min(buttons.length - 1, index));
  }
  function preview(event) {
    if (drag?.id === event.pointerId) bar.style.setProperty('--tab-preview', indexAt(event.clientX));
  }
  bar.addEventListener('pointerdown', (event) => {
    if (drag || !event.isPrimary || event.button !== 0 || !event.target.closest('button:enabled'))
      return;
    drag = {
      id: event.pointerId,
      bounds: bar.getBoundingClientRect(),
      buttons: bar.querySelectorAll('button'),
    };
    bar.setPointerCapture(event.pointerId);
    preview(event);
  });
  bar.addEventListener('pointermove', preview);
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
    bar.addEventListener(type, finish);
}
