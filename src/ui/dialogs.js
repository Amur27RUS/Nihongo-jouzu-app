import { el, action, $ } from './dom.js';
import { t } from '../core/locale.js';

function dialogHeader(dialog, heading, closeId, container = dialog, onDismiss) {
  const top = el('header', 'compact-dialog-heading');
  const close = dialogClose(dialog, closeId, onDismiss);
  if (heading.id) dialog.setAttribute('aria-labelledby', heading.id);
  else dialog.setAttribute('aria-label', heading.textContent);
  top.append(heading, close);
  container.prepend(top);
}
function dialogClose(dialog, closeId, onDismiss = () => dialog.close()) {
  const close = action('', onDismiss, 'icon-btn');
  if (closeId) close.id = closeId;
  close.dataset.tAria = 'authClose';
  close.setAttribute('aria-label', t('authClose'));
  close.innerHTML =
    '<svg aria-hidden="true" viewBox="0 0 24 24"><path d="M6 6l12 12M18 6 6 18" fill="none" stroke="currentColor" stroke-width="2.3" stroke-linecap="round"/></svg>';
  return close;
}
dialogHeader($('authDialog'), $('authDialogTitle'), 'authClose');
dialogHeader($('kanjiIntro'), $('introHeading'), 'introClose');
dialogHeader($('lessonSettingsDialog'), $('lessonSettingsTitle'));

function openPreferences(dialog) {
  dialog.dispatchEvent(new Event('preferencesrender'));
  dialog.showModal();
}

function bottomPanel(title) {
  const dialog = el('dialog', 'auth-dialog detail');
  dialogHeader(dialog, el('h2', '', title));
  document.body.append(dialog);
  dialog.onclose = () => dialog.remove();
  dialog.onclick = (e) => {
    if (e.target !== dialog) return;
    const r = dialog.getBoundingClientRect();
    if (e.clientY < r.top || e.clientY > r.bottom || e.clientX < r.left || e.clientX > r.right)
      dialog.close();
  };
  return dialog;
}
function chooser(title, items, current, onPick, hint) {
  const dialog = bottomPanel(title);
  const list = el('div', 'pick');
  list.classList.toggle(
    'pick-lessons',
    items.some(([, , sub]) => typeof sub === 'string')
  );
  for (const [value, label, sub] of items) {
    const button = action(
      '',
      () => {
        dialog.close();
        onPick(value);
      },
      'pick-option'
    );
    button.dataset.v = value;
    button.setAttribute('aria-pressed', String(value === current));
    button.append(el('span', '', label), el('small', '', sub));
    list.append(button);
  }
  dialog.append(list);
  if (hint) dialog.append(el('p', 'legend', hint));
  dialog.showModal();
  (list.querySelector('[aria-pressed=true]') || list.firstChild)?.focus();
}
function sheet(title, text, yes, no, onYes) {
  const dialog = bottomPanel(title);
  dialog.classList.add('sheet-bg');
  const cancel = action(no, () => dialog.close(), 'btn btn-main');
  const confirm = action(
    yes,
    () => {
      dialog.close();
      onYes();
    },
    'btn-quit'
  );
  dialog.append(el('p', '', text), cancel, confirm);
  dialog.showModal();
  cancel.focus();
}

export { dialogHeader, dialogClose, sheet, chooser, bottomPanel, openPreferences };
