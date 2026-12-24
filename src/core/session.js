import { storage, KEY_ACCOUNT, KEY, DEV, KEY_V1 } from './storage.js';
import { fresh, sanitize, merge, canon } from './progress.js';
import { today, clamp } from './utils.js';

const cachedAccount = storage.get(KEY_ACCOUNT);
let account =
  cachedAccount && /^[a-f0-9]{32}$/.test(cachedAccount.id) && typeof cachedAccount.login === 'string'
    ? cachedAccount
    : null;
let storageKey = account ? KEY + ':' + account.id : KEY;
function migrateV1(o) {
  const s = fresh(0),
    order = window.TANGO_LEGACY_V1 || {},
    t0 = today();
  const idOf = (k) => {
    const [tp, i] = String(k).split(':');
    return (order[tp] || [])[+i];
  };
  for (const [k, v] of Object.entries(o.str || {})) {
    const id = idOf(k);
    if (id) s.words[id] = { b: clamp(Math.round(+v || 0), 0, 5), due: t0, t: 1 };
  }
  (o.mis || []).forEach((k) => {
    const id = idOf(k);
    if (id) s.words[id] = Object.assign({ b: 0, due: t0, t: 1 }, s.words[id], { m: 1 });
  });
  if (+o.xp > 0)
    s.dev[DEV] = {
      t: +o.xp,
      d: o.today && o.today.d && +o.today.xp > 0 ? { [o.today.d]: +o.today.xp } : {},
    };
  (o.days || []).forEach((d) => {
    s.days[d] = 1;
  });
  Object.assign(s.passed, o.passed || {});
  return sanitize(s);
}
let progressState =
  sanitize(storage.get(storageKey)) ||
  (!account && storage.get(KEY_V1) ? migrateV1(storage.get(KEY_V1)) : fresh());

let progressVersion = 0;
let authVerified = false;
function verifyAccount(verified) {
  authVerified = verified;
}
function switchAccount(user, progress) {
  const sameAccount = user && user.id === account?.id;
  account = user;
  authVerified = !!user;
  storageKey = user ? KEY + ':' + user.id : KEY;
  storage.set(KEY_ACCOUNT, account);
  progressState = user
    ? merge(
        sameAccount ? progressState : sanitize(storage.get(storageKey)) || fresh(),
        sanitize(progress) || fresh()
      )
    : guestProgress();
  persist();
}
let showStorageStatus = () => {};
function observeStorage(callback) {
  showStorageStatus = callback;
}
function persist() {
  progressVersion++;
  showStorageStatus(storage.set(storageKey, progressState));
}
function restoreProgress(progress) {
  if (!storage.set(storageKey, progress)) throw new Error('Storage unavailable');
  progressState = progress;
  progressVersion++;
  showStorageStatus(true);
}
function resetProgress() {
  progressState = fresh(Math.max(Date.now(), progressState.epoch + 1));
}
function mergeProgress(other) {
  const merged = merge(progressState, other);
  if (canon(merged) === canon(progressState)) return false;
  progressState = merged;
  persist();
  return true;
}
function guestProgress() {
  return sanitize(storage.get(KEY)) || fresh();
}
function hasProgress(s) {
  return (
    Object.keys(s.words).length ||
    Object.keys(s.dev).length ||
    Object.keys(s.days).length ||
    Object.keys(s.passed).length
  );
}
function importGuestProgress(guest) {
  const devices = {};
  // Keep guest XP separate from XP earned in the account.
  for (const [id, value] of Object.entries(guest.dev)) devices[`guest:${guest.epoch}:${id}`] = value;
  progressState = merge(progressState, { ...guest, epoch: progressState.epoch, dev: devices });
}

export {
  progressState,
  persist,
  switchAccount,
  account,
  authVerified,
  storageKey,
  mergeProgress,
  verifyAccount,
  hasProgress,
  guestProgress,
  importGuestProgress,
  restoreProgress,
  resetProgress,
  progressVersion,
  observeStorage,
};
