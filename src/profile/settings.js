import { $ } from '../ui/dom.js';
import { t } from '../core/locale.js';
import { dialogHeader, openPreferences } from '../ui/dialogs.js';

const trigger = $('profileSettings');
const panel = $('profilePreferences');
const content = $('profileContent');

trigger.append($('lessonSettings').querySelector('svg').cloneNode(true));
dialogHeader(
  panel,
  $('preferenceTitle'),
  'closeProfileSettings',
  panel.querySelector('.preference-panel')
);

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

trigger.onclick = () => {
  openPreferences(panel);
  trigger.setAttribute('aria-expanded', 'true');
  panel.querySelector('.preference-scroll').scrollTop = 0;
};
panel.addEventListener('close', () => {
  trigger.setAttribute('aria-expanded', 'false');
  if (trigger.offsetWidth) trigger.focus({ preventScroll: true });
});
panel.addEventListener('click', (event) => {
  if (event.target !== panel || panel.querySelector('[data-lg-menu-popup]')) return;
  const r = panel.getBoundingClientRect();
  if (
    event.clientX < r.left ||
    event.clientX > r.right ||
    event.clientY < r.top ||
    event.clientY > r.bottom
  )
    panel.close();
});
panel.addEventListener('cancel', (event) => {
  if (panel.querySelector('[data-lg-menu-popup]')) event.preventDefault();
});

export { renderProfileLayout };
