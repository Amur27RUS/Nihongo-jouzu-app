(() => {
  'use strict';
  // Adapt the existing web app's buzz() calls before its scripts execute.
  // Keep this independent of the sound preference.
  const vibrate = pattern => {
    if (document.visibilityState !== 'visible') return false;
    let kind;
    if (Array.isArray(pattern)) {
      if (!pattern.length || !pattern.every(n => Number.isFinite(n) && n >= 0)) return false;
      if (!pattern.some(n => n > 0)) return false;
      kind = 'error';
    } else {
      if (!Number.isFinite(pattern) || pattern <= 0) return false;
      kind = pattern >= 15 ? 'success' : 'selection';
    }
    try {
      window.webkit.messageHandlers.nihongoHaptics.postMessage(kind);
      return true;
    } catch (_) { return false; }
  };
  Object.defineProperty(navigator, 'vibrate', { value: vibrate, configurable: true });
})();
