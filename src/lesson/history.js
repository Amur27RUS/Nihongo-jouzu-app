import { storageKey, progressState } from '../core/session.js';
import { storage } from '../core/storage.js';

const historyKey = () => storageKey + ':mistakes:' + progressState.epoch;
function logMistake(w, other) {
  if (!w || w.g) return;
  const rows = storage.get(historyKey()) || {};
  const row = rows[w.id] || { count: 0, pairs: {} };
  row.count++;
  row.last = Date.now();
  if (other && other.id !== w.id) row.pairs[other.id] = (row.pairs[other.id] || 0) + 1;
  rows[w.id] = row;
  storage.set(historyKey(), rows);
}

export { historyKey, logMistake };
