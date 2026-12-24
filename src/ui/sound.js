import { PREF } from '../core/storage.js';
import { el, SAY_SVG } from './dom.js';
import { t } from '../core/locale.js';
import { calm } from './motion.js';

let actx;
function sfx(ok) {
  if (!PREF.sound) return;
  try {
    actx = actx || new (window.AudioContext || window.webkitAudioContext)();
    const now = actx.currentTime;
    (ok ? [660, 880, 1320] : [240, 180]).forEach((f, i) => {
      const o = actx.createOscillator(),
        g = actx.createGain(),
        t0 = now + i * 0.09;
      o.type = ok ? 'sine' : 'triangle';
      o.frequency.value = f;
      g.gain.setValueAtTime(0, t0);
      g.gain.linearRampToValueAtTime(0.12, t0 + 0.02);
      g.gain.exponentialRampToValueAtTime(0.001, t0 + 0.25);
      o.connect(g);
      g.connect(actx.destination);
      o.start(t0);
      o.stop(t0 + 0.28);
    });
  } catch (e) {}
}
const canSpeak = 'speechSynthesis' in window && typeof SpeechSynthesisUtterance !== 'undefined';
function speak(text, force) {
  if (!canSpeak || (!PREF.sound && !force)) return;
  try {
    const u = new SpeechSynthesisUtterance(text.replace(/[〜~＿]/g, ''));
    u.lang = 'ja-JP';
    u.rate = 0.85;
    speechSynthesis.cancel();
    speechSynthesis.speak(u);
  } catch (e) {}
}
const buzz = (p) => {
  try {
    navigator.vibrate && navigator.vibrate(p);
  } catch (e) {}
};
function sayBtn(text) {
  if (!canSpeak) return null;
  const b = el('button', 'btn say');
  b.type = 'button';
  b.setAttribute('aria-label', t('say'));
  b.innerHTML = SAY_SVG;
  b.onclick = (e) => {
    e.stopPropagation();
    speak(text, true);
    if (!calm()) b.classList.add('playing');
  };
  b.addEventListener('animationend', () => b.classList.remove('playing'));
  return b;
}

export { sayBtn, buzz, canSpeak, speak, sfx };
