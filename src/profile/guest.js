import { $ } from '../ui/dom.js';
import { regularCat, happyCat } from '../ui/mascot.js';
import { initGuestDust } from './dust.js';
import { bindTurntable } from '../ui/motion.js';

const parcel = $('parcel');
const kitten = parcel.querySelector('.parcel-kitten');

const [calmFace, happyFace] = kitten.children;
calmFace.src = regularCat;
happyFace.src = happyCat;
Promise.all([calmFace.decode(), happyFace.decode()])
  .then(() => kitten.classList.add('faces-ready'))
  .catch(() => {
    /* Keep the original face if the second image cannot be decoded. */
  });

function turnParcel(yaw, pitch) {
  const turn = yaw - 22;
  const angle = (yaw * Math.PI) / 180;
  const peek = (1 - Math.cos(angle)) / 2;
  parcel.style.transform = `rotateX(${pitch - 13}deg) rotateY(${turn}deg)`;
  // Tosya follows the viewer as the four sides of the parcel turn.
  kitten.style.transform = `rotateY(${-turn}deg) translateY(${-0.143 * peek}em) rotateZ(${4 * Math.sin(angle)}deg)`;
  kitten.classList.toggle('happy', peek > 0.5);
}
const overlayDialogs = [$('profilePreferences'), $('authDialog')];
const isCovered = () => $('profile').hidden || overlayDialogs.some((dialog) => dialog.open);
turnParcel(0, 0);
bindTurntable(null, $('parcelStage'), parcel, { draw: turnParcel, pitchLimit: 18, isCovered });
const refreshDust = initGuestDust($('guestDust'), $('registerOpen'), 70, isCovered);
if (refreshDust) {
  const observer = new MutationObserver(refreshDust);
  for (const dialog of overlayDialogs)
    observer.observe(dialog, { attributes: true, attributeFilter: ['open'] });
}
