import { $ } from '../ui/dom.js';
import { t } from '../core/locale.js';

const SYNC_TEXT = {
  local: ['', 'syncLocal'],
  loading: ['warn', 'syncLoading'],
  saving: ['warn', 'syncSaving'],
  ok: ['ok', 'syncOk'],
  stale: ['warn', 'syncStale'],
  error: ['', 'syncError'],
};
function renderSync(s) {
  $('sync').className = 'sync ' + SYNC_TEXT[s][0];
  $('syncTxt').textContent = t(SYNC_TEXT[s][1]);
}

export { renderSync };
