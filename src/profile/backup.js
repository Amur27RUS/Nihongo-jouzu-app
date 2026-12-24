import { $, el } from '../ui/dom.js';
import { t } from '../core/locale.js';
import { progressState, storageKey, restoreProgress, resetProgress } from '../core/session.js';
import { dayKey } from '../core/utils.js';
import { sheet } from '../ui/dialogs.js';
import { schedulePush, save } from '../core/sync.js';
import { refresh } from '../ui/router.js';

const backupStatus = (key) => {
  $('backupStatus').textContent = t(key);
};
function downloadBackup() {
  try {
    const data = window.TANGO_BACKUP.stringify(progressState);
    const url = URL.createObjectURL(new Blob([data], { type: 'application/json' }));
    const a = el('a');
    a.href = url;
    a.download = `nihongo-jouzu-${dayKey()}.json`;
    document.body.append(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 60000);
    backupStatus('backupExported');
  } catch (e) {
    backupStatus('backupExportError');
  }
}

$('saveCopy').onclick = downloadBackup;
function chooseBackup() {
  $('backupFile').value = '';
  $('backupFile').click();
}
$('backupFile').onchange = async (e) => {
  const file = e.target.files[0];
  if (!file) return;
  const owner = storageKey;
  $('backupFile').disabled = true;
  let progress;
  try {
    if (file.size > window.TANGO_BACKUP.MAX_BYTES) throw new Error('File too large');
    progress = window.TANGO_BACKUP.parse(await file.text());
  } catch (e) {
    backupStatus('backupInvalid');
    return;
  } finally {
    $('backupFile').value = '';
    $('backupFile').disabled = false;
  }
  sheet(t('backupRestoreTitle'), t('backupRestoreText'), t('backupRestoreYes'), t('resetNo'), () => {
    try {
      if (owner !== storageKey) throw new Error('Account changed');
      const restored = window.TANGO_BACKUP.restore(progress, progressState.epoch);
      restoreProgress(restored);
      schedulePush(300);
      refresh();
      backupStatus('backupRestored');
    } catch (e) {
      backupStatus('backupSaveError');
    }
  });
};
function confirmReset() {
  sheet(t('resetTitle'), t('resetText'), t('resetYes'), t('resetNo'), () => {
    resetProgress();
    save(true);
    refresh();
  });
}
export { chooseBackup, downloadBackup, confirmReset };
