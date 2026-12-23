import './guest.js';
import { renderProfileLayout } from './settings.js';
import {
  verifyAccount,
  account,
  authVerified,
  hasProgress,
  guestProgress,
  progressState,
  importGuestProgress,
} from '../core/session.js';
import { setSync, loadSession, changeSession, save, pushing, push, dirty } from '../core/sync.js';
import { $ } from '../ui/dom.js';
import { t } from '../core/locale.js';
import { hideAwardTip } from './awards.js';
import { renderAvatar, closeAvatarPalette } from './avatar.js';
import { clearLesson } from '../lesson/state.js';
import { goProfile, screen, refresh } from '../ui/router.js';
import { calm } from '../ui/motion.js';
import { api } from '../core/api.js';
import { sheet } from '../ui/dialogs.js';

let authBusy = true,
  authMode = 'login',
  authMessage = '';
function expireSession(key) {
  verifyAccount(false);
  authMessage = key;
  renderAccount();
  setSync('error');
}
async function initSync() {
  authBusy = true;
  try {
    await loadSession();
    if (authVerified) authMessage = '';
  } catch {
    authMessage = 'authUnavailable';
    if (account) setSync('stale');
  } finally {
    authBusy = false;
    if (screen === 'profile') refresh();
    else renderAccount();
  }
}
function reconnect() {
  if (!authBusy) initSync();
}
let authStep = 'nick';
// Masked slots adapted from mishanaer/password (components/password.tsx).
/*! MIT License

Copyright (c) 2025 Smintfy

Permission is hereby granted, free of charge, to any person obtaining a copy
of this software and associated documentation files (the "Software"), to deal
in the Software without restriction, including without limitation the rights
to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
copies of the Software, and to permit persons to whom the Software is
furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in all
copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE
SOFTWARE. */
function renderCodeSlots() {
  const input = $('authCode');
  const length = Array.from(input.value).length;
  const cursor = Array.from(input.value.slice(0, input.selectionStart ?? input.value.length)).length;
  $('passwordEntry')
    .querySelectorAll('i')
    .forEach((slot, index) => {
      slot.classList.toggle('filled', index < length);
      slot.classList.toggle('active', index === Math.min(cursor, 3));
    });
  input.setCustomValidity(length && length !== 4 ? t('authCodeHint') : '');
}
function codeEntered(event) {
  if (event.isComposing) return;
  const input = $('authCode');
  input.value = input.value.replace(/[^0-9]/g, '');
  renderCodeSlots();
  if (!authBusy && authStep === 'code' && input.value.length === 4) $('authForm').requestSubmit();
}
// Old credentials are still verified in full, without exposing a second input.
$('authCode').addEventListener('paste', (event) => {
  const value = event.clipboardData?.getData('text');
  if (value == null || /^[0-9]{1,4}$/.test(value)) return;
  event.preventDefault();
  const length = Array.from(value).length;
  if (authMode === 'login' && authStep === 'code' && !authBusy && length >= 4 && length <= 128) {
    authenticate(value);
  }
});
$('authCode').addEventListener('input', codeEntered);
$('authCode').addEventListener('compositionend', codeEntered);
document.addEventListener('selectionchange', () => {
  if (document.activeElement === $('authCode')) renderCodeSlots();
});
function renderAccount() {
  const signedIn = !!account && authVerified;
  $('profileCard').hidden = !signedIn;
  $('milestones').hidden = !signedIn;
  if (!signedIn) {
    $('milestones').replaceChildren();
    hideAwardTip();
    $('medalDialog').close();
    $('profileAwards').replaceChildren();
    $('rBody')
      .querySelectorAll('.earned-now')
      .forEach((node) => node.remove());
  }
  $('sync').hidden = !signedIn;
  renderProfileLayout(signedIn);
  $('authOpen').disabled = authBusy;
  $('registerOpen').disabled = authBusy;
  $('accountActions').hidden = !signedIn;
  $('identity').hidden = !signedIn;
  $('profileCard').classList.toggle('personal', signedIn);
  $('profileLogin').textContent = signedIn ? account.login : '';
  if (signedIn) renderAvatar();
  else closeAvatarPalette();
  $('accountName').textContent = account
    ? t(authVerified ? 'authSignedIn' : 'authCached', account.login)
    : t('authGuest');
  $('authForm').hidden = !!account && authVerified;
  $('authFields').disabled = authBusy;
  $('authLogout').hidden = !signedIn;
  $('authLogout').disabled = authBusy;
  renderAuthForm(signedIn);
}
function renderAuthForm(signedIn) {
  const enteringCode = authStep === 'code';
  $('authDialogTitle').textContent = enteringCode ? $('authLogin').value.trim() : t('authLoginLabel');
  const showNickHint = !enteringCode && authMode === 'register';
  $('authLoginHint').hidden = !showNickHint;
  if (showNickHint) $('authLogin').setAttribute('aria-describedby', 'authLoginHint');
  else $('authLogin').removeAttribute('aria-describedby');
  $('nickStep').hidden = enteringCode;
  $('codeStep').hidden = !enteringCode;
  $('authCode').disabled = !enteringCode;
  $('authLogin').readOnly = enteringCode;
  $('authBack').hidden = !enteringCode;
  $('authSwitch').hidden = enteringCode;
  $('authSwitch').textContent = t(authMode === 'login' ? 'authRegister' : 'authLogin');
  $('authSubmit').hidden = enteringCode;
  $('passwordEntry').setAttribute('aria-busy', String(enteringCode && authBusy));
  $('authCodeHint').textContent = t(authMode === 'register' ? 'authCreateCode' : 'authCodeHint');
  renderCodeSlots();
  $('authCode').autocomplete = authMode === 'register' ? 'new-password' : 'current-password';
  $('authSubmit').textContent = t(
    authBusy ? 'authWait' : authMode === 'register' ? 'authRegister' : 'authLogin'
  );
  $('authStatus').textContent = signedIn && authMessage ? t(authMessage) : '';
  $('authDialogStatus').textContent = authMessage ? t(authMessage) : '';
}
function activateAccount(data) {
  clearLesson();
  document.querySelectorAll('dialog[open]').forEach((dialog) => dialog.close());
  changeSession(data);
  $('backupStatus').textContent = '';
  authMode = 'login';
  $('authForm').reset();
  // Account changes end any lesson still displaying another user's data.
  goProfile(true);
}
function openAuth(mode) {
  authStep = 'nick';
  $('authForm').reset();
  authMode = mode;
  authMessage = '';
  renderAccount();
  $('authDialog').showModal();
  $('authLogin').focus();
}
$('authOpen').onclick = () => openAuth('login');
$('registerOpen').onclick = () => openAuth('register');
$('authDialog').addEventListener('close', () => {
  $('authCode').value = '';
  renderCodeSlots();
});
function switchAuthStep(step) {
  authStep = step;
  authMessage = '';
  $('authCode').value = '';
  renderAccount();
  $(step === 'nick' ? 'authLogin' : 'authCode').focus();
}
$('authBack').onclick = () => switchAuthStep('nick');
$('authSwitch').onclick = () => {
  authMode = authMode === 'login' ? 'register' : 'login';
  switchAuthStep($('authLogin').validity.valid ? 'code' : 'nick');
};
$('authForm').onsubmit = async (e) => {
  e.preventDefault();
  if (authBusy) return;
  if (authStep === 'nick') {
    switchAuthStep('code');
    return;
  }
  await authenticate($('authCode').value);
};
async function authenticate(code) {
  const registering = authMode === 'register';
  const body = { login: $('authLogin').value.trim(), code };
  authBusy = true;
  authMessage = '';
  renderAccount();
  try {
    const pulse = new Promise((done) => setTimeout(done, calm() ? 0 : 550));
    let data;
    try {
      data = await api(authMode, 'POST', body);
    } finally {
      await pulse;
    }
    const guest = registering ? (account ? guestProgress() : progressState) : null;
    activateAccount(data);
    if (guest && hasProgress(guest)) {
      importGuestProgress(guest);
      save(true);
      authMessage = 'authGuestImported';
      goProfile();
    } else authMessage = 'authWelcome';
  } catch (e) {
    authMessage = e.key;
  } finally {
    $('authCode').value = '';
    renderCodeSlots();
    authBusy = false;
    renderAccount();
    if ($('authDialog').open) {
      $('authCode').focus();
      if (!calm())
        $('passwordEntry').animate(
          [0, -5, 5, -3, 3, 0].map((x) => ({ transform: `translateX(${x}px)` })),
          300
        );
    }
  }
}
$('authLogout').onclick = () =>
  sheet(t('confirmLogout'), t('logoutNote'), t('authLogout'), t('resetNo'), logout);
async function logout() {
  if (authBusy) return;
  authBusy = true;
  authMessage = '';
  renderAccount();
  try {
    // Finish an outstanding write before invalidating its session.
    for (let i = 0; pushing && i < 100; i++) await new Promise((resolve) => setTimeout(resolve, 100));
    if (pushing) throw { key: 'authUnavailable' };
    if (authVerified) {
      await push();
      if (dirty && authVerified) throw { key: 'authUnsaved' };
    }
    await api('logout', 'POST', {});
    activateAccount(null);
    authMessage = 'authLoggedOut';
  } catch (e) {
    authMessage = e.key;
  } finally {
    authBusy = false;
    renderAccount();
  }
}

export { renderAccount, reconnect, expireSession, activateAccount, initSync };
