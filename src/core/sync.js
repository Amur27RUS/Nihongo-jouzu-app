import {
  persist,
  switchAccount,
  account,
  authVerified,
  storageKey,
  mergeProgress,
  progressState,
  verifyAccount,
} from './session.js';
import { sanitize, canon, fresh } from './progress.js';
import { storage } from './storage.js';
import { api } from './api.js';

let pushTimer = 0,
  pushing = false,
  dirty = false,
  syncState = 'local';
let accountGeneration = 0;
function save(soon = false) {
  persist();
  schedulePush(soon ? 300 : 4000);
}
function changeSession(data) {
  clearTimeout(pushTimer);
  accountGeneration++;
  dirty = false;
  switchAccount(data?.user ?? null, data?.progress);
  setSync(account ? 'loading' : 'local');
  if (account) schedulePush(0);
}
let events;
function observeSync(handlers) {
  events = handlers;
  setInterval(() => {
    if (document.visibilityState === 'visible') push();
  }, 30000);
  addEventListener('online', () => (authVerified ? push() : events.reconnect()));
  document.addEventListener('visibilitychange', () => {
    if (authVerified) push();
  });
  addEventListener('storage', (event) => {
    if (event.key !== storageKey || !event.newValue) return;
    const cached = sanitize(storage.get(storageKey));
    if (cached && mergeProgress(cached)) {
      events.progress();
      schedulePush(300);
    }
  });
}
function applyRemote(progress) {
  if (progress && canon(progressState) === canon(progress)) return true;
  if (mergeProgress(sanitize(progress) || fresh())) events.progress();
  return progress && canon(progressState) === canon(progress);
}
async function loadSession() {
  const generation = accountGeneration;
  const data = await api('session');
  if (generation !== accountGeneration) return;
  if (!data.user) {
    if (account) events.expired('authExpired');
    return;
  }
  if (data.user.id !== account?.id) return events.changed(data);
  verifyAccount(true);
  setSync('loading');
  applyRemote(data.progress);
  schedulePush(0);
}
function schedulePush(delay) {
  if (!account) return;
  dirty = true;
  if (!authVerified) return;
  clearTimeout(pushTimer);
  pushTimer = setTimeout(push, delay);
  if (syncState === 'ok') setSync('saving');
}
async function push() {
  if (!account || !authVerified || pushing) return;
  const generation = accountGeneration,
    userId = account.id;
  const current = () => generation === accountGeneration && account && account.id === userId;
  pushing = true;
  try {
    let remote = await api('progress', 'GET', undefined, userId);
    for (let attempt = 0; attempt < 3; attempt++) {
      if (!current()) return;
      if (applyRemote(remote.progress)) {
        dirty = false;
        setSync('ok');
        return;
      }
      const sent = JSON.parse(JSON.stringify(progressState));
      dirty = false;
      setSync('saving');
      try {
        await api('progress', 'PUT', { progress: sent, revision: remote.revision }, userId);
        if (!current()) return;
        dirty = canon(progressState) !== canon(sent);
        setSync(dirty ? 'saving' : 'ok');
        return;
      } catch (e) {
        if (e.key !== 'progressConflict') throw e;
        remote = e.data;
      }
    }
    if (current()) {
      dirty = true;
      setSync('stale');
    }
  } catch (e) {
    if (!current()) return;
    dirty = true;
    if (e.key === 'authExpired' || e.key === 'authChanged') {
      events.expired(e.key);
    } else setSync('stale');
  } finally {
    pushing = false;
    if (account && authVerified && (dirty || generation !== accountGeneration)) {
      clearTimeout(pushTimer);
      pushTimer = setTimeout(push, 4000);
    }
  }
}

function setSync(state) {
  syncState = state;
  events.status(state);
}

export {
  setSync,
  loadSession,
  changeSession,
  save,
  pushing,
  push,
  dirty,
  schedulePush,
  syncState,
  observeSync,
};
