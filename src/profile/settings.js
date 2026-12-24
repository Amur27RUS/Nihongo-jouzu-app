import { $ } from '../ui/dom.js';
import { t } from '../core/locale.js';
import { screen } from '../ui/router.js';

const settings = $('profileSettings');
const close = $('closeProfileSettings');
const content = $('profileContent');
let signedIn = false;
let editing = false;
let overviewScroll = 0;

settings.append($('lessonSettings').querySelector('svg').cloneNode(true));

function updateLayout() {
  const welcome = !signedIn && !editing;
  $('accountPanel').hidden = !welcome;
  $('profileHeader').classList.toggle('welcome', welcome);
  $('profileTitle').hidden = welcome;
  $('profileTitle').textContent = t(editing ? 'settings' : 'profile');
  settings.hidden = editing;
  close.hidden = !editing;
  content.hidden = welcome;
  $('profileOverview').hidden = !signedIn || editing;
  $('profilePreferences').hidden = !editing;
}

function renderProfileLayout(authenticated) {
  if (authenticated !== signedIn || screen !== 'profile') {
    editing = false;
    overviewScroll = 0;
    content.scrollTop = 0;
  }
  signedIn = authenticated;
  updateLayout();
}

function showSettings(show) {
  if (show) overviewScroll = content.scrollTop;
  editing = show;
  updateLayout();
  content.scrollTop = show ? 0 : overviewScroll;
  (show ? close : settings).focus({ preventScroll: true });
}

settings.onclick = () => showSettings(true);
close.onclick = () => showSettings(false);
$('profile').addEventListener('keydown', (event) => {
  if (editing && event.key === 'Escape' && !document.querySelector('dialog[open]')) showSettings(false);
});

export { renderProfileLayout };
