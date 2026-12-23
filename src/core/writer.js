import { DEV } from './storage.js';

// The primary tab reuses the device counter. Overlapping writers must never
// increment the same counter because v2 reconciles them by taking the maximum.
const uniqueWriter = () =>
  'w' +
  Array.from(crypto.getRandomValues(new Uint32Array(4)), (x) => x.toString(16).padStart(8, '0')).join(
    ''
  );
let writerId = uniqueWriter();
function claimWriter() {
  if (!navigator.locks) return;
  const controller = new AbortController();
  addEventListener(
    'pagehide',
    () => {
      writerId = uniqueWriter();
      controller.abort();
    },
    { once: true }
  );
  navigator.locks
    .request('nihongo-xp:' + DEV, { ifAvailable: true }, (lock) => {
      if (!lock || controller.signal.aborted) return;
      writerId = DEV;
      return new Promise((resolve) =>
        controller.signal.addEventListener('abort', () => resolve(), { once: true })
      );
    })
    .catch(() => {
      /* The per-tab counter also works without locks. */
    });
}

export { writerId, claimWriter };
