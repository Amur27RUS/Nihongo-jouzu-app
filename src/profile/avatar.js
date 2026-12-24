import { $, el } from '../ui/dom.js';
import { account } from '../core/session.js';
import { storage } from '../core/storage.js';
import { t } from '../core/locale.js';

// Each pastel has a stronger companion for drawing the XP line on a light surface.
const avatarColors = {
  lilac: ['#e7e9fb', '#5b58ab'],
  mint: ['#dcf3e5', '#257453'],
  pink: ['#fbe1e2', '#a04761'],
  sand: ['#f7f4ee', '#83643b'],
  sky: ['#b8deff', '#256b9d'],
  peach: ['#ffcbad', '#a44e28'],
  lemon: ['#f7e994', '#836a14'],
  sage: ['#bed5b4', '#526d3e'],
  orchid: ['#dbb6ed', '#854aa4'],
  lagoon: ['#91d9d5', '#19736e'],
  rose: ['#efabc0', '#a1385d'],
  slate: ['#b7c5d6', '#526a83'],
};
function closeAvatarPalette() {
  $('avatarPalette').hidden = true;
  $('avatar').setAttribute('aria-expanded', 'false');
}
function renderAvatar() {
  for (const [container, prefix, target, property] of [
    ['cardSwatches', 'nihongo-card:', 'profileCard', '--cover'],
    ['avatarSwatches', 'nihongo-avatar:', 'avatar', 'background-color'],
  ]) {
    const key = prefix + account.login,
      saved = storage.get(key);
    const selected = Object.hasOwn(avatarColors, saved) ? saved : 'lilac';
    const [background, accent] = avatarColors[selected];
    $(target).style.setProperty(property, background);
    if (container === 'cardSwatches') {
      $('profile').style.setProperty('--profile-accent', accent);
      $('profile').style.setProperty('--profile-tint', background);
    }
    if ($('avatarPalette').hidden) continue;
    const choices = $(container);
    choices.replaceChildren();
    for (const [name, [background]] of Object.entries(avatarColors)) {
      const button = el('button'),
        swatch = el('i');
      button.type = 'button';
      button.title = t(name);
      button.setAttribute('aria-label', t(name));
      button.setAttribute('aria-pressed', String(name === selected));
      swatch.style.backgroundColor = background;
      button.append(swatch);
      button.onclick = () => {
        storage.set(key, name);
        closeAvatarPalette();
        renderAvatar();
        $('avatar').focus();
      };
      choices.append(button);
    }
  }
}
$('avatar').onclick = () => {
  const open = $('avatarPalette').hidden;
  $('avatarPalette').hidden = !open;
  $('avatar').setAttribute('aria-expanded', String(open));
  if (open) renderAvatar();
  if (open) $('cardSwatches').querySelector('[aria-pressed="true"]').focus({ preventScroll: true });
};
document.addEventListener('pointerdown', (e) => {
  if (!$('avatarPalette').hidden && !e.target.closest('.avatar-anchor')) closeAvatarPalette();
});
$('identity').addEventListener('focusout', (e) => {
  if (e.relatedTarget && !$('identity').contains(e.relatedTarget)) closeAvatarPalette();
});
$('identity').addEventListener('keydown', (e) => {
  if (e.key === 'Escape' && !$('avatarPalette').hidden) {
    e.stopPropagation();
    closeAvatarPalette();
    $('avatar').focus();
  }
});

export { renderAvatar, closeAvatarPalette };
