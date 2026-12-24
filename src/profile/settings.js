import { $ } from '../ui/dom.js';
import { calm } from '../ui/motion.js';
import { t } from '../core/locale.js';
import { dialogHeader, openPreferences } from '../ui/dialogs.js';

const trigger = $('profileSettings');
const panel = $('profilePreferences');
const content = $('profileContent');
const surface = panel.querySelector('.preference-panel');
let motion;
let backdropPressed = false;
const hasPopup = () => panel.querySelector('[data-lg-menu-popup]:not([inert])');

// A tap that dismisses a popup must not also dismiss its parent dialog.
function trackBackdrop(event) {
  backdropPressed = event.target === panel && !hasPopup();
}

trigger.append($('lessonSettings').querySelector('svg').cloneNode(true));
dialogHeader(panel, $('preferenceTitle'), 'closeProfileSettings', surface, dismiss);

function renderProfileLayout(signedIn) {
  const wasSignedIn = $('accountPanel').hidden;
  if (signedIn !== wasSignedIn) {
    panel.close();
    content.scrollTop = 0;
  }
  $('accountPanel').hidden = signedIn;
  $('profileHeader').classList.toggle('welcome', !signedIn);
  $('profileTitle').hidden = !signedIn;
  $('profileTitle').textContent = t('profile');
  content.hidden = !signedIn;
  $('profileOverview').hidden = !signedIn;
  if (panel.open) panel.dispatchEvent(new Event('preferencesrender'));
}

// Moerat positions popups from the trigger's screen bounds at activation.
function settleForPopup(event) {
  if (!event.target.closest('[aria-haspopup]') || panel.hasAttribute('data-closing')) return;
  if (motion?.playState === 'running') motion.finish();
}
surface.addEventListener('click', settleForPopup, true);
surface.addEventListener('keydown', settleForPopup, true);

function dismiss() {
  if (!panel.open || panel.hasAttribute('data-closing')) return;
  if (calm()) return panel.close();
  panel.setAttribute('data-closing', '');
  const current = getComputedStyle(surface);
  const from = { transform: current.transform, opacity: current.opacity };
  motion?.cancel();
  motion = surface.animate([from, { transform: 'scale(.64)', opacity: 0 }], {
    duration: 165,
    easing: 'cubic-bezier(.45,0,.7,.35)',
    fill: 'forwards',
  });
  motion.onfinish = () => panel.close();
}

trigger.onclick = () => {
  const anchor = trigger.getBoundingClientRect();
  openPreferences(panel);
  window.addEventListener('pointerdown', trackBackdrop, true);
  trigger.setAttribute('aria-expanded', 'true');
  panel.querySelector('.preference-scroll').scrollTop = 0;
  if (calm()) return;
  const rect = panel.getBoundingClientRect();
  const x = anchor.left + anchor.width / 2 - rect.left;
  const y = anchor.top + anchor.height / 2 - rect.top;
  surface.style.transformOrigin = `${x}px ${y}px`;
  motion = surface.animate(
    [
      { transform: 'scale(.22)', opacity: 0 },
      { transform: 'scale(.78)', opacity: 0.95, offset: 0.6 },
      { transform: 'scale(1)', opacity: 1 },
    ],
    { duration: 350, easing: 'cubic-bezier(.2,.8,.24,1)' }
  );
};
panel.addEventListener('close', () => {
  window.removeEventListener('pointerdown', trackBackdrop, true);
  motion?.cancel();
  motion = null;
  panel.removeAttribute('data-closing');
  trigger.setAttribute('aria-expanded', 'false');
  if (trigger.offsetWidth) trigger.focus({ preventScroll: true });
});
panel.addEventListener('click', (event) => {
  if (event.target !== panel || !backdropPressed) return;
  const r = panel.getBoundingClientRect();
  if (
    event.clientX < r.left ||
    event.clientX > r.right ||
    event.clientY < r.top ||
    event.clientY > r.bottom
  )
    dismiss();
});
panel.addEventListener('cancel', (event) => {
  event.preventDefault();
  if (!hasPopup()) dismiss();
});

export { renderProfileLayout };
